/* VolleyLive Coach View — Duel de poste: the difference indicator between two players on one indicator.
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
   The limits are proposals (open point O11 of the spec): constants here, not user settings. */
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

  root.VolleyDuel = { LIMITS: LIMITS, difference: difference };
})(typeof globalThis !== 'undefined' ? globalThis : this);
