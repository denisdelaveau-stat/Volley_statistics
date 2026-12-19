'use strict';
// The precache list of the service worker: Cache.addAll() rejects the whole install when a request appears twice or a
// file is missing, and the app then never works offline nor updates (a duplicate line went unnoticed from 2026-12-14).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '../..');

function assets() {
  const context = { self: { addEventListener: () => {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8') + '\nthis.__assets = ASSETS;', context);
  return Array.from(context.__assets);
}

test('every precached file appears once', () => {
  const seen = new Set();
  const twice = assets().filter((file) => seen.has(file) || !seen.add(file));
  assert.deepEqual(twice, []);
});

test('every precached file exists', () => {
  const missing = assets().filter((file) => file !== './' && !fs.existsSync(path.join(ROOT, file)));
  assert.deepEqual(missing, []);
});

test('both installable pages and their manifests are precached', () => {
  const list = assets();
  for (const file of [
    'index.html',
    'manifest.webmanifest',
    'spectator.html',
    'spectator.webmanifest',
    'js/index-pwa.js',
  ]) {
    assert.ok(list.includes(file), file + ' is precached');
  }
});
