"""Console: « + Nouvelle équipe », « + Nouveau joueur », the identity block of the club sheet and the right to create a
club (Accounts), against in-memory stand-ins for the functions of migrations 008, 028 and 030's neighbours (UI-ADMIN-30)."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

STUBS = """
  window.__ident = { fullName: null, website: null };
  window.__accounts = [{ id: 'u1', email: 'responsable@exemple.fr', name: 'Responsable', canCreateClub: false, platform: false, roles: [] }];
  rpc.club_identity = function () { return ok(JSON.parse(JSON.stringify(window.__ident))); };
  rpc.admin_set_club_identity = function (a) { window.__ident = { fullName: a.p_full_name || null, website: a.p_website || null }; return ok(null); };
  rpc.admin_create_team = function (a) { teams.push({ id: 't9', name: a.p_name }); return ok('t9'); };
  rpc.admin_create_player = function (a) { players.push({ id: 'p9', name: a.p_name, memberships: [] }); return ok('p9'); };
  rpc.admin_me = function () { return ok({ platform: true }); };
  rpc.admin_accounts = function () { return ok(JSON.parse(JSON.stringify(window.__accounts))); };
  rpc.grant_club_creation = function (a) { window.__accounts[0].canCreateClub = a.p_allowed; return ok(null); };
"""


def open_console(browser, page_name):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript",
               body=FAKE_ACCOUNT.replace("  window.VolleyAccount = {", STUBS + "  window.VolleyAccount = {")))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.locator("nav a[data-page=%s]" % page_name).click()
    return page, errors


def calls(page, name):
    return page.evaluate("(n) => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def toast_has(page, text):
    page.wait_for_function("(t) => document.getElementById('adminToast').textContent.indexOf(t) >= 0", arg=text)


def test_a_team_is_created_from_its_name(browser):
    page, errors = open_console(browser, "team-list")
    page.click("#adNewTeam")
    page.click("#adFormOk")
    assert "Indiquez le nom de l’équipe" in page.locator("#adFormErr").inner_text()
    assert calls(page, "admin_create_team") == []
    page.fill("#adF_name", "Prénationale M")
    page.click("#adFormOk")
    toast_has(page, "Équipe créée")
    assert calls(page, "admin_create_team") == [{"p_club": "c1", "p_name": "Prénationale M"}]
    assert page.locator("#adModal").count() == 0
    assert errors == []


def test_a_player_is_created_in_a_team_with_a_free_number_and_his_sheet_opens(browser):
    page, errors = open_console(browser, "players")
    page.click("#adNew")
    page.click("#adFormOk")
    assert "Indiquez le nom du joueur" in page.locator("#adFormErr").inner_text()
    page.fill("#adF_name", "Martin Léo")
    page.select_option("#adF_team", index=1)
    page.click("#adFormOk")
    page.wait_for_selector("#adDrawer.on")
    assert calls(page, "admin_create_player") == [{"p_club": "c1", "p_name": "Martin Léo"}]
    link = calls(page, "admin_set_membership")
    assert len(link) == 1 and link[0]["p_player"] == "p9" and isinstance(link[0]["p_number"], int)
    assert page.locator("#adDrawer h2").inner_text() == "Martin Léo"
    assert errors == []


def test_the_club_identity_is_saved_and_a_bad_address_is_refused(browser):
    page, errors = open_console(browser, "clubs")
    page.locator("tr.row").first.click()
    # one line a piece of information, « Modifier » opens a small window (UI-ADMIN-51)
    assert page.locator(".ad-idrow[data-id=full]").count() == 1 and page.locator(".ad-idrow[data-id=site]").count() == 1
    page.click("[data-id-edit=full]")
    page.fill("#adF_v", "Olympique Antibes Juan-les-Pins Volley")
    page.click("#adFormOk")
    toast_has(page, "Enregistré")
    assert calls(page, "admin_set_club_identity")[-1]["p_full_name"] == "Olympique Antibes Juan-les-Pins Volley"
    page.click("[data-id-edit=site]")
    page.fill("#adF_v", "www.exemple.fr")
    page.click("#adFormOk")
    assert "http" in page.locator("#adFormErr").inner_text()
    assert len(calls(page, "admin_set_club_identity")) == 1
    page.fill("#adF_v", "https://exemple.fr")
    page.click("#adFormOk")
    toast_has(page, "Enregistré")
    assert calls(page, "admin_set_club_identity")[-1]["p_website"] == "https://exemple.fr"
    assert errors == []


def test_a_web_address_that_is_not_http_is_never_a_link(browser):
    """SYS-SEC-13: the base refuses it (028), and the console still never makes a « javascript: » link of it."""
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    stubs = STUBS.replace("window.__ident = { fullName: null, website: null };",
                          "window.__ident = { fullName: null, website: 'javascript:alert(1)' };")
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript",
               body=FAKE_ACCOUNT.replace("  window.VolleyAccount = {", stubs + "  window.VolleyAccount = {")))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.locator("nav a[data-page=clubs]").click()
    page.locator("tr.row").first.click()
    page.wait_for_selector(".ad-idrow[data-id=site]")
    assert page.locator(".ad-idrow[data-id=site] a").count() == 0
    assert "Non renseigné" in page.locator(".ad-idrow[data-id=site]").inner_text()
    assert errors == []


def test_the_right_to_create_a_club_is_granted_then_withdrawn(browser):
    page, errors = open_console(browser, "accounts")
    page.locator("tr.row", has_text="responsable@exemple.fr").click()
    assert "Autoriser à créer un club" in page.locator("#adGrant").inner_text()
    page.click("#adGrant")
    toast_has(page, "Droit accordé")
    page.wait_for_function("document.getElementById('adGrant') && document.getElementById('adGrant').textContent.indexOf('Retirer') >= 0")
    assert "Retirer le droit" in page.locator("#adGrant").inner_text()
    page.click("#adGrant")
    toast_has(page, "Droit retiré")
    assert [c["p_allowed"] for c in calls(page, "grant_club_creation")] == [True, False]
    assert errors == []
