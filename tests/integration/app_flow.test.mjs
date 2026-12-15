// Automated app-flow tests for the REAL src/desktop/app.js UI/controller logic
// (offline Node; no React/npm dependency, no browser required).
//
// Covers the results, benchmark and retry flows:
//   (a) free-play results: no Daily Spark banner, Rematch + exactly one Back
//   (b) benchmark results: no Rematch, Next disabled while saving, Next after
//       save advances to the server's next task without a 409
//   (c) History nav opens the list and a run detail view
//   (d) Scenarios "Custom only" pill semantics (on/aria-pressed/filter)
//   (e) permanent 4xx run save is not queued and never retried
// plus Quick Play selection / registration, keyed "All" pill, and the
// transient-vs-permanent retry policy helper.
//
// Run: node --test tests/integration/app_flow.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMiniReact, loadApp, makeBoot, makeSummary, makeCtx, makeGameFactory,
  findButton, buttonsText, findNodes, walk, textOf, click, allText
} from './helpers/app_harness.mjs';

// Minimal browser globals used by KovaxPage's effects / TS guards.
globalThis.window = globalThis.window || { devicePixelRatio: 1 };
globalThis.document = globalThis.document || { visibilityState: 'visible', pointerLockElement: null };

const clone = (v) => JSON.parse(JSON.stringify(v));
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

async function mountPage(opts = {}) {
  const react = createMiniReact();
  const record = {};
  const factory = makeGameFactory(record);
  const ctx = makeCtx(opts);
  const { mod } = await loadApp({ react, gameFactory: factory });
  mod.KOVAX_PLUGIN.register(ctx);
  const view = react.mount(react.jsx(mod.KovaxPage, {}));
  await react.settle();
  return { mod, react, ctx, record, factory, view };
}

function freeResultProps(overrides = {}) {
  return Object.assign({
    game: {
      spec: { scenario: { name: 'Static Grid', category: 'clicking' }, durationMs: 15000, mode: 'free' },
      summary: makeSummary({ duration_ms: 15000, elapsed_ms: 15000 }),
      server: null, saving: false, saveError: null, saveErrorPermanent: false, tooShort: false
    },
    nextLabel: 'Next',
    onRematch() {}, onNext() {}, onBack() {}, onRetry() {}
  }, overrides);
}

// ---------------------------------------------------------------------------
// (a) + (b) direct Results component assertions
// ---------------------------------------------------------------------------

test('Results: free-play shows no Daily banner and exactly Rematch + one Back', async () => {
  const react = createMiniReact();
  const { mod } = await loadApp({ react });
  const srv = {
    ok: true, duplicate: false,
    // Even if a server response carried a completed daily object, free mode must not show the banner.
    daily: { date: '2026-12-15', completed: true, score: 13840, streak_days: 1, run_id: 9 },
    pb: { before: 5000, after: 6000, is_pb: true, score_delta: 1000 },
    rating: { scenario_rating: 60.1, rating_delta: 2.5, overall: 53.4, provisional: false },
    recommendations: { summary: 'Next: 15 min tracking.' }, new_achievements: []
  };
  const props = freeResultProps({ game: Object.assign({}, freeResultProps().game, { server: srv }) });
  const mount = react.mount(react.jsx(mod.KovaxResults, props));
  await react.settle();
  const txt = allText(mount.tree);
  assert.ok(!txt.includes('Daily Spark complete'), 'free results must not claim Daily Spark complete');
  const btns = buttonsText(mount.tree);
  assert.deepEqual(btns, ['Rematch', 'Back'], `free results buttons: ${btns}`);
  assert.equal(btns.filter((b) => b === 'Back').length, 1, 'exactly one Back');
  assert.equal(findButton(mount.tree, 'Rematch').props.disabled, false);
  // No middle "Back" for Next on free play.
  assert.equal(findButton(mount.tree, 'Next', { exact: true }), undefined);
});

