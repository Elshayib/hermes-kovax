"""Package-tree, manifest, data-consistency and build-provenance integration tests.

These tests require only the Python stdlib + PyYAML (for plugin.yaml); they do
not need a Hermes checkout, FastAPI, or a browser.
"""

from __future__ import annotations

import json
import os
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _helpers as H

ROOT = H.ROOT

REQUIRED_FILES = [
    "plugin.yaml",
    "__init__.py",
    "schemas.py",
    "tools.py",
    "kovax_core.py",
    "kovax_analytics.py",
    "kovax_store.py",
    "build.py",
    "package.json",
    "data/scenarios.json",
    "data/routines.json",
    "skills/aim-training/SKILL.md",
    "dashboard/manifest.json",
    "dashboard/plugin_api.py",
    "desktop/plugin.js",
    "src/desktop/header.js",
    "src/desktop/core.js",
    "src/desktop/render.js",
    "src/desktop/app.js",
    "tests/js/core.test.mjs",
    "tests/js/scenarios.test.mjs",
    "tests/js/helpers/sim_player.js",
    "tests/integration/app_flow.test.mjs",
    "tests/integration/helpers/app_harness.mjs",
    "tests/integration/fixtures/reference_summaries.json",
]

ALLOWED_IMPORTS = {"@hermes/plugin-sdk", "react", "react/jsx-runtime"}


