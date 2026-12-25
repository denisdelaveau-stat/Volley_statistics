"""Console: « Statistiques » of the platform (UI-ADMIN-49, variant B of 2026-12-25, migration 039): the four tiles give
the totals and the gain over the period and choose the curve; 7, 30 or 90 days; the figures in a table; platform
administrator only, against in-memory stand-ins."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

STUBS = """
  rpc.admin_me = function () { return ok({ platform: !window.__notPlatform }); };
  rpc.admin_platform_stats = function (a) {
    var n = a.p_days + 1, days = [], c = [], p = [], u = [], m = [];
    for (var i = 0; i < n; i++) {
      var d = new Date(Date.UTC(2026, 11, 25 - (n - 1 - i)));
      days.push(d.toISOString().slice(0, 10));
      c.push(10 + Math.floor(i / 10)); p.push(200 + 3 * i); u.push(50 + i); m.push(100 + 2 * i);
    }
    return ok({ days: days, clubs: c, players: p, accounts: u, matches: m });
  };
"""


def open_stats(browser, platform=True):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    body = FAKE_ACCOUNT.replace("  window.VolleyAccount = {", STUBS + "  window.VolleyAccount = {")
    if not platform:
        body = "window.__notPlatform = true;\n" + body
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=body))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    return page, errors


def calls(page, name):
    return page.evaluate("(n) => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def test_the_tiles_give_the_totals_and_choose_the_curve(browser):
    page, errors = open_stats(browser)
    page.locator("nav a[data-page=stats]").click()
    page.wait_for_selector("#adStatsSvg")
    tiles = page.locator("[data-stat]")
    assert tiles.count() == 4
    assert "13" in tiles.nth(0).inner_text() and "+3 en 30 j" in tiles.nth(0).inner_text()
    assert "290" in tiles.nth(1).inner_text() and "+90 en 30 j" in tiles.nth(1).inner_text()
    assert "Clubs : total jour après jour" in page.locator("#adStatsChart").inner_text()
    tiles.nth(1).click()
    assert "Joueurs : total jour après jour" in page.locator("#adStatsChart").inner_text()
    assert page.locator("[data-stat=players]").get_attribute("aria-pressed") == "true"
    # the figures, one row a day, today first
    page.locator(".ad-stable summary").click()
    assert page.locator(".ad-stable tbody tr").count() == 30
    assert "290" in page.locator(".ad-stable tbody tr").first.inner_text()
    assert errors == []


def test_the_period_reads_7_or_90_days(browser):
    page, errors = open_stats(browser)
    page.locator("nav a[data-page=stats]").click()
    page.wait_for_selector("#adStatsSvg")
    page.locator("#adStatsDays [data-days='7']").click()
    page.wait_for_selector("text=+21 en 7 j")
    page.locator("#adStatsDays [data-days='90']").click()
    page.wait_for_selector("text=en 90 j")
    assert [c["p_days"] for c in calls(page, "admin_platform_stats")] == [30, 7, 90]
    # hover gives the value of the day
    box = page.locator("#adStatsSvg").bounding_box()
    page.mouse.move(box["x"] + box["width"] - 20, box["y"] + box["height"] / 2)
    assert not page.locator("#adStatsTip").is_hidden()
    assert "décembre" in page.locator("#adStatsTip").inner_text()
    assert errors == []


def test_a_club_administrator_has_no_statistics(browser):
    page, errors = open_stats(browser, platform=False)
    assert page.locator("nav a[data-page=stats]").count() == 0
    assert calls(page, "admin_platform_stats") == []
    assert errors == []
