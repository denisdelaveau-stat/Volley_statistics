"""The directory « Clubs » of the Spectator View (spectator onboarding S4, mock-up 2B and the club page; SYS-SHARE-47,
-48, UI-SPECTATOR-18). The server is a stand-in: club_directory, club_public_page, public_match, public_notify_target
and follow_public_team answer from window.__dir; the server checks are in
supabase/tests/database/013_directory_and_final_result.test.sql."""
import datetime
import json

from helpers import calls
from spectator_support import SPECTATOR_URI
from spectator_support import live_rows as rows

# No role stored by the test browser: it would reload the page after the first load (tests/conftest.py).
TEST_ROLE = None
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
        if (name === 'club_directory') return Promise.resolve({ data: window.__dir });
        if (name === 'club_public_page') return Promise.resolve({ data: window.__page });
        if (name === 'follow_public_club') { window.__clubFollowed = true;
          return Promise.resolve({ data: { clubId: args.p_club, club: 'AS Biot Volley', followed: true } }); }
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


def open_directory(browser, hash_="#clubs", configured=True, session=False, storage=None):
    page = browser.new_page(viewport=IPHONE_13)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    page.add_init_script("if (!window.__rows || !window.__rows.length) window.__rows = %s;" % json.dumps(rows(2)))
    if configured:
        page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    if session:
        page.add_init_script("window.__session = window.__session || { user: { id: 'u1', email: 'camille@exemple.fr' } };")
    for key, value in (storage or {}).items():
        page.add_init_script(
            "if (!sessionStorage.getItem('__seeded_' + %s)) { localStorage.setItem(%s, %s); sessionStorage.setItem('__seeded_' + %s, '1'); }"
            % (json.dumps(key), json.dumps(key), json.dumps(value), json.dumps(key)))
    page.goto(SPECTATOR_URI + hash_)
    page.wait_for_timeout(900)
    return page, errors



def screen(page):
    return page.locator("#clubsScreen")


def test_the_directory_shows_the_live_matches_first_then_the_clubs_a_to_z(browser):
    page, errors = open_directory(browser)
    assert screen(page).is_visible()
    assert page.locator("#spectatorApp").is_hidden()
    text = screen(page).inner_text()
    assert "INVITÉ" in text and "EN DIRECT" in text
    live = screen(page).locator(".clubs-live")
    assert live.count() == 1
    assert "Biot U15 – Nice" in live.inner_text() and "12 : 9" in live.inner_text() and "AS Biot Volley · Biot" in live.inner_text()
    names = screen(page).locator(".clubs-club b").all_inner_texts()
    assert names == ["Antibes Volley", "AS Biot Volley", "Cannes Volley Club"]
    assert calls(page, "club_directory")[0]["account"] is False, "read without an account"
    assert errors == []


def test_the_search_finds_a_club_by_name_or_city_without_accents(browser):
    page, errors = open_directory(browser)
    search = screen(page).locator("[data-clubs-search]")
    search.fill("cannes")
    assert screen(page).locator(".clubs-club b").all_inner_texts() == ["Cannes Volley Club"]
    assert screen(page).locator(".clubs-live").count() == 0
    search.fill("BIÔT")
    assert screen(page).locator(".clubs-club b").all_inner_texts() == ["AS Biot Volley"]
    assert screen(page).locator(".clubs-live").count() == 1
    assert page.evaluate("document.activeElement.hasAttribute('data-clubs-search')"), "the field keeps the focus"
    search.fill("zzz")
    assert "Aucun club trouvé" in screen(page).inner_text()
    assert errors == []


def test_a_live_match_opens_without_an_account_and_back_returns_to_the_directory(browser):
    page, errors = open_directory(browser)
    screen(page).locator(".clubs-live").click()
    page.wait_for_timeout(900)
    assert screen(page).is_hidden() and page.locator("#spectatorApp").is_visible()
    assert calls(page, "public_match")[0]["args"]["p_match_id"] == MATCH
    assert calls(page, "public_notify_target")[0]["args"] == {"p_match_id": MATCH}
    assert page.locator("#notifyTeam").is_visible(), "« ÊTRE PRÉVENU » for the public team"
    page.locator("#clubBack").click()
    page.wait_for_timeout(500)
    assert screen(page).is_visible() and page.locator("#spectatorApp").is_hidden()
    assert errors == []


