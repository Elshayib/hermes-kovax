// Cursor-mode fallback tests (docs/CONTRACTS.md §3.1 addendum).
// Run: node --test tests/js/cursor_fallback.test.mjs
//
// Covers:
//   - engine.setCursorNDC(nx, ny): absolute NDC cursor, clamping, ignored in look mode /
//     paused / after completion, immediate aim-ray recompute
//   - all 9 archetypes run in cursor camera (plane/NDC space) with sane summaries
//   - spawn/motion bounds for the newly cursor-capable kinds (flick/switch/track*)
//   - flick cursor spawns one plane target per kill away from the current cursor
//   - switch + tracking motion in NDC space, path shapes, strafe disabled, tracking kills
//   - determinism in cursor mode

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VX_STEP_MS, VX_createEngine } from '../../src/desktop/core.js';
import { runScenario } from './helpers/sim_player.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'scenarios.json'), 'utf8'));
const byId = new Map(DATA.scenarios.map((s) => [s.id, s]));

const SENS = { cm360: 30, dpi: 800, xMult: 1, yMult: 1, fovRef: 103 };
const DEG = Math.PI / 180;
const SPAWN_X = 0.9;
const SPAWN_Y = 0.8;
const MAX_X = 0.94;
const MAX_Y = 0.84;
const EPS = 1e-6;

function close(actual, expected, tol = 1e-6, msg) {
  assert.ok(Math.abs(actual - expected) <= tol,
    (msg || 'close') + `: ${actual} vs ${expected} (tol ${tol})`);
}

function scenarioOf(id, camera = 'cursor', paramsPatch) {
  const base = byId.get(id);
  assert.ok(base, 'scenario exists: ' + id);
  const sc = Object.assign({}, base, { camera });
  if (paramsPatch) sc.params = Object.assign({}, base.params, paramsPatch);
  return sc;
}

function mkEngine(scenario, extra) {
  return VX_createEngine(Object.assign({
    scenario, seed: 42, mode: 'test', durationMs: 60000, sensitivity: SENS, aspect: 16 / 9
  }, extra || {}));
}

function adv(e, ms) {
  let left = ms;
  while (left > 1e-9) {
    const d = Math.min(100, left);
    e.advance(d);
    left -= d;
  }
}

function advanceUntil(e, cond, maxSteps = 40000) {
  for (let i = 0; i < maxSteps; i++) {
    if (cond(e)) return;
    e.advance(VX_STEP_MS);
    if (e.getLive().phase !== 'running') return;
  }
  throw new Error('advanceUntil timeout');
}

function aliveTargets(e) {
  return e.getTargets().filter((t) => t.alive);
}

// Target position on the cursor plane as NDC (+y up), derived from its world anchor.
function targetNdc(v, t) {
  return { nx: t.x / (t.z * v.tanHalfH), ny: t.y / (t.z * v.tanHalfV) };
}

function ndcSepDeg(v, nx1, ny1, nx2, ny2) {
  const x1 = nx1 * v.tanHalfH, y1 = ny1 * v.tanHalfV;
  const x2 = nx2 * v.tanHalfH, y2 = ny2 * v.tanHalfV;
  const l1 = Math.sqrt(x1 * x1 + y1 * y1 + 1);
  const l2 = Math.sqrt(x2 * x2 + y2 * y2 + 1);
  let dot = (x1 * x2 + y1 * y2 + 1) / (l1 * l2);
  if (dot > 1) dot = 1; else if (dot < -1) dot = -1;
  return Math.acos(dot) / DEG;
}

// ---------------------------------------------------------------------------
// engine.setCursorNDC
// ---------------------------------------------------------------------------

