// Unit tests for the entry modes (window.VolleyEntryMode in js/entry-mode.js, TO_DO/MATCH-ENTRY-MODES.md) and their
// effect on the rotation replay (js/index-rotation.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts } = require('./load-browser-scripts');

const { VolleyEntryMode: E, VolleyRotation: R } = loadBrowserScripts(
  'js/shared-dom.js',
  'js/shared-domain.js',
  'js/entry-mode.js',
  'js/index-rotation.js'
);

const player = (extra) =>
  Object.assign(
    { entryMode: 'PLAYER', focus: { player: 7 }, firstRally: { antibesState: 'service' }, currentSet: 1 },
    extra || {}
  );

test('a match without entry mode is FULL; an unknown mode too', () => {
  assert.equal(E.of({}), 'FULL');
  assert.equal(E.of({ entryMode: 'OTHER' }), 'FULL');
  assert.equal(E.of({ entryMode: 'SCORE' }), 'SCORE');
  assert.equal(E.focusPlayer({ entryMode: 'FULL', focus: { player: 7 } }), null);
});

test('PLAYER offers the followed player and T; the other modes keep their own authors', () => {
  assert.equal(E.authors(player()).join(','), '7,T');
  assert.equal(E.authors({ entryMode: 'SCORE' }), null);
  assert.equal(E.authors({}), null);
});

test('the first serve alternates unless a set was started with an explicit choice', () => {
  const m = { firstRally: { antibesState: 'reception' } };
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((n) => E.firstServer(m, n)),
    ['B', 'A', 'B', 'A', 'B']
  );
  m.setStarts = { 3: { first: 'reception' } };
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((n) => E.firstServer(m, n)),
    ['B', 'A', 'B', 'A', 'B']
  );
  m.setStarts = { 3: { first: 'service' } };
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((n) => E.firstServer(m, n)),
    ['B', 'A', 'A', 'B', 'A']
  );
});

test('the choice proposed at a set start is the alternation from the previous set', () => {
  const m = { firstRally: { antibesState: 'service' } };
  assert.equal(E.proposedFirst(m, 2), 'reception');
  m.setStarts = { 2: { first: 'service' } };
  assert.equal(E.proposedFirst(m, 3), 'reception');
});

test('the followed player moves one zone at each side-out; without a starting zone it stays unknown', () => {
  const m = player({ firstRally: { antibesState: 'reception' } });
  m.startingRotation = E.focusRotation(m, 'p2');
  assert.equal(JSON.stringify(m.startingRotation), '{"p2":7}');
  const events = [
    { set: 1, winningTeam: 'team1' }, // side-out: rotate, P2 → P1
    { set: 1, winningTeam: 'team1' }, // our serve kept: no rotation
  ];
  assert.equal(E.focusZone(m, R.replay(m, events.slice(0, 0)).rot), 'p2');
  assert.equal(E.focusZone(m, R.replay(m, events).rot), 'p1');
  const unknown = player();
  unknown.startingRotation = E.focusRotation(unknown, null);
  assert.equal(E.focusZone(unknown, R.replay(unknown, events).rot), null);
});

test('the rotation replay serves first as the set start says', () => {
  const m = player({ setStarts: { 2: { first: 'reception' } }, currentSet: 2 });
  m.startingRotation = {};
  assert.equal(R.replay(m, []).serving, 'B');
});
