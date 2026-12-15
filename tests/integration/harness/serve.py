#!/usr/bin/env python3
"""Local full-app QA harness server for KovaX (NOT part of the plugin package).

Runs the REAL FastAPI backend router and serves the REAL generated
desktop/plugin.js, bundled with real React/ReactDOM and a stub @hermes/plugin-sdk
that bridges ctx.rest -> the local backend and ctx.storage -> localStorage.
Used only to capture genuine rendered screenshots when live Hermes Desktop
cannot be automated in this environment.

Run (with the Hermes venv python, which has fastapi/uvicorn/httpx):
    python tests/integration/harness/serve.py --port 8765
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
DATA_JSON = ROOT / "data" / "scenarios.json"
HARNESS_DIR = HERE
DIST_DIR = HARNESS_DIR / "dist"
FIXTURE = HERE.parent / "fixtures" / "reference_summaries.json"


def _load(name: str, path: Path):
    if name in sys.modules:
        return sys.modules[name]
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


def _submission(summary, sid, uid, mode="free", **over):
    import copy

    s = copy.deepcopy(summary)
    s["scenario_id"] = sid
    s["mode"] = mode
    s["duration_ms"] = int(s.get("duration_ms", 60000))
    s["elapsed_ms"] = int(s.get("elapsed_ms", 60000))
    body = {
        "run_uid": uid,
        "scenario_id": sid,
        "mode": mode,
        "duration_ms": s["duration_ms"],
        "seed": int(s.get("seed", 42)),
        "routine_id": None,
        "benchmark_id": None,
        "daily_date": None,
        "started_at": "2026-12-15T10:00:00Z",
        "summary": s,
    }
    body.update(over)
    return body


def seed(client, fixture):
    summaries = fixture["summaries"]
    order = fixture["benchmark_order"]
    # 1) one free run for every scenario (real reference-player summaries)
    for sid in sorted(summaries):
        r = client.post("/api/plugins/kovax/runs",
                        json=_submission(summaries[sid], sid, f"seed-free-{sid}"))
        if r.status_code != 200:
            print("seed free failed", sid, r.status_code, r.text[:200], file=sys.stderr)
    # 2) complete benchmark attempt (9 ordered tasks)
    attempt = client.post("/api/plugins/kovax/benchmarks/start", json={}).json().get("benchmark")
    if attempt:
        for i, sid in enumerate(order):
            r = client.post("/api/plugins/kovax/runs", json=_submission(
                summaries[sid], sid, f"seed-bench-{i}-{sid}", mode="benchmark",
                benchmark_id=attempt["id"]))
            if r.status_code != 200:
                print("seed bench failed", sid, r.status_code, r.text[:200], file=sys.stderr)
    # 3) today's Daily Spark
    boot = client.get("/api/plugins/kovax/bootstrap").json()
    daily = boot.get("daily") or {}
    dsid = daily.get("scenario_id")
    if dsid in summaries:
        r = client.post("/api/plugins/kovax/runs", json=_submission(
            summaries[dsid], dsid, f"seed-daily-{daily.get('date')}", mode="daily",
            daily_date=daily.get("date")))
        if r.status_code != 200:
            print("seed daily failed", r.status_code, r.text[:200], file=sys.stderr)
    # 4) custom lab examples + a custom routine
    customs = [
        {"name": "Precision Grid", "base_id": "static-grid",
         "params": {"radius_deg": 1.6, "count": 3, "respawn_ms": 140}, "duration_s": 45},
        {"name": "Snap Flick Lab", "base_id": "flick-gate",
         "params": {"spawn_cone_deg": 60, "respawn_ms": 90, "radius_deg": 2.0}, "duration_s": 60},
    ]
    created = []
    for c in customs:
        r = client.post("/api/plugins/kovax/custom", json=c)
        if r.status_code == 200:
            created.append(r.json()["scenario"]["id"])
    if created:
        client.post("/api/plugins/kovax/routines", json={
            "name": "QA Warmup", "description": "Custom warmup mixing grid and precision",
            "items": [{"scenario_id": created[0], "duration_s": 30, "rounds": 1},
                      {"scenario_id": "smooth-orbit", "duration_s": 60, "rounds": 1}]
        })
    print("seeded:", len(summaries), "free runs, benchmark", "ok" if attempt else "skipped",
          ", daily", "ok" if dsid in summaries else "skipped", ", customs", len(created))


def create_app(data_dir: Path, seed_data: bool = True):
    os.environ["HERMES_HOME"] = str(data_dir)
    os.environ["KOVAX_DATA_DIR"] = str(data_dir / "plugin-data" / "kovax")
    _load("hermes_kovax_core", ROOT / "kovax_core.py")
    api = _load("kovax_harness_plugin_api", ROOT / "dashboard" / "plugin_api.py")

    from fastapi import FastAPI
    from fastapi.responses import FileResponse
    from fastapi.staticfiles import StaticFiles

    app = FastAPI(title="KovaX QA Harness")
    app.include_router(api.router, prefix="/api/plugins/kovax")
    app.mount("/harness", StaticFiles(directory=str(HARNESS_DIR)), name="harness")

    @app.get("/")
    def index():
        return FileResponse(str(HARNESS_DIR / "harness.html"))

    if seed_data:
        from fastapi.testclient import TestClient

        fixture = json.loads(FIXTURE.read_text(encoding="utf-8"))
        with TestClient(app) as client:
            seed(client, fixture)
    return app


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--data-dir", default=os.environ.get("KOVAX_HARNESS_DATA"))
    ap.add_argument("--no-seed", action="store_true")
    args = ap.parse_args()

    if args.data_dir:
        data_dir = Path(args.data_dir)
        data_dir.mkdir(parents=True, exist_ok=True)
    else:
        data_dir = Path(tempfile.mkdtemp(prefix="kovax-harness-"))
    if not (DIST_DIR / "harness.bundle.js").is_file():
        print("missing harness bundle; run: node tests/integration/harness/build_harness.mjs", file=sys.stderr)
        return 2
    app = create_app(data_dir, seed_data=not args.no_seed)
    import uvicorn

    print(f"KOVAX HARNESS READY http://{args.host}:{args.port}/ (data: {data_dir})", flush=True)
    uvicorn.run(app, host=args.host, port=args.port, log_level="warning", access_log=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