test('Results: Daily mode shows banner only when completed; routine mode has Next', async () => {
  const react = createMiniReact();
  const { mod } = await loadApp({ react });
  const baseGame = freeResultProps().game;
  const dailySpec = { scenario: { name: 'Static Grid', category: 'clicking' }, durationMs: 60000, mode: 'daily', daily_date: '2026-12-15' };
  const dailyDone = {
    ok: true, daily: { date: '2026-12-15', completed: true, score: 13840, streak_days: 2, run_id: 9 },
    pb: null, rating: null, new_achievements: [], recommendations: { summary: '' }
  };
  const m1 = react.mount(react.jsx(mod.KovaxResults, {
    game: Object.assign({}, baseGame, { spec: dailySpec, server: dailyDone }),
    nextLabel: 'Next', onRematch() {}, onNext() {}, onBack() {}, onRetry() {}
  }));
  await react.settle();
  assert.ok(allText(m1.tree).includes('Daily Spark complete · best today 13,840 · streak 2 day(s).'));
  assert.deepEqual(buttonsText(m1.tree), ['Rematch', 'Back']);

  const dailyNotDone = { ok: true, daily: { date: '2026-12-15', completed: false, streak_days: 0 }, pb: null, rating: null, new_achievements: [], recommendations: {} };
  const react2 = createMiniReact();
  const { mod: mod2 } = await loadApp({ react: react2 });
  const m2 = react2.mount(react2.jsx(mod2.KovaxResults, {
    game: Object.assign({}, baseGame, { spec: dailySpec, server: dailyNotDone }),
    nextLabel: 'Next', onRematch() {}, onNext() {}, onBack() {}, onRetry() {}
  }));
  await react2.settle();
  assert.ok(!allText(m2.tree).includes('Daily Spark complete'), 'incomplete daily must not show banner');

  const routine = {
    spec: {
      scenario: { name: 'Static Grid', category: 'clicking' }, durationMs: 30000, mode: 'routine',
      routine: { id: 'builtin-warmup', flat: [{ scenario_id: 'flick-gate', name: 'Flick Gate' }], index: 0 }
    },
    summary: makeSummary(), server: null, saving: false
  };
  const m3 = react.mount(react.jsx(mod.KovaxResults, {
    game: routine, nextLabel: 'Next in routine: Flick Gate',
    onRematch() {}, onNext() {}, onBack() {}, onRetry() {}
  }));
  await react.settle();
  assert.deepEqual(buttonsText(m3.tree), ['Rematch', 'Next in routine: Flick Gate', 'Back']);
});

test('Results: benchmark hides Rematch, disables Next while saving, enables after save', async () => {
  const react = createMiniReact();
  const { mod } = await loadApp({ react });
  const spec = { scenario: { name: 'Static Grid', category: 'clicking' }, durationMs: 60000, mode: 'benchmark', benchmark_id: 7 };
  const savingGame = {
    spec, summary: makeSummary(), server: null, saving: true, saveError: null,
    saveErrorPermanent: false, tooShort: false
  };
  const m1 = react.mount(react.jsx(mod.KovaxResults, {
    game: savingGame, nextLabel: 'Saving…', onRematch() {}, onNext() {}, onBack() {}, onRetry() {}
  }));
  await react.settle();
  const btns1 = buttonsText(m1.tree);
  assert.deepEqual(btns1, ['Saving…', 'Back'], `benchmark saving buttons: ${btns1}`);
  assert.ok(!btns1.includes('Rematch'), 'benchmark must never offer Rematch');
  assert.equal(btns1.filter((b) => b === 'Back').length, 1);
  assert.equal(findButton(m1.tree, 'Saving…').props.disabled, true, 'Next disabled while saving');
  assert.ok(allText(m1.tree).includes('Waiting for the run to save before the next action'));

  const savedServer = {
    ok: true, duplicate: false, pb: { before: 5000, after: 6000, is_pb: true }, rating: { scenario_rating: 55, rating_delta: 1, overall: 54 },
    benchmark: null, benchmark_complete: false, recommendations: {}, new_achievements: []
  };
  const savedGame = Object.assign({}, savingGame, { saving: false, server: savedServer });
  const m2 = react.mount(react.jsx(mod.KovaxResults, {
    game: savedGame, nextLabel: 'Next benchmark task', onRematch() {}, onNext() {}, onBack() {}, onRetry() {}
  }));
  await react.settle();
  const btns2 = buttonsText(m2.tree);
  assert.deepEqual(btns2, ['Next benchmark task', 'Back']);
  assert.equal(findButton(m2.tree, 'Next benchmark task').props.disabled, false);

  const doneServer = Object.assign({}, savedServer, {
    benchmark_complete: true,
    benchmark: { id: 7, tier: 'Pulse', score: 55.1, next_tier: 'Vector', next_at: 60 }
  });
  const m3 = react.mount(react.jsx(mod.KovaxResults, {
    game: Object.assign({}, savedGame, { server: doneServer }),
    nextLabel: 'View benchmark results', onRematch() {}, onNext() {}, onBack() {}, onRetry() {}
  }));
  await react.settle();
  assert.deepEqual(buttonsText(m3.tree), ['View benchmark results', 'Back']);
  assert.ok(allText(m3.tree).includes('Benchmark complete'));
});

