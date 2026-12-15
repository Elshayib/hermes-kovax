// Deterministic simulated KovaX player used by tests/js/scenarios.test.mjs.
// Competent but imperfect: finite aim speed, per-target reaction delay, aim
// jitter, occasional planned miss, simple strafing. No host APIs, no
// Math.random/Date — only the engine API (getView/getTargets/getLive/mouseDelta/
// fireDown/fireUp/keyDown/keyUp/advance) so runs are fully reproducible.

import { VX_STEP_MS, VX_createEngine } from '../../../src/desktop/core.js';

export const PLAYER_DEFAULT_SENS = { cm360: 30, dpi: 800, xMult: 1, yMult: 1, fovRef: 103 };

export function mulberry32(a) {
  let s = a >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEG = Math.PI / 180;

function wrapRad(a) {
  a = a % (2 * Math.PI);
  if (a > Math.PI) a -= 2 * Math.PI;
  if (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

function wrapDeg(a) {
  a = a % 360;
  if (a > 180) a -= 360;
  if (a < -180) a += 360;
  return a;
}

function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

function targetDir(v, t) {
  const dx = t.x - v.x, dy = t.y - v.y, dz = t.z - v.z;
  const len = Math.hypot(dx, dy, dz) || 1e-9;
  return {
    yaw: Math.atan2(dx, dz),
    pitch: Math.asin(clamp(dy / len, -1, 1)),
    ax: dx / len, ay: dy / len, az: dz / len
  };
}

function angErrorDeg(v, t) {
  const d = targetDir(v, t);
  let dot = v.aimX * d.ax + v.aimY * d.ay + v.aimZ * d.az;
  dot = clamp(dot, -1, 1);
  return Math.acos(dot) / DEG;
}

/**
 * Run one scenario with the simulated player.
 * Returns {engine, summary, events, stats}.
 */
export function runScenario(scenario, opts = {}) {
  const seed = opts.seed === undefined ? 20261215 : opts.seed;
  const playerSeed = opts.playerSeed === undefined ? 0x4b56a8 : opts.playerSeed;
  const durationMs = opts.durationMs === undefined ? 60000 : opts.durationMs;
  const mode = opts.mode || 'test';
  const sens = opts.sensitivity || PLAYER_DEFAULT_SENS;
  const rng = mulberry32(playerSeed);
  const e = VX_createEngine({ scenario, seed, mode, durationMs, sensitivity: sens, aspect: 16 / 9 });
  e.start();

  const kind = scenario.kind;
  const camera = scenario.camera;
  const params = scenario.params || {};
  const isTrack = kind === 'track_smooth' || kind === 'track_reactive' || kind === 'strafe_track';
  const isRounds = kind === 'reflex' || kind === 'perception';
  const isDummy = scenario.shape === 'dummy';
  const radiusDeg = params.radius_deg || 2.2;
  const strafing = camera === 'look' && (params.player_strafe || kind === 'strafe_track');

  const rpc = (2 * Math.PI) / ((sens.cm360 / 2.54) * sens.dpi);
  const aimSpeedDeg = isTrack ? 130 : camera === 'cursor' ? 420 : 300; // deg/s (mouse travel)
  const jitterDeg = isTrack ? 0.25 : 0.14;
  const tremorDeg = isTrack ? 0 : isRounds ? radiusDeg * 0.65 : radiusDeg * 0.65;
  const trackAlpha = 0.055; // per-step smoothing toward target (creates lag)

  // aim jitter: slow deterministic wobble plus tiny per-step noise
  let jitterYaw = 0, jitterPitch = 0;
  let needJitterReset = true;

  // engagement bookkeeping
  let engageKey = '';
  let engageAtMs = Infinity;
  let nextShotAtMs = Infinity;
  let plannedMiss = false;
  let roundFired = false;
  let fireHeld = false;
  let lockedId = -1;
  let lockedSpawnAt = -1;
  let lockedColor = -2;

  // strafe
  let strafeDir = rng() < 0.5 ? -1 : 1;
  let strafeNextAt = 500 + rng() * 500;
  let strafeKey = null;

  const stats = {
    steps: 0, maxTargets: 0, events: 0, minX: Infinity, maxX: -Infinity,
    spawnCount: 0, lastAliveIds: new Set(), skipped: false
  };
  const eventsLog = [];

  let guard = 0;
  const maxSteps = Math.ceil(((durationMs > 0 ? durationMs : opts.maxEndlessMs || 30000) + 5000) / VX_STEP_MS);

  while (e.getLive().phase === 'running' && guard++ < maxSteps) {
    const live = e.getLive();
    const v = e.getView();
    const now = live.elapsedMs;
    const dtSec = VX_STEP_MS / 1000;
    stats.steps++;

    // target/sanity tracking (on pooled target objects; read only)
    const targets = e.getTargets();
    if (targets.length > stats.maxTargets) stats.maxTargets = targets.length;
    for (const t of targets) {
      if (!t.alive) continue;
      if (!Number.isFinite(t.x) || !Number.isFinite(t.y) || !Number.isFinite(t.z)) {
        stats.nonFiniteTarget = true;
      }
      if (!stats.lastAliveIds.has(t.id)) stats.lastAliveIds.add(t.id);
    }

    // pick target (with "sticky" target lock: keep engaging the current target
    // until it dies/expires; only then acquire the nearest/valid one anew)
    let t = null;
    for (const c of targets) {
      if (!c.alive) continue;
      if (c.id === lockedId && c.spawnAt === lockedSpawnAt &&
          (!isRounds || kind !== 'perception' || c.colorIdx === live.cueIdx)) {
        t = c; break;
      }
    }
    if (!t) {
      if (isRounds) {
        if (live.targetsAlive > 0 && (kind !== 'perception' || live.cueIdx >= 0)) {
          if (kind === 'perception') {
            for (const c of targets) {
              if (c.alive && c.colorIdx === live.cueIdx) { t = c; break; }
            }
          } else {
            for (const c of targets) if (c.alive) { t = c; break; }
          }
        }
      } else if (kind === 'popcorn') {
        // freshest target: it has the most lifetime left
        let newest = -Infinity;
        for (const c of targets) {
          if (!c.alive) continue;
          if (c.spawnAt > newest) { newest = c.spawnAt; t = c; }
        }
      } else {
        // nearest alive target by angular distance to current aim
        let best = Infinity;
        for (const c of targets) {
          if (!c.alive) continue;
          const d = angErrorDeg(v, c);
          if (d < best) { best = d; t = c; }
        }
      }
      if (t) {
        lockedId = t.id; lockedSpawnAt = t.spawnAt; lockedColor = t.colorIdx;
      } else {
        lockedId = -1; lockedSpawnAt = -1; lockedColor = -2;
      }
    }

    const key = t ? `${t.id}:${t.spawnAt}` : '';
    if (key !== engageKey) {
      engageKey = key;
      engageAtMs = Infinity;
      nextShotAtMs = Infinity;
      roundFired = false;
      plannedMiss = false;
      needJitterReset = true;
      if (t) {
        stats.spawnCount++;
        if (isRounds) {
          // reaction to appearance + simple colour identification penalty
          const base = kind === 'perception' ? 280 + rng() * 160 : 225 + rng() * 140;
          engageAtMs = now + base;
          nextShotAtMs = engageAtMs;
          plannedMiss = false;
        } else {
          engageAtMs = now + (kind === 'popcorn' ? (params.lifetime_ms || 1200) * 0.25 + 50 +
            Math.max(0, 2.2 - radiusDeg) * 90 + rng() * 180 :
            (kind === 'static' ? 760 + rng() * 320 : 700 + rng() * 320)); // acquire/transfer time
          nextShotAtMs = engageAtMs;
          plannedMiss = rng() < 0.05;
        }
      }
    }

    // strafing (A/D)
    if (strafing) {
      if (now >= strafeNextAt) {
        strafeNextAt = now + 500 + rng() * 700;
        if (rng() < 0.35) strafeDir = 0; // brief pause
        else strafeDir = rng() < 0.5 ? -1 : 1;
        if (strafeKey === 'KeyA') e.keyUp('KeyA');
        if (strafeKey === 'KeyD') e.keyUp('KeyD');
        strafeKey = strafeDir < 0 ? 'KeyA' : strafeDir > 0 ? 'KeyD' : null;
        if (strafeKey) e.keyDown(strafeKey);
      }
    }

    if (t) {
      // tracking: hold fire the whole time a target exists
      if (isTrack) {
        if (!fireHeld) { e.fireDown(); fireHeld = true; }
      }

      const ready = now >= engageAtMs;
      let moving = ready || (isTrack);
      // aim jitter update
      if (needJitterReset) {
        jitterYaw = (rng() - 0.5) * 2 * jitterDeg;
        jitterPitch = (rng() - 0.5) * 2 * jitterDeg;
        needJitterReset = false;
      }
      jitterYaw = clamp(jitterYaw + (rng() - 0.5) * 0.10, -jitterDeg * 1.6, jitterDeg * 1.6);
      jitterPitch = clamp(jitterPitch + (rng() - 0.5) * 0.10, -jitterDeg * 1.6, jitterDeg * 1.6);

      if (moving) {
        const d = targetDir(v, t);
        // aim point: head for dummy (slightly above anchor), centre otherwise
        let desYaw = d.yaw + jitterYaw * DEG;
        let desPitch = d.pitch + jitterPitch * DEG;
        let dyaw = wrapRad(desYaw - v.aimYaw);
        let dpitch = desPitch - v.aimPitch;
        const maxStep = aimSpeedDeg * DEG * dtSec;
        if (isTrack) {
          // first-order lag follower: tracks smoothly but not perfectly
          dyaw *= trackAlpha;
          dpitch *= trackAlpha;
        }
        dyaw = clamp(dyaw, -maxStep, maxStep);
        dpitch = clamp(dpitch, -maxStep, maxStep);
        if (camera === 'look') {
          e.mouseDelta(dyaw / (rpc * sens.xMult), dpitch / (rpc * sens.yMult));
        } else {
          // cursor NDC movement: dAngle / tanHalf
          const dx = (dyaw / v.tanHalfH) / (rpc * sens.xMult);
          const dy = (dpitch / v.tanHalfV) / (rpc * sens.yMult);
          e.mouseDelta(dx, dy);
        }
      }

      // firing logic for non-tracking
      if (!isTrack && now >= nextShotAtMs) {
        const v2 = e.getView();
        const err = angErrorDeg(v2, t);
        const hitR = (isDummy ? 0.56 : 1) * radiusDeg * (isRounds ? 0.45 : 0.42);
        let shouldFire = false;
        if (isRounds) {
          if (!roundFired) {
            if (plannedMiss) shouldFire = true; // guesses early -> likely wrong
            else if (err <= hitR) shouldFire = true;
          }
        } else {
          if (plannedMiss) {
            // premature click: only in the first ~35 ms after reaction, while
            // the crosshair is still travelling (usually a miss)
            if (now <= engageAtMs + 35) shouldFire = true;
            else if (err <= hitR) shouldFire = true;
          } else if (err <= hitR) {
            shouldFire = true;
          }
        }
        if (shouldFire) {
          // hand tremor: a per-shot angular wobble applied just before firing;
          // large enough (relative to tiny targets) to cause misses and lower
          // precision on micro/precision scenarios.
          const ty = (rng() + rng() - 1) * tremorDeg;
          const tp = (rng() + rng() - 1) * tremorDeg;
          const tv = e.getView();
          if (camera === 'look') {
            e.mouseDelta((ty * DEG) / (rpc * sens.xMult), (tp * DEG) / (rpc * sens.yMult));
          } else {
            e.mouseDelta(
              ((ty * DEG) / tv.tanHalfH) / (rpc * sens.xMult),
              ((tp * DEG) / tv.tanHalfV) / (rpc * sens.yMult)
            );
          }
          e.fireDown();
          e.fireUp();
          if (isRounds) {
            roundFired = true;
          } else {
            // next shot (dummy body hits may need another, otherwise a new
            // spawn resets the reaction timer)
            nextShotAtMs = now + 70 + rng() * 60;
            plannedMiss = rng() < 0.04;
            needJitterReset = true;
          }
        }
      }
    } else {
      if (fireHeld && isTrack) { /* keep holding through respawn gaps */ }
    }

    // drain events (engine allocates a fresh array at drain)
    const evs = e.drainEvents();
    if (evs.length) {
      stats.events += evs.length;
      if (opts.keepEvents) {
        for (const ev of evs) eventsLog.push(Object.assign({}, ev, { _t: now }));
      }
    }

    e.advance(VX_STEP_MS);

    if (opts.finishAtMs !== undefined && e.getLive().phase === 'running' && e.getLive().elapsedMs >= opts.finishAtMs) {
      e.finish();
      break;
    }
  }

  const summary = e.getSummary();
  return { engine: e, summary, events: eventsLog, stats };
}
