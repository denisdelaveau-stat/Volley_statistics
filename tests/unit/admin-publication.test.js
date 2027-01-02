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

test('the live of a supporter: match, score, state and the buttons the server accepts', () => {
  const b = { team: 'U15', title: 'U15_vs_Nice_Est_2027-01-02', state: 'LIVE', shown: true };
  assert.strictEqual(P.supporterMatch(b), 'U15 – Nice_Est');
  const score = {
    setsA: 1,
    setsB: 1,
    sets: [
      { a: 25, b: 20 },
      { a: 8, b: 12 },
    ],
  };
  assert.strictEqual(
    P.supporterScore({ state: 'LIVE', score }),
    '25-20 · 8-12',
    'the set under way is not counted as won'
  );
  assert.strictEqual(P.supporterScore({ state: 'ENDED', score }), '1–1');
  assert.strictEqual(P.supporterScore({ state: 'LIVE', score: { sets: [] } }), '');
  const keys = (x) => P.supporterActions(x).map((a) => a[0]);
  const label = (x) => P.supporterState(x).label;
  assert.strictEqual(label(b), 'EN DIRECT');
  assert.strictEqual(label({ ...b, shown: false }), 'EN DIRECT, NON AFFICHÉ');
  assert.deepStrictEqual(keys(b), ['HIDE', 'BLOCK']);
  assert.deepStrictEqual(keys({ state: 'HIDDEN' }), ['SHOW', 'BLOCK']);
  assert.deepStrictEqual(
    keys({ state: 'HIDDEN', blocked: true }),
    [],
    'the server refuses to put back a blocked account'
  );
  assert.strictEqual(label({ state: 'HIDDEN', blocked: true }), 'COMPTE BLOQUÉ');
  const ended = (resultState) => ({ state: 'ENDED', resultState });
  assert.deepStrictEqual(keys(ended('PENDING')), ['PUBLISH', 'IGNORE', 'BLOCK']);
  assert.deepStrictEqual(keys(ended('PUBLISHED')), ['IGNORE', 'BLOCK']);
  assert.deepStrictEqual(keys(ended('IGNORED')), ['PUBLISH', 'BLOCK']);
  assert.deepStrictEqual(keys(ended('NONE')), ['BLOCK']);
  assert.strictEqual(P.supportersWaiting([ended('PENDING'), ended('NONE'), b]), 1);
  assert.strictEqual(P.supportersWaiting(null), 0);
});

test('every action of a supporter’s live has its words in the log', () => {
  ['RULE', 'LIVE', 'HIDDEN', 'SHOWN', 'PUBLISHED', 'IGNORED', 'BLOCKED', 'UNBLOCKED'].forEach((a) =>
    assert.notStrictEqual(P.actionText('SUPPORTER_' + a), 'SUPPORTER_' + a)
  );
  assert.strictEqual(P.changeText({ before: 'REFUSED', after: 'ACCEPTED' }), 'Refusés → Acceptés');
  assert.strictEqual(P.changeText({ before: null, after: null }), '—');
});