// ---------------------------------------------------------------------------
// Full-page flow: free play results, daily-banner gating, permanent 4xx not queued
// ---------------------------------------------------------------------------

test('Page flow: Quick Play → free results (single Back, no Daily banner) → no retry loop on 4xx', async () => {
  const boot = makeBoot();
  // Make popcorn-rush the least-recently-played shortlist scenario.
  for (const sc of boot.scenarios) {
    if (sc.id === 'popcorn-rush') sc.last_played_at = '2020-01-01T00:00:00Z';
  }
  let pendingResolve = null;
  const postSubmissions = [];
  const rest = (pathname, options) => {
    if (pathname === '/bootstrap') return Promise.resolve(clone(boot));
    if (pathname === '/runs' && options.method === 'POST') {
      postSubmissions.push(clone(options.body));
      return new Promise((resolve) => { pendingResolve = resolve; });
    }
    return Promise.resolve({ ok: false, error: 'unexpected ' + pathname });
  };
  const page = await mountPage({ rest });
  const { mod, react, ctx, record, view } = page;

  // Quick Play is present on Home and picks the least-recently-played shortlist scenario.
  assert.ok(allText(view.tree).includes('Quick Play'));
  const qpBtn = findButton(view.tree, 'Quick Play (60s)');
  assert.ok(qpBtn, 'Quick Play button rendered');
  await click(qpBtn, react);
  assert.equal(record.loads.length, 1, 'game controller loaded once');
  assert.equal(record.loads[0].scenario.id, 'popcorn-rush');
  assert.equal(record.loads[0].mode, 'free');
  assert.equal(record.loads[0].durationMs, 60000);

  // Simulate the real controller reporting run completion while save is in flight.
  record.bridge.onComplete(makeSummary({ scenario_id: 'popcorn-rush', duration_ms: 60000 }), {
    runUid: 'qa-flow-run-0001', startedAt: '2026-12-15T10:30:00Z'
  });
  await react.settle(3);
  assert.equal(postSubmissions.length, 1, 'POST /runs sent');
  assert.equal(postSubmissions[0].mode, 'free');
  assert.equal(postSubmissions[0].scenario_id, 'popcorn-rush');
  // While saving: free results show Rematch (disabled) + exactly one Back, and no Daily banner.
  const savingButtons = buttonsText(view.tree).filter((b) => ['Saving…', 'Rematch', 'Back', 'Next'].includes(b));
  assert.ok(savingButtons.includes('Back'));
  assert.equal(savingButtons.filter((b) => b === 'Back').length, 1, 'exactly one Back while saving');
  assert.ok(!allText(view.tree).includes('Daily Spark complete'));

  // Resolve the save with a (deliberately) populated daily object to prove the UI still gates it off.
  pendingResolve({
    ok: true, duplicate: false,
    run: { id: 101, run_uid: 'qa-flow-run-0001', scenario_id: 'popcorn-rush', mode: 'free' },
    pb: { before: 5000, after: 4321, is_pb: false, score_delta: -679 },
    rating: { scenario_rating: 40.0, rating_delta: 0, overall: 53.0, provisional: false },
    new_achievements: [],
    recommendations: { summary: 'Next session ready.' },
    daily: { date: '2026-12-15', completed: true, score: 13840, streak_days: 1 },
    benchmark: null, benchmark_complete: false, insights: []
  });
  await react.settle(6);
  const txt = allText(view.tree);
  assert.ok(txt.includes('Saved'), 'server result merged');
  assert.ok(!txt.includes('Daily Spark complete'), 'free results must not show Daily Spark banner even if server sends daily');
  const btnTexts = buttonsText(view.tree);
  assert.equal(btnTexts.filter((b) => b === 'Back').length, 1, `exactly one Back in free results: ${btnTexts}`);
  assert.equal(btnTexts.filter((b) => b === 'Rematch').length, 1, 'one Rematch in free results');
  assert.equal(btnTexts.filter((b) => b === 'Next').length, 0, 'no Next/duplicate Back in free results');

  // (e) Permanent 4xx: fresh page, POST /runs rejected with validation_error 400.
  const boot2 = makeBoot();
  const calls2 = [];
  const p2 = await mountPage({
    rest: (pathname, options) => {
      if (pathname === '/bootstrap') return Promise.resolve(clone(boot2));
      if (pathname === '/runs' && options.method === 'POST') {
        calls2.push(clone(options.body));
        return Promise.resolve({ ok: false, status: 400, code: 'validation_error', error: 'Run rejected: bad payload' });
      }
      return Promise.resolve({ ok: false, error: 'unexpected' });
    }
  });
  await click(findButton(p2.view.tree, 'Quick Play (60s)'), p2.react);
  p2.record.bridge.onComplete(makeSummary(), { runUid: 'qa-flow-run-0002', startedAt: '2026-12-15T10:31:00Z' });
  await p2.react.settle(6);
  assert.equal(calls2.length, 1);
  assert.ok(allText(p2.view.tree).includes('permanently rejected'), 'permanent rejection surfaced');
  assert.equal(findButton(p2.view.tree, 'Retry save'), undefined, 'no Retry save for permanent 4xx');
  assert.equal(p2.ctx.storage.get('pending_run_v1', null), null, 'permanent 4xx must not be queued');
  // Fire the window focus listener that normally retries pending runs: no extra POST.
  const focusListener = p2.ctx.listeners.find((l) => l.type === 'focus');
  assert.ok(focusListener, 'focus listener registered');
  focusListener.fn();
  await p2.react.settle(4);
  assert.equal(calls2.length, 1, 'permanent 4xx is never retried on focus');
  assert.equal(p2.ctx.storage.get('pending_run_v1', null), null);

  // Contrast: transient 503 IS queued and offers Retry save.
  const boot3 = makeBoot();
  const p3 = await mountPage({
    rest: (pathname, options) => {
      if (pathname === '/bootstrap') return Promise.resolve(clone(boot3));
      if (pathname === '/runs' && options.method === 'POST') {
        return Promise.resolve({ ok: false, status: 503, code: 'unavailable', error: 'HTTP 503 service unavailable' });
      }
      return Promise.resolve({ ok: false, error: 'unexpected' });
    }
  });
  await click(findButton(p3.view.tree, 'Quick Play (60s)'), p3.react);
  p3.record.bridge.onComplete(makeSummary(), { runUid: 'qa-flow-run-0003', startedAt: '2026-12-15T10:32:00Z' });
  await p3.react.settle(6);
  const pending = p3.ctx.storage.get('pending_run_v1', null);
  assert.ok(pending && pending.submission, 'transient failure queued for retry');
  assert.ok(findButton(p3.view.tree, 'Retry save'), 'Retry save offered for transient failure');
});

