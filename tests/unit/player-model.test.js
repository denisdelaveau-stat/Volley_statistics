// Player model (js/shared-player-model.js, spec docs/specs/UI-PLAYER-CARD.md 4.2 and 4.14): counts per scope, a
// substitute, the libero, missing contacts, determinism, the NAIA worked examples and the K1 / K2 / K3 tiers.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, fixture, plain } = require('./load-browser-scripts');

const ctx = loadBrowserScripts(
  'statistics/adapter.js',
  'js/shared-domain.js',
  'js/index-rotation.js',
  'coach-live-config.js',
  'js/coach-attack-model.js',
  'js/shared-player-model.js'
);
const { VolleyPlayer: V, VolleyStatsAdapter: A, VolleyRotation: R } = ctx;

const CAPTURE = 'capture-v1';
const UNIFIED = 'statistics/data/match_record_reference.json';
const POINT_ACTIONS = ['attack', 'block', 'service'];

// Rallies of a Capture v1 match, as js/coach-core.js buildRallies: events up to the one that ends the rally, with the
// line-up and the serving side replayed by the rotation engine.
function withRallies(data) {
  const sets = {};
  data.events.forEach((e) => (sets[+e.set || 1] = sets[+e.set || 1] || []).push(e));
  const rallies = [];
  Object.keys(sets)
    .map(Number)
    .sort((a, b) => a - b)
    .forEach((setNo) => {
      const steps = R.trace(data.match, sets[setNo], setNo).steps;
      let pending = [],
        lineup = null,
        number = 0;
      sets[setNo].forEach((e, i) => {
        if (!pending.length) lineup = Object.assign({}, steps[i].rot);
        pending.push(e);
        if (!e.winningTeam) return;
        rallies.push({
          set: setNo,
          number: ++number,
          actions: pending,
          winner: e.winningTeam,
          scoreA: +e.scoreA || 0,
          scoreB: +e.scoreB || 0,
          serving: steps[i].serving,
          phase: steps[i].serving === 'A' ? 'serve' : 'receive',
          rotation: 'p1',
          lineup,
          onCourt: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].map((z) => lineup[z]),
        });
        pending = [];
      });
    });
  data.rallies = rallies;
  return data;
}
function captureData() {
  return withRallies(A.toCoachData(fixture(CAPTURE)));
}
function unifiedData() {
  return A.toCoachData(fixture(UNIFIED));
}
function mine(data, number, filter) {
  return data.events.filter((e) => String(e.player) === String(number) && e.action !== 'substitution' && filter(e));
}
function assertNoNaN(value, path = 'stats') {
  if (typeof value === 'number') assert.ok(Number.isFinite(value), `${path} is a finite number`);
  else if (value && typeof value === 'object') Object.keys(value).forEach((k) => assertNoNaN(value[k], `${path}.${k}`));
}

// A hand-built explicit-context source: one rally per action list, players on court given by `onCourt`.
function source(roster, rallyActions, extra = {}) {
  const rallies = rallyActions.map((actions, i) => ({
    set: actions.set || 1,
    number: i + 1,
    actions: actions.list || actions,
    winner: 'team1',
    scoreA: i + 1,
    scoreB: 0,
    serving: 'A',
    phase: 'serve',
    rotation: 'p1',
    onCourt: roster.map((p) => p.number),
  }));
  return Object.assign(
    {
      explicitContext: true,
      match: { currentSet: 1, team: { roster }, subs: [] },
      rallies,
      events: [].concat(...rallies.map((r) => r.actions)),
    },
    extra
  );
}
function act(player, action, result, more = {}) {
  return Object.assign({ player, action, result, set: 1 }, more);
}
function repeat(n, make) {
  return Array.from({ length: n }, (_, i) => make(i));
}

