# KovaX 1.0 — Scope & Status

Status of the 1.0.0 release against the product scope in the README and CHANGELOG. Statuses are
**Implemented**, **Partial** (what is missing is stated), **Post-1.0 roadmap**, or **Out of scope**.
Evidence paths refer to files, tests and screenshots in this repository. Where implementation and
interface notes differ, `docs/CONTRACTS.md` documents the frozen interfaces.

## 1. 1.0 scope areas

### 1. Game core — **Implemented**
- 9 archetypes (`static, flick, popcorn, switch, track_smooth, track_reactive, strafe_track,
  reflex, perception`): `src/desktop/core.js`, `data/scenarios.json`; 32 scenarios simulated
  60 s in `tests/js/scenarios.test.mjs` (37 tests); `tests/js/core.test.mjs` (58 tests).
- 32 original scenarios, 3 shapes (orb/diamond/dummy head+body), static/moving/expiring/shrinking
  targets, headshots (`headhunter-switch`, integration persistence test), strafing, cue-matching
  perception, endless (9 archetypes + API acceptance), countdown/pause/restart/quit.
- Evidence: `docs/ENGINE.md`, `tests/js/core.test.mjs`, `tests/js/scenarios.test.mjs`,
  `tests/integration/test_flows.py`, `docs/screenshots/04-gameplay.png`.

### 2. Input & aim model — **Implemented; live verified in Cursor mode (raw pointer lock harness-only)**
- Pointer lock with `unadjustedMovement` + plain fallback; when both fail, automatic **Cursor mode**
  fallback (`docs/CONTRACTS.md` §3.1): fixed camera, OS pointer aims via `engine.setCursorNDC`,
  Esc pauses, Resume/Restart stay in Cursor mode, session-sticky. Exactly one mouse-move channel:
  `pointerrawupdate` when available, otherwise `mousemove` with **coalesced-event replay**
  (`getCoalescedEvents()`, in order, falling back to the event) — `src/desktop/app.js`; raw
  `movementX/Y`; cm/360 + DPI + per-axis multipliers + FOV; simulated input lag queue; cursor vs look
  conversion; A/D strafing (pointer-lock mode); live sensitivity test; ADS N/A.
- Verified by source review; core/scenario/cursor-fallback tests cover aim math and all 9 kinds in
  cursor plane. **Live Hermes Desktop verified** the automatic Cursor-mode fallback, gameplay, save,
  pause/resume and rematch (`docs/TEST_REPORT.md`). Stock Hermes Desktop denies `pointerLock`, so
  the plain pointer-lock success path remains harness-tested only.

### 3. Renderer — **Partial**
- Implemented: WebGL2 instanced billboards (`orb/diamond/dummy`, glow/outline/hit flash),
  procedural background, additive particles (512 pool) and tracers (16 pool), 2D overlay with
  crosshair, hitmarker, tracking beam, HUD; 5 arena themes; 4 colour-vision palettes + custom;
  reduced motion; adaptive resolution (never raises in a run); manual resolution/FPS cap;
  fullscreen Focus Mode; perf instrumentation. Evidence: `src/desktop/render.js`,
  `docs/PERF.md`, `docs/screenshots/04-gameplay.png`.
- **Missing:** a 2D-overlay **aim trail** is not implemented (`src/desktop/render.js` draws
  crosshair, hitmarker, tracking beam and HUD only).

### 4. Audio — **Implemented in code; manual/live check outstanding**
- All synthesized, no external assets: `hit, headshot, kill, miss, expire, wrong, early,
  countdown, go, complete, pb, click, ui` (`src/desktop/render.js` `VA_play`); master/effects/UI
  sliders + mute. `complete`/`pb`/`click`/`ui` cues are wired in `src/desktop/app.js`;
  `VA_latencyMs` is sampled (~1 s) and `inputLagMs` is surfaced in the HUD perf strip;
  `latencyHint:'interactive'` and unlock on gesture. No automated audio test (headless); a
  manual/live audio check remains.

### 5. Play (Home, Play, Quick Play, Scenarios, Detail, History, Pause, Results) — **Implemented; live verified**
- Home/Play dashboard: greeting, grade/tier, Start Warmup, Daily Spark (completed/replay states),
  weekly goal, radar, recommended session, recent runs, PBs; **Quick Play** card ("One click, 60
  seconds", `Quick Play (60s)`, deterministic least-recently-played built-in from a mixed shortlist
  `KX_pickQuickPlay`) and palette command `cmd-quickplay`.
