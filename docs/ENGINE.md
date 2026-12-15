# KovaX Core Engine (`src/desktop/core.js`)

Pure, deterministic aim-trainer simulation implementing `docs/CONTRACTS.md` §1.1, §2 (params/scoring), §3 (API/metrics/events/summary).

- **No imports, no host APIs** (`window`/`document`/`performance`/`Date`/`Math.random`/timers). Only `Math` and values passed in.
- Every top-level identifier is `VX_`-prefixed; the build strips the `export ` prefix so the bundle shares these names.
- Determinism: seeded Mulberry32 (`VX_mulberry32(seed)`), re-seeded on every `start()`. Same scenario + seed + input timeline + fixed-step calls → identical summary and events (tested).
- Units: angles are radians in `getView()`/math; degrees at scenario/summary API boundaries. Distances are world units. Times are ms.

## Public exports

```js
export const VX_STEP_MS = 1000 / 240;
export function VX_createEngine(options) -> engine;
export function VX_project(view, wx, wy, wz, out) -> out;   // {x,y,z,visible}
export function VX_aimPoint(view, dist, out) -> out;        // {x,y,z}
```

`options = { scenario, seed, mode, durationMs, sensitivity, aspect }`
- `scenario`: `{ id, kind, camera, shape, params, scoring }`; missing params/scoring keys fall back to contract defaults. Missing `camera` derives from `kind` (look for flick/track*/switch/strafe_track, cursor otherwise). Missing `shape` → orb. Unknown `kind` behaves as `static`.
- `seed`: uint32 (`(Number(seed)||0)>>>0`). `mode`: string copied to summary. `durationMs`: `0`/missing = endless.
- `sensitivity`: `{ cm360=30, dpi=800, xMult=1, yMult=1, fovRef=103 }` (also accepts `x_mult`/`y_mult`/`fov_ref`); clamped cm360 5–100, dpi 100–32000, mults 0.25–2, fov 70–130. `aspect` default 16/9, clamped 0.1–10.
- Internally targets are preallocated (pool of 64) and reused; `getView()`, `getLive()`, `getTargets()` and the raycast result are pooled/internal.

## Engine methods

| Method | Notes |
|---|---|
| `configure({aspect?, sensitivity?})` | Merges/clamps values, recomputes lens + aim immediately; allowed while running. Latest settings appear in summary. |
| `start()` | Resets run state, re-seeds RNG, clears aim/cursor/keys/fire, resets playerX, clears segments/events/summary, spawns initial targets or first reflex/perception wait. Callable after completion/idle. |
| `advance(dtMs)` | No-op unless `running` and not paused. Adds `clamp(dtMs, 0, 100)` to accumulator; consumes whole `VX_STEP_MS` steps. Negative/NaN treated as 0. Completion checked after each step. |
| `finish()` | If running (even paused): pushes final partial segment if any, completes at current simulated elapsed. No-op otherwise. |
| `setPaused(bool)` | `advance` no-ops while paused; mouse/fire inputs are ignored while paused. |
| `mouseDelta(dx, dy)` | Raw mouse counts; ignored unless running and not paused. Applies immediately: look `yaw += dx*radPerCount*xMult`, `pitch += dy*radPerCount*yMult` (pitch clamped ±89°; yaw unbounded); cursor `crossX += dYaw/tanHalfH`, `crossY += dPitch/tanHalfV`, clamped ±1. |
| `setCursorNDC(nx, ny)` | Absolute pointer coordinates for Cursor mode: clamps each axis to [-1, 1], sets `crossX/crossY` directly (NDC, +y up), recomputes the aim ray immediately. Ignored when `camera !== 'cursor'` or after completion (CONTRACTS §3.1). |
| `fireDown()` | Ignored if not running/not paused/already down (auto-repeat ignored). Tracking kinds set `firing=true` only. Click/reflex/perception kinds increment `clicks` and `shots` and resolve immediately. |
| `fireUp()` | Clears `primary` and `firing` unconditionally. |
| `keyDown/Up(code)` | Only `'KeyA'`/`'KeyD'`; tracked independently; only move the camera when `camera==='look'` and (`params.player_strafe` or `kind==='strafe_track'`). Cleared on `start()`. |
| `getView()` | Pooled: `{x,y,z,yaw,pitch,aspect,fovRef,tanHalfV,tanHalfH,aimYaw,aimPitch,aimX,aimY,aimZ,crossX,crossY,dirX,dirY,dirZ}`. `x=playerX,y=0,z=0`; camera yaw/pitch are 0 in cursor mode; `cross*` 0 in look mode; `aim*` unit aim direction; `dir*` mirrors `aim*` (contract lists both without separate semantics). |
| `getTargets()` | Live internal array (do not mutate). Dead/pending entries remain until reused; length ≤ 64. |
| `getLive()` | Pooled: `{phase,elapsedMs,remainingMs,score,accuracy,combo,maxCombo,kills,hits,shots,cueIdx,targetsAlive,trackOnTargetMs,trackFireMs,firing,primary}`. `remainingMs` is `-1` for endless. `cueIdx` is the active perception cue or `-1`. `firing` is true only while firing in tracking kinds. |
| `drainEvents()` | Returns current event array and replaces the queue with a fresh array; pooled event objects are recycled on later drains (consume drained events before the next drain). |
| `getSummary()` | `null` until complete; then the summary object (same reference as the `complete` event). |

