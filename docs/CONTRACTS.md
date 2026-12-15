# KovaX — Frozen Implementation Contracts (v1.0.0)

This file documents the frozen interfaces between the engine, renderer/audio, Desktop app, Python backend, and agent tools for v1.0.0. Internal implementation details are free unless frozen here.

Conventions: plugin id / manifest name / dashboard name / Desktop id = `kovax`; display name = `KovaX`; version = `1.0.0`; license MIT. REST base = `/api/plugins/kovax` (`ctx.rest('/path')` is already namespaced). Times in ms unless suffixed `_s`; angles in degrees at API boundaries, radians only inside engine math if convenient; all numbers finite.

---

## 1. Source layout and naming

| Area | Files |
|---|---|
| Core engine | `src/desktop/core.js`, `tests/js/core.test.mjs`, `docs/ENGINE.md` |
| Renderer & audio | `src/desktop/render.js` |
| Python backend | `plugin.yaml`, `__init__.py`, `schemas.py`, `tools.py`, `kovax_store.py`, `kovax_analytics.py`, `kovax_core.py`, `data/scenarios.json`, `data/routines.json`, `skills/aim-training/SKILL.md`, `dashboard/manifest.json`, `dashboard/plugin_api.py`, `tests/python/**` |
| Desktop app & build | `src/desktop/header.js`, `src/desktop/app.js`, `build.py`, `package.json`, `desktop/plugin.js` (generated) |
| Tests & docs | `tests/integration/**`, `.github/workflows/ci.yml`, `.gitignore`, `README.md`, `CHANGELOG.md`, `SECURITY.md`, `docs/**`, `docs/screenshots/**` |

### 1.1 JS source/build rules

- `src/desktop/header.js` is the ONLY source with imports. It may import only from `@hermes/plugin-sdk`, `react`, `react/jsx-runtime` (exact specifiers). No JSX anywhere (use `jsx`/`jsxs`; a `h`/`hs` key helper as in the reference plugin is recommended). No TypeScript.
- `core.js`, `render.js`, `app.js` have **no import statements**. `core.js` uses `export function` / `export const` for Node tests; `render.js` and `app.js` should not use `export` (top-level declarations are shared in the bundle). Build strips a leading `export ` from `core.js` lines only.
- Top-level names are global in the generated bundle: prefix all module-level identifiers: core `VX_` (or local inside functions), renderer `VR_`, audio `VA_`, app/UI `Kovax` / `KX` / table-driven data with unique names. **No top-level name may be declared in more than one file.** Avoid generic names like `ID`, `h`, `cx`, `clamp` at top level.
- Build: `python build.py` emits `desktop/plugin.js` = `header.js` + `core.js` + `render.js` + `app.js` + `\nexport default KOVAX_PLUGIN;\n` with a short banner. `build.py --check` exits non-zero if regenerated output differs from the committed file, if a source module contains an `import` (outside header), if header has disallowed specifiers, or if generated output contains a forbidden desktop-surface pattern (use a local copy of the rules: no `eval(`, no `new Function(`, no dynamic `import(`, no URL-scheme import, no script-tag markup, no `document.querySelector(... [data-slot|tour|sidebar|testid])`, no document.body MutationObserver childList/subtree, no `webview` element creation). Target generated size < 500 KiB; hard cap 16 MiB.
- `app.js` must define `const KOVAX_PLUGIN = { id: 'kovax', name: 'KovaX', register(ctx) { ... } }`; no `export default` in source.
- Generated `desktop/plugin.js` is committed. Do not hand-edit it.

---

## 2. Scenario schema and content

`data/scenarios.json` shape:

```json
{
  "schema_version": 1,
  "benchmark_order": ["static-grid", "flick-gate", "popcorn-rush", "micro-flick", "smooth-orbit", "reactive-strafe", "switchyard", "strafe-duel", "reflex-gate"],
  "scenarios": [ { ...scenario... } ]
}
```

Scenario fields: `id` (kebab-case, unique), `name`, `category` one of `clicking|flicking|tracking|switching|precision|reaction|speed|perception`, `kind` one of `static|flick|popcorn|switch|track_smooth|track_reactive|strafe_track|reflex|perception`, `camera` `look|cursor`, `shape` `orb|diamond|dummy`, `difficulty` 1–5, `description` (1–2 sentences), `coach_tip`, `tags` (string array), `duration_s` (default 60 for built-ins), `pillars` object mapping pillar keys to weights that sum to 1.0 (±0.001), `par_rate` positive number (expected raw score per 60 s for a competent player; tune from simulation; typically 4,000–20,000), `benchmark_order` (optional int = position in benchmark_order; must match the list), `params`, `scoring`.

Pillar keys (8): `flicking, clicking, tracking, switching, precision, reaction, speed, consistency`. Scenarios may weight any subset except `consistency` (server-computed; scenario pillars must not include it, weights sum to 1 across the other 7).

`params` keys and bounds (defaults in parentheses; engine applies defaults when missing):

| Key | Type / range | Meaning |
|---|---|---|
| `count` | int 1–6 (3) | simultaneously alive targets (static/popcorn/switch/perception options); ignored → 1 for flick/tracking/reflex |
| `pattern` | `grid|random|cluster|single|orbit|zigzag|bounce` (`random`) | spawn arrangement / tracking path |
| `radius_deg` | float 0.4–6.0 (2.2) | target angular radius |
| `lifetime_ms` | int 0–10000 (0) | 0 = until hit/end; used by popcorn, reflex, perception |
| `shrink` | float 0–0.8 (0) | popcorn: fraction of radius removed linearly by expiry |
| `speed_deg_s` | float 0–35 (0) | movement speed for switch/tracking |
| `turn_ms` | int 150–2000 (700) | reactive/switch direction-change interval |
| `turn_jitter_ms` | int 0–800 (250) | ± jitter on turn interval |
| `respawn_ms` | int 0–1000 (120) | delay before replacement/next round |
| `spawn_cone_deg` | float 5–180 (35) | look mode yaw half-cone around current aim; 180 = anywhere 360° |
| `pitch_min_deg` / `pitch_max_deg` | -75..0 / 0..75 (-22 / 22) | vertical spawn band |
| `region_half_width_deg` / `region_half_height_deg` | float 2–40 / 2–30 (12 / 8) | tracking/switch motion box half-extents |
| `distance` | float 5–80 (20) | world distance (cursor plane depth or look radius) |
| `min_sep_deg` | float 0–40 (5) | minimum angular separation from aim/other targets at spawn |
| `delay_min_ms` / `delay_max_ms` | int 150–3000 / 150–4000 (450 / 950) | reflex/perception pre-round wait |
| `cue_choices` | int 2–5 (3) | perception colour count |
| `cue_count` | int 1–2 (1) | number of matching options |
| `track_hp_ms` | int 0–10000 (0) | 0 = never dies; else on-target firing ms to kill tracking target |
| `body_hp` | int 1–5 (2) | dummy body hits required (head always kills) |
| `player_strafe` | bool (false) | look-mode click/track: A/D moves camera laterally |
| `player_speed` | float 0.5–8 (3.0) | units/s lateral speed |
| `lane_half_width` | float 0.5–5 (2.2) | lateral clamp ± units |

`scoring` keys (defaults): `hit` 100, `kill` 50, `precision_max` 60, `combo_step` 2 (percent per combo point), `combo_cap` 20, `miss` -25, `expire` 0, `wrong` -100, `early` -50, `speed_par_ms` 0, `speed_bonus_max` 0, `track_tick` 40 (points per second while firing on target), `track_precision_max` 20 (extra % at precision 1), `headshot_bonus` 50.

Built-in IDs must be exactly these 32 (names in parentheses; settings tuned by backend agent, guided by category/difficulty and validated by simulation):

| id | name | kind | camera | shape | category | benchmark |
|---|---|---|---|---|---|---|
| `static-grid` | Static Grid | static | cursor | orb | clicking | ★1 |
| `static-micro` | Static Micro | static | cursor | orb | precision | |
| `static-wide` | Static Wide | static | cursor | orb | clicking | |
| `popcorn-rush` | Popcorn Rush | popcorn | cursor | orb | clicking | ★3 |
| `popcorn-panic` | Popcorn Panic | popcorn | cursor | orb | clicking | |
| `popcorn-long` | Popcorn Long | popcorn | cursor | orb | clicking | |
| `popcorn-precision` | Popcorn Precision | popcorn | cursor | orb | precision | |
| `flick-gate` | Flick Gate | flick | look | orb | flicking | ★2 |
| `flick-wide` | Flick Wide | flick | look | orb | flicking | |
| `flick-360` | Flick 360 | flick | look | orb | flicking | |
| `micro-flick` | Micro Flick | flick | look | orb | precision | ★4 |
| `elevated-flick` | Elevated Flick | flick | look | orb | flicking | |
| `smooth-orbit` | Smooth Orbit | track_smooth | look | orb | tracking | ★5 |
| `smooth-strafe` | Smooth Strafe | track_smooth | look | orb | tracking | |
| `reactive-strafe` | Reactive Strafe | track_reactive | look | orb | tracking | ★6 |
| `reactive-chaos` | Reactive Chaos | track_reactive | look | orb | tracking | |
| `control-track` | Control Track | track_reactive | look | orb | precision | |
| `micro-track` | Micro Track | track_reactive | look | orb | precision | |
| `long-track` | Long Track | track_smooth | look | orb | tracking | |
| `switchyard` | Switchyard | switch | look | orb | switching | ★7 |
| `switch-sprint` | Switch Sprint | switch | look | orb | switching | |
| `headhunter-switch` | Headhunter Switch | switch | look | dummy | precision | |
| `evasive-switch` | Evasive Switch | switch | look | orb | switching | |
| `strafe-duel` | Strafe Duel | strafe_track | look | orb | speed | ★8 |
| `strafe-shots` | Strafe Shots | switch | look | orb | speed | |
| `strafe-sprint` | Strafe Sprint | strafe_track | look | orb | speed | |
| `reflex-gate` | Reflex Gate | reflex | cursor | orb | reaction | ★9 |
| `reflex-snap` | Reflex Snap | reflex | look | orb | reaction | |
| `reflex-hold` | Reflex Hold | reflex | look | orb | reaction | |
| `color-match` | Color Match | perception | cursor | orb | perception | |
| `color-match-plus` | Color Match Plus | perception | cursor | orb | perception | |
| `odd-signal` | Odd Signal | perception | cursor | orb | perception | |

