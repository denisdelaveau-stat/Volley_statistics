// Roster model (js/coach-roster-model.js, spec docs/specs/UI-COACH-ROSTER.md 4.1, 4.6 and 6.1): the momentum rule, the
// counted indicators by position, « Insuffisant » never turned into « Stable », and the entries of a real match.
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
  'js/coach-roster-model.js'
);
const { VolleyRoster: R, VolleyStatsAdapter: A, VolleyPlayer: V } = ctx;

// Figures of a player with the given trends: { metricId: 'up' | 'down' | 'stable' | undefined (no history) }.
function stats(trends) {
  const metrics = {};
  Object.keys(trends).forEach((id) => {
    metrics[id] = { trend: trends[id] || 'stable', trendKnown: !!trends[id] };
  });
  return { metrics };
}

test('the indicators counted by position are the PERFORMANCE ones of UI-COACH-ROSTER-07', () => {
  assert.deepEqual(Array.from(R.GROUPS), ['OH', 'OPP', 'MB', 'S', 'L']);
  assert.deepEqual(Array.from(R.COUNTED.OH), [
    'attackEfficiency',
    'receptionQuality',
    'defenceQuality',
    'serveEffectiveness',
  ]);
  assert.deepEqual(Array.from(R.COUNTED.MB), [
    'attackEfficiency',
    'blockImpact',
    'defenceQuality',
    'serveEffectiveness',
  ]);
  assert.ok(!R.COUNTED.MB.includes('attackInvolvement'), 'a WORKLOAD indicator is never counted (-60)');
  assert.ok(!R.COUNTED.S.includes('setDistribution'), 'a PROFILE indicator is never counted (-60)');
});

test('momentum: one rising indicator among stable ones is RISING, a falling one FALLING, equal numbers STABLE (-63)', () => {
  const ids = R.COUNTED.OH;
  const t = (a, b, c, d) => R.momentum(stats({ [ids[0]]: a, [ids[1]]: b, [ids[2]]: c, [ids[3]]: d }), 'OH');
  assert.equal(t('stable', 'stable', 'stable', 'up').state, 'RISING');
  assert.equal(t('stable', 'stable', 'stable', 'down').state, 'FALLING');
  assert.equal(t('up', 'down', 'stable', 'stable').state, 'STABLE');
  assert.equal(t('stable', 'stable', 'stable', 'stable').state, 'STABLE');
  assert.equal(t('up', 'up', 'down', 'stable').state, 'RISING');
  const mixed = t('up', 'down', 'stable', 'stable');
  assert.equal(mixed.mixedSignals, true, 'mixed signals when one rises and one falls (-64)');
  assert.deepEqual([mixed.rising, mixed.stable, mixed.falling, mixed.computable], [1, 2, 1, 4]);
  assert.equal(t('up', 'stable', 'stable', 'stable').mixedSignals, false);
});

test('momentum: with no computable indicator the state is INSUFFICIENT, never STABLE or zero; one is enough', () => {
  const ids = R.COUNTED.OH;
  const none = R.momentum(stats({}), 'OH');
  assert.equal(none.state, 'INSUFFICIENT');
  assert.equal(none.computable, 0);
  assert.ok(
    none.indicators.every((x) => x.trend === 'NOT_COMPUTABLE'),
    'an indicator without history is NOT_COMPUTABLE'
  );
  assert.equal(R.momentum(stats({ [ids[0]]: 'up' }), 'OH').state, 'RISING');
});

test('momentum: the indicators chosen by the coach alone count, none chosen means those of the position', () => {
  const s = stats({ attackEfficiency: 'up', receptionQuality: 'down', defenceQuality: 'down' });
  assert.equal(R.momentum(s, 'OH').state, 'FALLING');
  assert.equal(R.momentum(s, 'OH', []).state, 'FALLING');
  const a = R.momentum(s, 'OH', ['A']);
  assert.equal(a.state, 'RISING');
  assert.deepEqual(
    Array.from(a.indicators, (x) => x.letter + (x.counted ? '+' : '-')),
    ['A+', 'R-', 'D-', 'S-']
  );
  assert.equal(R.momentum(s, 'OH', ['B']).state, 'INSUFFICIENT', 'no chosen indicator for this position');
});

test('momentum: it reads the match played so far, whatever the period', () => {
  const data = A.toCoachData(fixture('statistics/data/match_record_reference.json'));
  const states = (kind) => R.entries(data, { kind, set: 3 }).map((e) => e.momentum.state);
  assert.deepEqual(states('set'), states('match'));
});

test('entries of a real match: one per player, fixed order, status and momentum (-09, -10, -18)', () => {
  const data = A.toCoachData(fixture('statistics/data/match_record_reference.json'));
  const list = R.entries(data, { kind: 'match' });
  assert.ok(list.length >= 6, 'every player of the roster');
  // Position group, then ascending jersey number, never ordered by momentum.
  const order = list.map((e) => R.GROUPS.indexOf(e.position));
  assert.deepEqual(
    order.slice(),
    order.slice().sort((a, b) => a - b)
  );
  list.forEach((e, i) => {
    if (i && list[i - 1].position === e.position) assert.ok(+list[i - 1].jerseyNumber < +e.jerseyNumber);
    assert.ok(['ON_COURT', 'BENCH', 'UNAVAILABLE'].includes(e.status), e.status);
    assert.ok(
      ['RISING', 'STABLE', 'FALLING', 'INSUFFICIENT', 'UNAVAILABLE'].includes(e.momentum.state),
      e.momentum.state
    );
    assert.equal(e.momentum.rising + e.momentum.stable + e.momentum.falling, e.momentum.computable);
  });
  // The six players on court are those of LIVE COURT.
  const onCourt = list.filter((e) => e.status === 'ON_COURT').map((e) => String(e.jerseyNumber));
  assert.equal(onCourt.length, 6);
  onCourt.forEach((n) => assert.equal(V.identity(data, n).presence, 'court'));
});

test('entries: a player who is not present is UNAVAILABLE with no momentum computed (-11, -63)', () => {
  const data = A.toCoachData(fixture('statistics/data/match_record_reference.json'));
  const bench = R.entries(data, { kind: 'match' }).find((e) => e.status === 'BENCH');
  assert.ok(bench, 'a player on the bench');
  data.match.team.roster.find((p) => String(p.number) === bench.playerId).present = false;
  const absent = R.entries(data, { kind: 'match' }).find((e) => e.playerId === bench.playerId);
  assert.equal(absent.status, 'UNAVAILABLE');
  assert.equal(absent.momentum.state, 'UNAVAILABLE');
});