test('points, errors and delta follow DOM-STATS-11 for every player and every scope of the test match', () => {
  for (const data of [captureData(), unifiedData()]) {
    const sets = [...new Set(data.events.map((e) => +e.set || 1))];
    for (const p of data.match.team.roster) {
      const scopes = [{ kind: 'match' }, ...sets.map((set) => ({ kind: 'set', set }))];
      for (const scope of scopes) {
        const s = V.stats(data, p.number, scope);
        const inScope = (e) => scope.kind === 'match' || (+e.set || 1) === scope.set;
        const points = mine(
          data,
          p.number,
          (e) => inScope(e) && e.result === 'point' && POINT_ACTIONS.includes(e.action)
        );
        const errors = mine(data, p.number, (e) => inScope(e) && e.result === 'error');
        assert.equal(s.points, points.length, `#${p.number} points ${scope.kind}${scope.set || ''}`);
        assert.equal(s.errors, errors.length, `#${p.number} errors ${scope.kind}${scope.set || ''}`);
        assert.equal(s.delta, s.points - s.errors);
        assertNoNaN(plain(s));
      }
      const perSet = V.stats(data, p.number, { kind: 'match' }).perSet;
      assert.equal(
        perSet.reduce((a, x) => a + x.points, 0),
        V.stats(data, p.number, { kind: 'match' }).points,
        `#${p.number} per set adds up to the match`
      );
    }
  }
});

test('« 10 DERNIERS » covers the last 10 rallies of the match', () => {
  const data = captureData();
  const last = data.rallies.slice(-10);
  const ids = new Set(last.flatMap((r) => r.actions));
  for (const p of data.match.team.roster) {
    const s = V.stats(data, p.number, { kind: 'last10' });
    const expected = [...ids].filter(
      (e) => String(e.player) === String(p.number) && e.result === 'point' && POINT_ACTIONS.includes(e.action)
    ).length;
    assert.equal(s.points, expected, `#${p.number}`);
    assert.equal(s.rallies.length, 10);
  }
});

test('a substitute and the libero have their own figures, never an error', () => {
  const data = captureData();
  // #16 (opposite) comes in for #09 in sets 2 and 3 of the reference match.
  const sub = V.stats(data, 16, { kind: 'match' });
  assert.equal(sub.number, 16);
  assert.deepEqual(
    plain(sub.substitutions).map((x) => [x.set, x.in, x.out, x.entered]),
    [
      [2, 16, 9, true],
      [3, 16, 9, true],
    ]
  );
  assert.deepEqual(
    plain(V.stats(data, 9, { kind: 'match' }).substitutions).map((x) => x.entered),
    [false, false]
  );

  const libero = V.stats(data, 1, { kind: 'match' });
  assert.equal(libero.role, 'L');
  assert.equal(libero.metrics.attackEfficiency.offered, false);
  assert.equal(libero.metrics.attackEfficiency.status, 'neutral');
  assert.equal(libero.metrics.receptionQuality.offered, true);
  assert.equal(V.identity(data, 1).role, 'L');
});

test('a player without action has zero counts and null values with a reason', () => {
  const data = captureData();
  const s = V.stats(data, 99, { kind: 'match' });
  assert.deepEqual([s.points, s.errors, s.actions], [0, 0, 0]);
  assert.equal(s.attack.efficiency, null);
  assert.equal(s.reasons.attackEfficiency, 'NO_ACTION');
  assert.equal(s.metrics.attackEfficiency.sample, 'insufficient');
  assert.equal(s.alert, null);
  assertNoNaN(plain(s));
});

test('capture without intermediate contacts: curves are null with their reason, counts stay', () => {
  const data = captureData();
  const attacker = data.match.team.roster.find((p) => mine(data, p.number, (e) => e.action === 'attack').length > 2);
  const s = V.stats(data, attacker.number, { kind: 'match' });
  assert.equal(s.attack.curve.points, null);
  assert.equal(s.attack.curve.reason, 'NO_INTERMEDIATE_CONTACTS');
  assert.ok(s.attack.attempts > 0);
  // Zones are inferred for an OH, an OPP or an MB only (« Où il marque »); the reception link is never recorded.
  if (['oh', 'opp', 'mb'].includes(attacker.position)) assert.equal(s.zones.inferred, true);
  else assert.equal(s.reasons.zones, 'NOT_FOR_POSITION');
  // The receptions are graded by their result (Point 2, Continue 1, Erreur 0): the pressure panel has its groups.
  assert.equal(s.pressure.graded, true);
});

test('explicit context (unified v2): curves are drawn for a player who attacks', () => {
  const data = unifiedData();
  const attacker = data.match.team.roster.find((p) => mine(data, p.number, (e) => e.action === 'attack').length > 2);
  const s = V.stats(data, attacker.number, { kind: 'match' });
  assert.ok(Array.isArray(s.attack.curve.points) && s.attack.curve.points.length > 0);
  assert.ok(s.attack.lastFive.length > 0 && s.attack.lastFive.length <= 5);
  assert.ok(s.perRotation, 'rotation rows come from VolleyAttackShare');
});

