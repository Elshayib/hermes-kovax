"""KovaX analytics — pure functions for ratings, pillars, tiers, daily, coach,
achievements, insights and custom share codes.

No Hermes imports and no database access here: every function takes plain
dicts/lists so the rules can be unit-tested in isolation.  The service layer
(kovax_core.py) loads this file by path and registers it as
``hermes_kovax_analytics`` so the REST API, agent tools and tests all share
one implementation.
"""

from __future__ import annotations

import base64
import hashlib
import json
import math
import re
import zlib
from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

VERSION = "1.0.0"
SCHEMA_VERSION = 1

PILLAR_KEYS: Tuple[str, ...] = (
    "flicking", "clicking", "tracking", "switching",
    "precision", "reaction", "speed", "consistency",
)
PERF_PILLARS: Tuple[str, ...] = PILLAR_KEYS[:7]
CATEGORIES: Tuple[str, ...] = (
    "clicking", "flicking", "tracking", "switching",
    "precision", "reaction", "speed", "perception",
)
KINDS: Tuple[str, ...] = (
    "static", "flick", "popcorn", "switch", "track_smooth",
    "track_reactive", "strafe_track", "reflex", "perception",
)
MODES: Tuple[str, ...] = ("free", "daily", "benchmark", "routine")
TRACKING_KINDS = frozenset({"track_smooth", "track_reactive", "strafe_track"})
LOOK_KINDS = frozenset({"flick", "switch", "track_smooth", "track_reactive", "strafe_track"})
SHAPES = ("orb", "diamond", "dummy")

# Benchmark tiers (original): name, threshold.  Tier = highest threshold <= score.
BENCHMARK_TIERS: Tuple[Tuple[str, float], ...] = (
    ("Dormant", 0.0),
    ("Spark", 12.0),
    ("Ember", 24.0),
    ("Flare", 36.0),
    ("Pulse", 48.0),
    ("Vector", 60.0),
    ("Nova", 71.0),
    ("Zenith", 81.0),
    ("Singularity", 90.0),
)

# Normalised rating anchors relative to scenario par_rate: (rate/par, rating).
RATING_ANCHORS: Tuple[Tuple[float, float], ...] = (
    (0.0, 0.0),
    (0.35, 18.0),
    (0.55, 38.0),
    (0.75, 58.0),
    (0.95, 76.0),
    (1.15, 89.0),
    (1.35, 96.0),
    (1.60, 100.0),
)

# Achievement catalogue — stable order, 18 entries.
ACHIEVEMENTS: Tuple[Tuple[str, str, str], ...] = (
    ("first_contact", "First Contact", "Complete your first run in KovaX."),
    ("warm_engine", "Warm Engine", "Complete 5 runs."),
    ("century", "Century", "Reach 100 total kills."),
    ("sharpshooter", "Sharpshooter", "Finish a run with 80%+ accuracy on 40+ shots."),
    ("flawless", "Flawless", "Finish a run with 100% accuracy on 30+ shots."),
    ("head_hunter", "Head Hunter", "Land 25 headshots."),
    ("reactor", "Reactor", "Score a sub-220 ms reaction time."),
    ("ice_veins", "Ice Veins", "Hold 90%+ tracking accuracy for a 60 s run."),
    ("switchboard", "Switchboard", "Reach 100 kills on switching scenarios."),
    ("micro_surgeon", "Micro Surgeon", "Score 70%+ accuracy on a precision scenario."),
    ("marathon", "Marathon", "Train for 20 minutes in a single day."),
    ("three_day_spark", "Three-Day Spark", "Complete Daily Spark 3 days in a row."),
    ("seven_day_spark", "Seven-Day Spark", "Complete Daily Spark 7 days in a row."),
    ("week_warrior", "Week Warrior", "Train 150 minutes within one week."),
    ("personal_best_5", "Personal Best ×5", "Set 5 personal bests."),
    ("all_rounder", "All-Rounder", "Play a scenario in every category."),
    ("tier_up", "Tier Up", "Finish a benchmark above Dormant."),
    ("daily_devotee", "Daily Devotee", "Complete 5 Daily Sparks."),
)
ACHIEVEMENT_IDS = tuple(a[0] for a in ACHIEVEMENTS)
ACHIEVEMENT_MAP = {a[0]: {"id": a[0], "name": a[1], "description": a[2]} for a in ACHIEVEMENTS}

SHARE_PREFIX = "KVX1-"
SHARE_MAX_LEN = 8192
SHARE_MAX_INNER = 32 * 1024

_ROUTINE_DURATIONS = frozenset({15, 30, 45, 60, 90, 120})


