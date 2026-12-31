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
            "   if (n === 'invitation_preview') return Promise.resolve({ data: { club: 'Club Alpha Volley', role: 'COACH', first_name: null, invited_by: null, teams: [] }, error: null });"
            "   return Promise.resolve({ data: 'c9', error: null }); },"
            " auth: {"
            " getSession: function () { return Promise.resolve({ data: { session: window.__session } }); },"
            " onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },"
            " signInWithPassword: function (a) { window.__calls.push(['signIn', a]); return Promise.resolve({ data: { session: { user: { id: 'u1', email: a.email } } }, error: null }); },"
            " signUp: function (a) { window.__calls.push(['signUp', a]); return Promise.resolve({ data: { user: { id: 'u2' }, session: null }, error: null }); },"
            " signOut: function () { window.__session = null; return Promise.resolve({ error: null }); },"
            " signInWithOtp: function (a) { window.__calls.push(['otp', a]); return Promise.resolve({ error: null }); } } }; } };"
            % (state, "{ user: { id: 'u1', email: 'marie@exemple.fr' } }" if signed else "null"))


def accept(page):
    """The person first sees what the invitation offers (migration 047), then accepts."""
    page.wait_for_selector("#welcome:not([hidden])")
    assert page.locator("#wRefuse").is_visible()
    page.click("#wGo")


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
    accept(page)
    page.wait_for_url("**/index.html")
    assert errors == []


def test_signing_in_then_joins(browser):
    page, errors = open_page(browser)
    page.wait_for_selector("#paneOut:not([hidden])")
    page.fill("#email", "paul@exemple.fr")
    page.fill("#pass", "secret-du-test")
    page.click("#go")
    accept(page)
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


# Staff invitation (UI-ADMIN-58, migration 042): rejoindre.html?invite=<token>, the person greeted by her first name,
# the address of the invitation filled in; back from the e-mail signed in, the page joins by itself; another account is
# told to use the invited address.
def staff_stub(accept_error=None, role="ADMIN", welcome=None):
    info = "{ club: 'Club Alpha Volley', role: '%s', state: 'VALID', first_name: 'Julie', email: 'julie@exemple.fr' }" % role
    accept = ("{ data: null, error: { message: '%s' } }" % accept_error) if accept_error else "{ data: 'c9', error: null }"
    return ("window.__calls = []; window.__session = null;"
            " window.__cbs = [];"
            " window.supabase = { createClient: function () { return {"
            " rpc: function (n, a) { window.__calls.push([n, a]);"
            "   if (n === 'invitation_info') return Promise.resolve({ data: " + info + ", error: null });"
            + ("   if (n === 'invitation_welcome') return Promise.resolve({ data: " + welcome + ", error: null });" if welcome else "") +
            "   if (n === 'invitation_preview') return Promise.resolve(" + (accept if accept_error else "{ data: " + (welcome or "{ club: 'Club Alpha Volley', role: '" + role + "', first_name: 'Julie', invited_by: 'Marie Durand', teams: [] }") + ", error: null }") + ");"
            "   if (n === 'decline_invitation') return Promise.resolve({ data: null, error: null });"
            "   return Promise.resolve(" + accept + "); },"
            " auth: {"
            " getSession: function () { return Promise.resolve({ data: { session: window.__session } }); },"
            " onAuthStateChange: function (cb) { window.__cbs.push(cb); return { data: { subscription: { unsubscribe: function () {} } } }; },"
            " setSession: function (t) { window.__calls.push(['setSession', t]); window.__session = { user: { id: 'u5', email: 'julie@exemple.fr' } };"
            "   window.__cbs.forEach(function (cb) { cb('SIGNED_IN', window.__session); }); return Promise.resolve({ data: { session: window.__session }, error: null }); },"
            " signInWithPassword: function (a) { window.__session = { user: { id: 'u6', email: a.email } }; return Promise.resolve({ data: { session: window.__session }, error: null }); },"
            " signOut: function () { window.__session = null; return Promise.resolve({ error: null }); },"
            " signInWithOtp: function () { return Promise.resolve({ error: null }); } } }; } };")


def open_staff(browser, suffix, **kw):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({ url: 'https://x.supabase.co', key: 'sb_publishable_test' }));")
    page.route("**/vendor/supabase/supabase.js", lambda r: r.fulfill(content_type="text/javascript", body=staff_stub(**kw)))
    page.route("**/index.html*", lambda r: r.fulfill(content_type="text/html", body="<title>app</title>"))
    page.route("**/admin.html*", lambda r: r.fulfill(content_type="text/html", body="<title>console</title>"))
    page.goto(PAGE + suffix)
    return page, errors


def test_a_staff_link_greets_the_person_and_fills_her_address(browser):
    page, errors = open_staff(browser, "?invite=abc123")
    page.wait_for_selector("#club:not([hidden])")
    assert "Bonjour Julie" in page.locator("#club").inner_text()
    assert "comme administrateur" in page.locator("#club").inner_text()
    assert page.input_value("#email") == "julie@exemple.fr"
    calls = page.evaluate("window.__calls")
    assert calls[0] == ["invitation_info", {"p_token": "abc123"}]
    assert errors == []
    page.close()


