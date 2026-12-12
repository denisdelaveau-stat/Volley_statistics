"""Supporters (slice D1): landing page of a subscription link, « Mes équipes », live matches of the ticked teams."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "home"))
from test_account import STUB  # noqa: E402
from helpers import APP_URI  # noqa: E402

TOKEN = "d4" * 24
LINK = "#subscribe=" + TOKEN + "&p=xprojectref12&k=sb_publishable_test"

SERVER = """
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
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(STUB)
    if signed_in:
        page.add_init_script("window.__session = { user: { id: 'u1', email: 'fan@exemple.com' } };")
    page.add_init_script(SERVER)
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


def calls(page, name):
    return page.evaluate("window.__calls.filter(c => c.name === %r)" % name)


def test_the_link_shows_the_club_then_signing_in_subscribes_and_shows_the_teams(browser):
    page, errors = open_app(browser, link=LINK)
    dialog = page.locator("#supporterDialog")
    assert dialog.is_visible()
    assert "Antibes Volley" in dialog.inner_text()
    assert calls(page, "subscription_club")[0]["args"]["p_token"] == TOKEN
    assert "subscribe" not in page.evaluate("location.hash"), "the token leaves the address bar"
    page.fill("#supEmail", "fan@exemple.com")
    page.fill("#supPassword", "secret-pass")
    page.locator("[data-sup-in]").click()
    page.wait_for_timeout(800)
    assert calls(page, "accept_subscription")[0]["args"]["p_token"] == TOKEN
    text = dialog.inner_text()
    assert "Antibes U18" in text and "Antibes U15" in text
    assert page.locator("[data-sup-team]").count() == 2
    assert page.locator('[data-sup-team="t-u15"]').is_checked()
    page.locator('[data-sup-team="t-u18"]').click()
    page.wait_for_timeout(400)
    assert calls(page, "follow_team")[-1]["args"] == {"p_team": "t-u18", "p_follow": True}
    assert errors == []


def test_a_device_with_no_configuration_takes_the_project_and_key_of_the_link(browser):
    page, errors = open_app(browser, configured=False, link=LINK)
    stored = page.evaluate("JSON.parse(localStorage.getItem('volleyLive.syncConfig.v1'))")
    assert stored["url"] == "https://xprojectref12.supabase.co" and stored["key"] == "sb_publishable_test"
    assert page.locator("#supporterDialog").is_visible()
    assert errors == []


def test_a_revoked_link_says_so(browser):
    page, errors = open_app(browser, link=LINK, invalid=True)
    assert "plus valable" in page.locator("#supporterDialog").inner_text()
    assert errors == []


def test_signed_in_the_link_subscribes_at_once(browser):
    page, errors = open_app(browser, signed_in=True, link=LINK)
    assert calls(page, "accept_subscription")
    assert "Antibes U18" in page.locator("#supporterDialog").inner_text()
    assert errors == []


def test_the_library_lists_the_live_matches_of_the_ticked_teams(browser):
    page, errors = open_app(browser, signed_in=True)
    page.evaluate("window.VolleyMatchHub.openLibrary('library', 'home')")
    page.wait_for_timeout(600)
    box = page.locator("#libraryLiveTeams")
    assert box.is_visible()
    assert "Nice" in box.inner_text() and "9 : 7" in box.inner_text()
    assert page.locator("#libraryMyTeams").is_visible()
    page.locator("[data-sup-match]").click()
    page.wait_for_timeout(300)
    assert "spectator.html" in page.url
    assert "5b1f0a52-3c1d-4e0b-9a37-2f6d8c1e7a90" in page.evaluate("sessionStorage.getItem('volleyLive.shareToken.v1')")


def test_no_section_for_an_account_that_never_subscribed(browser):
    page, errors = open_app(browser, signed_in=True, subs=False)
    page.evaluate("window.VolleyMatchHub.openLibrary('library', 'home')")
    page.wait_for_timeout(600)
    assert page.locator("#libraryLiveTeams").is_hidden()
    assert page.locator("#libraryMyTeams").is_hidden()
    assert errors == []


def test_leaving_a_club_asks_then_removes_the_section(browser):
    page, errors = open_app(browser, signed_in=True)
    page.evaluate("window.VolleyMatchHub.openLibrary('library', 'home')")
    page.wait_for_timeout(500)
    page.locator("#libraryMyTeams").click()
    page.wait_for_timeout(400)
    page.locator("[data-sup-leave]").click()
    assert not calls(page, "leave_club")
    page.locator("[data-sup-leave-no]").click()
    page.locator("[data-sup-leave]").click()
    page.locator("[data-sup-leave-yes]").click()
    page.wait_for_timeout(600)
    assert calls(page, "leave_club")[0]["args"] == {"p_club": "club-1"}
    page.keyboard.press("Escape")
    assert page.locator("#libraryLiveTeams").is_hidden()
    assert errors == []