// ---------------------------------------------------------------------------
// (b) Full-page benchmark: save-then-advance against an order-enforcing mock API
// ---------------------------------------------------------------------------

test('Page flow: benchmark results save round-trip, Next advances to server next task without 409', async () => {
  const boot = makeBoot();
  const active = boot.benchmark.active;
  const order = active.scenario_ids.slice();
  let deferred = null;
  let reject409 = 0;
  const submissions = [];

  const rest = (pathname, options) => {
    if (pathname === '/bootstrap') return Promise.resolve(clone(boot));
    if (pathname === '/runs' && options.method === 'POST') {
      const body = clone(options.body);
      submissions.push(body);
      if (body.mode === 'benchmark') {
        // Order-enforcing mock backend: only the current active task is accepted.
        if (!boot.benchmark.active || body.scenario_id !== boot.benchmark.active.next_scenario_id ||
            body.benchmark_id !== boot.benchmark.active.id) {
          reject409++;
          return Promise.resolve({ ok: false, status: 409, code: 'out_of_order', error: 'Benchmark out of order: expected ' + boot.benchmark.active.next_scenario_id });
        }
        return new Promise((resolve) => {
          deferred = () => {
            const done = { scenario_id: body.scenario_id, run_id: 201, score: 4321, rating: 55.0 };
            boot.benchmark.active.done = [done];
            boot.benchmark.active.next_index = 1;
            boot.benchmark.active.next_scenario_id = order[1];
            resolve({
              ok: true, duplicate: false,
              run: { id: 201, run_uid: body.run_uid, scenario_id: body.scenario_id, mode: 'benchmark' },
              pb: { before: 5000, after: 4321, is_pb: false },
              rating: { scenario_rating: 55.0, rating_delta: 0, overall: 53.4, provisional: false },
              new_achievements: [], recommendations: { summary: '' },
              daily: null, benchmark: null, benchmark_complete: false, insights: []
            });
          };
        });
      }
      return Promise.resolve({ ok: false, status: 400, code: 'validation_error', error: 'unexpected mode' });
    }
    return Promise.resolve({ ok: false, error: 'unexpected ' + pathname });
  };

  const { react, ctx, record, view } = await mountPage({ rest });

  // Navigate to Benchmark and resume the active attempt.
  assert.ok(ctx.store.get('ui_v1') === undefined || ctx.store.get('ui_v1').view === 'play');
  const navBenchmark = findButton(view.tree, 'Benchmark', { exact: true });
  assert.ok(navBenchmark, 'Benchmark nav button present');
  // Exact button text may be icon-less in stub (Codicon is empty span), label is a child span.
  // Click the nav button whose text includes Benchmark.
  await click(navBenchmark, react);
  const resume = findButton(view.tree, 'Resume · Static Grid');
  assert.ok(resume, 'active benchmark attempt shows Resume');
  await click(resume, react);
  assert.equal(record.loads.length, 1);
  assert.equal(record.loads[0].mode, 'benchmark');
  assert.equal(record.loads[0].scenario.id, order[0]);
  assert.equal(record.loads[0].benchmark_id, active.id);

  record.bridge.onComplete(makeSummary({ scenario_id: order[0] }), {
    runUid: 'qa-bench-run-0001', startedAt: '2026-12-15T10:30:00Z'
  });
  await react.settle(3);
  assert.equal(submissions.length, 1);
  assert.equal(submissions[0].mode, 'benchmark');
  assert.equal(submissions[0].benchmark_id, active.id);
  assert.equal(submissions[0].scenario_id, order[0]);

  // While save is pending: no Rematch; Next disabled with Saving… label; one Back.
  let btns = buttonsText(view.tree);
  assert.ok(!btns.includes('Rematch'), 'benchmark results hide Rematch');
  assert.equal(btns.filter((b) => b === 'Back').length, 1, 'one Back');
  const savingNext = findButton(view.tree, 'Saving…');
  assert.ok(savingNext, 'Next shows saving label');
  assert.equal(savingNext.props.disabled, true, 'Next disabled while saving');

  // Resolve the save: mock backend advances to the next task; UI should refresh and enable Next.
  assert.ok(deferred, 'benchmark POST was sent');
  deferred();
  await react.settle(8);
  assert.equal(reject409, 0, 'no out-of-order rejection');
  const nextBtn = findButton(view.tree, 'Next benchmark task');
  const viewButtons = buttonsText(view.tree);
  assert.ok(nextBtn, `Next enabled after save (buttons: ${viewButtons})`);
  assert.equal(nextBtn.props.disabled, false);

  // Click Next: must load the server's next task, not resubmit/advance blindly.
  await click(nextBtn, react);
  assert.equal(record.loads.length, 2, 'next task loaded');
  assert.equal(record.loads[1].scenario.id, order[1], 'advanced to the correct next benchmark task');
  assert.equal(record.loads[1].mode, 'benchmark');
  assert.equal(record.loads[1].benchmark_id, active.id);
  assert.equal(submissions.length, 1, 'Next did not re-submit a run');
  assert.equal(reject409, 0, 'never hit a 409 out_of_order');
});

