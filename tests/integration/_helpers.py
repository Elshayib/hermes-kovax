"""Shared helpers for KovaX integration tests (stdlib + FastAPI TestClient)."""

from __future__ import annotations

import copy
import importlib.util
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
INTEGRATION_DIR = Path(__file__).resolve().parent
FIXTURE_PATH = INTEGRATION_DIR / "fixtures" / "reference_summaries.json"
PREFIX = "/api/plugins/kovax"

_CACHE = {}


def load_module(name: str, rel_path: str):
    if name in sys.modules:
        return sys.modules[name]
    if name in _CACHE:
        return _CACHE[name]
    path = ROOT / rel_path
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise ImportError(f"cannot load {path}")
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    _CACHE[name] = mod
    return mod


def load_core():
    return load_module("hermes_kovax_core", "kovax_core.py")


def load_api():
    load_core()
    return load_module("kovax_it_plugin_api", "dashboard/plugin_api.py")


def load_tools():
    load_core()
    # tools.py loads schemas by path; use a distinct module name so we do not
    # collide with tests/python/_helpers.
    return load_module("kovax_it_tools", "tools.py")


def load_build():
    return load_module("kovax_it_build", "build.py")


def load_fixture():
    if not FIXTURE_PATH.is_file():
        raise FileNotFoundError(f"reference summaries fixture missing: {FIXTURE_PATH}")
    return json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))


def set_temp_env():
    tmp = Path(tempfile.mkdtemp(prefix="kovax-it-"))
    os.environ["HERMES_HOME"] = str(tmp)
    os.environ["KOVAX_DATA_DIR"] = str(tmp / "plugin-data" / "kovax")
    return tmp


def cleanup_env(tmp):
    core = sys.modules.get("hermes_kovax_core")
    if core is not None:
        try:
            core.S.reset_store_cache()
        except Exception:
            pass
    shutil.rmtree(tmp, ignore_errors=True)


def make_client():
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    api = load_api()
    app = FastAPI()
    app.include_router(api.router, prefix=PREFIX)
    return TestClient(app)


def submission_from_summary(summary, scenario_id, mode="free", run_uid=None,
                            duration_ms=None, elapsed_ms=None, **overrides):
    """Build a RunSubmission body from a fixture engine summary."""
    s = copy.deepcopy(summary)
    dur = int(s.get("duration_ms", 60000) if duration_ms is None else duration_ms)
    el = int(s.get("elapsed_ms", dur) if elapsed_ms is None else elapsed_ms)
    s["scenario_id"] = scenario_id
    s["mode"] = mode
    s["duration_ms"] = dur
    s["elapsed_ms"] = el
    if duration_ms is not None or elapsed_ms is not None:
        # recompute rate metrics for changed durations so the payload is coherent
        base_dur = float(summary.get("duration_ms") or summary.get("elapsed_ms") or 60000)
        base_score = float(summary.get("score", 0))
        rate = base_score * 60000.0 / max(1.0, float(summary.get("elapsed_ms") or base_dur))
        s["score"] = min(5000000.0, rate * max(1, el) / 60000.0)
        s["spm"] = s["score"] * 60000.0 / max(1, el)
        s["kps"] = float(s.get("kills", 0)) * 1000.0 / max(1, el)
    body = {
        "run_uid": run_uid or f"it-{scenario_id}-{mode}",
        "scenario_id": scenario_id,
        "mode": mode,
        "duration_ms": dur,
        "seed": int(s.get("seed", 42)),
        "routine_id": None,
        "benchmark_id": None,
        "daily_date": None,
        "started_at": "2026-12-15T10:00:00Z",
        "summary": s,
    }
    body.update(overrides)
    return body
