"""Console shell « B + C » (docs/specs/UI-ADMIN.md, UI-ADMIN-36): top bar with the club / platform switch and the signed-in
account, menu in two groups with icons, breadcrumb above the page, menu folded behind « ☰ » on a phone."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

PLATFORM = """
  rpc.admin_me = function () { return ok({ platform: true }); };
  rpc.admin_club_requests = function () { return ok([]); };
"""
ME = "    state: function () { return { status: 'SIGNED_IN', email: 'denis_delaveau@yahoo.com' }; },\n"


def open_console(browser, platform, width=1280, height=860):
    page = browser.new_page(viewport={"width": width, "height": height})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    body = FAKE_ACCOUNT.replace("  window.VolleyAccount = {", (PLATFORM if platform else "") + "  window.VolleyAccount = {\n" + ME)
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=body))
    page.goto(ADMIN_URI)
    page.wait_for_selector("nav a", state="attached")
    return page, errors


def test_the_top_bar_shows_who_is_signed_in_and_the_role(browser):
    page, errors = open_console(browser, platform=True)
    who = page.locator(".ad-who")
    assert "denis_delaveau@yahoo.com" in who.inner_text()
    assert "Administrateur plateforme" in who.inner_text()
    assert page.locator(".ad-av").inner_text() == "DD"
    assert errors == []
    page.close()


def test_a_club_administrator_sees_no_platform_switch_nor_platform_group(browser):
    page, errors = open_console(browser, platform=False)
    assert "Administrateur du club" in page.locator(".ad-who").inner_text()
    assert page.locator("#adPlat").count() == 0
    assert page.locator("nav a[data-page=requests]").count() == 0
    assert errors == []
    page.close()


def test_the_switch_opens_the_platform_and_the_club_selector_comes_back(browser):
    page, errors = open_console(browser, platform=True)
    assert page.locator("#adClub.on").count() == 1
    page.locator("#adPlat").click()
    page.wait_for_selector("nav a[data-page=requests].on")
    assert page.locator("#adPlat.on").count() == 1
    assert page.locator("#adClub.on").count() == 0
    page.locator("#adClub").click()  # only one club: a click comes back to it
    page.wait_for_selector("nav a[data-page=overview].on")
    assert page.locator("#adClub.on").count() == 1
    assert errors == []
    page.close()


def test_the_breadcrumb_names_the_club_or_the_platform_and_the_page(browser):
    page, _ = open_console(browser, platform=True)
    crumb = page.locator(".ad-crumb")
    assert crumb.inner_text().replace("\n", " ") == "Club Atlantique / Vue d’ensemble"
    page.locator("nav a[data-page=requests]").click()
    page.wait_for_selector(".ad-crumb b:has-text('Demandes')")
    assert crumb.inner_text().startswith("Plateforme")
    page.close()


def test_the_menu_has_two_groups_with_an_icon_on_every_entry(browser):
    page, _ = open_console(browser, platform=True)
    heads = page.locator(".ad-nav-h").all_inner_texts()
    assert heads == ["CLUB", "PLATEFORME"]
    assert page.locator("nav a:not(.ad-soon) .ad-ico").count() == page.locator("nav a:not(.ad-soon)").count()
    page.close()


def test_on_a_phone_the_menu_is_folded_and_the_switch_stays_reachable(browser):
    page, _ = open_console(browser, platform=True, width=390, height=844)
    assert not page.locator("#adNav").is_visible()
    assert page.locator("#adClub").is_visible() and page.locator("#adPlat").is_visible()
    page.locator("#adMenu").click()
    assert page.locator("#adNav").is_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.close()
