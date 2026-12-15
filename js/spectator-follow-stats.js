/* Figures of the card of a followed player (UI-SPECTATOR-FOLLOW-39 to -52): the counting tiles, the points of the set
 * rally by rally and the highlights. Successes only: no percentage, no error. Pure: it reads the data of the Coach View
 * (adapter.toCoachData) and the player model (VolleyPlayer) given by the caller. A figure the document cannot give is
 * left out, never estimated (UI-SPECTATOR-FOLLOW-43). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyFollowStats = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var POINT_ACTIONS = ['attack', 'block', 'service'];

  function own(e) {
    return !!e && e.player !== 'A' && e.player !== 'T' && e.action !== 'substitution';
  }
  function mineOf(V, e, number) {
    return own(e) && String(e.player) === String(number) && V.outcome(e) === 'positive';
  }
  function num(v) {
    return typeof v === 'number' && isFinite(v) ? v : null;
  }
  // The tiles of a position (UI-SPECTATOR-FOLLOW-41): ids in the order shown. « Passes décisives » of the setter is not
  // defined yet (O14), so it is not offered. scope = { kind: 'match' } or { kind: 'set', set: n }.
  function tileIds(roleCode) {
    return roleCode === 'L'
      ? ['defences', 'receptions', 'goodReceptions']
      : roleCode === 'S'
        ? ['points', 'blocks', 'aces']
        : ['points', 'attacks', 'blocks', 'aces'];
  }
  // A player is known to have been in the match when he is in the line-up of a rally or has an action (-58).
  function known(V, coach, number) {
    return ((coach && coach.rallies) || []).some(function (r) {
      return (
        (V.onCourt && V.onCourt(coach, r, number)) ||
        (r.actions || []).some(function (e) {
          return own(e) && String(e.player) === String(number);
        })
      );
    });
  }
  function tiles(V, coach, number, roleCode, scope) {
    var s = V.stats(coach, number, scope),
      m = s.metrics || {},
      c = function (id, key) {
        return m[id] && m[id].counts ? num(m[id].counts[key]) : null;
      },
      all = {
        points: num(s.points),
        attacks: c('attackEfficiency', 'ok'),
        blocks: c('blockImpact', 'ok'),
        aces: c('serveEffectiveness', 'aces'),
        defences: c('defenceQuality', 'ok'),
        receptions: c('receptionQuality', 'n'),
        goodReceptions: c('receptionQuality', 'ok'),
      },
      ids = tileIds(roleCode);
    return ids
      .filter(function (id) {
        return all[id] != null;
      })
      .map(function (id) {
        return { id: id, value: all[id] };
      });
  }
  // The points of the player in one set, rally after rally (UI-SPECTATOR-FOLLOW-44): the X axis is the rally of the set
  // (every rally of the team), the line never decreases. Returns { set, rallies, total, last, points: [{ n, total }] }.
  function setPoints(V, coach, number, set) {
    var rallies = ((coach && coach.rallies) || []).filter(function (r) {
        return (+r.set || 1) === set;
      }),
      total = 0,
      last = null,
      points = rallies.map(function (r, i) {
        var scored = (r.actions || []).filter(function (e) {
          return mineOf(V, e, number) && POINT_ACTIONS.indexOf(e.action) >= 0;
        }).length;
        if (scored) {
          total += scored;
          last = i + 1;
        }
        return { n: i + 1, total: total };
      });
    return { set: set, rallies: rallies.length, total: total, last: last, points: points };
  }
  // Highlights of the player, newest first (UI-SPECTATOR-FOLLOW-49, -52): a point scored by the player as an attack
  // (KILL), a block (BLOCK) or a serve (ACE), and the point that ends a set (SET_WINNING_POINT) or the match
  // (MATCH_WINNING_POINT) when it is theirs. The series of serve points is not built yet.
  // Each item: { id, type, set, scoreA, scoreB } with the score after the point, HOME first.
  function highlights(V, coach, number, finished) {
    var rallies = (coach && coach.rallies) || [],
      lastOfSet = {},
      sets = [];
    rallies.forEach(function (r, i) {
      var k = +r.set || 1;
      if (sets.indexOf(k) < 0) sets.push(k);
      lastOfSet[k] = i;
    });
    var won = { team1: 0, team2: 0 },
      endedSet = {};
    sets.forEach(function (k, idx) {
      var done = idx < sets.length - 1 || finished;
      if (!done) return;
      var w = rallies[lastOfSet[k]].winner;
      endedSet[k] = w;
      if (won[w] != null) won[w]++;
    });
    var matchWinner = finished ? (won.team1 > won.team2 ? 'team1' : won.team2 > won.team1 ? 'team2' : null) : null,
      lastSet = sets[sets.length - 1],
      out = [];
    rallies.forEach(function (r, i) {
      var k = +r.set || 1,
        scoring = (r.actions || []).filter(function (e) {
          return mineOf(V, e, number) && POINT_ACTIONS.indexOf(e.action) >= 0;
        });
      if (!scoring.length) return;
      var base = { set: k, scoreA: num(r.scoreA), scoreB: num(r.scoreB) },
        isSetEnd = lastOfSet[k] === i && endedSet[k] === 'team1',
        isMatchEnd = isSetEnd && k === lastSet && matchWinner === 'team1';
      scoring.forEach(function (e, j) {
        var type = e.action === 'attack' ? 'KILL' : e.action === 'block' ? 'BLOCK' : 'ACE';
        out.push(Object.assign({ id: (r.rallyId || 's' + k + '-' + i) + '-' + j, type: type }, base));
      });
      if (isMatchEnd)
        out.push(Object.assign({ id: (r.rallyId || 's' + k + '-' + i) + '-match', type: 'MATCH_WINNING_POINT' }, base));
      else if (isSetEnd)
        out.push(Object.assign({ id: (r.rallyId || 's' + k + '-' + i) + '-set', type: 'SET_WINNING_POINT' }, base));
    });
    return out.reverse();
  }

  return { tiles: tiles, tileIds: tileIds, known: known, setPoints: setPoints, highlights: highlights };
});