test('results are frozen, memoised and deterministic', () => {
  const data = captureData();
  const a = V.stats(data, 1, { kind: 'set', set: 1 });
  assert.equal(V.stats(data, 1, { kind: 'set', set: 1 }), a, 'memoised for the same source');
  assert.ok(Object.isFrozen(a) && Object.isFrozen(a.attack));
  assert.deepEqual(plain(V.stats(captureData(), 1, { kind: 'set', set: 1 })), plain(a), 'same input, same output');
  data.events = data.events.slice(0, 20);
  assert.notEqual(V.stats(data, 1, { kind: 'set', set: 1 }), a, 'recomputed when the events change');
});

test('NAIA MEN worked examples (DOM-THRESHOLDS)', () => {
  // OH attack: 4 ✓, 2 ✕, 4 O = +20 % → orange (rule 27.5 / 17.5), standard sample.
  const oh = [{ number: 1, name: 'OH', position: 'oh' }];
  let s = V.stats(
    source(oh, [
      ...repeat(4, () => [act(1, 'attack', 'point')]),
      ...repeat(2, () => [act(1, 'attack', 'error')]),
      ...repeat(4, () => [act(1, 'attack', 'continue')]),
    ]),
    1,
    { kind: 'match' }
  );
  assert.equal(s.attack.efficiency, 20);
  assert.equal(s.attack.status, 'watch');
  assert.equal(s.attack.sample, 'standard');

  // Libero reception: 14 perfect, 9 playable, 2 errors of 25 = 56 % green with the 8 % error warning.
  const lib = [{ number: 8, name: 'L', position: 'libero' }];
  s = V.stats(
    source(lib, [
      ...repeat(14, () => [act(8, 'reception', 'point')]),
      ...repeat(9, () => [act(8, 'reception', 'continue')]),
      ...repeat(2, () => [act(8, 'reception', 'error')]),
    ]),
    8,
    { kind: 'match' }
  );
  assert.equal(s.reception.quality, 56);
  assert.equal(s.reception.status, 'good');
  assert.equal(s.metrics.receptionQuality.warning, true);

  // Setter defence: 9 of 11 kept in play (6 ✓ and 3 O) = 81.8 % green; only the 2 faults count against it.
  const setter = [{ number: 20, name: 'S', position: 'setter' }];
  s = V.stats(
    source(setter, [
      ...repeat(6, () => [act(20, 'defense', 'point')]),
      ...repeat(3, () => [act(20, 'defense', 'continue')]),
      ...repeat(2, () => [act(20, 'defense', 'error')]),
    ]),
    20,
    { kind: 'match' }
  );
  assert.equal(Math.round(s.defence.quality * 10) / 10, 81.8);
  assert.equal(s.defence.status, 'good');

  // MB: 2 block points over 2 sets = 1.00 per set, green with a low sample.
  const mb = [{ number: 4, name: 'MB', position: 'mb' }];
  s = V.stats(
    source(mb, [
      { set: 1, list: [act(4, 'block', 'point', { set: 1 })] },
      { set: 2, list: [act(4, 'block', 'point', { set: 2 })] },
    ]),
    4,
    { kind: 'match' }
  );
  assert.equal(s.block.perSet, 1);
  assert.equal(s.block.status, 'good');
  assert.equal(s.block.sample, 'low');
});

test('a blocked attack counts in the net efficiency only (« Efficacité nette »)', () => {
  const roster = [{ number: 11, name: 'OPP', position: 'opp' }];
  const s = V.stats(
    source(roster, [
      [act(11, 'attack', 'point')],
      [act(11, 'attack', 'point')],
      [act(11, 'attack', 'continue'), act('A', 'block', 'point')],
      [act(11, 'attack', 'continue')],
    ]),
    11,
    { kind: 'match' }
  );
  assert.equal(s.attack.blocked, 1);
  assert.equal(s.attack.efficiency, 50);
  assert.equal(s.attack.netEfficiency, 25);
  assert.deepEqual(
    plain(s.lastAttacks).map((a) => a.outcome),
    ['KILL', 'KILL', 'BLOCKED', 'IN_PLAY']
  );
});

