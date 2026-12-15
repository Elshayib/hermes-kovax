"""KovaX agent tool handlers.

Every handler accepts ``(args, **kwargs)`` (a ``ctx`` may be supplied by the
registration closure), validates its inputs defensively, and ALWAYS returns a
JSON string — it never raises.  Toolset: ``kovax``.  The handlers call the
same shared core service as the REST API, so both entrypoints use one
analytics implementation and one SQLite database.
"""

from __future__ import annotations

import importlib.util
import json
import sys
import threading
from pathlib import Path
from typing import Any, Callable, Dict, Optional

_ROOT = Path(__file__).resolve().parent
_LOCK = threading.Lock()


def _load_by_path(module_name: str, filename: str):
    existing = sys.modules.get(module_name)
    if existing is not None:
        return existing
    with _LOCK:
        existing = sys.modules.get(module_name)
        if existing is not None:
            return existing
        spec = importlib.util.spec_from_file_location(module_name, _ROOT / filename)
        if spec is None or spec.loader is None:
            raise ImportError(f"kovax: cannot load {filename}")
        module = importlib.util.module_from_spec(spec)
        sys.modules[module_name] = module
        spec.loader.exec_module(module)
        return module


def _load_core():
    return _load_by_path("hermes_kovax_core", "kovax_core.py")


def _load_schemas():
    try:
        from . import schemas as s  # package import
        return s
    except Exception:
        pass
    return _load_by_path("hermes_kovax_schemas", "schemas.py")


SCHEMAS_MOD = _load_schemas()
SCHEMAS: Dict[str, Dict[str, Any]] = SCHEMAS_MOD.SCHEMAS

EMOJI = {
    "kovax_open": "🎯",
    "kovax_scenarios": "🎯",
    "kovax_stats": "📊",
    "kovax_recommend": "🧭",
    "kovax_history": "🕘",
    "kovax_routines": "📋",
}

NO_DESKTOP_HINT = "Open KovaX from the Hermes sidebar, or run /aim open in Hermes Desktop."


def _dumps(payload: Dict[str, Any]) -> str:
    try:
        return json.dumps(payload, ensure_ascii=False)
    except Exception:
        return json.dumps({"ok": False, "error": "KovaX tool could not encode its result"})


def _error(message: str) -> str:
    return _dumps({"ok": False, "error": str(message)})


def _args_dict(args: Any) -> Dict[str, Any]:
    if args is None:
        return {}
    if isinstance(args, dict):
        return args
    raise ValueError("arguments must be an object")


def _opt_str(value: Any, name: str) -> Optional[str]:
    if value is None or value == "":
        return None
    if not isinstance(value, str):
        raise ValueError(f"{name} must be a string")
    return value.strip()


def _int_arg(value: Any, name: str, default: int, lo: Optional[int] = None, hi: Optional[int] = None) -> int:
    if value is None:
        return default
    if isinstance(value, bool):
        raise ValueError(f"{name} must be an integer")
    if isinstance(value, str):
        try:
            value = int(value.strip())
        except ValueError:
            raise ValueError(f"{name} must be an integer")
    if not isinstance(value, int):
        raise ValueError(f"{name} must be an integer")
    if lo is not None and value < lo:
        raise ValueError(f"{name} must be >= {lo}")
    if hi is not None and value > hi:
        raise ValueError(f"{name} must be <= {hi}")
    return int(value)


def _no_desktop(extra: Optional[Dict[str, Any]] = None) -> str:
    payload: Dict[str, Any] = {
        "ok": False,
        "reason": "no_desktop",
        "hint": NO_DESKTOP_HINT,
    }
    if extra:
        payload.update(extra)
    return _dumps(payload)


# ---------------------------------------------------------------------------
# kovax_open
# ---------------------------------------------------------------------------