### View math

- `forward = (sin yaw cos pitch, sin pitch, cos yaw cos pitch)`, `right = (cos yaw, 0, -sin yaw)`, `up = cross(forward, right)`.
- FOV: `tanHalfV = tan(fovRef/2°)/(16/9)`, `tanHalfH = tanHalfV * aspect` (Hor+: fixed vertical FOV, aspect widens horizontal).
- Sensitivity: `counts360 = (cm360/2.54)*dpi`, `radPerCount = 2π/counts360`.
- `VX_project`: basis from `view.yaw/pitch`; `out.x = xv/(zv*tanHalfH)`, `out.y = yv/(zv*tanHalfV)`, `out.z = zv`, `visible = zv > 0.05`; |zv| < 1e-4 guarded to keep outputs finite.
- `VX_aimPoint`: `out = (view.x + aimX*dist, view.y + aimY*dist, view.z + aimZ*dist)`.
- Cursor aim dir: normalize `(crossX*tanHalfH, crossY*tanHalfV, 1)`; `aimYaw = atan2(aimX, aimZ)`, `aimPitch = asin(aimY)`.

## Simulation model

### Targets and hit model

Target fields: `{id, alive, x, y, z, r, shape, colorIdx, hp, maxHp, flash, spawnAt}` (`shape`: 0 orb, 1 diamond, 2 dummy). Target objects also carry internal motion/timer fields (`yawDeg`, `cx/cy/bx/by`, `vx/vy`, `motionMode`, `hpAccum`, `pending`, `respawnAt`, `inRound`, …) — implementation detail; consumers must not rely on them.

- `rWorld = distance * tan(radius_deg°)`; `r` is the visual scale radius (`dist * tan(currentRadiusDeg)`), so popcorn shrink is reflected in `r` and in hit tests.
- Dummy: head sphere `(anchor, 0.56*r)`, body sphere `(anchor − (0,1.18*r,0), 0.72*r)` (world up = +Y). Ray–sphere nearest positive entry; if both hit, head wins when `tHead ≤ tBody + 1e-4`. Head always kills (headshot); body decrements `hp` (default `body_hp=2`) and kills at `hp ≤ 0`, never a headshot.
- Orb/diamond: single sphere `(anchor, r)`, any hit kills.
- Hit selection across targets: nearest positive intersection.
- Precision = `clamp(1 − angleDeg(aimDir, zoneCentreDir) / zoneAngularRadiusDeg, 0, 1)`; zone angular radius: orb/diamond `radius_deg`, dummy head `0.56*radius_deg`, body `0.72*radius_deg`. Angle measured from the ray origin `(playerX,0,0)`.
- `flash`: set to 1 on hit, decays linearly over 180 ms.

