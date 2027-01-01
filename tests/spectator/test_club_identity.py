"""The full name and the web site of a club on its public page (UI-SPECTATOR-25, migration 032, variant C of
2026-12-23): the full name under the short name, a « 🌐 SITE DU CLUB » button opening the site in a new tab without a
link back; nothing when the club did not fill them; an address that is not http(s) is never made a link."""
import json

from clubs_support import CONFIG, IPHONE_13, SERVER, screen, v2_page
from spectator_support import SPECTATOR_URI

UI_LANGUAGE = None
TEST_ROLE = None


def open_club(browser, **identity):
    page = browser.new_page(viewport=IPHONE_13)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    data = v2_page()
    data.update(identity)
    page.add_init_script(SERVER)
    page.add_init_script("window.__page = %s;" % json.dumps(data))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + "#clubs&c=as-biot-volley")
    page.wait_for_timeout(900)
    return page, errors


def test_the_full_name_is_shown_and_no_site_button(browser):
    # Product owner, 2026-12-31: no « 🌐 SITE DU CLUB » on the club page, even when the club gave its site.
    page, errors = open_club(browser, fullName="Association Sportive de Biot Volley", website="https://exemple.fr/club")
    # In the head, hidden on an iPhone in portrait (2027-01-01), shown on an iPad.
    assert "Association Sportive de Biot Volley" in screen(page).locator(".cp-id").text_content()
    assert screen(page).locator(".cp-full").is_hidden()
    assert screen(page).locator("a.cp-site").count() == 0
    assert screen(page).locator('a[href="https://exemple.fr/club"]').count() == 0
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    assert errors == []


def test_nothing_is_added_when_the_club_did_not_fill_them(browser):
    page, errors = open_club(browser, fullName=None, website=None)
    assert screen(page).locator(".cp-full").count() == 0
    assert screen(page).locator("a.cp-site").count() == 0
    assert errors == []


def test_an_address_that_is_not_http_is_never_a_link(browser):
    page, errors = open_club(browser, fullName="AS Biot Volley", website="javascript:alert(1)")
    assert screen(page).locator("a.cp-site").count() == 0
    assert screen(page).locator(".cp-full").count() == 0, "the full name equal to the name is not repeated"
    assert errors == []
