/* VolleyLive Coach View — End-of-Set Summary model (« Fin de set »): every value of the card, derived from the
   rallies of one completed set. Pure functions, no DOM: tests/unit/set-summary.test.js runs it on the fixtures of the
   spec. Spec: docs/specs/UI-COACH-SET-SUMMARY.md.

   Input rally (one per rally, in order):
     { winner: 'US'|'OPP', server: 'US'|'OPP', rotation: 1..6, cause, playerId?, receiver?: { playerId, quality },
       scoreUs?, scoreOpp? }
   Causes, rally won by us:  K attack kill · S ace · B block point · E opponent error · W other point of ours
   Causes, rally won by A:   a attack error · s serve error · r reception error · o other error of ours
                             k attack kill of A · c ace of A · b block point of A · x point of A, action not recorded
   Reception quality: '✓' (point), 'O' (neutral) or '✕' (error). */
(function () {
  'use strict';
  // Thresholds of the card in one object, so they can be tuned without touching the rules (spec §7, §8).
  var CONFIG = {
    minSample: 5,
    sideOut: { strong: 60, watch: 45 },
    breakPoint: { strong: 40, watch: 25 },
    // Direct errors, % of the opponent's points: strong below 25, watch below 40, critical from 40.
    errors: { watch: 25, critical: 40 },
    // Longest opponent run: strong up to 2, watch at 3, critical from 4.
    oppRun: { watch: 3, critical: 4 },
    bandOpp: 3,
    bandUs: 4,
    momentum: 10,
    suggestions: { errorsPct: 40, weakestNet: -2, targetedPct: 40, oppRun: 4, scorerPct: 40, max: 3 },
  };
  var WON = ['K', 'S', 'B', 'E', 'W'],
    LOST = ['a', 's', 'r', 'o', 'k', 'c', 'b', 'x'],
    OWN_ERRORS = ['a', 's', 'r', 'o'];

  function pct(n, d) {
    return d ? Math.round((n * 100) / d) : null;
  }
  function ratio(n, d) {
    return { n: n, d: d, pct: pct(n, d) };
  }
  function countBy(list, keys, field) {
    var out = {};
    keys.forEach(function (k) {
      out[k] = 0;
    });
    list.forEach(function (x) {
      if (out[x[field]] != null) out[x[field]]++;
    });
    return out;
  }
  function kpiStatus(kind, value, d, cfg) {
    if (kind === 'run')
      return value >= cfg.oppRun.critical ? 'critical' : value >= cfg.oppRun.watch ? 'watch' : 'strong';
    if (d < cfg.minSample || value == null) return 'neutral';
    if (kind === 'so')
      return value >= cfg.sideOut.strong ? 'strong' : value >= cfg.sideOut.watch ? 'watch' : 'critical';
    if (kind === 'bp')
      return value >= cfg.breakPoint.strong ? 'strong' : value >= cfg.breakPoint.watch ? 'watch' : 'critical';
    if (kind === 'errors')
      return value >= cfg.errors.critical ? 'critical' : value >= cfg.errors.watch ? 'watch' : 'strong';
    return 'neutral';
  }
  function runsOf(rallies) {
    var runs = [];
    rallies.forEach(function (r, i) {
      var last = runs[runs.length - 1];
      if (last && last.team === r.winner) last.length++;
      else runs.push({ team: r.winner, start: i + 1, length: 1 });
    });
    runs.forEach(function (run) {
      run.end = run.start + run.length - 1;
    });
    return runs;
  }
  function byJersey(players) {
    return function (a, b) {
      return (+(players[a] || {}).number || 0) - (+(players[b] || {}).number || 0);
    };
  }

  /* input: { setNo, rallies, players: [{ id, number, role, name }], timeouts: null (not recorded) or
     [{ team, afterRally }], timeoutsPerSet, setsScore: { us, opp }, config } */
  function build(input) {
    var cfg = input.config || CONFIG,
      rallies = input.rallies || [],
      n = rallies.length,
      players = {};
    (input.players || []).forEach(function (p) {
      players[p.id] = p;
    });

    // Score and gap, rally by rally (gap[0] = 0).
    var us = 0,
      opp = 0,
      gap = [0],
      scores = [{ us: 0, opp: 0 }];
    rallies.forEach(function (r) {
      if (r.winner === 'US') us++;
      else opp++;
      gap.push(us - opp);
      scores.push({ us: us, opp: opp });
    });

    var oppServe = rallies.filter(function (r) {
        return r.server === 'OPP';
      }),
      usServe = rallies.filter(function (r) {
        return r.server === 'US';
      }),
      won = countBy(
        rallies.filter(function (r) {
          return r.winner === 'US';
        }),
        WON,
        'cause'
      ),
      lost = countBy(
        rallies.filter(function (r) {
          return r.winner === 'OPP';
        }),
        LOST,
        'cause'
      ),
      ownErrors = lost.a + lost.s + lost.r + lost.o;

    var runs = runsOf(rallies),
      maxUs = 0,
      maxOpp = 0;
    runs.forEach(function (run) {
      if (run.team === 'US') maxUs = Math.max(maxUs, run.length);
      else maxOpp = Math.max(maxOpp, run.length);
    });

    // Rotations P1..P6: the rotation recorded at the start of each rally.
    var rotations = [];
    for (var k = 1; k <= 6; k++) {
      var rr = rallies.filter(function (r) {
          return +r.rotation === k;
        }),
        w = rr.filter(function (r) {
          return r.winner === 'US';
        }).length,
        rso = rr.filter(function (r) {
          return r.server === 'OPP';
        }),
        rbp = rr.filter(function (r) {
          return r.server === 'US';
        });
      rotations.push({
        rotation: k,
        won: w,
        lost: rr.length - w,
        net: w - (rr.length - w),
        total: rr.length,
        so: ratio(
          rso.filter(function (r) {
            return r.winner === 'US';
          }).length,
          rso.length
        ),
        bp: ratio(
          rbp.filter(function (r) {
            return r.winner === 'US';
          }).length,
          rbp.length
        ),
      });
    }
    var weakest = null,
      best = null;
    rotations.forEach(function (x) {
      if (x.net < 0 && (!weakest || x.net < weakest.net)) weakest = x;
      if (x.net > 0 && (!best || x.net > best.net)) best = x;
    });

    // Players: points (K, S, B), errors (a, s, r, o), receptions with their quality.
    var stats = {},
      recordedReceptions = 0;
    function stat(id) {
      return (
        stats[id] || (stats[id] = { id: id, points: 0, errors: 0, receptions: { n: 0, good: 0, neutral: 0, bad: 0 } })
      );
    }
    rallies.forEach(function (r) {
      if (r.playerId != null && ['K', 'S', 'B'].indexOf(r.cause) >= 0) stat(r.playerId).points++;
      if (r.playerId != null && OWN_ERRORS.indexOf(r.cause) >= 0) stat(r.playerId).errors++;
      if (r.server === 'OPP' && r.receiver && r.receiver.playerId != null) {
        var rec = stat(r.receiver.playerId).receptions;
        rec.n++;
        recordedReceptions++;
        if (r.receiver.quality === '✓') rec.good++;
        else if (r.receiver.quality === '✕') rec.bad++;
        else rec.neutral++;
      }
    });
    var ids = Object.keys(stats).sort(byJersey(players)),
      table = ids
        .map(function (id) {
          var p = players[id] || { id: id, number: id, role: '' };
          return {
            id: id,
            number: p.number,
            role: p.role,
            name: p.name,
            points: stats[id].points,
            errors: stats[id].errors,
            receptions: stats[id].receptions,
          };
        })
        .sort(function (a, b) {
          return b.points - a.points || (+a.number || 0) - (+b.number || 0);
        });

    var targeted = null;
    if (recordedReceptions >= cfg.minSample) {
      ids.forEach(function (id) {
        var x = stats[id].receptions;
        if (x.n && (!targeted || x.n > targeted.receptions.n))
          targeted = { id: id, number: (players[id] || {}).number || id, receptions: x };
      });
      if (targeted) targeted.share = pct(targeted.receptions.n, recordedReceptions);
    }
    var scorer = null;
    ids.forEach(function (id) {
      var pts = stats[id].points;
      if (pts > 0 && (!scorer || pts > scorer.points))
        scorer = { id: id, number: (players[id] || {}).number || id, points: pts };
    });
    var earned = us - won.E;
    if (scorer) scorer.share = pct(scorer.points, earned);

    var recent = rallies.slice(-cfg.momentum),
      momentum = {
        rallies: recent.map(function (r) {
          return r.winner;
        }),
        us: recent.filter(function (r) {
          return r.winner === 'US';
        }).length,
      };
    momentum.opp = recent.length - momentum.us;

    var so = ratio(
        oppServe.filter(function (r) {
          return r.winner === 'US';
        }).length,
        oppServe.length
      ),
      bp = ratio(
        usServe.filter(function (r) {
          return r.winner === 'US';
        }).length,
        usServe.length
      ),
      errors = {
        n: ownErrors,
        d: opp,
        pct: pct(ownErrors, opp),
        attack: lost.a,
        serve: lost.s,
        reception: lost.r,
        other: lost.o,
      };

    var model = {
      setNo: input.setNo,
      rallyCount: n,
      score: { us: us, opp: opp },
      won: us > opp,
      setsScore: input.setsScore || null,
      timeouts: input.timeouts == null ? null : input.timeouts.slice(),
      timeoutsPerSet: input.timeoutsPerSet || 2,
      gap: gap,
      scores: scores,
      runs: runs,
      bands: runs.filter(function (run) {
        return (run.team === 'OPP' && run.length >= cfg.bandOpp) || (run.team === 'US' && run.length >= cfg.bandUs);
      }),
      so: so,
      bp: bp,
      errors: errors,
      maxRun: { us: maxUs, opp: maxOpp },
      status: {
        so: kpiStatus('so', so.pct, so.d, cfg),
        bp: kpiStatus('bp', bp.pct, bp.d, cfg),
        errors: kpiStatus('errors', errors.pct, opp, cfg),
        run: kpiStatus('run', maxOpp, n, cfg),
      },
      wonBy: won,
      lostBy: lost,
      rotations: rotations,
      weakest: weakest,
      best: best,
      players: table,
      recordedReceptions: recordedReceptions,
      targeted: targeted,
      scorer: scorer,
      momentum: momentum,
      rallies: rallies,
    };
    model.suggestions = suggestions(model, cfg);
    model.integrity = integrity(model, input);
    model.defaultCursor = defaultCursor(model);
    return model;
  }

  function errorType(e) {
    if (e.attack >= e.serve && e.attack >= e.reception) return 'attack';
    return e.serve >= e.reception ? 'serve' : 'reception';
  }
  // Rule-based leads, in this order; the first three that fire are shown (spec §8).
  function suggestions(m, cfg) {
    var s = cfg.suggestions,
      out = [];
    if (m.errors.d && m.errors.pct >= s.errorsPct)
      out.push({ rule: 'errors', n: m.errors.n, d: m.errors.d, pct: m.errors.pct, type: errorType(m.errors) });
    if (m.weakest && m.weakest.net <= s.weakestNet)
      out.push({ rule: 'rotation', rotation: m.weakest.rotation, won: m.weakest.won, lost: m.weakest.lost });
    if (m.targeted && m.targeted.share >= s.targetedPct)
      out.push({ rule: 'targeted', number: m.targeted.number, pct: m.targeted.share });
    if (m.maxRun.opp >= s.oppRun) out.push({ rule: 'run', n: m.maxRun.opp });
    if (m.scorer && m.scorer.share != null && m.scorer.share >= s.scorerPct)
      out.push({ rule: 'scorer', number: m.scorer.number, pct: m.scorer.share });
    if (m.scorer) out.push({ rule: 'fallback', number: m.scorer.number, n: m.scorer.points });
    return out.slice(0, s.max);
  }
  // Footer check (spec §13): causes, rotations and servers add up to the score; the recorded score agrees.
  function integrity(m, input) {
    var wonSum = WON.reduce(function (a, k) {
        return a + m.wonBy[k];
      }, 0),
      lostSum = LOST.reduce(function (a, k) {
        return a + m.lostBy[k];
      }, 0),
      rotWon = 0,
      rotLost = 0,
      servers = 0,
      recorded = true;
    m.rotations.forEach(function (x) {
      rotWon += x.won;
      rotLost += x.lost;
    });
    m.rallies.forEach(function (r) {
      if (r.server === 'US' || r.server === 'OPP') servers++;
    });
    var last = m.rallies[m.rallies.length - 1];
    if (last && last.scoreUs != null) recorded = last.scoreUs === m.score.us && last.scoreOpp === m.score.opp;
    var checks = {
      causesWon: wonSum === m.score.us,
      causesLost: lostSum === m.score.opp,
      rotationsWon: rotWon === m.score.us,
      rotationsLost: rotLost === m.score.opp,
      servers: servers === m.rallyCount,
      recordedScore: recorded,
    };
    var ok = Object.keys(checks).every(function (k) {
      return checks[k];
    });
    return { ok: ok, checks: checks, input: !!input };
  }
  // Scrubber position on open: first timeout of ours, else first of A, else the last rally (spec §9.3).
  function defaultCursor(m) {
    var tos = m.timeouts || [],
      first = function (team) {
        var x = tos.filter(function (to) {
          return to.team === team;
        })[0];
        return x ? x.afterRally : null;
      },
      v = first('US');
    if (v == null) v = first('OPP');
    return v == null ? m.rallyCount : Math.max(0, Math.min(m.rallyCount, v));
  }
  // Y range of the gap chart: ±M, M = max(6, lead, deficit) rounded up to an even number (spec §9.1).
  function gapRange(gap) {
    var m = 6;
    gap.forEach(function (g) {
      m = Math.max(m, Math.abs(g));
    });
    return m % 2 ? m + 1 : m;
  }
  // « 2/4 » under the sample size, a percentage from it (spec §6.1, §7.3).
  function ratioText(r, cfg) {
    cfg = cfg || CONFIG;
    if (!r.d) return '–';
    return r.d >= cfg.minSample ? r.pct + ' %' : r.n + '/' + r.d;
  }

  window.VolleySetSummary = {
    CONFIG: CONFIG,
    build: build,
    gapRange: gapRange,
    ratioText: ratioText,
    kpiStatus: kpiStatus,
  };
})();
