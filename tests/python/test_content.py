import json
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _helpers as H

ROOT = H.ROOT

# Exact built-in table from docs/CONTRACTS.md §2: id, name, kind, camera, shape, category, benchmark position
EXPECTED = [
    ("static-grid", "Static Grid", "static", "cursor", "orb", "clicking", 1),
    ("static-micro", "Static Micro", "static", "cursor", "orb", "precision", None),
    ("static-wide", "Static Wide", "static", "cursor", "orb", "clicking", None),
    ("popcorn-rush", "Popcorn Rush", "popcorn", "cursor", "orb", "clicking", 3),
    ("popcorn-panic", "Popcorn Panic", "popcorn", "cursor", "orb", "clicking", None),
    ("popcorn-long", "Popcorn Long", "popcorn", "cursor", "orb", "clicking", None),
    ("popcorn-precision", "Popcorn Precision", "popcorn", "cursor", "orb", "precision", None),
    ("flick-gate", "Flick Gate", "flick", "look", "orb", "flicking", 2),
    ("flick-wide", "Flick Wide", "flick", "look", "orb", "flicking", None),
    ("flick-360", "Flick 360", "flick", "look", "orb", "flicking", None),
    ("micro-flick", "Micro Flick", "flick", "look", "orb", "precision", 4),
    ("elevated-flick", "Elevated Flick", "flick", "look", "orb", "flicking", None),
    ("smooth-orbit", "Smooth Orbit", "track_smooth", "look", "orb", "tracking", 5),
    ("smooth-strafe", "Smooth Strafe", "track_smooth", "look", "orb", "tracking", None),
    ("reactive-strafe", "Reactive Strafe", "track_reactive", "look", "orb", "tracking", 6),
    ("reactive-chaos", "Reactive Chaos", "track_reactive", "look", "orb", "tracking", None),
    ("control-track", "Control Track", "track_reactive", "look", "orb", "precision", None),
    ("micro-track", "Micro Track", "track_reactive", "look", "orb", "precision", None),
    ("long-track", "Long Track", "track_smooth", "look", "orb", "tracking", None),
    ("switchyard", "Switchyard", "switch", "look", "orb", "switching", 7),
    ("switch-sprint", "Switch Sprint", "switch", "look", "orb", "switching", None),
    ("headhunter-switch", "Headhunter Switch", "switch", "look", "dummy", "precision", None),
    ("evasive-switch", "Evasive Switch", "switch", "look", "orb", "switching", None),
    ("strafe-duel", "Strafe Duel", "strafe_track", "look", "orb", "speed", 8),
    ("strafe-shots", "Strafe Shots", "switch", "look", "orb", "speed", None),
    ("strafe-sprint", "Strafe Sprint", "strafe_track", "look", "orb", "speed", None),
    ("reflex-gate", "Reflex Gate", "reflex", "cursor", "orb", "reaction", 9),
    ("reflex-snap", "Reflex Snap", "reflex", "look", "orb", "reaction", None),
    ("reflex-hold", "Reflex Hold", "reflex", "look", "orb", "reaction", None),
    ("color-match", "Color Match", "perception", "cursor", "orb", "perception", None),
    ("color-match-plus", "Color Match Plus", "perception", "cursor", "orb", "perception", None),
    ("odd-signal", "Odd Signal", "perception", "cursor", "orb", "perception", None),
]

BENCHMARK_ORDER = [
    "static-grid", "flick-gate", "popcorn-rush", "micro-flick", "smooth-orbit",
    "reactive-strafe", "switchyard", "strafe-duel", "reflex-gate",
]

PILLAR_KEYS = ["flicking", "clicking", "tracking", "switching", "precision", "reaction", "speed"]
CATEGORIES = ["clicking", "flicking", "tracking", "switching", "precision", "reaction", "speed", "perception"]

