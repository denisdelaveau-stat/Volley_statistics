/* Volley Horizon entry modes: window.VolleyEntryMode. Spec: docs/specs/UI-WIZARD.md, UI-CAPTURE.
   A match is entered in one of three modes, chosen in the New Match wizard and stored in match.entryMode:
   SCORE (the score only: two buttons), PLAYER (one followed player, match.focus.player, with T for another player of
   our team and A for the opponent) and FULL (the whole team: the capture as it was before; also every older match).
   Every mode writes the same events; this module only answers what the screens need to know. Pure functions, also
   loaded by the unit tests (module.exports). */
(function (root) {
  'use strict';
  var MODES = ['SCORE', 'PLAYER', 'FULL'],
    ZONES = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];

  function of(match) {
    var m = match && match.entryMode;
    return MODES.indexOf(m) >= 0 ? m : 'FULL';
  }
  function focusPlayer(match) {
    if (of(match) !== 'PLAYER') return null;
    var n = match.focus && match.focus.player;
    return n == null || n === '' ? null : String(n);
  }
  // The authors offered by the capture: the followed player, T (our team) and A (the opponent) in PLAYER mode;
  // null in the other modes (FULL keeps its court, SCORE has no author to choose).
  function authors(match) {
    var focus = focusPlayer(match);
    return focus ? [focus, 'T'] : null;
  }
  // Who serves first in a set. Set 1: match.firstRally (« service » unless « reception »). A set started with an explicit
  // choice (match.setStarts[n].first, SCORE and PLAYER) uses it; any other set alternates from the closest earlier set
  // whose start is known (FIVB 7.1, DOM-MATCH-12). Returns 'A' (our team) or 'B'.
  function firstServer(match, setNo) {
    setNo = +setNo || 1;
    var starts = (match && match.setStarts) || {};
    for (var k = setNo; k >= 1; k--) {
      var first =
        k === 1 && !(starts[1] && starts[1].first)
          ? match && match.firstRally && match.firstRally.antibesState
          : starts[k] && starts[k].first;
      if (k === 1 || first) {
        var serving = first === 'reception' ? 'B' : 'A';
        return (setNo - k) % 2 === 0 ? serving : serving === 'A' ? 'B' : 'A';
      }
    }
    return 'A';
  }
  // The choice proposed when set setNo starts: the FIVB alternation from the previous set (« service » or « reception »).
  function proposedFirst(match, setNo) {
    var previous = firstServer(match, Math.max(1, (+setNo || 1) - 1));
    return previous === 'A' ? 'reception' : 'service';
  }
  // The followed player's rotation zone ('p1'…'p6') once the rallies of the set are replayed, or null when the starting
  // zone of the set was not given (nothing is guessed). rot is the replayed rotation (VolleyRotation.replay().rot).
  function focusZone(match, rot) {
    var focus = focusPlayer(match);
    if (!focus || !rot) return null;
    for (var i = 0; i < ZONES.length; i++)
      if (rot[ZONES[i]] != null && String(rot[ZONES[i]]) === focus) return ZONES[i];
    return null;
  }
  // The starting rotation stored for a set of a PLAYER match: the followed player alone in the zone given, or empty.
  function focusRotation(match, zone) {
    var focus = focusPlayer(match),
      rot = {};
    if (focus && ZONES.indexOf(zone) >= 0) rot[zone] = Number(focus) || focus;
    return rot;
  }

  var api = {
    MODES: MODES,
    ZONES: ZONES,
    of: of,
    focusPlayer: focusPlayer,
    authors: authors,
    firstServer: firstServer,
    proposedFirst: proposedFirst,
    focusZone: focusZone,
    focusRotation: focusRotation,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VolleyEntryMode = api;
})(typeof window !== 'undefined' ? window : this);
