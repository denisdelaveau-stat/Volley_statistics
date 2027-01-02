/* Following a match by a share link, without an account (slice A3b, SYS-SHARE-08, -11, -17, -18).
 * Pure core: the transport (rpc), the timers, the clock and the copy kept on the device are injected.
 *   - polls shared_match(token, after) every second (measured in A1), appends the new events and rebuilds the document;
 *   - states: LIVE, RECONNECTING (a poll failed), STALE (no answer for STALE_AFTER ms, with the time of the last good
 *     read), OFFLINE_COPY (the copy kept on the device is shown while the network is unreachable), ENDED (the match
 *     ended: polling stops, the final state stays on screen), INVALID (revoked, expired or unknown link: polling stops);
 *   - a link only ever reads: nothing here writes;
 *   - the Twitch channel kept on the server (« video » of the answer, migration 009) replaces the one of the match
 *     object once the server has one (null: removed); a change of it alone shows the document again.
 * Spec: docs/specs/SYS-SHARE.md, UI-SPECTATOR. */
(function (root, factory) {
  var api = factory(root.VolleySyncDocument);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyShareView = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Doc) {
  'use strict';
  if (!Doc && typeof require === 'function') Doc = require('./sync-document.js');
  var STALE_AFTER = 30000,
    POLL = 1000,
    MAX_WAIT = 5000;

  // options: { token, rpc(name, args) → Promise<{data, error}>, now(), setTimer?, clearTimer?, onDoc(doc, info),
  //            onState(state), cache?: { load(): {rows}|null, save(rows) } }
  function create(options) {
    var rows = [],
      last = 0,
      timer = null,
      stopped = false,
      failures = 0,
      shown = false,
      lastGood = null,
      video, // undefined: the server never had one (the match object decides); else { provider, channel } or null
      matchId = null,
      mark = { certified: false, byIndividual: false }, // who entered the match, as the server says it (055)
      state = { kind: 'RECONNECTING', since: null },
      setT = options.setTimer || setTimeout,
      clearT = options.clearTimer || clearTimeout;

    function setState(kind, since) {
      if (state.kind === kind && state.since === (since || null)) return;
      state = { kind: kind, since: since || null };
      options.onState(state);
    }
    function ended() {
      return rows.some(function (r) {
        return r.event_type === 'MATCH_ENDED';
      });
    }
    function show(offline) {
      var doc = Doc.build(rows, new Date(options.now()).toISOString());
      if (doc && video !== undefined) {
        doc.match = doc.match || {};
        if (video) doc.match.video = video;
        else delete doc.match.video;
      }
      if (doc)
        options.onDoc(doc, {
          lastSequence: last,
          offline: !!offline,
          ended: ended(),
          matchId: matchId,
          certified: mark.certified,
          byIndividual: mark.byIndividual,
        });
      return !!doc;
    }
    function addRows(list) {
      var added = 0;
      (list || []).forEach(function (r) {
        if (r.server_sequence > last) {
          rows.push({ server_sequence: r.server_sequence, event_type: r.event_type, payload: r.payload });
          last = r.server_sequence;
          added++;
        }
      });
      return added;
    }
    function schedule(ms) {
      if (stopped) return;
      timer = setT(poll, ms);
    }
    function poll() {
      timer = null;
      if (stopped) return;
      var asked = last;
      var call = options.call
        ? options.call(asked)
        : options.rpc('shared_match', { p_token: options.token, p_after: asked });
      Promise.resolve(call).then(
        function (r) {
          if (stopped) return;
          if (r && r.error) return failed(r.error);
          var data = (r && r.data) || {},
            added = addRows(data.events),
            videoChanged = false;
          if (data.matchId) matchId = data.matchId;
          mark = { certified: data.certified === true, byIndividual: data.byIndividual === true };
          if (
            Object.prototype.hasOwnProperty.call(data, 'video') &&
            JSON.stringify(data.video) !== JSON.stringify(video)
          ) {
            video = data.video || null;
            videoChanged = true;
          }
          failures = 0;
          lastGood = options.now();
          if (added || videoChanged || !shown || state.kind === 'OFFLINE_COPY') shown = show(false) || shown;
          if (added && options.cache) options.cache.save(rows);
          if (ended()) {
            setState('ENDED');
            stopped = true;
            return;
          }
          setState('LIVE');
          schedule(POLL);
        },
        function (e) {
          if (!stopped) failed(e);
        }
      );
    }
    function failed(error) {
      var text = String((error && (error.message || error.details)) || '');
      if (text.indexOf('NOT_FOUND') === 0) {
        // Revoked, expired or unknown: the copy of the device is no longer shown as current.
        stopped = true;
        if (options.cache && options.cache.clear) options.cache.clear();
        setState('INVALID');
        return;
      }
      failures++;
      var since = lastGood !== null ? lastGood : null;
      if (rows.length && lastGood === null) setState('OFFLINE_COPY');
      else if (since !== null && options.now() - since >= STALE_AFTER) setState('STALE', new Date(since).toISOString());
      else if (since !== null) setState('RECONNECTING');
      else if (!rows.length) setState('RECONNECTING');
      schedule(Math.min(POLL * Math.pow(2, failures - 1), MAX_WAIT));
    }
    return {
      start: function () {
        options.onState(state);
        var copy = options.cache && options.cache.load();
        if (copy && copy.length) {
          copy.forEach(function (r) {
            addRows([r]);
          });
          if (show(true)) {
            shown = true;
            setState('OFFLINE_COPY');
          }
        }
        poll();
      },
      stop: function () {
        stopped = true;
        if (timer) clearT(timer);
      },
      state: function () {
        return state;
      },
      lastSequence: function () {
        return last;
      },
    };
  }

  // The list of the live matches of a club link (slice A3c). options: { token, rpc, now(), setTimer?, clearTimer?,
  // onList(matches), onState(state) }. Read every LIST_POLL ms; states as above (LIVE, RECONNECTING, STALE, INVALID).
  var LIST_POLL = 5000;
  function createList(options) {
    var timer = null,
      stopped = false,
      lastGood = null,
      state = { kind: 'RECONNECTING', since: null },
      setT = options.setTimer || setTimeout,
      clearT = options.clearTimer || clearTimeout;
    function setState(kind, since) {
      if (state.kind === kind && state.since === (since || null)) return;
      state = { kind: kind, since: since || null };
      options.onState(state);
    }
    function next() {
      if (!stopped) timer = setT(poll, LIST_POLL);
    }
    function poll() {
      timer = null;
      if (stopped) return;
      Promise.resolve(options.rpc('shared_club_live', { p_token: options.token })).then(
        function (r) {
          if (stopped) return;
          if (r && r.error) return failed(r.error);
          lastGood = options.now();
          options.onList((r && r.data && r.data.matches) || []);
          setState('LIVE');
          next();
        },
        function (e) {
          if (!stopped) failed(e);
        }
      );
    }
    function failed(error) {
      if (String((error && (error.message || error.details)) || '').indexOf('NOT_FOUND') === 0) {
        stopped = true;
        return setState('INVALID');
      }
      if (lastGood !== null && options.now() - lastGood >= STALE_AFTER)
        setState('STALE', new Date(lastGood).toISOString());
      else setState('RECONNECTING');
      next();
    }
    return {
      start: function () {
        options.onState(state);
        poll();
      },
      stop: function () {
        stopped = true;
        if (timer) clearT(timer);
      },
      state: function () {
        return state;
      },
    };
  }
  return { create: create, createList: createList, STALE_AFTER: STALE_AFTER, POLL: POLL, LIST_POLL: LIST_POLL };
});
