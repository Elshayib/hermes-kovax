// Cross-boundary scenario tests: every built-in scenario from data/scenarios.json
// is simulated for 60 s at 240 Hz with a deterministic, competent-but-imperfect
// simulated player (tests/js/helpers/sim_player.js) and checked for completion,
// finite metrics, sane counts, spawn/position sanity, scoring and benchmark
// consistency. Also writes the stripped reference summaries artifact consumed by
// tests/integration/ Python tests.
//
// Run: node --test tests/js/scenarios.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runScenario } from './helpers/sim_player.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const SCENARIOS_PATH = path.join(ROOT, 'data', 'scenarios.json');
const FIXTURE_PATH = path.join(ROOT, 'tests', 'integration', 'fixtures', 'reference_summaries.json');
const RUN_SEED = 20261215;
const PLAYER_SEED = 0x4b56a8;

const data = JSON.parse(fs.readFileSync(SCENARIOS_PATH, 'utf8'));
const SCENARIOS = data.scenarios;
const byId = new Map(SCENARIOS.map((s) => [s.id, s]));

const TRACK_KINDS = new Set(['track_smooth', 'track_reactive', 'strafe_track']);
const ROUND_KINDS = new Set(['reflex', 'perception']);

function assertFiniteTree(obj, p = 'root') {
  if (typeof obj === 'number') {
    assert.ok(Number.isFinite(obj), `${p} is not finite: ${obj}`);
  } else if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertFiniteTree(v, `${p}[${i}]`));
  } else if (obj && typeof obj === 'object') {
    for (const k of Object.keys(obj)) assertFiniteTree(obj[k], `${p}.${k}`);
  }
}

function stripSummary(s) {
  const { segments, ...rest } = s;
  return { ...rest, segments: [] };
}

// Cache the 60 s runs so the artifact + per-scenario tests share one execution.
const runs = new Map();
function getRun(scenario) {
  if (!runs.has(scenario.id)) {
    runs.set(scenario.id, runScenario(scenario, { seed: RUN_SEED, playerSeed: PLAYER_SEED }));
  }
  return runs.get(scenario.id);
}

// ---------------------------------------------------------------------------
// Scenario corpus + shape
// ---------------------------------------------------------------------------

test('scenario corpus: 32 scenarios, unique ids, 9 benchmark scenarios valid', () => {
  assert.equal(data.schema_version, 1);
  assert.equal(SCENARIOS.length, 32);
  assert.equal(byId.size, 32);
  assert.equal(SCENARIOS.length, 9 + 23);
  assert.equal(data.benchmark_order.length, 9);
  assert.equal(new Set(data.benchmark_order).size, 9);
  const flagged = SCENARIOS.filter((s) => s.benchmark_order !== undefined);
  assert.equal(flagged.length, 9, 'exactly 9 scenarios carry benchmark_order');
  data.benchmark_order.forEach((id, i) => {
    const s = byId.get(id);
    assert.ok(s, `benchmark scenario missing: ${id}`);
    assert.equal(s.benchmark_order, i + 1, `${id} benchmark_order`);
    assert.equal(s.duration_s, 60, `${id} benchmark duration`);
    assert.ok(s.par_rate > 0, `${id} par_rate`);
  });
  assert.equal(flagged.map((s) => s.id).sort().join(','), [...data.benchmark_order].sort().join(','));

  const kinds = new Set(SCENARIOS.map((s) => s.kind));
  for (const k of ['static', 'flick', 'popcorn', 'switch', 'track_smooth', 'track_reactive',
    'strafe_track', 'reflex', 'perception']) {
    assert.ok(kinds.has(k), `archetype ${k} represented`);
  }
});

// ---------------------------------------------------------------------------
// 60 s seeded runs: one test per scenario
// ---------------------------------------------------------------------------