// ---------------------------------------------------------------------------
// (c) History nav list + detail
// ---------------------------------------------------------------------------

test('Page flow: History nav opens run list and clicking a row loads its detail', async () => {
  const boot = makeBoot();
  const runs = [
    { id: 11, run_uid: 'run-11-uid', scenario_id: 'static-grid', scenario_name: 'Static Grid', category: 'clicking', mode: 'free', run_date: '2026-12-15', created_at: '2026-12-15T10:00:00Z', duration_ms: 60000, elapsed_ms: 60000, score: 4321, accuracy: 88.5, kills: 50, rating: 54.5, is_pb: true, tier: null, routine_id: null, benchmark_id: null },
    { id: 12, run_uid: 'run-12-uid', scenario_id: 'flick-gate', scenario_name: 'Flick Gate', category: 'flicking', mode: 'benchmark', run_date: '2026-12-15', created_at: '2026-12-15T10:05:00Z', duration_ms: 60000, elapsed_ms: 60000, score: 3999, accuracy: 81.0, kills: 40, rating: 51.2, is_pb: false, tier: null, routine_id: null, benchmark_id: 7 }
  ];
  const detail = {
    ok: true,
    run: Object.assign({}, runs[0], {
      summary: makeSummary(),
      segments: makeSummary().segments,
      settings: { cm360: 30, dpi: 800, x_mult: 1, y_mult: 1, fov_ref: 103, sim_lag_ms: 0 }
    })
  };
  const rest = (pathname, options) => {
    if (pathname === '/bootstrap') return Promise.resolve(clone(boot));
    if (pathname.startsWith('/runs?')) return Promise.resolve({ ok: true, runs: clone(runs), total: 2, limit: 50, offset: 0 });
    if (pathname === '/runs/11') return Promise.resolve(clone(detail));
    return Promise.resolve({ ok: false, error: 'unexpected ' + pathname });
  };
  const { react, ctx, view } = await mountPage({ rest });
  const navHistory = findButton(view.tree, 'History', { exact: true });
  assert.ok(navHistory, 'History nav button present');
  await click(navHistory, react);
  await react.settle(8);
  assert.ok(ctx.restCalls.some((c) => c.path.startsWith('/runs?limit=50')), 'history list fetched');
  const ui = ctx.store.get('ui_v1');
  assert.ok(ui && ui.view === 'history', 'ui_v1 persisted the History view');
  assert.equal(typeof ui.at, 'number');
  const txt = allText(view.tree);
  assert.ok(txt.includes('History'));
  assert.ok(txt.includes('2 shown'), 'history count text');
  assert.ok(txt.includes('Static Grid') && txt.includes('Flick Gate'));
  assert.ok(txt.includes('4,321'));

  // Click the first run row (clickable table row).
  const rows = findNodes(view.tree, (n) => n.type === 'tr' && String(n.props.className || '').includes('kvx-clickable'));
  assert.equal(rows.length, 2, 'two clickable run rows');
  rows[0].props.onClick();
  await react.settle(8);
  assert.ok(ctx.restCalls.some((c) => c.path === '/runs/11'), 'run detail fetched');
  const dtxt = allText(view.tree);
  assert.ok(dtxt.includes('Run #11 · 2026-12-15'), 'run detail header');
  assert.ok(dtxt.includes('Score momentum · per second'), 'run detail chart');
  assert.ok(dtxt.includes('Sensitivity used'), 'run detail settings');
  assert.ok(dtxt.includes('30.0 cm/360') && dtxt.includes('800 DPI'));
  assert.ok(findButton(view.tree, 'Play again'), 'run detail Play again action');
  assert.ok(findButton(view.tree, 'Close'), 'run detail Close action');
});

