"""The page of an invitation link « Rejoindre un club » (rejoindre.html, UI-ADMIN-47, migration 037): it names the club
and the role, explains a link that is used, cancelled or expired, accepts the invitation of a signed-in account, and
lets a signed-out person sign in or create an account (15 or older, privacy accepted) before joining."""
from helpers import ROOT

UI_LANGUAGE = None
TEST_ROLE = None
PAGE = (ROOT / "rejoindre.html").as_uri()


def stub(state, signed):
    return ("window.__calls = []; window.__state = '%s'; window.__session = %s;"
            " window.supabase = { createClient: function () { return {"
            " rpc: function (n, a) { window.__calls.push([n, a]);"
            "   if (n === 'invitation_info') return Promise.resolve(window.__state === 'MISSING' ? { data: null, error: { message: 'NOT_FOUND' } }"
            "     : { data: { club: 'Club Alpha Volley', role: 'COACH', state: window.__state }, error: null });"
            "   return Promise.resolve({ data: 'c9', error: null }); },"
            " auth: {"
            " getSession: function () { return Promise.resolve({ data: { session: window.__session } }); },"
            " onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },"
            " signInWithPassword: function (a) { window.__calls.push(['signIn', a]); return Promise.resolve({ data: { session: { user: { id: 'u1', email: a.email } } }, error: null }); },"
            " signUp: function (a) { window.__calls.push(['signUp', a]); return Promise.resolve({ data: { user: { id: 'u2' }, session: null }, error: null }); },"
            " signOut: function () { window.__session = null; return Promise.resolve({ error: null }); },"
            " signInWithOtp: function (a) { window.__calls.push(['otp', a]); return Promise.resolve({ error: null }); } } }; } };"
            % (state, "{ user: { id: 'u1', email: 'marie@exemple.fr' } }" if signed else "null"))


def open_page(browser, state="VALID", signed=False, token="tok123"):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({ url: 'https://x.supabase.co', key: 'sb_publishable_test' }));")
    page.route("**/vendor/supabase/supabase.js", lambda r: r.fulfill(content_type="text/javascript", body=stub(state, signed)))
    page.route("**/index.html*", lambda r: r.fulfill(content_type="text/html", body="<title>app</title>"))
    page.goto(PAGE + ("#" + token if token else ""))
    return page, errors


def test_the_link_names_the_club_and_the_role(browser):
    page, errors = open_page(browser)
    page.wait_for_selector("#club:not([hidden])")
    assert "Club Alpha Volley" in page.locator("#club").inner_text() and "comme coach" in page.locator("#club").inner_text()
    assert page.locator("#paneOut").is_visible()
    assert errors == []


def test_a_used_cancelled_expired_or_unknown_link_is_explained(browser):
    for state, words in (("USED", "déjà servi"), ("REVOKED", "annulée"), ("EXPIRED", "expiré"), ("MISSING", "n’existe pas")):
        page, errors = open_page(browser, state=state)
        page.wait_for_function("document.getElementById('state').textContent.length > 0")
        assert words in page.locator("#state").inner_text()
        assert page.locator("#paneOut").is_hidden() and page.locator("#paneMe").is_hidden()
        assert errors == []
        page.close()


def test_a_link_without_token_is_explained(browser):
    page, errors = open_page(browser, token="")
    page.wait_for_function("document.getElementById('state').textContent.length > 0")
    assert "incomplet" in page.locator("#state").inner_text()
    assert errors == []


def test_a_signed_in_account_joins_and_opens_the_application(browser):
    page, errors = open_page(browser, signed=True)
    page.wait_for_selector("#paneMe:not([hidden])")
    assert "marie@exemple.fr" in page.locator("#paneMe").inner_text()
    page.click("#join")
    page.wait_for_url("**/index.html")
    assert errors == []


def test_signing_in_then_joins(browser):
    page, errors = open_page(browser)
    page.wait_for_selector("#paneOut:not([hidden])")
    page.fill("#email", "paul@exemple.fr")
    page.fill("#pass", "secret-du-test")
    page.click("#go")
    page.wait_for_url("**/index.html")
    assert errors == []


def test_creating_an_account_needs_the_age_and_the_privacy_acceptance(browser):
    page, errors = open_page(browser)
    page.wait_for_selector("#paneOut:not([hidden])")
    page.click("#tabUp")
    page.fill("#email", "paul@exemple.fr")
    page.fill("#pass", "un-mot-de-passe")
    page.click("#go")
    assert "15 ans" in page.locator("#err").inner_text()
    page.check("#age")
    page.click("#go")
    assert "confidentialité" in page.locator("#err").inner_text()
    page.check("#priv")
    page.click("#go")
    page.wait_for_selector("#note:not([hidden])")
    assert "confirmation" in page.locator("#note").inner_text()
    assert errors == []
