// KovaX core engine — pure deterministic simulation.
// No imports or host APIs; seeded PRNG only (deterministic given seed + inputs).
// Top-level names are VX_-prefixed (the build strips the `export ` prefix from core.js).
// See docs/CONTRACTS.md §3 and docs/ENGINE.md for API/behaviour notes.

export const VX_STEP_MS = 1000 / 240;

const VX_DEG2RAD = Math.PI / 180;
const VX_RAD2DEG = 180 / Math.PI;
const VX_TWO_PI = Math.PI * 2;
const VX_TARGET_POOL_SIZE = 64;
const VX_GRID_X0 = -0.72, VX_GRID_X1 = -0.24, VX_GRID_X2 = 0.24, VX_GRID_X3 = 0.72;
const VX_GRID_Y0 = -0.62, VX_GRID_Y1 = 0, VX_GRID_Y2 = 0.62;
// Cursor-plane bounds for the kinds that gained a cursor camera (flick/switch/track*):
// spawns stay inside x +/-0.9, y +/-0.8; motion is clamped to x +/-0.94, y +/-0.84.
const VX_CURSOR_SPAWN_X = 0.9;
const VX_CURSOR_SPAWN_Y = 0.8;
const VX_CURSOR_MAX_X = 0.94;
const VX_CURSOR_MAX_Y = 0.84;
const VX_EVENT_KEYS = [
  'targetId', 'x', 'y', 'z', 'precision', 'headshot', 'kill', 'colorIdx',
  'ttkMs', 'reactionMs', 'scoreGain', 'index', 'score', 'hits', 'shots',
  'kills', 'on_target_ms', 'fire_ms', 'summary'
];

const VX_PARAM_DEFAULTS = {
  count: 3, pattern: 'random', radius_deg: 2.2, lifetime_ms: 0, shrink: 0,
  speed_deg_s: 0, turn_ms: 700, turn_jitter_ms: 250, respawn_ms: 120,
  spawn_cone_deg: 35, pitch_min_deg: -22, pitch_max_deg: 22,
  region_half_width_deg: 12, region_half_height_deg: 8, distance: 20,
  min_sep_deg: 5, delay_min_ms: 450, delay_max_ms: 950, cue_choices: 3,
  cue_count: 1, track_hp_ms: 0, body_hp: 2, player_strafe: false,
  player_speed: 3.0, lane_half_width: 2.2
};

const VX_SCORING_DEFAULTS = {
  hit: 100, kill: 50, precision_max: 60, combo_step: 2, combo_cap: 20,
  miss: -25, expire: 0, wrong: -100, early: -50, speed_par_ms: 0,
  speed_bonus_max: 0, track_tick: 40, track_precision_max: 20, headshot_bonus: 50
};

const VX_SENS_DEFAULTS = { cm360: 30, dpi: 800, xMult: 1, yMult: 1, fovRef: 103 };

function VX_clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function VX_isNum(v) { return typeof v === 'number' && isFinite(v); }
function VX_num(v, d) { return VX_isNum(v) ? v : d; }
function VX_clampNum(v, d, lo, hi) { return VX_isNum(v) ? VX_clamp(v, lo, hi) : d; }
function VX_wrapDeg(d) {
  d = d % 360;
  if (d > 180) d -= 360; else if (d < -180) d += 360;
  return d;
}

// Deterministic Mulberry32 PRNG (state lives only in the returned closure).
function VX_mulberry32(seed) {
  let a = seed >>> 0;
  return function VX_rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function VX_normSens(src, base) {
  const s = src || {};
  const b = base || VX_SENS_DEFAULTS;
  return {
    cm360: VX_clampNum(s.cm360, b.cm360, 5, 100),
    dpi: VX_clampNum(s.dpi, b.dpi, 100, 32000),
    xMult: VX_clampNum(s.xMult !== undefined ? s.xMult : s.x_mult, b.xMult, 0.25, 2),
    yMult: VX_clampNum(s.yMult !== undefined ? s.yMult : s.y_mult, b.yMult, 0.25, 2),
    fovRef: VX_clampNum(s.fovRef !== undefined ? s.fovRef : s.fov_ref, b.fovRef, 70, 130)
  };
}

function VX_updateLens(e) {
  const tanHalfHRef = Math.tan((e.sens.fovRef * 0.5) * VX_DEG2RAD);
  e.tanHalfV = tanHalfHRef / (16 / 9);
  e.tanHalfH = e.tanHalfV * e.aspect;
  const counts360 = (e.sens.cm360 / 2.54) * e.sens.dpi;
  e.radPerCount = VX_TWO_PI / Math.max(1e-9, counts360);
}

function VX_mergeParams(scenario) {
  const src = (scenario && scenario.params) || {};
  const d = VX_PARAM_DEFAULTS;
  const out = {
    count: Math.round(VX_clampNum(src.count, d.count, 1, 6)),
    pattern: typeof src.pattern === 'string' ? src.pattern : d.pattern,
    radius_deg: VX_clampNum(src.radius_deg, d.radius_deg, 0.4, 6.0),
    lifetime_ms: Math.round(VX_clampNum(src.lifetime_ms, d.lifetime_ms, 0, 10000)),
    shrink: VX_clampNum(src.shrink, d.shrink, 0, 0.8),
    speed_deg_s: VX_clampNum(src.speed_deg_s, d.speed_deg_s, 0, 35),
    turn_ms: Math.round(VX_clampNum(src.turn_ms, d.turn_ms, 150, 2000)),
    turn_jitter_ms: Math.round(VX_clampNum(src.turn_jitter_ms, d.turn_jitter_ms, 0, 800)),
    respawn_ms: Math.round(VX_clampNum(src.respawn_ms, d.respawn_ms, 0, 1000)),
    spawn_cone_deg: VX_clampNum(src.spawn_cone_deg, d.spawn_cone_deg, 5, 180),
    pitch_min_deg: VX_clampNum(src.pitch_min_deg, d.pitch_min_deg, -75, 0),
    pitch_max_deg: VX_clampNum(src.pitch_max_deg, d.pitch_max_deg, 0, 75),
    region_half_width_deg: VX_clampNum(src.region_half_width_deg, d.region_half_width_deg, 2, 40),
    region_half_height_deg: VX_clampNum(src.region_half_height_deg, d.region_half_height_deg, 2, 30),
    distance: VX_clampNum(src.distance, d.distance, 5, 80),
    min_sep_deg: VX_clampNum(src.min_sep_deg, d.min_sep_deg, 0, 40),
    delay_min_ms: Math.round(VX_clampNum(src.delay_min_ms, d.delay_min_ms, 150, 3000)),
    delay_max_ms: Math.round(VX_clampNum(src.delay_max_ms, d.delay_max_ms, 150, 4000)),
    cue_choices: Math.round(VX_clampNum(src.cue_choices, d.cue_choices, 2, 5)),
    cue_count: Math.round(VX_clampNum(src.cue_count, d.cue_count, 1, 2)),
    track_hp_ms: Math.round(VX_clampNum(src.track_hp_ms, d.track_hp_ms, 0, 10000)),
    body_hp: Math.round(VX_clampNum(src.body_hp, d.body_hp, 1, 5)),
    player_strafe: typeof src.player_strafe === 'boolean' ? src.player_strafe : d.player_strafe,
    player_speed: VX_clampNum(src.player_speed, d.player_speed, 0.5, 8),
    lane_half_width: VX_clampNum(src.lane_half_width, d.lane_half_width, 0.5, 5)
  };
  if (out.delay_max_ms <= out.delay_min_ms) out.delay_max_ms = out.delay_min_ms + 1;
  return out;
}

function VX_mergeScoring(scenario) {
  const src = (scenario && scenario.scoring) || {};
  const d = VX_SCORING_DEFAULTS;
  const out = {};
  for (const k in d) out[k] = VX_num(src[k], d[k]);
  return out;
}

function VX_defaultCamera(kind) {
  if (kind === 'flick' || kind === 'switch' || kind === 'track_smooth' ||
      kind === 'track_reactive' || kind === 'strafe_track') return 'look';
  return 'cursor';
}

function VX_makeTarget() {
  return {
    id: 0, alive: false, x: 0, y: 0, z: 0, r: 0, shape: 0, colorIdx: 0,
    hp: 1, maxHp: 1, flash: 0, spawnAt: 0,
    baseRadiusDeg: 0, radiusDeg: 2.2, dist: 20, yawDeg: 0, pitchDeg: 0,
    cx: 0, cy: 0, bx: 12, by: 8, vx: 0, vy: 0, spd: 0, w: 0, phase: 0,
    motionMode: 0, turnAt: 0, hpAccum: 0, pending: false, respawnAt: 0,
    inRound: false, shrink: 0, lifeMs: 0
  };
}

function VX_clearTarget(t) {
  t.id = 0; t.alive = false; t.x = 0; t.y = 0; t.z = 0; t.r = 0;
  t.shape = 0; t.colorIdx = 0; t.hp = 1; t.maxHp = 1; t.flash = 0; t.spawnAt = 0;
  t.baseRadiusDeg = 0; t.radiusDeg = 2.2; t.dist = 20; t.yawDeg = 0; t.pitchDeg = 0;
  t.cx = 0; t.cy = 0; t.bx = 12; t.by = 8; t.vx = 0; t.vy = 0; t.spd = 0;
  t.w = 0; t.phase = 0; t.motionMode = 0; t.turnAt = 0; t.hpAccum = 0;
  t.pending = false; t.respawnAt = 0; t.inRound = false; t.shrink = 0; t.lifeMs = 0;
}

function VX_randInt(e, n) {
  if (n <= 1) return 0;
  return Math.min(n - 1, Math.floor(e.rng() * n));
}

// ---------------------------------------------------------------------------
// Exported pure math helpers
// ---------------------------------------------------------------------------

export function VX_project(view, wx, wy, wz, out) {
  const yaw = view.yaw, pitch = view.pitch;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const fx = sy * cp, fy = sp, fz = cy * cp;
  const rx = cy, ry = 0, rz = -sy;
  const ux = -sp * sy, uy = cp, uz = -sp * cy;
  const dx = wx - view.x, dy = wy - view.y, dz = wz - view.z;
  const zv = dx * fx + dy * fy + dz * fz;
  const xv = dx * rx + dy * ry + dz * rz;
  const yv = dx * ux + dy * uy + dz * uz;
  const tH = (view.tanHalfH > 0 ? view.tanHalfH : 1e-6);
  const tV = (view.tanHalfV > 0 ? view.tanHalfV : 1e-6);
  let safeZ = zv;
  if (safeZ > -1e-4 && safeZ < 1e-4) safeZ = (zv >= 0 ? 1e-4 : -1e-4);
  out.x = xv / (safeZ * tH);
  out.y = yv / (safeZ * tV);
  out.z = zv;
  out.visible = zv > 0.05;
  return out;
}

export function VX_aimPoint(view, dist, out) {
  out.x = view.x + view.aimX * dist;
  out.y = view.y + view.aimY * dist;
  out.z = view.z + view.aimZ * dist;
  return out;
}

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

function VX_setLookWorld(t) {
  const yaw = t.yawDeg * VX_DEG2RAD, pitch = t.pitchDeg * VX_DEG2RAD;
  const cp = Math.cos(pitch);
  t.x = Math.sin(yaw) * cp * t.dist;
  t.y = Math.sin(pitch) * t.dist;
  t.z = Math.cos(yaw) * cp * t.dist;
}

function VX_setCursorWorld(e, t, nx, ny) {
  t.x = nx * e.tanHalfH * t.dist;
  t.y = ny * e.tanHalfV * t.dist;
  t.z = t.dist;
}

// Angular separation (degrees) between two cursor-plane directions (NDC, +y up).
function VX_ndcSepDeg(e, nx1, ny1, nx2, ny2) {
  const x1 = nx1 * e.tanHalfH, y1 = ny1 * e.tanHalfV;
  const x2 = nx2 * e.tanHalfH, y2 = ny2 * e.tanHalfV;
  const l1 = Math.sqrt(x1 * x1 + y1 * y1 + 1);
  const l2 = Math.sqrt(x2 * x2 + y2 * y2 + 1);
  let dot = (x1 * x2 + y1 * y2 + 1) / (l1 * l2);
  if (dot > 1) dot = 1; else if (dot < -1) dot = -1;
  return Math.acos(dot) * VX_RAD2DEG;
}

function VX_angularSep(yaw1Deg, pitch1Deg, yaw2Deg, pitch2Deg) {
  const y1 = yaw1Deg * VX_DEG2RAD, p1 = pitch1Deg * VX_DEG2RAD;
  const y2 = yaw2Deg * VX_DEG2RAD, p2 = pitch2Deg * VX_DEG2RAD;
  const c1 = Math.cos(p1), c2 = Math.cos(p2);
  const x1 = Math.sin(y1) * c1, z1 = Math.cos(y1) * c1, v1 = Math.sin(p1);
  const x2 = Math.sin(y2) * c2, z2 = Math.cos(y2) * c2, v2 = Math.sin(p2);
  let dot = x1 * x2 + v1 * v2 + z1 * z2;
  if (dot > 1) dot = 1; else if (dot < -1) dot = -1;
  return Math.acos(dot) * VX_RAD2DEG;
}

function VX_raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, R) {
  const ocx = ox - cx, ocy = oy - cy, ocz = oz - cz;
  const b = ocx * dx + ocy * dy + ocz * dz;
  const c = ocx * ocx + ocy * ocy + ocz * ocz - R * R;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const s = Math.sqrt(disc);
  let t = -b - s;
  if (t > 0) return t;
  t = -b + s;
  return t > 0 ? t : -1;
}

