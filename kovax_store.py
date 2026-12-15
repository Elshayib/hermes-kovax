"""KovaX SQLite store.

One file, stdlib only.  Resolves the plugin data directory at call time via
the public Hermes helper ``plugins.plugin_storage.plugin_data_dir`` (with
environment fallbacks for tests/dev), opens one short-lived SQLite connection
per operation, enables WAL + foreign keys + busy_timeout, and creates /
migrates the schema lazily on first use.  No DB work happens at import time.
"""

from __future__ import annotations

import contextlib
import json
import os
import sqlite3
import sys
import threading
import uuid
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

SCHEMA_VERSION = 1
BUSY_TIMEOUT_MS = 5000

_TABLES_SQL = """
CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_uid TEXT NOT NULL UNIQUE,
    scenario_id TEXT NOT NULL,
    scenario_name TEXT NOT NULL,
    category TEXT NOT NULL,
    mode TEXT NOT NULL,
    run_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    duration_ms INTEGER NOT NULL,
    elapsed_ms INTEGER NOT NULL,
    score REAL NOT NULL,
    accuracy REAL NOT NULL,
    kills INTEGER NOT NULL,
    rating REAL NOT NULL,
    rating_provisional INTEGER NOT NULL DEFAULT 0,
    is_pb INTEGER NOT NULL DEFAULT 0,
    routine_id TEXT,
    benchmark_id INTEGER,
    daily_date TEXT,
    summary_json TEXT NOT NULL,
    segments_json TEXT NOT NULL,
    settings_json TEXT NOT NULL,
    tier TEXT
);
CREATE INDEX IF NOT EXISTS idx_runs_scenario_mode_id ON runs(scenario_id, mode, id);
CREATE INDEX IF NOT EXISTS idx_runs_run_date ON runs(run_date);
CREATE INDEX IF NOT EXISTS idx_runs_benchmark_id ON runs(benchmark_id);
CREATE TABLE IF NOT EXISTS custom_scenarios (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    base_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS routines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL,
    builtin INTEGER NOT NULL DEFAULT 0,
    created_at TEXT,
    updated_at TEXT
);
CREATE TABLE IF NOT EXISTS benchmarks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at TEXT NOT NULL,
    completed_at TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    scenario_ids_json TEXT NOT NULL,
    results_json TEXT NOT NULL DEFAULT '[]',
    score REAL,
    tier TEXT,
    tier_index INTEGER,
    pillars_json TEXT,
    task_scores_json TEXT
);
CREATE TABLE IF NOT EXISTS daily (
    date TEXT PRIMARY KEY,
    scenario_id TEXT NOT NULL,
    seed INTEGER NOT NULL,
    best_score REAL,
    best_run_id INTEGER,
    completed_at TEXT
);
CREATE TABLE IF NOT EXISTS achievements (
    id TEXT PRIMARY KEY,
    unlocked_at TEXT NOT NULL
);
"""


class StoreError(RuntimeError):
    pass


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def today_iso() -> str:
    return date.today().isoformat()


def json_dumps(obj: Any) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def json_loads(raw: Any, default: Any = None) -> Any:
    if raw is None or raw == "":
        return default
    if isinstance(raw, (dict, list)):
        return raw
    try:
        return json.loads(raw)
    except (TypeError, ValueError):
        return default


_DATA_DIR_CACHE: Dict[Any, str] = {}
_DATA_DIR_LOCK = threading.Lock()


def _data_dir_cache_key() -> tuple:
    """Key that changes when the active profile/env/home override changes."""
    override_home = ""
    hc = sys.modules.get("hermes_constants")
    if hc is not None and hasattr(hc, "get_hermes_home_override"):
        try:
            override_home = str(hc.get_hermes_home_override() or "")
        except Exception:
            override_home = ""
    scope_home = ""
    hs = sys.modules.get("hermes_scope")
    if hs is not None:
        fn = getattr(hs, "current_state", None)
        if callable(fn):
            try:
                scope_home = str(getattr(fn(), "home", "") or "")
            except Exception:
                scope_home = ""
    return (
        os.environ.get("KOVAX_DATA_DIR", ""),
        os.environ.get("HERMES_HOME", ""),
        os.environ.get("LOCALAPPDATA", ""),
        override_home,
        scope_home,
    )


def reset_data_dir_cache() -> None:
    """Test helper: drop cached data-dir resolutions."""
    with _DATA_DIR_LOCK:
        _DATA_DIR_CACHE.clear()


