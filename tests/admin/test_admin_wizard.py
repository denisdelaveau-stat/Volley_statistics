"""Console, wizard of the creation of a club (UI-ADMIN-35, variant A of 2026-12-24): opens by itself for a club without
team and from the link of the e-mail (« ?bienvenue=1 »), five steps saved one after the other (identity, first team, players,
directory, recap with the password), « Plus tard » and « Création guidée » to leave and come back."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

EMPTY_CLUB = """
  teams.length = 0; players.length = 0;
  window.__saved = { identity: null, directory: { listed: false, city: 'Nice' }, levels: [], pwd: [] };
  rpc.admin_create_team = function (a) { teams.push({ id: 'tn' + teams.length, name: a.p_name }); return ok('tn' + (teams.length - 1)); };
  rpc.set_team_visibility = function (a) { window.__saved.levels.push([a.p_team, a.p_level]); return ok(null); };
  rpc.admin_create_player = function (a) { players.push({ id: 'pn' + players.length, name: a.p_name, memberships: [] }); return ok('pn' + (players.length - 1)); };
  rpc.admin_set_club_identity = function (a) { window.__saved.identity = a; return ok(null); };
  rpc.club_identity = function () { return ok(window.__saved.identity ? { fullName: window.__saved.identity.p_full_name, website: window.__saved.identity.p_website } : { fullName: '', website: '' }); };
  rpc.club_directory_settings = function () { return ok(window.__saved.directory); };
  rpc.set_club_directory = function (a) { window.__saved.directory = { listed: a.p_listed, city: a.p_city }; return ok(null); };
"""
PASSWORD = """
(function () {
  var c0 = window.VolleyAccount.client;
  window.VolleyAccount.client = function () {
    var c = c0();
    c.auth = { updateUser: function (a) { window.__saved.pwd.push(a.password); return Promise.resolve({ data: {}, error: null }); } };
    return c;
  };
})();
"""


def open_wizard(browser, empty=True, query="", viewport=None):
    page = browser.new_page(viewport=viewport or {"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    body = FAKE_ACCOUNT
    if empty:
        body = body.replace("  window.VolleyAccount = {", EMPTY_CLUB + "  window.VolleyAccount = {")
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=body + (PASSWORD if empty else "")))
    page.goto(ADMIN_URI + query)
    return page, errors


def fill_identity(page):
    page.wait_for_selector(".wz")
    page.fill("#wzFull", "Association Sportive Exemple")
    page.fill("#wzSite", "https://exemple.fr")
    page.click("#wzNext")


def test_a_club_without_team_opens_the_wizard_on_the_first_step(browser):
    page, errors = open_wizard(browser)
    page.wait_for_selector(".wz")
    assert "Étape 1 sur 5" in page.locator(".wz-top").inner_text()
    assert "Identité du club" in page.locator(".wz-t").inner_text()
    assert "Club Atlantique" in page.locator(".wz-form").inner_text()
    assert page.locator(".wz-bar i").count() == 5 and page.locator(".wz-bar i.cur").count() == 1
    assert errors == []


def test_the_five_steps_are_saved_one_after_the_other_and_the_wizard_ends_on_the_console(browser):
    page, errors = open_wizard(browser)
    fill_identity(page)
    page.wait_for_function("document.querySelector('.wz-top').textContent.indexOf('Étape 2') >= 0")
    assert page.evaluate("window.__saved.identity") == {"p_club": "c1", "p_full_name": "Association Sportive Exemple", "p_website": "https://exemple.fr"}
    page.fill("#wzTeam", "Prénationale M")
    page.select_option("#wzLevel", "PUBLIC")
    page.click("#wzNext")
    page.wait_for_function("document.querySelector('.wz-top').textContent.indexOf('Étape 3') >= 0")
    assert page.evaluate("window.__saved.levels") == [["tn0", "PUBLIC"]]
    for name in ("Dupont Léa", "Martin Inès"):
        page.fill("#wzPName", name)
        page.click("#wzAddPlayer")
        page.wait_for_function("(n) => document.querySelector('.wz-list') && document.querySelector('.wz-list').textContent.indexOf(n) >= 0", arg=name)
    assert "n° 1" in page.locator(".wz-list").inner_text() and "n° 2" in page.locator(".wz-list").inner_text()
    page.click("#wzNext")
    page.wait_for_function("document.querySelector('.wz-top').textContent.indexOf('Étape 4') >= 0")
    page.check("#wzListed")
    page.click("#wzNext")
    page.wait_for_function("document.querySelector('.wz-top').textContent.indexOf('Étape 5') >= 0")
    assert page.evaluate("window.__saved.directory") == {"listed": True, "city": "Nice"}
    assert "1 équipe(s), 2 joueur(s)" in page.locator(".wz-form").inner_text()
    page.fill("#wzPass", "court")
    page.fill("#wzPass2", "court")
    page.click("#wzNext")
    assert "8 caractères" in page.locator("#wzErr").inner_text()
    page.fill("#wzPass", "unbonmotdepasse")
    page.fill("#wzPass2", "autre")
    page.click("#wzNext")
    assert "pas identiques" in page.locator("#wzErr").inner_text()
    page.fill("#wzPass2", "unbonmotdepasse")
    page.click("#wzNext")
    page.wait_for_selector(".ad-tile")
    assert page.evaluate("window.__saved.pwd") == ["unbonmotdepasse"]
    assert page.locator(".wz").count() == 0
    assert errors == []


def test_a_step_is_checked_before_it_is_saved(browser):
    page, _ = open_wizard(browser)
    fill_identity(page)
    page.wait_for_selector("#wzTeam")
    page.click("#wzNext")
    assert "nom de l’équipe" in page.locator("#wzErr").inner_text()
    assert page.evaluate("window.__saved.levels") == []


def test_later_leaves_the_wizard_and_it_does_not_come_back_by_itself(browser):
    page, errors = open_wizard(browser)
    page.wait_for_selector(".wz")
    page.click("#wzLater")
    page.wait_for_selector(".ad-tile")
    page.reload()
    page.wait_for_selector(".ad-tile")
    assert page.locator(".wz").count() == 0
    page.click("#adWizard")
    page.wait_for_selector(".wz")
    assert errors == []


def test_the_wizard_remembers_the_step_after_a_reload(browser):
    page, _ = open_wizard(browser)
    fill_identity(page)
    page.wait_for_selector("#wzTeam")
    page.reload()
    page.wait_for_selector(".wz")
    assert "Étape 2 sur 5" in page.locator(".wz-top").inner_text()


def test_the_link_of_the_e_mail_opens_the_wizard_even_for_a_club_with_teams(browser):
    page, errors = open_wizard(browser, empty=False, query="?bienvenue=1")
    page.wait_for_selector(".wz")
    assert "Étape 1 sur 5" in page.locator(".wz-top").inner_text()
    assert "bienvenue" not in page.evaluate("location.search")
    assert errors == []


def test_a_club_with_teams_does_not_open_the_wizard(browser):
    page, _ = open_wizard(browser, empty=False)
    page.wait_for_selector(".ad-tile")
    assert page.locator(".wz").count() == 0


def test_the_wizard_fits_an_iphone_13(browser):
    page, _ = open_wizard(browser, viewport={"width": 390, "height": 844})
    page.wait_for_selector(".wz")
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    assert page.locator("#wzNext").bounding_box()["height"] >= 40
