/* VolleyLive sync client (slice A2): connects the outbox (sync-outbox.js) to the Supabase functions of
 * supabase/migrations/001_core.sql. The network layer is injected as `rpc(name, args) -> Promise<{data, error}>`
 * (the shape of supabase-js), and the timer and the clock too, so the whole behaviour is testable in Node.
 * Spec: docs/specs/SYS-SHARE.md, SYS-SERVER. */
(function (root, factory) {
  var api = factory(root.VolleySync);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleySyncClient = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Sync) {
  'use strict';
  if (!Sync && typeof require === 'function') Sync = require('./sync-outbox.js');

  var KNOWN = [
    'UNAUTHENTICATED',
    'INVALID_REQUEST',
    'NOT_FOUND',
    'WRITER_CONFLICT',
    'QUOTA_REACHED',
    'INVALID_EVENT',
    'FORBIDDEN',
    'EVENT_ID_PAYLOAD_MISMATCH',
    'CLIENT_SEQUENCE_GAP',
  ];

  // The server raises plain exceptions: the code is the message. Anything else (network, timeout, gateway) has no code
  // and is retried.
  function codeOf(error) {
    var text = error && (error.message || error.details || '');
    for (var i = 0; i < KNOWN.length; i++) if (String(text).indexOf(KNOWN[i]) === 0) return KNOWN[i];
    return '';
  }

  // options: { rpc, outbox, newId, now(), random?, setTimer?, clearTimer?, onChange?(outbox) }
  function create(options) {
    var outbox = options.outbox,
      now = options.now,
      setT = options.setTimer || setTimeout,
      clearT = options.clearTimer || clearTimeout,
      timer = null,
      running = false,
      again = false,
      stopped = false,
      busyNow = false;

    function changed() {
      reportRejections();
      if (options.onChange) options.onChange(outbox);
    }

    // An event set aside for good (REJECTED or CONFLICT) is reported once to the server: the code and the match only,
    // never the event (monitoring, migration 017, SYS-SERVER-20). Best effort: a failed report is not retried. An event
    // the user sends again (RETRY) is reported again if it is refused again.
    function reportRejections() {
      outbox.items.forEach(function (it) {
        var setAside = it.state === 'REJECTED' || it.state === 'CONFLICT';
        if (!setAside) {
          delete it.reported;
          return;
        }
        if (it.reported || !it.lastError) return;
        it.reported = true;
        Promise.resolve()
          .then(function () {
            return options.rpc('report_sync_rejection', { p_match_id: outbox.matchId, p_code: it.lastError });
          })
          .catch(function () {});
      });
    }

    function send(events) {
      return Promise.resolve(
        options.rpc('ingest_events', { p_match_id: outbox.matchId, p_client_id: outbox.clientId, p_events: events })
      ).then(
        function (res) {
          if (res && res.error) return Promise.reject({ code: codeOf(res.error) });
          return res.data;
        },
        function () {
          return Promise.reject({ code: '' });
        }
      );
    }

    // Sends what is due, round after round, until the outbox is quiet; then arms the timer for the next attempt.
    function run() {
      if (stopped) return Promise.resolve();
      if (running) {
        again = true;
        return Promise.resolve();
      }
      running = true;
      busyNow = true;
      clearT(timer);
      timer = null;
      function round() {
        return Sync.flush(outbox, send, now(), options.random).then(function (r) {
          changed();
          if (r.outcome === 'OK' && Sync.nextBatch(outbox, now()).length) return round();
          return r;
        });
      }
      var prepared = options.prepare ? Promise.resolve().then(options.prepare) : Promise.resolve();
      return prepared
        .then(round, function (error) {
          // The match could not be created yet (no network, refused): the first pending event carries the failure.
          var first = outbox.items.filter(function (it) {
            return it.state === 'PENDING';
          })[0];
          if (first) Sync.applyFailure(outbox, [first], error, now(), options.random);
          changed();
          return { sent: 0, acked: 0, outcome: 'PREPARE' };
        })
        .then(function (last) {
          busyNow = false;
          running = false;
          if (again) {
            again = false;
            return run();
          }
          arm();
          return last;
        });
    }

    function arm() {
      var due = outbox.items.filter(function (it) {
        return it.state === 'PENDING';
      });
      if (!due.length || stopped) return;
      var wait = Math.max(0, due[0].nextAttemptAt - now());
      if (outbox.state === 'OFFLINE' || outbox.state === 'DEGRADED') wait = Math.max(wait, 1);
      timer = setT(run, wait);
    }

    return {
      outbox: outbox,
      // One user action: the event is queued first (local commit), then sent. The caller never waits for the network.
      record: function (draft) {
        var item = Sync.enqueue(outbox, draft, options.newId, now());
        changed();
        run();
        return item;
      },
      // The network came back (browser "online" event, app resumed): try now, whatever the backoff says.
      kick: function () {
        outbox.items.forEach(function (it) {
          if (it.state === 'PENDING') it.nextAttemptAt = now();
        });
        return run();
      },
      busy: function () {
        return busyNow;
      },
      // The local journal changed: queue what is new, take back or cancel what the user undid, then send.
      reconcile: function (journal, kindOf) {
        var r = Sync.reconcile(outbox, journal, now(), kindOf, busyNow);
        if (r.added || r.removed) {
          changed();
          run();
        }
        return r;
      },
      resolve: function (eventId, decision) {
        var ok = Sync.resolveItem(outbox, eventId, decision, now());
        changed();
        if (decision === 'RETRY') run();
        return ok;
      },
      run: run,
      stop: function () {
        stopped = true;
        clearT(timer);
      },
      // Creates the match on the server (before the first event). Safe to call again: a duplicate key means it exists.
      createMatch: function (clubId, title) {
        return Promise.resolve(
          options.rpc('create_match', { p_id: outbox.matchId, p_club: clubId, p_title: title || '' })
        ).then(function (res) {
          if (res && res.error) {
            var code = codeOf(res.error);
            if (/duplicate key/i.test(res.error.message || '')) return outbox.matchId;
            return Promise.reject({ code: code, message: res.error.message });
          }
          return outbox.matchId;
        });
      },
    };
  }

  return { create: create, codeOf: codeOf };
});