def resolve_data_dir() -> Path:
    """Resolve ``plugin_data_dir('kovax')`` at call time.

    Precedence: the documented public Hermes helper first; only when it is
    unavailable (tests/dev without Hermes on ``sys.path``) fall back to the
    environment overrides ``KOVAX_DATA_DIR`` then ``HERMES_HOME``.  If neither
    is available raise a clear RuntimeError; never guess a hardcoded home.
    Never creates the directory here; the Store creates it on first connect.

    Successful resolutions are memoised by the active profile/env key so each
    submit does not pay the helper's import + mkdir validation cost; the cache
    entry is recomputed if the key changes or the directory disappears.
    """
    key = _data_dir_cache_key()
    with _DATA_DIR_LOCK:
        cached = _DATA_DIR_CACHE.get(key)
    if cached is not None:
        return Path(cached)

    result: Optional[Path] = None
    try:
        # Fast path when Hermes already imported the helper module; otherwise
        # the normal import machinery (tests/dev without Hermes fail here).
        mod = sys.modules.get("plugins.plugin_storage")
        fn = getattr(mod, "plugin_data_dir", None) if mod is not None else None
        if fn is None:
            from plugins.plugin_storage import plugin_data_dir as fn  # public plugin API
        result = Path(fn("kovax"))
    except Exception:
        result = None
    if result is None:
        override = os.environ.get("KOVAX_DATA_DIR", "").strip()
        if override:
            result = Path(override)
        else:
            home = os.environ.get("HERMES_HOME", "").strip()
            if home:
                result = Path(home) / "plugin-data" / "kovax"
    if result is None:
        raise StoreError(
            "KovaX data directory is unavailable: Hermes' plugins.plugin_storage.plugin_data_dir "
            "is not importable and neither KOVAX_DATA_DIR nor HERMES_HOME is set"
        )
    with _DATA_DIR_LOCK:
        _DATA_DIR_CACHE[key] = str(result)
    return result


