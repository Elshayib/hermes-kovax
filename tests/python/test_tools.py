import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _helpers as H


class ToolTests(unittest.TestCase):
    def setUp(self):
        self.tmp = H.set_temp_env()
        self.core = H.load_core()
        self.tools = H.load_tools()
        self.svc = self.core.get_service()

    def tearDown(self):
        H.cleanup_env(self.tmp)

    def _json(self, raw):
        self.assertIsInstance(raw, str)
        data = json.loads(raw)
        self.assertIsInstance(data, dict)
        return data

    def test_schemas_and_handlers_complete(self):
        names = ["kovax_open", "kovax_scenarios", "kovax_stats", "kovax_recommend", "kovax_history", "kovax_routines"]
        self.assertEqual(set(self.tools.SCHEMAS.keys()), set(names))
        self.assertEqual(set(self.tools.HANDLERS.keys()), set(names))
        self.assertEqual(set(self.tools.EMOJI.keys()), set(names))
        for n in names:
            self.assertTrue(callable(self.tools.HANDLERS[n]))
            self.assertEqual(self.tools.SCHEMAS[n]["name"], n)
            self.assertTrue(callable(self.tools.build_handler(n, None)))

    def test_open_no_desktop_paths(self):
        # no ctx / no session
        b = self._json(self.tools.handle_open({}))
        self.assertFalse(b["ok"])
        self.assertEqual(b["reason"], "no_desktop")
        self.assertIn("sidebar", b["hint"])
        self.assertEqual(b["hint"], self.tools.NO_DESKTOP_HINT)
        # ctx with no session id
        ctx = H.FakeCtx(request_result={"ok": True})
        b = self._json(self.tools.handle_open({"view": "home"}, ctx=ctx))
        self.assertEqual(b["reason"], "no_desktop")
        self.assertEqual(ctx.requests, [])
        # ctx whose request_client returns None (no window answered)
        ctx2 = H.FakeCtx(request_result=None)
        b = self._json(self.tools.handle_open({"view": "home"}, ctx=ctx2, session_id="s1"))
        self.assertEqual(b["reason"], "no_desktop")
        # ctx whose request_client raises
        ctx3 = H.FakeCtx(request_error=RuntimeError("no window"))
        b = self._json(self.tools.handle_open({}, ctx=ctx3, session_id="s1"))
        self.assertEqual(b["reason"], "no_desktop")
        # declined by desktop half
        ctx4 = H.FakeCtx(request_result={"ok": False})
        b = self._json(self.tools.handle_open({}, ctx=ctx4, session_id="s1"))
        self.assertEqual(b["reason"], "no_desktop")

    def test_open_success_payload_and_timeout(self):
        ctx = H.FakeCtx(request_result={"ok": True})
        b = self._json(self.tools.handle_open(
            {"view": "scenario", "scenario_id": "flick-gate", "duration_s": 60},
            ctx=ctx, session_id="sess-9",
        ))
        self.assertEqual(b, {"ok": True, "opened": True, "view": "scenario",
                             "scenario_id": "flick-gate", "duration_s": 60})
        self.assertEqual(len(ctx.requests), 1)
        req = ctx.requests[0]
        self.assertEqual(req["session_id"], "sess-9")
        self.assertEqual(req["name"], "trainer.open")
        self.assertEqual(req["payload"], {"view": "scenario", "scenario_id": "flick-gate", "duration_s": 60})
        self.assertEqual(req["timeout"], 5)
        # default view home, no extra keys
        ctx2 = H.FakeCtx(request_result={"ok": True})
        b2 = self._json(self.tools.handle_open({}, ctx=ctx2, session_id="sess-9"))
        self.assertEqual(b2, {"ok": True, "opened": True, "view": "home"})
        self.assertEqual(ctx2.requests[0]["payload"], {})

    def test_open_validation(self):
        for bad in ({"view": "nope"}, {"scenario_id": "nope"}, {"duration_s": 5},
                    {"duration_s": 601}, {"duration_s": "abc"}, {"scenario_id": 5}):
            b = self._json(self.tools.handle_open(bad))
            self.assertFalse(b["ok"], bad)
            self.assertIn("error", b)
        # Nonexistent custom-* ids must fail like unknown built-in ids and
        # must not be forwarded to Desktop.
        ctx = H.FakeCtx(request_result={"ok": True})
        b = self._json(self.tools.handle_open(
            {"view": "scenario", "scenario_id": "custom-does-not-exist-1234"},
            ctx=ctx, session_id="sess-1",
        ))
        self.assertFalse(b["ok"])
        self.assertIn("error", b)
        self.assertIn("custom-does-not-exist-1234", b["error"])
        self.assertNotIn("opened", b)
        self.assertEqual(ctx.requests, [])

    def test_open_real_custom_scenario_and_deleted_custom(self):
        sc = self.svc.save_custom({"name": "Open Me", "base_id": "static-grid", "duration_s": 60})["scenario"]
        cid = sc["id"]
        ctx = H.FakeCtx(request_result={"ok": True})
        b = self._json(self.tools.handle_open(
            {"view": "scenario", "scenario_id": cid, "duration_s": 45},
            ctx=ctx, session_id="sess-1",
        ))
        self.assertTrue(b["ok"])
        self.assertTrue(b["opened"])
        self.assertEqual(b["scenario_id"], cid)
        self.assertEqual(ctx.requests[0]["payload"],
                         {"view": "scenario", "scenario_id": cid, "duration_s": 45})
        # deleting the custom scenario makes the id invalid again
        self.assertEqual(self.client_delete_custom(cid), 200)
        ctx2 = H.FakeCtx(request_result={"ok": True})
        b2 = self._json(self.tools.handle_open(
            {"view": "scenario", "scenario_id": cid}, ctx=ctx2, session_id="sess-1",
        ))
        self.assertFalse(b2["ok"])
        self.assertEqual(ctx2.requests, [])

    def client_delete_custom(self, cid):
        self.assertTrue(self.svc.delete_custom(cid)["ok"])
        return 200

    def test_scenarios_tool(self):
        b = self._json(self.tools.handle_scenarios({}))
        self.assertTrue(b["ok"])
        self.assertEqual(b["count"], 30)  # default limit 30
        self.assertEqual(b["total"], 32)
        b2 = self._json(self.tools.handle_scenarios({"limit": 100}))
        self.assertEqual(b2["count"], 32)
        rows = b2["scenarios"]
        for r in rows:
            for k in ("id", "name", "category", "kind", "camera", "difficulty", "duration_s",
                      "custom", "benchmark", "pb", "plays", "best_rating", "description", "coach_tip"):
                self.assertIn(k, r)
        # benchmark first, in benchmark order
        first_nine = [r["id"] for r in rows[:9]]
        self.assertEqual(first_nine, [
            "static-grid", "flick-gate", "popcorn-rush", "micro-flick", "smooth-orbit",
            "reactive-strafe", "switchyard", "strafe-duel", "reflex-gate",
        ])
        self.assertTrue(all(r["benchmark"] for r in rows[:9]))
        # filters
        bench = self._json(self.tools.handle_scenarios({"benchmark_only": True}))
        self.assertEqual(bench["count"], 9)
        cat = self._json(self.tools.handle_scenarios({"category": "precision", "limit": 100}))
        self.assertTrue(all(r["category"] == "precision" for r in cat["scenarios"]))
        kind = self._json(self.tools.handle_scenarios({"kind": "track_reactive", "limit": 100}))
        self.assertEqual(kind["count"], 4)
        self.assertTrue(all(r["kind"] == "track_reactive" for r in kind["scenarios"]))
        search = self._json(self.tools.handle_scenarios({"search": "HEADHUNTER"}))
        self.assertEqual([r["id"] for r in search["scenarios"]], ["headhunter-switch"])
        # validation
        for bad in ({"category": "nope"}, {"kind": "nope"}, {"limit": 0}, {"limit": 101},
                    {"benchmark_only": "yes"}, {"search": 5}, {"limit": "abc"}):
            b = self._json(self.tools.handle_scenarios(bad))
            self.assertFalse(b["ok"], bad)
            self.assertIn("error", b)

    def test_stats_tool(self):
        b0 = self._json(self.tools.handle_stats({}))
        self.assertTrue(b0["ok"])
        for k in ("profile", "skills", "rank", "volume", "accuracy", "trend",
                  "strengths", "weaknesses", "recent_pbs", "benchmark_latest"):
            self.assertIn(k, b0)
        self.assertEqual(b0["volume"]["runs"], 0)
        self.assertEqual(len(b0["strengths"]), 3)
        self.assertEqual(len(b0["weaknesses"]), 3)
        self.assertIsNone(b0["benchmark_latest"])
        # add runs
        self.svc.submit_run(H.make_submission(uid="tool-stats-0001", sid="static-grid", score=11000, accuracy=85))
        self.svc.submit_run(H.make_submission(uid="tool-stats-0002", sid="flick-gate", score=9000, accuracy=75))
        b = self._json(self.tools.handle_stats({"days": 30}))
        self.assertEqual(b["volume"]["runs"], 2)
        self.assertEqual(b["accuracy"]["avg"], 80.0)
        self.assertEqual(len(b["trend"]), 1)
        self.assertTrue(b["recent_pbs"])
        # filtered
        bf = self._json(self.tools.handle_stats({"days": 30, "scenario_id": "static-grid"}))
        self.assertEqual(bf["volume"]["runs"], 1)
        self.assertIn("scenario_stats", bf)
        self.assertEqual(bf["scenario_stats"]["scenario_id"], "static-grid")
        # stats with category unknown
        for bad in ({"days": 0}, {"days": 3651}, {"days": "abc"}, {"scenario_id": "nope"},
                    {"category": "nope"}, {"days": True}):
            r = self._json(self.tools.handle_stats(bad))
            self.assertFalse(r["ok"], bad)

    def test_recommend_tool(self):
        b = self._json(self.tools.handle_recommend({}))
        self.assertTrue(b["ok"])
        self.assertEqual(b["minutes"], 15)
        self.assertTrue(b["items"])
        b2 = self._json(self.tools.handle_recommend({"minutes": 30, "focus": "tracking"}))
        self.assertEqual(b2["minutes"], 30)
        self.assertEqual(b2["focus"], "tracking")
        b3 = self._json(self.tools.handle_recommend({"minutes": 1}))
        self.assertFalse(b3["ok"])
        b4 = self._json(self.tools.handle_recommend({"minutes": 121}))
        self.assertFalse(b4["ok"])
        b5 = self._json(self.tools.handle_recommend({"focus": "bogus"}))
        self.assertFalse(b5["ok"])
        b6 = self._json(self.tools.handle_recommend({"focus": "precision"}))
        self.assertTrue(b6["ok"])
        self.assertEqual(b6["focus"], "precision")

    def test_history_tool(self):
        b0 = self._json(self.tools.handle_history({}))
        self.assertTrue(b0["ok"])
        self.assertEqual(b0["count"], 0)
        self.assertEqual(b0["runs"], [])
        self.svc.submit_run(H.make_submission(uid="tool-hist-0001", sid="static-grid", score=10000, mode="free"))
        self.svc.submit_run(H.make_submission(uid="tool-hist-0002", sid="flick-gate", score=11000, mode="free"))
        b = self._json(self.tools.handle_history({"limit": 1}))
        self.assertEqual(b["count"], 1)
        self.assertEqual(b["runs"][0]["scenario_id"], "flick-gate")
        bf = self._json(self.tools.handle_history({"category": "flicking"}))
        self.assertEqual(bf["count"], 1)
        for bad in ({"limit": 0}, {"limit": 51}, {"limit": "x"}, {"mode": "nope"},
                    {"category": "nope"}, {"days": 0}, {"days": 3651}):
            r = self._json(self.tools.handle_history(bad))
            self.assertFalse(r["ok"], bad)

    def test_routines_tool_crud(self):
        b = self._json(self.tools.handle_routines({}))
        self.assertTrue(b["ok"])
        self.assertEqual(len(b["routines"]), 6)
        # default action is list
        b2 = self._json(self.tools.handle_routines({"action": "list"}))
        self.assertEqual(len(b2["routines"]), 6)
        # show
        s = self._json(self.tools.handle_routines({"action": "show", "id": "builtin-flick"}))
        self.assertTrue(s["ok"])
        self.assertEqual(s["routine"]["name"], "Flick Lab")
        miss = self._json(self.tools.handle_routines({"action": "show", "id": "nope"}))
        self.assertFalse(miss["ok"])
        # show without id
        self.assertFalse(self._json(self.tools.handle_routines({"action": "show"}))["ok"])
        # create
        c = self._json(self.tools.handle_routines({
            "action": "create", "name": "Tool Routine", "description": "made by agent",
            "items": [{"scenario_id": "static-grid", "duration_s": 30, "rounds": 2}],
        }))
        self.assertTrue(c["ok"])
        rid = c["routine"]["id"]
        self.assertTrue(rid.startswith("custom-"))
        self.assertEqual(c["routine"]["total_s"], 60)
        # show created
        s2 = self._json(self.tools.handle_routines({"action": "show", "id": rid}))
        self.assertEqual(s2["routine"]["id"], rid)
        # invalid create payloads
        for bad in (
            {"action": "create", "name": "", "items": [{"scenario_id": "static-grid", "duration_s": 30, "rounds": 1}]},
            {"action": "create", "name": "x", "items": []},
            {"action": "create", "name": "x", "items": [{"scenario_id": "nope", "duration_s": 30, "rounds": 1}]},
            {"action": "create", "name": "x", "items": [{"scenario_id": "static-grid", "duration_s": 20, "rounds": 1}]},
            {"action": "create", "name": "x", "items": "nope"},
            {"action": "create", "name": "x", "items": [{"scenario_id": "static-grid", "duration_s": 30, "rounds": 1}], "id": "builtin-warmup"},
        ):
            r = self._json(self.tools.handle_routines(bad))
            self.assertFalse(r["ok"], bad)
        # delete builtin rejected
        d_builtin = self._json(self.tools.handle_routines({"action": "delete", "id": "builtin-warmup"}))
        self.assertFalse(d_builtin["ok"])
        # delete custom
        d = self._json(self.tools.handle_routines({"action": "delete", "id": rid}))
        self.assertTrue(d["ok"])
        self.assertFalse(self._json(self.tools.handle_routines({"action": "show", "id": rid}))["ok"])
        self.assertFalse(self._json(self.tools.handle_routines({"action": "delete", "id": rid}))["ok"])
        # bad action
        self.assertFalse(self._json(self.tools.handle_routines({"action": "nuke"}))["ok"])

    def test_handlers_never_raise_on_garbage(self):
        handlers = [
            self.tools.handle_open, self.tools.handle_scenarios, self.tools.handle_stats,
            self.tools.handle_recommend, self.tools.handle_history, self.tools.handle_routines,
        ]
        garbage = [None, [], "str", 5, {"weird": object()}, {"limit": {"a": 1}}, {"items": [None]}]
        for fn in handlers:
            for g in garbage:
                raw = fn(g)
                data = self._json(raw)
                self.assertIn("ok", data)
        # build_handler wrappers too
        for name in self.tools.SCHEMAS:
            h = self.tools.build_handler(name, None)
            for g in garbage:
                data = self._json(h(g))
                self.assertIn("ok", data)

    def test_slash_command_and_registration(self):
        pkg = H.load_plugin_package()
        ctx = H.FakeCtx(request_result={"ok": True})
        pkg.register(ctx)
        self.assertEqual(len(ctx.tools), 6)
        self.assertEqual({t["name"] for t in ctx.tools}, set(self.tools.SCHEMAS.keys()))
        self.assertTrue(all(t["toolset"] == "kovax" for t in ctx.tools))
        self.assertTrue(all(t["emoji"] for t in ctx.tools))
        self.assertTrue(all(callable(t["handler"]) for t in ctx.tools))
        self.assertEqual(len(ctx.commands), 1)
        cmd = ctx.commands[0]
        self.assertEqual(cmd["name"], "aim")
        self.assertTrue(cmd["description"])
        self.assertTrue(cmd["args_hint"])
        self.assertEqual(len(ctx.skills), 1)
        self.assertEqual(ctx.skills[0]["name"], "aim-training")
        self.assertTrue(Path(ctx.skills[0]["path"]).exists())
        self.assertTrue(10 <= len(ctx.skills[0]["description"]) <= 60)

        handler = cmd["handler"]
        help_text = handler("")
        self.assertIn("/aim open", help_text)
        self.assertIn("/aim stats", help_text)
        self.assertIn("/aim help", handler("help"))
        # open with desktop success
        opened = handler("open flick-gate", session_id="sess-1")
        self.assertIn("opened", opened.lower())
        self.assertEqual(ctx.requests[-1]["name"], "trainer.open")
        self.assertEqual(ctx.requests[-1]["payload"], {"view": "scenario", "scenario_id": "flick-gate"})
        self.assertEqual(ctx.requests[-1]["timeout"], 5)
        # open without session / no window -> hint, never error
        ctx_none = H.FakeCtx(request_result=None)
        pkg2 = H.load_plugin_package()
        ctx2 = H.FakeCtx(request_result=None)
        pkg2.register(ctx2)
        h2 = ctx2.commands[0]["handler"]
        hint = h2("open")
        self.assertIn("sidebar", hint.lower())
        hint2 = h2("open flick-gate", session_id="sess-1")
        self.assertIn("sidebar", hint2.lower())
        # unknown scenario (built-in and nonexistent custom-* validated against store)
        self.assertIn("unknown", h2("open no-such-scenario").lower())
        before = len(ctx2.requests)
        unknown_custom = h2("open custom-does-not-exist-1234", session_id="sess-1")
        self.assertIn("unknown", unknown_custom.lower())
        self.assertEqual(len(ctx2.requests), before)
        # a real custom scenario is valid for /aim open
        real_custom = self.svc.save_custom({"name": "Slash Custom", "base_id": "static-grid", "duration_s": 60})["scenario"]
        before_ok = len(ctx.requests)
        opened_custom = handler("open " + real_custom["id"], session_id="sess-1")
        self.assertIn("opened", opened_custom.lower())
        self.assertEqual(len(ctx.requests), before_ok + 1)
        self.assertEqual(ctx.requests[-1]["payload"]["scenario_id"], real_custom["id"])
        # stats / scenarios / recommend / history after a run
        self.svc.submit_run(H.make_submission(uid="slash-run-0001", sid="static-grid", score=11000, accuracy=85))
        self.assertIn("KovaX stats", handler("stats"))
        self.assertIn("Overall:", handler("stats 30"))
        self.assertIn("KovaX scenarios", handler("scenarios"))
        self.assertIn("KovaX session plan", handler("recommend 15"))
        self.assertIn("KovaX recent runs", handler("history 5"))
        self.assertIn("usage", handler("stats abc").lower())
        self.assertIn("unknown subcommand", handler("nonsense").lower())
        # never raises
        for raw in [None, "open", "open " + "x" * 1000, "stats -1", "recommend abc", "history 0"]:
            res = handler(raw if raw is not None else "")
            self.assertIsInstance(res, str)


if __name__ == "__main__":
    unittest.main()
