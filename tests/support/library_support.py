"""Fake server of the Match Library tests: matches of the server, supporters, share links, the club kit."""
from account_support import STUB
from helpers import APP_URI, calls, page_errors  # noqa: F401 (calls is used through this module)


SERVER_MATCHES = """
window.__matches = [
  { id: 'srv-1', title: 'Antibes U18_vs_Nice_2026-12-11', status: 'LIVE', last_sequence: 3, created_at: '2026-12-11T10:00:00Z' },
  { id: 'srv-2', title: 'Antibes U18_vs_Cannes_2026-12-10', status: 'ENDED', last_sequence: 9, created_at: '2026-12-10T10:00:00Z' }
];
window.__events = [
  { server_sequence: 1, event_type: 'MATCH_CREATED', payload: { match: { id: 'match_dev1', name: 'Antibes U18_vs_Nice', status: 'in_progress',
      currentSet: 1, team: { name: 'Antibes U18', players: [], roster: [] }, opponent: { name: 'Nice' }, capture: { mode: 'synchronized', serverMatchId: 'srv-1' } } } },
  { server_sequence: 2, event_type: 'ACTION_RECORDED', payload: { eventId: 'a1', set: 1, action: 'attack', result: 'point', winningTeam: 'team1', scoreA: 1, scoreB: 0, player: 3 } }
];
window.__listFails = false;
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc();
    c.from = function (table) {
      var q = {
        select: function () { return q; }, eq: function () { return q; }, order: function () { return q; },
        range: function (a, b) { return Promise.resolve({ data: window.__events.slice(a, b + 1) }); },
        limit: function () { return Promise.resolve({ data: [{ id: 'club-1' }] }); },
        then: function (ok, err) {
          if (window.__listFails) return Promise.reject(new TypeError('Failed to fetch')).then(ok, err);
          return Promise.resolve({ data: window.__matches }).then(ok, err);
        }
      };
      return q;
    };
    return c;
  };
})();
"""


def open_library(browser, signed_in=True, local_history=None, extra=None):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = page_errors(page)
    page.add_init_script(STUB)
    if signed_in:
        page.add_init_script("window.__session = { user: { id: 'u1', email: 'coach@exemple.com' } };")
    page.add_init_script(SERVER_MATCHES)
    if extra:
        page.add_init_script(extra)
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.evaluate("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}))")
    if local_history:
        page.evaluate("rows => localStorage.setItem('volleyMatchHub.history.v1', JSON.stringify(rows))", local_history)
    page.reload()
    page.wait_for_timeout(300)
    page.evaluate("window.VolleyMatchHub.openLibrary('library', 'insights')")
    page.wait_for_timeout(500)
    return page, errors


TOKEN = "d4" * 24


LINK = "#subscribe=" + TOKEN + "&p=ihnbrgiidyrejisvcysj&k=sb_publishable_test"


SUPPORTERS = """
window.__calls = [];
window.__subs = [{ clubId: 'club-1', name: 'Antibes Volley', teams: [
  { id: 't-u18', name: 'Antibes U18', followed: false }, { id: 't-u15', name: 'Antibes U15', followed: true }] }];
window.__live = [{ matchId: '5b1f0a52-3c1d-4e0b-9a37-2f6d8c1e7a90', title: 'Antibes U15_vs_Nice_2026-12-12', lastSequence: 4, score: { set: 1, a: 9, b: 7 } }];
window.__linkOk = true;
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc();
    c.from = function () {
      var q = { select: function () { return q; }, eq: function () { return q; }, order: function () { return q; },
        limit: function () { return Promise.resolve({ data: [{ id: 'club-1' }] }); },
        then: function (ok, err) { return Promise.resolve({ data: [] }).then(ok, err); } };
      return q;
    };
    c.rpc = function (name, args) {
      window.__calls.push({ name: name, args: args });
      if (name === 'subscription_club') return Promise.resolve(window.__linkOk ? { data: { name: 'Antibes Volley' } } : { error: { message: 'NOT_FOUND' } });
      if (name === 'accept_subscription') return Promise.resolve(window.__linkOk ? { data: { clubId: 'club-1', name: 'Antibes Volley' } } : { error: { message: 'NOT_FOUND' } });
      if (name === 'my_subscriptions') return Promise.resolve({ data: window.__subs });
      if (name === 'my_live_matches') return Promise.resolve({ data: window.__subs.length ? window.__live : [] });
      if (name === 'follow_team') {
        window.__subs[0].teams.forEach(function (t) { if (t.id === args.p_team) t.followed = args.p_follow; });
        return Promise.resolve({ data: null });
      }
      if (name === 'leave_club') { window.__subs = []; return Promise.resolve({ data: null }); }
      return Promise.resolve({ data: null });
    };
    return c;
  };
})();
"""


