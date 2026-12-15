// KovaX core engine tests (node:test + node:assert).
// Run: node --test tests/js/core.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import {
  VX_STEP_MS,
  VX_createEngine,
  VX_project,
  VX_aimPoint
} from '../../src/desktop/core.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const DEG = Math.PI / 180;
const SENS = { cm360: 30, dpi: 800, xMult: 1, yMult: 1, fovRef: 103 };
const RPC = (2 * Math.PI) / ((SENS.cm360 / 2.54) * SENS.dpi);

function close(actual, expected, tol = 1e-6, msg) {
  assert.ok(Math.abs(actual - expected) <= tol,
    (msg || 'close') + `: ${actual} vs ${expected} (tol ${tol})`);
}

function wrapRad(a) {
  a = a % (2 * Math.PI);
  if (a > Math.PI) a -= 2 * Math.PI;
  if (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

function mk(kind, camera, shape, params, scoring) {
  return {
    id: 'test-' + kind,
    kind,
    camera,
    shape: shape || 'orb',
    params: params || {},
    scoring: scoring || {}
  };
}

function mkEngine(scenario, extra) {
  return VX_createEngine(Object.assign({
    scenario,
    seed: 42,
    mode: 'test',
    durationMs: 60000,
    sensitivity: SENS,
    aspect: 16 / 9
  }, extra || {}));
}

function lookCounts(rad) { return rad / (RPC * SENS.xMult); }

function setLookAngles(e, yawRad, pitchRad) {
  const v = e.getView();
  const dy = wrapRad(yawRad - v.aimYaw);
  const dp = pitchRad - v.aimPitch;
  e.mouseDelta(lookCounts(dy), lookCounts(dp));
}

function lookAtWorld(e, wx, wy, wz) {
  const v = e.getView();
  const dx = wx - v.x, dy = wy - v.y, dz = wz - v.z;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const yaw = Math.atan2(dx, dz);
  const pitch = Math.asin(Math.max(-1, Math.min(1, dy / len)));
  setLookAngles(e, yaw, pitch);
}

function moveCursorTo(e, wx, wy, wz) {
  const v = e.getView();
  const out = { x: 0, y: 0, z: 0, visible: false };
  VX_project(v, wx, wy, wz, out);
  const dx = out.x - v.crossX;
  const dy = out.y - v.crossY;
  e.mouseDelta((dx * v.tanHalfH) / RPC, (dy * v.tanHalfV) / RPC);
}

function setCursorNdc(e, nx, ny) {
  const v = e.getView();
  const dx = nx - v.crossX;
  const dy = ny - v.crossY;
  e.mouseDelta((dx * v.tanHalfH) / RPC, (dy * v.tanHalfV) / RPC);
}

function adv(e, ms) {
  let left = ms;
  while (left > 1e-9) {
    const d = Math.min(100, left);
    e.advance(d);
    left -= d;
  }
}

function advanceUntil(e, cond, maxSteps = 20000) {
  for (let i = 0; i < maxSteps; i++) {
    if (cond(e)) return;
    e.advance(VX_STEP_MS);
  }
  throw new Error('advanceUntil timeout');
}

function aliveTargets(e) {
  return e.getTargets().filter((t) => t.alive);
}

function nearestTarget(e) {
  const v = e.getView();
  let best = null, bestAng = Infinity;
  for (const t of e.getTargets()) {
    if (!t.alive) continue;
    const dx = t.x - v.x, dy = t.y - v.y, dz = t.z - v.z;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 1e-9) continue;
    let dot = (dx * v.aimX + dy * v.aimY + dz * v.aimZ) / len;
    if (dot > 1) dot = 1; else if (dot < -1) dot = -1;
    const ang = Math.acos(dot);
    if (ang < bestAng) { bestAng = ang; best = t; }
  }
  return best;
}

function eventTypes(events) { return events.map((e) => e.type); }

function assertFiniteTree(obj, path = 'root') {
  if (typeof obj === 'number') {
    assert.ok(Number.isFinite(obj), `${path} not finite: ${obj}`);
  } else if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertFiniteTree(v, `${path}[${i}]`));
  } else if (obj && typeof obj === 'object') {
    for (const k of Object.keys(obj)) assertFiniteTree(obj[k], `${path}.${k}`);
  }
}

// Scripted 60 s bot: aims at the relevant target each step and fires.
function botRun(scenario, seed, durationMs, strafeCycle) {
  const e = VX_createEngine({
    scenario, seed, mode: 'test', durationMs, sensitivity: SENS, aspect: 16 / 9
  });
  e.start();
  const kind = scenario.kind;
  const isTrack = kind === 'track_smooth' || kind === 'track_reactive' || kind === 'strafe_track';
  const isRounds = kind === 'reflex' || kind === 'perception';
  let step = 0;
  let heldFire = false;
  let roundAimed = false;
  while (e.getLive().phase === 'running') {
    const live = e.getLive();
    const v = e.getView();
    let t = null;
    if (isRounds) {
      if (live.targetsAlive > 0 && (kind !== 'perception' || live.cueIdx >= 0)) {
        if (kind === 'perception') {
          t = e.getTargets().find((x) => x.alive && x.colorIdx === live.cueIdx) || null;
        } else {
          t = e.getTargets().find((x) => x.alive) || null;
        }
        if (t) {
          if (scenario.camera === 'look') lookAtWorld(e, t.x, t.y, t.z);
          else moveCursorTo(e, t.x, t.y, t.z);
          if (!roundAimed) {
            roundAimed = true; // take one step to aim, then click (reaction > 0)
          } else {
            e.fireDown();
            e.fireUp();
            roundAimed = false;
          }
          heldFire = false;
        }
      } else if (heldFire) {
        e.fireUp();
        heldFire = false;
      }
      if (live.targetsAlive === 0) roundAimed = false;
    } else {
      t = nearestTarget(e);
      if (t) {
        if (scenario.camera === 'look') lookAtWorld(e, t.x, t.y, t.z);
        else moveCursorTo(e, t.x, t.y, t.z);
        if (isTrack) {
          if (!heldFire) { e.fireDown(); heldFire = true; }
        } else {
          // Click when aim is on the target sphere.
          const p = VX_project(v, t.x, t.y, t.z, { x: 0, y: 0, z: 0, visible: false });
          const hit = scenario.camera === 'look'
            ? (() => {
              const dx = t.x - v.x, dy = t.y - v.y, dz = t.z - v.z;
              const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
              let dot = (dx * v.aimX + dy * v.aimY + dz * v.aimZ) / len;
              dot = Math.max(-1, Math.min(1, dot));
              return Math.acos(dot) / DEG < scenario.params.radius_deg * 0.4;
            })()
            : (Math.abs(p.x - v.crossX) < 0.006 && Math.abs(p.y - v.crossY) < 0.006);
          if (hit) {
            e.fireDown();
            e.fireUp();
          } else if (heldFire) {
            e.fireUp();
            heldFire = false;
          }
        }
      } else if (heldFire && !isTrack) {
        e.fireUp();
        heldFire = false;
      }
      if (strafeCycle && scenario.player_strafe) {
        const phase = Math.floor(step / 60) % 4;
        e.keyDown('KeyD'); e.keyUp('KeyA');
        if (phase === 1) { e.keyUp('KeyD'); }
        if (phase === 3) { e.keyDown('KeyA'); e.keyUp('KeyD'); }
      }
    }
    e.drainEvents();
    e.advance(VX_STEP_MS);
    step++;
  }
  return { engine: e, summary: e.getSummary() };
}

const FULL_RUN_SCENARIOS = [
  mk('static', 'cursor', 'orb', { count: 3, pattern: 'random', radius_deg: 2.2, respawn_ms: 120, distance: 20 }),
  mk('flick', 'look', 'orb', { radius_deg: 2.2, respawn_ms: 120, distance: 20, spawn_cone_deg: 35 }),
  mk('popcorn', 'cursor', 'orb', { count: 3, pattern: 'random', radius_deg: 2.2, lifetime_ms: 1500, shrink: 0.3, respawn_ms: 120, distance: 20 }),
  mk('switch', 'look', 'orb', { count: 3, radius_deg: 2.2, speed_deg_s: 10, turn_ms: 600, region_half_width_deg: 12, region_half_height_deg: 8, respawn_ms: 120, distance: 20 }),
  mk('track_smooth', 'look', 'orb', { pattern: 'orbit', radius_deg: 2.2, speed_deg_s: 20, region_half_width_deg: 12, region_half_height_deg: 8, track_hp_ms: 800, respawn_ms: 100, distance: 20 }),
  mk('track_reactive', 'look', 'orb', { radius_deg: 2.2, speed_deg_s: 12, turn_ms: 500, turn_jitter_ms: 150, region_half_width_deg: 12, region_half_height_deg: 8, track_hp_ms: 600, respawn_ms: 100, distance: 20 }),
  mk('strafe_track', 'look', 'orb', { radius_deg: 2.2, speed_deg_s: 12, turn_ms: 500, turn_jitter_ms: 150, region_half_width_deg: 12, region_half_height_deg: 8, track_hp_ms: 600, respawn_ms: 100, player_strafe: true, player_speed: 3, lane_half_width: 2.2, distance: 20 }),
  mk('reflex', 'cursor', 'orb', { radius_deg: 3.0, delay_min_ms: 300, delay_max_ms: 600, lifetime_ms: 800, respawn_ms: 200, distance: 20 }),
  mk('perception', 'cursor', 'orb', { count: 3, radius_deg: 3.0, cue_choices: 3, cue_count: 1, lifetime_ms: 900, delay_min_ms: 250, delay_max_ms: 500, respawn_ms: 200, min_sep_deg: 8, distance: 20 })
];

// ---------------------------------------------------------------------------
// 1. Sensitivity / FOV / cursor clamp
// ---------------------------------------------------------------------------

test('FOV: tanHalfV derived from reference horizontal FOV at 16:9; aspect expands Hor+', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1 }));
  e.start();
  const v = e.getView();
  const expectedV = Math.tan((103 * DEG) / 2) / (16 / 9);
  close(v.tanHalfV, expectedV, 1e-9);
  close(v.tanHalfH, expectedV * (16 / 9), 1e-9);
  close(v.tanHalfH, Math.tan((103 * DEG) / 2), 1e-9);
  close(v.fovRef, 103, 1e-12);
  const wideTanH = v.tanHalfH;

  e.configure({ aspect: 4 / 3 });
  const v2 = e.getView(); // pooled: v === v2
  close(v2.tanHalfV, expectedV, 1e-9, 'vertical FOV fixed');
  close(v2.tanHalfH, expectedV * (4 / 3), 1e-9, 'narrower aspect narrows horizontal');
  assert.ok(v2.tanHalfH < wideTanH);

  // Projection of a fixed point follows the new horizontal scale immediately.
  const out = { x: 0, y: 0, z: 0, visible: false };
  VX_project(v2, v2.tanHalfH * 10, 0, 10, out);
  close(out.x, 1, 1e-9);
  close(out.y, 0, 1e-9);
  close(out.z, 10, 1e-9);
  assert.equal(out.visible, true);
});

