"""Console: « + Nouveau club » (name, full name, city, web site) on the Clubs page, against an in-memory stand-in for
admin_create_club (supabase/migrations/028_club_identity.sql): the new club becomes the active one, a bad web address is
refused before it is sent, and an account without the right is told whom to ask (SYS-SHARE-36)."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

CREATE = """
  window.__allowed = JSON.parse(sessionStorage.getItem('allowed') || 'true');
  var clubsNow = [club];
  rpc.admin_clubs = function () { return ok(JSON.parse(JSON.stringify(clubsNow))); };
  rpc.admin_create_club = function (a) {
    if (!window.__allowed) return ko('FORBIDDEN');
    var made = { id: 'c2', name: a.p_name };
    clubsNow.push(made);
    club = made;
    return ok('c2');
  };
  rpc.club_identity = function () { return ok({ fullName: null, website: null }); };
"""


def open_clubs(browser, allowed=True):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("sessionStorage.setItem('allowed', %s);" % ("true" if allowed else "false"))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript",
               body=FAKE_ACCOUNT.replace("  window.VolleyAccount = {", CREATE + "  window.VolleyAccount = {")))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.locator("nav a[data-page=clubs]").click()
    return page, errors


def fill_club(page, name="OAJLP Volley", full="Olympique Antibes Juan-les-Pins Volley", city="Antibes", site="https://exemple.fr", privacy=True):
    page.click("#adNewClub")
    page.fill("#adF_name", name)
    page.fill("#adF_full", full)
    page.fill("#adF_city", city)
    page.fill("#adF_site", site)
    if privacy:
        page.check("#adF_privacy")


def calls(page, name):
    return page.evaluate("(n) => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def test_a_new_club_is_created_with_its_identity_and_becomes_the_active_one(browser):
    page, errors = open_clubs(browser)
    fill_club(page)
    page.click("#adFormOk")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('Club créé') >= 0")
    assert calls(page, "admin_create_club") == [{"p_name": "OAJLP Volley", "p_full_name": "Olympique Antibes Juan-les-Pins Volley",
                                                 "p_city": "Antibes", "p_website": "https://exemple.fr", "p_accept_privacy": True}]
    assert page.locator("#adModal").count() == 0
    assert errors == []


def test_the_name_is_required_and_a_bad_web_address_is_refused_before_it_is_sent(browser):
    page, errors = open_clubs(browser)
    page.click("#adNewClub")
    page.click("#adFormOk")
    assert "nom du club" in page.locator("#adFormErr").inner_text()
    page.keyboard.press("Escape")
    fill_club(page, site="www.exemple.fr")
    page.click("#adFormOk")
    assert "http" in page.locator("#adFormErr").inner_text()
    page.fill("#adF_site", "https://exemple.fr")
    page.uncheck("#adF_privacy")
    page.click("#adFormOk")
    assert "confidentialité" in page.locator("#adFormErr").inner_text()
    assert calls(page, "admin_create_club") == []
    page.keyboard.press("Escape")
    assert page.locator("#adModal").count() == 0
    assert errors == []


def test_an_account_without_the_right_is_told_whom_to_ask(browser):
    page, errors = open_clubs(browser, allowed=False)
    fill_club(page)
    page.click("#adFormOk")
    page.wait_for_function("document.getElementById('adFormErr').textContent.indexOf('autorisé') >= 0")
    assert "administrateur de la plateforme" in page.locator("#adFormErr").inner_text()
    assert page.locator("#adModal").count() == 1, "the window stays open with the explanation"
    assert errors == []