def test_the_club_page_shows_its_public_teams_watch_and_follow(browser):
    page, errors = open_directory(browser)
    screen(page).locator('[data-clubs-club="%s"]' % BIOT).click()
    page.wait_for_timeout(400)
    assert calls(page, "club_public_page")[0]["args"] == {"p_club": BIOT}
    text = screen(page).inner_text()
    assert "AS Biot Volley" in text and "Biot U15" in text and "Biot Seniors F" in text
    assert "ne se voient qu’avec un lien du club" in text
    assert screen(page).locator('[data-clubs-follow="t-sen"]').inner_text() == "🔔 SUIVIE ✓"
    assert screen(page).locator(".clubs-live-in").count() == 1
    assert page.evaluate("location.hash") == "#clubs&c=as-biot-volley", "the stable address replaces the id"
    screen(page).locator("[data-clubs-back]").click()
    page.wait_for_timeout(300)
    assert screen(page).locator(".clubs-club").count() == 3
    assert errors == []


def test_the_stable_address_of_a_club_and_of_a_team_opens_the_club_page(browser):
    """P3 (SYS-SERVER-24): « #clubs&c={slug}&t={slug} » is read back with public_address, then the page opens."""
    page, errors = open_directory(browser, hash_="#clubs&c=as-biot-volley&t=biot-seniors-f")
    assert calls(page, "public_address")[0]["args"] == {"p_club": "as-biot-volley", "p_team": "biot-seniors-f"}
    assert calls(page, "club_public_page")[0]["args"] == {"p_club": BIOT}
    assert "Biot Seniors F" in screen(page).inner_text()
    assert page.evaluate("location.hash") == "#clubs&c=as-biot-volley&t=biot-seniors-f"
    assert errors == []


def test_an_older_address_with_the_id_still_opens_and_shows_the_stable_one(browser):
    page, errors = open_directory(browser, hash_="#clubs&c=" + BIOT)
    assert calls(page, "public_address") == []
    assert calls(page, "club_public_page")[0]["args"] == {"p_club": BIOT}
    assert page.evaluate("location.hash") == "#clubs&c=as-biot-volley"
    assert errors == []


def test_an_unknown_address_shows_the_directory_with_a_message(browser):
    page, errors = open_directory(browser, hash_="#clubs&c=club-disparu")
    assert calls(page, "club_public_page") == []
    assert screen(page).locator(".clubs-club").count() == 3
    assert "plus dans l’annuaire" in screen(page).inner_text()
    assert errors == []


def test_a_guest_who_follows_gets_the_sign_in_sheet_and_the_request_waits(browser):
    page, errors = open_directory(browser, hash_="#clubs&c=" + BIOT)
    page.wait_for_timeout(300)
    screen(page).locator('[data-clubs-follow="t-u15"]').click()
    sheet = page.locator("#notifySheet")
    assert sheet.is_visible() and "Biot U15" in sheet.inner_text()
    page.fill("#notifyEmail", "camille@exemple.fr")
    page.check("#notifyAge")
    sheet.locator("[data-notify=link]").click()
    page.wait_for_timeout(200)
    assert page.evaluate("window.__otp")[0]["options"]["emailRedirectTo"].endswith("/spectator.html")
    pending = json.loads(page.evaluate("localStorage.getItem('volleySpectator.notifyPending.v1')"))
    assert pending["teamId"] == "t-u15" and pending["hash"] == "#clubs&c=as-biot-volley"
    assert calls(page, "follow_public_team") == []
    assert errors == []