- Scenario Library: search, categories, Favorites, Recent, **Custom only** pill with correct
  on/`aria-pressed` semantics, sort, PB/plays/benchmark badges. Scenario Detail: description, coach
  cue, PB, history, duration chips 15/30/60/120/Endless, Start, Tune in Lab, Favorite. Daily Spark.
  Pause/Results: free results = Rematch + one Back, no Daily banner; benchmark = Next (disabled
  while saving) + Back, no Rematch; routine = Rematch + Next in routine + Back; benchmark Next
  awaits save and advances to the server's next task; permanent 4xx responses are not
  queued/retried.
- **Run History + detail:** dedicated `History` rail view lists runs via `GET /runs?limit=50`
  (all-scenario filter, Refresh) and opens a run inspector via `GET /runs/{id}` (metrics tiles,
  momentum, settings used: cm/360, DPI, X/Y, FOV, sim lag, Play again, Close); run-detail envelope
  unwrapping fixed in `src/desktop/app.js`; `ui_v1` persists the last non-game view. Evidence:
  app-flow tests, `docs/screenshots/09-history.png`.

### 6. Training structures — **Partial**
- Implemented: 9-task Benchmark (fixed order, nine tiers, progress, history, resume active attempt,
  abandon, next-tier requirement, task ratings, completion on 9th, concurrency-guarded starts/
  submits); 6 built-in routines + custom routine authoring (items/duration/reps, add/remove/
  reorder, duplicate/edit/delete); routine runner; Daily Spark date-seeded scenario/seed/
  completion/streak/replay; favorites/recents. Evidence: `src/desktop/app.js`, `kovax_core.py`,
  `tests/python/test_concurrency.py`, integration tests, `docs/screenshots/06-benchmark.png`.
- **Missing/Deviation (contract-allowed):** there is no separate 5-second rest / "Up next" overlay;
  handoff happens via Results' "Next in routine: …" button. `docs/CONTRACTS.md` §5 explicitly
  permits Results to serve as the rest screen.

### 7. Analytics & progression — **Implemented**
- Full engine summary persisted; 8-axis radar (best-3-of-60-days pillar weighting, consistency,
  overall, grade/tier); benchmark tier; weekly minutes/streak; 18 server-side achievements;
  deterministic rule-based coach recommendations/insights; momentum chart + PB line; Results
  rating/PB/achievements/insights; Progress ranges 7/30/90/all, volume/accuracy charts, category
  table, radar, recent PBs, streak calendar, achievements, insights. **Run history with detail
  view** is implemented in the UI and backed by tested `GET /runs`, `GET /runs/{id}`. Evidence:
  `kovax_analytics.py`, `tests/python/test_analytics.py`, `tests/integration/test_flows.py`,
  app-flow tests, screenshots 01/05/06/09.

### 8. Custom Lab — **Implemented**
- Clone any built-in base, tune whitelisted knobs per kind (server clamps), duration, shape only
  for `reflex|perception|static|flick` (per-kind whitelist enforced server-side), live summary,
  save/edit/delete/play in Free Play, share code `KVX1-…` (zlib + SHA-256 checksum, strict
  validation/tamper reject), import preview, custom routines; ASCII-kebab ids. Evidence:
  `src/desktop/app.js`, `kovax_core.py`, share-code/custom tests, integration custom shape/ASCII
  tests, `docs/screenshots/08-custom-lab.png`.

### 9. Settings — **Partial**
- Implemented: sensitivity/DPI/per-axis, FOV, simulated input lag, countdown toggle, crosshair
  editor, target palette, outline/glow, 5 arena themes, particles, shake, reduced motion, hide HUD
  + HUD toggles, audio master/effects/UI/mute, resolution auto/50/75/100, FPS cap
  display/60/120/144/165/240/360, fullscreen Focus Mode, profile name + weekly goal, per-section
  resets plus global "Reset all settings", Export data (JSON); settings persist in `ctx.storage`
  `settings_v1`. Evidence: `src/desktop/app.js`, `docs/screenshots/07-settings.png`,
  bootstrap/integration tests.
- **Missing:** target shape is per-scenario and in Custom Lab, not a global Settings control.
  Profile name/goal has no reset control.