### Kinds

- **Click kinds** (`static`, `flick`, `popcorn`, `switch`):
  - `count` forced to 1 for `flick`.
  - Initial targets spawn at `elapsed=0`; killed/expired targets respawn after `respawn_ms` at the current aim (look) / a fresh location (cursor) into the same slot.
  - Look spawns: yaw around current aim by `spawn_cone_deg` (flick: `±uniform(minSep, cone)`, or full ±π when cone ≥ 180; non-flick: `±uniform(0, cone)`), pitch in `[pitch_min_deg, pitch_max_deg]`, `distance` clamped 5–80, retried up to 30× until angular separation from aim ≥ `min_sep_deg` and from other alive targets ≥ `max(radius*1.6, minSep*0.5)`. World pos is absolute around origin `(0,0,0)` from yaw/pitch/dist.
  - Cursor spawns for static/popcorn in NDC `x∈[-0.94,0.94]`, `y∈[-0.82,0.82]`: `grid` selects distinct cells from 4×3 (`x={-0.72,-0.24,0.24,0.72}`, `y={-0.62,0,0.62}`) with ±0.04 jitter; `cluster` picks centre in ±0.55/±0.45 and scatters ±0.28; `random`/`single` uniform in region. Separation from other alive targets uses true angular separation ≥ `min_sep_deg` (retried up to 40×); targets may spawn near cursor origin.
  - New cursor-camera kinds (§3.1 addendum): `flick` and `switch` spawn one target per spawn/kill on the cursor plane inside `x∈[-0.9,0.9]`, `y∈[-0.8,0.8]` at least `min_sep_deg` (true angular) away from the current cursor and from other alive targets (`VX_pickCursorPlane`, 40 retries). Flick ignores `spawn_cone_deg`/pitch bounds; `pattern` applies only to static/popcorn.
  - `popcorn`: `lifetime_ms` expiry → `expire` event, `expired++`, combo reset, `expire` score penalty, respawn after `respawn_ms`. Radius shrinks linearly by `shrink` over the lifetime (hit test uses shrunken radius).
  - `switch`: look targets bounce with velocity magnitude `speed_deg_s` (0 = static) inside a box centred at spawn (`region_half_width/height_deg`); pitch bounds also clamped to ±70°. Cursor-camera switch motion is the same bounce path in NDC: centre = spawn NDC, half-extents `min(0.94, tan(region_half_width°)/tanHalfH)` / `min(0.84, tan(region_half_height°)/tanHalfV)`, speed `tan(speed_deg_s°)/tanHalfH` NDC/s, positions clamped to `x±0.94`, `y±0.84`.
