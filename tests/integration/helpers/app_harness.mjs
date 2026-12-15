// Offline app-flow harness for KovaX UI tests (no npm dependencies).
//
// Loads the REAL src/desktop/app.js source into Node by supplying a tiny
// React-hooks + jsx-runtime stub and the SDK symbols from header.js, exporting
// selected internal app functions for inspection. The only source transform is
// injecting a test hook for the game-controller factory in KovaxPage so a test
// can capture the bridge callbacks (completeRun) without WebGL/DOM; every other
// line of app.js executes unmodified.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

const DATA_DIR = path.join(ROOT, 'data');

/** Tiny React-compatible hooks/jsx renderer used only by these flow tests. */
export function createMiniReact() {
  let instances = new Map();
  let rootElement = null;
  let rootHost = null;
  let current = null;
  let pendingEffects = [];
  let dirty = false;
  let rendering = false;
  let renders = 0;

  function h(type, props, key) {
    return { __el: true, type, props: props || {}, key };
  }
  const jsx = h;
  const jsxs = h;

  function getInstance(pathKey, type) {
    let inst = instances.get(pathKey);
    if (!inst || inst.type !== type) {
      inst = { type, hooks: [], pathKey };
      instances.set(pathKey, inst);
    }
    return inst;
  }

  function nextHook(init) {
    const inst = current.inst;
    const i = current.idx++;
    if (!(i in inst.hooks)) inst.hooks[i] = init();
    return inst.hooks[i];
  }

  function useState(initial) {
    const hook = nextHook(() => ({
      value: typeof initial === 'function' ? initial() : initial
    }));
    const setState = (v) => {
      const next = typeof v === 'function' ? v(hook.value) : v;
      if (Object.is(next, hook.value)) return;
      hook.value = next;
      schedule();
    };
    return [hook.value, setState];
  }
  function useRef(initial) {
    return nextHook(() => ({ current: initial }));
  }
  function useMemo(fn, deps) {
    const hook = nextHook(() => ({ deps: undefined, value: undefined, init: false }));
    const changed = !hook.init || !deps || !hook.deps || deps.length !== hook.deps.length ||
      deps.some((d, i) => !Object.is(d, hook.deps[i]));
    if (changed) {
      hook.value = fn();
      hook.deps = deps ? deps.slice() : undefined;
      hook.init = true;
    }
    return hook.value;
  }
  function useEffect(fn, deps) {
    const hook = nextHook(() => ({ deps: undefined, cleanup: null, init: false }));
    const changed = !hook.init || !deps || !hook.deps || deps.length !== hook.deps.length ||
      deps.some((d, i) => !Object.is(d, hook.deps[i]));
    if (changed) {
      hook.init = true;
      hook.deps = deps ? deps.slice() : undefined;
      pendingEffects.push({ fn, hook });
    }
  }

  let scheduled = false;
  function schedule() {
    dirty = true;
    if (rendering || scheduled) return;
    scheduled = true;
    // Flush on a later macrotask (closer to React's scheduled rendering),
    // so promise chains started by an event/effect finish before the render.
    setImmediate(() => {
      scheduled = false;
      if (dirty) renderNow();
    });
  }

  function renderNode(node, pathKey) {
    if (node === null || node === undefined || typeof node === 'boolean') return null;
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) {
      return node.map((c, i) => renderNode(c, pathKey + '[' + i + ']')).filter(x => x !== null);
    }
    if (!node.__el) return String(node);
    const type = node.type;
    if (typeof type === 'function') {
      const inst = getInstance(pathKey, type);
      const prev = current;
      current = { inst, idx: 0 };
      let out;
      try {
        out = type(Object.assign({}, node.props));
      } finally {
        current = prev;
      }
      return renderNode(out, pathKey + '.r');
    }
    const props = node.props || {};
    const { children, ref } = props;
    const rest = Object.assign({}, props);
    delete rest.children;
    delete rest.ref;
    const rendered = renderNode(children, pathKey + '.c');
    const host = {
      __host: true,
      type,
      key: node.key,
      props: Object.assign({}, rest, { children: rendered })
    };
    if (ref && typeof ref === 'object') ref.current = host;
    return host;
  }

  function runEffects() {
    let passes = 0;
    while (pendingEffects.length && passes < 25) {
      const list = pendingEffects;
      pendingEffects = [];
      for (const eff of list) {
        const hook = eff.hook;
        if (typeof hook.cleanup === 'function') {
          try { hook.cleanup(); } catch (e) { /* ignore */ }
          hook.cleanup = null;
        }
        try {
          const ret = eff.fn();
          if (typeof ret === 'function') hook.cleanup = ret;
        } catch (e) { /* surface as effect error? keep test going */ }
      }
      if (dirty) {
        dirty = false;
        renderTree();
      }
      passes++;
    }
  }

  function renderTree() {
    rendering = true;
    pendingEffects = [];
    try {
      rootHost = renderNode(rootElement, 'root');
      renders++;
    } finally {
      rendering = false;
    }
  }

  function renderNow() {
    dirty = false;
    renderTree();
    runEffects();
    if (dirty) {
      dirty = false;
      renderTree();
      runEffects();
    }
  }

  async function settle(rounds = 8) {
    for (let i = 0; i < rounds; i++) {
      await new Promise(resolve => setImmediate(resolve));
      if (dirty) renderNow();
      await Promise.resolve();
    }
    if (dirty) renderNow();
    return rootHost;
  }

  function mount(element) {
    rootElement = element;
    instances = new Map();
    rootHost = null;
    renderNow();
    return {
      get tree() { return rootHost; },
      rerender: () => { renderNow(); },
      settle,
      unmount: () => { rootElement = null; rootHost = null; instances = new Map(); }
    };
  }

  return {
    jsx, jsxs, useState, useRef, useMemo, useEffect,
    mount, settle, renderNow,
    get renders() { return renders; }
  };
}

