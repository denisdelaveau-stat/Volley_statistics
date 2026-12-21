'use strict';
// Sync outbox (SYS-SYNC §S12, slice A2): ACK, retry with backoff, offline batch, idempotence, no loss, no overtaking.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../js/sync-outbox.js');

let counter = 0;
const newId = () => 'evt-' + ++counter;
const draft = (n) => ({ eventType: 'ACTION_RECORDED', payload: { n } });

// A server that follows ingest_events: idempotent by eventId, refuses a gap of clientSequence.
function fakeServer() {
  const stored = [];
  const server = {
    stored,
    online: true,
    calls: 0,
    send(events) {
      server.calls++;
      if (!server.online) return Promise.reject({ code: '' });
      const acks = [];
      let last = stored.length ? stored[stored.length - 1].clientSequence : 0;
      for (const e of events) {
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
        if (e.clientSequence !== last + 1) return Promise.reject({ code: 'CLIENT_SEQUENCE_GAP' });
        last = e.clientSequence;
        const rec = { ...e, serverSequence: stored.length + 1 };
        stored.push(rec);
        acks.push({
          eventId: e.eventId,
          status: 'ACKNOWLEDGED',
          serverSequence: rec.serverSequence,
          idempotentReplay: false,
        });
      }
      return Promise.resolve({ acks, acceptedUpTo: stored.length });
    },
  };
  return server;
}

test('enqueue numbers the events 1, 2, 3 and keeps them in order', () => {
  const o = S.create('m1', 'dev-1');
  const a = S.enqueue(o, draft(1), newId, 0);
  const b = S.enqueue(o, draft(2), newId, 0);
  assert.deepEqual([a.clientSequence, b.clientSequence], [1, 2]);
  assert.equal(a.event.provenance, 'LIVE_CAPTURE');
  assert.equal(S.pendingCount(o), 2);
});

test('an acknowledged event leaves the outbox, the state returns to ONLINE', async () => {
  const o = S.create('m1', 'dev-1');
  const srv = fakeServer();
  S.enqueue(o, draft(1), newId, 0);
  const r = await S.flush(o, srv.send, 0);
  assert.equal(r.outcome, 'OK');
  assert.equal(r.acked, 1);
  assert.equal(o.items.length, 0);
  assert.equal(o.state, 'ONLINE');
  assert.equal(o.acceptedUpTo, 1);
});

test('offline: nothing is lost, the next attempt waits with growing delays (1 s, 2 s, 5 s ... 60 s)', async () => {
  const o = S.create('m1', 'dev-1');
  const srv = fakeServer();
  srv.online = false;
  S.enqueue(o, draft(1), newId, 0);
  const rnd = () => 0.5; // no jitter
  let now = 0;
  const waits = [];
  for (let i = 0; i < 8; i++) {
    const r = await S.flush(o, srv.send, now, rnd);
    assert.equal(r.outcome, 'OFFLINE');
    waits.push(o.items[0].nextAttemptAt - now);
    now = o.items[0].nextAttemptAt;
  }
  assert.deepEqual(waits, [1000, 2000, 5000, 10000, 30000, 60000, 60000, 60000]);
  assert.equal(o.items.length, 1, 'the event is still there');
  assert.equal(o.state, 'OFFLINE');
});

test('before its time the event is not sent again', async () => {
  const o = S.create('m1', 'dev-1');
  const srv = fakeServer();
  srv.online = false;
  S.enqueue(o, draft(1), newId, 0);
  await S.flush(o, srv.send, 0, () => 0.5);
  const calls = srv.calls;
  const r = await S.flush(o, srv.send, 500);
  assert.equal(r.outcome, 'IDLE');
  assert.equal(srv.calls, calls);
});