- **Tracking kinds** (`track_smooth`, `track_reactive`, `strafe_track`): single target; look camera; spawn cone `min(spawn_cone_deg*0.35, 10°)`; motion centre = spawn yaw/pitch; box half-extents `region_half_width/height_deg`; pitch clamped to [-70, 70].
  - `track_smooth` pattern: `orbit` (default/unknown) `yaw=cx+Ax·sin(w·t+phase)`, `pitch=cy+Ay·cos(w·t+phase)`, `w=speed/max(1,√(Ax²+Ay²))` rad/s, t in s, degrees; `zigzag` uses the contract's `tri()` formula + `0.3·Ay·sin(t·speed/max(1,0.6·Ax))`; `bounce` diagonal `speed/√2` per axis with reflection.
  - `track_reactive`/`strafe_track`: velocity `speed_deg_s` at random angle; bounce at box bounds; next direction at `turn_ms ± turn_jitter_ms`, ≥25° from current heading, inward bias within 6° of a bound, yaw bias toward aim when >60° away. `strafe_track` forces player A/D strafing even if `player_strafe` is absent.
  - Cursor-camera tracking (§3.1 addendum): spawns a single target near a random NDC centre (retried up to 30× until ≥ `min_sep_deg` from the current cursor); half-extents `min(0.94, tan(region_half_width°)/tanHalfH)` and `min(0.84, tan(region_half_height°)/tanHalfV)`; speed `tan(speed_deg_s°)/tanHalfH` NDC/s; same `orbit`/`zigzag`/`bounce`/reactive path shapes with `turn_ms`/`turn_jitter_ms` in NDC, positions clamped to `x±0.94`, `y±0.84`; the reactive 6° bound margin becomes `tan(6°)/tanHalf` and the aim bias uses the cursor direction. `track_hp_ms`, kills, respawns, scoring and metrics semantics are unchanged. `player_strafe` is not applied in cursor camera (`canStrafe` stays false).
  - Firing: `track_fire_ms` accumulates whenever primary is down (including respawn gaps). While firing and a target is alive, angular error to the zone centre is accumulated regardless of hit (`fireErrSum`, `fireErrSqSum`). When on target: `track_on_target_ms`, dt-weighted precision, tick score `track_tick · dtSec · (1 + track_precision_max/100 · precision) · mult` (not rounded per step), and `hpAccum += dtMs`. `track_hp_ms > 0` kills at `hpAccum ≥ track_hp_ms`; 0 = unkillable. Dummy head intersection kills immediately. Kill emits `hit`+`kill` (combo++, ttk = now − spawnAt, no speed bonus), schedules respawn after `respawn_ms`. Combo is not reset by fire gaps.
  - Smoothness: every running step `v = hypot(ΔyawDeg_wrapped, ΔpitchDeg)/dtSec`; `accel = |v − prevV|/dtSec` accumulated only while firing; `prevV`/prev aim updated every step (initial `prevV=0`, prev aim = start aim); `track_smoothness = 100·clamp(1 − (accelSum/max(1,accelSteps))/60000, 0, 1)` (no firing samples → 100).
- **Round kinds** (`reflex`, `perception`):
  - State machine: waiting → active → waiting. First round shows after `uniform(delay_min_ms, delay_max_ms)`; after each resolution the next shows after `respawn_ms + uniform(delay_min_ms, delay_max_ms)`. `roundAppearAt`/`spawnAt` = elapsed of the step that spawned the round.
  - Waiting click: `early` event, `early_clicks++`, `-early` penalty, combo = 0. The wait continues.
  - Active click (and every fire press counts in `shots`/`clicks`, per literal summary definition):
    - Hits a target sphere: reflex is always correct; perception is correct iff clicked target `colorIdx === cueIdx`.
    - Correct: `reactionMs = elapsed − roundAppearAt`; hit award + kill award (with speed bonus using `reactionMs`, no headshot bonus); combo++; emits `hit`, `kill` (`ttkMs = reactionMs`, `reactionMs`, `headshot:false`), then `round_correct`. Round ends (`correct++`, `hits++`, `kills++`).
    - Wrong (wrong-colour option, or active click hitting nothing): emits `wrong` (`miss` is emitted first when the click hits nothing), `wrong++`, `misses++`, `-wrong` penalty, combo = 0. Clicking empty emits `miss` for audio but applies only the `wrong` penalty. Round ends.
    - Timeout (`lifetime_ms > 0`): `round_missed`, `missed_rounds++`, `misses++`, combo = 0, no score change (`expire` is popcorn-only). Round ends.
  - Perception round spawn: `cueIdx = rng(0..cue_choices−1)`; `count` options spawned; exactly `min(cue_count, count)` get `colorIdx = cueIdx`, distractors get a random other colour in `[0, cue_choices)`. `live.cueIdx` exposes the cue while active, `-1` otherwise.
  - Accuracy for rounds = `100·correct / max(1, rounds + early_clicks)` where `rounds = correct + wrong + missed_rounds`.

### Scoring

