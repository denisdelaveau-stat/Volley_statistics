// Duel model (js/coach-duel-model.js, spec docs/specs/UI-PLAYER-CARD.md 4.15, -129 to -133): which side is higher, by how
// much, with how many chevrons and in which status colour; equality, workload and missing values.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts } = require('./load-browser-scripts');

const { VolleyDuel: D } = loadBrowserScripts('js/coach-duel-model.js');
const m = (value, status, extra) =>
  Object.assign({ value, status: status || 'good', evaluated: true, unit: '%', kind: 'PERFORMANCE' }, extra);

test('the chevrons follow the gap: 1 from 2 points, 2 from 5, 3 from 10, equality under 2 (-130)', () => {
  const d = (a, b) => D.difference(m(a), m(b));
  assert.equal(d(50, 49).kind, 'equal');
  assert.equal(d(50, 49).limit, 2);
  assert.equal(d(50, 48).chevrons, 1);
  assert.equal(d(50, 46).chevrons, 1);
  assert.equal(d(50, 45).chevrons, 2);
  assert.equal(d(50, 41).chevrons, 2);
  assert.equal(d(50, 40).chevrons, 3);
  assert.equal(d(80, 20).chevrons, 3);
});

test('the chevrons point toward the higher value, A on the left and B on the right (-129)', () => {
  assert.equal(D.difference(m(60), m(40)).higher, 'A');
  assert.equal(D.difference(m(40), m(60)).higher, 'B');
  assert.equal(D.difference(m(50), m(50)).higher, null);
  assert.equal(D.difference(m(60), m(40)).gap, 20);
});

test('the colour is the status of the higher value, grey without a threshold rule (-131)', () => {
  assert.equal(D.difference(m(60, 'good'), m(40, 'difficulty')).status, 'good');
  assert.equal(D.difference(m(40, 'difficulty'), m(60, 'watch')).status, 'watch');
  assert.equal(D.difference(m(60, 'neutral'), m(40, 'good')).status, 'neutral');
  assert.equal(D.difference(m(60, 'good', { evaluated: false }), m(40)).status, 'neutral');
});

test('a WORKLOAD indicator shows a grey gap and no chevron (-132)', () => {
  const r = D.difference(m(40, 'neutral', { kind: 'WORKLOAD' }), m(30, 'neutral', { kind: 'WORKLOAD' }));
  assert.equal(r.kind, 'workload');
  assert.equal(r.chevrons, 0);
  assert.equal(r.status, 'neutral');
  assert.equal(r.gap, 10);
});

test('a side without data shows neither chevron nor gap, never a zero (-133)', () => {
  assert.equal(D.difference(m(null), m(40)).kind, 'none');
  assert.equal(D.difference(m(40), m(null)).kind, 'none');
  assert.equal(D.difference(m(null), m(null)).chevrons, 0);
  assert.equal(D.difference(m(null), m(40)).gap, null);
});

test('blocks per set use their own steps (0.1, 0.25, 0.5) (-130)', () => {
  const s = (v) => m(v, 'good', { unit: '/set', metricId: 'blockImpact' });
  assert.equal(D.difference(s(1.0), s(0.95)).kind, 'equal');
  assert.equal(D.difference(s(1.0), s(0.85)).chevrons, 1);
  assert.equal(D.difference(s(1.0), s(0.7)).chevrons, 2);
  assert.equal(D.difference(s(1.0), s(0.4)).chevrons, 3);
  assert.equal(D.difference(s(1.0), s(0.4)).unit, '/set');
});

test('a rally is filed under the score before it, and the end of a set counts it again', () => {
  const rallies = [],
    states = [];
  const play = (set, scoreA, scoreB, state) => {
    rallies.push({ set, scoreA, scoreB });
    states.push(state);
  };
  play(1, 0, 1, 'point'); // 0-0 before: close
  play(1, 0, 3, 'fault'); // 0-1: close
  play(1, 1, 3, 'point'); // 0-3: behind
  play(1, 20, 12, 'idle'); // reaches 20: the next rallies are the end of the set
  play(1, 21, 12, 'point'); // 20-12: ahead, end of set
  play(2, 1, 0, 'fault'); // a new set starts at 0-0: close
  const m = D.moments(rallies, states);
  assert.deepEqual({ ...m.close }, { played: 4, points: 1, faults: 2 });
  assert.deepEqual({ ...m.behind }, { played: 1, points: 1, faults: 0 });
  assert.deepEqual({ ...m.ahead }, { played: 1, points: 1, faults: 0 });
  assert.deepEqual({ ...m.money }, { played: 1, points: 1, faults: 0 });
});

test('a rally off the court or outside the period is not counted', () => {
  const rallies = [
    { set: 1, scoreA: 1, scoreB: 0 },
    { set: 1, scoreA: 2, scoreB: 0 },
  ];
  assert.equal(D.moments(rallies, ['off', 'point']).close.played, 1);
  assert.equal(D.moments(rallies, ['point', 'point'], (r, i) => i > 0).close.played, 1);
  assert.equal(D.moments([], []).money.played, 0);
});

test('the balls of a setter are counted by the role of the hitter', () => {
  const roles = { 4: 'oh', 9: 'oh', 5: 'mb', 10: 'opp', 7: 'setter' };
  const out = D.setting({ byPlayer: { 4: 3, 9: 2, 5: 4, 10: 1, 7: 1 } }, (n) => roles[n]);
  assert.deepEqual({ ...out }, { oh: 5, mb: 4, opp: 1, other: 1 });
});

test('the end of the set starts at 10 in the deciding set given by the match format', () => {
  const rallies = [
    { set: 3, scoreA: 10, scoreB: 8 },
    { set: 3, scoreA: 11, scoreB: 8 },
  ];
  assert.equal(D.moments(rallies, ['point', 'point']).money.played, 0, 'set 3 of a best-of-5 match is played to 25');
  assert.equal(D.moments(rallies, ['point', 'point'], null, 3).money.played, 1, 'set 3 of a best-of-3 match');
});
