import base64
import json
import re
import sys
import unittest
import zlib
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _helpers as H


class AnalyticsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.core = H.load_core()
        cls.A = H.load_analytics()

    def test_rating_anchor_points(self):
        A = self.A
        anchors = [(0.0, 0), (0.35, 18), (0.55, 38), (0.75, 58), (0.95, 76), (1.15, 89), (1.35, 96), (1.60, 100)]
        for ratio, expected in anchors:
            self.assertAlmostEqual(A.rating_from_rate(ratio * 10000, 10000), expected, places=4)
        # linear interpolation
        self.assertAlmostEqual(A.rating_from_rate(0.45 * 10000, 10000), 28.0, places=4)
        # above top anchor caps at 100, negative rate floors at 0
        self.assertEqual(A.rating_from_rate(5 * 10000, 10000), 100.0)
        self.assertEqual(A.rating_from_rate(-100, 10000), 0.0)
        self.assertEqual(A.rating_from_rate(100, 0), 0.0)

    def test_rating_from_score_duration_endless_and_rounding(self):
        A = self.A
        # 60 s run scoring par -> ratio 1.0 -> between 76 (0.95) and 89 (1.15) = 79.25
        r = A.rating_from_score(12000, 60000, 12000)
        self.assertAlmostEqual(r, 79.25, places=2)
        # score rate scales per minute: 10 s run with 2000 points = 12000/min
        r2 = A.rating_from_score(2000, 10000, 12000)
        self.assertAlmostEqual(r2, r, delta=0.1)
        # endless uses elapsed_ms
        r3 = A.rating_from_score(6000, 0, 12000, 30000)
        self.assertAlmostEqual(r3, r, delta=0.1)
        self.assertIsInstance(r3, float)

    def test_provisional_and_effective_duration(self):
        A = self.A
        self.assertTrue(A.is_provisional_run(15000))
        self.assertTrue(A.is_provisional_run(0, 19999))
        self.assertFalse(A.is_provisional_run(20000))
        self.assertFalse(A.is_provisional_run(0, 20000))
        self.assertEqual(A.effective_duration_ms(0, 45000), 45000)
        self.assertEqual(A.effective_duration_ms(60000, 50000), 60000)

    def test_benchmark_tiers_boundaries(self):
        A = self.A
        cases = [
            (0, "Dormant", 0), (11.99, "Dormant", 0), (12, "Spark", 1), (23.9, "Spark", 1),
            (24, "Ember", 2), (36, "Flare", 3), (48, "Pulse", 4), (60, "Vector", 5),
            (71, "Nova", 6), (81, "Zenith", 7), (90, "Singularity", 8), (100, "Singularity", 8),
        ]
        for score, name, idx in cases:
            self.assertEqual(A.tier_for_score(score), (name, idx), score)

    def test_next_tier_and_progress(self):
        A = self.A
        self.assertEqual(A.next_tier_for_score(0), ("Spark", 12.0))
        self.assertEqual(A.next_tier_for_score(95), (None, None))
        self.assertAlmostEqual(A.benchmark_tier_progress(6), 0.5, places=2)
        self.assertEqual(A.benchmark_tier_progress(100), 1.0)
        fields = A.benchmark_result_fields(65.0)
        self.assertEqual(fields["tier"], "Vector")
        self.assertEqual(fields["next_tier"], "Nova")
        self.assertEqual(fields["next_at"], 71.0)

    def test_benchmark_score_mean(self):
        A = self.A
        self.assertEqual(A.benchmark_score_from_ratings([10, 20, 30]), 20.0)
        self.assertEqual(A.benchmark_score_from_ratings([]), 0.0)

    def test_daily_deterministic(self):
        A = self.A
        ids = ["a", "b", "c", "d", "e"]
        d = "2026-12-15"
        self.assertEqual(A.daily_scenario_for_date(d, ids), A.daily_scenario_for_date(d, ids))
        self.assertIn(A.daily_scenario_for_date(d, ids), ids)
        self.assertEqual(A.daily_seed(d), A.daily_seed(d))
        self.assertTrue(0 <= A.daily_seed(d) <= 0xFFFFFFFF)
        # different dates generally produce independent values
        self.assertNotEqual(A.daily_seed("2026-12-15"), A.daily_seed("2026-12-16"))
        with self.assertRaises(ValueError):
            A.daily_scenario_for_date(d, [])

    def test_pillars_best_three_and_weights(self):
        A = self.A
        today = date(2026, 12, 15)
        defs = {
            "s1": {"pillars": {"clicking": 0.5, "precision": 0.5}},
            "s2": {"pillars": {"clicking": 0.5, "precision": 0.25, "speed": 0.25}},
        }
        runs = []
        for i, rating in enumerate([10, 20, 30, 40]):
            runs.append({"scenario_id": "s1", "rating": rating, "run_date": "2026-12-10", "rating_provisional": False})
        runs.append({"scenario_id": "s2", "rating": 60, "run_date": "2026-12-11", "rating_provisional": False})
        pillars = A.compute_pillars(defs, runs, today=today)
        # s1 best 3 = (40+30+20)/3 = 30; s2 = 60
        self.assertAlmostEqual(pillars["clicking"], (30 * 0.5 + 60 * 0.5) / 1.0, places=2)
        self.assertAlmostEqual(pillars["precision"], (30 * 0.5 + 60 * 0.25) / 0.75, places=2)
        self.assertAlmostEqual(pillars["speed"], 60.0, places=2)

    def test_pillars_window_provisional_and_fallback(self):
        A = self.A
        today = date(2026, 12, 15)
        defs = {"s1": {"pillars": {"clicking": 0.5, "precision": 0.5}}}
        # old run outside 60 days ignored when recent exists
        runs = [
            {"scenario_id": "s1", "rating": 100, "run_date": "2026-01-01", "rating_provisional": False},
            {"scenario_id": "s1", "rating": 20, "run_date": "2026-12-10", "rating_provisional": False},
            {"scenario_id": "s1", "rating": 99, "run_date": "2026-12-11", "rating_provisional": True},
        ]
        pillars = A.compute_pillars(defs, runs, today=today)
        # only non-provisional recent run counts even though provisional has higher rating
        self.assertAlmostEqual(pillars["clicking"], 20.0, places=2)
        # fallback to all-time best single when no runs in window
        runs2 = [{"scenario_id": "s1", "rating": 77, "run_date": "2025-01-01", "rating_provisional": False}]
        pillars2 = A.compute_pillars(defs, runs2, today=today)
        self.assertAlmostEqual(pillars2["clicking"], 77.0, places=2)
        # no data -> 0
        self.assertEqual(A.compute_pillars(defs, [], today=today)["clicking"], 0.0)

    def test_consistency(self):
        A = self.A
        self.assertEqual(A.compute_consistency([]), (0.0, True))
        one = [{"id": 1, "elapsed_ms": 60000, "segments": [{"score": 10}, {"score": 10}]}]
        self.assertEqual(A.compute_consistency(one), (0.0, True))
        steady = [{"id": i, "elapsed_ms": 60000, "segments": [{"score": 10}, {"score": 10}, {"score": 10}]} for i in range(3)]
        score, prov = A.compute_consistency(steady)
        self.assertFalse(prov)
        self.assertEqual(score, 100.0)
        noisy = [{"id": i, "elapsed_ms": 60000, "segments": [{"score": 100}, {"score": 0}, {"score": 100}, {"score": 0}]} for i in range(3)]
        score2, prov2 = A.compute_consistency(noisy)
        self.assertFalse(prov2)
        self.assertEqual(score2, 0.0)
        # uses only last 10 runs by id
        many = list(steady) + [{"id": 100 + i, "elapsed_ms": 60000, "segments": [{"score": 100}, {"score": 0}]} for i in range(10)]
        self.assertLess(A.compute_consistency(many)[0], 50)

    def test_compute_skills_shape_and_provisional(self):
        A = self.A
        today = date(2026, 12, 15)
        defs = {"s1": {"pillars": {"clicking": 1.0}}}
        runs = [{"id": 1, "scenario_id": "s1", "rating": 80, "run_date": "2026-12-15",
                 "rating_provisional": False, "elapsed_ms": 60000, "segments": [{"score": 10}, {"score": 10}]}]
        skills = A.compute_skills(defs, runs, today)
        self.assertEqual(set(skills["scores"].keys()), set(A.PILLAR_KEYS))
        self.assertTrue(skills["provisional"])
        self.assertEqual(skills["runs_counted"], 1)
        self.assertEqual(skills["scores"]["consistency"], 0.0)
        self.assertAlmostEqual(skills["overall"], sum(skills["scores"].values()) / 8.0, places=2)

    def test_previous_best_rating(self):
        A = self.A
        today = date(2026, 12, 15)
        runs = [
            {"id": 1, "scenario_id": "s1", "rating": 50, "run_date": "2026-12-10", "rating_provisional": False},
            {"id": 2, "scenario_id": "s1", "rating": 90, "run_date": "2026-12-11", "rating_provisional": False},
            {"id": 3, "scenario_id": "s1", "rating": 99, "run_date": "2026-12-12", "rating_provisional": True},
            {"id": 4, "scenario_id": "s1", "rating": 70, "run_date": "2025-01-01", "rating_provisional": False},
        ]
        self.assertEqual(A.previous_best_rating(runs, "s1", None, today), 90)
        self.assertEqual(A.previous_best_rating(runs, "s1", 2, today), 50)
        self.assertIsNone(A.previous_best_rating(runs, "other", None, today))

    def test_achievements_all_unlocked(self):
        A = self.A
        defs = {
            "s_click": {"category": "clicking", "kind": "static"},
            "s_flick": {"category": "flicking", "kind": "flick"},
            "s_track": {"category": "tracking", "kind": "track_smooth"},
            "s_switch": {"category": "switching", "kind": "switch"},
            "s_prec": {"category": "precision", "kind": "static"},
            "s_react": {"category": "reaction", "kind": "reflex"},
            "s_speed": {"category": "speed", "kind": "strafe_track"},
            "s_perc": {"category": "perception", "kind": "perception"},
        }
        runs = []
        rid = 0
        for sid, d in defs.items():
            rid += 1
            acc = 80.0 if sid == "s_prec" else (95.0 if sid == "s_track" else 100.0)
            runs.append({
                "id": rid, "scenario_id": sid, "category": d["category"],
                "kind": d["kind"], "run_date": "2026-12-15", "elapsed_ms": 1_500_000,
                "accuracy": acc, "kills": 100 if sid == "s_switch" else 10,
                "is_pb": rid <= 6,
                "summary_json": json.dumps({
                    "shots": 40, "headshots": 4, "best_reaction_ms": 200 if sid == "s_react" else 500,
                }),
            })
        daily = [(date(2026, 12, 9) + timedelta(days=i)).isoformat() for i in range(7)]
        bench = [{"status": "completed", "tier_index": 2, "score": 40}]
        earned = A.evaluate_achievements(runs, defs, daily, bench, date(2026, 12, 15))
        self.assertEqual(earned, list(A.ACHIEVEMENT_IDS))
        self.assertEqual(len(earned), 18)
        meta = A.ACHIEVEMENT_MAP["personal_best_5"]
        self.assertEqual(meta["name"], "Personal Best ×5")

    def test_achievements_empty_profile(self):
        earned = self.A.evaluate_achievements([], {}, [], [], date(2026, 12, 15))
        self.assertEqual(earned, [])

    def test_achievement_specific_negative_cases(self):
        A = self.A
        defs = {"s1": {"category": "clicking", "kind": "static"}}
        # low accuracy / too few shots must not earn sharpshooter or flawless
        runs = [{"id": 1, "scenario_id": "s1", "run_date": "2026-12-15", "elapsed_ms": 60000,
                 "accuracy": 79.9, "kills": 1, "is_pb": False,
                 "summary_json": json.dumps({"shots": 20, "headshots": 0, "best_reaction_ms": 0})}]
        earned = A.evaluate_achievements(runs, defs, [], [], date(2026, 12, 15))
        self.assertIn("first_contact", earned)
        self.assertNotIn("sharpshooter", earned)
        self.assertNotIn("flawless", earned)
        self.assertNotIn("century", earned)
        self.assertNotIn("three_day_spark", earned)
        self.assertNotIn("tier_up", earned)

    def test_recommendations_shape_and_determinism(self):
        A = self.A
        core = self.core
        defs = {sid: dict(d) for sid, d in core.builtin_map().items()}
        runs = [
            {"id": 1, "scenario_id": "static-grid", "run_date": "2026-12-14", "rating": 70,
             "rating_provisional": False, "elapsed_ms": 60000, "segments": [{"score": 10}, {"score": 10}]},
            {"id": 2, "scenario_id": "smooth-orbit", "run_date": "2026-12-14", "rating": 40,
             "rating_provisional": False, "elapsed_ms": 60000, "segments": [{"score": 5}, {"score": 5}]},
        ]
        today = date(2026, 12, 15)
        skills = A.compute_skills(defs, runs, today)
        rec = A.build_recommendations(defs, core.builtin_ids(), runs, skills, minutes=15, focus=None, today=today)
        self.assertEqual(rec["minutes"], 15)
        self.assertIsInstance(rec["focus"], str)
        self.assertIn(rec["focus"], A.PERF_PILLARS)
        self.assertTrue(rec["summary"])
        phases = [i["phase"] for i in rec["items"]]
        self.assertIn("warmup", phases)
        self.assertIn("focus", phases)
        self.assertIn("cooldown", phases)
        total = sum(i["duration_s"] for i in rec["items"])
        self.assertEqual(total, 15 * 60)
        for item in rec["items"]:
            for key in ("scenario_id", "name", "category", "kind", "duration_s", "phase", "reason", "coach_tip"):
                self.assertIn(key, item)
            self.assertIn(item["scenario_id"], defs)
        rec2 = A.build_recommendations(defs, core.builtin_ids(), runs, skills, minutes=15, focus=None, today=today)
        self.assertEqual(rec, rec2)

    def test_recommendations_focus_pillar_and_category(self):
        A = self.A
        core = self.core
        defs = {sid: dict(d) for sid, d in core.builtin_map().items()}
        skills = A.compute_skills(defs, [], date(2026, 12, 15))
        rec = A.build_recommendations(defs, core.builtin_ids(), [], skills, minutes=30, focus="tracking", today=date(2026, 12, 15))
        self.assertEqual(rec["focus"], "tracking")
        focus_item = [i for i in rec["items"] if i["phase"] == "focus"][0]
        self.assertGreater(defs[focus_item["scenario_id"]]["pillars"].get("tracking", 0), 0)
        self.assertEqual(sum(i["duration_s"] for i in rec["items"]), 1800)
        rec_cat = A.build_recommendations(defs, core.builtin_ids(), [], skills, minutes=10, focus="precision", today=date(2026, 12, 15))
        self.assertEqual(rec_cat["focus"], "precision")
        focus_cat = [i for i in rec_cat["items"] if i["phase"] == "focus"][0]
        self.assertEqual(defs[focus_cat["scenario_id"]]["category"], "precision")
        self.assertGreaterEqual(len(rec_cat["items"]), 2)
        # clamp minutes
        rec_small = A.build_recommendations(defs, core.builtin_ids(), [], skills, minutes=1, focus=None, today=date(2026, 12, 15))
        self.assertEqual(rec_small["minutes"], 5)

    def test_recommendations_prefers_stale_scenarios(self):
        A = self.A
        core = self.core
        defs = {sid: dict(d) for sid, d in core.builtin_map().items()}
        today = date(2026, 12, 15)
        # recent clicking runs for static-grid and static-micro; static-wide untouched
        runs = []
        for i, sid in enumerate(["static-grid", "static-micro"]):
            runs.append({"id": i + 1, "scenario_id": sid, "run_date": today.isoformat(), "rating": 60,
                         "rating_provisional": False})
        skills = A.compute_skills(defs, runs, today)
        rec = A.build_recommendations(defs, core.builtin_ids(), runs, skills, minutes=15, focus="clicking", today=today)
        focus_item = [i for i in rec["items"] if i["phase"] == "focus"][0]
        self.assertFalse(focus_item["scenario_id"] in ("static-grid", "static-micro"))

    def test_insights(self):
        A = self.A
        scen = {"kind": "static"}
        summary = {
            "score": 18000, "elapsed_ms": 60000, "duration_ms": 60000,
            "overflicks": 6, "underflicks": 1,
            "segments": [{"score": 100}] * 3 + [{"score": 50}] * 3 + [{"score": 10}] * 3,
        }
        out = A.run_insights(summary, scen, 12000)
        joined = " ".join(out).lower()
        self.assertIn("above par", joined)
        self.assertIn("overflick", joined)
        self.assertIn("fatigue", joined)
        self.assertTrue(1 <= len(out) <= 4)
        track = A.run_insights(
            {"score": 4000, "elapsed_ms": 60000, "duration_ms": 60000,
             "track_fire_ms": 50000, "track_accuracy": 55, "track_smoothness": 30},
            {"kind": "track_smooth"}, 4000,
        )
        self.assertTrue(any("smoothness" in s.lower() for s in track))

    def test_pb_eligibility(self):
        A = self.A
        self.assertTrue(A.pb_eligibility("free", 15000))
        self.assertTrue(A.pb_eligibility("routine", 60000))
        self.assertTrue(A.pb_eligibility("benchmark", 60000))
        self.assertFalse(A.pb_eligibility("daily", 60000))
        self.assertFalse(A.pb_eligibility("free", 14999))
        self.assertFalse(A.pb_eligibility("free", "bad"))

    def test_share_code_roundtrip_and_format(self):
        A = self.A
        code = A.encode_share_code("My Scenario", "static-grid", {"radius_deg": 2.0}, 60, "orb")
        self.assertTrue(code.startswith("KVX1-"))
        self.assertNotIn("=", code)
        self.assertTrue(re.fullmatch(r"KVX1-[A-Za-z0-9_-]+", code))
        # deterministic: same input same code
        self.assertEqual(code, A.encode_share_code("My Scenario", "static-grid", {"radius_deg": 2.0}, 60, "orb"))
        d = A.decode_share_code(code)
        self.assertEqual(d, {"name": "My Scenario", "base_id": "static-grid",
                             "params": {"radius_deg": 2.0}, "duration_s": 60, "shape": "orb"})

    def test_share_code_tamper_and_invalid_cases(self):
        A = self.A
        code = A.encode_share_code("Tamper", "flick-gate", {"radius_deg": 1.5}, 60, "orb")
        # flip one character in the payload body
        idx = len(code) - 3
        replacement = "A" if code[idx] != "A" else "B"
        tampered = code[:idx] + replacement + code[idx + 1:]
        with self.assertRaises(A.ShareCodeError):
            A.decode_share_code(tampered)
        for bad in [None, 123, "", "KVX2-abc", "KVX1-", "KVX1-!!!!", "KVX1-" + "A" * 9000, "KVX1-abc"]:
            with self.assertRaises(A.ShareCodeError):
                A.decode_share_code(bad)

    def test_share_code_checksum_mismatch(self):
        A = self.A
        payload = {"name": "X", "base_id": "flick-gate", "params": {}, "duration_s": 60, "shape": "orb"}
        inner = json.dumps({"d": payload, "c": "deadbeef"}, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode()
        code = "KVX1-" + base64.urlsafe_b64encode(zlib.compress(inner, 9)).decode().rstrip("=")
        with self.assertRaises(A.ShareCodeError):
            A.decode_share_code(code)

    def test_share_code_decompression_cap(self):
        A = self.A
        huge = {"d": {"name": "a" * 50000}, "c": "00000000"}
        inner = json.dumps(huge).encode()
        code = "KVX1-" + base64.urlsafe_b64encode(zlib.compress(inner, 9)).decode().rstrip("=")
        with self.assertRaises(A.ShareCodeError):
            A.decode_share_code(code)


class CustomNormalizerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = H.set_temp_env()
        self.core = H.load_core()
        self.A = H.load_analytics()
        self.svc = self.core.get_service()

    def tearDown(self):
        H.cleanup_env(self.tmp)

    def test_shape_whitelist_per_kind_and_decode(self):
        A = self.A
        # Only reflex|perception|static|flick may override shape.
        smooth = self.svc.save_custom({"name": "Orbit Diamond", "base_id": "smooth-orbit",
                                       "duration_s": 60, "shape": "diamond"})["scenario"]
        self.assertEqual(smooth["shape"], "orb")
        pop = self.svc.save_custom({"name": "Pop Dummy", "base_id": "popcorn-rush",
                                    "duration_s": 60, "shape": "dummy"})["scenario"]
        self.assertEqual(pop["shape"], "orb")
        switch = self.svc.save_custom({"name": "Switch Diamond", "base_id": "switchyard",
                                       "duration_s": 60, "shape": "diamond"})["scenario"]
        self.assertEqual(switch["shape"], "orb")
        # disallowed kind ignores even an out-of-enum shape request
        smooth_bad = self.svc.save_custom({"name": "Orbit Bad", "base_id": "smooth-orbit",
                                           "duration_s": 60, "shape": "cube"})["scenario"]
        self.assertEqual(smooth_bad["shape"], "orb")
        # allowed kinds accept orb/diamond/dummy; dummy forces body_hp=2
        flick = self.svc.save_custom({"name": "Flick Dummy", "base_id": "flick-gate",
                                      "duration_s": 60, "shape": "dummy"})["scenario"]
        self.assertEqual(flick["shape"], "dummy")
        self.assertEqual(flick["params"]["body_hp"], 2)
        static_d = self.svc.save_custom({"name": "Static Diamond", "base_id": "static-grid",
                                         "duration_s": 60, "shape": "diamond"})["scenario"]
        self.assertEqual(static_d["shape"], "diamond")
        reflex_d = self.svc.save_custom({"name": "Reflex Dummy", "base_id": "reflex-gate",
                                         "duration_s": 60, "shape": "dummy"})["scenario"]
        self.assertEqual(reflex_d["shape"], "dummy")
        self.assertEqual(reflex_d["params"]["body_hp"], 2)
        perc_d = self.svc.save_custom({"name": "Perception Diamond", "base_id": "color-match",
                                       "duration_s": 60, "shape": "diamond"})["scenario"]
        self.assertEqual(perc_d["shape"], "diamond")
        # allowed kind still rejects an invalid enum value
        with self.assertRaises(self.core.KovaXError):
            self.svc.save_custom({"name": "Static Cube", "base_id": "static-grid",
                                  "duration_s": 60, "shape": "cube"})
        # share-code decode goes through the same normalizer
        base_params = self.core.builtin_map()["smooth-orbit"]["params"]
        code = A.encode_share_code("Decode Orbit", "smooth-orbit", base_params, 60, "diamond")
        preview = self.svc.decode_custom({"code": code})["scenario"]
        self.assertEqual(preview["shape"], "orb")
        code2 = A.encode_share_code("Decode Flick Dummy", "flick-gate", {}, 60, "dummy")
        preview2 = self.svc.decode_custom({"code": code2})["scenario"]
        self.assertEqual(preview2["shape"], "dummy")
        self.assertEqual(preview2["params"]["body_hp"], 2)
        code3 = A.encode_share_code("Decode Pop Dummy", "popcorn-rush", {}, 60, "dummy")
        preview3 = self.svc.decode_custom({"code": code3})["scenario"]
        self.assertEqual(preview3["shape"], "orb")

    def test_ids_ascii_kebab_case(self):
        import re
        A = self.A
        self.assertEqual(self.core._slugify("café"), "cafe")
        self.assertEqual(self.core._slugify("Crème Brûlée"), "creme-brulee")
        self.assertEqual(self.core._slugify("日本語"), "custom")
        custom = self.svc.save_custom({"name": "Café Crème", "base_id": "static-grid",
                                       "duration_s": 60})["scenario"]
        self.assertRegex(custom["id"], r"^custom-[a-z0-9]+(?:-[a-z0-9]+)*-[0-9a-f]{4}$")
        self.assertTrue(custom["id"].startswith("custom-cafe-creme-"))
        routine = self.svc.save_routine({
            "name": "Café Routine",
            "items": [{"scenario_id": "static-grid", "duration_s": 30, "rounds": 1}],
        })["routine"]
        self.assertRegex(routine["id"], r"^custom-[a-z0-9]+(?:-[a-z0-9]+)*-[0-9a-f]{4}$")
        self.assertTrue(routine["id"].startswith("custom-cafe-routine-"))
        for sid, rid in [(custom["id"], routine["id"])]:
            self.assertRegex(sid, r"^[a-z0-9-]+$")
            self.assertRegex(rid, r"^[a-z0-9-]+$")

    def test_custom_clamps_and_ignores_unknown(self):
        r = self.svc.save_custom({
            "name": "  Clamp Test  ", "base_id": "static-grid",
            "params": {"radius_deg": 99, "count": 99, "respawn_ms": -5, "speed_deg_s": 20, "bogus": 1},
            "duration_s": 45,
        })
        sc = r["scenario"]
        self.assertRegex(sc["id"], r"^custom-clamp-test-[0-9a-f]{4}$")
        self.assertEqual(sc["name"], "Clamp Test")
        self.assertEqual(sc["params"]["radius_deg"], 6.0)
        self.assertEqual(sc["params"]["count"], 6)
        self.assertEqual(sc["params"]["respawn_ms"], 0)
        self.assertEqual(sc["params"]["speed_deg_s"], 0.0)  # static doesn't allow speed -> base 0
        self.assertNotIn("bogus", sc["params"])
        self.assertTrue(sc["custom"])
        self.assertEqual(sc["base_id"], "static-grid")
        self.assertEqual(sc["description"], "Custom: Clamp Test")
        self.assertIn("custom", sc["tags"])
        self.assertNotIn("benchmark_order", sc)
        self.assertTrue(sc["coach_tip"])
        # custom scenarios inherit the base built-in's par_rate (calibrated in data/scenarios.json)
        self.assertEqual(sc["par_rate"], self.core.builtin_map()["static-grid"]["par_rate"])
        self.assertEqual(sc["pillars"], self.core.builtin_map()["static-grid"]["pillars"])
        self.assertEqual(sc["duration_s"], 45)

    def test_custom_validation_errors(self):
        with self.assertRaises(self.core.KovaXError):
            self.svc.save_custom({"name": "", "base_id": "static-grid", "duration_s": 60})
        with self.assertRaises(self.core.KovaXError):
            self.svc.save_custom({"name": "x", "base_id": "nope", "duration_s": 60})
        with self.assertRaises(self.core.KovaXError):
            self.svc.save_custom({"name": "x", "base_id": "custom-something-1234", "duration_s": 60})
        with self.assertRaises(self.core.KovaXError):
            self.svc.save_custom({"name": "x", "base_id": "static-grid", "duration_s": 14})
        with self.assertRaises(self.core.KovaXError):
            self.svc.save_custom({"name": "x", "base_id": "static-grid", "duration_s": 401})
        with self.assertRaises(self.core.KovaXError):
            self.svc.save_custom({"name": "x", "base_id": "static-grid", "duration_s": "60"})
        with self.assertRaises(self.core.KovaXError):
            self.svc.save_custom({"name": "x", "base_id": "flick-gate", "duration_s": 60,
                                  "params": {"radius_deg": "big"}})
        with self.assertRaises(self.core.KovaXError):
            self.svc.save_custom({"name": "x", "base_id": "static-grid", "duration_s": 60, "shape": "cube"})
        # pitch bounds clamp silently (pitch_min in [-75,0], pitch_max in [0,75])
        flipped = self.svc.save_custom({"name": "Pitch Clamp", "base_id": "flick-gate", "duration_s": 60,
                                        "params": {"pitch_min_deg": 20, "pitch_max_deg": 5}})
        self.assertEqual(flipped["scenario"]["params"]["pitch_min_deg"], 0.0)
        self.assertEqual(flipped["scenario"]["params"]["pitch_max_deg"], 5.0)

    def test_custom_dummy_and_strafe_rules(self):
        r = self.svc.save_custom({"name": "Dummy", "base_id": "flick-gate", "duration_s": 60, "shape": "dummy"})
        self.assertEqual(r["scenario"]["shape"], "dummy")
        self.assertEqual(r["scenario"]["params"]["body_hp"], 2)
        r2 = self.svc.save_custom({
            "name": "Strafe", "base_id": "strafe-duel", "duration_s": 60,
            "params": {"player_strafe": False, "player_speed": 9.0, "player_speed2": 1},
        })
        self.assertTrue(r2["scenario"]["params"]["player_strafe"])
        self.assertEqual(r2["scenario"]["params"]["player_speed"], 8.0)

    def test_custom_delay_and_pitch_clamping(self):
        r = self.svc.save_custom({
            "name": "Reflex", "base_id": "reflex-gate", "duration_s": 60,
            "params": {"delay_min_ms": 2000, "delay_max_ms": 100, "lifetime_ms": 99999},
        })
        p = r["scenario"]["params"]
        self.assertEqual(p["delay_min_ms"], 2000)
        self.assertEqual(p["delay_max_ms"], 2000)
        self.assertEqual(p["lifetime_ms"], 4000)
        r2 = self.svc.save_custom({
            "name": "Pitch", "base_id": "flick-gate", "duration_s": 60,
            "params": {"pitch_min_deg": -200, "pitch_max_deg": 200},
        })
        p2 = r2["scenario"]["params"]
        self.assertEqual(p2["pitch_min_deg"], -75)
        self.assertEqual(p2["pitch_max_deg"], 75)

    def test_custom_update_and_encode_decode(self):
        created = self.svc.save_custom({"name": "Share Me", "base_id": "flick-gate",
                                        "params": {"radius_deg": 1.3, "spawn_cone_deg": 50},
                                        "duration_s": 60, "shape": "orb"})["scenario"]
        cid = created["id"]
        updated = self.svc.save_custom({"id": cid, "name": "Share Me v2", "base_id": "flick-gate",
                                        "params": {"radius_deg": 1.6}, "duration_s": 30})["scenario"]
        self.assertEqual(updated["id"], cid)
        self.assertEqual(updated["created_at"], created["created_at"])
        self.assertEqual(updated["name"], "Share Me v2")
        self.assertEqual(updated["duration_s"], 30)
        code = self.svc.encode_custom({"id": cid})["code"]
        self.assertTrue(code.startswith("KVX1-"))
        preview = self.svc.decode_custom({"code": code})["scenario"]
        self.assertEqual(preview["name"], "Share Me v2")
        self.assertEqual(preview["base_id"], "flick-gate")
        self.assertEqual(preview["duration_s"], 30)
        self.assertEqual(preview["shape"], "orb")
        self.assertEqual(preview["params"]["radius_deg"], 1.6)
        with self.assertRaises(self.core.KovaXError):
            self.svc.decode_custom({"code": code[:-4] + "AAAA"})


if __name__ == "__main__":
    unittest.main()
