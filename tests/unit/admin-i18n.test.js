// The administration console in the 9 languages (SYS-I18N-19): every French text of the console goes through tx() and
// has its translation in each dictionary js/i18n/admin/<code>.js, with the same {placeholders} and the same tags.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const CODES = ['en', 'de', 'it', 'es', 'pl', 'el', 'tr', 'nl'];
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const scripts = fs
  .readdirSync(path.join(ROOT, 'js'))
  .filter((f) => /^admin.*\.js$/.test(f))
  .map((f) => 'js/' + f);

// The literal French texts given to tx(): a computed text could not be found in the dictionaries.
function usedTexts() {
  const used = new Set();
  const computed = [];
  scripts.forEach((file) => {
    const text = read(file)
      .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/[^\n]*/gm, '')
      .replace(/function tx\(/g, '');
    [...text.matchAll(/\btx\(\s*('(?:[^'\\\n]|\\.)*'|[^\s)])/g)].forEach((m) => {
      if (m[1].startsWith("'"))
        used.add(new Function('return ' + m[1])()); // a string literal of our own source
      else computed.push(file + ': tx(' + m[1]);
    });
  });
  return { used, computed };
}
function dictionary(code) {
  const scope = {};
  new Function('window', read('js/i18n/admin/' + code + '.js'))(scope);
  return scope.VolleyAdminMessages[code];
}
const marks = (s) => [...String(s).matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
const tags = (s) => [...String(s).matchAll(/<\/?[a-z]+/g)].map((m) => m[0]).sort();

test('every text of the console goes to tx() as a literal', () => {
  const { used, computed } = usedTexts();
  assert.ok(used.size > 600, 'the console texts are found (' + used.size + ')');
  assert.deepEqual(computed, []);
});

CODES.forEach((code) => {
  test('the console dictionary ' + code + ' has every text, no other, same placeholders and tags', () => {
    const { used } = usedTexts();
    const d = dictionary(code);
    const missing = [...used].filter((k) => d[k] == null);
    const unused = Object.keys(d).filter((k) => !used.has(k));
    assert.deepEqual(missing, [], code + ': texts without translation');
    assert.deepEqual(unused, [], code + ': translations of texts the console no longer has');
    const wrong = Object.keys(d).filter(
      (k) => marks(k).join() !== marks(d[k]).join() || tags(k).join() !== tags(d[k]).join() || !String(d[k]).trim()
    );
    assert.deepEqual(wrong, [], code + ': placeholders or tags changed');
  });
});

test('tx() gives the French text in Node, with its placeholders filled', () => {
  const I = require('../../js/admin-i18n.js');
  assert.equal(I.lang(), 'fr');
  assert.equal(I.locale(), 'fr-FR');
  assert.equal(I.t('Étape {n} sur {total}', { n: 2, total: 5 }), 'Étape 2 sur 5');
  assert.equal(I.t('Supprimer'), 'Supprimer');
});

test('tx() in the browser: the translation, else English, else French', () => {
  const src = read('js/admin-i18n.js');
  const run = (lang, messages) => {
    const scope = { VolleyPageI18n: { lang: () => lang }, VolleyAdminMessages: messages };
    new Function('globalThis', 'document', 'module', src)(
      scope,
      { readyState: 'complete', documentElement: {} },
      undefined
    );
    return scope.VolleyAdminI18n;
  };
  const de = run('de', { de: { Supprimer: 'Löschen' }, en: { Supprimer: 'Delete', Annuler: 'Cancel' } });
  assert.equal(de.t('Supprimer'), 'Löschen');
  assert.equal(de.t('Annuler'), 'Cancel');
  assert.equal(de.t('Retour'), 'Retour');
  assert.equal(de.locale(), 'de-DE');
  const fr = run('fr', { en: { Supprimer: 'Delete' } });
  assert.equal(fr.t('Supprimer'), 'Supprimer');
});

test('admin.html loads the translations before the scripts of the console', () => {
  const order = [...read('admin.html').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  const at = (f) => order.indexOf(f);
  assert.ok(at('js/page-i18n.js') >= 0 && at('js/page-i18n.js') < at('js/admin-i18n.js'));
  scripts
    .filter((f) => f !== 'js/admin-i18n.js')
    .forEach((f) => assert.ok(at(f) > at('js/admin-i18n.js'), f + ' after js/admin-i18n.js'));
});