function VX_zoneAngleDeg(e, cx, cy, cz) {
  const vx = cx - e.playerX, vy = cy, vz = cz;
  const len = Math.sqrt(vx * vx + vy * vy + vz * vz);
  if (len < 1e-9) return 0;
  let dot = (vx * e.aimX + vy * e.aimY + vz * e.aimZ) / len;
  if (dot > 1) dot = 1; else if (dot < -1) dot = -1;
  return Math.acos(dot) * VX_RAD2DEG;
}

function VX_precisionAt(e, cx, cy, cz, radDeg) {
  const ang = VX_zoneAngleDeg(e, cx, cy, cz);
  if (!(radDeg > 1e-6)) return 0;
  return VX_clamp(1 - ang / radDeg, 0, 1);
}

// ---------------------------------------------------------------------------
// Aim update (mouse applied immediately)
// ---------------------------------------------------------------------------

function VX_updateAim(e) {
  if (e.camera === 'look') {
    e.aimYaw = e.yaw;
    e.aimPitch = e.pitch;
    const cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
    const cp = Math.cos(e.pitch), sp = Math.sin(e.pitch);
    e.aimX = sy * cp;
    e.aimY = sp;
    e.aimZ = cy * cp;
  } else {
    let ax = e.crossX * e.tanHalfH;
    let ay = e.crossY * e.tanHalfV;
    let az = 1;
    const len = Math.sqrt(ax * ax + ay * ay + az * az);
    ax /= len; ay /= len; az /= len;
    e.aimX = ax; e.aimY = ay; e.aimZ = az;
    e.aimYaw = Math.atan2(ax, az);
    e.aimPitch = Math.asin(VX_clamp(ay, -1, 1));
  }
}

// ---------------------------------------------------------------------------
// Spawn helpers
// ---------------------------------------------------------------------------

function VX_acquireSlot(e) {
  const arr = e.targets;
  for (let i = 0; i < arr.length; i++) {
    const t = arr[i];
    if (!t.alive && !t.pending) return t;
  }
  if (arr.length < VX_TARGET_POOL_SIZE) {
    const t = e.targetPool[arr.length];
    arr.push(t);
    return t;
  }
  for (let i = 0; i < arr.length; i++) {
    if (!arr[i].alive) return arr[i];
  }
  return arr[0];
}

function VX_beginTarget(e, t) {
  VX_clearTarget(t);
  t.id = e.nextTargetId++;
  t.alive = true;
  e.targetsAlive++;
  t.spawnAt = e.elapsedMs;
  t.shape = e.shape;
  t.maxHp = e.shape === 2 ? e.bodyHp : 1;
  t.hp = t.maxHp;
  t.radiusDeg = e.params.radius_deg;
  t.baseRadiusDeg = t.radiusDeg;
  t.dist = e.params.distance;
  t.shrink = e.kind === 'popcorn' ? e.params.shrink : 0;
  t.lifeMs = e.kind === 'popcorn' ? e.params.lifetime_ms : 0;
  t.colorIdx = VX_randInt(e, 4);
  t.r = t.dist * Math.tan(t.radiusDeg * VX_DEG2RAD);
}

function VX_deactivate(e, t) {
  if (t.alive) {
    t.alive = false;
    e.targetsAlive--;
    if (e.targetsAlive < 0) e.targetsAlive = 0;
  }
  t.inRound = false;
}

function VX_cursorPointClear(e, nx, ny, minSepDeg) {
  if (!(minSepDeg > 0)) return true;
  let dx = nx * e.tanHalfH, dy = ny * e.tanHalfV, dz = 1;
  const dl = Math.sqrt(dx * dx + dy * dy + dz * dz);
  dx /= dl; dy /= dl; dz /= dl;
  const arr = e.targets;
  for (let i = 0; i < arr.length; i++) {
    const t = arr[i];
    if (!t.alive) continue;
    const tl = Math.sqrt(t.x * t.x + t.y * t.y + t.z * t.z);
    if (tl < 1e-9) continue;
    let dot = (dx * t.x + dy * t.y + dz * t.z) / tl;
    if (dot > 1) dot = 1; else if (dot < -1) dot = -1;
    if (Math.acos(dot) * VX_RAD2DEG < minSepDeg) return false;
  }
  return true;
}

function VX_pickCursorPoint(e, mode, minSepDeg) {
  let nx = 0, ny = 0;
  for (let a = 0; a < 40; a++) {
    if (mode === 1) {
      nx = e.tmpCX + (e.rng() * 2 - 1) * 0.28;
      ny = e.tmpCY + (e.rng() * 2 - 1) * 0.28;
    } else {
      nx = (e.rng() * 2 - 1) * 0.94;
      ny = (e.rng() * 2 - 1) * 0.82;
    }
    nx = VX_clamp(nx, -0.94, 0.94);
    ny = VX_clamp(ny, -0.82, 0.82);
    if (VX_cursorPointClear(e, nx, ny, minSepDeg)) break;
  }
  e.tmpNx = nx; e.tmpNy = ny;
}

function VX_pickCursorGrid(e, minSepDeg) {
  let nx = 0, ny = 0;
  for (let a = 0; a < 40; a++) {
    const cell = VX_randInt(e, 12);
    const col = cell % 4, row = Math.floor(cell / 4) % 3;
    const gx = col === 0 ? VX_GRID_X0 : col === 1 ? VX_GRID_X1 : col === 2 ? VX_GRID_X2 : VX_GRID_X3;
    const gy = row === 0 ? VX_GRID_Y0 : row === 1 ? VX_GRID_Y1 : VX_GRID_Y2;
    nx = VX_clamp(gx + (e.rng() * 2 - 1) * 0.04, -0.94, 0.94);
    ny = VX_clamp(gy + (e.rng() * 2 - 1) * 0.04, -0.82, 0.82);
    if (VX_cursorPointClear(e, nx, ny, minSepDeg)) break;
  }
  e.tmpNx = nx; e.tmpNy = ny;
}

function VX_pickCursorPlane(e, minSepDeg, awayCursor, limX, limY) {
  let nx = 0, ny = 0;
  for (let a = 0; a < 40; a++) {
    nx = (e.rng() * 2 - 1) * limX;
    ny = (e.rng() * 2 - 1) * limY;
    nx = VX_clamp(nx, -limX, limX);
    ny = VX_clamp(ny, -limY, limY);
    if (awayCursor && minSepDeg > 0 && VX_ndcSepDeg(e, nx, ny, e.crossX, e.crossY) < minSepDeg) continue;
    if (VX_cursorPointClear(e, nx, ny, minSepDeg)) break;
  }
  e.tmpNx = nx; e.tmpNy = ny;
}

function VX_shuffleCells(e, order) {
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(e.rng() * (i + 1));
    const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
  }
}

function VX_gridCellNxNy(e, cell, jitter) {
  const col = cell % 4, row = Math.floor(cell / 4) % 3;
  const gx = col === 0 ? VX_GRID_X0 : col === 1 ? VX_GRID_X1 : col === 2 ? VX_GRID_X2 : VX_GRID_X3;
  const gy = row === 0 ? VX_GRID_Y0 : row === 1 ? VX_GRID_Y1 : VX_GRID_Y2;
  e.tmpNx = VX_clamp(gx + (e.rng() * 2 - 1) * jitter, -0.94, 0.94);
  e.tmpNy = VX_clamp(gy + (e.rng() * 2 - 1) * jitter, -0.82, 0.82);
}

function VX_pickLookPos(e, flickMode, radiusDeg, minSepDeg) {
  const p = e.params;
  const coneDeg = p.spawn_cone_deg;
  const coneRad = coneDeg * VX_DEG2RAD;
  const minSepRad = minSepDeg * VX_DEG2RAD;
  const aimYawDeg = e.aimYaw * VX_RAD2DEG;
  const aimPitchDeg = e.aimPitch * VX_RAD2DEG;
  let yawDeg = aimYawDeg, pitchDeg = 0;
  for (let a = 0; a < 30; a++) {
    let spin;
    if (coneDeg >= 180) {
      spin = (e.rng() * 2 - 1) * Math.PI;
    } else if (flickMode) {
      const side = e.rng() < 0.5 ? -1 : 1;
      const lo = Math.min(minSepRad, coneRad);
      spin = side * (lo + (coneRad - lo) * e.rng());
    } else {
      spin = (e.rng() * 2 - 1) * coneRad;
    }
    pitchDeg = p.pitch_min_deg + (p.pitch_max_deg - p.pitch_min_deg) * e.rng();
    pitchDeg = VX_clamp(pitchDeg, -75, 75);
    yawDeg = aimYawDeg + spin * VX_RAD2DEG;
    if (VX_angularSep(yawDeg, pitchDeg, aimYawDeg, aimPitchDeg) < minSepDeg) continue;
    let ok = true;
    const need = Math.max(radiusDeg * 1.6, minSepDeg * 0.5);
    if (need > 0) {
      const arr = e.targets;
      for (let i = 0; i < arr.length; i++) {
        const t = arr[i];
        if (!t.alive) continue;
        if (VX_angularSep(t.yawDeg, t.pitchDeg, yawDeg, pitchDeg) < need) { ok = false; break; }
      }
    }
    if (!ok) continue;
    break;
  }
  e.spawnYaw = yawDeg;
  e.spawnPitch = pitchDeg;
}

