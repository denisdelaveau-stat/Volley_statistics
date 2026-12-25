"""Spectator View: « 🔔 ÊTRE PRÉVENU » (js/spectator-notify.js, spectator onboarding S1 + S2, mock-ups 1A, 2, 3A, 4 of
2026-12-17). The server and the account are stand-ins: share_notify_target answers window.__target, notify_from_share is
recorded; the server checks themselves are in supabase/tests/database/011_notify_from_share.test.sql."""
import json

from helpers import calls
from spectator_support import SPECTATOR_URI
from spectator_support import LIVE_MATCH as MATCH
from spectator_support import SHARE_LINK as LINK
from spectator_support import SHARE_TOKEN as TOKEN
from spectator_support import live_point as point
from spectator_support import live_rows as rows

TEST_ROLE = None
IPHONE_13 = {"width": 390, "height": 844}
TEAM = {"teamId": "t1", "team": "HOME", "club": "US Horizon", "followed": False}

# One fake supabase: the anonymous client of the link and the account client (persistSession) share the answers.
SERVER = """
window.__rows = []; window.__calls = []; window.__target = null; window.__session = null; window.__otp = [];
(function () {
  var handler = null;
  function make(options) {
    var account = !!(options && options.auth && options.auth.persistSession);
    return {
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
        window.__calls.push({ name: name, args: args, account: account });
        if (name === 'share_notify_target') return Promise.resolve({ data: window.__target });
        if (name === 'notify_from_share') {
          if (window.__target) window.__target = Object.assign({}, window.__target, { followed: true });
          return Promise.resolve({ data: { teamId: 't1', team: 'HOME', club: 'US Horizon', followed: true } });
        }
        if (name === 'shared_match') return Promise.resolve({ data: { matchId: 'm1', lastSequence: window.__rows.length,
          events: window.__rows.filter(function (r) { return r.server_sequence > args.p_after; }) } });
        return Promise.resolve({ data: null });
      }
    };
  }
  var stub = { createClient: function (url, key, options) { return make(options); } };
  Object.defineProperty(window, 'supabase', { get: function () { return stub; }, set: function () {}, configurable: true });
})();
"""


def open_link(browser, target=TEAM, link=LINK, storage=None, session=False):
    page = browser.new_page(viewport=IPHONE_13)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    page.add_init_script("window.__rows = %s; window.__target = %s;" % (json.dumps(rows(2)), json.dumps(target)))
    if session:
        page.add_init_script("window.__session = { user: { id: 'u1', email: 'camille@exemple.fr' } };")
    for key, value in (storage or {}).items():
        page.add_init_script(
            "if (!sessionStorage.getItem('__seeded_' + %s)) { localStorage.setItem(%s, %s); sessionStorage.setItem('__seeded_' + %s, '1'); }"
            % (json.dumps(key), json.dumps(key), json.dumps(value), json.dumps(key)))
    page.goto(link)
    page.wait_for_timeout(1500)
    return page, errors



def test_no_button_when_the_club_did_not_make_the_team_followable(browser):
    page, errors = open_link(browser, target=None)
    assert calls(page, "share_notify_target")[0]["args"] == {"p_token": TOKEN, "p_match_id": None}
    assert page.locator("#notifyTeam").is_hidden()
    page.evaluate("VolleySpectatorNotify.prompt()")
    assert page.locator("#notifySheet").count() == 0
    assert errors == []