for (const scenario of SCENARIOS) {
  test(`60s seeded simulated run — ${scenario.id} (${scenario.kind}/${scenario.camera})`, () => {
    const { summary, stats } = getRun(scenario);
    assert.ok(summary, 'summary produced');
    assert.equal(summary.version, 1);
    assert.equal(summary.scenario_id, scenario.id);
    assert.equal(summary.duration_ms, 60000);
    assert.equal(summary.elapsed_ms, 60000, 'completes at exactly 60000 ms');
    assert.equal(summary.seed, RUN_SEED);
    assert.equal(summary.mode, 'test');

    assertFiniteTree(summary);
    assert.ok(summary.score > 0, `score > 0 (got ${summary.score})`);
    assert.ok(summary.accuracy >= 0 && summary.accuracy <= 100,
      `accuracy in 0..100 (got ${summary.accuracy})`);
    assert.ok(summary.max_combo >= 0);
    assert.ok(summary.kps >= 0);
    assert.ok(summary.spm >= 0);

    // segments: 60 one-second buckets, additive counts, applied-score sum
    assert.equal(summary.segments.length, 60, 'one segment per second');
    summary.segments.forEach((seg, i) => {
      assert.equal(seg.i, i);
      assertFiniteTree(seg, `segments[${i}]`);
    });
    const segSum = (k) => summary.segments.reduce((a, s) => a + s[k], 0);
    assert.ok(Math.abs(segSum('score') - summary.score) < 1e-6, 'segment scores sum to final score');
    assert.equal(segSum('hits'), summary.hits);
    assert.equal(segSum('shots'), summary.shots);
    assert.equal(segSum('kills'), summary.kills);

    // spawn / position sanity from the steering loop
    assert.ok(!stats.nonFiniteTarget, 'no non-finite target coordinates during run');
    assert.ok(stats.steps >= 14399 && stats.steps <= 14410, `steps ~ 14400 (got ${stats.steps})`);
    assert.ok(stats.spawnCount > 0, 'targets spawned');
    assert.ok(stats.maxTargets <= 64, 'target array bounded (<= 64)');

    const kind = scenario.kind;
    if (TRACK_KINDS.has(kind)) {
      assert.equal(summary.shots, 0);
      assert.equal(summary.clicks, 0);
      assert.equal(summary.hits, 0);
      assert.equal(summary.misses, 0);
      assert.ok(summary.track_fire_ms > 55000, `holding fire accumulates fire ms (${summary.track_fire_ms})`);
      assert.ok(summary.track_on_target_ms > 0, 'on-target time accumulates');
      assert.ok(summary.track_on_target_ms <= summary.track_fire_ms + 1e-6);
      assert.ok(summary.track_accuracy > 25 && summary.track_accuracy <= 100,
        `track accuracy plausible (${summary.track_accuracy})`);
      assert.ok(summary.track_avg_error_deg > 0 && summary.track_avg_error_deg < 180);
      assert.ok(summary.track_error_std_deg >= 0);
      assert.ok(summary.track_smoothness >= 0 && summary.track_smoothness <= 100);
      assert.ok(summary.kills >= 0);
      assert.equal(scenario.params.track_hp_ms, 0, 'data: tracking targets unkillable');
      if (scenario.shape !== 'dummy') assert.equal(summary.kills, 0);
      assert.equal(stats.spawnCount, 1, 'single tracking target');
    } else if (ROUND_KINDS.has(kind)) {
      assert.ok(summary.rounds > 0, 'rounds completed');
      assert.ok(summary.correct > 0, 'correct rounds');
      assert.equal(summary.hits, summary.correct);
      assert.equal(summary.kills, summary.correct);
      assert.equal(summary.rounds, summary.correct + summary.wrong + summary.missed_rounds);
      assert.equal(summary.misses, summary.wrong + summary.missed_rounds);
      const acc = Math.round((100 * summary.correct / Math.max(1, summary.rounds + summary.early_clicks)) * 100) / 100;
      assert.ok(Math.abs(summary.accuracy - acc) <= 0.01, `accuracy formula (${summary.accuracy} vs ${acc})`);
      assert.ok(summary.avg_reaction_ms > 0, 'reaction time recorded');
      assert.ok(summary.best_reaction_ms > 0 && summary.best_reaction_ms <= summary.avg_reaction_ms + 1e-6);
      assert.equal(summary.expired, 0, 'round kinds do not use expired');
      assert.ok(summary.shots >= summary.correct, 'every correct round had a shot');
      assert.equal(summary.clicks, summary.shots);
      assert.ok(stats.spawnCount > 5, 'multiple rounds spawned');
    } else {
      assert.ok(summary.shots > 0, 'shots fired');
      assert.ok(summary.hits > 0, 'hits landed');
      assert.ok(summary.kills > 0, 'kills scored');
      assert.equal(summary.clicks, summary.shots);
      assert.ok(summary.hits <= summary.shots);
      assert.ok(summary.kills <= summary.hits, 'every kill has >= 1 hit');
      assert.equal(summary.misses, summary.shots - summary.hits);
      const acc = Math.round((100 * summary.hits / Math.max(1, summary.shots)) * 100) / 100;
      assert.ok(Math.abs(summary.accuracy - acc) <= 0.01, `accuracy formula (${summary.accuracy} vs ${acc})`);
      assert.ok(summary.max_combo > 0);
      assert.ok(summary.avg_precision >= 0 && summary.avg_precision <= 1);
      assert.ok(summary.avg_flick_error_deg >= 0 && summary.avg_flick_error_deg < 180);
      assert.ok(summary.headshots <= summary.kills);
      if (scenario.shape === 'dummy') {
        assert.ok(summary.headshots > 0, 'dummy scenario lands headshots');
        assert.ok(summary.headshot_pct > 0 && summary.headshot_pct <= 100);
      } else {
        assert.equal(summary.headshots, 0);
      }
      if (kind === 'popcorn') {
        assert.ok(summary.expired > 0, 'popcorn targets expire');
      }
      assert.ok(stats.spawnCount >= summary.kills, 'at least one spawn per kill');
    }

    // tracking / round fields stay zero outside their archetype
    if (!TRACK_KINDS.has(kind)) {
      assert.equal(summary.track_fire_ms, 0);
      assert.equal(summary.track_on_target_ms, 0);
      assert.equal(summary.track_accuracy, 0);
      assert.equal(summary.track_smoothness, 0);
    }
    if (!ROUND_KINDS.has(kind)) {
      assert.equal(summary.rounds, 0);
      assert.equal(summary.correct, 0);
      assert.equal(summary.early_clicks, 0);
      assert.equal(summary.avg_reaction_ms, 0);
    }
  });
}