test('Look rotation: sensitivity counts, sign, pitch clamp', () => {
  const e = mkEngine(mk('flick', 'look', 'orb', { radius_deg: 2.2 }));
  e.start();
  const counts360 = (SENS.cm360 / 2.54) * SENS.dpi;
  e.mouseDelta(counts360 / 4, 0);
  const v = e.getView();
  close(v.yaw, Math.PI / 2, 1e-9);
  close(v.aimYaw, Math.PI / 2, 1e-9);
  close(v.aimX, 1, 1e-9);
  close(v.aimZ, 0, 1e-9);
  assert.ok(v.aimX > 0, 'positive dx turns toward +X (right)');

  // Yaw is unbounded (full 360+ rotation).
  e.mouseDelta(counts360, 0);
  close(e.getView().yaw, Math.PI * 2.5, 1e-9);

  // Pitch clamps at +/-89 degrees.
  e.mouseDelta(0, counts360 * 4);
  close(e.getView().pitch, 89 * DEG, 1e-9);
  e.mouseDelta(0, -counts360 * 8);
  close(e.getView().pitch, -89 * DEG, 1e-9);

  // Sensitivity multipliers apply per axis.
  const e2 = mkEngine(mk('flick', 'look', 'orb', {}), {
    sensitivity: { cm360: 30, dpi: 800, xMult: 2, yMult: 0.5, fovRef: 103 }
  });
  e2.start();
  e2.mouseDelta(counts360 / 4, counts360 / 4);
  close(e2.getView().yaw, Math.PI, 1e-9, 'xMult 2 doubles a quarter turn to a half turn');
  close(e2.getView().pitch, Math.PI / 4, 1e-9, 'yMult 0.5 halves pitch change');
});

test('Cursor mode: NDC movement by theta/tanHalf, clamps at +/-1, camera fixed', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1 }));
  e.start();
  const v = e.getView();
  const counts360 = (SENS.cm360 / 2.54) * SENS.dpi;
  // An eighth-turn of mouse in cursor mode: dYaw = pi/4; NDC dx = (pi/4)/tanHalfH.
  e.mouseDelta(counts360 / 8, 0);
  close(e.getView().crossX, (Math.PI / 4) / v.tanHalfH, 1e-9);
  assert.ok(e.getView().crossX > 0 && e.getView().crossX < 1);
  // Huge movement clamps exactly to the edges.
  e.mouseDelta(counts360 * 10, counts360 * 10);
  assert.equal(e.getView().crossX, 1);
  assert.equal(e.getView().crossY, 1);
  e.mouseDelta(-counts360 * 30, -counts360 * 30);
  assert.equal(e.getView().crossX, -1);
  assert.equal(e.getView().crossY, -1);
  // Camera stays fixed; aim follows the cursor ray.
  const vv = e.getView();
  close(vv.yaw, 0, 1e-12);
  close(vv.pitch, 0, 1e-12);
  assert.equal(vv.crossX, -1);
  const len = Math.sqrt(vv.aimX * vv.aimX + vv.aimY * vv.aimY + vv.aimZ * vv.aimZ);
  close(len, 1, 1e-9);
  close(vv.aimZ, 1 / Math.sqrt(1 + vv.tanHalfH * vv.tanHalfH + vv.tanHalfV * vv.tanHalfV), 1e-9);
});

test('Sensitivity clamping via configure and summary', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1 }), { durationMs: 1000 });
  e.configure({ sensitivity: { cm360: 1, dpi: 999999, xMult: 5, yMult: 0.01, fovRef: 200 } });
  e.start();
  adv(e, 100);
  e.finish();
  const s = e.getSummary();
  assert.deepEqual(s.sensitivity, {
    cm360: 5, dpi: 32000, x_mult: 2, y_mult: 0.25, fov_ref: 130
  });
  close(e.getView().fovRef, 130, 1e-9);
});

// ---------------------------------------------------------------------------
// 2. Projection / aimPoint
// ---------------------------------------------------------------------------

test('VX_project: center, off-axis, behind, near-zero guard', () => {
  const e = mkEngine(mk('flick', 'look', 'orb', {}));
  e.start();
  const v = e.getView();
  const out = { x: 0, y: 0, z: 0, visible: false };

  VX_project(v, 0, 0, 10, out);
  close(out.x, 0, 1e-9); close(out.y, 0, 1e-9); close(out.z, 10, 1e-9);
  assert.equal(out.visible, true);

  VX_project(v, v.tanHalfH * 10, 0, 10, out);
  close(out.x, 1, 1e-9); close(out.y, 0, 1e-9); close(out.z, 10, 1e-9);

  VX_project(v, 0, v.tanHalfV * 10, 10, out);
  close(out.y, 1, 1e-9);

  VX_project(v, 0, 0, -1, out);
  assert.equal(out.visible, false);
  close(out.z, -1, 1e-9);

  // Exactly at camera plane: guard keeps outputs finite.
  VX_project(v, 0, 0, 0, out);
  assert.ok(Number.isFinite(out.x) && Number.isFinite(out.y));
  assert.equal(out.visible, false);

  // Rotated yaw 90deg: +X is forward.
  e.mouseDelta((2 * Math.PI) / (RPC * 4), 0); // yaw += 90deg? quarter turn counts
  const v2 = e.getView();
  close(v2.yaw, Math.PI / 2, 1e-9);
  VX_project(v2, 10, 0, 0, out);
  close(out.x, 0, 1e-9); close(out.y, 0, 1e-9); close(out.z, 10, 1e-9);
  assert.equal(out.visible, true);

  // Pitch +15deg: point along forward projects to center.
  const e3 = mkEngine(mk('flick', 'look', 'orb', {}));
  e3.start();
  e3.mouseDelta(0, (15 * DEG) / RPC);
  const v3 = e3.getView();
  close(v3.pitch, 15 * DEG, 1e-9);
  VX_project(v3, v3.aimX * 10, v3.aimY * 10, v3.aimZ * 10, out);
  close(out.x, 0, 1e-9); close(out.y, 0, 1e-9); close(out.z, 10, 1e-9);
  // Point straight ahead at +Z is above center when looking up.
  VX_project(v3, 0, 0, 10, out);
  close(out.z, 10 * Math.cos(15 * DEG), 1e-9);
  assert.ok(out.y < 0, 'point below aim appears below center');
});

test('VX_aimPoint: returns world point along aim direction from camera', () => {
  const e = mkEngine(mk('flick', 'look', 'orb', {}));
  e.start();
  const v = e.getView();
  const p = { x: 0, y: 0, z: 0 };
  VX_aimPoint(v, 20, p);
  close(p.x, v.x + v.aimX * 20, 1e-9);
  close(p.y, v.y + v.aimY * 20, 1e-9);
  close(p.z, v.z + v.aimZ * 20, 1e-9);
  close(p.z, 20, 1e-9);
});

// ---------------------------------------------------------------------------
// 3. Hit model: orb, dummy head/body, precision
// ---------------------------------------------------------------------------

test('Orb click: center hit kills, precision 1, score 160 + 50, events hit->kill', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1, respawn_ms: 120 }));
  e.start();
  const t = aliveTargets(e)[0];
  moveCursorTo(e, t.x, t.y, t.z);
  e.fireDown();
  const ev = e.drainEvents();
  assert.deepEqual(eventTypes(ev), ['hit', 'kill']);
  assert.equal(ev[0].targetId, t.id);
  assert.equal(ev[0].headshot, false);
  assert.equal(ev[0].kill, true);
  close(ev[0].precision, 1, 1e-4);
  assert.equal(ev[1].ttkMs, 0);
  assert.equal(ev[1].reactionMs, 0);
  assert.equal(ev[1].scoreGain, 50);
  const live = e.getLive();
  assert.equal(live.hits, 1);
  assert.equal(live.shots, 1);
  assert.equal(live.kills, 1);
  assert.equal(live.score, 210);
  assert.equal(live.combo, 1);
  assert.equal(t.alive, false);
  e.fireUp();
});

test('Dummy: head hit kills + headshot bonus; body hits consume body_hp', () => {
  const scoring = { hit: 100, kill: 50, precision_max: 0, headshot_bonus: 50 };
  // Head kill
  const e = mkEngine(mk('static', 'cursor', 'dummy', { count: 1, body_hp: 2, respawn_ms: 120 }, scoring));
  e.start();
  let t = aliveTargets(e)[0];
  assert.equal(t.maxHp, 2);
  assert.equal(t.hp, 2);
  // r is visual scale radius; dummy head sphere = 0.56*r, body centre below by 1.18*r.
  close(t.r, 20 * Math.tan(2.2 * DEG), 1e-9);
  moveCursorTo(e, t.x, t.y, t.z);
  e.fireDown();
  let ev = e.drainEvents();
  assert.deepEqual(eventTypes(ev), ['hit', 'kill']);
  assert.equal(ev[0].headshot, true);
  close(ev[0].precision, 1, 1e-4);
  close(ev[1].precision, 1, 1e-4);
  assert.equal(e.getLive().score, 200, 'hit 100 + kill 50 + headshot 50');
  assert.equal(e.getLive().kills, 1);
  e.fireUp();
  e.finish();
  assert.equal(e.getSummary().headshots, 1);
  assert.equal(e.getSummary().headshot_pct, 100);

  // Body hits: first non-lethal, second kills; no headshots
  const e2 = mkEngine(mk('static', 'cursor', 'dummy', { count: 1, body_hp: 2, respawn_ms: 120 }, scoring));
  e2.start();
  t = aliveTargets(e2)[0];
  const bodyY = t.y - 1.18 * t.r;
  moveCursorTo(e2, t.x, bodyY, t.z);
  e2.fireDown();
  ev = e2.drainEvents();
  assert.deepEqual(eventTypes(ev), ['hit']);
  assert.equal(ev[0].headshot, false);
  assert.equal(ev[0].kill, false);
  assert.ok(ev[0].precision > 0.99, 'aimed at body centre');
  assert.equal(t.hp, 1);
  assert.equal(e2.getLive().kills, 0);
  assert.equal(e2.getLive().hits, 1);
  assert.equal(e2.getLive().combo, 0, 'non-lethal body hit does not change combo');
  e2.fireUp();
  e2.fireDown();
  ev = e2.drainEvents();
  assert.deepEqual(eventTypes(ev), ['hit', 'kill']);
  assert.equal(ev[0].headshot, false);
  assert.equal(ev[1].headshot, false);
  assert.equal(e2.getLive().kills, 1);
  assert.equal(e2.getLive().score, 100 + 100 + 50);
  e2.fireUp();
  e2.finish();
  const s2 = e2.getSummary();
  assert.equal(s2.headshots, 0);
  assert.equal(s2.headshot_pct, 0);
  assert.equal(s2.kills, 1);
  assert.equal(s2.hits, 2);
  close(s2.avg_precision, 1, 0.02);
});

test('Ray–sphere: miss when aiming outside radius, hit near edge gives lower precision', () => {
  const e = mkEngine(mk('static', 'look', 'orb', { count: 1, radius_deg: 2.2, spawn_cone_deg: 180, min_sep_deg: 5 }));
  e.start();
  const t = aliveTargets(e)[0];
  // Aim 8 degrees away -> miss
  lookAtWorld(e, t.x, t.y, t.z);
  const v = e.getView();
  const right = { x: Math.cos(v.yaw), y: 0, z: -Math.sin(v.yaw) };
  const dist = Math.sqrt(t.x * t.x + t.y * t.y + t.z * t.z);
  const off = Math.tan(8 * DEG) * dist;
  lookAtWorld(e, t.x + right.x * off, t.y + right.y * off, t.z + right.z * off);
  e.fireDown();
  assert.deepEqual(eventTypes(e.drainEvents()), ['miss']);
  assert.equal(e.getLive().kills, 0);
  e.fireUp();

  // Aim near the edge of the sphere (1.8 deg off centre) -> hit with precision < 1 but > 0.
  lookAtWorld(e, t.x, t.y, t.z);
  const v2 = e.getView();
  const r2 = { x: Math.cos(v2.yaw), y: 0, z: -Math.sin(v2.yaw) };
  const off2 = Math.tan(1.5 * DEG) * dist;
  lookAtWorld(e, t.x + r2.x * off2, t.y + r2.y * off2, t.z + r2.z * off2);
  e.fireDown();
  const ev = e.drainEvents();
  assert.deepEqual(eventTypes(ev), ['hit', 'kill']);
  assert.ok(ev[0].precision > 0 && ev[0].precision < 1, 'edge precision between 0 and 1');
  close(ev[0].precision, 1 - 1.5 / 2.2, 0.05);
  e.fireUp();
});