class PackageTreeTests(unittest.TestCase):
    def test_required_files_present(self):
        missing = [f for f in REQUIRED_FILES if not (ROOT / f).is_file()]
        self.assertEqual(missing, [], f"missing package files: {missing}")

    def test_desktop_dir_contents_and_sizes(self):
        desktop = ROOT / "desktop"
        entries = sorted(p.name for p in desktop.iterdir())
        self.assertEqual(entries, ["plugin.js"], "desktop/ ships exactly plugin.js")
        plugins = list(desktop.rglob("*"))
        for p in plugins:
            self.assertFalse(p.is_symlink(), f"symlink inside desktop/: {p}")
        plugin = desktop / "plugin.js"
        self.assertFalse(plugin.is_symlink())
        size = plugin.stat().st_size
        self.assertGreater(size, 0)
        self.assertLessEqual(size, 500 * 1024, f"desktop/plugin.js target < 500 KiB (got {size})")
        self.assertLess(size, 16 * 1024 * 1024, "desktop/plugin.js hard cap 16 MiB")
        # No binaries/archives/pyc anywhere in the shipped tree.
        bad_ext = {".pyc", ".pyo", ".so", ".dll", ".dylib", ".exe", ".zip", ".tar", ".gz",
                   ".7z", ".whl", ".png", ".jpg", ".jpeg", ".gif", ".woff", ".woff2", ".ttf"}
        for p in ROOT.rglob("*"):
            if ".git" in p.parts or "docs" in p.parts and "screenshots" in p.parts:
                continue  # docs/screenshots holds QA PNG evidence, not runtime assets
            if p.is_file() and p.suffix.lower() in bad_ext:
                self.fail(f"unexpected binary/archive/pyc in tree: {p.relative_to(ROOT)}")

    def test_no_symlinks_in_shipped_tree(self):
        for p in ROOT.rglob("*"):
            if ".git" in p.parts:
                continue
            self.assertFalse(p.is_symlink(), f"symlink in tree: {p.relative_to(ROOT)}")

    def test_header_imports_allowlist(self):
        header = (ROOT / "src/desktop/header.js").read_text(encoding="utf-8")
        specs = re.findall(r"^\s*import\s+(?:[^'\"]*?\bfrom\s+)?['\"]([^'\"]+)['\"]", header, re.M)
        self.assertTrue(specs, "header.js must contain the import block")
        self.assertTrue(set(specs) <= ALLOWED_IMPORTS, f"disallowed header imports: {set(specs) - ALLOWED_IMPORTS}")
        self.assertIn("@hermes/plugin-sdk", specs)
        self.assertIn("react", specs)
        # No import statements anywhere else in the sources.
        for name in ("core.js", "render.js", "app.js"):
            src = (ROOT / "src/desktop" / name).read_text(encoding="utf-8")
            self.assertIsNone(re.search(r"(?m)^\s*import\s", src), f"{name} must not import")
            self.assertIsNone(re.search(r"\bimport\s*\(", src), f"{name} must not dynamic-import")
        plugin = (ROOT / "desktop/plugin.js").read_text(encoding="utf-8")
        found = re.findall(r"^\s*import\s+(?:[^'\"]*?\bfrom\s+)?['\"]([^'\"]+)['\"]", plugin, re.M)
        self.assertTrue(set(found) <= ALLOWED_IMPORTS, f"generated bundle imports: {found}")
        self.assertTrue(plugin.rstrip().endswith("export default KOVAX_PLUGIN;"))

    def test_forbidden_desktop_patterns_local_rules(self):
        build = H.load_build()
        src = (ROOT / "desktop/plugin.js").read_text(encoding="utf-8")
        self.assertEqual(build.desktop_surface_findings(src), [], "forbidden desktop constructs present")
        self.assertEqual(build.desktop_review_findings(src), [], "desktop review cues present")
        header = (ROOT / "src/desktop/header.js").read_text(encoding="utf-8")
        self.assertEqual(build.desktop_surface_findings(header), [])
        self.assertEqual(build.desktop_review_findings(header), [])

    def test_generated_bundle_is_current(self):
        build = H.load_build()
        bundle, errors, warnings = build.build()
        self.assertEqual(errors, [], f"build errors: {errors}")
        self.assertEqual(warnings, [], f"build warnings: {warnings}")
        disk = (ROOT / "desktop/plugin.js").read_bytes()
        self.assertEqual(disk, bundle.encode("utf-8"), "desktop/plugin.js is stale; run python build.py")

    def test_json_files_valid(self):
        for rel in ("data/scenarios.json", "data/routines.json", "dashboard/manifest.json", "package.json"):
            obj = json.loads((ROOT / rel).read_text(encoding="utf-8"))
            self.assertIsInstance(obj, (dict, list), rel)
        pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
        self.assertEqual(pkg.get("type"), "module")
        self.assertTrue(pkg.get("private"))

    def test_scenarios_consistency(self):
        data = json.loads((ROOT / "data/scenarios.json").read_text(encoding="utf-8"))
        self.assertEqual(data["schema_version"], 1)
        scenarios = data["scenarios"]
        self.assertEqual(len(scenarios), 32)
        ids = [s["id"] for s in scenarios]
        self.assertEqual(len(set(ids)), 32, "scenario ids unique")
        self.assertRegex(",".join(ids), r"^[a-z0-9,-]+$")
        for s in scenarios:
            self.assertRegex(s["id"], r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
            self.assertIn(s["camera"], ("look", "cursor"))
            self.assertIn(s["shape"], ("orb", "diamond", "dummy"))
            pillars = s["pillars"]
            self.assertNotIn("consistency", pillars)
            self.assertTrue(pillars)
            self.assertAlmostEqual(sum(pillars.values()), 1.0, delta=0.001, msg=s["id"])
            self.assertIsInstance(s["par_rate"], (int, float))
            self.assertTrue(4000 <= s["par_rate"] <= 20000, f"{s['id']} par_rate {s['par_rate']}")
            self.assertTrue(s["description"] and s["coach_tip"])
            self.assertIsInstance(s["tags"], list)
            self.assertEqual(s["duration_s"], 60)
            for k in ("count", "pattern", "radius_deg", "lifetime_ms", "speed_deg_s", "respawn_ms",
                      "spawn_cone_deg", "distance", "min_sep_deg", "cue_choices", "cue_count",
                      "track_hp_ms", "body_hp", "player_strafe", "player_speed", "lane_half_width"):
                self.assertIn(k, s["params"], f"{s['id']} params.{k}")
            self.assertIn("hit", s["scoring"])
            self.assertIn("kill", s["scoring"])
        order = data["benchmark_order"]
        self.assertEqual(len(order), 9)
        self.assertEqual(len(set(order)), 9)
        by_id = {s["id"]: s for s in scenarios}
        for i, sid in enumerate(order):
            self.assertIn(sid, by_id)
            self.assertEqual(by_id[sid].get("benchmark_order"), i + 1)
        self.assertEqual(
            sorted(s["id"] for s in scenarios if "benchmark_order" in s),
            sorted(order),
        )
        # specific contract checks
        hh = by_id["headhunter-switch"]
        self.assertEqual(hh["shape"], "dummy")
        self.assertEqual(hh["params"]["body_hp"], 2)
        self.assertTrue(by_id["strafe-duel"]["params"]["player_strafe"])
        self.assertTrue(by_id["strafe-sprint"]["params"]["player_strafe"])
        self.assertTrue(by_id["strafe-shots"]["params"]["player_strafe"])
        self.assertEqual(by_id["reflex-gate"]["camera"], "cursor")
        self.assertEqual(by_id["color-match"]["camera"], "cursor")
        for s in scenarios:
            if s["kind"] == "popcorn":
                self.assertGreaterEqual(s["params"]["lifetime_ms"], 500)
                self.assertLessEqual(s["params"]["lifetime_ms"], 8000)
                self.assertGreaterEqual(s["params"]["shrink"], 0)
                self.assertLessEqual(s["params"]["shrink"], 0.8)
            if s["kind"] in ("reflex", "perception"):
                self.assertGreater(s["params"]["delay_max_ms"], s["params"]["delay_min_ms"])

    def test_routines_consistency(self):
        sc = json.loads((ROOT / "data/scenarios.json").read_text(encoding="utf-8"))
        ids = {s["id"] for s in sc["scenarios"]}
        data = json.loads((ROOT / "data/routines.json").read_text(encoding="utf-8"))
        self.assertEqual(data["schema_version"], 1)
        routines = data["routines"]
        self.assertEqual(len(routines), 6)
        expected = {
            "builtin-warmup": "Quick Warmup",
            "builtin-flick": "Flick Lab",
            "builtin-tracking": "Tracking Endurance",
            "builtin-precision": "Precision Reset",
            "builtin-switching": "Switch Speed",
            "builtin-ranked": "Ranked Ready",
        }
        self.assertEqual({r["id"]: r["name"] for r in routines}, expected)
        for r in routines:
            self.assertTrue(r["description"])
            self.assertTrue(3 <= len(r["items"]) <= 6, r["id"])
            total = 0
            for item in r["items"]:
                self.assertIn(item["scenario_id"], ids, f"{r['id']} invalid scenario")
                self.assertIn(item["duration_s"], (15, 30, 45, 60, 90, 120))
                self.assertIn(item["rounds"], (1, 2, 3))
                total += item["duration_s"] * item["rounds"]
            self.assertTrue(180 <= total <= 420, f"{r['id']} total {total}s outside 180-420")

    def test_manifest_and_catalog_shape(self):
        import yaml

        y = yaml.safe_load((ROOT / "plugin.yaml").read_text(encoding="utf-8"))
        self.assertEqual(y["name"], "kovax")
        self.assertEqual(str(y["version"]), "1.0.0")
        self.assertEqual(y["manifest_version"], 2)
        self.assertEqual(y["api_version"], 1)
        self.assertEqual(y["license"], "MIT")
        self.assertIsInstance(y.get("requires_hermes"), str)
        self.assertEqual(y["provides_hooks"], [])
        self.assertTrue(y["description"].strip())
        self.assertEqual(y["author"], "Elshayib")
        self.assertEqual(len(y["provides_tools"]), 6)

        dm = json.loads((ROOT / "dashboard/manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(dm["name"], "kovax")
        self.assertEqual(dm["api"], "plugin_api.py")
        self.assertEqual(dm["version"], "1.0.0")

        schemas = H.load_module("kovax_it_schemas", "schemas.py")
        schema_list = list(schemas.SCHEMAS.values()) if isinstance(schemas.SCHEMAS, dict) else list(schemas.SCHEMAS)
        names = [s["name"] for s in schema_list]
        self.assertEqual(set(names), set(y["provides_tools"]))
        self.assertEqual(len(schema_list), 6)
        for s in schema_list:
            self.assertEqual(s["parameters"]["type"], "object")
            self.assertTrue(s.get("description"))

    def test_skill_frontmatter(self):
        src = (ROOT / "skills/aim-training/SKILL.md").read_text(encoding="utf-8")
        self.assertTrue(src.startswith("---"))
        front = src.split("---", 2)[1]
        self.assertIn("name: aim-training", front)
        m = re.search(r"description:\s*(.+)", front)
        self.assertIsNotNone(m)
        self.assertTrue(len(m.group(1).strip()) <= 200)

    def test_no_network_apis_in_runtime_source(self):
        py_runtime = ["__init__.py", "tools.py", "schemas.py", "kovax_core.py", "kovax_analytics.py",
                      "kovax_store.py", "dashboard/plugin_api.py"]
        js_runtime = ["src/desktop/header.js", "src/desktop/core.js", "src/desktop/render.js",
                      "src/desktop/app.js"]
        py_api = re.compile(
            r"(?m)^\s*(?:import|from)\s+(?:requests|urllib3?|httpx|aiohttp|socket)\b"
            r"|\b(?:requests|urllib|httpx|aiohttp)\.(?:get|post|put|request|urlopen|ClientSession)\b"
            r"|\bsocket\.socket\s*\("
        )
        js_api = re.compile(
            r"\bfetch\s*\(|new\s+XMLHttpRequest\b|\bXMLHttpRequest\s*\(|new\s+WebSocket\b"
            r"|\bnavigator\.sendBeacon\s*\("
        )
        for rel in py_runtime:
            src = (ROOT / rel).read_text(encoding="utf-8")
            hits = [m.group(0) for m in py_api.finditer(src)]
            self.assertEqual(hits, [], f"outbound-network API imported/used in {rel}: {hits[:3]}")
        for rel in js_runtime:
            src = (ROOT / rel).read_text(encoding="utf-8")
            hits = [m.group(0) for m in js_api.finditer(src)]
            self.assertEqual(hits, [], f"outbound-network API used in {rel}: {hits[:3]}")
        # Built bundle is self-contained: no network API calls either.
        bundle = (ROOT / "desktop/plugin.js").read_text(encoding="utf-8")
        self.assertEqual(js_api.findall(bundle), [], "outbound-network API in generated bundle")

    def test_fixture_artifact_covers_all_scenarios(self):
        fixture = H.load_fixture()
        data = json.loads((ROOT / "data/scenarios.json").read_text(encoding="utf-8"))
        ids = [s["id"] for s in data["scenarios"]]
        self.assertEqual(sorted(fixture["summaries"]), sorted(ids))
        self.assertEqual(fixture["duration_ms"], 60000)
        for sid, sm in fixture["summaries"].items():
            self.assertEqual(sm["scenario_id"], sid)
            self.assertEqual(sm["elapsed_ms"], 60000)
            self.assertEqual(sm["segments"], [])
            self.assertGreater(sm["score"], 0)
            self.assertTrue(0 <= sm["accuracy"] <= 100)
            for k, v in sm.items():
                if isinstance(v, (int, float)) and not isinstance(v, bool):
                    self.assertTrue(abs(v) != float("inf") and v == v, f"{sid}.{k} not finite")


if __name__ == "__main__":
    unittest.main()