def open_app(browser, signed_in=False, configured=True, subs=True, link=None, invalid=False):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = page_errors(page)
    page.add_init_script(STUB)
    if signed_in:
        page.add_init_script("window.__session = { user: { id: 'u1', email: 'fan@exemple.com' } };")
    page.add_init_script(SUPPORTERS)
    if not subs:
        page.add_init_script("window.__subs = [];")
    if invalid:
        page.add_init_script("window.__linkOk = false;")
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    if configured:
        page.evaluate("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}))")
    if link:
        page.goto(APP_URI + link)
    else:
        page.reload()
    page.wait_for_timeout(700)
    return page, errors



SHARE_TOKEN = "c3" * 24


# share_links and the two share functions, on top of the fake server of the library tests.
SHARE = """
window.__links = [
  { id: 'l-old', created_at: '2026-12-10T10:00:00Z', expires_at: '2027-01-10T10:00:00Z', revoked_at: null },
  { id: 'l-gone', created_at: '2026-12-01T10:00:00Z', expires_at: '2027-01-01T10:00:00Z', revoked_at: '2026-12-02T10:00:00Z' },
  { id: 'l-expired', created_at: '2026-10-01T10:00:00Z', expires_at: '2026-11-01T10:00:00Z', revoked_at: null }
];
window.__shareCalls = [];
window.__teams = [{ id: 't-u18', name: 'Antibes U18', followable: false, followers: 0 }, { id: 't-u15', name: 'Antibes U15', followable: true, followers: 4 }];
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc(), from = c.from;
    c.from = function (table) {
      if (table !== 'share_links') return from(table);
      var q = { select: function () { return q; }, eq: function () { return q; }, order: function () { return q; },
        then: function (ok, err) { return Promise.resolve({ data: window.__links }).then(ok, err); } };
      return q;
    };
    c.rpc = function (name, args) {
      if (name === 'my_subscriptions' || name === 'my_live_matches') return Promise.resolve({ data: [] });
      window.__shareCalls.push({ name: name, args: args });
      if (name === 'create_share_link') {
        window.__links.unshift({ id: 'l-new', created_at: new Date().toISOString(), expires_at: '2099-01-01T00:00:00Z', revoked_at: null });
        return Promise.resolve({ data: '%s' });
      }
      if (name === 'create_club_link') {
        window.__links.unshift({ id: 'l-club', created_at: new Date().toISOString(), expires_at: null, revoked_at: null });
        return Promise.resolve({ data: '%s' });
      }
      if (name === 'team_follow_counts') return Promise.resolve({ data: window.__teams });
      if (name === 'set_team_followable') {
        window.__teams.forEach(function (t) { if (t.id === args.p_team) t.followable = args.p_followable; });
        return Promise.resolve({ data: null });
      }
      if (name === 'set_team_visibility') {
        window.__teams.forEach(function (t) { if (t.id === args.p_team) { t.followable = args.p_level !== 'NONE'; t.public = args.p_level === 'PUBLIC'; } });
        return Promise.resolve({ data: null });
      }
      if (name === 'create_subscription_link') {
        window.__links.unshift({ id: 'l-sub', created_at: new Date().toISOString(), expires_at: null, revoked_at: null });
        return Promise.resolve({ data: '%s' });
      }
      if (name === 'revoke_share_link') {
        window.__links.forEach(function (l) { if (l.id === args.p_link_id) l.revoked_at = new Date().toISOString(); });
        return Promise.resolve({ data: null });
      }
      return Promise.resolve({ data: null });
    };
    return c;
  };
})();
""" % (SHARE_TOKEN, "e5" * 24, "f6" * 24)


# On top of the club sheet: the counts per channel, the clipboard, the printer.
CLUB = SHARE + """
window.__copied = [];
window.__printed = [];
Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (s) { window.__copied.push(s); return Promise.resolve(); } } });
window.print = function () {
  window.__printed.push({ printing: document.documentElement.classList.contains('kit-printing'),
    page: (document.getElementById('kitPage') || {}).textContent, poster: !!document.querySelector('#kitPrint [data-kit-poster]') });
};
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc(), rpc = c.rpc;
    c.rpc = function (name, args) {
      if (name === 'subscription_sources') return Promise.resolve({ data: { total: 12, sources: [
        { source: 'qr', n: 6 }, { source: 'poster', n: 3 }, { source: 'insta', n: 0 }, { source: 'invite', n: 2 },
        { source: 'notify', n: 1 }, { source: 'link', n: 0 }] } });
      return rpc(name, args);
    };
    return c;
  };
})();
"""