Guidance: clicking scenarios pillar-clicking dominant; flick → flicking; micro/precision → precision; tracking → tracking; switching → switching; speed → speed; reflex → reaction; perception → reaction 0.5 + precision 0.5 (or clicking 0.5). `Headhunter Switch` must use `shape: "dummy"` and `body_hp: 2`. `Strafe Shots` uses `kind:"switch", player_strafe:true, player_speed:3.0`. `Strafe Duel`/`Strafe Sprint` use `kind:"strafe_track", player_strafe:true`. Perception defaults `respawn_ms: 250`. Reflex/perception use `camera:"cursor"` (Reflex Snap/Hold use look). Static/clicking likely `pattern:"grid"` for Static Grid/Static Wide, random/cluster for Popcorn. Popcorn `lifetime_ms` 900–2600 with `shrink` 0.2–0.5. Ensure `delay_max_ms > delay_min_ms`. `par_rate` must be a plausible raw score per 60 s; backend should check with a quick simulation note (not blocking if simulation not runnable, but QA/Reviewer will validate scores are sane: rating for typical seeded runs should not be 0 or 100).

`data/routines.json`: `{ "schema_version":1, "routines":[ {"id":"builtin-warmup","name":"Quick Warmup","description":"...", "items":[{"scenario_id":"static-grid","duration_s":30,"rounds":1}, ...]}, ... ] }`. Six built-ins with ids `builtin-warmup`, `builtin-flick`, `builtin-tracking`, `builtin-precision`, `builtin-switching`, `builtin-ranked` (names Quick Warmup, Flick Lab, Tracking Endurance, Precision Reset, Switch Speed, Ranked Ready). Each 3–6 items, scenario IDs valid, durations in [15,30,45,60,90,120], rounds 1–3. Each routine totals 3–6 minutes.

---

## 3. Core engine contract (`src/desktop/core.js`)

Exports (exact names; build strips `export `):

```js
export const VX_STEP_MS = 1000 / 240;
export function VX_createEngine(options) -> engine;
export function VX_project(view, wx, wy, wz, out) -> out;   // out: {x,y,z,visible} NDC x/y, view-space depth z, visible z>0.05
export function VX_aimPoint(view, dist, out) -> out;        // out: {x,y,z} world point along aim direction
```

`options`: `{ scenario, seed, mode, durationMs, sensitivity, aspect }`.
- `scenario`: full scenario object from §2 (engine reads `id, kind, camera, shape, params, scoring`; missing params/scoring keys use defaults).
- `seed`: uint32 integer. `mode`: string. `durationMs`: number ≥ 0 (`0` = endless). `sensitivity`: `{cm360=30, dpi=800, xMult=1, yMult=1, fovRef=103}` (clamp: cm360 5–100, dpi 100–32000, mult 0.25–2, fov 70–130). `aspect=16/9`.

Engine object methods:
- `configure({aspect?, sensitivity?})` — updates aspect/sensitivity; allowed while running (aspect changes update FOV/projection immediately; setting recorded in summary is latest values).
- `start()` — reset to a fresh run and enter `running`; spawn initial targets/round. Callable after completion.
- `advance(dtMs)` — no-op unless running and not paused. Adds `min(dtMs, 100)` to accumulator; consumes whole fixed steps (`VX_STEP_MS`); completion checked after each step (`elapsedMs >= durationMs` when `durationMs > 0`). If completed, `phase='complete'`, elapsed set to `durationMs`, final partial segment (if >0 ms since last boundary) pushed, `complete` event emitted with summary reference.
- `finish()` — if running: finalize elapsed at current value (not beyond accumulated simulated time), push final partial segment if needed, complete. No-op otherwise.
- `setPaused(bool)` — pause flag; `advance` no-ops when paused.
- `mouseDelta(dx, dy)` — raw mouse counts (already accumulated deltas from one or more events). Only affects aim when running (still updates cursor/look while paused? no — ignore unless running and not paused). Applies immediately (not deferred to next step).
- `fireDown()` — only if running/not paused and primary not already down; sets primary down, increments `clicks`; for click/reflex/perception resolves a shot immediately; for tracking kinds sets `firing=true` (no discrete shot).
- `fireUp()` — clears primary/firing.
- `keyDown(code)`, `keyUp(code)` — only `'KeyA'` / `'KeyD'`; no effect outside look mode with `player_strafe`; keys tracked independently; cleared on start.
- `getView()` → **pooled** object `{x,y,z, yaw,pitch, aspect, fovRef, tanHalfV, tanHalfH, aimYaw, aimPitch, aimX,aimY,aimZ, crossX,crossY, dirX,dirY,dirZ}`. `x = playerX, y=0, z=0`; camera yaw/pitch; `aim*` is unit aim direction (world); `crossX/crossY` NDC virtual cursor (cursor mode) or 0,0 (look); `aimYaw/aimPitch` are aim direction expressed as world yaw/pitch (for cursor mode: `atan2(aimX, aimZ)` and `asin(aimY)` after normalization; for look mode equals yaw/pitch). `VX_aimPoint` uses `x + aimX*dist`, etc.
- `VX_project(view, wx, wy, wz, out)` — basis from view yaw/pitch: forward=(sin yaw cos pitch, sin pitch, cos yaw cos pitch), right=(cos yaw, 0, -sin yaw), up=cross(forward,right); dx=wx-view.x, etc.; zv=dot(d,forward); xv=dot(d,right); yv=dot(d,up); out.x = xv/(zv*tanHalfH); out.y = yv/(zv*tanHalfV); out.z = zv; out.visible = zv > 0.05. (Guards zv near 0.)
- `getTargets()` → live internal array of target objects (do not mutate): fields `{id, alive, x, y, z, r, shape, colorIdx, hp, maxHp, flash, spawnAt}`; `shape` 0=orb, 1=diamond, 2=dummy; for dummy `(x,y,z)` = head-centre anchor and `r` = visual scale radius (head radius = `0.56*r`, body radius = `0.72*r`, body centre = anchor − worldUp*`1.18*r`). `colorIdx` 0..3 except perception where it equals cue index for matching targets. `flash` decays to 0 (0.18 s) after hit. `alive=false` entries may remain in the array; consumers skip them. Array length bounded (≤ 64).
- `getLive()` → **pooled** object `{phase, elapsedMs, remainingMs, score, accuracy, combo, maxCombo, kills, hits, shots, cueIdx, targetsAlive, trackOnTargetMs, trackFireMs, firing, primary}`; `phase` `'idle'|'running'|'complete'`; accuracy mode-appropriate (0 before data); `remainingMs = max(0, durationMs - elapsedMs)` or 0 when endless? For endless set `remainingMs = -1` to signal ∞. `cueIdx` = current perception cue colour index or -1.
- `drainEvents()` → array (may be empty; cleared on drain). Event objects:
  - `{type:'hit', targetId, x,y,z, precision, headshot:boolean, kill:boolean, colorIdx}`
  - `{type:'kill', targetId, x,y,z, precision, headshot:boolean, colorIdx, ttkMs, reactionMs:0, scoreGain}`
  - `{type:'miss'}` — click shot that hit nothing (click kinds); in reflex/perception a click that hits nothing also emits `miss` plus `wrong`.
  - `{type:'expire', x,y,z, colorIdx}` — popcorn target expired.
  - `{type:'wrong', x,y,z}` — reflex missed click/perception wrong option.
  - `{type:'early'}` — reflex/perception click during waiting.
  - `{type:'round_correct', reactionMs, targetId, x,y,z, colorIdx, headshot:false}` (for perception/reflex; also emits `hit` and `kill` on the same click so audio/FX can use kill/hit; `kill` for a correct round has `reactionMs`).
  - `{type:'round_missed'}` — timed-out reflex/perception round.
  - `{type:'segment', index, score, hits, shots, kills, on_target_ms, fire_ms}` — copied object at each 1000 ms boundary.
  - `{type:'complete', summary}`.
- `getSummary()` → `null` until complete, then the summary object (same reference as in `complete` event; treat read-only). Shape below.

Summary (exact keys; snake_case here because it is persisted/validated by Python and JS):

```
version, scenario_id, mode, seed, duration_ms, elapsed_ms,
score, accuracy, shots, hits, misses, clicks, kills, expired, max_combo, kps, spm,
avg_ttk_ms, avg_precision, avg_flick_error_deg, overflicks, underflicks, headshots, headshot_pct,
avg_reaction_ms, best_reaction_ms, rounds, correct, wrong, missed_rounds, early_clicks,
track_fire_ms, track_on_target_ms, track_accuracy, track_avg_error_deg, track_error_std_deg, track_smoothness,
segments: [{i, score, hits, shots, kills, on_target_ms, fire_ms}],
sensitivity: {cm360, dpi, x_mult, y_mult, fov_ref}
```

