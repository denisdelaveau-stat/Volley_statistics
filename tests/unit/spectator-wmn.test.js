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
const cand = (id, type, relevanceScore, cls, priority = 'NORMAL') => ({
  id,
  type,
  relevanceScore,
  class: cls,
  priority,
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
  assert.equal(p.step([cand('c', 'SERVICE_RUN', 90, 5)], 46000 + 1000).id, 'c');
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
  const y = cand('y', 'MOMENTUM_SHIFT', 90, 5);
  q.step([x], 0);
  assert.equal(q.step([x, y], 5000).id, 'x', 'before the minimum lifetime');
  assert.equal(q.step([x, y], cfg.minLifetimeMs).id, 'y', 'margin reached after the minimum lifetime');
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
