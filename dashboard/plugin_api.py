"""KovaX gateway routes for the Desktop UI.

Mounted at ``/api/plugins/kovax/`` behind the API server's auth.  Shares the
same in-process core module, analytics and SQLite database as the agent tools
(loaded once as ``hermes_kovax_core``).
"""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path
from typing import Any, Callable, Dict, Optional

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

router = APIRouter()
ROOT = Path(__file__).resolve().parents[1]


def _load_core():
    existing = sys.modules.get("hermes_kovax_core")
    if existing is not None:
        return existing
    # If the plugin package was imported first, reuse its core alias.
    for name, module in list(sys.modules.items()):
        init = getattr(module, "__file__", None)
        if init and name.startswith("hermes_plugins.") and Path(init).resolve() == (ROOT / "__init__.py"):
            sub = sys.modules.get(name + ".kovax_core")
            if sub is not None:
                return sub
    spec = importlib.util.spec_from_file_location("hermes_kovax_core", ROOT / "kovax_core.py")
    if spec is None or spec.loader is None:
        raise ImportError("kovax: cannot load kovax_core.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules["hermes_kovax_core"] = module
    spec.loader.exec_module(module)
    return module


CORE = _load_core()
SVC = CORE.get_service()
MAX_BODY_BYTES = CORE.MAX_BODY_BYTES


def _error_response(message: str, status: int = 400, code: str = "validation_error") -> JSONResponse:
    return JSONResponse(status_code=status, content={"ok": False, "error": str(message), "code": code})


def _handle_error(exc: Exception) -> JSONResponse:
    if isinstance(exc, CORE.KovaXError):
        return _error_response(exc.message, exc.status, exc.code)
    return _error_response("Internal server error", 500, "server_error")


def _run(fn: Callable[..., Dict[str, Any]], *args: Any, **kwargs: Any) -> Any:
    try:
        # Return a JSONResponse directly: skips FastAPI's recursive
        # jsonable_encoder pass on this flat JSON payload (lower submit latency).
        return JSONResponse(status_code=200, content=fn(*args, **kwargs))
    except Exception as exc:
        return _handle_error(exc)


def _reject_json_constant(value: str) -> Any:
    raise ValueError(f"non-standard JSON constant: {value}")


async def _read_json(request: Request, required: bool = True) -> Dict[str, Any]:
    cl = request.headers.get("content-length")
    if cl is not None:
        try:
            if int(cl) > MAX_BODY_BYTES:
                raise CORE.KovaXError("Request body is too large (limit 256 KiB)", 413, "too_large")
        except ValueError:
            pass
    body = await request.body()
    if len(body) > MAX_BODY_BYTES:
        raise CORE.KovaXError("Request body is too large (limit 256 KiB)", 413, "too_large")
    if not body or not body.strip():
        if required:
            raise CORE.KovaXError("Request body is required")
        return {}
    try:
        obj = json.loads(body.decode("utf-8"), parse_constant=_reject_json_constant)
    except Exception:
        raise CORE.KovaXError("Request body must be valid JSON")
    if not isinstance(obj, dict):
        raise CORE.KovaXError("Request body must be a JSON object")
    return obj


def _q(request: Request, name: str) -> Optional[str]:
    val = request.query_params.get(name)
    if val is None or val == "":
        return None
    return val


# ---------------------------------------------------------------------------
# health / bootstrap / read views
# ---------------------------------------------------------------------------

@router.get("/health")
def health() -> Any:
    return _run(SVC.health)


@router.get("/bootstrap")
def bootstrap() -> Any:
    return _run(SVC.bootstrap)


@router.get("/scenarios")
def scenarios() -> Any:
    return _run(SVC.scenarios_payload)


@router.get("/progress")
def progress(request: Request) -> Any:
    try:
        raw = _q(request, "days")
        days = CORE._parse_int_query(raw, "days", 30, lo=1, hi=3650, allow_zero=True)
        return _run(SVC.progress, days)
    except Exception as exc:
        return _handle_error(exc)


@router.get("/recommendations")
def recommendations(request: Request) -> Any:
    try:
        raw_min = _q(request, "minutes")
        if raw_min is None:
            minutes = 15
        else:
            try:
                minutes = int(raw_min.strip())
            except ValueError:
                raise CORE.KovaXError("Query parameter 'minutes' must be an integer")
        focus = _q(request, "focus")
        return _run(SVC.recommendations, minutes, focus)
    except Exception as exc:
        return _handle_error(exc)


# ---------------------------------------------------------------------------
# runs
# ---------------------------------------------------------------------------

@router.post("/runs")
async def submit_run(request: Request) -> Any:
    try:
        body = await _read_json(request)
        return _run(SVC.submit_run, body)
    except Exception as exc:
        return _handle_error(exc)


@router.get("/runs")
def list_runs(request: Request) -> Any:
    try:
        limit = CORE._parse_int_query(_q(request, "limit"), "limit", 50, lo=1, hi=200)
        offset = CORE._parse_int_query(_q(request, "offset"), "offset", 0, lo=0)
        scenario_id = _q(request, "scenario_id")
        category = _q(request, "category")
        mode = _q(request, "mode")
        raw_days = _q(request, "days")
        days = None
        if raw_days is not None:
            days = CORE._parse_int_query(raw_days, "days", 0, lo=1, hi=3650)
        return _run(
            SVC.list_runs, limit=limit, offset=offset, scenario_id=scenario_id,
            category=category, mode=mode, days=days,
        )
    except Exception as exc:
        return _handle_error(exc)


@router.get("/runs/{run_id}")
def get_run(run_id: str) -> Any:
    return _run(SVC.get_run, run_id)


@router.get("/export")
def export_data() -> Any:
    return _run(SVC.export_data)


# ---------------------------------------------------------------------------
# benchmarks
# ---------------------------------------------------------------------------

@router.post("/benchmarks/start")
def benchmark_start() -> Any:
    return _run(SVC.benchmark_start)


@router.delete("/benchmarks/active")
def benchmark_abandon() -> Any:
    return _run(SVC.benchmark_abandon)


@router.get("/benchmarks")
def benchmarks() -> Any:
    return _run(SVC.benchmarks_overview)


# ---------------------------------------------------------------------------
# routines
# ---------------------------------------------------------------------------

@router.get("/routines")
def routines_list() -> Any:
    return _run(SVC.routines_list)


@router.post("/routines")
async def routines_save(request: Request) -> Any:
    try:
        body = await _read_json(request)
        return _run(SVC.save_routine, body)
    except Exception as exc:
        return _handle_error(exc)


@router.delete("/routines/{routine_id}")
def routines_delete(routine_id: str) -> Any:
    return _run(SVC.delete_routine, routine_id)


# ---------------------------------------------------------------------------
# custom lab
# ---------------------------------------------------------------------------

@router.post("/custom")
async def custom_save(request: Request) -> Any:
    try:
        body = await _read_json(request)
        return _run(SVC.save_custom, body)
    except Exception as exc:
        return _handle_error(exc)


@router.post("/custom/encode")
async def custom_encode(request: Request) -> Any:
    try:
        body = await _read_json(request)
        return _run(SVC.encode_custom, body)
    except Exception as exc:
        return _handle_error(exc)


@router.post("/custom/decode")
async def custom_decode(request: Request) -> Any:
    try:
        body = await _read_json(request)
        return _run(SVC.decode_custom, body)
    except Exception as exc:
        return _handle_error(exc)


@router.delete("/custom/{custom_id}")
def custom_delete(custom_id: str) -> Any:
    return _run(SVC.delete_custom, custom_id)


# ---------------------------------------------------------------------------
# profile
# ---------------------------------------------------------------------------

@router.put("/profile")
async def profile_update(request: Request) -> Any:
    try:
        body = await _read_json(request)
        return _run(SVC.update_profile, body)
    except Exception as exc:
        return _handle_error(exc)
