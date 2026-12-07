/* VolleyLive Coach View — roster model: one entry per player of our team and the player momentum (rising / stable /
   falling), derived from the trends of the player model.
   Spec: TO_DO/UI-COACH-ROSTER.md (4.1 data, 4.6 momentum, 6.1 roster entry).

   Pure module: no DOM, no storage. It reads nothing but what it is given: the Coach data and `window.VolleyPlayer`
   (js/shared-player-model.js), the only place where a trend is computed (UI-PLAYER-CARD-14, DOM-STATS-13).

     VolleyRoster.COUNTED                       -> indicators counted in the momentum, by position code
     VolleyRoster.momentum(stats, role)         -> { state, rising, stable, falling, computable, mixedSignals, indicators }
     VolleyRoster.entries(source, scope)        -> roster entries, in the fixed order of the page (position group, jersey)
     VolleyRoster.GROUPS                        -> position codes in the order of the tabs
   Unit tests: tests/unit/roster-model.test.js. */
(function (root) {
  'use strict';

  // Position groups in the fixed order of the page: Réceptionneurs, Pointus, Centraux, Passeurs, Libéros (-18).
  var GROUPS = ['OH', 'OPP', 'MB', 'S', 'L'];
  // PERFORMANCE indicators counted by position (-59); WORKLOAD and PROFILE ones are never counted (-60).
  var COUNTED = {
    OH: ['attackEfficiency', 'receptionQuality', 'defenceQuality', 'serveEffectiveness'],
    OPP: ['attackEfficiency', 'blockImpact', 'defenceQuality', 'serveEffectiveness'],
    MB: ['attackEfficiency', 'blockImpact', 'serveEffectiveness'],
    S: ['setQuality', 'attackOnSets', 'defenceQuality', 'serveEffectiveness'],
    L: ['receptionQuality', 'defenceQuality', 'receptionStability'],
  };
  var TREND = { up: 'RISING', down: 'FALLING', stable: 'STABLE' };

  // Trend state of one indicator: the model's trend, or NOT_COMPUTABLE when the indicator is not built or has not
  // enough history (-61); never « stable » by default (-06, -66).
  function indicatorTrend(figures) {
    if (!figures || !figures.trend || !figures.trendKnown) return 'NOT_COMPUTABLE';
    return TREND[figures.trend] || 'NOT_COMPUTABLE';
  }

  // Momentum of a player (-58 to -66): a direction, never a level. `stats` = VolleyPlayer.stats(...).
  function momentum(stats, role) {
    var ids = COUNTED[role] || [],
      indicators = ids.map(function (id) {
        return { metricId: id, trend: indicatorTrend(stats && stats.metrics && stats.metrics[id]) };
      }),
      rising = 0,
      falling = 0,
      computable = 0;
    indicators.forEach(function (x) {
      if (x.trend === 'NOT_COMPUTABLE') return;
      computable++;
      if (x.trend === 'RISING') rising++;
      if (x.trend === 'FALLING') falling++;
    });
    var net = rising - falling,
      state = computable < 2 ? 'INSUFFICIENT' : net >= 1 ? 'RISING' : net <= -1 ? 'FALLING' : 'STABLE';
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

  // One entry per player of the roster (present or not), with the momentum of the scope.
  function entries(source, scope) {
    var V = root.VolleyPlayer,
      roster = (source && source.match && source.match.team && source.match.team.roster) || [];
    return roster
      .map(function (p) {
        var id = V.identity(source, p.number),
          status = statusOf(id),
          stats = V.stats(source, p.number, scope),
          m = status === 'UNAVAILABLE' ? null : momentum(stats, id.role);
        return {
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

  root.VolleyRoster = { GROUPS: GROUPS, COUNTED: COUNTED, momentum: momentum, entries: entries };
})(typeof globalThis !== 'undefined' ? globalThis : this);
