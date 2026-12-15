# KovaX — Performance Evidence (`docs/PERF.md`)

All figures measured on the build machine on 2026-12-15 unless marked otherwise (final release
validation pass). Nothing here is a marketing claim; read “what 240 FPS means” and “what we cannot claim”
before quoting any number.

## Machine & display disclosure

| Item | Value |
|---|---|
| CPU | AMD Ryzen 5 7520U with Radeon Graphics — 4 cores / 8 logical processors |
| GPU | AMD Radeon(TM) Graphics (integrated; 512 MB reported adapter RAM; driver 32.0.21044.1004) |
| Display | 1920×1080 panel at **60 Hz** (`CurrentRefreshRate: 60`) |
| OS | Windows 11 Home Single Language, 10.0.26300, 64-bit |
| Node | v26.1.0 |
| Python (Hermes venv) | 3.11.16 |
| Browser harness | Headless Chromium via CDP, 1440×900 layout viewport, DPR 1, WebGL2 as `ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001506) Direct3D11 vs_5_0 ps_5_0, D3D11)` |

**The build machine display is 60 Hz.** Browser/Electron `requestAnimationFrame` is compositor-
synchronised, so the measured frame cadence here is ~60 FPS regardless of GPU capacity. We did
**not** measure 240 FPS and do not claim it.

## 1. Engine — 240 Hz fixed-step benchmark (reproduced)

Node microbenchmark around `mouseDelta + advance(1000/240) + occasional drainEvents` on
`src/desktop/core.js`, 5,000 timed steps per archetype after 500 warm-up steps (`performance.now()`
includes timer/scheduler overhead):

| Archetype | p50 µs/step | p95 µs/step | p99 µs/step | max sample µs | p99 as % of 4.167 ms budget |
|---|---:|---:|---:|---:|---:|
| static | 0.3 | 1.3 | 3.5 | 941.6 | 0.084% |
| popcorn | 0.6 | 2.5 | 8.6 | 282.2 | 0.206% |
| flick | 0.4 | 1.3 | 2.0 | 61.8 | 0.048% |
| track_smooth | 0.5 | 3.3 | 7.7 | 1,851.6 | 0.185% |
| track_reactive | 0.5 | 2.0 | 3.7 | 416.8 | 0.089% |
| switch | 0.4 | 1.9 | 3.0 | 477.0 | 0.072% |
| strafe_track | 0.5 | 0.7 | 3.3 | 338.6 | 0.079% |
| reflex | 0.3 | 1.8 | 4.3 | 221.1 | 0.103% |
| perception | 0.3 | 0.4 | 2.2 | 40.9 | 0.053% |

Worst p99 across archetypes: **0.0086 ms/step** (popcorn), ≈**0.21%** of the 4.167 ms 240 Hz frame
budget; worst p50 0.0006 ms. Occasional single-sample outliers up to ~1.9 ms appeared across 5,000
samples (GC/OS scheduling jitter, not steady-state engine cost). Target <0.10 ms/step → passes
by 1–2 orders of magnitude. Step budget = 1000/240 = **4.1667 ms**. `core.test.mjs` (58 tests incl.
the microbenchmark assertion) passes on the current tree (~0.65 s).

## 2. All 32 scenarios, 60 s each, simulated player

- Wall time: **830.6 ms** total (Node v26, one process) for 32 × 60 s = **460,800 fixed steps**
  including steering, input dispatch, 32 summary builds and 32×60-segment arrays.
- Per scenario: min **10.5 ms**, median **25.6 ms**, max **56.7 ms**.
- `node --test tests/js/scenarios.test.mjs` (37 tests incl. endless/duration/artifact compare)
  completes in ~**1.50 s**; `core.test.mjs` ~0.65 s; app-flow tests ~0.64 s.
- Sum of 32 reference-player scores: 305,282.7 points.

## 3. Bundle

| Metric | Value | Limit / target |
|---|---:|---|
| `desktop/plugin.js` (generated, committed) | **400,767 bytes** (391.4 KiB) | target <500 KiB, hard cap 16 MiB |
| Build check | up to date, 0 errors, 0 warnings | `python build.py --check` |
| Parse check | `node --check desktop/plugin.js` OK | ESM (`package.json` `type: module`) |
| Imports in bundle | only `@hermes/plugin-sdk`, `react`, `react/jsx-runtime` | allowlist enforced by build.py + integration test |
| Harness bundle (not shipped) | 450,652 bytes (real plugin.js + real React/ReactDOM + stub SDK) | `tests/integration/harness/dist/` (gitignored) |

## 4. Renderer — real WebGL2 harness evidence

Measured in the browser harness (`tests/integration/harness/`, 382,414-byte generated plugin.js at
the time of that pass; the final bundle is 400,726 bytes, real WebGL2 on the AMD Radeon iGPU via ANGLE/D3D11) by wrapping
`WebGL2RenderingContext.prototype` draw calls and `requestAnimationFrame`. Clean 7 s window of a
visible/focused 15 s Static Grid run (448 rendered frames, no hits):

