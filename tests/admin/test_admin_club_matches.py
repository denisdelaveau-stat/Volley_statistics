"""Console: « Matchs » of a club (UI-ADMIN-48, variant A of 2026-12-25, migration 038): the matches with their team,
state and result, the quota above them, filters by team and state, and « Supprimer » after typing SUPPRIMER, never on
a live match, against in-memory stand-ins."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

STUBS = """
  var list = [
    { id: 'm1', title: 'Club Atlantique – AS Biot Volley', status: 'LIVE', created_at: '2026-12-25T10:00:00Z', team: 'U18 F',
      result: { setsA: 1, setsB: 1, sets: [{ a: 25, b: 20 }, { a: 18, b: 25 }] } },
    { id: 'm2', title: 'Club Atlantique – Club Alpha Volley', status: 'ENDED', created_at: '2026-12-21T10:00:00Z', team: 'Seniors F',
      result: { setsA: 3, setsB: 1, sets: [{ a: 25, b: 20 }, { a: 25, b: 18 }, { a: 20, b: 25 }, { a: 25, b: 22 }] } },
    { id: 'm3', title: 'Club Alpha Volley – Club Atlantique', status: 'ENDED', created_at: '2026-12-14T10:00:00Z', team: 'U18 F',
      result: { setsA: 0, setsB: 3, sets: [{ a: 20, b: 25 }] } }
  ];
  rpc.club_match_list = function () { return ok(JSON.parse(JSON.stringify(list))); };
  rpc.club_storage = function () { return ok({ used: list.length, quota: 200 }); };
  rpc.delete_match = function (a) { list = list.filter(function (m) { return m.id !== a.p_match_id; }); return ok(null); };
"""


def open_matches(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript",
               body=FAKE_ACCOUNT.replace("  window.VolleyAccount = {", STUBS + "  window.VolleyAccount = {")))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.locator("nav a[data-page=club-matches]").click()
    page.wait_for_selector("tr.row")
    return page, errors


def calls(page, name):
    return page.evaluate("(n) => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def test_the_matches_are_listed_newest_first_with_team_state_result_and_quota(browser):
    page, errors = open_matches(browser)
    rows = page.locator("tr.row")
    assert rows.count() == 3
    assert "AS Biot Volley" in rows.nth(0).inner_text() and "En direct" in rows.nth(0).inner_text()
    assert "3-1" in rows.nth(1).inner_text() and "Seniors F" in rows.nth(1).inner_text()
    assert "3 / 200 matchs" in page.locator("main").inner_text()
    # no menu entry is greyed any more
    assert page.locator("nav .ad-soon").count() == 0
    assert errors == []


def test_the_filters_keep_the_team_and_the_state(browser):
    page, errors = open_matches(browser)
    page.select_option("#adMatchTeam", "U18 F")
    assert page.locator("tr.row").count() == 2
    page.select_option("#adMatchState", "ENDED")
    assert page.locator("tr.row").count() == 1
    page.select_option("#adMatchTeam", "")
    page.select_option("#adMatchState", "")
    page.fill("#adQ", "alpha")
    assert page.locator("tr.row").count() == 2
    assert errors == []


def test_a_match_is_deleted_after_typing_supprimer_and_a_live_one_never(browser):
    page, errors = open_matches(browser)
    assert page.locator('[data-match-delete="m1"]').count() == 0  # live
    page.click('[data-match-delete="m2"]')
    page.fill("#adF_word", "oui")
    page.click("#adFormOk")
    assert "SUPPRIMER" in page.locator("#adFormErr").inner_text()
    assert calls(page, "delete_match") == []
    page.fill("#adF_word", "supprimer")
    page.click("#adFormOk")
    page.wait_for_function("document.querySelectorAll('tr.row').length === 2")
    assert calls(page, "delete_match") == [{"p_match_id": "m2"}]
    assert errors == []
