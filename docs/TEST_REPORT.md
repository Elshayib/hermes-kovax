# KovaX — Test & Verification Report (v1.0.0)

All figures below are from real command output on the release tree (Windows 11, Python 3.11.16,
Node v26.1.0; tests run from the repository root with `PYTHONDONTWRITEBYTECODE=1`).

## 1. Final gates

| Gate | Command | Result |
|---|---|---|
| JS core tests | `node --test tests/js/core.test.mjs` | **58 passed / 0 failed** |
| JS cross-boundary scenario tests | `node --test tests/js/scenarios.test.mjs` | **37 passed / 0 failed** |
| JS cursor-fallback tests | `node --test tests/js/cursor_fallback.test.mjs` | **10 passed / 0 failed** |
| App-flow tests (real `app.js`, offline) | `node --test tests/integration/app_flow.test.mjs` | **10 passed / 0 failed** |
| Build freshness | `python build.py --check` | **ok** — `desktop/plugin.js` up to date, **400,726 bytes**, 0 errors, 0 warnings |
| Generated bundle parses | `node --check desktop/plugin.js` | **ok** |
| Python backend tests | `python -m unittest discover -s tests/python -t .` | **119 passed / 0 failed** |
| Python integration tests | `python -m unittest discover -s tests/integration -t .` | **26 passed / 0 skipped / 0 failed** with Hermes source present; **24 passed / 2 skipped / 0 failed** in an offline CI-like environment (the 2 optional Hermes desktop-lint tests skip) |
| Hermes validation | `hermes plugins validate . --install-deps --json` | **ok: true**, **16/16 checks ok**, `warnings: []` → **0 errors, 0 warnings** |
| Hermes doctor | `hermes plugins doctor . --ci` | **exit 0** — runtime discovery, manifest parsing, import, registration passed; **6 tools, 0 hooks** |
| Clean-copy validation | `hermes plugins validate <clean copy> --install-deps --json` | **ok: true**, 16/16 checks ok, **0 warnings**; copy excludes caches, harness `dist/`, `node_modules`, `.git` |
| Local Hermes desktop lint | `tests/integration/test_hermes_surface.py` using the real Hermes desktop validator | **0 refusals, 0 review cues, 0 dir hits, 0 dir cues** (2 tests pass locally) |

CI (`.github/workflows/ci.yml`) runs the four JS suites, a fixture-diff guard, `build.py --check`,
`node --check`, both Python unittest discoveries (with `fastapi`, `httpx`, `pyyaml` installed for
tests only), and a no-`__pycache__`/`.pyc` check. Hermes CLI validation/doctor and live Desktop
checks require a local Hermes checkout and are documented in `docs/COMPLIANCE.md`.

## 2. Automated test coverage

### JavaScript engine & scenarios (`tests/js/`)
- `core.test.mjs` (58): sensitivity/FOV/cursor clamp, look rotation, `VX_project`/`VX_aimPoint`,
  orb + dummy head/body hits, all 9 archetypes, determinism (same seed/inputs → identical summary
  and events), scoring/combo/speed/headshot/floor, over/underflick, tracking
  accuracy/error/smoothness/kill, reflex/perception early/wrong/timeout/correct, strafing,
  segments, endless/manual finish, pause, event ordering/payloads, malformed-input robustness,
  seeded 60 s scripted bot runs for each archetype, and the `advance` microbenchmark.
- `scenarios.test.mjs` (37): all **32 built-in scenarios** run for 60 s at 240 Hz with a
  deterministic simulated player; asserts completion at exactly 60000 ms, finite summaries,
  score/accuracy ranges, archetype invariants, segment sums, spawn sanity, all 32 ids, 9 ordered
  benchmark ids, determinism, endless finish and 15/30/60/120 s durations. It compares against
  `tests/integration/fixtures/reference_summaries.json` and only rewrites it when
  `UPDATE_FIXTURES=1` is explicitly set; CI also runs `git diff --exit-code` on the fixture.
- `cursor_fallback.test.mjs` (10): `setCursorNDC` semantics, all 9 archetypes in cursor camera,
  spawn/motion bounds, flick away-from-cursor respawn, switch/tracking NDC paths, tracking
  kills/respawns, strafe disabled, cursor-mode determinism.

### App-flow tests (`tests/integration/app_flow.test.mjs`, `tests/integration/helpers/app_harness.mjs`)
Loads the **real `src/desktop/app.js`** into Node via a small mini React-hooks/jsx renderer and SDK
stand-ins, then drives real UI logic against an in-test fake controller and mock REST layer
(offline, no npm dependencies):
1. Free-play Results: no "Daily Spark complete" banner even if the server returns a completed
   `daily` object; buttons exactly `Rematch` + `Back`.
2. Daily Results banner only when `mode === 'daily' && daily.completed`; routine Results renders
   `Rematch`, `Next in routine: …`, `Back`.
3. Benchmark Results: no `Rematch`; Next disabled as `Saving…` while saving, enabled after save
   with `Next benchmark task` / `View benchmark results`.
4. Full-page Quick Play → free Results: picks the least-recently-played built-in, saves in the
   background, hides the Daily banner, treats permanent 400 `validation_error` as non-retryable and
   transient 503 as queued with Retry.
5. Full-page benchmark save round-trip: order enforced; Next waits for save and advances to the
   server's next task; zero out-of-order 409s.
