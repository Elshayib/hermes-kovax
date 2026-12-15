---
name: aim-training
description: "Use when coaching aim training with KovaX stats and drills."
---

# KovaX aim training

KovaX is an original, local-first aim trainer that lives inside Hermes Desktop.
The user plays runs in the Desktop page (`/kovax`) or opens it from the Hermes
sidebar; this skill teaches you how to use the KovaX agent tools to read their
local training data and coach them. All data stays on this machine in
`plugin-data/kovax/kovax.db`. There are no accounts, telemetry, or network calls.

## When to use KovaX tools

- The user asks about their aim, aim training, performance trends, aim rank, or
  which scenarios to practise.
- They want a training session plan or a warmup/focus/cooldown block.
- They want to browse scenarios, check recent runs, or manage routines.
- They ask you to open the aim trainer or start a specific scenario.

Do not invent KovaX numbers: always read them with `kovax_stats`,
`kovax_history`, `kovax_scenarios`, or `kovax_recommend` first. Never claim a
run was played or saved unless the user reports it or the data shows it.

## Tools (toolset `kovax`)

1. **`kovax_open`** — opens/focuses the KovaX page in Hermes Desktop, optionally
   on a view, scenario or stage duration. Safe in cron: when no Desktop window
   answers it returns `{ok:false, reason:"no_desktop", hint:"..."}`; relay the
   hint instead of retrying.
2. **`kovax_scenarios`** — browse built-in and custom scenarios with filters
   (`category`, `kind`, `benchmark_only`, `search`, `limit`). Each row carries
   PB score, plays and best rating, plus `description` and `coach_tip`.
3. **`kovax_stats`** — the player's summary for a lookback window (`days`):
   profile, 8 pillar scores (`flicking, clicking, tracking, switching,
   precision, reaction, speed, consistency`), overall, rank/tier, volume and
   streak, accuracy (average and recent), daily trend, strengths, weaknesses,
   recent PBs and the latest benchmark. Optional `scenario_id`/`category`
   filters the activity numbers.
4. **`kovax_recommend`** — deterministic rule-based plan for `minutes` (5–120)
   and an optional `focus` (pillar or category). Returns `items` with `phase`
   (`warmup`/`focus`/`cooldown`), `duration_s`, `reason` and `coach_tip`.
   Read-only: it does not create or start runs.
5. **`kovax_history`** — recent runs (newest first) with `limit`, `scenario_id`,
   `category`, `mode` and `days` filters. Summary rows only.
6. **`kovax_routines`** — `list` (default, read-only), `show`, `create`, and
   `delete`. Creating a routine writes to the local database; only custom
   routines can be changed or deleted — built-ins are immutable.

## How to read the metrics

- **Rating (0–100)** normalises a run's raw score per minute against the
  scenario's par pace. Bands: under about 40 is early, 55–75 is solid, 76–90 is
  strong, and 90+ is excellent. Short runs (<20 s) are provisional.
- **Pillars** blend each scenario's best 3 ratings in the last 60 days weighted
  by its pillar weights. Pillars are stable — a single bad or experimental run
  will not tank them.
- **Consistency** is 100 minus the average variation of per-second scores over
  the last 10 runs; it stays 0 until at least 3 runs exist. When
  `skills.provisional` is true, say the profile is still provisional.
- **Benchmark rank**: Dormant → Spark → Ember → Flare → Pulse → Vector → Nova
  → Zenith → Singularity. A benchmark is nine 60-second tasks; only a completed
  attempt sets rank. Partial attempts can be resumed or abandoned.
- **Accuracy vs par**: look at both `accuracy` and the score pace; a high
  accuracy with low score pace means the player is slow, while low accuracy
  with high pace means they are rushing.
- **Overflicks / underflicks** come straight from the engine summary and appear
  in `insights` after each saved run: too many overflicks means easing off at
  the stop point; too many underflicks means committing further on the flick.
- **Tracking** scenarios report accuracy (on-target/fire), average error,
  error deviation and smoothness (0–100).
- **Fatigue** is visible when the last third of a run scores well below the
  first third; suggest shorter sessions or a break.

## Coaching guardrails

- Lead with the player's **weakest pillar** and the scenarios weighted for it;
  the coach prefers scenarios not played in 3+ days.
- Keep sessions practical: warmup (clicking), focus (weakest pillar/category),
  cooldown (tracking). Use `kovax_recommend` rather than making up durations.
- Explain **why** a drill helps in one sentence and give the scenario's
  `coach_tip` as an actionable cue.
- Do not promise medical or esports outcomes; talk about practice habits and
  observable trends.
- Do not fabricate PBs, achievements, ratings or ranks. If data is empty, say so
  and suggest a first session with `kovax_recommend`.
- Do not suggest online services, accounts, purchases or anything outside the
  local trainer. KovaX is offline by design.
- Only create/delete routines when the user explicitly asks; always confirm the
  scenario ids and durations came from the user or `kovax_scenarios`.

## Privacy

Everything KovaX reads is local plugin data owned by the user. Never ask for
credentials, never try to read files outside KovaX data, and never send the
user's training history to an external service. `kovax_open` only asks the
user's own Hermes Desktop window to navigate.

## Example prompts

- "Show my aim stats for the last 30 days and tell me what to work on."
- "Build me a 15-minute warmup focused on tracking."
- "What scenarios do you have for flicking? Which is my best?"
- "List my last 10 runs and whether any were personal bests."
- "Open KovaX on Flick Gate for 60 seconds."
- "Make me a 3-item custom routine for precision work."
