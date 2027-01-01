"""Stand-in server and fixtures of the club and team pages (Spectator View, UI-SPECTATOR-18, -21, -22; SYS-OFFICIAL),
shared by tests/spectator/test_clubs.py and tests/spectator/test_team_standings.py."""
import datetime
import json

IPHONE_13 = {"width": 390, "height": 844}
CONFIG = json.dumps({"url": "https://ihnbrgiidyrejisvcysj.supabase.co", "key": "sb_publishable_test"})
MATCH = "4c1f0a52-3c1d-4e0b-9a37-2f6d8c1e7a91"
BIOT = "b1070000-0000-0000-0000-000000000001"
DIRECTORY = [
    {"clubId": "a0000000-0000-0000-0000-000000000001", "name": "Antibes Volley", "city": "Antibes", "publicTeams": 3,
     "live": []},
    {"clubId": BIOT, "name": "AS Biot Volley", "city": "Biot", "publicTeams": 2,
     "live": [{"matchId": MATCH, "title": "Biot U15_vs_Nice_2026-12-18", "team": "Biot U15",
               "score": {"set": 3, "a": 12, "b": 9}}]},
    {"clubId": "c0000000-0000-0000-0000-000000000001", "name": "Cannes Volley Club", "city": "Cannes", "publicTeams": 4,
     "live": []},
]
PAGE = {"clubId": BIOT, "slug": "as-biot-volley", "name": "AS Biot Volley", "city": "Biot", "teams": [
    {"id": "t-u15", "slug": "biot-u15", "name": "Biot U15", "followed": False,
     "live": {"matchId": MATCH, "title": "Biot U15_vs_Nice_2026-12-18", "score": {"set": 3, "a": 12, "b": 9}}},
    {"id": "t-sen", "slug": "biot-seniors-f", "name": "Biot Seniors F", "followed": True, "live": None}]}

# Playwright runs the init scripts again when the page changes its own address (history.replaceState): the stand-in is
# installed once per document, so that the calls already recorded stay.
SERVER = """
if (!window.__clubsStub) {
window.__clubsStub = true;
window.__calls = []; window.__session = null; window.__otp = []; window.__rows = [];
window.__dir = %s; window.__page = %s; window.__down = false;
(function () {
  var handler = null;
  function make(options) {
    var account = !!(options && options.auth && options.auth.persistSession);
    return {
      storage: { from: function (bucket) { return { download: function (path) {
        window.__calls.push({ name: 'download', args: { bucket: bucket, path: path }, account: account });
        return Promise.resolve({ data: new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: 'image/svg+xml' }) }); } }; } },
      auth: {
        getSession: function () { return Promise.resolve({ data: { session: window.__session } }); },
        onAuthStateChange: function (fn) { handler = fn; },
        signInWithOtp: function (o) { window.__otp.push(o); return Promise.resolve({ data: {} }); },
        signInWithPassword: function (c) {
          window.__session = { user: { id: 'u1', email: c.email } };
          if (handler) handler('SIGNED_IN', window.__session);
          return Promise.resolve({ data: { session: window.__session } });
        },
        signOut: function () { return Promise.resolve({}); }
      },
      rpc: function (name, args) {
        window.__calls.push({ name: name, args: args || null, account: account });
        if (window.__down) return Promise.reject(new TypeError('Failed to fetch'));
        // As the real server (050): the matches are for a signed-in account that follows; a visitor gets none.
        var member = account && !!window.__session;
        if (name === 'club_directory') return Promise.resolve({ data: member ? window.__dir
          : window.__dir.map(function (c) { return Object.assign({}, c, { live: [] }); }) });
        if (!member && (name === 'public_match' || name === 'team_public_results'))
          return Promise.resolve({ data: null, error: { message: 'FOLLOW_REQUIRED' } });
        if (name === 'club_public_page') return Promise.resolve({ data: window.__page });
        if (name === 'set_club_follow') { window.__clubFollowed = !args.p_teams;
          window.__page.teams.forEach(function (t) { t.followed = !args.p_teams || args.p_teams.indexOf(t.id) >= 0; });
          return Promise.resolve({ data: { clubId: args.p_club, club: 'AS Biot Volley', followed: true, all: !args.p_teams } }); }
        if (name === 'leave_club') { window.__clubFollowed = false;
          window.__page.teams.forEach(function (t) { t.followed = false; });
          return Promise.resolve({ data: null }); }
        if (name === 'my_subscriptions') return Promise.resolve({ data: window.__subs || [{ clubId: window.__page.clubId, name: window.__page.name,
          teams: window.__page.teams.map(function (t) { return { id: t.id, name: t.name, followed: t.followed }; }) }] });
        if (name === 'club_followed') return Promise.resolve({ data: !!window.__clubFollowed });
        if (name === 'team_public_results') return Promise.resolve({ data: (window.__results || {})[args.p_team] || [] });
        if (name === 'team_public_standings') return Promise.resolve({ data: (window.__standings || {})[args.p_team] || null });
        if (name === 'public_address') {
          if (args.p_club !== 'as-biot-volley' && args.p_club !== window.__page.clubId) return Promise.resolve({ data: null, error: { message: 'NOT_FOUND' } });
          var tm = window.__page.teams.filter(function (t) { return t.slug === args.p_team || t.id === args.p_team; })[0];
          if (args.p_team && !tm) return Promise.resolve({ data: null, error: { message: 'NOT_FOUND' } });
          return Promise.resolve({ data: { clubId: window.__page.clubId, clubSlug: 'as-biot-volley', teamId: tm ? tm.id : null, teamSlug: tm ? tm.slug : null } });
        }
        if (name === 'public_notify_target') return Promise.resolve({ data: { teamId: 't-u15', team: 'Biot U15', club: 'AS Biot Volley', followed: false } });
        if (name === 'follow_public_team') {
          window.__page.teams.forEach(function (t) { if (t.id === args.p_team) t.followed = true; });
          return Promise.resolve({ data: { teamId: args.p_team, team: 'Biot U15', club: 'AS Biot Volley', followed: true } });
        }
        if (name === 'public_match') return Promise.resolve({ data: { matchId: args.p_match_id, status: 'LIVE',
          lastSequence: window.__rows.length, events: window.__rows.filter(function (r) { return r.server_sequence > args.p_after; }) } });
        return Promise.resolve({ data: null });
      }
    };
  }
  var stub = { createClient: function (url, key, options) { return make(options); } };
  Object.defineProperty(window, 'supabase', { get: function () { return stub; }, set: function () {}, configurable: true });
})();
}
""" % (json.dumps(DIRECTORY), json.dumps(PAGE))