test('setCursorNDC: sets absolute NDC cursor, clamps to [-1,1], recomputes aim immediately', () => {
  const e = mkEngine(scenarioOf('static-grid', 'cursor'));
  e.start();
  const v = e.getView();
  e.setCursorNDC(0.5, -0.25);
  const v1 = e.getView();
  close(v1.crossX, 0.5);
  close(v1.crossY, -0.25);
  // Aim ray = normalize(crossX*tanHalfH, crossY*tanHalfV, 1), camera fixed.
  const ax = 0.5 * v.tanHalfH, ay = -0.25 * v.tanHalfV, az = 1;
  const len = Math.sqrt(ax * ax + ay * ay + 1);
  close(v1.aimX, ax / len);
  close(v1.aimY, ay / len);
  close(v1.aimZ, az / len);
  close(v1.yaw, 0);
  close(v1.pitch, 0);

  // Clamp each axis independently.
  e.setCursorNDC(5.5, -9.25);
  const v2 = e.getView();
  close(v2.crossX, 1);
  close(v2.crossY, -1);
  const bx = 1 * v.tanHalfH, by = -1 * v.tanHalfV;
  const bl = Math.sqrt(bx * bx + by * by + 1);
  close(v2.aimX, bx / bl);
  close(v2.aimY, by / bl);
  close(v2.aimZ, 1 / bl);

  // Absolute: it overrides previous mouseDelta movement instead of accumulating.
  e.mouseDelta(40, -25);
  e.setCursorNDC(-0.3, 0.4);
  const v3 = e.getView();
  close(v3.crossX, -0.3);
  close(v3.crossY, 0.4);

  // +y is up: raising ny makes the aim pitch positive.
  e.setCursorNDC(0, 0.5);
  assert.ok(e.getView().aimPitch > 0);
  e.setCursorNDC(0, -0.5);
  assert.ok(e.getView().aimPitch < 0);
});

test('setCursorNDC: ignored in look camera and after completion', () => {
  // Look camera: cursor stays 0 and aim/yaw unchanged.
  const look = mkEngine({ id: 't-look', kind: 'static', camera: 'look', shape: 'orb', params: { count: 1 }, scoring: {} });
  look.start();
  const before = look.getView();
  const yaw0 = before.yaw, ax0 = before.aimX, ay0 = before.aimY, az0 = before.aimZ;
  look.setCursorNDC(0.6, 0.4);
  const after = look.getView();
  close(after.crossX, 0);
  close(after.crossY, 0);
  close(after.yaw, yaw0);
  close(after.aimX, ax0);
  close(after.aimY, ay0);
  close(after.aimZ, az0);

  // Cursor camera after completion: ignored.
  const e = mkEngine(scenarioOf('static-grid', 'cursor'), { durationMs: 1000 });
  e.start();
  e.setCursorNDC(0.25, 0.25);
  adv(e, 1200);
  assert.equal(e.getLive().phase, 'complete');
  const done = e.getView();
  const cx = done.crossX, cy = done.crossY, dax = done.aimX, day = done.aimY, daz = done.aimZ;
  e.setCursorNDC(0.9, -0.9);
  const v = e.getView();
  close(v.crossX, cx);
  close(v.crossY, cy);
  close(v.aimX, dax);
  close(v.aimY, day);
  close(v.aimZ, daz);
});

test('setCursorNDC aims and fires like a pointer: direct hit on a cursor target', () => {
  const e = mkEngine(scenarioOf('static-grid', 'cursor', { count: 1, respawn_ms: 100 }), { durationMs: 10000 });
  e.start();
  const v = e.getView();
  const t = aliveTargets(e)[0];
  const p = targetNdc(v, t);
  // setCursorNDC clamps to [-1,1]; grid targets chosen inside [-0.72,0.72] x [-0.62,0.62].
  e.setCursorNDC(p.nx, p.ny);
  e.fireDown();
  e.fireUp();
  assert.equal(e.getLive().kills, 1);
  advanceUntil(e, (x) => x.getLive().targetsAlive === 1);
  assert.equal(e.getLive().targetsAlive, 1);
});

// ---------------------------------------------------------------------------
// All 9 archetypes in cursor camera
// ---------------------------------------------------------------------------

const CURSOR_REPS = [
  ['static-grid', 'static'],
  ['flick-gate', 'flick'],
  ['popcorn-rush', 'popcorn'],
  ['switchyard', 'switch'],
  ['smooth-orbit', 'track_smooth'],
  ['smooth-strafe', 'track_smooth'], // zigzag pattern
  ['reactive-strafe', 'track_reactive'],
  ['strafe-duel', 'strafe_track'],
  ['reflex-gate', 'reflex'],
  ['color-match', 'perception']
];

