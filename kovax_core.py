"""KovaX shared core — one module shared by the agent tools and the REST API.

Loaded once as ``hermes_kovax_core`` via ``sys.modules.setdefault`` from both
``__init__.py`` and ``dashboard/plugin_api.py``.  It loads ``kovax_store.py``
and ``kovax_analytics.py`` by absolute path and registers them as
``hermes_kovax_store`` / ``hermes_kovax_analytics`` so every entrypoint shares
one set of classes, one analytics implementation and one database path.

No relative imports, no DB access at import time, no network or subprocess.
"""

from __future__ import annotations

import copy
import hashlib
import importlib.util
import json
import math
import sqlite3
import sys
import threading
import unicodedata
import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

_HERE = Path(__file__).resolve().parent
_LOAD_LOCK = threading.Lock()


def _load_sibling(module_name: str, filename: str):
    existing = sys.modules.get(module_name)
    if existing is not None:
        return existing
    with _LOAD_LOCK:
        existing = sys.modules.get(module_name)
        if existing is not None:
            return existing
        path = _HERE / filename
        spec = importlib.util.spec_from_file_location(module_name, path)
        if spec is None or spec.loader is None:
            raise ImportError(f"kovax: cannot load {filename}")
        module = importlib.util.module_from_spec(spec)
        sys.modules[module_name] = module
        spec.loader.exec_module(module)
        return module


STORE_MOD = _load_sibling("hermes_kovax_store", "kovax_store.py")
ANALYTICS = _load_sibling("hermes_kovax_analytics", "kovax_analytics.py")
S = STORE_MOD
A = ANALYTICS

VERSION = "1.0.0"
SCHEMA_VERSION = 1
MAX_BODY_BYTES = 262144
MAX_CUSTOM = 100
MAX_CUSTOM_ROUTINES = 40
SHARE_PREFIX = "KVX1-"

_CATALOG_CACHE: Optional[Dict[str, Any]] = None
_CATALOG_LOCK = threading.Lock()


def _load_catalog() -> Dict[str, Any]:
    global _CATALOG_CACHE
    if _CATALOG_CACHE is not None:
        return _CATALOG_CACHE
    with _CATALOG_LOCK:
        if _CATALOG_CACHE is not None:
            return _CATALOG_CACHE
        with open(_HERE / "data" / "scenarios.json", "r", encoding="utf-8") as fh:
            sc = json.load(fh)
        with open(_HERE / "data" / "routines.json", "r", encoding="utf-8") as fh:
            rt = json.load(fh)
        scenarios = sc.get("scenarios") or []
        by_id = {s["id"]: s for s in scenarios}
        _CATALOG_CACHE = {
            "scenarios": scenarios,
            "map": by_id,
            "ids": [s["id"] for s in scenarios],
            "benchmark_order": list(sc.get("benchmark_order") or []),
            "routines": list(rt.get("routines") or []),
            "scenario_schema_version": sc.get("schema_version"),
        }
        return _CATALOG_CACHE


def builtin_scenarios() -> List[Dict[str, Any]]:
    return _load_catalog()["scenarios"]


def builtin_map() -> Dict[str, Dict[str, Any]]:
    return _load_catalog()["map"]


def builtin_ids() -> List[str]:
    return _load_catalog()["ids"]


def benchmark_order() -> List[str]:
    return _load_catalog()["benchmark_order"]


def builtin_routines() -> List[Dict[str, Any]]:
    return _load_catalog()["routines"]


class KovaXError(Exception):
    """Domain error with an HTTP status and safe envelope code."""

    def __init__(self, message: str, status: int = 400, code: str = "validation_error"):
        super().__init__(message)
        self.message = str(message)
        self.status = int(status)
        self.code = code


def err(message: str, status: int = 400, code: str = "validation_error"):
    raise KovaXError(message, status, code)


_BUILTINS_SYNC_LOCK = threading.Lock()


def _store() -> Any:
    store = S.get_store()
    if not getattr(store, "_builtins_synced", False):
        with _BUILTINS_SYNC_LOCK:
            if not getattr(store, "_builtins_synced", False):
                store.sync_builtin_routines(builtin_routines())
                store._builtins_synced = True
    return store


# ---------------------------------------------------------------------------
# generic parsing helpers
# ---------------------------------------------------------------------------

def _is_int(v: Any) -> bool:
    return isinstance(v, int) and not isinstance(v, bool)


def _is_num(v: Any) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)


def _parse_int_query(raw: Optional[str], name: str, default: int,
                     lo: Optional[int] = None, hi: Optional[int] = None,
                     allow_zero: bool = False) -> int:
    if raw is None or raw == "":
        return default
    try:
        val = int(str(raw).strip())
    except (TypeError, ValueError):
        err(f"Query parameter '{name}' must be an integer")
    if allow_zero and val == 0:
        return 0
    if lo is not None and val < lo:
        err(f"Query parameter '{name}' must be >= {lo}")
    if hi is not None and val > hi:
        err(f"Query parameter '{name}' must be <= {hi}")
    if val < 0:
        err(f"Query parameter '{name}' must be >= 0")
    return val


def _clamp(v: float, lo: float, hi: float) -> float:
    return lo if v < lo else hi if v > hi else v


def _slugify(name: str, max_len: int = 24) -> str:
    """ASCII-only kebab slug: lowercase [a-z0-9] runs separated by '-'."""
    # NFKD + ASCII ignore strips accents so "café" -> "cafe".
    ascii_name = unicodedata.normalize("NFKD", str(name)).encode("ascii", "ignore").decode("ascii")
    out = []
    last_dash = False
    for ch in ascii_name.lower():
        if ("a" <= ch <= "z") or ("0" <= ch <= "9"):
            out.append(ch)
            last_dash = False
        elif not last_dash:
            out.append("-")
            last_dash = True
    slug = "".join(out).strip("-")
    return (slug[:max_len].strip("-")) or "custom"


def _gen_suffix(seed_text: str) -> str:
    return hashlib.sha256(f"{seed_text}:{S.utc_now_iso()}:{uuid.uuid4()}".encode("utf-8")).hexdigest()[:4]


def _coerce_scenario_def(defn: Dict[str, Any]) -> Dict[str, Any]:
    return copy.deepcopy(defn)


def _defs(store: Any, conn: Optional[Any] = None) -> Dict[str, Dict[str, Any]]:
    # Built-in definitions are immutable read-only catalog data; share their
    # dicts instead of deep-copying 32 nested definitions on every call.
    # Callers that return views deep-copy via scenario_view(); custom mutation
    # copies the base in _normalize_custom_params().
    defs = dict(builtin_map())
    for row in store.list_custom(conn):
        data = S.json_loads(row["data_json"], {})
        if not isinstance(data, dict):
            continue
        data = copy.deepcopy(data)
        data["id"] = row["id"]
        data["name"] = row["name"]
        data.setdefault("base_id", row["base_id"])
        defs[row["id"]] = data
    return defs


def _scenario_or_err(defs: Dict[str, Dict[str, Any]], scenario_id: Any) -> Dict[str, Any]:
    if not isinstance(scenario_id, str) or not scenario_id.strip():
        err("scenario_id must be a non-empty string")
    scen = defs.get(scenario_id)
    if scen is None:
        err(f"Unknown scenario_id: {scenario_id}")
    return scen


# ---------------------------------------------------------------------------
# row views
# ---------------------------------------------------------------------------

def run_summary(row: Any) -> Dict[str, Any]:
    if isinstance(row, dict):
        g = lambda k, d=None: row.get(k, d)
    else:
        g = lambda k, d=None: row[k] if k in row.keys() else d
    return {
        "id": int(g("id")),
        "run_uid": g("run_uid"),
        "scenario_id": g("scenario_id"),
        "scenario_name": g("scenario_name"),
        "category": g("category"),
        "mode": g("mode"),
        "run_date": g("run_date"),
        "created_at": g("created_at"),
        "duration_ms": int(g("duration_ms") or 0),
        "elapsed_ms": int(g("elapsed_ms") or 0),
        "score": float(g("score") or 0),
        "accuracy": float(g("accuracy") or 0),
        "kills": int(g("kills") or 0),
        "rating": float(g("rating") or 0),
        "is_pb": bool(g("is_pb")),
        "tier": g("tier"),
        "routine_id": g("routine_id"),
        "benchmark_id": g("benchmark_id"),
    }


def run_detail(row: Any) -> Dict[str, Any]:
    d = run_summary(row)
    summary = S.json_loads(row["summary_json"], {})
    if not isinstance(summary, dict):
        summary = {}
    segments = S.json_loads(row["segments_json"], [])
    if not isinstance(segments, list):
        segments = []
    if "segments" not in summary:
        summary = dict(summary)
        summary["segments"] = segments
    settings = S.json_loads(row["settings_json"], {})
    if not isinstance(settings, dict):
        settings = {}
    d["summary"] = summary
    d["segments"] = segments
    d["settings"] = settings
    return d


def _pbs_for_runs(runs: Sequence[Any]) -> Dict[str, Dict[str, Any]]:
    """Best eligible PB per scenario from run rows (eligible: free/routine/benchmark, >=15s)."""
    best: Dict[str, Dict[str, Any]] = {}
    for r in runs:
        mode = r["mode"]
        if mode not in ("free", "routine", "benchmark"):
            continue
        try:
            elapsed = float(r["elapsed_ms"] or 0)
        except (TypeError, ValueError):
            continue
        if elapsed < 15000:
            continue
        sid = r["scenario_id"]
        score = float(r["score"] or 0)
        cur = best.get(sid)
        if cur is None or score > cur["score"] or (score == cur["score"] and int(r["id"]) < cur["_id"]):
            best[sid] = {
                "score": score,
                "accuracy": float(r["accuracy"] or 0),
                "rating": float(r["rating"] or 0),
                "at": r["created_at"],
                "_id": int(r["id"]),
            }
    for v in best.values():
        v.pop("_id", None)
    return best