function VX_applyClickMotion(e, t) {
  if (e.kind !== 'switch') return;
  const p = e.params;
  if (e.camera === 'cursor') {
    // Cursor-plane switch motion: centre/extents/speed in NDC, bounce path reused in NDC space.
    t.cx = t.yawDeg; t.cy = t.pitchDeg;
    t.bx = Math.min(VX_CURSOR_MAX_X, Math.tan(p.region_half_width_deg * VX_DEG2RAD) / e.tanHalfH);
    t.by = Math.min(VX_CURSOR_MAX_Y, Math.tan(p.region_half_height_deg * VX_DEG2RAD) / e.tanHalfV);
    const spd = Math.tan(p.speed_deg_s * VX_DEG2RAD) / e.tanHalfH;
    t.spd = spd;
    if (p.speed_deg_s > 0) {
      const ang = e.rng() * VX_TWO_PI;
      t.vx = Math.cos(ang) * spd;
      t.vy = Math.sin(ang) * spd;
      t.motionMode = 5;
    }
    return;
  }
  if (e.camera !== 'look') return;
  t.cx = t.yawDeg; t.cy = t.pitchDeg;
  t.bx = p.region_half_width_deg; t.by = p.region_half_height_deg;
  t.spd = p.speed_deg_s;
  if (p.speed_deg_s > 0) {
    const ang = e.rng() * VX_TWO_PI;
    t.vx = Math.cos(ang) * p.speed_deg_s;
    t.vy = Math.sin(ang) * p.speed_deg_s;
    t.motionMode = 5;
  }
}

function VX_spawnClickBatch(e, n) {
  const p = e.params;
  if (e.camera === 'cursor') {
    if (e.kind === 'flick' || e.kind === 'switch') {
      // Newly cursor-capable click kinds: one plane spawn per target, away from the current cursor.
      for (let k = 0; k < n; k++) {
        VX_pickCursorPlane(e, p.min_sep_deg, true, VX_CURSOR_SPAWN_X, VX_CURSOR_SPAWN_Y);
        const nx = e.tmpNx, ny = e.tmpNy;
        const t = VX_acquireSlot(e);
        VX_beginTarget(e, t);
        if (e.kind === 'switch') { t.yawDeg = nx; t.pitchDeg = ny; VX_applyClickMotion(e, t); }
        VX_setCursorWorld(e, t, nx, ny);
      }
    } else if (p.pattern === 'grid') {
      const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      VX_shuffleCells(e, order);
      for (let k = 0; k < n; k++) {
        VX_gridCellNxNy(e, order[k % 12], 0.04);
        const nx = e.tmpNx, ny = e.tmpNy;
        const t = VX_acquireSlot(e);
        VX_beginTarget(e, t);
        VX_setCursorWorld(e, t, nx, ny);
      }
    } else {
      const cluster = p.pattern === 'cluster';
      if (cluster) {
        e.tmpCX = (e.rng() * 2 - 1) * 0.55;
        e.tmpCY = (e.rng() * 2 - 1) * 0.45;
      }
      for (let k = 0; k < n; k++) {
        VX_pickCursorPoint(e, cluster ? 1 : 0, p.min_sep_deg);
        const nx = e.tmpNx, ny = e.tmpNy;
        const t = VX_acquireSlot(e);
        VX_beginTarget(e, t);
        VX_setCursorWorld(e, t, nx, ny);
      }
    }
  } else {
    const flick = e.kind === 'flick';
    for (let k = 0; k < n; k++) {
      VX_pickLookPos(e, flick, p.radius_deg, p.min_sep_deg);
      const yaw = e.spawnYaw, pitch = e.spawnPitch;
      const t = VX_acquireSlot(e);
      VX_beginTarget(e, t);
      t.yawDeg = yaw; t.pitchDeg = pitch;
      VX_applyClickMotion(e, t);
      VX_setLookWorld(t);
    }
  }
}

function VX_respawnClick(e, t) {
  const p = e.params;
  if (e.camera === 'cursor') {
    if (e.kind === 'flick' || e.kind === 'switch') {
      VX_pickCursorPlane(e, p.min_sep_deg, true, VX_CURSOR_SPAWN_X, VX_CURSOR_SPAWN_Y);
    } else if (p.pattern === 'grid') {
      VX_pickCursorGrid(e, p.min_sep_deg);
    } else if (p.pattern === 'cluster') {
      e.tmpCX = (e.rng() * 2 - 1) * 0.55;
      e.tmpCY = (e.rng() * 2 - 1) * 0.45;
      VX_pickCursorPoint(e, 1, p.min_sep_deg);
    } else {
      VX_pickCursorPoint(e, 0, p.min_sep_deg);
    }
    const nx = e.tmpNx, ny = e.tmpNy;
    VX_beginTarget(e, t);
    if (e.kind === 'switch') { t.yawDeg = nx; t.pitchDeg = ny; VX_applyClickMotion(e, t); }
    VX_setCursorWorld(e, t, nx, ny);
  } else {
    VX_pickLookPos(e, e.kind === 'flick', p.radius_deg, p.min_sep_deg);
    const yaw = e.spawnYaw, pitch = e.spawnPitch;
    VX_beginTarget(e, t);
    t.yawDeg = yaw; t.pitchDeg = pitch;
    VX_applyClickMotion(e, t);
    VX_setLookWorld(t);
  }
}

// Cursor-camera tracking spawn/motion: same path shapes as look mode, expressed in NDC.
function VX_spawnTrackingCursor(e, t) {
  VX_beginTarget(e, t);
  t.lifeMs = 0; t.shrink = 0;
  const p = e.params;
  const Ax = Math.min(VX_CURSOR_MAX_X, Math.tan(p.region_half_width_deg * VX_DEG2RAD) / e.tanHalfH);
  const Ay = Math.min(VX_CURSOR_MAX_Y, Math.tan(p.region_half_height_deg * VX_DEG2RAD) / e.tanHalfV);
  const spd = Math.tan(p.speed_deg_s * VX_DEG2RAD) / e.tanHalfH;
  let motionMode;
  if (e.kind === 'track_smooth') {
    motionMode = p.pattern === 'zigzag' ? 2 : (p.pattern === 'bounce' ? 3 : 1);
  } else {
    motionMode = 4;
  }
  const minSep = p.min_sep_deg;
  const rangeX = Math.max(0, VX_CURSOR_MAX_X - Ax);
  const rangeY = Math.max(0, VX_CURSOR_MAX_Y - Ay);
  let cx = 0, cy = 0, phase = 0, ix = 0, iy = 0;
  for (let a = 0; a < 30; a++) {
    cx = (e.rng() * 2 - 1) * rangeX;
    cy = (e.rng() * 2 - 1) * rangeY;
    phase = e.rng() * VX_TWO_PI;
    if (motionMode === 1) {
      ix = cx + Ax * Math.sin(phase);
      iy = cy + Ay * Math.cos(phase);
    } else if (motionMode === 2) {
      ix = cx - Ax;
      iy = cy;
    } else {
      ix = cx; iy = cy;
    }
    ix = VX_clamp(ix, -VX_CURSOR_MAX_X, VX_CURSOR_MAX_X);
    iy = VX_clamp(iy, -VX_CURSOR_MAX_Y, VX_CURSOR_MAX_Y);
    if (VX_ndcSepDeg(e, ix, iy, e.crossX, e.crossY) >= minSep) break;
  }
  t.cx = cx; t.cy = cy; t.phase = phase;
  t.bx = Ax; t.by = Ay; t.spd = spd;
  t.yawDeg = ix; t.pitchDeg = iy;
  t.motionMode = motionMode;
  t.vx = 0; t.vy = 0; t.w = 0; t.turnAt = 0;
  if (motionMode === 1) {
    t.w = spd / Math.max(1e-6, Math.sqrt(Ax * Ax + Ay * Ay));
  } else if (motionMode === 3) {
    const s = spd / Math.SQRT2;
    t.vx = (e.rng() < 0.5 ? -s : s);
    t.vy = (e.rng() < 0.5 ? -s : s);
  } else if (motionMode === 4) {
    const ang = e.rng() * VX_TWO_PI;
    t.vx = Math.cos(ang) * spd;
    t.vy = Math.sin(ang) * spd;
    t.turnAt = e.elapsedMs + Math.max(30, p.turn_ms + (e.rng() * 2 - 1) * p.turn_jitter_ms);
  }
  VX_setCursorWorld(e, t, ix, iy);
}

function VX_spawnTrackingInto(e, t) {
  if (e.camera === 'cursor') { VX_spawnTrackingCursor(e, t); return; }
  VX_beginTarget(e, t);
  t.lifeMs = 0; t.shrink = 0;
  const p = e.params;
  const Ax = p.region_half_width_deg, Ay = p.region_half_height_deg;
  const spd = p.speed_deg_s;
  let motionMode;
  if (e.kind === 'track_smooth') {
    motionMode = p.pattern === 'zigzag' ? 2 : (p.pattern === 'bounce' ? 3 : 1);
  } else {
    motionMode = 4;
  }
  const coneEffDeg = Math.min(p.spawn_cone_deg * 0.35, 10);
  const aimYawDeg = e.aimYaw * VX_RAD2DEG;
  const aimPitchDeg = e.aimPitch * VX_RAD2DEG;
  const minSep = p.min_sep_deg;
  let cx = aimYawDeg, cy = 0, phase = 0, iy = aimYawDeg, ip = 0;
  for (let a = 0; a < 30; a++) {
    const spin = (e.rng() * 2 - 1) * coneEffDeg;
    cx = aimYawDeg + spin;
    cy = VX_clamp(p.pitch_min_deg + (p.pitch_max_deg - p.pitch_min_deg) * e.rng(), -75, 75);
    phase = e.rng() * VX_TWO_PI;
    if (motionMode === 1) {
      iy = cx + Ax * Math.sin(phase);
      ip = cy + Ay * Math.cos(phase);
    } else if (motionMode === 2) {
      iy = cx - Ax;
      ip = cy;
    } else {
      iy = cx; ip = cy;
    }
    ip = VX_clamp(ip, -70, 70);
    if (VX_angularSep(iy, ip, aimYawDeg, aimPitchDeg) >= minSep) break;
  }
  t.cx = cx; t.cy = cy; t.phase = phase;
  t.bx = Ax; t.by = Ay; t.spd = spd;
  t.yawDeg = iy; t.pitchDeg = ip;
  t.motionMode = motionMode;
  t.vx = 0; t.vy = 0; t.w = 0; t.turnAt = 0;
  if (motionMode === 1) {
    t.w = spd / Math.max(1, Math.sqrt(Ax * Ax + Ay * Ay));
  } else if (motionMode === 3) {
    const s = spd / Math.SQRT2;
    t.vx = (e.rng() < 0.5 ? -s : s);
    t.vy = (e.rng() < 0.5 ? -s : s);
  } else if (motionMode === 4) {
    const ang = e.rng() * VX_TWO_PI;
    t.vx = Math.cos(ang) * spd;
    t.vy = Math.sin(ang) * spd;
    t.turnAt = e.elapsedMs + Math.max(30, p.turn_ms + (e.rng() * 2 - 1) * p.turn_jitter_ms);
  }
  VX_setLookWorld(t);
}