def test_back_from_the_e_mail_the_invitation_is_accepted_by_itself(browser):
    page, errors = open_staff(browser, "?invite=abc123#access_token=AT&refresh_token=RT&type=magiclink")
    accept(page)
    page.wait_for_url("**/admin.html")  # an administrator lands in the console
    assert errors == []
    page.close()


def test_another_account_is_told_to_use_the_invited_address(browser):
    page, errors = open_staff(browser, "?invite=abc123", accept_error="WRONG_ACCOUNT", role="COACH")
    page.wait_for_selector("#paneOut:not([hidden])")
    page.fill("#email", "autre@exemple.fr")
    page.fill("#pass", "secret-du-test")
    page.click("#go")
    page.wait_for_function("document.getElementById('state').textContent.indexOf('autre adresse') >= 0")
    assert page.url.endswith("rejoindre.html?invite=abc123")
    assert errors == []
    page.close()


# The welcome after the acceptance (UI-ADMIN-65, migration 046): the club, the role, the person who invited, the teams, what
# the role allows, one button to the application (the console for an administrator).
WELCOME_COACH = ("{ club: 'Club Atlantique', city: 'Antibes', role: 'COACH', first_name: 'Julie', invited_by: 'Marie Durand',"
                 " teams: ['Seniors F', 'U18 F'] }")


def test_the_person_who_accepted_lands_on_a_welcome_with_her_club_role_and_teams(browser):
    page, errors = open_staff(browser, "?invite=abc123#access_token=AT&refresh_token=RT&type=magiclink", role="COACH",
                              welcome=WELCOME_COACH)
    accept(page)
    page.wait_for_function("document.getElementById('wRefuse').hidden")
    text = page.locator("#welcome").inner_text()
    assert "Club Atlantique" in text and "Antibes" in text and "Bienvenue Julie !" in text
    assert "invité par Marie Durand" in text and "Coach" in text
    assert page.locator("#wTeams .chip").all_inner_texts() == ["Seniors F", "U18 F"]
    assert "Créer, renommer ou supprimer une équipe" in page.locator("#wNo").inner_text()
    assert "Ouvrir l’application" in page.locator("#wGo").inner_text()
    assert "/index.html" not in page.url, "the page stays until the person decides"
    assert page.locator("#club").is_hidden() and page.locator("#paneOut").is_hidden()
    page.click("#wGo")
    page.wait_for_url("**/index.html")
    assert errors == []
    page.close()


def test_the_welcome_of_an_administrator_leads_to_the_console_and_speaks_english_on_request(browser):
    admin = ("{ club: 'Club Atlantique', city: null, role: 'ADMIN', first_name: 'Julie', invited_by: null, teams: null }")
    page, errors = open_staff(browser, "?invite=abc123&lang=en#access_token=AT&refresh_token=RT&type=magiclink",
                              welcome=admin)
    accept(page)
    page.wait_for_function("document.getElementById('wRefuse').hidden")
    text = page.locator("#welcome").inner_text()
    assert "Welcome Julie !" in text and "Administrator" in text and "You see every team of the club." in text
    assert "invited by" not in text, "no inviter line when nobody is named"
    assert page.locator("#wTeams .chip").count() == 0
    assert "Open the club console" in page.locator("#wGo").inner_text()
    # the picker (SYS-I18N-18) says English; a choice opens the page again, tested in tests/shared/test_page_languages.py
    assert page.locator(".lang-pill").inner_text().startswith("EN")
    page.click("#wGo")
    page.wait_for_url("**/admin.html")
    assert errors == []
    page.close()


def test_a_coach_without_team_is_told_to_ask_the_administrator(browser):
    none = "{ club: 'Club Atlantique', city: 'Antibes', role: 'COACH', first_name: 'Julie', invited_by: 'Marie Durand', teams: [] }"
    page, errors = open_staff(browser, "?invite=abc123#access_token=AT&refresh_token=RT&type=magiclink", role="COACH",
                              welcome=none)
    accept(page)
    page.wait_for_function("document.getElementById('wRefuse').hidden")
    assert "Aucune équipe ne vous est confiée" in page.locator("#wNoTeam").inner_text()
    assert errors == []
    page.close()


def test_the_invited_person_sees_the_offer_then_can_refuse(browser):
    page, errors = open_staff(browser, "?invite=abc123#access_token=AT&refresh_token=RT&type=magiclink", role="COACH",
                              welcome=WELCOME_COACH)
    page.wait_for_selector("#welcome:not([hidden])")
    text = page.locator("#welcome").inner_text()
    assert "Bonjour Julie !" in text and "invité par Marie Durand" in text and "Coach" in text
    assert page.locator("#wGo").inner_text() == "Accepter l’invitation"
    assert page.locator("#wRefuse").inner_text() == "Refuser"
    names = page.evaluate("window.__calls.map(c => c[0])")
    assert "accept_invitation" not in names, "nothing is joined before the answer"
    page.click("#wRefuse")
    page.wait_for_function("document.getElementById('state').textContent.indexOf('refusée') >= 0")
    names = page.evaluate("window.__calls.map(c => c[0])")
    assert "decline_invitation" in names and "accept_invitation" not in names
    assert page.locator("#welcome").is_hidden()
    assert errors == []
    page.close()
