// Static security guards (SYS-SEC-16 to -18): they read the workflows and the migrations, so a weakening of the
// supply chain or of the database rights fails the unit tests before any push.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..');
const workflowDir = path.join(root, '.github', 'workflows');
const migrationDir = path.join(root, 'supabase', 'migrations');
const workflows = fs.readdirSync(workflowDir).filter((f) => /\.ya?ml$/.test(f));
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');
const migrations = fs
  .readdirSync(migrationDir)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => [f, read(migrationDir, f).replace(/--[^\n]*/g, '')]);
const allSql = migrations.map(([, s]) => s).join('\n');

// The functions a visitor without an account may call, each one reviewed (sizes capped, nothing private returned,
// rate limited when it writes). The pgTAP test zz_isolation checks the same list on the real database.
const ANON_FUNCTIONS = [
  'club_directory',
  'club_public_page',
  'invitation_info',
  'is_public_club_logo',
  'public_address',
  'public_match',
  'public_notify_target',
  'request_club',
  'share_notify_target',
  'shared_club_live',
  'shared_club_match',
  'shared_match',
  'signup_confirmed',
  'subscription_club',
  'team_public_results',
  'team_public_standings',
];

test('every GitHub action is pinned to a full commit, not to a movable tag', () => {
  const loose = [];
  for (const f of workflows) {
    for (const m of read(workflowDir, f).matchAll(/uses:\s*([^\s#]+)/g)) {
      if (!m[1].startsWith('./') && !/@[0-9a-f]{40}$/.test(m[1])) loose.push(`${f}: ${m[1]}`);
    }
  }
  assert.deepStrictEqual(loose, []);
});

test('every workflow declares its token rights and none runs foreign code with secrets', () => {
  for (const f of workflows) {
    const s = read(workflowDir, f);
    assert.match(s, /^permissions:/m, `${f} has no top-level permissions`);
    assert.doesNotMatch(s, /pull_request_target/, `${f} uses pull_request_target`);
  }
});

test('every table of the migrations has row level security enabled', () => {
  const tables = new Set();
  for (const m of allSql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?([a-z_0-9]+)\s*\(/gi)) {
    tables.add(m[1].toLowerCase());
  }
  assert.ok(tables.size > 10, 'the table list was read');
  const missing = [...tables].filter(
    (t) => !new RegExp(`alter\\s+table\\s+(?:public\\.)?${t}\\s+enable\\s+row\\s+level\\s+security`, 'i').test(allSql)
  );
  assert.deepStrictEqual(missing, []);
});

test('every security definer function fixes its search path', () => {
  const loose = [];
  for (const [f, s] of migrations) {
    for (const m of s.matchAll(/create\s+(?:or\s+replace\s+)?function\s+([a-z_0-9.]+)[\s\S]*?\$\$/gi)) {
      const head = m[0];
      if (/security\s+definer/i.test(head) && !/set\s+search_path/i.test(head)) loose.push(`${f}: ${m[1]}`);
    }
  }
  assert.deepStrictEqual(loose, []);
});

test('a visitor without an account can call only the reviewed functions', () => {
  const state = new Map();
  for (const [, s] of migrations) {
    // One grant may name several functions (« grant execute on function a(uuid), b() to anon »).
    for (const m of s.matchAll(
      /\b(grant|revoke)\s+(?:all|execute)\s+on\s+function\s+([\s\S]*?)\s+(to|from)\s+([^;]+);/gi
    )) {
      const roles = m[4].split(',').map((r) => r.trim().toLowerCase());
      if (!roles.includes('anon') && !roles.includes('public')) continue;
      for (const f of m[2].matchAll(/(?:public\.)?([a-z_0-9]+)\s*\([^)]*\)/gi))
        state.set(f[1].toLowerCase(), m[1].toLowerCase());
    }
  }
  const granted = [...state]
    .filter(([, v]) => v === 'grant')
    .map(([k]) => k)
    .sort();
  assert.deepStrictEqual(granted, ANON_FUNCTIONS);
});

test('no migration gives a visitor a right on a table', () => {
  assert.doesNotMatch(allSql, /grant\s+[a-z, ]+\s+on\s+(?:table\s+)?(?!function)[a-z_0-9.]+\s+to\s+[^;]*\banon\b/i);
});

// Content-Security-Policy (SYS-SEC-14): every page carries one in its head, scripts come only from the site (no inline
// script, no inline handler, no eval), plugins and foreign forms are refused.
const PAGES = fs
  .readdirSync(root)
  .filter((f) => f.endsWith('.html'))
  .concat(['site/index.html', 'site/en/index.html']);

test('every page has a strict Content-Security-Policy', () => {
  for (const f of PAGES) {
    const html = fs.readFileSync(path.join(root, f), 'utf8');
    const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
    assert.ok(m, `${f} has no CSP`);
    assert.ok(html.indexOf(m[0]) < html.search(/<script|<link/), `${f}: the CSP comes before any script or style`);
    const rules = Object.fromEntries(
      m[1].split(';').map((r) => {
        const [k, ...v] = r.trim().split(/\s+/);
        return [k, v];
      })
    );
    assert.deepStrictEqual(rules['object-src'], ["'none'"], `${f}: object-src`);
    assert.deepStrictEqual(rules['base-uri'], ["'self'"], `${f}: base-uri`);
    assert.deepStrictEqual(rules['form-action'], ["'self'"], `${f}: form-action`);
    assert.ok(rules['default-src'] && rules['script-src'], `${f}: default-src and script-src`);
    const scripts = rules['script-src'].filter((v) => !["'self'", "'wasm-unsafe-eval'"].includes(v));
    assert.deepStrictEqual(scripts, [], `${f}: scripts come only from the site`);
  }
});

test('no page runs an inline script or an inline event handler', () => {
  for (const f of PAGES) {
    const html = fs.readFileSync(path.join(root, f), 'utf8');
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)].filter(
      (m) => !/type="text\/plain"/.test(m[1])
    );
    assert.deepStrictEqual(
      inline.map((m) => m[0]),
      [],
      `${f} has an inline script`
    );
    assert.doesNotMatch(html, /<[a-z][^>]*\son[a-z]+=/i, `${f} has an inline event handler`);
  }
  for (const f of fs.readdirSync(path.join(root, 'js')).filter((n) => n.endsWith('.js'))) {
    const js = fs.readFileSync(path.join(root, 'js', f), 'utf8');
    assert.doesNotMatch(js, /\son(click|load|error|input|change|submit)=\\?["']/, `${f} builds an inline handler`);
    assert.doesNotMatch(js, /\beval\(|new Function\(/, `${f} evaluates text as code`);
  }
});
