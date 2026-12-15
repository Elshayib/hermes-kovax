"""KovaX — an original, local-first aim trainer game inside Hermes Desktop."""

from __future__ import annotations

import importlib.util
import logging
import sys
from pathlib import Path
from typing import Any, Callable

_ROOT = Path(__file__).resolve().parent

logger = logging.getLogger(__name__)

# dashboard/plugin_api.py may be imported before this package; both halves
# load kovax_core.py once under the alias hermes_kovax_core so the tools and
# the REST API always share ONE core module, analytics engine and database.


def _load_module(module_name: str, filename: str):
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


CORE = sys.modules.get("hermes_kovax_core") or _load_module("hermes_kovax_core", "kovax_core.py")
sys.modules.setdefault("hermes_kovax_core", CORE)
TOOLS = _load_module("hermes_kovax_tools", "tools.py")

SKILL_DESCRIPTION = "Use when coaching aim training with KovaX stats and drills."

_AIM_HELP = """\
KovaX aim trainer — /aim usage:
  /aim open [scenario-id]     open KovaX (and a scenario stage) in Hermes Desktop
  /aim stats [days]           training summary, skills, rank, streak (default 30 days)
  /aim scenarios [category]   list scenarios with personal bests
  /aim recommend [minutes]    build a warmup/focus/cooldown session plan (default 15)
  /aim history [limit]        recent run summaries (default 10)
  /aim help                   this text"""


def _hint_for(extra: str = "") -> str:
    base = "KovaX: Open KovaX from the Hermes sidebar, or run /aim open in Hermes Desktop."
    return (base + " " + extra).strip() if extra else base


def _fmt_num(value: Any, digits: int = 0) -> str:
    try:
        return f"{float(value):,.{digits}f}"
    except (TypeError, ValueError):
        return "0"