// ---------------------------------------------------------------------------
// 4. All 9 archetypes basic behaviour
// ---------------------------------------------------------------------------

test('static: count targets, kill + respawn after respawn_ms', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 3, pattern: 'grid', respawn_ms: 120 }));
  e.start();
  assert.equal(e.getLive().targetsAlive, 3);
  const t = aliveTargets(e)[0];
  moveCursorTo(e, t.x, t.y, t.z);
  e.fireDown(); e.fireUp();
  assert.equal(e.getLive().kills, 1);
  assert.equal(e.getLive().targetsAlive, 2);
  advanceUntil(e, (x) => x.getLive().targetsAlive === 3);
  assert.equal(e.getLive().targetsAlive, 3);
});

test('flick: single target spawns within cone, respawns after kill', () => {
  const e = mkEngine(mk('flick', 'look', 'orb', { radius_deg: 2.2, spawn_cone_deg: 35, min_sep_deg: 5, respawn_ms: 100, distance: 20 }));
  e.start();
  let t = aliveTargets(e);
  assert.equal(t.length, 1);
  const v = e.getView();
  // Flick targets spawn at least min_sep away from initial aim.
  const dir = { x: t[0].x / 20, y: t[0].y / 20, z: t[0].z / 20 };
  const dot = dir.x * v.aimX + dir.y * v.aimY + dir.z * v.aimZ;
  assert.ok(Math.acos(Math.min(1, dot)) / DEG >= 5 - 1e-6);
  close(Math.sqrt(t[0].x ** 2 + t[0].y ** 2 + t[0].z ** 2), 20, 1e-6);
  lookAtWorld(e, t[0].x, t[0].y, t[0].z);
  e.fireDown(); e.fireUp();
  assert.equal(e.getLive().kills, 1);
  assert.equal(e.getLive().targetsAlive, 0);
  advanceUntil(e, (x) => x.getLive().targetsAlive === 1);
  assert.equal(e.getLive().targetsAlive, 1);
});

test('popcorn: lifetime expiry emits expire, resets combo, shrinks radius, respawns', () => {
  const e = mkEngine(mk('popcorn', 'cursor', 'orb', {
    count: 1, pattern: 'random', radius_deg: 2.2, lifetime_ms: 400, shrink: 0.5, respawn_ms: 100, min_sep_deg: 0
  }));
  e.start();
  const t = aliveTargets(e)[0];
  const r0 = t.r;
  adv(e, 200);
  const rMid = aliveTargets(e)[0].r;
  assert.ok(rMid < r0 && rMid > r0 * 0.4, 'radius shrinks linearly');
  const evBefore = e.drainEvents();
  assert.ok(!evBefore.some((x) => x.type === 'expire'));
  // Advance past lifetime: target expires and stays dead during respawn_ms.
  advanceUntil(e, (x) => x.getLive().targetsAlive === 0);
  const ev = e.drainEvents();
  const expireEv = ev.find((x) => x.type === 'expire');
  assert.ok(expireEv, 'expire event emitted');
  assert.equal(expireEv.colorIdx, t.colorIdx);
  assert.equal(e.getLive().kills, 0);
  // Respawns after respawn_ms
  advanceUntil(e, (x) => x.getLive().targetsAlive === 1);
  assert.equal(e.getLive().targetsAlive, 1);
  const fresh = aliveTargets(e)[0];
  assert.equal(fresh.r, r0, 'respawned target has full base radius');
  e.finish();
  assert.equal(e.getSummary().expired, 1);
});

test('popcorn: expiring target resets combo and applies expire penalty floor', () => {
  const e = mkEngine(mk('popcorn', 'cursor', 'orb', {
    count: 1, radius_deg: 4, lifetime_ms: 300, shrink: 0, respawn_ms: 500, pattern: 'grid'
  }, { hit: 100, kill: 50, precision_max: 0, expire: -500 }));
  e.start();
  let t = aliveTargets(e)[0];
  moveCursorTo(e, t.x, t.y, t.z);
  e.fireDown(); e.fireUp();
  assert.equal(e.getLive().combo, 1);
  const scoreAfterKill = e.getLive().score; // 150
  e.drainEvents();
  // Wait for the replacement target, then let it expire untouched.
  advanceUntil(e, (x) => x.getLive().targetsAlive === 1);
  assert.equal(e.getLive().combo, 1, 'combo unchanged during respawn gap');
  advanceUntil(e, (x) => x.getLive().targetsAlive === 0);
  const ev = e.drainEvents();
  const expireEv = ev.find((x) => x.type === 'expire');
  assert.ok(expireEv, 'expire event emitted');
  assert.equal(e.getLive().combo, 0, 'expire resets combo');
  assert.equal(scoreAfterKill, 150);
  e.finish();
  assert.equal(e.getSummary().score, 0, 'expire penalty floored at 0');
  assert.equal(e.getSummary().expired, 1);
});

test('switch: multiple moving targets bounce in region and respawn', () => {
  const e = mkEngine(mk('switch', 'look', 'orb', {
    count: 3, radius_deg: 2.2, speed_deg_s: 15, region_half_width_deg: 10, region_half_height_deg: 8,
    respawn_ms: 100, spawn_cone_deg: 35, distance: 20, min_sep_deg: 5
  }));
  e.start();
  assert.equal(e.getLive().targetsAlive, 3);
  const before = aliveTargets(e).map((t) => ({ x: t.x, y: t.y, z: t.z }));
  adv(e, 300);
  const after = aliveTargets(e);
  assert.equal(after.length, 3);
  let moved = 0;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(after[i].x - before[i].x) + Math.abs(after[i].y - before[i].y) > 1e-3) moved++;
  }
  assert.ok(moved >= 1, 'switch targets move');
  // Kill one, respawn restores count.
  const t = after[0];
  lookAtWorld(e, t.x, t.y, t.z);
  e.fireDown(); e.fireUp();
  assert.equal(e.getLive().kills, 1);
  assert.equal(e.getLive().targetsAlive, 2);
  advanceUntil(e, (x) => x.getLive().targetsAlive === 3);
  assert.equal(e.getLive().targetsAlive, 3);
});

test('track_smooth orbit: target moves smoothly within region box', () => {
  const e = mkEngine(mk('track_smooth', 'look', 'orb', {
    pattern: 'orbit', radius_deg: 2.2, speed_deg_s: 20, region_half_width_deg: 12, region_half_height_deg: 8,
    distance: 20, track_hp_ms: 0
  }));
  e.start();
  const t = aliveTargets(e)[0];
  const cx = t.cx, cy = t.cy;
  let maxYaw = -Infinity, minYaw = Infinity, maxPitch = -Infinity, minPitch = Infinity;
  let prev = { x: t.x, y: t.y, z: t.z };
  let maxJump = 0;
  for (let i = 0; i < 480; i++) {
    e.advance(VX_STEP_MS);
    const tt = t;
    maxYaw = Math.max(maxYaw, tt.yawDeg); minYaw = Math.min(minYaw, tt.yawDeg);
    maxPitch = Math.max(maxPitch, tt.pitchDeg); minPitch = Math.min(minPitch, tt.pitchDeg);
    const jump = Math.abs(tt.x - prev.x) + Math.abs(tt.y - prev.y) + Math.abs(tt.z - prev.z);
    maxJump = Math.max(maxJump, jump);
    prev = { x: tt.x, y: tt.y, z: tt.z };
  }
  assert.ok(maxYaw <= cx + 12 + 1e-6 && minYaw >= cx - 12 - 1e-6, 'yaw inside region');
  assert.ok(maxPitch <= cy + 8 + 1e-6 && minPitch >= cy - 8 - 1e-6, 'pitch inside region');
  assert.ok(maxYaw - minYaw > 10, 'orbit traverses region');
  assert.ok(maxJump < 1.0, 'no teleport per step (max world jump ' + maxJump + ')');
  assert.equal(e.getLive().targetsAlive, 1);
});

test('track_smooth zigzag & bounce patterns produce bounded motion', () => {
  for (const pattern of ['zigzag', 'bounce']) {
    const e = mkEngine(mk('track_smooth', 'look', 'orb', {
      pattern, radius_deg: 2.2, speed_deg_s: 15, region_half_width_deg: 10, region_half_height_deg: 6, distance: 20
    }));
    e.start();
    const t = aliveTargets(e)[0];
    const cx = t.cx, cy = t.cy;
    let moved = false;
    let prevYaw = t.yawDeg;
    for (let i = 0; i < 600; i++) {
      e.advance(VX_STEP_MS);
      assert.ok(t.yawDeg <= cx + 10 + 1e-6 && t.yawDeg >= cx - 10 - 1e-6, pattern + ' yaw bounds');
      assert.ok(t.pitchDeg <= 70 && t.pitchDeg >= -70, pattern + ' pitch bounds');
      if (Math.abs(t.yawDeg - prevYaw) > 1e-4) moved = true;
      prevYaw = t.yawDeg;
    }
    assert.ok(moved, pattern + ' moves');
  }
});

test('track_reactive: direction changes, stays in bounds, pitch within limits', () => {
  const e = mkEngine(mk('track_reactive', 'look', 'orb', {
    radius_deg: 2.2, speed_deg_s: 25, turn_ms: 200, turn_jitter_ms: 50,
    region_half_width_deg: 8, region_half_height_deg: 6, distance: 20
  }));
  e.start();
  const t = aliveTargets(e)[0];
  const cx = t.cx, cy = t.cy;
  let prevVx = t.vx, prevVy = t.vy, turns = 0;
  for (let i = 0; i < 1440; i++) {
    e.advance(VX_STEP_MS);
    assert.ok(t.yawDeg <= cx + 8 + 1e-5 && t.yawDeg >= cx - 8 - 1e-5);
    assert.ok(t.pitchDeg <= Math.min(70, cy + 6) + 1e-5 && t.pitchDeg >= Math.max(-70, cy - 6) - 1e-5);
    if (Math.abs(t.vx - prevVx) + Math.abs(t.vy - prevVy) > 1e-6) { turns++; prevVx = t.vx; prevVy = t.vy; }
  }
  assert.ok(turns >= 2, 'reactive target changes direction');
});

test('strafe_track: has reactive motion and A/D lateral movement', () => {
  const e = mkEngine(mk('strafe_track', 'look', 'orb', {
    radius_deg: 2.2, speed_deg_s: 12, region_half_width_deg: 10, region_half_height_deg: 6,
    player_strafe: true, player_speed: 3, lane_half_width: 2.2, distance: 20
  }));
  e.start();
  e.keyDown('KeyD');
  adv(e, 500);
  close(e.getView().x, 1.5, 0.02);
  adv(e, 500);
  close(e.getView().x, 2.2, 1e-6, 'clamped at lane_half_width');
  e.keyDown('KeyA');
  adv(e, 300);
  close(e.getView().x, 2.2, 1e-6, 'both keys cancel at lane clamp');
  e.keyUp('KeyD');
  adv(e, 200);
  close(e.getView().x, 2.2 - 0.6, 0.03, 'A moves left');
  assert.equal(aliveTargets(e).length, 1);
});