test('setter indicators: set quality and attack on sets', () => {
  const roster = [
    { number: 20, name: 'S', position: 'setter' },
    { number: 1, name: 'OH', position: 'oh' },
  ];
  const s = V.stats(
    source(roster, [
      [act(20, 'set', 'point'), act(1, 'attack', 'point')],
      [act(20, 'set', 'continue'), act(1, 'attack', 'error')],
      [act(20, 'set', 'point'), act(1, 'attack', 'continue')],
      [act(20, 'set', 'point')], // not followed by an attack: not eligible
    ]),
    20,
    { kind: 'match' }
  );
  assert.equal(s.metrics.setQuality.counts.n, 3);
  assert.equal(Math.round(s.metrics.setQuality.value), 67); // 2 good sets of 3
  assert.equal(s.metrics.attackOnSets.value, 0); // (1 − 1) / 3
  assert.equal(s.mainSkill, 'set');
});

test('set quality reads the recorded quality; without any it is not available, never 0 %', () => {
  const roster = [
    { number: 20, name: 'S', position: 'setter' },
    { number: 1, name: 'OH', position: 'oh' },
  ];
  const rally = (result, quality) => [{ ...act(20, 'set', result), quality }, act(1, 'attack', 'continue')];
  const of = (rallies) => V.stats(source(roster, rallies), 20, { kind: 'match' }).metrics.setQuality;
  const graded = of([rally('continue', 'perfect'), rally('continue', 'positive'), rally('continue', 'poor')]);
  assert.equal(Math.round(graded.value), 67);
  assert.equal(of([rally('continue'), rally('error')]).value, null);
});

test('reception has three levels: 0 point lost, 1 poor and still in play, 2 good', () => {
  assert.equal(V.receptionGrade({ result: 'continue', quality: 'negative' }), 1);
  assert.equal(V.receptionGrade({ result: 'error', quality: 'negative' }), 0);
  assert.equal(V.receptionGrade({ result: 'point', quality: 'perfect' }), 2);
  assert.equal(V.receptionGrade({ result: 'point' }), 2);
  assert.equal(V.receptionGrade({ result: 'continue' }), 1);
  assert.equal(V.receptionGrade({ result: 'error' }), 0);
});

test('involvement is a share of the team actions while the player is on court', () => {
  const roster = [
    { number: 1, name: 'OH', position: 'oh' },
    { number: 2, name: 'MB', position: 'mb' },
  ];
  const s = V.stats(
    source(roster, [[act(1, 'attack', 'point')], [act(2, 'attack', 'point')], [act(1, 'attack', 'continue')]]),
    1,
    { kind: 'match' }
  );
  assert.equal(Math.round(s.metrics.attackInvolvement.value), 67);
  assert.equal(s.metrics.attackInvolvement.kind, 'WORKLOAD');
});

test('the indicators of a position come in one list, the main one first; the Duel keeps the default tiers (-106)', () => {
  assert.deepEqual(plain(V.indicators('OH')), [
    'attackEfficiency',
    'receptionQuality',
    'defenceQuality',
    'serveEffectiveness',
    'blockImpact',
    'attackInvolvement',
  ]);
  assert.equal(V.indicators('libero')[0], 'receptionQuality');
  assert.equal(V.indicators('setter')[0], 'attackOnSets'); // the pass is not graded: his figure is the attack on his sets
  for (const code of V.ROLE_CODES) {
    const d = plain(V.tiers(code));
    assert.ok(d.K1.length >= 2 && d.K1.length <= 4, `${code}: the key indicators of the Duel hold 2 to 4 indicators`);
    const all = d.K1.concat(d.K2, d.K3);
    assert.equal(new Set(all).size, all.length, `${code}: each indicator once`);
    assert.deepEqual(plain(V.indicators(code)), all, `${code}: the list is the default table in one piece`);
  }
  assert.equal(V.tiers('XX'), null);
  assert.deepEqual(plain(V.indicators('XX')), []);
  // The setting that moved indicators between tiers is gone.
  for (const gone of ['setTier', 'resetTiers', 'isDefaultTiers', 'parseTiers', 'defaultTiers'])
    assert.equal(V[gone], undefined, gone);
});