def handle_open(args: Any = None, ctx: Any = None, **kwargs: Any) -> str:
    try:
        a = _args_dict(args)
        view = a.get("view")
        if view is not None:
            if not isinstance(view, str) or view not in SCHEMAS_MOD.VIEWS:
                raise ValueError("view must be one of " + ", ".join(SCHEMAS_MOD.VIEWS))
        scenario_id = _opt_str(a.get("scenario_id"), "scenario_id")
        if scenario_id is not None:
            if len(scenario_id) > 64 or any(ch not in "abcdefghijklmnopqrstuvwxyz0123456789-" for ch in scenario_id):
                raise ValueError("scenario_id must be a kebab-case id")
            # Validate both built-in and custom ids against the real catalog/store;
            # a nonexistent custom-* id must fail like any unknown built-in.
            core = _load_core()
            if scenario_id not in core.builtin_map():
                if not core.get_service().scenario_exists(scenario_id):
                    raise ValueError(f"Unknown scenario_id: {scenario_id}")
        duration_s = a.get("duration_s")
        if duration_s is not None:
            duration_s = _int_arg(duration_s, "duration_s", 0, 15, 600)
        payload: Dict[str, Any] = {}
        if view is not None:
            payload["view"] = view
        if scenario_id is not None:
            payload["scenario_id"] = scenario_id
        if duration_s is not None:
            payload["duration_s"] = duration_s
        session_id = kwargs.get("session_id")
        if ctx is None or not session_id or not hasattr(ctx, "request_client"):
            return _no_desktop({"view": view} if view else None)
        try:
            result = ctx.request_client(session_id, "trainer.open", payload, timeout=5)
        except Exception:
            return _no_desktop({"view": view} if view else None)
        if result is None:
            return _no_desktop({"view": view} if view else None)
        if isinstance(result, dict) and result.get("ok") is False:
            return _no_desktop({"view": view} if view else None)
        out: Dict[str, Any] = {
            "ok": True,
            "opened": True,
            "view": payload.get("view") or "home",
        }
        if "scenario_id" in payload:
            out["scenario_id"] = payload["scenario_id"]
        if "duration_s" in payload:
            out["duration_s"] = payload["duration_s"]
        return _dumps(out)
    except Exception as exc:
        return _error(str(exc))


# ---------------------------------------------------------------------------
# kovax_scenarios
# ---------------------------------------------------------------------------

def handle_scenarios(args: Any = None, ctx: Any = None, **kwargs: Any) -> str:
    try:
        a = _args_dict(args)
        category = _opt_str(a.get("category"), "category")
        if category is not None and category not in SCHEMAS_MOD.CATEGORIES:
            raise ValueError(f"Invalid category: {category}")
        kind = _opt_str(a.get("kind"), "kind")
        if kind is not None and kind not in SCHEMAS_MOD.KINDS:
            raise ValueError(f"Invalid kind: {kind}")
        search = a.get("search")
        if search is not None and not isinstance(search, str):
            raise ValueError("search must be a string")
        benchmark_only = a.get("benchmark_only", False)
        if not isinstance(benchmark_only, bool):
            raise ValueError("benchmark_only must be a boolean")
        limit = _int_arg(a.get("limit"), "limit", 30, 1, 100)
        core = _load_core()
        result = core.get_service().tool_scenarios(
            category=category, search=search, kind=kind,
            benchmark_only=benchmark_only, limit=limit,
        )
        return _dumps(result)
    except Exception as exc:
        return _error(str(exc))


# ---------------------------------------------------------------------------
# kovax_stats
# ---------------------------------------------------------------------------

def handle_stats(args: Any = None, ctx: Any = None, **kwargs: Any) -> str:
    try:
        a = _args_dict(args)
        days = _int_arg(a.get("days"), "days", 30, 1, 3650)
        scenario_id = _opt_str(a.get("scenario_id"), "scenario_id")
        category = _opt_str(a.get("category"), "category")
        if category is not None and category not in SCHEMAS_MOD.CATEGORIES:
            raise ValueError(f"Invalid category: {category}")
        core = _load_core()
        result = core.get_service().tool_stats(days=days, scenario_id=scenario_id, category=category)
        return _dumps(result)
    except Exception as exc:
        return _error(str(exc))


