"""Console: the storage of the club and its quota of matches, for the platform administrator only (UI-ADMIN-33,
supabase/migrations/015_club_quota.sql), against in-memory stand-ins."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

STUBS = """
  window.__quota = 200;
  window.__isPlatform = JSON.parse(sessionStorage.getItem('platform') || 'true');
  rpc.admin_me = function () { return ok({ platform: window.__isPlatform }); };
  rpc.club_storage = function () { return ok({ used: 170, quota: window.__quota }); };
  rpc.admin_set_club_quota = function (a) { window.__quota = a.p_quota; return ok(null); };
"""


def open_clubs(browser, platform=True):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("sessionStorage.setItem('platform', %s);" % ("true" if platform else "false"))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript",
               body=FAKE_ACCOUNT.replace("  window.VolleyAccount = {", STUBS + "  window.VolleyAccount = {")))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.locator("nav a[data-page=clubs]").click()
    if platform:
        page.locator("tr.row").first.click()
    else:  # one club and no platform right: its sheet fills the page, no list (UI-ADMIN-43)
        page.wait_for_selector("#adDetail h2")
    return page, errors


def calls(page, name):
    return page.evaluate("(n) => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def test_the_platform_administrator_sees_the_storage_and_changes_the_quota(browser):
    page, errors = open_clubs(browser)
    assert "170 / 200 matchs (85 %)" in page.locator("#adDetail").inner_text()
    page.fill("#adQuota", "0")
    page.click("#adQuotaSave")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('1 à 100 000') >= 0")
    assert calls(page, "admin_set_club_quota") == []
    page.fill("#adQuota", "300")
    page.click("#adQuotaSave")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('Quota enregistré') >= 0")
    assert calls(page, "admin_set_club_quota") == [{"p_club": "c1", "p_quota": 300}]
    page.wait_for_function("document.getElementById('adDetail').textContent.indexOf('170 / 300 matchs (57 %)') >= 0")
    assert errors == []


def test_a_club_administrator_does_not_see_the_quota_block(browser):
    page, errors = open_clubs(browser, platform=False)
    assert page.locator("#adQuota").count() == 0
    assert "Stockage des matchs" not in page.locator("#adDetail").inner_text()
    assert calls(page, "club_storage") == []
    assert errors == []
