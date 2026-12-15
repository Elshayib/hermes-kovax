# KovaX — an aim trainer that lives inside Hermes

KovaX is an original, local-first aim-training game built as a native [Hermes](https://hermes-agent.nousresearch.com/docs) plugin. Open **KovaX** from the Hermes Desktop sidebar while you're coding, run a focused warm-up or a full benchmark, and track your flicking, clicking, tracking, switching, precision, reaction, speed and consistency over time. Everything runs offline inside Hermes: no accounts, no network, no telemetry, no external assets.

![KovaX Home](docs/screenshots/01-home.png)

| Scenarios | Gameplay | Results |
|---|---|---|
| ![Scenarios](docs/screenshots/02-scenarios.png) | ![Gameplay](docs/screenshots/04-gameplay.png) | ![Results](docs/screenshots/05-results.png) |

Live Hermes Desktop capture (automatic Cursor mode): [gameplay](docs/screenshots/live/01-live-cursor-mode-gameplay.png) · [results saved](docs/screenshots/live/02-live-results-saved.png) · [paused](docs/screenshots/live/03-live-paused-cursor-mode.png) · [rematch](docs/screenshots/live/04-live-rematch-direct.png).

More real captures: [Benchmark](docs/screenshots/06-benchmark.png) · [Settings](docs/screenshots/07-settings.png) · [Custom Lab](docs/screenshots/08-custom-lab.png) · [Scenario detail](docs/screenshots/03-scenario-detail.png) · [History](docs/screenshots/09-history.png).

> Independent community project (plugin id `kovax`). Not affiliated with, endorsed by, or derived from Nous Research, KovaaK's, Aimlabs, or Voltaic. All scenarios, names, code, visuals and sounds are original.

---

## What you get

**Play**
- **32 original scenarios across 9 simulation archetypes** — static grids, flicks, expiring popcorn targets, moving target switching, smooth/reactive tracking, strafing under fire, reflex and colour-matching perception tasks. Three target shapes: orb, diamond, and humanoid dummy with head/body hit zones.
- **Free Play** with 15 / 30 / 60 / 120 second or **Endless** runs (press `Enter` to finish), plus **Quick Play** and a date-seeded **Daily Spark** with streaks.
- **9-task Benchmark** (about 9 minutes) with resumable attempts, task ratings, nine original tiers (`Dormant → Spark → Ember → Flare → Pulse → Vector → Nova → Zenith → Singularity`) and history.
- **Six built-in routines** + a routine editor (items, durations, reps, reorder) and a guided runner.
- **Custom Lab**: clone any built-in, tune target size, count, lifetime, speed, turn rate, spawn cone, strafing and shape within validated limits, save/play/edit/delete, and share or import with `KVX1-…` codes. Custom tasks never enter the benchmark.

**Understand your aim**
- Per-run results: score, accuracy, kills, hits/shots/misses, max combo, TTK, reaction average/best, precision, flick error, over/under-flicks, headshot %, tracking accuracy, tracking error and smoothness, per-second score momentum with a PB line, coach insights and PB delta.
- **8-axis skill profile** (Flicking, Clicking, Tracking, Switching, Precision, Reaction, Speed, Consistency), overall score, benchmark tier, weekly minutes goal, streak, 18 achievements and rule-based next-session recommendations.
- Scenario library with search, category filters, Favorites, Recents and sorting; scenario pages with PB, recent form and history; Progress dashboard with charts, radar, category table, PBs and achievements.
- **History** browser with filters and a single-run detail inspector (metrics, momentum, settings).

**Tune it and make it yours**
- cm/360 sensitivity, DPI, X/Y multipliers, FOV, simulated input lag, live sensitivity test.
- Crosshair editor (Cross, Dot, Circle, T, Hybrid; color, size, thickness, gap, dot, outline, opacity, dynamic gap, hitmarker).
- 5 arena themes, 4 color-vision palettes + custom colors, outline/glow, particles, shake, reduced motion, HUD toggles.
- Synthesized audio mixer (master/effects/UI, mute), resolution (Auto/50/75/100%), FPS cap (Display/60/120/144/165/240/360), fullscreen **Focus Mode**.
- Profile name, weekly goal, data export (JSON).

**Works with your agent**
- Slash command `/aim` with `open`, `stats`, `scenarios`, `recommend`, `history`, `help`.
- Six tools for Hermes: `kovax_open`, `kovax_scenarios`, `kovax_stats`, `kovax_recommend`, `kovax_history`, `kovax_routines`.
- Bundled `aim-training` skill so the agent can read your stats, build a session plan, or open a scenario for you.

---

## Install

**From the Hermes plugin catalog (once listed):**

```bash
hermes plugins install kovax
hermes plugins enable kovax
```

**From source today:**

```bash
git clone https://github.com/Elshayib/hermes-kovax "$HERMES_HOME/plugins/kovax"   # default HERMES_HOME: ~/.hermes
hermes plugins enable kovax
```

Then turn on the Desktop half — it ships **opt-in**:

1. Open Hermes Desktop → **Settings → Plugins** (classic UI: **Capabilities → Plugins**).
2. Find **KovaX**, enable its Desktop surface (and the agent half for that agent if it is off).
3. Click **KovaX** in the sidebar (target icon) or run **⌘K → “KovaX: Open aim trainer”**.

Requirements: Hermes Desktop with the Desktop Plugin SDK, `requires_hermes >=0.22.6`. Verified against Hermes 1.0.3 (2026.9.24 line, plugin contracts at commit `0d1146454c1f`). No Python dependencies, no native binaries.

> Two toggles are intentional on Hermes's side: enabling the agent plugin lets Python tools/backend load; enabling the Desktop half lets the UI render. KovaX's page shows a clear “Backend not enabled” state with Retry if only the Desktop half is on.

**Development checkout:** junction/symlink the repo into `$HERMES_HOME/plugins/kovax`; the Desktop app watches a linked package's `desktop/plugin.js` and hot-reloads edits. Do not ship symlinks inside `desktop/`.

---

## Quick start & controls

1. Click **Start**. KovaX requests pointer lock (raw input with `unadjustedMovement` where supported, then standard pointer lock) and counts down 3-2-1. If the host blocks pointer lock entirely — stock Hermes Desktop currently denies the `pointerLock` permission — KovaX automatically switches to **Cursor mode**: the camera stays fixed, the OS pointer aims inside the arena and the crosshair follows it. On a host that denies pointer lock the first Start click reports that pointer lock is unavailable and the second enters Cursor mode; after that, Start/Rematch stay in Cursor mode for the session.
2. Aim with the mouse; **left click** to fire. In tracking tasks, **hold left click** to keep fire on the target and build damage. In reflex/perception tasks, click only when the target (or the colour matching the cue) is on screen.
3. In **Strafe Duel / Strafe Shots / Strafe Sprint**, hold **A / D** to strafe while aiming (pointer-lock mode; strafing is disabled in Cursor mode).
4. `Esc` releases the pointer and pauses in pointer-lock mode, or opens the Pause overlay directly in Cursor mode (Resume / Restart / Quit). `R` restarts the run. `Enter` finishes an Endless run. Losing window focus pauses automatically.
5. Results save automatically; if the backend was briefly unavailable the run stays queued in plugin storage and can be retried with the same run id.

| Input | Action |
|---|---|
| Mouse | Aim (pointer lock raw deltas; Cursor mode OS pointer if the host blocks pointer lock) |
| Left mouse | Fire / hold to track (hold-fire tasks) |
| `A` / `D` | Strafe left/right in strafing scenarios |
| `R` | Restart run |
| `Enter` | Finish an Endless run |
| `Esc` | Exit pointer lock → Pause |

---

## Agent tools

| Tool | What it does |
|---|---|
| `kovax_open` | Opens KovaX in Desktop (Home, a specific scenario, Benchmark, Progress, Custom Lab…). In a terminal/cron run it returns a clean `no_desktop` hint instead of blocking. |
| `kovax_scenarios` | Lists/filters the 32 built-ins and your custom tasks with PB, plays and ratings. |
| `kovax_stats` | Profile summary: pillars, overall, benchmark tier, volume, accuracy trend, strengths/weaknesses, recent PBs. |
| `kovax_recommend` | Builds a deterministic warm-up / focus / cool-down session for the minutes you have and an optional focus area. |
| `kovax_history` | Recent saved runs, filterable by scenario, category, mode or days. |
| `kovax_routines` | Lists built-in/custom routines; can create or delete custom routines (built-ins are immutable). |

Examples:

```text
/aim recommend 20
/aim stats 30
/aim open flick-gate
Use kovax_stats for the last 30 days, then kovax_recommend for 15 minutes focused on tracking.
```

---

## Performance & 240 FPS

KovaX is engineered for low-latency, high-refresh play:

- **Fixed 240 Hz simulation** (`1000/240 ms` steps) independent of render rate; inputs apply to aim immediately.
- **WebGL2** instanced billboard targets, one procedural background pass, pooled particles/tracers — measured **2 draw calls steady, 3 during hit effects** in real WebGL2 on the validation machine.
- **Pointer lock** with `{ unadjustedMovement: true }`, standard-lock retry, and automatic **Cursor mode** fallback when a host blocks pointer lock (stock Hermes Desktop); `pointerrawupdate` (or coalesced-event `mousemove` fallback); synthetic pointer coordinates are never used during play.
- No per-frame React renders; HUD and crosshair are drawn on canvas. Auto resolution protects frame time; FPS cap and full-screen Focus Mode included.
- Synthesized WebAudio (`latencyHint: 'interactive'`) — zero asset loading.

**Read this before quoting a frame rate:** frame rate is capped by the host display/Electron compositor. The validation machine exposes a **60 Hz** panel, so the measured cadence was **~60 FPS** while simulation stayed at 240 Hz and frame-loop JS work was p50 0.3 ms / p95 0.5 ms. A real 240 FPS result requires a 240 Hz display and capable GPU; engine cost is ≤0.009 ms p99 per step, leaving the 4.167 ms budget to render/compositor, but we could not measure 240 Hz here. KovaX cannot provide NVIDIA Reflex, AMD Anti-Lag, exclusive fullscreen, raw-input threads, OS sub-frame input, or click-to-photon latency numbers. Full measurements, caveats and machine specs: [`docs/PERF.md`](docs/PERF.md).

---

## Privacy & data disclosure

- **100% local and offline.** KovaX makes **no network requests** (no fetch/XHR/HTTP clients in runtime code), has **no telemetry**, **no accounts**, **no credentials**, **no shell commands**, and **no background processes**.
- **What is stored:** run summaries, per-second segments, settings used for the run, custom scenarios, routines, benchmark attempts and achievements in `plugin-data/kovax/kovax.db` (SQLite WAL); UI settings, favorites, recents and one queued unsaved run in Desktop plugin storage.
- **What the agent can do:** the six `kovax_*` tools read your local stats and can create/delete **custom** routines; `kovax_open` asks the Desktop half to navigate to KovaX. Slash `/aim` formats local data. Nothing leaves your machine.
- **Export:** Settings → Profile & Data → Export data downloads a JSON bundle of your runs and custom content.
- **Uninstall:** remove the plugin with `hermes plugins remove kovax`; delete `plugin-data/kovax/` if you also want your scores gone.

Catalog disclosure line: *Local aim-training game. The Desktop half renders a WebGL2 arena and stores settings/favorites in Desktop plugin storage; the Python half adds six stats/routine tools, a `/aim` command, a bundled skill and `/api/plugins/kovax/*` routes; runs/settings/custom content are stored in `plugin-data/kovax/kovax.db`. No network calls, telemetry, credentials, shell commands, or background processes. No affiliation with Nous Research, KovaaK's, or Aimlabs.*

---

## Verification

- `hermes plugins validate . --install-deps --json` → **16/16 checks, 0 errors, 0 warnings**; clean-copy validation identical.
- `hermes plugins doctor . --ci` → exit 0 (6 tools, 0 hooks, runtime discovery/registration OK).
- Desktop surface lint (real Hermes rules): **0 refusals, 0 review cues**.
- 105 JavaScript tests (58 engine + 37 cross-boundary scenarios + 10 Cursor-mode fallback), 10 offline app-flow UI tests, 119 Python backend tests and 26 Python integration tests (2 optional Hermes lint tests skip without a Hermes checkout). Full reports: [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md), [`docs/COMPLIANCE.md`](docs/COMPLIANCE.md), [`docs/PERF.md`](docs/PERF.md).
- Live Hermes Desktop verification on Hermes 1.0.3: plugin enabled, the `/kovax` page opened, Quick Play started in automatic Cursor mode, targets clicked (628 points, 3 kills, 100% accuracy), run saved as a PB, Esc pause/resume and Rematch verified; screenshots in [`docs/screenshots/live/`](docs/screenshots/live/).
- UI screenshots were captured from the real generated Desktop bundle, real React, real FastAPI backend and real WebGL2 through the repository's verification harness ([`tests/integration/harness/`](tests/integration/harness/)); live Hermes Desktop smoke evidence is recorded in the test report.
- Feature-by-feature status: [`docs/PARITY.md`](docs/PARITY.md).

---

## Development

```bash
# build Desktop bundle from src/desktop/*.js (header.js + core.js + render.js + app.js)
python build.py            # writes desktop/plugin.js
python build.py --check    # fails if the committed bundle is stale

# JavaScript tests (Node 22+; runs core, scenarios, cursor-fallback and app-flow suites)
npm test

# Python tests (Python 3.11+; install the test-only deps: pip install -r requirements-test.txt)
python -m unittest discover -s tests/python -t . -v
python -m unittest discover -s tests/integration -t . -v

# Hermes gates
hermes plugins doctor . --ci
hermes plugins validate . --install-deps --json
```

Source layout: `src/desktop/core.js` (pure deterministic engine), `src/desktop/render.js` (WebGL2 + Canvas2D HUD + WebAudio), `src/desktop/app.js` (React UI, SDK registration, input/perf loop), `src/desktop/header.js` (the only import block), `kovax_*.py` (store/analytics/shared core), `dashboard/plugin_api.py` (REST), `tools.py`/`schemas.py` (agent tools), `data/scenarios.json` (32 tasks), `data/routines.json` (6 routines). Contracts: [`docs/CONTRACTS.md`](docs/CONTRACTS.md); engine notes: [`docs/ENGINE.md`](docs/ENGINE.md); contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md).

---

## Scope & roadmap

**In 1.0.0:** everything listed under “What you get” above.

**Planned after 1.0:** deterministic replay/ghost with scrubbing and crosshair heatmap; adaptive difficulty and adaptive benchmark; staged workouts with stars/unlocks; draggable HUD editor; full keybind remapping; game-profile sensitivity presets; custom sound and crosshair image import; deeper scenario editor and 3D box-arena editor; offline pack hub; local percentile/rival packs; tournaments; split-profile head-to-head; CSV export; controller support; localization; monthly/yearly recap.

**Deliberately not included:** accounts/cloud sync, global leaderboards/anti-cheat, multiplayer/matchmaking, Workshop/marketplace, subscriptions/shop, Steam/overlay integration, NVIDIA Reflex/AMD Anti-Lag/exclusive fullscreen, game-branded content, cloud AI coaching. These need services, platform SDKs or data collection that conflict with a private, offline, single-player trainer.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup, tests and PR expectations. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md) and report security issues privately as described in [SECURITY.md](SECURITY.md).

## License

MIT © 2026 Elshayib. See [LICENSE](LICENSE). Security policy: [SECURITY.md](SECURITY.md). Changes: [CHANGELOG.md](CHANGELOG.md).