// ---------------------------------------------------------------------------
// (d) Custom-only pill semantics
// ---------------------------------------------------------------------------

test('Page flow: Scenarios Custom only pill filters to custom scenarios with correct on/aria semantics', async () => {
  const boot = makeBoot();
  const { react, view } = await mountPage({
    rest: (pathname) => {
      if (pathname === '/bootstrap') return Promise.resolve(clone(boot));
      return Promise.resolve({ ok: false, error: 'unexpected' });
    }
  });
  await click(findButton(view.tree, 'Scenarios', { exact: true }), react);
  await react.settle(4);
  let txt = allText(view.tree);
  assert.ok(txt.includes('34 of 34 scenarios'), `initial scenario count (got: ${txt.slice(0, 80)})`);
  let pill = findButton(view.tree, 'Custom only', { exact: true });
  assert.ok(pill, 'Custom only pill present');
  assert.equal(String(pill.props.className).includes(' on'), false, 'pill off by default');
  assert.equal(pill.props['aria-pressed'], 'false');
  // "All" category pill and mapped siblings carry stable keys.
  assert.equal(findButton(view.tree, 'All', { exact: true }).key, 'all');
  assert.equal(findButton(view.tree, 'Clicking', { exact: true }).key, 'clicking');
  assert.equal(findButton(view.tree, 'Custom only', { exact: true }).key, undefined); // pill is not list-mapped

  await click(pill, react);
  txt = allText(view.tree);
  assert.ok(txt.includes('2 of 34 scenarios'), 'custom-only filter applied');
  assert.ok(txt.includes('Precision Grid') && txt.includes('Snap Flick Lab'));
  assert.ok(!txt.includes('Static Grid'));
  pill = findButton(view.tree, 'Custom only', { exact: true });
  assert.ok(String(pill.props.className).includes(' on'), 'pill on when active');
  assert.equal(pill.props['aria-pressed'], 'true');

  await click(pill, react);
  txt = allText(view.tree);
  assert.ok(txt.includes('34 of 34 scenarios'), 'toggling off restores all');
  pill = findButton(view.tree, 'Custom only', { exact: true });
  assert.equal(String(pill.props.className).includes(' on'), false);
  assert.equal(pill.props['aria-pressed'], 'false');
});