test('evaluated: offered for the position, or carrying a DOM-THRESHOLDS rule (middle blocker who receives)', () => {
  const mb = [{ number: 2, name: 'MB', position: 'mb' }];
  const receiving = V.stats(
    source(
      mb,
      repeat(5, () => [act(2, 'reception', 'point')])
    ),
    2,
    { kind: 'match' }
  );
  const r = receiving.metrics.receptionQuality;
  assert.equal(r.offered, false, 'reception is not in the tiers of a middle blocker');
  assert.equal(r.evaluated, true, 'but DOM-THRESHOLDS evaluates a middle who receives');
  assert.equal(r.status, 'good');
  const lib = [{ number: 8, name: 'L', position: 'libero' }];
  const attack = V.stats(source(lib, [[act(8, 'attack', 'point')]]), 8, { kind: 'match' }).metrics.attackEfficiency;
  assert.deepEqual(
    [attack.offered, attack.evaluated, attack.status, attack.reason],
    [false, false, 'neutral', 'NOT_EVALUATED']
  );
});

test('curve colour: the status of the value, the secondary efficiency for the block (DOM-THRESHOLDS-13)', () => {
  const mb = [{ number: 4, name: 'MB', position: 'mb' }];
  const s = V.stats(
    source(mb, [...repeat(2, () => [act(4, 'block', 'point')]), ...repeat(4, () => [act(4, 'block', 'continue')])]),
    4,
    { kind: 'match' }
  );
  // (2 − 0) / 6 = 33 % ≥ 20 % → green curve, whatever the blocks-per-set status.
  assert.equal(s.metrics.blockImpact.blockEfficiency, 33);
  assert.equal(s.metrics.blockImpact.curveStatus, 'good');
  assert.equal(s.metrics.attackEfficiency.curveStatus, s.metrics.attackEfficiency.status);
});

test('« Où il marque »: the attack zone inferred from the zone at the start of the rally (OPP, OH, MB; never the serves)', () => {
  // onCourt lists the players from zone 1 to zone 6: the player is put in the zone `z` of each rally.
  function rally(number, z, actions) {
    const onCourt = [91, 92, 93, 94, 95, 96];
    onCourt[z - 1] = number;
    return { set: 1, actions, winner: 'team1', serving: 'A', onCourt };
  }
  function src(position, rallies) {
    return {
      explicitContext: true,
      match: { currentSet: 1, team: { roster: [{ number: 7, name: 'X', position }] } },
      rallies,
      events: rallies.flatMap((r) => r.actions),
    };
  }
  const opp = V.stats(
    src('opp', [
      rally(7, 4, [act(7, 'attack', 'point')]), // 4 → 4
      rally(7, 3, [act(7, 'attack', 'point')]), // 3 → 2
      rally(7, 2, [act(7, 'attack', 'error')]), // 2 → 2
      rally(7, 6, [act(7, 'attack', 'continue'), act('A', 'block', 'point')]), // 6 → 1, blocked
      rally(7, 1, [act(7, 'service', 'point')]), // a serve is not counted
    ]),
    7,
    { kind: 'match' }
  ).zones;
  assert.equal(opp.inferred, true);
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((z) => opp['z' + z].attempts),
    [1, 2, 0, 1, 0, 0]
  );
  assert.deepEqual([opp.z2.kills, opp.z2.errors, opp.z1.blocked], [1, 1, 1]);
  assert.equal(opp.z2.netEfficiency, 0);
  assert.equal(opp.z2.sample, 'insufficient');
  const oh = V.stats(
    src('oh', [
      rally(7, 3, [act(7, 'attack', 'point')]), // 3 → 4
      rally(7, 2, [act(7, 'attack', 'point')]), // 2 → 2
      rally(7, 5, [act(7, 'attack', 'error')]), // 5 → 6 (pipe)
      rally(7, 1, [act(7, 'attack', 'point')]), // 1 → 6
    ]),
    7,
    { kind: 'match' }
  ).zones;
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((z) => oh['z' + z].attempts),
    [0, 1, 0, 1, 0, 2]
  );
  // A middle blocker attacks at the net: zone 3, wherever the rally starts.
  const mb = V.stats(
    src('mb', [rally(7, 5, [act(7, 'attack', 'point')]), rally(7, 2, [act(7, 'attack', 'error')])]),
    7,
    { kind: 'match' }
  ).zones;
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((z) => mb['z' + z].attempts),
    [0, 0, 2, 0, 0, 0]
  );
  // A setter, a libero: no rule, no zone.
  const setter = V.stats(src('setter', [rally(7, 3, [act(7, 'attack', 'point')])]), 7, { kind: 'match' });
  assert.equal(setter.zones, null);
  assert.equal(setter.reasons.zones, 'NOT_FOR_POSITION');
});