test('all 9 archetypes run in cursor camera: finite, scoring, kind invariants', () => {
  const TRACK = new Set(['track_smooth', 'track_reactive', 'strafe_track']);
  const ROUNDS = new Set(['reflex', 'perception']);
  const seen = new Set();
  for (const [id, kind] of CURSOR_REPS) {
    const sc = scenarioOf(id, 'cursor');
    assert.equal(sc.kind, kind);
    seen.add(sc.kind);
    const { summary, stats } = runScenario(sc, { seed: 20261215, playerSeed: 0x4b56a8, durationMs: 12000 });
    assert.ok(summary, id + ': summary produced');
    assert.equal(summary.scenario_id, sc.id);
    assert.equal(summary.duration_ms, 12000);
    assert.equal(summary.elapsed_ms, 12000, id + ': completes exactly');
    assert.ok(Number.isFinite(summary.score) && summary.score > 0, id + ': score > 0 (' + summary.score + ')');
    assert.ok(!stats.nonFiniteTarget, id + ': no non-finite target coordinates');
    assert.ok(summary.accuracy >= 0 && summary.accuracy <= 100, id + ': accuracy in range');
    // Segment sums reconcile with the summary.
    const segSum = (k) => summary.segments.reduce((a, s) => a + s[k], 0);
    assert.ok(Math.abs(segSum('score') - summary.score) < 1e-6, id + ': segments sum to score');
    assert.equal(segSum('hits'), summary.hits);
    assert.equal(segSum('shots'), summary.shots);
    assert.equal(segSum('kills'), summary.kills);
    if (TRACK.has(kind)) {
      assert.equal(summary.shots, 0);
      assert.equal(summary.hits, 0);
      assert.ok(summary.track_fire_ms > 11000, id + ': holds fire (' + summary.track_fire_ms + ')');
      assert.ok(summary.track_on_target_ms > 0, id + ': on-target time accumulates');
      assert.ok(summary.track_accuracy > 25 && summary.track_accuracy <= 100,
        id + ': track accuracy plausible (' + summary.track_accuracy + ')');
      assert.ok(summary.track_avg_error_deg > 0 && summary.track_avg_error_deg < 180);
      assert.ok(summary.track_error_std_deg >= 0);
      assert.ok(summary.track_smoothness >= 0 && summary.track_smoothness <= 100);
    } else if (ROUNDS.has(kind)) {
      assert.ok(summary.rounds > 0, id + ': rounds completed');
      assert.ok(summary.correct > 0, id + ': correct rounds');
      assert.equal(summary.hits, summary.correct);
      assert.equal(summary.kills, summary.correct);
      assert.equal(summary.rounds, summary.correct + summary.wrong + summary.missed_rounds);
      assert.equal(summary.misses, summary.wrong + summary.missed_rounds);
      assert.ok(summary.avg_reaction_ms > 0, id + ': reaction time recorded');
      assert.ok(summary.shots >= summary.correct);
    } else {
      assert.ok(summary.shots > 0, id + ': shots fired');
      assert.ok(summary.hits > 0, id + ': hits landed');
      assert.ok(summary.kills > 0, id + ': kills scored');
      assert.equal(summary.clicks, summary.shots);
      assert.equal(summary.misses, summary.shots - summary.hits);
      assert.ok(summary.max_combo > 0);
      assert.ok(summary.avg_precision >= 0 && summary.avg_precision <= 1);
      assert.ok(summary.avg_flick_error_deg >= 0 && summary.avg_flick_error_deg < 180);
    }
  }
  assert.equal(seen.size, 9, 'all 9 kinds exercised in cursor camera');
});

test('cursor camera never applies player strafe (A/D ignored) even for strafe_track', () => {
  const e = mkEngine(scenarioOf('strafe-duel', 'cursor', { player_strafe: true }));
  e.start();
  e.keyDown('KeyD');
  adv(e, 1000);
  e.keyUp('KeyD');
  e.keyDown('KeyA');
  adv(e, 1000);
  e.keyUp('KeyA');
  assert.equal(e.getView().x, 0, 'camera stays at origin in cursor camera');
});

// ---------------------------------------------------------------------------
// Flick / switch / tracking in cursor plane
// ---------------------------------------------------------------------------