// ---------------------------------------------------------------------------
// Reflex / perception round spawning
// ---------------------------------------------------------------------------

function VX_roundDelay(e) {
  const dmin = e.params.delay_min_ms, dmax = e.params.delay_max_ms;
  return dmin + (dmax - dmin) * e.rng();
}

function VX_configureRoundTarget(e, t, cue, isMatch) {
  t.inRound = true;
  t.pending = false;
  if (e.kind === 'perception') {
    if (isMatch) {
      t.colorIdx = cue;
    } else {
      const choices = e.params.cue_choices;
      let c = VX_randInt(e, choices - 1);
      if (c >= cue) c += 1;
      t.colorIdx = c;
    }
  } else {
    t.colorIdx = VX_randInt(e, 4);
  }
}

function VX_spawnRound(e) {
  e.roundState = 2;
  e.roundAppearAt = e.elapsedMs;
  const p = e.params;
  const n = e.kind === 'perception' ? e.count : 1;
  let cue = -1;
  let matchFlags = null;
  if (e.kind === 'perception') {
    cue = VX_randInt(e, p.cue_choices);
    const cueCount = Math.min(n, p.cue_count);
    matchFlags = new Array(n);
    for (let i = 0; i < n; i++) matchFlags[i] = 0;
    const idxs = [];
    for (let i = 0; i < n; i++) idxs.push(i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(e.rng() * (i + 1));
      const tmp = idxs[i]; idxs[i] = idxs[j]; idxs[j] = tmp;
    }
    for (let i = 0; i < cueCount; i++) matchFlags[idxs[i]] = 1;
  }
  e.cueIdx = cue;
  e.currentCue = e.kind === 'perception' ? cue : -1;

  if (e.camera === 'cursor') {
    if (p.pattern === 'grid') {
      const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      VX_shuffleCells(e, order);
      for (let k = 0; k < n; k++) {
        VX_gridCellNxNy(e, order[k % 12], 0.04);
        const nx = e.tmpNx, ny = e.tmpNy;
        const t = VX_acquireSlot(e);
        VX_beginTarget(e, t);
        VX_setCursorWorld(e, t, nx, ny);
        VX_configureRoundTarget(e, t, cue, matchFlags ? matchFlags[k] === 1 : false);
      }
    } else {
      const cluster = p.pattern === 'cluster';
      if (cluster) {
        e.tmpCX = (e.rng() * 2 - 1) * 0.55;
        e.tmpCY = (e.rng() * 2 - 1) * 0.45;
      }
      for (let k = 0; k < n; k++) {
        VX_pickCursorPoint(e, cluster ? 1 : 0, p.min_sep_deg);
        const nx = e.tmpNx, ny = e.tmpNy;
        const t = VX_acquireSlot(e);
        VX_beginTarget(e, t);
        VX_setCursorWorld(e, t, nx, ny);
        VX_configureRoundTarget(e, t, cue, matchFlags ? matchFlags[k] === 1 : false);
      }
    }
  } else {
    for (let k = 0; k < n; k++) {
      VX_pickLookPos(e, false, p.radius_deg, p.min_sep_deg);
      const yaw = e.spawnYaw, pitch = e.spawnPitch;
      const t = VX_acquireSlot(e);
      VX_beginTarget(e, t);
      t.yawDeg = yaw; t.pitchDeg = pitch;
      VX_setLookWorld(t);
      VX_configureRoundTarget(e, t, cue, matchFlags ? matchFlags[k] === 1 : false);
    }
  }
}

function VX_clearRoundTargets(e) {
  const arr = e.targets;
  for (let i = 0; i < arr.length; i++) {
    const t = arr[i];
    if (t.alive && t.inRound) VX_deactivate(e, t);
  }
}

function VX_endRound(e) {
  VX_clearRoundTargets(e);
  e.roundState = 1;
  e.cueIdx = -1;
  e.currentCue = -1;
  e.roundShowAt = e.elapsedMs + e.params.respawn_ms + VX_roundDelay(e);
  e.roundAppearAt = 0;
}

// ---------------------------------------------------------------------------
// Raycast (fills e.hit pooled object)
// ---------------------------------------------------------------------------

function VX_raycast(e) {
  const ox = e.playerX, oy = 0, oz = 0;
  const dx = e.aimX, dy = e.aimY, dz = e.aimZ;
  let bestT = Infinity, bestTgt = null, bestZone = 0;
  let bcx = 0, bcy = 0, bcz = 0, brad = 0;
  const arr = e.targets;
  for (let i = 0; i < arr.length; i++) {
    const t = arr[i];
    if (!t.alive) continue;
    const Rw = t.r;
    if (!(Rw > 0)) continue;
    if (t.shape === 2) {
      const hr = 0.56 * Rw, br = 0.72 * Rw;
      const byC = t.y - 1.18 * Rw;
      const tH = VX_raySphere(ox, oy, oz, dx, dy, dz, t.x, t.y, t.z, hr);
      const tB = VX_raySphere(ox, oy, oz, dx, dy, dz, t.x, byC, t.z, br);
      let zone = 0, tt = 0, ccx = 0, ccy = 0, ccz = 0, rad = 0;
      if (tH > 0 && (tB <= 0 || tH <= tB + 1e-4)) {
        zone = 2; tt = tH; ccx = t.x; ccy = t.y; ccz = t.z; rad = 0.56 * t.radiusDeg;
      } else if (tB > 0) {
        zone = 3; tt = tB; ccx = t.x; ccy = byC; ccz = t.z; rad = 0.72 * t.radiusDeg;
      }
      if (zone !== 0 && tt < bestT) {
        bestT = tt; bestTgt = t; bestZone = zone;
        bcx = ccx; bcy = ccy; bcz = ccz; brad = rad;
      }
    } else {
      const tt = VX_raySphere(ox, oy, oz, dx, dy, dz, t.x, t.y, t.z, Rw);
      if (tt > 0 && tt < bestT) {
        bestT = tt; bestTgt = t; bestZone = 1;
        bcx = t.x; bcy = t.y; bcz = t.z; brad = t.radiusDeg;
      }
    }
  }
  const hit = e.hit;
  hit.target = bestTgt;
  hit.zone = bestZone;
  hit.t = bestZone !== 0 ? bestT : 0;
  hit.cx = bcx; hit.cy = bcy; hit.cz = bcz;
  hit.radiusDeg = brad;
  return bestZone !== 0;
}

// ---------------------------------------------------------------------------
// Events / score helpers
// ---------------------------------------------------------------------------

function VX_emit(e, type) {
  let ev;
  if (e.evPoolIdx < e.evPool.length) ev = e.evPool[e.evPoolIdx++];
  else { ev = {}; e.evPool.push(ev); e.evPoolIdx++; }
  for (let i = 0; i < VX_EVENT_KEYS.length; i++) {
    const k = VX_EVENT_KEYS[i];
    if (ev[k] !== undefined) delete ev[k];
  }
  ev.type = type;
  e.events.push(ev);
  return ev;
}

function VX_addScore(e, delta) {
  if (!VX_isNum(delta)) return;
  const before = e.score;
  let after = before + delta;
  if (after < 0) after = 0;
  e.score = after;
  e.segScore += after - before;
}

function VX_comboMult(e) {
  return 1 + Math.min(e.combo, e.scoring.combo_cap) * e.scoring.combo_step / 100;
}

function VX_pushSegment(e) {
  const idx = e.segIndex++;
  const seg = {
    i: idx, score: e.segScore, hits: e.segHits, shots: e.segShots,
    kills: e.segKills, on_target_ms: e.segOnTargetMs, fire_ms: e.segFireMs
  };
  e.segments.push(seg);
  const ev = VX_emit(e, 'segment');
  ev.index = idx; ev.score = seg.score; ev.hits = seg.hits; ev.shots = seg.shots;
  ev.kills = seg.kills; ev.on_target_ms = seg.on_target_ms; ev.fire_ms = seg.fire_ms;
  e.segScore = 0; e.segHits = 0; e.segShots = 0; e.segKills = 0;
  e.segOnTargetMs = 0; e.segFireMs = 0;
}

function VX_pushSegments(e, finalPartial) {
  while (e.elapsedMs - e.lastSegAt >= 1000 - 1e-6) {
    e.lastSegAt += 1000;
    VX_pushSegment(e);
  }
  if (finalPartial && e.elapsedMs > e.lastSegAt + 1e-6) {
    e.lastSegAt = e.elapsedMs;
    VX_pushSegment(e);
  }
}

// ---------------------------------------------------------------------------
// Click shot resolution (static / flick / popcorn / switch)
// ---------------------------------------------------------------------------

function VX_classifyMiss(e) {
  const ay = e.aimYaw * VX_RAD2DEG, ap = e.aimPitch * VX_RAD2DEG;
  let bestAng = Infinity, bt = null;
  const arr = e.targets;
  for (let i = 0; i < arr.length; i++) {
    const t = arr[i];
    if (!t.alive) continue;
    const vx = t.x - e.playerX, vy = t.y, vz = t.z;
    const len = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (len < 1e-9) continue;
    let dot = (vx * e.aimX + vy * e.aimY + vz * e.aimZ) / len;
    if (dot > 1) dot = 1; else if (dot < -1) dot = -1;
    if (dot <= 0) continue; // ignore behind
    const ang = Math.acos(dot) * VX_RAD2DEG;
    if (ang < bestAng) { bestAng = ang; bt = t; }
  }
  if (!bt) return;
  const vx = bt.x - e.playerX, vy = bt.y, vz = bt.z;
  const len = Math.sqrt(vx * vx + vy * vy + vz * vz);
  const ty = Math.atan2(vx, vz) * VX_RAD2DEG;
  const tp = Math.asin(VX_clamp(vy / len, -1, 1)) * VX_RAD2DEG;
  const eYaw = VX_wrapDeg(ay - ty);
  const ePitch = ap - tp;
  const qYaw = VX_wrapDeg(e.prevShotYaw - ty);
  const qPitch = e.prevShotPitch - tp;
  const mYaw = eYaw - qYaw, mPitch = ePitch - qPitch;
  const mag = Math.sqrt(mYaw * mYaw + mPitch * mPitch);
  if (mag < 0.05) return;
  const ux = mYaw / mag, uy = mPitch / mag;
  const proj = eYaw * ux + ePitch * uy;
  let radiusAng;
  if (bt.shape === 2) {
    const headAng = VX_zoneAngleDeg(e, bt.x, bt.y, bt.z);
    const bodyAng = VX_zoneAngleDeg(e, bt.x, bt.y - 1.18 * bt.r, bt.z);
    radiusAng = (bodyAng < headAng ? 0.72 : 0.56) * bt.radiusDeg;
  } else {
    radiusAng = bt.radiusDeg;
  }
  const err = Math.sqrt(eYaw * eYaw + ePitch * ePitch);
  if (err > radiusAng) {
    if (proj > 0) e.overflicks++;
    else if (proj < 0) e.underflicks++;
  }
}