def test_a_guest_gets_a_link_by_e_mail_and_the_request_waits_on_the_device(browser):
    page, errors = open_link(browser)
    btn = page.locator(".spectator-livebar #notifyTeam")
    assert btn.is_visible() and btn.inner_text() == "🔔 ÊTRE PRÉVENU"
    assert btn.get_attribute("aria-label") == "Être prévenu des matchs de HOME"
    btn.click()
    sheet = page.locator("#notifySheet")
    assert sheet.is_visible()
    assert "Connectez-vous pour être prévenu des matchs de HOME" in sheet.inner_text()
    assert sheet.locator("a[href='privacy.html']").count() == 1
    go = sheet.locator("[data-notify=link]")
    assert go.is_disabled()
    page.fill("#notifyEmail", "camille@exemple.fr")
    page.check("#notifyAge")
    assert sheet.locator("[data-notify=link]").is_enabled()
    page.fill("#notifyEmail", "camille@exemple.fr")
    sheet.locator("[data-notify=link]").click()
    page.wait_for_timeout(200)
    otp = page.evaluate("window.__otp")
    assert len(otp) == 1 and otp[0]["email"] == "camille@exemple.fr"
    assert otp[0]["options"]["emailRedirectTo"].endswith("/spectator.html")
    assert otp[0]["options"]["shouldCreateUser"] is True
    assert "Regardez vos e-mails" in sheet.inner_text() and "camille@exemple.fr" in sheet.inner_text()
    pending = json.loads(page.evaluate("localStorage.getItem('volleySpectator.notifyPending.v1')"))
    assert pending["token"] == TOKEN and pending["hash"].startswith("#share=" + TOKEN + "&p=ihnbrgiidyrejisvcysj&k=")
    cfg = json.loads(page.evaluate("localStorage.getItem('volleyLive.syncConfig.v1')"))
    assert cfg == {"url": "https://ihnbrgiidyrejisvcysj.supabase.co", "key": "sb_publishable_test"}
    assert calls(page, "notify_from_share") == []
    assert errors == []


def test_back_from_the_e_mail_link_the_team_is_followed_without_a_second_tap(browser):
    pending = json.dumps({"at": 9_999_999_999_999, "hash": "#share=" + TOKEN + "&p=ihnbrgiidyrejisvcysj&k=sb_publishable_test",
                          "token": TOKEN, "matchId": None})
    storage = {"volleySpectator.notifyPending.v1": pending,
               "volleyLive.syncConfig.v1": json.dumps({"url": "https://ihnbrgiidyrejisvcysj.supabase.co", "key": "sb_publishable_test"})}
    page, errors = open_link(browser, link=SPECTATOR_URI + "?code=abc", storage=storage, session=True)
    # The link of the match comes back from the waiting request (the match is read with its token); the code is gone.
    assert "code=" not in page.url
    assert calls(page, "shared_match")[0]["args"]["p_token"] == TOKEN
    assert page.evaluate("VolleySpectator.getModel().rallies.length") == 2
    sent = calls(page, "notify_from_share")
    assert len(sent) == 1 and sent[0]["account"] and sent[0]["args"] == {"p_token": TOKEN, "p_match_id": None}
    toast = page.locator("#notifyToast")
    assert toast.is_visible() and "vous serez prévenu au début des matchs de HOME" in toast.inner_text()
    page.wait_for_timeout(300)
    assert page.locator("#notifyTeam").inner_text() == "🔔 PRÉVENU ✓"
    assert page.evaluate("localStorage.getItem('volleySpectator.notifyPending.v1')") is None
    assert errors == []


def test_with_a_password_the_team_is_followed_at_once(browser):
    page, errors = open_link(browser)
    page.click("#notifyTeam")
    page.click("[data-notify=password]")
    page.fill("#notifyEmail", "camille@exemple.fr")
    page.fill("#notifyPassword", "good-password")
    page.click("[data-notify=signin]")
    page.wait_for_timeout(300)
    assert len(calls(page, "notify_from_share")) == 1
    assert page.locator("#notifySheet").is_hidden()
    assert "HOME" in page.locator("#notifyToast").inner_text()
    assert page.locator("#notifyTeam").inner_text() == "🔔 PRÉVENU ✓"
    assert errors == []


