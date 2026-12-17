'use strict';
// What Matters Now, the engine (docs/specs/UI-SPECTATOR-NOW.md, phase 1): detectors and presentation policy.
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../../js/spectator-wmn.js');

// A set from its winners, 'H' or 'A' per rally; the first serve is HOME unless said otherwise.
function set(winners, opts = {}) {
  let home = 0,
    away = 0,
    serving = opts.firstServe || 'HOME';
  const rallies = winners.split('').map((c, i) => {
    const winner = c === 'H' ? 'HOME' : 'AWAY';
    if (winner === 'HOME') home++;
    else away++;
    const r = { id: 'r' + (i + 1), winner, serving, homeScore: home, awayScore: away };
    serving = winner;
    return r;
  });
  return {
    set: opts.set || 1,
    rallies,
    setsWon: opts.setsWon || { home: 0, away: 0 },
    rules: { setsToWin: 3, setPoints: 25, decidingSetPoints: 15 },
  };
}
const types = (list) => list.map((c) => c.type + ':' + c.team);
const cfg = W.config();

test('a normal side-out exchange raises nothing', () => {
  assert.deepEqual(W.detect(set('HAHAHAHAHAHAHAHA'), cfg), []);
});

test('momentum shift: 6 of the last 8 points, with its evidence', () => {
  const c = W.detect(set('HAHAHAHHAHHHH'), cfg).filter((x) => x.type === 'MOMENTUM_SHIFT');
  assert.equal(c.length, 1);
  const ev = Object.fromEntries(c[0].evidence.map((e) => [e.metric, e.value]));
  assert.equal(c[0].team, 'HOME');
  assert.equal(ev.window, 8);
  assert.ok(ev.won >= 6);
  assert.equal(ev.sequence.length, 8);
  assert.equal(c[0].priority, 'HIGH');
});

test('momentum shift keeps the same id while the share stays above the exit threshold (hysteresis)', () => {
  const a = W.detect(set('AHAHAHHHHHH'), cfg).find((x) => x.type === 'MOMENTUM_SHIFT');
  // One point lost: 6/8 then 5/8 = 0.625 stays above the exit share 0.6.
  const b = W.detect(set('AHAHAHHHHHHA'), cfg).find((x) => x.type === 'MOMENTUM_SHIFT');
  assert.ok(a && b);
  assert.equal(a.id, b.id);
});

test('service run: 4 break points in a row by the same team', () => {
  // HOME serves first: H wins (BP), keeps serving.
  const c = W.detect(set('AHAHHHHH', { firstServe: 'AWAY' }), cfg).filter((x) => x.type === 'SERVICE_RUN');
  assert.equal(c.length, 1);
  assert.equal(c[0].team, 'HOME');
  assert.equal(c[0].evidence.find((e) => e.metric === 'run').value, 4);
  assert.equal(c[0].priority, 'NORMAL');
  assert.deepEqual(
    W.detect(set('AHAHHHH', { firstServe: 'AWAY' }), cfg).filter((x) => x.type === 'SERVICE_RUN'),
    []
  );
});

test('comeback: a 5-point deficit erased and tied, then it ends when the team falls behind', () => {
  const seq = 'AAAAA' + 'HHHHH';
  const c = W.detect(set(seq), cfg).find((x) => x.type === 'COMEBACK');
  assert.ok(c);
  const ev = Object.fromEntries(c.evidence.map((e) => [e.metric, e.value]));
  assert.deepEqual([ev.deficit, ev.homeScore, ev.awayScore, ev.tied], [5, 5, 5, 1]);
  assert.equal(c.priority, 'HIGH');
  assert.equal(
    W.detect(set(seq + 'A'), cfg).find((x) => x.type === 'COMEBACK'),
    undefined
  );
});

test('lead change: the lead passes from one team to the other', () => {
  const c = W.detect(set('AAHHH'), cfg).filter((x) => x.type === 'LEAD_CHANGE');
  assert.deepEqual(types(c), ['LEAD_CHANGE:HOME']);
  assert.deepEqual(
    W.detect(set('HHAH'), cfg).filter((x) => x.type === 'LEAD_CHANGE'),
    [],
    'no change: HOME led before'
  );
});

test('an early lead change stays below the threshold; a late one passes', () => {
  const early = W.detect(set('AAHHH'), cfg).find((x) => x.type === 'LEAD_CHANGE');
  assert.ok(early.relevanceScore < cfg.threshold);
  const late = W.detect(set('HA'.repeat(20) + 'AAHHH'), cfg).find((x) => x.type === 'LEAD_CHANGE');
  assert.ok(late.relevanceScore >= cfg.threshold);
});

