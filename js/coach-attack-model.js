/* VolleyLive Coach View — attack share and efficiency of one attacker (OPP first), overall, recent, by rotation and
   rally by rally. Pure functions, no DOM: tests/unit/attack-share.test.js.
   Spec: docs/specs/UI-PLAYER-CARD.md (`-158`: the tab « Attaque » of the player sheet).

   Input rally (one per rally, in order):
     { set, number (rally number in the set), rotation: 1..6 or null, onCourt: [playerId], scoreUs, scoreOpp,
       attacks: [{ playerId, outcome: 'KILL' | 'ERROR' | 'BLOCKED' | 'IN_PLAY', phase: 'SIDE_OUT' | 'TRANSITION' }] } */
(function () {
  'use strict';
  var CONFIG = {
    recentAttacks: 10, // share window: the latest 10 team attacks while the player is on court
    recentAttempts: 10, // efficiency window: the player's latest 10 attempts
    smallSample: 5, // « Petit échantillon » under 5 attempts of the player
    stableShare: 5, // share difference within ±5 points = stable
    efficiencyGap: 10, // efficiency difference over 10 points
    lastAttacks: 5,
    rotationSample: 3, // a rotation row under 3 attempts is shown as a small sample
    coverageAttacks: 10, // capture coverage is judged from 10 team attacks on
    coverageInPlay: 0.1, // under 10 % of attacks « en jeu », only decisive attacks seem recorded
  };

  function rate(n, d) {
    return d ? n / d : null;
  }
  function net(outcome) {
    return outcome === 'KILL' ? 1 : outcome === 'ERROR' || outcome === 'BLOCKED' ? -1 : 0;
  }
  // Counts of the player and of the team on the same attacks; « others » = the team without the player, the reference
  // the efficiency is read against (spec -22).
  function tally(list, playerId) {
    var t = { team: 0, attempts: 0, kills: 0, errors: 0, blocked: 0, inPlay: 0, teamNet: 0, net: 0, teamKills: 0 };
    list.forEach(function (a) {
      t.team++;
      t.teamNet += net(a.outcome);
      if (a.outcome === 'KILL') t.teamKills++;
      if (a.playerId !== playerId) return;
      t.net += net(a.outcome);
      t.attempts++;
      if (a.outcome === 'KILL') t.kills++;
      else if (a.outcome === 'ERROR') t.errors++;
      else if (a.outcome === 'BLOCKED') t.blocked++;
      else t.inPlay++;
    });
    t.share = rate(t.attempts, t.team);
    t.efficiency = rate(t.kills - t.errors - t.blocked, t.attempts);
    t.teamEfficiency = rate(t.teamNet, t.team);
    t.others = t.team - t.attempts;
    t.othersEfficiency = rate(t.teamNet - t.net, t.others);
    // % points (« kill % ») = points ÷ attempts, spec -26.
    t.killPct = rate(t.kills, t.attempts);
    t.teamKillPct = rate(t.teamKills, t.team);
    t.othersKillPct = rate(t.teamKills - t.kills, t.others);
    return t;
  }
  function onCourt(r, playerId) {
    return !r.onCourt || r.onCourt.indexOf(playerId) >= 0;
  }

  // Trend of each indicator, recent against the whole period (spec -27): 'up', 'down' or 'stable'; null while the
  // recent window is not full enough (share: 10 team attacks; efficiency and % points: 5 attempts).
  function trends(overall, recent, cfg) {
    function cmp(a, b, gap) {
      if (a == null || b == null) return null;
      var d = (a - b) * 100;
      return Math.abs(d) <= gap ? 'stable' : d > 0 ? 'up' : 'down';
    }
    var shareOk = recent.team >= cfg.recentAttacks,
      attemptsOk = recent.effAttempts >= cfg.smallSample;
    return {
      share: shareOk ? cmp(recent.share, overall.share, cfg.stableShare) : null,
      efficiency: attemptsOk ? cmp(recent.efficiency, overall.efficiency, cfg.efficiencyGap) : null,
      killPct: attemptsOk ? cmp(recent.killPct, overall.killPct, cfg.efficiencyGap) : null,
    };
  }

  // Capture coverage (spec -28): when almost no attack of the team is recorded « en jeu », only the attacks that end
  // the rally seem to be captured, so efficiency and % points are overestimated.
  function coverage(rallies, cfg) {
    var team = 0,
      inPlay = 0;
    rallies.forEach(function (r) {
      (r.attacks || []).forEach(function (a) {
        team++;
        if (a.outcome === 'IN_PLAY') inPlay++;
      });
    });
    var ratio = rate(inPlay, team);
    return {
      team: team,
      inPlay: inPlay,
      ratio: ratio,
      partial: team >= cfg.coverageAttacks && ratio < cfg.coverageInPlay,
    };
  }

  /* input: { rallies, playerId, config } — rallies already limited to the period (set or match). */
  function build(input) {
    var cfg = input.config || CONFIG,
      id = input.playerId,
      rallies = input.rallies || [],
      eligible = [],
      series = [],
      cum = { team: 0, attempts: 0, net: 0 },
      last = { share: null, efficiency: null },
      spans = [],
      sets = [];
    rallies.forEach(function (r, i) {
      var on = onCourt(r, id),
        attacks = on ? r.attacks || [] : [];
      attacks.forEach(function (a) {
        eligible.push({
          playerId: a.playerId,
          outcome: a.outcome,
          phase: a.phase,
          set: r.set,
          rally: i + 1,
          rotation: r.rotation,
        });
        cum.team++;
        if (a.playerId === id) {
          cum.attempts++;
          if (a.outcome === 'KILL') cum.net++;
          else if (a.outcome === 'ERROR' || a.outcome === 'BLOCKED') cum.net--;
        }
      });
      // Carry the previous value forward when the rally has no eligible attack (spec -11).
      if (cum.team) last.share = cum.attempts / cum.team;
      if (cum.attempts) last.efficiency = cum.net / cum.attempts;
      // Rolling values (spec -10): share over the latest 10 team attacks, efficiency over the player's latest 10
      // attempts, both up to this rally; « partial » while the window is not full yet.
      var teamWindow = eligible.slice(-cfg.recentAttacks),
        mineSoFar = eligible.filter(function (a) {
          return a.playerId === id;
        }),
        mineWindow = mineSoFar.slice(-cfg.recentAttempts),
        rollNet = 0;
      mineWindow.forEach(function (a) {
        rollNet += net(a.outcome);
      });
      series.push({
        index: i + 1,
        set: r.set,
        number: r.number,
        rotation: r.rotation,
        share: last.share,
        efficiency: last.efficiency,
        rollShare: teamWindow.length
          ? teamWindow.filter(function (a) {
              return a.playerId === id;
            }).length / teamWindow.length
          : null,
        rollShareFull: teamWindow.length >= cfg.recentAttacks,
        rollEfficiency: mineWindow.length ? rollNet / mineWindow.length : null,
        rollEfficiencyFull: mineWindow.length >= cfg.recentAttempts,
        scoreUs: r.scoreUs,
        scoreOpp: r.scoreOpp,
        onCourt: on,
      });
      var span = spans[spans.length - 1];
      if (span && span.rotation === r.rotation && span.set === r.set) span.end = i + 1;
      else spans.push({ rotation: r.rotation, set: r.set, start: i + 1, end: i + 1 });
      if (!sets.length || sets[sets.length - 1].set !== r.set) sets.push({ set: r.set, start: i + 1 });
    });

    var overall = tally(eligible, id),
      recentList = eligible.slice(-cfg.recentAttacks),
      recent = tally(recentList, id),
      recentMine = eligible
        .filter(function (a) {
          return a.playerId === id;
        })
        .slice(-cfg.recentAttempts),
      effRecent = tally(recentMine, id);
    // Recent block (spec -07): share over the latest 10 team attacks, efficiency over the player's latest 10 attempts,
    // so it equals the last point of the rolling curves.
    recent.collecting = recentList.length < cfg.recentAttacks;
    recent.effAttempts = effRecent.attempts;
    recent.efficiency = effRecent.efficiency;
    recent.killPct = effRecent.killPct;
    recent.effCollecting = effRecent.attempts < cfg.recentAttempts;
    recent.small = effRecent.attempts < cfg.smallSample;

    var byRotation = [];
    for (var k = 1; k <= 6; k++)
      byRotation.push(
        Object.assign(
          { rotation: k },
          tally(
            eligible.filter(function (a) {
              return a.rotation === k;
            }),
            id
          )
        )
      );
    byRotation.forEach(function (x) {
      x.small = x.attempts < cfg.rotationSample;
    });
    // Side-out (first attack after our reception) and transition (every other attack), spec -24.
    var byPhase = {
      sideOut: tally(
        eligible.filter(function (a) {
          return a.phase === 'SIDE_OUT';
        }),
        id
      ),
      transition: tally(
        eligible.filter(function (a) {
          return a.phase !== 'SIDE_OUT';
        }),
        id
      ),
    };
    // Per set, for the Match period (spec -25).
    var bySet = sets.map(function (s) {
      return Object.assign(
        { set: s.set },
        tally(
          eligible.filter(function (a) {
            return a.set === s.set;
          }),
          id
        )
      );
    });
    var unknown = eligible.filter(function (a) {
      return !(a.rotation >= 1 && a.rotation <= 6);
    });

    var mine = eligible.filter(function (a) {
      return a.playerId === id;
    });
    return {
      playerId: id,
      rallyCount: rallies.length,
      overall: overall,
      recent: recent,
      byRotation: byRotation,
      byPhase: byPhase,
      bySet: bySet,
      unknownRotation: unknown.length ? tally(unknown, id) : null,
      series: series,
      spans: spans,
      sets: sets,
      lastAttacks: mine.slice(-cfg.lastAttacks).map(function (a) {
        return a.outcome;
      }),
      trends: trends(overall, recent, cfg),
      coverage: coverage(rallies, cfg),
    };
  }

  // Attacks of a rally from its actions: our attacks, Point = KILL, Error = ERROR, Continue = IN_PLAY; an attack of
  // ours directly followed by a block point of A is BLOCKED (spec -18). When A served (`received`), our first attack
  // is a side-out attack, every other one a transition attack.
  function attacksOf(actions, received) {
    var out = [];
    (actions || []).forEach(function (e, i) {
      if (!e || e.player === 'A' || e.player === 'T' || e.action !== 'attack') return;
      var next = actions[i + 1],
        outcome = e.result === 'point' ? 'KILL' : e.result === 'error' ? 'ERROR' : 'IN_PLAY';
      if (outcome === 'IN_PLAY' && next && next.player === 'A' && next.action === 'block' && next.result === 'point')
        outcome = 'BLOCKED';
      out.push({
        playerId: String(e.player),
        outcome: outcome,
        phase: received && !out.length ? 'SIDE_OUT' : 'TRANSITION',
      });
    });
    return out;
  }

  // Vertical axis of the chart (spec -10): 0 to +100 % while efficiency stays positive; otherwise down to the lowest
  // efficiency rounded down to a step of 25 points (−100 % at most). Ticks every 25 points (50 beyond a span of 125),
  // always including 0.
  function axis(series) {
    var low = 0;
    (series || []).forEach(function (p) {
      if (p.efficiency != null && p.efficiency < low) low = p.efficiency;
      if (p.rollEfficiency != null && p.rollEfficiency < low) low = p.rollEfficiency;
    });
    var min = Math.max(-1, -Math.ceil(-low * 4 - 1e-9) / 4),
      step = 1 - min > 1.25 ? 0.5 : 0.25,
      ticks = [],
      v;
    for (v = 0; v <= 1 + 1e-9; v += step) ticks.push(+v.toFixed(2));
    for (v = -step; v >= min - 1e-9; v -= step) ticks.unshift(+v.toFixed(2));
    if (ticks[0] > min) ticks.unshift(min);
    return { min: min === 0 ? 0 : min, max: 1, ticks: ticks };
  }

  // Signed whole percent for display: « +40 % », « 0 % », « −25 % »; NA when null.
  function pctText(v, signed) {
    if (v == null) return 'NA';
    var n = Math.round(v * 100);
    return (signed && n > 0 ? '+' : '') + n + ' %';
  }

  window.VolleyAttackShare = { CONFIG: CONFIG, build: build, attacksOf: attacksOf, pctText: pctText, axis: axis };
})();
