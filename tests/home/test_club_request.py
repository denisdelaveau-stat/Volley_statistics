"""The public page « Demande de création de club » (club-request.html, migration 029): the fields are checked before
anything is sent, the privacy acceptance is required, the hidden field of robots is sent along, the errors of the server
are explained, and the page sends the link of confirmation to the address itself: the club is created only when the
person clicks it (migration 034), no approval, no account to create."""
from helpers import ROOT, choose_page_language

UI_LANGUAGE = None
TEST_ROLE = None
PAGE = (ROOT / "club-request.html").as_uri()


def stub(answer):
    return ("window.__calls = []; window.__answer = %s; window.__otp = { error: null };"
            " window.supabase = { createClient: function () { return { rpc: function (n, a) {"
            " window.__calls.push([n, a]); return Promise.resolve(window.__answer); },"
            " auth: { signInWithOtp: function (a) { window.__calls.push(['otp', a]); return Promise.resolve(window.__otp); } } }; } };" % answer)


def open_page(browser, answer="{ data: null, error: null }"):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    # The test browser blanks the built-in key (local mode): a key stored on the device is used, as on a configured device.
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({ url: 'https://x.supabase.co', key: 'sb_publishable_test' }));")
    page.route("**/vendor/supabase/supabase.js", lambda r: r.fulfill(content_type="text/javascript", body=stub(answer)))
    page.goto(PAGE)
    return page, errors


def fill(page, name="Volley Club Exemple", city="Nice", email="responsable@exemple.fr", privacy=True):
    page.fill("#name", name)
    page.fill("#city", city)
    page.fill("#email", email)
    if privacy:
        page.check("#privacy")


def test_the_fields_and_the_acceptance_are_checked_before_sending(browser):
    page, errors = open_page(browser)
    page.click("#send")
    assert "nom du club" in page.locator("#err").inner_text()
    fill(page, email="pas-une-adresse")
    page.click("#send")
    assert "e-mail" in page.locator("#err").inner_text()
    page.fill("#email", "responsable@exemple.fr")
    page.uncheck("#privacy")
    page.click("#send")
    assert "confidentialité" in page.locator("#err").inner_text()
    assert page.evaluate("window.__calls") == []
    assert errors == []


def test_a_request_sends_the_link_of_confirmation_and_creates_nothing_by_itself(browser):
    page, errors = open_page(browser)
    fill(page)
    page.click("#send")
    page.wait_for_selector("#done", state="visible")
    page.wait_for_function("window.__calls.length === 2")
    calls = page.evaluate("window.__calls")
    assert calls[0] == ["request_club", {"p_name": "Volley Club Exemple", "p_city": "Nice",
        "p_email": "responsable@exemple.fr", "p_accept": True, "p_trap": ""}]
    assert calls[1][0] == "otp" and calls[1][1]["email"] == "responsable@exemple.fr"
    assert calls[1][1]["options"]["emailRedirectTo"].endswith("/admin.html?bienvenue=1")
    text = page.locator("#done").inner_text()
    assert "responsable@exemple.fr" in text and "votre club est créé à ce moment-là" in text
    assert page.locator("#done a.go").count() == 0, "no account to create at this stage"
    assert errors == []


def test_an_e_mail_that_did_not_leave_says_so_and_can_be_asked_again(browser):
    page, errors = open_page(browser)
    page.evaluate("window.__otp = { error: { message: 'rate limit' } }")
    fill(page)
    page.click("#send")
    page.wait_for_function("document.getElementById('mailErr').textContent.indexOf('pas parti') >= 0")
    assert "enregistrée" in page.locator("#mailErr").inner_text()
    page.evaluate("window.__otp = { error: null }; document.getElementById('resend').disabled = false")
    page.click("#resend")
    page.wait_for_function("window.__calls.filter(c => c[0] === 'otp').length === 2")
    assert page.locator("#mailErr").inner_text() == ""
    assert errors == []


def test_a_refusal_of_the_server_is_explained_and_the_form_stays(browser):
    page, errors = open_page(browser, "{ data: null, error: { message: 'TOO_MANY' } }")
    fill(page)
    page.click("#send")
    page.wait_for_function("document.getElementById('err').textContent.indexOf('Trop de demandes') >= 0")
    assert page.locator("#send").is_enabled() and page.locator("#ask").is_visible()
    assert errors == []


def test_the_page_follows_the_language_and_fits_the_phone(browser):
    page, errors = open_page(browser)
    choose_page_language(page, "en")
    assert "Club name" in page.locator("body").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    assert errors == []