test('set point at 24–23 with the recent flow; match point when the team needs one more set', () => {
  const s = set('HA'.repeat(22) + 'HAH'); // 24–23
  const c = W.detect(s, cfg).find((x) => x.type === 'CRITICAL_SCORE');
  assert.ok(c);
  const ev = Object.fromEntries(c.evidence.map((e) => [e.metric, e.value]));
  assert.deepEqual([ev.point, ev.leadScore, ev.trailScore, c.priority], ['SET', 24, 23, 'CRITICAL']);
  s.setsWon = { home: 2, away: 1 };
  assert.equal(W.detect(s, cfg).find((x) => x.type === 'CRITICAL_SCORE').evidence[0].value, 'MATCH');
  assert.equal(
    W.detect(set('HA'.repeat(23)), cfg).find((x) => x.type === 'CRITICAL_SCORE'),
    undefined,
    '23–23'
  );
});

test('the deciding set is played to 15', () => {
  const s = set('HA'.repeat(7) + 'H', { set: 5, setsWon: { home: 2, away: 2 } }); // 8–7
  assert.equal(
    W.detect(s, cfg).find((x) => x.type === 'CRITICAL_SCORE'),
    undefined
  );
  const s2 = set('HA'.repeat(13) + 'H', { set: 5, setsWon: { home: 2, away: 2 } }); // 14–13
  assert.equal(W.detect(s2, cfg).find((x) => x.type === 'CRITICAL_SCORE').evidence[0].value, 'MATCH');
});

test('the candidates are a pure function of the rallies (replay)', () => {
  const s = set('AAAAAHHHHHH');
  assert.deepEqual(W.detect(s, cfg), W.detect(JSON.parse(JSON.stringify(s)), cfg));
});

test('a disabled detector raises nothing', () => {
  const off = W.config({ comeback: { enabled: false }, leadChange: { enabled: false } });
  assert.deepEqual(
    W.detect(set('AAAAAHHHHHH'), off).filter((x) => x.type === 'COMEBACK' || x.type === 'LEAD_CHANGE'),
    []
  );
});

test('the critical score comes first, then comeback / lead change, momentum, service run', () => {
  const list = W.detect(set('A'.repeat(5) + 'H'.repeat(9)), cfg).map((c) => c.class);
  assert.deepEqual(
    list,
    list.slice().sort((a, b) => a - b)
  );
});

// Policy
const cand = (id, type, relevanceScore, cls, priority = 'NORMAL', team = 'HOME') => ({
  id,
  type,
  relevanceScore,
  class: cls,
  priority,
  team,
});

test('policy: nothing below the threshold, one insight at a time', () => {
  const p = W.policy(cfg);
  assert.equal(p.step([cand('a', 'SERVICE_RUN', 60, 5)], 0), null);
  const shown = p.step([cand('a', 'SERVICE_RUN', 80, 5), cand('b', 'MOMENTUM_SHIFT', 75, 3, 'HIGH')], 0);
  assert.equal(shown.id, 'b', 'the higher class first');
});

test('policy: the insight ends with its condition and expires after its maximum lifetime', () => {
  const p = W.policy(cfg);
  const a = cand('a', 'SERVICE_RUN', 80, 5);
  p.step([a], 0);
  assert.equal(p.step([a], 10000).id, 'a');
  assert.equal(p.step([], 11000), null, 'condition over');
  const q = W.policy(cfg);
  q.step([a], 0);
  assert.equal(q.step([a], cfg.maxLifetimeMs), null, 'expired');
  assert.equal(q.step([a], cfg.maxLifetimeMs + 60000), null, 'an expired instance never comes back');
});

test('policy: cooldown per type, but a set point is never held back', () => {
  const p = W.policy(cfg);
  p.step([cand('a', 'SERVICE_RUN', 80, 5)], 0);
  p.step([], 1000);
  assert.equal(p.step([cand('b', 'SERVICE_RUN', 90, 5)], 20000), null, 'same type in the cooldown');
  assert.equal(p.step([cand('c', 'SERVICE_RUN', 90, 5)], cfg.cooldownMs + 1000).id, 'c');
  const q = W.policy(cfg);
  q.step([cand('s1', 'CRITICAL_SCORE', 100, 1, 'CRITICAL')], 0);
  q.step([], 1000);
  assert.equal(q.step([cand('s2', 'CRITICAL_SCORE', 100, 1, 'CRITICAL')], 2000).id, 's2');
});