let loadSeq = 0;

const EXPORTS = [
  'KOVAX_PLUGIN', 'KovaxResults', 'KovaxViewScenarios', 'KovaxViewHistory',
  'KovaxViewPlay', 'KovaxViewBenchmark', 'KovaxPage', 'KovaxGameView',
  'KX_isTransientFailure', 'KX_pickQuickPlay', 'KX_state', 'KX_defaultSettings',
  'KX_mergeSettings', 'KX_loadUi', 'KX_saveUi', 'KX_rest', 'KX_uiSound'
];

export async function loadApp(options = {}) {
  const react = options.react || createMiniReact();
  globalThis.__KVX_TEST_REACT__ = react;
  if (options.gameFactory) globalThis.__KVX_TEST_GAME_FACTORY__ = options.gameFactory;
  else delete globalThis.__KVX_TEST_GAME_FACTORY__;

  const appPath = path.join(ROOT, 'src', 'desktop', 'app.js');
  let src = fs.readFileSync(appPath, 'utf8');
  const needle = 'gameRef.current = KX_createGame({';
  if (!src.includes(needle)) throw new Error('app_harness: KX_createGame call-site not found in app.js');
  src = src.replace(needle, 'gameRef.current = ((globalThis.__KVX_TEST_GAME_FACTORY__) || KX_createGame)({');

  const prelude = `
const __R = globalThis.__KVX_TEST_REACT__;
const useEffect = __R.useEffect, useMemo = __R.useMemo, useRef = __R.useRef, useState = __R.useState;
const jsx = __R.jsx, jsxs = __R.jsxs;
const ROUTES_AREA = 'routes', SIDEBAR_NAV_AREA = 'sidebar-nav', PALETTE_AREA = 'palette';
const Button = 'button', Badge = 'span', Codicon = 'span';
const host = { navigate() { globalThis.__KVX_LAST_NAV__ = arguments[0]; }, notify() {} };
function VX_createEngine() { return { start(){}, configure(){}, advance(){}, finish(){}, setPaused(){}, mouseDelta(){}, setCursorNDC(){}, fireDown(){}, fireUp(){}, keyDown(){}, keyUp(){}, getView(){ return {}; }, getTargets(){ return []; }, getLive(){ return { phase: 'complete', elapsedMs: 0, remainingMs: 0, score: 0, accuracy: 0, combo: 0, kills: 0, targetsAlive: 0, cueIdx: -1 }; }, drainEvents(){ return []; }, getSummary(){ return null; } }; }
function VR_create() { return { stats: {}, reset(){}, render(){}, configure(){}, dispose(){}, hitmarker(){}, burst(){}, tracer(){} }; }
function VR_configure(){}
function VR_render(){}
function VR_reset(){}
function VR_dispose(){}
function VR_hitmarker(){}
function VR_burst(){}
function VR_tracer(){}
function VA_create() { return { ctx: null }; }
function VA_unlock(){}
function VA_set(){}
function VA_play(){}
function VA_latencyMs(){ return null; }
function VA_dispose(){}
`;
  const footer = `\nexport { ${EXPORTS.join(', ')} };\n// unique load id: ${++loadSeq}\n`;
  const url = 'data:text/javascript;base64,' + Buffer.from(prelude + src + footer, 'utf8').toString('base64');
  const mod = await import(url);
  return { mod, react };
}

