// UI-ADMIN-20 to -23: the checks of a logo or a photo before it is sent (js/admin-media.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../js/admin-media.js');

test('the type and the weight of a file, by kind', () => {
  const file = (type, size, name) => ({ type, size, name: name || 'x' });
  assert.equal(M.checkFile('PLAYER', file('image/png', 1000)), null);
  assert.equal(M.checkFile('PLAYER', file('image/svg+xml', 1000)), 'TYPE'); // SVG only for the logo
  assert.equal(M.checkFile('CLUB', file('', 1000, 'logo.svg')), null);
  assert.equal(M.checkFile('TEAM', file('image/gif', 1000)), 'TYPE');
  assert.equal(M.checkFile('TEAM', file('image/jpeg', 6 * 1024 * 1024)), 'HEAVY');
});

test('the smallest size of each kind', () => {
  assert.equal(M.checkSize('PLAYER', 800, 999), 'SMALL');
  assert.equal(M.checkSize('PLAYER', 300, 1000), null);
  assert.equal(M.checkSize('TEAM', 1079, 2000), 'SMALL');
  assert.equal(M.checkSize('CLUB', 199, 400), 'SMALL');
  assert.equal(M.message('SMALL', 'TEAM'), 'Image trop petite : 1080 px de large au minimum · JPEG ou PNG.');
});

test('a new path in the folder of the club, never the same twice', () => {
  assert.equal(M.path('c1', 'PLAYER', 'p1', 'image/jpeg', 5), 'c1/player-p1-5.jpg');
  assert.equal(M.path('c1', 'CLUB', 'c1', 'image/png', 6), 'c1/logo-c1-6.png');
  assert.equal(M.path('c1', 'TEAM', 't1', 'image/webp', 7), 'c1/team-t1-7.webp');
  assert.equal(M.day('2026-12-22T10:00:00Z'), '22/12/2026');
});

test('the block escapes the path and asks the consent for a photo only', () => {
  const esc = (s) => String(s).replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const player = M.block({ kind: 'PLAYER', id: 'p"1', path: null, esc });
  assert.match(player, /data-media-agree/);
  assert.match(player, /data-media-id="p&quot;1"/);
  assert.match(player, /disabled/);
  const logo = M.block({ kind: 'CLUB', id: 'c1', path: 'c1/logo.png', esc });
  assert.doesNotMatch(logo, /data-media-agree/);
  assert.match(logo, /Logo enregistré/);
  assert.match(logo, /data-media-del/);
});