| Metric | Measured |
|---|---|
| WebGL2 draw calls / frame (steady state) | **2** (1 background fullscreen triangle + 1 instanced target batch) |
| Draw-call histogram | 1 call: 136 frames (attach/countdown/teardown), 2 calls: 312 frames; **max 2** |
| Effects batch | one extra instanced draw is issued only when particles/tracers are active (code paths verified; 3 calls were seen in an earlier session with hit effects; the clean window had none) |
| Max instances in one instanced draw call | **3** (live targets in Static Grid); renderer caps 512 particles / 16 tracers (`render.js` `VR_MAX_PARTICLES = 512`) |
| Canvas backstore during gameplay | 1288×900 (1440×900 minus 152 px rail, DPR 1) |
| rAF callback duration (app frame work incl. sim + render submission + overlay, **CPU JS only**) | p50 **0.3 ms**, p95 **0.5 ms**, max **1.5 ms** (n=448) |
| rAF cadence | p50 **16.7 ms**, p95 **16.9 ms** → **~59.9/60 FPS**, locked to the 60 Hz display (n=447) |
| Overlay 2D ops | drawn every frame (HUD/crosshair/beam/hitmarker), not separately timed |

Caveat: an unfocused/hidden headless tab pauses rAF and the app's visibility handler pauses the
run (correct product behaviour); a separate page session that included hidden periods showed a
spurious 55 s rAF gap, so only the focused window above is used. rAF callback duration is JS work
inside the callback, not GPU execution or compositor latency. No 240 Hz display was available.

## 5. Backend latency (in-process FastAPI TestClient, 50 runs) — **target met after optimization**

Measured with `fastapi.testclient.TestClient` in the Hermes venv (Python 3.11), temp SQLite DB
seeded with the 32 reference runs, then 50 `POST /runs` (static-grid, unique `run_uid`s), bootstrap
and run-detail reads. Timing includes route validation, SQLite write/analytics/achievements/
serialization but **excludes** gateway/HTTP transport.

After earlier measurements showed the target missed (p95 34.65–35.30 ms, p50 28.55 ms), the
backend was optimized (store/analytics/core write and recomputation paths). Final release-tree
measurements, three independent 50-run runs:

| Endpoint | p50 | p95 | max | Target |
|---|---:|---:|---:|---|
| `POST /runs` (run 1, n=50) | 16.75 ms | **18.98 ms** | 20.81 ms | <30 ms p95 → **MET** |
| `POST /runs` (run 2, n=50) | 16.99 ms | **20.26 ms** | 21.53 ms | <30 ms p95 → **MET** |
| `POST /runs` (run 3, n=50, different seed builder) | 18.71 ms | **23.41 ms** | 24.49 ms | <30 ms p95 → **MET** |
| Direct core `submit_run` (run 3, n=50) | 13.82 ms | **16.70 ms** | — | — |
| `GET /bootstrap` (run 1 / run 2, n=30) | 29.55 / 28.90 ms | **33.30 / 32.18 ms** | 33.84 / 32.92 ms | no explicit target |
| `GET /runs/{id}` (run 1 / run 2, n=30) | 10.05 / 10.36 ms | **12.84 / 12.00 ms** | 13.83 / 12.78 ms | — |

Earlier post-optimization benchmark runs on a busier host showed a median p50 ~24.1 ms / median p95
~29.8 ms (occasional outliers to ~36 ms); the figures above are the final release-tree measurements.
Sample timing is dominated by analytics recomputation over stored runs + SQLite writes and will grow
with history; only ≤50-run DBs were profiled. No write happens during a run; bootstrap is fetched at
mount/focus.

## 6. Frame loop JS cost / what “240 FPS” means here

- **Simulation is fixed at 240 Hz** (`VX_STEP_MS = 1000/240`, accumulator in `advance`): at 60 Hz
  the app runs ~4 sim steps per rendered frame; on a 240 Hz display it runs one step + one render
  per frame (4.167 ms budget). Inputs mutate aim immediately (not deferred to the next step);
  rendering shows them on the next rAF.
- **On this machine**: measured cadence ~60 FPS (p50 16.7 ms, p95 16.9 ms) because the panel is
  60 Hz and Electron/browser rAF is vsync/compositor-limited. Frame-loop JS work is p50 0.3 ms /
  p95 0.5 ms per frame, far below the 16.7 ms 60 Hz budget.
- **On 240 Hz hardware** the same code would need GPU/compositor work under 4.167 ms per frame for
  actual 240 FPS; engine cost is p99 ≤0.009 ms/step, and observed steady GL draw calls are 2–3 per
  frame (effects batch adds one only while active), which is the right shape for that budget — but
  **actual 240 Hz rendering was not measured**, and GPU raster/compositor cost on a 240 Hz panel
  is unknown from this evidence.
- **What cannot be claimed:** NVIDIA Reflex, AMD Anti-Lag, exclusive fullscreen, raw-input
  threads, sub-frame OS mouse polling, click-to-photon latency, or any measured >60 FPS. The app
  exposes only app-level input→render timing (`inputLagMs`) and audio `baseLatency + outputLatency`
  when available, labelled as app-level.

## 7. Gaps in this performance evidence

- No 240 Hz display; no real 240 FPS measurement; GPU-only frame time not isolated (rAF callback
  and cadence only; no GPU timer queries; headless Chromium D3D11 may differ from packaged
  Electron).
- Backend latency measured in-process only, ≤50 runs; no gateway round-trip and no large-history
  profile.
- Particle/tracer max counts not sampled directly from `VR_render`'s internal `r.stats`; only GL
  boundary counts and code caps.
- No heap-growth/allocation profiler; zero-per-frame-allocation is asserted by code review and
  engine tests, not a live heap measurement.
- Live Hermes Desktop (Electron main/renderer, real pointer lock, host bridge) was not measured;
  all UI/browser figures come from the browser harness. Live Hermes Desktop gameplay was verified
  functionally in Cursor mode (`docs/TEST_REPORT.md` §4); frame cadence was not instrumented in the
  live Electron window.
