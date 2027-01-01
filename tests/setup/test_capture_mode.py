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


# Storage quota of the club (migration 015, UI-WIZARD-13, mock-up A of 2026-12-21).
def storage_stub(used, quota=200):
    return (
        "(function () { var cc = __stub.createClient; __stub.createClient = function () { var c = cc(), rpc = c.rpc;"
        " c.rpc = function (name, args) { if (name === 'club_storage')"
        f" return Promise.resolve({{ data: {{ used: {used}, quota: {quota} }} }});"
        " return rpc ? rpc.apply(c, arguments) : new Promise(function () {}); };"  # no answer: the sync waits
        " return c; }; })();"
    )


def test_below_80_percent_nothing_is_said(browser):
    page, errors = open_wizard(browser, signed_in=True, init=storage_stub(150))
    page.wait_for_timeout(200)
    assert page.locator(".su-quota").count() == 0
    assert page.locator('[data-capture-mode="synchronized"]').get_attribute("aria-pressed") == "true"
    assert errors == []


def test_from_80_percent_the_card_warns_and_the_match_stays_synchronized(browser):
    page, errors = open_wizard(browser, signed_in=True, init=storage_stub(164))
    page.locator(".su-quota").wait_for()
    text = page.locator(".su-quota").inner_text()
    assert "164 / 200 matchs" in text and "bibliothèque" in text
    assert page.locator(".su-quota.full").count() == 0
    assert page.input_value("#suOpp") == "Nice"
    assert finish_wizard(page)["capture"]["mode"] == "synchronized"
    assert errors == []


def test_when_the_club_is_full_the_match_is_local_and_the_card_says_what_to_do(browser):
    page, errors = open_wizard(browser, signed_in=True, init=storage_stub(200))
    page.locator(".su-quota.full").wait_for()
    sync = page.locator('[data-capture-mode="synchronized"]')
    assert sync.is_disabled() and "limite atteinte" in sync.inner_text()
    assert page.locator('[data-capture-mode="local"]').get_attribute("aria-pressed") == "true"
    text = page.locator(".su-quota").inner_text()
    assert "Stockage du club plein : 200 / 200 matchs." in text
    assert "LOCAL" in text and "administrateur" in text
    assert page.input_value("#suOpp") == "Nice"
    assert finish_wizard(page)["capture"] == {"mode": "local"}
    assert errors == []


def test_the_quota_arrives_while_the_opponent_is_typed(browser):
    """The screen is drawn again with the warning: the field keeps its text, its focus and its cursor."""
    stub = storage_stub(164).replace("return Promise.resolve({ data:", "return new Promise(ok => { window.__quota = () => ok({ data:").replace("} });", "} }); });", 1)
    page, errors = open_wizard(browser, signed_in=True, init=stub)
    page.fill("#suOpp", "")
    page.locator("#suOpp").press_sequentially("Le ")
    page.wait_for_function("!!window.__quota")
    page.evaluate("window.__quota()")
    page.locator(".su-quota").wait_for()
    page.keyboard.type("Cannet")
    assert page.input_value("#suOpp") == "Le Cannet"
    assert errors == []
