"""Console, suspension of a club (docs/specs/UI-ADMIN.md, UI-ADMIN-40, migration 034): the platform administrator
suspends a club (hidden from every public page) after a confirmation and restores it; a club administrator sees no such
button; the errors of listing (suspended, name already listed) are explained."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

STUB = """
  window.__susp = false;
  rpc.admin_me = function () { return ok({ platform: !!window.__platform }); };
  rpc.club_directory_settings = function () { return ok({ listed: false, city: 'Nice', personal: false, slug: 'club-atlantique', suspended: window.__susp }); };
  rpc.admin_suspend_club = function (a) { window.__susp = a.p_suspend; return ok(null); };
  rpc.set_club_directory = function () { return ko(window.__listError || 'SUSPENDED'); };
"""


def open_console(browser, platform):
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    body = FAKE_ACCOUNT.replace("  window.VolleyAccount = {", STUB + "  window.VolleyAccount = {")
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=body))
    page.add_init_script("window.__platform = %s" % ("true" if platform else "false"))
    page.goto(ADMIN_URI)
    page.wait_for_selector("nav a[data-page=clubs]")
    page.locator("nav a[data-page=clubs]").click()
    page.wait_for_selector("#adDetail, .ad-detail")
    return page, errors


def test_the_platform_administrator_suspends_a_club_after_a_confirmation_and_restores_it(browser):
    page, errors = open_console(browser, platform=True)
    page.wait_for_selector("#adSuspend")
    page.click("#adSuspend")
    assert "disparaît de l’annuaire" in page.locator("#adModal").inner_text()
    page.click("#adFormOk")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('suspendu') >= 0")
    assert page.evaluate("window.__susp") is True
    page.wait_for_selector("#adSuspend[data-suspend='0']")
    assert "Suspendu" in page.locator(".ad-detail, #adDetail").first.inner_text()
    page.click("#adSuspend")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('rétabli') >= 0")
    assert page.evaluate("window.__susp") is False
    assert errors == []
    page.close()


def test_a_club_administrator_has_no_suspension_button(browser):
    page, errors = open_console(browser, platform=False)
    assert page.locator("#adSuspend").count() == 0
    assert errors == []
    page.close()


def test_listing_errors_are_explained(browser):
    page, _ = open_console(browser, platform=False)
    page.wait_for_selector("#adListed")
    page.click("#adListed")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('suspendu') >= 0")
    page.evaluate("window.__listError = 'CLUB_NAME_TAKEN'")
    page.click("#adListed")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('porte déjà ce nom') >= 0")
    page.close()