# ---------------------------------------------------------------------------
# kovax_recommend
# ---------------------------------------------------------------------------

def handle_recommend(args: Any = None, ctx: Any = None, **kwargs: Any) -> str:
    try:
        a = _args_dict(args)
        minutes = _int_arg(a.get("minutes"), "minutes", 15, 5, 120)
        focus = _opt_str(a.get("focus"), "focus")
        core = _load_core()
        result = core.get_service().recommendations(minutes=minutes, focus=focus)
        return _dumps(result)
    except Exception as exc:
        return _error(str(exc))


# ---------------------------------------------------------------------------
# kovax_history
# ---------------------------------------------------------------------------

def handle_history(args: Any = None, ctx: Any = None, **kwargs: Any) -> str:
    try:
        a = _args_dict(args)
        limit = _int_arg(a.get("limit"), "limit", 10, 1, 50)
        scenario_id = _opt_str(a.get("scenario_id"), "scenario_id")
        category = _opt_str(a.get("category"), "category")
        if category is not None and category not in SCHEMAS_MOD.CATEGORIES:
            raise ValueError(f"Invalid category: {category}")
        mode = _opt_str(a.get("mode"), "mode")
        if mode is not None and mode not in SCHEMAS_MOD.MODES:
            raise ValueError(f"Invalid mode: {mode}")
        days = a.get("days")
        if days is not None:
            days = _int_arg(days, "days", 0, 1, 3650)
        core = _load_core()
        result = core.get_service().tool_history(
            limit=limit, scenario_id=scenario_id, category=category, mode=mode, days=days,
        )
        return _dumps(result)
    except Exception as exc:
        return _error(str(exc))


# ---------------------------------------------------------------------------
# kovax_routines
# ---------------------------------------------------------------------------

def handle_routines(args: Any = None, ctx: Any = None, **kwargs: Any) -> str:
    try:
        a = _args_dict(args)
        action = a.get("action", "list")
        if action is None:
            action = "list"
        if not isinstance(action, str) or action not in ("list", "show", "create", "delete"):
            raise ValueError("action must be one of list, show, create, delete")
        core = _load_core()
        svc = core.get_service()
        if action == "list":
            return _dumps(svc.routines_list())
        if action == "show":
            rid = _opt_str(a.get("id"), "id")
            if not rid:
                raise ValueError("id is required for action 'show'")
            listing = svc.routines_list()
            for r in listing.get("routines", []):
                if r["id"] == rid:
                    return _dumps({"ok": True, "routine": r})
            return _dumps({"ok": False, "error": "Routine not found", "code": "not_found"})
        if action == "create":
            payload: Dict[str, Any] = {
                "name": a.get("name"),
                "description": a.get("description", ""),
                "items": a.get("items"),
            }
            if a.get("id") is not None:
                payload["id"] = a.get("id")
            result = svc.save_routine(payload)
            return _dumps(result)
        # delete
        rid = _opt_str(a.get("id"), "id")
        if not rid:
            raise ValueError("id is required for action 'delete'")
        result = svc.delete_routine(rid)
        return _dumps(result)
    except Exception as exc:
        return _error(str(exc))


HANDLERS: Dict[str, Callable[..., str]] = {
    "kovax_open": handle_open,
    "kovax_scenarios": handle_scenarios,
    "kovax_stats": handle_stats,
    "kovax_recommend": handle_recommend,
    "kovax_history": handle_history,
    "kovax_routines": handle_routines,
}


def build_handler(name: str, ctx: Any = None) -> Callable[..., str]:
    """Return a registration-ready handler bound to *ctx* that never raises."""

    def handler(args: Any = None, **kwargs: Any) -> str:
        try:
            return HANDLERS[name](args, ctx=ctx, **kwargs)
        except Exception as exc:
            return _error(str(exc))

    handler.__name__ = f"kovax_{name}_handler"
    return handler
