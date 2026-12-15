"""Optional Hermes desktop-surface lint integration test.

Uses the real local Hermes ``hermes_cli.plugin_validate_desktop`` rule set when a
Hermes checkout is available (env ``KOVAX_HERMES_SRC`` or the default developer
location); skips cleanly elsewhere (e.g. offline CI without Hermes source).
"""

from __future__ import annotations

import importlib.util
import os
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _helpers as H

ROOT = H.ROOT


def _find_hermes_src():
    candidates = []
    env = os.environ.get("KOVAX_HERMES_SRC")
    if env:
        candidates.append(Path(env))
    try:
        import hermes_cli.plugin_validate_desktop as mod  # noqa: F401
        return None  # importable directly
    except Exception:
        pass
    # developer machine convention (Hermes home sibling), harmless if absent
    home = Path.home()
    for p in (home / "AppData/Local/hermes/hermes-agent",
              home / ".hermes/hermes-agent",
              home / "hermes-agent"):
        candidates.append(p)
    for c in candidates:
        if (c / "hermes_cli" / "plugin_validate_desktop.py").is_file():
            return c
    return None


class HermesDesktopSurfaceTests(unittest.TestCase):
    def setUp(self):
        self.mod = None
        try:
            import hermes_cli.plugin_validate_desktop as mod
            self.mod = mod
        except Exception:
            src = _find_hermes_src()
            if src is None:
                self.skipTest("Hermes source not available (set KOVAX_HERMES_SRC to enable)")
            path = Path(src) / "hermes_cli" / "plugin_validate_desktop.py"
            spec = importlib.util.spec_from_file_location("kovax_it_hermes_desktop_lint", path)
            if spec is None or spec.loader is None:
                self.skipTest("could not load Hermes desktop validator")
            mod = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(mod)
            self.mod = mod

    def test_desktop_surface_zero_refusals_zero_review_cues(self):
        src = (ROOT / "desktop/plugin.js").read_text(encoding="utf-8")
        self.assertEqual(self.mod.desktop_surface_findings(src), [],
                         "Hermes desktop_surface_findings reported refusals")
        self.assertEqual(self.mod.desktop_review_findings(src), [],
                         "Hermes desktop_review_findings reported review cues")

    def test_desktop_surface_hits_on_plugin_dir(self):
        if not hasattr(self.mod, "desktop_surface_hits"):
            self.skipTest("Hermes validator has no desktop_surface_hits in this version")
        self.assertEqual(self.mod.desktop_surface_hits(ROOT), [],
                         "desktop_surface_hits reported findings in plugin tree")
        if hasattr(self.mod, "desktop_review_findings"):
            cues = self.mod.desktop_surface_hits(ROOT, self.mod.desktop_review_findings)
            self.assertEqual(cues, [], "desktop_surface_hits reported review cues")


if __name__ == "__main__":
    unittest.main()
