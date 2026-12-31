// Storage keys live in one map, VolleyDomain.STORAGE (js/shared-domain.js, SYS-ARCH-11, SYS-DATA): no module writes a
// key as a literal, except the modules that run without that map (before it, on admin.html or in Node), whose literal
// must be the value of the map.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadBrowserScripts, ROOT } = require('./load-browser-scripts');

const { VolleyDomain } = loadBrowserScripts('js/shared-domain.js');
const KEYS = Object.values(VolleyDomain.STORAGE);
// Modules allowed to write a key: the map itself; the adapter, which also runs in Node (SYS-ARCH-10); js/splash.js,
// loaded before the map; js/sync-config.js and js/sync-account.js, which also run on admin.html; js/sync-account.js and
// js/spectator-follow-model.js, loaded by require() in the unit tests.
const ALLOWED = new Set([
  'js/shared-domain.js',
  'statistics/adapter.js',
  'js/splash.js',
  'js/sync-config.js',
  'js/sync-account.js',
  'js/spectator-follow-model.js',
  'js/admin-wizard.js', // runs on admin.html, which does not load the map
  // The scripts of the standalone pages (moved out of them for the CSP, SYS-SEC-14), which do not load the map.
  'js/page-club-request.js',
  'js/page-connexion.js',
  'js/page-join.js',
  'js/page-legal.js',
  'js/page-i18n.js',
]);
const LITERAL =
  /['"]((?:volley(?:Live|Capture|Spectator|MatchHub|MatchLibrary|Analysis)|volleylive|vl)\.[A-Za-z0-9.]+)['"]/g;

function modules() {
  const out = [];
  for (const dir of ['.', 'js', 'statistics']) {
    for (const name of fs.readdirSync(path.join(ROOT, dir))) {
      if (!name.endsWith('.js') || name === 'eslint.config.js') continue;
      out.push(dir === '.' ? name : dir + '/' + name);
    }
  }
  return out;
}

test('the map holds each storage key once', () => {
  assert.equal(new Set(KEYS).size, KEYS.length);
});

test('no module writes a storage key as a literal, except those that run without the map, with its value', () => {
  const found = [];
  for (const file of modules()) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const m of source.matchAll(LITERAL)) {
      if (file === 'js/shared-domain.js') continue;
      found.push(m[1]);
      assert.ok(ALLOWED.has(file), `${file} writes the key ${m[1]}: use window.VolleyDomain.STORAGE`);
      // The adapter also reads the keys of former formats (v2), which no other module knows.
      if (file !== 'statistics/adapter.js')
        assert.ok(KEYS.includes(m[1]), `${file}: the key ${m[1]} is not in VolleyDomain.STORAGE`);
    }
  }
  assert.ok(found.includes('volleyLive.syncConfig.v1'), 'the check sees the literal keys');
});
