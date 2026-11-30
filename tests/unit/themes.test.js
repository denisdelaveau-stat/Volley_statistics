// Themes (css/themes.css, js/shared-theme.js): every text / background pair of Carbone and Clair meets WCAG AA, of
// Intense WCAG AAA (SYS-DESIGN-03, -09, -10); the theme module accepts the four known themes and migrates « ciment ».
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadBrowserScriptsWith, ROOT } = require('./load-browser-scripts');

const CSS = fs.readFileSync(path.join(ROOT, 'css/themes.css'), 'utf8');

function tokens(theme) {
  const block = CSS.match(new RegExp(`html\\[data-theme='${theme}'\\] \\{([^}]*)\\}`));
  assert.ok(block, `token block of ${theme}`);
  const values = {};
  for (const [, name, value] of block[1].matchAll(/--([\w-]+):\s*([^;]+);/g)) values[name] = value.trim();
  return values;
}

function luminance(hex) {
  const rgb = hex
    .replace('#', '')
    .match(/../g)
    .map((part) => parseInt(part, 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const ROLES = ['opp', 'setter', 'oh', 'mb', 'libero'];
const ACTION_TEXT = {
  service: 'opp',
  reception: 'opp',
  block: 'oh',
  attack: 'oh',
  set: 'mb',
  defense: 'mb',
  freeball: 'setter',
};

for (const [theme, min] of [
  ['carbon', 4.5],
  ['light', 4.5],
  ['intense', 7],
]) {
  test(`${theme}: text pairs meet WCAG ${min === 7 ? 'AAA (7:1)' : 'AA (4.5:1)'}`, () => {
    const t = tokens(theme);
    const pairs = [
      ['text on background', t['th-text'], t['th-bg']],
      ['text on surface', t['th-text'], t['th-surface']],
      ['muted text on surface', t['th-muted'], t['th-surface']],
      ['muted text on background', t['th-muted'], t['th-bg']],
      ['accent text on surface', t['th-accent'], t['th-surface']],
      ['ink on accent', t['th-accent-ink'], t['th-accent']],
      ['score digits', t['th-score-ink'], t['th-score-box']],
      ...ROLES.map((role) => [`${role} key`, t[`role-${role}-text`], t[`role-${role}-surface`]]),
      ...Object.entries(ACTION_TEXT).map(([action, role]) => [
        `${action} key`,
        t[`role-${role}-text`],
        t[`rt-action-${action}-surface`],
      ]),
    ];
    for (const [name, fg, bg] of pairs) {
      const ratio = contrast(fg, bg);
      assert.ok(ratio >= min, `${theme} ${name}: ${fg} on ${bg} = ${ratio.toFixed(2)}:1`);
    }
  });
}

function coachTokens(theme) {
  const block = CSS.match(new RegExp(`html\\[data-theme='${theme}'\\] \\.coach-app \\{([^}]*)\\}`));
  assert.ok(block, `coach token block of ${theme}`);
  const values = {};
  for (const [, name, value] of block[1].matchAll(/--([\w-]+):\s*([^;]+);/g)) values[name] = value.trim();
  return values;
}

for (const [theme, min] of [
  ['carbon', 4.5],
  ['light', 4.5],
  ['intense', 7],
]) {
  test(`${theme}: Coach View status colours read on its panels`, () => {
    const surface = tokens(theme)['th-surface'];
    const t = coachTokens(theme);
    for (const status of ['good', 'watch', 'bad']) {
      const ratio = contrast(t[`cv-${status}`], surface);
      assert.ok(ratio >= min, `${theme} ${status}: ${t[`cv-${status}`]} on ${surface} = ${ratio.toFixed(2)}:1`);
    }
  });
}

test('the theme module accepts night, carbon, light and intense, stores the choice and migrates ciment', () => {
  const stored = {};
  const attributes = {};
  const context = loadBrowserScriptsWith(
    {
      localStorage: {
        getItem: (key) => (key in stored ? stored[key] : null),
        setItem: (key, value) => {
          stored[key] = String(value);
        },
      },
      document: {
        documentElement: {
          setAttribute: (name, value) => {
            attributes[name] = value;
          },
          removeAttribute: (name) => {
            delete attributes[name];
          },
        },
        querySelector: () => null,
      },
    },
    'js/shared-dom.js',
    'js/shared-domain.js',
    'js/shared-theme.js'
  );
  const theme = context.VolleyTheme;
  assert.deepEqual([...theme.THEMES], ['night', 'carbon', 'light', 'intense']);
  assert.equal(theme.current(), 'night');
  assert.equal(attributes['data-theme'], undefined);
  assert.equal(theme.set('carbon'), true);
  assert.equal(attributes['data-theme'], 'carbon');
  assert.equal(theme.current(), 'carbon');
  assert.equal(theme.set('neon'), false);
  assert.equal(theme.current(), 'carbon');
  assert.equal(theme.set('intense'), true);
  assert.equal(attributes['data-theme'], 'intense');
  assert.equal(attributes['data-tone'], 'light');
  assert.equal(theme.set('night'), true);
  assert.equal(attributes['data-theme'], undefined);
  assert.equal(attributes['data-tone'], undefined);
  // A stored « ciment » / « cement » becomes « light » and is saved back.
  for (const legacy of ['ciment', 'cement']) {
    stored['volleyLive.theme.v1'] = JSON.stringify(legacy);
    assert.equal(theme.current(), 'light');
    assert.equal(stored['volleyLive.theme.v1'], JSON.stringify('light'));
  }
});

test('intense: status and role fills carry white text at 7:1, no gradient', () => {
  const t = tokens('intense');
  for (const name of ['rt-status-positive', 'rt-status-error', 'role-oh', 'role-opp', 'role-mb', 'role-setter']) {
    assert.match(t[name], /^#[0-9a-f]{6}$/, `${name} is a plain colour`);
    if (name.indexOf('status') > 0 || name === 'role-oh' || name === 'role-opp')
      assert.ok(
        contrast('#ffffff', t[name]) >= 7,
        `white on ${name} ${t[name]} = ${contrast('#ffffff', t[name]).toFixed(2)}:1`
      );
  }
  assert.equal(t['rt-status-neutral'], '#ffffff');
  assert.equal(t['th-shadow'], 'none');
});
