/* VolleyLive Coach View — advanced live analysis (« Analyse »): Rally DNA patterns built from what each rally records,
   live comparison of the players of one position with trends. Pure functions, no DOM: tests/unit/coach-analysis.test.js.
   Spec: docs/specs/UI-COACH-INSIGHTS-ADVANCED.md.

   Input rally (in order, one set or the whole match):
     { set, winner: 'US'|'OPP', server: 'US'|'OPP', rotation: 1..6|null, cause, playerId?, receiver?: { playerId,
       quality: '✓'|'O'|'✕' }, servingPlayer?, scoreUs, scoreOpp (after the rally), setPoints (points of the set),
       attacks: [{ playerId, outcome: 'KILL'|'ERROR'|'BLOCKED'|'IN_PLAY', phase }], digs: [playerId] }
   Rates are 0..1; gaps are in percentage points. Texts are built by the view. */
(function () {
  'use strict';
  var CONFIG = {
    weakMin: 3, // under 3 occurrences: no pattern at all
    eligibleMin: 6, // from 6 occurrences a pattern can stand out (3–5: weak, detail only)
    minGap: 20, // percentage points between the pattern and its reference for it to stand out
    clutchMargin: 5, // « fin de set »: a team at 20 or more in a set to 25 (10 or more in a set to 15)
    trendWindow: 10, // trend: the player's latest 10 attempts (receptions for the libero)
    trendMin: 5, // never a trend under 5 recent and 5 overall
    trendGap: 10, // ↑ / ↓ from 10 points of difference
  };
  var OWN_ERRORS = ['a', 's', 'r', 'o'];
  // Patterns the capture cannot feed today: the set and the setter are not recorded, nor the server of A.
  var UNAVAILABLE = ['reception-set', 'rotation-set', 'set-result', 'server-receiver'];

  function rate(k, n) {
    return n ? k / n : null;
  }
  function gapOf(value, ref) {
    return value == null || ref == null ? null : Math.round((value - ref) * 100);
  }
  function before(r) {
    var us = (+r.scoreUs || 0) - (r.winner === 'US' ? 1 : 0),
      opp = (+r.scoreOpp || 0) - (r.winner === 'OPP' ? 1 : 0);
    return { us: us, opp: opp };
  }
  function clutch(r, cfg) {
    var b = before(r),
      target = +r.setPoints || 25;
    return Math.max(b.us, b.opp) >= target - cfg.clutchMargin;
  }
  function won(list) {
    return list.filter(function (r) {
      return r.winner === 'US';
    }).length;
  }
  // Efficiency (kills − errors − blocked) / attempts, as in « Part & efficacité » (UI-COACH-OPP).
  function efficiency(attacks) {
    var k = 0,
      e = 0;
    attacks.forEach(function (a) {
      if (a.outcome === 'KILL') k++;
      else if (a.outcome === 'ERROR' || a.outcome === 'BLOCKED') e++;
    });
    return { n: attacks.length, kills: k, faults: e, value: attacks.length ? (k - e) / attacks.length : null };
  }
  function firstAttack(r) {
    return (r.attacks || [])[0] || null;
  }

  // One pattern: k successes out of n occurrences, read against a reference refK / refN. `higherIsBetter` false for
  // a share of errors. Under weakMin occurrences it does not exist (spec -01).
  function pattern(family, subject, k, n, refK, refN, cfg, higherIsBetter, extra) {
    if (n < cfg.weakMin) return null;
    var value = rate(k, n),
      ref = rate(refK, refN),
      gap = gapOf(value, ref),
      good = gap == null ? null : higherIsBetter === false ? gap < 0 : gap > 0,
      level = n < cfg.eligibleMin ? 'weak' : gap != null && Math.abs(gap) >= cfg.minGap ? 'pattern' : 'detail';
    return Object.assign(
      {
        family: family,
        subject: subject,
        k: k,
        n: n,
        value: value,
        refK: refK,
        refN: refN,
        ref: ref,
        gap: gap,
        tone: gap === 0 || good == null ? 'neutral' : good ? 'positive' : 'negative',
        level: level,
      },
      extra || {}
    );
  }

  // Rally DNA (spec -01): the patterns today's capture can feed.
  function dna(input) {
    var cfg = input.config || CONFIG,
      rallies = input.rallies || [],
      out = [],
      add = function (p) {
        if (p) out.push(p);
      },
      received = rallies.filter(function (r) {
        return r.server === 'OPP';
      }),
      served = rallies.filter(function (r) {
        return r.server === 'US';
      });

    // Situation → rally result: end of set, in reception and on our serve, against the same phase over the scope.
    var cr = received.filter(function (r) {
        return clutch(r, cfg);
      }),
      cs = served.filter(function (r) {
        return clutch(r, cfg);
      });
    add(pattern('situation', 'clutch-receive', won(cr), cr.length, won(received), received.length, cfg));
    add(pattern('situation', 'clutch-serve', won(cs), cs.length, won(served), served.length, cfg));

    // Reception quality → rally result, and → efficiency of the first attack after it.
    var withRec = received.filter(function (r) {
      return r.receiver;
    });
    var soAttacks = withRec
      .map(firstAttack)
      .filter(Boolean)
      .concat(
        received
          .filter(function (r) {
            return !r.receiver;
          })
          .map(firstAttack)
          .filter(Boolean)
      );
    var allEff = efficiency(soAttacks);
    ['✓', 'O'].forEach(function (q) {
      var list = withRec.filter(function (r) {
        return r.receiver.quality === q;
      });
      add(pattern('reception', q, won(list), list.length, won(withRec), withRec.length, cfg));
      var eff = efficiency(list.map(firstAttack).filter(Boolean));
      if (eff.n >= cfg.weakMin && allEff.n) {
        var p = pattern(
          'reception-attack',
          q,
          eff.kills - eff.faults,
          eff.n,
          allEff.kills - allEff.faults,
          allEff.n,
          cfg
        );
        if (p) add(Object.assign(p, { kills: eff.kills, faults: eff.faults }));
      }
    });

    // Our server → break point, against the team on its serve.
    var servers = {};
    served.forEach(function (r) {
      if (r.servingPlayer != null) (servers[r.servingPlayer] = servers[r.servingPlayer] || []).push(r);
    });
    Object.keys(servers).forEach(function (p) {
      add(pattern('server', p, won(servers[p]), servers[p].length, won(served), served.length, cfg));
    });

    // Targeted receiver → reception quality (positive receptions), against the team.
    var receivers = {};
    withRec.forEach(function (r) {
      (receivers[r.receiver.playerId] = receivers[r.receiver.playerId] || []).push(r);
    });
    var positive = function (list) {
      return list.filter(function (r) {
        return r.receiver.quality === '✓';
      }).length;
    };
    Object.keys(receivers).forEach(function (p) {
      add(pattern('receiver', p, positive(receivers[p]), receivers[p].length, positive(withRec), withRec.length, cfg));
    });

    // Rotation → how points are lost: share of our direct errors among the points lost there.
    var lost = rallies.filter(function (r) {
        return r.winner === 'OPP';
      }),
      own = function (list) {
        return list.filter(function (r) {
          return OWN_ERRORS.indexOf(r.cause) > -1;
        }).length;
      };
    [1, 2, 3, 4, 5, 6].forEach(function (z) {
      var list = lost.filter(function (r) {
        return r.rotation === z;
      });
      add(pattern('rotation-errors', String(z), own(list), list.length, own(lost), lost.length, cfg, false));
    });

    var rank = { pattern: 0, detail: 1, weak: 2 };
    out.sort(function (a, b) {
      return rank[a.level] - rank[b.level] || Math.abs(b.gap || 0) - Math.abs(a.gap || 0) || b.n - a.n;
    });
    return {
      rallies: rallies.length,
      receptions: withRec.length,
      received: received.length,
      patterns: out.filter(function (p) {
        return p.level === 'pattern';
      }),
      details: out.filter(function (p) {
        return p.level !== 'pattern';
      }),
      unavailable: UNAVAILABLE.slice(),
      // Only the last action of most rallies is recorded: the sequences are too short for most patterns.
      terminalOnly:
        rallies.length >= 10 &&
        rallies.filter(function (r) {
          return (r.actionCount || 1) > 1;
        }).length <
          rallies.length * 0.1,
    };
  }

  // Trend of a rate: the latest `window` items against the scope (spec -02), never under the minimum sample.
  function trend(values, cfg) {
    if (values.length < cfg.trendMin) return null;
    var recent = values.slice(-cfg.trendWindow);
    if (recent.length < cfg.trendMin || values.length <= recent.length) return null;
    var avg = function (list) {
        return (
          list.reduce(function (s, v) {
            return s + v;
          }, 0) / list.length
        );
      },
      o = avg(values),
      r = avg(recent),
      gap = Math.round((r - o) * 100);
    return {
      recent: r,
      overall: o,
      gap: gap,
      dir: gap >= cfg.trendGap ? 'up' : gap <= -cfg.trendGap ? 'down' : 'flat',
    };
  }
  function attackValue(a) {
    return a.outcome === 'KILL' ? 1 : a.outcome === 'ERROR' || a.outcome === 'BLOCKED' ? -1 : 0;
  }

  // Position compare (spec -02): our players only, KPIs by position, trend of the main KPI.
  function positions(input) {
    var cfg = input.config || CONFIG,
      rallies = input.rallies || [],
      filter = input.position || 'all',
      roster = (input.roster || []).filter(function (p) {
        return filter === 'all' || p.position === filter;
      });
    var rows = roster.map(function (p) {
      var id = String(p.number),
        attacks = [],
        rec = [],
        aces = 0,
        serveErrors = 0,
        blocks = 0,
        digs = 0,
        errors = 0,
        soPoints = 0,
        bpPoints = 0;
      rallies.forEach(function (r) {
        (r.attacks || []).forEach(function (a) {
          if (a.playerId === id) attacks.push(a);
        });
        if (r.receiver && r.receiver.playerId === id) rec.push(r.receiver.quality);
        (r.digs || []).forEach(function (d) {
          if (d === id) digs++;
        });
        if (r.playerId !== id) return;
        if (r.cause === 'S') aces++;
        if (r.cause === 's') serveErrors++;
        if (r.cause === 'B') blocks++;
        if (OWN_ERRORS.indexOf(r.cause) > -1) errors++;
        if (r.winner === 'US' && r.server === 'OPP') soPoints++;
        if (r.winner === 'US' && r.server === 'US') bpPoints++;
      });
      var eff = efficiency(attacks),
        recPos = rec.filter(function (q) {
          return q === '✓';
        }).length,
        recErr = rec.filter(function (q) {
          return q === '✕';
        }).length,
        main = p.position === 'libero' ? 'reception' : p.position === 'setter' ? null : 'attack',
        series =
          main === 'attack'
            ? attacks.map(attackValue)
            : main === 'reception'
              ? rec.map(function (q) {
                  return q === '✓' ? 1 : 0;
                })
              : [];
      return {
        id: id,
        name: p.name || '',
        position: p.position || '',
        attack: { n: eff.n, kills: eff.kills, faults: eff.faults, eff: eff.value },
        killRate: rate(eff.kills, eff.n),
        blocks: blocks,
        serve: { aces: aces, errors: serveErrors },
        reception: { n: rec.length, positive: rate(recPos, rec.length), errors: recErr },
        digs: digs,
        errors: errors,
        sideOutPoints: soPoints,
        breakPoints: bpPoints,
        main: main,
        sample: series.length,
        small: main != null && series.length < cfg.trendMin,
        trend: main ? trend(series, cfg) : null,
      };
    });
    return { position: filter, rows: rows };
  }

  window.VolleyCoachAnalysis = {
    CONFIG: CONFIG,
    UNAVAILABLE: UNAVAILABLE,
    dna: dna,
    positions: positions,
    efficiency: efficiency,
  };
})();
