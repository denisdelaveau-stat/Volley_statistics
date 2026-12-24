"""Stand-in for the server functions of the administration console (UI-ADMIN), shared by its tests."""
from helpers import ROOT

ADMIN_URI = (ROOT / "admin.html").as_uri()

# Replaces js/sync-account.js: a signed-in account whose rpc() behaves like supabase/migrations/008_players.sql.
FAKE_ACCOUNT = """
(function () {
  var club = { id: 'c1', name: 'Club Atlantique' };
  var teams = [{ id: 't1', name: 'U18 F' }, { id: 't2', name: 'Seniors F' }];
  var players = [
    { id: 'p1', name: 'Léa Martin', memberships: [{ team_id: 't1', position: 'oh', number: 3 }] },
    { id: 'p2', name: 'Inès Dubois', memberships: [{ team_id: 't1', position: 'opp', number: 1 }] },
    { id: 'p3', name: 'Clara Laurent', memberships: [] }
  ];
  window.__rpcLog = [];
  window.__invites = [];
  function ok(data) { return Promise.resolve({ data: data, error: null }); }
  function ko(code) { return Promise.resolve({ data: null, error: { message: code } }); }
  var rpc = {
    admin_clubs: function () { return ok([club]); },
    admin_club: function () { return ok(JSON.parse(JSON.stringify({ club: club, teams: teams, players: players }))); },
    admin_set_membership: function (a) {
      var p = players.filter(function (x) { return x.id === a.p_player; })[0];
      var clash = players.some(function (x) { return x.id !== a.p_player && x.memberships.some(function (m) { return m.team_id === a.p_team && m.number === a.p_number; }); });
      if (clash) return ko('NUMBER_TAKEN');
      var m = p.memberships.filter(function (x) { return x.team_id === a.p_team; })[0];
      if (m) { m.position = a.p_position; m.number = a.p_number; } else p.memberships.push({ team_id: a.p_team, position: a.p_position, number: a.p_number });
      return ok(null);
    },
    admin_remove_membership: function (a) {
      var p = players.filter(function (x) { return x.id === a.p_player; })[0];
      p.memberships = p.memberships.filter(function (m) { return m.team_id !== a.p_team; });
      return ok(null);
    }
  };
  window.VolleyAccount = {
    configured: function () { return true; },
    ready: function () { return Promise.resolve(); },
    signedIn: function () { return true; },
    signOut: function () { return Promise.resolve(); },
    signIn: function () { return Promise.resolve({ ok: true }); },
    sendInviteLink: function (email, back) { window.__invites.push([email, back]); return Promise.resolve(window.__inviteAnswer || { ok: true }); },
    client: function () { return { rpc: function (name, args) { window.__rpcLog.push([name, args]); return rpc[name](args); } }; }
  };
})();
"""