test('policy: replacement by a higher class at once, by the margin only after the minimum lifetime', () => {
  const p = W.policy(cfg);
  const a = cand('a', 'MOMENTUM_SHIFT', 75, 3, 'HIGH');
  p.step([a], 0);
  const better = cand('b', 'LEAD_CHANGE', 95, 2, 'HIGH');
  assert.equal(p.step([a, better], 1000).id, 'b', 'higher class');
  const q = W.policy(cfg);
  const x = cand('x', 'SERVICE_RUN', 72, 5);
  const y = cand('y', 'PLAYER_HOT_STRETCH', 90, 5);
  q.step([x], 0);
  assert.equal(q.step([x, y], 5000).id, 'x', 'before the minimum lifetime');
  assert.equal(q.step([x, y], cfg.minLifetimeMs).id, 'y', 'margin reached after the minimum lifetime');
});

test('policy: the cooldown is per team, and a run tells one story until a higher class', () => {
  const p = W.policy(cfg);
  p.step([cand('m', 'MOMENTUM_SHIFT', 85, 3, 'HIGH')], 0);
  p.step([], 1000);
  assert.equal(p.step([cand('s', 'SERVICE_RUN', 90, 5)], 60000), null, 'a service run of the same team: same story');
  assert.equal(
    p.step([cand('m2', 'MOMENTUM_SHIFT', 85, 3, 'HIGH', 'AWAY')], 61000).id,
    'm2',
    'a swing to the other team'
  );
  p.step([], 62000);
  assert.equal(p.step([cand('c', 'COMEBACK', 90, 2, 'HIGH')], 63000).id, 'c', 'a comeback of the same team is news');
});

test('tuning: a set point run is one instance; nothing once the set is won on the score', () => {
  const a = W.detect(set('HA'.repeat(11) + 'HHH'), cfg).filter((c) => c.type === 'CRITICAL_SCORE');
  assert.equal(a.length, 0);
  const s24 = set('HA'.repeat(21) + 'HHH'); // 24–21
  const s24b = set('HA'.repeat(21) + 'HHHA'); // 24–22: the same run of set points
  const id1 = W.detect(s24, cfg).filter((c) => c.type === 'CRITICAL_SCORE')[0].id;
  const id2 = W.detect(s24b, cfg).filter((c) => c.type === 'CRITICAL_SCORE')[0].id;
  assert.equal(id1, id2);
  assert.deepEqual(W.detect(set('HA'.repeat(21) + 'HHHH'), cfg), [], '25–21: the set is over');
});

test('tuning: a run that only widens a large lead raises no momentum and no service run', () => {
  const lead = 'HHHHHH' + 'AH'.repeat(6); // 12–6 after an even stretch that ends the first momentum
  const c = W.detect(set(lead + 'HHHHHH'), cfg).map((x) => x.type);
  assert.ok(!c.includes('MOMENTUM_SHIFT') && !c.includes('SERVICE_RUN'), c.join());
  const close = W.detect(set('HAHAHA' + 'HHHHHH'), cfg).map((x) => x.type);
  assert.ok(close.includes('MOMENTUM_SHIFT') && close.includes('SERVICE_RUN'), close.join());
});

test('policy: a CRITICAL insight is not expired by the maximum lifetime while it holds', () => {
  const p = W.policy(cfg);
  const s = cand('s', 'CRITICAL_SCORE', 100, 1, 'CRITICAL');
  p.step([s], 0);
  assert.equal(p.step([s], cfg.maxLifetimeMs * 3).id, 's');
});

test('policy: a dismissed instance stays dismissed; WMN goes on', () => {
  const p = W.policy(cfg);
  const a = cand('a', 'MOMENTUM_SHIFT', 80, 3, 'HIGH');
  p.step([a], 0);
  p.dismiss('a');
  assert.equal(p.step([a], 1000), null);
  assert.equal(p.step([a, cand('b', 'COMEBACK', 90, 2, 'HIGH')], 2000).id, 'b');
});

// ---- Phase 2 (UI-SPECTATOR-NOW-11, -12, -17): HOME only.
const att = (n, outcome) => ({ playerId: 'p' + n, number: n, name: 'Nom' + n, skill: 'ATTACK', outcome });
const rec = (grade) => ({ playerId: 'p1', number: 1, name: 'Lib', skill: 'RECEPTION', outcome: 'neutral', grade });
function withRotation(s, rotations) {
  s.rallies.forEach((r, i) => (r.rotation = rotations[i]));
  return s;
}
function earlier(list) {
  return list.map((x, i) => ({
    set: 1,
    id: 'h' + i,
    winner: 'HOME',
    serving: 'HOME',
    rotation: null,
    actions: [],
    ...x,
  }));
}