export function readJson(name) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8'));
}

export function makeBoot(overrides = {}) {
  const scenariosData = readJson('scenarios.json');
  const routinesData = readJson('routines.json');
  const now = '2026-12-15T10:30:00Z';
  const scenarios = scenariosData.scenarios.map((s, i) => Object.assign({}, s, {
    custom: false, base_id: null, created_at: null, updated_at: null,
    pb: { score: 8000 + i * 100, accuracy: 86.5, rating: 54.5, at: now },
    plays: 1, last_played_at: now, best_rating: 54.5
  }));
  if (!overrides.noCustoms) {
    scenarios.push({
      id: 'custom-precision-grid-1a2b', name: 'Precision Grid', base_id: 'static-grid',
      kind: 'static', category: 'clicking', camera: 'cursor', shape: 'orb', duration_s: 45,
      custom: true, pb: null, plays: 0, last_played_at: null, best_rating: null,
      description: 'Custom scenario', coach_tip: 'tip', tags: ['custom'], pillars: { clicking: 1 }
    });
    scenarios.push({
      id: 'custom-snap-flick-3c4d', name: 'Snap Flick Lab', base_id: 'flick-gate',
      kind: 'flick', category: 'flicking', camera: 'look', shape: 'orb', duration_s: 60,
      custom: true, pb: null, plays: 0, last_played_at: null, best_rating: null,
      description: 'Custom scenario', coach_tip: 'tip', tags: ['custom'], pillars: { flicking: 1 }
    });
  }
  const routines = routinesData.routines.map(r => Object.assign({}, r, {
    builtin: true, total_s: r.items.reduce((s, it) => s + it.duration_s * (it.rounds || 1), 0),
    created_at: now, updated_at: now
  }));
  const order = scenariosData.benchmark_order;
  const scores = { flicking: 52, clicking: 56, tracking: 51, switching: 54, precision: 55, reaction: 57, speed: 53, consistency: 49 };
  const base = {
    ok: true, version: '1.0.0', schema_version: 1, server_date: '2026-12-15',
    profile: { name: 'Player', weekly_goal_min: 120 },
    scenarios, routines,
    pbs: {}, recent_runs: [], skills: { scores, overall: 53.4, provisional: false, runs_counted: 32 },
    rank: { tier: 'Pulse', tier_index: 4, has_benchmark: true },
    benchmark: {
      active: {
        id: 7, started_at: now, scenario_ids: order, duration_s: 60,
        done: [], next_scenario_id: order[0], next_index: 0
      },
      latest: null, recent: []
    },
    daily: {
      date: '2026-12-15', scenario_id: 'static-grid', name: 'Static Grid', seed: 777,
      duration_s: 60, completed: false, run_id: null, score: null, streak_days: 0
    },
    achievements: [
      { id: 'first', name: 'First Contact', description: 'First run', unlocked_at: now },
      { id: 'warm', name: 'Warm Engine', description: 'Five runs', unlocked_at: null }
    ],
    weekly: { goal_min: 120, minutes: 42, days_active: 1, streak_days: 1 },
    recommendations: {
      minutes: 15, focus: 'tracking', summary: 'A 15 min session focused on tracking.',
      items: [{ scenario_id: 'static-grid', name: 'Static Grid', category: 'clicking', kind: 'static', duration_s: 180, phase: 'warmup', reason: 'r', coach_tip: 't' }]
    }
  };
  Object.assign(base, overrides);
  return base;
}