// ---------------------------------------------------------------------------
// Quick Play helper, registration, retry policy helper
// ---------------------------------------------------------------------------

test('Quick Play helper: deterministic least-recently-played built-in from shortlist', async () => {
  const react = createMiniReact();
  const { mod } = await loadApp({ react });
  const boot = makeBoot();
  for (const sc of boot.scenarios) {
    if (sc.id === 'popcorn-rush') sc.last_played_at = '2019-01-01T00:00:00Z';
    else if (sc.id === 'flick-gate') sc.last_played_at = '2020-01-01T00:00:00Z';
  }
  // Give flick-gate more plays than a tie-breaker would allow, so least-recent still wins on time.
  boot.scenarios.find((s) => s.id === 'flick-gate').plays = 50;
  let pick = mod.KX_pickQuickPlay(boot);
  assert.equal(pick.id, 'popcorn-rush');
  // Ties broken by fewer plays, then shortlist order; custom scenarios are never picked.
  const boot2 = makeBoot();
  for (const sc of boot2.scenarios) {
    if (sc.custom) sc.last_played_at = '2010-01-01T00:00:00Z';
    else if (sc.id === 'static-grid' || sc.id === 'popcorn-rush') { sc.last_played_at = '2020-01-01T00:00:00Z'; sc.plays = 0; }
    else sc.last_played_at = '2026-12-15T00:00:00Z';
  }
  pick = mod.KX_pickQuickPlay(boot2);
  assert.equal(pick.id, 'static-grid', 'shortlist order breaks ties; custom ignored');
  // Registration exposes History nav + Quick Play palette command.
  const ctx = makeCtx();
  mod.KOVAX_PLUGIN.register(ctx);
  assert.ok(ctx.registered.some((c) => c.id === 'nav' && c.data.path === '/kovax'));
  assert.ok(ctx.registered.some((c) => c.id === 'cmd-quickplay' && /Quick Play/.test(c.data.label)));
  assert.equal(ctx.registered.filter((c) => c.area === 'palette').length, 6);
});

