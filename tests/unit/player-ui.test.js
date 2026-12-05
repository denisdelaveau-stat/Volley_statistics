// Role vocabulary and court zone label (js/shared-player-ui.js, spec TO_DO/UI-PLAYER-CARD.md -20 to -22, decision D6).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScriptsWith } = require('./load-browser-scripts');

function load(lang) {
  const store = { 'volleyLive.language.v1': JSON.stringify(lang) };
  const localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem() {} };
  const document = { documentElement: {}, readyState: 'complete', querySelectorAll: () => [] };
  return loadBrowserScriptsWith(
    { document, localStorage },
    'js/shared-domain.js',
    'js/i18n/fr.js',
    'js/i18n/en.js',
    'js/shared-i18n.js',
    'js/shared-player-ui.js'
  ).VolleyPlayerUI;
}
const VALUES = ['setter', 'oh', 'mb', 'opp', 'libero'];

test('French chip codes and labels: Pa, R4, C, Po, L / Passeur, R4, Central, Pointu, Libero', () => {
  const U = load('fr');
  assert.deepEqual(VALUES.map(U.roleShort), ['Pa', 'R4', 'C', 'Po', 'L']);
  assert.deepEqual(VALUES.map(U.roleLong), ['Passeur', 'R4', 'Central', 'Pointu', 'Libero']);
  assert.equal(new Set(VALUES.map(U.roleShort)).size, 5, 'no two positions share a chip code');
  assert.equal(U.zone(4), 'Zone 4');
  assert.equal(U.zone('p6'), 'Zone 6');
});

test('English chip codes and labels: S, OH, MB, OPP, L / Setter, OH, MB, OPP, Libero', () => {
  const U = load('en');
  assert.deepEqual(VALUES.map(U.roleShort), ['S', 'OH', 'MB', 'OPP', 'L']);
  assert.deepEqual(VALUES.map(U.roleLong), ['Setter', 'OH', 'MB', 'OPP', 'Libero']);
  assert.equal(U.zone(1), 'Zone 1');
});

test('every data spelling of a role gives the same label; SET, SETTER and LIB never reach the screen', () => {
  const U = load('fr');
  for (const [value, code] of [
    ['SET', 'Pa'],
    ['SETTER', 'Pa'],
    ['S', 'Pa'],
    ['LIB', 'L'],
    ['LIBERO', 'L'],
    ['opposite', 'Po'],
    ['OPP', 'Po'],
  ])
    assert.equal(U.roleShort(value), code, value);
  assert.equal(U.roleShort(''), '—');
  assert.equal(U.roleShort('coach'), 'COACH');
});