### 10. Hermes integration — **Implemented; live verified**
- Full page route `/kovax`, sidebar nav (incl. History), 6 palette commands, `/aim` slash command +
  subcommands (incl. quick play), 6 agent tools, bundled `aim-training` skill, `trainer.open`
  request handler, live settings/data via `ctx.rest`/`ctx.storage`, `ctx.onDispose` tears down the
  controller, rail navigation exits an active game; no network/socket APIs. Invalid `custom-*` ids
  are rejected against the store in tools/`/aim`. Evidence: refs in `docs/COMPLIANCE.md`,
  `tests/python/test_tools.py`, integration tests.
- **Live verified:** `/kovax` page via the sidebar, backend connection, Quick Play, results save,
  pause/resume, rematch, Quit/Home update (`docs/TEST_REPORT.md`, `docs/screenshots/live/`).
  Palette commands and `trainer.open` from an agent turn are covered by tests/harness rather than
  an exhaustive live walkthrough.

### 11. Quality — **Implemented; manual checklist residual**
- Delivered: `tests/js/scenarios.test.mjs` + simulated player (37 tests, fixture compared not
  rewritten by default; `UPDATE_FIXTURES=1` to regenerate), `tests/js/cursor_fallback.test.mjs`
  (10 tests), **10 offline app-flow tests executing real `app.js` UI logic**
  (`tests/integration/app_flow.test.mjs` + harness), integration tests (**26 total; 2 optional
  Hermes desktop-lint tests skip when a Hermes checkout is absent**), backend tests (119 pass incl.
  `test_concurrency.py`), CI workflow, `.gitignore`, docs (`TEST_REPORT`, `PERF`, `COMPLIANCE`,
  `PARITY`, `CONTRACTS`, `ENGINE`), 9 real harness screenshots `docs/screenshots/01–09` + 4 live
  Hermes Desktop captures `docs/screenshots/live/`, `README.md` (with non-affiliation disclaimer),
  `CHANGELOG.md`, `LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`.
- Released: public repo `https://github.com/Elshayib/hermes-kovax`, tag `v1.0.0`, and a catalog
  submission to `NousResearch/hermes-agent` (`plugin-catalog/kovax.yaml`).
- Residual: human manual QA checklist items not exhaustively exercised live (audio, fullscreen,
  light/dark themes, keyboard-only nav); raw/plain pointer-lock success path harness-only.
- Backend `POST /runs` p95 latency target **met** after optimization (final p95 19.0–23.4 ms,
  p50 16.8–19.4 ms; `docs/PERF.md` §5).

## 2. Post-1.0 roadmap (not v1.0 requirements)

Deterministic run replay/ghost + crosshair heatmap; adaptive difficulty/adaptive benchmark; staged
workout stars/unlocks; HUD drag/resize editor; full keybind remapping; game-profile sensitivity
presets; custom sound import; user image crosshair import; deeper scenario editor (per-axis motion,
multi-phase, abilities), 3D box-arena editor; offline pack hub; percentile population/rival packs;
tournaments; split-profile head-to-head; CSV export; controller support; localization;
monthly/yearly recap.

## 3. Explicitly out of scope (not expected, not built)

Accounts/cloud sync; global leaderboards/anti-cheat; multiplayer/matchmaking;
Workshop/marketplace/moderation; subscriptions/shop/cosmetics; Steam achievements/overlay;
NVIDIA Reflex / AMD Anti-Lag / exclusive fullscreen; game-branded maps/scenarios; AI-cloud coach.
Local replacements in v1.0: share codes, local ranks/tiers, routines, deterministic rule-based
coach. No network/telemetry code exists (asserted by
`tests/integration/test_package.py::test_no_network_apis_in_runtime_source`).

## 4. Honest summary

- Strong v1.0 coverage across the 11 scope areas: **8 fully implemented** (game core, input/aim
  model incl. live-verified Cursor fallback, audio [code; manual check], play incl. Quick Play +
  History, analytics, Custom Lab, Hermes integration, quality/release pack), **3 partial**: renderer
  (no aim trail), training structures (routine rest via Results, contract-allowed), settings
  (target shape per scenario/Custom Lab, not global).
- Live Hermes Desktop smoke verified the primary flow; residual items are the human manual QA
  checklist, the harness-only plain pointer-lock path, and the design partials above.
- No missing/broken behaviour is hidden: all partials and unverified paths are reported; every
  automated gate passes on the shipped tree; `POST /runs` p95 target is met.
