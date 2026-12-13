"""UI-ADMIN-01: the Settings of the role ADMIN offer the link to the administration web page."""
from helpers import APP_URI

UI_LANGUAGE = "en"
TEST_ROLE = None  # the test chooses the role itself


def open_settings(browser, role):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.goto(APP_URI)
    page.evaluate("role => { localStorage.clear(); localStorage.setItem('volleyLive.role.v1', JSON.stringify(role)); }", role)
    page.reload()
    page.locator("#homeSettings").click()
    page.wait_for_selector("#settingsBody")
    return page


def test_admin_link_is_offered_to_the_role_admin_only(browser):
    page = open_settings(browser, "admin")
    link = page.locator("a[data-setting-admin]")
    assert link.count() == 1
    assert link.get_attribute("href") == "admin.html"
    page.close()
    for role in ("coach", "scorer", "spectator"):
        page = open_settings(browser, role)
        assert page.locator("a[data-setting-admin]").count() == 0
        page.close()
