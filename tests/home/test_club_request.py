"""The public page « Demande de création de club » (club-request.html, migration 029): the fields are checked before
anything is sent, the privacy acceptance is required, the hidden field of robots is sent along, the errors of the server
are explained, and the confirmation says the request waits for the approval: an e-mail with the link will come, no account to create."""
from helpers import ROOT

UI_LANGUAGE = None
TEST_ROLE = None
PAGE = (ROOT / "club-request.html").as_uri()


def stub(answer):
    return ("window.__calls = []; window.__answer = %s; window.supabase = { createClient: function () { return { rpc: function (n, a) {"
            " window.__calls.push([n, a]); return Promise.resolve(window.__answer); } }; } };" % answer)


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


def test_a_request_is_sent_and_the_person_waits_for_the_e_mail_of_the_approval(browser):
    page, errors = open_page(browser)
    fill(page)
    page.click("#send")
    page.wait_for_selector("#done", state="visible")
    assert page.evaluate("window.__calls") == [["request_club", {"p_name": "Volley Club Exemple", "p_city": "Nice",
        "p_email": "responsable@exemple.fr", "p_accept": True, "p_trap": ""}]]
    assert "responsable@exemple.fr" in page.locator("#done").inner_text()
    text = page.locator("#done").inner_text()
    assert "tu recevras un e-mail" in text and "rien d’autre à faire" in text.lower()
    assert page.locator("#done a.go").count() == 0, "no account to create at this stage"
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
    page.click("[data-lang=en]")
    assert "Club name" in page.locator("body").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    assert errors == []
