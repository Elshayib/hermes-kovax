"""End-to-end backend integration: engine-summary fixtures → real REST API → tools.

Runs with only fastapi/httpx/pyyaml installed (no Hermes checkout, no node at
test time — the fixture is produced by tests/js/scenarios.test.mjs and checked
in). Each test uses a fresh temp HERMES_HOME / KOVAX_DATA_DIR so no real plugin
data is touched.
"""

from __future__ import annotations

import json
import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _helpers as H

P = H.PREFIX

REPRESENTATIVE = [
    "static-grid",           # clicking / static / cursor
    "headhunter-switch",     # dummy + headshots / switch / look
    "popcorn-rush",          # popcorn / expiring targets
    "flick-gate",            # flick / look
    "smooth-orbit",          # tracking smooth
    "strafe-duel",           # strafe_track (A/D)
    "reflex-gate",           # reflex / cursor / rounds
    "color-match",           # perception / cursor
    "odd-signal",            # perception with 2 correct options
]


class IntegrationFlowTests(unittest.TestCase):
    def setUp(self):
        self.tmp = H.set_temp_env()
        self.core = H.load_core()
        self.client = H.make_client()
        self.fixture = H.load_fixture()
        self.summaries = self.fixture["summaries"]

    def tearDown(self):
        H.cleanup_env(self.tmp)

    def post_run(self, sid, **kw):
        body = H.submission_from_summary(self.summaries[sid], sid, **kw)
        return self.client.post(P + "/runs", json=body)

    # ------------------------------------------------------------------ all 32
    def test_all_32_reference_summaries_submit_with_calibrated_rating(self):
        scenarios_doc = json.loads((H.ROOT / "data/scenarios.json").read_text(encoding="utf-8"))
        builtin_ids = [s["id"] for s in scenarios_doc["scenarios"]]
        self.assertEqual(sorted(self.summaries), sorted(builtin_ids))
        A = sys.modules.get("hermes_kovax_analytics")
        ids = []
        for sid in sorted(self.summaries):
            r = self.post_run(sid, run_uid=f"it-{sid}-free")
            self.assertEqual(r.status_code, 200, f"{sid}: {r.text}")
            j = r.json()
            self.assertTrue(j["ok"])
            self.assertFalse(j["duplicate"])
            self.assertEqual(j["run"]["scenario_id"], sid)
            self.assertEqual(j["run"]["mode"], "free")
            # Non-daily runs must not carry a daily payload.
            self.assertIsNone(j["daily"], f"{sid} free run returned non-null daily")
            self.assertTrue(j["pb"]["is_pb"], f"{sid} first run is PB")
            rating = j["rating"]["scenario_rating"]
            self.assertTrue(35.0 <= rating <= 70.0,
                            f"{sid} reference-player rating {rating} outside calibrated 35-70 band")
            self.assertAlmostEqual(j["run"]["rating"], rating, places=2)
            if A is not None:
                exp = A.rating_from_score(self.summaries[sid]["score"], 60000,
                                          self.core.builtin_map()[sid]["par_rate"], 60000)
                self.assertAlmostEqual(rating, exp, delta=0.05)
            ids.append(j["run"]["id"])
        self.assertEqual(len(set(ids)), 32)

        # duplicate run_uid is idempotent: same run, no new row
        first_sid = "static-grid"
        dup_body = H.submission_from_summary(
            self.summaries[first_sid], first_sid, run_uid=f"it-{first_sid}-free", score=1
        )
        dup = self.client.post(P + "/runs", json=dup_body)
        self.assertEqual(dup.status_code, 200)
        self.assertTrue(dup.json()["duplicate"])
        runs = self.client.get(P + "/runs?limit=200")
        self.assertEqual(runs.status_code, 200)
        self.assertEqual(runs.json()["total"], 32)

        # persistence survives: detail, bootstrap, progress, export
        detail = self.client.get(P + f"/runs/{ids[0]}")
        self.assertEqual(detail.status_code, 200)
        d = detail.json()["run"]
        self.assertEqual(d["summary"]["score"], self.summaries[sorted(self.summaries)[0]]["score"])
        self.assertEqual(len(d["segments"]), 0)  # stripped fixture submitted no segments
        boot = self.client.get(P + "/bootstrap").json()
        self.assertEqual(len(boot["scenarios"]), 32)
        self.assertTrue(all(s["plays"] == 1 for s in boot["scenarios"]))
        self.assertTrue(all(s["pb"] is not None for s in boot["scenarios"]))
        self.assertEqual(boot["pbs"].keys(), set(self.summaries))
        self.assertEqual(len(boot["recent_runs"]), 10)
        self.assertEqual(set(boot["skills"]["scores"]),
                         {"flicking", "clicking", "tracking", "switching", "precision", "reaction",
                          "speed", "consistency"})
        self.assertEqual(boot["skills"]["runs_counted"], 32)
        self.assertFalse(boot["skills"]["provisional"])
        prog = self.client.get(P + "/progress?days=30")
        self.assertEqual(prog.status_code, 200)
        self.assertEqual(len(prog.json()["categories"]), 8)
        exp = self.client.get(P + "/export").json()
        self.assertEqual(len(exp["runs"]), 32)
        self.assertEqual(exp["schema_version"], 1)
        sc = self.client.get(P + "/scenarios").json()
        self.assertEqual(len(sc["scenarios"]), 32)
        self.assertEqual(len(sc["categories"]), 8)

    # ---------------------------------------------------- detail of archetypes
    def test_representative_archetypes_persist_metrics(self):
        for sid in REPRESENTATIVE:
            r = self.post_run(sid, run_uid=f"it-rep-{sid}")
            self.assertEqual(r.status_code, 200, f"{sid}: {r.text}")
            rid = r.json()["run"]["id"]
            detail = self.client.get(P + f"/runs/{rid}").json()["run"]
            sm = detail["summary"]
            src = self.summaries[sid]
            self.assertEqual(sm["score"], src["score"])
            self.assertEqual(sm["accuracy"], src["accuracy"])
            self.assertEqual(sm["kills"], src["kills"])
            if sid == "headhunter-switch":
                self.assertGreater(sm["headshots"], 0)
                self.assertGreater(sm["headshot_pct"], 0)
            if sid in ("smooth-orbit", "strafe-duel"):
                self.assertGreater(sm["track_accuracy"], 0)
                self.assertGreater(sm["track_on_target_ms"], 0)
                self.assertEqual(sm["shots"], 0)
            if sid in ("reflex-gate", "color-match", "odd-signal"):
                self.assertGreater(sm["correct"], 0)
                self.assertGreater(sm["rounds"], 0)
                self.assertGreater(sm["avg_reaction_ms"], 0)
            if sid == "popcorn-rush":
                self.assertGreater(sm["expired"], 0)

    # ------------------------------------------------------- endless / short
    def test_endless_and_duration_options_accepted(self):
        # endless: duration_ms 0, elapsed 30000; score rate is per elapsed time
        r = self.post_run("static-grid", run_uid="it-endless", mode="free",
                          duration_ms=0, elapsed_ms=30000)
        self.assertEqual(r.status_code, 200, r.text)
        run = r.json()["run"]
        self.assertEqual(run["duration_ms"], 0)
        self.assertEqual(run["elapsed_ms"], 30000)
        self.assertTrue(35 <= r.json()["rating"]["scenario_rating"] <= 70)

        # 15 s and 120 s timed runs
        for dur, uid in ((15000, "it-duration-15s"), (120000, "it-duration-120s")):
            rr = self.post_run("flick-gate", run_uid=uid, mode="free",
                               duration_ms=dur, elapsed_ms=dur)
            self.assertEqual(rr.status_code, 200, rr.text)
            self.assertEqual(rr.json()["run"]["duration_ms"], dur)
            self.assertEqual(rr.json()["run"]["elapsed_ms"], dur)

        # invalid: endless shorter than 5 s rejected, unsupported duration rejected
        bad = self.post_run("static-grid", run_uid="it-endless-short", mode="free",
                            duration_ms=0, elapsed_ms=3000)
        self.assertEqual(bad.status_code, 400)
        bad2 = self.post_run("static-grid", run_uid="it-duration-3s", mode="free",
                             duration_ms=3000, elapsed_ms=3000)
        self.assertEqual(bad2.status_code, 400)

    def test_unknown_scenario_and_bad_payload_rejected(self):
        body = H.submission_from_summary(self.summaries["static-grid"], "not-a-scenario", run_uid="it-bad")
        r = self.client.post(P + "/runs", json=body)
        self.assertIn(r.status_code, (400, 404))
        self.assertFalse(r.json()["ok"])
        body = H.submission_from_summary(self.summaries["static-grid"], "static-grid", run_uid="it-bad-mode", mode="bogus")
        r2 = self.client.post(P + "/runs", json=body)
        self.assertEqual(r2.status_code, 400)
        body = H.submission_from_summary(self.summaries["static-grid"], "static-grid", run_uid="it-bad-score")
        body["summary"]["score"] = -5
        r3 = self.client.post(P + "/runs", json=body)
        self.assertEqual(r3.status_code, 400)
        body = H.submission_from_summary(self.summaries["static-grid"], "static-grid", run_uid="it-bad-acc")
        body["summary"]["accuracy"] = 150
        r3b = self.client.post(P + "/runs", json=body)
        self.assertEqual(r3b.status_code, 400)
        r4 = self.client.post(P + "/runs", content=b"{not json", headers={"Content-Type": "application/json"})
        self.assertIn(r4.status_code, (400, 422))

    # ---------------------------------------------------------- benchmark flow
    def test_benchmark_full_attempt_completion(self):
        order = self.fixture["benchmark_order"]
        start = self.client.post(P + "/benchmarks/start", json={})
        self.assertEqual(start.status_code, 200, start.text)
        attempt = start.json()["benchmark"]
        self.assertEqual(attempt["scenario_ids"], order)
        self.assertEqual(attempt["next_scenario_id"], order[0])
        self.assertEqual(attempt["done"], [])

        # resuming start returns the same active attempt
        again = self.client.post(P + "/benchmarks/start", json={}).json()["benchmark"]
        self.assertEqual(again["id"], attempt["id"])

        ratings = []
        last = None
        for i, sid in enumerate(order):
            r = self.post_run(sid, mode="benchmark", run_uid=f"it-bench-{i}-{sid}",
                              benchmark_id=attempt["id"])
            self.assertEqual(r.status_code, 200, f"{sid}: {r.text}")
            j = r.json()
            self.assertIsNone(j["daily"], "benchmark runs must return daily=null")
            ratings.append(j["rating"]["scenario_rating"])
            self.assertEqual(j["benchmark_complete"], i == 8)
            if i < 8:
                self.assertIsNone(j["benchmark"])
            else:
                last = j
                self.assertIsNotNone(j["benchmark"])
        b = last["benchmark"]
        expected_score = round(sum(ratings) / len(ratings), 2)
        self.assertAlmostEqual(b["score"], expected_score, delta=0.2)
        self.assertEqual(len(b["run_ids"]), 9)
        self.assertEqual(len(b["task_scores"]), 9)
        self.assertEqual([t["scenario_id"] for t in b["task_scores"]], order)
        self.assertIn(b["tier"], ("Dormant", "Spark", "Ember", "Flare", "Pulse", "Vector", "Nova",
                                  "Zenith", "Singularity"))
        # reference player is competent → should not land Dormant; rating band 35-70
        self.assertNotIn(b["tier"], ("Dormant", "Spark"))
        self.assertEqual(set(b["pillars"]),
                         {"flicking", "clicking", "tracking", "switching", "precision", "reaction",
                          "speed", "consistency"})
        boot = self.client.get(P + "/bootstrap").json()
        self.assertIsNone(boot["benchmark"]["active"])
        self.assertIsNotNone(boot["benchmark"]["latest"])
        self.assertEqual(boot["benchmark"]["latest"]["tier"], b["tier"])
        self.assertTrue(boot["rank"]["has_benchmark"])
        self.assertEqual(boot["rank"]["tier"], b["tier"])
        latest = self.client.get(P + "/benchmarks").json()
        self.assertIsNone(latest["active"])
        self.assertEqual(latest["latest"]["id"], b["id"])
        # the final run summary carries the tier
        last_run = self.client.get(P + f"/runs/{b['run_ids'][-1]}").json()["run"]
        self.assertEqual(last_run["tier"], b["tier"])

    def test_benchmark_out_of_order_and_abandon(self):
        attempt = self.client.post(P + "/benchmarks/start", json={}).json()["benchmark"]
        order = attempt["scenario_ids"]
        self.assertEqual(order, self.fixture["benchmark_order"])
        # submit second task first
        r = self.post_run(order[1], mode="benchmark", run_uid="it-bench-ooo",
                          benchmark_id=attempt["id"])
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.json()["code"], "out_of_order")
        # wrong benchmark id
        r2 = self.post_run(order[0], mode="benchmark", run_uid="it-bench-badid",
                           benchmark_id=attempt["id"] + 999)
        self.assertIn(r2.status_code, (400, 409))
        # missing benchmark_id
        r3 = self.post_run(order[0], mode="benchmark", run_uid="it-bench-noid")
        self.assertEqual(r3.status_code, 400)
        # abandon
        ab = self.client.delete(P + "/benchmarks/active")
        self.assertEqual(ab.status_code, 200)
        self.assertTrue(ab.json()["abandoned"])
        r4 = self.post_run(order[0], mode="benchmark", run_uid="it-bench-abandoned",
                           benchmark_id=attempt["id"])
        self.assertEqual(r4.status_code, 409)

    # -------------------------------------------------------------- daily flow
    def test_daily_spark_submission_and_streak(self):
        boot = self.client.get(P + "/bootstrap").json()
        daily = boot["daily"]
        self.assertEqual(daily["date"], date.today().isoformat())
        self.assertFalse(daily["completed"])
        self.assertIn(daily["scenario_id"], self.summaries)
        r = self.post_run(daily["scenario_id"], mode="daily", run_uid="it-daily-1",
                          daily_date=daily["date"], seed=daily["seed"])
        self.assertEqual(r.status_code, 200, r.text)
        j = r.json()
        self.assertTrue(j["daily"]["completed"])
        self.assertEqual(j["daily"]["date"], daily["date"])
        self.assertGreaterEqual(j["daily"]["streak_days"], 1)
        boot2 = self.client.get(P + "/bootstrap").json()
        self.assertTrue(boot2["daily"]["completed"])
        self.assertEqual(boot2["daily"]["run_id"], j["run"]["id"])
        # server overrides client seed with the daily seed
        detail = self.client.get(P + f"/runs/{j['run']['id']}").json()["run"]
        self.assertEqual(detail["summary"]["seed"], daily["seed"])
        # replay on same day is accepted and keeps the day completed
        r2 = self.post_run(daily["scenario_id"], mode="daily", run_uid="it-daily-2",
                           daily_date=daily["date"])
        self.assertEqual(r2.status_code, 200, r2.text)
        self.assertTrue(r2.json()["daily"]["completed"])
        # wrong date / wrong scenario rejected
        bad = self.post_run(daily["scenario_id"], mode="daily", run_uid="it-daily-bad",
                            daily_date="2000-01-01")
        self.assertEqual(bad.status_code, 400)
        wrong_sid = "static-grid" if daily["scenario_id"] != "static-grid" else "flick-gate"
        bad2 = self.post_run(wrong_sid, mode="daily", run_uid="it-daily-wrong",
                             daily_date=daily["date"])
        self.assertEqual(bad2.status_code, 400)

    # ------------------------------------------------ routine + custom lab flow
    def test_routine_and_custom_lab_lifecycle(self):
        r = self.post_run("static-grid", mode="routine", run_uid="it-routine-1",
                          routine_id="builtin-warmup", duration_ms=30000, elapsed_ms=30000)
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["run"]["routine_id"], "builtin-warmup")
        self.assertIsNone(r.json()["daily"], "routine runs must return daily=null")
        # routine run missing routine_id rejected
        bad = self.post_run("static-grid", mode="routine", run_uid="it-routine-bad")
        self.assertEqual(bad.status_code, 400)

        # custom scenario creation (knobs clamped / merged over static-grid)
        c = self.client.post(P + "/custom", json={
            "name": "Integration Custom", "base_id": "static-grid",
            "params": {"radius_deg": 3.0, "count": 4}, "duration_s": 45
        })
        self.assertEqual(c.status_code, 200, c.text)
        scen = c.json()["scenario"]
        cid = scen["id"]
        self.assertRegex(cid, r"^custom-integration-custom-[0-9a-f]{4}$")
        self.assertTrue(scen["custom"])
        self.assertEqual(scen["base_id"], "static-grid")
        self.assertEqual(scen["params"]["radius_deg"], 3.0)
        self.assertEqual(scen["params"]["count"], 4)
        self.assertEqual(scen["par_rate"], self.core.builtin_map()["static-grid"]["par_rate"])

        # share-code roundtrip
        enc = self.client.post(P + "/custom/encode", json={"id": cid})
        self.assertEqual(enc.status_code, 200, enc.text)
        code = enc.json()["code"]
        self.assertTrue(code.startswith("KVX1-"))
        dec = self.client.post(P + "/custom/decode", json={"code": code})
        self.assertEqual(dec.status_code, 200, dec.text)
        preview = dec.json()["scenario"]
        self.assertEqual(preview["name"], "Integration Custom")
        self.assertEqual(preview["base_id"], "static-grid")
        self.assertEqual(preview["duration_s"], 45)
        # tampered code rejected
        tampered = code[:10] + ("A" if code[10] != "A" else "B") + code[11:]
        bad_dec = self.client.post(P + "/custom/decode", json={"code": tampered})
        self.assertEqual(bad_dec.status_code, 400)

        # play the custom scenario (mode free); par inherited → rating in band
        body = H.submission_from_summary(self.summaries["static-grid"], cid, run_uid="it-custom-run2")
        cr = self.client.post(P + "/runs", json=body)
        self.assertEqual(cr.status_code, 200, cr.text)
        self.assertTrue(35 <= cr.json()["rating"]["scenario_rating"] <= 70)

        # routine referencing the custom scenario blocks deletion (409 in_use)
        rt = self.client.post(P + "/routines", json={
            "name": "Custom Routine", "description": "uses custom",
            "items": [{"scenario_id": cid, "duration_s": 30, "rounds": 1}]
        })
        self.assertEqual(rt.status_code, 200, rt.text)
        rid = rt.json()["routine"]["id"]
        self.assertRegex(rid, r"^custom-")
        in_use = self.client.delete(P + f"/custom/{cid}")
        self.assertEqual(in_use.status_code, 409)
        self.assertEqual(self.client.delete(P + f"/routines/{rid}").status_code, 200)
        self.assertEqual(self.client.delete(P + f"/custom/{cid}").status_code, 200)
        # built-in routine cannot be deleted; built-in scenario is not a custom
        self.assertEqual(self.client.delete(P + "/routines/builtin-warmup").status_code, 400)
        self.assertEqual(self.client.delete(P + "/custom/static-grid").status_code, 400)

    # -------------------------------------------------------- agent tools on API db
    def test_tool_handlers_return_json_strings_against_api_data(self):
        tools = H.load_tools()
        # no data yet: still returns valid JSON strings
        out = tools.handle_scenarios({"limit": 5})
        self.assertIsInstance(out, str)
        j = json.loads(out)
        self.assertTrue(j["ok"])
        self.assertEqual(j["count"], 5)
        self.assertEqual(len(j["scenarios"]), 5)

        # populate DB via the API, then read the same data through every tool
        for i, sid in enumerate(REPRESENTATIVE):
            r = self.post_run(sid, run_uid=f"it-tool-{i}-{sid}")
            self.assertEqual(r.status_code, 200, r.text)

        scenarios_out = json.loads(tools.handle_scenarios({"category": "tracking", "limit": 50}))
        self.assertTrue(scenarios_out["ok"])
        self.assertTrue(scenarios_out["count"] >= 4)
        self.assertTrue(all(s["category"] == "tracking" for s in scenarios_out["scenarios"]))
        head = json.loads(tools.handle_scenarios({"search": "headhunter"}))
        self.assertTrue(head["ok"])
        self.assertEqual([s["id"] for s in head["scenarios"]], ["headhunter-switch"])
        self.assertIsNotNone(head["scenarios"][0]["pb"])
        self.assertGreaterEqual(head["scenarios"][0]["plays"], 1)

        stats_out = json.loads(tools.handle_stats({"days": 30}))
        self.assertTrue(stats_out["ok"])
        self.assertEqual(stats_out["volume"]["runs"], len(REPRESENTATIVE))
        self.assertIn("skills", stats_out)
        self.assertEqual(len(stats_out["skills"]["scores"]), 8)
        self.assertTrue(stats_out["strengths"] and stats_out["weaknesses"])
        stats_sid = json.loads(tools.handle_stats({"days": 30, "scenario_id": "headhunter-switch"}))
        self.assertTrue(stats_sid["ok"])
        self.assertEqual(stats_sid["volume"]["runs"], 1)
        stats_bad = json.loads(tools.handle_stats({"scenario_id": "does-not-exist"}))
        self.assertFalse(stats_bad["ok"])

        hist = json.loads(tools.handle_history({"limit": 3}))
        self.assertTrue(hist["ok"])
        self.assertEqual(hist["count"], 3)
        self.assertEqual(len(hist["runs"]), 3)
        hist_mode = json.loads(tools.handle_history({"mode": "free", "limit": 50}))
        self.assertEqual(hist_mode["count"], len(REPRESENTATIVE))

        rec = json.loads(tools.handle_recommend({"minutes": 15}))
        self.assertTrue(rec["ok"])
        self.assertGreaterEqual(len(rec["items"]), 2)
        self.assertEqual({i["phase"] for i in rec["items"]} & {"warmup", "focus", "cooldown"} != set(), True)
        rec_focus = json.loads(tools.handle_recommend({"minutes": 30, "focus": "tracking"}))
        self.assertTrue(rec_focus["ok"])

        rl = json.loads(tools.handle_routines({"action": "list"}))
        self.assertTrue(rl["ok"])
        self.assertEqual(len(rl["routines"]), 6)
        rc = json.loads(tools.handle_routines({
            "action": "create", "name": "Tool Routine", "description": "via tool",
            "items": [{"scenario_id": "flick-gate", "duration_s": 60, "rounds": 2}]
        }))
        self.assertTrue(rc["ok"])
        trid = rc["routine"]["id"]
        rs = json.loads(tools.handle_routines({"action": "show", "id": trid}))
        self.assertTrue(rs["ok"])
        self.assertEqual(rs["routine"]["name"], "Tool Routine")
        rd = json.loads(tools.handle_routines({"action": "delete", "id": trid}))
        self.assertTrue(rd["ok"])
        rd_builtin = json.loads(tools.handle_routines({"action": "delete", "id": "builtin-warmup"}))
        self.assertFalse(rd_builtin["ok"])

        # open without desktop reported cleanly
        op = json.loads(tools.handle_open({"view": "home"}))
        self.assertFalse(op["ok"])
        self.assertEqual(op["reason"], "no_desktop")

        # defensive: garbage args never raise, always JSON string
        for fn in (tools.handle_open, tools.handle_scenarios, tools.handle_stats,
                   tools.handle_recommend, tools.handle_history, tools.handle_routines):
            for garbage in (None, "nonsense", {"x": object()}, {"limit": "NaN"}, []):
                out_g = fn(garbage)
                self.assertIsInstance(out_g, str)
                json.loads(out_g)

    # ------------------------------------------------ backend regression checks
    def test_custom_shape_whitelist_per_kind_and_ascii_ids(self):
        # Shape overrides only for static/flick/reflex/perception; other kinds keep base shape.
        cases = [
            ("smooth-orbit", "diamond", "orb"),
            ("popcorn-rush", "dummy", "orb"),
            ("static-grid", "diamond", "diamond"),
            ("flick-gate", "dummy", "dummy"),
            ("reflex-gate", "dummy", "dummy"),
            ("color-match", "diamond", "diamond"),
        ]
        for base, shape, expected in cases:
            r = self.client.post(P + "/custom", json={
                "name": f"Shape {base}", "base_id": base,
                "params": {}, "duration_s": 45, "shape": shape
            })
            self.assertEqual(r.status_code, 200, f"{base}: {r.text}")
            sc = r.json()["scenario"]
            self.assertEqual(sc["shape"], expected, f"{base} shape whitelist")
            if expected == "dummy":
                self.assertEqual(sc["params"]["body_hp"], 2, f"{base} dummy body_hp")
            self.assertEqual(self.client.delete(P + f"/custom/{sc['id']}").status_code, 200)

        # Custom ids are ASCII kebab-case even for non-ASCII names.
        r = self.client.post(P + "/custom", json={
            "name": "Café Crème Brûlée", "base_id": "static-grid",
            "params": {}, "duration_s": 45
        })
        self.assertEqual(r.status_code, 200, r.text)
        sc = r.json()["scenario"]
        self.assertRegex(sc["id"], r"^custom-cafe-creme-brulee-[0-9a-f]{4}$")
        self.assertTrue(sc["id"].isascii())
        # and the saved custom id is openable through the tools layer (no_desktop, not validation error)
        tools = H.load_tools()
        opened = json.loads(tools.handle_open({"scenario_id": sc["id"]}))
        self.assertFalse(opened["ok"])
        self.assertEqual(opened.get("reason"), "no_desktop", opened)
        # A nonexistent custom-* id is rejected, not reported as openable.
        bad = json.loads(tools.handle_open({"scenario_id": "custom-does-not-exist-0000"}))
        self.assertFalse(bad["ok"])
        self.assertNotEqual(bad.get("reason"), "no_desktop", bad)
        self.assertIn("Unknown scenario_id", bad.get("error", ""))

    def test_profile_and_recommendations_endpoints(self):
        r = self.client.put(P + "/profile", json={"name": "QA Bot", "weekly_goal_min": 90})
        self.assertEqual(r.status_code, 200, r.text)
        self.assertEqual(r.json()["profile"], {"name": "QA Bot", "weekly_goal_min": 90})
        self.assertEqual(self.client.put(P + "/profile", json={"name": ""}).status_code, 400)
        self.assertEqual(self.client.put(P + "/profile", json={"weekly_goal_min": 5}).status_code, 400)
        self.assertEqual(self.client.put(P + "/profile", json={}).status_code, 400)
        rec = self.client.get(P + "/recommendations?minutes=20&focus=tracking")
        self.assertEqual(rec.status_code, 200, rec.text)
        self.assertTrue(rec.json()["ok"])
        self.assertEqual(self.client.get(P + "/recommendations?focus=bogus").status_code, 400)
        self.assertEqual(self.client.get(P + "/health").json(),
                         {"ok": True, "name": "kovax", "version": "1.0.0", "schema_version": 1})


if __name__ == "__main__":
    unittest.main()