def test_later_keeps_the_guest_and_follows_nothing(browser):
    page, errors = open_link(browser)
    page.click("#notifyTeam")
    page.click("[data-notify=later]")
    assert page.locator("#notifySheet").is_hidden()
    assert "Vous continuez en invité" in page.locator("#notifyToast").inner_text()
    assert calls(page, "notify_from_share") == [] and page.evaluate("window.__otp") == []
    assert errors == []


def test_the_invitation_comes_once_per_match(browser):
    page, errors = open_link(browser)
    page.evaluate("VolleySpectatorNotify.prompt()")
    sheet = page.locator("#notifySheet")
    assert sheet.is_visible() and "Être prévenu des matchs de HOME ?" in sheet.inner_text()
    page.click("[data-notify=later]")
    assert sheet.is_hidden()
    page.evaluate("VolleySpectatorNotify.prompt()")
    assert sheet.is_hidden()
    assert json.loads(page.evaluate("localStorage.getItem('volleySpectator.notifyPrompted.v1')")) == ["m1"]
    page.close()
    # A spectator who already gets the notifications never sees it.
    page, errors = open_link(browser, target=dict(TEAM, followed=True), session=True,
                             storage={"volleyLive.syncConfig.v1": json.dumps({"url": "https://ihnbrgiidyrejisvcysj.supabase.co", "key": "sb_publishable_test"})})
    assert page.locator("#notifyTeam").inner_text() == "🔔 PRÉVENU ✓"
    assert calls(page, "share_notify_target")[-1]["account"] is True
    page.evaluate("VolleySpectatorNotify.prompt()")
    assert page.locator("#notifySheet").count() == 0
    assert errors == []


def test_the_button_and_the_sheet_fit_the_iphone_13(browser):
    page, errors = open_link(browser)
    bar = page.locator(".spectator-livebar").bounding_box()
    btn = page.locator("#notifyTeam").bounding_box()
    assert btn["x"] + btn["width"] <= 390 and btn["y"] < bar["y"] + bar["height"]
    page.click("#notifyTeam")
    box = page.locator("#notifySheet").bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 390 and box["y"] + box["height"] <= 845
    assert errors == []


def test_the_invitation_comes_at_the_end_of_a_set(browser):
    page, errors = open_link(browser)
    assert page.locator("#notifySheet").count() == 0
    more = [point(i + 4, i + 3, 0) for i in range(23)]
    more.append({"server_sequence": 27, "event_type": "MATCH_UPDATED", "payload": {"match": dict(MATCH, currentSet=2)}})
    page.evaluate("r => window.__rows = window.__rows.concat(r)", more)
    page.wait_for_function("document.querySelector('#notifySheet') && document.querySelector('#notifySheet').open", timeout=8000)
    assert page.evaluate("VolleySpectator.getModel().sets.home") == 1
    assert "Être prévenu des matchs de HOME ?" in page.locator("#notifySheet").inner_text()
    assert errors == []


def test_the_invitation_comes_after_3_minutes_of_watching(browser):
    page = browser.new_page(viewport=IPHONE_13)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.clock.install()
    page.add_init_script(SERVER)
    page.add_init_script("window.__rows = %s; window.__target = %s;" % (json.dumps(rows(2)), json.dumps(TEAM)))
    page.goto(LINK)
    page.clock.run_for(3000)
    page.wait_for_selector("#notifyTeam:not([hidden])")
    page.clock.run_for(2 * 60 * 1000)
    assert page.locator("#notifySheet").count() == 0 or not page.evaluate("document.querySelector('#notifySheet').open")
    page.clock.run_for(65 * 1000)
    assert page.evaluate("!!document.querySelector('#notifySheet') && document.querySelector('#notifySheet').open")
    assert errors == []


def test_a_supporter_link_has_no_button(browser):
    page, errors = open_link(browser, link=SPECTATOR_URI + "#supporter=11111111-2222-3333-4444-555555555555")
    assert page.locator("#notifyTeam").count() == 0 or page.locator("#notifyTeam").is_hidden()
    assert calls(page, "share_notify_target") == []
    assert errors == []