test('« Impact »: blue only for an attack without finishing the point, nothing for a mere touch (-142)', () => {
  const roster = [{ number: 1, name: 'OH', position: 'oh' }];
  const s = V.stats(
    source(roster, [
      [act(1, 'attack', 'point')],
      [act(1, 'attack', 'error')],
      [act(1, 'attack', 'continue')],
      [act(1, 'reception', 'continue'), act(1, 'attack', 'continue'), act('A', 'block', 'point')],
      [act(1, 'reception', 'continue')],
      [act(1, 'defense', 'point')],
    ]),
    1,
    { kind: 'match' }
  );
  assert.deepEqual(
    plain(s.rallies).map((r) => [r.state, r.impact]),
    [
      ['point', 'point'],
      ['fault', 'fault'],
      ['touch', 'attack'],
      ['touch', 'attack'],
      ['touch', null],
      ['touch', null],
    ]
  );
});

test('« Attaque sous pression »: side-out attacks by the result of the reception, Point 2 / Continue 1 / Erreur 0 (-154)', () => {
  const roster = [
    { number: 9, name: 'OPP', position: 'opp' },
    { number: 5, name: 'L', position: 'libero' },
  ];
  const rally = (list, serving = 'B') => ({ set: 1, list, serving });
  const data = source(roster, [
    rally([act(5, 'reception', 'point'), act(9, 'attack', 'point')]), // good, point
    rally([act(5, 'reception', 'point'), act(9, 'attack', 'continue'), act('A', 'block', 'point')]), // good, blocked
    rally([act(5, 'reception', 'continue'), act(9, 'attack', 'continue')]), // difficult, in play
    rally([act(5, 'reception', 'continue'), act(9, 'attack', 'error')]), // difficult, fault
    rally([act(9, 'attack', 'point')], 'A'), // we served: a transition attack, not counted
  ]);
  data.rallies.forEach((r, i) => (r.serving = ['B', 'B', 'B', 'B', 'A'][i]));
  const p = V.stats(data, 9, { kind: 'match' }).pressure;
  assert.deepEqual([p.good.n, p.good.point, p.good.faultOrBlocked, p.good.netEfficiency], [2, 1, 1, 0]);
  assert.deepEqual(
    [p.difficult.n, p.difficult.inPlay, p.difficult.faultOrBlocked, p.difficult.netEfficiency],
    [2, 1, 1, -50]
  );
  // A source without any reception: no panel figures.
  const none = source([{ number: 9, name: 'OPP', position: 'opp' }], [[act(9, 'attack', 'point')]]);
  assert.equal(V.stats(none, 9, { kind: 'match' }).pressure, null);
});

test('« Impact par rotation »: three colours on the attack limits of the position, red below the second (-161)', () => {
  // OPP limits 30 / 20; OH 27.5 / 17.5.
  assert.deepEqual(
    [35, 30, 25, 20, 10, 0, -5].map((v) => V.efficiencyBand('opp', v)),
    ['good', 'good', 'fair', 'fair', 'bad', 'bad', 'bad']
  );
  assert.equal(V.efficiencyBand('oh', 27.5), 'good');
  assert.equal(V.efficiencyBand('oh', 17), 'bad');
  assert.equal(V.efficiencyBand('libero', 50), null, 'no attack rule for a libero');
  assert.equal(V.efficiencyBand('opp', null), null);
});

