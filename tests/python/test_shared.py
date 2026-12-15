import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _helpers as H

P = H.PREFIX


class SharedModuleTests(unittest.TestCase):
    def setUp(self):
        self.tmp = H.set_temp_env()
        self.core = H.load_core()
        self.client = H.make_client()

    def tearDown(self):
        H.cleanup_env(self.tmp)

    def test_single_core_module_and_submodules(self):
        # Loading the API, the tools module and the package must all resolve to one core object.
        api = H.load_api()
        tools = H.load_tools()
        pkg = H.load_plugin_package()
        self.assertIs(api.CORE, self.core)
        self.assertIs(tools._load_core(), self.core)
        self.assertIs(pkg.CORE, self.core)
        self.assertIs(sys.modules.get("hermes_kovax_core"), self.core)
        self.assertIn("hermes_kovax_store", sys.modules)
        self.assertIn("hermes_kovax_analytics", sys.modules)
        self.assertIs(self.core.S, sys.modules["hermes_kovax_store"])
        self.assertIs(self.core.A, sys.modules["hermes_kovax_analytics"])
        self.assertIs(self.core.SERVICE, api.SVC)
        self.assertIs(self.core.get_service(), self.core.SERVICE)

    def test_api_write_readable_by_tools_and_vice_versa(self):
        # Submit through the REST API -> agent tools read the same DB.
        r = self.client.post(P + "/runs", json=H.make_submission(run_uid="shared-run-0001", score=11111))
        self.assertEqual(r.status_code, 200)
        tools = H.load_tools()
        hist = json.loads(tools.handle_history({"limit": 5}))
        self.assertTrue(hist["ok"])
        self.assertEqual(hist["count"], 1)
        self.assertEqual(hist["runs"][0]["run_uid"], "shared-run-0001")
        self.assertEqual(hist["runs"][0]["score"], 11111.0)
        # Create a routine through an agent tool -> REST API sees it.
        created = json.loads(tools.handle_routines({
            "action": "create", "name": "Shared Routine",
            "items": [{"scenario_id": "static-grid", "duration_s": 60, "rounds": 1}],
        }))
        self.assertTrue(created["ok"])
        rid = created["routine"]["id"]
        listing = self.client.get(P + "/routines").json()
        self.assertIn(rid, [r["id"] for r in listing["routines"]])
        # Delete through API -> tool no longer sees it.
        self.assertEqual(self.client.delete(P + f"/routines/{rid}").status_code, 200)
        show = json.loads(tools.handle_routines({"action": "show", "id": rid}))
        self.assertFalse(show["ok"])

    def test_one_database_file_under_temp_data_dir(self):
        self.client.get(P + "/health")
        # health does not create the DB; bootstrap/submit does
        db = H.db_path()
        self.assertEqual(db, Path(self.tmp) / "plugin-data" / "kovax" / "kovax.db")
        self.client.get(P + "/bootstrap")
        self.assertTrue(db.exists())
        # nothing written outside the data dir
        outside = [p for p in Path(self.tmp).rglob("*") if p.is_file() and db.parent not in p.parents and p != db]
        self.assertEqual([str(p) for p in outside], [])

    def test_router_endpoints_match_contract(self):
        api = H.load_api()
        routes = {(m, r.path) for r in api.router.routes for m in getattr(r, "methods", set())}
        expected = {
            ("GET", "/health"),
            ("GET", "/bootstrap"),
            ("GET", "/scenarios"),
            ("GET", "/progress"),
            ("GET", "/recommendations"),
            ("POST", "/runs"),
            ("GET", "/runs"),
            ("GET", "/runs/{run_id}"),
            ("GET", "/export"),
            ("POST", "/benchmarks/start"),
            ("DELETE", "/benchmarks/active"),
            ("GET", "/benchmarks"),
            ("GET", "/routines"),
            ("POST", "/routines"),
            ("DELETE", "/routines/{routine_id}"),
            ("POST", "/custom"),
            ("DELETE", "/custom/{custom_id}"),
            ("POST", "/custom/encode"),
            ("POST", "/custom/decode"),
            ("PUT", "/profile"),
        }
        self.assertTrue(expected.issubset(routes), expected - routes)
        api_module = api.router
        self.assertTrue(hasattr(api_module, "routes"))

    def test_package_registration_matches_manifest(self):
        import yaml
        pkg = H.load_plugin_package()
        ctx = H.FakeCtx(request_result={"ok": True})
        pkg.register(ctx)
        manifest = yaml.safe_load((H.ROOT / "plugin.yaml").read_text(encoding="utf-8"))
        self.assertEqual([t["name"] for t in ctx.tools], manifest["provides_tools"])
        self.assertEqual(manifest["provides_hooks"], [])
        tools = H.load_tools()
        for reg in ctx.tools:
            self.assertEqual(reg["schema"]["name"], reg["name"])
            self.assertEqual(reg["schema"], tools.SCHEMAS[reg["name"]])
        self.assertEqual(ctx.commands[0]["name"], "aim")
        self.assertEqual(ctx.skills[0]["name"], "aim-training")
        self.assertEqual(self.core.SCHEMA_VERSION, manifest["api_version"])

    def test_manifest_schema_and_skill_names(self):
        import yaml
        manifest = yaml.safe_load((H.ROOT / "plugin.yaml").read_text(encoding="utf-8"))
        self.assertEqual(manifest["name"], "kovax")
        dashboard = json.loads((H.ROOT / "dashboard" / "manifest.json").read_text(encoding="utf-8"))
        self.assertEqual(dashboard["name"], manifest["name"])
        self.assertEqual(manifest["manifest_version"], 2)
        self.assertEqual(manifest["requires_hermes"], ">=0.22.6")
        tools = H.load_tools()
        self.assertEqual(sorted(tools.SCHEMAS.keys()), sorted(manifest["provides_tools"]))
        skill_text = (H.ROOT / "skills" / "aim-training" / "SKILL.md").read_text(encoding="utf-8")
        self.assertIn("name: aim-training", skill_text)
        self.assertIn("not invent", skill_text.lower())


if __name__ == "__main__":
    unittest.main()
