/* VolleyLive Coach View — Live Coach Intelligence (« Alertes »): rule engine replayed rally by rally on the current set,
   so a corrected or undone action changes the result exactly as the log does. Pure functions, no DOM:
   tests/unit/coach-insights.test.js. Spec: docs/specs/UI-COACH-INSIGHTS.md (phases 1 and 2).

   Input rally (current set, in order):
     { index (1-based), winner: 'US'|'OPP', server: 'US'|'OPP', rotation: 1..6|null, cause, receiver?: { playerId,
       quality: '✓'|'O'|'✕' }, servingPlayer?, scoreUs, scoreOpp, eventIds: [] }
   Texts are returned as { key, params } and translated by the view. */
(function () {
  'use strict';
  var CONFIG = {
    maxVisible: 3,
    runWatch: 3, // points lost in a row → WATCH
    runCritical: 4, // → CRITICAL
    runPositive: 4, // points won in a row with an exploitable feature → OPPORTUNITY
    serveWindow: 10, // last serves of A looked at
    serveMinimum: 5, // recorded receptions needed in the window, and receptions of the targeted player
    serveRatio: 0.5, // share that raises the alert
    serveExit: 0.4, // share under which it is resolved (hysteresis)
    rotationMinimum: 5, // receptions (rallies served by A) needed in a rotation
    rotationEnter: 0.4, // side-out under 40 % → WATCH
    rotationExit: 0.47, // resolved from 47 % (hysteresis)
    cooldown: 3, // rallies before the same rule raises a new alert, unless it is more severe
  };
  var RANK = { CRITICAL: 3, WATCH: 2, OPPORTUNITY: 1 };
  var OWN_ERRORS = ['a', 's', 'r', 'o'];

  function pct(n, d) {
    return d ? Math.round((n * 100) / d) : null;
  }
  function trailingRun(rallies) {
    var last = rallies[rallies.length - 1];
    if (!last) return null;
    var run = [];
    for (var i = rallies.length - 1; i >= 0 && rallies[i].winner === last.winner; i--) run.unshift(rallies[i]);
    return { team: last.winner, rallies: run };
  }
  function scoreText(r) {
    return r ? r.scoreUs + '–' + r.scoreOpp : '0–0';
  }
  function sameValue(list, key) {
    var v = list.length ? list[0][key] : null;
    return v != null &&
      list.every(function (x) {
        return x[key] === v;
      })
      ? v
      : null;
  }
  function eventsOf(list) {
    var ids = [];
    list.forEach(function (r) {
      ids = ids.concat(r.eventIds || []);
    });
    return ids;
  }

  // ------------------------------------------------------------------ detectors: candidate insights at one step
  // Run of A (spec -05): 3 points lost in a row WATCH, 4 or more CRITICAL, with the common factors of the run.
  function runOpp(prefix, before, cfg) {
    var run = trailingRun(prefix);
    if (!run || run.team !== 'OPP' || run.rallies.length < cfg.runWatch) return null;
    var list = run.rallies,
      evidence = [
        {
          key: 'coachInsights.evRun',
          params: {
            n: list.length,
            from: scoreText(before[prefix.length - list.length - 1]),
            to: scoreText(list[list.length - 1]),
          },
        },
      ],
      rot = sameValue(list, 'rotation'),
      errors = list.filter(function (r) {
        return OWN_ERRORS.indexOf(r.cause) >= 0;
      }).length,
      receivers = {};
    if (rot) evidence.push({ key: 'coachInsights.evSameRotation', params: { rotation: rot } });
    if (errors) evidence.push({ key: 'coachInsights.evRunErrors', params: { n: errors } });
    list.forEach(function (r) {
      if (r.receiver) receivers[r.receiver.playerId] = (receivers[r.receiver.playerId] || 0) + 1;
    });
    Object.keys(receivers).forEach(function (p) {
      if (receivers[p] >= 2)
        evidence.push({ key: 'coachInsights.evRunReceiver', params: { player: p, n: receivers[p] } });
    });
    return {
      rule: 'run-opp',
      subject: String(list[0].index),
      severity: list.length >= cfg.runCritical ? 'CRITICAL' : 'WATCH',
      title: { key: 'coachInsights.titleRunOpp', params: { n: list.length } },
      evidence: evidence,
      sources: list,
      view: 'timeout',
    };
  }
  // A run of ours with an exploitable feature (same server, or same rotation): OPPORTUNITY.
  function runUs(prefix, cfg) {
    var run = trailingRun(prefix);
    if (!run || run.team !== 'US' || run.rallies.length < cfg.runPositive) return null;
    var list = run.rallies,
      served = list.every(function (r) {
        return r.server === 'US';
      }),
      server = served ? sameValue(list, 'servingPlayer') : null,
      rot = sameValue(list, 'rotation'),
      ev;
    if (server != null) ev = { key: 'coachInsights.evRunServer', params: { n: list.length, player: server } };
    else if (rot) ev = { key: 'coachInsights.evRunRotation', params: { n: list.length, rotation: rot } };
    else return null;
    return {
      rule: 'run-us',
      subject: String(list[0].index),
      severity: 'OPPORTUNITY',
      title: { key: 'coachInsights.titleRunUs', params: { n: list.length } },
      evidence: [ev],
      sources: list,
      view: 'timeout',
    };
  }
  // Serve target (spec -06): one receiver takes at least 5 of the last 10 serves of A and at least 50 % of them.
  function serveTargets(prefix, cfg, activeSubject) {
    var served = prefix.filter(function (r) {
        return r.server === 'OPP';
      }),
      window = served.slice(-cfg.serveWindow).filter(function (r) {
        return r.receiver && r.receiver.playerId != null;
      });
    if (window.length < cfg.serveMinimum) return [];
    var counts = {},
      good = {},
      teamGood = 0;
    window.forEach(function (r) {
      var p = r.receiver.playerId;
      counts[p] = (counts[p] || 0) + 1;
      if (r.receiver.quality === '✓') {
        good[p] = (good[p] || 0) + 1;
        teamGood++;
      }
    });
    var out = [];
    Object.keys(counts).forEach(function (p) {
      var share = counts[p] / window.length,
        keep = activeSubject === p ? share >= cfg.serveExit : share >= cfg.serveRatio && counts[p] >= cfg.serveMinimum;
      if (!keep) return;
      out.push({
        rule: 'serve-target',
        subject: p,
        severity: 'WATCH',
        title: { key: 'coachInsights.titleServeTarget', params: { player: p } },
        evidence: [
          { key: 'coachInsights.evServeShare', params: { player: p, n: counts[p], d: window.length } },
          {
            key: 'coachInsights.evReceptionPlayer',
            params: { player: p, pct: pct(good[p] || 0, counts[p]) },
          },
          { key: 'coachInsights.evReceptionTeam', params: { pct: pct(teamGood, window.length) } },
        ],
        sources: window.filter(function (r) {
          return r.receiver.playerId === p;
        }),
        view: 'players',
      });
    });
    return out;
  }
  // Rotation intelligence (spec -07): side-out under 40 % on at least 5 receptions in a rotation; resolved from 47 %.
  function rotations(prefix, cfg, active) {
    var out = [];
    for (var k = 1; k <= 6; k++) {
      var all = prefix.filter(function (r) {
          return r.rotation === k;
        }),
        rec = all.filter(function (r) {
          return r.server === 'OPP';
        }),
        won = rec.filter(function (r) {
          return r.winner === 'US';
        }).length,
        so = rec.length ? won / rec.length : null;
      if (rec.length < cfg.rotationMinimum) continue;
      var isActive = active.indexOf(String(k)) >= 0;
      if (isActive ? so >= cfg.rotationExit : so >= cfg.rotationEnter) continue;
      var wins = all.filter(function (r) {
          return r.winner === 'US';
        }).length,
        evidence = [
          { key: 'coachInsights.evSideOut', params: { rotation: k, pct: pct(won, rec.length), n: won, d: rec.length } },
          { key: 'coachInsights.evRotationRallies', params: { rotation: k, won: wins, lost: all.length - wins } },
        ],
        received = rec.filter(function (r) {
          return r.receiver;
        }),
        allReceived = prefix.filter(function (r) {
          return r.server === 'OPP' && r.receiver;
        });
      if (received.length >= 3) {
        var g = received.filter(function (r) {
            return r.receiver.quality === '✓';
          }).length,
          tg = allReceived.filter(function (r) {
            return r.receiver.quality === '✓';
          }).length;
        evidence.push({
          key: 'coachInsights.evRotationReception',
          params: { pct: pct(g, received.length), team: pct(tg, allReceived.length) },
        });
      }
      out.push({
        rule: 'rotation',
        subject: String(k),
        severity: 'WATCH',
        title: { key: 'coachInsights.titleRotation', params: { rotation: k } },
        evidence: evidence,
        sources: rec,
        view: 'rotations',
      });
    }
    return out;
  }

  /* Replay (spec -02, -11 to -14): after each rally the detectors run; an insight is created when its condition is met
     (unless the same rule was resolved less than `cooldown` rallies ago and the new one is not more severe), updated
     while it holds, and resolved when it stops. */
  function build(input) {
    var cfg = input.config || CONFIG,
      rallies = input.rallies || [],
      insights = [],
      active = {};
    function lastResolved(rule) {
      var r = null;
      insights.forEach(function (x) {
        if (x.rule === rule && x.status === 'RESOLVED' && (!r || x.resolvedAt > r.resolvedAt)) r = x;
      });
      return r;
    }
    for (var i = 1; i <= rallies.length; i++) {
      var prefix = rallies.slice(0, i),
        now = rallies[i - 1],
        candidates = [];
      var ro = runOpp(prefix, rallies, cfg),
        ru = runUs(prefix, cfg);
      if (ro) candidates.push(ro);
      if (ru) candidates.push(ru);
      var activeServe = Object.keys(active)
        .filter(function (k) {
          return active[k].rule === 'serve-target';
        })
        .map(function (k) {
          return active[k].subject;
        })[0];
      candidates = candidates.concat(serveTargets(prefix, cfg, activeServe));
      candidates = candidates.concat(
        rotations(
          prefix,
          cfg,
          Object.keys(active)
            .filter(function (k) {
              return active[k].rule === 'rotation';
            })
            .map(function (k) {
              return active[k].subject;
            })
        )
      );
      var seen = {};
      candidates.forEach(function (c) {
        var key = c.rule + ':' + c.subject;
        seen[key] = true;
        var cur = active[key];
        if (cur) {
          // Still true: refresh the facts; a worse severity upgrades it.
          if (RANK[c.severity] > RANK[cur.severity]) cur.severity = c.severity;
          cur.title = c.title;
          cur.evidence = c.evidence;
          cur.sourceRallies = c.sources.map(function (r) {
            return r.index;
          });
          cur.sourceEventIds = eventsOf(c.sources);
          cur.updatedAt = i;
          return;
        }
        var prev = lastResolved(c.rule);
        if (prev && i - prev.resolvedAt < cfg.cooldown && RANK[c.severity] <= RANK[prev.severity]) return;
        var ins = {
          id: key + '@' + i,
          rule: c.rule,
          subject: c.subject,
          severity: c.severity,
          status: 'ACTIVE',
          title: c.title,
          evidence: c.evidence,
          view: c.view,
          createdAt: i,
          updatedAt: i,
          resolvedAt: null,
          score: { us: now.scoreUs, opp: now.scoreOpp },
          sourceRallies: c.sources.map(function (r) {
            return r.index;
          }),
          sourceEventIds: eventsOf(c.sources),
        };
        insights.push(ins);
        active[key] = ins;
      });
      Object.keys(active).forEach(function (key) {
        if (seen[key]) return;
        active[key].status = 'RESOLVED';
        active[key].resolvedAt = i;
        delete active[key];
      });
    }
    var current = insights
      .filter(function (x) {
        return x.status === 'ACTIVE';
      })
      .sort(function (a, b) {
        return RANK[b.severity] - RANK[a.severity] || b.createdAt - a.createdAt;
      });
    return {
      rallyCount: rallies.length,
      insights: insights,
      visible: current.slice(0, cfg.maxVisible),
      waiting: current.slice(cfg.maxVisible),
      resolved: insights
        .filter(function (x) {
          return x.status === 'RESOLVED';
        })
        .sort(function (a, b) {
          return b.resolvedAt - a.resolvedAt;
        }),
      receptionsRecorded: rallies.filter(function (r) {
        return r.server === 'OPP' && r.receiver;
      }).length,
      sinceTimeout: since(rallies, input.timeouts, 'timeout'),
      sinceSubstitution: since(rallies, input.substitutions, 'substitution'),
    };
  }

  // « Depuis le temps mort » / « depuis le remplacement » (spec -10): what happened since, never why.
  function since(rallies, list, kind) {
    var marks = (list || []).filter(function (x) {
      return x.afterRally != null && x.afterRally <= rallies.length;
    });
    if (!marks.length) return null;
    var mark = marks[marks.length - 1],
      after = rallies.slice(mark.afterRally),
      us = after.filter(function (r) {
        return r.winner === 'US';
      }).length,
      rec = after.filter(function (r) {
        return r.server === 'OPP';
      }),
      srv = after.filter(function (r) {
        return r.server === 'US';
      }),
      run = trailingRun(after);
    return {
      kind: kind,
      mark: mark,
      at: scoreText(rallies[mark.afterRally - 1]),
      rallies: after.length,
      won: us,
      lost: after.length - us,
      sideOut: {
        n: rec.filter(function (r) {
          return r.winner === 'US';
        }).length,
        d: rec.length,
      },
      breakPoint: {
        n: srv.filter(function (r) {
          return r.winner === 'US';
        }).length,
        d: srv.length,
      },
      run: run ? { team: run.team, n: run.rallies.length } : null,
    };
  }

  // ALGORITHM: version of the rules, kept with the insights of a match (UI-COACH-INSIGHTS-ADVANCED-03).
  window.VolleyCoachInsights = { ALGORITHM: 1, CONFIG: CONFIG, RANK: RANK, build: build };
})();