6. History nav: fetches `/runs?limit=50`, persists `ui_v1.view`, opens run detail via `GET /runs/{id}`
   with metrics, momentum chart and sensitivity used.
7. Custom-only pill semantics and `aria-pressed` state; mapped pills carry keys.
8. Quick Play helper picks deterministically from built-ins only; registration exposes `/kovax`
   nav route and palette entries.
9. Retry policy: 400/404/409/validation/out_of_order/duplicate are non-transient;
   503/429/408/network/timeout/null are transient.
10. Cursor-mode fallback shows the Stage notice and pause hint, replacing the lock error.

### Python backend (`tests/python/`)
- Store migrations/CRUD/dedupe/concurrency, analytics normalization, pillars, tiers, PB, streak,
  weekly goal, achievements, coach recommendations, custom encode/decode with tamper/oversize
  rejection, API routes (health, bootstrap, runs, benchmarks, daily, routines, custom, profile,
  export, error envelopes, body caps, NaN/Infinity rejection, idempotency), tool handlers returning
  JSON strings and never raising, shared single-instance core/DB across entrypoints, concurrent
  benchmark start/submit guards. **119 passed.**

### Python integration (`tests/integration/`)
- `test_flows.py`: all 32 reference summaries through `POST /runs` on the real FastAPI router
  with a temp data dir; asserts `daily is null` for free/benchmark/routine runs, PB/rating
  persistence, idempotent duplicates, read routes, benchmark start/resume/order/409/abandon,
  Daily Spark completion/streak/replay, routine validation, Custom Lab CRUD/clamps/share
  codes/tamper/in-use guard, shape whitelist per kind, ASCII-kebab ids, tool handlers with
  garbage input, profile and recommendation endpoints.
- `test_package.py`: required files, `desktop/` = exactly `plugin.js`, no symlinks/binaries/
  archives/pyc, bundle <500 KiB, header import allowlist, local forbidden-pattern rules 0/0, build
  regeneration byte-identical, JSON validity, 32/9/6 scenario/benchmark/routine consistency,
  manifest/schema/tool alignment, skill frontmatter, no outbound network APIs in runtime source or
  generated bundle, fixture coverage.
- `test_hermes_surface.py`: real local Hermes desktop lint (skips cleanly with no Hermes checkout).
- **26 tests total** (24 pass + 2 skips in offline CI-like mode; 26 pass with Hermes present).

## 3. Browser harness & screenshots

`tests/integration/harness/` loads the unmodified generated `desktop/plugin.js` + real
React/ReactDOM + real FastAPI router + real WebGL2 (headless Chromium via CDP) with only the SDK
components/context and pointer-lock shim substituted. Screenshots `docs/screenshots/01–09.png` are
real rendered captures from that harness; seeded reference summaries have no per-second segments,
so the History detail screenshot says "No per-second data for this run" (seed-data artifact).
Live captures from the running Hermes Desktop are in `docs/screenshots/live/` (cropped to the app
area). None are mockups or AI images.

## 4. Live Hermes Desktop verification

Verified in the running Hermes Desktop (Hermes 1.0.3) with the agent and Desktop halves enabled:

- Opened KovaX from the sidebar → Quick Play (60 s) → Stage; Start click #1 showed the pointer-lock
  retry notice; Start click #2 entered automatic Cursor mode and started the countdown and run.
- Live run: timer counting, 3 targets, crosshair at the cursor; target clicks killed them (score
  204 → 628, combo x3, accuracy 100%).
- Run completed at 60 s; Results showed "Saved", Static Grid, Free play 60 s Clicking, Score 628
  "New PB!", Accuracy 100.0%, Kills 3, Hits/shots 3/3, Misses 0, Max combo 3, chart, coach insight,
  achievements First Contact and Personal Best x5, Rematch + Back.
- Esc in the live run opened Paused with Cursor-mode resume/restart wording; Resume continued the
  timer. Rematch started a fresh run immediately in Cursor mode. Quit returned to Home with updated
  Recent run / PB / grade / weekly goal / skill radar.
- Screenshots: `docs/screenshots/live/01..04`.
- Caveat: stock Hermes Desktop denies `pointerLock`, so the first run needs two Start clicks (raw
  attempt, then plain attempt → automatic Cursor mode); later runs and Rematch need one click. The
  plain pointer-lock success path is harness-tested only.

## 5. Known limits & manual QA residual

1. **Plain pointer-lock success path untested live on stock Hermes Desktop** (host denies
   `pointerLock`); covered by tests/harness only.
2. **240 FPS not measurable on the validation machine's 60 Hz panel**; 240 Hz display/GPU budget,
   Reflex/anti-lag and exclusive fullscreen remain unverified/out of scope (`docs/PERF.md`).
3. **Human manual QA checklist** (audio, fullscreen, light/dark themes, keyboard-only nav, every
   scenario live) is not exhaustively covered; automated/harness tests and the live Cursor-mode
   smoke cover the primary flows.
4. **Par calibration** is relative to one scripted simulated player, not human rating data.

## 6. Test hygiene notes

- `tests/js/scenarios.test.mjs` never rewrites the committed fixture unless `UPDATE_FIXTURES=1`
  is set; CI fails on an unexpected fixture diff.
- Tests use temp directories and env-relative paths only; no personal paths or machine names.
- No tracked file is mutated by running the test suite.
