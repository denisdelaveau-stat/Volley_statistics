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
  assert.deepEqual(
    [A.pctText(o.killPct), A.pctText(o.othersKillPct), A.pctText(o.teamKillPct)],
    ['60 %', '53 %', '56 %']
  );
  assert.equal(A.pctText(o.share), '40 %');
  assert.equal(A.pctText(o.efficiency, true), '+40 %');
  assert.equal(model.rallyCount, 34);
});

test('recent block: share over the latest 10 team attacks, efficiency over the latest 10 attempts', () => {
  const r = model.recent;
  assert.deepEqual(
    [r.team, r.attempts, r.collecting, r.effAttempts, r.effCollecting, r.small],
    [10, 4, false, 10, false, false]
  );
  assert.equal(A.pctText(r.share), '40 %');
  assert.equal(A.pctText(r.efficiency, true), '+40 %');
  assert.equal(A.pctText(r.killPct), '60 %');
  assert.deepEqual(model.trends, { share: 'stable', efficiency: 'stable', killPct: 'stable' });
});

test('rolling curves: partial until the windows are full, the last point equals the recent block', () => {
  // Rally 22 = 13th team attack, 5th attempt of #12 (K, IP, K, E, K).
  const p = model.series[21];
  assert.deepEqual(
    [A.pctText(p.rollShare), p.rollShareFull, A.pctText(p.rollEfficiency, true), p.rollEfficiencyFull],
    ['40 %', true, '+40 %', false]
  );
  const end = model.series[model.series.length - 1];
  assert.deepEqual([end.rollShare, end.rollEfficiency], [model.recent.share, model.recent.efficiency]);
  // The efficiency window slides: two errors then ten kills give +100 % rolling, +67 % cumulative.
  const outcomes = ['ERROR', 'ERROR'].concat(Array(10).fill('KILL'));
  const list = outcomes.map((outcome, i) => ({
    set: 1,
    number: i + 1,
    rotation: 1,
    onCourt: ['12'],
    attacks: [{ playerId: '12', outcome }],
  }));
  const last = plain(A.build({ rallies: list, playerId: '12' })).series[11];
  assert.deepEqual([A.pctText(last.rollEfficiency, true), A.pctText(last.efficiency, true)], ['+100 %', '+67 %']);
  // Trend arrows: recent against the whole period (efficiency and % points ±10 points).
  const trends = plain(A.build({ rallies: list, playerId: '12' })).trends;
  assert.deepEqual([trends.efficiency, trends.killPct], ['up', 'up']);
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
  assert.deepEqual(m.trends, { share: null, efficiency: null, killPct: null });
  const empty = plain(A.build({ rallies: [], playerId: '12' }));
  assert.deepEqual([empty.overall.share, empty.overall.efficiency, A.pctText(null)], [null, null, 'NA']);
});

test('attacks of a rally: point, error, continue, a continue followed by a block point of A, and the phase', () => {
  const actions = [
    { player: 12, action: 'attack', result: 'neutral' },
    { player: 'A', action: 'block', result: 'point' },
    { player: 9, action: 'attack', result: 'point' },
    { player: 9, action: 'reception', result: 'neutral' },
    { player: 'A', action: 'attack', result: 'point' },
    { player: 7, action: 'attack', result: 'error' },
    { player: 7, action: 'attack', result: 'neutral' },
  ];
  assert.deepEqual(plain(A.attacksOf(actions, true)), [
    { playerId: '12', outcome: 'BLOCKED', phase: 'SIDE_OUT' },
    { playerId: '9', outcome: 'KILL', phase: 'TRANSITION' },
    { playerId: '7', outcome: 'ERROR', phase: 'TRANSITION' },
    { playerId: '7', outcome: 'IN_PLAY', phase: 'TRANSITION' },
  ]);
  assert.equal(plain(A.attacksOf(actions, false))[0].phase, 'TRANSITION');
});

test('team reference, small rotation samples, side-out / transition and sets', () => {
  const o = model.overall;
  assert.deepEqual(
    [o.others, A.pctText(o.othersEfficiency, true), A.pctText(o.teamEfficiency, true)],
    [15, '+40 %', '+40 %']
  );
  assert.deepEqual(
    model.byRotation.map((x) => x.small),
    [true, true, true, false, true, true]
  );
  const list = [
    {
      set: 1,
      number: 1,
      rotation: 1,
      onCourt: ['12'],
      attacks: [
        { playerId: '12', outcome: 'KILL', phase: 'SIDE_OUT' },
        { playerId: '12', outcome: 'ERROR', phase: 'TRANSITION' },
      ],
    },
    {
      set: 2,
      number: 1,
      rotation: 2,
      onCourt: ['12'],
      attacks: [{ playerId: '9', outcome: 'KILL', phase: 'TRANSITION' }],
    },
  ];
  const m = plain(A.build({ rallies: list, playerId: '12' }));
  assert.deepEqual(
    [m.byPhase.sideOut.attempts, m.byPhase.sideOut.team, m.byPhase.transition.attempts, m.byPhase.transition.team],
    [1, 1, 1, 2]
  );
  assert.deepEqual(
    m.bySet.map((x) => [x.set, x.attempts, x.team]),
    [
      [1, 2, 2],
      [2, 0, 1],
    ]
  );
});

test('chart axis: 0 to +100 while efficiency stays positive, down to the lowest efficiency otherwise', () => {
  const axis = (effs) => plain(A.axis(effs.map((efficiency) => ({ efficiency }))));
  assert.deepEqual(axis([null, 0.5, 0, 1]), { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1] });
  assert.deepEqual(axis([0.4, -0.1]), { min: -0.25, max: 1, ticks: [-0.25, 0, 0.25, 0.5, 0.75, 1] });
  assert.deepEqual(axis([-0.6]), { min: -0.75, max: 1, ticks: [-0.75, -0.5, 0, 0.5, 1] });
  assert.deepEqual(axis([-1]), { min: -1, max: 1, ticks: [-1, -0.5, 0, 0.5, 1] });
  assert.deepEqual(axis([]), { min: 0, max: 1, ticks: [0, 0.25, 0.5, 0.75, 1] });
});

test('capture coverage: a warning when almost no attack is recorded « en jeu »', () => {
  assert.deepEqual(model.coverage, { team: 25, inPlay: 7, ratio: 0.28, partial: false });
  const decisive = Array.from({ length: 12 }, (_, i) => ({
    set: 1,
    number: i + 1,
    rotation: 1,
    onCourt: ['12'],
    attacks: [{ playerId: i % 2 ? '12' : '9', outcome: i % 3 ? 'KILL' : 'ERROR' }],
  }));
  assert.deepEqual(plain(A.build({ rallies: decisive, playerId: '12' })).coverage, {
    team: 12,
    inPlay: 0,
    ratio: 0,
    partial: true,
  });
  assert.equal(plain(A.build({ rallies: decisive.slice(0, 9), playerId: '12' })).coverage.partial, false);
});