test('Retry policy: permanent 4xx/validation/out-of-order are not transient; network/5xx are', async () => {
  const react = createMiniReact();
  const { mod } = await loadApp({ react });
  const f = mod.KX_isTransientFailure;
  for (const res of [
    { status: 400, code: 'validation_error', error: 'bad' },
    { status: 409, code: 'out_of_order', error: 'out of order' },
    { status: 404, code: 'not_found', error: 'missing' },
    { error: 'Duplicate run already recorded' },
    { code: 'out_of_order' },
    { error: '400 validation failed' }
  ]) assert.equal(f(res), false, `permanent: ${JSON.stringify(res)}`);
  for (const res of [
    { status: 503, code: 'unavailable', error: 'HTTP 503' },
    { status: 429, error: 'rate limited' },
    { status: 408, error: 'timeout' },
    { error: 'Failed to fetch' },
    { error: 'network error' },
    { code: 'timeout' },
    null
  ]) assert.equal(f(res), true, `transient: ${JSON.stringify(res)}`);
});

// ---------------------------------------------------------------------------
// Cursor-mode fallback notice on Stage / Pause overlay
// ---------------------------------------------------------------------------

test('Page flow: cursor-mode fallback shows the Stage notice and pause hint, replacing the lock error', async () => {
  const boot = makeBoot();
  const rest = (pathname) => {
    if (pathname === '/bootstrap') return Promise.resolve(clone(boot));
    return Promise.resolve({ ok: false, error: 'unexpected' });
  };
  const { react, record, view } = await mountPage({ rest });
  await click(findButton(view.tree, 'Quick Play (60s)'), react);
  assert.equal(record.loads.length, 1);

  // Raw pointer-lock rejection: still a plain Stage error, no Cursor notice yet.
  record.bridge.onLockError('Pointer lock unavailable — click Start again (retries standard pointer lock, or Cursor mode if that is blocked)');
  await react.settle(3);
  let txt = allText(view.tree);
  assert.ok(txt.includes('retries standard pointer lock, or Cursor mode if that is blocked'), 'plain-lock retry message shown');
  assert.ok(!txt.includes('Cursor mode active'), 'no Cursor notice before the plain attempt fails');
  assert.ok(!txt.includes('Cursor mode: the OS pointer aims'), 'Stage hint still describes pointer lock');

  // Plain attempt also rejected: the controller enters Cursor mode.
  record.bridge.onCursorMode();
  await react.settle(3);
  txt = allText(view.tree);
  assert.ok(txt.includes('Pointer lock unavailable — Cursor mode active'), 'Stage notice shown');
  assert.ok(txt.includes('Cursor mode: the OS pointer aims inside the arena'), 'Stage hint switches to Cursor mode');
  assert.ok(!txt.includes('retries standard pointer lock, or Cursor mode if that is blocked'), 'lock error replaced by the Cursor notice');

  // Running keeps the mode; Escape pauses with the Cursor-mode resume hint.
  record.bridge.emit('running', { cursorMode: true });
  await react.settle(3);
  record.bridge.emit('paused', { reason: 'escape', cursorMode: true });
  await react.settle(3);
  txt = allText(view.tree);
  assert.ok(txt.includes('Paused'), 'pause overlay');
  assert.ok(txt.includes('Resume continues in Cursor mode'), 'pause overlay hints Cursor resume');
  assert.ok(findButton(view.tree, 'Resume'), 'Resume available');
  assert.ok(findButton(view.tree, 'Restart'), 'Restart available');
});