class Store:
    """SQLite persistence for KovaX.  One connection per operation."""

    def __init__(self, data_dir: Optional[Path | str] = None):
        self.data_dir = Path(data_dir) if data_dir is not None else resolve_data_dir()
        self.db_path = self.data_dir / "kovax.db"
        self._ready = False
        self._lock = threading.Lock()
        self._dir_ready = False
        self._initialized_from_disk = False
        # Immutable per-run segment-score CV cache (run id -> cv|None).  Filled
        # from decoded segments on demand; avoids re-parsing the last 10
        # segments_json blobs on every submit.
        self._consistency_cv_cache: Dict[int, Optional[float]] = {}

    # -- connections / schema ------------------------------------------------
    def _new_conn(self) -> sqlite3.Connection:
        if not self._dir_ready:
            self.data_dir.mkdir(parents=True, exist_ok=True)
            self._dir_ready = True
        conn = sqlite3.connect(str(self.db_path), timeout=BUSY_TIMEOUT_MS / 1000.0)
        conn.row_factory = sqlite3.Row
        # sqlite3.connect(timeout=...) already sets busy_timeout; foreign_keys
        # and synchronous are per-connection. WAL + NORMAL avoids an fsync per
        # commit (SQLite's recommended WAL setting, still crash-safe).
        # executescript runs both pragmas in one SQLite call (measurably cheaper
        # on Windows than two conn.execute round-trips).
        conn.executescript("PRAGMA foreign_keys=ON; PRAGMA synchronous=NORMAL;")
        return conn

    def _ensure_schema(self, conn: sqlite3.Connection) -> None:
        # WAL is a persistent database property; set it once at schema init
        # instead of re-asserting (and potentially taking a write lock) on
        # every one of the short-lived connections.
        try:
            conn.execute("PRAGMA journal_mode=WAL")
        except sqlite3.DatabaseError:
            pass
        conn.executescript(_TABLES_SQL)
        # At most one active benchmark attempt, enforced by the database.
        # Collapse legacy duplicate active rows (pre-index databases) first so
        # index creation cannot fail on an old profile.
        rows = conn.execute(
            "SELECT id FROM benchmarks WHERE status='active' ORDER BY id DESC"
        ).fetchall()
        if len(rows) > 1:
            stale_ids = [int(r["id"]) for r in rows[1:]]
            conn.execute(
                f"UPDATE benchmarks SET status='abandoned', completed_at=COALESCE(completed_at, ?) "
                f"WHERE id IN ({','.join('?' for _ in stale_ids)})",
                [utc_now_iso(), *stale_ids],
            )
        conn.execute(
            "CREATE UNIQUE INDEX IF NOT EXISTS idx_benchmarks_single_active "
            "ON benchmarks(status) WHERE status='active'"
        )
        row = conn.execute("SELECT value FROM meta WHERE key='schema_version'").fetchone()
        if row is None:
            conn.execute(
                "INSERT OR IGNORE INTO meta(key, value) VALUES('schema_version', ?)",
                (str(SCHEMA_VERSION),),
            )
        else:
            try:
                ver = int(row["value"])
            except (TypeError, ValueError):
                raise StoreError("invalid schema_version in meta")
            if ver > SCHEMA_VERSION:
                raise StoreError(f"database schema_version {ver} is newer than supported {SCHEMA_VERSION}")
            if ver < SCHEMA_VERSION:
                # Future migrations run here (none needed for v1).
                conn.execute(
                    "UPDATE meta SET value=? WHERE key='schema_version'",
                    (str(SCHEMA_VERSION),),
                )
        conn.commit()

    def connect(self) -> sqlite3.Connection:
        conn = self._new_conn()
        if not self._ready:
            with self._lock:
                if not self._ready:
                    self._ensure_schema(conn)
                    self._ready = True
        return conn

    @contextlib.contextmanager
    def connection(self):
        conn = self.connect()
        try:
            yield conn
        finally:
            conn.close()

    @contextlib.contextmanager
    def immediate(self, conn: sqlite3.Connection):
        """Guarded write transaction: BEGIN IMMEDIATE serialises concurrent writers.

        Use for read-modify-write operations that must not interleave (benchmark
        start/abandon, benchmark run submission).
        """
        conn.execute("BEGIN IMMEDIATE")
        try:
            yield conn
        except BaseException:
            try:
                conn.execute("ROLLBACK")
            except sqlite3.Error:
                pass
            raise
        else:
            conn.execute("COMMIT")

    # -- meta / profile ------------------------------------------------------
    def meta_get(self, key: str, default: Optional[str] = None, conn: Optional[sqlite3.Connection] = None) -> Optional[str]:
        if conn is not None:
            row = conn.execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
            return row["value"] if row else default
        with self.connection() as c:
            row = c.execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
            return row["value"] if row else default

    def meta_set(self, key: str, value: str, conn: Optional[sqlite3.Connection] = None) -> None:
        sql = "INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
        if conn is not None:
            conn.execute(sql, (str(key), str(value)))
            return
        with self.connection() as c:
            with c:
                c.execute(sql, (str(key), str(value)))

    def get_profile(self, conn: Optional[sqlite3.Connection] = None) -> Dict[str, Any]:
        name = self.meta_get("profile_name", None, conn)
        goal_raw = self.meta_get("weekly_goal_min", None, conn)
        try:
            goal = int(goal_raw) if goal_raw is not None else 120
        except (TypeError, ValueError):
            goal = 120
        return {"name": name or "Player", "weekly_goal_min": goal}

    def set_profile(self, conn: sqlite3.Connection, name: Optional[str] = None, weekly_goal_min: Optional[int] = None) -> Dict[str, Any]:
        if name is not None:
            self.meta_set("profile_name", name, conn)
        if weekly_goal_min is not None:
            self.meta_set("weekly_goal_min", str(int(weekly_goal_min)), conn)
        return self.get_profile(conn)

    # -- built-in routines sync ---------------------------------------------
    def sync_builtin_routines(self, routines: Iterable[Dict[str, Any]]) -> None:
        with self.connection() as c:
            with c:
                for r in routines:
                    items_json = json_dumps(r.get("items") or [])
                    rid = str(r["id"])
                    existing = c.execute("SELECT id FROM routines WHERE id=?", (rid,)).fetchone()
                    if existing:
                        c.execute(
                            "UPDATE routines SET name=?, description=?, items_json=?, builtin=1 "
                            "WHERE id=? AND builtin=1",
                            (str(r.get("name") or ""), str(r.get("description") or ""), items_json, rid),
                        )
                    else:
                        c.execute(
                            "INSERT INTO routines(id, name, description, items_json, builtin, created_at, updated_at) "
                            "VALUES(?,?,?,?,1,NULL,NULL)",
                            (rid, str(r.get("name") or ""), str(r.get("description") or ""), items_json),
                        )

    # -- runs ----------------------------------------------------------------
    def insert_run(self, conn: sqlite3.Connection, row: Dict[str, Any]) -> int:
        cols = (
            "run_uid", "scenario_id", "scenario_name", "category", "mode", "run_date",
            "created_at", "duration_ms", "elapsed_ms", "score", "accuracy", "kills",
            "rating", "rating_provisional", "is_pb", "routine_id", "benchmark_id",
            "daily_date", "summary_json", "segments_json", "settings_json", "tier",
        )
        placeholders = ",".join("?" for _ in cols)
        params = [row.get(c) for c in cols]
        # coerce booleans to int and None-safe fields
        for i, c in enumerate(cols):
            if c in ("rating_provisional", "is_pb"):
                params[i] = 1 if params[i] else 0
        cur = conn.execute(f"INSERT INTO runs({','.join(cols)}) VALUES({placeholders})", params)
        return int(cur.lastrowid)

    def get_run_by_uid(self, conn: sqlite3.Connection, run_uid: str) -> Optional[sqlite3.Row]:
        return conn.execute("SELECT * FROM runs WHERE run_uid=?", (run_uid,)).fetchone()

    def get_run(self, conn: sqlite3.Connection, run_id: int) -> Optional[sqlite3.Row]:
        return conn.execute("SELECT * FROM runs WHERE id=?", (int(run_id),)).fetchone()

    def all_runs(self, conn: sqlite3.Connection) -> List[sqlite3.Row]:
        return conn.execute("SELECT * FROM runs ORDER BY id ASC").fetchall()

    def analytics_runs(self, conn: sqlite3.Connection) -> List[Dict[str, Any]]:
        """Lightweight rows for skills/achievements/coach (no segments blob).

        Summary metrics are extracted in SQLite instead of JSON-decoding every
        summary_json; segments are never read here (consistency uses the
        per-run CV cache / segments_for_ids on demand).
        """
        sql = (
            "SELECT id, scenario_id, mode, run_date, created_at, duration_ms, elapsed_ms, "
            "score, accuracy, kills, rating, rating_provisional, is_pb, "
            "COALESCE(CAST(json_extract(summary_json, '$.shots') AS REAL), 0) AS shots, "
            "COALESCE(CAST(json_extract(summary_json, '$.headshots') AS REAL), 0) AS headshots, "
            "COALESCE(CAST(json_extract(summary_json, '$.best_reaction_ms') AS REAL), 0) AS best_reaction_ms "
            "FROM runs ORDER BY id ASC"
        )
        try:
            return [dict(r) for r in conn.execute(sql).fetchall()]
        except sqlite3.OperationalError:
            # Older SQLite without JSON1: decode summaries in Python.
            rows = conn.execute(
                "SELECT id, scenario_id, mode, run_date, created_at, duration_ms, elapsed_ms, "
                "score, accuracy, kills, rating, rating_provisional, is_pb, summary_json "
                "FROM runs ORDER BY id ASC"
            ).fetchall()
            out = []
            for r in rows:
                d = dict(r)
                raw = d.pop("summary_json", "{}")
                parsed = json_loads(raw, {})
                if isinstance(parsed, dict):
                    d["shots"] = parsed.get("shots", 0) or 0
                    d["headshots"] = parsed.get("headshots", 0) or 0
                    d["best_reaction_ms"] = parsed.get("best_reaction_ms", 0) or 0
                out.append(d)
            return out

    def segments_for_ids(self, conn: sqlite3.Connection, ids: List[int]) -> Dict[int, List[Any]]:
        """Parsed segments for the given run ids (on-demand consistency fallback)."""
        if not ids:
            return {}
        clean_ids = sorted({int(i) for i in ids})
        placeholders = ",".join("?" for _ in clean_ids)
        rows = conn.execute(
            f"SELECT id, segments_json FROM runs WHERE id IN ({placeholders})", clean_ids
        ).fetchall()
        out: Dict[int, List[Any]] = {}
        for r in rows:
            segs = json_loads(r["segments_json"], [])
            if isinstance(segs, list):
                out[int(r["id"])] = segs
        return out

    def recent_segments(self, conn: sqlite3.Connection, limit: int = 10) -> Dict[int, List[Any]]:
        """Parsed segments for the most recent runs that have >=2 segments."""
        sql = (
            "SELECT id, segments_json FROM runs "
            "WHERE json_valid(segments_json) AND json_array_length(segments_json) >= 2 "
            "ORDER BY id DESC LIMIT ?"
        )
        try:
            rows = conn.execute(sql, (int(limit),)).fetchall()
        except sqlite3.OperationalError:
            rows = conn.execute(
                "SELECT id, segments_json FROM runs WHERE segments_json <> '[]' "
                "ORDER BY id DESC LIMIT ?", (int(limit),)
            ).fetchall()
        out: Dict[int, List[Any]] = {}
        for r in rows:
            segs = json_loads(r["segments_json"], [])
            if isinstance(segs, list):
                out[int(r["id"])] = segs
        return out

    def list_runs(
        self,
        conn: sqlite3.Connection,
        limit: int = 50,
        offset: int = 0,
        scenario_id: Optional[str] = None,
        category: Optional[str] = None,
        mode: Optional[str] = None,
        since_date: Optional[str] = None,
    ) -> Tuple[List[sqlite3.Row], int]:
        where = []
        params: List[Any] = []
        if scenario_id:
            where.append("scenario_id=?")
            params.append(scenario_id)
        if category:
            where.append("category=?")
            params.append(category)
        if mode:
            where.append("mode=?")
            params.append(mode)
        if since_date:
            where.append("run_date>=?")
            params.append(since_date)
        clause = (" WHERE " + " AND ".join(where)) if where else ""
        total = conn.execute(f"SELECT COUNT(*) AS n FROM runs{clause}", params).fetchone()["n"]
        rows = conn.execute(
            f"SELECT * FROM runs{clause} ORDER BY id DESC LIMIT ? OFFSET ?",
            [*params, int(limit), int(offset)],
        ).fetchall()
        return rows, int(total)

    def update_run(self, conn: sqlite3.Connection, run_id: int, **fields: Any) -> None:
        allowed = {"is_pb", "tier", "rating", "rating_provisional", "summary_json"}
        sets = []
        params: List[Any] = []
        for k, v in fields.items():
            if k not in allowed:
                raise StoreError(f"cannot update runs.{k}")
            if k in ("is_pb", "rating_provisional"):
                v = 1 if v else 0
            sets.append(f"{k}=?")
            params.append(v)
        if not sets:
            return
        params.append(int(run_id))
        conn.execute(f"UPDATE runs SET {','.join(sets)} WHERE id=?", params)

    # -- custom scenarios ----------------------------------------------------
    def list_custom(self, conn: Optional[sqlite3.Connection] = None) -> List[sqlite3.Row]:
        sql = "SELECT * FROM custom_scenarios ORDER BY created_at ASC, id ASC"
        if conn is not None:
            return conn.execute(sql).fetchall()
        with self.connection() as c:
            return c.execute(sql).fetchall()

    def get_custom(self, custom_id: str, conn: Optional[sqlite3.Connection] = None) -> Optional[sqlite3.Row]:
        sql = "SELECT * FROM custom_scenarios WHERE id=?"
        if conn is not None:
            return conn.execute(sql, (custom_id,)).fetchone()
        with self.connection() as c:
            return c.execute(sql, (custom_id,)).fetchone()

    def count_custom(self, conn: Optional[sqlite3.Connection] = None) -> int:
        sql = "SELECT COUNT(*) AS n FROM custom_scenarios"
        if conn is not None:
            return int(conn.execute(sql).fetchone()["n"])
        with self.connection() as c:
            return int(c.execute(sql).fetchone()["n"])

    def insert_custom(self, conn: sqlite3.Connection, cid: str, name: str, base_id: str,
                      data_json: str, created_at: str, updated_at: str) -> None:
        conn.execute(
            "INSERT INTO custom_scenarios(id, name, base_id, data_json, created_at, updated_at) VALUES(?,?,?,?,?,?)",
            (cid, name, base_id, data_json, created_at, updated_at),
        )

    def update_custom(self, conn: sqlite3.Connection, cid: str, name: str, base_id: str,
                      data_json: str, updated_at: str) -> None:
        conn.execute(
            "UPDATE custom_scenarios SET name=?, base_id=?, data_json=?, updated_at=? WHERE id=?",
            (name, base_id, data_json, updated_at, cid),
        )

    def delete_custom(self, conn: sqlite3.Connection, cid: str) -> bool:
        cur = conn.execute("DELETE FROM custom_scenarios WHERE id=?", (cid,))
        return cur.rowcount > 0

    # -- routines ------------------------------------------------------------
    def list_routines(self, conn: Optional[sqlite3.Connection] = None) -> List[sqlite3.Row]:
        sql = "SELECT * FROM routines ORDER BY builtin DESC, created_at ASC, id ASC"
        if conn is not None:
            return conn.execute(sql).fetchall()
        with self.connection() as c:
            return c.execute(sql).fetchall()

    def get_routine(self, routine_id: str, conn: Optional[sqlite3.Connection] = None) -> Optional[sqlite3.Row]:
        sql = "SELECT * FROM routines WHERE id=?"
        if conn is not None:
            return conn.execute(sql, (routine_id,)).fetchone()
        with self.connection() as c:
            return c.execute(sql, (routine_id,)).fetchone()

    def count_custom_routines(self, conn: Optional[sqlite3.Connection] = None) -> int:
        sql = "SELECT COUNT(*) AS n FROM routines WHERE builtin=0"
        if conn is not None:
            return int(conn.execute(sql).fetchone()["n"])
        with self.connection() as c:
            return int(c.execute(sql).fetchone()["n"])

    def insert_routine(self, conn: sqlite3.Connection, rid: str, name: str, description: str,
                       items_json: str, created_at: str, updated_at: str) -> None:
        conn.execute(
            "INSERT INTO routines(id, name, description, items_json, builtin, created_at, updated_at) "
            "VALUES(?,?,?,?,0,?,?)",
            (rid, name, description, items_json, created_at, updated_at),
        )

    def update_routine(self, conn: sqlite3.Connection, rid: str, name: str, description: str,
                       items_json: str, updated_at: str) -> None:
        conn.execute(
            "UPDATE routines SET name=?, description=?, items_json=?, updated_at=? WHERE id=? AND builtin=0",
            (name, description, items_json, updated_at, rid),
        )

    def delete_routine(self, conn: sqlite3.Connection, rid: str) -> bool:
        cur = conn.execute("DELETE FROM routines WHERE id=? AND builtin=0", (rid,))
        return cur.rowcount > 0

    # -- benchmarks ----------------------------------------------------------
    def get_active_benchmark(self, conn: Optional[sqlite3.Connection] = None) -> Optional[sqlite3.Row]:
        sql = "SELECT * FROM benchmarks WHERE status='active' ORDER BY id DESC LIMIT 1"
        if conn is not None:
            return conn.execute(sql).fetchone()
        with self.connection() as c:
            return c.execute(sql).fetchone()

    def get_benchmark(self, bench_id: int, conn: Optional[sqlite3.Connection] = None) -> Optional[sqlite3.Row]:
        sql = "SELECT * FROM benchmarks WHERE id=?"
        if conn is not None:
            return conn.execute(sql, (int(bench_id),)).fetchone()
        with self.connection() as c:
            return c.execute(sql, (int(bench_id),)).fetchone()

    def create_benchmark(self, conn: sqlite3.Connection, started_at: str, scenario_ids: List[str]) -> int:
        cur = conn.execute(
            "INSERT INTO benchmarks(started_at, status, scenario_ids_json, results_json) VALUES(?,?,?,?)",
            (started_at, "active", json_dumps(scenario_ids), "[]"),
        )
        return int(cur.lastrowid)

    def update_benchmark(self, conn: sqlite3.Connection, bench_id: int, **fields: Any) -> None:
        allowed = {"completed_at", "status", "results_json", "score", "tier", "tier_index",
                   "pillars_json", "task_scores_json"}
        sets, params = [], []
        for k, v in fields.items():
            if k not in allowed:
                raise StoreError(f"cannot update benchmarks.{k}")
            sets.append(f"{k}=?")
            params.append(v)
        if not sets:
            return
        params.append(int(bench_id))
        conn.execute(f"UPDATE benchmarks SET {','.join(sets)} WHERE id=?", params)

    def list_completed_benchmarks(self, conn: Optional[sqlite3.Connection] = None, limit: int = 10) -> List[sqlite3.Row]:
        sql = "SELECT * FROM benchmarks WHERE status='completed' ORDER BY id DESC LIMIT ?"
        if conn is not None:
            return conn.execute(sql, (int(limit),)).fetchall()
        with self.connection() as c:
            return c.execute(sql, (int(limit),)).fetchall()

    def all_benchmarks(self, conn: Optional[sqlite3.Connection] = None) -> List[sqlite3.Row]:
        sql = "SELECT * FROM benchmarks ORDER BY id ASC"
        if conn is not None:
            return conn.execute(sql).fetchall()
        with self.connection() as c:
            return c.execute(sql).fetchall()

    def completed_benchmark_outcomes(self, conn: sqlite3.Connection, limit: int = 25) -> List[sqlite3.Row]:
        """Only the fields needed by the 'Tier Up' achievement check."""
        return conn.execute(
            "SELECT status, tier_index, score FROM benchmarks WHERE status='completed' "
            "ORDER BY id DESC LIMIT ?", (int(limit),)
        ).fetchall()

    def abandon_active_benchmark(self, conn: sqlite3.Connection) -> bool:
        row = self.get_active_benchmark(conn)
        if row is None:
            return False
        conn.execute("UPDATE benchmarks SET status='abandoned', completed_at=? WHERE id=?",
                     (utc_now_iso(), int(row["id"])))
        return True

    # -- daily / achievements ------------------------------------------------
    def get_daily(self, date_str: str, conn: Optional[sqlite3.Connection] = None) -> Optional[sqlite3.Row]:
        sql = "SELECT * FROM daily WHERE date=?"
        if conn is not None:
            return conn.execute(sql, (date_str,)).fetchone()
        with self.connection() as c:
            return c.execute(sql, (date_str,)).fetchone()

    def all_daily(self, conn: Optional[sqlite3.Connection] = None) -> List[sqlite3.Row]:
        sql = "SELECT * FROM daily ORDER BY date ASC"
        if conn is not None:
            return conn.execute(sql).fetchall()
        with self.connection() as c:
            return c.execute(sql).fetchall()

    def upsert_daily(self, conn: sqlite3.Connection, date_str: str, scenario_id: str, seed: int,
                     score: float, run_id: int) -> None:
        row = conn.execute("SELECT * FROM daily WHERE date=?", (date_str,)).fetchone()
        now = utc_now_iso()
        if row is None:
            conn.execute(
                "INSERT INTO daily(date, scenario_id, seed, best_score, best_run_id, completed_at) VALUES(?,?,?,?,?,?)",
                (date_str, scenario_id, int(seed), float(score), int(run_id), now),
            )
        else:
            best = row["best_score"]
            if best is None or float(score) > float(best):
                conn.execute(
                    "UPDATE daily SET best_score=?, best_run_id=?, completed_at=?, scenario_id=?, seed=? WHERE date=?",
                    (float(score), int(run_id), now, scenario_id, int(seed), date_str),
                )
            else:
                conn.execute(
                    "UPDATE daily SET completed_at=COALESCE(completed_at, ?) WHERE date=?",
                    (now, date_str),
                )

    def unlocked_achievements(self, conn: Optional[sqlite3.Connection] = None) -> Dict[str, str]:
        sql = "SELECT id, unlocked_at FROM achievements ORDER BY unlocked_at ASC, id ASC"
        if conn is not None:
            rows = conn.execute(sql).fetchall()
        else:
            with self.connection() as c:
                rows = c.execute(sql).fetchall()
        return {r["id"]: r["unlocked_at"] for r in rows}

    def unlock_achievement(self, conn: sqlite3.Connection, achievement_id: str, unlocked_at: str) -> bool:
        cur = conn.execute(
            "INSERT OR IGNORE INTO achievements(id, unlocked_at) VALUES(?,?)",
            (achievement_id, unlocked_at),
        )
        return cur.rowcount > 0


_CACHE: Dict[str, Store] = {}
_CACHE_LOCK = threading.Lock()


def get_store() -> Store:
    """Return the process-wide Store for the currently resolved data dir.

    The data dir is resolved on every call (so tests that swap HERMES_HOME /
    KOVAX_DATA_DIR in one process get isolated DBs) and a Store instance is
    cached per resolved path.
    """
    data_dir = resolve_data_dir()
    key = str(data_dir)
    with _CACHE_LOCK:
        existing = _CACHE.get(key)
        if existing is not None:
            return existing
        store = Store(data_dir)
        _CACHE[key] = store
        return store


def reset_store_cache() -> None:
    """Test helper: drop cached Store instances."""
    with _CACHE_LOCK:
        _CACHE.clear()
