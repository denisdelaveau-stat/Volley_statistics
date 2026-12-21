// No interface text below 11 px (SYS-DESIGN-11, audit lot G): every font-size in pixels written in the stylesheets,
// the pages and the scripts of the application is at least 11 px. SVG font-size attributes are in viewBox units and
// are not concerned.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT } = require('./load-browser-scripts');

const SKIP = new Set([
  'node_modules',
  'vendor',
  'tests',
  'docs',
  'tools',
  '.git',
  'supabase',
  'site',
  'models',
  'images',
  'icons',
  'sounds',
]);
const SIZE = /font-size\s*:\s*([0-9]*\.?[0-9]+)px/g;
const MIN = 11;

function files(dir, out) {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = dir === '.' ? entry.name : dir + '/' + entry.name;
    if (entry.isDirectory()) {
      if (!SKIP.has(entry.name) && !entry.name.startsWith('.')) files(rel, out);
    } else if (/\.(css|html|js)$/.test(entry.name)) {
      out.push(rel);
    }
  }
  return out;
}

test('no font-size below 11 px in the application', () => {
  const small = [];
  for (const rel of files('.', [])) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of text.matchAll(SIZE)) {
      if (Number(m[1]) < MIN) small.push(rel + ': ' + m[0]);
    }
  }
  assert.deepEqual(small, []);
});