def test_back_from_the_e_mail_link_the_public_team_is_followed(browser):
    pending = json.dumps({"at": 9_999_999_999_999, "hash": "#clubs&c=" + BIOT, "token": "clubs", "teamId": "t-u15",
                          "matchId": None})
    page, errors = open_directory(browser, hash_="?code=abc", session=True,
                                  storage={"volleySpectator.notifyPending.v1": pending})
    page.wait_for_timeout(600)
    assert calls(page, "follow_public_team")[0]["args"] == {"p_team": "t-u15"}
    assert screen(page).is_visible(), "back on the directory"
    assert page.locator('[data-clubs-follow="t-u15"]').inner_text() == "🔔 SUIVIE ✓"
    assert errors == []


def test_signed_in_follow_is_one_tap(browser):
    page, errors = open_directory(browser, hash_="#clubs&c=" + BIOT, session=True)
    page.wait_for_timeout(300)
    assert calls(page, "club_public_page")[-1]["account"] is True, "asked with the account: what is followed"
    assert "CONNECTÉ" in screen(page).inner_text()
    screen(page).locator('[data-clubs-follow="t-u15"]').click()
    page.wait_for_timeout(400)
    assert calls(page, "follow_public_team")[0]["args"] == {"p_team": "t-u15"}
    assert screen(page).locator('[data-clubs-follow="t-u15"]').inner_text() == "🔔 SUIVIE ✓"
    assert errors == []


def test_a_public_match_link_opens_without_the_directory(browser):
    page, errors = open_directory(browser, hash_="#public=" + MATCH)
    page.wait_for_timeout(300)
    assert page.locator("#spectatorApp").is_visible()
    assert calls(page, "public_match")[0]["args"]["p_match_id"] == MATCH
    assert page.locator("#clubsScreen").count() == 0
    assert errors == []


def test_without_a_server_on_the_device_the_directory_says_so(browser):
    page, errors = open_directory(browser, configured=False)
    assert "pas disponible sur cet appareil" in screen(page).inner_text()
    assert errors == []


def test_the_directory_fits_an_iphone_13(browser):
    page, errors = open_directory(browser)
    assert page.evaluate("document.documentElement.scrollWidth <= 390")
    screen(page).locator('[data-clubs-club="%s"]' % BIOT).click()
    page.wait_for_timeout(400)
    assert page.evaluate("document.documentElement.scrollWidth <= 390")
    follow = screen(page).locator('[data-clubs-follow="t-u15"]').bounding_box()
    assert follow["height"] >= 40
    assert errors == []


# P3, mock-up C (UI-SPECTATOR-20): share the club page or one of its teams.
SHARE_STUBS = """
window.__copied = []; window.__shared = []; window.__printed = 0;
Object.defineProperty(navigator, 'clipboard', { value: { writeText: function (s) { window.__copied.push(s); return Promise.resolve(); } }, configurable: true });
navigator.share = function (o) { window.__shared.push(o); return Promise.resolve(); };
window.print = function () { window.__printed++; };
"""


def open_club_page(browser, viewport=IPHONE_13):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    page.add_init_script(SHARE_STUBS)
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + "#clubs&c=as-biot-volley")
    page.wait_for_timeout(900)
    return page, errors


def test_share_the_club_shows_the_qr_code_and_the_stable_address(browser):
    page, errors = open_club_page(browser)
    screen(page).locator("[data-clubs-share]").click()
    sheet = page.locator("#pageShareDialog")
    assert sheet.is_visible()
    assert "Partager le club" in sheet.inner_text() and "AS Biot Volley · Biot" in sheet.inner_text()
    url = sheet.locator("svg.kit-qr").get_attribute("data-kit-url")
    assert url.endswith("spectator.html#clubs&c=as-biot-volley")
    assert sheet.locator("[data-page-share-addr]").inner_text().endswith("spectator.html#clubs&c=as-biot-volley")
    sheet.locator("[data-page-share-copy]").click()
    page.wait_for_timeout(100)
    assert page.evaluate("window.__copied") == [url]
    assert sheet.locator(".page-share-msg").inner_text() == "Lien copié."
    sheet.locator("[data-page-share-system]").click()
    page.wait_for_timeout(100)
    assert page.evaluate("window.__shared")[0]["url"] == url
    sheet.locator("[data-page-share-poster]").click()
    assert page.evaluate("window.__printed") == 1
    poster = page.locator("#kitPrint").inner_text()
    assert "AS BIOT VOLLEY" in poster and "Regarde les matchs en direct, sans compte" in poster
    sheet.locator("[data-page-share-close]").click()
    assert not sheet.is_visible()
    assert errors == []


