"""Shared test helpers for KovaX Python tests (unittest, stdlib + FastAPI TestClient)."""

from __future__ import annotations

import importlib.util
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PY_DIR = Path(__file__).resolve().parent

_LOADED = {}


def set_temp_env():
    """Create a temp HERMES_HOME/data dir and point KOVA_DATA/HERMES_HOME at it."""
    tmp = Path(tempfile.mkdtemp(prefix="kovax-test-"))
    os.environ["HERMES_HOME"] = str(tmp)
    os.environ["KOVAX_DATA_DIR"] = str(tmp / "plugin-data" / "kovax")
    core = sys.modules.get("hermes_kovax_core")
    if core is not None:
        try:
            core.S.reset_store_cache()
            core.S.reset_data_dir_cache()
        except Exception:
            pass
    return tmp


def cleanup_env(tmp):
    # Drop cached stores/data dirs so the next temp dir starts clean.
    core = sys.modules.get("hermes_kovax_core")
    if core is not None:
        try:
            core.S.reset_store_cache()
            core.S.reset_data_dir_cache()
        except Exception:
            pass
    shutil.rmtree(tmp, ignore_errors=True)


def data_dir() -> Path:
    return Path(os.environ["KOVAX_DATA_DIR"])


def db_path() -> Path:
    return data_dir() / "kovax.db"


def _load_path(module_name: str, filename: str):
    if module_name in sys.modules:
        return sys.modules[module_name]
    spec = importlib.util.spec_from_file_location(module_name, ROOT / filename)
    module = importlib.util.module_from_spec(spec)
    sys.modules[module_name] = module
    spec.loader.exec_module(module)
    return module


def load_core():
    if "hermes_kovax_core" in sys.modules:
        return sys.modules["hermes_kovax_core"]
    return _load_path("hermes_kovax_core", "kovax_core.py")


def load_analytics():
    load_core()
    return sys.modules["hermes_kovax_analytics"]


def load_store():
    load_core()
    return sys.modules["hermes_kovax_store"]


def load_tools():
    if "hermes_kovax_tools" in sys.modules:
        return sys.modules["hermes_kovax_tools"]
    load_core()
    return _load_path("hermes_kovax_tools", "tools.py")


def load_api():
    key = "kovax_test_plugin_api"
    if key in _LOADED:
        return _LOADED[key]
    load_core()
    mod = _load_path(key, "dashboard/plugin_api.py")
    _LOADED[key] = mod
    return mod


def load_plugin_package():
    name = "hermes_plugins.kovax"
    if name in sys.modules:
        return sys.modules[name]
    load_core()
    spec = importlib.util.spec_from_file_location(
        name, ROOT / "__init__.py", submodule_search_locations=[str(ROOT)]
    )
    module = importlib.util.module_from_spec(spec)
    module.__path__ = [str(ROOT)]
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


def make_client():
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    api = load_api()
    app = FastAPI()
    app.include_router(api.router, prefix="/api/plugins/kovax")
    return TestClient(app)


PREFIX = "/api/plugins/kovax"


def make_summary(sid="static-grid", mode="free", score=12000, accuracy=85.0,
                 duration_ms=60000, elapsed_ms=60000, **overrides):
    """Build a complete engine-shaped summary that passes server validation."""
    segments_count = max(1, int(elapsed_ms // 1000)) if elapsed_ms > 0 else 1
    per_seg = round(float(score) / segments_count, 2)
    base = {
        "version": 1,
        "scenario_id": sid,
        "mode": mode,
        "seed": 123,
        "duration_ms": int(duration_ms),
        "elapsed_ms": int(elapsed_ms),
        "score": float(score),
        "accuracy": float(accuracy),
        "shots": 100,
        "hits": 85,
        "misses": 15,
        "clicks": 100,
        "kills": 80,
        "expired": 0,
        "max_combo": 20,
        "kps": round(80 * 1000.0 / max(1, elapsed_ms), 2),
        "spm": round(float(score) * 60000.0 / max(1, duration_ms if duration_ms > 0 else elapsed_ms), 2),
        "avg_ttk_ms": 500.0,
        "avg_precision": 0.7,
        "avg_flick_error_deg": 1.2,
        "overflicks": 3,
        "underflicks": 2,
        "headshots": 0,
        "headshot_pct": 0.0,
        "avg_reaction_ms": 0.0,
        "best_reaction_ms": 0.0,
        "rounds": 0,
        "correct": 0,
        "wrong": 0,
        "missed_rounds": 0,
        "early_clicks": 0,
        "track_fire_ms": 0,
        "track_on_target_ms": 0,
        "track_accuracy": 0.0,
        "track_avg_error_deg": 0.0,
        "track_error_std_deg": 0.0,
        "track_smoothness": 0.0,
        "segments": [
            {"i": i, "score": per_seg, "hits": 1, "shots": 2, "kills": 1, "on_target_ms": 0, "fire_ms": 0}
            for i in range(segments_count)
        ],
        "sensitivity": {"cm360": 30, "dpi": 800, "x_mult": 1.0, "y_mult": 1.0, "fov_ref": 103},
    }
    base.update(overrides)
    return base


def make_submission(sid="static-grid", run_uid=None, mode="free", duration_ms=60000,
                    elapsed_ms=60000, score=12000, accuracy=85.0, **overrides):
    payload = {
        "run_uid": run_uid or f"run-{abs(hash((sid, mode, score, accuracy))) % 10**12:012d}",
        "scenario_id": sid,
        "mode": mode,
        "duration_ms": int(duration_ms),
        "seed": 42,
        "routine_id": None,
        "benchmark_id": None,
        "daily_date": None,
        "started_at": "2026-12-15T10:00:00Z",
        "summary": make_summary(
            sid=sid, mode=mode, score=score, accuracy=accuracy,
            duration_ms=duration_ms, elapsed_ms=elapsed_ms,
        ),
    }
    payload.update(overrides)
    return payload


class FakeCtx:
    """Records registrations and simulates Desktop request_client."""

    def __init__(self, request_result=None, request_error=None):
        self.tools = []
        self.commands = []
        self.skills = []
        self.request_result = request_result
        self.request_error = request_error
        self.requests = []

    def register_tool(self, **kwargs):
        self.tools.append(kwargs)
        return None

    def register_command(self, name, handler, description="", args_hint=""):
        self.commands.append({"name": name, "handler": handler, "description": description, "args_hint": args_hint})
        return None

    def register_skill(self, name, path, description="", frontmatter=None):
        self.skills.append({"name": name, "path": path, "description": description})
        return None

    def request_client(self, session_id, name, payload=None, timeout=60.0):
        self.requests.append({"session_id": session_id, "name": name, "payload": payload, "timeout": timeout})
        if self.request_error is not None:
            raise self.request_error
        return self.request_result
