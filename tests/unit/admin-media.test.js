// UI-ADMIN-20 to -23: the checks of the logo of the club before it is sent (js/admin-media.js). No photo of a team or
// a player since 2026-12-26 (product owner; migration 041).
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../js/admin-media.js');

test('the type and the weight of the logo', () => {
  const file = (type, size, name) => ({ type, size, name: name || 'x' });
  assert.equal(M.checkFile('CLUB', file('image/png', 1000)), null);
  assert.equal(M.checkFile('CLUB', file('', 1000, 'logo.svg')), null);
  assert.equal(M.checkFile('CLUB', file('image/gif', 1000)), 'TYPE');
  assert.equal(M.checkFile('CLUB', file('image/jpeg', 6 * 1024 * 1024)), 'HEAVY');
});

test('the smallest size of the logo', () => {
  assert.equal(M.checkSize('CLUB', 199, 400), 'SMALL');
  assert.equal(M.checkSize('CLUB', 200, 200), null);
  assert.equal(M.message('SMALL', 'CLUB'), 'Image trop petite : 200 px au minimum.');
});

test('a new path in the folder of the club, never the same twice', () => {
  assert.equal(M.path('c1', 'CLUB', 'c1', 'image/png', 6), 'c1/logo-c1-6.png');
  assert.equal(M.path('c1', 'CLUB', 'c1', 'image/jpeg', 7), 'c1/logo-c1-7.jpg');
});

test('the block escapes the path and asks no consent', () => {
  const esc = (s) => String(s).replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const none = M.block({ kind: 'CLUB', id: 'c"1', path: null, esc });
  assert.match(none, /data-media-id="c&quot;1"/);
  assert.match(none, /Aucun logo/);
  assert.match(none, /Ajouter le logo/);
  const logo = M.block({ kind: 'CLUB', id: 'c1', path: 'c1/logo.png', esc });
  assert.doesNotMatch(logo, /consent|Consentement|disabled/i);
  assert.match(logo, /Logo enregistré/);
  assert.match(logo, /data-media-del/);
});

test('only the logo of the club is a kind', () => {
  assert.deepEqual(Object.keys(M.KINDS), ['CLUB']);
});
