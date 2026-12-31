// Translations (js/shared-i18n.js, js/i18n/*.js): complete dictionaries, every key used exists, no orphan key,
// language choice and fallbacks.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadBrowserScriptsWith, ROOT } = require('./load-browser-scripts');

const DICTIONARIES = ['js/i18n/fr.js', 'js/i18n/en.js'];
// Keys built at run time from a prefix (t('language.' + code)): every key with these prefixes counts as used.
// coachInsights.: titles and facts of the insights, returned as keys by the engine (js/coach-insights-model.js).
const DYNAMIC_PREFIXES = [
  'coach.ov.',
  'spectator.follow.role.',
  'spectator.follow.tile.',
  'spectator.follow.moment.', // what a highlight is, on the card of the player (js/spectator-follow.js)
  'spectator.follow.hl.',
  'spectator.wmn.type.', // type label of an insight (js/spectator-wmn-view.js)
  'attackShare.mixPoint',
  'grade.',
  'supporters.source.', // channel of a subscription (js/sync-share.js, slice S3)
  'kit.tab.', // tabs of the invitation kit (js/invite-kit.js)
  'supporters.level.', // three levels of a team (js/sync-share.js, slice S4)
  'supporter.pref.', // notification choices of a followed team (js/supporter.js, slice S5)
  'mvp.group.',
  'mvpCard.',
  'fullReport.mvpBy.', // column titles of the MVP dialog, one per group (js/match-mvp.js)
  'mvp.rule.', // ranking rule under each column (js/match-mvp.js)
  'mvp.also.', // « Aussi en … » on a card in two groups (js/match-mvp.js)
  'language.',
  'action.',
  'settings.theme.',
  'settings.role.',
  'coachInsights.',
  'fullReport.',
  'voice.',
  'voiceTest.',
  'player.roleShort.',
  'player.roleLong.',
  'player.metric.',
  'player.metricShort.',
  'player.counts.',
  'player.tab.',
  'player.attack.pressure.',
  'coach.duel.detail.sample.',
];

function memoryStorage(values) {
  const data = { ...values };
  return {
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
  };
}
function load(storedLanguage, deviceLanguages) {
  const storage = memoryStorage(
    storedLanguage === undefined ? {} : { 'volleyLive.language.v1': JSON.stringify(storedLanguage) }
  );
  const document = { documentElement: {}, readyState: 'complete', querySelectorAll: () => [] };
  return loadBrowserScriptsWith(
    deviceLanguages
      ? { document, localStorage: storage, navigator: { languages: deviceLanguages, language: deviceLanguages[0] } }
      : { document, localStorage: storage },
    'js/shared-domain.js',
    ...DICTIONARIES,
    'js/shared-i18n.js'
  );
}
function placeholders(text) {
  return (text.match(/\{\w+\}/g) || []).sort().join(',');
}
// Source files that may use translation keys.
function sourceFiles() {
  const out = [];
  (function walk(dir) {
    for (const name of fs.readdirSync(path.join(ROOT, dir))) {
      const rel = path.join(dir, name);
      if (/^(node_modules|tests|docs|Backlog|icons|\.git|statistics[\\/]data)/.test(rel)) continue;
      const stat = fs.statSync(path.join(ROOT, rel));
      if (stat.isDirectory()) walk(rel);
      // The dictionaries and the i18n module itself (its comments show the syntax) are not scanned.
      else if (
        /\.(js|html)$/.test(name) &&
        !/^js[\\/]i18n[\\/]/.test(rel) &&
        !['shared-i18n.js', 'eslint.config.js'].includes(name)
      )
        out.push(rel);
    }
  })('');
  return out;
}
// keys: keys used directly (t('key'), data-i18n, data-i18n-attr), which must all exist.
// literals: every 'word.word' string literal of the code, which marks a key as used (for example a key chosen with
// a ternary: t(n === 1 ? 'teams.countOne' : 'teams.countMany')).
function usedKeys() {
  const keys = new Set(),
    literals = new Set();
  for (const file of sourceFiles()) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const m of src.matchAll(/\bt\(\s*'([\w.]+)'/g)) keys.add(m[1]);
    for (const m of src.matchAll(/data-i18n="([\w.]+)"/g)) keys.add(m[1]);
    for (const m of src.matchAll(/data-i18n-attr="([^"]+)"/g))
      m[1].split(';').forEach((pair) => keys.add(pair.split(':')[1].trim()));
    for (const m of src.matchAll(/'([a-z]+\.[A-Za-z0-9.]+)'/g)) literals.add(m[1]);
  }
  return { keys, literals };
}

test('both dictionaries have the same keys, no empty text and the same placeholders', () => {
  const { VolleyI18nMessages: M } = load();
  const fr = M.fr,
    en = M.en;
  assert.deepEqual(Object.keys(en).sort(), Object.keys(fr).sort(), 'same keys in fr and en');
  for (const key of Object.keys(fr)) {
    assert.ok(String(fr[key]).trim() && String(en[key]).trim(), 'empty text for ' + key);
    assert.equal(placeholders(en[key]), placeholders(fr[key]), 'placeholders of ' + key);
  }
});

// SYS-I18N-11 (product owner, 2026-12-25): the French texts say « vous », never « tu ».
test('the French texts use vous, not tu', () => {
  const { VolleyI18nMessages: M } = load();
  const informal =
    /(?<!\p{L})(tu|toi|ton|ta|tes)(?!\p{L})|-tu(?!\p{L})|-toi(?!\p{L})|(?<!\p{L})t’\p{L}|(?<![\p{L}’])(Crée|Choisis|Sélectionne|Touche|Appuie|Saisis|Vérifie|Ajoute|Utilise|Suis|Scanne|Réessaie|Coche|Sois|Ouvre|Regarde|Indique|Confirme|Demande|Renseigne|Nomme|Reviens|Mets|Libère|Prépare|Consulte|Importe|Fais)(?!\p{L})/u;
  const found = Object.entries(M.fr).filter(([, v]) => informal.test(v));
  assert.deepEqual(
    found.map(([k]) => k),
    [],
    'texts with tu'
  );
});