# ---------------------------------------------------------------------------
# small numeric helpers
# ---------------------------------------------------------------------------

def clamp(value: float, lo: float, hi: float) -> float:
    return lo if value < lo else hi if value > hi else value


def is_finite_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def round2(value: float) -> float:
    return round(float(value) + 0.0, 2)


def effective_duration_ms(duration_ms: Any, elapsed_ms: Any = 0) -> float:
    """Duration used for rate calculations: requested duration, or elapsed for endless."""
    try:
        d = float(duration_ms or 0)
    except (TypeError, ValueError):
        d = 0.0
    if d > 0:
        return d
    try:
        e = float(elapsed_ms or 0)
    except (TypeError, ValueError):
        e = 0.0
    return e


def is_provisional_run(duration_ms: Any, elapsed_ms: Any = 0) -> bool:
    """Short runs (<20 s) are provisional and excluded from top-run aggregation."""
    return effective_duration_ms(duration_ms, elapsed_ms) < 20000.0


def score_rate(score: Any, duration_ms: Any, elapsed_ms: Any = 0) -> float:
    eff = max(1.0, effective_duration_ms(duration_ms, elapsed_ms))
    try:
        s = float(score or 0)
    except (TypeError, ValueError):
        s = 0.0
    return s * 60000.0 / eff


# ---------------------------------------------------------------------------
# ratings and tiers
# ---------------------------------------------------------------------------

def rating_from_rate(rate: float, par_rate: float) -> float:
    """Normalised rating 0..100 from a per-minute score rate vs scenario par."""
    try:
        par = float(par_rate)
    except (TypeError, ValueError):
        par = 0.0
    if par <= 0:
        return 0.0
    ratio = max(0.0, float(rate) / par)
    if ratio >= RATING_ANCHORS[-1][0]:
        return 100.0
    for i in range(len(RATING_ANCHORS) - 1):
        r0, v0 = RATING_ANCHORS[i]
        r1, v1 = RATING_ANCHORS[i + 1]
        if r0 <= ratio <= r1:
            if r1 == r0:
                return v1
            return v0 + (v1 - v0) * (ratio - r0) / (r1 - r0)
    return 0.0


def rating_from_score(score: Any, duration_ms: Any, par_rate: Any, elapsed_ms: Any = 0) -> float:
    """Normalised scenario rating 0..100 for a run."""
    rate = score_rate(score, duration_ms, elapsed_ms)
    return round2(rating_from_rate(rate, par_rate))


def tier_for_score(score: Any) -> Tuple[str, int]:
    """Return (tier name, tier index) — highest tier threshold <= score."""
    try:
        s = float(score or 0)
    except (TypeError, ValueError):
        s = 0.0
    name, idx = BENCHMARK_TIERS[0][0], 0
    for i, (tname, threshold) in enumerate(BENCHMARK_TIERS):
        if s >= threshold:
            name, idx = tname, i
    return name, idx


def next_tier_for_score(score: Any) -> Tuple[Optional[str], Optional[float]]:
    try:
        s = float(score or 0)
    except (TypeError, ValueError):
        s = 0.0
    for tname, threshold in BENCHMARK_TIERS:
        if threshold > s:
            return tname, threshold
    return None, None


def benchmark_tier_progress(score: Any) -> float:
    """Progress 0..1 from the current tier toward the next tier threshold."""
    try:
        s = float(score or 0)
    except (TypeError, ValueError):
        s = 0.0
    tname, idx = tier_for_score(s)
    cur = BENCHMARK_TIERS[idx][1]
    nxt_name, nxt_at = next_tier_for_score(s)
    if nxt_at is None:
        return 1.0
    span = nxt_at - cur
    if span <= 0:
        return 1.0
    return round2(clamp((s - cur) / span, 0.0, 1.0))


def benchmark_score_from_ratings(ratings: Sequence[float]) -> float:
    if not ratings:
        return 0.0
    return round2(sum(float(r) for r in ratings) / len(ratings))


def benchmark_result_fields(score: float) -> Dict[str, Any]:
    tier, tier_index = tier_for_score(score)
    next_tier, next_at = next_tier_for_score(score)
    return {
        "score": round2(score),
        "tier": tier,
        "tier_index": tier_index,
        "next_tier": next_tier,
        "next_at": next_at,
    }


# ---------------------------------------------------------------------------
# daily spark (deterministic by local date)
# ---------------------------------------------------------------------------

def daily_seed(date_str: str) -> int:
    digest = hashlib.sha256(("kovax-seed:" + str(date_str)).encode("utf-8")).digest()
    return int.from_bytes(digest[:4], "big")


