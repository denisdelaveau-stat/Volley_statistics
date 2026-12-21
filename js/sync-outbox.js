/* VolleyLive sync outbox (SYS-SYNC §S6.2, §S12.2-12.4; slice A2).
 * Pure logic, no network, no storage, no clock of its own: the caller injects `now`, a random source and the transport,
 * so every rule is testable in Node. The outbox is plain JSON: the caller keeps it wherever it wants (IndexedDB later).
 *
 * An item leaves the outbox only when the server acknowledged it. Nothing expires and nothing is dropped to free space.
 * Spec: docs/specs/SYS-SHARE.md, SYS-SERVER. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleySync = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Delays of SYS-SYNC §S12.4: 1 s, 2 s, 5 s, 10 s, 30 s, then 60 s at most.
  var BACKOFF_MS = [1000, 2000, 5000, 10000, 30000, 60000];
  // Errors raised by ingest_events that a retry cannot fix: the event is set aside for a human, never resent blindly.
  var FATAL = {
    INVALID_REQUEST: 'REJECTED',
    INVALID_EVENT: 'REJECTED',
    EVENT_ID_PAYLOAD_MISMATCH: 'REJECTED',
    FORBIDDEN: 'REJECTED',
    NOT_FOUND: 'REJECTED',
    // create_match (migration 015): the club is full; the New Match screen says it before, this is the race between two
    // devices. A resend cannot make room: the match stays on this device, marked « à vérifier ».
    QUOTA_REACHED: 'REJECTED',
    WRITER_CONFLICT: 'CONFLICT',
    // The server lacks an older event of this outbox: a person must look, a blind resend cannot fill the gap.
    CLIENT_SEQUENCE_GAP: 'CONFLICT',
  };
  var MAX_BATCH = 100;

  function create(matchId, clientId) {
    return { matchId: matchId, clientId: clientId, nextClientSequence: 1, acceptedUpTo: 0, items: [], state: 'ONLINE' };
  }

  // Adds one event at the end of the outbox. `draft` is { eventType, payload, provenance?, correlationId? };
  // `newId` makes the eventId. The event is final: its id and sequence never change afterwards.
  function enqueue(outbox, draft, newId, now) {
    var n = outbox.nextClientSequence++;
    var eventId = draft.eventId || newId();
    var item = {
      eventId: eventId,
      clientSequence: n,
      state: 'PENDING',
      attempts: 0,
      nextAttemptAt: now,
      lastError: null,
      createdAt: now,
      event: {
        eventId: eventId,
        eventType: draft.eventType,
        schemaVersion: draft.schemaVersion || '3.0.0',
        correlationId: draft.correlationId || 'c-' + eventId,
        provenance: draft.provenance || 'LIVE_CAPTURE',
        clientSequence: n,
        payload: draft.payload || {},
      },
    };
    outbox.items.push(item);
    return item;
  }

  function sendable(it) {
    return it.state === 'PENDING';
  }

  // The batch to send now: the oldest pending events, in clientSequence order, none past a blocked event (the server
  // refuses a gap, so an event never overtakes an older one that is set aside).
  function nextBatch(outbox, now, limit) {
    var out = [],
      max = limit || MAX_BATCH;
    for (var i = 0; i < outbox.items.length && out.length < max; i++) {
      var it = outbox.items[i];
      if (!sendable(it)) break;
      if (it.nextAttemptAt > now) break;
      out.push(it);
    }
    return out;
  }

  function pendingCount(outbox) {
    return outbox.items.filter(sendable).length;
  }

  // Applies the answer of ingest_events: acknowledged items leave the outbox.
  function applyResponse(outbox, response, now) {
    var done = {};
    (response.acks || []).forEach(function (a) {
      if (a.status === 'ACKNOWLEDGED') done[a.eventId] = a;
    });
    outbox.items = outbox.items.filter(function (it) {
      return !done[it.eventId];
    });
    if (typeof response.acceptedUpTo === 'number') outbox.acceptedUpTo = response.acceptedUpTo;
    outbox.state = outbox.items.length ? 'SYNCING' : 'ONLINE';
    outbox.lastSyncAt = now;
    return Object.keys(done).length;
  }

  function delayFor(attempts, random) {
    var base = BACKOFF_MS[Math.min(Math.max(attempts - 1, 0), BACKOFF_MS.length - 1)];
    var jitter = 0.8 + 0.4 * (random ? random() : 0.5); // ±20 %
    return Math.round(base * jitter);
  }

  // A send failed. Returns what happened: 'RETRY' (transient, next attempt scheduled), 'REJECTED' or 'CONFLICT'
  // (the whole batch is set aside from the failing event on), 'OFFLINE'.
  function applyFailure(outbox, batch, error, now, random) {
    var code = error && error.code ? String(error.code) : '';
    var fatal = FATAL[code];
    if (fatal) {
      // The server refuses the batch atomically: nothing of it was stored. The first event is the guilty one when
      // the server names none; the others wait behind it (they stay PENDING, so nothing overtakes the blocked event).
      var guilty = (error.eventId && batch.filter(byId(error.eventId))[0]) || batch[0];
      guilty.state = fatal;
      guilty.lastError = code;
      outbox.state = fatal === 'CONFLICT' ? 'CONFLICT' : 'DEGRADED';
      return fatal;
    }
    batch.forEach(function (it) {
      it.attempts += 1;
      it.lastError = code || 'NETWORK';
      it.nextAttemptAt = now + delayFor(it.attempts, random);
    });
    outbox.state = code ? 'DEGRADED' : 'OFFLINE';
    return code ? 'RETRY' : 'OFFLINE';
  }

  function byId(id) {
    return function (it) {
      return it.eventId === id;
    };
  }

  // One round: sends the due batch through `send(batch events) -> Promise<{acks, acceptedUpTo}>` and applies the
  // answer. Resolves to { sent, acked, outcome }.
  function flush(outbox, send, now, random) {
    var batch = nextBatch(outbox, now);
    if (!batch.length) return Promise.resolve({ sent: 0, acked: 0, outcome: 'IDLE' });
    outbox.state = 'SYNCING';
    return Promise.resolve()
      .then(function () {
        return send(
          batch.map(function (it) {
            return it.event;
          })
        );
      })
      .then(
        function (response) {
          var acked = applyResponse(outbox, response, now);
          return { sent: batch.length, acked: acked, outcome: 'OK' };
        },
        function (error) {
          return { sent: batch.length, acked: 0, outcome: applyFailure(outbox, batch, error, now, random) };
        }
      );
  }

  // The user decided about an item set aside: 'RETRY' puts it back in the queue, 'DISCARD' removes it (never done
  // silently by the code).
  function resolveItem(outbox, eventId, decision, now) {
    var it = outbox.items.filter(byId(eventId))[0];
    if (!it) return false;
    if (decision === 'RETRY') {
      it.state = 'PENDING';
      it.nextAttemptAt = now;
      it.lastError = null;
      outbox.state = 'SYNCING';
    } else if (decision === 'DISCARD') {
      outbox.items = outbox.items.filter(function (x) {
        return x !== it;
      });
    }
    return true;
  }

  // An event that has not left yet can be taken back, and only the last one (the server refuses a gap of sequence):
  // the numbering goes back with it. `busy` is true while a batch is on its way: then nothing is taken back.
  function retractLast(outbox, eventId, busy) {
    var last = outbox.items[outbox.items.length - 1];
    if (busy || !last || last.eventId !== eventId || last.state !== 'PENDING' || last.attempts > 0) return false;
    outbox.items.pop();
    outbox.nextClientSequence -= 1;
    return true;
  }

  // Brings the outbox in line with the local journal of a match (the journal stays the source of truth on the device):
  // an event seen for the first time is queued with its own id; an event gone from the journal (undo) is taken back
  // when it has not left, and otherwise cancelled by an EVENT_VOIDED event. `kindOf(event)` gives the event type.
  function reconcile(outbox, journal, now, kindOf, busy) {
    var seen = outbox.seen || (outbox.seen = []),
      voided = outbox.voided || (outbox.voided = []),
      present = {},
      added = 0,
      removed = 0;
    journal.forEach(function (e) {
      if (e && e.eventId) present[e.eventId] = true;
    });
    journal.forEach(function (e) {
      if (!e || !e.eventId || seen.indexOf(e.eventId) >= 0) return;
      enqueue(outbox, { eventId: e.eventId, eventType: kindOf(e), payload: e }, null, now);
      seen.push(e.eventId);
      added++;
    });
    seen.slice().forEach(function (id) {
      if (present[id] || voided.indexOf(id) >= 0) return;
      removed++;
      if (retractLast(outbox, id, busy)) {
        seen.splice(seen.indexOf(id), 1);
        return;
      }
      enqueue(
        outbox,
        { eventType: 'EVENT_VOIDED', provenance: 'CORRECTION', payload: { voids: id, reason: 'UNDO' } },
        function () {
          return 'void-' + id;
        },
        now
      );
      voided.push(id);
    });
    return { added: added, removed: removed };
  }

  return {
    BACKOFF_MS: BACKOFF_MS,
    retractLast: retractLast,
    reconcile: reconcile,
    create: create,
    enqueue: enqueue,
    nextBatch: nextBatch,
    pendingCount: pendingCount,
    applyResponse: applyResponse,
    applyFailure: applyFailure,
    delayFor: delayFor,
    flush: flush,
    resolveItem: resolveItem,
  };
});
