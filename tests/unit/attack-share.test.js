// Attack share and efficiency (js/coach-attack-model.js): the reference state of UI-COACH-OPP (§6), carry-forward,
// on-court eligibility, blocked attacks and the observation wording.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, plain } = require('./load-browser-scripts');

const { VolleyAttackShare: A } = loadBrowserScripts('js/coach-attack-model.js');

// 25 team attacks, one per rally: [rotation, attacker, outcome]; '12' is the OPP, 'X' another attacker.
const ATTACKS = [
  [1, '12', 'KILL'],
  [1, 'X', 'KILL'],
  [1, 'X', 'IN_PLAY'],
  [1, 'X', 'ERROR'],
  [1, '12', 'IN_PLAY'],
  [2, '12', 'KILL'],
  [2, 'X', 'KILL'],
  [2, 'X', 'IN_PLAY'],
  [2, '12', 'ERROR'],
  [3, 'X', 'KILL'],
  [3, 'X', 'KILL'],
  [3, 'X', 'IN_PLAY'],
  [3, '12', 'KILL'],
  [6, 'X', 'KILL'],
  [6, '12', 'KILL'],
  [6, 'X', 'IN_PLAY'],
  [4, '12', 'KILL'],
  [4, 'X', 'KILL'],
  [4, '12', 'BLOCKED'],
  [5, 'X', 'KILL'],
  [5, 'X', 'ERROR'],
  [5, '12', 'IN_PLAY'],
  [5, 'X', 'KILL'],
  [4, 'X', 'IN_PLAY'],
  [4, '12', 'KILL'],
];
function rallies() {
  // Nine rallies without attack first: the rally axis runs to 34, as in the reference state.
  const list = [];
  for (let i = 0; i < 9; i++) list.push({ set: 3, number: i + 1, rotation: 1, onCourt: ['12', 'X'], attacks: [] });
  ATTACKS.forEach(([rotation, playerId, outcome], i) =>
    list.push({ set: 3, number: 10 + i, rotation, onCourt: ['12', 'X'], attacks: [{ playerId, outcome }] })
  );
  return list;
}
const model = plain(A.build({ rallies: rallies(), playerId: '12' }));

test('overall share and efficiency of the reference state', () => {
  const o = model.overall;
  assert.deepEqual([o.attempts, o.team, o.kills, o.errors, o.blocked, o.inPlay], [10, 25, 6, 1, 1, 2]);
  assert.equal(A.pctText(o.share), '40 %');
  assert.equal(A.pctText(o.efficiency, true), '+40 %');
  assert.equal(model.rallyCount, 34);
});

test('recent window is the latest 10 team attacks, with its small-sample flag', () => {
  const r = model.recent;
  assert.deepEqual([r.team, r.attempts, r.collecting, r.small], [10, 4, false, true]);
  assert.equal(A.pctText(r.share), '40 %');
  assert.equal(A.pctText(r.efficiency, true), '+25 %');
  assert.deepEqual(model.observation, { key: 'stableLower' });
});

test('rotation rows, last five attacks and the chart series', () => {
  assert.deepEqual(
    model.byRotation.map((x) => [x.rotation, x.attempts, x.team, A.pctText(x.efficiency, true)]),
    [
      [1, 2, 5, '+50 %'],
      [2, 2, 4, '0 %'],
      [3, 1, 4, '+100 %'],
      [4, 3, 5, '+33 %'],
      [5, 1, 4, '0 %'],
      [6, 1, 3, '+100 %'],
    ]
  );
  assert.deepEqual(model.lastAttacks, ['KILL', 'KILL', 'BLOCKED', 'IN_PLAY', 'KILL']);
  // No point before the first attack; the end of the series is the overall value, not the recent one.
  assert.equal(model.series[0].share, null);
  const end = model.series[model.series.length - 1];
  assert.deepEqual([end.index, A.pctText(end.share), A.pctText(end.efficiency, true)], [34, '40 %', '+40 %']);
  assert.deepEqual(model.spans[0], { rotation: 1, set: 3, start: 1, end: 14 });
});

test('a rally without attack carries the values forward; off-court rallies are not counted', () => {
  const list = [
    { set: 1, number: 1, rotation: 1, onCourt: ['12'], attacks: [{ playerId: '12', outcome: 'KILL' }] },
    { set: 1, number: 2, rotation: 1, onCourt: ['12'], attacks: [] },
    { set: 1, number: 3, rotation: 2, onCourt: ['7'], attacks: [{ playerId: '7', outcome: 'KILL' }] },
  ];
  const m = plain(A.build({ rallies: list, playerId: '12' }));
  assert.deepEqual(
    m.series.map((x) => [x.share, x.efficiency]),
    [
      [1, 1],
      [1, 1],
      [1, 1],
    ]
  );
  assert.deepEqual([m.overall.team, m.recent.collecting], [1, true]);
  assert.deepEqual(m.observation, { key: 'none' });
  const empty = plain(A.build({ rallies: [], playerId: '12' }));
  assert.deepEqual([empty.overall.share, empty.overall.efficiency, A.pctText(null)], [null, null, 'NA']);
});

test('attacks of a rally: point, error, continue, and a continue followed by a block point of A', () => {
  const attacks = plain(
    A.attacksOf([
      { player: 12, action: 'attack', result: 'neutral' },
      { player: 'A', action: 'block', result: 'point' },
      { player: 9, action: 'attack', result: 'point' },
      { player: 9, action: 'reception', result: 'neutral' },
      { player: 'A', action: 'attack', result: 'point' },
      { player: 7, action: 'attack', result: 'error' },
      { player: 7, action: 'attack', result: 'neutral' },
    ])
  );
  assert.deepEqual(attacks, [
    { playerId: '12', outcome: 'BLOCKED' },
    { playerId: '9', outcome: 'KILL' },
    { playerId: '7', outcome: 'ERROR' },
    { playerId: '7', outcome: 'IN_PLAY' },
  ]);
});

test('chart axis: 0 to +100 while efficiency stays positive, down to the lowest efficiency otherwise', () => {
  const axis = (effs) => plain(A.axis(effs.map((efficiency) => ({ efficiency }))));
  assert.deepEqual(axis([null, 0.5, 0, 1]), { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1] });
  assert.deepEqual(axis([0.4, -0.1]), { min: -0.25, max: 1, ticks: [-0.25, 0, 0.25, 0.5, 0.75, 1] });
  assert.deepEqual(axis([-0.6]), { min: -0.75, max: 1, ticks: [-0.75, -0.5, 0, 0.5, 1] });
  assert.deepEqual(axis([-1]), { min: -1, max: 1, ticks: [-1, -0.5, 0, 0.5, 1] });
  assert.deepEqual(axis([]), { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1] });
});