def _aim_command(ctx: Any, raw_args: str = "", **kwargs: Any) -> str:
    try:
        tokens = (raw_args or "").strip().split()
        if not tokens:
            return _AIM_HELP
        cmd = tokens[0].lower()
        rest = tokens[1:]
        core = CORE
        svc = core.get_service()
        if cmd == "help":
            return _AIM_HELP
        if cmd == "open":
            scenario_id = rest[0].strip() if rest else None
            payload: dict = {"view": "scenario", "scenario_id": scenario_id} if scenario_id else {"view": "home"}
            if scenario_id:
                # Validate custom-* ids against the real store, not just their prefix.
                try:
                    valid = scenario_id in core.builtin_map() or svc.scenario_exists(scenario_id)
                except Exception as exc:
                    return f"KovaX: could not verify scenario '{scenario_id}': {exc}"
                if not valid:
                    return f"KovaX: unknown scenario '{scenario_id}'. Run /aim scenarios to list ids."
            session_id = kwargs.get("session_id")
            if ctx is not None and session_id and hasattr(ctx, "request_client"):
                try:
                    result = ctx.request_client(session_id, "trainer.open", payload, timeout=5)
                    if result is not None and not (isinstance(result, dict) and result.get("ok") is False):
                        target = f" at {scenario_id}" if scenario_id else ""
                        return f"KovaX: opened in Hermes Desktop{target}."
                except Exception:
                    pass
            if scenario_id:
                return _hint_for(f"Once it is open, choose '{scenario_id}' in Scenarios.")
            return _hint_for()
        if cmd == "stats":
            days = 30
            if rest:
                try:
                    days = int(rest[0])
                except ValueError:
                    return "KovaX: usage /aim stats [days] — days must be an integer 1-3650."
                if not (1 <= days <= 3650):
                    return "KovaX: days must be between 1 and 3650."
            data = svc.tool_stats(days=days)
            skills = data.get("skills") or {}
            scores = skills.get("scores") or {}
            rank = data.get("rank") or {}
            vol = data.get("volume") or {}
            acc = data.get("accuracy") or {}
            lines = [f"KovaX stats (last {days} days), player {data['profile']['name']}:"]
            prov = " (provisional)" if skills.get("provisional") else ""
            lines.append(
                f"  Overall: {_fmt_num(skills.get('overall'), 1)}/100{prov} · "
                f"Rank: {rank.get('tier', 'Dormant')} "
                f"(benchmark {_fmt_num(rank.get('score'), 1)}, {rank.get('next_tier') or 'top tier'})"
            )
            lines.append(
                f"  Activity: {vol.get('runs', 0)} runs · {_fmt_num(vol.get('minutes'), 1)} min · "
                f"{vol.get('days_active', 0)} active days · streak {vol.get('streak_days', 0)}d · "
                f"weekly {_fmt_num(vol.get('weekly_minutes'), 1)}/{vol.get('weekly_goal_min', 120)} min"
            )
            lines.append(
                f"  Accuracy: avg {_fmt_num(acc.get('avg'), 1)}% · recent {_fmt_num(acc.get('recent_avg'), 1)}%"
            )
            strengths = ", ".join(f"{s['pillar']} {_fmt_num(s['score'])}" for s in data.get("strengths") or [])
            weaknesses = ", ".join(f"{w['pillar']} {_fmt_num(w['score'])}" for w in data.get("weaknesses") or [])
            lines.append(f"  Pillars: {', '.join(f'{k} {_fmt_num(v)}' for k, v in scores.items())}")
            if strengths:
                lines.append(f"  Strengths: {strengths}")
            if weaknesses:
                lines.append(f"  Weaknesses: {weaknesses}")
            return "\n".join(lines)
        if cmd == "scenarios":
            category = rest[0].strip() if rest else None
            data = svc.tool_scenarios(category=category, limit=100)
            rows = data.get("scenarios") or []
            if not rows:
                return "KovaX: no scenarios match that filter."
            lines = [f"KovaX scenarios ({data.get('count', len(rows))}):"]
            for r in rows[:40]:
                pb = f"PB {_fmt_num(r['pb'])}" if r.get("pb") is not None else "no PB"
                best = f"best rating {_fmt_num(r.get('best_rating'), 1)}" if r.get("best_rating") is not None else "unrated"
                bench = " ★benchmark" if r.get("benchmark") else ""
                lines.append(f"  • {r['name']} [{r['id']}] — {r['category']}/{r['kind']}{bench} · {pb} · {best}")
            if data.get("total", len(rows)) > 40:
                lines.append(f"  ... and {data['total'] - 40} more")
            return "\n".join(lines)
        if cmd == "recommend":
            minutes = 15
            if rest:
                try:
                    minutes = int(rest[0])
                except ValueError:
                    return "KovaX: usage /aim recommend [minutes] — minutes must be an integer 5-120."
                if not (5 <= minutes <= 120):
                    return "KovaX: minutes must be between 5 and 120."
            rec = svc.recommendations(minutes=minutes)
            lines = [f"KovaX session plan ({rec.get('minutes')} min, focus {rec.get('focus')}):", rec.get("summary", "")]
            for i, item in enumerate(rec.get("items") or [], 1):
                lines.append(
                    f"  {i}. [{item['phase']}] {item['name']} ({item['duration_s']}s) — {item['reason']}"
                )
                if item.get("coach_tip"):
                    lines.append(f"     Tip: {item['coach_tip']}")
            return "\n".join(lines)
        if cmd == "history":
            limit = 10
            if rest:
                try:
                    limit = int(rest[0])
                except ValueError:
                    return "KovaX: usage /aim history [limit] — limit must be an integer 1-50."
                if not (1 <= limit <= 50):
                    return "KovaX: limit must be between 1 and 50."
            data = svc.tool_history(limit=limit)
            rows = data.get("runs") or []
            if not rows:
                return "KovaX: no runs yet. Start with /aim open or the Daily Spark."
            lines = [f"KovaX recent runs ({len(rows)}):"]
            for r in rows:
                lines.append(
                    f"  • {r['run_date']} {r['created_at']} · {r['scenario_name']} ({r['mode']}) · "
                    f"score {_fmt_num(r['score'])} · {_fmt_num(r['accuracy'], 1)}% · rating {_fmt_num(r['rating'], 1)}"
                    + (" · PB" if r.get("is_pb") else "")
                )
            return "\n".join(lines)
        return f"KovaX: unknown subcommand '{cmd}'.\n{_AIM_HELP}"
    except Exception as exc:
        return f"KovaX: {exc}"


def make_aim_handler(ctx: Any) -> Callable[..., str]:
    def handler(raw_args: str = "", **kwargs: Any) -> str:
        try:
            return _aim_command(ctx, raw_args, **kwargs)
        except Exception as exc:  # never raise from a slash command
            return f"KovaX: {exc}"
    return handler


def register(ctx: Any) -> None:
    """Register six tools, the /aim slash command and the bundled skill."""
    for name, schema in TOOLS.SCHEMAS.items():
        ctx.register_tool(
            name=name,
            toolset="kovax",
            schema=schema,
            handler=TOOLS.build_handler(name, ctx),
            description=schema.get("description", ""),
            emoji=TOOLS.EMOJI.get(name, "🎯"),
        )

    ctx.register_command(
        "aim",
        make_aim_handler(ctx),
        description="KovaX aim trainer: open, stats, scenarios, recommend, history",
        args_hint="[open [scenario] | stats [days] | scenarios [category] | recommend [minutes] | history [n] | help]",
    )

    skill_md = _ROOT / "skills" / "aim-training" / "SKILL.md"
    if skill_md.exists():
        try:
            ctx.register_skill("aim-training", skill_md, description=SKILL_DESCRIPTION)
        except Exception:
            logger.exception("kovax: could not register aim-training skill")

    logger.info("kovax registered: 6 tools (toolset kovax), /aim command, aim-training skill")