function VX_fireClick(e) {
  const sc = e.scoring;
  const hit = VX_raycast(e);
  const ayDeg = e.aimYaw * VX_RAD2DEG, apDeg = e.aimPitch * VX_RAD2DEG;

  if (!hit) {
    e.misses++;
    const ev = VX_emit(e, 'miss');
    VX_classifyMiss(e);
    const multUnused = 0; // (no positive award on a miss)
    e.combo = 0;
    VX_addScore(e, sc.miss);
    e.prevShotYaw = ayDeg; e.prevShotPitch = apDeg;
    return;
  }

  const t = e.hit.target;
  const zone = e.hit.zone;
  const precision = VX_precisionAt(e, e.hit.cx, e.hit.cy, e.hit.cz, e.hit.radiusDeg);
  const isDummy = t.shape === 2;
  const headshot = isDummy && zone === 2;
  let kill;
  if (isDummy) {
    if (zone === 2) kill = true;
    else { t.hp -= 1; kill = t.hp <= 0; }
  } else {
    kill = true;
  }

  e.hits++;
  e.segHits++;
  e.precisionSum += precision;
  e.precisionN++;
  t.flash = 1;

  const mult = VX_comboMult(e);
  const hitAward = Math.round((sc.hit + sc.precision_max * precision) * mult);
  VX_addScore(e, hitAward);

  const eh = VX_emit(e, 'hit');
  eh.targetId = t.id; eh.x = t.x; eh.y = t.y; eh.z = t.z;
  eh.precision = precision; eh.headshot = headshot; eh.kill = kill; eh.colorIdx = t.colorIdx;

  if (kill) {
    e.kills++;
    e.segKills++;
    if (headshot) e.headshots++;
    const ttkMs = e.elapsedMs - t.spawnAt;
    let speedBonus = 0;
    if (sc.speed_par_ms > 0) {
      speedBonus = sc.speed_bonus_max * VX_clamp(1 - ttkMs / sc.speed_par_ms, 0, 1);
    }
    const killAward = Math.round((sc.kill + (headshot ? sc.headshot_bonus : 0) + speedBonus) * mult);
    VX_addScore(e, killAward);
    e.ttkSum += ttkMs;
    e.ttkN++;
    e.flickErrSum += VX_zoneAngleDeg(e, e.hit.cx, e.hit.cy, e.hit.cz);
    e.flickErrN++;
    e.combo++;
    if (e.combo > e.maxCombo) e.maxCombo = e.combo;
    const ek = VX_emit(e, 'kill');
    ek.targetId = t.id; ek.x = t.x; ek.y = t.y; ek.z = t.z;
    ek.precision = precision; ek.headshot = headshot; ek.colorIdx = t.colorIdx;
    ek.ttkMs = ttkMs; ek.reactionMs = 0; ek.scoreGain = killAward;
    VX_deactivate(e, t);
    t.pending = true;
    t.respawnAt = e.elapsedMs + e.params.respawn_ms;
  }

  e.prevShotYaw = ayDeg; e.prevShotPitch = apDeg;
}

// ---------------------------------------------------------------------------
// Reflex / perception click resolution
// ---------------------------------------------------------------------------

function VX_fireRound(e) {
  const sc = e.scoring;
  if (e.roundState === 1) {
    e.earlyClicks++;
    const ev = VX_emit(e, 'early');
    e.combo = 0;
    VX_addScore(e, sc.early);
    return;
  }
  if (e.roundState !== 2) return;

  const hit = VX_raycast(e);
  if (!hit) {
    VX_emit(e, 'miss');
    const dist = e.params.distance;
    const wx = e.playerX + e.aimX * dist;
    const wy = e.aimY * dist;
    const wz = e.aimZ * dist;
    const ew = VX_emit(e, 'wrong');
    ew.x = wx; ew.y = wy; ew.z = wz;
    e.wrong++;
    e.misses++;
    e.combo = 0;
    VX_addScore(e, sc.wrong);
    VX_endRound(e);
    return;
  }

  const t = e.hit.target;
  const correct = e.kind === 'reflex' ? true : (t.colorIdx === e.cueIdx);
  if (!correct) {
    const ew = VX_emit(e, 'wrong');
    ew.x = t.x; ew.y = t.y; ew.z = t.z;
    e.wrong++;
    e.misses++;
    e.combo = 0;
    VX_addScore(e, sc.wrong);
    VX_endRound(e);
    return;
  }

  const reactionMs = Math.max(0, e.elapsedMs - e.roundAppearAt);
  const precision = VX_precisionAt(e, e.hit.cx, e.hit.cy, e.hit.cz, e.hit.radiusDeg);
  const mult = VX_comboMult(e);
  const hitAward = Math.round((sc.hit + sc.precision_max * precision) * mult);
  VX_addScore(e, hitAward);

  e.hits++;
  e.kills++;
  e.segHits++;
  e.segKills++;
  e.correct++;
  e.reactionSum += reactionMs;
  e.reactionN++;
  if (e.bestReaction === 0 || reactionMs < e.bestReaction) e.bestReaction = reactionMs;
  t.flash = 1;

  let speedBonus = 0;
  if (sc.speed_par_ms > 0) {
    speedBonus = sc.speed_bonus_max * VX_clamp(1 - reactionMs / sc.speed_par_ms, 0, 1);
  }
  const killAward = Math.round((sc.kill + speedBonus) * mult);
  VX_addScore(e, killAward);
  e.combo++;
  if (e.combo > e.maxCombo) e.maxCombo = e.combo;

  const eh = VX_emit(e, 'hit');
  eh.targetId = t.id; eh.x = t.x; eh.y = t.y; eh.z = t.z;
  eh.precision = precision; eh.headshot = false; eh.kill = true; eh.colorIdx = t.colorIdx;
  const ek = VX_emit(e, 'kill');
  ek.targetId = t.id; ek.x = t.x; ek.y = t.y; ek.z = t.z;
  ek.precision = precision; ek.headshot = false; ek.colorIdx = t.colorIdx;
  ek.ttkMs = reactionMs; ek.reactionMs = reactionMs; ek.scoreGain = killAward;
  const er = VX_emit(e, 'round_correct');
  er.reactionMs = reactionMs; er.targetId = t.id; er.x = t.x; er.y = t.y; er.z = t.z;
  er.colorIdx = t.colorIdx; er.headshot = false;

  VX_endRound(e);
}

// ---------------------------------------------------------------------------
// Tracking helpers
// ---------------------------------------------------------------------------

function VX_bounce1D(v, lo, hi, t, isX) {
  if (lo > hi) { const mid = (lo + hi) * 0.5; lo = mid; hi = mid; }
  if (v < lo) {
    if (isX) t.vx = Math.abs(t.vx); else t.vy = Math.abs(t.vy);
    return lo;
  }
  if (v > hi) {
    if (isX) t.vx = -Math.abs(t.vx); else t.vy = -Math.abs(t.vy);
    return hi;
  }
  return v;
}

function VX_reactiveTurn(e, t) {
  const p = e.params;
  const cur = Math.atan2(t.vy, t.vx);
  let ang = cur + Math.PI;
  for (let k = 0; k < 12; k++) {
    ang = e.rng() * VX_TWO_PI;
    let d = Math.abs(ang - cur) % VX_TWO_PI;
    if (d > Math.PI) d = VX_TWO_PI - d;
    if (d >= 25 * VX_DEG2RAD) break;
  }
  let vx = Math.cos(ang) * t.spd;
  let vy = Math.sin(ang) * t.spd;
  if (t.yawDeg > t.cx + t.bx - 6) vx = -Math.abs(vx);
  else if (t.yawDeg < t.cx - t.bx + 6) vx = Math.abs(vx);
  if (t.pitchDeg > t.cy + t.by - 6) vy = -Math.abs(vy);
  else if (t.pitchDeg < t.cy - t.by + 6) vy = Math.abs(vy);
  const ayDeg = e.aimYaw * VX_RAD2DEG;
  const dyaw = VX_wrapDeg(t.yawDeg - ayDeg);
  if (Math.abs(dyaw) > 60) {
    const toward = VX_wrapDeg(ayDeg - t.yawDeg) > 0 ? 1 : -1;
    vx = toward * Math.abs(vx);
  }
  t.vx = vx; t.vy = vy;
  t.turnAt = e.elapsedMs + Math.max(30, p.turn_ms + (e.rng() * 2 - 1) * p.turn_jitter_ms);
}

function VX_reactiveTurnCursor(e, t) {
  const p = e.params;
  const cur = Math.atan2(t.vy, t.vx);
  let ang = cur + Math.PI;
  for (let k = 0; k < 12; k++) {
    ang = e.rng() * VX_TWO_PI;
    let d = Math.abs(ang - cur) % VX_TWO_PI;
    if (d > Math.PI) d = VX_TWO_PI - d;
    if (d >= 25 * VX_DEG2RAD) break;
  }
  let vx = Math.cos(ang) * t.spd;
  let vy = Math.sin(ang) * t.spd;
  const loX = Math.max(-VX_CURSOR_MAX_X, t.cx - t.bx), hiX = Math.min(VX_CURSOR_MAX_X, t.cx + t.bx);
  const loY = Math.max(-VX_CURSOR_MAX_Y, t.cy - t.by), hiY = Math.min(VX_CURSOR_MAX_Y, t.cy + t.by);
  const mx = Math.tan(6 * VX_DEG2RAD) / e.tanHalfH;
  const my = Math.tan(6 * VX_DEG2RAD) / e.tanHalfV;
  if (t.yawDeg > hiX - mx) vx = -Math.abs(vx);
  else if (t.yawDeg < loX + mx) vx = Math.abs(vx);
  if (t.pitchDeg > hiY - my) vy = -Math.abs(vy);
  else if (t.pitchDeg < loY + my) vy = Math.abs(vy);
  if (VX_ndcSepDeg(e, t.yawDeg, t.pitchDeg, e.crossX, e.crossY) > 60) {
    const toward = e.crossX >= t.yawDeg ? 1 : -1;
    vx = toward * Math.abs(vx);
  }
  t.vx = vx; t.vy = vy;
  t.turnAt = e.elapsedMs + Math.max(30, p.turn_ms + (e.rng() * 2 - 1) * p.turn_jitter_ms);
}

