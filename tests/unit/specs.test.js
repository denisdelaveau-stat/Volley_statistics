// Specifications (docs/specs): every spec follows the template, numbers its requirements, traces each of them to a
// test or a manual check, and only cites tests that exist. The index lists every spec with its status.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const DIR = path.join(ROOT, 'docs', 'specs');
const SECTIONS = [
  'Purpose',
  'Scope',
  'Definitions',
  'Requirements',
  'States, errors and edge cases',
  'Data',
  'Interface',
  'Accessibility and language',
  'Acceptance and traceability',
  'History',
];
const HEADER_FIELDS = ['Spec ID', 'Status', 'Version', 'Applies to', 'Last review', 'Source of truth', 'Related specs'];

const specFiles = fs
  .readdirSync(DIR)
  .filter((f) => /^(SYS|DOM|UI)-[A-Z0-9-]+\.md$/.test(f))
  .sort();

function read(file) {
  return fs.readFileSync(path.join(DIR, file), 'utf8').replace(/\r\n/g, '\n');
}
function section(text, number) {
  const start = text.search(new RegExp('^## ' + number + '\\. ', 'm'));
  if (start < 0) return '';
  const rest = text.slice(start + 1);
  const end = rest.search(/^## \d+\. /m);
  return end < 0 ? rest : rest.slice(0, end);
}
// Requirement IDs cited in a text: full IDs, plus short forms after a full ID in the same table cell
// ("`X-01`, `-02`" and "`X-01` to `-08`"). Two or three digits: a spec may hold more than 99 requirements; a letter
// may follow them (`X-87b`, a requirement added between two others).
function citedIds(text, specId) {
  const ids = new Set();
  for (const cell of text.split('|')) {
    let last = null;
    const re = new RegExp('`(' + specId + '-(\\d{2,3})[a-z]?)`|(to )?`-(\\d{2,3})([a-z]?)`', 'g');
    let m;
    while ((m = re.exec(cell))) {
      if (m[1]) {
        last = +m[2];
        ids.add(m[1]);
      } else if (last != null) {
        const n = +m[4];
        if (m[3]) for (let i = last + 1; i <= n; i++) ids.add(specId + '-' + String(i).padStart(2, '0'));
        else ids.add(specId + '-' + m[4] + m[5]);
        last = n;
      }
    }
  }
  return ids;
}
// The requirements a spec declares in section 4, the retired ones included: the first cell of each row, with its
// short forms and ranges ("`X-06`, `-09`, `-14` to `-86` | Retired…").
function declaredIds(text, specId) {
  const ids = new Set();
  for (const row of section(text, 4).split('\n'))
    if (row.startsWith('| `')) for (const id of citedIds(row.split('|')[1], specId)) ids.add(id);
  return ids;
}
const SPEC_IDS = new Set(specFiles.map((f) => f.replace(/\.md$/, '')));
const DECLARED = new Map(specFiles.map((f) => [f.replace(/\.md$/, ''), declaredIds(read(f), f.replace(/\.md$/, ''))]));

test('there are specifications to check', () => {
  assert.ok(specFiles.length >= 6, specFiles.join(', '));
});

for (const file of specFiles) {
  const specId = file.replace(/\.md$/, '');
  const text = read(file);

  test(specId + ': title, header table and the ten template sections in order', () => {
    assert.match(text, new RegExp('^# ' + specId + ' — .+'), 'title "# ' + specId + ' — …"');
    for (const field of HEADER_FIELDS) assert.match(text, new RegExp('^\\| ' + field + ' \\|', 'm'), field);
    assert.match(text, /^\| Status \| (Draft|Current|Superseded) \|/m, 'status');
    let previous = -1;
    SECTIONS.forEach((title, i) => {
      const at = text.indexOf('\n## ' + (i + 1) + '. ' + title);
      assert.ok(at > previous, 'section ' + (i + 1) + '. ' + title);
      previous = at;
    });
  });

  test(specId + ': requirements are numbered once, and each one is traced in section 9', () => {
    const declared = [...section(text, 4).matchAll(/^\| `([A-Z0-9-]+?-\d{2,3}[a-z]?)` \|/gm)].map((m) => m[1]);
    assert.ok(declared.length > 0, 'at least one requirement');
    assert.equal(new Set(declared).size, declared.length, 'no duplicate requirement ID');
    for (const id of declared) assert.ok(id.startsWith(specId + '-'), id + ' belongs to ' + specId);
    const traced = citedIds(section(text, 9), specId);
    const missing = declared.filter((id) => !traced.has(id));
    assert.deepEqual(missing, [], 'requirements without a test or manual check');
  });

  test(specId + ': the header gives the version and the date of the last line of the history', () => {
    const version = (text.match(/^\| Version \| (\d+(?:\.\d+)+)\b/m) || [])[1];
    const review = (text.match(/^\| Last review \| (\d{4}-\d{2}-\d{2}) \|/m) || [])[1];
    const rows = [...section(text, 10).matchAll(/^\| (\d+(?:\.\d+)+) \| (\d{4}-\d{2}-\d{2}) \|/gm)];
    assert.ok(rows.length > 0, 'at least one line of history');
    assert.equal(version, rows[rows.length - 1][1], 'header version = last line of the history');
    const latest = rows
      .map((r) => r[2])
      .sort()
      .pop();
    assert.ok(review >= latest, 'Last review ' + review + ' is not before the history (' + latest + ')');
  });

  test(specId + ': a Current spec describes what is built (no « Not built » in section 9)', () => {
    if (!/^\| Status \| Current \|/m.test(text)) return;
    const rows = section(text, 9)
      .split('\n')
      .filter((row) => /not built/i.test(row));
    assert.deepEqual(rows, [], 'retire the requirement from the release (Backlog/APRES-1.0.md) or build it');
  });

  test(specId + ': every requirement ID cited exists in its spec', () => {
    const unknown = new Set();
    for (const m of text.matchAll(/\b((?:SYS|DOM|UI)-[A-Z][A-Z0-9-]*?)-(\d{2,3}[a-z]?)\b/g))
      if (SPEC_IDS.has(m[1]) && !DECLARED.get(m[1]).has(m[1] + '-' + m[2])) unknown.add(m[1] + '-' + m[2]);
    assert.deepEqual([...unknown], []);
  });

  test(specId + ': every link leads to a file that exists', () => {
    const dead = [];
    for (const m of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g))
      if (!/^https?:/.test(m[1]) && !fs.existsSync(path.join(DIR, m[1]))) dead.push(m[1]);
    assert.deepEqual(dead, []);
  });

  test(specId + ': every test cited exists', () => {
    const missing = [];
    // `\b` after the extension: a cited data file such as `tests/visual_baselines/x.json` is not read as « x.js ».
    for (const m of text.matchAll(/`(tests\/[\w/.-]+\.(?:py|js))\b(?:::(\w+))?/g)) {
      const testFile = path.join(ROOT, m[1]);
      if (!fs.existsSync(testFile)) {
        missing.push(m[1]);
        continue;
      }
      if (m[2] && !new RegExp('def ' + m[2] + '\\(').test(fs.readFileSync(testFile, 'utf8'))) missing.push(m[0]);
    }
    // A short reference `::test_x` names a test of the last file cited before it, on the same table row.
    for (const row of text.split('\n')) {
      let file = null;
      for (const m of row.matchAll(/`(tests\/[\w/.-]+\.py)(?:::\w+)?`|`::(\w+)`/g)) {
        if (m[1]) file = m[1];
        else if (!file) missing.push(m[0] + ' (no file before it)');
        else {
          const testFile = path.join(ROOT, file);
          if (fs.existsSync(testFile) && !new RegExp('def ' + m[2] + '\\(').test(fs.readFileSync(testFile, 'utf8')))
            missing.push(file + '::' + m[2]);
        }
      }
    }
    for (const m of text.matchAll(/`(tests\/unit\/[\w-]+\.test\.js)` « ([^»]+?)(?:…)? »/g)) {
      const source = fs.readFileSync(path.join(ROOT, m[1]), 'utf8');
      const title = m[2].trim().replace(/…$/, '');
      if (!source.includes("test('" + title) && !source.includes('test("' + title))
        missing.push(m[1] + ' « ' + title + ' »');
    }
    assert.deepEqual(missing, []);
  });
}

test('every module of the application names the specs it implements, and they exist', () => {
  // The header comment of each script and style sheet holds « Spec: docs/specs/<ID>.md », possibly followed by other
  // spec IDs (« Spec: docs/specs/UI-HUB.md, UI-LIBRARY, UI-HOME. »). Translations and tool configuration are not modules.
  const dirs = ['.', 'js', 'css', 'statistics'];
  const problems = [];
  for (const dir of dirs)
    for (const name of fs.readdirSync(path.join(ROOT, dir))) {
      if (!/\.(js|css)$/.test(name) || name === 'eslint.config.js') continue;
      const file = dir === '.' ? name : dir + '/' + name;
      const head = fs.readFileSync(path.join(ROOT, file), 'utf8').slice(0, 2500);
      const m = head.match(/Spec: docs\/specs\/([A-Z0-9-]+)\.md([^.\n]*(?:\n[^.\n]*)?)/);
      if (!m) {
        problems.push(file + ': no « Spec: docs/specs/… » in its header');
        continue;
      }
      const ids = [m[1], ...(m[2].match(/\b(?:SYS|DOM|UI)-[A-Z0-9-]*[A-Z]\b/g) || [])];
      for (const id of ids) if (!SPEC_IDS.has(id)) problems.push(file + ': ' + id + ' is not a spec of docs/specs');
    }
  assert.deepEqual(problems, []);
});

test('the index lists every specification, with the status written in the file', () => {
  const index = read('README.md');
  for (const file of specFiles) {
    const specId = file.replace(/\.md$/, '');
    const status = read(file).match(/^\| Status \| (\w+) \|/m)[1];
    const row = index.match(
      new RegExp('^\\| \\[' + specId + '\\]\\(' + specId + '\\.md\\) \\| [^|]+\\| (\\w+) \\|', 'm')
    );
    assert.ok(row, specId + ' is listed in docs/specs/README.md');
    assert.equal(row[1], status, specId + ' status in the index');
  }
  for (const m of index.matchAll(/^\| \[([A-Z0-9-]+)\]\(\1\.md\) \| [^|]+\| (\w+) \|/gm))
    if (m[2] !== 'Planned') assert.ok(specFiles.includes(m[1] + '.md'), m[1] + ' is ' + m[2] + ' but has no file');
});