def daily_scenario_for_date(date_str: str, scenario_ids: Sequence[str]) -> str:
    ids = list(scenario_ids)
    if not ids:
        raise ValueError("no scenarios available for Daily Spark")
    digest = hashlib.sha256(("kovax-daily:" + str(date_str)).encode("utf-8")).digest()
    idx = int.from_bytes(digest[:8], "big") % len(ids)
    return ids[idx]


# ---------------------------------------------------------------------------
# pillar / skills computation
# ---------------------------------------------------------------------------

def _parse_date(value: Any) -> Optional[date]:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        try:
            return date.fromisoformat(value[:10])
        except ValueError:
            return None
    return None


def _run_is_provisional(run: Dict[str, Any]) -> bool:
    if "rating_provisional" in run and run.get("rating_provisional") is not None:
        return bool(run.get("rating_provisional"))
    return is_provisional_run(run.get("duration_ms"), run.get("elapsed_ms"))


def _run_rating(run: Dict[str, Any]) -> float:
    try:
        return float(run.get("rating") or 0)
    except (TypeError, ValueError):
        return 0.0


def compute_pillars(
    scenario_defs: Dict[str, Dict[str, Any]],
    runs: Iterable[Dict[str, Any]],
    today: Optional[date] = None,
    window_days: int = 60,
) -> Dict[str, float]:
    """Eight pillar scores (including consistency via compute_skills).

    Performance pillars: each scenario that weights a pillar contributes its
    best-3-rating average over the last ``window_days`` (non-provisional runs
    preferred; fall back to the all-time best single rating when no run exists
    in the window). Weights come from ``scenario.pillars``.
    """
    today = today or date.today()
    cutoff = today - timedelta(days=window_days)
    runs_list = list(runs)
    by_scenario: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for r in runs_list:
        by_scenario[str(r.get("scenario_id"))].append(r)

    scenario_best: Dict[str, Optional[float]] = {}
    for sid, sdef in scenario_defs.items():
        s_runs = by_scenario.get(sid) or []
        if not s_runs:
            continue
        window = []
        for r in s_runs:
            rd = _parse_date(r.get("run_date") or r.get("created_at"))
            if rd is None or rd >= cutoff:
                window.append(r)
        good = [r for r in window if not _run_is_provisional(r)]
        if good:
            ratings = sorted((_run_rating(r) for r in good), reverse=True)[:3]
            scenario_best[sid] = sum(ratings) / len(ratings)
        elif window:
            # only provisional data in the window: do not drop it entirely
            scenario_best[sid] = max(_run_rating(r) for r in window)
        else:
            # fallback: all-time best single rating
            scenario_best[sid] = max(_run_rating(r) for r in s_runs)

    pillars: Dict[str, float] = {p: 0.0 for p in PERF_PILLARS}
    for p in PERF_PILLARS:
        num = 0.0
        den = 0.0
        for sid, sdef in scenario_defs.items():
            best = scenario_best.get(sid)
            if best is None:
                continue
            weights = sdef.get("pillars") or {}
            try:
                w = float(weights.get(p) or 0)
            except (TypeError, ValueError):
                w = 0.0
            if w <= 0:
                continue
            num += best * w
            den += w
        pillars[p] = round2(num / den) if den > 0 else 0.0
    return pillars


def segment_cv(segments: Any) -> Optional[float]:
    """Coefficient of variation of per-second segment scores (None if too short)."""
    if not isinstance(segments, list) or len(segments) < 2:
        return None
    scores: List[float] = []
    for seg in segments:
        if isinstance(seg, dict):
            try:
                s = float(seg.get("score") or 0)
            except (TypeError, ValueError):
                s = 0.0
            scores.append(max(0.0, s))
        else:
            scores.append(0.0)
    if len(scores) < 2:
        return None
    mean = sum(scores) / len(scores)
    if mean <= 1e-9:
        return 1.0
    var = sum((x - mean) ** 2 for x in scores) / len(scores)
    return math.sqrt(var) / mean


