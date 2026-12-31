// The public pages in the 9 languages (SYS-I18N-17): every English text of the pages and of their scripts has its
// translation in each dictionary of js/i18n/pages, with the same tags; js/page-i18n.js picks the language.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..', '..');
const CODES = ['de', 'it', 'es', 'pl', 'el', 'tr', 'nl'];
const SCRIPTS = ['js/page-connexion.js', 'js/page-join.js', 'js/page-club-request.js', 'js/page-legal.js'];
const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

function dictionaries() {
  const sandbox = { window: {} };
  for (const c of CODES) vm.runInNewContext(read('js/i18n/pages/' + c + '.js'), sandbox);
  return sandbox.window.VolleyPageMessages;
}
// The English texts of the scripts: the « en: { … } » tables and the I.t('…') calls.
function scriptTexts() {
  const out = new Set();
  const walk = (v) => {
    if (typeof v === 'string') {
      if (norm(v)) out.add(norm(v));
    } else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  for (const f of SCRIPTS) {
    const s = read(f);
    let i = 0;
    while ((i = s.indexOf('en: {', i)) >= 0) {
      let k = i + 4,
        depth = 0;
      for (; k < s.length; k++) {
        if (s[k] === '{') depth++;
        else if (s[k] === '}' && --depth === 0) break;
      }
      walk(vm.runInNewContext('(' + s.slice(i + 4, k + 1) + ')'));
      i = k;
    }
    for (const m of s.matchAll(/I\.t\('((?:[^'\\]|\\.)*)'\)/g)) out.add(norm(vm.runInNewContext("'" + m[1] + "'")));
  }
  for (const f of ['aide.html', 'privacy.html'])
    for (const m of read(f).matchAll(/data-title-en="([^"]*)"/g)) out.add(norm(m[1]));
  return out;
}
const tags = (s, code) =>
  (s.match(/<[^>]+>/g) || []).map((t) =>
    t.replace(/(aria-label|title|alt)="[^"]*"/g, '$1=""').replace('lang=' + code, 'lang=en')
  );

test('every language has a dictionary of the public pages with the same keys and tags', () => {
  const d = dictionaries();
  const keys = Object.keys(d.de).sort();
  assert.ok(keys.length > 100);
  for (const c of CODES) {
    assert.deepStrictEqual(Object.keys(d[c]).sort(), keys, c);
    for (const k of keys) {
      assert.ok(norm(d[c][k]), c + ': empty text for ' + k);
      assert.deepStrictEqual(tags(d[c][k], c), tags(k, 'en'), c + ': tags of ' + k.slice(0, 60));
    }
  }
});

test('every English text of the page scripts is translated', () => {
  const d = dictionaries();
  const missing = [...scriptTexts()].filter((s) => !(s in d.de));
  assert.deepStrictEqual(missing, []);
});

test('the language: ?lang=, then the stored choice, then the device, then English; a dictionary written for the others', () => {
  const src = read('js/page-i18n.js');
  const run = (search, stored, nav) => {
    const written = [];
    const w = {
      location: { search: search },
      localStorage: { getItem: () => (stored ? JSON.stringify(stored) : null) },
      navigator: { language: nav, languages: [nav] },
      document: {
        readyState: 'loading',
        write: (h) => written.push(h),
        documentElement: {},
        body: null,
        querySelectorAll: () => [],
        querySelector: () => null,
        addEventListener: () => {},
      },
    };
    w.window = w;
    vm.runInNewContext(src, w);
    return { lang: w.VolleyPageI18n.lang(), written: written.join('') };
  };
  assert.strictEqual(run('?lang=tr', 'de', 'it-IT').lang, 'tr');
  assert.strictEqual(run('', 'de', 'it-IT').lang, 'de');
  assert.strictEqual(run('', null, 'el-GR').lang, 'el');
  assert.strictEqual(run('', null, 'ja-JP').lang, 'en');
  assert.strictEqual(run('?lang=xx', null, 'fr-FR').lang, 'fr');
  assert.match(run('?lang=pl', null, 'fr-FR').written, /js\/i18n\/pages\/pl\.js/);
  assert.strictEqual(run('?lang=en', null, 'fr-FR').written, '');
});

test('each public page loads js/page-i18n.js before its own script', () => {
  const pages = {
    'connexion.html': 'page-connexion',
    'rejoindre.html': 'page-join',
    'club-request.html': 'page-club-request',
    'aide.html': 'page-legal',
    'privacy.html': 'page-legal',
  };
  for (const [p, s] of Object.entries(pages)) {
    const h = read(p);
    const a = h.indexOf('js/page-i18n.js'),
      b = h.indexOf('js/' + s + '.js');
    assert.ok(a > 0 && b > a, p);
  }
});
