"""Team Management coverage retained under Setup & Capture in v1.26.0."""
from pathlib import Path

from helpers import APP_URI, CACHE_NAME, compact_css

UI_LANGUAGE = "en"  # assertions below use the English interface


ROOT = Path(__file__).resolve().parents[2]


def open_team_management(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(APP_URI)
    page.evaluate("localStorage.clear()")
    page.reload()
    page.click("#homeSetupCapture"); page.click("#setupTeamManagement")
    return page, errors


def test_team_management_shell_matches_requested_information_architecture(browser):
    page, errors = open_team_management(browser)
    assert " ".join(page.locator("#teamsTitle").inner_text().split()) == "TEAM MANAGEMENT"
    assert page.locator("#teamNew").is_visible()
    assert page.locator("#teamNew").inner_text().startswith("＋\nNEW TEAM")
    assert page.locator("#teamOverview").inner_text().find("REGISTERED TEAMS") > 0
    assert page.locator("#teamImport").is_visible()
    assert "Number, Name, Position" in page.locator("#teamImport").inner_text()
    assert page.locator("#teamCsvFile").get_attribute("accept") == ".csv,text/csv"
    assert page.locator("#teamsBack").get_attribute("aria-label") == "Back to Setup and Capture"
    page.click("#teamsBack")
    assert page.locator("#setupCaptureScreen").is_visible()
    assert page.evaluate("document.activeElement.id") == "setupTeamManagement"
    assert not errors
    page.close()


def test_add_validate_sort_save_and_reopen_team(browser):
    page, errors = open_team_management(browser)
    page.click("#teamNew")
    page.click("#teamAdd")
    # Passe 1.0 S27 T3: the error under the field, the field marked invalid.
    assert "The number must be" in page.locator("#teamPlayerNumberError").inner_text()
    assert page.locator("#teamPlayerNumber").get_attribute("aria-invalid") == "true"
    page.fill("#teamPlayerNumber", "4")
    assert page.locator("#teamPlayerNumberError").count() == 0

    players = [(12, "Zoé Martin", "oh"), (3, "Alice Bernard", "setter"), (8, "Marc Durand", "mb")]
    for number, name, position in players:
        page.fill("#teamPlayerNumber", str(number))
        page.fill("#teamPlayerName", name)
        page.select_option("#teamPlayerPosition", position)
        page.click("#teamAdd")

    assert page.locator("#teamRoster .tm-player-row").count() == 3
    assert page.locator("#teamRoster .tm-player-number").all_inner_texts() == ["3", "8", "12"]
    page.click('[data-team-sort="name"]')
    assert page.locator("#teamRoster .tm-player-name strong").all_inner_texts() == ["Alice Bernard", "Marc Durand", "Zoé Martin"]
    page.click('[data-team-sort="pos"]')
    assert page.locator("#teamRoster .tm-role-pill").all_inner_texts() == ["S", "OH", "MB"]
    # S27 T6: the position in words under the name.
    assert page.locator("#teamRoster .tm-player-name small").first.inner_text() == "Setter"
    # S27 T7: touching a player fills the form; the button saves the change.
    page.click('#teamRoster [data-team-player="8"]')
    assert page.locator("#teamPlayerName").input_value() == "Marc Durand"
    assert page.locator("#teamAdd").inner_text() == "✓ SAVE"
    page.fill("#teamPlayerName", "Marc Duval")
    page.click("#teamAdd")
    assert page.locator('#teamRoster [data-team-player="8"] strong').inner_text() == "Marc Duval"
    assert page.locator("#teamRoster .tm-player-row").count() == 3
    assert page.locator("#teamAdd").inner_text() == "+ ADD"

    page.fill("#teamName", "Cannes Espoir")
    page.click("#teamsSave")
    page.wait_for_function("() => !document.querySelector('#teamOverview').hidden")
    assert page.locator('[data-team-open="Cannes Espoir"]').is_visible()
    page.click('[data-team-open="Cannes Espoir"]')
    assert page.locator("#teamName").input_value() == "Cannes Espoir"
    assert page.locator("#teamRoster .tm-player-row").count() == 3
    # S27 T1: one back button; in a team it goes back to the list.
    assert page.locator("#teamsBackLabel").inner_text() == "TEAMS"
    page.click("#teamsBack")
    assert page.locator("#teamOverview").is_visible()
    assert page.locator("#teamsBackLabel").inner_text() == "SETUP"
    assert not errors
    page.close()


def test_csv_import_maps_french_headers_and_roles(browser):
    page, errors = open_team_management(browser)
    csv = "Numero;Nom;Poste\n1;Lina Petit;Passeur\n9;Eva Roux;Libéro\n14;Nora Blanc;Pointue\n"
    page.locator("#teamCsvFile").set_input_files({
        "name": "Equipe_Azur.csv",
        "mimeType": "text/csv",
        "buffer": csv.encode("utf-8"),
    })
    page.wait_for_function("() => !document.querySelector('#teamEditor').hidden")
    assert page.locator("#teamName").input_value() == "Equipe Azur"
    assert page.locator("#teamRoster .tm-player-row").count() == 3
    assert page.locator("#teamRoster .tm-role-pill").all_inner_texts() == ["S", "L", "OPP"]
    assert "3 players imported" in page.locator("#teamsMsg").inner_text()
    assert not errors
    page.close()


def test_offline_shell_includes_team_management_styles():
    service_worker = (ROOT / "sw.js").read_text(encoding="utf-8")
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    css = (ROOT / "team-management.css").read_text(encoding="utf-8")
    assert CACHE_NAME in service_worker
    assert "team-management.css" in service_worker
    assert '<link rel="stylesheet" href="team-management.css">' in index
    assert compact_css("--tm-cyan:#12d7f2") in compact_css(css)
    assert ".tm-new-card" in css