test('reflex: early click, correct round, wrong click, timeout', () => {
  const params = { radius_deg: 2.2, delay_min_ms: 300, delay_max_ms: 300, lifetime_ms: 500, respawn_ms: 100, distance: 20, min_sep_deg: 5 };

  // Early click during waiting
  {
    const e = mkEngine(mk('reflex', 'cursor', 'orb', params));
    e.start();
    e.fireDown();
    let ev = e.drainEvents();
    assert.deepEqual(eventTypes(ev), ['early']);
    assert.equal(e.getLive().shots, 1);
    assert.equal(e.getLive().accuracy, 0);
    e.fireUp();
    assert.equal(e.getLive().targetsAlive, 0, 'no target while waiting');
  }

  // Correct response
  {
    const e = mkEngine(mk('reflex', 'cursor', 'orb', params));
    e.start();
    advanceUntil(e, (x) => x.getLive().targetsAlive > 0);
    const appearAt = e.getLive().elapsedMs;
    assert.ok(appearAt >= 300 && appearAt <= 300 + VX_STEP_MS + 1e-6, 'appears on first step at/after 300ms: ' + appearAt);
    const t = aliveTargets(e)[0];
    moveCursorTo(e, t.x, t.y, t.z);
    e.advance(VX_STEP_MS);
    const clickAt = e.getLive().elapsedMs;
    e.fireDown();
    const ev = e.drainEvents();
    assert.deepEqual(eventTypes(ev), ['hit', 'kill', 'round_correct']);
    close(ev[2].reactionMs, clickAt - appearAt, 1e-9);
    close(ev[1].reactionMs, clickAt - appearAt, 1e-9);
    assert.equal(ev[2].headshot, false);
    assert.equal(e.getLive().kills, 1);
    assert.equal(e.getLive().hits, 1);
    assert.equal(e.getLive().shots, 1);
    close(e.getLive().accuracy, 100, 1e-9);
    e.fireUp();
    e.finish();
    const s = e.getSummary();
    assert.equal(s.correct, 1);
    assert.equal(s.rounds, 1);
    assert.equal(s.wrong, 0);
    assert.equal(s.missed_rounds, 0);
    assert.equal(s.early_clicks, 0);
    close(s.avg_reaction_ms, clickAt - appearAt, 1e-9);
    close(s.best_reaction_ms, clickAt - appearAt, 1e-9);
    close(s.avg_ttk_ms, clickAt - appearAt, 1e-9);
    assert.equal(s.misses, 0);
    assert.equal(s.expired, 0);
  }

  // Wrong: click empty space during active round -> miss + wrong
  {
    const e = mkEngine(mk('reflex', 'cursor', 'orb', params));
    e.start();
    advanceUntil(e, (x) => x.getLive().targetsAlive > 0);
    e.fireDown();
    const ev = e.drainEvents();
    assert.deepEqual(eventTypes(ev), ['miss', 'wrong']);
    assert.equal(e.getLive().targetsAlive, 0);
    e.fireUp();
    advanceUntil(e, (x) => x.getLive().targetsAlive > 0);
    e.finish();
    const s = e.getSummary();
    assert.equal(s.wrong, 1);
    assert.equal(s.correct, 0);
    assert.equal(s.rounds, 1);
    assert.equal(s.misses, 1);
    assert.equal(s.hits, 0);
    assert.equal(s.shots, 1);
    assert.equal(s.accuracy, 0);
  }

  // Timeout -> round_missed
  {
    const e = mkEngine(mk('reflex', 'cursor', 'orb', params));
    e.start();
    advanceUntil(e, (x) => x.getLive().targetsAlive > 0);
    const appearAt = e.getLive().elapsedMs;
    e.drainEvents();
    advanceUntil(e, (x) => x.getLive().targetsAlive === 0);
    const ev = e.drainEvents();
    assert.ok(ev.some((x) => x.type === 'round_missed'));
    assert.ok(e.getLive().elapsedMs >= appearAt + 500 && e.getLive().elapsedMs <= appearAt + 500 + VX_STEP_MS + 1e-6);
    e.finish();
    const s = e.getSummary();
    assert.equal(s.missed_rounds, 1);
    assert.equal(s.rounds, 1);
    assert.equal(s.correct, 0);
    assert.equal(s.wrong, 0);
    assert.equal(s.misses, 1);
    assert.equal(s.accuracy, 0);
    assert.equal(s.shots, 0);
    assert.equal(s.avg_reaction_ms, 0);
    assert.equal(s.best_reaction_ms, 0);
  }
});

test('reflex look mode (snap): target appears at bearing, click must be on it', () => {
  const e = mkEngine(mk('reflex', 'look', 'orb', {
    radius_deg: 2.2, delay_min_ms: 300, delay_max_ms: 300, lifetime_ms: 600, respawn_ms: 100, spawn_cone_deg: 60, min_sep_deg: 5, distance: 20
  }));
  e.start();
  advanceUntil(e, (x) => x.getLive().targetsAlive > 0);
  const t = aliveTargets(e)[0];
  lookAtWorld(e, t.x, t.y, t.z);
  e.fireDown();
  const ev = e.drainEvents();
  assert.deepEqual(eventTypes(ev), ['hit', 'kill', 'round_correct']);
  e.fireUp();
});

test('perception: correct cue match, wrong option, timeout, accuracy formula', () => {
  const params = {
    count: 3, radius_deg: 2.2, cue_choices: 3, cue_count: 1, lifetime_ms: 500,
    delay_min_ms: 250, delay_max_ms: 250, respawn_ms: 100, min_sep_deg: 8, distance: 20
  };
  const e = mkEngine(mk('perception', 'cursor', 'orb', params));
  e.start();
  assert.equal(e.getLive().cueIdx, -1, 'no cue while waiting');

  // Round 1: correct match
  advanceUntil(e, (x) => x.getLive().targetsAlive > 0 && x.getLive().cueIdx >= 0);
  assert.ok(e.getLive().elapsedMs >= 250 && e.getLive().elapsedMs <= 250 + VX_STEP_MS + 1e-6);
  const cue1 = e.getLive().cueIdx;
  let ts = aliveTargets(e);
  assert.equal(ts.length, 3);
  assert.equal(ts.filter((t) => t.colorIdx === cue1).length, 1, 'exactly one matching option');
  for (const t of ts) assert.ok(t.colorIdx >= 0 && t.colorIdx < 3);
  let match = ts.find((t) => t.colorIdx === cue1);
  moveCursorTo(e, match.x, match.y, match.z);
  e.advance(VX_STEP_MS);
  e.fireDown();
  let ev = e.drainEvents();
  assert.deepEqual(eventTypes(ev), ['hit', 'kill', 'round_correct']);
  e.fireUp();
  assert.equal(e.getLive().targetsAlive, 0);

  // Round 2: wrong colour option
  advanceUntil(e, (x) => x.getLive().targetsAlive > 0 && x.getLive().cueIdx >= 0);
  const cue2 = e.getLive().cueIdx;
  ts = aliveTargets(e);
  assert.equal(ts.length, 3);
  const wrongT = ts.find((t) => t.colorIdx !== cue2);
  assert.ok(wrongT, 'has distractor option');
  moveCursorTo(e, wrongT.x, wrongT.y, wrongT.z);
  e.fireDown();
  ev = e.drainEvents();
  assert.deepEqual(eventTypes(ev), ['wrong']);
  e.fireUp();
  assert.equal(e.getLive().targetsAlive, 0);

  // Round 3: timeout (no click)
  advanceUntil(e, (x) => x.getLive().targetsAlive > 0 && x.getLive().cueIdx >= 0);
  const appear3 = e.getLive().elapsedMs;
  advanceUntil(e, (x) => x.getLive().targetsAlive === 0);
  ev = e.drainEvents();
  assert.ok(ev.some((x) => x.type === 'round_missed'));
  assert.ok(e.getLive().elapsedMs >= appear3 + 500 && e.getLive().elapsedMs <= appear3 + 500 + VX_STEP_MS + 1e-6);

  e.finish();
  const s = e.getSummary();
  assert.equal(s.correct, 1);
  assert.equal(s.wrong, 1);
  assert.equal(s.missed_rounds, 1);
  assert.equal(s.rounds, 3);
  assert.equal(s.hits, 1);
  assert.equal(s.kills, 1);
  assert.equal(s.misses, 2);
  assert.equal(s.shots, 2);
  assert.equal(s.early_clicks, 0);
  close(s.accuracy, 100 / 3, 0.01);
  assert.ok(s.avg_reaction_ms > 0);
  assert.ok(s.best_reaction_ms <= s.avg_reaction_ms + 1e-9);
  assert.equal(s.expired, 0);
});

test('perception: clicking empty space emits miss then wrong; early click emits early', () => {
  const params = {
    count: 3, radius_deg: 2.2, cue_choices: 3, cue_count: 1, lifetime_ms: 1000,
    delay_min_ms: 250, delay_max_ms: 250, respawn_ms: 100, min_sep_deg: 10, distance: 20
  };
  const e = mkEngine(mk('perception', 'cursor', 'orb', params));
  e.start();
  // Early click while waiting
  e.fireDown();
  let ev = e.drainEvents();
  assert.deepEqual(eventTypes(ev), ['early']);
  e.fireUp();
  assert.equal(e.getLive().shots, 1);

  // Active round: click at cursor origin; min_sep 10deg ensures this misses all options.
  advanceUntil(e, (x) => x.getLive().targetsAlive > 0 && x.getLive().cueIdx >= 0);
  e.fireDown();
  ev = e.drainEvents();
  assert.deepEqual(eventTypes(ev), ['miss', 'wrong']);
  e.fireUp();
  e.finish();
  const s = e.getSummary();
  assert.equal(s.early_clicks, 1);
  assert.equal(s.wrong, 1);
  assert.equal(s.correct, 0);
  assert.equal(s.rounds, 1);
  close(s.accuracy, 0, 1e-9);
  assert.equal(s.shots, 2);
});

test('perception cue matching with cue_count 2 requires clicking any matching option', () => {
  const e = mkEngine(mk('perception', 'cursor', 'orb', {
    count: 4, radius_deg: 2.0, cue_choices: 4, cue_count: 2, lifetime_ms: 500,
    delay_min_ms: 200, delay_max_ms: 200, respawn_ms: 100, min_sep_deg: 8, distance: 20
  }));
  e.start();
  advanceUntil(e, (x) => x.getLive().targetsAlive > 0 && x.getLive().cueIdx >= 0);
  const cue = e.getLive().cueIdx;
  const ts = aliveTargets(e);
  assert.equal(ts.length, 4);
  const matches = ts.filter((t) => t.colorIdx === cue);
  assert.equal(matches.length, 2);
  moveCursorTo(e, matches[1].x, matches[1].y, matches[1].z);
  e.fireDown();
  const ev = e.drainEvents();
  assert.deepEqual(eventTypes(ev), ['hit', 'kill', 'round_correct']);
  e.fireUp();
});

// ---------------------------------------------------------------------------
// 5. Determinism
// ---------------------------------------------------------------------------