PARAM_BOUNDS = {
    "count": ("int", 1, 6),
    "radius_deg": ("float", 0.4, 6.0),
    "lifetime_ms": ("int", 0, 10000),
    "shrink": ("float", 0.0, 0.8),
    "speed_deg_s": ("float", 0.0, 35.0),
    "turn_ms": ("int", 150, 2000),
    "turn_jitter_ms": ("int", 0, 800),
    "respawn_ms": ("int", 0, 1000),
    "spawn_cone_deg": ("float", 5, 180),
    "pitch_min_deg": ("float", -75, 0),
    "pitch_max_deg": ("float", 0, 75),
    "region_half_width_deg": ("float", 2, 40),
    "region_half_height_deg": ("float", 2, 30),
    "distance": ("float", 5, 80),
    "min_sep_deg": ("float", 0, 40),
    "delay_min_ms": ("int", 150, 3000),
    "delay_max_ms": ("int", 150, 4000),
    "cue_choices": ("int", 2, 5),
    "cue_count": ("int", 1, 2),
    "track_hp_ms": ("int", 0, 10000),
    "body_hp": ("int", 1, 5),
    "player_speed": ("float", 0.5, 8),
    "lane_half_width": ("float", 0.5, 5),
}

SCORE_KEYS = {
    "hit", "kill", "precision_max", "combo_step", "combo_cap", "miss", "expire",
    "wrong", "early", "speed_par_ms", "speed_bonus_max", "track_tick",
    "track_precision_max", "headshot_bonus",
}


class ContentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT / "data" / "scenarios.json").read_text(encoding="utf-8"))
        cls.routines = json.loads((ROOT / "data" / "routines.json").read_text(encoding="utf-8"))
        cls.by_id = {s["id"]: s for s in cls.data["scenarios"]}

    def test_scenario_schema_version_and_count(self):
        self.assertEqual(self.data["schema_version"], 1)
        self.assertEqual(len(self.data["scenarios"]), 32)
        self.assertEqual(len(self.by_id), 32)

    def test_ids_unique_and_kebab_case(self):
        for s in self.data["scenarios"]:
            self.assertRegex(s["id"], r"^[a-z0-9]+(-[a-z0-9]+)*$")
        ids = [s["id"] for s in self.data["scenarios"]]
        self.assertEqual(sorted(ids), sorted(set(ids)))

    def test_exact_metadata_table(self):
        for sid, name, kind, camera, shape, category, bpos in EXPECTED:
            self.assertIn(sid, self.by_id, sid)
            s = self.by_id[sid]
            self.assertEqual(s["name"], name, sid)
            self.assertEqual(s["kind"], kind, sid)
            self.assertEqual(s["camera"], camera, sid)
            self.assertEqual(s["shape"], shape, sid)
            self.assertEqual(s["category"], category, sid)
            self.assertEqual(s.get("benchmark_order"), bpos, sid)

    def test_benchmark_order_matches_list(self):
        self.assertEqual(self.data["benchmark_order"], BENCHMARK_ORDER)
        for i, sid in enumerate(BENCHMARK_ORDER, 1):
            self.assertEqual(self.by_id[sid]["benchmark_order"], i)

    def test_categories_and_kinds_valid(self):
        for s in self.data["scenarios"]:
            self.assertIn(s["category"], CATEGORIES)
            self.assertIn(s["kind"], ["static", "flick", "popcorn", "switch", "track_smooth",
                                      "track_reactive", "strafe_track", "reflex", "perception"])

    def test_scenario_descriptive_fields(self):
        for s in self.data["scenarios"]:
            self.assertIsInstance(s["description"], str)
            self.assertTrue(1 <= len(s["description"]) <= 400)
            self.assertIsInstance(s["coach_tip"], str)
            self.assertTrue(s["coach_tip"].strip())
            self.assertIsInstance(s["tags"], list)
            self.assertTrue(all(isinstance(t, str) and t for t in s["tags"]))
            self.assertIsInstance(s["difficulty"], int)
            self.assertTrue(1 <= s["difficulty"] <= 5)
            self.assertEqual(s["duration_s"], 60)

    def test_pillars_sum_to_one_no_consistency(self):
        for s in self.data["scenarios"]:
            pillars = s["pillars"]
            self.assertIsInstance(pillars, dict)
            self.assertNotIn("consistency", pillars)
            self.assertTrue(pillars)
            for k, v in pillars.items():
                self.assertIn(k, PILLAR_KEYS, s["id"])
                self.assertIsInstance(v, (int, float))
                self.assertGreater(v, 0)
            self.assertAlmostEqual(sum(pillars.values()), 1.0, delta=0.001, msg=s["id"])

    def test_par_rate_positive_plausible(self):
        for s in self.data["scenarios"]:
            self.assertIsInstance(s["par_rate"], (int, float))
            self.assertGreater(s["par_rate"], 0)
            self.assertTrue(4000 <= s["par_rate"] <= 20000, s["id"])

    def test_params_in_bounds_and_full(self):
        all_keys = {
            "count", "pattern", "radius_deg", "lifetime_ms", "shrink", "speed_deg_s",
            "turn_ms", "turn_jitter_ms", "respawn_ms", "spawn_cone_deg", "pitch_min_deg",
            "pitch_max_deg", "region_half_width_deg", "region_half_height_deg", "distance",
            "min_sep_deg", "delay_min_ms", "delay_max_ms", "cue_choices", "cue_count",
            "track_hp_ms", "body_hp", "player_strafe", "player_speed", "lane_half_width",
        }
        for s in self.data["scenarios"]:
            p = s["params"]
            self.assertEqual(set(p.keys()), all_keys, s["id"])
            for k, (typ, lo, hi) in PARAM_BOUNDS.items():
                v = p[k]
                if typ == "int":
                    self.assertIsInstance(v, int, f"{s['id']}.{k}")
                    self.assertNotIsInstance(v, bool, f"{s['id']}.{k}")
                else:
                    self.assertIsInstance(v, (int, float), f"{s['id']}.{k}")
                    self.assertNotIsInstance(v, bool, f"{s['id']}.{k}")
                if k in ("delay_max_ms",) and v < p["delay_min_ms"]:
                    self.fail(f"{s['id']} delay_max < delay_min")
                self.assertTrue(lo <= v <= hi, f"{s['id']}.{k}={v} out of [{lo},{hi}]")
            self.assertIsInstance(p["player_strafe"], bool)
            self.assertIn(p["pattern"], ["grid", "random", "cluster", "single", "orbit", "zigzag", "bounce"])
            self.assertLessEqual(p["pitch_min_deg"], p["pitch_max_deg"])

    def test_scoring_keys_complete(self):
        for s in self.data["scenarios"]:
            sc = s["scoring"]
            self.assertEqual(set(sc.keys()), SCORE_KEYS, s["id"])
            for k, v in sc.items():
                self.assertIsInstance(v, (int, float), f"{s['id']}.{k}")
                self.assertNotIsInstance(v, bool)

    def test_headhunter_dummy_body_hp(self):
        s = self.by_id["headhunter-switch"]
        self.assertEqual(s["shape"], "dummy")
        self.assertEqual(s["params"]["body_hp"], 2)
        self.assertEqual(s["kind"], "switch")
        self.assertEqual(s["category"], "precision")

    def test_strafe_scenarios(self):
        shots = self.by_id["strafe-shots"]
        self.assertEqual(shots["kind"], "switch")
        self.assertTrue(shots["params"]["player_strafe"])
        self.assertEqual(shots["params"]["player_speed"], 3.0)
        for sid in ("strafe-duel", "strafe-sprint"):
            s = self.by_id[sid]
            self.assertEqual(s["kind"], "strafe_track")
            self.assertTrue(s["params"]["player_strafe"])

    def test_popcorn_ranges(self):
        for s in self.data["scenarios"]:
            if s["kind"] == "popcorn":
                self.assertTrue(900 <= s["params"]["lifetime_ms"] <= 2600, s["id"])
                self.assertTrue(0.2 <= s["params"]["shrink"] <= 0.5, s["id"])

    def test_reflex_and_perception_rules(self):
        for s in self.data["scenarios"]:
            if s["kind"] in ("reflex", "perception"):
                self.assertGreater(s["params"]["delay_max_ms"], s["params"]["delay_min_ms"], s["id"])
            if s["kind"] == "perception":
                self.assertEqual(s["camera"], "cursor")
                self.assertEqual(s["params"]["respawn_ms"], 250)
        for sid in ("reflex-snap", "reflex-hold"):
            self.assertEqual(self.by_id[sid]["camera"], "look")
        self.assertEqual(self.by_id["reflex-gate"]["camera"], "cursor")

    def test_routines_structure(self):
        self.assertEqual(self.routines["schema_version"], 1)
        rs = self.routines["routines"]
        self.assertEqual(len(rs), 6)
        expected = {
            "builtin-warmup": ("Quick Warmup", 270),
            "builtin-flick": ("Flick Lab", 240),
            "builtin-tracking": ("Tracking Endurance", 240),
            "builtin-precision": ("Precision Reset", 180),
            "builtin-switching": ("Switch Speed", 180),
            "builtin-ranked": ("Ranked Ready", 360),
        }
        self.assertEqual({r["id"] for r in rs}, set(expected))
        allowed_durations = {15, 30, 45, 60, 90, 120}
        for r in rs:
            name, total = expected[r["id"]]
            self.assertEqual(r["name"], name)
            self.assertTrue(r["description"].strip())
            self.assertTrue(3 <= len(r["items"]) <= 6, r["id"])
            total_s = 0
            for it in r["items"]:
                self.assertIn(it["scenario_id"], self.by_id)
                self.assertIn(it["duration_s"], allowed_durations)
                self.assertTrue(1 <= it["rounds"] <= 3)
                total_s += it["duration_s"] * it["rounds"]
            self.assertEqual(total_s, total)
            self.assertTrue(180 <= total_s <= 420)

    def test_skill_frontmatter(self):
        text = (ROOT / "skills" / "aim-training" / "SKILL.md").read_text(encoding="utf-8")
        self.assertTrue(text.startswith("---"))
        front = text.split("---", 2)[1]
        m_name = re.search(r"(?m)^name:\s*(\S+)\s*$", front)
        m_desc = re.search(r'(?m)^description:\s*"?(.+?)"?\s*$', front)
        self.assertIsNotNone(m_name)
        self.assertEqual(m_name.group(1), "aim-training")
        self.assertIsNotNone(m_desc)
        desc = m_desc.group(1).strip().strip('"')
        self.assertTrue(10 <= len(desc) <= 60, desc)
        for word in ("kovax_stats", "kovax_recommend", "kovax_history", "kovax_routines", "privacy"):
            self.assertIn(word, text.lower() if word == "privacy" else text)

    def test_plugin_yaml_contract(self):
        import yaml
        manifest = yaml.safe_load((ROOT / "plugin.yaml").read_text(encoding="utf-8"))
        self.assertEqual(manifest["name"], "kovax")
        self.assertEqual(manifest["version"], "1.0.0")
        self.assertEqual(manifest["manifest_version"], 2)
        self.assertEqual(manifest["api_version"], 1)
        self.assertEqual(manifest["license"], "MIT")
        self.assertEqual(manifest["requires_hermes"], ">=0.22.6")
        self.assertEqual(manifest["platforms"], ["windows", "macos", "linux"])
        self.assertEqual(manifest["provides_hooks"], [])
        self.assertEqual(manifest["provides_tools"], [
            "kovax_open", "kovax_scenarios", "kovax_stats",
            "kovax_recommend", "kovax_history", "kovax_routines",
        ])
        for forbidden in ("config_schema", "requires_env", "capabilities", "provides_middleware"):
            self.assertNotIn(forbidden, manifest)
        self.assertTrue(manifest["author"])
        self.assertTrue(manifest["homepage"].startswith("https://"))
        self.assertTrue(manifest["description"].strip())

    def test_dashboard_manifest(self):
        m = json.loads((ROOT / "dashboard" / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(m["name"], "kovax")
        self.assertEqual(m["label"], "KovaX")
        self.assertEqual(m["api"], "plugin_api.py")
        self.assertEqual(m["version"], "1.0.0")

    def test_schemas_six_tools_match_manifest(self):
        import yaml
        sys.path.insert(0, str(ROOT))
        schemas = H.load_tools().SCHEMAS
        manifest = yaml.safe_load((ROOT / "plugin.yaml").read_text(encoding="utf-8"))
        self.assertEqual(set(schemas.keys()), set(manifest["provides_tools"]))
        self.assertEqual(len(schemas), 6)
        for name, schema in schemas.items():
            self.assertEqual(schema["name"], name)
            self.assertTrue(schema["description"].strip())
            self.assertEqual(schema["parameters"]["type"], "object")
            self.assertIn("properties", schema["parameters"])


if __name__ == "__main__":
    unittest.main()
