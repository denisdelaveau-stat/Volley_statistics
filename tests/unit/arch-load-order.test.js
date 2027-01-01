// SYS-ARCH 7.1 and 7.2 follow the pages (lot C of the audit of 2026-12-27): the load order written for each page is
// the order of its <script> tags, and every module of js/ is named in the namespace table (by name or by a pattern
// such as `js/coach-*.js`). A page or a module added without its spec row fails here.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const spec = fs.readFileSync(path.join(ROOT, 'docs', 'specs', 'SYS-ARCH.md'), 'utf8').replace(/\r\n/g, '\n');
const loadOrder = spec.slice(spec.indexOf('### 7.1 Load order'), spec.indexOf('### 7.2 Namespaces'));
const namespaces = spec.slice(spec.indexOf('### 7.2 Namespaces'), spec.indexOf('### 7.3'));

function scriptsOf(page) {
  const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
  return [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]);
}
function specListOf(page) {
  const line = loadOrder.split('\n').find((l) => l.startsWith('`' + page + '`'));
  assert.ok(line, page + ' has its line in SYS-ARCH 7.1');
  const body = line.slice(page.length + 2).replace(/\(`vendor\/vosk[^)]*\)/, '');
  return [...body.matchAll(/`([^`]+\.js)`/g)].map((m) => m[1]);
}

const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));

test('SYS-ARCH 7.1 gives the script order of every page that loads a script file', () => {
  for (const page of pages) {
    const scripts = scriptsOf(page);
    if (!scripts.length) {
      assert.match(loadOrder, new RegExp('`' + page.replace('.', '\\.') + '`'), page + ' is named in SYS-ARCH 7.1');
      continue;
    }
    assert.deepEqual(specListOf(page), scripts, page + ': SYS-ARCH 7.1 must list its <script> tags in order');
  }
});

test('every module of js/ is loaded by a page and named in SYS-ARCH 7.2', () => {
  const loaded = new Set(pages.flatMap(scriptsOf));
  const lazy = ['js/voice-engine.js'];
  const cited = [...namespaces.matchAll(/`([^`]+\.js)`/g)].map((m) => m[1]);
  const patterns = cited
    .filter((c) => c.includes('*'))
    .map((c) => new RegExp('^' + c.replace(/[\\.]/g, '\\$&').replace(/\*/g, '[^/]+') + '$'));
  const files = fs
    .readdirSync(path.join(ROOT, 'js'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => 'js/' + f);
  const notLoaded = files.filter((file) => !loaded.has(file) && !lazy.includes(file));
  const notNamed = files.filter((file) => !cited.includes(file) && !patterns.some((p) => p.test(file)));
  assert.deepEqual(notLoaded, [], 'modules loaded by no page (remove them or load them)');
  assert.deepEqual(notNamed, [], 'modules missing in the namespace table of SYS-ARCH 7.2');
});