def screen(page):
    return page.locator("#clubsScreen")


def v2_page():
    now = datetime.datetime.now(datetime.timezone.utc)
    iso = lambda d, h=0: (now + datetime.timedelta(days=d, hours=h)).replace(microsecond=0).isoformat()
    nxt = {"id": "p2", "teamId": "t-sen", "team": "Biot Seniors F", "startsAt": iso(3), "timezone": "Europe/Paris",
           "opponent": "Les Mouettes", "home": True, "venue": "Salle Océane", "competition": "Régionale 2", "status": "SCHEDULED"}
    up = [{**nxt, "id": "p1", "startsAt": iso(1), "opponent": "Annulé VB", "status": "CANCELLED", "venue": None},
          nxt,
          {**nxt, "id": "p3", "teamId": "t-u15", "team": "Biot U15", "startsAt": iso(5), "opponent": "VB Estuaire",
           "home": False, "venue": "Gymnase du Port", "status": "POSTPONED"}]
    res = [{"matchId": "r1", "teamId": "t-sen", "team": "Biot Seniors F", "endedAt": iso(-2), "opponent": "Les Albatros",
            "setsA": 3, "setsB": 1, "won": True, "sets": [{"a": 25, "b": 18}, {"a": 21, "b": 25}, {"a": 25, "b": 19}, {"a": 25, "b": 22}],
            "mvp": {"type": "PLAYER", "number": 9, "name": "Lina"}},
           {"matchId": "r2", "teamId": "t-u15", "team": "Biot U15", "endedAt": iso(-9), "opponent": "Côte Sauvage",
            "setsA": 1, "setsB": 3, "won": False, "sets": [], "mvp": {"type": "NONE"}}]
    page = json.loads(json.dumps(PAGE))
    page.update(logo=BIOT + "/logo.png", next=nxt, upcoming=up, results=res)
    page["teams"][1]["next"] = nxt
    return page


def team_results():
    now = datetime.datetime.now(datetime.timezone.utc)
    iso = lambda d: (now + datetime.timedelta(days=d)).replace(microsecond=0).isoformat()
    base = {"home": True, "competition": "Régionale 2", "sets": [{"a": 25, "b": 18}, {"a": 25, "b": 21}, {"a": 25, "b": 19}]}
    return {"t-sen": [
        {**base, "matchId": "r1", "endedAt": iso(-2), "opponent": "Les Mouettes", "setsA": 3, "setsB": 0, "won": True,
         "mvp": {"type": "PLAYER", "number": 9, "name": "Lina"}},
        {**base, "matchId": "r2", "endedAt": iso(-9), "opponent": "Les Albatros", "setsA": 3, "setsB": 2, "won": True,
         "mvp": {"type": "TEAM"}},
        {**base, "matchId": "r3", "endedAt": iso(-15), "opponent": "VB Estuaire", "setsA": 1, "setsB": 3, "won": False,
         "mvp": {"type": "NONE"}},
        {**base, "matchId": "r4", "endedAt": iso(-22), "opponent": "Côte Sauvage", "setsA": 3, "setsB": 1, "won": True,
         "mvp": None}]}