test('the indicator a problem is about: the one of the alert, else the main indicator; none when good', () => {
  const opp = [{ number: 11, name: 'OPP', position: 'opp' }];
  // 3 attack errors in a row: difficulty, about the attack (main indicator of an OPP).
  let s = V.stats(
    source(
      opp,
      repeat(3, () => [act(11, 'attack', 'error')])
    ),
    11,
    { kind: 'match' }
  );
  assert.deepEqual([s.status, s.mainMetric, s.causeMetric], ['difficulty', 'attackEfficiency', 'attackEfficiency']);
  // A libero whose reception is unstable: about the reception.
  const lib = [{ number: 8, name: 'L', position: 'libero' }];
  s = V.stats(
    source(lib, [
      ...repeat(3, () => [act(8, 'reception', 'continue')]),
      ...repeat(2, () => [act(8, 'reception', 'error')]),
    ]),
    8,
    { kind: 'match' }
  );
  assert.equal(s.causeMetric, s.status === 'good' ? null : 'receptionQuality');
  // Good status: no indicator to colour.
  s = V.stats(
    source(
      opp,
      repeat(3, () => [act(11, 'attack', 'point')])
    ),
    11,
    { kind: 'match' }
  );
  assert.deepEqual([s.status, s.causeMetric], ['good', null]);
});

test('setter distribution counts the sets followed by an attack, by hitter and by role, and never invents one (-100)', () => {
  const data = unifiedData();
  const setter = data.match.team.roster.find((p) => p.position === 'setter');
  const d = V.distribution(data, setter.number, { kind: 'match' });
  const ev = data.events;
  const expected = {};
  ev.forEach((e, i) => {
    const next = ev[i + 1];
    if (
      String(e.player) === String(setter.number) &&
      e.action === 'set' &&
      next &&
      next.action === 'attack' &&
      next.player !== 'A'
    )
      expected[String(next.player)] = (expected[String(next.player)] || 0) + 1;
  });
  const total = Object.values(expected).reduce((a, b) => a + b, 0);
  assert.equal(d.total, total);
  assert.ok(total > 0, 'the reference has sets followed by an attack');
  d.byPlayer.forEach((x) => assert.equal(x.n, expected[x.number]));
  assert.equal(
    d.byRole.reduce((a, x) => a + x.n, 0),
    total,
    'the roles add up to the total'
  );
  assert.ok(Math.abs(d.byRole.reduce((a, x) => a + x.share, 0) - 100) < 1e-6);
  const none = V.distribution(data, 'zz', { kind: 'match' });
  assert.equal(none.total, 0);
  assert.equal(none.sample, 'insufficient');
});

test('serve: (aces + good) / judged serves, NA when no ball in play says its quality', () => {
  const serve = (result, quality) => act(7, 'service', result, quality ? { quality } : {});
  const graded = [
    serve('point'),
    serve('neutral', 'positive'),
    serve('neutral', 'positive'),
    serve('neutral', 'poor'),
    serve('error'),
  ];
  assert.deepEqual(plain(V.serveTally(graded)), {
    n: 5,
    aces: 1,
    good: 2,
    average: 1,
    x: 1,
    graded: 5,
    ungraded: 0,
    value: 60,
  });
  // A ball in play without a quality is left out of the rate; the counts keep it.
  const mixed = V.serveTally(graded.concat([serve('neutral')]));
  assert.deepEqual([mixed.n, mixed.graded, mixed.ungraded, mixed.value], [6, 5, 1, 60]);
  // A match recorded before the grading: no rate, never one made of the aces and faults alone.
  const old = V.serveTally([serve('point'), serve('neutral'), serve('error')]);
  assert.deepEqual([old.aces, old.x, old.graded, old.value], [1, 1, 0, null]);
  // Aces and faults only: nothing is missing.
  assert.equal(V.serveTally([serve('point'), serve('error')]).value, 50);
  assert.equal(V.serveTally([]).value, null);
});

test('money time starts at 10 in the deciding set: set 5, or set 3 in a best-of-3 match (UI-PLAYER-CARD-164)', () => {
  const money = (setsToWin) => {
    const data = captureData();
    data.match = Object.assign({}, data.match, { format: Object.assign({}, data.match.format, { setsToWin }) });
    const bySet = {};
    data.match.team.roster.forEach((p) =>
      V.stats(data, p.number, { kind: 'match' }).perSet.forEach((x) => {
        bySet[x.set] = (bySet[x.set] || 0) + (x.moneyPoints || 0) + (x.moneyErrors || 0);
      })
    );
    return bySet;
  };
  const five = money(3),
    three = money(2);
  assert.equal(three[1], five[1], 'set 1 is played to 25 in both formats');
  assert.equal(three[2], five[2], 'set 2 is played to 25 in both formats');
  assert.ok(three[3] > five[3], 'set 3 is the deciding set of a best-of-3 match: money time from 10');
});