def test_share_a_team_gives_the_address_of_the_team(browser):
    page, errors = open_club_page(browser)
    assert screen(page).locator("[data-clubs-share-team]").count() == 2
    screen(page).locator('[data-clubs-share-team="t-sen"]').click()
    sheet = page.locator("#pageShareDialog")
    assert "Partager l’équipe" in sheet.inner_text() and "Biot Seniors F · AS Biot Volley" in sheet.inner_text()
    assert sheet.locator("svg.kit-qr").get_attribute("data-kit-url").endswith(
        "#clubs&c=as-biot-volley&t=biot-seniors-f")
    assert errors == []


def test_the_share_buttons_and_sheet_fit_an_iphone_13(browser):
    page, errors = open_club_page(browser)
    width = page.evaluate("document.documentElement.scrollWidth")
    assert width <= 390
    head = screen(page).locator(".clubs-head").bounding_box()
    assert head["height"] < 90, "the head stays on one line"
    for box in (screen(page).locator("[data-clubs-share]").bounding_box(),
                screen(page).locator('[data-clubs-share-team="t-sen"]').bounding_box()):
        assert box["height"] >= 44 and box["width"] >= 44
    screen(page).locator("[data-clubs-share]").click()
    sheet = page.locator("#pageShareDialog").bounding_box()
    assert sheet["x"] >= 0 and sheet["x"] + sheet["width"] <= 390 and sheet["y"] + sheet["height"] <= 844
    assert errors == []


# P4, variant C (UI-SPECTATOR-21): the club page v2, the hall and the tabs.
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


def open_v2(browser, viewport=IPHONE_13):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    page.add_init_script("window.__page = %s;" % json.dumps(v2_page()))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + "#clubs&c=as-biot-volley")
    page.wait_for_timeout(900)
    return page, errors


def test_the_club_page_v2_shows_the_hall_with_the_next_match_and_the_logo(browser):
    page, errors = open_v2(browser)
    hall = screen(page).locator(".cp-hall")
    text = hall.inner_text()
    assert "PROCHAIN MATCH" in text and "Biot Seniors F" in text and "Les Mouettes" in text
    assert "À domicile · Salle Océane" in text and "dans 3 j" in text
    assert "Annulé VB" not in text, "the next match skips a cancelled one"
    assert screen(page).locator(".cp-board").is_hidden(), "no scoreboard on a phone"
    assert "2 équipes publiques" in screen(page).locator(".cp-id").inner_text()
    assert calls(page, "download")[0]["args"] == {"bucket": "club-media", "path": BIOT + "/logo.png"}
    assert screen(page).locator("[data-cp-logo] img").count() == 1
    assert "Prochain :" in screen(page).locator(".clubs-team").nth(1).inner_text()
    assert errors == []


def test_the_tabs_show_the_matches_to_come_and_the_results(browser):
    page, errors = open_v2(browser)
    screen(page).locator('[data-clubs-tab="up"]').click()
    rows = screen(page).locator("[data-cp-planned]")
    assert rows.count() == 3
    assert "ANNULÉ" in rows.nth(0).inner_text() and "REPORTÉ" in rows.nth(2).inner_text()
    assert "À l’extérieur · Gymnase du Port" in rows.nth(2).inner_text()
    screen(page).locator('[data-clubs-tab="res"]').click()
    res = screen(page).locator("[data-cp-result]")
    assert "GAGNÉ 3–1" in res.nth(0).inner_text() and "🏅 MVP #9 Lina" in res.nth(0).inner_text()
    assert "25-18 · 21-25" in res.nth(0).inner_text()
    assert "PERDU 1–3" in res.nth(1).inner_text() and "Pas de MVP attribué" in res.nth(1).inner_text()
    screen(page).locator('[data-clubs-tab="teams"]').click()
    assert screen(page).locator(".clubs-team").count() == 2
    assert errors == []