def compute_consistency(runs: Sequence[Dict[str, Any]]) -> Tuple[float, bool]:
    """Consistency = 100 - min(100, 100 * mean segment-score CV) over the last 10 runs.

    CV is weighted by run elapsed duration.  Fewer than 3 runs with usable
    segments returns 0 and marks consistency provisional (matches the skills
    contract: consistency is 0 until at least 3 runs).

    Runs may carry a precomputed ``consistency_cv`` (None = unusable segments);
    otherwise the CV is derived from ``segments`` / ``segments_json``.
    """
    recent = []
    for r in sorted(runs, key=lambda x: (x.get("id") or 0), reverse=True):
        if "consistency_cv" in r:
            raw_cv = r.get("consistency_cv")
            if raw_cv is None:
                continue
            try:
                cv = float(raw_cv)
            except (TypeError, ValueError):
                continue
        else:
            segs = r.get("segments")
            if segs is None and "segments_json" in r:
                try:
                    segs = json.loads(r.get("segments_json") or "[]")
                except (TypeError, ValueError):
                    segs = []
            cv = segment_cv(segs)
            if cv is None:
                continue
        try:
            weight = max(1.0, float(r.get("elapsed_ms") or r.get("duration_ms") or 1))
        except (TypeError, ValueError):
            weight = 1.0
        recent.append((cv, weight))
        if len(recent) >= 10:
            break
    if len(recent) < 3:
        return 0.0, True
    total_w = sum(w for _, w in recent)
    avg_cv = sum(cv * w for cv, w in recent) / max(1e-9, total_w)
    score = 100.0 - min(100.0, 100.0 * avg_cv)
    if score < 0:
        score = 0.0
    if score > 100:
        score = 100.0
    return round2(score), False


def compute_skills(
    scenario_defs: Dict[str, Dict[str, Any]],
    runs: Iterable[Dict[str, Any]],
    today: Optional[date] = None,
) -> Dict[str, Any]:
    """Return the Skills shape: {scores:{8 keys}, overall, provisional, runs_counted}."""
    runs_list = list(runs)
    pillars = compute_pillars(scenario_defs, runs_list, today=today)
    consistency, _cons_prov = compute_consistency(runs_list)
    scores = {p: pillars[p] for p in PERF_PILLARS}
    scores["consistency"] = consistency
    overall = round2(sum(scores[p] for p in PILLAR_KEYS) / len(PILLAR_KEYS))
    return {
        "scores": scores,
        "overall": overall,
        "provisional": len(runs_list) < 3,
        "runs_counted": len(runs_list),
    }


def previous_best_rating(
    runs: Sequence[Dict[str, Any]],
    scenario_id: str,
    exclude_run_id: Optional[int],
    today: Optional[date],
    window_days: int = 60,
) -> Optional[float]:
    """Best prior rating for a scenario in the last window (non-provisional preferred)."""
    today = today or date.today()
    cutoff = today - timedelta(days=window_days)
    cands = []
    for r in runs:
        if str(r.get("scenario_id")) != scenario_id:
            continue
        if exclude_run_id is not None and r.get("id") == exclude_run_id:
            continue
        rd = _parse_date(r.get("run_date") or r.get("created_at"))
        if rd is not None and rd < cutoff:
            continue
        cands.append(r)
    if not cands:
        return None
    good = [r for r in cands if not _run_is_provisional(r)]
    use = good or cands
    return max(_run_rating(r) for r in use)


# ---------------------------------------------------------------------------
# achievements
# ---------------------------------------------------------------------------

def max_daily_streak(daily_dates: Iterable[str]) -> int:
    dates = sorted({d for d in (_parse_date(x) for x in daily_dates) if d is not None})
    if not dates:
        return 0
    best = 1
    cur = 1
    for i in range(1, len(dates)):
        if (dates[i] - dates[i - 1]).days == 1:
            cur += 1
            best = max(best, cur)
        else:
            cur = 1
    return best


