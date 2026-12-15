import concurrent.futures
import json
import sqlite3
import sys
import threading
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _helpers as H


class BenchmarkConcurrencyTests(unittest.TestCase):
    def setUp(self):
        self.tmp = H.set_temp_env()
        self.core = H.load_core()
        self.S = H.load_store()
        self.svc = self.core.get_service()
        # Initialise schema + built-in routines before threading so the guarded
        # operations are the only concurrent writers.
        self.svc.bootstrap()
        self.store = self.S.get_store()

    def tearDown(self):
        H.cleanup_env(self.tmp)

    def _active_rows(self):
        with self.store.connection() as conn:
            return conn.execute("SELECT * FROM benchmarks WHERE status='active'").fetchall()

    def test_unique_active_index_and_db_enforcement(self):
        self.svc.benchmark_start()
        with self.store.connection() as conn:
            indexes = conn.execute("PRAGMA index_list('benchmarks')").fetchall()
            names = {r["name"]: r for r in indexes}
            self.assertIn("idx_benchmarks_single_active", names)
            self.assertTrue(names["idx_benchmarks_single_active"]["unique"])
        # A second direct insert of an active attempt is rejected by the DB itself.
        with self.store.connection() as conn:
            with self.assertRaises(sqlite3.IntegrityError):
                self.store.create_benchmark(conn, self.S.utc_now_iso(), self.core.benchmark_order())
            conn.rollback()
        self.assertEqual(len(self._active_rows()), 1)

    def test_concurrent_starts_yield_one_active_attempt(self):
        n = 6
        barrier = threading.Barrier(n)

        def worker(i):
            barrier.wait(timeout=15)
            try:
                return ("ok", self.svc.benchmark_start())
            except Exception as exc:  # pragma: no cover - failure detail
                return ("err", type(exc).__name__, str(exc))

        with concurrent.futures.ThreadPoolExecutor(max_workers=n) as ex:
            results = list(ex.map(worker, range(n)))
        for r in results:
            self.assertEqual(r[0], "ok", r)
        ids = {r[1]["benchmark"]["id"] for r in results}
        self.assertEqual(len(ids), 1, ids)
        rows = self._active_rows()
        self.assertEqual(len(rows), 1)
        with self.store.connection() as conn:
            total = conn.execute("SELECT COUNT(*) AS n FROM benchmarks").fetchone()["n"]
        self.assertEqual(total, 1)

    def test_concurrent_same_task_one_succeeds_one_remaining(self):
        attempt = self.svc.benchmark_start()["benchmark"]
        bid = attempt["id"]
        n = 4
        barrier = threading.Barrier(n)

        def worker(i):
            body = H.make_submission(
                run_uid=f"conc-same-{i:04d}", sid="static-grid", mode="benchmark",
                score=12000, accuracy=85.0, benchmark_id=bid,
            )
            barrier.wait(timeout=15)
            try:
                res = self.svc.submit_run(body)
                return ("ok", res)
            except self.core.KovaXError as exc:
                return ("conflict", exc.status, exc.code)
            except Exception as exc:  # pragma: no cover - failure detail
                return ("unexpected", type(exc).__name__, str(exc))

        with concurrent.futures.ThreadPoolExecutor(max_workers=n) as ex:
            results = list(ex.map(worker, range(n)))

        ok = [r for r in results if r[0] == "ok"]
        conflicts = [r for r in results if r[0] == "conflict"]
        unexpected = [r for r in results if r[0] == "unexpected"]
        self.assertEqual(unexpected, [])
        self.assertEqual(len(ok), 1, results)
        self.assertEqual(len(conflicts), n - 1, results)
        for c in conflicts:
            self.assertEqual(c[1], 409)
            self.assertIn(c[2], ("out_of_order", "conflict"))
        # Exactly one run row and one done entry; results were not overwritten.
        with self.store.connection() as conn:
            active = self.store.get_active_benchmark(conn)
            self.assertIsNotNone(active)
            done = json.loads(active["results_json"])
            self.assertEqual(len(done), 1)
            self.assertEqual(done[0]["scenario_id"], "static-grid")
            run_count = conn.execute(
                "SELECT COUNT(*) AS n FROM runs WHERE mode='benchmark' AND benchmark_id=?", (bid,)
            ).fetchone()["n"]
            self.assertEqual(run_count, 1)
        self.assertEqual(len(self._active_rows()), 1)

    def test_concurrent_second_task_preserves_prior_done_entry(self):
        attempt = self.svc.benchmark_start()["benchmark"]
        bid = attempt["id"]
        first = self.svc.submit_run(H.make_submission(
            run_uid="conc-first-0001", sid="static-grid", mode="benchmark",
            score=11500, accuracy=84.0, benchmark_id=bid,
        ))
        self.assertFalse(first["benchmark_complete"])
        first_run_id = first["run"]["id"]
        n = 4
        barrier = threading.Barrier(n)

        def worker(i):
            body = H.make_submission(
                run_uid=f"conc-second-{i:04d}", sid="flick-gate", mode="benchmark",
                score=13000, accuracy=88.0, benchmark_id=bid,
            )
            barrier.wait(timeout=15)
            try:
                return ("ok", self.svc.submit_run(body))
            except self.core.KovaXError as exc:
                return ("conflict", exc.status, exc.code)
            except Exception as exc:  # pragma: no cover - failure detail
                return ("unexpected", type(exc).__name__, str(exc))

        with concurrent.futures.ThreadPoolExecutor(max_workers=n) as ex:
            results = list(ex.map(worker, range(n)))

        ok = [r for r in results if r[0] == "ok"]
        conflicts = [r for r in results if r[0] == "conflict"]
        self.assertEqual([r for r in results if r[0] == "unexpected"], [])
        self.assertEqual(len(ok), 1, results)
        self.assertEqual(len(conflicts), n - 1, results)
        for c in conflicts:
            self.assertEqual(c[1], 409)
            self.assertIn(c[2], ("out_of_order", "conflict"))
        second_run_id = ok[0][1]["run"]["id"]
        with self.store.connection() as conn:
            active = self.store.get_active_benchmark(conn)
            self.assertIsNotNone(active)
            self.assertEqual(active["id"], bid)
            done = json.loads(active["results_json"])
            self.assertEqual([d["scenario_id"] for d in done], ["static-grid", "flick-gate"])
            self.assertEqual([d["run_id"] for d in done], [first_run_id, second_run_id])
            run_count = conn.execute(
                "SELECT COUNT(*) AS n FROM runs WHERE mode='benchmark' AND benchmark_id=?", (bid,)
            ).fetchone()["n"]
            self.assertEqual(run_count, 2)

    def test_concurrent_abandon_and_submit_do_not_corrupt(self):
        attempt = self.svc.benchmark_start()["benchmark"]
        bid = attempt["id"]
        barrier = threading.Barrier(2)

        def submitter():
            body = H.make_submission(
                run_uid="conc-abandon-0001", sid="static-grid", mode="benchmark",
                score=12000, benchmark_id=bid,
            )
            barrier.wait(timeout=15)
            try:
                return ("ok", self.svc.submit_run(body))
            except self.core.KovaXError as exc:
                return ("conflict", exc.status, exc.code)

        def abandoner():
            barrier.wait(timeout=15)
            return ("ok", self.svc.benchmark_abandon())

        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
            f1 = ex.submit(submitter)
            f2 = ex.submit(abandoner)
            results = [f1.result(), f2.result()]
        self.assertEqual(self.svc.benchmark_abandon()["abandoned"], False)
        # Either submit won before abandon (run saved, abandoned after) or the
        # submit lost (409). Never two active rows or a corrupt results blob.
        self.assertEqual(len(self._active_rows()), 0)
        with self.store.connection() as conn:
            row = self.store.get_benchmark(bid, conn)
            self.assertIn(row["status"], ("abandoned", "completed"))
            if row["status"] == "abandoned":
                done = json.loads(row["results_json"])
                self.assertIsInstance(done, list)
                self.assertIn(len(done), (0, 1))


if __name__ == "__main__":
    unittest.main()