export function makeSummary(overrides = {}) {
  return Object.assign({
    version: 1, scenario_id: 'static-grid', mode: 'free', seed: 42, duration_ms: 60000,
    elapsed_ms: 60000, score: 4321, accuracy: 88.5, shots: 60, hits: 53, misses: 7, clicks: 60,
    kills: 50, expired: 0, max_combo: 12, kps: 0.83, spm: 4321, avg_ttk_ms: 800,
    avg_precision: 0.68, avg_flick_error_deg: 0.4, overflicks: 2, underflicks: 1,
    headshots: 0, headshot_pct: 0, avg_reaction_ms: 0, best_reaction_ms: 0,
    rounds: 0, correct: 0, wrong: 0, missed_rounds: 0, early_clicks: 0,
    track_fire_ms: 0, track_on_target_ms: 0, track_accuracy: 0, track_avg_error_deg: 0,
    track_error_std_deg: 0, track_smoothness: 0,
    segments: Array.from({ length: 60 }, (_, i) => ({ i, score: 72, hits: 1, shots: 1, kills: 1, on_target_ms: 0, fire_ms: 0 })),
    sensitivity: { cm360: 30, dpi: 800, x_mult: 1, y_mult: 1, fov_ref: 103 }
  }, overrides);
}

export function makeCtx(opts = {}) {
  const store = new Map();
  if (opts.storage) for (const [k, v] of Object.entries(opts.storage)) store.set(k, v);
  const listeners = [];
  const requests = [];
  const ctx = {
    store, listeners, requests,
    registered: [],
    dispose: [],
    restCalls: [],
    register(c) { ctx.registered.push(c); },
    registerMany(list) { for (const c of list) ctx.registered.push(c); },
    onRequest(name, fn) { requests.push({ name, fn }); },
    onDispose(fn) { ctx.dispose.push(fn); },
    storage: {
      get(key, dflt) { return store.has(key) ? store.get(key) : dflt; },
      set(key, value) { store.set(key, value); },
      remove(key) { store.delete(key); }
    },
    rest(pathname, options = {}) {
      ctx.restCalls.push({ path: pathname, options });
      if (opts.rest) return opts.rest(pathname, options, ctx);
      return Promise.resolve({ ok: false, error: 'rest stub not configured' });
    },
    setTimeout(fn, ms) { const id = setTimeout(fn, ms); return () => clearTimeout(id); },
    setInterval(fn, ms) { const id = setInterval(fn, ms); return () => clearInterval(id); },
    addEventListener(target, type, fn, o) { listeners.push({ target, type, fn }); return () => {}; }
  };
  return ctx;
}

export function makeGameFactory(record = {}) {
  record.loads = record.loads || [];
  record.bridge = null;
  record.detached = false;
  const ctrl = {
    attach() { record.attached = true; },
    detach() { record.detached = true; },
    load(spec) { record.loads.push(spec); record.lastSpec = spec; },
    begin() { record.began = true; },
    resume() {},
    restart() {},
    finishEndless() {},
    setSettings() {},
    isAttached() { return record.attached === true; },
    getRunMeta() { return { runUid: record.runUid || 'qa-flow-run-0001', startedAt: '2026-12-15T10:30:00Z' }; },
    getPhase() { return record.phase || 'staging'; },
    getPerf() { return {}; },
    toggleFullscreen() {}
  };
  const factory = (bridge) => {
    record.bridge = bridge;
    return ctrl;
  };
  factory.record = record;
  return factory;
}

// ---- tree utilities for assertions ----
export function walk(node, out = []) {
  if (node === null || node === undefined) return out;
  if (Array.isArray(node)) { for (const c of node) walk(c, out); return out; }
  if (typeof node !== 'object') return out;
  if (node.__host) {
    out.push(node);
    if (node.props && node.props.children) walk(node.props.children, out);
  }
  return out;
}

export function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node.__host) return textOf(node.props.children);
  return '';
}

export function allText(tree) { return textOf(tree); }

export function findNodes(tree, pred) {
  return walk(tree).filter(pred);
}

export function findButton(tree, text, opts = {}) {
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
  return walk(tree).find(n => {
    if (n.type !== 'button') return false;
    const t = norm(textOf(n));
    return opts.exact ? t === text : t.includes(text);
  });
}

export function buttonsText(tree) {
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
  return walk(tree).filter(n => n.type === 'button').map(n => norm(textOf(n)));
}

export async function click(node, react) {
  if (!node) throw new Error('click: node not found');
  const fn = node.props && node.props.onClick;
  if (typeof fn !== 'function') throw new Error('click: node has no onClick');
  fn({ preventDefault() {}, stopPropagation() {}, target: node });
  await react.settle();
}