test('flick cursor: spawns stay on the cursor plane inside x±0.9/y±0.8 and away from the cursor', () => {
  const sc = scenarioOf('flick-gate', 'cursor', { radius_deg: 2.2, min_sep_deg: 5, respawn_ms: 100, distance: 20 });
  const e = mkEngine(sc, { durationMs: 60000 });
  e.start();
  const minSep = sc.params.min_sep_deg;
  for (let k = 0; k < 8; k++) {
    const v = e.getView();
    const alive = aliveTargets(e);
    assert.equal(alive.length, 1, 'exactly one flick target');
    const t = alive[0];
    const p = targetNdc(v, t);
    close(t.z, sc.params.distance, 1e-9, 'target on plane z=distance');
    assert.ok(Math.abs(p.nx) <= SPAWN_X + EPS, 'nx within ±0.9 (got ' + p.nx + ')');
    assert.ok(Math.abs(p.ny) <= SPAWN_Y + EPS, 'ny within ±0.8 (got ' + p.ny + ')');
    assert.ok(ndcSepDeg(v, p.nx, p.ny, v.crossX, v.crossY) >= minSep - 1e-6,
      'spawn at least min_sep_deg from current cursor');
    // Aim at the target, kill it, wait for the respawn.
    e.setCursorNDC(p.nx, p.ny);
    e.fireDown();
    e.fireUp();
    assert.equal(e.getLive().kills, k + 1);
    assert.equal(e.getLive().targetsAlive, 0);
    advanceUntil(e, (x) => x.getLive().targetsAlive === 1);
  }
});

test('switch cursor: spawns inside x±0.9/y±0.8, bounce motion stays inside x±0.94/y±0.84', () => {
  const sc = scenarioOf('switchyard', 'cursor', {
    count: 3, radius_deg: 2.0, min_sep_deg: 6, speed_deg_s: 10,
    region_half_width_deg: 12, region_half_height_deg: 8, distance: 20, respawn_ms: 100
  });
  const e = mkEngine(sc, { durationMs: 60000 });
  e.start();
  const v = e.getView();
  const minSep = sc.params.min_sep_deg;
  for (const t of aliveTargets(e)) {
    const p = targetNdc(v, t);
    close(t.z, sc.params.distance, 1e-9);
    assert.ok(Math.abs(p.nx) <= SPAWN_X + EPS, 'spawn nx within ±0.9 (got ' + p.nx + ')');
    assert.ok(Math.abs(p.ny) <= SPAWN_Y + EPS, 'spawn ny within ±0.8 (got ' + p.ny + ')');
    assert.ok(ndcSepDeg(v, p.nx, p.ny, 0, 0) >= minSep - 1e-6, 'switch spawn away from initial cursor');
  }
  // Motion: positions move and stay within the NDC motion bounds.
  const startPos = new Map(aliveTargets(e).map((t) => [t.id, targetNdc(v, t)]));
  let moved = false;
  for (let i = 0; i < 240 * 4; i++) {
    e.advance(VX_STEP_MS);
    const vv = e.getView();
    for (const t of aliveTargets(e)) {
      const p = targetNdc(vv, t);
      close(t.z, sc.params.distance, 1e-9);
      assert.ok(Math.abs(p.nx) <= MAX_X + EPS, 'switch nx clamped to ±0.94 (got ' + p.nx + ')');
      assert.ok(Math.abs(p.ny) <= MAX_Y + EPS, 'switch ny clamped to ±0.84 (got ' + p.ny + ')');
      const s0 = startPos.get(t.id);
      if (s0 && (Math.abs(p.nx - s0.nx) > 1e-3 || Math.abs(p.ny - s0.ny) > 1e-3)) moved = true;
    }
  }
  assert.ok(moved, 'switch targets move in NDC space when speed_deg_s > 0');
});

