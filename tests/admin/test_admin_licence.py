"""Console: the licence number of a player, in the player sheet (UI-ADMIN-32), against an in-memory stand-in for
player_licences / admin_set_player_licence (supabase/migrations/030_player_licence.sql)."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

LICENCE = """
  var lic = { p2: 'A123456' };
  rpc.player_licences = function () { return ok(JSON.parse(JSON.stringify(lic))); };
  rpc.admin_set_player_licence = function (a) {
    if (a.p_licence === 'bad') return ko('INVALID_REQUEST');
    if (a.p_licence) lic[a.p_player] = a.p_licence; else delete lic[a.p_player];
    return ok(null);
  };
"""


def open_players(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript",
               body=FAKE_ACCOUNT.replace("  window.VolleyAccount = {", LICENCE + "  window.VolleyAccount = {")))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.locator("nav a[data-page=players]").click()
    return page, errors


def calls(page, name):
    return page.evaluate("(n) => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def test_the_licence_is_shown_set_and_cleared_in_the_player_sheet(browser):
    page, errors = open_players(browser)
    page.locator("tr.row", has_text="Inès Dubois").click()
    assert page.locator("#adLicence").input_value() == "A123456"
    page.keyboard.press("Escape")  # the sheet is a window over the list (UI-ADMIN-16)
    page.locator("tr.row", has_text="Clara Laurent").click()
    assert page.locator("#adLicence").input_value() == ""
    page.fill("#adLicence", "B987")
    page.click("#adSaveLicence")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('Licence enregistrée') >= 0")
    assert calls(page, "admin_set_player_licence") == [{"p_player": "p3", "p_licence": "B987"}]
    assert page.locator("#adLicence").input_value() == "B987"
    page.fill("#adLicence", "")
    page.click("#adSaveLicence")
    page.wait_for_function("window.__rpcLog.filter(c => c[0] === 'admin_set_player_licence').length === 2")
    page.wait_for_timeout(300)
    assert page.locator("#adLicence").input_value() == ""
    assert errors == []


def test_a_refused_licence_is_explained(browser):
    page, errors = open_players(browser)
    page.locator("tr.row", has_text="Clara Laurent").click()
    page.fill("#adLicence", "bad")
    page.click("#adSaveLicence")
    page.wait_for_function("document.getElementById('adminToast').textContent.indexOf('Valeur non valide') >= 0")
    assert errors == []