function VX_updateTrackMotionCursor(e, t, dtSec) {
  const tSec = (e.elapsedMs - t.spawnAt) / 1000;
  let x = t.yawDeg, y = t.pitchDeg;
  const loX = Math.max(-VX_CURSOR_MAX_X, t.cx - t.bx), hiX = Math.min(VX_CURSOR_MAX_X, t.cx + t.bx);
  const loY = Math.max(-VX_CURSOR_MAX_Y, t.cy - t.by), hiY = Math.min(VX_CURSOR_MAX_Y, t.cy + t.by);
  if (t.motionMode === 1) {
    const ang = t.w * tSec + t.phase;
    x = t.cx + t.bx * Math.sin(ang);
    y = t.cy + t.by * Math.cos(ang);
  } else if (t.motionMode === 2) {
    const u = tSec * t.spd / (2 * Math.max(1e-6, t.bx));
    const tri = 2 * Math.abs(2 * (u / 4 - Math.floor(u / 4 + 0.5))) - 1;
    x = t.cx + t.bx * tri;
    y = t.cy + 0.3 * t.by * Math.sin(tSec * t.spd / Math.max(1e-6, t.bx * 0.6));
  } else if (t.motionMode === 3) {
    x += t.vx * dtSec; y += t.vy * dtSec;
    x = VX_bounce1D(x, loX, hiX, t, true);
    y = VX_bounce1D(y, loY, hiY, t, false);
  } else if (t.motionMode === 4) {
    x += t.vx * dtSec; y += t.vy * dtSec;
    x = VX_bounce1D(x, loX, hiX, t, true);
    y = VX_bounce1D(y, loY, hiY, t, false);
    if (e.elapsedMs >= t.turnAt) VX_reactiveTurnCursor(e, t);
  }
  if (x > VX_CURSOR_MAX_X) x = VX_CURSOR_MAX_X; else if (x < -VX_CURSOR_MAX_X) x = -VX_CURSOR_MAX_X;
  if (y > VX_CURSOR_MAX_Y) y = VX_CURSOR_MAX_Y; else if (y < -VX_CURSOR_MAX_Y) y = -VX_CURSOR_MAX_Y;
  t.yawDeg = x; t.pitchDeg = y;
  VX_setCursorWorld(e, t, x, y);
}

function VX_updateTrackMotion(e, t, dtSec) {
  if (e.camera === 'cursor') { VX_updateTrackMotionCursor(e, t, dtSec); return; }
  const tSec = (e.elapsedMs - t.spawnAt) / 1000;
  let y = t.yawDeg, p = t.pitchDeg;
  if (t.motionMode === 1) {
    const ang = t.w * tSec + t.phase;
    y = t.cx + t.bx * Math.sin(ang);
    p = t.cy + t.by * Math.cos(ang);
  } else if (t.motionMode === 2) {
    const u = tSec * t.spd / (2 * Math.max(1e-6, t.bx));
    const tri = 2 * Math.abs(2 * (u / 4 - Math.floor(u / 4 + 0.5))) - 1;
    y = t.cx + t.bx * tri;
    p = t.cy + 0.3 * t.by * Math.sin(tSec * t.spd / Math.max(1, t.bx * 0.6));
  } else if (t.motionMode === 3) {
    y += t.vx * dtSec; p += t.vy * dtSec;
    y = VX_bounce1D(y, t.cx - t.bx, t.cx + t.bx, t, true);
    p = VX_bounce1D(p, Math.max(-70, t.cy - t.by), Math.min(70, t.cy + t.by), t, false);
  } else if (t.motionMode === 4) {
    y += t.vx * dtSec; p += t.vy * dtSec;
    y = VX_bounce1D(y, t.cx - t.bx, t.cx + t.bx, t, true);
    p = VX_bounce1D(p, Math.max(-70, t.cy - t.by), Math.min(70, t.cy + t.by), t, false);
    if (e.elapsedMs >= t.turnAt) VX_reactiveTurn(e, t);
  }
  if (p > 70) p = 70; else if (p < -70) p = -70;
  t.yawDeg = y; t.pitchDeg = p;
  VX_setLookWorld(t);
}

function VX_updateBounceClickCursor(e, t, dtSec) {
  let x = t.yawDeg + t.vx * dtSec;
  let y = t.pitchDeg + t.vy * dtSec;
  const loX = Math.max(-VX_CURSOR_MAX_X, t.cx - t.bx), hiX = Math.min(VX_CURSOR_MAX_X, t.cx + t.bx);
  const loY = Math.max(-VX_CURSOR_MAX_Y, t.cy - t.by), hiY = Math.min(VX_CURSOR_MAX_Y, t.cy + t.by);
  if (x < loX) { x = loX; t.vx = Math.abs(t.vx); } else if (x > hiX) { x = hiX; t.vx = -Math.abs(t.vx); }
  if (y < loY) { y = loY; t.vy = Math.abs(t.vy); } else if (y > hiY) { y = hiY; t.vy = -Math.abs(t.vy); }
  t.yawDeg = x; t.pitchDeg = y;
  VX_setCursorWorld(e, t, x, y);
}

function VX_updateBounceClick(e, t, dtSec) {
  if (e.camera === 'cursor') { VX_updateBounceClickCursor(e, t, dtSec); return; }
  let y = t.yawDeg + t.vx * dtSec;
  let p = t.pitchDeg + t.vy * dtSec;
  const loX = t.cx - t.bx, hiX = t.cx + t.bx;
  const loP = Math.max(-70, t.cy - t.by), hiP = Math.min(70, t.cy + t.by);
  if (y < loX) { y = loX; t.vx = Math.abs(t.vx); } else if (y > hiX) { y = hiX; t.vx = -Math.abs(t.vx); }
  if (p < loP) { p = loP; t.vy = Math.abs(t.vy); } else if (p > hiP) { p = hiP; t.vy = -Math.abs(t.vy); }
  t.yawDeg = y; t.pitchDeg = p;
  VX_setLookWorld(t);
}

function VX_trackKill(e, t, precision, headshot) {
  const sc = e.scoring;
  const ttkMs = e.elapsedMs - t.spawnAt;
  const mult = VX_comboMult(e);
  const base = sc.kill + (headshot ? sc.headshot_bonus : 0);
  const award = Math.round(base * mult);
  VX_addScore(e, award);
  e.kills++;
  e.segKills++;
  if (headshot) e.headshots++;
  e.ttkSum += ttkMs;
  e.ttkN++;
  e.combo++;
  if (e.combo > e.maxCombo) e.maxCombo = e.combo;
  t.hp = 0;
  t.flash = 1;
  const eh = VX_emit(e, 'hit');
  eh.targetId = t.id; eh.x = t.x; eh.y = t.y; eh.z = t.z;
  eh.precision = precision; eh.headshot = headshot; eh.kill = true; eh.colorIdx = t.colorIdx;
  const ek = VX_emit(e, 'kill');
  ek.targetId = t.id; ek.x = t.x; ek.y = t.y; ek.z = t.z;
  ek.precision = precision; ek.headshot = headshot; ek.colorIdx = t.colorIdx;
  ek.ttkMs = ttkMs; ek.reactionMs = 0; ek.scoreGain = award;
  VX_deactivate(e, t);
  t.pending = true;
  t.respawnAt = e.elapsedMs + e.params.respawn_ms;
}

function VX_stepTracking(e, dtMs, dtSec) {
  // Smoothness: aim angular velocity every running step (prevV updated every step).
  const ayDeg = e.aimYaw * VX_RAD2DEG, apDeg = e.aimPitch * VX_RAD2DEG;
  const dYaw = VX_wrapDeg(ayDeg - e.prevAimYaw);
  const dPitch = apDeg - e.prevAimPitch;
  let v = 0;
  if (dtSec > 0) v = Math.sqrt(dYaw * dYaw + dPitch * dPitch) / dtSec;
  if (e.firing) {
    const accel = dtSec > 0 ? Math.abs(v - e.prevV) / dtSec : 0;
    e.accelSum += accel;
    e.accelSteps++;
  }
  e.prevV = v;
  e.prevAimYaw = ayDeg;
  e.prevAimPitch = apDeg;

  if (!e.firing) return;
  e.trackFireMs += dtMs;
  e.segFireMs += dtMs;

  const arr = e.targets;
  for (let i = 0; i < arr.length; i++) {
    const t = arr[i];
    if (!t.alive) continue;
    const hit = VX_raycast(e);
    const hitThis = hit && e.hit.target === t;
    let ecx, ecy, ecz;
    if (hitThis) {
      ecx = e.hit.cx; ecy = e.hit.cy; ecz = e.hit.cz;
    } else {
      ecx = t.x; ecy = t.y; ecz = t.z;
      if (t.shape === 2) {
        const aHead = VX_zoneAngleDeg(e, t.x, t.y, t.z);
        const byC = t.y - 1.18 * t.r;
        const aBody = VX_zoneAngleDeg(e, t.x, byC, t.z);
        if (aBody < aHead) ecy = byC;
      }
    }
    const errDeg = VX_zoneAngleDeg(e, ecx, ecy, ecz);
    e.fireErrSum += errDeg * dtMs;
    e.fireErrSqSum += errDeg * errDeg * dtMs;

    if (hitThis) {
      e.trackOnTargetMs += dtMs;
      e.segOnTargetMs += dtMs;
      const prec = VX_precisionAt(e, e.hit.cx, e.hit.cy, e.hit.cz, e.hit.radiusDeg);
      e.trackPrecisionSum += prec * dtMs;
      e.trackPrecisionWeight += dtMs;
      const mult = VX_comboMult(e);
      const tick = e.scoring.track_tick * dtSec *
        (1 + e.scoring.track_precision_max / 100 * prec) * mult;
      VX_addScore(e, tick);
      if (t.shape === 2 && e.hit.zone === 2) {
        VX_trackKill(e, t, prec, true);
      } else if (e.params.track_hp_ms > 0) {
        t.hpAccum += dtMs;
        if (t.hpAccum >= e.params.track_hp_ms) VX_trackKill(e, t, prec, false);
      }
    }
    break;
  }
}

// ---------------------------------------------------------------------------
// Target step
// ---------------------------------------------------------------------------

function VX_expirePopcorn(e, t) {
  VX_deactivate(e, t);
  e.expired++;
  e.combo = 0;
  const ev = VX_emit(e, 'expire');
  ev.x = t.x; ev.y = t.y; ev.z = t.z; ev.colorIdx = t.colorIdx;
  VX_addScore(e, e.scoring.expire);
  t.pending = true;
  t.respawnAt = e.elapsedMs + e.params.respawn_ms;
}

