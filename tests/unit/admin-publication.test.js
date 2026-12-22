// UI-ADMIN-27 to -29: the state, the buttons and the log texts of the page « Publication » (js/admin-publication.js).
const test = require('node:test');
const assert = require('node:assert');
const P = require('../../js/admin-publication.js');

const player = { type: 'PLAYER', number: 9, name: 'Lina' };

test('the public state of a result, then of its MVP', () => {
  assert.strictEqual(P.stateOf({ state: 'PENDING', mvp: player }).label, 'EN ATTENTE');
  assert.strictEqual(P.stateOf({ state: 'HIDDEN', mvp: player, mvpHidden: true }).label, 'RETIRÉ');
  assert.strictEqual(P.stateOf({ state: 'PUBLISHED', mvp: player, mvpHidden: true }).label, 'PUBLIÉ · MVP RETIRÉ');
  assert.strictEqual(P.stateOf({ state: 'PUBLISHED', mvp: { type: 'NONE' }, mvpHidden: true }).label, 'PUBLIÉ');
});

test('the buttons of the sheet follow the state', () => {
  const keys = (r) => P.actionsFor(r).map((a) => a[0]);
  assert.deepStrictEqual(keys({ state: 'PENDING', mvp: player }), ['PUBLISH', 'HIDE', 'HIDE_MVP']);
  assert.deepStrictEqual(keys({ state: 'PUBLISHED', mvp: player, mvpHidden: true }), ['HIDE', 'SHOW_MVP']);
  assert.deepStrictEqual(keys({ state: 'HIDDEN', mvp: { type: 'NONE' } }), ['PUBLISH']);
  assert.deepStrictEqual(keys({ state: 'PUBLISHED', mvp: null }), ['HIDE']);
});

test('the texts of the log and the count of the waiting results', () => {
  assert.strictEqual(P.changeText({ before: 'AUTO', after: 'APPROVAL' }), 'À la fin → Après accord');
  assert.strictEqual(P.changeText({ before: 'PUBLISHED', after: 'HIDDEN' }), 'Publié → Retiré');
  assert.strictEqual(P.changeText({ before: '3–2, MVP #4 Zoé', after: null }), '3–2, MVP #4 Zoé → —');
  assert.strictEqual(P.actionText('MVP_SHOWN'), 'MVP remis');
  assert.strictEqual(P.mvpText(player), '#9 Lina');
  assert.strictEqual(P.mvpText(null), '—');
  assert.strictEqual(P.pending([{ state: 'PENDING' }, { state: 'PUBLISHED' }, { state: 'PENDING' }]), 2);
});
