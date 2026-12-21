"""Spectator View opened by a share link, without an account (slice A3b): live read, states, invalid link."""
import json

from spectator_support import SPECTATOR_URI

# The link must be opened once, as a viewer does: no role is written and no reload is done by the test fixture.
TEST_ROLE = None

TOKEN = "a1" * 24
LINK = SPECTATOR_URI + "#share=" + TOKEN + "&p=ihnbrgiidyrejisvcysj&k=sb_publishable_test"

# A fake server: shared_match() answers from window.__rows; window.__mode: ok | down | gone.
SERVER = """
window.__rows = []; window.__mode = 'ok'; window.__calls = [];
(function () {
  var client = { rpc: function (name, args) {
    window.__calls.push({ name: name, args: args });
    if (window.__mode === 'down') return Promise.reject(new TypeError('Failed to fetch'));
    if (window.__mode === 'gone') return Promise.resolve({ error: { message: 'NOT_FOUND' } });
    return Promise.resolve({ data: { matchId: 'm1', lastSequence: window.__rows.length,
      events: window.__rows.filter(function (r) { return r.server_sequence > args.p_after; }) } });
  } };
  window.__clientOptions = null;
  var stub = { createClient: function (url, key, options) { window.__clientOptions = { url: url, key: key, options: options }; return client; } };
  Object.defineProperty(window, 'supabase', { get: function () { return stub; }, set: function () {}, configurable: true });
})();
"""

MATCH = {
    "id": "m1", "name": "Live", "status": "in_progress", "detailLevel": "advanced", "currentSet": 1,
    "team": {"name": "HOME", "roster": [{"number": 12, "name": "Sam", "position": "oh", "focus": True}]},
    "opponent": {"name": "AWAY"}, "firstRally": {"antibesState": "reception"},
}


def point(n, a, b):
    return {"server_sequence": n, "event_type": "ACTION_RECORDED", "payload": {
        "eventId": "e%d" % n, "id": n, "set": 1, "player": 12, "action": "attack", "result": "point",
        "winningTeam": "team1", "scoreA": a, "scoreB": b}}


def rows(count):
    out = [{"server_sequence": 1, "event_type": "MATCH_CREATED", "payload": {"match": MATCH}}]
    for i in range(count):
        out.append(point(i + 2, i + 1, 0))
    return out


def open_link(browser, initial=None, link=LINK, mode="ok", storage=None, clock=False):
    """clock=True: the page runs on Playwright's simulated clock (the tests of the timed reads move time on with
    page.clock.run_for instead of waiting for it)."""
    page = browser.new_page(viewport={"width": 390, "height": 844})
    if clock:
        page.clock.install()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    # A new page has its own storage: the copy of an earlier visit is put in place before the first load.
    page.add_init_script("window.__rows = %s; window.__mode = %s;" % (json.dumps(initial or []), json.dumps(mode)))
    for key, value in (storage or {}).items():
        page.add_init_script("localStorage.setItem(%s, %s);" % (json.dumps(key), json.dumps(value)))
    page.goto(link)
    if clock:
        page.clock.run_for(1500)
    page.wait_for_timeout(1500 if not clock else 100)
    return page, errors


def state(page):
    return page.locator("#shareState").inner_text()


def test_a_link_shows_the_match_live_without_an_account_and_follows_new_points(browser):
    page, errors = open_link(browser, rows(2))
    assert "EN DIRECT" in state(page)
    assert page.evaluate("VolleySpectator.getModel().rallies.length") == 2
    assert page.evaluate("window.__clientOptions.url") == "https://ihnbrgiidyrejisvcysj.supabase.co"
    assert page.evaluate("window.__clientOptions.options.auth.persistSession") is False
    page.evaluate("window.__rows = window.__rows.concat([%s])" % json.dumps(point(4, 3, 0)))
    page.wait_for_timeout(1600)
    assert page.evaluate("VolleySpectator.getModel().rallies.length") == 3
    # Reads only: the match, and whether its team can be followed (« ÊTRE PRÉVENU », js/spectator-notify.js).
    assert {c["name"] for c in page.evaluate("window.__calls")} <= {"shared_match", "share_notify_target"}
    assert errors == []


