"""Spectator View opened by the link of a club, without an account (slice A3c): list of live matches, one match, back."""
import json

from spectator_support import SPECTATOR_URI
from spectator_support import LIVE_MATCH as MATCH
from spectator_support import live_point as point

TEST_ROLE = None
TOKEN = "b2" * 24
LINK = SPECTATOR_URI + "#club=" + TOKEN + "&p=ihnbrgiidyrejisvcysj&k=sb_publishable_test"

SERVER = """
window.__live = []; window.__rows = {}; window.__mode = 'ok'; window.__calls = [];
(function () {
  var client = { rpc: function (name, args) {
    window.__calls.push({ name: name, args: args });
    if (window.__mode === 'down') return Promise.reject(new TypeError('Failed to fetch'));
    if (window.__mode === 'gone') return Promise.resolve({ error: { message: 'NOT_FOUND' } });
    if (name === 'shared_club_live') return Promise.resolve({ data: { matches: window.__live } });
    if (name === 'shared_club_match') {
      if (window.__matchGone) return Promise.resolve({ error: { message: 'NOT_FOUND' } });
      var rows = window.__rows[args.p_match_id] || [];
      return Promise.resolve({ data: { matchId: args.p_match_id, events: rows.filter(function (r) { return r.server_sequence > args.p_after; }) } });
    }
    return Promise.resolve({ error: { message: 'UNKNOWN' } });
  } };
  var stub = { createClient: function () { return client; } };
  Object.defineProperty(window, 'supabase', { get: function () { return stub; }, set: function () {}, configurable: true });
})();
"""

LIVE = [
    {"matchId": "m-nice", "title": "Antibes U18_vs_Nice_2026-12-12", "lastSequence": 5, "score": {"set": 2, "a": 14, "b": 11}},
    {"matchId": "m-cannes", "title": "Antibes U15_vs_Cannes_2026-12-12", "lastSequence": 2, "score": None},
]


def rows_for(count):
    out = [{"server_sequence": 1, "event_type": "MATCH_CREATED", "payload": {"match": MATCH}}]
    for i in range(count):
        out.append(point(i + 2, i + 1, 0))
    return out


def open_club(browser, live=LIVE, rows=None, mode="ok", link=LINK, clock=False):
    """clock=True: the page runs on Playwright's simulated clock (the tests of the 5-second refresh move time on with
    page.clock.run_for instead of waiting for it)."""
    page = browser.new_page(viewport={"width": 390, "height": 844})
    if clock:
        page.clock.install()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    page.add_init_script("window.__live = %s; window.__rows = %s; window.__mode = %s;" % (
        json.dumps(live), json.dumps(rows or {"m-nice": rows_for(2)}), json.dumps(mode)))
    page.goto(link)
    if clock:
        page.clock.run_for(1200)
    page.wait_for_timeout(1200 if not clock else 100)
    return page, errors


def test_the_club_link_lists_the_live_matches_with_their_score(browser):
    page, errors = open_club(browser)
    assert page.locator("#clubScreen").is_visible()
    assert page.locator("#spectatorApp").is_hidden()
    cards = page.locator("[data-club-match]")
    assert cards.count() == 2
    text = page.locator("#clubMatches").inner_text()
    assert "Antibes U18" in text and "Nice" in text and "Set 2 · 14 – 11" in text and "14 : 11" in text
    assert "Match commencé" in text, "a match with no point yet"
    assert "EN DIRECT" in page.locator("#clubState").inner_text()
    assert page.evaluate("window.__calls[0].name") == "shared_club_live"
    assert errors == []


def test_the_list_follows_new_and_ended_matches_by_itself(browser):
    page, errors = open_club(browser, live=[], clock=True)
    assert page.locator("#clubEmpty").is_visible()
    page.evaluate("window.__live = %s" % json.dumps(LIVE[:1]))
    page.clock.run_for(5600)
    assert page.locator("[data-club-match]").count() == 1
    assert page.locator("#clubEmpty").is_hidden()
    page.evaluate("window.__live = []")
    page.clock.run_for(5600)
    assert page.locator("[data-club-match]").count() == 0
    assert errors == []


def test_opening_a_match_shows_it_live_and_back_returns_to_the_list(browser):
    page, errors = open_club(browser)
    page.locator('[data-club-match="m-nice"]').click()
    page.wait_for_timeout(1500)
    assert page.locator("#clubScreen").is_hidden()
    assert page.locator("#spectatorApp").is_visible()
    assert "EN DIRECT" in page.locator("#shareState").inner_text()
    assert page.evaluate("VolleySpectator.getModel().rallies.length") == 2
    call = [c for c in page.evaluate("window.__calls") if c["name"] == "shared_club_match"][0]
    assert call["args"]["p_match_id"] == "m-nice" and call["args"]["p_token"] == TOKEN
    page.locator("#clubBack").click()
    page.wait_for_timeout(800)
    assert page.locator("#clubScreen").is_visible() and page.locator("#spectatorApp").is_hidden()
    assert page.locator("#clubBack").count() == 0
    assert page.locator("[data-club-match]").count() == 2
    assert errors == []


def test_a_match_that_is_over_keeps_its_last_score_and_says_so(browser):
    page, errors = open_club(browser)
    page.locator('[data-club-match="m-nice"]').click()
    page.wait_for_timeout(1500)
    page.evaluate("window.__matchGone = true")
    page.wait_for_timeout(2500)
    assert "TERMINÉ" in page.locator("#shareState").inner_text()
    assert page.locator("#fatal").is_hidden(), "the club link is still good: no « lien plus valable »"
    assert page.evaluate("VolleySpectator.getModel().rallies.length") == 2
    assert errors == []


def test_a_revoked_club_link_shows_the_invalid_link_message(browser):
    page, errors = open_club(browser, mode="gone")
    assert page.locator("#fatal").is_visible()
    assert "plus valable" in page.locator("#fatalText").inner_text()
    assert errors == []


def test_losing_the_network_says_reconnecting_and_keeps_the_list(browser):
    page, errors = open_club(browser, clock=True)
    page.evaluate("window.__mode = 'down'")
    page.clock.run_for(5600)
    assert "RECONNEXION" in page.locator("#clubState").inner_text()
    assert page.locator("[data-club-match]").count() == 2
    page.evaluate("window.__mode = 'ok'")
    page.clock.run_for(5600)
    assert "EN DIRECT" in page.locator("#clubState").inner_text()
    assert errors == []


def test_the_club_list_fits_a_phone(browser):
    page, errors = open_club(browser)
    assert page.evaluate("document.documentElement.scrollWidth") <= 391
    box = page.locator("[data-club-match]").first.bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 391
    assert errors == []
