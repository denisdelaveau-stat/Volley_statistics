/* VolleyLive Coach View — Analysis « Joueurs × Actions »: the cells of the players × actions table, their normalised
   values, confidence, trend, and the best level of each action.
   Spec: docs/specs/UI-COACH-ANALYSIS.md (4.3, 6.1 to 6.3).

   Pure module: no DOM, no storage. Every indicator comes from the player model (js/shared-player-model.js,
   `VolleyPlayer.stats(...).metrics`), this module defines no formula of its own (-19); it only places a value on the
   common 0 to 100 scale where the staff reference is always 60 (-21), and finds the best level (6.6).

     VolleyAnalysis.ACTIONS                      the six actions, in the fixed display order (-18)
     VolleyAnalysis.normalise(raw, [green, orange], uncapped)  -> nv
     VolleyAnalysis.analyse(source, scope, numbers, teamNumbers) -> { players: [{ number, name, role, status, momentum, cells }], best }
         cells[actionId] = { actionId, metricId, participates, value, nv, rank, confidence, n, trend, curve }
         best[actionId]  = { numbers: [...], low: bool } for an action with at least two eligible players (6.6)
   Unit tests: tests/unit/analysis-model.test.js. */
(function (root) {
  'use strict';

  // Display order (-18): ATTAQUE, BLOC, DÉFENSE, SERVICE, PASSE, RÉCEPTION.
  var ACTIONS = [
    { id: 'a', metricId: 'attackEfficiency', skill: 'attack' },
    { id: 'b', metricId: 'blockImpact', skill: 'block' },
    { id: 'd', metricId: 'defenceQuality', skill: 'defense' },
    { id: 's', metricId: 'serveEffectiveness', skill: 'service' },
    { id: 'p', metricId: 'setQuality', skill: 'set' },
    { id: 'r', metricId: 'receptionQuality', skill: 'reception' },
  ];
  // Staff reference by position: [green from, orange from] of the preset « NAIA MEN — DEFAULT » (DOM-THRESHOLDS); the
  // green limit is the reference drawn at 60 (-21, -22). Serve and set have no rule in the preset: proposed limits
  // (open point O19 of the spec), kept here and nowhere else.
  var PROPOSED = { serveEffectiveness: [10, 0], setQuality: [70, 55] };
  var THRESHOLD_GROUP = {
    attackEfficiency: 'attack',
    blockImpact: 'block',
    receptionQuality: 'reception',
    defenceQuality: 'defense',
  };
  var SAMPLE = { standard: 'NORMAL', low: 'LOW_SAMPLE', insufficient: 'INSUFFICIENT' };
  var TREND = { up: 'RISING', down: 'FALLING', stable: 'STABLE' };
  var TIE = 3; // points: every player within 3 points of the best is a best too (6.6)

  function config() {
    return (root.VolleyCoachConfig || {}).performanceThresholds || {};
  }
  // [green, orange] of an indicator for a position key (« oh », « mb », « opp », « setter », « libero »), or null.
  function limits(metricId, roleKey, receives) {
    if (PROPOSED[metricId]) return PROPOSED[metricId];
    var group = config()[THRESHOLD_GROUP[metricId]];
    if (!group) return null;
    var l = group[roleKey];
    if (!l && metricId === 'receptionQuality' && roleKey === 'mb' && receives) l = group.mbWhenReceiving;
    return l || null;
  }
  // Normalised value, 0 to 100 (6.3): floor = the orange limit minus one band, reference = the green limit (60),
  // ceiling = the green limit plus two bands. `uncapped` keeps going above 100 to rank two values above the ceiling (6.6).
  function normalise(raw, lim, uncapped) {
    if (raw == null || !lim) return null;
    var green = lim[0],
      orange = lim[1],
      band = Math.max(1e-6, green - orange),
      floor = orange - band,
      ceiling = green + 2 * band;
    if (raw <= floor) return 0;
    if (raw <= green) return (60 * (raw - floor)) / (green - floor);
    var v = 60 + (40 * (raw - green)) / (ceiling - green);
    return uncapped ? v : Math.min(100, v);
  }

  function cell(action, figures, roleKey) {
    var m = figures && figures[action.metricId];
    if (!m || !m.offered)
      return {
        actionId: action.id,
        metricId: action.metricId,
        participates: false,
        value: null,
        nv: null,
        rank: null,
        confidence: 'INSUFFICIENT',
        n: 0,
        trend: 'NOT_COMPUTABLE',
        curve: [],
      };
    var lim = limits(action.metricId, roleKey, !!(m.counts || {}).n),
      confidence = m.value == null ? 'INSUFFICIENT' : SAMPLE[m.sample] || 'INSUFFICIENT';
    return {
      actionId: action.id,
      metricId: action.metricId,
      participates: true,
      value: m.value,
      signed: !!m.signed,
      unit: m.unit,
      nv: normalise(m.value, lim, false),
      rank: normalise(m.value, lim, true),
      confidence: confidence,
      n: action.id === 'b' ? m.sets || 0 : (m.counts || {}).n || 0,
      trend: m.value != null && m.trendKnown ? TREND[m.trend] || 'NOT_COMPUTABLE' : 'NOT_COMPUTABLE',
      // The rolling series of the model, placed on the same scale (the curve of the model is on 0 to 100).
      curve: ((m.curve && m.curve.points) || [])
        .filter(function (p) {
          return p.v != null;
        })
        .map(function (p) {
          return { rally: p.rally, nv: normalise(p.v, lim, false) };
        }),
    };
  }

  // Best level of an action among the players (6.6).
  function bestOf(cells) {
    var eligible = cells.filter(function (c) {
      return c.participates && c.value != null && c.confidence !== 'INSUFFICIENT' && c.rank != null;
    });
    if (eligible.length < 2) return null;
    var normal = eligible.filter(function (c) {
        return c.confidence === 'NORMAL';
      }),
      pool = normal.length ? normal : eligible,
      top = Math.max.apply(
        null,
        pool.map(function (c) {
          return c.rank;
        })
      );
    return {
      numbers: pool
        .filter(function (c) {
          return top - c.rank <= TIE;
        })
        .map(function (c) {
          return c.number;
        }),
      low: !normal.length,
    };
  }

  // Team value of an action (-28): the indicator of the players of the team who take part in it, weighted by their
  // sample (the indicators are linear in the counts, so the weighted mean is the value of the pooled team).
  function teamValue(source, scope, teamNumbers, action) {
    var V = root.VolleyPlayer,
      sum = 0,
      weight = 0,
      sample = null;
    (teamNumbers || []).forEach(function (n) {
      var id = V.identity(source, n),
        c = cell(action, V.stats(source, n, scope).metrics, id.roleKey);
      if (!c.participates || c.value == null || !(c.n > 0)) return;
      sample = sample || c;
      sum += c.value * c.n;
      weight += c.n;
    });
    if (!sample) return null;
    return { metricId: action.metricId, signed: sample.signed, unit: sample.unit, value: sum / weight, n: weight };
  }

  function analyse(source, scope, numbers, teamNumbers) {
    var V = root.VolleyPlayer,
      R = root.VolleyRoster,
      players = numbers.map(function (n) {
        var id = V.identity(source, n),
          s = V.stats(source, n, scope),
          cells = {};
        ACTIONS.forEach(function (a) {
          cells[a.id] = cell(a, s.metrics, id.roleKey);
          cells[a.id].number = n;
        });
        return {
          number: n,
          name: id.name || '',
          role: id.role,
          roleKey: id.roleKey,
          status: id.presence === 'court' ? 'ON_COURT' : id.presence === 'out' ? 'UNAVAILABLE' : 'BENCH',
          momentum: id.presence === 'out' ? null : R.momentum(V.stats(source, n, { kind: 'match' }), id.role),
          cells: cells,
        };
      }),
      best = {},
      team = {};
    ACTIONS.forEach(function (a) {
      var tv = teamValue(source, scope, teamNumbers, a);
      if (tv) team[a.id] = tv;
      var b = bestOf(
        players.map(function (p) {
          return p.cells[a.id];
        })
      );
      if (b) best[a.id] = b;
    });
    return { players: players, best: best, team: team };
  }

  root.VolleyAnalysis = {
    ACTIONS: ACTIONS,
    PROPOSED: PROPOSED,
    normalise: normalise,
    limits: limits,
    bestOf: bestOf,
    analyse: analyse,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
