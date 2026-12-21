'use strict';
// Sync client (slice A2): the outbox wired to the Supabase functions through an injected rpc.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../js/sync-outbox.js');
const C = require('../../js/sync-client.js');

// A fake Supabase: ingest_events follows the SQL (idempotent by eventId, refuses a gap), errors come as { message }.
function fakeRpc() {
  const stored = [];
  const f = {
    stored,
    online: true,
    created: [],
    calls: [],
    reports: [],
    rpc(name, args) {
      f.calls.push(name);
      if (!f.online) return Promise.reject(new TypeError('Failed to fetch'));
      if (name === 'report_sync_rejection') {
        f.reports.push(args);
        return Promise.resolve({ data: null });
      }
      if (name === 'create_match') {
        if (f.created.includes(args.p_id))
          return Promise.resolve({ error: { message: 'duplicate key value violates unique constraint' } });
        f.created.push(args.p_id);
        return Promise.resolve({ data: args.p_id });
      }
      let last = stored.length ? stored[stored.length - 1].clientSequence : 0;
      const acks = [];
      for (const e of args.p_events) {
        const known = stored.find((s) => s.eventId === e.eventId);
        if (known) {
          acks.push({
            eventId: e.eventId,
            status: 'ACKNOWLEDGED',
            serverSequence: known.serverSequence,
            idempotentReplay: true,
          });
          continue;
        }
        if (f.failWith) return Promise.resolve({ error: { message: f.failWith } });
        if (e.clientSequence !== last + 1) return Promise.resolve({ error: { message: 'CLIENT_SEQUENCE_GAP' } });
        last = e.clientSequence;
        stored.push({ ...e, serverSequence: stored.length + 1 });
        acks.push({
          eventId: e.eventId,
          status: 'ACKNOWLEDGED',
          serverSequence: stored.length,
          idempotentReplay: false,
        });
      }
      return Promise.resolve({ data: { acks, acceptedUpTo: stored.length } });
    },
  };
  return f;
}

// A clock and a timer under the test's control.
function env() {
  const e = { t: 0, timers: [] };
  e.now = () => e.t;
  e.setTimer = (fn, ms) => {
    const h = { fn, at: e.t + ms, live: true };
    e.timers.push(h);
    return h;
  };
  e.clearTimer = (h) => h && (h.live = false);
  e.advance = async (ms) => {
    e.t += ms;
    for (const h of e.timers.filter((x) => x.live && x.at <= e.t)) {
      h.live = false;
      await h.fn();
    }
  };
  return e;
}
let n = 0;
function make(f, ev) {
  return C.create({
    rpc: f.rpc,
    outbox: S.create('m1', 'dev-1'),
    newId: () => 'e' + ++n,
    now: ev.now,
    random: () => 0.5,
    setTimer: ev.setTimer,
    clearTimer: ev.clearTimer,
  });
}
const act = (k) => ({ eventType: 'ACTION_RECORDED', payload: { k } });
const settle = () => new Promise((r) => setImmediate(r));

test('codeOf reads the exception name raised by the SQL, anything else has no code', () => {
  assert.equal(C.codeOf({ message: 'WRITER_CONFLICT' }), 'WRITER_CONFLICT');
  assert.equal(C.codeOf({ message: 'CLIENT_SEQUENCE_GAP' }), 'CLIENT_SEQUENCE_GAP');
  assert.equal(C.codeOf({ message: 'Failed to fetch' }), '');
  assert.equal(C.codeOf(null), '');
});

test('online: an event is sent at once, acknowledged and removed from the outbox', async () => {
  const f = fakeRpc(),
    ev = env(),
    c = make(f, ev);
  c.record(act(1));
  await settle();
  assert.equal(f.stored.length, 1);
  assert.equal(c.outbox.items.length, 0);
  assert.equal(c.outbox.state, 'ONLINE');
});

test('offline then back: 20 events wait, then arrive in order with no duplicate', async () => {
  const f = fakeRpc(),
    ev = env(),
    c = make(f, ev);
  f.online = false;
  for (let i = 1; i <= 20; i++) c.record(act(i));
  await settle();
  assert.equal(f.stored.length, 0);
  assert.equal(c.outbox.items.length, 20, 'all kept');
  assert.equal(c.outbox.state, 'OFFLINE');
  f.online = true;
  await c.kick();
  assert.deepEqual(
    f.stored.map((e) => e.payload.k),
    Array.from({ length: 20 }, (_, i) => i + 1)
  );
  assert.equal(c.outbox.items.length, 0);
});