def evaluate_achievements(
    runs: Sequence[Dict[str, Any]],
    scenario_defs: Dict[str, Dict[str, Any]],
    daily_dates: Iterable[str],
    benchmark_results: Sequence[Dict[str, Any]],
    today: Optional[date] = None,
) -> List[str]:
    """Return IDs of all achievements whose criteria currently hold.

    The caller diffs against already-unlocked achievements in the DB.
    """
    today = today or date.today()
    daily_dates = list(daily_dates)
    earned: List[str] = []

    total_runs = len(runs)
    if total_runs >= 1:
        earned.append("first_contact")
    if total_runs >= 5:
        earned.append("warm_engine")

    total_kills = 0
    total_headshots = 0
    total_elapsed_day: Dict[str, float] = defaultdict(float)
    total_elapsed_week: List[Tuple[date, float]] = []
    categories_played = set()
    switch_kills = 0
    tier_up = False
    for br in benchmark_results:
        if br.get("status") in ("completed", None) and (br.get("tier_index") or 0) >= 1:
            tier_up = True
            break
    if not tier_up:
        for br in benchmark_results:
            try:
                if float(br.get("score") or 0) >= BENCHMARK_TIERS[1][1]:
                    tier_up = True
                    break
            except (TypeError, ValueError):
                pass

    for r in runs:
        sid = str(r.get("scenario_id"))
        sdef = scenario_defs.get(sid) or {}
        kind = sdef.get("kind") or r.get("kind") or ""
        category = sdef.get("category") or r.get("category") or ""
        if category:
            categories_played.add(category)
        try:
            kills = float(r.get("kills") or 0)
            accuracy = float(r.get("accuracy") or 0)
            elapsed = float(r.get("elapsed_ms") or 0)
        except (TypeError, ValueError):
            kills, accuracy, elapsed = 0, 0, 0
        total_kills += kills
        if kind == "switch":
            switch_kills += kills
        summary = r.get("summary")
        if summary is None and isinstance(r.get("summary_json"), str):
            try:
                summary = json.loads(r.get("summary_json") or "{}")
            except (TypeError, ValueError):
                summary = {}
        summary = summary if isinstance(summary, dict) else {}
        try:
            shots = float(summary.get("shots") or r.get("shots") or 0)
        except (TypeError, ValueError):
            shots = 0
        try:
            hs = float(summary.get("headshots") or r.get("headshots") or 0)
        except (TypeError, ValueError):
            hs = 0
        total_headshots += hs
        if accuracy >= 80 and shots >= 40:
            earned.append("sharpshooter")
        if accuracy >= 99.9 and shots >= 30:
            earned.append("flawless")
        try:
            best_rt = float(summary.get("best_reaction_ms") or r.get("best_reaction_ms") or 0)
        except (TypeError, ValueError):
            best_rt = 0
        if 0 < best_rt <= 220:
            earned.append("reactor")
        if kind in TRACKING_KINDS and accuracy >= 90 and elapsed >= 60000:
            earned.append("ice_veins")
        if category == "precision" and accuracy >= 70:
            earned.append("micro_surgeon")
        rd = _parse_date(r.get("run_date") or r.get("created_at"))
        if rd is not None:
            total_elapsed_day[rd.isoformat()] += elapsed
            total_elapsed_week.append((rd, elapsed))
        if r.get("is_pb"):
            earned.append("personal_best_5")

    if total_kills >= 100:
        earned.append("century")
    if total_headshots >= 25:
        earned.append("head_hunter")
    if switch_kills >= 100:
        earned.append("switchboard")

    if any(ms >= 20 * 60 * 1000 for ms in total_elapsed_day.values()):
        earned.append("marathon")

    # Rolling 7-day window check for Week Warrior (150 min = 9,000,000 ms).
    if total_elapsed_week:
        week_sum: Dict[date, float] = defaultdict(float)
        for rd, ms in total_elapsed_week:
            week_sum[rd] += ms
        days_sorted = sorted(week_sum)
        for end_day in days_sorted:
            start_day = end_day - timedelta(days=6)
            total = sum(ms for d, ms in week_sum.items() if start_day <= d <= end_day)
            if total >= 150 * 60 * 1000:
                earned.append("week_warrior")
                break

    streak = max_daily_streak(daily_dates)
    if streak >= 3:
        earned.append("three_day_spark")
    if streak >= 7:
        earned.append("seven_day_spark")
    if len(set(daily_dates)) >= 5:
        earned.append("daily_devotee")
    if len(categories_played) >= len(CATEGORIES):
        earned.append("all_rounder")
    if tier_up:
        earned.append("tier_up")
    pb_count = sum(1 for r in runs if r.get("is_pb"))
    if pb_count >= 5:
        earned.append("personal_best_5")

    ordered = [aid for aid in ACHIEVEMENT_IDS if aid in set(earned)]
    return ordered


# ---------------------------------------------------------------------------
# coach recommendations, insights, PB helpers
# ---------------------------------------------------------------------------

def _last_played(runs: Sequence[Dict[str, Any]]) -> Dict[str, date]:
    out: Dict[str, date] = {}
    for r in runs:
        sid = str(r.get("scenario_id"))
        rd = _parse_date(r.get("run_date") or r.get("created_at"))
        if rd is None:
            continue
        if sid not in out or rd > out[sid]:
            out[sid] = rd
    return out


def _stale(last: Optional[date], today: date, days: int = 3) -> bool:
    return last is None or (today - last).days >= days


def _best_rating_for(runs: Sequence[Dict[str, Any]], sid: str) -> Optional[float]:
    vals = [_run_rating(r) for r in runs if str(r.get("scenario_id")) == sid]
    return max(vals) if vals else None


