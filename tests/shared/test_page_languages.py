"""The public pages in the 9 languages (SYS-I18N-17): connexion, rejoindre, club-request, aide and privacy open in the
language asked (?lang=), every English block is replaced, nothing spills out of an iPhone 13. The texts themselves
are checked by tests/unit/page-i18n.test.js."""
import pytest

from helpers import ROOT

UI_LANGUAGE = None
TEST_ROLE = None
PAGES = ["connexion.html", "rejoindre.html", "club-request.html", "aide.html", "privacy.html"]
CODES = ["de", "it", "es", "pl", "el", "tr", "nl"]
STUB = ("window.supabase = { createClient: function () { return { rpc: function () { return Promise.resolve({ data: null, error: null }); },"
        " auth: { getSession: function () { return Promise.resolve({ data: { session: null } }); },"
        " onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; } } }; } };")


@pytest.mark.parametrize("code", CODES)
def test_each_public_page_opens_in_the_language_and_fits_an_iphone_13(browser, code):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/vendor/supabase/supabase.js", lambda r: r.fulfill(content_type="text/javascript", body=STUB))
    for name in PAGES:
        page.goto((ROOT / name).as_uri() + "?lang=" + code)
        page.wait_for_timeout(250)
        assert page.evaluate("document.documentElement.lang") == code, name
        left = page.evaluate("""() => [...document.querySelectorAll('body [lang="en"]')]
            .filter(e => !e.parentElement.closest('[lang="en"]')).map(e => e.textContent.trim().slice(0, 50))""")
        assert left == [], (name, left)
        assert page.evaluate("document.documentElement.scrollWidth <= 390"), name
    assert errors == []
    page.close()
