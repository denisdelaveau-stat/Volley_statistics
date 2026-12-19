// Room of the device for the Match Library (js/library-storage.js, audit D4): usage, the budget of the library and the
// oldest matches proposed for deletion. The current match and the demonstration match are never proposed.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts } = require('./load-browser-scripts');

const { VolleyLibraryStorage: S } = loadBrowserScripts('js/library-storage.js');

const row = (id, chars, extra) => Object.assign({ id, raw: { match: { id, pad: 'x'.repeat(chars) } } }, extra);
const server = (id, chars) => row(id, chars, { sourceType: 'server' });
const synced = (id, chars) =>
  Object.assign(row(id, chars), {
    raw: { match: { id, pad: 'x'.repeat(chars), capture: { mode: 'synchronized', serverMatchId: 's-' + id } } },
  });

test('usage counts every key and value of the storage', () => {
  const store = { a: '12345', bb: '1' };
  const fake = { length: 2, key: (i) => Object.keys(store)[i], getItem: (k) => store[k] };
  assert.equal(S.usage(fake), 1 + 5 + 2 + 1);
});

test('over the budget, the oldest matches kept on the server leave the device first', () => {
  // Newest first: n1 (local), s2 (server), y3 (synchronized), l4 (local, oldest).
  const rows = [row('n1', 100), server('s2', 100), synced('y3', 100), row('l4', 100)];
  const size = JSON.stringify(rows).length;
  assert.deepEqual(
    S.trim(rows, size).map((r) => r.id),
    ['n1', 's2', 'y3', 'l4'],
    'under the budget nothing moves'
  );
  assert.deepEqual(
    S.trim(rows, size - 50).map((r) => r.id),
    ['n1', 's2', 'l4'],
    'the oldest server match (synchronized) goes first'
  );
  assert.deepEqual(
    S.trim(rows, 10).map((r) => r.id),
    ['n1', 'l4'],
    'a match only on this device is never removed by the budget'
  );
});

test('the oldest matches are proposed until enough room is freed, never the current or the demonstration match', () => {
  const rows = [
    row('new', 100),
    row('cur', 100),
    row('demo', 1000, { sourceName: 'match_demo_v4.json' }),
    row('old2', 100),
    row('old1', 100),
  ];
  assert.deepEqual([...S.oldest(rows, 1, 'cur')], ['old1']);
  assert.deepEqual([...S.oldest(rows, 400, 'cur')], ['old1', 'old2', 'new']);
  assert.deepEqual([...S.oldest(rows, 100000, 'cur')], ['old1', 'old2', 'new']);
});

test('a full storage is recognised by its name or its message', () => {
  assert.equal(S.isQuota({ name: 'QuotaExceededError' }), true);
  assert.equal(S.isQuota(new Error('QuotaExceededError')), true);
  assert.equal(S.isQuota(new Error('Failed to fetch')), false);
  assert.equal(S.isQuota(null), false);
});
