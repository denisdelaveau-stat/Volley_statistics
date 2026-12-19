/* VolleyLive Coach View — Duel de poste: the difference indicator between two players on one indicator, the moments of
   the score and the setting by role.
   Spec: docs/specs/UI-PLAYER-CARD.md 4.15 (-129 to -133), docs/specs/UI-COACH-DUEL.md.

   Pure module: no DOM, no storage. It reads two indicator figures of the player model (VolleyPlayer.stats(...).metrics[id])
   and says which side is higher, by how much, with how many chevrons, and in which status colour.

     VolleyDuel.difference(a, b) -> { kind, higher, gap, unit, chevrons, status }
       kind     'none'     a side has no value: « – » and neither chevron nor gap (-133)
                'workload' a WORKLOAD indicator: the gap as a grey number, no chevron (-132)
                'equal'    the gap is under the equality limit: « = » and the limit (-129)
                'diff'     chevrons toward the higher value, and the gap (-129, -130)
       higher   'A' | 'B' | null
       gap      absolute gap in the unit of the indicator (percentage points, or blocks per set)
       unit     '%' | '/set'
       chevrons 0 to 3 (-130)
       status   status colour of the higher value: 'good' | 'watch' | 'difficulty', or 'neutral' (grey) when the higher
                value has no threshold rule (-131)
   The limits are proposals (open point O11 of the spec): constants here, not user settings.

     VolleyDuel.moments(rallies, states, counted, decidingSet) -> { behind, close, ahead, money }, each { played, points, faults }
       rallies  every rally of the match in order, { set, scoreA, scoreB } = the score after the rally
       states   the state of one player in each of them: 'off' | 'point' | 'fault' | 'touch' | 'idle'
       counted  (rally, index) -> false to leave a rally out of the period
       A rally is filed under the score before it: 3 points behind or more, 2 points apart at most, 3 points ahead or
       more. « money » counts again the rallies played once a team has reached 20 (10 in set 5).
     VolleyDuel.setting(group, roleOf) -> { oh, mb, opp, other } balls given to each role in one group of the set flow. */
(function (root) {
  'use strict';

  // Equality limit and chevron steps, in the unit of the indicator: [equal below, 2 chevrons from, 3 chevrons from].
  // Percentage points: 1 chevron from 2 to under 5, 2 from 5 to under 10, 3 from 10; equality below 2 (-130).
  var LIMITS = {
    '%': { equal: 2, two: 5, three: 10 },
    '/set': { equal: 0.1, two: 0.25, three: 0.5 },
  };

  function difference(a, b) {
    a = a || {};
    b = b || {};
    var unit = a.unit || b.unit || '%',
      lim = LIMITS[unit] || LIMITS['%'];
    if (a.value == null || b.value == null)
      return { kind: 'none', higher: null, gap: null, unit: unit, chevrons: 0, status: 'neutral' };
    var gap = Math.abs(a.value - b.value),
      higher = a.value > b.value ? 'A' : b.value > a.value ? 'B' : null;
    if (a.kind === 'WORKLOAD' || b.kind === 'WORKLOAD')
      return { kind: 'workload', higher: higher, gap: gap, unit: unit, chevrons: 0, status: 'neutral' };
    if (gap < lim.equal || !higher)
      return { kind: 'equal', higher: null, gap: gap, unit: unit, chevrons: 0, status: 'neutral', limit: lim.equal };
    var top = higher === 'A' ? a : b,
      status = top.evaluated && ['good', 'watch', 'difficulty'].indexOf(top.status) >= 0 ? top.status : 'neutral';
    return {
      kind: 'diff',
      higher: higher,
      gap: gap,
      unit: unit,
      chevrons: gap >= lim.three ? 3 : gap >= lim.two ? 2 : 1,
      status: status,
    };
  }

  // decidingSet: the number of the deciding set, played to 15 (5 by default, 3 in a best-of-3 match).
  function moments(rallies, states, counted, decidingSet) {
    var last = +decidingSet || 5;
    var out = {},
      set = null,
      us = 0,
      them = 0,
      money = false;
    ['behind', 'close', 'ahead', 'money'].forEach(function (k) {
      out[k] = { played: 0, points: 0, faults: 0 };
    });
    (rallies || []).forEach(function (r, i) {
      if (r.set !== set) {
        set = r.set;
        us = them = 0;
        money = false;
      }
      var state = states[i] || 'off',
        gap = us - them,
        where = gap <= -3 ? 'behind' : gap >= 3 ? 'ahead' : 'close';
      if (state !== 'off' && (!counted || counted(r, i)))
        (money ? [where, 'money'] : [where]).forEach(function (k) {
          out[k].played++;
          if (state === 'point') out[k].points++;
          if (state === 'fault') out[k].faults++;
        });
      us = +r.scoreA || 0;
      them = +r.scoreB || 0;
      if (Math.max(us, them) >= (+set === last ? 15 : 25) - 5) money = true;
    });
    return out;
  }

  function setting(group, roleOf) {
    var out = { oh: 0, mb: 0, opp: 0, other: 0 },
      by = (group && group.byPlayer) || {};
    Object.keys(by).forEach(function (number) {
      var role = roleOf(number);
      out[role === 'oh' || role === 'mb' || role === 'opp' ? role : 'other'] += by[number];
    });
    return out;
  }

  root.VolleyDuel = { LIMITS: LIMITS, difference: difference, moments: moments, setting: setting };
})(typeof globalThis !== 'undefined' ? globalThis : this);
