'use strict';
// The service worker shows the start-of-match notification (slice D2) and opens the match on a tap.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load() {
  const handlers = {};
  const shown = [];
  const opened = [];
  const self = {
    addEventListener: (name, fn) => {
      handlers[name] = fn;
    },
    registration: {
      scope: 'https://example.github.io/Volley/',
      showNotification: (title, options) => {
        shown.push({ title, options });
        return Promise.resolve();
      },
    },
    clients: { openWindow: (url) => (opened.push(url), Promise.resolve()), claim: () => Promise.resolve() },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../sw.js'), 'utf8'), {
    self,
    URL,
    Request: function () {},
    caches: {},
    location: { origin: 'https://example.github.io' },
    fetch: () => Promise.reject(new Error('offline')),
  });
  return { handlers, shown, opened };
}
const wait = (fn) => {
  let p;
  fn({ waitUntil: (x) => (p = x) });
  return p;
};

test('a push shows the team names and nothing else', async () => {
  const { handlers, shown } = load();
  await wait((e) =>
    handlers.push({
      ...e,
      data: { json: () => ({ title: 'Match commencé', body: 'Antibes U18 – Nice', matchId: 'm' }) },
    })
  );
  assert.equal(shown[0].title, 'Match commencé');
  assert.equal(shown[0].options.body, 'Antibes U18 – Nice');
});

test('a push with an unreadable body still shows a notification', async () => {
  const { handlers, shown } = load();
  await wait((e) =>
    handlers.push({
      ...e,
      data: {
        json: () => {
          throw new Error('bad');
        },
      },
    })
  );
  assert.equal(shown.length, 1);
});

test('a tap opens the match of the supporter, a forged id opens the home page', async () => {
  const { handlers, opened } = load();
  const id = '5b1f0a52-3c1d-4e0b-9a37-2f6d8c1e7a90';
  await wait((e) => handlers.notificationclick({ ...e, notification: { close() {}, data: { matchId: id } } }));
  await wait((e) => handlers.notificationclick({ ...e, notification: { close() {}, data: { matchId: '../x' } } }));
  assert.equal(opened[0], 'https://example.github.io/Volley/spectator.html#supporter=' + id);
  assert.equal(opened[1], 'https://example.github.io/Volley/index.html');
});
