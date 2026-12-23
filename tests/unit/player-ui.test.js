// Role vocabulary and court zone label (js/shared-player-ui.js, spec docs/specs/UI-PLAYER-CARD.md -20 to -22, decision D6).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScriptsWith } = require('./load-browser-scripts');

function load(lang) {
  const store = { 'volleyLive.language.v1': JSON.stringify(lang) };
  const localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem() {} };
  const document = { documentElement: {}, readyState: 'complete', querySelectorAll: () => [] };
  return loadBrowserScriptsWith(
    { document, localStorage },
    'js/shared-dom.js',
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
  assert.equal(U.roleShort(''), 'NA');
  assert.equal(U.roleShort('coach'), 'COACH');
});

test('chip: number in the role colour class, sizes, optional parts, role never given by colour alone', () => {
  const U = load('fr');
  const html = U.chip({ number: 11, name: 'Martin', position: 'opp' }, { size: 'md', name: true, role: true, zone: 2 });
  assert.match(html, /^<span class="pc-chip pc-chip-md pc-role-OPP"/);
  assert.match(html, /<span class="pc-chip-dot" aria-hidden="true">11<\/span>/);
  assert.match(html, /<span class="pc-chip-name">Martin<\/span><span class="pc-chip-role">Po<\/span>/);
  assert.match(html, /<span class="pc-chip-zone">Zone 2<\/span>/);
  // Number only: the role is in the accessible name.
  const dot = U.chip({ number: 7, position: 'setter' }, { size: 'xs' });
  assert.match(dot, /pc-chip-xs pc-role-S/);
  assert.match(dot, /aria-label="#7 · Passeur"/);
  // A chip that opens the sheet is a button with its label; unknown sizes fall back to sm.
  const button = U.chip({ number: 3, name: 'Léa', position: 'LIB' }, { size: 'huge', button: true });
  assert.match(button, /^<button class="pc-chip pc-chip-sm pc-role-L"[^>]* type="button" aria-label="#3 Léa · Libero"/);
  assert.match(U.chip({ number: '<b>' }, {}), /&lt;b&gt;/, 'escaped');
});

test('the role palette is declared once: css/player-card.css, overridden by css/themes.css only (-23, -87)', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { ROOT } = require('./load-browser-scripts');
  const skip = new Set(['node_modules', 'docs', 'tests', 'Backlog', 'vendor', '.git']);
  const files = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(css|html)$/.test(entry.name)) files.push(full);
    }
  })(ROOT);
  const allowed = ['css/player-card.css', 'css/themes.css'];
  const declaration = /--role-(?:opp|setter|oh|mb|libero|set|lib)(?:-surface|-text)?\s*:\s*#/;
  const offenders = files
    .map((f) => path.relative(ROOT, f).split(path.sep).join('/'))
    .filter((f) => !allowed.includes(f) && declaration.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  assert.deepEqual(offenders, [], 'role colours declared outside the shared files');
  const shared = fs.readFileSync(path.join(ROOT, 'css/player-card.css'), 'utf8');
  for (const role of ['opp', 'setter', 'oh', 'mb', 'libero'])
    for (const suffix of ['', '-surface', '-text'])
      assert.match(shared, new RegExp('--role-' + role + suffix + ':\\s*#'), `--role-${role}${suffix}`);
});

test('retired player surfaces do not come back (UI-PLAYER-CARD-82 to -84, -86)', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { ROOT } = require('./load-browser-scripts');
  const sources = ['coach.js', ...fs.readdirSync(path.join(ROOT, 'js')).map((f) => 'js/' + f)]
    .filter((f) => f.endsWith('.js'))
    .map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]);
  const retired = [
    'renderDetail', // former player detail view of « Joueurs »
    'playerDetailCta', // « Voir le détail joueur »
    'summaryCards', // summary of « Joueurs »
    'contributionBars',
    'data-all-actions',
    'matrix.popTotals', // totals of the Rallye Matrix pop-up
    'livePlayerStats(p, events', // PLAYER FOCUS calculations outside the model
    'function skillEfficiency(',
    'function performance(',
  ];
  const found = [];
  for (const [file, text] of sources)
    for (const name of retired)
      if (file !== 'js/shared-player-model.js' && text.includes(name)) found.push(`${file}: ${name}`);
  assert.deepEqual(found, []);
});

test('the player modules name their spec, are precached and declare their globals (-94, -96)', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { ROOT } = require('./load-browser-scripts');
  const files = [
    'js/shared-player-model.js',
    'js/shared-player-ui.js',
    'js/shared-score-gap.js',
    'js/coach-sheet.js',
    'js/coach-sheet-tabs.js',
    'css/player-card.css',
    'css/coach-sheet.css',
  ];
  const worker = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const tracked = require('node:child_process')
    .execFileSync('git', ['ls-files', ...files], { cwd: ROOT, encoding: 'utf8' })
    .split('\n');
  for (const file of files) {
    const head = fs.readFileSync(path.join(ROOT, file), 'utf8').slice(0, 1200);
    assert.match(head, /Spec: docs\/specs\/UI-PLAYER-CARD\.md/, file + ' names its spec');
    assert.ok(worker.includes("'" + file + "'"), file + ' is in the precache of sw.js');
    assert.ok(tracked.includes(file), file + ' is tracked by git');
  }
  const eslint = fs.readFileSync(path.join(ROOT, 'eslint.config.js'), 'utf8');
  for (const name of ['VolleyPlayer', 'VolleyPlayerUI', 'VolleyScoreGap'])
    assert.match(eslint, new RegExp('\\b' + name + ": 'readonly'"), name);
});
