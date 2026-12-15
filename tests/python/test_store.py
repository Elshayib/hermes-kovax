import json
import os
import sqlite3
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _helpers as H


class StoreTests(unittest.TestCase):
    def setUp(self):
        self.tmp = H.set_temp_env()
        self.core = H.load_core()
        self.S = H.load_store()
        self.store = self.core._store()

    def tearDown(self):
        H.cleanup_env(self.tmp)

    def test_lazy_init_no_db_at_import_or_construction(self):
        fresh = Path(self.tmp) / "lazy" / "kovax"
        s = self.S.Store(fresh)
        self.assertFalse((fresh / "kovax.db").exists())
        self.assertFalse(fresh.exists())
        conn = s.connect()
        self.assertTrue((fresh / "kovax.db").exists())
        conn.close()

    def test_schema_tables_meta_wal(self):
        with self.store.connection() as conn:
            tables = {r["name"] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            for t in ("meta", "runs", "custom_scenarios", "routines", "benchmarks", "daily", "achievements"):
                self.assertIn(t, tables)
            mode = conn.execute("PRAGMA journal_mode").fetchone()[0]
            self.assertEqual(str(mode).lower(), "wal")
            self.assertEqual(conn.execute("PRAGMA foreign_keys").fetchone()[0], 1)
            self.assertEqual(conn.execute("PRAGMA busy_timeout").fetchone()[0], 5000)
            ver = conn.execute("SELECT value FROM meta WHERE key='schema_version'").fetchone()["value"]
            self.assertEqual(ver, "1")
            idx = {r["name"] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='index'")}
            self.assertIn("idx_runs_scenario_mode_id", idx)
            self.assertIn("idx_runs_run_date", idx)
            self.assertIn("idx_runs_benchmark_id", idx)

    def test_schema_future_version_rejected(self):
        fresh = Path(self.tmp) / "future" / "kovax"
        s = self.S.Store(fresh)
        conn = s.connect()
        conn.execute("UPDATE meta SET value='99' WHERE key='schema_version'")
        conn.commit()
        conn.close()
        s2 = self.S.Store(fresh)
        with self.assertRaises(Exception):
            s2.connect()

    def test_old_schema_version_migrates_forward(self):
        fresh = Path(self.tmp) / "old" / "kovax"
        s = self.S.Store(fresh)
        conn = s.connect()
        conn.execute("UPDATE meta SET value='0' WHERE key='schema_version'")
        conn.commit()
        conn.close()
        s2 = self.S.Store(fresh)
        conn2 = s2.connect()
        self.assertEqual(conn2.execute("SELECT value FROM meta WHERE key='schema_version'").fetchone()[0], "1")
        conn2.close()

    def test_profile_defaults_and_update(self):
        self.assertEqual(self.store.get_profile(), {"name": "Player", "weekly_goal_min": 120})
        with self.store.connection() as conn:
            self.store.set_profile(conn, "Ace", 240)
            self.assertEqual(self.store.get_profile(conn), {"name": "Ace", "weekly_goal_min": 240})

    def test_builtin_routines_seeded(self):
        routines = self.store.list_routines()
        ids = {r["id"] for r in routines}
        self.assertEqual(ids, {
            "builtin-warmup", "builtin-flick", "builtin-tracking",
            "builtin-precision", "builtin-switching", "builtin-ranked",
        })
        self.assertTrue(all(r["builtin"] for r in routines))

    def test_custom_crud(self):
        with self.store.connection() as conn:
            self.assertEqual(self.store.count_custom(conn), 0)
            with conn:
                self.store.insert_custom(conn, "custom-a-1234", "A", "static-grid", "{}", "t1", "t1")
            self.assertEqual(self.store.count_custom(conn), 1)
            self.assertIsNotNone(self.store.get_custom("custom-a-1234", conn))
            with conn:
                self.store.update_custom(conn, "custom-a-1234", "B", "static-grid", '{"x":1}', "t2")
            row = self.store.get_custom("custom-a-1234", conn)
            self.assertEqual(row["name"], "B")
            self.assertEqual(row["updated_at"], "t2")
            with conn:
                self.assertTrue(self.store.delete_custom(conn, "custom-a-1234"))
            self.assertEqual(self.store.count_custom(conn), 0)
            self.assertFalse(self.store.delete_custom(conn, "custom-a-1234"))

    def test_routine_crud(self):
        with self.store.connection() as conn:
            with conn:
                self.store.insert_routine(conn, "custom-r-1234", "R", "d", "[]", "t1", "t1")
            self.assertEqual(self.store.count_custom_routines(conn), 1)
            with conn:
                self.store.update_routine(conn, "custom-r-1234", "R2", "d2", "[]", "t2")
            r = self.store.get_routine("custom-r-1234", conn)
            self.assertEqual(r["name"], "R2")
            with conn:
                self.store.delete_routine(conn, "custom-r-1234")
            self.assertIsNone(self.store.get_routine("custom-r-1234", conn))
            # builtin cannot be deleted via the custom delete method
            with conn:
                self.assertFalse(self.store.delete_routine(conn, "builtin-warmup"))

    def test_benchmark_lifecycle(self):
        with self.store.connection() as conn:
            with conn:
                bid = self.store.create_benchmark(conn, "2026-01-01T00:00:00Z", ["a", "b"])
            active = self.store.get_active_benchmark(conn)
            self.assertEqual(active["id"], bid)
            with conn:
                self.store.update_benchmark(conn, bid, status="completed", completed_at="t", score=55.0,
                                            tier="Pulse", tier_index=4)
            self.assertIsNone(self.store.get_active_benchmark(conn))
            done = self.store.list_completed_benchmarks(conn)
            self.assertEqual(len(done), 1)
            self.assertEqual(done[0]["tier"], "Pulse")
            with conn:
                bid2 = self.store.create_benchmark(conn, "2026-01-02T00:00:00Z", ["a"])
            with conn:
                self.assertTrue(self.store.abandon_active_benchmark(conn))
                self.assertFalse(self.store.abandon_active_benchmark(conn))
            self.assertIsNone(self.store.get_active_benchmark(conn))

    def test_daily_upsert_keeps_best(self):
        with self.store.connection() as conn:
            with conn:
                self.store.upsert_daily(conn, "2026-12-15", "static-grid", 7, 1000.0, 1)
            row = self.store.get_daily("2026-12-15", conn)
            self.assertEqual(row["best_score"], 1000.0)
            self.assertEqual(row["best_run_id"], 1)
            with conn:
                self.store.upsert_daily(conn, "2026-12-15", "static-grid", 7, 500.0, 2)
            row = self.store.get_daily("2026-12-15", conn)
            self.assertEqual(row["best_score"], 1000.0)
            self.assertEqual(row["best_run_id"], 1)
            with conn:
                self.store.upsert_daily(conn, "2026-12-15", "static-grid", 7, 1500.0, 3)
            row = self.store.get_daily("2026-12-15", conn)
            self.assertEqual(row["best_score"], 1500.0)
            self.assertEqual(row["best_run_id"], 3)

    def test_achievements_unlock_idempotent(self):
        with self.store.connection() as conn:
            self.assertIsNone(self.store.unlocked_achievements(conn).get("first_contact"))
            with conn:
                self.assertTrue(self.store.unlock_achievement(conn, "first_contact", "t1"))
                self.assertFalse(self.store.unlock_achievement(conn, "first_contact", "t2"))
            self.assertEqual(self.store.unlocked_achievements(conn)["first_contact"], "t1")

    def test_run_uid_unique_constraint(self):
        row = {
            "run_uid": "uid-unique-0001", "scenario_id": "static-grid", "scenario_name": "Static Grid",
            "category": "clicking", "mode": "free", "run_date": "2026-12-15",
            "created_at": "2026-12-15T10:00:00Z", "duration_ms": 60000, "elapsed_ms": 60000,
            "score": 1000.0, "accuracy": 80.0, "kills": 10, "rating": 50.0,
            "rating_provisional": False, "is_pb": True, "routine_id": None, "benchmark_id": None,
            "daily_date": None, "summary_json": "{}", "segments_json": "[]", "settings_json": "{}",
            "tier": None,
        }
        with self.store.connection() as conn:
            with conn:
                rid = self.store.insert_run(conn, row)
            self.assertGreater(rid, 0)
            with self.assertRaises(sqlite3.IntegrityError):
                with conn:
                    self.store.insert_run(conn, row)
            self.assertIsNotNone(self.store.get_run_by_uid(conn, "uid-unique-0001"))

    def test_json_helpers_safe(self):
        self.assertEqual(self.S.json_loads("not json", {"x": 1}), {"x": 1})
        self.assertEqual(self.S.json_loads(None), None)
        self.assertEqual(self.S.json_loads('{"a":1}'), {"a": 1})
        s = self.S.json_dumps({"b": 1, "a": "é"})
        self.assertEqual(s, '{"a":"é","b":1}')

    def test_get_store_caches_per_path_and_switches(self):
        s1 = self.S.get_store()
        s1b = self.S.get_store()
        self.assertIs(s1, s1b)
        tmp2 = Path(self.tmp) / "second"
        import os
        old = os.environ["KOVAX_DATA_DIR"]
        try:
            os.environ["KOVAX_DATA_DIR"] = str(tmp2 / "plugin-data" / "kovax")
            s2 = self.S.get_store()
            self.assertIsNot(s1, s2)
            self.assertIn("second", str(s2.db_path))
        finally:
            os.environ["KOVAX_DATA_DIR"] = old

    def test_db_only_under_data_dir(self):
        self.store.connect().close()
        self.assertEqual(H.db_path(), Path(self.tmp) / "plugin-data" / "kovax" / "kovax.db")
        self.assertTrue(H.db_path().exists())

    def test_data_dir_prefers_plugin_data_dir_helper(self):
        helper_dir = Path(self.tmp) / "helper-returned" / "kovax"
        fake_pkg = types.ModuleType("plugins")
        fake_pkg.__path__ = []
        fake_mod = types.ModuleType("plugins.plugin_storage")

        def plugin_data_dir(name):
            self.assertEqual(name, "kovax")
            return helper_dir

        fake_mod.plugin_data_dir = plugin_data_dir
        with mock.patch.dict(sys.modules, {"plugins": fake_pkg, "plugins.plugin_storage": fake_mod}):
            with mock.patch.dict(os.environ, {
                "KOVAX_DATA_DIR": str(Path(self.tmp) / "override"),
                "HERMES_HOME": str(Path(self.tmp) / "home"),
            }):
                # Helper wins even when test overrides are set.
                self.assertEqual(self.S.resolve_data_dir(), helper_dir)

    def test_data_dir_env_fallback_and_clear_error(self):
        # When the helper is unavailable, KOVAX_DATA_DIR wins, then HERMES_HOME.
        with mock.patch.dict(sys.modules, {"plugins": None, "plugins.plugin_storage": None}):
            with mock.patch.dict(os.environ, {
                "KOVAX_DATA_DIR": str(Path(self.tmp) / "override"),
                "HERMES_HOME": str(Path(self.tmp) / "home"),
            }):
                self.assertEqual(self.S.resolve_data_dir(), Path(self.tmp) / "override")
            home = Path(self.tmp) / "home"
            env = {k: v for k, v in os.environ.items() if k not in ("KOVAX_DATA_DIR", "HERMES_HOME")}
            env["HERMES_HOME"] = str(home)
            with mock.patch.dict(os.environ, env, clear=True):
                self.assertEqual(self.S.resolve_data_dir(), home / "plugin-data" / "kovax")
            # Neither helper nor env overrides: clear RuntimeError, no hardcoded
            # LOCALAPPDATA/Windows fallback even when LOCALAPPDATA is present.
            env2 = {k: v for k, v in os.environ.items() if k not in ("KOVAX_DATA_DIR", "HERMES_HOME")}
            env2["LOCALAPPDATA"] = str(Path(self.tmp) / "should-not-be-used")
            with mock.patch.dict(os.environ, env2, clear=True):
                with self.assertRaises(RuntimeError) as ctx:
                    self.S.resolve_data_dir()
                msg = str(ctx.exception).lower()
                self.assertIn("unavailable", msg)
                self.assertIn("plugin_data_dir", msg)
                self.assertIn("hermes_home", msg)
                self.assertNotIn("should-not-be-used", msg)

    def test_consistency_cache_warm_and_cold_paths(self):
        from datetime import date
        svc = self.core.get_service()
        A = H.load_analytics()
        for i in range(3):
            res = svc.submit_run(H.make_submission(
                run_uid=f"cv-cache-run-{i:04d}", sid="static-grid", mode="free",
                score=10000 + i * 100, accuracy=85.0,
            ))
            self.assertTrue(res["ok"])
        defs = self.core._defs(self.store)
        with self.store.connection() as conn:
            warm = svc._analytics_rows(self.store, conn)
        self.assertTrue(all("consistency_cv" in r for r in warm[-3:]))
        for r in warm[-3:]:
            self.assertIsNotNone(r["consistency_cv"])
            self.assertAlmostEqual(float(r["consistency_cv"]), 0.0, places=6)
        skills_warm = A.compute_skills(defs, warm, date.today())
        self.assertEqual(skills_warm["scores"]["consistency"], 100.0)
        # Simulate a cold process: cache empty -> segments_for_ids fallback computes same CV.
        self.store._consistency_cv_cache.clear()
        with self.store.connection() as conn:
            cold = svc._analytics_rows(self.store, conn)
        skills_cold = A.compute_skills(defs, cold, date.today())
        self.assertEqual(skills_warm, skills_cold)
        self.assertEqual(len(self.store._consistency_cv_cache), 3)

    def test_tests_isolated_per_temp_env(self):
        tmp2 = H.set_temp_env()
        try:
            self.assertNotEqual(H.db_path(), Path(self.tmp) / "plugin-data" / "kovax" / "kovax.db")
            self.assertTrue(str(H.db_path()).startswith(str(tmp2)))
            self.assertEqual(H.load_store().resolve_data_dir(), tmp2 / "plugin-data" / "kovax")
        finally:
            H.cleanup_env(tmp2)
            # restore the main test env vars for tearDown
            os.environ["HERMES_HOME"] = str(self.tmp)
            os.environ["KOVAX_DATA_DIR"] = str(Path(self.tmp) / "plugin-data" / "kovax")


if __name__ == "__main__":
    unittest.main()