test('tracking cursor: every path shape moves on the plane and stays inside x±0.94/y±0.84', () => {
  const cases = [
    ['smooth-orbit', { pattern: 'orbit', speed_deg_s: 12 }],
    ['smooth-strafe', { pattern: 'zigzag', speed_deg_s: 14 }],
    ['smooth-orbit', { pattern: 'bounce', speed_deg_s: 10 }],
    ['reactive-strafe', { speed_deg_s: 12, turn_ms: 400, turn_jitter_ms: 120 }],
    ['strafe-duel', { speed_deg_s: 10, player_strafe: true }]
  ];
  for (const [id, patch] of cases) {
    const sc = scenarioOf(id, 'cursor', patch);
    const e = mkEngine(sc, { durationMs: 60000 });
    e.start();
    const v0 = e.getView();
    const t0 = aliveTargets(e)[0];
    assert.ok(t0, id + ': tracking target spawned');
    assert.equal(aliveTargets(e).length, 1, id + ': single tracking target');
    close(t0.z, sc.params.distance, 1e-9, id + ': on cursor plane');
    const p0 = targetNdc(v0, t0);
    assert.ok(Math.abs(p0.nx) <= MAX_X + EPS && Math.abs(p0.ny) <= MAX_Y + EPS, id + ': spawn in bounds');
    let minX = p0.nx, maxX = p0.nx, minY = p0.ny, maxY = p0.ny;
    for (let i = 0; i < 240 * 4; i++) {
      e.advance(VX_STEP_MS);
      const v = e.getView();
      const t = aliveTargets(e)[0];
      assert.ok(t, id + ': target alive');
      const p = targetNdc(v, t);
      close(t.z, sc.params.distance, 1e-9, id + ': z stays on plane');
      assert.ok(Math.abs(p.nx) <= MAX_X + EPS, id + ': nx within ±0.94 (got ' + p.nx + ')');
      assert.ok(Math.abs(p.ny) <= MAX_Y + EPS, id + ': ny within ±0.84 (got ' + p.ny + ')');
      if (p.nx < minX) minX = p.nx; if (p.nx > maxX) maxX = p.nx;
      if (p.ny < minY) minY = p.ny; if (p.ny > maxY) maxY = p.ny;
    }
    const span = Math.max(maxX - minX, maxY - minY);
    assert.ok(span > 0.02, id + ': target actually moves in NDC (span ' + span.toFixed(4) + ')');
    assert.equal(e.getView().x, 0, id + ': no player strafe in cursor camera');
  }
});

test('tracking cursor: firing at the pointer accumulates ticks, kills (track_hp_ms), and respawns', () => {
  const sc = scenarioOf('reactive-strafe', 'cursor', { radius_deg: 3, speed_deg_s: 6, track_hp_ms: 600, respawn_ms: 100 });
  const e = mkEngine(sc, { durationMs: 60000 });
  e.start();
  e.fireDown();
  let sawHit = false;
  for (let i = 0; i < 240 * 3; i++) {
    const v = e.getView();
    const t = aliveTargets(e)[0];
    if (t) {
      const p = targetNdc(v, t);
      e.setCursorNDC(p.nx, p.ny);
    }
    e.advance(VX_STEP_MS);
    const evs = e.drainEvents();
    if (evs.some((ev) => ev.type === 'hit')) sawHit = true;
  }
  const live = e.getLive();
  assert.ok(live.kills > 0, 'tracking kills accumulate at track_hp_ms (' + live.kills + ')');
  assert.ok(live.score > 0, 'tick score accumulates');
  assert.ok(sawHit, 'hit events emitted');
  assert.ok(live.targetsAlive === 1, 'target respawned after kill');
});

// ---------------------------------------------------------------------------
// Determinism in cursor mode
// ---------------------------------------------------------------------------

test('cursor mode determinism: same seed + same setCursorNDC timeline → identical summary', () => {
  const sc = scenarioOf('switchyard', 'cursor', { count: 3, speed_deg_s: 10, respawn_ms: 80 });
  const run = () => {
    const e = mkEngine(sc, { seed: 4242, durationMs: 8000 });
    e.start();
    for (let i = 0; i < 8 * 240; i++) {
      const v = e.getView();
      const tg = aliveTargets(e)[0];
      if (tg && i % 90 === 0) {
        const p = targetNdc(v, tg);
        e.setCursorNDC(p.nx, p.ny);
        e.fireDown(); e.fireUp();
      } else {
        const k = i % 60;
        e.setCursorNDC(Math.sin(k * 0.1) * 0.6, Math.cos(k * 0.07) * 0.5);
      }
      e.advance(VX_STEP_MS);
    }
    assert.equal(e.getLive().phase, 'complete');
    return e.getSummary();
  };
  const a = run();
  const b = run();
  assert.deepEqual(a, b);
  assert.ok(a.score > 0);
  assert.equal(a.elapsed_ms, 8000);
});
