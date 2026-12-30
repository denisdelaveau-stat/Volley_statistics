"""The public page « Connexion » (connexion.html, UI-ADMIN-42): sign in (password, link by e-mail), sign up as a club
(leads to the club request) or as an individual (15+ box and privacy acceptance), and the redirection after the
sign-in: the console for a person who manages a club, the application for the others."""
from helpers import ROOT

UI_LANGUAGE = None
TEST_ROLE = None
PAGE = (ROOT / "connexion.html").as_uri()


def stub(clubs):
    return ("window.__calls = []; window.__clubs = %s;"
            " window.supabase = { createClient: function () { return {"
            " rpc: function (n, a) { window.__calls.push([n, a]); return Promise.resolve({ data: window.__clubs, error: null }); },"
            " auth: {"
            " getSession: function () { return Promise.resolve({ data: { session: null } }); },"
            " onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },"
            " signInWithPassword: function (a) { window.__calls.push(['signIn', a]); return Promise.resolve(a.password === 'bon-mot-de-passe'"
            " ? { data: { session: { user: { id: 'u1', email: a.email } } }, error: null } : { data: {}, error: { message: a.password === 'pas-confirme' ? 'Email not confirmed' : 'Invalid login' } }); },"
            " signUp: function (a) { window.__calls.push(['signUp', a]); return Promise.resolve({ data: { user: { id: 'u2' }, session: null }, error: null }); },"
            " resend: function (a) { window.__calls.push(['resend', a]); return Promise.resolve({ error: null }); },"
            " signInWithOtp: function (a) { window.__calls.push(['otp', a]); return Promise.resolve({ error: null }); },"
            " resetPasswordForEmail: function (e, o) { window.__calls.push(['reset', e]); return Promise.resolve({ error: null }); } } }; } };" % clubs)


def open_page(browser, clubs="[]"):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({ url: 'https://x.supabase.co', key: 'sb_publishable_test' }));")
    page.route("**/vendor/supabase/supabase.js", lambda r: r.fulfill(content_type="text/javascript", body=stub(clubs)))
    page.route("**/admin.html*", lambda r: r.fulfill(content_type="text/html", body="<title>console</title>"))
    page.route("**/index.html*", lambda r: r.fulfill(content_type="text/html", body="<title>app</title>"))
    page.goto(PAGE)
    return page, errors


def test_a_wrong_password_is_explained_and_nothing_opens(browser):
    page, errors = open_page(browser)
    page.fill("#inEmail", "pas-une-adresse")
    page.click("#inGo")
    assert "e-mail" in page.locator("#inErr").inner_text()
    page.fill("#inEmail", "marie@exemple.fr")
    page.fill("#inPass", "mauvais")
    page.click("#inGo")
    page.wait_for_function("document.getElementById('inErr').textContent.indexOf('incorrect') >= 0")
    assert page.url == PAGE
    assert errors == []


def test_a_person_who_manages_a_club_arrives_on_the_console(browser):
    page, errors = open_page(browser, clubs="[{ id: 'c1', name: 'Club Alpha Volley' }]")
    page.fill("#inEmail", "marie@exemple.fr")
    page.fill("#inPass", "bon-mot-de-passe")
    page.click("#inGo")
    page.wait_for_url("**/admin.html")
    assert errors == []


def test_a_person_without_club_arrives_in_the_application(browser):
    page, errors = open_page(browser)
    page.fill("#inEmail", "marie@exemple.fr")
    page.fill("#inPass", "bon-mot-de-passe")
    page.click("#inGo")
    page.wait_for_url("**/index.html")
    assert errors == []


def test_the_link_by_e_mail_and_the_reset_need_an_address(browser):
    page, errors = open_page(browser)
    page.click("#inLink")
    assert "e-mail" in page.locator("#inErr").inner_text()
    page.fill("#inEmail", "marie@exemple.fr")
    page.click("#inLink")
    page.wait_for_selector("#inNote", state="visible")
    page.click("#inForgot")
    page.wait_for_function("window.__calls.some(function (c) { return c[0] === 'reset'; })")
    assert errors == []


def test_signing_up_as_a_club_leads_to_the_club_request(browser):
    page, errors = open_page(browser)
    page.click("#tabUp")
    assert page.locator("#formSolo").is_hidden()
    page.click("#kClub")
    assert page.locator("#clubGo a").get_attribute("href") == "club-request.html"
    assert page.locator("#clubGo").is_visible()
    assert errors == []


def test_signing_up_as_an_individual_needs_the_age_and_the_privacy_acceptance(browser):
    page, errors = open_page(browser)
    page.click("#tabUp")
    page.click("#kSolo")
    page.fill("#upEmail", "paul@exemple.fr")
    page.fill("#upPass", "court")
    page.click("#upGo")
    assert "8 caractères" in page.locator("#upErr").inner_text()
    page.fill("#upPass", "un-mot-de-passe")
    page.click("#upGo")
    assert "15 ans" in page.locator("#upErr").inner_text()
    page.check("#upAge")
    page.click("#upGo")
    assert "confidentialité" in page.locator("#upErr").inner_text()
    page.check("#upPriv")
    page.click("#upGo")
    page.wait_for_selector("#paneConf", state="visible")
    assert page.locator("#cfEmail").inner_text() == "paul@exemple.fr"
    assert "avant" in page.locator("#paneConf").inner_text() and page.url == PAGE, "not signed in before the confirmation"
    sent = [c[1] for c in page.evaluate("window.__calls") if c[0] == "signUp"]
    assert (sent[0]["email"], sent[0]["password"]) == ("paul@exemple.fr", "un-mot-de-passe")
    assert sent[0]["options"]["emailRedirectTo"].endswith("/connexion.html")
    # The address had a typing error: back to the form, which can be sent again.
    page.click("#cfFix")
    assert page.locator("#formSolo").is_visible() and page.locator("#upGo").is_enabled()
    assert errors == []


def test_an_address_not_confirmed_is_not_signed_in_and_the_e_mail_is_sent_again(browser):
    page, errors = open_page(browser)
    page.fill("#inEmail", "paul@exemple.fr")
    page.fill("#inPass", "pas-confirme")
    page.click("#inGo")
    page.wait_for_selector("#paneConf", state="visible")
    assert "incorrect" not in page.locator("main").inner_text(), "the password is right: only the address is missing"
    page.click("#cfAgain")
    page.wait_for_selector("#cfNote", state="visible")
    again = [c[1] for c in page.evaluate("window.__calls") if c[0] == "resend"]
    assert again[0]["type"] == "signup" and again[0]["email"] == "paul@exemple.fr"
    assert page.locator("#cfAgain").is_disabled(), "one e-mail at a time"
    page.click("#cfIn")
    assert page.locator("#inEmail").input_value() == "paul@exemple.fr"
    assert errors == []


def test_the_link_opened_on_another_device_says_what_to_do(browser):
    page, errors = open_page(browser)
    page.goto(PAGE + "?code=abc")
    page.wait_for_selector("#inNote", state="visible")
    assert "confirmée" in page.locator("#inNote").inner_text()
    page.goto(PAGE + "?error=access_denied&error_code=otp_expired")
    page.wait_for_selector("#inNote", state="visible")
    assert "plus valable" in page.locator("#inNote").inner_text()
    assert errors == []
