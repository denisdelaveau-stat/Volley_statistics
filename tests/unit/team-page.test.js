// The pure parts of the team page (js/spectator-team-page.js, UI-SPECTATOR-22): which results give a card on the wall,
// and which planned match is the next one.
const test = require('node:test');
const assert = require('node:assert');
const TP = require('../../js/spectator-team-page.js');

test('only a player or the whole team gives an MVP card, the last two first', () => {
  const res = [
    { matchId: 'a', mvp: { type: 'NONE' } },
    { matchId: 'b', mvp: null },
    { matchId: 'c', mvp: { type: 'PLAYER', number: 9, name: 'Lina' } },
    { matchId: 'd', mvp: { type: 'TEAM' } },
    { matchId: 'e', mvp: { type: 'PLAYER', number: 4, name: 'Zoé' } },
  ];
  assert.deepStrictEqual(
    TP.mvpCards(res, 2).map((r) => r.matchId),
    ['c', 'd']
  );
  assert.deepStrictEqual(TP.mvpCards(null), []);
});

test('the next match skips a cancelled one', () => {
  const up = [
    { id: 'p1', status: 'CANCELLED' },
    { id: 'p2', status: 'POSTPONED' },
    { id: 'p3', status: 'SCHEDULED' },
  ];
  assert.strictEqual(TP.next(up).id, 'p2');
  assert.strictEqual(TP.next([]), undefined);
});
