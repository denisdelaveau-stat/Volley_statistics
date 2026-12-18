"""New match wizard: choice between a local and a synchronized match (slice A2, mock-up A). A stub replaces supabase-js."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "home"))
from test_account import STUB  # noqa: E402
from helpers import APP_URI  # noqa: E402

LIBRARY = """() => localStorage.setItem('volleyCapture.library.v1', JSON.stringify({team:{
  'Antibes U18': {team:'Antibes U18', roster:[1,2,3,4,5,6,7,8], info:{
    1:{name:'Setter',pos:'setter'}, 2:{name:'Libero',pos:'libero'}, 3:{name:'OH 1',pos:'oh'}, 4:{name:'MB 1',pos:'mb'},
    5:{name:'OH 2',pos:'oh'}, 6:{name:'MB 2',pos:'mb'}, 7:{name:'Opposite',pos:'opp'}, 8:{name:'Reserve OH',pos:'oh'}}}}}))"""


def open_wizard(browser, configured=True, signed_in=False):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(STUB)
    if signed_in:
        page.add_init_script("window.__session = { user: { id: 'u1', email: 'coach@exemple.com' } };")
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    if configured:
        page.evaluate("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}))")
    page.evaluate(LIBRARY)
    page.reload()
    page.wait_for_timeout(250)
    page.click("#homeSetupCapture")
    page.click("#setupMatchCapture")
    page.click("#homeNew")
    page.click("#suNext")  # « Que vas-tu saisir ? » : COMPLET by default
    page.select_option("#suTeamSelect", "Antibes U18")
    page.fill("#suOpp", "Nice")
    return page, errors


def finish_wizard(page):
    page.click("#suNext")
    page.click("#suNext")
    for role, number in (("setter", 1), ("oh1", 3), ("mb1", 4), ("opp", 7), ("oh2", 5), ("mb2", 6), ("libero", 2)):
        page.click(f'[data-rotation-role="{role}"]')
        page.click(f'[data-lineup-player="{number}"]')
    page.click('[data-first="reception"]')
    page.click("#suNext")
    page.wait_for_timeout(400)
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1'))")


def test_without_configuration_the_choice_is_not_shown_and_the_match_is_local(browser):
    page, errors = open_wizard(browser, configured=False)
    assert page.locator("#suCapture").count() == 0
    assert finish_wizard(page)["capture"] == {"mode": "local"}
    assert errors == []


def test_signed_out_the_synchronized_button_is_disabled_and_the_match_is_local(browser):
    page, errors = open_wizard(browser)
    assert page.locator('[data-capture-mode="synchronized"]').is_disabled()
    assert page.locator('[data-capture-mode="local"]').get_attribute("aria-pressed") == "true"
    assert "Réglages" in page.locator("#suCapture").inner_text()
    assert finish_wizard(page)["capture"] == {"mode": "local"}
    assert errors == []


def test_signed_in_the_match_is_synchronized_by_default_with_its_server_identity(browser):
    page, errors = open_wizard(browser, signed_in=True)
    assert page.locator('[data-capture-mode="synchronized"]').get_attribute("aria-pressed") == "true"
    assert "environnement personnel" in page.locator("#suCapture").inner_text()
    assert page.input_value("#suOpp") == "Nice"
    match = finish_wizard(page)
    capture = match["capture"]
    assert capture["mode"] == "synchronized"
    assert capture["clubId"] == "club-1"
    assert len(capture["serverMatchId"]) == 36
    assert capture["clientId"].startswith("dev-")
    assert page.evaluate("localStorage.getItem('volleyLive.deviceId.v1')") == capture["clientId"]
    assert errors == []


def test_signed_in_the_user_can_still_choose_local(browser):
    page, errors = open_wizard(browser, signed_in=True)
    page.click('[data-capture-mode="local"]')
    assert page.locator('[data-capture-mode="local"]').get_attribute("aria-pressed") == "true"
    assert page.input_value("#suOpp") == "Nice"
    assert finish_wizard(page)["capture"] == {"mode": "local"}
    assert errors == []
