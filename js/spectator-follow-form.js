/* Form label of a followed player (UI-SPECTATOR-FOLLOW-59 to -68): the neutral public wording of the momentum of the
 * player in the current set. Only the label leaves this module, never the trends, the counts or the mixed-signals flag
 * (-68). Pure: the player model and the roster model are given by the caller.
 * Spec: docs/specs/UI-SPECTATOR-FOLLOW.md. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyFollowForm = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var DAMPING_MS = 30000,
    // The four icons differ, so the states can be told apart without colour (-63).
    ICON = { IN_FORM: '↗', IN_RHYTHM: '→', IN_THE_MATCH: '●', FINDING_PACE: '◔' },
    // A falling momentum never gives « Dans son rythme »: it is « Dans le match » (-61).
    MAP = { RISING: 'IN_FORM', STABLE: 'IN_RHYTHM', FALLING: 'IN_THE_MATCH', INSUFFICIENT: 'FINDING_PACE' };

  // The label code of a player over one set; a player the document cannot judge yet is « Prend ses marques » (-65).
  function compute(V, Roster, coach, number, roleCode, set) {
    if (!V || !Roster || !roleCode) return 'FINDING_PACE';
    var m = Roster.momentum(V.stats(coach, number, { kind: 'set', set: set }), roleCode, []);
    return MAP[m.state] || 'FINDING_PACE';
  }
  // A label changes at most once every 30 seconds per player, and starts again at each set (-65, -66).
  function damper() {
    var seen = {};
    return function (key, set, code, now) {
      var s = seen[key];
      if (!s || s.set !== set) {
        seen[key] = { set: set, code: code, at: now };
        return code;
      }
      if (code !== s.code && now - s.at >= DAMPING_MS) {
        s.code = code;
        s.at = now;
      }
      return s.code;
    };
  }
  return { compute: compute, damper: damper, ICON: ICON, DAMPING_MS: DAMPING_MS };
});
