/* Highlight alerts of the followed players (UI-SPECTATOR-FOLLOW-72, -76 to -79, -81, -82): which events raise an alert and
 * when. An event is held for 10 seconds (one corrected or deleted in that window raises nothing), at most one alert goes
 * out per 20 seconds, several events of one player in that window are grouped, an event already seen never alerts again,
 * and what is on the page when it opens is history, not news. Pure: no DOM, no storage, the clock is given.
 * Spec: docs/specs/UI-SPECTATOR-FOLLOW.md. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyFollowAlerts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var HOLD_MS = 10000,
    WINDOW_MS = 20000,
    BANNER_MS = 4000,
    MAX_AGE_MS = 120000,
    // KILL stays in the feed and raises no alert (too frequent).
    TYPES = ['ACE', 'BLOCK', 'SET_WINNING_POINT', 'MATCH_WINNING_POINT', 'SERVICE_RUN'];

  // items: the highlights of the followed players, { id, player (key), type, set, scoreA, scoreB, at? (ms, when known) }.
  function engine() {
    var seen = {}, // event ids already processed (or held)
      known = {}, // players whose history was taken as already seen
      pending = [], // { item, due }
      matchKey = null,
      started = false,
      lastSent = -Infinity;

    // `now` in ms. `on` false: everything is taken as seen, nothing will alert when the switch is turned on later.
    function observe(items, now, on, match) {
      if (match !== matchKey) {
        matchKey = match;
        seen = {};
        known = {};
        pending = [];
        started = false;
        lastSent = -Infinity;
      }
      var present = {},
        first = !started;
      started = true;
      items.forEach(function (it) {
        present[it.id] = true;
        if (seen[it.id]) return;
        var eligible = TYPES.indexOf(it.type) >= 0;
        // The page opening, a player just followed, the switch off, an event older than 2 minutes: history, no alert.
        if (first || !known[it.player] || !on || !eligible || (it.at != null && now - it.at > MAX_AGE_MS)) {
          seen[it.id] = true;
          return;
        }
        seen[it.id] = true;
        pending.push({ item: it, due: now + HOLD_MS });
      });
      // A player shown for the first time: the events he already has are history.
      items.forEach(function (it) {
        known[it.player] = true;
      });
      // Corrected or deleted inside the hold window: no alert (-78).
      pending = pending.filter(function (p) {
        return present[p.item.id];
      });
    }
    // The alert to send now, or null. At most one per 20 s; the events of one player are grouped (-77).
    function due(now) {
      if (now - lastSent < WINDOW_MS) return null;
      var ready = pending.filter(function (p) {
        return p.due <= now;
      });
      if (!ready.length) return null;
      var player = ready[0].item.player,
        mine = ready.filter(function (p) {
          return p.item.player === player;
        });
      pending = pending.filter(function (p) {
        return mine.indexOf(p) < 0;
      });
      lastSent = now;
      var last = mine[mine.length - 1].item;
      return {
        player: player,
        count: mine.length,
        type: mine.length === 1 ? last.type : 'GROUP',
        k: last.k,
        set: last.set,
        scoreA: last.scoreA,
        scoreB: last.scoreB,
      };
    }
    // When to look again (ms from now), or null when nothing waits.
    function nextIn(now) {
      if (!pending.length) return null;
      var soonest = Math.min.apply(
        null,
        pending.map(function (p) {
          return p.due;
        })
      );
      return Math.max(0, Math.max(soonest, lastSent + WINDOW_MS) - now);
    }
    return { observe: observe, due: due, nextIn: nextIn };
  }
  return {
    engine: engine,
    TYPES: TYPES,
    HOLD_MS: HOLD_MS,
    WINDOW_MS: WINDOW_MS,
    BANNER_MS: BANNER_MS,
    MAX_AGE_MS: MAX_AGE_MS,
  };
});