test('every key used in the code exists, and every key is used', () => {
  const { VolleyI18nMessages: M } = load();
  const defined = new Set(Object.keys(M.fr));
  const { keys, literals } = usedKeys();
  // A key ending with a dot is a prefix completed at run time (see DYNAMIC_PREFIXES).
  const missing = [...keys].filter((k) => !defined.has(k) && !k.endsWith('.'));
  assert.deepEqual(missing, [], 'keys used in the code but missing from the dictionaries');
  const orphans = [...defined].filter(
    (k) => !keys.has(k) && !literals.has(k) && !DYNAMIC_PREFIXES.some((p) => k.startsWith(p))
  );
  assert.deepEqual(orphans, [], 'keys defined but never used');
});

test('the choice of Settings, else the language of the device, else English; unknown choices ignored', () => {
  assert.equal(load().VolleyI18n.lang(), 'fr'); // the loader gives a French device
  assert.equal(load('en').VolleyI18n.lang(), 'en');
  assert.equal(load('xx').VolleyI18n.lang(), 'fr');
  assert.equal(load('fr', ['en-US']).VolleyI18n.lang(), 'fr');
  assert.equal(load(undefined, ['en-GB', 'fr-FR']).VolleyI18n.lang(), 'en');
  assert.equal(load(undefined, ['de-AT', 'FR-ch']).VolleyI18n.lang(), 'fr'); // first language the app has
  assert.equal(load(undefined, ['de-DE']).VolleyI18n.lang(), 'en'); // a language the app does not have yet
  assert.equal(load(undefined, []).VolleyI18n.lang(), 'en');
  assert.equal(load('en').VolleyI18n.t('settings.title'), 'Settings');
  assert.equal(load().VolleyI18n.t('settings.title'), 'Réglages');
});

test('placeholders are replaced, missing keys fall back to the key and are reported once', () => {
  const ctx = load('en');
  ctx.VolleyI18nMessages.en['test.hello'] = 'Hello {name}, {count} sets';
  assert.equal(ctx.VolleyI18n.t('test.hello', { name: 'Ana', count: 2 }), 'Hello Ana, 2 sets');
  assert.equal(ctx.VolleyI18n.t('test.hello', { name: 'Ana' }), 'Hello Ana, {count} sets');
  const warnings = [];
  const original = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    assert.equal(ctx.VolleyI18n.t('nope.key'), 'nope.key');
    ctx.VolleyI18n.t('nope.key');
  } finally {
    console.warn = original;
  }
  assert.equal(warnings.length, 1);
});

test('a key missing in English falls back to French', () => {
  const ctx = load('en');
  ctx.VolleyI18nMessages.fr['test.only'] = 'Seulement en français';
  assert.equal(ctx.VolleyI18n.t('test.only'), 'Seulement en français');
});

test('a key missing in another language falls back to English, then to French', () => {
  const ctx = load();
  ctx.VolleyI18nMessages.de = { 'settings.title': 'Einstellungen' };
  const de = loadBrowserScriptsWith(
    {
      document: { documentElement: {}, readyState: 'complete', querySelectorAll: () => [] },
      localStorage: memoryStorage({ 'volleyLive.language.v1': '"de"' }),
      VolleyI18nMessages: {
        fr: ctx.VolleyI18nMessages.fr,
        en: ctx.VolleyI18nMessages.en,
        de: { 'settings.title': 'Einstellungen' },
      },
    },
    'js/shared-domain.js',
    'js/shared-i18n.js'
  );
  assert.equal(de.VolleyI18n.lang(), 'de');
  assert.deepEqual(JSON.parse(JSON.stringify(de.VolleyI18n.SUPPORTED)), ['fr', 'en', 'de']);
  assert.equal(de.VolleyI18n.t('settings.title'), 'Einstellungen');
  assert.equal(de.VolleyI18n.t('settings.save'), 'SAVE SETTINGS');
  de.VolleyI18nMessages.fr['test.only'] = 'Seulement en français';
  assert.equal(de.VolleyI18n.t('test.only'), 'Seulement en français');
});

test('the 9 languages of the product, each with its own name and a flag; only the loaded ones are offered', () => {
  const i18n = load().VolleyI18n;
  assert.deepEqual(JSON.parse(JSON.stringify(i18n.LANGUAGES.map((l) => l.code))), [
    'fr',
    'en',
    'de',
    'it',
    'es',
    'pl',
    'el',
    'tr',
    'nl',
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(i18n.SUPPORTED)), ['fr', 'en']);
  for (const { code, name } of i18n.LANGUAGES) {
    assert.ok(name, code);
    assert.match(
      i18n.flag(code),
      /^<svg class="lang-flag" viewBox="[\d. ]+"[^>]*aria-hidden="true"[^>]*>.+<\/svg>$/,
      code
    );
    assert.doesNotMatch(i18n.flag(code), /\sid=/, code); // inline, drawn several times on one page
    assert.ok(i18n.t('language.name.' + code) !== 'language.name.' + code, code);
  }
  assert.equal(i18n.flag('xx'), '');
});

test('setLanguage stores supported languages only', () => {
  const ctx = load();
  assert.equal(ctx.VolleyI18n.setLanguage('en'), true);
  assert.equal(ctx.localStorage.getItem('volleyLive.language.v1'), '"en"');
  assert.equal(ctx.VolleyI18n.setLanguage('xx'), false);
});
