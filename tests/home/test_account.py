"""Account card of Settings and account pill of Home (js/sync-account-ui.js, slice A2). A stub replaces supabase-js."""
import json

from account_support import STUB, unfold_account, unfold_when_folded
from helpers import APP_URI


def open_app(browser, configured=True, width=390, height=844):
    page = browser.new_page(viewport={"width": width, "height": height})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(STUB)
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    if configured:
        page.evaluate("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}))")
    page.reload()
    page.wait_for_timeout(200)
    return page, errors


def test_without_configuration_the_card_says_matches_stay_local(browser):
    page, errors = open_app(browser, configured=False)
    page.locator("#homeSettings").click()
    card = page.locator("#accountCard")
    assert card.count() == 1
    assert "locaux" in card.inner_text()
    assert page.locator("[data-account-in]").count() == 0
    assert page.locator("#homeAccountPill").is_hidden()
    assert errors == []


def test_unconfigured_card_saves_the_public_key_and_refuses_a_secret_one(browser):
    page, errors = open_app(browser, configured=False)
    page.locator("#homeSettings").click()
    unfold_account(page)
    page.locator("[data-account-cfg]").click()
    assert "Saisis" in page.locator("#accMsg").inner_text()
    page.fill("#accCfgKey", "sb_secret_abc")
    page.locator("[data-account-cfg]").click()
    assert "secrète" in page.locator("#accMsg").inner_text()
    assert page.evaluate("localStorage.getItem('volleyLive.syncConfig.v1')") is None
    page.fill("#accCfgKey", "sb_publishable_test")
    with page.expect_navigation():
        page.locator("[data-account-cfg]").click()
    stored = json.loads(page.evaluate("localStorage.getItem('volleyLive.syncConfig.v1')"))
    assert stored["key"] == "sb_publishable_test" and stored["url"].startswith("https://")
    page.locator("#homeSettings").click()
    unfold_account(page)
    assert page.locator("[data-account-in]").count() == 1
    assert errors == []