def test_the_club_page_v2_fits_an_iphone_13_and_shows_the_scoreboard_on_an_ipad(browser):
    page, errors = open_v2(browser)
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    for sel in ('[data-clubs-tab="up"]', "[data-clubs-share]", "[data-clubs-back]"):
        box = screen(page).locator(sel).bounding_box()
        assert box["height"] >= 44
    page.close()
    page, errors = open_v2(browser, {"width": 1024, "height": 768})
    assert screen(page).locator(".cp-board").is_visible()
    assert "J-3" in screen(page).locator(".cp-board").inner_text()
    assert errors == []


# P5 (UI-SPECTATOR-22): the team page with the gym wall of P8 and the calendar.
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


def open_team(browser, viewport=IPHONE_13, hash_="#clubs&c=as-biot-volley&t=biot-seniors-f"):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    page.add_init_script("window.__page = %s; window.__results = %s;" % (json.dumps(v2_page()), json.dumps(team_results())))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + hash_)
    page.wait_for_timeout(900)
    return page, errors


def test_the_team_page_shows_the_wall_with_the_next_match_and_the_mvp_cards(browser):
    page, errors = open_team(browser)
    assert calls(page, "team_public_results")[0]["args"] == {"p_team": "t-sen"}
    head = screen(page).locator(".tp-head").inner_text()
    assert "Biot Seniors F" in head and "AS Biot Volley · Régionale 2" in head and "SUIVIE ✓" in head
    poster = screen(page).locator(".tp-poster").inner_text()
    assert "PROCHAIN MATCH" in poster and "À DOMICILE" in poster and "LES MOUETTES" in poster
    assert "Salle Océane · Régionale 2" in poster and "dans 3 j" in poster and "VENEZ NOMBREUX" in poster
    cards = screen(page).locator("[data-tp-mvp]")
    assert cards.count() == 2, "the last two MVP: a player and the whole team, never « no MVP »"
    assert "#9 LINA" in cards.nth(0).inner_text() and "TOUTE L’ÉQUIPE" in cards.nth(1).inner_text()
    assert "3 – 0 vs Les Mouettes" in cards.nth(0).inner_text()
    assert screen(page).locator(".tp-board").is_hidden() and "glisse pour voir les MVP" in screen(page).inner_text()
    assert page.evaluate("document.documentElement.scrollWidth") <= 390, "the posters slide inside the wall"
    assert errors == []


def test_the_team_calendar_shows_what_comes_then_the_results_with_the_mvp(browser):
    page, errors = open_team(browser)
    screen(page).locator('[data-clubs-tab="cal"]').click()
    planned = screen(page).locator("[data-cp-planned]")
    assert planned.count() == 2, "only the matches of this team"
    assert "ANNULÉ" in planned.nth(0).inner_text() and "Les Mouettes" in planned.nth(1).inner_text()
    res = screen(page).locator("[data-cp-result]")
    assert res.count() == 4
    assert "GAGNÉ 3–0" in res.nth(0).inner_text() and "🏅 MVP #9 Lina" in res.nth(0).inner_text()
    assert "🏅 MVP Toute l’équipe" in res.nth(1).inner_text()
    assert "PERDU 1–3" in res.nth(2).inner_text() and "Pas de MVP attribué" in res.nth(2).inner_text()
    assert "MVP" not in res.nth(3).inner_text(), "not decided: nothing"
    screen(page).locator('[data-clubs-tab="wall"]').click()
    assert screen(page).locator(".tp-wall").count() == 1
    assert errors == []


def test_a_team_opens_from_the_club_page_and_back_returns_to_it(browser):
    page, errors = open_v2(browser)
    screen(page).locator('[data-clubs-team="t-sen"]').click()
    page.wait_for_timeout(300)
    assert screen(page).locator(".tp-wall").count() == 1
    assert page.evaluate("location.hash") == "#clubs&c=as-biot-volley&t=biot-seniors-f"
    screen(page).locator("[data-clubs-up]").click()
    assert screen(page).locator(".cp-hall").count() == 1
    assert page.evaluate("location.hash") == "#clubs&c=as-biot-volley"
    assert errors == []


