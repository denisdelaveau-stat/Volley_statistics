/* VolleyHorizon role given by the account (product owner, 2026-12-30): the user does not choose the role.
     not signed in            -> SPECTATOR  (the public clubs, no match, no entry)
     signed in, no staff role -> PERSON     (follows clubs and teams, enters a score or one player in focus mode)
     staff of a club          -> the highest of ADMIN, COACH, SCORER in the clubs of kind CLUB
                                 (the personal environment, where every account is its own administrator, does not count)
   The role is stored by VolleyRole (the cache of the device, so the home is right offline) and applied again when the
   account changes. A device with no server configured (development, tests) keeps the stored role untouched.
   Spec: docs/specs/UI-HOME.md (-32). */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VolleyRoleAccount = api;
  if (root.document && root.VolleyAccount && root.VolleyRole) api.start(root.VolleyAccount, root.VolleyRole);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var RANK = { ADMIN: 3, COACH: 2, SCORER: 1 },
    ROLE_OF = { 3: 'admin', 2: 'coach', 1: 'scorer' };

  // clubs: [{ kind, role }] as listed by VolleyAccount.clubs() / cachedClubs().
  function derive(signedIn, clubs) {
    if (!signedIn) return 'spectator';
    var best = 0;
    (clubs || []).forEach(function (c) {
      if (c && c.kind === 'CLUB' && RANK[c.role] > best) best = RANK[c.role];
    });
    return best ? ROLE_OF[best] : 'person';
  }

  function start(account, role) {
    if (!account.configured()) return;
    function apply() {
      if (!account.signedIn()) {
        // A gym without network: the session waits on the device, the scorer keeps the role he had.
        if (!account.sessionKept()) role.set(derive(false));
        return;
      }
      // The cache first (offline, no flash), then the server.
      role.set(derive(true, account.cachedClubs()));
      Promise.resolve(account.clubs()).then(function (list) {
        if (account.signedIn()) role.set(derive(true, list));
      });
    }
    account.onChange(apply);
    Promise.resolve(account.ready()).then(apply, apply);
  }

  return { derive: derive, start: start };
});
