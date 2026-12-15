import json
import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _helpers as H

P = H.PREFIX


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.tmp = H.set_temp_env()
        self.core = H.load_core()
        self.client = H.make_client()

    def tearDown(self):
        H.cleanup_env(self.tmp)

    def post_run(self, sid="static-grid", uid=None, mode="free", duration_ms=60000, elapsed_ms=60000,
                 score=12000, accuracy=85.0, **overrides):
        body = H.make_submission(sid=sid, run_uid=uid, mode=mode, duration_ms=duration_ms,
                                 elapsed_ms=elapsed_ms, score=score, accuracy=accuracy, **overrides)
        return self.client.post(P + "/runs", json=body)

    # ---- health / bootstrap ------------------------------------------------
    def test_health(self):
        r = self.client.get(P + "/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json(), {"ok": True, "name": "kovax", "version": "1.0.0", "schema_version": 1})

    def test_bootstrap_empty_shape(self):
        r = self.client.get(P + "/bootstrap")
        self.assertEqual(r.status_code, 200)
        b = r.json()
        for k in ("ok", "version", "schema_version", "server_date", "profile", "scenarios",
                  "routines", "pbs", "recent_runs", "skills", "rank", "benchmark",
                  "daily", "achievements", "weekly", "recommendations"):
            self.assertIn(k, b)
        self.assertTrue(b["ok"])
        self.assertEqual(b["version"], "1.0.0")
        self.assertEqual(b["schema_version"], 1)
        self.assertEqual(b["server_date"], date.today().isoformat())
        self.assertEqual(b["profile"], {"name": "Player", "weekly_goal_min": 120})
        self.assertEqual(len(b["scenarios"]), 32)
        self.assertEqual(len(b["routines"]), 6)
        self.assertEqual(len(b["achievements"]), 18)
        for a in b["achievements"]:
            self.assertIsNone(a["unlocked_at"])
            self.assertIn("name", a)
            self.assertIn("description", a)
        self.assertEqual(b["pbs"], {})
        self.assertEqual(b["recent_runs"], [])
        self.assertEqual(b["rank"]["has_benchmark"], False)
        self.assertEqual(b["rank"]["tier"], "Dormant")
        self.assertIsNone(b["benchmark"]["active"])
        self.assertIsNone(b["benchmark"]["latest"])
        self.assertEqual(b["benchmark"]["recent"], [])
        self.assertFalse(b["daily"]["completed"])
        self.assertEqual(b["daily"]["duration_s"], 60)
        self.assertTrue(b["skills"]["provisional"])
        self.assertEqual(b["skills"]["runs_counted"], 0)
        self.assertTrue(b["recommendations"]["items"])
        # scenario view shape
        sv = b["scenarios"][0]
        for k in ("id", "name", "category", "kind", "camera", "shape", "difficulty", "description",
                  "coach_tip", "tags", "duration_s", "pillars", "par_rate", "params", "scoring",
                  "custom", "base_id", "created_at", "updated_at", "pb", "plays", "last_played_at", "best_rating"):
            self.assertIn(k, sv)
        self.assertFalse(sv["custom"])
        self.assertIsNone(sv["pb"])
        self.assertEqual(sv["plays"], 0)

    def test_scenarios_endpoint(self):
        r = self.client.get(P + "/scenarios")
        b = r.json()
        self.assertTrue(b["ok"])
        self.assertEqual(len(b["scenarios"]), 32)
        self.assertEqual(b["categories"], ["clicking", "flicking", "tracking", "switching",
                                           "precision", "reaction", "speed", "perception"])

    # ---- run submission ----------------------------------------------------
    def test_submit_run_pb_rating_achievements(self):
        r = self.post_run(uid="api-run-0001", score=12000, accuracy=85.0)
        self.assertEqual(r.status_code, 200)
        b = r.json()
        for k in ("ok", "duplicate", "run", "pb", "rating", "new_achievements",
                  "recommendations", "daily", "benchmark", "benchmark_complete"):
            self.assertIn(k, b)
        self.assertTrue(b["ok"])
        self.assertFalse(b["duplicate"])
        # Non-daily modes must return daily: null
        self.assertIsNone(b["daily"])
        self.assertEqual(b["run"]["scenario_id"], "static-grid")
        self.assertEqual(b["run"]["scenario_name"], "Static Grid")
        self.assertEqual(b["run"]["mode"], "free")
        self.assertAlmostEqual(b["run"]["score"], 12000.0)
        self.assertTrue(b["pb"]["is_pb"])
        self.assertIsNone(b["pb"]["before"])
        self.assertEqual(b["pb"]["after"], 12000.0)
        self.assertIsNone(b["pb"]["score_delta"])
        self.assertGreater(b["rating"]["scenario_rating"], 0)
        self.assertLess(b["rating"]["scenario_rating"], 100)
        self.assertEqual(set(b["rating"]["skills"].keys()),
                         {"flicking", "clicking", "tracking", "switching", "precision", "reaction", "speed", "consistency"})
        self.assertTrue(b["rating"]["provisional"])
        ach_ids = [a["id"] for a in b["new_achievements"]]
        self.assertIn("first_contact", ach_ids)
        self.assertIn("sharpshooter", ach_ids)
        self.assertTrue(b["recommendations"]["items"])
        self.assertIsNone(b["benchmark"])
        self.assertFalse(b["benchmark_complete"])
        self.assertIsInstance(b["insights"], list)

    def test_daily_payload_only_for_daily_mode(self):
        # free (normal + duplicate) -> daily null
        free_body = H.make_submission(uid="daily-null-free-0001", sid="static-grid", mode="free", score=10000)
        free = self.client.post(P + "/runs", json=free_body)
        self.assertEqual(free.status_code, 200, free.text)
        self.assertIsNone(free.json()["daily"])
        free_dup = self.client.post(P + "/runs", json=free_body)
        self.assertEqual(free_dup.status_code, 200, free_dup.text)
        self.assertTrue(free_dup.json()["duplicate"])
        self.assertIsNone(free_dup.json()["daily"])
        # routine (normal + duplicate) -> daily null
        routine = self.client.post(P + "/routines", json={
            "name": "Daily Null Routine",
            "items": [{"scenario_id": "static-grid", "duration_s": 60, "rounds": 1}],
        }).json()["routine"]
        routine_body = H.make_submission(uid="daily-null-routine-0001", sid="static-grid",
                                         mode="routine", duration_ms=60000, score=9000,
                                         routine_id=routine["id"])
        rr = self.client.post(P + "/runs", json=routine_body)
        self.assertEqual(rr.status_code, 200, rr.text)
        self.assertIsNone(rr.json()["daily"])
        rr_dup = self.client.post(P + "/runs", json=routine_body)
        self.assertTrue(rr_dup.json()["duplicate"])
        self.assertIsNone(rr_dup.json()["daily"])
        # benchmark (normal + duplicate) -> daily null
        attempt = self.client.post(P + "/benchmarks/start").json()["benchmark"]
        bench_body = H.make_submission(uid="daily-null-bench-0001", sid="static-grid",
                                       mode="benchmark", score=10000, benchmark_id=attempt["id"])
        br = self.client.post(P + "/runs", json=bench_body)
        self.assertEqual(br.status_code, 200, br.text)
        self.assertIsNone(br.json()["daily"])
        br_dup = self.client.post(P + "/runs", json=bench_body)
        self.assertEqual(br_dup.status_code, 200, br_dup.text)
        self.assertTrue(br_dup.json()["duplicate"])
        self.assertIsNone(br_dup.json()["daily"])
        # daily (normal + duplicate) -> daily completion object
        daily = self.client.get(P + "/bootstrap").json()["daily"]
        today = date.today().isoformat()
        daily_body = H.make_submission(uid="daily-null-daily-0001", sid=daily["scenario_id"],
                                       mode="daily", score=7000, daily_date=today)
        dr = self.client.post(P + "/runs", json=daily_body)
        self.assertEqual(dr.status_code, 200, dr.text)
        db = dr.json()
        self.assertIsNotNone(db["daily"])
        self.assertTrue(db["daily"]["completed"])
        self.assertEqual(db["daily"]["score"], 7000.0)
        dr_dup = self.client.post(P + "/runs", json=daily_body)
        self.assertEqual(dr_dup.status_code, 200, dr_dup.text)
        dd = dr_dup.json()
        self.assertTrue(dd["duplicate"])
        self.assertIsNotNone(dd["daily"])
        self.assertTrue(dd["daily"]["completed"])
        self.assertEqual(dd["daily"]["date"], today)
        self.assertEqual(dd["daily"]["score"], 7000.0)

    def test_pb_progression_and_ineligible_short_run(self):
        r1 = self.post_run(uid="pb-run-0001", score=10000).json()
        self.assertTrue(r1["pb"]["is_pb"])
        self.assertEqual(r1["pb"]["after"], 10000.0)
        r2 = self.post_run(uid="pb-run-0002", score=14000, accuracy=90.0).json()
        self.assertTrue(r2["pb"]["is_pb"])
        self.assertEqual(r2["pb"]["before"], 10000.0)
        self.assertEqual(r2["pb"]["after"], 14000.0)
        self.assertEqual(r2["pb"]["score_delta"], 4000.0)
        self.assertEqual(r2["pb"]["accuracy_before"], 85.0)
        self.assertEqual(r2["pb"]["accuracy_delta"], 5.0)
        r3 = self.post_run(uid="pb-run-0003", score=9000).json()
        self.assertFalse(r3["pb"]["is_pb"])
        self.assertEqual(r3["pb"]["before"], 14000.0)
        self.assertEqual(r3["pb"]["after"], 14000.0)
        self.assertEqual(r3["pb"]["score_delta"], -5000.0)
        # short 10 s run: saved but not PB-eligible, rating provisional
        r4 = self.post_run(uid="pb-run-0004", duration_ms=10000, elapsed_ms=10000, score=99999).json()
        self.assertFalse(r4["pb"]["is_pb"])
        self.assertIsNone(r4["pb"]["before"])
        self.assertIsNone(r4["pb"]["after"])
        self.assertTrue(r4["rating"]["provisional"])
        # bootstrap pbs still 14000
        b = self.client.get(P + "/bootstrap").json()
        self.assertEqual(b["pbs"]["static-grid"]["score"], 14000.0)
        self.assertEqual(len(b["recent_runs"]), 4)

    def test_submit_endless_run(self):
        r = self.post_run(uid="endless-0001", duration_ms=0, elapsed_ms=30000, score=8000)
        self.assertEqual(r.status_code, 200)
        b = r.json()
        self.assertEqual(b["run"]["duration_ms"], 0)
        self.assertEqual(b["run"]["elapsed_ms"], 30000)
        self.assertTrue(b["pb"]["is_pb"])
        # rating uses elapsed as the effective duration
        self.assertGreater(b["rating"]["scenario_rating"], 0)
        # too short endless rejected
        r2 = self.post_run(uid="endless-0002", duration_ms=0, elapsed_ms=4000, score=1000)
        self.assertEqual(r2.status_code, 400)
        self.assertEqual(r2.json()["code"], "validation_error")

    def test_endless_float_elapsed_accepted_not_pb_under_15s(self):
        elapsed = 8000.000000000225
        body = H.make_submission(uid="endless-float-0001", duration_ms=0,
                                 elapsed_ms=elapsed, score=5000)
        body["summary"]["elapsed_ms"] = elapsed  # float drift as posted by the engine
        r = self.client.post(P + "/runs", json=body)
        self.assertEqual(r.status_code, 200, r.text)
        b = r.json()
        self.assertTrue(b["ok"])
        self.assertFalse(b["duplicate"])
        self.assertEqual(b["run"]["duration_ms"], 0)
        self.assertEqual(b["run"]["elapsed_ms"], 8000)
        self.assertIsInstance(b["run"]["elapsed_ms"], int)
        # < 15 s endless run is saved but PB-ineligible
        self.assertFalse(b["pb"]["is_pb"])
        self.assertIsNone(b["pb"]["before"])
        self.assertIsNone(b["pb"]["after"])
        self.assertTrue(b["rating"]["provisional"])
        detail = self.client.get(P + f"/runs/{b['run']['id']}").json()["run"]
        self.assertEqual(detail["summary"]["elapsed_ms"], 8000)
        self.assertIsInstance(detail["summary"]["elapsed_ms"], int)
        self.assertEqual(detail["elapsed_ms"], 8000)

    def test_endless_float_elapsed_over_15s_eligible_pb(self):
        elapsed = 20000.000000000004
        body = H.make_submission(uid="endless-float-0002", duration_ms=0,
                                 elapsed_ms=elapsed, score=9000)
        body["summary"]["elapsed_ms"] = elapsed
        r = self.client.post(P + "/runs", json=body)
        self.assertEqual(r.status_code, 200, r.text)
        b = r.json()
        self.assertEqual(b["run"]["elapsed_ms"], 20000)
        self.assertTrue(b["pb"]["is_pb"])
        self.assertEqual(b["pb"]["after"], 9000.0)
        # profile itself is provisional with fewer than 3 runs; the run was PB-eligible
        self.assertTrue(b["rating"]["provisional"])
        # a second, lower endless run is not a PB
        body2 = H.make_submission(uid="endless-float-0003", duration_ms=0,
                                  elapsed_ms=16000.6, score=4000)
        body2["summary"]["elapsed_ms"] = 16000.6
        r2 = self.client.post(P + "/runs", json=body2)
        self.assertEqual(r2.status_code, 200, r2.text)
        b2 = r2.json()
        self.assertEqual(b2["run"]["elapsed_ms"], 16001)  # rounded at the boundary
        self.assertFalse(b2["pb"]["is_pb"])
        self.assertEqual(b2["pb"]["after"], 9000.0)

    def test_timed_run_float_elapsed_drift_accepted(self):
        elapsed = 60000.0000000001
        body = H.make_submission(uid="timed-float-0001", duration_ms=60000,
                                 elapsed_ms=elapsed, score=10000)
        body["summary"]["elapsed_ms"] = elapsed
        r = self.client.post(P + "/runs", json=body)
        self.assertEqual(r.status_code, 200, r.text)
        b = r.json()
        self.assertEqual(b["run"]["elapsed_ms"], 60000)
        self.assertIsInstance(b["run"]["elapsed_ms"], int)
        # timed rules still apply: elapsed far above duration+2500 is rejected
        r_over = self.post_run(uid="timed-float-0002", duration_ms=60000, elapsed_ms=65000, score=10000)
        self.assertEqual(r_over.status_code, 400)

    def test_elapsed_rejects_nan_inf_negative_and_oversize(self):
        bad_values = [float("nan"), float("inf"), float("-inf"), -1, -0.5, 86400001, 1e12]
        for i, val in enumerate(bad_values):
            body = H.make_submission(uid=f"elapsed-bad-{i:04d}", duration_ms=0, elapsed_ms=8000, score=5000)
            body["summary"]["elapsed_ms"] = val
            content = json.dumps(body).encode("utf-8")  # emits NaN / Infinity tokens
            r = self.client.post(P + "/runs", content=content,
                                 headers={"content-type": "application/json"})
            self.assertEqual(r.status_code, 400, f"{val!r} -> {r.status_code} {r.text}")
            self.assertEqual(r.json()["code"], "validation_error")
            self.assertFalse(r.json()["ok"])
        self.assertEqual(self.client.get(P + "/runs").json()["total"], 0)

    def test_duplicate_run_uid(self):
        body = H.make_submission(uid="dup-run-0001", score=12000)
        r1 = self.client.post(P + "/runs", json=body)
        self.assertEqual(r1.status_code, 200)
        self.assertFalse(r1.json()["duplicate"])
        r2 = self.client.post(P + "/runs", json=body)
        self.assertEqual(r2.status_code, 200)
        b2 = r2.json()
        self.assertTrue(b2["duplicate"])
        self.assertEqual(b2["run"]["id"], r1.json()["run"]["id"])
        self.assertEqual(b2["new_achievements"], [])
        self.assertEqual(b2["pb"]["after"], 12000.0)
        self.assertTrue(b2["pb"]["is_pb"])
        self.assertIsNone(b2["pb"]["before"])
        self.assertIsNone(b2["benchmark"])
        runs = self.client.get(P + "/runs").json()
        self.assertEqual(runs["total"], 1)

    def test_validation_errors(self):
        # not an object / empty body / invalid json
        self.assertEqual(self.client.post(P + "/runs", content=b"[]", headers={"content-type": "application/json"}).status_code, 400)
        self.assertEqual(self.client.post(P + "/runs", content=b"{bad", headers={"content-type": "application/json"}).status_code, 400)
        self.assertEqual(self.client.post(P + "/runs").status_code, 400)
        # bad run_uid
        for uid in ("short", "a" * 65, "bad uid!!"):
            r = self.post_run(uid=uid)
            self.assertEqual(r.status_code, 400, uid)
            self.assertEqual(r.json()["code"], "validation_error")
            self.assertFalse(r.json()["ok"])
        # unknown mode
        r = self.post_run(uid="val-run-0001", mode="ranked")
        self.assertEqual(r.status_code, 400)
        # unknown scenario
        r = self.post_run(sid="no-such-scenario", uid="val-run-0002")
        self.assertEqual(r.status_code, 400)
        # bad duration
        r = self.post_run(uid="val-run-0003", duration_ms=3000, elapsed_ms=3000)
        self.assertEqual(r.status_code, 400)
        # elapsed out of bounds
        r = self.post_run(uid="val-run-0004", duration_ms=60000, elapsed_ms=10000)
        self.assertEqual(r.status_code, 400)
        r = self.post_run(uid="val-run-0005", duration_ms=60000, elapsed_ms=70000)
        self.assertEqual(r.status_code, 400)
        # summary missing field
        body = H.make_submission(uid="val-run-0006")
        del body["summary"]["score"]
        r = self.client.post(P + "/runs", json=body)
        self.assertEqual(r.status_code, 400)
        self.assertIn("summary.score", r.json()["error"])
        # summary wrong type
        body = H.make_submission(uid="val-run-0007")
        body["summary"]["kills"] = "many"
        r = self.client.post(P + "/runs", json=body)
        self.assertEqual(r.status_code, 400)
        # summary out of range
        body = H.make_submission(uid="val-run-0008")
        body["summary"]["accuracy"] = 150
        self.assertEqual(self.client.post(P + "/runs", json=body).status_code, 400)
        body = H.make_submission(uid="val-run-0009")
        body["summary"]["score"] = 6000000
        self.assertEqual(self.client.post(P + "/runs", json=body).status_code, 400)
        # segments too many
        body = H.make_submission(uid="val-run-0010")
        body["summary"]["segments"] = [{"i": 0, "score": 1}] * 701
        self.assertEqual(self.client.post(P + "/runs", json=body).status_code, 400)
        # routine mode missing routine
        body = H.make_submission(uid="val-run-0011", mode="routine")
        self.assertEqual(self.client.post(P + "/runs", json=body).status_code, 400)
        body = H.make_submission(uid="val-run-0012", mode="routine", routine_id="nope")
        self.assertEqual(self.client.post(P + "/runs", json=body).status_code, 400)

    def test_body_cap_413(self):
        big = b'{"run_uid":"' + b"a" * 270000 + b'"}'
        r = self.client.post(P + "/runs", content=big, headers={"content-type": "application/json"})
        self.assertEqual(r.status_code, 413)
        self.assertEqual(r.json()["code"], "too_large")
        self.assertFalse(r.json()["ok"])
        # applies to other write endpoints too
        r2 = self.client.post(P + "/custom", content=b'{"x":"' + b"b" * 270000 + b'"}',
                              headers={"content-type": "application/json"})
        self.assertEqual(r2.status_code, 413)

    # ---- runs list / detail / progress ------------------------------------
    def test_runs_list_and_detail(self):
        self.post_run(uid="list-run-0001", sid="static-grid", score=10000)
        r2 = self.post_run(uid="list-run-0002", sid="flick-gate", score=11000).json()
        rid = r2["run"]["id"]
        r = self.client.get(P + "/runs")
        b = r.json()
        self.assertEqual(r.status_code, 200)
        self.assertEqual(b["total"], 2)
        self.assertEqual(b["limit"], 50)
        self.assertEqual(b["offset"], 0)
        self.assertEqual(b["runs"][0]["id"], rid)  # newest first
        for k in ("id", "run_uid", "scenario_id", "scenario_name", "category", "mode", "run_date",
                  "created_at", "duration_ms", "elapsed_ms", "score", "accuracy", "kills", "rating",
                  "is_pb", "tier", "routine_id", "benchmark_id"):
            self.assertIn(k, b["runs"][0])
        # filters
        filt = self.client.get(P + "/runs?category=flicking").json()
        self.assertEqual(filt["total"], 1)
        self.assertEqual(filt["runs"][0]["scenario_id"], "flick-gate")
        filt2 = self.client.get(P + "/runs?scenario_id=static-grid").json()
        self.assertEqual(filt2["total"], 1)
        page = self.client.get(P + "/runs?limit=1&offset=1").json()
        self.assertEqual(page["total"], 2)
        self.assertEqual(len(page["runs"]), 1)
        self.assertEqual(page["runs"][0]["run_uid"], "list-run-0001")
        # detail
        detail = self.client.get(P + f"/runs/{rid}").json()
        self.assertTrue(detail["ok"])
        run = detail["run"]
        self.assertEqual(run["id"], rid)
        self.assertIn("summary", run)
        self.assertIn("segments", run)
        self.assertIn("settings", run)
        self.assertEqual(len(run["segments"]), 60)
        self.assertEqual(len(run["summary"]["segments"]), 60)
        self.assertEqual(run["settings"]["cm360"], 30.0)
        self.assertEqual(run["settings"]["dpi"], 800)
        # invalid filters
        self.assertEqual(self.client.get(P + "/runs?category=nope").status_code, 400)
        self.assertEqual(self.client.get(P + "/runs?mode=nope").status_code, 400)
        self.assertEqual(self.client.get(P + "/runs?limit=0").status_code, 400)
        self.assertEqual(self.client.get(P + "/runs?limit=abc").status_code, 400)
        self.assertEqual(self.client.get(P + "/runs?offset=-1").status_code, 400)
        self.assertEqual(self.client.get(P + "/runs?days=0").status_code, 400)
        self.assertEqual(self.client.get(P + "/runs?scenario_id=unknown-scenario").status_code, 400)
        # missing / non-int run
        r404 = self.client.get(P + "/runs/99999")
        self.assertEqual(r404.status_code, 404)
        self.assertEqual(r404.json()["code"], "not_found")
        self.assertEqual(self.client.get(P + "/runs/not-a-number").status_code, 404)

    def test_progress(self):
        self.post_run(uid="prog-run-0001", sid="static-grid", score=10000, accuracy=80.0)
        self.post_run(uid="prog-run-0002", sid="flick-gate", score=11000, accuracy=90.0)
        r = self.client.get(P + "/progress?days=30")
        b = r.json()
        self.assertEqual(r.status_code, 200)
        self.assertTrue(b["ok"])
        self.assertEqual(b["days"], 30)
        self.assertEqual(len(b["daily"]), 1)
        today = date.today().isoformat()
        d = b["daily"][0]
        self.assertEqual(d["date"], today)
        self.assertEqual(d["runs"], 2)
        self.assertEqual(d["minutes"], 2.0)
        self.assertEqual(d["avg_accuracy"], 85.0)
        self.assertEqual(d["total_kills"], 160)
        self.assertEqual(d["total_score_rate"], 21000.0)
        self.assertEqual(len(b["categories"]), 8)
        cats = {c["category"]: c for c in b["categories"]}
        self.assertEqual(cats["clicking"]["runs"], 1)
        self.assertEqual(cats["flicking"]["runs"], 1)
        self.assertEqual(cats["tracking"]["runs"], 0)
        self.assertEqual(cats["clicking"]["best_score"], 10000.0)
        self.assertTrue(b["pbs_recent"])
        self.assertEqual(len(b["pbs_recent"]), 2)
        self.assertEqual(b["activity_dates"], [today])
        # all-time and invalid
        self.assertEqual(self.client.get(P + "/progress?days=0").json()["days"], 0)
        self.assertEqual(self.client.get(P + "/progress?days=abc").status_code, 400)
        self.assertEqual(self.client.get(P + "/progress?days=-1").status_code, 400)
        self.assertEqual(self.client.get(P + "/progress?days=4000").status_code, 400)

    # ---- recommendations / profile ----------------------------------------
    def test_recommendations_endpoint(self):
        r = self.client.get(P + "/recommendations")
        b = r.json()
        self.assertEqual(r.status_code, 200)
        self.assertTrue(b["ok"])
        self.assertEqual(b["minutes"], 15)
        self.assertTrue(b["items"])
        self.assertIn("summary", b)
        for item in b["items"]:
            self.assertIn(item["phase"], ("warmup", "focus", "cooldown"))
        # clamped minutes
        b2 = self.client.get(P + "/recommendations?minutes=1").json()
        self.assertEqual(b2["minutes"], 5)
        b3 = self.client.get(P + "/recommendations?minutes=999").json()
        self.assertEqual(b3["minutes"], 120)
        b4 = self.client.get(P + "/recommendations?minutes=20&focus=tracking").json()
        self.assertEqual(b4["minutes"], 20)
        self.assertEqual(b4["focus"], "tracking")
        self.assertEqual(self.client.get(P + "/recommendations?minutes=abc").status_code, 400)
        self.assertEqual(self.client.get(P + "/recommendations?focus=bogus").status_code, 400)

    def test_profile_update(self):
        r = self.client.put(P + "/profile", json={"name": "  Nova  ", "weekly_goal_min": 240})
        self.assertEqual(r.status_code, 200)
        b = r.json()
        self.assertEqual(b["profile"], {"name": "Nova", "weekly_goal_min": 240})
        self.assertEqual(self.client.get(P + "/bootstrap").json()["profile"]["name"], "Nova")
        # partial updates
        b2 = self.client.put(P + "/profile", json={"weekly_goal_min": 500}).json()
        self.assertEqual(b2["profile"], {"name": "Nova", "weekly_goal_min": 500})
        b3 = self.client.put(P + "/profile", json={"name": "Ace"}).json()
        self.assertEqual(b3["profile"], {"name": "Ace", "weekly_goal_min": 500})
        for bad in ({}, {"name": ""}, {"name": "x" * 33}, {"name": 5},
                    {"weekly_goal_min": 10}, {"weekly_goal_min": 1001}, {"weekly_goal_min": "120"},
                    {"weekly_goal_min": True}):
            resp = self.client.put(P + "/profile", json=bad)
            self.assertEqual(resp.status_code, 400, bad)
            self.assertEqual(resp.json()["code"], "validation_error")

    # ---- benchmarks --------------------------------------------------------
    def test_benchmark_full_flow_order_and_completion(self):
        start = self.client.post(P + "/benchmarks/start")
        self.assertEqual(start.status_code, 200)
        attempt = start.json()["benchmark"]
        self.assertEqual(attempt["scenario_ids"], [
            "static-grid", "flick-gate", "popcorn-rush", "micro-flick", "smooth-orbit",
            "reactive-strafe", "switchyard", "strafe-duel", "reflex-gate",
        ])
        self.assertEqual(attempt["next_index"], 0)
        self.assertEqual(attempt["next_scenario_id"], "static-grid")
        self.assertEqual(attempt["duration_s"], 60)
        bid = attempt["id"]
        # wrong benchmark id
        r_wrong = self.post_run(sid="static-grid", uid="bench-wrong-0001", mode="benchmark",
                                score=12000, benchmark_id=bid + 999)
        self.assertEqual(r_wrong.status_code, 409)
        # out of order scenario
        r_order = self.post_run(sid="flick-gate", uid="bench-order-0001", mode="benchmark",
                                score=12000, benchmark_id=bid)
        self.assertEqual(r_order.status_code, 409)
        self.assertEqual(r_order.json()["code"], "out_of_order")
        # benchmark duration must be 60000
        r_dur = self.post_run(sid="static-grid", uid="bench-dur-0001", mode="benchmark",
                              duration_ms=30000, elapsed_ms=30000, score=12000, benchmark_id=bid)
        self.assertEqual(r_dur.status_code, 400)
        # first task
        r1 = self.post_run(sid="static-grid", uid="bench-run-0001", mode="benchmark",
                           score=12000, benchmark_id=bid)
        self.assertEqual(r1.status_code, 200)
        b1 = r1.json()
        self.assertIsNone(b1["benchmark"])
        self.assertFalse(b1["benchmark_complete"])
        self.assertEqual(b1["run"]["benchmark_id"], bid)
        self.assertIsNone(b1["run"]["tier"])
        # resume returns the same active attempt
        resume = self.client.post(P + "/benchmarks/start").json()["benchmark"]
        self.assertEqual(resume["id"], bid)
        self.assertEqual(resume["next_index"], 1)
        self.assertEqual(resume["next_scenario_id"], "flick-gate")
        self.assertEqual(len(resume["done"]), 1)
        # submit remaining 8 in order
        order = attempt["scenario_ids"]
        last = None
        for i, sid in enumerate(order[1:], start=2):
            last = self.post_run(sid=sid, uid=f"bench-run-{i:04d}", mode="benchmark",
                                 score=13000, benchmark_id=bid)
            self.assertEqual(last.status_code, 200, sid)
            if i < len(order):
                self.assertFalse(last.json()["benchmark_complete"])
            else:
                self.assertTrue(last.json()["benchmark_complete"])
        # the last submission is the 9th task and completes the attempt
        final = last.json()
        self.assertTrue(final["benchmark_complete"])
        self.assertIsNotNone(final["benchmark"])
        bench = final["benchmark"]
        for k in ("id", "completed_at", "score", "tier", "tier_index", "next_tier",
                  "next_at", "pillars", "run_ids", "task_scores"):
            self.assertIn(k, bench)
        self.assertEqual(len(bench["run_ids"]), 9)
        self.assertEqual(len(bench["task_scores"]), 9)
        self.assertEqual(set(bench["pillars"].keys()),
                         {"flicking", "clicking", "tracking", "switching", "precision", "reaction", "speed", "consistency"})
        self.assertGreater(bench["score"], 0)
        self.assertNotEqual(bench["tier"], "Dormant")
        self.assertEqual(final["run"]["tier"], bench["tier"])
        # no active attempt now
        overview = self.client.get(P + "/benchmarks").json()
        self.assertIsNone(overview["active"])
        self.assertEqual(overview["latest"]["id"], bid)
        self.assertTrue(overview["recent"])
        # bootstrap rank reflects latest benchmark
        bs = self.client.get(P + "/bootstrap").json()
        self.assertTrue(bs["rank"]["has_benchmark"])
        self.assertEqual(bs["rank"]["tier"], bench["tier"])
        self.assertEqual(bs["benchmark"]["latest"]["id"], bid)
        # tier-up achievement unlocked on completion
        unlocked = {a["id"]: a for a in bs["achievements"]}
        self.assertIsNotNone(unlocked["tier_up"]["unlocked_at"])

    def test_benchmark_resume_and_abandon(self):
        a1 = self.client.post(P + "/benchmarks/start").json()["benchmark"]
        r = self.post_run(sid="static-grid", uid="bench-ab-0001", mode="benchmark",
                          score=12000, benchmark_id=a1["id"])
        self.assertEqual(r.status_code, 200)
        a2 = self.client.post(P + "/benchmarks/start").json()["benchmark"]
        self.assertEqual(a2["id"], a1["id"])
        self.assertEqual(a2["next_index"], 1)
        # abandon
        d = self.client.delete(P + "/benchmarks/active")
        self.assertEqual(d.status_code, 200)
        self.assertTrue(d.json()["abandoned"])
        self.assertFalse(self.client.delete(P + "/benchmarks/active").json()["abandoned"])
        # old benchmark id is rejected now
        r2 = self.post_run(sid="flick-gate", uid="bench-ab-0002", mode="benchmark",
                           score=12000, benchmark_id=a1["id"])
        self.assertEqual(r2.status_code, 409)
        # starting again creates a fresh attempt
        a3 = self.client.post(P + "/benchmarks/start").json()["benchmark"]
        self.assertNotEqual(a3["id"], a1["id"])
        self.assertEqual(a3["next_index"], 0)
        # partial run remains in history
        hist = self.client.get(P + "/runs?mode=benchmark").json()
        self.assertEqual(hist["total"], 1)

    # ---- daily spark -------------------------------------------------------
    def test_daily_spark_submission_and_replay(self):
        bs = self.client.get(P + "/bootstrap").json()
        daily = bs["daily"]
        today = date.today().isoformat()
        self.assertEqual(daily["date"], today)
        daily_sid = daily["scenario_id"]
        other_sid = "static-grid" if daily_sid != "static-grid" else "flick-gate"
        # wrong date
        r_bad_date = self.post_run(sid=daily_sid, uid="daily-bad-0001", mode="daily",
                                   score=5000, daily_date="2020-01-01")
        self.assertEqual(r_bad_date.status_code, 400)
        # wrong scenario
        r_bad_sid = self.post_run(sid=other_sid, uid="daily-bad-0002", mode="daily",
                                  score=5000, daily_date=today)
        self.assertEqual(r_bad_sid.status_code, 400)
        # missing daily_date
        body = H.make_submission(sid=daily_sid, uid="daily-bad-0003", mode="daily", score=5000)
        body["daily_date"] = None
        self.assertEqual(self.client.post(P + "/runs", json=body).status_code, 400)
        # valid daily run: server overrides seed and duration
        body = H.make_submission(sid=daily_sid, uid="daily-run-0001", mode="daily",
                                 score=5000, daily_date=today)
        body["seed"] = 999
        body["duration_ms"] = 60000
        body["summary"]["seed"] = 999
        r = self.client.post(P + "/runs", json=body)
        self.assertEqual(r.status_code, 200)
        b = r.json()
        self.assertTrue(b["daily"]["completed"])
        self.assertEqual(b["daily"]["date"], today)
        self.assertEqual(b["daily"]["score"], 5000.0)
        self.assertEqual(b["daily"]["streak_days"], 1)
        self.assertEqual(b["run"]["mode"], "daily")
        self.assertIsNone(b["pb"]["after"])
        self.assertFalse(b["pb"]["is_pb"])
        detail = self.client.get(P + f"/runs/{b['run']['id']}").json()["run"]
        self.assertEqual(detail["summary"]["seed"], daily["seed"])
        # replay with higher score keeps best, streak stays 1
        r2 = self.post_run(sid=daily_sid, uid="daily-run-0002", mode="daily",
                           score=8000, daily_date=today).json()
        self.assertEqual(r2["daily"]["score"], 8000.0)
        self.assertEqual(r2["daily"]["streak_days"], 1)
        # replay lower doesn't reduce best
        r3 = self.post_run(sid=daily_sid, uid="daily-run-0003", mode="daily",
                           score=3000, daily_date=today).json()
        self.assertEqual(r3["daily"]["score"], 8000.0)
        self.assertEqual(self.client.get(P + "/bootstrap").json()["daily"]["score"], 8000.0)
        # achievement for completing daily exists (not necessarily unlocked yet at 5)
        unlocked = {a["id"]: a for a in self.client.get(P + "/bootstrap").json()["achievements"]}
        self.assertIsNone(unlocked["daily_devotee"]["unlocked_at"])
        # non-daily run does not mark daily
        self.assertEqual(self.client.get(P + "/bootstrap").json()["daily"]["completed"], True)

    # ---- routines ----------------------------------------------------------
    def test_routines_crud_and_validation(self):
        listing = self.client.get(P + "/routines").json()
        self.assertEqual(len(listing["routines"]), 6)
        self.assertTrue(all(r["builtin"] for r in listing["routines"]))
        for r in listing["routines"]:
            self.assertIn("total_s", r)
            self.assertTrue(all("name" in it for it in r["items"]))
        payload = {
            "name": "My Precision Plan",
            "description": "short focused block",
            "items": [
                {"scenario_id": "static-micro", "duration_s": 30, "rounds": 2},
                {"scenario_id": "micro-flick", "duration_s": 45, "rounds": 1},
            ],
        }
        r = self.client.post(P + "/routines", json=payload)
        self.assertEqual(r.status_code, 200)
        b = r.json()
        routine = b["routine"]
        self.assertRegex(routine["id"], r"^custom-my-precision-plan-[0-9a-f]{4}$")
        self.assertFalse(routine["builtin"])
        self.assertEqual(routine["total_s"], 105)
        self.assertEqual(routine["items"][0]["name"], "Static Micro")
        # update
        upd = dict(payload, id=routine["id"], name="Updated Plan")
        r2 = self.client.post(P + "/routines", json=upd).json()
        self.assertEqual(r2["routine"]["id"], routine["id"])
        self.assertEqual(r2["routine"]["name"], "Updated Plan")
        # builtin id rejected
        r3 = self.client.post(P + "/routines", json=dict(payload, id="builtin-warmup"))
        self.assertEqual(r3.status_code, 400)
        # update missing custom id -> 404
        r4 = self.client.post(P + "/routines", json=dict(payload, id="custom-missing-0000"))
        self.assertEqual(r4.status_code, 404)
        # invalid payloads
        bads = [
            dict(payload, name=""),
            dict(payload, name="x" * 61),
            dict(payload, description="x" * 201),
            dict(payload, items=[]),
            dict(payload, items=[{"scenario_id": "static-grid", "duration_s": 20, "rounds": 1}]),
            dict(payload, items=[{"scenario_id": "static-grid", "duration_s": 30, "rounds": 0}]),
            dict(payload, items=[{"scenario_id": "static-grid", "duration_s": 30, "rounds": 6}]),
            dict(payload, items=[{"scenario_id": "nope", "duration_s": 30, "rounds": 1}]),
            dict(payload, items=[{"scenario_id": "static-grid", "duration_s": 30, "rounds": 1}] * 13),
            dict(payload, items="notalist"),
        ]
        for i, bad in enumerate(bads):
            resp = self.client.post(P + "/routines", json=bad)
            self.assertEqual(resp.status_code, 400, f"bad payload {i}")
        # delete builtin -> 400; missing -> 404; custom -> ok
        self.assertEqual(self.client.delete(P + "/routines/builtin-warmup").status_code, 400)
        self.assertEqual(self.client.delete(P + "/routines/custom-nope-0000").status_code, 404)
        d = self.client.delete(P + f"/routines/{routine['id']}")
        self.assertEqual(d.status_code, 200)
        self.assertTrue(d.json()["ok"])
        self.assertEqual(len(self.client.get(P + "/routines").json()["routines"]), 6)

    # ---- custom lab --------------------------------------------------------
    def test_custom_create_update_and_scenarios_view(self):
        r = self.client.post(P + "/custom", json={
            "name": "Lab Flick", "base_id": "flick-gate",
            "params": {"radius_deg": 9.9, "spawn_cone_deg": 70, "turn_ms": 10, "bogus": True},
            "duration_s": 90, "shape": "diamond",
        })
        self.assertEqual(r.status_code, 200)
        sc = r.json()["scenario"]
        cid = sc["id"]
        self.assertRegex(cid, r"^custom-lab-flick-[0-9a-f]{4}$")
        self.assertEqual(sc["params"]["radius_deg"], 6.0)
        self.assertEqual(sc["params"]["spawn_cone_deg"], 70)
        self.assertEqual(sc["params"]["turn_ms"], 700)  # flick ignores turn_ms
        self.assertEqual(sc["shape"], "diamond")
        self.assertEqual(sc["duration_s"], 90)
        self.assertTrue(sc["custom"])
        self.assertEqual(sc["base_id"], "flick-gate")
        self.assertIsNotNone(sc["created_at"])
        self.assertEqual(sc["pb"], None)
        # appears in /scenarios and bootstrap
        sid_list = [s["id"] for s in self.client.get(P + "/scenarios").json()["scenarios"]]
        self.assertIn(cid, sid_list)
        self.assertEqual(len(sid_list), 33)
        # update
        upd = self.client.post(P + "/custom", json={
            "id": cid, "name": "Lab Flick v2", "base_id": "flick-gate",
            "params": {"radius_deg": 1.2}, "duration_s": 30,
        }).json()["scenario"]
        self.assertEqual(upd["id"], cid)
        self.assertEqual(upd["name"], "Lab Flick v2")
        self.assertEqual(upd["created_at"], sc["created_at"])
        self.assertGreaterEqual(upd["updated_at"], sc["updated_at"])
        # play custom in free mode
        pr = self.post_run(sid=cid, uid="custom-play-0001", score=9000).json()
        self.assertEqual(pr["run"]["scenario_id"], cid)
        self.assertEqual(pr["run"]["scenario_name"], "Lab Flick v2")
        self.assertTrue(pr["pb"]["is_pb"])
        # custom validation errors
        bads = [
            {"name": "x", "base_id": "static-grid", "duration_s": 14},
            {"name": "x", "base_id": "static-grid", "duration_s": 401},
            {"name": "x", "base_id": "nope", "duration_s": 60},
            {"name": "x", "base_id": cid, "duration_s": 60},
            {"name": "", "base_id": "static-grid", "duration_s": 60},
            {"name": "x" * 41, "base_id": "static-grid", "duration_s": 60},
            {"name": "x", "base_id": "static-grid", "duration_s": 60, "shape": "bad"},
            {"name": "x", "base_id": "static-grid", "duration_s": 60, "params": "nope"},
        ]
        for i, bad in enumerate(bads):
            resp = self.client.post(P + "/custom", json=bad)
            self.assertEqual(resp.status_code, 400, f"custom bad {i}")
        # builtin id rejected
        r_b = self.client.post(P + "/custom", json={"id": "static-grid", "name": "x", "base_id": "static-grid", "duration_s": 60})
        self.assertEqual(r_b.status_code, 400)
        r_m = self.client.post(P + "/custom", json={"id": "custom-nope-0000", "name": "x", "base_id": "static-grid", "duration_s": 60})
        self.assertEqual(r_m.status_code, 404)
        # delete builtin -> 400
        self.assertEqual(self.client.delete(P + "/custom/static-grid").status_code, 400)

    def test_custom_share_codes_and_delete_in_use(self):
        sc = self.client.post(P + "/custom", json={
            "name": "Shared One", "base_id": "static-micro",
            "params": {"radius_deg": 1.0, "count": 4}, "duration_s": 45,
        }).json()["scenario"]
        cid = sc["id"]
        enc = self.client.post(P + "/custom/encode", json={"id": cid})
        self.assertEqual(enc.status_code, 200)
        code = enc.json()["code"]
        self.assertTrue(code.startswith("KVX1-"))
        dec = self.client.post(P + "/custom/decode", json={"code": code})
        self.assertEqual(dec.status_code, 200)
        preview = dec.json()["scenario"]
        self.assertEqual(preview["name"], "Shared One")
        self.assertEqual(preview["base_id"], "static-micro")
        self.assertEqual(preview["duration_s"], 45)
        self.assertEqual(preview["shape"], "orb")
        self.assertEqual(preview["params"]["radius_deg"], 1.0)
        self.assertEqual(preview["params"]["count"], 4)
        self.assertNotIn("id", preview)
        # tampered / invalid codes -> 400
        mid = len(code) // 2
        replacement = "A" if code[mid] != "A" else "B"
        bad_code = code[:mid] + replacement + code[mid + 1:]
        self.assertEqual(self.client.post(P + "/custom/decode", json={"code": bad_code}).status_code, 400)
        self.assertEqual(self.client.post(P + "/custom/decode", json={"code": "NOPE"}).status_code, 400)
        self.assertEqual(self.client.post(P + "/custom/decode", json={}).status_code, 400)
        # encode missing / builtin -> error
        self.assertEqual(self.client.post(P + "/custom/encode", json={"id": "static-grid"}).status_code, 400)
        self.assertEqual(self.client.post(P + "/custom/encode", json={"id": "custom-nope-1234"}).status_code, 404)
        # routine references custom scenario
        routine = self.client.post(P + "/routines", json={
            "name": "Uses Custom",
            "items": [{"scenario_id": cid, "duration_s": 30, "rounds": 1}],
        }).json()["routine"]
        # deleting in-use custom -> 409 in_use
        r_del = self.client.delete(P + f"/custom/{cid}")
        self.assertEqual(r_del.status_code, 409)
        self.assertEqual(r_del.json()["code"], "in_use")
        self.assertEqual(self.client.delete(P + f"/custom/{cid}").status_code, 409)
        # delete routine then custom
        self.assertEqual(self.client.delete(P + f"/routines/{routine['id']}").status_code, 200)
        r_del2 = self.client.delete(P + f"/custom/{cid}")
        self.assertEqual(r_del2.status_code, 200)
        self.assertTrue(r_del2.json()["ok"])
        self.assertEqual(self.client.delete(P + f"/custom/{cid}").status_code, 404)

    def test_custom_deleted_run_keeps_name(self):
        sc = self.client.post(P + "/custom", json={"name": "Keep Me", "base_id": "static-grid", "duration_s": 60}).json()["scenario"]
        cid = sc["id"]
        run = self.post_run(sid=cid, uid="keep-name-run-0001", score=7000).json()["run"]
        self.assertEqual(run["scenario_name"], "Keep Me")
        self.assertEqual(self.client.delete(P + f"/custom/{cid}").status_code, 200)
        detail = self.client.get(P + f"/runs/{run['id']}").json()["run"]
        self.assertEqual(detail["scenario_name"], "Keep Me")
        hist = self.client.get(P + f"/runs?scenario_id={cid}")
        # unknown scenario filter after deletion -> 400
        self.assertEqual(hist.status_code, 400)
        exp = self.client.get(P + "/export").json()
        self.assertEqual(exp["runs"][0]["scenario_name"], "Keep Me")

    # ---- export ------------------------------------------------------------
    def test_export_bundle(self):
        self.post_run(uid="exp-run-0001", score=10000)
        sc = self.client.post(P + "/custom", json={"name": "Exp Custom", "base_id": "static-grid", "duration_s": 60}).json()["scenario"]
        self.client.post(P + "/routines", json={"name": "Exp Routine", "items": [{"scenario_id": "static-grid", "duration_s": 30, "rounds": 1}]})
        self.client.put(P + "/profile", json={"name": "Exporter"})
        r = self.client.get(P + "/export")
        self.assertEqual(r.status_code, 200)
        b = r.json()
        self.assertTrue(b["ok"])
        for k in ("ok", "exported_at", "version", "schema_version", "profile", "runs",
                  "custom_scenarios", "routines", "benchmarks", "achievements", "meta"):
            self.assertIn(k, b)
        self.assertEqual(b["version"], "1.0.0")
        self.assertEqual(b["schema_version"], 1)
        self.assertEqual(b["profile"]["name"], "Exporter")
        self.assertEqual(len(b["runs"]), 1)
        run = b["runs"][0]
        self.assertIn("summary", run)
        self.assertIn("segments", run)
        self.assertIn("settings", run)
        self.assertEqual(len(run["summary"]["segments"]), 60)
        self.assertEqual([c["id"] for c in b["custom_scenarios"]], [sc["id"]])
        self.assertEqual(len(b["routines"]), 1)
        self.assertFalse(b["routines"][0]["builtin"])
        self.assertIn("first_contact", [a["id"] for a in b["achievements"]])
        self.assertIn("daily", b["meta"])

    def test_unknown_route_404(self):
        r = self.client.get(P + "/does-not-exist")
        self.assertEqual(r.status_code, 404)


if __name__ == "__main__":
    unittest.main()