Defaults: `hit 100, kill 50, precision_max 60, combo_step 2, combo_cap 20, miss −25, expire 0, wrong −100, early −50, speed_par_ms 0, speed_bonus_max 0, track_tick 40, track_precision_max 20, headshot_bonus 50`.

- `mult = 1 + min(combo, combo_cap) * combo_step / 100`, computed before the awards of an action.
- Click hit: `round((hit + precision_max·precision) · mult)`. Killing shot additionally `round((kill + (headshot?headshot_bonus:0) + speedBonus) · mult)`, then `combo++`. Tracking kill: `round((kill + (headshot?headshot_bonus:0)) · mult)` (no speed bonus), `combo++`. Reflex/perception correct: hit award + `round((kill + speedBonus) · mult)`, `combo++`.
- `speedBonus = speed_bonus_max · clamp(1 − elapsedForKill/speed_par_ms, 0, 1)` when `speed_par_ms > 0`; `elapsedForKill` = ttkMs (click) or reactionMs (rounds); tracking gets 0.
- Non-lethal dummy body hit: hit award only, no combo change.
- Miss: `score = max(0, score + miss)`, combo = 0. Wrong/early/expire: same with their penalties, combo = 0. Score floor 0 everywhere. Segment deltas are the **applied** score changes (post-floor), so `Σ segment.score = final score` and segment hits/shots/kills sum to totals (tested).

### Segments and completion

- Step order: `elapsed += STEP`; strafe; round timers/round spawn/timeout; target motion/timers/respawn/expire/shrink; tracking tick/error/smoothness; completion check; segments.
- A segment is pushed whenever `elapsed − lastSegAt ≥ 1000` (1e-6 tolerance for float drift), holding applied deltas since the last push; `segment` event emitted with `{type:'segment', index, score, hits, shots, kills, on_target_ms, fire_ms}`. Index 0-based.
- Completion when `elapsed ≥ durationMs − 1e-6`: `elapsed = durationMs` (clamped), boundary segments pushed, then final partial segment if `elapsed > lastSegAt + 1e-6` (even if all deltas are 0), then summary built and `complete` event pushed last. `finish()` does the same at current simulated elapsed. `elapsed_ms === duration_ms` for timed completions; none for 0 ms.

## Events

All events are pooled objects (recycled after `drainEvents()`); fields present exactly per type (unused keys are deleted on reuse).

| type | fields |
|---|---|
| `hit` | `targetId, x, y, z, precision, headshot, kill, colorIdx` |
| `kill` | `targetId, x, y, z, precision, headshot, colorIdx, ttkMs, reactionMs, scoreGain` |
| `miss` | (type only) |
| `expire` | `x, y, z, colorIdx` |
| `wrong` | `x, y, z` |
| `early` | (type only) |
| `round_correct` | `reactionMs, targetId, x, y, z, colorIdx, headshot:false` |
| `round_missed` | (type only) |
| `segment` | `index, score, hits, shots, kills, on_target_ms, fire_ms` |
| `complete` | `summary` (same reference as `getSummary()`) |

