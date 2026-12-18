"""Matches of the server in the Match Library (slice A2, variant C): one list, a cloud mark, a copy downloaded on opening."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "home"))
from test_account import STUB  # noqa: E402
from helpers import APP_URI  # noqa: E402

SERVER = """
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
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(STUB)
    if signed_in:
        page.add_init_script("window.__session = { user: { id: 'u1', email: 'coach@exemple.com' } };")
    page.add_init_script(SERVER)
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


def rows(page):
    return page.locator("[data-library-row]")


def test_server_matches_appear_in_the_one_list_with_a_cloud_mark(browser):
    page, errors = open_library(browser)
    assert rows(page).count() == 2
    assert page.locator('[data-library-row][data-source="server"]').count() == 2
    text = page.locator("#matchLibraryList").inner_text()
    assert "Nice" in text and "Cannes" in text
    assert page.locator(".library-row .library-cloud").count() == 2 and "serveur" in text
    assert page.locator("#libraryServerRefresh").is_visible()
    assert page.locator('[data-library-filter="live"]').inner_text().strip().endswith("1")
    assert errors == []


def test_signed_out_there_is_no_server_list_and_no_refresh_button(browser):
    page, errors = open_library(browser, signed_in=False)
    assert rows(page).count() == 0
    assert page.locator("#libraryServerRefresh").is_hidden()
    assert errors == []


def test_opening_a_server_match_downloads_a_copy_kept_on_the_device(browser):
    page, errors = open_library(browser)
    page.locator('[data-library-row][data-id="server_srv-1"]').click()
    page.locator("#libraryOpenCoach").click()
    page.wait_for_timeout(600)
    history = page.evaluate("JSON.parse(localStorage.getItem('volleyMatchHub.history.v1') || '[]')")
    assert len(history) == 1
    copy = history[0]
    assert copy["sourceType"] == "server"
    assert copy["raw"]["match"]["id"] == "match_dev1"
    assert copy["raw"]["events"][0]["eventId"] == "a1"
    assert copy["raw"]["serverSequence"] == 3
    assert errors == []


def test_signing_out_removes_the_server_copies_but_keeps_local_matches(browser):
    local = [
        {
            "id": "local_1",
            "sourceName": "Completed local match",
            "sourceType": "finished",
            "raw": {
                "format": "volley-live-capture", "version": 1,
                "match": {"id": "local_1", "status": "completed", "team": {"name": "Mine"}, "opponent": {"name": "Other"}},
                "events": [], "chartData": [],
            },
        }
    ]
    page, errors = open_library(browser, local_history=local)
    page.locator('[data-library-row][data-id="server_srv-1"]').click()
    page.locator("#libraryOpenCoach").click()
    page.wait_for_timeout(600)
    page.evaluate("window.VolleyMatchHub.openLibrary('library', 'insights')")
    page.wait_for_timeout(300)
    assert page.evaluate("JSON.parse(localStorage.getItem('volleyMatchHub.history.v1')).length") == 2
    page.evaluate("window.VolleyAccount.signOut()")
    page.wait_for_timeout(400)
    history = page.evaluate("JSON.parse(localStorage.getItem('volleyMatchHub.history.v1'))")
    assert [row["id"] for row in history] == ["local_1"]
    assert page.evaluate("localStorage.getItem('volleyLive.serverMatches.v1')") is None
    assert errors == []


def test_a_match_already_on_the_device_is_not_listed_twice(browser):
    local = [
        {
            "id": "match_dev1",
            "sourceName": "Completed local match",
            "sourceType": "finished",
            "raw": {
                "format": "volley-live-capture",
                "version": 1,
                "match": {
                    "id": "match_dev1", "status": "completed", "team": {"name": "Antibes U18"}, "opponent": {"name": "Nice"},
                    "capture": {"mode": "synchronized", "serverMatchId": "srv-1"},
                },
                "events": [], "chartData": [],
            },
        }
    ]
    page, errors = open_library(browser, local_history=local)
    assert rows(page).count() == 2, "the local copy and the other server match, not three"
    assert page.locator('[data-library-row][data-id="server_srv-1"]').count() == 0
    assert errors == []


def test_refresh_offline_keeps_the_last_list_and_says_so(browser):
    page, errors = open_library(browser)
    page.evaluate("window.__listFails = true")
    page.locator("#libraryServerRefresh").click()
    page.wait_for_timeout(300)
    assert "indisponible" in page.locator("#matchLibraryStatus").inner_text()
    assert rows(page).count() == 2
    assert errors == []
