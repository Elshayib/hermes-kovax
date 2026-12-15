"""KovaX agent tool JSON schemas (toolset ``kovax``).

Six tools: kovax_open, kovax_scenarios, kovax_stats, kovax_recommend,
kovax_history, kovax_routines.  Pure data — safe to import anywhere.
"""

from __future__ import annotations

from typing import Any, Dict

VIEWS = ["home", "scenarios", "scenario", "routines", "benchmark", "progress", "lab", "settings", "play"]

CATEGORIES = ["clicking", "flicking", "tracking", "switching", "precision", "reaction", "speed", "perception"]
KINDS = ["static", "flick", "popcorn", "switch", "track_smooth", "track_reactive", "strafe_track", "reflex", "perception"]
MODES = ["free", "daily", "benchmark", "routine"]

SCHEMAS: Dict[str, Dict[str, Any]] = {
    "kovax_open": {
        "name": "kovax_open",
        "description": (
            "Open or focus the KovaX aim trainer page in Hermes Desktop and optionally jump straight to a view, "
            "scenario or play stage. Uses a short 5-second desktop request; when no Desktop window answers it "
            "returns a hint instead of failing or blocking."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "view": {
                    "type": "string",
                    "enum": VIEWS,
                    "description": "Optional KovaX view to open (default home).",
                },
                "scenario_id": {
                    "type": "string",
                    "description": "Optional scenario id (built-in like 'flick-gate' or a custom-... id) to open in the stage/play view.",
                },
                "duration_s": {
                    "type": "integer",
                    "minimum": 15,
                    "maximum": 600,
                    "description": "Optional run duration in seconds (15-600) when opening a scenario stage.",
                },
            },
            "additionalProperties": False,
        },
    },
    "kovax_scenarios": {
        "name": "kovax_scenarios",
        "description": (
            "List KovaX aim-training scenarios (built-in plus the user's custom lab scenarios) with id, name, "
            "category, kind, camera, difficulty, personal best score, plays and best rating. Read-only; supports "
            "filtering by category, kind, benchmark set or a case-insensitive search."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "category": {
                    "type": "string",
                    "enum": CATEGORIES,
                    "description": "Filter by scenario category.",
                },
                "search": {
                    "type": "string",
                    "description": "Case-insensitive text search over scenario name, description and tags.",
                },
                "kind": {
                    "type": "string",
                    "enum": KINDS,
                    "description": "Filter by simulation archetype.",
                },
                "benchmark_only": {
                    "type": "boolean",
                    "default": False,
                    "description": "Only return the nine benchmark battery scenarios in benchmark order.",
                },
                "limit": {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 100,
                    "default": 30,
                    "description": "Maximum number of scenarios to return.",
                },
            },
            "additionalProperties": False,
        },
    },
    "kovax_stats": {
        "name": "kovax_stats",
        "description": (
            "Read the player's KovaX training summary: profile, 8-axis skill ratings and overall, benchmark rank, "
            "volume and streak, accuracy, daily trend, strengths/weaknesses, recent personal bests and latest "
            "benchmark. Read-only. Optional days window and scenario/category filters."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "days": {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 3650,
                    "default": 30,
                    "description": "Lookback window in days for volume, accuracy, trend and filters.",
                },
                "scenario_id": {
                    "type": "string",
                    "description": "Optional scenario id to filter the activity statistics.",
                },
                "category": {
                    "type": "string",
                    "enum": CATEGORIES,
                    "description": "Optional category to filter the activity statistics.",
                },
            },
            "additionalProperties": False,
        },
    },
    "kovax_recommend": {
        "name": "kovax_recommend",
        "description": (
            "Build a deterministic, rule-based KovaX training plan (warmup, focus block, cooldown) sized to the "
            "requested minutes, aimed at the player's weakest pillar or a chosen pillar/category. Read-only: creates "
            "nothing in the database and starts no run."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "minutes": {
                    "type": "integer",
                    "minimum": 5,
                    "maximum": 120,
                    "default": 15,
                    "description": "Total session length in minutes (clamped to 5-120).",
                },
                "focus": {
                    "type": "string",
                    "description": "Optional focus: a pillar key (flicking, clicking, tracking, switching, precision, reaction, speed, consistency) or a category (clicking, flicking, tracking, switching, precision, reaction, speed, perception).",
                },
            },
            "additionalProperties": False,
        },
    },
    "kovax_history": {
        "name": "kovax_history",
        "description": (
            "Read recent KovaX run summaries (newest first) with optional scenario, category, mode and day filters. "
            "Read-only; returns compact summary rows, not per-second segments."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "limit": {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 50,
                    "default": 10,
                    "description": "Maximum number of runs to return.",
                },
                "scenario_id": {
                    "type": "string",
                    "description": "Only runs for this scenario id.",
                },
                "category": {
                    "type": "string",
                    "enum": CATEGORIES,
                    "description": "Only runs in this category.",
                },
                "mode": {
                    "type": "string",
                    "enum": MODES,
                    "description": "Only runs with this mode.",
                },
                "days": {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 3650,
                    "description": "Only runs from the last N days.",
                },
            },
            "additionalProperties": False,
        },
    },
    "kovax_routines": {
        "name": "kovax_routines",
        "description": (
            "Manage KovaX routines. Default action 'list' is read-only and shows built-in and custom routines. "
            "'show' returns one routine. 'create' creates a custom routine from 1-12 scenario items (scenario_id, "
            "duration_s in 15/30/45/60/90/120, rounds 1-5) — this writes to the local KovaX database. 'delete' "
            "removes a custom routine only; built-in routines cannot be changed or deleted."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "action": {
                    "type": "string",
                    "enum": ["list", "show", "create", "delete"],
                    "default": "list",
                    "description": "Routine action; defaults to the read-only 'list'.",
                },
                "id": {
                    "type": "string",
                    "description": "Routine id for show/delete (or to update an existing custom routine on create).",
                },
                "name": {
                    "type": "string",
                    "description": "create: routine name (1-60 characters).",
                },
                "description": {
                    "type": "string",
                    "description": "create: optional description (0-200 characters).",
                },
                "items": {
                    "type": "array",
                    "minItems": 1,
                    "maxItems": 12,
                    "description": "create: ordered routine items.",
                    "items": {
                        "type": "object",
                        "properties": {
                            "scenario_id": {"type": "string"},
                            "duration_s": {"type": "integer", "enum": [15, 30, 45, 60, 90, 120]},
                            "rounds": {"type": "integer", "minimum": 1, "maximum": 5, "default": 1},
                        },
                        "required": ["scenario_id", "duration_s"],
                        "additionalProperties": False,
                    },
                },
            },
            "additionalProperties": False,
        },
    },
}

TOOL_NAMES = list(SCHEMAS.keys())