def _split_durations(minutes: int) -> Tuple[int, int, int]:
    total = max(300, int(minutes) * 60)
    warm = int(round(total * 0.20 / 15.0)) * 15
    warm = max(30, min(warm, total - 60))
    cool = int(round(total * 0.20 / 15.0)) * 15
    cool = max(30, min(cool, total - warm - 30))
    focus = max(30, total - warm - cool)
    return warm, focus, cool


def build_recommendations(
    scenario_defs: Dict[str, Dict[str, Any]],
    builtin_order: Sequence[str],
    runs: Sequence[Dict[str, Any]],
    skills: Dict[str, Any],
    minutes: int = 15,
    focus: Optional[str] = None,
    today: Optional[date] = None,
) -> Dict[str, Any]:
    """Deterministic rule-based session plan: warmup -> focus -> cooldown."""
    today = today or date.today()
    runs_list = list(runs)
    minutes = int(clamp(int(minutes), 5, 120))
    scores = (skills.get("scores") or {})
    last = _last_played(runs_list)

    # Focus resolution
    focus_label = focus or None
    focus_pillar: Optional[str] = None
    focus_category: Optional[str] = None
    if focus in PERF_PILLARS:
        focus_pillar = focus
    elif focus == "consistency":
        # consistency is computed, not a scenario pillar; coach the weakest perform pillar
        focus_pillar = min(PERF_PILLARS, key=lambda p: (scores.get(p, 0), PERF_PILLARS.index(p)))
    elif focus in CATEGORIES:
        focus_category = focus
    else:
        focus_pillar = min(PERF_PILLARS, key=lambda p: (scores.get(p, 0), PERF_PILLARS.index(p)))
        focus_label = focus_pillar
    focus_label = focus_label or focus_pillar or focus_category or "clicking"

    builtin_ids = [sid for sid in builtin_order if sid in scenario_defs]
    all_ids = builtin_ids or list(scenario_defs.keys())
    order_idx = {sid: i for i, sid in enumerate(all_ids)}

    def candidates(pred) -> List[str]:
        return [sid for sid in all_ids if pred(scenario_defs[sid])]

    def pick(pool: Sequence[str], exclude: Sequence[str] = ()) -> Optional[str]:
        if not pool:
            return None
        filtered = [sid for sid in pool if sid not in exclude] or list(pool)
        # Prefer scenarios not played in 3+ days, then catalog order.
        filtered.sort(key=lambda sid: (0 if _stale(last.get(sid), today) else 1, order_idx.get(sid, 999)))
        return filtered[0]

    def pick_focus() -> Tuple[Optional[str], str]:
        if focus_category:
            pool = candidates(lambda d: d.get("category") == focus_category)
            reason_kind = f"category {focus_category}"
        else:
            p = focus_pillar or "clicking"
            pool = [sid for sid in all_ids
                    if float((scenario_defs[sid].get("pillars") or {}).get(p, 0) or 0) > 0]
            # strongest weights first, then stale preference, then order
            def fkey(sid: str):
                w = float((scenario_defs[sid].get("pillars") or {}).get(p, 0) or 0)
                return (0 if _stale(last.get(sid), today) else 1, -w, order_idx.get(sid, 999))
            pool = sorted(pool, key=fkey)
            reason_kind = f"pillar {p}"
        chosen = None
        stale_pool = [sid for sid in pool if _stale(last.get(sid), today)]
        if stale_pool:
            chosen = stale_pool[0] if not focus_category else pick(pool)
        else:
            chosen = pool[0] if pool else None
        if chosen is None:
            chosen = pick(all_ids)
        best = _best_rating_for(runs_list, chosen) if chosen else None
        if best is None:
            reason = f"Focus on your {reason_kind}: this scenario is weighted for it and you have no rating yet."
        elif _stale(last.get(chosen), today):
            reason = f"Focus on your {reason_kind}: weighted scenario not played in 3+ days (best rating {best:.0f})."
        else:
            reason = f"Focus on your {reason_kind}: highest-weighted scenario for it (best rating {best:.0f})."
        return chosen, reason

    warmup_pool = candidates(lambda d: d.get("category") == "clicking")
    cooldown_pool = candidates(lambda d: d.get("category") == "tracking")
    focus_sid, focus_reason = pick_focus()
    warmup_sid = pick(warmup_pool, exclude=[focus_sid] if focus_sid else [])
    cooldown_sid = pick(cooldown_pool, exclude=[x for x in (focus_sid, warmup_sid) if x])
    if warmup_sid is None:
        warmup_sid = pick(all_ids, exclude=[focus_sid] if focus_sid else [])
    if cooldown_sid is None:
        cooldown_sid = pick(all_ids, exclude=[x for x in (focus_sid, warmup_sid) if x])
    if focus_sid is None:
        focus_sid = pick(all_ids)

    warm_s, focus_s, cool_s = _split_durations(minutes)
    items: List[Dict[str, Any]] = []

    def add_item(sid: Optional[str], duration_s: int, phase: str, reason: str) -> None:
        if not sid or sid not in scenario_defs:
            return
        d = scenario_defs[sid]
        items.append({
            "scenario_id": sid,
            "name": d.get("name") or sid,
            "category": d.get("category") or "",
            "kind": d.get("kind") or "",
            "duration_s": int(duration_s),
            "phase": phase,
            "reason": reason,
            "coach_tip": d.get("coach_tip") or "",
        })

    if warmup_sid:
        warm_d = scenario_defs[warmup_sid]
        add_item(
            warmup_sid, warm_s, "warmup",
            f"Warm up your clicking with {warm_d.get('name')}: "
            + ("play a scenario you have not touched in 3+ days."
               if _stale(last.get(warmup_sid), today) else "loosen up before the focus block."),
        )
    if focus_sid:
        add_item(focus_sid, focus_s, "focus", focus_reason)
    if cooldown_sid:
        cool_d = scenario_defs[cooldown_sid]
        add_item(
            cooldown_sid, cool_s, "cooldown",
            f"Cool down with tracking on {cool_d.get('name')}: finish smooth and stay loose.",
        )

    # Guarantee at least 2 items for sessions >= 10 minutes (contract).
    if len(items) < 2 and minutes >= 10:
        extra = next((sid for sid in all_ids if sid not in {i["scenario_id"] for i in items}), None)
        if extra:
            add_item(extra, 30, "cooldown", "Add a short block to round out the session.")

    weakest = min(PERF_PILLARS, key=lambda p: (scores.get(p, 0), PERF_PILLARS.index(p)))
    label = focus_label
    summary = (
        f"{minutes}-minute session focused on {label}. "
        f"Weakest pillar right now: {weakest} ({round2(scores.get(weakest, 0)):.0f}/100). "
        "Warm up first, spend most of the time on the focus block, then cool down with tracking."
    )
    return {
        "minutes": minutes,
        "focus": focus_label,
        "summary": summary,
        "items": items,
    }