def _scenario_stats(runs: Sequence[Any], defs: Dict[str, Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    pbs = _pbs_for_runs(runs)
    stats: Dict[str, Dict[str, Any]] = {}
    for sid in defs:
        stats[sid] = {
            "pb": pbs.get(sid),
            "plays": 0,
            "last_played_at": None,
            "best_rating": None,
            "best_rating_good": None,
        }
    for r in runs:
        sid = r["scenario_id"]
        s = stats.get(sid)
        if s is None:
            continue
        s["plays"] += 1
        ca = r["created_at"]
        if s["last_played_at"] is None or (ca and ca > s["last_played_at"]):
            s["last_played_at"] = ca
        rating = float(r["rating"] or 0)
        if r["rating_provisional"]:
            if s["best_rating"] is None or rating > s["best_rating"]:
                s["best_rating"] = rating
        else:
            if s["best_rating_good"] is None or rating > s["best_rating_good"]:
                s["best_rating_good"] = rating
    for s in stats.values():
        best = s.pop("best_rating_good")
        if best is None:
            best = s.get("best_rating")
        s["best_rating"] = best
    return stats


def scenario_view(defn: Dict[str, Any], custom_meta: Optional[Dict[str, Any]], stats: Dict[str, Any]) -> Dict[str, Any]:
    v = _coerce_scenario_def(defn)
    v["custom"] = bool(custom_meta)
    if custom_meta:
        v["base_id"] = custom_meta.get("base_id")
        v["created_at"] = custom_meta.get("created_at")
        v["updated_at"] = custom_meta.get("updated_at")
    else:
        v["base_id"] = None
        v["created_at"] = None
        v["updated_at"] = None
    v["pb"] = stats.get("pb")
    v["plays"] = int(stats.get("plays") or 0)
    v["last_played_at"] = stats.get("last_played_at")
    v["best_rating"] = stats.get("best_rating")
    return v


def _routine_view(row: Any, defs: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    items = S.json_loads(row["items_json"], [])
    if not isinstance(items, list):
        items = []
    out_items = []
    total = 0
    for it in items:
        if not isinstance(it, dict):
            continue
        sid = it.get("scenario_id")
        dur = int(it.get("duration_s") or 0)
        rnd = int(it.get("rounds") or 1)
        total += dur * rnd
        name = (defs.get(sid) or {}).get("name") or sid
        out_items.append({"scenario_id": sid, "name": name, "duration_s": dur, "rounds": rnd})
    return {
        "id": row["id"],
        "name": row["name"],
        "description": row["description"] or "",
        "builtin": bool(row["builtin"]),
        "items": out_items,
        "total_s": total,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _bench_attempt_view(row: Any) -> Dict[str, Any]:
    ids = S.json_loads(row["scenario_ids_json"], [])
    if not isinstance(ids, list):
        ids = []
    done = S.json_loads(row["results_json"], [])
    if not isinstance(done, list):
        done = []
    done_clean = []
    for d in done:
        if isinstance(d, dict):
            done_clean.append({
                "scenario_id": d.get("scenario_id"),
                "run_id": d.get("run_id"),
                "score": d.get("score"),
                "rating": d.get("rating"),
            })
    idx = len(done_clean)
    next_sid = ids[idx] if idx < len(ids) else None
    return {
        "id": int(row["id"]),
        "started_at": row["started_at"],
        "scenario_ids": list(ids),
        "duration_s": 60,
        "done": done_clean,
        "next_scenario_id": next_sid,
        "next_index": idx,
    }


def _bench_result_view(row: Any) -> Dict[str, Any]:
    done = S.json_loads(row["results_json"], [])
    if not isinstance(done, list):
        done = []
    run_ids = [int(d.get("run_id")) for d in done if isinstance(d, dict) and d.get("run_id") is not None]
    pillars = S.json_loads(row["pillars_json"], {})
    if not isinstance(pillars, dict):
        pillars = {}
    task_scores = S.json_loads(row["task_scores_json"], [])
    if not isinstance(task_scores, list):
        task_scores = []
    score = float(row["score"] or 0)
    fields = A.benchmark_result_fields(score)
    return {
        "id": int(row["id"]),
        "completed_at": row["completed_at"],
        "score": fields["score"],
        "tier": row["tier"] or fields["tier"],
        "tier_index": int(row["tier_index"]) if row["tier_index"] is not None else fields["tier_index"],
        "next_tier": fields["next_tier"],
        "next_at": fields["next_at"],
        "pillars": {k: pillars.get(k, 0) for k in A.PILLAR_KEYS},
        "run_ids": run_ids,
        "task_scores": task_scores,
    }


# ---------------------------------------------------------------------------
# core service
# ---------------------------------------------------------------------------

class KovaXCore:
    # ---------- shared helpers ----------
    def _today(self) -> date:
        return date.today()

    def _daily_dates(self, store: Any, conn: Optional[Any] = None) -> List[str]:
        return [r["date"] for r in store.all_daily(conn)]

    def _daily_info(self, store: Any, conn: Optional[Any], date_str: Optional[str] = None) -> Dict[str, Any]:
        today = self._today()
        date_str = date_str or today.isoformat()
        ids = builtin_ids()
        sid = A.daily_scenario_for_date(date_str, ids)
        seed = A.daily_seed(date_str)
        row = store.get_daily(date_str, conn)
        completed = row is not None
        dates = set(self._daily_dates(store, conn))
        # streak ending today if completed, else ending yesterday
        cursor = date.fromisoformat(date_str)
        if date_str not in dates:
            cursor = cursor - timedelta(days=1)
        streak = 0
        while cursor.isoformat() in dates:
            streak += 1
            cursor = cursor - timedelta(days=1)
        defs = builtin_map()
        name = (defs.get(sid) or {}).get("name") or sid
        return {
            "date": date_str,
            "scenario_id": sid,
            "name": name,
            "seed": seed,
            "duration_s": 60,
            "completed": completed,
            "run_id": int(row["best_run_id"]) if row is not None and row["best_run_id"] is not None else None,
            "score": float(row["best_score"]) if row is not None and row["best_score"] is not None else None,
            "streak_days": streak,
        }

    def _run_streak(self, runs: Sequence[Any], today: date) -> int:
        dates = set()
        for r in runs:
            try:
                dates.add(date.fromisoformat(str(r["run_date"])[:10]))
            except Exception:
                pass
        cursor = today if today in dates else today - timedelta(days=1)
        streak = 0
        while cursor in dates:
            streak += 1
            cursor = cursor - timedelta(days=1)
        return streak

    def _weekly(self, store: Any, runs: Sequence[Any], today: date) -> Dict[str, Any]:
        profile = store.get_profile()
        goal = int(profile.get("weekly_goal_min") or 120)
        start = today - timedelta(days=6)
        week_runs = []
        for r in runs:
            try:
                rd = date.fromisoformat(str(r["run_date"])[:10])
            except Exception:
                continue
            if start <= rd <= today:
                week_runs.append(r)
        minutes = round(sum(float(r["elapsed_ms"] or 0) for r in week_runs) / 60000.0, 2)
        days_active = len({r["run_date"] for r in week_runs})
        return {
            "goal_min": goal,
            "minutes": minutes,
            "days_active": days_active,
            "streak_days": self._run_streak(runs, today),
        }

    def _rank(self, store: Any, latest: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        if latest is None:
            tier, idx = A.tier_for_score(0)
            nt, na = A.next_tier_for_score(0)
            return {
                "tier": tier, "tier_index": idx, "score": 0.0,
                "next_tier": nt, "next_at": na, "progress": 0.0,
                "has_benchmark": False, "benchmark_at": None,
            }
        score = latest["score"]
        return {
            "tier": latest["tier"], "tier_index": latest["tier_index"], "score": score,
            "next_tier": latest["next_tier"], "next_at": latest["next_at"],
            "progress": A.benchmark_tier_progress(score),
            "has_benchmark": True, "benchmark_at": latest["completed_at"],
        }

    def _latest_benchmark(self, store: Any, conn: Optional[Any] = None) -> Optional[Dict[str, Any]]:
        rows = store.list_completed_benchmarks(conn, limit=10)
        if not rows:
            return None
        return _bench_result_view(rows[0])

    def _achievements_list(self, store: Any, conn: Optional[Any] = None) -> List[Dict[str, Any]]:
        unlocked = store.unlocked_achievements(conn)
        out = []
        for aid in A.ACHIEVEMENT_IDS:
            meta = A.ACHIEVEMENT_MAP[aid]
            out.append({
                "id": meta["id"],
                "name": meta["name"],
                "description": meta["description"],
                "unlocked_at": unlocked.get(aid),
            })
        return out

    def _profile(self, store: Any, conn: Optional[Any] = None) -> Dict[str, Any]:
        p = store.get_profile(conn)
        return {"name": p["name"], "weekly_goal_min": p["weekly_goal_min"]}

    # ---------- read endpoints ----------
    def health(self) -> Dict[str, Any]:
        return {"ok": True, "name": "kovax", "version": VERSION, "schema_version": SCHEMA_VERSION}

    def scenarios_payload(self) -> Dict[str, Any]:
        store = _store()
        with store.connection() as conn:
            runs = store.all_runs(conn)
            defs = _defs(store, conn)
            stats = _scenario_stats(runs, defs)
            custom_rows = {r["id"]: r for r in store.list_custom(conn)}
            out = []
            for sid, defn in defs.items():
                row = custom_rows.get(sid)
                meta = None
                if row is not None:
                    meta = {"base_id": row["base_id"], "created_at": row["created_at"], "updated_at": row["updated_at"]}
                out.append(scenario_view(defn, meta, stats.get(sid, {})))
        # built-in catalog order first, then custom alphabetically
        order = {sid: i for i, sid in enumerate(builtin_ids())}
        out.sort(key=lambda v: (0 if not v["custom"] else 1, order.get(v["id"], 999), v["id"]))
        return {"ok": True, "scenarios": out, "categories": list(A.CATEGORIES)}

    def bootstrap(self) -> Dict[str, Any]:
        store = _store()
        today = self._today()
        with store.connection() as conn:
            runs = store.all_runs(conn)
            defs = _defs(store, conn)
            stats = _scenario_stats(runs, defs)
            custom_rows = {r["id"]: r for r in store.list_custom(conn)}
            scenarios = []
            for sid, defn in defs.items():
                row = custom_rows.get(sid)
                meta = None
                if row is not None:
                    meta = {"base_id": row["base_id"], "created_at": row["created_at"], "updated_at": row["updated_at"]}
                scenarios.append(scenario_view(defn, meta, stats.get(sid, {})))
            order = {sid: i for i, sid in enumerate(builtin_ids())}
            scenarios.sort(key=lambda v: (0 if not v["custom"] else 1, order.get(v["id"], 999), v["id"]))
            routines = [_routine_view(r, defs) for r in store.list_routines(conn)]
            recent = [run_summary(r) for r in sorted(runs, key=lambda x: int(x["id"]), reverse=True)[:10]]
            pbs = {sid: st["pb"] for sid, st in stats.items() if st.get("pb")}
            skills = A.compute_skills(defs, [dict(r) for r in runs], today)
            latest_row = store.list_completed_benchmarks(conn, limit=1)
            latest = _bench_result_view(latest_row[0]) if latest_row else None
            recent_rows = store.list_completed_benchmarks(conn, limit=10)
            recent_bench = [_bench_result_view(r) for r in recent_rows]
            active_row = store.get_active_benchmark(conn)
            daily = self._daily_info(store, conn, today.isoformat())
            weekly = self._weekly(store, runs, today)
            achievements = self._achievements_list(store, conn)
            recs = A.build_recommendations(
                defs, builtin_ids(), [dict(r) for r in runs], skills,
                minutes=15, focus=None, today=today,
            )
            profile = self._profile(store, conn)
        return {
            "ok": True,
            "version": VERSION,
            "schema_version": SCHEMA_VERSION,
            "server_date": today.isoformat(),
            "profile": profile,
            "scenarios": scenarios,
            "routines": routines,
            "pbs": pbs,
            "recent_runs": recent,
            "skills": skills,
            "rank": self._rank(store, latest),
            "benchmark": {
                "active": _bench_attempt_view(active_row) if active_row is not None else None,
                "latest": latest,
                "recent": recent_bench,
            },
            "daily": daily,
            "achievements": achievements,
            "weekly": weekly,
            "recommendations": recs,
        }

    def progress(self, days: int = 30) -> Dict[str, Any]:
        if not _is_int(days) or not (days == 0 or 1 <= days <= 3650):
            err("days must be 0 or between 1 and 3650")
        store = _store()
        today = self._today()
        since = (today - timedelta(days=days - 1)).isoformat() if days > 0 else None
        with store.connection() as conn:
            runs = store.all_runs(conn)
            defs = _defs(store, conn)
            stats = _scenario_stats(runs, defs)
        filtered = [r for r in runs if since is None or str(r["run_date"]) >= since]

        daily_map: Dict[str, List[Any]] = {}
        for r in filtered:
            daily_map.setdefault(str(r["run_date"]), []).append(r)
        daily_out = []
        for d in sorted(daily_map):
            rs = daily_map[d]
            minutes = round(sum(float(r["elapsed_ms"] or 0) for r in rs) / 60000.0, 2)
            avg_acc = round(sum(float(r["accuracy"] or 0) for r in rs) / len(rs), 2) if rs else 0.0
            rate = sum(
                float(r["score"] or 0) * 60000.0 / max(1.0, A.effective_duration_ms(r["duration_ms"], r["elapsed_ms"]))
                for r in rs
            )
            daily_out.append({
                "date": d,
                "runs": len(rs),
                "minutes": minutes,
                "avg_accuracy": avg_acc,
                "total_score_rate": round(rate, 2),
                "total_kills": int(sum(int(r["kills"] or 0) for r in rs)),
            })

        cats_out = []
        for cat in A.CATEGORIES:
            rs = [r for r in filtered if r["category"] == cat]
            if rs:
                cats_out.append({
                    "category": cat,
                    "runs": len(rs),
                    "minutes": round(sum(float(r["elapsed_ms"] or 0) for r in rs) / 60000.0, 2),
                    "avg_accuracy": round(sum(float(r["accuracy"] or 0) for r in rs) / len(rs), 2),
                    "best_score": round(max(float(r["score"] or 0) for r in rs), 2),
                    "avg_rating": round(sum(float(r["rating"] or 0) for r in rs) / len(rs), 2),
                })
            else:
                cats_out.append({
                    "category": cat, "runs": 0, "minutes": 0.0,
                    "avg_accuracy": 0.0, "best_score": 0.0, "avg_rating": 0.0,
                })

        pbs = _pbs_for_runs(runs)
        pbs_recent = []
        for sid, pb in pbs.items():
            name = (defs.get(sid) or {}).get("name") or sid
            pbs_recent.append({
                "scenario_id": sid, "name": name, "score": pb["score"],
                "accuracy": pb["accuracy"], "rating": pb["rating"], "at": pb["at"],
            })
        pbs_recent.sort(key=lambda x: x["at"] or "", reverse=True)
        activity_dates = sorted({str(r["run_date"]) for r in filtered})
        return {
            "ok": True,
            "days": days,
            "daily": daily_out,
            "categories": cats_out,
            "pbs_recent": pbs_recent[:10],
            "activity_dates": activity_dates,
        }

    def list_runs(self, limit: int = 50, offset: int = 0, scenario_id: Optional[str] = None,
                  category: Optional[str] = None, mode: Optional[str] = None,
                  days: Optional[int] = None) -> Dict[str, Any]:
        if not _is_int(limit) or not (1 <= limit <= 200):
            err("limit must be an integer between 1 and 200")
        if not _is_int(offset) or offset < 0:
            err("offset must be an integer >= 0")
        if scenario_id is not None and scenario_id != "":
            if not isinstance(scenario_id, str):
                err("scenario_id must be a string")
        else:
            scenario_id = None
        if category is not None and category != "":
            if category not in A.CATEGORIES:
                err(f"Invalid category: {category}")
        else:
            category = None
        if mode is not None and mode != "":
            if mode not in A.MODES:
                err(f"Invalid mode: {mode}")
        else:
            mode = None
        since_date = None
        if days is not None:
            if not _is_int(days) or not (1 <= days <= 3650):
                err("days must be an integer between 1 and 3650")
            since_date = (self._today() - timedelta(days=days - 1)).isoformat()
        store = _store()
        with store.connection() as conn:
            defs = _defs(store, conn)
            if scenario_id is not None:
                if scenario_id not in defs:
                    err(f"Unknown scenario_id: {scenario_id}")
            rows, total = store.list_runs(conn, limit=limit, offset=offset,
                                          scenario_id=scenario_id, category=category,
                                          mode=mode, since_date=since_date)
            summaries = [run_summary(r) for r in rows]
        return {"ok": True, "runs": summaries, "total": total, "limit": limit, "offset": offset}

    def get_run(self, run_id: Any) -> Dict[str, Any]:
        try:
            rid = int(run_id)
        except (TypeError, ValueError):
            err("Run not found", 404, "not_found")
        store = _store()
        with store.connection() as conn:
            row = store.get_run(conn, rid)
        if row is None:
            err("Run not found", 404, "not_found")
        return {"ok": True, "run": run_detail(row)}

    def export_data(self) -> Dict[str, Any]:
        store = _store()
        with store.connection() as conn:
            runs = store.all_runs(conn)
            defs = _defs(store, conn)
            stats = _scenario_stats(runs, defs)
            custom_rows = {r["id"]: r for r in store.list_custom(conn)}
            custom_views = []
            for sid, defn in defs.items():
                row = custom_rows.get(sid)
                if row is None:
                    continue
                meta = {"base_id": row["base_id"], "created_at": row["created_at"], "updated_at": row["updated_at"]}
                custom_views.append(scenario_view(defn, meta, stats.get(sid, {})))
            custom_views.sort(key=lambda v: v["id"])
            routines = [_routine_view(r, defs) for r in store.list_routines(conn) if not r["builtin"]]
            bench_rows = store.list_completed_benchmarks(conn, limit=100000)
            benchmarks = [_bench_result_view(r) for r in bench_rows]
            unlocked = store.unlocked_achievements(conn)
            daily_rows = store.all_daily(conn)
            profile = self._profile(store, conn)
        runs_sorted = sorted(runs, key=lambda x: int(x["id"]), reverse=True)[:5000]
        return {
            "ok": True,
            "exported_at": S.utc_now_iso(),
            "version": VERSION,
            "schema_version": SCHEMA_VERSION,
            "profile": profile,
            "runs": [run_detail(r) for r in runs_sorted],
            "custom_scenarios": custom_views,
            "routines": routines,
            "benchmarks": benchmarks,
            "achievements": [
                {"id": aid, "unlocked_at": unlocked[aid]}
                for aid in A.ACHIEVEMENT_IDS if aid in unlocked
            ],
            "meta": {
                "daily": {
                    r["date"]: {
                        "scenario_id": r["scenario_id"],
                        "seed": int(r["seed"]),
                        "best_score": r["best_score"],
                        "best_run_id": r["best_run_id"],
                        "completed_at": r["completed_at"],
                    }
                    for r in daily_rows
                },
            },
        }

    # ---------- benchmarks ----------
    def benchmark_start(self) -> Dict[str, Any]:
        store = _store()
        with store.connection() as conn:
            with store.immediate(conn):
                active = store.get_active_benchmark(conn)
                if active is not None:
                    attempt = _bench_attempt_view(active)
                else:
                    ids = benchmark_order()
                    try:
                        bid = store.create_benchmark(conn, S.utc_now_iso(), ids)
                    except sqlite3.IntegrityError:
                        # Another process/connection won the active slot.
                        active = store.get_active_benchmark(conn)
                        if active is None:
                            raise
                        attempt = _bench_attempt_view(active)
                    else:
                        row = store.get_benchmark(bid, conn)
                        attempt = _bench_attempt_view(row)
        return {"ok": True, "benchmark": attempt}

    def benchmark_abandon(self) -> Dict[str, Any]:
        store = _store()
        with store.connection() as conn:
            with store.immediate(conn):
                abandoned = store.abandon_active_benchmark(conn)
        return {"ok": True, "abandoned": abandoned}

    def benchmarks_overview(self) -> Dict[str, Any]:
        store = _store()
        with store.connection() as conn:
            active_row = store.get_active_benchmark(conn)
            completed = store.list_completed_benchmarks(conn, limit=10)
        return {
            "ok": True,
            "active": _bench_attempt_view(active_row) if active_row is not None else None,
            "latest": _bench_result_view(completed[0]) if completed else None,
            "recent": [_bench_result_view(r) for r in completed],
        }

    # ---------- profile ----------
    def update_profile(self, payload: Any) -> Dict[str, Any]:
        if not isinstance(payload, dict):
            err("Profile body must be an object")
        has_name = "name" in payload
        has_goal = "weekly_goal_min" in payload
        if not has_name and not has_goal:
            err("Provide at least one of 'name' or 'weekly_goal_min'")
        name = None
        goal = None
        if has_name:
            raw = payload.get("name")
            if not isinstance(raw, str):
                err("name must be a string")
            name = raw.strip()
            if not (1 <= len(name) <= 32):
                err("name must be 1-32 characters after trimming")
        if has_goal:
            raw = payload.get("weekly_goal_min")
            if not _is_int(raw) or not (15 <= raw <= 1000):
                err("weekly_goal_min must be an integer between 15 and 1000")
            goal = int(raw)
        store = _store()
        with store.connection() as conn:
            with conn:
                profile = store.set_profile(conn, name=name, weekly_goal_min=goal)
        return {"ok": True, "profile": {"name": profile["name"], "weekly_goal_min": profile["weekly_goal_min"]}}

    # ---------- recommendations ----------
    def recommendations(self, minutes: int = 15, focus: Optional[str] = None) -> Dict[str, Any]:
        if not _is_int(minutes):
            err("minutes must be an integer")
        if focus is not None and focus != "":
            if not isinstance(focus, str):
                err("focus must be a string")
            if focus not in A.PERF_PILLARS and focus not in A.CATEGORIES and focus != "consistency":
                err(f"Invalid focus: {focus}")
        else:
            focus = None
        minutes = int(_clamp(minutes, 5, 120))
        store = _store()
        today = self._today()
        with store.connection() as conn:
            runs = store.all_runs(conn)
            defs = _defs(store, conn)
        skills = A.compute_skills(defs, [dict(r) for r in runs], today)
        rec = A.build_recommendations(
            defs, builtin_ids(), [dict(r) for r in runs], skills,
            minutes=minutes, focus=focus, today=today,
        )
        rec["ok"] = True
        return rec

    # ---------- routine validation / CRUD ----------
    def _validate_routine_items(self, items: Any, defs: Dict[str, Dict[str, Any]]) -> List[Dict[str, Any]]:
        if not isinstance(items, list):
            err("items must be a list")
        if not (1 <= len(items) <= 12):
            err("Routine must contain between 1 and 12 items")
        clean = []
        allowed_durations = {15, 30, 45, 60, 90, 120}
        for i, it in enumerate(items):
            if not isinstance(it, dict):
                err(f"items[{i}] must be an object")
            sid = it.get("scenario_id")
            if not isinstance(sid, str) or sid not in defs:
                err(f"items[{i}].scenario_id is unknown")
            dur = it.get("duration_s")
            if not _is_int(dur) or dur not in allowed_durations:
                err(f"items[{i}].duration_s must be one of 15, 30, 45, 60, 90, 120")
            rounds = it.get("rounds", 1)
            if not _is_int(rounds) or not (1 <= rounds <= 5):
                err(f"items[{i}].rounds must be an integer between 1 and 5")
            clean.append({"scenario_id": sid, "duration_s": int(dur), "rounds": int(rounds)})
        return clean

    def routines_list(self) -> Dict[str, Any]:
        store = _store()
        with store.connection() as conn:
            defs = _defs(store, conn)
            routines = [_routine_view(r, defs) for r in store.list_routines(conn)]
        return {"ok": True, "routines": routines}

    def save_routine(self, payload: Any) -> Dict[str, Any]:
        if not isinstance(payload, dict):
            err("Routine body must be an object")
        name_raw = payload.get("name")
        if not isinstance(name_raw, str) or not name_raw.strip():
            err("name must be a non-empty string")
        name = name_raw.strip()
        if len(name) > 60:
            err("name must be 60 characters or fewer")
        desc_raw = payload.get("description", "")
        if desc_raw is None:
            desc_raw = ""
        if not isinstance(desc_raw, str):
            err("description must be a string")
        description = desc_raw.strip()
        if len(description) > 200:
            err("description must be 200 characters or fewer")
        store = _store()
        with store.connection() as conn:
            defs = _defs(store, conn)
            items = self._validate_routine_items(payload.get("items"), defs)
            items_json = S.json_dumps(items)
            rid = payload.get("id")
            now = S.utc_now_iso()
            with conn:
                if rid is None:
                    if store.count_custom_routines(conn) >= MAX_CUSTOM_ROUTINES:
                        err(f"Maximum of {MAX_CUSTOM_ROUTINES} custom routines reached")
                    for _ in range(20):
                        cand = f"custom-{_slugify(name)}-{_gen_suffix(name)}"
                        if store.get_routine(cand, conn) is None:
                            rid = cand
                            break
                    if rid is None:
                        err("Could not allocate a routine id", 500, "server_error")
                    store.insert_routine(conn, rid, name, description, items_json, now, now)
                else:
                    if not isinstance(rid, str) or not rid.strip():
                        err("id must be a string or null")
                    if rid in set(builtin_routines_ids()):
                        err("Built-in routines cannot be modified")
                    existing = store.get_routine(rid, conn)
                    if existing is None:
                        err("Routine not found", 404, "not_found")
                    if existing["builtin"]:
                        err("Built-in routines cannot be modified")
                    store.update_routine(conn, rid, name, description, items_json, now)
                row = store.get_routine(rid, conn)
                view = _routine_view(row, defs)
        return {"ok": True, "routine": view}

    def delete_routine(self, routine_id: Any) -> Dict[str, Any]:
        if not isinstance(routine_id, str) or not routine_id:
            err("Routine id is required")
        if routine_id in set(builtin_routines_ids()):
            err("Built-in routines cannot be deleted")
        store = _store()
        with store.connection() as conn:
            with conn:
                row = store.get_routine(routine_id, conn)
                if row is None:
                    err("Routine not found", 404, "not_found")
                if row["builtin"]:
                    err("Built-in routines cannot be deleted")
                store.delete_routine(conn, routine_id)
        return {"ok": True}

    # ---------- custom scenarios ----------
    def _normalize_custom_params(self, base: Dict[str, Any], params: Any, shape: Optional[str]) -> Dict[str, Any]:
        if params is None:
            params = {}
        if not isinstance(params, dict):
            err("params must be an object")
        defn = copy.deepcopy(base)
        kind = defn.get("kind")
        p = defn.setdefault("params", {})
        if "params" in base:
            p = dict(base["params"])
        else:
            p = dict(p)

        allowed = {"radius_deg", "spawn_cone_deg", "respawn_ms"}
        if kind in ("static", "popcorn", "switch", "perception"):
            allowed.add("count")
        if kind == "popcorn":
            allowed |= {"lifetime_ms", "shrink"}
        if kind == "perception":
            allowed |= {"lifetime_ms", "cue_choices", "cue_count", "min_sep_deg"}
        if kind == "reflex":
            allowed |= {"delay_min_ms", "delay_max_ms", "lifetime_ms"}
        if kind == "switch":
            allowed |= {"speed_deg_s", "turn_ms", "player_strafe", "player_speed", "lane_half_width"}
        if kind in ("track_smooth", "track_reactive"):
            allowed |= {"speed_deg_s", "turn_ms", "turn_jitter_ms", "track_hp_ms",
                        "region_half_width_deg", "region_half_height_deg"}
        if kind == "strafe_track":
            allowed |= {"speed_deg_s", "turn_ms", "turn_jitter_ms", "track_hp_ms",
                        "region_half_width_deg", "region_half_height_deg",
                        "player_strafe", "player_speed", "lane_half_width"}
        if kind in A.LOOK_KINDS:
            allowed |= {"pitch_min_deg", "pitch_max_deg"}

        int_knobs: Dict[str, Tuple[float, float]] = {
            "respawn_ms": (0, 1000),
            "lifetime_ms": (0, 8000),
            "cue_choices": (2, 5),
            "cue_count": (1, 2),
            "delay_min_ms": (150, 3000),
            "delay_max_ms": (150, 4000),
            "turn_ms": (150, 2000),
            "turn_jitter_ms": (0, 800),
            "track_hp_ms": (0, 10000),
        }
        float_knobs: Dict[str, Tuple[float, float]] = {
            "radius_deg": (0.4, 6.0),
            "spawn_cone_deg": (5, 180),
            "shrink": (0, 0.8),
            "min_sep_deg": (0, 30),
            "speed_deg_s": (0, 30),
            "player_speed": (0.5, 8),
            "lane_half_width": (0.5, 5),
            "region_half_width_deg": (2, 40),
            "region_half_height_deg": (2, 30),
            "pitch_min_deg": (-75, 0),
            "pitch_max_deg": (0, 75),
        }
        # kind-specific overrides
        if kind == "popcorn":
            int_knobs["lifetime_ms"] = (500, 8000)
        if kind == "perception":
            int_knobs["lifetime_ms"] = (0, 8000)
        if kind == "reflex":
            int_knobs["lifetime_ms"] = (0, 4000)
        if kind in ("track_smooth", "track_reactive", "strafe_track"):
            float_knobs["speed_deg_s"] = (1, 35)
        if kind in ("static", "popcorn", "switch", "perception"):
            if kind == "perception":
                int_knobs["count"] = (2, 6)
            else:
                int_knobs["count"] = (1, 6)

        # apply in a deterministic order: delay_min before delay_max; pitch min/max pair
        ordered_keys = sorted(k for k in params.keys() if k in allowed)
        for k in ordered_keys:
            val = params[k]
            if k == "player_strafe":
                if not isinstance(val, bool):
                    err("params.player_strafe must be a boolean")
                p[k] = val
                continue
            if k in int_knobs:
                if not _is_int(val):
                    err(f"params.{k} must be an integer")
                lo, hi = int_knobs[k]
                if k == "delay_max_ms":
                    lo = _clamp(p.get("delay_min_ms", 450), 150, 3000)
                p[k] = int(_clamp(int(val), lo, hi))
                continue
            if k in float_knobs:
                if not _is_num(val):
                    err(f"params.{k} must be a number")
                lo, hi = float_knobs[k]
                p[k] = _clamp(float(val), lo, hi)
                continue
            # unknown-but-whitelisted shouldn't happen
        if "delay_min_ms" in params:
            if "delay_max_ms" not in params:
                p["delay_max_ms"] = max(float(p.get("delay_max_ms", 0) or 0), float(p["delay_min_ms"]))
            if p["delay_max_ms"] < p["delay_min_ms"]:
                p["delay_max_ms"] = p["delay_min_ms"]
            p["delay_max_ms"] = _clamp(p["delay_max_ms"], p["delay_min_ms"], 4000)
        if "pitch_min_deg" in p or "pitch_max_deg" in p:
            p.setdefault("pitch_min_deg", -22.0)
            p.setdefault("pitch_max_deg", 22.0)
            if p["pitch_min_deg"] > p["pitch_max_deg"]:
                err("params.pitch_min_deg must be <= params.pitch_max_deg")
        if kind == "strafe_track":
            p["player_strafe"] = True

        if shape is not None and kind in ("reflex", "perception", "static", "flick"):
            if shape not in A.SHAPES:
                err("shape must be one of orb, diamond, dummy")
            defn["shape"] = shape
        # For every other kind, ignore any requested shape and keep the base shape
        # (CONTRACTS §6.3 shape whitelist).
        if defn.get("shape") == "dummy":
            p["body_hp"] = 2
        defn["params"] = p
        return defn

    def _build_custom_definition(self, base_id: Any, name: Any, params: Any,
                                 duration_s: Any, shape: Any) -> Dict[str, Any]:
        if not isinstance(name, str) or not name.strip():
            err("name must be a non-empty string")
        name = name.strip()
        if len(name) > 40:
            err("name must be 40 characters or fewer")
        if not isinstance(base_id, str) or base_id not in builtin_map():
            if isinstance(base_id, str) and base_id.startswith("custom-"):
                err("base_id must be a built-in scenario (custom scenarios cannot be used as a base)")
            err("base_id must be a built-in scenario id")
        if not _is_int(duration_s) or not (15 <= duration_s <= 400):
            err("duration_s must be an integer between 15 and 400")
        base = builtin_map()[base_id]
        # Shape validation happens in _normalize_custom_params, which knows the
        # base kind and enforces the §6.3 per-kind shape whitelist.
        defn = self._normalize_custom_params(base, params, shape)
        defn.pop("benchmark_order", None)
        defn["name"] = name
        defn["duration_s"] = int(duration_s)
        defn["description"] = "Custom: " + name
        defn["coach_tip"] = base.get("coach_tip") or ""
        tags = list(base.get("tags") or [])
        if "custom" not in tags:
            tags.append("custom")
        defn["tags"] = tags
        defn["base_id"] = base_id
        defn["custom"] = True
        return defn

    def save_custom(self, payload: Any) -> Dict[str, Any]:
        if not isinstance(payload, dict):
            err("Custom scenario body must be an object")
        name = payload.get("name")
        base_id = payload.get("base_id")
        duration_s = payload.get("duration_s")
        params = payload.get("params", {})
        shape = payload.get("shape")
        defn = self._build_custom_definition(base_id, name, params, duration_s, shape)
        store = _store()
        now = S.utc_now_iso()
        with store.connection() as conn:
            defs = _defs(store, conn)
            stats = _scenario_stats(store.all_runs(conn), defs)
            cid = payload.get("id")
            with conn:
                if cid is None:
                    if store.count_custom(conn) >= MAX_CUSTOM:
                        err(f"Maximum of {MAX_CUSTOM} custom scenarios reached")
                    for _ in range(20):
                        cand = f"custom-{_slugify(name)}-{_gen_suffix(name)}"
                        if store.get_custom(cand, conn) is None and cand not in builtin_map():
                            cid = cand
                            break
                    if cid is None:
                        err("Could not allocate a custom scenario id", 500, "server_error")
                    defn["id"] = cid
                    store.insert_custom(conn, cid, name, base_id, S.json_dumps(defn), now, now)
                    created_at = updated_at = now
                else:
                    if not isinstance(cid, str) or not cid:
                        err("id must be a string or null")
                    if cid in builtin_map():
                        err("Built-in scenarios cannot be modified")
                    row = store.get_custom(cid, conn)
                    if row is None:
                        err("Custom scenario not found", 404, "not_found")
                    defn["id"] = cid
                    store.update_custom(conn, cid, name, base_id, S.json_dumps(defn), now)
                    created_at = row["created_at"]
                    updated_at = now
                meta = {"base_id": base_id, "created_at": created_at, "updated_at": updated_at}
                view = scenario_view(defn, meta, stats.get(cid, {}))
        return {"ok": True, "scenario": view}

    def delete_custom(self, cid: Any) -> Dict[str, Any]:
        if not isinstance(cid, str) or not cid:
            err("Custom scenario id is required")
        if cid in builtin_map():
            err("Built-in scenarios cannot be deleted")
        store = _store()
        with store.connection() as conn:
            with conn:
                row = store.get_custom(cid, conn)
                if row is None:
                    err("Custom scenario not found", 404, "not_found")
                # 409 if referenced by any custom routine
                for r in store.list_routines(conn):
                    if r["builtin"]:
                        continue
                    items = S.json_loads(r["items_json"], [])
                    if isinstance(items, list) and any(isinstance(it, dict) and it.get("scenario_id") == cid for it in items):
                        err("Custom scenario is used by a custom routine", 409, "in_use")
                store.delete_custom(conn, cid)
        return {"ok": True}

    def encode_custom(self, payload: Any) -> Dict[str, Any]:
        if not isinstance(payload, dict):
            err("Request body must be an object")
        cid = payload.get("id")
        if not isinstance(cid, str) or not cid:
            err("id is required")
        if cid in builtin_map():
            err("Only custom scenarios can be shared")
        store = _store()
        with store.connection() as conn:
            row = store.get_custom(cid, conn)
            if row is None:
                err("Custom scenario not found", 404, "not_found")
            data = S.json_loads(row["data_json"], {})
        if not isinstance(data, dict):
            err("Stored custom scenario is invalid", 500, "server_error")
        code = A.encode_share_code(
            name=row["name"],
            base_id=row["base_id"],
            params=data.get("params") or {},
            duration_s=int(data.get("duration_s") or 60),
            shape=data.get("shape") or "orb",
        )
        return {"ok": True, "code": code}

    def decode_custom(self, payload: Any) -> Dict[str, Any]:
        if not isinstance(payload, dict):
            err("Request body must be an object")
        code = payload.get("code")
        try:
            d = A.decode_share_code(code)
        except A.ShareCodeError as exc:
            err(str(exc), 400, "validation_error")
        name = d.get("name")
        base_id = d.get("base_id")
        params = d.get("params", {})
        duration_s = d.get("duration_s")
        shape = d.get("shape")
        defn = self._build_custom_definition(base_id, name, params, duration_s, shape)
        return {
            "ok": True,
            "scenario": {
                "name": defn["name"],
                "base_id": base_id,
                "params": defn["params"],
                "duration_s": defn["duration_s"],
                "shape": defn["shape"],
            },
        }

    # ---------- run submission ----------
    def _validate_summary(self, summary: Any) -> Tuple[Dict[str, Any], List[Any], Dict[str, Any]]:
        if not isinstance(summary, dict):
            err("summary must be an object")
        int_fields = (
            "version", "duration_ms",
            "shots", "hits", "misses", "clicks", "kills", "expired", "max_combo",
            "overflicks", "underflicks", "headshots",
            "rounds", "correct", "wrong", "missed_rounds", "early_clicks",
        )
        num_fields = (
            "elapsed_ms", "score", "accuracy", "kps", "spm",
            "avg_ttk_ms", "avg_precision", "avg_flick_error_deg", "headshot_pct",
            "avg_reaction_ms", "best_reaction_ms",
            "track_fire_ms", "track_on_target_ms", "track_accuracy",
            "track_avg_error_deg", "track_error_std_deg", "track_smoothness",
        )
        bounds = {
            "version": (1, 1000),
            "duration_ms": (0, 86400000),
            "elapsed_ms": (0, 86400000),
            "shots": (0, 1000000), "hits": (0, 1000000), "misses": (0, 1000000),
            "clicks": (0, 1000000), "kills": (0, 1000000), "expired": (0, 1000000),
            "max_combo": (0, 1000000), "overflicks": (0, 1000000), "underflicks": (0, 1000000),
            "headshots": (0, 1000000), "rounds": (0, 1000000), "correct": (0, 1000000),
            "wrong": (0, 1000000), "missed_rounds": (0, 1000000), "early_clicks": (0, 1000000),
            "score": (0, 5000000), "accuracy": (0, 100),
            "kps": (0, 100000), "spm": (0, 10000000),
            "avg_ttk_ms": (0, 86400000), "avg_precision": (0, 1),
            "avg_flick_error_deg": (0, 180), "headshot_pct": (0, 100),
            "avg_reaction_ms": (0, 86400000), "best_reaction_ms": (0, 86400000),
            "track_fire_ms": (0, 86400000), "track_on_target_ms": (0, 86400000),
            "track_accuracy": (0, 100), "track_avg_error_deg": (0, 180),
            "track_error_std_deg": (0, 180), "track_smoothness": (0, 100),
        }
        clean: Dict[str, Any] = {}
        for key in int_fields:
            if key not in summary:
                err(f"summary.{key} is required")
            val = summary[key]
            if not _is_int(val):
                err(f"summary.{key} must be an integer")
            lo, hi = bounds[key]
            if not (lo <= val <= hi):
                err(f"summary.{key} is out of range")
            clean[key] = int(val)
        for key in num_fields:
            if key not in summary:
                err(f"summary.{key} is required")
            val = summary[key]
            if not _is_num(val):
                err(f"summary.{key} must be a finite number")
            lo, hi = bounds[key]
            if not (lo <= float(val) <= hi):
                err(f"summary.{key} is out of range")
            clean[key] = val
        # elapsed_ms is a number at the API boundary: the engine can report
        # harmless float drift (e.g. 8000.000000000225) for endless runs.
        # Validate as a finite number, then normalise to an integer ms value.
        clean["elapsed_ms"] = int(round(float(clean["elapsed_ms"])))
        # extra scalar fields pass through (JSON-safe, finite numbers only)
        for k, v in summary.items():
            if k in clean or k in ("segments", "sensitivity", "scenario_id", "mode", "seed"):
                continue
            if isinstance(v, (str, bool)) or v is None or _is_num(v):
                clean[k] = v

        # segments
        segments_raw = summary.get("segments", [])
        if not isinstance(segments_raw, list):
            err("summary.segments must be a list")
        if len(segments_raw) > 700:
            err("summary.segments must contain at most 700 entries")
        segments: List[Dict[str, Any]] = []
        for i, seg in enumerate(segments_raw):
            if not isinstance(seg, dict):
                err(f"summary.segments[{i}] must be an object")
            seg_clean: Dict[str, Any] = {}
            for k, v in seg.items():
                if not _is_num(v):
                    err(f"summary.segments[{i}].{k} must be a finite number")
                seg_clean[k] = v
            segments.append(seg_clean)

        # sensitivity -> settings
        sens_raw = summary.get("sensitivity", {})
        if sens_raw is None:
            sens_raw = {}
        if not isinstance(sens_raw, dict):
            err("summary.sensitivity must be an object")
        defaults = {"cm360": 30.0, "dpi": 800, "x_mult": 1.0, "y_mult": 1.0, "fov_ref": 103.0}
        settings: Dict[str, Any] = dict(defaults)
        for k, lo, hi in (("cm360", 5, 100), ("dpi", 100, 32000), ("x_mult", 0.25, 2.0),
                          ("y_mult", 0.25, 2.0), ("fov_ref", 70, 130)):
            if k in sens_raw and sens_raw[k] is not None:
                v = sens_raw[k]
                if not _is_num(v):
                    err(f"summary.sensitivity.{k} must be a finite number")
                settings[k] = _clamp(float(v), lo, hi)
        settings["dpi"] = int(round(settings["dpi"]))
        clean["sensitivity"] = settings
        return clean, segments, settings

    def _duplicate_response(self, store: Any, conn: Any, existing: Any, defs: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
        today = self._today()
        runs = self._analytics_rows(store, conn)
        row_dict = dict(existing)
        sid = row_dict["scenario_id"]
        # pb: before excluding this run; after stored PB
        prior = [r for r in runs if r["scenario_id"] == sid and r["id"] != row_dict["id"]]
        before_row = None
        for r in prior:
            if r["mode"] not in ("free", "routine", "benchmark"):
                continue
            if float(r["elapsed_ms"] or 0) < 15000:
                continue
            if before_row is None or float(r["score"]) > float(before_row["score"]) or (
                float(r["score"]) == float(before_row["score"]) and int(r["id"]) < int(before_row["id"])
            ):
                before_row = r
        is_pb = bool(row_dict.get("is_pb"))
        before = float(before_row["score"]) if before_row is not None else None
        accuracy_before = float(before_row["accuracy"]) if before_row is not None else None
        after = float(row_dict["score"]) if is_pb else before
        pb = {
            "before": before,
            "after": after,
            "is_pb": is_pb,
            "score_delta": (float(row_dict["score"]) - before) if before is not None else None,
            "accuracy_before": accuracy_before,
            "accuracy_delta": (float(row_dict["accuracy"]) - accuracy_before) if accuracy_before is not None else None,
        }
        prev_best = A.previous_best_rating(runs, sid, row_dict["id"], today)
        scen_rating = float(row_dict["rating"] or 0)
        rating_delta = max(0.0, scen_rating - prev_best) if prev_best is not None else round(scen_rating, 2)
        skills = A.compute_skills(defs, runs, today)
        rec = A.build_recommendations(defs, builtin_ids(), runs, skills, minutes=15, focus=None, today=today)
        rec["ok"] = True
        # CONTRACTS §6.1: daily is only populated for mode == "daily".
        daily = self._daily_info(store, conn, today.isoformat()) if row_dict.get("mode") == "daily" else None
        scen = defs.get(sid) or {}
        try:
            existing_summary = S.json_loads(row_dict["summary_json"], {})
        except Exception:
            existing_summary = {}
        insights = A.run_insights(existing_summary, scen, scen.get("par_rate", 0))
        return {
            "ok": True,
            "duplicate": True,
            "run": run_summary(row_dict),
            "pb": pb,
            "rating": {
                "scenario_rating": round(scen_rating, 2),
                "previous_best_rating": round(prev_best, 2) if prev_best is not None else None,
                "rating_delta": round(rating_delta, 2),
                "skills": skills["scores"],
                "overall": skills["overall"],
                "provisional": bool(row_dict.get("rating_provisional")) or skills["provisional"],
            },
            "new_achievements": [],
            "recommendations": rec,
            "daily": daily,
            "benchmark": None,
            "benchmark_complete": False,
            "insights": insights,
        }

    def _analytics_rows(self, store: Any, conn: Any) -> List[Dict[str, Any]]:
        """Runs without segments blobs, plus per-run consistency CV.

        Pillar/consistency/achievement/coach analytics only need light scalar
        columns plus summary shots/headshots/best_reaction.  Consistency CVs
        are cached per run id on the Store: steady-state submits reuse them
        (the newly inserted run's CV is cached from its in-memory segments),
        and a cold store decodes only the last 10 usable segments_on demand.
        """
        rows = store.analytics_runs(conn)
        cache = store._consistency_cv_cache
        usable = 0
        idx = len(rows) - 1
        while idx >= 0 and usable < 10:
            batch_ids: List[int] = []
            batch_rows: List[Dict[str, Any]] = []
            while idx >= 0 and usable < 10 and len(batch_ids) < 10:
                r = rows[idx]
                rid = int(r["id"])
                if rid in cache:
                    cv = cache[rid]
                    r["consistency_cv"] = cv
                    if cv is not None:
                        usable += 1
                    idx -= 1
                else:
                    batch_ids.append(rid)
                    batch_rows.append(r)
                    idx -= 1
            if batch_ids:
                segmap = store.segments_for_ids(conn, batch_ids)
                for r, rid in zip(batch_rows, batch_ids):
                    segs = segmap.get(rid)
                    cv = A.segment_cv(segs) if segs is not None else None
                    cache[rid] = cv
                    r["consistency_cv"] = cv
                    if cv is not None:
                        usable += 1
        return rows

    def submit_run(self, payload: Any) -> Dict[str, Any]:
        if not isinstance(payload, dict):
            err("Run submission must be an object")
        run_uid = payload.get("run_uid")
        if not isinstance(run_uid, str) or not (8 <= len(run_uid) <= 64):
            err("run_uid must be 8-64 characters")
        import re as _re
        if not _re.fullmatch(r"[A-Za-z0-9_-]{8,64}", run_uid):
            err("run_uid may contain only letters, digits, underscore and hyphen")
        store = _store()
        # One connection per submit: the initial duplicate lookup reuses the same
        # connection as the guarded write transaction (saves a connect/close).
        conn = store.connect()
        try:
            # Fast duplicate check before full validation.
            existing = store.get_run_by_uid(conn, run_uid)
            if existing is not None:
                defs = _defs(store, conn)
                return self._duplicate_response(store, conn, existing, defs)

            mode = payload.get("mode")
            if not isinstance(mode, str) or mode not in A.MODES:
                err("mode must be one of free, daily, benchmark, routine")
            today = self._today()
            today_str = today.isoformat()

            defs = _defs(store, conn)
            scenario_id = payload.get("scenario_id")
            if not isinstance(scenario_id, str) or not scenario_id:
                err("scenario_id is required")
            scen = defs.get(scenario_id)
            if scen is None:
                err(f"Unknown scenario_id: {scenario_id}")

            duration_ms = payload.get("duration_ms")
            if not _is_int(duration_ms) or duration_ms < 0:
                err("duration_ms must be a non-negative integer")
            seed_raw = payload.get("seed", 0)
            if not _is_int(seed_raw) or seed_raw < 0 or seed_raw > 0xFFFFFFFF:
                err("seed must be a uint32 integer")
            seed = int(seed_raw)
            summary_raw = payload.get("summary")
            clean_summary, segments, settings = self._validate_summary(summary_raw)
            elapsed_ms = int(clean_summary["elapsed_ms"])

            # mode-specific checks
            routine_id = None
            benchmark_id = None
            daily_date = None
            forced_duration = duration_ms
            server_seed = seed
            active_bench = None
            bench_results: List[Dict[str, Any]] = []

            if mode == "free":
                if not (duration_ms == 0 or 5000 <= duration_ms <= 600000):
                    err("duration_ms must be 0 (endless) or between 5000 and 600000")
                if duration_ms == 0:
                    if elapsed_ms < 5000 or elapsed_ms > 3600000:
                        err("Endless runs require elapsed_ms between 5000 and 3600000")
                else:
                    if elapsed_ms < max(1000, duration_ms // 2) or elapsed_ms > duration_ms + 2500:
                        err("elapsed_ms is out of bounds for the requested duration")
                forced_duration = duration_ms
            elif mode == "routine":
                rid = payload.get("routine_id")
                if not isinstance(rid, str) or not rid:
                    err("routine_id is required for routine runs")
                row = store.get_routine(rid, conn)
                if row is None:
                    err(f"Unknown routine_id: {rid}")
                routine_id = rid
                if not (duration_ms == 0 or 5000 <= duration_ms <= 600000):
                    err("duration_ms must be 0 (endless) or between 5000 and 600000")
                if duration_ms == 0:
                    if elapsed_ms < 5000 or elapsed_ms > 3600000:
                        err("Endless runs require elapsed_ms between 5000 and 3600000")
                else:
                    if elapsed_ms < max(1000, duration_ms // 2) or elapsed_ms > duration_ms + 2500:
                        err("elapsed_ms is out of bounds for the requested duration")
                forced_duration = duration_ms
            elif mode == "daily":
                dd = payload.get("daily_date")
                if not isinstance(dd, str) or dd != today_str:
                    err("daily_date must equal today's local date")
                daily_date = today_str
                daily_sid = A.daily_scenario_for_date(today_str, builtin_ids())
                if scenario_id != daily_sid:
                    err(f"Daily Spark today is {daily_sid}")
                forced_duration = 60000
                server_seed = A.daily_seed(today_str)
                if not (58500 <= elapsed_ms <= 61500):
                    err("Daily runs require elapsed_ms between 58500 and 61500")
            elif mode == "benchmark":
                bid = payload.get("benchmark_id")
                if not _is_int(bid):
                    err("benchmark_id is required for benchmark runs")
                active_bench = store.get_active_benchmark(conn)
                if active_bench is None or int(active_bench["id"]) != int(bid):
                    err("No active benchmark attempt matches benchmark_id", 409, "conflict")
                benchmark_id = int(bid)
                ids = S.json_loads(active_bench["scenario_ids_json"], [])
                bench_results = S.json_loads(active_bench["results_json"], [])
                if not isinstance(bench_results, list):
                    bench_results = []
                idx = len(bench_results)
                if idx >= len(ids):
                    err("Benchmark attempt has no remaining tasks", 409, "conflict")
                expected = ids[idx]
                if scenario_id != expected:
                    err(f"Benchmark out of order: expected {expected}", 409, "out_of_order")
                if duration_ms != 60000:
                    err("Benchmark runs must have duration_ms 60000")
                if not (58500 <= elapsed_ms <= 61500):
                    err("Benchmark runs require elapsed_ms between 58500 and 61500")
                forced_duration = 60000

            # sanitize summary with server values
            clean_summary["scenario_id"] = scenario_id
            clean_summary["mode"] = mode
            clean_summary["seed"] = int(server_seed)
            clean_summary["duration_ms"] = int(forced_duration)
            clean_summary["elapsed_ms"] = int(elapsed_ms)
            clean_summary["sensitivity"] = settings
            score = float(clean_summary["score"])
            accuracy = float(clean_summary["accuracy"])
            kills = int(clean_summary["kills"])
            rating = A.rating_from_score(score, forced_duration, scen.get("par_rate", 1), elapsed_ms)
            provisional = A.is_provisional_run(forced_duration, elapsed_ms)
            run_date = today_str
            created_at = S.utc_now_iso()

            duplicate = False
            with store.immediate(conn):
                # The fast duplicate lookup above ran on this same connection;
                # the UNIQUE(run_uid) constraint is the race backstop and is
                # handled by the IntegrityError branch below.
                existing = None
                if existing is not None:
                    duplicate = True
                else:
                    if mode == "benchmark":
                        # Re-read the active attempt and its results under the
                        # guarded write transaction so concurrent submissions
                        # serialise: both order checks and prior done entries are
                        # seen against the latest committed state.
                        active_bench = store.get_active_benchmark(conn)
                        if active_bench is None or int(active_bench["id"]) != int(benchmark_id):
                            err("No active benchmark attempt matches benchmark_id", 409, "conflict")
                        ids = S.json_loads(active_bench["scenario_ids_json"], [])
                        bench_results = S.json_loads(active_bench["results_json"], [])
                        if not isinstance(bench_results, list):
                            bench_results = []
                        idx = len(bench_results)
                        if idx >= len(ids):
                            err("Benchmark attempt has no remaining tasks", 409, "conflict")
                        expected = ids[idx]
                        if scenario_id != expected:
                            err(f"Benchmark out of order: expected {expected}", 409, "out_of_order")
                    row = {
                        "run_uid": run_uid,
                        "scenario_id": scenario_id,
                        "scenario_name": scen.get("name") or scenario_id,
                        "category": scen.get("category") or "",
                        "mode": mode,
                        "run_date": run_date,
                        "created_at": created_at,
                        "duration_ms": int(forced_duration),
                        "elapsed_ms": int(elapsed_ms),
                        "score": score,
                        "accuracy": accuracy,
                        "kills": kills,
                        "rating": rating,
                        "rating_provisional": provisional,
                        "is_pb": False,
                        "routine_id": routine_id,
                        "benchmark_id": benchmark_id,
                        "daily_date": daily_date,
                        "summary_json": S.json_dumps(clean_summary),
                        "segments_json": S.json_dumps(segments),
                        "settings_json": S.json_dumps(settings),
                        "tier": None,
                    }
                    new_id = store.insert_run(conn, row)
                    # Cache the new run's segment CV from the in-memory segments
                    # so subsequent submits do not re-read/re-parse segments_json.
                    try:
                        store._consistency_cv_cache[new_id] = A.segment_cv(segments)
                    except Exception:
                        pass

                    # PB computation: only score/accuracy of the prior best are needed.
                    eligible = mode in ("free", "routine", "benchmark") and elapsed_ms >= 15000
                    prior_rows = conn.execute(
                        "SELECT score, accuracy FROM runs WHERE scenario_id=? AND id<>? "
                        "AND mode IN ('free','routine','benchmark') AND elapsed_ms>=15000 "
                        "ORDER BY score DESC, id ASC LIMIT 1",
                        (scenario_id, new_id),
                    ).fetchall()
                    before_row = prior_rows[0] if prior_rows else None
                    before = float(before_row["score"]) if before_row is not None else None
                    accuracy_before = float(before_row["accuracy"]) if before_row is not None else None
                    if eligible:
                        is_pb = before is None or score > before
                        after = score if is_pb else before
                        score_delta = (score - before) if before is not None else None
                        accuracy_delta = (accuracy - accuracy_before) if accuracy_before is not None else None
                        if is_pb:
                            store.update_run(conn, new_id, is_pb=True)
                    else:
                        is_pb = False
                        before = after = accuracy_before = None
                        score_delta = accuracy_delta = None
                    pb_out = {
                        "before": before,
                        "after": after,
                        "is_pb": bool(is_pb),
                        "score_delta": score_delta,
                        "accuracy_before": accuracy_before,
                        "accuracy_delta": accuracy_delta,
                    }

                    # daily update
                    if mode == "daily":
                        store.upsert_daily(conn, today_str, scenario_id, server_seed, score, new_id)

                    # benchmark update
                    bench_result = None
                    bench_complete = False
                    run_tier = None
                    if mode == "benchmark" and active_bench is not None:
                        bench_results.append({
                            "scenario_id": scenario_id,
                            "run_id": new_id,
                            "score": score,
                            "rating": rating,
                        })
                        if len(bench_results) >= len(ids):
                            ratings = [float(x.get("rating") or 0) for x in bench_results]
                            bscore = A.benchmark_score_from_ratings(ratings)
                            bfields = A.benchmark_result_fields(bscore)
                            all_rows_now = self._analytics_rows(store, conn)
                            skills_snap = A.compute_skills(defs, all_rows_now, today)
                            pillars_snap = skills_snap["scores"]
                            task_scores = []
                            for res in bench_results:
                                s2 = defs.get(res["scenario_id"]) or {}
                                task_scores.append({
                                    "scenario_id": res["scenario_id"],
                                    "name": s2.get("name") or res["scenario_id"],
                                    "score": res["score"],
                                    "rating": res["rating"],
                                })
                            completed_at = S.utc_now_iso()
                            store.update_benchmark(
                                conn, int(active_bench["id"]),
                                completed_at=completed_at,
                                status="completed",
                                results_json=S.json_dumps(bench_results),
                                score=bfields["score"],
                                tier=bfields["tier"],
                                tier_index=bfields["tier_index"],
                                pillars_json=S.json_dumps(pillars_snap),
                                task_scores_json=S.json_dumps(task_scores),
                            )
                            store.update_run(conn, new_id, tier=bfields["tier"])
                            run_tier = bfields["tier"]
                            bench_result = {
                                "id": int(active_bench["id"]),
                                "completed_at": completed_at,
                                "score": bfields["score"],
                                "tier": bfields["tier"],
                                "tier_index": bfields["tier_index"],
                                "next_tier": bfields["next_tier"],
                                "next_at": bfields["next_at"],
                                "pillars": {k: pillars_snap.get(k, 0) for k in A.PILLAR_KEYS},
                                "run_ids": [int(x["run_id"]) for x in bench_results],
                                "task_scores": task_scores,
                            }
                            bench_complete = True
                        else:
                            store.update_benchmark(
                                conn, int(active_bench["id"]),
                                results_json=S.json_dumps(bench_results),
                            )

                    # rating info (prior best excluding this run)
                    all_rows = self._analytics_rows(store, conn)
                    prev_best = A.previous_best_rating(all_rows, scenario_id, new_id, today)
                    rating_delta = max(0.0, rating - prev_best) if prev_best is not None else round(rating, 2)
                    skills = A.compute_skills(defs, all_rows, today)

                    # achievements
                    unlocked = store.unlocked_achievements(conn)
                    daily_dates = self._daily_dates(store, conn)
                    bench_rows = [dict(r) for r in store.completed_benchmark_outcomes(conn, limit=25)]
                    earned = A.evaluate_achievements(all_rows, defs, daily_dates, bench_rows, today)
                    new_achievements = []
                    now_iso = S.utc_now_iso()
                    for aid in earned:
                        if aid not in unlocked:
                            if store.unlock_achievement(conn, aid, now_iso):
                                meta = A.ACHIEVEMENT_MAP[aid]
                                new_achievements.append({
                                    "id": meta["id"], "name": meta["name"], "description": meta["description"],
                                })

                    rec = A.build_recommendations(defs, builtin_ids(), all_rows, skills,
                                                  minutes=15, focus=None, today=today)
                    rec["ok"] = True
                    # CONTRACTS §6.1: daily is only populated for mode == "daily".
                    daily_payload = self._daily_info(store, conn, today_str) if mode == "daily" else None
                    final_row = dict(row)
                    final_row["id"] = new_id
                    final_row["is_pb"] = 1 if is_pb else 0
                    final_row["tier"] = run_tier
                    insights = A.run_insights(clean_summary, scen, scen.get("par_rate", 0))
                    response = {
                        "ok": True,
                        "duplicate": False,
                        "run": run_summary(final_row),
                        "pb": pb_out,
                        "rating": {
                            "scenario_rating": round(rating, 2),
                            "previous_best_rating": round(prev_best, 2) if prev_best is not None else None,
                            "rating_delta": round(rating_delta, 2),
                            "skills": skills["scores"],
                            "overall": skills["overall"],
                            "provisional": bool(provisional) or skills["provisional"],
                        },
                        "new_achievements": new_achievements,
                        "recommendations": rec,
                        "daily": daily_payload,
                        "benchmark": bench_result,
                        "benchmark_complete": bench_complete,
                        "insights": insights,
                    }
            if duplicate:
                existing = store.get_run_by_uid(conn, run_uid)
                return self._duplicate_response(store, conn, existing, defs)
            return response
        except Exception as exc:
            if isinstance(exc, sqlite3.IntegrityError):
                conn.close()
                with store.connection() as c2:
                    existing = store.get_run_by_uid(c2, run_uid)
                    if existing is not None:
                        defs2 = _defs(store, c2)
                        return self._duplicate_response(store, c2, existing, defs2)
                err("Run could not be saved", 409, "conflict")
            raise
        finally:
            try:
                conn.close()
            except Exception:
                pass

    # ---------- tool helpers ----------
    def scenario_exists(self, scenario_id: Any) -> bool:
        """True only for a real built-in or stored custom scenario id."""
        if not isinstance(scenario_id, str) or not scenario_id:
            return False
        if scenario_id in builtin_map():
            return True
        if not scenario_id.startswith("custom-"):
            return False
        store = _store()
        with store.connection() as conn:
            return store.get_custom(scenario_id, conn) is not None

    def tool_stats(self, days: int = 30, scenario_id: Optional[str] = None,
                   category: Optional[str] = None) -> Dict[str, Any]:
        if not _is_int(days) or not (1 <= days <= 3650):
            err("days must be an integer between 1 and 3650")
        if scenario_id is not None and scenario_id != "":
            if not isinstance(scenario_id, str):
                err("scenario_id must be a string")
        else:
            scenario_id = None
        if category is not None and category != "":
            if category not in A.CATEGORIES:
                err(f"Invalid category: {category}")
        else:
            category = None
        store = _store()
        today = self._today()
        since = (today - timedelta(days=days - 1)).isoformat()
        with store.connection() as conn:
            runs = store.all_runs(conn)
            defs = _defs(store, conn)
            if scenario_id is not None and scenario_id not in defs:
                err(f"Unknown scenario_id: {scenario_id}")
            all_dicts = [dict(r) for r in runs]
            filtered = [
                r for r in all_dicts
                if str(r["run_date"]) >= since
                and (scenario_id is None or r["scenario_id"] == scenario_id)
                and (category is None or r["category"] == category)
            ]
            skills = A.compute_skills(defs, all_dicts, today)
            latest_row = store.list_completed_benchmarks(conn, limit=1)
            latest = _bench_result_view(latest_row[0]) if latest_row else None
            profile = self._profile(store, conn)
            stats = _scenario_stats(runs, defs)
            active_row = store.get_active_benchmark(conn)
            bench = {"active": _bench_attempt_view(active_row) if active_row is not None else None,
                     "latest": latest}

        total_runs = len(filtered)
        minutes = round(sum(float(r["elapsed_ms"] or 0) for r in filtered) / 60000.0, 2)
        days_active = len({r["run_date"] for r in filtered})
        day_detail = sum(float(r["elapsed_ms"] or 0) for r in filtered) / 60000.0
        # weekly minutes from filtered runs in last 7 days
        start_week = (today - timedelta(days=6)).isoformat()
        weekly_minutes = round(
            sum(float(r["elapsed_ms"] or 0) for r in filtered if str(r["run_date"]) >= start_week) / 60000.0, 2
        )
        avg_acc = round(sum(float(r["accuracy"] or 0) for r in filtered) / total_runs, 2) if total_runs else 0.0
        recent_cut = (today - timedelta(days=min(7, days) - 1)).isoformat()
        recent = [r for r in filtered if str(r["run_date"]) >= recent_cut]
        recent_avg = round(sum(float(r["accuracy"] or 0) for r in recent) / len(recent), 2) if recent else 0.0

        trend_map: Dict[str, List[Any]] = {}
        for r in filtered:
            trend_map.setdefault(str(r["run_date"]), []).append(r)
        trend = []
        for d in sorted(trend_map):
            rs = trend_map[d]
            trend.append({
                "date": d,
                "runs": len(rs),
                "avg_accuracy": round(sum(float(r["accuracy"] or 0) for r in rs) / len(rs), 2),
                "score_rate": round(sum(
                    float(r["score"] or 0) * 60000.0 / max(1.0, A.effective_duration_ms(r["duration_ms"], r["elapsed_ms"]))
                    for r in rs
                ), 2),
                "minutes": round(sum(float(r["elapsed_ms"] or 0) for r in rs) / 60000.0, 2),
            })

        scores = skills["scores"]
        perf_sorted = sorted(A.PERF_PILLARS, key=lambda p: (scores.get(p, 0), A.PERF_PILLARS.index(p)))
        strengths = [{"pillar": p, "score": scores.get(p, 0)} for p in reversed(perf_sorted[-3:])]
        weaknesses = [{"pillar": p, "score": scores.get(p, 0)} for p in perf_sorted[:3]]

        pbs_recent = []
        for sid, st in stats.items():
            pb = st.get("pb")
            if pb:
                pbs_recent.append({
                    "scenario_id": sid,
                    "name": (defs.get(sid) or {}).get("name") or sid,
                    "score": pb["score"], "accuracy": pb["accuracy"],
                    "rating": pb["rating"], "at": pb["at"],
                })
        pbs_recent.sort(key=lambda x: x["at"] or "", reverse=True)

        out: Dict[str, Any] = {
            "ok": True,
            "profile": profile,
            "skills": skills,
            "rank": self._rank(store, latest),
            "volume": {
                "runs": total_runs,
                "minutes": minutes,
                "days_active": days_active,
                "streak_days": self._run_streak(filtered, today),
                "weekly_goal_min": profile["weekly_goal_min"],
                "weekly_minutes": weekly_minutes,
            },
            "accuracy": {"avg": avg_acc, "recent_avg": recent_avg},
            "trend": trend,
            "strengths": strengths,
            "weaknesses": weaknesses,
            "recent_pbs": pbs_recent[:10],
            "benchmark_latest": latest,
        }
        if scenario_id or category:
            rs = filtered
            out["scenario_stats"] = {
                "scenario_id": scenario_id,
                "category": category,
                "runs": len(rs),
                "minutes": round(sum(float(r["elapsed_ms"] or 0) for r in rs) / 60000.0, 2),
                "avg_accuracy": round(sum(float(r["accuracy"] or 0) for r in rs) / len(rs), 2) if rs else 0.0,
                "best_score": max((float(r["score"] or 0) for r in rs), default=0.0),
                "avg_rating": round(sum(float(r["rating"] or 0) for r in rs) / len(rs), 2) if rs else 0.0,
                "best_rating": max((float(r["rating"] or 0) for r in rs), default=0.0),
                "pb": (stats.get(scenario_id) or {}).get("pb") if scenario_id else None,
            }
        return out

    def tool_scenarios(self, category: Optional[str] = None, search: Optional[str] = None,
                       kind: Optional[str] = None, benchmark_only: bool = False,
                       limit: int = 30) -> Dict[str, Any]:
        if category is not None and category != "":
            if category not in A.CATEGORIES:
                err(f"Invalid category: {category}")
        else:
            category = None
        if kind is not None and kind != "":
            if kind not in A.KINDS:
                err(f"Invalid kind: {kind}")
        else:
            kind = None
        if not isinstance(benchmark_only, bool):
            err("benchmark_only must be a boolean")
        if not _is_int(limit) or not (1 <= limit <= 100):
            err("limit must be an integer between 1 and 100")
        if search is not None and not isinstance(search, str):
            err("search must be a string")
        store = _store()
        with store.connection() as conn:
            runs = store.all_runs(conn)
            defs = _defs(store, conn)
            stats = _scenario_stats(runs, defs)
            custom_ids = {r["id"] for r in store.list_custom(conn)}
        q = (search or "").strip().lower()
        bmap = {sid: i for i, sid in enumerate(benchmark_order())}
        rows = []
        for sid, defn in defs.items():
            is_bench = sid in bmap
            if category and defn.get("category") != category:
                continue
            if kind and defn.get("kind") != kind:
                continue
            if benchmark_only and not is_bench:
                continue
            if q:
                hay = " ".join([
                    str(defn.get("name") or ""),
                    str(defn.get("description") or ""),
                    " ".join(str(t) for t in (defn.get("tags") or [])),
                    sid,
                ]).lower()
                if q not in hay:
                    continue
            st = stats.get(sid) or {}
            pb = st.get("pb")
            rows.append({
                "id": sid,
                "name": defn.get("name") or sid,
                "category": defn.get("category") or "",
                "kind": defn.get("kind") or "",
                "camera": defn.get("camera") or "",
                "difficulty": defn.get("difficulty"),
                "duration_s": defn.get("duration_s"),
                "custom": sid in custom_ids,
                "benchmark": is_bench,
                "pb": pb["score"] if pb else None,
                "plays": int(st.get("plays") or 0),
                "best_rating": st.get("best_rating"),
                "description": defn.get("description") or "",
                "coach_tip": defn.get("coach_tip") or "",
                "_bench_order": bmap.get(sid),
            })
        rows.sort(key=lambda r: (
            0 if r["benchmark"] else 1,
            r["_bench_order"] if r["benchmark"] else 999,
            str(r["name"]).lower(),
            r["id"],
        ))
        for r in rows:
            r.pop("_bench_order", None)
        total = len(rows)
        rows = rows[:limit]
        return {"ok": True, "count": len(rows), "total": total, "scenarios": rows}

    def tool_history(self, limit: int = 10, scenario_id: Optional[str] = None,
                     category: Optional[str] = None, mode: Optional[str] = None,
                     days: Optional[int] = None) -> Dict[str, Any]:
        if not _is_int(limit) or not (1 <= limit <= 50):
            err("limit must be an integer between 1 and 50")
        if not isinstance(mode, type(None)) and mode != "" and mode not in A.MODES:
            err(f"Invalid mode: {mode}")
        if mode == "":
            mode = None
        if category == "":
            category = None
        if scenario_id == "":
            scenario_id = None
        if days is not None and (not _is_int(days) or not (1 <= days <= 3650)):
            err("days must be an integer between 1 and 3650")
        res = self.list_runs(limit=limit, offset=0, scenario_id=scenario_id,
                             category=category, mode=mode, days=days)
        return {"ok": True, "count": len(res["runs"]), "runs": res["runs"]}


builtin_routine_ids_cache: Optional[set] = None


def builtin_routines_ids() -> List[str]:
    return [r["id"] for r in builtin_routines()]


# Single service instance shared by tools and API in this process.
SERVICE = KovaXCore()


def get_service() -> KovaXCore:
    return SERVICE