test('offline: the timer retries by itself, with the delay growing', async () => {
  const f = fakeRpc(),
    ev = env(),
    c = make(f, ev);
  f.online = false;
  c.record(act(1));
  await settle();
  const calls1 = f.calls.length;
  await ev.advance(500);
  assert.equal(f.calls.length, calls1, 'too early');
  f.online = true;
  await ev.advance(600); // 1 s since the first failure
  await settle();
  assert.equal(f.stored.length, 1, 'sent by the timer, without any user action');
});

test('events recorded during a send are not lost and keep their order', async () => {
  const f = fakeRpc(),
    ev = env(),
    c = make(f, ev);
  c.record(act(1));
  c.record(act(2));
  c.record(act(3));
  await settle();
  await settle();
  assert.deepEqual(
    f.stored.map((e) => e.payload.k),
    [1, 2, 3]
  );
  assert.equal(c.outbox.items.length, 0);
});

test('a second writer is refused: CONFLICT, nothing dropped, the user decides', async () => {
  const f = fakeRpc(),
    ev = env(),
    c = make(f, ev);
  f.failWith = 'WRITER_CONFLICT';
  c.record(act(1));
  await settle();
  assert.equal(c.outbox.state, 'CONFLICT');
  assert.equal(c.outbox.items.length, 1);
  f.failWith = null;
  c.resolve(c.outbox.items[0].eventId, 'RETRY');
  await settle();
  assert.equal(f.stored.length, 1);
});

test('a gap on the server side is a conflict to look at, not an endless retry', async () => {
  const f = fakeRpc(),
    ev = env(),
    c = make(f, ev);
  c.outbox.nextClientSequence = 5; // events 1-4 are missing on the server
  c.record(act(1));
  await settle();
  assert.equal(c.outbox.state, 'CONFLICT');
  assert.equal(c.outbox.items[0].state, 'CONFLICT');
});

test('an event set aside is reported once to the server, code and match only (migration 017)', async () => {
  const f = fakeRpc(),
    ev = env(),
    c = make(f, ev);
  f.failWith = 'INVALID_EVENT';
  c.record(act(1));
  await settle();
  assert.equal(c.outbox.items[0].state, 'REJECTED');
  assert.deepEqual(f.reports, [{ p_match_id: 'm1', p_code: 'INVALID_EVENT' }]);
  c.kick(); // nothing new is due: no second report
  await settle();
  assert.equal(f.reports.length, 1);
  // Sent again by the user and refused again: reported again.
  c.resolve(c.outbox.items[0].eventId, 'RETRY');
  await settle();
  assert.equal(f.reports.length, 2);
  f.failWith = null;
});

test('a report that fails is not retried and does not break the sync', async () => {
  const f = fakeRpc(),
    ev = env();
  const base = f.rpc;
  f.rpc = (name, args) => (name === 'report_sync_rejection' ? Promise.reject(new Error('down')) : base(name, args));
  const c2 = C.create({ rpc: f.rpc, outbox: S.create('m3', 'd'), newId: () => 'y' + ++n, now: ev.now });
  f.failWith = 'FORBIDDEN';
  c2.record(act(1));
  await settle();
  assert.equal(c2.outbox.items[0].state, 'REJECTED');
  assert.equal(c2.outbox.items[0].reported, true);
  f.failWith = null;
});

test('createMatch can be called twice: a duplicate means the match exists', async () => {
  const f = fakeRpc(),
    ev = env(),
    c = make(f, ev);
  assert.equal(await c.createMatch('club-1', 'Final'), 'm1');
  assert.equal(await c.createMatch('club-1', 'Final'), 'm1');
});

test('createMatch refused (not a member): the error code is reported', async () => {
  const f = fakeRpc(),
    ev = env(),
    c = make(f, ev);
  f.rpc = () => Promise.resolve({ error: { message: 'NOT_FOUND' } });
  const c2 = C.create({ rpc: f.rpc, outbox: S.create('m2', 'd'), newId: () => 'x', now: ev.now });
  await assert.rejects(c2.createMatch('club-x', 't'), { code: 'NOT_FOUND' });
  assert.ok(c);
});
