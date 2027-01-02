/* Figures of the card of a followed player (UI-SPECTATOR-FOLLOW-39 to -52): the counting tiles, the points of the set
 * rally by rally and the highlights. Successes only: no percentage, no error. Pure: it reads the data of the Coach View
 * (adapter.toCoachData) and the player model (VolleyPlayer) given by the caller. A figure the document cannot give is
 * left out, never estimated (UI-SPECTATOR-FOLLOW-43).
 * Spec: docs/specs/UI-SPECTATOR-FOLLOW.md. */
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
  // The rallies of a match entered in the application (Capture v1, the format of every live): its events carry no
  // rally, each one ends with the event that has a winner (UI-SPECTATOR-FOLLOW-09). The line-up is not rebuilt here:
  // who is on court stays unknown, never guessed. A document that has its rallies keeps them.
  function withRallies(coach) {
    if (!coach || coach.rallies) return coach;
    var bySet = {},
      out = [];
    (coach.events || []).forEach(function (e) {
      var k = +e.set || 1;
      (bySet[k] = bySet[k] || []).push(e);
    });
    Object.keys(bySet)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      })
      .forEach(function (k) {
        var pending = [];
        bySet[k].forEach(function (e) {
          pending.push(e);
          if (!e.winningTeam) return;
          out.push({ set: k, actions: pending, winner: e.winningTeam, scoreA: +e.scoreA || 0, scoreB: +e.scoreB || 0 });
          pending = [];
        });
      });
    return Object.assign({}, coach, { rallies: out });
  }
  function num(v) {
    return typeof v === 'number' && isFinite(v) ? v : null;
  }
  // The tiles of a position (UI-SPECTATOR-FOLLOW-41): ids in the order shown, successes only. The libero has no total
  // of receptions: with the good ones it would give the reception rate, a weakness an opponent could read (2026-12-28). « Passes décisives » of the setter is not
  // defined yet (O14), so it is not offered. scope = { kind: 'match' } or { kind: 'set', set: n }.
  function tileIds(roleCode) {
    return roleCode === 'L'
      ? ['defences', 'goodReceptions']
      : roleCode === 'S'
        ? ['points', 'assists', 'blocks', 'aces']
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
  // « Passes décisives » (-42): the sets of the player followed, in the same rally, by an attack that scores for his team
  // (by another player; the attack of the same rally that follows the set). Counted in the scope shown.
  function assists(V, coach, number, scope) {
    var n = 0;
    ((coach && coach.rallies) || []).forEach(function (r) {
      if (scope && scope.kind === 'set' && (+r.set || 1) !== scope.set) return;
      var list = r.actions || [];
      list.forEach(function (e, i) {
        if (!(own(e) && String(e.player) === String(number) && e.action === 'set')) return;
        for (var j = i + 1; j < list.length; j++) {
          if (list[j].action === 'attack') {
            if (V.outcome(list[j]) === 'positive' && String(list[j].player) !== String(number)) n++;
            return;
          }
        }
      });
    });
    return n;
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
        goodReceptions: c('receptionQuality', 'ok'),
        assists: assists(V, coach, number, scope),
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
  // Highlights of the player, newest first (UI-SPECTATOR-FOLLOW-49, -52): a point scored by the player as an attack
  // (KILL), a block (BLOCK) or a serve (ACE), and the point that ends a set (SET_WINNING_POINT) or the match
  // (MATCH_WINNING_POINT) when it is theirs. The series of serve points is not built yet.
  // Each item: { id, type, set, scoreA, scoreB } with the score after the point, HOME first.
  // opts.digs adds the good digs of the player (DIG, « Belle défense »), on the card only: the alerts keep the points.
  function highlights(V, coach, number, finished, opts) {
    var digs = !!(opts && opts.digs);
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
      var dug = digs
        ? (r.actions || []).filter(function (e) {
            return (
              own(e) && e.action === 'defense' && String(e.player) === String(number) && V.outcome(e) === 'positive'
            );
          })
        : [];
      if (!scoring.length && !dug.length) return;
      var base = { set: k, scoreA: num(r.scoreA), scoreB: num(r.scoreB), _rally: i },
        isSetEnd = scoring.length > 0 && lastOfSet[k] === i && endedSet[k] === 'team1',
        isMatchEnd = isSetEnd && k === lastSet && matchWinner === 'team1';
      dug.forEach(function (e, j) {
        out.push(Object.assign({ id: (r.rallyId || 's' + k + '-' + i) + '-dig' + j, type: 'DIG' }, base));
      });
      scoring.forEach(function (e, j) {
        var type = e.action === 'attack' ? 'KILL' : e.action === 'block' ? 'BLOCK' : 'ACE';
        out.push(Object.assign({ id: (r.rallyId || 's' + k + '-' + i) + '-' + j, type: type }, base));
      });
      if (isMatchEnd)
        out.push(Object.assign({ id: (r.rallyId || 's' + k + '-' + i) + '-match', type: 'MATCH_WINNING_POINT' }, base));
      else if (isSetEnd)
        out.push(Object.assign({ id: (r.rallyId || 's' + k + '-' + i) + '-set', type: 'SET_WINNING_POINT' }, base));
    });
    // The series of points on the serve (-53): three or more consecutive points won while the player serves. One item per
    // series, with its length so far, placed at the last point of the series.
    var series = null;
    rallies.forEach(function (r, i) {
      var k = +r.set || 1,
        served = (r.actions || []).some(function (e) {
          return own(e) && e.action === 'service' && String(e.player) === String(number);
        });
      if (served && r.winner === 'team1') {
        if (series && series.set === k && series.last === i - 1) {
          series.k++;
          series.last = i;
        } else series = { set: k, k: 1, last: i, id: (r.rallyId || 's' + k + '-' + i) + '-run' };
        if (series.k >= 3) {
          out = out.filter(function (x) {
            return x.id !== series.id;
          });
          out.push({
            id: series.id,
            type: 'SERVICE_RUN',
            k: series.k,
            set: k,
            scoreA: num(r.scoreA),
            scoreB: num(r.scoreB),
            _rally: i,
            _last: 1,
          });
        }
      } else series = null;
    });
    // Chronological order: by rally, the series after the other items of its rally.
    out = out
      .map(function (x, n) {
        return { x: x, n: n };
      })
      .sort(function (a, b) {
        return a.x._rally - b.x._rally || (a.x._last || 0) - (b.x._last || 0) || a.n - b.n;
      })
      .map(function (w) {
        var x = w.x;
        delete x._rally;
        delete x._last;
        return x;
      });
    return out.reverse();
  }

  return { tiles: tiles, tileIds: tileIds, known: known, highlights: highlights, withRallies: withRallies };
});
