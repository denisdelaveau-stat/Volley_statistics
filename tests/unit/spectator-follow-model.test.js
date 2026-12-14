'use strict';
// Followed players of the Spectator View (UI-SPECTATOR-FOLLOW-17 to -30).
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../js/spectator-follow-model.js');

const P = (number, extra) => ({ number, name: 'P' + number, ...extra });

test('empty state, and an unreadable stored value gives the empty default with a warning naming the key', () => {
  assert.deepEqual(M.parse(null).state, M.empty());
  const bad = M.parse('{not json');
  assert.deepEqual(bad.state, M.empty());
  assert.equal(bad.warning, 'volleySpectator.follow.v1');
  assert.deepEqual(M.parse('{"version":2,"followed":[]}').state, M.empty());
});

test('at most three players; the fourth is refused and nothing changes', () => {
  let s = M.empty();
  [7, 8, 4].forEach((n) => (s = M.follow(s, 'HOME', P(n)).state));
  assert.equal(s.followed.length, 3);
  const r = M.follow(s, 'HOME', P(9));
  assert.equal(r.result, 'FULL');
  assert.equal(r.state.followed.length, 3);
});

test('slots follow the order of following; a freed slot is reused with its colour', () => {
  let s = M.empty();
  s = M.follow(s, 'HOME', P(7)).state;
  s = M.follow(s, 'HOME', P(8)).state;
  s = M.follow(s, 'HOME', P(4)).state;
  assert.deepEqual(
    s.followed.map((f) => [f.number, f.slot]),
    [
      ['7', 0],
      ['8', 1],
      ['4', 2],
    ]
  );
  s = M.unfollow(s, 'HOME', P(8)).state;
  const r = M.follow(s, 'HOME', P(9));
  assert.equal(r.slot, 1);
  assert.equal(M.SLOT_COLORS[r.slot], '#b497f5');
  assert.deepEqual(
    r.state.followed.map((f) => f.number),
    ['7', '9', '4'],
    'the order is the order of the slots'
  );
});

test('following twice changes nothing; the same number of the other team is another player', () => {
  let s = M.follow(M.empty(), 'HOME', P(7)).state;
  assert.equal(M.follow(s, 'HOME', P(7)).result, 'ALREADY');
  assert.equal(M.follow(s, 'AWAY', P(7)).result, 'FOLLOWED');
});

test('a player is matched by playerId when both have one, else by number', () => {
  let s = M.follow(M.empty(), 'HOME', P(7, { playerId: 'p-1' })).state;
  assert.ok(M.find(s, 'HOME', P(12, { playerId: 'p-1' })), 'same id, new number');
  assert.equal(M.find(s, 'HOME', P(7, { playerId: 'p-2' })), null, 'same number, another id');
  assert.ok(M.find(s, 'HOME', P(7)), 'no id on the roster: the number decides');
});

test('unfollow gives a token and undo restores the player in the same slot', () => {
  let s = M.empty();
  [7, 8].forEach((n) => (s = M.follow(s, 'HOME', P(n)).state));
  const r = M.unfollow(s, 'HOME', P(7));
  assert.equal(r.state.followed.length, 1);
  s = M.follow(r.state, 'HOME', P(9)).state; // takes slot 0 meanwhile
  const back = M.undo(s, r.undo);
  assert.equal(back.followed.length, 3, 'restored in a free slot, never over another player');
  assert.deepEqual(M.unfollow(M.empty(), 'HOME', P(1)).undo, null);
});

test('the stored value is validated: duplicate slots, bad teams and a fourth entry are dropped', () => {
  const text = JSON.stringify({
    version: 1,
    team: 'AWAY',
    selected: { team: 'HOME', number: 7 },
    followed: [
      { slot: 0, team: 'HOME', number: 7, name: 'A' },
      { slot: 0, team: 'HOME', number: 8, name: 'B' },
      { slot: 1, team: 'XX', number: 9 },
      { slot: 3, team: 'HOME', number: 10 },
      { slot: 2, team: 'AWAY', number: 4 },
    ],
  });
  const s = M.parse(text).state;
  assert.deepEqual(
    s.followed.map((f) => [f.slot, f.team, f.number]),
    [
      [0, 'HOME', '7'],
      [2, 'AWAY', '4'],
    ]
  );
  assert.equal(s.team, 'AWAY');
  assert.deepEqual(s.selected, { team: 'HOME', number: '7' });
});

test('a player no longer on the roster leaves the row; an unknown roster removes nobody', () => {
  let s = M.empty();
  [7, 8].forEach((n) => (s = M.follow(s, 'HOME', P(n)).state));
  s = M.follow(s, 'AWAY', P(3)).state;
  const r = M.prune(s, { HOME: [P(7)], AWAY: null });
  assert.deepEqual(
    r.state.followed.map((f) => f.number),
    ['7', '3']
  );
  assert.deepEqual(
    r.removed.map((f) => f.number),
    ['8']
  );
});

test('the public position code comes from the role of the player, nothing is invented', () => {
  assert.equal(M.roleCode('opposite'), 'OPP');
  assert.equal(M.roleCode('Setter'), 'S');
  assert.equal(M.roleCode('libero'), 'L');
  assert.equal(M.roleCode('coach'), null);
  assert.equal(M.roleCode(undefined), null);
});

test('select and team keep the followed list', () => {
  let s = M.follow(M.empty(), 'HOME', P(7)).state;
  s = M.setTeam(M.select(s, 'HOME', 7), 'AWAY');
  assert.equal(s.followed.length, 1);
  assert.equal(s.team, 'AWAY');
  assert.deepEqual(s.selected, { team: 'HOME', number: '7' });
});
