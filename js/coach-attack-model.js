/* VolleyLive Coach View — attack share and efficiency of one attacker (OPP first), overall, recent, by rotation and
   rally by rally. Pure functions, no DOM: tests/unit/attack-share.test.js. Spec: docs/specs/UI-COACH-OPP.md.

   Input rally (one per rally, in order):
     { set, number (rally number in the set), rotation: 1..6 or null, onCourt: [playerId], scoreUs, scoreOpp,
       attacks: [{ playerId, outcome: 'KILL' | 'ERROR' | 'BLOCKED' | 'IN_PLAY' }] } */
(function () {
  'use strict';
  var CONFIG = {
    recentAttacks: 10, // recent window: the latest 10 team attacks while the player is on court
    smallSample: 5, // « Petit échantillon » under 5 attempts of the player
    stableShare: 5, // share difference within ±5 points = stable
    efficiencyGap: 10, // efficiency difference over 10 points
    lastAttacks: 5,
  };

  function rate(n, d) {
    return d ? n / d : null;
  }
  function tally(list, playerId) {
    var t = { team: 0, attempts: 0, kills: 0, errors: 0, blocked: 0, inPlay: 0 };
    list.forEach(function (a) {
      t.team++;
      if (a.playerId !== playerId) return;
      t.attempts++;
      if (a.outcome === 'KILL') t.kills++;
      else if (a.outcome === 'ERROR') t.errors++;
      else if (a.outcome === 'BLOCKED') t.blocked++;
      else t.inPlay++;
    });
    t.share = rate(t.attempts, t.team);
    t.efficiency = rate(t.kills - t.errors - t.blocked, t.attempts);
    return t;
  }
  function onCourt(r, playerId) {
    return !r.onCourt || r.onCourt.indexOf(playerId) >= 0;
  }

  // Observation (spec -15): measured differences only, null when a value is missing.
  function observation(overall, recent, cfg) {
    if (!recent || recent.attempts === 0 || overall.share == null || recent.share == null) return { key: 'none' };
    if (recent.team < cfg.recentAttacks) return { key: 'none' };
    var ds = (recent.share - overall.share) * 100,
      de = recent.efficiency == null || overall.efficiency == null ? 0 : (recent.efficiency - overall.efficiency) * 100;
    if (Math.abs(ds) <= cfg.stableShare) {
      if (de < -cfg.efficiencyGap) return { key: 'stableLower' };
      if (de > cfg.efficiencyGap) return { key: 'stableHigher' };
      return { key: 'stable' };
    }
    return { key: ds > 0 ? 'shareHigher' : 'shareLower' };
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
        eligible.push({ playerId: a.playerId, outcome: a.outcome, rally: i + 1, rotation: r.rotation });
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
      series.push({
        index: i + 1,
        set: r.set,
        number: r.number,
        rotation: r.rotation,
        share: last.share,
        efficiency: last.efficiency,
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
      recent = tally(recentList, id);
    recent.collecting = recentList.length < cfg.recentAttacks;
    recent.small = recent.attempts < cfg.smallSample;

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
      unknownRotation: unknown.length ? tally(unknown, id) : null,
      series: series,
      spans: spans,
      sets: sets,
      lastAttacks: mine.slice(-cfg.lastAttacks).map(function (a) {
        return a.outcome;
      }),
      observation: observation(overall, recent, cfg),
    };
  }

  // Attacks of a rally from its actions: our attacks, Point = KILL, Error = ERROR, Continue = IN_PLAY; an attack of
  // ours directly followed by a block point of A is BLOCKED (spec -18).
  function attacksOf(actions) {
    var out = [];
    (actions || []).forEach(function (e, i) {
      if (!e || e.player === 'A' || e.player === 'T' || e.action !== 'attack') return;
      var next = actions[i + 1],
        outcome = e.result === 'point' ? 'KILL' : e.result === 'error' ? 'ERROR' : 'IN_PLAY';
      if (outcome === 'IN_PLAY' && next && next.player === 'A' && next.action === 'block' && next.result === 'point')
        outcome = 'BLOCKED';
      out.push({ playerId: String(e.player), outcome: outcome });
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
