"""Account card of Settings and account pill of Home (js/sync-account-ui.js, slice A2). A stub replaces supabase-js."""
import json

from helpers import APP_URI

STUB = """
window.__session = null;
window.__authHandler = null;
window.__stub = { createClient: function () { return {
  auth: {
    getSession: async function () { return { data: { session: window.__session } }; },
    onAuthStateChange: function (fn) { window.__authHandler = fn; },
    signInWithPassword: async function (c) {
      if (c.password === 'wrong-pass') return { error: { message: 'Invalid login credentials' } };
      window.__session = { user: { id: 'u1', email: c.email } };
      window.__authHandler && window.__authHandler('SIGNED_IN', window.__session);
      return { data: { session: window.__session } };
    },
    signUp: async function (c) { return { data: { user: { id: 'u2' }, session: null } }; },
    resetPasswordForEmail: async function (email, o) { window.__reset = (window.__reset || []).concat([[email, o.redirectTo]]); return { data: {} }; },
    updateUser: async function (u) { window.__newPassword = u.password; return { data: { user: { id: 'u1' } } }; },
    signInWithOtp: async function (o) { window.__otp = (window.__otp || []).concat([o]); return { data: {} }; },
    signOut: async function () { window.__session = null; window.__authHandler && window.__authHandler('SIGNED_OUT', null); return {}; }
  },
  from: function () { return { select: function () { return { eq: function () { return { limit: async function () { return { data: [{ id: 'club-1' }] }; } }; } }; } }; }
}; } };
Object.defineProperty(window, 'supabase', { get: function () { return __stub; }, set: function () {}, configurable: true });
"""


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
    assert page.locator("[data-account-in]").count() == 1
    assert errors == []


def test_signed_out_card_asks_for_credentials_and_refuses_empty_ones(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    assert "Non connecté" in page.locator("#accountCard").inner_text()
    assert page.locator("#homeAccountPill").is_hidden()
    page.locator("[data-account-in]").click()
    assert "Saisis" in page.locator("#accMsg").inner_text()
    assert errors == []


def test_sign_in_shows_the_account_and_the_home_pill_then_sign_out_hides_them(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    page.fill("#accEmail", "coach@exemple.com")
    page.fill("#accPassword", "wrong-pass")
    page.locator("[data-account-in]").click()
    page.wait_for_timeout(150)
    assert "Invalid login credentials" in page.locator("#accMsg").inner_text()
    assert page.locator("#accEmail").input_value() == "coach@exemple.com"
    page.fill("#accPassword", "good-password")
    page.locator("[data-account-in]").click()
    page.wait_for_timeout(200)
    assert page.locator("[data-account-email]").inner_text() == "coach@exemple.com"
    assert "PROFIL INDIVIDUEL" in page.locator("#accountCard").inner_text()
    page.locator("#settingsBack").click()
    assert page.locator("#homeAccountPill").is_visible()
    assert "coach@exemple.com" in page.locator("#homeAccountPill").get_attribute("title")
    page.locator("#homeAccountPill").click()
    assert page.locator("#settingsScreen").is_visible()
    page.locator("[data-account-out]").click()
    page.wait_for_timeout(150)
    assert "Non connecté" in page.locator("#accountCard").inner_text()
    assert page.locator("#homeAccountPill").is_hidden()
    assert errors == []


def test_sign_up_with_confirmation_tells_the_user_to_confirm_the_e_mail(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    page.fill("#accEmail", "new@exemple.com")
    page.fill("#accPassword", "good-password")
    page.locator("#accAge").check()
    page.locator("[data-account-up]").click()
    page.wait_for_timeout(150)
    assert "Confirme" in page.locator("#accMsg").inner_text()
    assert page.locator("#homeAccountPill").is_hidden()
    assert errors == []


def test_card_fits_a_phone_and_an_ipad_without_horizontal_scroll(browser):
    for width, height in ((390, 844), (820, 1180)):
        page, errors = open_app(browser, width=width, height=height)
        page.locator("#homeSettings").click()
        overflow = page.locator("#accountCard").evaluate("e => e.scrollWidth - e.clientWidth")
        assert overflow <= 0
        assert errors == []
        page.close()


def test_a_link_by_e_mail_needs_the_box_and_an_address_then_says_where_it_went(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    link = page.locator("[data-account-link]")
    assert link.inner_text() == "RECEVOIR UN LIEN PAR E-MAIL"
    assert link.is_disabled()
    # The link comes first, the password under it.
    order = page.evaluate("[...document.querySelectorAll('#accEmail, #accAge, [data-account-link], #accPassword, [data-account-in]')].map(e => e.id || e.getAttribute('data-account-link') !== null && 'link' || 'in')")
    assert order == ["accEmail", "accAge", "link", "accPassword", "in"]
    page.locator("#accAge").check()
    assert link.is_enabled()
    link.click()
    assert "adresse e-mail" in page.locator("#accMsg").inner_text()
    page.fill("#accEmail", "fan@exemple.com")
    page.locator("[data-account-link]").click()
    page.wait_for_timeout(150)
    otp = page.evaluate("window.__otp")
    assert len(otp) == 1 and otp[0]["email"] == "fan@exemple.com"
    assert otp[0]["options"]["emailRedirectTo"].endswith("/index.html")
    assert "Lien envoyé à fan@exemple.com" in page.locator("#accMsg").inner_text()
    assert errors == []


def test_forgot_password_sends_the_reset_e_mail_to_the_typed_address(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    page.locator("[data-account-forgot]").click()
    assert "Saisis ton adresse" in page.locator("#accMsg").inner_text()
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
    page.fill("#accEmail", "coach@club.fr")
    page.fill("#accPassword", "password1")
    page.locator("[data-account-in]").click()
    page.locator("[data-account-pw]").wait_for(state="visible")
    page.locator("[data-account-pw]").click()
    assert page.locator("#accNewPw").is_visible()
    page.locator("[data-account-pw-cancel]").click()
    assert page.locator("#accNewPw").count() == 0
    assert page.locator("[data-account-pw]").is_visible()
    assert page.evaluate("window.__newPassword") is None
    assert errors == []