test('rotation to watch: HOME wins the serve back and enters a rotation with a large differential', () => {
  // Earlier set: in P2 HOME won 6 and lost 1; elsewhere even.
  const history = earlier([
    ...Array.from({ length: 6 }, () => ({ rotation: 2, winner: 'HOME' })),
    { rotation: 2, winner: 'AWAY' },
    ...Array.from({ length: 8 }, (_, i) => ({ rotation: 4, winner: i % 2 ? 'HOME' : 'AWAY' })),
  ]);
  // This set: AWAY serves, HOME wins it back in P3 → enters P2.
  const s = withRotation(set('AH', { set: 2, firstServe: 'AWAY' }), [3, 3]);
  s.history = history;
  const c = W.detect(s, cfg).find((x) => x.type === 'ROTATION_TO_WATCH');
  assert.ok(c);
  const ev = Object.fromEntries(c.evidence.map((e) => [e.metric, e.value]));
  assert.deepEqual([ev.rotation, ev.differential, ev.won, ev.lost], ['P2', 5, 6, 1]);
  assert.equal(c.priority, 'NORMAL');
  // Still in P2 one rally later: same instance; once HOME leaves P2, the condition is over.
  const s2 = withRotation(set('AHH', { set: 2, firstServe: 'AWAY' }), [3, 3, 2]);
  s2.history = history;
  assert.equal(W.detect(s2, cfg).find((x) => x.type === 'ROTATION_TO_WATCH').id, c.id);
  const s3 = withRotation(set('AHHAH', { set: 2, firstServe: 'AWAY' }), [3, 3, 2, 2, 2]);
  s3.history = history;
  assert.equal(
    W.detect(s3, cfg).find((x) => x.type === 'ROTATION_TO_WATCH' && x.id === c.id),
    undefined
  );
});

test('rotation to watch needs its sample and no rotation data means nothing', () => {
  const s = withRotation(set('AH', { set: 2, firstServe: 'AWAY' }), [3, 3]);
  s.history = earlier(Array.from({ length: 5 }, () => ({ rotation: 2, winner: 'HOME' })));
  assert.equal(
    W.detect(s, cfg).find((x) => x.type === 'ROTATION_TO_WATCH'),
    undefined,
    '5 rallies < 6'
  );
  const none = set('AH', { set: 2, firstServe: 'AWAY' });
  assert.equal(
    W.detect(none, cfg).find((x) => x.type === 'ROTATION_TO_WATCH'),
    undefined
  );
});

test('player to watch: three attack points in a row, a neutral attack breaks the series', () => {
  const s = set('HAHAHA');
  s.rallies[0].actions = [att(9, 'point')];
  s.rallies[2].actions = [att(9, 'point'), att(4, 'neutral')];
  s.rallies[4].actions = [att(9, 'point')];
  const c = W.detect(s, cfg).filter((x) => x.type === 'PLAYER_HOT_STRETCH');
  assert.equal(c.length, 1);
  const ev = Object.fromEntries(c[0].evidence.map((e) => [e.metric, e.value]));
  assert.deepEqual([ev.number, ev.name, ev.points, ev.attacks, c[0].targetView], [9, 'Nom9', 3, 3, 'PLAYER']);
  s.rallies[5].actions = [att(9, 'neutral')];
  assert.equal(
    W.detect(s, cfg).find((x) => x.type === 'PLAYER_HOT_STRETCH'),
    undefined
  );
});

test('performance change: positive reception before this set against this set, with the standard sample', () => {
  const s = set('HAHAHAHAHAHA', { set: 2 });
  // Before: 12 receptions, 8 good (67 %). This set: 10 receptions, 4 good (40 %).
  s.history = earlier(Array.from({ length: 12 }, (_, i) => ({ actions: [rec(i < 8 ? 2 : 1)] })));
  s.rallies.slice(0, 10).forEach((r, i) => (r.actions = [rec(i < 4 ? 2 : 1)]));
  const c = W.detect(s, cfg).find((x) => x.type === 'PERFORMANCE_CHANGE');
  assert.ok(c);
  const ev = Object.fromEntries(c.evidence.map((e) => [e.metric, e.value]));
  assert.deepEqual([ev.before, ev.now, ev.beforeCount, ev.nowCount], [67, 40, 12, 10]);
  // 9 receptions in this set: under the standard sample, nothing.
  s.rallies[9].actions = [];
  assert.equal(
    W.detect(s, cfg).find((x) => x.type === 'PERFORMANCE_CHANGE'),
    undefined
  );
});