function VX_stepTargets(e, dtMs, dtSec) {
  const arr = e.targets;
  for (let i = 0; i < arr.length; i++) {
    const t = arr[i];
    if (t.alive) {
      if (t.flash > 0) {
        t.flash -= dtMs / 180;
        if (t.flash < 0) t.flash = 0;
      }
      if (e.kind === 'popcorn' && t.lifeMs > 0) {
        const age = e.elapsedMs - t.spawnAt;
        if (age >= t.lifeMs) {
          VX_expirePopcorn(e, t);
          continue;
        }
        const prog = age > 0 ? age / t.lifeMs : 0;
        const rd = t.baseRadiusDeg * (1 - t.shrink * prog);
        if (rd !== t.radiusDeg) {
          t.radiusDeg = rd;
          t.r = t.dist * Math.tan(rd * VX_DEG2RAD);
        }
      }
      if (e.isTrack) {
        if (t.motionMode) VX_updateTrackMotion(e, t, dtSec);
      } else if (t.motionMode === 5) {
        VX_updateBounceClick(e, t, dtSec);
      }
    } else if (t.pending && e.elapsedMs >= t.respawnAt) {
      t.pending = false;
      if (e.isTrack) VX_spawnTrackingInto(e, t);
      else if (e.isClick) VX_respawnClick(e, t);
    }
  }
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

function VX_liveAccuracy(e) {
  if (e.isTrack) {
    return e.trackFireMs > 0 ? VX_clamp(100 * e.trackOnTargetMs / e.trackFireMs, 0, 100) : 0;
  }
  if (e.isRounds) {
    const denom = e.correct + e.wrong + e.missedRounds + e.earlyClicks;
    return denom > 0 ? VX_clamp(100 * e.correct / denom, 0, 100) : 0;
  }
  return e.shots > 0 ? VX_clamp(100 * e.hits / e.shots, 0, 100) : 0;
}

function VX_buildSummary(e) {
  const rounds = e.correct + e.wrong + e.missedRounds;
  const isClick = e.isClick, isTrack = e.isTrack, isRounds = e.isRounds;
  let accuracy = VX_liveAccuracy(e);
  accuracy = Math.round(accuracy * 100) / 100;

  let avgTtk = 0;
  if (isClick || isTrack) avgTtk = e.ttkN > 0 ? e.ttkSum / e.ttkN : 0;
  else avgTtk = e.reactionN > 0 ? e.reactionSum / e.reactionN : 0;

  let avgPrec = 0;
  if (isClick) avgPrec = e.precisionN > 0 ? e.precisionSum / e.precisionN : 0;
  else if (isTrack) avgPrec = e.trackPrecisionWeight > 0 ? e.trackPrecisionSum / e.trackPrecisionWeight : 0;

  const avgFlick = isClick && e.flickErrN > 0 ? e.flickErrSum / e.flickErrN : 0;
  const headshots = (isClick || isTrack) ? e.headshots : 0;
  const headshotPct = (isClick || isTrack) ? Math.round(100 * headshots / Math.max(1, e.kills) * 100) / 100 : 0;

  const avgReaction = isRounds && e.reactionN > 0 ? e.reactionSum / e.reactionN : 0;
  const bestReaction = isRounds && e.reactionN > 0 ? e.bestReaction : 0;

  let trackAcc = 0, trackAvgErr = 0, trackStd = 0, smooth = 0;
  if (isTrack) {
    trackAcc = e.trackFireMs > 0 ? VX_clamp(100 * e.trackOnTargetMs / e.trackFireMs, 0, 100) : 0;
    trackAvgErr = e.trackFireMs > 0 ? e.fireErrSum / e.trackFireMs : 0;
    trackStd = e.trackFireMs > 0 ? Math.sqrt(Math.max(0, e.fireErrSqSum / e.trackFireMs - trackAvgErr * trackAvgErr)) : 0;
    const meanAccel = e.accelSum / Math.max(1, e.accelSteps);
    smooth = 100 * VX_clamp(1 - meanAccel / 60000, 0, 1);
  }

  const segs = [];
  for (let i = 0; i < e.segments.length; i++) {
    const s = e.segments[i];
    segs.push({
      i: s.i, score: s.score, hits: s.hits, shots: s.shots, kills: s.kills,
      on_target_ms: s.on_target_ms, fire_ms: s.fire_ms
    });
  }

  const elapsed = e.elapsedMs;
  const denomMs = Math.max(1, elapsed);
  return {
    version: 1,
    scenario_id: e.scenarioId,
    mode: e.mode,
    seed: e.seed,
    duration_ms: e.durationMs,
    elapsed_ms: elapsed,
    score: e.score,
    accuracy: accuracy,
    shots: e.shots,
    hits: e.hits,
    misses: e.misses,
    clicks: e.clicks,
    kills: e.kills,
    expired: e.expired,
    max_combo: e.maxCombo,
    kps: e.kills * 1000 / denomMs,
    spm: e.score * 60000 / denomMs,
    avg_ttk_ms: avgTtk,
    avg_precision: avgPrec,
    avg_flick_error_deg: avgFlick,
    overflicks: isClick ? e.overflicks : 0,
    underflicks: isClick ? e.underflicks : 0,
    headshots: headshots,
    headshot_pct: headshotPct,
    avg_reaction_ms: avgReaction,
    best_reaction_ms: bestReaction,
    rounds: isRounds ? rounds : 0,
    correct: isRounds ? e.correct : 0,
    wrong: isRounds ? e.wrong : 0,
    missed_rounds: isRounds ? e.missedRounds : 0,
    early_clicks: isRounds ? e.earlyClicks : 0,
    track_fire_ms: isTrack ? e.trackFireMs : 0,
    track_on_target_ms: isTrack ? e.trackOnTargetMs : 0,
    track_accuracy: trackAcc,
    track_avg_error_deg: trackAvgErr,
    track_error_std_deg: trackStd,
    track_smoothness: smooth,
    segments: segs,
    sensitivity: {
      cm360: e.sens.cm360,
      dpi: e.sens.dpi,
      x_mult: e.sens.xMult,
      y_mult: e.sens.yMult,
      fov_ref: e.sens.fovRef
    }
  };
}

function VX_complete(e) {
  if (e.phase !== 'running') return;
  e.phase = 'complete';
  e.primary = false;
  e.firing = false;
  e.keyA = false;
  e.keyD = false;
  e.paused = false;
  const summary = VX_buildSummary(e);
  e.summary = summary;
  const ev = VX_emit(e, 'complete');
  ev.summary = summary;
}

// ---------------------------------------------------------------------------
// Engine lifecycle functions
// ---------------------------------------------------------------------------

function VX_resetRun(e) {
  e.phase = 'running';
  e.paused = false;
  e.elapsedMs = 0;
  e.accumulator = 0;
  e.lastSegAt = 0;
  e.summary = null;
  e.score = 0; e.combo = 0; e.maxCombo = 0;
  e.shots = 0; e.hits = 0; e.misses = 0; e.clicks = 0; e.kills = 0; e.expired = 0;
  e.correct = 0; e.wrong = 0; e.missedRounds = 0; e.earlyClicks = 0;
  e.ttkSum = 0; e.ttkN = 0; e.precisionSum = 0; e.precisionN = 0;
  e.flickErrSum = 0; e.flickErrN = 0; e.overflicks = 0; e.underflicks = 0; e.headshots = 0;
  e.reactionSum = 0; e.reactionN = 0; e.bestReaction = 0;
  e.trackFireMs = 0; e.trackOnTargetMs = 0; e.fireErrSum = 0; e.fireErrSqSum = 0;
  e.trackPrecisionSum = 0; e.trackPrecisionWeight = 0;
  e.accelSum = 0; e.accelSteps = 0; e.prevV = 0;
  e.segments = []; e.segIndex = 0;
  e.segScore = 0; e.segHits = 0; e.segShots = 0; e.segKills = 0;
  e.segOnTargetMs = 0; e.segFireMs = 0;
  e.events = [];
  e.evPoolIdx = 0;
  e.yaw = 0; e.pitch = 0;
  e.crossX = 0; e.crossY = 0;
  e.playerX = 0;
  e.keyA = false; e.keyD = false;
  e.primary = false; e.firing = false;
  e.nextTargetId = 1;
  e.targetsAlive = 0;
  e.roundState = 0; e.roundShowAt = 0; e.roundAppearAt = 0;
  e.cueIdx = -1; e.currentCue = -1;
  e.rng = VX_mulberry32(e.seed);
  e.targets = [];
  VX_updateAim(e);
  const iy = e.aimYaw * VX_RAD2DEG, ip = e.aimPitch * VX_RAD2DEG;
  e.prevShotYaw = iy; e.prevShotPitch = ip;
  e.prevAimYaw = iy; e.prevAimPitch = ip;
}

function VX_start(e) {
  VX_resetRun(e);
  if (e.isRounds) {
    e.roundState = 1;
    e.roundShowAt = VX_roundDelay(e);
    e.roundAppearAt = 0;
  } else if (e.isTrack) {
    const t = VX_acquireSlot(e);
    VX_spawnTrackingInto(e, t);
  } else {
    VX_spawnClickBatch(e, e.count);
  }
}

function VX_configure(e, cfg) {
  if (!cfg) return;
  if (cfg.aspect !== undefined && VX_isNum(cfg.aspect) && cfg.aspect > 0) {
    e.aspect = VX_clamp(cfg.aspect, 0.1, 10);
  }
  if (cfg.sensitivity) {
    e.sens = VX_normSens(cfg.sensitivity, e.sens);
  }
  VX_updateLens(e);
  VX_updateAim(e);
}

function VX_step(e, dtMs) {
  const dtSec = dtMs / 1000;
  e.elapsedMs += dtMs;

  // Player strafe (look mode + player_strafe; strafe_track forces it on)
  if (e.canStrafe) {
    const dir = (e.keyD ? 1 : 0) - (e.keyA ? 1 : 0);
    if (dir !== 0) {
      e.playerX += dir * e.params.player_speed * dtSec;
      const lw = e.params.lane_half_width;
      if (e.playerX > lw) e.playerX = lw;
      else if (e.playerX < -lw) e.playerX = -lw;
    }
  }

  // Round timers (reflex / perception)
  if (e.isRounds) {
    if (e.roundState === 1 && e.elapsedMs >= e.roundShowAt) {
      VX_spawnRound(e);
    } else if (e.roundState === 2) {
      const lt = e.params.lifetime_ms;
      if (lt > 0 && e.elapsedMs >= e.roundAppearAt + lt) {
        const ev = VX_emit(e, 'round_missed');
        e.missedRounds++;
        e.misses++;
        e.combo = 0;
        VX_endRound(e);
      }
    }
  }

  VX_stepTargets(e, dtMs, dtSec);

  if (e.isTrack) VX_stepTracking(e, dtMs, dtSec);

  // Segment boundaries + completion (completion checked after each step)
  if (e.durationMs > 0 && e.elapsedMs >= e.durationMs - 1e-6) {
    e.elapsedMs = e.durationMs;
    VX_pushSegments(e, true);
    VX_complete(e);
  } else {
    VX_pushSegments(e, false);
  }
}

function VX_advance(e, dtMs) {
  if (e.phase !== 'running' || e.paused) return;
  let dt = VX_isNum(dtMs) ? dtMs : 0;
  if (dt < 0) dt = 0;
  if (dt > 100) dt = 100;
  e.accumulator += dt;
  while (e.phase === 'running' && e.accumulator >= VX_STEP_MS - 1e-9) {
    e.accumulator -= VX_STEP_MS;
    if (e.accumulator < 0) e.accumulator = 0;
    VX_step(e, VX_STEP_MS);
  }
}

function VX_finish(e) {
  if (e.phase !== 'running') return;
  VX_pushSegments(e, true);
  VX_complete(e);
}

function VX_setPaused(e, p) {
  e.paused = !!p;
}

function VX_mouseDelta(e, dx, dy) {
  if (e.phase !== 'running' || e.paused) return;
  const ddx = VX_isNum(dx) ? dx : 0;
  const ddy = VX_isNum(dy) ? dy : 0;
  if (ddx === 0 && ddy === 0) return;
  const dYaw = ddx * e.radPerCount * e.sens.xMult;
  const dPitch = ddy * e.radPerCount * e.sens.yMult;
  if (e.camera === 'look') {
    e.yaw += dYaw;
    e.pitch += dPitch;
    const lim = 89 * VX_DEG2RAD;
    if (e.pitch > lim) e.pitch = lim;
    else if (e.pitch < -lim) e.pitch = -lim;
  } else {
    e.crossX += dYaw / e.tanHalfH;
    e.crossY += dPitch / e.tanHalfV;
    if (e.crossX > 1) e.crossX = 1; else if (e.crossX < -1) e.crossX = -1;
    if (e.crossY > 1) e.crossY = 1; else if (e.crossY < -1) e.crossY = -1;
  }
  VX_updateAim(e);
}

function VX_setCursorNDC(e, nx, ny) {
  // Absolute pointer coordinates for Cursor mode: NDC, +y up, clamped to [-1, 1].
  // Ignored while the camera is look or after completion (CONTRACTS §3.1).
  if (e.camera !== 'cursor' || e.phase === 'complete') return;
  const x = VX_isNum(nx) ? nx : 0;
  const y = VX_isNum(ny) ? ny : 0;
  e.crossX = VX_clamp(x, -1, 1);
  e.crossY = VX_clamp(y, -1, 1);
  VX_updateAim(e);
}

function VX_fireDown(e) {
  if (e.phase !== 'running' || e.paused || e.primary) return;
  e.primary = true;
  if (e.isTrack) {
    e.firing = true;
    return;
  }
  e.clicks++;
  e.shots++;
  e.segShots++;
  if (e.isRounds) VX_fireRound(e);
  else VX_fireClick(e);
}

function VX_fireUp(e) {
  e.primary = false;
  e.firing = false;
}

function VX_keyDown(e, code) {
  if (code === 'KeyA') e.keyA = true;
  else if (code === 'KeyD') e.keyD = true;
}

function VX_keyUp(e, code) {
  if (code === 'KeyA') e.keyA = false;
  else if (code === 'KeyD') e.keyD = false;
}

function VX_getView(e) {
  const v = e.view;
  const isLook = e.camera === 'look';
  v.x = e.playerX; v.y = 0; v.z = 0;
  v.yaw = isLook ? e.yaw : 0;
  v.pitch = isLook ? e.pitch : 0;
  v.aspect = e.aspect;
  v.fovRef = e.sens.fovRef;
  v.tanHalfV = e.tanHalfV;
  v.tanHalfH = e.tanHalfH;
  v.aimYaw = e.aimYaw;
  v.aimPitch = e.aimPitch;
  v.aimX = e.aimX; v.aimY = e.aimY; v.aimZ = e.aimZ;
  v.crossX = isLook ? 0 : e.crossX;
  v.crossY = isLook ? 0 : e.crossY;
  v.dirX = e.aimX; v.dirY = e.aimY; v.dirZ = e.aimZ;
  return v;
}

function VX_getTargets(e) { return e.targets; }

function VX_getLive(e) {
  const l = e.live;
  l.phase = e.phase;
  l.elapsedMs = e.elapsedMs;
  l.remainingMs = e.durationMs > 0 ? Math.max(0, e.durationMs - e.elapsedMs) : -1;
  l.score = e.score;
  l.accuracy = VX_liveAccuracy(e);
  l.combo = e.combo;
  l.maxCombo = e.maxCombo;
  l.kills = e.kills;
  l.hits = e.hits;
  l.shots = e.shots;
  l.cueIdx = e.isRounds && e.kind === 'perception' && e.roundState === 2 ? e.cueIdx : -1;
  l.targetsAlive = e.targetsAlive;
  l.trackOnTargetMs = e.trackOnTargetMs;
  l.trackFireMs = e.trackFireMs;
  l.firing = e.isTrack ? e.firing : false;
  l.primary = e.primary;
  return l;
}

function VX_drainEvents(e) {
  const out = e.events;
  e.events = [];
  e.evPoolIdx = 0;
  return out;
}

function VX_getSummary(e) { return e.summary; }

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function VX_createEngine(options) {
  const opt = options || {};
  const scenario = opt.scenario || {};
  const kind = typeof scenario.kind === 'string' ? scenario.kind : 'static';
  const camera = (scenario.camera === 'look' || scenario.camera === 'cursor')
    ? scenario.camera : VX_defaultCamera(kind);
  const shape = scenario.shape === 'diamond' ? 1 : (scenario.shape === 'dummy' ? 2 : 0);
  const isTrack = kind === 'track_smooth' || kind === 'track_reactive' || kind === 'strafe_track';
  const isRounds = kind === 'reflex' || kind === 'perception';
  const isClick = !isTrack && !isRounds;
  const params = VX_mergeParams(scenario);
  const scoring = VX_mergeScoring(scenario);
  let count = params.count;
  if (kind === 'flick' || isTrack || kind === 'reflex') count = 1;
  const durationMs = VX_isNum(opt.durationMs) && opt.durationMs > 0 ? opt.durationMs : 0;

  const e = {
    scenarioId: typeof scenario.id === 'string' ? scenario.id : '',
    kind: kind,
    camera: camera,
    shape: shape,
    isTrack: isTrack,
    isRounds: isRounds,
    isClick: isClick,
    params: params,
    scoring: scoring,
    bodyHp: params.body_hp,
    count: count,
    seed: (Number(opt.seed) || 0) >>> 0,
    mode: opt.mode != null ? String(opt.mode) : '',
    durationMs: durationMs,
    sens: VX_normSens(opt.sensitivity, VX_SENS_DEFAULTS),
    aspect: (VX_isNum(opt.aspect) && opt.aspect > 0) ? VX_clamp(opt.aspect, 0.1, 10) : 16 / 9,
    tanHalfV: 1, tanHalfH: 1, radPerCount: 0.001,
    canStrafe: camera === 'look' && (kind === 'strafe_track' || params.player_strafe === true),
    rng: VX_mulberry32(((Number(opt.seed) || 0) >>> 0)),
    phase: 'idle',
    paused: false,
    elapsedMs: 0,
    accumulator: 0,
    yaw: 0, pitch: 0, crossX: 0, crossY: 0, playerX: 0,
    aimX: 0, aimY: 0, aimZ: 1, aimYaw: 0, aimPitch: 0,
    keyA: false, keyD: false, primary: false, firing: false,
    score: 0, combo: 0, maxCombo: 0,
    shots: 0, hits: 0, misses: 0, clicks: 0, kills: 0, expired: 0,
    correct: 0, wrong: 0, missedRounds: 0, earlyClicks: 0,
    ttkSum: 0, ttkN: 0, precisionSum: 0, precisionN: 0,
    flickErrSum: 0, flickErrN: 0, overflicks: 0, underflicks: 0, headshots: 0,
    reactionSum: 0, reactionN: 0, bestReaction: 0,
    trackFireMs: 0, trackOnTargetMs: 0, fireErrSum: 0, fireErrSqSum: 0,
    trackPrecisionSum: 0, trackPrecisionWeight: 0,
    accelSum: 0, accelSteps: 0, prevV: 0, prevAimYaw: 0, prevAimPitch: 0,
    prevShotYaw: 0, prevShotPitch: 0,
    roundState: 0, roundShowAt: 0, roundAppearAt: 0, cueIdx: -1, currentCue: -1,
    nextTargetId: 1, targetsAlive: 0,
    targets: [],
    targetPool: (function () {
      const pool = new Array(VX_TARGET_POOL_SIZE);
      for (let i = 0; i < VX_TARGET_POOL_SIZE; i++) pool[i] = VX_makeTarget();
      return pool;
    })(),
    events: [],
    evPool: [],
    evPoolIdx: 0,
    segments: [],
    segIndex: 0,
    lastSegAt: 0,
    segScore: 0, segHits: 0, segShots: 0, segKills: 0, segOnTargetMs: 0, segFireMs: 0,
    summary: null,
    hit: { target: null, zone: 0, t: 0, cx: 0, cy: 0, cz: 0, radiusDeg: 0 },
    view: {
      x: 0, y: 0, z: 0, yaw: 0, pitch: 0, aspect: 16 / 9, fovRef: 103,
      tanHalfV: 1, tanHalfH: 1, aimYaw: 0, aimPitch: 0,
      aimX: 0, aimY: 0, aimZ: 1, crossX: 0, crossY: 0, dirX: 0, dirY: 0, dirZ: 1
    },
    live: {
      phase: 'idle', elapsedMs: 0, remainingMs: -1, score: 0, accuracy: 0,
      combo: 0, maxCombo: 0, kills: 0, hits: 0, shots: 0, cueIdx: -1,
      targetsAlive: 0, trackOnTargetMs: 0, trackFireMs: 0, firing: false, primary: false
    },
    tmpNx: 0, tmpNy: 0, tmpCX: 0, tmpCY: 0, spawnYaw: 0, spawnPitch: 0
  };

  VX_updateLens(e);
  VX_updateAim(e);

  return {
    configure: function (cfg) { VX_configure(e, cfg); },
    start: function () { VX_start(e); },
    advance: function (dtMs) { VX_advance(e, dtMs); },
    finish: function () { VX_finish(e); },
    setPaused: function (p) { VX_setPaused(e, p); },
    mouseDelta: function (dx, dy) { VX_mouseDelta(e, dx, dy); },
    setCursorNDC: function (nx, ny) { VX_setCursorNDC(e, nx, ny); },
    fireDown: function () { VX_fireDown(e); },
    fireUp: function () { VX_fireUp(e); },
    keyDown: function (code) { VX_keyDown(e, code); },
    keyUp: function (code) { VX_keyUp(e, code); },
    getView: function () { return VX_getView(e); },
    getTargets: function () { return VX_getTargets(e); },
    getLive: function () { return VX_getLive(e); },
    drainEvents: function () { return VX_drainEvents(e); },
    getSummary: function () { return VX_getSummary(e); }
  };
}
