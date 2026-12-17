'use strict';
// Following a match by a share link without an account (slice A3b): polling, states, copy kept on the device.
const test = require('node:test');
const assert = require('node:assert/strict');
const View = require('../../js/sync-share-view.js');

const ev = (n, type, payload) => ({ server_sequence: n, event_type: type, payload });
const created = ev(1, 'MATCH_CREATED', { match: { id: 'm1', currentSet: 1 } });
const action = (n) =>
  ev(n, 'ACTION_RECORDED', { eventId: 'a' + n, set: 1, action: 'attack', result: 'point', player: 3 });

// A scripted server and a manual clock/timer so that nothing waits for real.
function harness(script, options) {
  let time = 1000;
  const timers = [];
  const calls = [];
  const states = [];
  const docs = [];
  let saved = null;
  const view = View.create({
    token: 'abc123',
    rpc: (name, args) => {
      calls.push({ name, args });
      const step = script.shift();
      return typeof step === 'function' ? step(args) : Promise.resolve(step);
    },
    now: () => time,
    setTimer: (fn, ms) => {
      timers.push({ fn, ms });
      return timers.length;
    },
    clearTimer: () => {},
    onDoc: (doc, info) => docs.push({ doc, info }),
    onState: (s) => states.push(s.kind + (s.since ? '@' + s.since : '')),
    cache:
      options && options.cache === false
        ? undefined
        : {
            load: () => (options && options.copy) || null,
            save: (rows) => (saved = rows.slice()),
            clear: () => (saved = 'cleared'),
          },
  });
  const flush = () => new Promise((r) => setImmediate(r));
  return {
    view,
    calls,
    states,
    docs,
    timers,
    flush,
    saved: () => saved,
    advance: (ms) => (time += ms),
    tick: async () => {
      const t = timers.shift();
      t.fn();
      await flush();
    },
  };
}
const ok = (events) => ({ data: { matchId: 'm1', lastSequence: events.length, events } });
const gone = { error: { message: 'NOT_FOUND' } };
const down = () => Promise.reject(new TypeError('Failed to fetch'));

test('a first read shows the match and the state is LIVE; the next read asks only what is new', async () => {
  const h = harness([ok([created, action(2)]), ok([action(3)])]);
  h.view.start();
  await h.flush();
  assert.deepEqual(h.states, ['RECONNECTING', 'LIVE']);
  assert.equal(h.docs.length, 1);
  assert.equal(h.docs[0].doc.events.length, 1);
  assert.equal(h.calls[0].args.p_after, 0);
  assert.equal(h.timers[0].ms, 1000);
  await h.tick();
  assert.equal(h.calls[1].args.p_after, 2);
  assert.equal(h.docs.length, 2);
  assert.equal(h.docs[1].doc.events.length, 2);
  assert.deepEqual(
    h.saved().map((r) => r.server_sequence),
    [1, 2, 3]
  );
});

test('nothing new: the document is not rebuilt', async () => {
  const h = harness([ok([created]), ok([])]);
  h.view.start();
  await h.flush();
  await h.tick();
  assert.equal(h.docs.length, 1);
});

test('a failed read says RECONNECTING, then STALE since the last good read after 30 s, then LIVE again', async () => {
  const h = harness([ok([created]), down, down, ok([action(2)])]);
  h.view.start();
  await h.flush();
  await h.tick();
  assert.equal(h.states.at(-1), 'RECONNECTING');
  h.advance(31000);
  await h.tick();
  assert.match(h.states.at(-1), /^STALE@/);
  assert.equal(h.states.at(-1).split('@')[1], new Date(1000).toISOString());
  await h.tick();
  assert.equal(h.states.at(-1), 'LIVE');
  assert.equal(h.docs.at(-1).doc.events.length, 1);
});

test('retries slow down while the server does not answer, 5 s at most', async () => {
  const h = harness([down, down, down, down, down, down]);
  h.view.start();
  await h.flush();
  const waits = [h.timers[0].ms];
  for (let i = 0; i < 4; i++) {
    await h.tick();
    waits.push(h.timers[0].ms);
  }
  assert.deepEqual(waits, [1000, 2000, 4000, 5000, 5000]);
});

test('a revoked, expired or unknown link stops for good and drops the copy of the device', async () => {
  const h = harness([ok([created]), gone]);
  h.view.start();
  await h.flush();
  await h.tick();
  assert.equal(h.states.at(-1), 'INVALID');
  assert.equal(h.timers.length, 0, 'no further read is scheduled');
  assert.equal(h.saved(), 'cleared');
});

test('the end of the match closes the polling and keeps the final state', async () => {
  const h = harness([ok([created, action(2), ev(3, 'MATCH_ENDED', {})]), ok([])]);
  h.view.start();
  await h.flush();
  assert.equal(h.states.at(-1), 'ENDED');
  assert.equal(h.timers.length, 0);
  assert.equal(h.calls.length, 1);
  assert.equal(h.docs[0].info.ended, true);
});