def test_a_live_team_shows_watch_on_the_poster(browser):
    page, errors = open_team(browser, hash_="#clubs&c=as-biot-volley&t=biot-u15")
    poster = screen(page).locator(".tp-poster")
    assert "EN DIRECT" in poster.inner_text() and "NICE" in poster.inner_text() and "12 : 9" in poster.inner_text()
    poster.locator("[data-clubs-match]").click()
    page.wait_for_timeout(500)
    assert screen(page).is_hidden()
    assert errors == []


def test_the_team_wall_on_an_ipad_shows_the_scoreboard_and_fits(browser):
    page, errors = open_team(browser, {"width": 1024, "height": 768})
    board = screen(page).locator(".tp-board")
    assert board.is_visible() and "J-3" in board.inner_text() and "LES MOUETTES" in board.inner_text()
    assert page.evaluate("document.documentElement.scrollWidth") <= 1024
    for sel in ('[data-clubs-tab="cal"]', "[data-clubs-up]", "[data-clubs-follow]"):
        assert screen(page).locator(sel).bounding_box()["height"] >= 44
    assert errors == []


# P7 (UI-SPECTATOR-23): « 🔔 SUIVRE LE CLUB » follows the whole club, as a team: the guest signs in first.
def test_a_guest_who_follows_the_club_gets_the_sign_in_sheet_and_the_request_waits(browser):
    page, errors = open_directory(browser, hash_="#clubs&c=" + BIOT)
    page.wait_for_timeout(300)
    button = screen(page).locator("[data-clubs-follow-club]")
    assert button.inner_text() == "🔔 SUIVRE LE CLUB" and button.bounding_box()["height"] >= 44
    button.click()
    sheet = page.locator("#notifySheet")
    assert sheet.is_visible() and "AS Biot Volley" in sheet.inner_text()
    page.fill("#notifyEmail", "camille@exemple.fr")
    page.check("#notifyAge")
    sheet.locator("[data-notify=link]").click()
    page.wait_for_timeout(200)
    pending = json.loads(page.evaluate("localStorage.getItem('volleySpectator.notifyPending.v1')"))
    assert pending["clubId"] == BIOT and pending["teamId"] is None
    assert calls(page, "follow_public_club") == []
    assert errors == []


def test_back_from_the_e_mail_link_the_club_is_followed(browser):
    pending = json.dumps({"at": 9_999_999_999_999, "hash": "#clubs&c=" + BIOT, "token": "clubs", "teamId": None,
                          "clubId": BIOT, "matchId": None})
    page, errors = open_directory(browser, hash_="?code=abc", session=True,
                                  storage={"volleySpectator.notifyPending.v1": pending})
    page.wait_for_timeout(600)
    assert calls(page, "follow_public_club")[0]["args"] == {"p_club": BIOT}
    assert calls(page, "follow_public_team") == []
    assert errors == []


def test_signed_in_follow_the_club_is_one_tap_and_marks_every_team(browser):
    page, errors = open_directory(browser, hash_="#clubs&c=" + BIOT, session=True)
    page.wait_for_timeout(300)
    assert calls(page, "club_followed")[0]["args"] == {"p_club": BIOT}
    screen(page).locator("[data-clubs-follow-club]").click()
    page.wait_for_timeout(400)
    assert calls(page, "follow_public_club")[0]["args"] == {"p_club": BIOT}
    assert screen(page).locator("[data-clubs-follow-club]").inner_text() == "🔔 CLUB SUIVI ✓"
    assert screen(page).locator('[data-clubs-follow="t-u15"]').inner_text() == "🔔 SUIVIE ✓"
    screen(page).locator("[data-clubs-back]").click()
    screen(page).locator('[data-clubs-club="%s"]' % BIOT).click()
    page.wait_for_timeout(500)
    assert screen(page).locator("[data-clubs-follow-club]").inner_text() == "🔔 CLUB SUIVI ✓", "read back signed in"
    assert errors == []