def test_signed_out_card_asks_for_credentials_and_refuses_empty_ones(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    unfold_account(page)
    assert "Non connecté" in page.locator("#accountCard").inner_text()
    assert page.locator("#homeAccountPill").is_hidden()
    page.locator("[data-account-in]").click()
    assert "Saisis" in page.locator("#accMsg").inner_text()
    assert errors == []


def test_sign_in_shows_the_account_and_the_home_pill_then_sign_out_hides_them(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    unfold_account(page)
    page.fill("#accEmail", "coach@exemple.com")
    page.fill("#accPassword", "wrong-pass")
    page.locator("[data-account-in]").click()
    page.wait_for_timeout(150)
    assert "Invalid login credentials" in page.locator("#accMsg").inner_text()
    assert page.locator("#accEmail").input_value() == "coach@exemple.com"
    page.fill("#accPassword", "good-password")
    page.locator("[data-account-in]").click()
    unfold_when_folded(page)
    assert page.locator("[data-account-email]").inner_text() == "coach@exemple.com"
    assert "PROFIL INDIVIDUEL" in page.locator("#accountCard").inner_text()
    page.locator("#settingsBack").click()
    assert page.locator("#homeAccountPill").is_visible()
    assert "coach@exemple.com" in page.locator("#homeAccountPill").get_attribute("title")
    page.locator("#homeAccountPill").click()
    assert page.locator("#settingsScreen").is_visible()
    unfold_account(page)
    page.locator("[data-account-out]").click()
    page.wait_for_timeout(150)
    assert "Non connecté" in page.locator("#accountCard").inner_text()
    assert page.locator("#homeAccountPill").is_hidden()
    assert errors == []


def test_sign_up_with_confirmation_tells_the_user_to_confirm_the_e_mail(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    unfold_account(page)
    page.fill("#accEmail", "new@exemple.com")
    page.fill("#accPassword", "good-password")
    page.locator("#accAge").check()
    page.locator("[data-account-up]").click()
    page.wait_for_timeout(150)
    assert "En attente de validation" in page.locator("#accountCard").inner_text()
    assert page.locator("#homeAccountPill").is_hidden()
    assert errors == []


def test_card_fits_a_phone_and_an_ipad_without_horizontal_scroll(browser):
    for width, height in ((390, 844), (820, 1180)):
        page, errors = open_app(browser, width=width, height=height)
        page.locator("#homeSettings").click()
        unfold_account(page)
        overflow = page.locator("#accountCard").evaluate("e => e.scrollWidth - e.clientWidth")
        assert overflow <= 0
        assert errors == []
        page.close()


def test_the_account_card_has_no_link_by_e_mail_button_only_the_password_form(browser):
    # UI-HOME-26 (2026-12-28): the card of Settings has no « RECEVOIR UN LIEN PAR E-MAIL » (the link stays in the sheet of
    # the spectator who follows a team); e-mail, the 15-year box, the password, then the two buttons
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    unfold_account(page)
    assert page.locator("[data-account-link]").count() == 0
    assert "LIEN PAR E-MAIL" not in page.locator("#accountCard").inner_text().upper()
    order = page.evaluate("[...document.querySelectorAll('#accEmail, #accAge, #accPassword, [data-account-in], [data-account-up]')].map(e => e.id || (e.hasAttribute('data-account-in') ? 'in' : 'up'))")
    assert order == ["accEmail", "accAge", "accPassword", "in", "up"]
    assert page.locator("[data-account-up]").is_disabled(), "creating an account needs the box"
    page.locator("#accAge").check()
    assert page.locator("[data-account-up]").is_enabled()
    assert page.evaluate("window.__otp") is None
    assert errors == []
    page.close()


def test_forgot_password_sends_the_reset_e_mail_to_the_typed_address(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    unfold_account(page)
    page.locator("[data-account-forgot]").click()
    assert "Saisissez votre adresse" in page.locator("#accMsg").inner_text()
    page.fill("#accEmail", "coach@club.fr")
    page.locator("[data-account-forgot]").click()
    page.wait_for_function("document.getElementById('accMsg').textContent.indexOf('E-mail envoyé') >= 0")
    sent = page.evaluate("window.__reset")
    assert sent[0][0] == "coach@club.fr" and sent[0][1].endswith("index.html")
    assert errors == []


def test_back_from_the_reset_link_settings_open_on_the_new_password(browser):
    page, errors = open_app(browser)
    page.evaluate(
        "window.__authHandler('PASSWORD_RECOVERY', {user: {id: 'u1', email: 'coach@club.fr'}})"
    )
    box = page.locator("#accNewPw")
    box.wait_for(state="visible")
    assert page.locator("#settingsScreen").is_visible()
    assert page.locator("[data-account-pw]").is_hidden()
    page.fill("#accNewPassword", "court")
    page.locator("[data-account-pw-save]").click()
    assert "8 caractères" in page.locator("#accMsg").inner_text()
    page.fill("#accNewPassword", "nouveau-123")
    page.fill("#accNewPassword2", "nouveau-124")
    page.locator("[data-account-pw-save]").click()
    assert "pas identiques" in page.locator("#accMsg").inner_text()
    assert page.locator("#accNewPassword").input_value() == "nouveau-123"
    page.fill("#accNewPassword2", "nouveau-123")
    page.locator("[data-account-pw-save]").click()
    page.wait_for_function("document.getElementById('accMsg').textContent.indexOf('enregistré') >= 0")
    assert page.evaluate("window.__newPassword") == "nouveau-123"
    assert page.locator("#accNewPw").count() == 0
    assert errors == []


def test_signed_in_the_password_can_be_changed_or_the_box_cancelled(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    unfold_account(page)
    page.fill("#accEmail", "coach@club.fr")
    page.fill("#accPassword", "password1")
    page.locator("[data-account-in]").click()
    unfold_when_folded(page)
    page.locator("[data-account-pw]").wait_for(state="visible")
    page.locator("[data-account-pw]").click()
    assert page.locator("#accNewPw").is_visible()
    page.locator("[data-account-pw-cancel]").click()
    assert page.locator("#accNewPw").count() == 0
    assert page.locator("[data-account-pw]").is_visible()
    assert page.evaluate("window.__newPassword") is None
    assert errors == []


def test_the_account_card_is_one_line_until_it_is_opened(browser):
    # UI-HOME-31 (variant A, 2026-12-28): folded to one line; a tap shows the form; it opens by itself when it has a message
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    card = page.locator("#accountCard")
    assert card.bounding_box()["height"] < 90, "one line, not a quarter of the page"
    assert "Non connecté" in card.inner_text() and "Se connecter" in card.inner_text()
    assert page.locator("#accEmail").count() == 0
    page.locator("[data-account-fold]").click()
    assert page.locator("#accEmail").is_visible() and page.locator("[data-account-fold]").get_attribute("aria-expanded") == "true"
    page.locator("[data-account-in]").click()  # empty fields: the message keeps the card open
    page.wait_for_timeout(150)
    assert page.locator("#accMsg").inner_text() != ""
    page.fill("#accEmail", "coach@exemple.com")
    page.fill("#accPassword", "good-password")
    page.locator("[data-account-in]").click()
    page.wait_for_timeout(250)
    assert page.locator("#accEmail").count() == 0, "folded again once signed in"
    assert "coach@exemple.com" in card.inner_text() and "Gérer" in card.inner_text()
    assert card.bounding_box()["height"] < 90
    page.locator("[data-account-fold]").click()
    assert "PROFIL INDIVIDUEL" in card.inner_text()
    assert errors == []
    page.close()


def test_an_address_not_confirmed_is_not_signed_in_and_the_card_sends_the_e_mail_again(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    unfold_account(page)
    page.fill("#accEmail", "paul@exemple.fr")
    page.fill("#accPassword", "unconfirmed")
    page.locator("[data-account-in]").click()
    page.wait_for_selector("[data-account-resend]")
    assert "Adresse à confirmer" in page.locator("#accMsg").inner_text()
    page.locator("[data-account-resend]").click()
    page.wait_for_function("(window.__resent || []).length === 1")
    assert page.evaluate("window.__resent[0].email") == "paul@exemple.fr"
    page.wait_for_function("/renvoyé à paul@exemple.fr/.test(document.getElementById('accMsg').innerText)")
    assert page.evaluate("VolleyRole.current()") == "spectator"
    assert errors == []


def test_a_sign_up_waits_for_the_validation_by_e_mail_until_the_sign_in(browser):
    """Product owner, 2026-12-30: the app says it as long as the address is not confirmed, after a reload too."""
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    unfold_account(page)
    page.fill("#accEmail", "paul@exemple.fr")
    page.fill("#accPassword", "motdepasse")
    page.locator("#accAge").check()
    page.locator("[data-account-up]").click()
    page.wait_for_selector("[data-account-resend]")
    page.reload()
    page.wait_for_function("/E-MAIL À VALIDER/.test(document.getElementById('homeAccountPill').innerText)")
    assert page.locator("#homeAccountPill").is_visible()
    page.locator("#homeSettings").click()
    fold = page.locator("[data-account-fold]").inner_text()
    assert "En attente de validation (e‑mail)" in fold and "paul@exemple.fr" in fold
    # The link of the e-mail signs in: nothing waits any more.
    page.evaluate("VolleyAccount.signIn('paul@exemple.fr', 'motdepasse')")
    page.wait_for_function("!/attente/.test(document.querySelector('[data-account-fold]').innerText)")
    assert page.evaluate("localStorage.getItem('volleyLive.pendingEmail.v1')") is None
    assert errors == []
