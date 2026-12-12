"""Spectator View opened by a supporter from the library (slice D1): read through the account, never through a token."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "home"))
from test_account import STUB  # noqa: E402
from spectator_support import SPECTATOR_URI  # noqa: E402
from test_share_link import MATCH, point  # noqa: E402

TEST_ROLE = None
MATCH_ID = "5b1f0a52-3c1d-4e0b-9a37-2f6d8c1e7a90"
LINK = SPECTATOR_URI + "#supporter=" + MATCH_ID

SERVER = """
window.__calls = []; window.__rows = []; window.__gone = false;
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc();
    c.rpc = function (name, args) {
      window.__calls.push({ name: name, args: args });
      if (window.__gone) return Promise.resolve({ error: { message: 'NOT_FOUND' } });
      return Promise.resolve({ data: { matchId: args.p_match_id,
        events: window.__rows.filter(function (r) { return r.server_sequence > args.p_after; }) } });
    };
    return c;
  };
})();
"""


def open_supporter(browser, signed_in=True, gone=False):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    rows = [{"server_sequence": 1, "event_type": "MATCH_CREATED", "payload": {"match": MATCH}}, point(2, 1, 0), point(3, 2, 0)]
    page.add_init_script(STUB)
    if signed_in:
        page.add_init_script("window.__session = { user: { id: 'u1', email: 'fan@exemple.com' } };")
    page.add_init_script(SERVER)
    page.add_init_script("window.__rows = %s; window.__gone = %s;" % (json.dumps(rows), json.dumps(gone)))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}))")
    page.goto(LINK)
    page.wait_for_timeout(1500)
    return page, errors


def test_a_signed_in_supporter_follows_the_match_through_the_function(browser):
    page, errors = open_supporter(browser)
    call = page.evaluate("window.__calls[0]")
    assert call["name"] == "supporter_match" and call["args"]["p_match_id"] == MATCH_ID
    assert page.locator("#spectatorApp").is_visible()
    assert "EN DIRECT" in page.locator("#shareState").inner_text()
    assert errors == []


def test_without_a_session_the_link_is_refused(browser):
    page, errors = open_supporter(browser, signed_in=False)
    assert page.locator("#fatal").is_visible()
    assert page.evaluate("window.__calls.length") == 0
    assert errors == []


def test_a_match_the_supporter_may_not_read_is_refused(browser):
    page, errors = open_supporter(browser, gone=True)
    assert page.locator("#fatal").is_visible()
    assert errors == []