Field semantics:
- `version: 1`, `duration_ms` requested (0 endless), `elapsed_ms` simulated running time at completion (≤ `duration_ms`, or current elapsed for endless/manual), `score` ≥ 0 final, `kps = kills*1000/max(1,elapsed_ms)`, `spm = score*60000/max(1,elapsed_ms)`, `max_combo`, `seed` uint32.
- `shots` = discrete fire presses while running for click/reflex/perception (tracking: 0). `clicks` = total fire presses for click/reflex/perception (same as shots; tracking 0). `hits`: click = shots intersecting any zone; reflex/perception = correct rounds. `misses`: click = shots missing all targets; reflex/perception = wrong clicks + missed rounds. `kills`: click = killed targets; tracking = killed targets (`track_hp_ms`); reflex/perception = correct rounds. `expired`: popcorn expiries only. `rounds = correct + wrong + missed_rounds`.
- `accuracy`: click = `100*hits/max(1,shots)`; tracking = `track_accuracy`; reflex/perception = `100*correct/max(1, rounds+early_clicks)`. Always 0–100, 2-decimal rounding allowed in summary.
- Click metrics: `avg_ttk_ms` = mean over kills of `(killTime - spawnAt)` (no kills → 0); `avg_precision` = mean precision over all hits (0..1, body hits included; 0 if no hits); `avg_flick_error_deg` = mean over kills of angle between aim direction and killed zone centre at the killing shot; `headshots` = dummy head-zone kills; `headshot_pct = 100*headshots/max(1,kills)`; `overflicks`/`underflicks` from missed click shots classified against nearest alive target (formula below).
- Over/underflick formula (missed click-archetype shots only): let nearest alive target by angle to aim (ignore targets behind; if none, no classification). Use aim direction expressed as world yaw/pitch angles `(ay, ap)` and target zone-centre direction `(ty, tp)` (anchor centre for orb/diamond/dummy). Current error `e = (ay-ty, ap-tp)` (degrees, wrap yaw difference to [-180,180] is unnecessary locally but apply if needed). Previous shot aim direction `(py, pp)` (initialised to the first running view aim yaw/pitch); previous error `q = (py-ty, pp-tp)`. Movement `m = e - q`; if `|m| < 0.05°` skip. `u = m/|m|`; `proj = e·u`. Let `radiusAng = angular radius of nearest zone` (degrees; orb/diamond = `radius_deg`, dummy = head radius 0.56×`radius_deg` unless body is closer; use anchor radius). If `|e| > radiusAng`: `proj > 0` → `overflicks++`; `proj < 0` → `underflicks++`. (If `|e| <= radiusAng` the ray would have hit, so it cannot be a miss except precision/edge tolerance; ignore.) Update previous shot aim on every click shot, including hits. Reset at start to initial aim yaw/pitch.
- Tracking metrics (non-tracking kinds → all zero): `track_fire_ms` = ms with primary down while running; `track_on_target_ms` = ms firing AND aim ray intersects target sphere; `track_accuracy = 100*onTarget/fire`; error computed each running step while firing and a target is alive: `errDeg = angle between aim direction and zone centre`; accumulate `fireErrSum += errDeg*dt_ms`, `fireErrSqSum += errDeg^2*dt_ms` while firing (regardless of hit); `track_avg_error_deg = fireErrSum/fireMs`; `track_error_std_deg = sqrt(max(0, fireErrSqSum/fireMs - avg^2))`; `avg_precision` for tracking = dt-weighted mean precision while firing & on target (0 if onTarget=0); `track_smoothness`: on each running step while firing, compute aim angular velocity from change in aim yaw/pitch (degrees) since previous step: `v = hypot(dYawDeg, dPitchDeg)/dtSec` (use wrapped yaw diffs; initial prevV = 0); `accel = |v - prevV|/dtSec`; accumulate `accelSum += accel`, `accelSteps++`; `track_smoothness = 100*clamp(1 - (accelSum/max(1,accelSteps))/60000, 0, 1)`; prevV = v each step (whether firing or not? update prevV every running step so first firing step doesn't spike; accel only accumulated while firing). `avg_ttk_ms` for tracking kills = spawn→kill; `headshots` only if dummy tracking (unlikely) and head hit.
- Reflex/perception: `avg_reaction_ms` = mean of correct-round reaction times (0 if none); `best_reaction_ms` = min correct RT (0 if none); `rounds/correct/wrong/missed_rounds/early_clicks`; `accuracy` as above. `avg_ttk_ms` = mean reaction time of correct rounds (alias). Other click-only fields zero.
- `segments`: push bucket at each full 1000 ms of simulated elapsed (during step processing, including penalties that happened in that window), using deltas since last push. At completion, if elapsed > last boundary (or elapsed > 0 and no segment yet), push final partial bucket (even if score delta 0? yes if elapsed>last boundary). Maximum ~601 segments for 600 s. `i` is 0-based. Segments in summary are copies.
- Score arithmetic: before any positive award, `mult = 1 + min(combo, combo_cap) * combo_step / 100`. `hit` award = `round((hit + precision_max * precision) * mult)`; on kill add `round((kill + (headshot ? headshot_bonus : 0) + speedBonus) * mult)`, then `combo += 1`; speedBonus applies to click/reflex/perception kills/correct rounds when `speed_par_ms > 0`: `speed_bonus_max * clamp(1 - elapsedForKill/speed_par_ms, 0, 1)` where `elapsedForKill` = ttkMs for click kinds, reactionMs for reflex/perception. Tracking kill adds `round((kill + speedBonus) * mult)`, then combo++, no headshot unless head hit. Tracking tick award = `track_tick * dtSec * (1 + track_precision_max/100 * precision) * mult` while on target & firing (not rounded per step). Miss: `score = max(0, score + miss)` then `combo = 0`. Wrong (perception/reflex): add `wrong`, combo=0. Early: add `early`, combo=0. Expire (popcorn): add `expire`, combo=0. Non-lethal dummy body hit: only hit award, no combo change. On `start()` combo=0, score=0.
- Precision = `clamp(1 - angleDeg(aimDir, zoneCentreDir) / zoneAngularRadiusDeg, 0, 1)`. Zone angular radius = `radius_deg` for orb/diamond; for dummy head = `0.56*radius_deg`, body = `0.72*radius_deg`; body centre offset below head anchor by world-up `1.18 * rWorld`, where `rWorld = dist * tan(radius_deg°)` (so body sphere radius `0.72*rWorld`). Hit tests use world ray-sphere: orb/diamond = sphere centre anchor radius `rWorld`; dummy = test head sphere `(anchor, 0.56*rWorld)` and body sphere `(anchor - up*1.18*rWorld, 0.72*rWorld)`; head takes precedence when both hit at similar depth (choose nearest positive ray distance; if head hit exists and is not more than body entry + tiny epsilon, prefer head). Head intersection always kills; body intersection reduces hp by 1 and kills at hp ≤ 0; body hits never count as headshots. Non-dummy: any intersection kills (hp 1).
- Target movement/spawns:
  - All world positions are absolute (camera base at origin; camera origin.x = playerX). Cursor-mode targets: world x = `nx * tanHalfH * distance`, y = `ny * tanHalfV * distance`, z = `distance`, where nx,ny in [-0.94,0.94]/[-0.82,0.82] region. They do not move after spawn.
  - Look mode spawns: `yawAbs = aimYawAtSpawn + spin`, `pitch = clamp(uniform(pitch_min,pitch_max), -75, 75)`, distance = `distance` (clamp 5..80). For non-flick random targets, `spin = uniform(-coneRad, coneRad)` (cone=180 → uniform(-π,π)). For flick: if cone>=180 pick angle uniform(-π,π); else pick side ±1 and angle = side*uniform(minSepRad, coneRad); ensure `spin` ≥ minSep; pitch random in band; retry up to 30 times until angular separation from aim at spawn ≥ minSep (in look mode). For multi-target look kinds, retry until separation from other alive targets ≥ max(radius*1.6, minSep*0.5) degrees.
  - Cursor spawns use pattern: `grid` = choose distinct cells from a 4×3 grid (x ∈ {-0.72,-0.24,0.24,0.72}·jittered, y ∈ {-0.62,0,0.62}·jittered) and shuffle; `cluster` = pick a random centre in region and scatter within ±0.28 NDC with min separation; `random`/`single` = uniform in region with min separation (`minSepDeg` converted to NDC via `tan(minSepRad)/tanHalfH` on x and `/tanHalfV` on y) from alive targets and from cursor start (0,0) for non-popcorn? Avoid over-constraining: for static grid/popcorn, separation from other targets; allow targets near centre. Retry up to 40, else accept last. 
  - Tracking targets: spawn single at look-mode position with `spin = uniform(-min(cone*0.35, 10°), +...)` around current aim, pitch within band. Movement centre = spawn yaw/pitch; box half-extents `Ax = region_half_width_deg` (degrees of yaw), `Ay = region_half_height_deg`; clamp path so pitch stays within [-70,70]; if target's yaw is > 60° away from current aim, bias next direction toward aim (reactive/switch/chaos) so it remains findable. Simpler: on each direction change, choose new direction whose yaw component points toward the centre of the box (yawAbs centre) when near bounds; standard bounce handles bounds.
    - `track_smooth`: pattern `orbit` → yaw = cx + Ax*sin(w*t + phase), pitch = cy + Ay*cos(w*t + phase) with `w = speed_deg_s / max(1, sqrt(Ax*Ax + Ay*Ay))` (rad/s using deg units consistently: t in s; yaw/pitch in deg); `zigzag` → yaw = cx + Ax * tri(t * speed / (2*Ax)) where tri is triangle wave in [-1,1] period 4 (i.e., tri(u) = 2*abs(2*(u/4 - floor(u/4 + 0.5)))-1), pitch = cy + 0.3*Ay*sin(t * speed/(max(1,Ax*0.6))) — ensures horizontal smooth tracking; `bounce` → diagonal constant speed bouncing off box.
    - `track_reactive`: velocity vector `(vx, vy)` with magnitude `speed_deg_s` and random initial angle; yaw += vx*dt, pitch += vy*dt; reflect sign at box bounds; every `turn_ms ± jitter` pick a new random angle (uniform 0..2π, at least 25° away from current heading); optionally bias toward box centre when within 6° of a bound. If `speed_deg_s` or region yields target leaving FOV, bounce logic keeps it in box; box is in absolute world yaw around spawn centre so camera tracks it.
    - `bounce` used for switch target motion: each switch target gets random `(vx, vy)` magnitude `speed_deg_s` (0 = static) and bounces in its own box around spawn position; direction changes every `turn_ms` optional (bounce already gives turn); speed 0 → static. For `static`/`flick`/`popcorn`, no motion.
    - `strafe_track`: same motion as `track_reactive`, plus player A/D movement: `playerX += (D?1:0 - A?1:0) * player_speed * dtSec`, clamp ±lane_half_width; playerX resets 0 at start. For `switch` with `player_strafe`: same player movement applies. Camera view.x = playerX; target world positions are absolute (computed from their yaw/pitch/dist around origin), so moving the camera changes aim/look naturally.
- Tracking target lifecycle: starts alive with `hpAccum=0` (`track_hp_ms > 0` kills when accumulated on-target fire time reaches it; if never reaches, persists). On kill: emit kill (ttkMs = now - spawnAt), deactivate, schedule replacement at now + respawn_ms. `track_hp_ms` is per target and resets. While firing, accumulate on-target ms and tick score. While firing but no target alive (respawn delay), fireMs still counts? Freeze: `track_fire_ms` accumulates whenever primary down while running (including respawn gaps); on-target only when target alive and hit. After target killed, firing can stay held; new target spawns and tracking continues (no need to release). `combo` increments on tracking kill and is not reset by fire gaps (no misses concept). 
- Segment timing: process completion check after segment boundary? Define step order: elapsed += STEP (record dtSec), update player/targets/round timers with new elapsed, process tracking tick/timers at this step, then if duration>0 and elapsed >= duration → clamp elapsed=durationMs and complete; segment bucket pushes occur when elapsed crosses multiples of 1000 (before or at complete step, using clamped elapsed). It's acceptable if bucket boundaries are computed by `while (elapsedMs - lastSegAt >= 1000) push segment at lastSegAt+1000`; at complete, push final partial if elapsed > lastSegAt. Tests should check total segments score delta equals final score minus floor/penalty effects? With floor, sum segments may exceed final score if floor clamped. Python consistency only uses segment scores, no strict equality required except no crash. Summary `segments` sum of `shots` equals shots etc. Freeze: segment deltas are raw score changes (including floor effect) so sum(seg.score) need not equal final score after floor; document. Better accumulate segment score deltas from actual applied score changes (after floor) so sum equals final score. Use applied deltas. Same for hits/shots/kills counts.
- Events must be emitted in the same step/click order as described; `complete` last. `drainEvents` returns the current array and replaces the internal queue with a fresh array (allocation only at drain, ≤ once per frame OK). App drains each frame. For performance tests, app may drain when non-empty.
- Input edge cases: `mouseDelta` when cursor at clamp boundary simply clamps; look yaw unbounded (wrap not required; use wrapped differences for metrics); pitch clamp [-89,89]. In cursor mode yaw/pitch stay 0. Reset cursor to (0,0) on start. On start look camera resets yaw=0,pitch=0. `fireDown` auto-repeat ignored while primary is down. After `finish`/complete, inputs no-op.
- `VX_createEngine` must not use `window`, `document`, `performance`, `Math.random`, `Date`, `setTimeout`, or `requestAnimationFrame`. Only Math + passed inputs.

---

---

## 3.1 Cursor fallback addendum (required for live Hermes Desktop)

Hermes Desktop's Electron default session denies the `pointerLock` permission, so a plugin running inside the stock app cannot rely on Pointer Lock. KovaX therefore has two input modes: pointer lock when the host grants it, and an automatic **Cursor mode** fallback (fixed camera, OS pointer aims) when neither raw nor plain pointer lock can be acquired.

Engine additions (frozen):
- `engine.setCursorNDC(nx, ny)` — clamps each axis to [-1, 1], sets the virtual cursor to `(nx, ny)` directly (NDC, +y up), recomputes the aim ray immediately, and is ignored while the camera mode is `look` or after completion. Intended for absolute pointer coordinates in Cursor mode. Available alongside `mouseDelta`.
- When `scenario.camera === 'cursor'`, **all 9 kinds** must run in plane/NDC space (not only static/popcorn/reflex/perception):
  - Spawns for every kind use the cursor plane at `z = distance` inside x∈[-0.9, 0.9], y∈[-0.8, 0.8] (respecting `min_sep_deg` from the current cursor/other targets where the kind already does; flick spawns one target per kill anywhere on the plane away from the current cursor; tracking spawns a single target near a random NDC centre).
  - Motion for `switch`, `track_smooth`, `track_reactive`, `strafe_track` happens in NDC space: a random centre plus half-extents derived from `region_half_width_deg` / `region_half_height_deg` converted through `tan(deg)/tanHalfH` and `tan(deg)/tanHalfV` (clamped so positions stay inside [-0.94, 0.94] / [-0.84, 0.84]); `speed_deg_s` converts the same way to NDC/s. Use the existing path shapes (orbit, zigzag, bounce, reactive direction changes with `turn_ms`/`turn_jitter_ms`) in NDC instead of yaw/pitch. `track_hp_ms`, kills, respawns, scoring and metrics semantics are unchanged.
  - `player_strafe`/A-D movement and look-style 360° yaw spawning are not applied in cursor camera; `spawn_cone_deg`, pitch bounds and distance values are ignored for cursor-mode spawn geometry (distance still sets plane depth). Existing cursor-native kinds must keep their current behavior and tests.
  - Aim, hit tests, precision, over/underflick and tracking-error metrics all continue to use the world aim ray from the virtual cursor, so summaries stay compatible (no new summary keys). `VX_project` is unchanged.

App behavior:
- Try `{unadjustedMovement:true}` first; if rejected, the next Start click tries plain `requestPointerLock()`; if that also fails (or raw was already marked unsupported and plain fails), do **not** dead-end: enter Cursor mode automatically and start the countdown/run using a cursor-camera scenario copy (`{...scenario, camera:'cursor'}` passed to the engine; stored definition and scenario_id unchanged). Show a clear notice on Stage/HUD/perf text such as "Pointer lock unavailable — Cursor mode active" and skip future lock attempts for that controller session.
- In Cursor mode: do not hide the pointer when outside the arena; hide the OS cursor over the arena while running; map `pointermove`/`pointerdown` (client coords relative to canvas rect) to `engine.setCursorNDC(nx, ny)` before firing; left mouse button fires/holds; Escape pauses (no pointer lock to lose); blur/visibility still pause; Resume/Restart re-enter Cursor mode directly; rail navigation still exits the game. The crosshair drawn by the renderer follows the projected aim ray, so it lands on the pointer.
- If plain pointer lock succeeds, behavior is unchanged (`rawInput=false`).

---

## 4. Renderer + audio contract (`src/desktop/render.js`)

Top-level prefixes `VR_` / `VA_`. Imports none. Plain WebGL2 + Canvas2D + WebAudio; all visuals are procedural (no image/font files). Game-content colours (arena palette, default target palette, HUD text) live in renderer constants; UI chrome colours live in app CSS using Hermes theme variables. Add a comment at the palette noting these are game-scene colours, not app chrome.

Renderer object (`const r = VR_create(canvas, overlayCanvas)` — throw `Error` with a clear message if WebGL2 unavailable):
- `VR_configure(r, {width, height, dpr, scale})` — CSS width/height in px, device pixel ratio, render scale (0.4–1.0). Set `canvas.width = max(1, round(width*dpr*scale))`, same for overlay; set style width/height? App sets CSS via classes (canvas fills wrapper); do not override style except perhaps nothing. Update `gl.viewport`. Clamp backstore each dimension ≤ 4096 (or GPU max) and ≥ 1. Store `cssW/cssH` and pixel ratio for overlay.
- `VR_render(r, frame)` — frame shape:
```
{
 view,            // engine.getView()
 targets,         // engine.getTargets()
 live,            // engine.getLive()
 mode,            // 'look'|'cursor'
 kind,            // archetype string
 dtMs,            // frame delta (clamped 0..100) for effects
 firing,          // bool (tracking beam)
 settings,        // see §4.1
 hud: { timeText, scoreText, accuracyText, comboText, cueText, phaseHint, fpsText, perfText, rawText },
 perf: { fps, frameMs, simMs, inputLagMs, capFps, refreshHz, rawInput, autoScale }
}
```
Must draw: procedural arena background (theme), target billboards (orb/diamond/dummy, glow, outline, hit flash, palette colour by `colorIdx`; dummy has head+body zones matching the engine's hit regions), tracking beam when `firing && kind is tracking*` (from aim point on near plane to projected target centre; colour accent), particles, tracers, overlay crosshair at projected aim point (`VX_project(view, aimPoint)`), dynamic gap if enabled + firing, hitmarker, and HUD text (per settings flags). HUD layout: top-left timer/score, top-centre combo (when >1), top-right accuracy; for perception, a cue swatch/text near top-centre (`hud.cueText`); for reflex waiting state show `hud.phaseHint`; bottom-left perf strip if enabled; bottom-right controls hint optional. All text via overlay Canvas2D with system UI font; high contrast. Do not draw HUD when `live.phase !== 'running'` (results/pause overlays are app DOM). For countdown the app draws a DOM overlay outside canvas, not renderer. HUD flags off → skip elements. Renderer must handle `view`, `targets`, etc. being absent gracefully (draw background only).
- `VR_reset(r)` — clear particles/tracers/hitmarkers/beam pulse between runs (not settings).
- `VR_hitmarker(r, kind)` — kind 0 hit, 1 kill, 2 headshot; shows hitmarker pulse (headshot distinct e.g. larger/gold if palette).
- `VR_burst(r, x, y, z, colorIdx, kind)` — spawn burst at world pos: kind 0 hit (small), 1 kill (bigger), 2 expire (dim fade). Cap particles at 512, reuse pool slots (ring); no array growth.
- `VR_tracer(r, x, y, z, colorIdx)` — brief line from aim point toward target for ~80 ms, pool ≤ 16.
- `r.stats` — object updated every `VR_render` with `{drawCalls, nonEmptyFrames, targetCount, particleCount, overlayOps}` (QA/perf harness). `drawCalls` counts gl.drawArrays/drawElements/drawArraysInstanced calls issued in that frame (exclude overlay 2D). Target ≤ 6.
- `VR_dispose(r)` — delete GL resources; idempotent.

### 4.1 Settings object (client → engine? no; client → renderer/audio only)

Owned by app; defaults chosen by app. Renderer must tolerate missing keys using its own defaults. Shape:

```
{
  arenaTheme: 'midnight'|'slate'|'ember'|'mint'|'contrast',   // default midnight
  paletteId: 'standard'|'deuteranopia'|'protanopia'|'tritanopia'|'custom',
  targetColors: ['#RRGGBB', 4 colours],      // resolved hex from palette/custom
  cueColors: ['#RRGGBB', 4 colours],         // perception cue/option colours (distinct set)
  targetOutline: true|false, targetGlow: 0..1,
  crosshair: { style:'cross'|'dot'|'circle'|'t'|'hybrid', color:'#RRGGBB', size:2..30, thickness:1..6, gap:0..20, dot:true|false, dotSize:1..6, outline:true|false, opacity:0.1..1, dynamic:true|false, hitmarker:true|false, hitmarkerColor:'#RRGGBB' },
  particles: true|false, shake: true|false, reducedMotion: true|false,
  showHud: true|false, showTimer, showScore, showAccuracy, showCombo, showFps, showPerf: booleans,
  audio: { enabled:true, master:0..1, effects:0..1, ui:0..1 }
}
```

Colour parsing: accept `#rgb`, `#rrggbb`, `rgb(r,g,b)`, `rgba(r,g,b,a)`; app supplies hex so normally trivial. Themes (renderer constants): **midnight** deep navy/black with teal-violet accent and subtle grid horizon; **slate** neutral charcoal/graphite with blue accent; **ember** dark brown-black with orange/amber accent; **mint** deep green-black with mint accent; **contrast** near-black with white grid and yellow accent for high contrast. Each theme defines background gradient, floor/grid lines, vignette, accent. Background shader should give depth (horizon/floor grid or subtle radial field) without distracting from targets; target colours must stay clearly visible against all themes. Default target palette standard: cyan `#22d3ee`, amber `#fbbf24`, rose `#fb7185`, lime `#a3e635` (or similar high-contrast). Colorblind palettes: choose colour-safe sets for deuteranopia/protanopia/tritanopia using blues/oranges/yellows/magentas with distinct luminance. Cue colours (perception) must be the same `cueColors` set used for option `colorIdx` so cue text/swatch matches target colours; app passes both.

Performance requirements: no per-frame array/object creation in `VR_render` (preallocate buffers, particle pool, scratch vectors/out objects; text drawing may use existing hud strings; avoid closures). Use `gl.bufferSubData` for dynamic instance data, one instanced draw for all targets (instance attributes: world centre xyz, radius, color rgb, shape, flash, alpha/outline flag). Background: one fullscreen triangle. Particles: one dynamic buffer + one draw call (instanced quads or points); tracers: one draw. `antialias:false`, shader-based soft edges. Clear colour from theme. Shake offset (if enabled and not reduced motion) applied to camera/projection slightly on kill; deterministic decay, no Math.random in render loop (use seeded internal LCG only for particles if needed; pure Math.random for cosmetic particles is acceptable? Contract: avoid `Math.random` in hot loop only for determinism tests; renderer cosmetic use is okay but prefer a tiny deterministic LCG so tests stable). 
Overlay: clearRect; resolution matches backstore; scale drawing by `overlay.width / cssW`; draw crosshair crisp at projected aim point, beam, hitmarker, HUD with 1px lines aligned; text uses `600 13px ui-sans-serif, system-ui, sans-serif` etc., never external fonts. HUD must respect screen edges and small sizes.

Audio (`VA_create()`; lazy/no-throw):
- `VA_create()` returns object (does not create AudioContext until first unlock/play gesture allowed); `VA_unlock(a)` creates/resumes `AudioContext({latencyHint:'interactive'})` and master gain graph `master -> destination`, `effects -> master`, `ui -> master`; safe if AudioContext unavailable (no-op). Must be called from a user gesture (Start click, menu click, countdown).
- `VA_set(a, {enabled, master, effects, ui})` updates gains smoothly/immediately (0..1). If disabled, master gain 0.
- `VA_play(a, name, opts?)` names: `hit` (opts.precision 0..1), `headshot`, `kill`, `miss`, `expire`, `wrong`, `early`, `countdown`, `go`, `complete`, `pb`, `click`, `ui`. Synth designs: hit = short high tick/ping, precision raises pitch slightly; headshot = brighter ping; kill = satisfying dual-tone blip; miss = low soft thud; expire = falling blip; wrong = dissonant low buzz; early = short muted click; countdown = 440 Hz beep; go = 880 Hz beep longer; complete = short rising arpeggio; pb = sparkle chime; click/ui = very quiet tick. Use oscillators + gain envelopes, optional precomputed noise buffer for click; limit simultaneous voices (e.g., 16); stop/cleanup nodes; catch errors. Route effects sounds to `effects` gain and countdown/go/complete/pb/click/ui to `ui` gain. `VA_play` before unlock must no-op safely.
- `VA_latencyMs(a)` → `(ctx.baseLatency + (ctx.outputLatency||0))*1000` or null.
- `VA_dispose(a)` → close context, idempotent.

---

## 5. Desktop app contract (`src/desktop/app.js` + `header.js`)

SDK surface (confirmed from local source/docs):
- Contributions: route `{id:'page', area: ROUTES_AREA, title:'KovaX', data:{path:'/kovax'}, render: () => h(KovaxPage,{})}`; nav `{id:'nav', area: SIDEBAR_NAV_AREA, data:{path:'/kovax', label:'KovaX', codicon:'target'}}`; palette commands in `PALETTE_AREA` with data `{id:'kovax.open', label:'KovaX: Open aim trainer', keywords:[...], run: () => host.navigate('/kovax')}` etc. (Daily Spark, Benchmark, Progress, Custom Lab). Follow the public Hermes Desktop Plugin SDK shapes; verify against the SDK source if needed.
- Token variables: UI chrome styles use `var(--ui-...)` tokens as in the reference plugin (`--ui-accent, --ui-text-primary, --ui-text-secondary, --ui-text-tertiary, --ui-text-quaternary, --ui-stroke-secondary, --ui-stroke-tertiary, --ui-bg-chrome, --ui-bg-elevated, --ui-bg-editor, --ui-bg-quaternary, --ui-row-hover-background, --ui-row-active-background, --ui-orange, --ui-red, --ui-blue, --ui-purple, ...`). No hardcoded hex/rgb colours in UI chrome CSS; game arena palettes are in renderer/settings with a comment. CSS injected once via a scoped `<style>` rendered by the page root (React-managed) or a style element removed in `ctx.onDispose`; all selectors prefixed `.kvx` to avoid leaks. Prefer SDK components (`Button`, `Badge`, `Codicon` etc.) where they reduce code; custom elements are fine if themed.
- Page root must be `height:100%; width:100%; min-height:0` block and size the arena wrapper from `ResizeObserver` (both canvas backing store and CSS).
- Register `ctx.onRequest('trainer.open', handler)` if available: handler validates payload, calls `host.navigate('/kovax')`, records a pending intent (module-level store/atom) consumed by `KovaxPage` on mount/update; returns `{ok:true}`. If request `windowServesProfile` is false, return `request.decline()`; if method unavailable (`typeof ctx.onRequest !== 'function'`), skip registration. Request payload: `{view?: 'home'|'scenarios'|'scenario'|'routines'|'benchmark'|'progress'|'lab'|'settings'|'play', scenario_id?, duration_s?}`.
- `ctx.onDispose` cleanup: cancel rAF, release pointer lock if held, close audio (`VA_dispose`), dispose renderer, disconnect ResizeObserver, remove any non-ctx listeners, clear timers. Use `ctx.setTimeout/setInterval/addEventListener` for timers and window/document listeners so reloads are clean. Module-scope state (atoms/settings cache/pending intent) must be reset in register/dispose.
- REST helper: `ctx.rest(path, {method, body, timeoutMs})`; paths start with `/`. Errors normalized `{ok:false,error}`; show ErrorState/offline screen with Retry. Bootstrap fetched on page mount and when returning to non-game views (stale >10 s) and on window focus (not while playing). No polling faster than 10 s. All writes via POST/DELETE/PUT; pending run retry uses same `run_uid`. After save, refresh bootstrap (or merge response data) so PBs/achievements/recommendations update.
- Storage keys (ctx.storage): `settings_v1` (full settings object merged over defaults), `favorites_v1` (array of scenario IDs), `recent_v1` (array of scenario IDs max 12, newest first; updated locally on play), `pending_run_v1` (optional retry entry, max 1), `ui_v1` (last view, filters). Never store run history only client-side.

Input/game loop requirements:
- Arena stack: wrapper div (`position:relative; flex:1; min-height:0; overflow:hidden`), WebGL canvas (`position:absolute; inset:0; width:100%; height:100%; display:block; cursor:none when locked`), overlay canvas (same, pointer-events:none). Stage/pause overlays are DOM siblings above canvases (only when not running; hide during run). During running, no React state updates per frame; HUD texts built into a reused `hud` object every ~100 ms from `engine.getLive()` + perf; render loop calls `engine.advance(dt)`, drains events → audio/FX, builds frame, `VR_render`.
- Phase state machine: `staging` (scenario preview, duration selector, Start button), `countdown` (3-2-1, 3 × 600 ms or 3×500 ms, with beeps; engine not running), `running`, `paused`, `results`. Start click: `VA_unlock`, request fullscreen only on explicit Focus Mode toggle (not automatically), request pointer lock (`unadjustedMovement:true`, fallback plain), then countdown and `engine.start()`. Duration zero = endless; running HUD shows `∞`; finishing via pause overlay "Finish run" or `KeyF`? Use `KeyQ` or Enter: choose **F** key? "F" might conflict with future; use **Enter** to finish endless run (only when endless). Include hint text.
- Pointer lock lifecycle: acquire on canvas via user gesture; if request fails, show inline error "Pointer lock unavailable — click again or press Esc"; lock loss during running → pause immediately (`engine.setPaused(true)`) and show Pause overlay (Resume / Restart / Quit). Resume button requests lock again then resumes (no countdown, or short 500 ms? resume immediately; ignore fire events for 150 ms after lock gain). Esc exits lock (browser default) → pause. Do not use pointer lock in menus. `pointerrawupdate` listener on document (if `'onpointerrawupdate' in window`), else `mousemove`; only when locked and running; use `e.movementX/Y`; ignore events with both 0; do not also process mousemove when raw is active. Fire: `mousedown`/`pointerdown` button 0 on document while locked; `mouseup`/`pointerup`; ignore clicks during first 150 ms after lock gain; prevent contextmenu on canvas. Simulated input lag L>0: enqueue raw input events `{t: now+L, kind:'move'|'down'|'up', dx,dy}` and feed sorted queue each frame based on `performance.now()`; clearing input on finish/pause; when paused, held fire is released (`fireUp`). Key events: KeyA/KeyD → engine keyDown/Up while running; Enter finishes endless; R restarts (during paused overlay or stage? In running, R restarts immediately with fresh engine.start + state reset; in results R = rematch); Escape handled by browser lock loss; window `blur`/`visibilitychange hidden` → pause.
- Perf loop: track raw frame intervals (EMA and 1-second FPS count), sim time via performance.now around engine.advance + drain, detect refresh via median of first ~30 rAF intervals (or use `screen`/heuristics; clamp 30–360 Hz; `refreshHz` estimate); FPS cap setting: `'display'` (rAF every frame) or numeric 60/120/144/165/240/360 — if capped below display, skip rendering frames using accumulator while still advancing sim each rAF (input latency unaffected, render at cap); when display 60 and cap 240, run every frame (cap not achievable > display; show display estimate in perf strip). Auto resolution: if setting resolution `'auto'`, start at 1.0 quality (dpr capped at 2) and reduce scale to 0.8 then 0.65 then 0.5 if p95 frame interval exceeds `refreshInterval*0.85` for 120 consecutive rendered frames (exclude first 30 frames and paused); never increase during a run; reset to 1.0 at next run start/stage. Show `perf.autoScale`. Manual 50/75/100 overrides (`scale` 0.5/0.75/1.0). Cap dpr = min(devicePixelRatio||1, 2). Backstore reset when scale or wrapper size changes.
- Mapping engine events: on `hit` → `VA_play('hit'|'headshot')`, `VR_burst(kind 0)`, `VR_hitmarker(0|2?)`; on `kill` → `VA_play('kill')`, `VR_burst(kind 1)`, `VR_hitmarker(1|2)`, `VR_tracer`. (If both hit and kill emitted for same shot, audio: play hit briefly and kill; acceptable; or skip hit audio when kill follows—not required.) `miss` → `VA_play('miss')`; `expire` → `VA_play('expire')`, burst dim; `wrong` → `VA_play('wrong')`; `early` → `VA_play('early')`; `round_missed` → `VA_play('expire')`; `round_correct` → also kill/hit events handled; countdown/go via UI. Only call renderer/audio functions that exist.
- On complete event: set phase results, build `RunSubmission` from summary + `run_uid` (generate UUID via `crypto.randomUUID()` fallback), submit POST `/runs`; show results immediately with raw run data and "Saving…" then merge server response (pb, rating, achievements, recommendations, benchmark completion). If POST fails, store pending and show Retry; Retry reuses `run_uid`. Results view actions: Rematch, Next (routine/benchmark/next recommended), Back. For benchmark mode, scenario is fixed by active attempt; after saving, if response.benchmark shows completion → show benchmark summary; else auto-advance to next scenario via stage or "Next task" button. For routine mode, after save advance to next item/reps; show "Up next" overlay for 5 s with Skip/Start now, or go directly Stage with auto-start toggle; keep simple: results screen shows "Next in routine: X" primary button. Routine rest overlay not required separately (results screen serves).
- Benchmark flow: if `bootstrap.benchmark.active` exists, Benchmark view shows Resume (loads next scenario, 60s, mode benchmark, benchmark_id); else Start calls `POST /benchmarks/start` to get attempt then loads its `next_scenario_id`. Run submissions include `benchmark_id`. On final run, backend auto-completes and response contains `benchmark_complete` (BenchmarkResult) or updated `benchmark`; app shows completion and refreshes bootstrap. If user quits mid-attempt, attempt remains active for resume. Provide "Abandon attempt" (DELETE) in benchmark view with confirm.
- Daily: Home "Daily Spark" card and palette command open stage for today's daily scenario with `mode:'daily'`, `durationMs: daily.duration_s*1000`, `seed: daily.seed`, `daily_date: daily.date`. Disable with "Completed today" state but allow replay? Backend should allow repeated daily runs (marks completed; best daily score maybe keep best). App shows completed state and Replay. Submission includes `mode:'daily'`, `daily_date`, scenario_id; seed server overrides.
- Free/routine/freeplay durations: Stage chips 15/30/60/120/Endless (custom durations from routine items only). `durationMs = 0` for Endless. Engine `durationMs` option reflects requested. For Endless submission duration_ms = 0, elapsed_ms actual. Server accepts only if elapsed ≥ 5000; if shorter show error (app can also block Finish <5s or warn "run too short to save").
- Results metrics visible at minimum: score, accuracy, kills, shots/hits/misses (or tracking ms / rounds as appropriate), max combo, avg TTK, avg reaction/best, flick error, over/underflicks, precision %, headshot % (if dummy), tracking accuracy/avg error/smoothness (tracking), per-second score momentum chart with PB line, PB badge/delta, rating delta + overall, new achievements, coach insight, recommendations. Use theme tokens, responsive layout, no external chart libs (inline SVG).
- Other views as described in the README feature overview. Use a shared `api` wrapper and reusable UI atoms. Keep app code organized in sections with comments; target ~2,000–3,500 lines.

`RunSubmission` as POSTed by app:
```
{
  run_uid, scenario_id, mode, duration_ms, seed,
  routine_id: null|string, benchmark_id: null|int, daily_date: null|"YYYY-MM-DD",
  started_at: ISO string,
  summary: { ...engine summary exactly... }
}
```
For daily, app uses `seed` from bootstrap; server overrides. `mode` only `free|daily|benchmark|routine`; custom scenarios are played with mode `free` and their `custom-*` scenario_id.

---

## 6. REST API contract (Python backend)

All responses JSON, `Content-Type: application/json`. Error envelope `{"ok": false, "error": "<safe message>", "code": "validation_error|not_found|conflict|too_large|server_error"}` with HTTP 400/404/409/413/500. Limit request bodies to 262,144 bytes (413). Bind FastAPI `router = APIRouter()`; mount adds auth. No route may raise uncaught; wrap handlers. Validation helpers return 400 with field-specific messages. All responses include `"ok": true` unless error. Dates `YYYY-MM-DD` local; timestamps ISO-8601 UTC with `Z` or `+00:00` (be consistent).

### 6.1 Endpoints

**`GET /health`** → `{"ok":true,"name":"kovax","version":"1.0.0","schema_version":1}`.

**`GET /bootstrap`** → shape in §6.2. Includes all scenarios (built-in+custom) with stats, all routines, top 10 recent runs, PBs, skills, rank, benchmark active/latest/recent, daily, achievements, weekly, recommendations, server_date.

**`GET /scenarios`** → `{"ok":true,"scenarios":[ScenarioView...],"categories":["clicking","flicking","tracking","switching","precision","reaction","speed","perception"]}`.

**`GET /runs?limit=50&offset=0&scenario_id=&category=&mode=&days=`** → `{"ok":true,"runs":[RunSummary...],"total":int,"limit":int,"offset":int}`. Newest first. `limit` 1–200 (default 50), offset ≥ 0; invalid filters 400; `days` optional 1–3650. RunSummary fields: `id, run_uid, scenario_id, scenario_name, category, mode, run_date, created_at, duration_ms, elapsed_ms, score, accuracy, kills, rating, is_pb, tier (null|string for benchmark completion runs), routine_id, benchmark_id`. For custom scenarios deleted later, runs keep stored `scenario_name` snapshot. Sort by id DESC.

**`GET /runs/{id}`** → `{"ok":true,"run":{...RunSummary, "summary": {full metrics/segments}, "segments": [...], "settings": {...} }}`; 404 if missing; non-int → 404/400.

**`POST /runs`** body `RunSubmission` (§5). Validation + persistence + response:

```
{
 "ok": true, "duplicate": false,
 "run": {RunSummary, "rating": float, "pb": ... no separate},
 "pb": {"before": float|null, "after": float|null, "is_pb": bool, "score_delta": float|null, "accuracy_before": float|null, "accuracy_delta": float|null},
 "rating": {"scenario_rating": float, "previous_best_rating": float|null, "rating_delta": float, "skills": {"flicking":f,...,"consistency":f}, "overall": float, "provisional": bool},
 "new_achievements": [{"id","name","description"}],
 "recommendations": {Recommendations},
 "daily": {"date":"YYYY-MM-DD","completed":true,"run_id":int,"score":float,"streak_days":int} | null,
 "benchmark": BenchmarkResult | null,
 "benchmark_complete": bool
}
```
Validation rules:
- Required top fields; reject unknown modes. `run_uid`: 8–64 chars `[A-Za-z0-9_-]`. Duplicate `run_uid`: return existing run with `"duplicate": true`, `pb` computed as before = previous PB excluding this run, after = existing score if is_pb else stored PB, `rating` current computed including stored run, `new_achievements: []`, recommendations current, daily current state for today / null, benchmark null.
- `scenario_id` must exist in built-in catalog or custom table (404/400 validation error). Server ignores client names/scores metadata; uses stored scenario.
- Duration: free → requested `duration_ms` must be 0 (endless) or 5000–600000; `summary.elapsed_ms` must be ≥ max(1000, 0.5*duration if duration>0) and ≤ duration+2500; effective duration saved = duration (or elapsed for endless? save `duration_ms` requested, `elapsed_ms` actual). Benchmark → require requested duration_ms == 60000, elapsed_ms 58500–61500. Daily → forced duration 60000, scenario_id must equal today's daily scenario, daily_date == today; seed stored = server daily seed (ignore client), elapsed 58500–61500. Routine → routine_id must exist (built-in/custom), duration same as free; ignore benchmark fields.
- Summary validation: `summary` object with numeric fields; require finite numbers and sane bounds: `score` 0..5,000,000; `accuracy` 0..100; counts 0..1,000,000 ints; segments list ≤ 700 entries, each numeric; use `summary.elapsed_ms` sanitized to requested bounds; replace `summary.scenario_id` and `summary.mode` with server values; `summary.seed` server seed for daily; store sanitized summary. Reject missing/wrong-typed fields with 400. `shaping` server scenario scoring not re-simulated. 
- Benchmark: if mode=benchmark, benchmark_id required int and must match an active attempt (400/409 otherwise). Scenario must equal the attempt's next scenario (order enforced; 409 `out_of_order` with error). Append result; if all 9 done, finalize BenchmarkResult (score, tier, pillars snapshot, task scores), set response `benchmark` object + `benchmark_complete: true`; else `benchmark: null`, `benchmark_complete: false`. Submitted run stores benchmark_id; RunSummary.tier = completed tier if this run completed the attempt (else null); optional store tier on final run.
- Daily: on save mode=daily, record daily completion for today (best score kept; run_id latest/best) and update Daily streak (consecutive dates with completed daily). Response daily object for today. If replay daily already completed, still save run and return daily completed with best score/streak. Non-daily runs do not affect daily streak.
- PB: computed for modes free/routine/benchmark only (daily excluded; benchmark included since the score is comparable at the same scenario/duration; custom scenarios have their own PBs). Exclude runs < 15 s (durations 15+ valid; endless elapsed could be <15000 → not eligible for PB and `pb` all null/is_pb false; still saved). PB before = max score of eligible prior runs for scenario; is_pb = eligible and (before is None or score > before); after = score if is_pb else before. `accuracy_before` = accuracy of the PB run before (or null), `score_delta = score - before` if before not None else null, `accuracy_delta = accuracy - accuracy_before` if both not None. `run.rating` = normalized scenario rating for this run (provisional flag separate).
- Rating: computed after insert; `skills`/`overall` current; `previous_best_rating` = scenario's best eligible rating before this run? Store when computing. If new run's rating > previous best → delta positive; else 0. Simpler: `previous_best_rating` best rating for scenario across prior runs (last 60 days), `rating_delta = max(0, scenario_rating - previous_best_rating)` (if previous null → scenario_rating).
- Achievements evaluated after insert/PB/benchmark/daily updates; insert new unlocks; response lists only newly unlocked this call.
- `recommendations` current after updates.
- Idempotency/transactions: single DB transaction for insert + related updates; if duplicate detected before insert return existing. Thread-safe via per-call connection/WAL; handle `sqlite3.IntegrityError` on run_uid as duplicate race (re-fetch).

**Export**: `GET /export` → `{"ok":true,"exported_at":ISO,"version":"1.0.0","schema_version":1,"profile":{...},"runs":[ {full row incl. metrics/segments} ... newest first, max 5000],"custom_scenarios":[ScenarioView...],"routines":[RoutineView custom only],"benchmarks":[BenchmarkResult...],"achievements":[{"id","unlocked_at"}],"meta":{"daily":{...}}}`. JSON-serializable; no secrets.

### 6.2 Shared object shapes

```
ScenarioView = {
  ...all definition fields (id, name, category, kind, camera, shape, difficulty, description, coach_tip, tags, duration_s, pillars, par_rate, params, scoring, benchmark_order?),
  custom: bool, base_id: string|null, created_at: ISO|null, updated_at: ISO|null,
  pb: {score, accuracy, rating, at} | null, plays: int, last_played_at: ISO|null, best_rating: float|null
}
RoutineView = {id, name, description, builtin: bool, items:[{scenario_id, name, duration_s, rounds}], total_s: int, created_at: ISO|null, updated_at: ISO|null}
RunSummary = {id, run_uid, scenario_id, scenario_name, category, mode, run_date, created_at, duration_ms, elapsed_ms, score, accuracy, kills, rating, is_pb, tier, routine_id, benchmark_id}
RunDetail = {...RunSummary, summary: {...}, segments: [...], settings: {...}}
Recommendations = {minutes: int, focus: string|null, summary: string, items: [{scenario_id, name, category, kind, duration_s, phase: "warmup"|"focus"|"cooldown", reason: string, coach_tip: string}]}
BenchmarkAttempt = {id, started_at, scenario_ids: [str x9], duration_s: 60, done: [{scenario_id, run_id, score, rating}], next_scenario_id: str|null, next_index: int}
BenchmarkResult = {id, completed_at, score, tier, tier_index, next_tier: str|null, next_at: float|null, pillars: {8 keys}, run_ids:[int], task_scores:[{scenario_id, name, score, rating}]}
Skills = {scores:{flicking,clicking,tracking,switching,precision,reaction,speed,consistency}, overall, provisional: bool, runs_counted: int}
Rank = {tier, tier_index, score, next_tier, next_at, progress, has_benchmark, benchmark_at}
DailyInfo = {date, scenario_id, name, seed, duration_s, completed, run_id, score, streak_days}
Weekly = {goal_min, minutes, days_active, streak_days}
Bootstrap = {ok, version, schema_version, server_date, profile:{name, weekly_goal_min}, scenarios:[ScenarioView], routines:[RoutineView], pbs:{scenario_id:{score,accuracy,rating,at}}, recent_runs:[RunSummary], skills:Skills, rank:Rank, benchmark:{active:BenchmarkAttempt|null, latest:BenchmarkResult|null, recent:[BenchmarkResult]}, daily:DailyInfo, achievements:[{id,name,description,unlocked_at}], weekly:Weekly, recommendations:Recommendations}
```
`skills.scores.consistency`: computed per plan; if fewer than 3 counted runs → provisional true and consistency score can be 50 placeholder or 0; define: consistency = 0 until at least 3 runs, provisional=true for overall when fewer than 3 runs across profile; UI shows “Provisional”. `runs_counted` = number of runs in current profile or counted in window. Achievements list always all 18 definitions in stable order with `unlocked_at` null when locked.

### 6.3 Remaining endpoints

- **`GET /progress?days=30`** (`days=0` all-time or 1–3650) → `{"ok":true,"days":int,"daily":[{"date","runs","minutes","avg_accuracy","total_score_rate","total_kills"}...] (ascending, only dates with runs),"categories":[{"category","runs","minutes","avg_accuracy","best_score","avg_rating"}... all 8 categories],"pbs_recent":[{"scenario_id","name","score","accuracy","rating","at"}...max 10],"activity_dates":["YYYY-MM-DD"...]}`. `avg_accuracy` is mean of stored accuracy; `total_score_rate` sum of score per minute across runs (score*60000/elapsed); minutes = sum(elapsed_ms)/60000 rounded 2dp.
- **`GET /recommendations?minutes=15&focus=`** → Recommendations. `minutes` clamp 5–120 (invalid → 400? clamp is friendlier; validation: non-int → 400, integer clamped). `focus` one of pillar keys/categories/empty; invalid → 400. Algorithm per the deterministic coach rules in `kovax_analytics.py`; always at least 2 items for minutes ≥ 10 (warmup+focus[+cooldown]); deterministic given data.
- **Benchmarks:** `POST /benchmarks/start` (body optional/empty) → `{"ok":true,"benchmark":BenchmarkAttempt}` — returns existing active if any (resume), else creates with next monotonic order. `DELETE /benchmarks/active` → `{"ok":true,"abandoned":bool}`; active attempt and its partial runs remain in history but bench attempt marked abandoned (no longer resume; benchmark_id posts rejected 409). `GET /benchmarks` → `{"ok":true,"active":BenchmarkAttempt|null,"latest":BenchmarkResult|null,"recent":[BenchmarkResult... up to 10]}` (optional convenience).
- **Routines:** `GET /routines` → `{"ok":true,"routines":[RoutineView...]}`. `POST /routines` body `{"id": null|"custom-...", "name": str 1–60, "description": str 0–200, "items":[{"scenario_id","duration_s","rounds"}]}`: validate scenario exists, duration_s ∈ {15,30,45,60,90,120}, rounds 1–5, 1–12 items, name nonempty trimmed, description length. Create id `custom-<slug>-<4hex>` if none; updating only custom ids; reject id of builtin (400); max 40 custom routines. Response `{"ok":true,"routine":RoutineView}`. `DELETE /routines/{id}` → custom only; builtin → 400; returns `{"ok":true}`; 404 missing.
- **Custom Lab:** `POST /custom` body `{"id": null|"custom-...", "name": str 1–40, "base_id": builtin id, "params": {knobs...}, "duration_s": int 15–400, "shape": optional "orb"|"diamond"|"dummy"}` → validate base built-in exists (custom-as-base rejected), allowed knobs per kind (whitelist table below), clamp numeric ranges silently to legal bounds, ignore unknown keys (or 400 on unknown? Ignore unknown keys for forward compatibility, validate known types), merge into a deep copy of base definition, set `custom:true, base_id, id, name, duration_s, shape`; recompute `par_rate` = base.par_rate × duration-independent (unchanged), keep pillars/scoring; category/kind/camera from base; description = `"Custom: " + name` or base description; coach_tip = base.coach_tip; tags = base.tags + ["custom"]; benchmark_order removed. New custom ID `custom-<slug>-<4hex>` (slug lowercase alnum/hyphen, 4 hex from sha256 of name+time+random); updating uses existing id. Max 100 customs → 400. Response `{"ok":true,"scenario":ScenarioView}`. `DELETE /custom/{id}` only custom; 404; 409 `in_use` if referenced by any custom routine; built-in routines never reference customs; otherwise `{"ok":true}`. `POST /custom/encode` body `{"id":"custom-..."}` → `{"ok":true,"code":"KVX1-..."}`. `POST /custom/decode` body `{"code":"KVX1-..."}` → `{"ok":true,"scenario":{"name","base_id","params","duration_s","shape"}}` preview (not saved; id omitted); tampered/oversized/invalid base → 400. Share code format (exact): `payload = json.dumps({"name":..., "base_id":..., "params":..., "duration_s":..., "shape":...}, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("utf-8")`; `check = hashlib.sha256(payload).hexdigest()[:8]`; `inner = json.dumps({"d": json.loads(payload), "c": check}, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode("utf-8")`; `code = "KVX1-" + base64.urlsafe_b64encode(zlib.compress(inner, 9)).decode("ascii").rstrip("=")`. Decode: require prefix `KVX1-`, length ≤ 8192, restore padding, decompress with a 32 KiB output cap, parse JSON, recompute checksum over canonical `d` and compare with `c`, then validate base/name/knobs through the same normalizer used by `POST /custom`. Tests cover round-trip, tamper, wrong prefix, oversized, bad base.
  - Allowed tunable knobs by kind (server clamps further): all: `radius_deg` [0.4,6.0], `spawn_cone_deg` [5,180], `respawn_ms` [0,1000]; static/popcorn/switch/perception: `count` (static/popcorn/switch [1,6], perception [2,6]); popcorn: `lifetime_ms` [500,8000], `shrink` [0,0.8]; perception: `lifetime_ms` [0,8000], `cue_choices` [2,5], `cue_count` [1,2], `min_sep_deg` [0,30]; reflex: `delay_min_ms` [150,3000], `delay_max_ms` [delay_min,4000], `lifetime_ms` [0,4000]; switch: `speed_deg_s` [0,30], `turn_ms` [150,2000], `player_strafe` bool, `player_speed` [0.5,8], `lane_half_width` [0.5,5]; track_smooth/track_reactive: `speed_deg_s` [1,35], `turn_ms` [150,2000], `turn_jitter_ms` [0,800], `track_hp_ms` [0,10000], `region_half_width_deg` [2,40], `region_half_height_deg` [2,30]; strafe_track: all track_reactive knobs plus `player_strafe` true (forced), `player_speed`, `lane_half_width`; reflex/perception/static/flick: shape orb/diamond/dummy allowed (dummy body_hp fixed 2); `pitch_min_deg/pitch_max_deg` allowed look kinds [bounds]. Also `delay_max_ms` adjust to ≥ delay_min after clamping. For knobs not allowed for a kind, ignore. `duration_s` must be an integer; values outside [15,400] → 400 validation error.
- **Profile:** `PUT /profile` body `{"name"?: str 1–32 trimmed, "weekly_goal_min"?: int 15–1000}` → validate at least one; persist; `{"ok":true,"profile":{"name","weekly_goal_min"}}`. Invalid → 400.
- **Scenarios detail:** not required (bootstrap has all).
- **Unknown routes** are FastAPI 404; fine. Add custom exception handlers? Router-level only; ensure own handlers catch exceptions.

### 6.4 Built-in routines (exact IDs/names; items finalized by backend, must be valid)

`builtin-warmup` Quick Warmup; `builtin-flick` Flick Lab; `builtin-tracking` Tracking Endurance; `builtin-precision` Precision Reset; `builtin-switching` Switch Speed; `builtin-ranked` Ranked Ready. Each 3–6 items, valid scenario IDs, durations allowed, rounds 1–3, total seconds 180–420.

---

## 7. Database and shared Python module

- DB file: `plugin_data_dir("kovax") / "kovax.db"` (resolve via Hermes helper at call time; tests may set `HERMES_HOME` to a temp dir). Do not use `ctx.state.data_dir` (different namespace). No DB access at import time. No writes outside data dir.
- Schema (SQLite, `PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000`; create tables if missing; `meta.schema_version=1`):
  - `meta(key TEXT PRIMARY KEY, value TEXT NOT NULL)` — `schema_version`, `profile_name`, `weekly_goal_min`, `daily:<date>` JSON maybe, `custom_seq`.
  - `runs(id INTEGER PRIMARY KEY AUTOINCREMENT, run_uid TEXT NOT NULL UNIQUE, scenario_id TEXT NOT NULL, scenario_name TEXT NOT NULL, category TEXT NOT NULL, mode TEXT NOT NULL, run_date TEXT NOT NULL, created_at TEXT NOT NULL, duration_ms INTEGER NOT NULL, elapsed_ms INTEGER NOT NULL, score REAL NOT NULL, accuracy REAL NOT NULL, kills INTEGER NOT NULL, rating REAL NOT NULL, rating_provisional INTEGER NOT NULL DEFAULT 0, is_pb INTEGER NOT NULL DEFAULT 0, routine_id TEXT, benchmark_id INTEGER, daily_date TEXT, summary_json TEXT NOT NULL, segments_json TEXT NOT NULL, settings_json TEXT NOT NULL, tier TEXT)` + indexes on `(scenario_id, mode, id)`, `(run_date)`, `(benchmark_id)`.
  - `runs.summary_json` = sanitized summary incl. segments? Avoid duplicate huge storage: store full summary without segments in `summary_json`; `segments_json` separate; API detail reconstructs `summary` with segments merged. Either is fine; keep both consistent.
  - `custom_scenarios(id TEXT PRIMARY KEY, name TEXT NOT NULL, base_id TEXT NOT NULL, data_json TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`.
  - `routines(id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', items_json TEXT NOT NULL, builtin INTEGER NOT NULL DEFAULT 0, created_at TEXT, updated_at TEXT)`.
  - `benchmarks(id INTEGER PRIMARY KEY AUTOINCREMENT, started_at TEXT NOT NULL, completed_at TEXT, status TEXT NOT NULL DEFAULT 'active', scenario_ids_json TEXT NOT NULL, results_json TEXT NOT NULL DEFAULT '[]', score REAL, tier TEXT, tier_index INTEGER, pillars_json TEXT, task_scores_json TEXT)` — status `active|completed|abandoned`; at most one active enforced in code/transaction.
  - `daily(date TEXT PRIMARY KEY, scenario_id TEXT NOT NULL, seed INTEGER NOT NULL, best_score REAL, best_run_id INTEGER, completed_at TEXT)`.
  - `achievements(id TEXT PRIMARY KEY, unlocked_at TEXT NOT NULL)`.
- All SQL parameterized. JSON dumps canonical (`ensure_ascii=False`, compact) for stored blobs. Store `daily_date` on run when mode=daily. Run date from server `date.today().isoformat()` at submission; `created_at` UTC ISO (`datetime.now(timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z')`). `started_at` client field stored in summary/settings? Not needed; omit column.
- Shared module: `kovax_core.py` self-contained (no relative imports) exposing a facade (`get_store()/Store(data_dir)` etc.) that both `__init__.py` and `dashboard/plugin_api.py` load exactly once via `sys.modules` alias `hermes_kovax_core` (`importlib.util.spec_from_file_location`). `kovax_store.py` and `kovax_analytics.py` may be loaded by path and registered as `hermes_kovax_store`/`hermes_kovax_analytics` submodules in sys.modules inside `kovax_core.py` (or fold them into `kovax_core.py`; agent choice) so all three entrypoints share one set of functions/classes. `__init__.py` may be imported as a package by Hermes (`hermes_plugins.kovax` or similar); absolute-path alias loading avoids relative-import failures. Test both entrypoints in one process and prove one DB.
- Import-time constraints: no DB creation, no file reads that fail when data files missing? Loading `data/scenarios.json` at import is fine (relative to `__file__`), but prefer lazy cache. No network, no subprocess, no environment-secret reads.
- Data dir helper: prefer the documented public plugin API (`hermes_cli.plugins.plugin_data_dir` / `plugins.plugin_storage.plugin_data_dir` / whatever local source marks public). Verify against `plugin_validate_private_imports` warnings; use the lowest-warning path. If unavailable, fallback only when `HERMES_HOME` env is set (dev/tests); never hardcode user home. Avoid `ctx.state` for the DB.

---

## 8. Agent tools, slash command, skill, manifest

`plugin.yaml` (confirmed keys only; no `config_schema`, no `requires_env`, no hooks/middleware, no capabilities):

```yaml
name: kovax
version: "1.0.0"
manifest_version: 2
api_version: 1
description: >-
  KovaX — an original, local-first aim trainer game inside Hermes Desktop...
author: Elshayib
license: MIT
homepage: https://github.com/Elshayib/hermes-kovax
requires_hermes: ">=0.22.6"
platforms: [windows, macos, linux]
tags: [game, aim-trainer, desktop, kovax]
provides_tools: [kovax_open, kovax_scenarios, kovax_stats, kovax_recommend, kovax_history, kovax_routines]
provides_hooks: []
```

(`requires_hermes` floor must pass `hermes plugins validate` and not exceed the current Hermes release.)

`toolset` for all tools = `kovax`; each schema has `"name"` equal to tool name, precise description, parameters JSON Schema object. Friendly display names acceptable.

Tool handlers (in `tools.py`, schemas in `schemas.py`, registered in `__init__.py`):
- Handler signature `def handle(args: dict, **kwargs) -> str`; returns `json.dumps(payload)`; wrap in try/except returning `{"ok": false, "error": "..."}`. Validate/coerce args defensively (never KeyError). Some tools need `session_id`, `parent_agent` etc. from kwargs for `ctx.request_client`; registration closure can pass ctx. `ctx.register_tool(name=..., toolset="kovax", schema=..., handler=..., description=..., emoji="🎯")`.
- `kovax_open`: args `{view?: enum(home,scenarios,scenario,routines,benchmark,progress,lab,settings,play), scenario_id?: str, duration_s?: int(15..600)}`. Calls `ctx.request_client(session_id, 'trainer.open', payload, timeout=5)` when `session_id` in kwargs; catches failure/no window → `{ok:false,reason:'no_desktop',hint:'Open KovaX from the Hermes sidebar, or run /aim open in Hermes Desktop.'}`; success `{ok:true,opened:true, view, scenario_id?}`. No long block (5 s max). If session_id missing, no_desktop.
- `kovax_scenarios`: args `{category?, search?, kind?, benchmark_only?: bool, limit?: int(1..100, default 30)}`; returns `{ok:true,count,scenarios:[{id,name,category,kind,camera,difficulty,duration_s,custom,benchmark(bool),pb,plays,best_rating,description,coach_tip}]}` sorted benchmark first/name; search case-insensitive over name/description/tags.
- `kovax_stats`: args `{days?: int(1..3650, default 30), scenario_id?, category?}`; returns `{ok:true,profile,skills,rank,volume:{runs,minutes,days_active,streak_days,weekly_goal_min,weekly_minutes},accuracy:{avg,recent_avg},trend:[{date,runs,avg_accuracy,score_rate,minutes}],strengths:[{pillar,score}],weaknesses:[...],recent_pbs,benchmark_latest,scenario_stats?}`. Filter by scenario/category if given. Validate IDs; unknown scenario → error JSON (ok false) or empty? Return error.
- `kovax_recommend`: args `{minutes?: int(5..120, default 15), focus?: str}`; returns Recommendations directly `{ok:true,...}`.
- `kovax_history`: args `{limit?: int(1..50, default 10), scenario_id?, category?, mode?, days?: int(1..3650)}`; returns `{ok:true,count,runs:[RunSummary...]}`.
- `kovax_routines`: args `{action?: enum(list,show,create,delete) default list, id?, name?, description?, items?: [{scenario_id, duration_s, rounds}]}`; list → `{ok:true,routines}`, show → `{ok:true,routine}` or not found error, create → calls same core function as POST /routines and returns `{ok:true,routine}`, delete → custom only; built-in → `{ok:false,error}`. All validation identical to REST.
- Slash `/aim`: registered via `ctx.register_command("aim", handler, description="KovaX aim trainer: open, stats, scenarios, recommend, history", args_hint="[open [scenario] | stats [days] | scenarios [category] | recommend [minutes] | history [n] | help]")`; handler `def aim_command(raw_args: str, **kwargs) -> str`: parses first token; `open` → request desktop via `ctx.request_client` if kwargs has session_id (slash handler may receive session context? If not, return hint to click sidebar; never error), `stats` → formatted text summary, `scenarios` → text bullet list, `recommend` → formatted plan, `history` → text list, `help` → help; unknown → usage. Must never raise. Ensure the name `aim` does not collide with a built-in (verified by `hermes plugins validate`).
- Skill: `skills/aim-training/SKILL.md` valid frontmatter (`name: aim-training`, `description: ...` ≤ 60 chars? description rules for skills; body describes when to use KovaX tools, how to read metrics, coaching guardrails, privacy note, example prompts). Registered via `ctx.register_skill("aim-training", path, description=...)`; check signature in local ctx docs. Skill directory name `aim-training`.
- `__init__.py register(ctx)`: import tools/schemas lazily or top-level (no DB import side effect); register six tools, `/aim` command, skill; no hooks/middleware; log a single info line. Handle optional APIs with `getattr` if older Hermes. No network. `ctx.on_unload` optional to close anything (no persistent connections).

---

## 9. Validation gates and evidence (all agents)

- JS: `node --test tests/js/core.test.mjs` (and any render tests) from repo root; generated bundle parse check (`node --check desktop/plugin.js` works because package.json `"type":"module"`).
- Python (no pytest dependency): `python -m unittest discover -s tests/python -t . -v` from repo root (tests add `tests/python` + repo root to sys.path as needed). Unit tests must use temp dirs for HERMES_HOME/data. Test-only deps are listed in `requirements-test.txt` (`fastapi`, `httpx`, `pyyaml`).
- Hermes: `hermes plugins doctor . --ci`; `hermes plugins validate . --install-deps --json`; both run with repo root as plugin dir; ensure no `.venv`, `node_modules`, `__pycache__`, `.pytest_cache`, `.git` inside validated copy or rely on `.gitignore`? Validator scans the tree; clean caches before final validation and keep tests from generating `__pycache__` under plugin? Running tests creates `__pycache__`; QA must remove all `__pycache__` before validation/release and `.gitignore` them. Also clean `.pytest_cache`.
- Desktop surface lint: run local Hermes `desktop_surface_findings(source)` on generated `desktop/plugin.js` in QA tests; require 0 refusals and 0 review cues. `build.py --check` also blocks.

---

## 10. Definition of done for v1.0

All gates in §9 green; all 32 scenarios playable and simulated headlessly; UI views functional; REST/tool flows working; live Desktop smoke (or documented environment limitation); zero validator errors; README/CHANGELOG/LICENSE/SECURITY complete; git commit ready. Post-1.0 items are not half-built in v1.0; they are documented as roadmap.
