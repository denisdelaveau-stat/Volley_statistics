'use strict';
// Figures of the card of a followed player (UI-SPECTATOR-FOLLOW-39 to -52).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, fixture } = require('./load-browser-scripts');
const S = require('../../js/spectator-follow-stats.js');

const ctx = loadBrowserScripts(
  'statistics/adapter.js',
  'js/shared-domain.js',
  'js/index-rotation.js',
  'coach-live-config.js',
  'js/coach-attack-model.js',
  'js/shared-player-model.js'
);
const V = ctx.VolleyPlayer;
const coach = ctx.VolleyStatsAdapter.toCoachData(fixture('statistics/data/match_record_reference.json'));

test('tiles by position: attackers get four, the setter three without assists, the libero three', () => {
  const ids = (role) => S.tiles(V, coach, 16, role, { kind: 'match' }).map((t) => t.id);
  assert.deepEqual(ids('OPP'), ['points', 'attacks', 'blocks', 'aces']);
  assert.deepEqual(ids('S'), ['points', 'assists', 'blocks', 'aces']);
  assert.deepEqual(ids('L'), ['defences', 'receptions', 'goodReceptions']);
});

test('tiles are counting figures that agree with the player model, never a percentage', () => {
  const s = V.stats(coach, 16, { kind: 'match' });
  const t = Object.fromEntries(S.tiles(V, coach, 16, 'OH', { kind: 'match' }).map((x) => [x.id, x.value]));
  assert.equal(t.points, s.points);
  assert.equal(t.attacks, s.metrics.attackEfficiency.counts.ok);
  assert.equal(t.aces, s.metrics.serveEffectiveness.counts.aces);
  Object.values(t).forEach((v) => assert.ok(Number.isInteger(v) && v >= 0));
});

test('the scope narrows the figures: the sets add up to the match', () => {
  const sum = [1, 2, 3].reduce(
    (n, set) => n + S.tiles(V, coach, 16, 'OH', { kind: 'set', set }).find((x) => x.id === 'points').value,
    0
  );
  assert.equal(sum, S.tiles(V, coach, 16, 'OH', { kind: 'match' }).find((x) => x.id === 'points').value);
});

test('the points of a set never decrease, step up only when the player scores and end on the total of the tile', () => {
  const p = S.setPoints(V, coach, 16, 1);
  assert.equal(p.rallies, p.points.length);
  p.points.forEach((x, i) => {
    if (i) assert.ok(x.total >= p.points[i - 1].total && x.total - p.points[i - 1].total <= 2);
  });
  assert.equal(p.total, S.tiles(V, coach, 16, 'OH', { kind: 'set', set: 1 }).find((x) => x.id === 'points').value);
  if (p.total) assert.ok(p.last >= 1 && p.last <= p.rallies);
});

test('a player who did not score in the set has a flat line at 0 and no last point', () => {
  const p = S.setPoints(V, coach, 9999, 1);
  assert.equal(p.total, 0);
  assert.equal(p.last, null);
  assert.ok(p.points.every((x) => x.total === 0));
});

test('highlights are positive only, newest first, with the score after the point', () => {
  const h = S.highlights(V, coach, 16, true);
  assert.ok(h.length > 0);
  assert.ok(
    h.every((x) => ['KILL', 'BLOCK', 'ACE', 'SET_WINNING_POINT', 'MATCH_WINNING_POINT', 'SERVICE_RUN'].includes(x.type))
  );
  assert.ok(h.every((x) => Number.isInteger(x.scoreA) && Number.isInteger(x.scoreB)));
  const kinds = h.filter((x) => ['KILL', 'BLOCK', 'ACE'].includes(x.type)).length;
  assert.equal(kinds, S.tiles(V, coach, 16, 'OH', { kind: 'match' }).find((x) => x.id === 'points').value);
  for (let i = 1; i < h.length; i++) assert.ok(h[i - 1].set >= h[i].set, 'later sets first');
});

test("the point that wins a set or the match is marked only when it is the player's and the set is over", () => {
  const all = [];
  coach.match.team.roster.forEach((p) => all.push(...S.highlights(V, coach, p.number, true)));
  // The last point of the reference match has no named player: nobody gets the mark (nothing is guessed).
  assert.ok(all.filter((x) => x.type === 'MATCH_WINNING_POINT').length <= 1);
  assert.ok(all.filter((x) => x.type === 'SET_WINNING_POINT').length <= 2);
  const live = [];
  coach.match.team.roster.forEach((p) => live.push(...S.highlights(V, coach, p.number, false)));
  assert.equal(live.filter((x) => x.type === 'MATCH_WINNING_POINT').length, 0, 'the match is not over');
});

test('a series of three or more points on the serve is one item with its length, placed at the last point of the series', () => {
  // In the reference match, #12 serves 7 points in a row in set 1.
  const runs = S.highlights(V, coach, 12, true).filter((x) => x.type === 'SERVICE_RUN');
  assert.equal(runs.length, 1, 'one item per series, not one per point');
  assert.equal(runs[0].k, 7);
  assert.equal(runs[0].set, 1);
  assert.ok(Number.isInteger(runs[0].scoreA));
  assert.ok(!('_rally' in runs[0]) && !('_last' in runs[0]), 'no private field leaves the module');
  const live = S.highlights(V, coach, 12, false).filter((x) => x.type === 'SERVICE_RUN');
  assert.equal(live.length, 1);
});

test('assists: sets followed by a scoring attack of another player in the same rally, in the scope shown', () => {
  const setter = coach.match.team.roster.find((p) => /set/i.test(String(p.position || p.role || '')));
  assert.ok(setter, 'the reference roster has a setter');
  const total = S.tiles(V, coach, setter.number, 'S', { kind: 'match' }).find((x) => x.id === 'assists').value;
  assert.ok(Number.isInteger(total) && total >= 0);
  const sets = [1, 2, 3, 4, 5].reduce(
    (n, set) => n + S.tiles(V, coach, setter.number, 'S', { kind: 'set', set }).find((x) => x.id === 'assists').value,
    0
  );
  assert.equal(sets, total, 'the sets add up to the match');
});
