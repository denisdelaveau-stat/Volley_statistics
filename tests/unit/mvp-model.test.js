// Match MVP model (js/match-mvp-model.js, spec docs/specs/UI-COACH-MVP.md): the suggested candidates per group, the
// limits and the tie-break, the entry modes, and the decision saved in the match.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, fixture, plain } = require('./load-browser-scripts');

const ctx = loadBrowserScripts(
  'statistics/adapter.js',
  'js/shared-domain.js',
  'js/index-rotation.js',
  'coach-live-config.js',
  'js/coach-attack-model.js',
  'js/shared-player-model.js',
  'js/match-mvp-model.js'
);
const { VolleyMvpModel: M, VolleyStatsAdapter: A } = ctx;

const POSITION = { OH: 'oh', MB: 'mb', SET: 'setter', OPP: 'opp', LIB: 'libero' };
const raw = fixture('statistics/data/match_record_reference.json');
const data = A.toCoachData(raw);
const roster = raw.players
  .filter((p) => p.teamId === raw.match.ourTeamId)
  .map((p) => ({ number: p.number, name: p.name, position: POSITION[p.role] }));
const numbers = (g) => g.items.map((p) => p.number);

test('COMPLET: two attackers, two defenders, one setter, ranked by their main figure', () => {
  const o = M.options({ data, roster, mode: 'FULL' });
  const [att, def, set] = o.groups;
  assert.equal(o.ranked, true);
  assert.deepEqual(plain(o.groups.map((g) => g.id)), ['ATTACKER', 'DEFENDER', 'SETTER']);
  assert.deepEqual(plain(numbers(att)), [8, 9]); // 75 % on 8 attacks, then 53 % on 19
  assert.equal(att.items[0].figures.attackEfficiency, 75);
  assert.deepEqual(plain(numbers(def)), [1, 6]); // 23 kept, then 12 kept: #6 before #12 (same figures, lower number)
  assert.deepEqual(plain(numbers(set)), [4]); // attack on his sets 29 % on 94 attacks
  assert.equal(set.items[0].figures.attackOnSets, 29);
});

test('a libero is never an attacker; the setter group takes setters only', () => {
  const o = M.options({ data, roster, mode: 'FULL', limits: { attacks: 0, setterAttacks: 0 } });
  const att = o.groups[0].items.map((p) => p.number),
    setters = o.groups[2].items.map((p) => p.number);
  assert.ok(!att.includes(1) && !att.includes(7));
  assert.deepEqual(plain(setters), [4]);
});

test('below the limits a group says not enough data instead of ranking', () => {
  const o = M.options({ data, roster, mode: 'FULL', limits: { attacks: 100, defences: 100, setterAttacks: 1000 } });
  o.groups.forEach((g) => {
    assert.equal(g.enough, false);
    assert.equal(g.items.length, 0);
  });
});

test('a player in two groups is the same award, flagged in each card', () => {
  const o = M.options({ data, roster, mode: 'FULL', limits: { attacks: 1, defences: 1 } });
  const both = o.groups[0].items.filter((p) => o.groups[1].items.some((q) => q.number === p.number));
  both.forEach((p) => assert.deepEqual(plain(p.also), ['DEFENDER']));
  const mvp = M.decide({ type: 'PLAYER', number: 6, source: 'RECOMMENDED', group: 'DEFENDER' }, null, 'T1', roster);
  assert.equal(mvp.number, 6);
  assert.equal(mvp.type, 'PLAYER');
});

test('JOUEUR shows the followed player without ranking; SCORE ranks nobody', () => {
  const p = M.options({ data, roster, mode: 'PLAYER', focus: '9' });
  assert.equal(p.ranked, false);
  assert.equal(p.groups.length, 0);
  assert.equal(p.focus.number, 9);
  assert.equal(p.focus.figures.kills, 10);
  const s = M.options({ data: null, roster, mode: 'SCORE' });
  assert.equal(s.ranked, false);
  assert.equal(s.groups.length, 0);
  assert.equal(s.roster.length, roster.length);
});

test('decide: player, team or none; a later change keeps the first date; an unknown player saves nothing', () => {
  const first = M.decide({ type: 'TEAM' }, null, '2026-12-22T10:00:00Z', roster);
  assert.deepEqual(plain(first), {
    type: 'TEAM',
    source: 'TEAM',
    group: null,
    decidedAt: '2026-12-22T10:00:00Z',
    updatedAt: '2026-12-22T10:00:00Z',
  });
  const again = M.decide({ type: 'PLAYER', number: 9, source: 'OTHER_PLAYER', group: 'ATTACKER' }, first, 'T2', roster);
  assert.equal(again.decidedAt, '2026-12-22T10:00:00Z');
  assert.equal(again.updatedAt, 'T2');
  assert.equal(again.source, 'OTHER_PLAYER');
  assert.equal(again.group, null);
  assert.equal(M.decide({ type: 'NONE' }, null, 'T3', roster).type, 'NONE');
  assert.equal(M.decide({ type: 'PLAYER', number: 99 }, null, 'T4', roster), null);
  assert.equal(M.decide({ type: 'SKIP' }, null, 'T5', roster), null);
});
