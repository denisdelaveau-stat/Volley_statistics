/* VolleyLive Coach View — roster model: one entry per player of our team and the player momentum (rising / stable /
   falling), derived from the trends of the player model.
   Spec: docs/specs/UI-COACH-ROSTER.md (4.1 data, 4.6 momentum, 6.1 roster entry).

   Pure module: no DOM, no storage. It reads nothing but what it is given: the Coach data and `window.VolleyPlayer`
   (js/shared-player-model.js), the only place where a trend is computed (UI-PLAYER-CARD-14, DOM-STATS-13).

     VolleyRoster.COUNTED                       -> indicators counted in the momentum, by position code
     VolleyRoster.momentum(stats, role, chosen) -> { state, rising, stable, falling, computable, mixedSignals, indicators }
     VolleyRoster.entries(source, scope, chosen) -> roster entries, in the fixed order of the page (position group, jersey)
     VolleyRoster.LETTER / CHOICES / MAX_CHOSEN -> letter of each indicator, the six choices, at most four chosen
     VolleyRoster.GROUPS                        -> position codes in the order of the tabs
   Unit tests: tests/unit/roster-model.test.js. */
(function (root) {
  'use strict';

  // Position groups in the fixed order of the page: Réceptionneurs, Pointus, Centraux, Passeurs, Libéros (-18).
  var GROUPS = ['OH', 'OPP', 'MB', 'S', 'L'];
  // The indicators of a position, in the order of the segments of the card band (decision of 2026-12-08): A attack,
  // B block, D defence, S serve, R reception, P set. WORKLOAD and PROFILE indicators are never counted (-60).
  var COUNTED = {
    OH: ['attackEfficiency', 'receptionQuality', 'defenceQuality', 'serveEffectiveness'],
    OPP: ['attackEfficiency', 'blockImpact', 'defenceQuality', 'serveEffectiveness'],
    MB: ['attackEfficiency', 'blockImpact', 'defenceQuality', 'serveEffectiveness'],
    S: ['attackOnSets', 'blockImpact', 'defenceQuality', 'serveEffectiveness'],
    L: ['receptionQuality', 'defenceQuality', 'attackOnSets'],
  };
  // Letter of each indicator, and the six the coach can choose from (in the order of the buttons).
  var LETTER = {
    attackEfficiency: 'A',
    blockImpact: 'B',
    defenceQuality: 'D',
    serveEffectiveness: 'S',
    receptionQuality: 'R',
    attackOnSets: 'P',
  };
  var CHOICES = ['A', 'B', 'D', 'S', 'R', 'P'];
  var MAX_CHOSEN = 4;
  var TREND = { up: 'RISING', down: 'FALLING', stable: 'STABLE' };

  // Trend state of one indicator: the model's trend, or NOT_COMPUTABLE when the indicator is not built or has not
  // enough history (-61); never « stable » by default (-06, -66).
  function indicatorTrend(figures) {
    if (!figures || !figures.trend || !figures.trendKnown) return 'NOT_COMPUTABLE';
    return TREND[figures.trend] || 'NOT_COMPUTABLE';
  }

  // Momentum of a player (-58 to -66): a direction, never a level. `stats` = VolleyPlayer.stats(...) over the match.
  // `chosen` = the letters the coach has chosen (0 to 4): when some are chosen, only the indicators of the position
  // among them count; when none is, every indicator of the position counts. One computable indicator is enough.
  function momentum(stats, role, chosen) {
    chosen = chosen || [];
    var ids = COUNTED[role] || [],
      indicators = ids.map(function (id) {
        return {
          metricId: id,
          letter: LETTER[id],
          counted: !chosen.length || chosen.indexOf(LETTER[id]) >= 0,
          trend: indicatorTrend(stats && stats.metrics && stats.metrics[id]),
        };
      }),
      rising = 0,
      falling = 0,
      computable = 0;
    indicators.forEach(function (x) {
      if (x.trend === 'NOT_COMPUTABLE' || !x.counted) return;
      computable++;
      if (x.trend === 'RISING') rising++;
      if (x.trend === 'FALLING') falling++;
    });
    var net = rising - falling,
      state = computable < 1 ? 'INSUFFICIENT' : net >= 1 ? 'RISING' : net <= -1 ? 'FALLING' : 'STABLE';
    return {
      state: state,
      rising: rising,
      stable: computable - rising - falling,
      falling: falling,
      computable: computable,
      mixedSignals: rising > 0 && falling > 0,
      indicators: indicators,
    };
  }

  // Status of a player (-10, -11): on court (LIVE COURT, libero included), bench, or unavailable (not present).
  function statusOf(identity) {
    if (identity.presence === 'court') return 'ON_COURT';
    if (identity.presence === 'out') return 'UNAVAILABLE';
    return 'BENCH';
  }

  // The level of a player is the one of the LIVE COURT card: the current set, grey when there is too little to judge.
  function level(status) {
    return status === 'good' || status === 'watch' || status === 'difficulty' ? status : 'neutral';
  }

  // One entry per player of the roster (present or not), with the momentum and the level. The momentum always reads the match
  // played so far, whatever the period of the Coach View (a form does not start again at each set); `chosen` = the
  // letters chosen by the coach (see momentum).
  function entries(source, scope, chosen) {
    var V = root.VolleyPlayer,
      roster = (source && source.match && source.match.team && source.match.team.roster) || [];
    return roster
      .map(function (p) {
        var id = V.identity(source, p.number),
          status = statusOf(id),
          stats = V.stats(source, p.number, { kind: 'match' }),
          m = status === 'UNAVAILABLE' ? null : momentum(stats, id.role, chosen),
          set = +((source.match || {}).currentSet || 1),
          now = status === 'UNAVAILABLE' ? null : V.stats(source, p.number, { kind: 'set', set: set });
        if (m)
          m.indicators.forEach(function (x) {
            var figures = now && now.metrics && now.metrics[x.metricId];
            x.level = level(figures && figures.status);
          });
        return {
          level: level(now && now.shownStatus),
          playerId: String(p.number),
          jerseyNumber: p.number,
          displayName: id.name || '',
          position: id.role,
          status: status,
          momentum: m
            ? m
            : {
                state: 'UNAVAILABLE',
                rising: 0,
                stable: 0,
                falling: 0,
                computable: 0,
                mixedSignals: false,
                indicators: [],
              },
        };
      })
      .filter(function (e) {
        return GROUPS.indexOf(e.position) >= 0;
      })
      .sort(function (a, b) {
        return GROUPS.indexOf(a.position) - GROUPS.indexOf(b.position) || +a.jerseyNumber - +b.jerseyNumber;
      });
  }

  root.VolleyRoster = {
    GROUPS: GROUPS,
    COUNTED: COUNTED,
    LETTER: LETTER,
    CHOICES: CHOICES,
    MAX_CHOSEN: MAX_CHOSEN,
    momentum: momentum,
    entries: entries,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