function scriptedRun(scenario, seed, durationMs) {
  const e = VX_createEngine({ scenario, seed, mode: 'test', durationMs, sensitivity: SENS, aspect: 16 / 9 });
  e.start();
  let k = 0;
  const allEvents = [];
  while (e.getLive().phase === 'running') {
    // Deterministic closed-loop input policy (same seed + same inputs => same run).
    const t = nearestTarget(e);
    if (t) {
      if (scenario.camera === 'look') lookAtWorld(e, t.x, t.y, t.z);
      else moveCursorTo(e, t.x, t.y, t.z);
      if (k % 3 === 0) e.fireDown();
      if (k % 3 === 2) e.fireUp();
    } else {
      e.fireUp();
    }
    if (k % 29 === 0) e.mouseDelta(2, -1);
    e.advance(VX_STEP_MS);
    k++;
  }
  for (const ev of e.drainEvents()) allEvents.push(JSON.parse(JSON.stringify(ev)));
  return { summary: e.getSummary(), events: allEvents };
}

test('Determinism: same seed + same input timeline gives identical summary and events', () => {
  const scenario = mk('switch', 'look', 'orb', {
    count: 3, radius_deg: 2.2, speed_deg_s: 10, turn_ms: 400, region_half_width_deg: 12,
    region_half_height_deg: 8, respawn_ms: 80, min_sep_deg: 5, distance: 20
  }, { hit: 100, kill: 50, precision_max: 60, combo_step: 2, combo_cap: 20, miss: -25 });

  const a = scriptedRun(scenario, 12345, 4000);
  const b = scriptedRun(scenario, 12345, 4000);
  assert.deepEqual(a.summary, b.summary);
  assert.equal(JSON.stringify(a.summary), JSON.stringify(b.summary));
  assert.equal(JSON.stringify(a.events), JSON.stringify(b.events));
  assert.ok(a.summary.score > 0);
  assert.ok(a.events.length > 5);

  // Re-start resets RNG and state: a replayed run on the same engine matches too.
  const scenarioFixed = mk('switch', 'look', 'orb', {
    count: 3, radius_deg: 2.2, speed_deg_s: 10, turn_ms: 400, region_half_width_deg: 12,
    region_half_height_deg: 8, respawn_ms: 80, min_sep_deg: 5, distance: 20
  }, { hit: 100, kill: 50, precision_max: 60, combo_step: 2, combo_cap: 20, miss: -25 });
  const e = VX_createEngine({ scenario: scenarioFixed, seed: 12345, mode: 'test', durationMs: 4000, sensitivity: SENS, aspect: 16 / 9 });
  e.start(); e.start();
  let k = 0;
  while (e.getLive().phase === 'running') {
    const t = nearestTarget(e);
    if (t) {
      lookAtWorld(e, t.x, t.y, t.z);
      if (k % 3 === 0) e.fireDown();
      if (k % 3 === 2) e.fireUp();
    } else {
      e.fireUp();
    }
    if (k % 29 === 0) e.mouseDelta(2, -1);
    e.advance(VX_STEP_MS);
    k++;
  }
  assert.deepEqual(e.getSummary(), a.summary);
});

test('Determinism: different seeds produce different target layouts', () => {
  const scenario = mk('static', 'cursor', 'orb', { count: 3, pattern: 'random', radius_deg: 2.2, min_sep_deg: 10 });
  const e1 = mkEngine(scenario, { seed: 1 });
  const e2 = mkEngine(scenario, { seed: 2 });
  e1.start(); e2.start();
  const p1 = aliveTargets(e1).map((t) => [t.x, t.y, t.z]);
  const p2 = aliveTargets(e2).map((t) => [t.x, t.y, t.z]);
  assert.notDeepEqual(p1, p2);
});

// ---------------------------------------------------------------------------
// 6. Scoring / combo / speed bonus / headshot bonus / floor
// ---------------------------------------------------------------------------

test('Scoring: hit precision, combo multiplier on next kill, miss penalty and combo reset', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 2.2, respawn_ms: 120 }));
  e.start();
  let t = aliveTargets(e)[0];
  moveCursorTo(e, t.x, t.y, t.z);
  e.fireDown(); e.fireUp();
  let live = e.getLive();
  assert.equal(live.score, 210);
  assert.equal(live.combo, 1);
  assert.equal(live.maxCombo, 1);
  const ev = e.drainEvents();
  assert.equal(ev[1].scoreGain, 50, 'kill event scoreGain is the kill award');

  // second kill at combo 1 -> mult 1.02: hit round(160*1.02)=163, kill round(50*1.02)=51
  advanceUntil(e, (x) => x.getLive().targetsAlive === 1);
  t = aliveTargets(e)[0];
  moveCursorTo(e, t.x, t.y, t.z);
  e.fireDown(); e.fireUp();
  live = e.getLive();
  assert.equal(live.score, 210 + 163 + 51);
  assert.equal(live.combo, 2);
  assert.equal(live.maxCombo, 2);
  e.drainEvents();

  // miss: -25, combo reset, score reflected
  e.fireDown(); e.fireUp();
  live = e.getLive();
  assert.equal(live.combo, 0);
  assert.equal(live.score, 424 - 25);
  assert.equal(live.shots, 3);
  assert.equal(live.hits, 2);
  e.finish();
  assert.equal(e.getSummary().misses, 1);
  close(e.getSummary().accuracy, 200 / 3, 0.01);
});

test('Scoring: combo cap limits multiplier and max_combo tracks peaks', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 4, respawn_ms: 100 },
    { hit: 100, kill: 0, precision_max: 0, combo_step: 10, combo_cap: 2, miss: 0 }));
  e.start();
  const expected = [100, 110, 120, 120];
  for (let i = 0; i < 4; i++) {
    advanceUntil(e, (x) => x.getLive().targetsAlive === 1);
    const t = aliveTargets(e)[0];
    moveCursorTo(e, t.x, t.y, t.z);
    e.fireDown(); e.fireUp();
  }
  e.finish();
  const s = e.getSummary();
  assert.equal(s.score, expected.reduce((a, b) => a + b, 0));
  assert.equal(s.max_combo, 4);
  assert.equal(s.kills, 4);
});

test('Scoring: speed bonus on fast kill (ttk 0 -> full bonus) and headshot bonus', () => {
  const e = mkEngine(mk('flick', 'look', 'orb', { radius_deg: 2.2, spawn_cone_deg: 180, respawn_ms: 100 },
    { hit: 100, kill: 50, precision_max: 0, speed_par_ms: 1000, speed_bonus_max: 100 }));
  e.start();
  const t = aliveTargets(e)[0];
  lookAtWorld(e, t.x, t.y, t.z);
  e.fireDown();
  const ev = e.drainEvents();
  assert.equal(ev[1].ttkMs, 0);
  assert.equal(ev[1].scoreGain, 150, '50 kill + 100 speed bonus');
  assert.equal(e.getLive().score, 250);
  e.fireUp();
  e.finish();
  assert.ok(e.getSummary().avg_ttk_ms < 200);

  // Headshot bonus on dummy head kill
  const e2 = mkEngine(mk('static', 'cursor', 'dummy', { count: 1, body_hp: 2, respawn_ms: 100 },
    { hit: 100, kill: 50, precision_max: 0, headshot_bonus: 50 }));
  e2.start();
  const d = aliveTargets(e2)[0];
  moveCursorTo(e2, d.x, d.y, d.z);
  e2.fireDown();
  const ev2 = e2.drainEvents();
  assert.equal(ev2[1].headshot, true);
  assert.equal(ev2[1].scoreGain, 100);
  assert.equal(e2.getLive().score, 200);
  e2.fireUp();
});

test('Scoring: score floor at 0 for miss / early / wrong, applied segment deltas', () => {
  const e = mkEngine(mk('reflex', 'cursor', 'orb', {
    radius_deg: 2.2, delay_min_ms: 300, delay_max_ms: 300, respawn_ms: 100
  }, { early: -50, wrong: -100, miss: -25, hit: 100, kill: 50, precision_max: 0 }));
  e.start();
  // early click at score 0 -> clamped at 0
  e.fireDown(); e.fireUp();
  assert.equal(e.getLive().score, 0);
  e.finish();
  const s = e.getSummary();
  assert.equal(s.score, 0);
  assert.equal(s.segments.length, 0, 'finished at elapsed 0');
});

// ---------------------------------------------------------------------------
// 7. Over/underflick classification
// ---------------------------------------------------------------------------

test('Over/underflick: missed shots classified against nearest alive target', () => {
  // Flick with cone 10 so nearest target yaw is within [-10, 10] deg of initial aim.
  const e = mkEngine(mk('flick', 'look', 'orb', {
    radius_deg: 2.2, spawn_cone_deg: 10, pitch_min_deg: -22, pitch_max_deg: 22,
    min_sep_deg: 3, respawn_ms: 200, distance: 20
  }, { hit: 100, kill: 50, precision_max: 60, miss: -25 }));
  e.start();
  const t = aliveTargets(e)[0];
  const ty = Math.atan2(t.x, t.z) / DEG;
  const tp = Math.asin(t.y / Math.sqrt(t.x * t.x + t.y * t.y + t.z * t.z)) / DEG;

  // Shot 1 at ty+20: moves from prev (0,0) toward target side; expected overflick.
  setLookAngles(e, (ty + 20) * DEG, tp * DEG);
  e.fireDown(); e.fireUp();
  // Shot 2 at ty+25: still moving further past target -> overflick.
  setLookAngles(e, (ty + 25) * DEG, tp * DEG);
  e.fireDown(); e.fireUp();
  // Shot 3 at ty+20: moving back toward target but still short of it -> underflick.
  setLookAngles(e, (ty + 20) * DEG, tp * DEG);
  e.fireDown(); e.fireUp();
  e.finish();
  const s = e.getSummary();
  assert.equal(s.shots, 3);
  assert.equal(s.hits, 0);
  assert.equal(s.misses, 3);
  assert.equal(s.overflicks, 2);
  assert.equal(s.underflicks, 1);
  assert.equal(s.score, 0, 'miss penalties floored at 0');
  assert.ok(ty >= -10.0001 && ty <= 10.0001);
  assert.ok(tp >= -22.0001 && tp <= 22.0001);
});

test('Over/underflick: tiny aim movement (<0.05 deg) skipped; hit updates previous shot aim', () => {
  const e = mkEngine(mk('flick', 'look', 'orb', {
    radius_deg: 2.2, spawn_cone_deg: 180, min_sep_deg: 5, respawn_ms: 1000, distance: 20
  }));
  e.start();
  const t = aliveTargets(e)[0];
  const ty = Math.atan2(t.x, t.z) / DEG;
  const tp = Math.asin(t.y / 20) / DEG;
  // Move 10 deg past target, click miss (movement from initial). Then click again without moving: skipped.
  setLookAngles(e, (ty + 10) * DEG, tp * DEG);
  e.fireDown(); e.fireUp();
  e.fireDown(); e.fireUp();
  e.finish();
  const s = e.getSummary();
  assert.equal(s.shots, 2);
  // First click classifies, second has m ~ 0 and is skipped.
  assert.equal(s.overflicks + s.underflicks, 1);
});

// ---------------------------------------------------------------------------
// 8. Tracking metrics
// ---------------------------------------------------------------------------