Ordering: a killing click emits `hit` then `kill`; a correct round emits `hit`, `kill`, `round_correct`; an empty active round click emits `miss` then `wrong`; segment events precede `complete`, which is always last. `hit`/`kill`/`expire`/`round_correct`/`wrong` coordinates are the target anchor `(x,y,z)` (except `wrong` on an empty click, which reports the aim point at `distance`; `wrong` on a wrong option reports that option's anchor).

## Summary

Exact keys (in contract order, verified by test):
`version, scenario_id, mode, seed, duration_ms, elapsed_ms, score, accuracy, shots, hits, misses, clicks, kills, expired, max_combo, kps, spm, avg_ttk_ms, avg_precision, avg_flick_error_deg, overflicks, underflicks, headshots, headshot_pct, avg_reaction_ms, best_reaction_ms, rounds, correct, wrong, missed_rounds, early_clicks, track_fire_ms, track_on_target_ms, track_accuracy, track_avg_error_deg, track_error_std_deg, track_smoothness, segments, sensitivity {cm360, dpi, x_mult, y_mult, fov_ref}`.

Per-kind semantics as frozen in CONTRACTS §3; notable zero patterns:
- **Click kinds**: all click fields populated; tracking/round fields 0. `accuracy = round2(100·hits/shots)`; `avg_ttk_ms = mean(killTime − spawnAt)`; `avg_precision = mean precision over all hits`; `avg_flick_error_deg = mean angle(aim, killed zone centre) over click kills`; `headshot_pct = 100·headshots/kills`; over/under counts from missed shots. `clicks === shots`.
- **Tracking kinds**: `shots=clicks=0`, `hits=misses=expired=0`, all round fields 0, plus `overflicks/underflicks/avg_flick_error_deg=0` and `avg_ttk_ms = mean tracking-kill ttk`; `avg_precision` = dt-weighted on-target precision; `track_*` populated; `track_smoothness = 100` if never fired; `headshots`/`headshot_pct` count only dummy head kills.
- **Round kinds**: `avg_ttk_ms = avg_reaction_ms`; `avg_reaction_ms`/`best_reaction_ms` over correct rounds (0 if none); `shots=clicks` = every fire press; `hits=kills=correct`; `misses = wrong + missed_rounds`; click-only fields (`avg_precision`, `avg_flick_error_deg`, `overflicks`, `underflicks`, `headshots`, `headshot_pct`) are 0; tracking fields 0; `expired` 0.
- `accuracy` is rounded to 2 decimals; `headshot_pct` to 2 decimals; other values are unrounded finite doubles. `kps = kills·1000/max(1, elapsed_ms)`, `spm = score·60000/max(1, elapsed_ms)`. `segments` are fresh copies `{i, score, hits, shots, kills, on_target_ms, fire_ms}`.

## Performance / allocation notes

- Hot path (`advance` per fixed step, `mouseDelta`, `fireDown`): no array/object allocation beyond pooled event objects (event objects are pre-allocated/reused; segment objects are allocated once per 1000 ms; `drainEvents` allocates one fresh queue array). Target objects come from a 64-slot pool; raycast writes into one pooled `hit` object; `getView`/`getLive` are pooled.
- Small temporary arrays are allocated only on spawns (grid cell order, perception match flags, small shuffle lists) — never per step/frame. The summary and its segment copies are built once at completion.
- Microbenchmark (`node --test`, 5000 timed steps per scenario, `performance.now()` includes timer overhead): see test output `[bench]` lines. On the build machine worst case ~0.002 ms/step average (p99 ~0.007 ms), versus the 4.167 ms 240 Hz budget. A full 60 s seeded run (14,400 steps + scripted input + draining) takes ~8–50 ms in tests.

## Contract interpretations / flags

Where CONTRACTS §3 is ambiguous, the most literal reading was used:

1. **Mouse `dy` sign**: `pitch += dy·radPerCount·yMult`, literally. Browser `movementY` is positive downward, so the app should pass `-movementY` if upward mouse motion should look up. Engine does not negate.
2. **Cursor NDC delta**: "moves NDC by θ / tanHalf" implemented as `Δangle / tanHalf` (not `tan(Δangle)/tanHalf`).
3. **`kill.scoreGain`** = the kill award only (excludes the hit award from the same shot), computed with the multiplier in force before combo increments.
4. **`hit`/`kill` `x,y,z`** = target anchor; `wrong` on wrong option = that target anchor; `wrong` on empty click = aim point at scenario `distance`.
5. **Reflex/perception summary counts**: `shots`/`clicks` count every fire press while running (including early and wrong clicks) per literal wording; `hits` = correct rounds, `misses` = wrong clicks + missed rounds; `accuracy = correct/(rounds+early)`.
6. **Early click** does not reset the waiting timer and counts as both `shots` and `early_clicks`.
7. **Round timeout** emits `round_missed`, resets combo, increments `missed_rounds`/`misses`, and applies no score penalty (`expire` is specified for popcorn only). Wrong click applies only `wrong` (the accompanying `miss` event for an empty click does not also apply the `miss` penalty). Perception respawn delay is applied **before** the next round's `delay_*` wait: `nextShow = now + respawn_ms + uniform(delay_min, delay_max)`.
8. **Over/underflick dummy radius**: `e` uses the anchor centre direction per contract; `radiusAng` for dummy is `0.72·radius_deg` when the body centre is closer to aim than the head, otherwise `0.56·radius_deg`; orb/diamond use the current (shrunk, for popcorn) `radius_deg`.
9. **Look-mode separation** uses true angular separation (not a rectangular NDC threshold). Grid jitter = ±0.04 NDC. Multi-target look separation = `max(radius·1.6, minSep·0.5)`.
10. **Tracking spawn**: orbit/zigzag targets are placed at their motion formula's `t=0` position so there is no teleport on the first step; `cx/cy` remain the spawn aim-relative centre. Tracking headshots (dummy) count; tracking `avg_precision` is dt-weighted on-target precision. `track_smoothness` returns 100 when there are no firing acceleration samples.
11. **`dirX/Y/Z`** in `getView()` mirrors `aimX/Y/Z` (contract lists both without separate semantics).
12. **Target objects** expose the contract fields plus internal motion/timer fields; consumers should use only the documented fields.
13. **Endless `finish()`** pushes any partial segment and completes at current simulated elapsed; calling `finish()` at elapsed 0 produces zero segments.
14. **Look spawns during strafing** remain absolute around the world origin per contract (`yawAbs = aimYawAtSpawn + spin`, world from origin), so camera lateral offset shifts the apparent bearing.
15. **Cursor camera for all 9 kinds (§3.1 addendum):** existing cursor-native kinds (static/popcorn/reflex/perception) keep their original spawn ranges/patterns so built-in summaries and fixtures are unchanged; the newly cursor-capable kinds (flick/switch/track*) use spawns inside `x±0.9`, `y±0.8`, and motion clamped to `x±0.94`, `y±0.84`. Cursor-plane targets store their NDC position/centre/extents in the internal `yawDeg/pitchDeg/cx/cy/bx/by` fields (implementation detail; world `x/y/z` are derived through `tanHalf` at `z = distance`).
16. **`setCursorNDC` input guards:** literal §3.1 reading — ignored when the camera is `look` or the phase is `complete`; non-finite coordinates are treated as 0 before clamping. It may update the virtual cursor while idle (before `start`, which resets it) or paused.
17. **Cursor-mode tracking speed conversion:** half-extents use `tan(deg)/tanHalf` per axis; the scalar tracking speed used for `orbit` frequency and reactive/bounce velocity magnitude is `tan(speed_deg_s°)/tanHalfH`. Reactive bound margin and aim-bias threshold reuse the look-mode 6°/60° values via `tan` conversion / true NDC angular separation.

## Tests

`node --test tests/js/core.test.mjs` from the repo root covers sensitivity/FOV/cursor clamp, look rotation, `VX_project`/`VX_aimPoint`, orb + dummy head/body hits, all 9 archetypes, determinism (same seed/inputs → identical summary + events), scoring/combo/speed/headshot/floor, over/underflick, tracking accuracy/error/smoothness/kill, reflex/perception early/wrong/timeout/correct, strafing, segments, endless/manual finish, pause, event ordering/payloads, malformed-input robustness, a seeded 60 s scripted bot run for each of the 9 archetypes, and the `advance` microbenchmark. `node --test tests/js/cursor_fallback.test.mjs` covers `setCursorNDC` (clamp, aim recompute, look/paused/completed guards), all 9 archetypes in cursor camera, cursor-plane spawn/motion bounds, flick away-from-cursor respawns, switch/tracking NDC paths, tracking kills/respawns, strafe disabled and cursor-mode determinism.