test('offline at opening: the copy of the device is shown as OFFLINE_COPY, then LIVE when the server answers', async () => {
  const copy = [
    { server_sequence: 1, event_type: 'MATCH_CREATED', payload: created.payload },
    { server_sequence: 2, event_type: 'ACTION_RECORDED', payload: action(2).payload },
  ];
  const h = harness([down, ok([action(3)])], { copy });
  h.view.start();
  await h.flush();
  assert.equal(h.states[1], 'OFFLINE_COPY');
  assert.equal(h.docs[0].info.offline, true);
  assert.equal(h.docs[0].doc.events.length, 1);
  assert.equal(h.states.at(-1), 'OFFLINE_COPY');
  await h.tick();
  assert.equal(h.calls[1].args.p_after, 2);
  assert.equal(h.states.at(-1), 'LIVE');
  assert.equal(h.docs.at(-1).doc.events.length, 2);
});

test('offline at opening without a copy: RECONNECTING, nothing is shown', async () => {
  const h = harness([down]);
  h.view.start();
  await h.flush();
  assert.equal(h.docs.length, 0);
  assert.equal(h.states.at(-1), 'RECONNECTING');
});

test('events already seen are not applied twice', async () => {
  const h = harness([ok([created, action(2)]), ok([action(2), action(3)])]);
  h.view.start();
  await h.flush();
  await h.tick();
  assert.equal(h.docs.at(-1).doc.events.length, 2);
});

test('stop() ends the polling', async () => {
  const h = harness([ok([created]), ok([])]);
  h.view.start();
  await h.flush();
  h.view.stop();
  await h.tick();
  assert.equal(h.calls.length, 1);
});

// ---- the list of the live matches of a club link (slice A3c) ----
function listHarness(script) {
  let time = 1000;
  const timers = [];
  const lists = [];
  const states = [];
  const calls = [];
  const view = View.createList({
    token: 'club1',
    rpc: (name, args) => {
      calls.push({ name, args });
      const step = script.shift();
      return typeof step === 'function' ? step() : Promise.resolve(step);
    },
    now: () => time,
    setTimer: (fn, ms) => timers.push({ fn, ms }),
    clearTimer: () => {},
    onList: (m) => lists.push(m),
    onState: (s) => states.push(s.kind),
  });
  const flush = () => new Promise((r) => setImmediate(r));
  return {
    view,
    lists,
    states,
    calls,
    timers,
    flush,
    advance: (ms) => (time += ms),
    tick: async () => {
      timers.shift().fn();
      await flush();
    },
  };
}
const live = (matches) => ({ data: { matches } });

test('the list of live matches is read at once, then every 5 seconds', async () => {
  const h = listHarness([live([{ matchId: 'm1' }]), live([])]);
  h.view.start();
  await h.flush();
  assert.deepEqual(h.states, ['RECONNECTING', 'LIVE']);
  assert.equal(h.calls[0].name, 'shared_club_live');
  assert.equal(h.calls[0].args.p_token, 'club1');
  assert.equal(h.timers[0].ms, 5000);
  await h.tick();
  assert.deepEqual(
    h.lists.map((l) => l.length),
    [1, 0],
    'a match that ended leaves the list'
  );
});

test('list: a failed read says RECONNECTING, then STALE after 30 s, then LIVE again', async () => {
  const h = listHarness([live([]), down, down, live([])]);
  h.view.start();
  await h.flush();
  await h.tick();
  assert.equal(h.states.at(-1), 'RECONNECTING');
  h.advance(31000);
  await h.tick();
  assert.equal(h.states.at(-1), 'STALE');
  await h.tick();
  assert.equal(h.states.at(-1), 'LIVE');
});

test('list: a revoked or unknown club link stops for good', async () => {
  const h = listHarness([gone]);
  h.view.start();
  await h.flush();
  assert.equal(h.states.at(-1), 'INVALID');
  assert.equal(h.timers.length, 0);
});

test('a match opened from the list reads through its own call', async () => {
  const seen = [];
  const h = harness([ok([created])]);
  assert.ok(h);
  let time = 1;
  const view = View.create({
    token: 'club1',
    call: (after) => {
      seen.push(after);
      return Promise.resolve(ok([created]));
    },
    now: () => time++,
    setTimer: () => 1,
    clearTimer: () => {},
    onDoc: () => {},
    onState: () => {},
  });
  view.start();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(seen, [0]);
});

// UI-SPECTATOR-VIDEO-19: the channel kept on the server (migration 009) replaces the one of the match object.
test('the video of the server replaces the channel of the match object; a change of it alone shows the match again', async () => {
  const withVideo = (events, video) => ({ data: { matchId: 'm1', lastSequence: 9, events, video } });
  const own = ev(1, 'MATCH_CREATED', {
    match: { id: 'm1', currentSet: 1, video: { provider: 'TWITCH', channel: 'scorer_tv' } },
  });
  const h = harness([
    ok([own, action(2)]),
    withVideo([], { provider: 'TWITCH', channel: 'fan_cam' }),
    withVideo([], null),
    withVideo([], null),
  ]);
  h.view.start();
  await h.flush();
  assert.equal(h.docs[0].doc.match.video.channel, 'scorer_tv', 'no video key: the match object decides');
  assert.equal(h.docs[0].info.matchId, 'm1');
  await h.tick();
  assert.equal(h.docs.length, 2, 'only the video changed: the match is shown again');
  assert.equal(h.docs[1].doc.match.video.channel, 'fan_cam');
  await h.tick();
  assert.equal(h.docs.length, 3);
  assert.equal(h.docs[2].doc.match.video, undefined, 'video null: removed, even if the match object had one');
  await h.tick();
  assert.equal(h.docs.length, 3, 'the same answer again: nothing shown again');
});