test('Tracking: on-target accuracy, error, smoothness, dt-weighted precision', () => {
  const e = mkEngine(mk('track_smooth', 'look', 'orb', {
    pattern: 'orbit', radius_deg: 2.2, speed_deg_s: 20, region_half_width_deg: 12, region_half_height_deg: 8,
    distance: 20, track_hp_ms: 0, respawn_ms: 100
  }), { durationMs: 4000 });
  e.start();
  e.fireDown();
  while (e.getLive().phase === 'running') {
    const t = e.targets ? null : null;
    const tg = aliveTargets(e)[0];
    if (tg) lookAtWorld(e, tg.x, tg.y, tg.z);
    e.advance(VX_STEP_MS);
  }
  const s = e.getSummary();
  assert.equal(s.track_accuracy, 100);
  close(s.track_on_target_ms, s.track_fire_ms, 0.05);
  close(s.track_fire_ms, 4000, 5);
  assert.ok(s.track_avg_error_deg >= 0 && s.track_avg_error_deg < 0.5, 'avg error small: ' + s.track_avg_error_deg);
  assert.ok(s.track_error_std_deg < 0.5);
  assert.ok(s.track_smoothness > 90, 'smooth aim => high smoothness: ' + s.track_smoothness);
  assert.ok(s.avg_precision > 0.9);
  assert.equal(s.shots, 0);
  assert.equal(s.clicks, 0);
  assert.equal(s.kills, 0, 'hp 0 target never dies');
  assert.equal(s.hits, 0);
  assert.equal(s.overflicks + s.underflicks, 0);
  assert.equal(s.avg_ttk_ms, 0);
  assert.ok(s.score > 0, 'ticks add score');
  assert.equal(s.misses, 0);
  // Score is tick rate ~ 40/s * (1 + 0.2*precision) * 4s ≈ 180
  assert.ok(s.score > 120 && s.score < 250, 'tick score ' + s.score);
});

test('Tracking: not firing gives zero fire metrics; jittery aim lowers smoothness', () => {
  const scen = mk('track_reactive', 'look', 'orb', {
    radius_deg: 2.2, speed_deg_s: 0, turn_ms: 700, turn_jitter_ms: 0, region_half_width_deg: 12,
    region_half_height_deg: 8, distance: 20, track_hp_ms: 0, respawn_ms: 100
  }, { track_tick: 40, track_precision_max: 20 });

  // No firing at all
  const e1 = mkEngine(scen, { durationMs: 1000 });
  e1.start();
  adv(e1, 1000);
  e1.finish();
  const s1 = e1.getSummary();
  assert.equal(s1.track_fire_ms, 0);
  assert.equal(s1.track_on_target_ms, 0);
  assert.equal(s1.track_accuracy, 0);
  assert.equal(s1.track_avg_error_deg, 0);
  assert.equal(s1.track_error_std_deg, 0);
  assert.equal(s1.track_smoothness, 100, 'no acceleration samples -> 100');
  assert.equal(s1.score, 0);

  // Firing but aiming away: zero on-target accuracy, error > 0
  const e2 = mkEngine(scen, { durationMs: 1000 });
  e2.start();
  setLookAngles(e2, 40 * DEG, 0);
  e2.fireDown();
  adv(e2, 1000);
  e2.finish();
  const s2 = e2.getSummary();
  close(s2.track_fire_ms, 1000, 5);
  assert.equal(s2.track_on_target_ms, 0);
  assert.equal(s2.track_accuracy, 0);
  assert.ok(s2.track_avg_error_deg > 10);
  assert.equal(s2.score, 0, 'no tick points while off target');

  // Jitter while firing: alternating angular speed magnitudes crush smoothness
  const e3 = mkEngine(scen, { durationMs: 2000 });
  e3.start();
  e3.fireDown();
  for (let i = 0; i < 480; i++) {
    e3.mouseDelta((i % 2 === 0) ? 160 : 15, 0); // speed alternates ~6.1deg/step vs ~0.57deg/step
    e3.advance(VX_STEP_MS);
  }
  e3.finish();
  const s3 = e3.getSummary();
  assert.ok(s3.track_smoothness < 50, 'jittery aim smoothness ' + s3.track_smoothness);
  assert.ok(s3.track_avg_error_deg > 0);
});

test('Tracking kill: track_hp_ms accumulation kills, emits hit+kill, awards tick + kill score, respawns', () => {
  const e = mkEngine(mk('track_reactive', 'look', 'orb', {
    radius_deg: 2.2, speed_deg_s: 0, turn_ms: 700, turn_jitter_ms: 0,
    region_half_width_deg: 10, region_half_height_deg: 8, distance: 20,
    track_hp_ms: 500, respawn_ms: 100, min_sep_deg: 2
  }, { hit: 100, kill: 50, precision_max: 0, track_tick: 40, track_precision_max: 0 }));
  e.start();
  const t = aliveTargets(e)[0];
  lookAtWorld(e, t.x, t.y, t.z);
  e.fireDown();
  advanceUntil(e, (x) => x.getLive().kills > 0);
  const ev = e.drainEvents();
  const types = eventTypes(ev);
  assert.ok(types.includes('hit') && types.includes('kill'));
  assert.ok(types.indexOf('hit') < types.indexOf('kill'));
  close(e.getLive().elapsedMs, 500, 6);
  // score: ticks ~ 40 * 0.5 = 20 + kill 50 = ~70 (precision 1 but precision_max 0)
  const score = e.getLive().score;
  assert.ok(score > 60 && score < 85, 'score ' + score);
  const killEv = ev.find((x) => x.type === 'kill');
  assert.equal(killEv.scoreGain, 50);
  assert.equal(killEv.reactionMs, 0);
  assert.equal(e.getLive().kills, 1);
  assert.equal(e.getLive().combo, 1);
  assert.equal(e.getLive().targetsAlive, 0, 'dead during respawn delay');
  advanceUntil(e, (x) => x.getLive().targetsAlive === 1);
  assert.equal(e.getLive().targetsAlive, 1);
  e.finish();
  const s = e.getSummary();
  assert.ok(s.track_accuracy > 80 && s.track_accuracy < 100);
  close(s.track_on_target_ms, 500, 6);
  assert.equal(s.avg_ttk_ms, 500 <= s.avg_ttk_ms + 6 ? s.avg_ttk_ms : s.avg_ttk_ms);
  assert.ok(s.avg_ttk_ms >= 495 && s.avg_ttk_ms <= 505);
});

// ---------------------------------------------------------------------------
// 9. Strafe (look mode, player_strafe and strafe_track) + key edge cases
// ---------------------------------------------------------------------------

test('Strafe: only in look mode with player_strafe; keys independent; reset on start', () => {
  const scen = mk('switch', 'look', 'orb', {
    count: 1, radius_deg: 2.2, speed_deg_s: 0, player_strafe: true, player_speed: 3,
    lane_half_width: 2.2, respawn_ms: 100, distance: 20, min_sep_deg: 5
  });
  const e = mkEngine(scen);
  e.start();
  e.keyDown('KeyD');
  adv(e, 500);
  close(e.getView().x, 1.5, 0.02);
  assert.equal(e.getView().y, 0);
  e.keyDown('KeyA'); // both down: cancel
  adv(e, 200);
  close(e.getView().x, 1.5, 0.02);
  e.keyUp('KeyA');
  adv(e, 500);
  close(e.getView().x, 2.2, 1e-6, 'lane clamp');
  e.keyUp('KeyD');
  // Keys cleared on start
  e.start();
  adv(e, 300);
  close(e.getView().x, 0, 1e-9);

  // Without player_strafe, A/D have no effect
  const e2 = mkEngine(mk('switch', 'look', 'orb', { count: 1, speed_deg_s: 0, player_strafe: false }));
  e2.start();
  e2.keyDown('KeyD');
  adv(e2, 500);
  close(e2.getView().x, 0, 1e-9);
  // Cursor mode: no strafe even if player_strafe set (canStrafe false)
  const e3 = mkEngine(mk('static', 'cursor', 'orb', { count: 1, player_strafe: true }));
  e3.start();
  e3.keyDown('KeyD');
  adv(e3, 500);
  close(e3.getView().x, 0, 1e-9);

  // Unrelated keys ignored
  const e4 = mkEngine(scen);
  e4.start();
  e4.keyDown('KeyW');
  adv(e4, 300);
  close(e4.getView().x, 0, 1e-9);
});

test('Strafe changes hit geometry: moving camera shifts apparent target direction', () => {
  const e = mkEngine(mk('switch', 'look', 'orb', {
    count: 1, radius_deg: 2.2, speed_deg_s: 0, player_strafe: true, player_speed: 3,
    lane_half_width: 2.2, respawn_ms: 1000, distance: 20, min_sep_deg: 5, spawn_cone_deg: 10
  }));
  e.start();
  const t = aliveTargets(e)[0];
  // Aim at target at origin playerX=0, then strafe right; aim ray no longer hits the target.
  lookAtWorld(e, t.x, t.y, t.z);
  e.keyDown('KeyD');
  adv(e, 600);
  e.fireDown();
  const ev = e.drainEvents();
  assert.deepEqual(eventTypes(ev), ['miss'], 'target shifted out of the ray after strafing');
  e.fireUp();
});

// ---------------------------------------------------------------------------
// 10. Segments / endless / pause / finish
// ---------------------------------------------------------------------------

test('Segments: 1000ms buckets + final partial; sum equals final score/counts; segment events', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 4, respawn_ms: 100 },
    { hit: 100, kill: 50, precision_max: 0, miss: -1000 }), { durationMs: 2500 });
  e.start();
  const allEvents = [];
  let step = 0;
  while (e.getLive().phase === 'running') {
    // Click every 5th step if target alive, after aiming; occasionally miss at corner.
    if (step % 40 === 0) {
      setCursorNdc(e, 0.9, 0.75);
      e.fireDown(); e.fireUp(); // miss -> floor at 0
    }
    const t = aliveTargets(e)[0];
    if (t && step % 5 === 0) {
      moveCursorTo(e, t.x, t.y, t.z);
      e.fireDown(); e.fireUp();
    }
    e.advance(VX_STEP_MS);
    for (const ev of e.drainEvents()) allEvents.push(Object.assign({}, ev));
    step++;
  }
  const s = e.getSummary();
  assert.equal(s.elapsed_ms, 2500);
  assert.equal(s.segments.length, 3);
  assert.deepEqual(s.segments.map((x) => x.i), [0, 1, 2]);
  const sumScore = s.segments.reduce((a, x) => a + x.score, 0);
  close(sumScore, s.score, 1e-6, 'segment deltas sum to final score (post-floor)');
  assert.equal(s.segments.reduce((a, x) => a + x.shots, 0), s.shots);
  assert.equal(s.segments.reduce((a, x) => a + x.hits, 0), s.hits);
  assert.equal(s.segments.reduce((a, x) => a + x.kills, 0), s.kills);
  assert.ok(s.misses > 0);
  // Segment events before complete, ascending index, complete last
  const segEvs = allEvents.filter((x) => x.type === 'segment');
  assert.equal(segEvs.length, 3);
  assert.deepEqual(segEvs.map((x) => x.index), [0, 1, 2]);
  for (const x of segEvs) {
    assert.ok(Number.isFinite(x.score) && Number.isFinite(x.on_target_ms) && Number.isFinite(x.fire_ms));
  }
  assert.equal(allEvents[allEvents.length - 1].type, 'complete');
  assert.equal(allEvents[allEvents.length - 1].summary, s, 'complete carries summary reference');
  // last partial bucket covers 500ms (no clicks necessarily in it, still pushed)
  assert.ok(s.segments[2].score <= s.segments[0].score);
});

