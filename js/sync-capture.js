/* Bridge between the capture screen and the sync client (slice A2). For a match chosen « synchronized » at its creation
 * (match.capture.mode), the local journal stays the source of truth on the device; after each change it is compared
 * with the outbox (VolleySync.reconcile): new events are queued and sent, an undo is taken back or cancelled.
 * A local match is never touched. The first event of the outbox is MATCH_CREATED, carrying the match definition. */
(function () {
  'use strict';
  var A = window.VolleyAccount,
    Sync = window.VolleySync,
    Client = window.VolleySyncClient;
  if (!A || !Sync || !Client) return;
  var KEY = 'volleyLive.outbox.v1',
    EVENTS_KEY = window.VolleyDomain.STORAGE.captureEvents,
    outbox = null,
    client = null,
    match = null;

  function syncMatch() {
    var m = window.VolleyCapture && window.VolleyCapture.match;
    return m && m.capture && m.capture.mode === 'synchronized' && m.capture.serverMatchId ? m : null;
  }
  function kindOf(e) {
    return e.type === 'SUBSTITUTION' || e.eventType === 'SUBSTITUTION' || e.action === 'substitution'
      ? 'LINEUP_CHANGED'
      : 'ACTION_RECORDED';
  }
  function loadOutbox(m) {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o && o.matchId === m.capture.serverMatchId && Array.isArray(o.items)) return o;
    } catch (e) {
      /* corrupt: a new outbox is made, the journal rebuilds it */
    }
    return Sync.create(m.capture.serverMatchId, m.capture.clientId);
  }
  function save(o) {
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch (e) {
      /* quota: the next change tries again, the journal itself is untouched */
    }
  }
  function status(o) {
    var rejected = o.items.some(function (it) {
      return it.state === 'REJECTED';
    });
    return { state: o.state, pending: Sync.pendingCount(o), check: rejected, active: true };
  }
  function emit(o) {
    var s = o ? status(o) : { active: false };
    window.VolleySyncStatus = s;
    window.dispatchEvent(new CustomEvent('volleylive:sync-state', { detail: s }));
  }
  function journal() {
    try {
      var list = JSON.parse(localStorage.getItem(EVENTS_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }
  function ensureCreated() {
    if (outbox.created) return null;
    return client.createMatch(match.capture.clubId, match.name).then(function () {
      outbox.created = true;
      save(outbox);
    });
  }
  function reconcileNow() {
    if (client) client.reconcile(journal(), kindOf);
  }
  function rpc(name, args) {
    var c = A.client();
    if (!c || !A.signedIn()) return Promise.resolve({ error: { message: 'UNAUTHENTICATED' } });
    return c.rpc(name, args);
  }
  function start() {
    match = syncMatch();
    if (!match || !A.configured()) return emit(null);
    outbox = loadOutbox(match);
    client = Client.create({
      rpc: rpc,
      outbox: outbox,
      newId: function () {
        return window.crypto.randomUUID();
      },
      now: Date.now,
      random: Math.random,
      prepare: ensureCreated,
      onChange: function (o) {
        save(o);
        emit(o);
      },
    });
    // The definition of the match opens the outbox; it is not in the journal, so it is tracked by a flag of its own.
    if (!outbox.opened) {
      Sync.enqueue(
        outbox,
        { eventId: 'match-' + match.capture.serverMatchId, eventType: 'MATCH_CREATED', payload: match },
        null,
        Date.now()
      );
      outbox.opened = true;
    }
    reconcileNow();
    save(outbox);
    emit(outbox);
    client.run();
  }
  window.addEventListener('volleylive:events-changed', function () {
    // After the current call: the capture may still complete the event (runtime-input.js) before it is read.
    setTimeout(reconcileNow, 0);
  });
  window.addEventListener('online', function () {
    if (client) client.kick();
  });
  document.addEventListener('visibilitychange', function () {
    if (client && document.visibilityState === 'visible') client.kick();
  });
  A.onChange(function (s) {
    if (client && s.status === 'SIGNED_IN') client.kick();
  });
  window.VolleySyncCapture = {
    reconcileNow: reconcileNow,
    outbox: function () {
      return outbox;
    },
  };
  A.ready().then(start);
})();
