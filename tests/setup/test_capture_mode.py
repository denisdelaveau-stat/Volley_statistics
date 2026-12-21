"""New match wizard: choice between a local and a synchronized match (slice A2, mock-up A). A stub replaces supabase-js."""
from setup_support import finish_wizard, open_wizard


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