test('Segments: duration multiple of 1000 has exactly N segments and no zero-length tail', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 4 }),
    { durationMs: 3000, seed: 7 });
  e.start();
  adv(e, 3000);
  const s = e.getSummary();
  assert.equal(s.segments.length, 3);
  assert.equal(s.segments[2].i, 2);
  assert.equal(s.elapsed_ms, 3000);
});

test('Endless + finish(): remaining -1, manual finish, segments, restart', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 4, respawn_ms: 100 }),
    { durationMs: 0 });
  e.start();
  assert.equal(e.getLive().remainingMs, -1);
  e.drainEvents();
  adv(e, 1500);
  assert.equal(e.getLive().phase, 'running');
  assert.equal(e.getLive().remainingMs, -1);
  e.finish();
  assert.equal(e.getLive().phase, 'complete');
  assert.equal(e.getLive().remainingMs, -1);
  const s = e.getSummary();
  assert.equal(s.duration_ms, 0);
  close(s.elapsed_ms, 1500, 0.05);
  assert.equal(s.segments.length, 2, '1000ms bucket + 500ms partial');
  assert.equal(e.drainEvents().pop().type, 'complete');

  // no-op after complete
  const scoreBefore = s.score;
  const elapsedBefore = s.elapsed_ms;
  e.fireDown(); e.mouseDelta(100, 0); adv(e, 1000); e.finish();
  assert.equal(e.getSummary(), s);
  assert.equal(e.getSummary().score, scoreBefore);
  assert.equal(e.getSummary().elapsed_ms, elapsedBefore);
  assert.equal(e.getLive().phase, 'complete');

  // restart after completion
  e.start();
  assert.equal(e.getSummary(), null);
  const live = e.getLive();
  assert.equal(live.phase, 'running');
  assert.equal(live.elapsedMs, 0);
  assert.equal(live.score, 0);
  assert.equal(live.kills, 0);
  close(live.remainingMs, -1, 0);
  // finish immediately at 0ms
  e.finish();
  assert.equal(e.getSummary().elapsed_ms, 0);
  assert.equal(e.getSummary().segments.length, 0);
  assert.equal(e.getSummary().score, 0);
});

test('Fixed-step timing: 240 Hz step, accumulator, dt cap 100ms, pause stops simulation', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1 }), { durationMs: 10000 });
  e.start();
  // accumulate fractional dt: 1000/480 ms twice = 1 step
  e.advance(VX_STEP_MS / 2);
  close(e.getLive().elapsedMs, 0, 1e-12);
  e.advance(VX_STEP_MS / 2);
  close(e.getLive().elapsedMs, VX_STEP_MS, 1e-9);
  // 100ms advance performs 24 steps
  const before = e.getLive().elapsedMs;
  e.advance(100);
  close(e.getLive().elapsedMs - before, 24 * VX_STEP_MS, 1e-6);
  // dt cap: 1000ms single call only advances 100ms
  const b2 = e.getLive().elapsedMs;
  e.advance(1000);
  close(e.getLive().elapsedMs - b2, 24 * VX_STEP_MS, 1e-6);
  // negative / NaN are safe no-ops
  const b3 = e.getLive().elapsedMs;
  e.advance(-50); e.advance(NaN); e.advance(undefined);
  close(e.getLive().elapsedMs, b3, 1e-12);
  // pause stops advancement and inputs
  e.setPaused(true);
  const b4 = e.getLive().elapsedMs;
  const score4 = e.getLive().score;
  e.advance(100); e.mouseDelta(5000, 5000); e.fireDown();
  assert.equal(e.getLive().elapsedMs, b4);
  assert.equal(e.getLive().score, score4);
  assert.equal(e.getLive().primary, false);
  e.setPaused(false);
  e.advance(100);
  close(e.getLive().elapsedMs - b4, 24 * VX_STEP_MS, 1e-6);
});

test('Completion: elapsed clamped to durationMs, remaining 0, inputs no-op after complete', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 4 }), { durationMs: 1000 });
  e.start();
  for (let i = 0; i < 9; i++) {
    e.advance(100);
    assert.equal(e.getLive().phase, 'running', 'still running before 1000ms');
    close(e.getLive().remainingMs, 1000 - (i + 1) * 100, 1e-6);
  }
  e.advance(100); // 10 * 100ms = 1000ms -> completes on this call
  assert.equal(e.getLive().phase, 'complete');
  assert.equal(e.getLive().elapsedMs, 1000);
  assert.equal(e.getLive().remainingMs, 0);
  const s = e.getSummary();
  assert.equal(s.elapsed_ms, 1000);
  assert.equal(s.duration_ms, 1000);
  assert.equal(s.segments.length, 1);
  const score = s.score;
  e.fireDown(); e.mouseDelta(999, 999); e.advance(500);
  assert.equal(e.getSummary().score, score);
  assert.equal(e.getSummary().elapsed_ms, 1000);
});

test('Pause: mouse/fire ignored while paused; fireUp clears primary', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 4, respawn_ms: 100 }));
  e.start();
  e.setPaused(true);
  e.mouseDelta(10000, 10000);
  assert.equal(e.getView().crossX, 0);
  e.fireDown();
  assert.equal(e.getLive().primary, false);
  e.setPaused(false);
  const t = aliveTargets(e)[0];
  moveCursorTo(e, t.x, t.y, t.z);
  e.fireDown();
  assert.equal(e.getLive().primary, true);
  // auto-repeat ignored
  e.fireDown();
  assert.equal(e.getLive().shots, 1, 'held button auto-repeat ignored');
  e.fireUp();
  assert.equal(e.getLive().primary, false);
});

// ---------------------------------------------------------------------------
// 11. Events / drain / queue
// ---------------------------------------------------------------------------

test('Events: ordering for hit/kill, miss, expire, early, wrong, round_correct, complete last', () => {
  // click hit -> hit then kill
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 4, respawn_ms: 100 }));
  e.start();
  const t = aliveTargets(e)[0];
  moveCursorTo(e, t.x, t.y, t.z);
  e.fireDown();
  assert.deepEqual(eventTypes(e.drainEvents()), ['hit', 'kill']);
  assert.deepEqual(e.drainEvents(), [], 'drained queue is empty');
  e.fireUp();
  // miss
  setCursorNdc(e, 0.9, 0.75);
  e.fireDown();
  assert.deepEqual(eventTypes(e.drainEvents()), ['miss']);
  e.fireUp();

  // drain mid-run and complete ordering
  const e2 = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 4 }), { durationMs: 1000 });
  e2.start();
  adv(e2, 1000);
  const ev = e2.drainEvents();
  assert.ok(ev.some((x) => x.type === 'segment'));
  assert.equal(ev[ev.length - 1].type, 'complete');
  assert.equal(ev[ev.length - 1].summary, e2.getSummary());

  // early -> early
  const e3 = mkEngine(mk('reflex', 'cursor', 'orb', { radius_deg: 2.2, delay_min_ms: 200, delay_max_ms: 200 }));
  e3.start();
  e3.fireDown();
  assert.deepEqual(eventTypes(e3.drainEvents()), ['early']);
  e3.fireUp();
});

test('Event payloads: hit/kill/round_correct fields present', () => {
  const e = mkEngine(mk('reflex', 'cursor', 'orb', { radius_deg: 2.2, delay_min_ms: 200, delay_max_ms: 200, lifetime_ms: 500 }));
  e.start();
  advanceUntil(e, (x) => x.getLive().targetsAlive > 0);
  const t = aliveTargets(e)[0];
  moveCursorTo(e, t.x, t.y, t.z);
  e.fireDown();
  const ev = e.drainEvents();
  const hit = ev.find((x) => x.type === 'hit');
  const kill = ev.find((x) => x.type === 'kill');
  const rc = ev.find((x) => x.type === 'round_correct');
  for (const obj of [hit, kill, rc]) {
    assert.equal(typeof obj.colorIdx, 'number');
    assert.equal(typeof obj.x, 'number');
    assert.equal(typeof obj.y, 'number');
    assert.equal(typeof obj.z, 'number');
    assert.equal(obj.targetId, t.id);
  }
  assert.equal(hit.kill, true);
  assert.equal(hit.headshot, false);
  assert.ok(hit.precision >= 0 && hit.precision <= 1);
  assert.equal(kill.headshot, false);
  assert.equal(typeof kill.ttkMs, 'number');
  assert.equal(typeof kill.reactionMs, 'number');
  assert.equal(typeof kill.scoreGain, 'number');
  assert.equal(rc.headshot, false);
  assert.ok(rc.reactionMs >= 0);
  e.fireUp();
});

// ---------------------------------------------------------------------------
// 12. Bounds / finite values / malformed input tolerance
// ---------------------------------------------------------------------------

test('Robustness: non-finite / negative inputs keep state finite; no throws', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 6, pattern: 'cluster', radius_deg: 2.2 }), {
    sensitivity: { cm360: NaN, dpi: Infinity, xMult: -5, yMult: 'x', fovRef: undefined },
    seed: 123, aspect: -3
  });
  e.start();
  close(e.getView().fovRef, 103, 1e-9);
  assert.ok(Number.isFinite(e.getView().tanHalfH));
  e.mouseDelta(NaN, 10); e.mouseDelta(Infinity, -Infinity); e.mouseDelta(undefined, null);
  e.advance(NaN); e.advance(-100); e.advance(Infinity); e.advance(1e9);
  e.setPaused(false);
  e.fireDown(); e.fireDown(); e.fireUp(); e.fireUp(); e.fireDown();
  e.keyDown('KeyA'); e.keyDown('KeyB'); e.keyUp('KeyZ');
  e.finish(); e.finish(); e.advance(100);
  const s = e.getSummary();
  assertFiniteTree(s);
  assert.ok(s.score >= 0);
  assert.ok(s.accuracy >= 0 && s.accuracy <= 100);
  assert.ok(s.elapsed_ms <= s.duration_ms);
  assert.ok(s.segments.length <= 601);
  for (const seg of s.segments) {
    assertFiniteTree(seg);
  }
});

test('Cursor/mouse bindings: start resets aim, lookup helpers do not mutate', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1 }));
  e.start();
  setCursorNdc(e, 0.5, -0.4);
  assert.ok(Math.abs(e.getView().crossX - 0.5) < 1e-6);
  assert.equal(e.getSummary(), null);
  e.start();
  assert.equal(e.getView().crossX, 0);
  assert.equal(e.getView().crossY, 0);
  assert.equal(e.getLive().phase, 'running');
  assert.equal(e.getLive().accuracy, 0);
  // getView/getLive return the same pooled object each call
  assert.equal(e.getView(), e.getView());
  assert.equal(e.getLive(), e.getLive());
  const targets = e.getTargets();
  assert.equal(targets, e.getTargets());
  assert.ok(targets.length <= 64);
});

// ---------------------------------------------------------------------------
// 13. Seeded 60 s full-run simulation for every archetype
// ---------------------------------------------------------------------------

