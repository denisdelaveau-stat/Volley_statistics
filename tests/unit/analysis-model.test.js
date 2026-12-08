// Analysis model (js/coach-analysis-model.js, spec docs/specs/UI-COACH-ANALYSIS.md 4.4 and 6.2 to 6.6): the normalisation with
// the staff reference at 60, participation, confidence, and the best level of each action.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, fixture } = require('./load-browser-scripts');

const ctx = loadBrowserScripts(
  'statistics/adapter.js',
  'js/shared-domain.js',
  'js/index-rotation.js',
  'coach-live-config.js',
  'js/coach-attack-model.js',
  'js/shared-player-model.js',
  'js/coach-roster-model.js',
  'js/coach-analysis-model.js'
);
const { VolleyAnalysis: A, VolleyStatsAdapter: S } = ctx;

test('the actions are in the fixed order: attack, block, defence, serve, set, reception (-18)', () => {
  assert.deepEqual(Array.from(A.ACTIONS.map((a) => a.id)), ['a', 'b', 'd', 's', 'p', 'r']);
});

test('the staff reference is always 60, the floor 0 and the ceiling 100, linear in between (-21, 6.3)', () => {
  const lim = [27.5, 17.5]; // attack of an outside hitter
  assert.equal(A.normalise(27.5, lim), 60);
  assert.equal(A.normalise(7.5, lim), 0, 'floor = orange − one band');
  assert.equal(A.normalise(-40, lim), 0, 'under the floor');
  assert.equal(A.normalise(47.5, lim), 100, 'ceiling = green + two bands');
  assert.equal(A.normalise(80, lim), 100, 'clamped');
  assert.equal(A.normalise(17.5, lim), 30, 'half way between the floor and the reference');
  assert.equal(A.normalise(37.5, lim), 80, 'half way between the reference and the ceiling');
  assert.ok(A.normalise(80, lim, true) > 100, 'the ranking keeps going above the ceiling (6.6)');
  assert.equal(A.normalise(null, lim), null);
  assert.equal(A.normalise(10, null), null);
});

test('serve and set use their proposed limits, the others the preset by position', () => {
  assert.deepEqual(Array.from(A.limits('serveEffectiveness', 'oh')), [10, 0]);
  assert.deepEqual(Array.from(A.limits('attackEfficiency', 'oh')), [27.5, 17.5]);
  assert.deepEqual(Array.from(A.limits('attackEfficiency', 'mb')), [35, 25]);
  assert.equal(A.limits('attackEfficiency', 'libero'), null, 'a libero has no attack rule');
});

test('cells and best level on a real match: participation, confidence and the 6.6 rules', () => {
  const data = S.toCoachData(fixture('statistics/data/match_record_reference.json'));
  const roster = data.match.team.roster;
  const hitters = roster.filter((p) => ['oh', 'opp'].includes(String(p.position).toLowerCase()));
  const numbers = (hitters.length >= 2 ? hitters : roster).slice(0, 3).map((p) => p.number);
  const out = A.analyse(data, { kind: 'match' }, numbers);
  assert.equal(out.players.length, numbers.length);
  out.players.forEach((p) => {
    assert.equal(Object.keys(p.cells).join(''), 'abdspr');
    A.ACTIONS.forEach((a) => {
      const c = p.cells[a.id];
      assert.ok(['NORMAL', 'LOW_SAMPLE', 'INSUFFICIENT'].includes(c.confidence));
      if (!c.participates) assert.equal(c.value, null, 'an action he does not take part in has no value');
      if (c.nv != null) assert.ok(c.nv >= 0 && c.nv <= 100, 'normalised value clamped');
    });
  });
  // Best level: only with two eligible players, never an INSUFFICIENT player.
  Object.keys(out.best).forEach((id) => {
    const b = out.best[id];
    assert.ok(b.numbers.length >= 1);
    b.numbers.forEach((n) => {
      const c = out.players.find((p) => String(p.number) === String(n)).cells[id];
      assert.notEqual(c.confidence, 'INSUFFICIENT');
      if (!b.low) assert.equal(c.confidence, 'NORMAL', 'the pool is the players of normal sample first');
    });
  });
});

test('best level: ties within 3 points, pool of normal samples first, none under two eligible players (6.6)', () => {
  const mk = (number, rank, confidence) => ({ number, participates: true, value: 1, rank, confidence });
  // The best is the maximum; every player within 3 points of it is a best too.
  assert.deepEqual(
    Array.from(A.bestOf([mk(1, 80, 'NORMAL'), mk(2, 78, 'NORMAL'), mk(3, 70, 'NORMAL')]).numbers),
    [1, 2]
  );
  assert.equal(A.bestOf([mk(1, 80, 'NORMAL'), mk(2, 78, 'NORMAL')]).low, false);
  // The pool is the players of normal sample; a higher low-sample value does not win over them.
  const pooled = A.bestOf([mk(1, 95, 'LOW_SAMPLE'), mk(2, 60, 'NORMAL'), mk(3, 55, 'NORMAL')]);
  assert.deepEqual(Array.from(pooled.numbers), [2]);
  assert.equal(pooled.low, false);
  // Without any normal sample the best is chosen among all eligible players and flagged low (dashed frame).
  const low = A.bestOf([mk(1, 90, 'LOW_SAMPLE'), mk(2, 70, 'LOW_SAMPLE')]);
  assert.deepEqual([Array.from(low.numbers), low.low], [[1], true]);
  // An INSUFFICIENT player is never framed, and a single eligible player gives no best.
  assert.equal(A.bestOf([mk(1, 90, 'NORMAL'), mk(2, 99, 'INSUFFICIENT')]), null);
  assert.equal(
    A.bestOf([
      { number: 1, participates: false, value: null, rank: null, confidence: 'INSUFFICIENT' },
      mk(2, 50, 'NORMAL'),
    ]),
    null
  );
  // Two values above the ceiling are still separated by the uncapped rank.
  assert.deepEqual(Array.from(A.bestOf([mk(1, 130, 'NORMAL'), mk(2, 110, 'NORMAL')]).numbers), [1]);
});

test('team value of an action: the sample-weighted indicator of the team players who take part in it (-28)', () => {
  const data = S.toCoachData(fixture('statistics/data/match_record_reference.json'));
  const all = data.match.team.roster.map((p) => p.number);
  const out = A.analyse(data, { kind: 'match' }, all.slice(0, 2), all);
  assert.ok(out.team.a && Number.isFinite(out.team.a.value), 'the team has an attack value');
  const alone = A.analyse(data, { kind: 'match' }, all.slice(0, 2), []);
  assert.deepEqual(Object.keys(alone.team), [], 'without team players there is no team value');
  // The weighted mean stays between the lowest and the highest player value.
  const values = A.analyse(data, { kind: 'match' }, all)
    .players.map((p) => p.cells.a)
    .filter((c) => c.participates && c.value != null && c.n > 0)
    .map((c) => c.value);
  assert.ok(out.team.a.value >= Math.min(...values) - 1e-9 && out.team.a.value <= Math.max(...values) + 1e-9);
});