// ---------------------------------------------------------------------------
// Determinism, endless, duration options, artifact
// ---------------------------------------------------------------------------

test('determinism: same seed + inputs produce an identical summary', () => {
  const scenario = byId.get('popcorn-rush');
  const a = runScenario(scenario, { seed: 4242, playerSeed: 99 });
  const b = runScenario(scenario, { seed: 4242, playerSeed: 99 });
  assert.deepEqual(a.summary, b.summary);
});

test('endless: every archetype finishes via engine.finish() with elapsed < stop time', () => {
  const reps = ['static-grid', 'flick-gate', 'popcorn-rush', 'switchyard', 'smooth-orbit',
    'reactive-strafe', 'strafe-duel', 'reflex-gate', 'color-match'];
  for (const id of reps) {
    const scenario = byId.get(id);
    const { summary } = runScenario(scenario, {
      seed: RUN_SEED, playerSeed: PLAYER_SEED, durationMs: 0, finishAtMs: 12500
    });
    assert.ok(summary, `${id} endless summary`);
    assert.equal(summary.duration_ms, 0, `${id} duration_ms=0`);
    assert.ok(summary.elapsed_ms >= 12500 && summary.elapsed_ms <= 12500 + 1000 / 240 * 2,
      `${id} endless elapsed ~12500 (got ${summary.elapsed_ms})`);
    assertFiniteTree(summary);
    assert.ok(summary.score > 0, `${id} endless score > 0`);
    assert.ok(summary.spm > 0);
    // exactly 12 full second buckets + one partial 500 ms bucket
    assert.ok(summary.segments.length === 12 || summary.segments.length === 13,
      `${id} endless segment count ${summary.segments.length}`);
  }
});

test('duration options: 15/30/60/120 s complete at exact requested elapsed', () => {
  const reps = ['static-grid', 'flick-gate', 'smooth-orbit', 'reflex-gate', 'color-match'];
  for (const id of reps) {
    const scenario = byId.get(id);
    for (const dur of [15000, 30000, 60000, 120000]) {
      const { summary } = runScenario(scenario, {
        seed: RUN_SEED, playerSeed: PLAYER_SEED, durationMs: dur
      });
      assert.equal(summary.duration_ms, dur);
      assert.equal(summary.elapsed_ms, dur, `${id} @${dur}`);
      assert.equal(summary.segments.length, dur / 1000);
      assertFiniteTree(summary);
      assert.ok(summary.score > 0, `${id} @${dur} score > 0`);
    }
  }
});

test('reference artifact: all 32 stripped summaries match the committed fixture (no rewrite by default)', () => {
  const out = {
    schema_version: 1,
    generated_by: 'tests/js/scenarios.test.mjs (node --test)',
    run_seed: RUN_SEED,
    player_seed: PLAYER_SEED,
    duration_ms: 60000,
    benchmark_order: data.benchmark_order,
    summaries: {}
  };
  for (const scenario of SCENARIOS) {
    out.summaries[scenario.id] = stripSummary(getRun(scenario).summary);
  }
  assert.equal(Object.keys(out.summaries).length, 32);
  assert.deepEqual(Object.keys(out.summaries).sort(), SCENARIOS.map((s) => s.id).sort());
  const json = JSON.stringify(out, null, 2) + '\n';
  assert.ok(json.length < 120 * 1024, `artifact size ${json.length}`);

  // Tests do not mutate the tree by default. Compare against the committed
  // fixture; only regenerate it with an explicit UPDATE_FIXTURES=1 opt-in.
  if (process.env.UPDATE_FIXTURES === '1') {
    fs.mkdirSync(path.dirname(FIXTURE_PATH), { recursive: true });
    fs.writeFileSync(FIXTURE_PATH, json, 'utf8');
  }
  assert.ok(fs.existsSync(FIXTURE_PATH),
    'committed reference fixture is missing; run UPDATE_FIXTURES=1 node --test tests/js/scenarios.test.mjs');
  const committed = JSON.parse(fs.readFileSync(FIXTURE_PATH, 'utf8'));
  assert.deepEqual(committed, out,
    'reference fixture differs from this deterministic run; regenerate with UPDATE_FIXTURES=1');
});
