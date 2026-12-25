"""Console « Joueurs » › « ⬆ Importer CSV » (docs/specs/UI-ADMIN.md, UI-ADMIN-52, variant A): a team and a file, the
preview of each line, then the import; nothing is saved before « Importer »."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

STUBS = """
  rpc.admin_create_player = function (a) { var id = 'n' + (players.length + 1); players.push({ id: id, name: a.p_name, memberships: [] }); return ok(id); };
"""
CSV = "Nom Prénom;Poste;Numéro\nDupont Léa;Passeur;4\nclara laurent;Central;9\nPetit Manon;Ailier;7\n".encode("utf-8")


def open_players(browser, width=1280, height=860):
    page = browser.new_page(viewport={"width": width, "height": height})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript",
               body=FAKE_ACCOUNT.replace("  window.VolleyAccount = {", STUBS + "  window.VolleyAccount = {")))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.locator("nav a[data-page=players]").click()
    return page, errors


def calls(page, name):
    return page.evaluate("(n) => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def toast_has(page, text):
    page.wait_for_function("(t) => document.getElementById('adminToast').textContent.indexOf(t) >= 0", arg=text)


def choose(page, team, data=CSV, name="effectif.csv"):
    page.click("#adImport")
    page.select_option("#adImpTeam", label=team)
    page.set_input_files("#adImpFile", files=[{"name": name, "mimeType": "text/csv", "buffer": data}])
    page.wait_for_selector(".ad-imp")


def test_the_preview_tells_each_line_and_nothing_is_saved_before_import(browser):
    page, errors = open_players(browser)
    choose(page, "Seniors F")
    rows = page.locator(".ad-imp tbody tr")
    assert rows.count() == 3
    assert "Nouveau joueur" in rows.nth(0).inner_text()
    assert "Déjà au club" in rows.nth(1).inner_text()  # Clara Laurent, case ignored: no double
    assert "Poste inconnu « Ailier »" in rows.nth(2).inner_text()
    assert "effectif.csv → Seniors F" in page.locator(".ad-modal-card").inner_text()
    assert page.locator("#adFormOk").inner_text() == "Importer 2 joueurs"
    assert calls(page, "admin_create_player") == [] and calls(page, "admin_set_membership") == []
    page.click("#adImpBack")  # back to the file
    assert page.locator("#adImpFile").count() == 1
    assert errors == []
    page.close()


def test_the_import_creates_the_new_players_and_adds_the_known_ones(browser):
    page, errors = open_players(browser)
    choose(page, "Seniors F")
    page.click("#adFormOk")
    toast_has(page, "2 joueurs importés dans Seniors F · 1 ligne ignorée")
    assert calls(page, "admin_create_player") == [{"p_club": "c1", "p_name": "Dupont Léa"}]
    sets = calls(page, "admin_set_membership")
    assert [(s["p_team"], s["p_position"], s["p_number"]) for s in sets] == [("t2", "setter", 4), ("t2", "mb", 9)]
    assert sets[1]["p_player"] == "p3"
    assert page.locator("#adModal").count() == 0
    assert "Dupont Léa" in page.locator("#adRows").inner_text()
    assert errors == []
    page.close()


def test_a_file_without_the_columns_is_explained_and_a_model_is_offered(browser):
    page, errors = open_players(browser)
    page.click("#adImport")
    page.set_input_files("#adImpFile", files=[{"name": "x.csv", "mimeType": "text/csv", "buffer": b"Nom;Age\nA;12\n"}])
    page.wait_for_function("document.getElementById('adFormErr').textContent.length > 0")
    assert "Nom Prénom, Poste, Numéro" in page.locator("#adFormErr").inner_text()
    with page.expect_download() as d:
        page.click("#adImpModel")
    assert d.value.suggested_filename == "modele-joueurs.csv"
    assert errors == []
    page.close()


def test_a_number_taken_in_the_team_is_refused_before_import(browser):
    page, errors = open_players(browser)
    choose(page, "U18 F", "Nom;Poste;Numéro\nDupont Léa;Passeur;3\n".encode("utf-8"))
    assert "N° 3 déjà pris par Léa Martin" in page.locator(".ad-imp").inner_text()
    assert page.locator("#adFormOk").is_disabled()
    assert errors == []
    page.close()
