"""Supporters (slice D1): landing page of a subscription link, « Mes équipes », live matches of the ticked teams."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "home"))
from test_account import STUB  # noqa: E402
from helpers import APP_URI  # noqa: E402

TOKEN = "d4" * 24
LINK = "#subscribe=" + TOKEN + "&p=ihnbrgiidyrejisvcysj&k=sb_publishable_test"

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
    assert stored["url"] == "https://ihnbrgiidyrejisvcysj.supabase.co" and stored["key"] == "sb_publishable_test"
    assert page.locator("#supporterDialog").is_visible()
    assert errors == []


def test_a_lone_percent_in_the_link_does_not_stop_the_supporter_module(browser):
    page, errors = open_app(browser, link=LINK + "&x=%E0%")
    assert page.evaluate("window.VolleySupporter.hasLink") is True
    assert errors == []


def test_a_link_to_another_server_is_not_taken_as_the_configuration(browser):
    # Only the project of the build is accepted from a link (audit D1): a crafted link cannot point the device elsewhere.
    page, errors = open_app(browser, configured=False, link=LINK.replace("ihnbrgiidyrejisvcysj", "attackerproject1"))
    assert page.evaluate("localStorage.getItem('volleyLive.syncConfig.v1')") is None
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


# ---- start-of-match notification (slice D2): one switch per device ----
PUSH = """
window.__sub = null;
(function () {
  var reg = { pushManager: {
    getSubscription: function () { return Promise.resolve(window.__sub); },
    subscribe: function () {
      window.__sub = { endpoint: 'https://push.example/device-1-endpoint', toJSON: function () { return { endpoint: this.endpoint, keys: { p256dh: 'p256dh-key-of-device-1', auth: 'auth-key-1-xx' } }; },
        unsubscribe: function () { window.__sub = null; return Promise.resolve(true); } };
      return Promise.resolve(window.__sub);
    } } };
  Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg), register: function () { return Promise.resolve(reg); }, addEventListener: function () {} }, configurable: true });
  window.PushManager = function () {};
  window.Notification = { permission: 'default', requestPermission: function () { window.Notification.permission = window.__answer || 'granted'; return Promise.resolve(window.Notification.permission); } };
})();
"""


def open_teams(browser, extra="", ua=None):
    page = browser.new_page(viewport={"width": 390, "height": 844}, user_agent=ua) if ua else browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(STUB)
    page.add_init_script("window.__session = { user: { id: 'u1', email: 'fan@exemple.com' } };")
    page.add_init_script(SERVER)
    if extra:
        page.add_init_script(extra)
    page.goto(APP_URI)
    page.evaluate("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}))")
    page.reload()
    page.wait_for_timeout(500)
    if extra:
        page.evaluate("window.VolleyPushConfig.vapidPublicKey = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'")
    page.evaluate("window.VolleySupporter.openTeams('')")
    page.wait_for_timeout(600)
    return page, errors


def test_the_switch_turns_notifications_on_and_off_for_this_device(browser):
    page, errors = open_teams(browser, PUSH)
    switch = page.locator("[data-sup-push]")
    assert switch.get_attribute("aria-checked") == "false"
    # A switch, not a stretched white button (it was unstyled in this sheet): 44 × 26 px, dark track.
    box = switch.bounding_box()
    assert abs(box["width"] - 44) < 1 and abs(box["height"] - 26) < 1
    assert page.evaluate("getComputedStyle(document.querySelector('[data-sup-push]')).backgroundColor") == "rgb(39, 66, 95)"
    switch.click()
    page.wait_for_timeout(600)
    assert switch.get_attribute("aria-checked") == "true"
    saved = calls(page, "save_push_subscription")[0]["args"]
    assert saved == {"p_endpoint": "https://push.example/device-1-endpoint", "p_p256dh": "p256dh-key-of-device-1", "p_auth": "auth-key-1-xx"}
    switch.click()
    page.wait_for_timeout(600)
    assert switch.get_attribute("aria-checked") == "false"
    assert calls(page, "remove_push_subscription")[0]["args"] == {"p_endpoint": "https://push.example/device-1-endpoint"}
    assert errors == []


def test_a_refused_permission_says_so_and_saves_nothing(browser):
    page, errors = open_teams(browser, PUSH + "window.__answer = 'denied';")
    page.locator("[data-sup-push]").click()
    page.wait_for_timeout(600)
    assert "refus" in page.locator("#supporterDialog").inner_text()
    assert not calls(page, "save_push_subscription")
    assert errors == []


def test_without_the_public_key_the_switch_is_off_and_explained(browser):
    page, errors = open_teams(browser)
    assert page.locator("[data-sup-push]").is_disabled()
    assert "pas encore disponibles" in page.locator("#supporterDialog").inner_text()
    assert errors == []


def test_on_an_iphone_not_installed_the_dialog_asks_to_add_the_app_to_the_home_screen(browser):
    ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
    page, errors = open_teams(browser, PUSH, ua=ua)
    assert page.locator("[data-sup-push]").is_disabled()
    assert "écran d’accueil" in page.locator("#supporterDialog").inner_text()
    assert errors == []


def test_creating_a_supporter_account_needs_the_15_or_older_box(browser):
    page, errors = open_app(browser, link=LINK)
    dialog = page.locator("#supporterDialog")
    assert "J’ai 15 ans ou plus" in dialog.inner_text()
    assert dialog.locator("a[href='privacy.html']").count() == 1
    assert page.locator("[data-sup-up]").is_disabled()
    assert page.locator("[data-sup-in]").is_enabled(), "signing in to an existing account does not need the box"
    page.locator("#supAge").check()
    assert page.locator("[data-sup-up]").is_enabled()
    page.locator("#supAge").uncheck()
    assert page.locator("[data-sup-up]").is_disabled()
    assert errors == []