test('two minutes offline, 20 events, one batch on return: complete, in order, no duplicate', async () => {
  const o = S.create('m1', 'dev-1');
  const srv = fakeServer();
  srv.online = false;
  for (let i = 1; i <= 20; i++) S.enqueue(o, draft(i), newId, i * 1000);
  await S.flush(o, srv.send, 20000, () => 0.5);
  srv.online = true;
  const r = await S.flush(o, srv.send, 200000);
  assert.equal(r.outcome, 'OK');
  assert.equal(r.acked, 20);
  assert.deepEqual(
    srv.stored.map((e) => e.payload.n),
    Array.from({ length: 20 }, (_, i) => i + 1)
  );
  assert.equal(new Set(srv.stored.map((e) => e.eventId)).size, 20);
  assert.equal(o.items.length, 0);
});

test('an answer lost after the server stored the batch: the resend is acknowledged without duplicate', async () => {
  const o = S.create('m1', 'dev-1');
  const srv = fakeServer();
  for (let i = 1; i <= 3; i++) S.enqueue(o, draft(i), newId, 0);
  let lose = true;
  const flaky = (events) => srv.send(events).then((resp) => (lose ? Promise.reject({ code: '' }) : resp));
  await S.flush(o, flaky, 0, () => 0.5); // stored by the server, answer lost
  assert.equal(srv.stored.length, 3);
  assert.equal(o.items.length, 3, 'the client does not know: nothing removed');
  lose = false;
  const r = await S.flush(o, flaky, 10000);
  assert.equal(r.acked, 3);
  assert.equal(srv.stored.length, 3, 'no duplicate');
  assert.equal(o.items.length, 0);
});

test('a batch is capped; the rest follows in later rounds, always in order', async () => {
  const o = S.create('m1', 'dev-1');
  const srv = fakeServer();
  for (let i = 1; i <= 250; i++) S.enqueue(o, draft(i), newId, 0);
  let rounds = 0;
  while (o.items.length && rounds < 10) {
    await S.flush(o, srv.send, 0);
    rounds++;
  }
  assert.equal(rounds, 3);
  assert.deepEqual(
    srv.stored.map((e) => e.payload.n),
    Array.from({ length: 250 }, (_, i) => i + 1)
  );
});

test('a refused event is set aside and nothing overtakes it', async () => {
  const o = S.create('m1', 'dev-1');
  S.enqueue(o, draft(1), newId, 0);
  S.enqueue(o, draft(2), newId, 0);
  const refuse = () => Promise.reject({ code: 'INVALID_EVENT' });
  const r = await S.flush(o, refuse, 0);
  assert.equal(r.outcome, 'REJECTED');
  assert.equal(o.items[0].state, 'REJECTED');
  assert.equal(o.items.length, 2, 'nothing is dropped');
  assert.equal(S.nextBatch(o, 99999).length, 0, 'the second event waits behind the refused one');
  assert.equal(S.pendingCount(o), 1);
});

test('a full club (QUOTA_REACHED, migration 015) is set aside, never resent blindly', () => {
  const o = S.create('m1', 'dev-1');
  S.enqueue(o, draft(1), newId, 0);
  assert.equal(S.applyFailure(o, [o.items[0]], { code: 'QUOTA_REACHED' }, 0), 'REJECTED');
  assert.equal(o.items[0].state, 'REJECTED');
  assert.equal(S.nextBatch(o, 99999).length, 0);
});

test('a second writer: the batch is in CONFLICT, the user decides', async () => {
  const o = S.create('m1', 'dev-1');
  S.enqueue(o, draft(1), newId, 0);
  const r = await S.flush(o, () => Promise.reject({ code: 'WRITER_CONFLICT' }), 0);
  assert.equal(r.outcome, 'CONFLICT');
  assert.equal(o.state, 'CONFLICT');
  assert.equal(S.resolveItem(o, o.items[0].eventId, 'RETRY', 5), true);
  assert.equal(S.nextBatch(o, 5).length, 1);
});

test('only an explicit decision removes an item set aside', () => {
  const o = S.create('m1', 'dev-1');
  const it = S.enqueue(o, draft(1), newId, 0);
  it.state = 'REJECTED';
  assert.equal(S.resolveItem(o, it.eventId, 'DISCARD', 1), true);
  assert.equal(o.items.length, 0);
  assert.equal(S.resolveItem(o, 'unknown', 'DISCARD', 1), false);
});