def test_the_followed_match_is_not_stored_as_the_device_archive(browser):
    page, errors = open_link(browser, rows(1))
    assert page.evaluate("localStorage.getItem('volleySpectator.archive.v1')") is None
    assert errors == []


def test_losing_the_network_says_reconnecting_then_live_again(browser):
    page, errors = open_link(browser, rows(1), clock=True)
    page.evaluate("window.__mode = 'down'")
    page.clock.run_for(2500)
    assert "RECONNEXION" in state(page)
    assert page.locator("#shareBanner").is_visible()
    assert page.evaluate("VolleySpectator.getModel().rallies.length") == 1, "the last score stays on screen"
    page.evaluate("window.__mode = 'ok'")
    page.clock.run_for(6000)
    assert "EN DIRECT" in state(page)
    assert page.locator("#shareBanner").count() == 0
    assert errors == []


def test_a_revoked_or_expired_link_shows_a_clear_message_and_stops(browser):
    page, errors = open_link(browser, rows(1), mode="gone", clock=True)
    assert page.locator("#fatal").is_visible()
    assert "plus valable" in page.locator("#fatalText").inner_text()
    n = len(page.evaluate("window.__calls"))
    page.clock.run_for(30000)  # half a minute of simulated time: longer than the 2.5 s waited before, at no cost
    assert len(page.evaluate("window.__calls")) == n, "no more reads once the link is invalid"
    assert errors == []


def test_the_end_of_the_match_stops_the_reads_and_keeps_the_final_score(browser):
    data = rows(2) + [{"server_sequence": 4, "event_type": "MATCH_ENDED", "payload": {}}]
    page, errors = open_link(browser, data, clock=True)
    assert "TERMINÉ" in state(page)
    n = len(page.evaluate("window.__calls"))
    page.clock.run_for(30000)  # half a minute of simulated time: longer than the 2.5 s waited before, at no cost
    assert len(page.evaluate("window.__calls")) == n
    assert page.evaluate("VolleySpectator.getModel().rallies.length") == 2
    assert errors == []


def test_offline_at_opening_shows_the_copy_kept_on_the_device(browser):
    page, errors = open_link(browser, rows(2))
    copy = page.evaluate("localStorage.getItem('volleyLive.shareCopy.v1')")
    assert copy
    page.close()
    page, errors = open_link(browser, [], mode="down", storage={"volleyLive.shareCopy.v1": copy})
    assert "COPIE HORS LIGNE" in state(page)
    assert page.evaluate("VolleySpectator.getModel().rallies.length") == 2
    assert errors == []


def test_a_malformed_link_does_not_start_the_follow_mode(browser):
    page, errors = open_link(browser, rows(1), link=SPECTATOR_URI + "#share=not-a-token&p=ihnbrgiidyrejisvcysj&k=sb_publishable_test")
    assert page.locator("#shareState").count() == 0
    assert page.evaluate("window.__calls.length") == 0
    assert errors == []


def test_a_lone_percent_in_the_link_is_ignored_and_the_match_still_opens(browser):
    # decodeURIComponent throws on « %E0% »: the bad value is left out, the share module still starts (audit 2026-12-19).
    page, errors = open_link(browser, rows(1), link=LINK + "&x=%E0%")
    assert page.evaluate("typeof window.VolleySpectatorShare") == "object"
    assert "EN DIRECT" in state(page)
    assert errors == []


def test_a_link_to_another_server_reads_nothing(browser):
    # Only the project of the build is accepted from a link (audit D1).
    page, errors = open_link(browser, rows(1), link=LINK.replace("ihnbrgiidyrejisvcysj", "attackerproject1"))
    assert page.evaluate("window.__clientOptions") is None
    assert page.evaluate("window.__calls.length") == 0
    assert errors == []


def test_the_state_pill_fits_a_phone(browser):
    page, errors = open_link(browser, rows(1))
    box = page.locator("#shareState").bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 390 + 1
    assert page.evaluate("document.documentElement.scrollWidth") <= 391
    assert errors == []