def run_insights(summary: Dict[str, Any], scenario: Dict[str, Any], par_rate: float) -> List[str]:
    """Short deterministic insights after a run (no LLM)."""
    out: List[str] = []
    if not isinstance(summary, dict):
        return out
    try:
        score = float(summary.get("score") or 0)
        elapsed = float(summary.get("elapsed_ms") or 0)
        duration = float(summary.get("duration_ms") or 0)
    except (TypeError, ValueError):
        score, elapsed, duration = 0.0, 0.0, 0.0
    eff = duration if duration > 0 else elapsed
    spm = score * 60000.0 / max(1.0, eff)
    try:
        par = float(par_rate or 0)
    except (TypeError, ValueError):
        par = 0.0
    if par > 0:
        ratio = spm / par
        if ratio >= 1.05:
            out.append(f"Score pace {spm:,.0f}/min is above par ({par:,.0f}/min) — keep this rhythm.")
        elif ratio < 0.8:
            out.append(f"Score pace {spm:,.0f}/min is below par ({par:,.0f}/min) — prioritize clean early hits.")
        else:
            out.append(f"Score pace {spm:,.0f}/min is right around par ({par:,.0f}/min).")

    try:
        over = int(summary.get("overflicks") or 0)
        under = int(summary.get("underflicks") or 0)
    except (TypeError, ValueError):
        over, under = 0, 0
    if over + under >= 3:
        if over > under:
            out.append(f"Overflicking ({over} over vs {under} under): ease off at the stop point instead of pushing past the target.")
        elif under > over:
            out.append(f"Underflicking ({under} under vs {over} over): commit further on the initial flick before adjusting.")
        else:
            out.append(f"Balanced flick errors ({over} over, {under} under).")

    kind = scenario.get("kind") or ""
    if kind in TRACKING_KINDS:
        try:
            fire = float(summary.get("track_fire_ms") or 0)
            acc = float(summary.get("track_accuracy") or 0)
            smooth = float(summary.get("track_smoothness") or 0)
        except (TypeError, ValueError):
            fire, acc, smooth = 0.0, 0.0, 0.0
        if fire > 0:
            if smooth >= 75 and acc >= 60:
                out.append(f"Tracking smoothness {smooth:.0f}/100 and {acc:.0f}% on-target: smooth control.")
            elif smooth < 45:
                out.append(f"Tracking smoothness {smooth:.0f}/100: your aim is jittery — reduce corrective oscillations.")
            else:
                out.append(f"Tracking accuracy {acc:.0f}% at {smooth:.0f}/100 smoothness.")

    segs = summary.get("segments")
    if isinstance(segs, list) and len(segs) >= 6:
        vals = []
        for seg in segs:
            try:
                vals.append(float((seg or {}).get("score") or 0))
            except (TypeError, ValueError):
                vals.append(0.0)
        n = len(vals)
        third = max(1, n // 3)
        first = sum(vals[:third]) / third
        last = sum(vals[-third:]) / third
        if first > 0 and last < first * 0.75:
            out.append(
                f"Fatigue in the final third: scoring dropped {((1 - last / first) * 100):.0f}% "
                "from first third to last third — take a breather between runs."
            )
    return out[:4]


def pb_eligibility(mode: str, elapsed_ms: Any) -> bool:
    """PB eligibility: free/routine/benchmark, not daily, >=15 s elapsed."""
    if mode not in ("free", "routine", "benchmark"):
        return False
    try:
        return float(elapsed_ms or 0) >= 15000.0
    except (TypeError, ValueError):
        return False


# ---------------------------------------------------------------------------
# custom share codes (exact KVX1 format from CONTRACTS §6.3)
# ---------------------------------------------------------------------------

def custom_canonical_payload(name: str, base_id: str, params: Dict[str, Any],
                             duration_s: int, shape: str) -> Dict[str, Any]:
    return {
        "name": name,
        "base_id": base_id,
        "params": params,
        "duration_s": duration_s,
        "shape": shape,
    }


def encode_share_code(name: str, base_id: str, params: Dict[str, Any],
                      duration_s: int, shape: str) -> str:
    payload = json.dumps(
        custom_canonical_payload(name, base_id, params, duration_s, shape),
        sort_keys=True, separators=(",", ":"), ensure_ascii=True,
    ).encode("utf-8")
    check = hashlib.sha256(payload).hexdigest()[:8]
    inner = json.dumps(
        {"d": json.loads(payload), "c": check},
        sort_keys=True, separators=(",", ":"), ensure_ascii=True,
    ).encode("utf-8")
    code = SHARE_PREFIX + base64.urlsafe_b64encode(zlib.compress(inner, 9)).decode("ascii").rstrip("=")
    return code


class ShareCodeError(ValueError):
    pass


def decode_share_code(code: Any) -> Dict[str, Any]:
    """Decode and verify a KVX1 share code; returns the inner payload dict `d`.

    Raises ShareCodeError on any structural/checksum/size failure.
    """
    if not isinstance(code, str):
        raise ShareCodeError("Share code must be a string")
    code = code.strip()
    if not code.startswith(SHARE_PREFIX):
        raise ShareCodeError("Share code must start with KVX1-")
    if len(code) > SHARE_MAX_LEN:
        raise ShareCodeError("Share code is too long")
    b64 = code[len(SHARE_PREFIX):]
    if not b64 or not re.fullmatch(r"[A-Za-z0-9_-]+", b64):
        raise ShareCodeError("Share code has invalid characters")
    padded = b64 + "=" * ((4 - len(b64) % 4) % 4)
    try:
        compressed = base64.urlsafe_b64decode(padded)
    except Exception as exc:
        raise ShareCodeError("Share code is not valid base64") from exc
    try:
        decomp = zlib.decompressobj()
        raw = decomp.decompress(compressed, SHARE_MAX_INNER + 1)
        if len(raw) > SHARE_MAX_INNER or decomp.unconsumed_tail:
            raise ShareCodeError("Share code payload is too large")
        raw += decomp.flush()
        if len(raw) > SHARE_MAX_INNER:
            raise ShareCodeError("Share code payload is too large")
    except ShareCodeError:
        raise
    except Exception as exc:
        raise ShareCodeError("Share code could not be decompressed") from exc
    try:
        obj = json.loads(raw.decode("utf-8"))
    except Exception as exc:
        raise ShareCodeError("Share code payload is not valid JSON") from exc
    if not isinstance(obj, dict) or "d" not in obj or "c" not in obj:
        raise ShareCodeError("Share code payload is missing fields")
    d = obj.get("d")
    check = obj.get("c")
    if not isinstance(d, dict) or not isinstance(check, str):
        raise ShareCodeError("Share code payload has invalid fields")
    canonical = json.dumps(d, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("utf-8")
    expected = hashlib.sha256(canonical).hexdigest()[:8]
    if check != expected:
        raise ShareCodeError("Share code checksum mismatch")
    return d