test('the outbox is plain JSON: it survives a restart of the app', async () => {
  const o = S.create('m1', 'dev-1');
  S.enqueue(o, draft(1), newId, 0);
  S.enqueue(o, draft(2), newId, 0);
  const reloaded = JSON.parse(JSON.stringify(o));
  const srv = fakeServer();
  const r = await S.flush(reloaded, srv.send, 0);
  assert.equal(r.acked, 2);
  const next = S.enqueue(reloaded, draft(3), newId, 0);
  assert.equal(next.clientSequence, 3, 'the numbering continues after the restart');
});

// ---- reconcile: the local journal drives the outbox (slice A2) ----
const kind = (e) => (e.action === 'substitution' ? 'LINEUP_CHANGED' : 'ACTION_RECORDED');
const ev = (id, extra) => ({ eventId: id, action: 'attack', ...extra });

test('reconcile queues new journal events once, with their own ids, in order', () => {
  const o = S.create('m1', 'dev-1');
  const r1 = S.reconcile(o, [ev('a'), ev('b')], 0, kind, false);
  assert.deepEqual(r1, { added: 2, removed: 0 });
  assert.deepEqual(
    o.items.map((i) => [i.eventId, i.clientSequence]),
    [
      ['a', 1],
      ['b', 2],
    ]
  );
  const r2 = S.reconcile(o, [ev('a'), ev('b'), ev('c', { action: 'substitution' })], 0, kind, false);
  assert.deepEqual(r2, { added: 1, removed: 0 });
  assert.equal(o.items[2].event.eventType, 'LINEUP_CHANGED');
  assert.equal(S.reconcile(o, [ev('a'), ev('b'), ev('c')], 0, kind, false).added, 0, 'nothing twice');
});

test('undo of an event that has not left: taken back, the numbering goes back with it', () => {
  const o = S.create('m1', 'dev-1');
  S.reconcile(o, [ev('a'), ev('b')], 0, kind, false);
  const r = S.reconcile(o, [ev('a')], 0, kind, false);
  assert.deepEqual(r, { added: 0, removed: 1 });
  assert.equal(o.items.length, 1);
  assert.equal(o.nextClientSequence, 2);
  S.reconcile(o, [ev('a'), ev('c')], 0, kind, false);
  assert.deepEqual(
    o.items.map((i) => i.clientSequence),
    [1, 2],
    'no gap of sequence for the server'
  );
});

test('undo of an event already sent (or on its way): cancelled by an EVENT_VOIDED event, once', async () => {
  const o = S.create('m1', 'dev-1');
  const srv = fakeServer();
  S.reconcile(o, [ev('a'), ev('b')], 0, kind, false);
  await S.flush(o, srv.send, 0);
  assert.equal(o.items.length, 0);
  S.reconcile(o, [ev('a')], 0, kind, false);
  assert.equal(o.items.length, 1);
  assert.equal(o.items[0].event.eventType, 'EVENT_VOIDED');
  assert.equal(o.items[0].event.provenance, 'CORRECTION');
  assert.deepEqual(o.items[0].event.payload, { voids: 'b', reason: 'UNDO' });
  S.reconcile(o, [ev('a')], 0, kind, false);
  assert.equal(o.items.length, 1, 'cancelled once only');
  await S.flush(o, srv.send, 0);
  assert.equal(srv.stored.length, 3);
});

test('while a batch is on its way an undo is never taken back silently: it is cancelled', () => {
  const o = S.create('m1', 'dev-1');
  S.reconcile(o, [ev('a')], 0, kind, false);
  S.reconcile(o, [], 0, kind, true);
  assert.deepEqual(
    o.items.map((i) => i.event.eventType),
    ['ACTION_RECORDED', 'EVENT_VOIDED']
  );
});

test('events without an id are ignored (matches captured before synchronization existed)', () => {
  const o = S.create('m1', 'dev-1');
  assert.equal(S.reconcile(o, [{ action: 'attack' }, null], 0, kind, false).added, 0);
});