for (const scenario of FULL_RUN_SCENARIOS) {
  test(`60s seeded full run — ${scenario.kind}`, () => {
    const { engine, summary } = botRun(scenario, 20261215, 60000);
    assert.equal(engine.getLive().phase, 'complete');
    assert.ok(summary, 'summary exists');
    assert.equal(summary.version, 1);
    assert.equal(summary.scenario_id, scenario.id);
    assert.equal(summary.duration_ms, 60000);
    assert.equal(summary.elapsed_ms, 60000);
    assert.equal(summary.seed, 20261215);
    assert.equal(summary.segments.length, 60);
    assertFiniteTree(summary);
    assert.ok(summary.score > 0, 'score > 0: ' + summary.score);
    assert.ok(summary.kills > 0, 'kills > 0');
    assert.ok(summary.accuracy >= 0 && summary.accuracy <= 100);
    assert.ok(summary.kps >= 0 && summary.spm > 0);
    assert.ok(summary.max_combo >= 1);
    assert.equal(summary.shots, summary.clicks);
    assert.equal(summary.segments.reduce((a, s) => a + s.shots, 0), summary.shots);
    assert.equal(summary.segments.reduce((a, s) => a + s.kills, 0), summary.kills);

    const isTrack = scenario.kind === 'track_smooth' || scenario.kind === 'track_reactive' || scenario.kind === 'strafe_track';
    const isRounds = scenario.kind === 'reflex' || scenario.kind === 'perception';
    if (isTrack) {
      assert.equal(summary.shots, 0);
      assert.equal(summary.clicks, 0);
      assert.ok(summary.track_fire_ms > 30000, 'held fire accumulates');
      assert.ok(summary.track_accuracy > 50, 'tracking accuracy ' + summary.track_accuracy);
      assert.ok(summary.track_smoothness > 50);
    } else if (isRounds) {
      assert.ok(summary.rounds > 5, 'rounds ' + summary.rounds);
      assert.ok(summary.correct > 0, 'correct ' + summary.correct);
      assert.equal(summary.rounds, summary.correct + summary.wrong + summary.missed_rounds);
      assert.ok(summary.avg_reaction_ms > 0);
      assert.ok(summary.best_reaction_ms <= summary.avg_reaction_ms + 1e-9);
      if (scenario.kind === 'perception') assert.equal(summary.wrong, 0, 'bot clicks matching option');
    } else {
      assert.ok(summary.accuracy > 50, scenario.kind + ' accuracy ' + summary.accuracy);
      assert.ok(summary.hits > 0 && summary.avg_precision > 0);
      if (scenario.kind === 'popcorn') {
        assert.ok(summary.expired >= 0);
        assert.equal(summary.hits, summary.kills);
      }
    }
  });
}

// ---------------------------------------------------------------------------
// 14. Contract shapes: exact key sets
// ---------------------------------------------------------------------------

test('Contract shapes: summary / sensitivity / getView / getLive exact key sets', () => {
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 4 }), { durationMs: 1000 });
  e.start();
  const wantView = ['x', 'y', 'z', 'yaw', 'pitch', 'aspect', 'fovRef', 'tanHalfV', 'tanHalfH',
    'aimYaw', 'aimPitch', 'aimX', 'aimY', 'aimZ', 'crossX', 'crossY', 'dirX', 'dirY', 'dirZ'];
  assert.deepEqual(Object.keys(e.getView()).sort(), wantView.slice().sort());
  const wantLive = ['phase', 'elapsedMs', 'remainingMs', 'score', 'accuracy', 'combo', 'maxCombo',
    'kills', 'hits', 'shots', 'cueIdx', 'targetsAlive', 'trackOnTargetMs', 'trackFireMs',
    'firing', 'primary'];
  assert.deepEqual(Object.keys(e.getLive()).sort(), wantLive.slice().sort());
  adv(e, 1000);
  const s = e.getSummary();
  const wantSummary = ['version', 'scenario_id', 'mode', 'seed', 'duration_ms', 'elapsed_ms',
    'score', 'accuracy', 'shots', 'hits', 'misses', 'clicks', 'kills', 'expired', 'max_combo',
    'kps', 'spm', 'avg_ttk_ms', 'avg_precision', 'avg_flick_error_deg', 'overflicks',
    'underflicks', 'headshots', 'headshot_pct', 'avg_reaction_ms', 'best_reaction_ms', 'rounds',
    'correct', 'wrong', 'missed_rounds', 'early_clicks', 'track_fire_ms', 'track_on_target_ms',
    'track_accuracy', 'track_avg_error_deg', 'track_error_std_deg', 'track_smoothness',
    'segments', 'sensitivity'];
  assert.deepEqual(Object.keys(s), wantSummary, 'summary keys in contract order');
  assert.deepEqual(Object.keys(s.sensitivity).sort(), ['cm360', 'dpi', 'fov_ref', 'x_mult', 'y_mult']);
  assert.deepEqual(Object.keys(s.segments[0]).sort(),
    ['fire_ms', 'hits', 'i', 'kills', 'on_target_ms', 'score', 'shots']);
});

test('Contract shapes: event key sets per type', () => {
  const keysOf = (ev) => Object.keys(ev).sort();
  const e = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 6, respawn_ms: 100 }));
  e.start();
  const t = aliveTargets(e)[0];
  moveCursorTo(e, t.x, t.y, t.z);
  e.fireDown();
  const ev = e.drainEvents();
  assert.deepEqual(keysOf(ev[0]), ['colorIdx', 'headshot', 'kill', 'precision', 'targetId', 'type', 'x', 'y', 'z']);
  assert.deepEqual(keysOf(ev[1]), ['colorIdx', 'headshot', 'precision', 'reactionMs', 'scoreGain', 'targetId', 'ttkMs', 'type', 'x', 'y', 'z']);
  e.fireUp();
  setCursorNdc(e, 0.9, 0.75);
  e.fireDown();
  assert.deepEqual(keysOf(e.drainEvents()[0]), ['type']);
  e.fireUp();

  const e2 = mkEngine(mk('popcorn', 'cursor', 'orb', { count: 1, lifetime_ms: 200, respawn_ms: 500 }));
  e2.start();
  advanceUntil(e2, (x) => x.getLive().targetsAlive === 0);
  const exp = e2.drainEvents().find((x) => x.type === 'expire');
  assert.deepEqual(keysOf(exp), ['colorIdx', 'type', 'x', 'y', 'z']);
  e2.finish();
  const comp = e2.drainEvents().find((x) => x.type === 'complete');
  assert.deepEqual(keysOf(comp), ['summary', 'type']);

  const e3 = mkEngine(mk('perception', 'cursor', 'orb', {
    count: 3, radius_deg: 2.2, cue_choices: 3, cue_count: 1, lifetime_ms: 300,
    delay_min_ms: 200, delay_max_ms: 200, respawn_ms: 100, min_sep_deg: 8
  }));
  e3.start();
  e3.fireDown();
  assert.deepEqual(keysOf(e3.drainEvents()[0]), ['type']); // early
  e3.fireUp();
  advanceUntil(e3, (x) => x.getLive().targetsAlive > 0 && x.getLive().cueIdx >= 0);
  const cue = e3.getLive().cueIdx;
  let wrong = aliveTargets(e3).find((x) => x.colorIdx !== cue);
  moveCursorTo(e3, wrong.x, wrong.y, wrong.z);
  e3.fireDown();
  const wr = e3.drainEvents().find((x) => x.type === 'wrong');
  assert.deepEqual(keysOf(wr), ['type', 'x', 'y', 'z']);
  e3.fireUp();
  // round_correct keys
  advanceUntil(e3, (x) => x.getLive().targetsAlive > 0 && x.getLive().cueIdx >= 0);
  const cue2 = e3.getLive().cueIdx;
  const match = aliveTargets(e3).find((x) => x.colorIdx === cue2);
  moveCursorTo(e3, match.x, match.y, match.z);
  e3.fireDown();
  const ev3 = e3.drainEvents();
  const rc = ev3.find((x) => x.type === 'round_correct');
  assert.deepEqual(keysOf(rc), ['colorIdx', 'headshot', 'reactionMs', 'targetId', 'type', 'x', 'y', 'z']);
  e3.fireUp();
  // round_missed keys
  advanceUntil(e3, (x) => x.getLive().targetsAlive > 0 && x.getLive().cueIdx >= 0);
  advanceUntil(e3, (x) => x.getLive().targetsAlive === 0);
  const rm = e3.drainEvents().find((x) => x.type === 'round_missed');
  assert.deepEqual(keysOf(rm), ['type']);

  const e4 = mkEngine(mk('static', 'cursor', 'orb', { count: 1, radius_deg: 4 }), { durationMs: 1000 });
  e4.start();
  adv(e4, 1000);
  const seg = e4.drainEvents().find((x) => x.type === 'segment');
  assert.deepEqual(keysOf(seg), ['fire_ms', 'hits', 'index', 'kills', 'on_target_ms', 'score', 'shots', 'type']);
});

// ---------------------------------------------------------------------------
// 15. Microbenchmark of engine.advance
// ---------------------------------------------------------------------------

test('Microbenchmark: engine.advance step cost (240 Hz) remains far below budget', () => {
  const results = [];

  function bench(name, scenario, prepare) {
    const e = VX_createEngine({
      scenario, seed: 99, mode: 'bench', durationMs: 0, sensitivity: SENS, aspect: 16 / 9
    });
    e.start();
    if (prepare) prepare(e);
    const N = 5000;
    const samples = new Float64Array(N);
    let accum = 0;
    for (let i = 0; i < N; i++) {
      if (prepare) prepare(e, i);
      const t0 = performance.now();
      e.advance(VX_STEP_MS);
      const dt = performance.now() - t0;
      samples[i] = dt;
      accum += dt;
      if (i % 500 === 0) e.drainEvents();
    }
    const sorted = Array.from(samples).sort((a, b) => a - b);
    const avg = accum / N;
    const p50 = sorted[Math.floor(N * 0.5)];
    const p99 = sorted[Math.floor(N * 0.99)];
    const max = sorted[N - 1];
    results.push({ name, avgMs: avg, p50Ms: p50, p99Ms: p99, maxMs: max });
    assert.ok(avg < 0.5, `${name} avg ${avg} ms per step`);
  }

  // Worst-ish tracking step: target motion + firing + raycast + tick every step + look aim.
  bench('track_reactive (aim+fire)', mk('track_reactive', 'look', 'orb', {
    radius_deg: 2.2, speed_deg_s: 35, turn_ms: 150, turn_jitter_ms: 200,
    region_half_width_deg: 40, region_half_height_deg: 30, distance: 20,
    track_hp_ms: 300, respawn_ms: 0
  }), (e, i) => {
    if (i === 0) e.fireDown();
    const t = aliveTargets(e)[0];
    if (t) lookAtWorld(e, t.x, t.y, t.z);
  });

  // Max-target click step (6 targets, switch bounce motion).
  bench('switch count=6 moving', mk('switch', 'look', 'orb', {
    count: 6, radius_deg: 2.2, speed_deg_s: 35, region_half_width_deg: 40,
    region_half_height_deg: 30, distance: 20, respawn_ms: 0, spawn_cone_deg: 180
  }), null);

  // Cursor static step (no motion).
  bench('static count=6', mk('static', 'cursor', 'orb', {
    count: 6, radius_deg: 2.2, distance: 20, respawn_ms: 0
  }), null);

  for (const r of results) {
    console.log(`[bench] ${r.name}: avg=${r.avgMs.toFixed(4)}ms p50=${r.p50Ms.toFixed(4)}ms p99=${r.p99Ms.toFixed(4)}ms max=${r.maxMs.toFixed(4)}ms`);
  }
  const worst = Math.max(...results.map((r) => r.avgMs));
  console.log(`[bench] worst avg ${worst.toFixed(4)} ms/step; 240 Hz budget = ${VX_STEP_MS.toFixed(4)} ms`);
  assert.ok(worst < VX_STEP_MS, 'engine step must beat the 240 Hz frame budget');
});
