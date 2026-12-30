"""Console sign-in screen A (docs/specs/UI-ADMIN.md, UI-ADMIN-39): password | link by e-mail, forgotten password, the
confirmation of a link sent, and the new password after a reset link."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

STUB = """
    signedIn: function () { return window.__in === true; },
    state: function () { return { status: window.__in ? 'SIGNED_IN' : 'SIGNED_OUT', email: 'camille@exemple.fr', recovery: !!window.__recovery }; },
    signIn: function (e, p) { window.__calls.push(['signIn', e]); if (p === 'bon-mot-de-passe') { window.__in = true; return Promise.resolve({ ok: true }); } return Promise.resolve({ ok: false, error: 'BAD' }); },
    sendLink: function (e, back) { window.__calls.push(['sendLink', e, back]); return Promise.resolve(window.__answer || { ok: true }); },
    resetPassword: function (e, back) { window.__calls.push(['resetPassword', e, back]); return Promise.resolve(window.__answer || { ok: true }); },
    updatePassword: function (p) { window.__calls.push(['updatePassword', p]); window.__recovery = false; return Promise.resolve({ ok: true }); },
    endRecovery: function () { window.__calls.push(['endRecovery']); window.__recovery = false; },
"""


def open_login(browser, recovery=False, width=1280):
    page = browser.new_page(viewport={"width": width, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    body = FAKE_ACCOUNT.replace("    signedIn: function () { return true; },\n", "")
    body = body.replace("    signIn: function () { return Promise.resolve({ ok: true }); },\n", "")
    body = body.replace("  window.VolleyAccount = {", "  window.__calls = [];\n  window.__in = %s;\n  window.__recovery = %s;\n  window.VolleyAccount = {\n%s" % ("true" if recovery else "false", "true" if recovery else "false", STUB))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=body))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-lcard")
    return page, errors


def calls(page):
    return page.evaluate("window.__calls")


def test_the_password_mode_signs_in_and_a_wrong_password_points_to_the_link(browser):
    page, errors = open_login(browser)
    assert page.locator("#adTabPw.on").count() == 1
    page.fill("#adEmail", "camille@exemple.fr")
    page.fill("#adPass", "faux")
    page.click("#adForm button[type=submit]")
    page.wait_for_selector(".ad-lerr")
    assert "recevoir un lien" in page.locator(".ad-lerr").inner_text()
    assert page.input_value("#adEmail") == "camille@exemple.fr"
    page.fill("#adPass", "bon-mot-de-passe")
    page.click("#adForm button[type=submit]")
    page.wait_for_selector("nav a[data-page=overview]")
    assert errors == []
    page.close()


def test_the_link_mode_sends_the_link_back_to_the_console_and_confirms(browser):
    page, errors = open_login(browser)
    page.click("#adTabLink")
    page.fill("#adEmail", "camille@exemple.fr")
    page.click("#adForm button[type=submit]")
    page.wait_for_selector(".ad-lnote")
    assert "camille@exemple.fr" in page.locator(".ad-lnote").inner_text()
    sent = [c for c in calls(page) if c[0] == "sendLink"][0]
    assert sent[1] == "camille@exemple.fr" and sent[2].endswith("/admin.html?console")
    page.click("#adAgain")
    page.wait_for_function("window.__calls.filter(c => c[0] === 'sendLink').length === 2")
    page.click("#adBack")
    assert page.locator("#adTabLink.on").count() == 1
    assert errors == []
    page.close()


def test_a_link_that_did_not_leave_says_so_and_keeps_the_address(browser):
    page, _ = open_login(browser)
    page.evaluate("window.__answer = { ok: false, error: 'email rate limit exceeded' }")
    page.click("#adTabLink")
    page.fill("#adEmail", "camille@exemple.fr")
    page.click("#adForm button[type=submit]")
    page.wait_for_selector(".ad-lerr")
    assert "quelques minutes" in page.locator(".ad-lerr").inner_text()
    assert page.input_value("#adEmail") == "camille@exemple.fr"
    page.close()


def test_forgotten_password_sends_a_reset_link_and_goes_back(browser):
    page, _ = open_login(browser)
    page.click("#adForgot")
    assert "Mot de passe oublié" in page.locator(".ad-lcard h1").inner_text()
    page.fill("#adEmail", "camille@exemple.fr")
    page.click("#adForm button[type=submit]")
    page.wait_for_selector(".ad-lnote")
    assert [c[0] for c in calls(page)] == ["resetPassword"]
    page.close()


def test_after_a_reset_link_the_new_password_is_checked_then_saved(browser):
    page, errors = open_login(browser, recovery=True)
    page.wait_for_selector("#adNew")
    page.fill("#adNew", "court")
    page.fill("#adNew2", "court")
    page.click("#adForm button[type=submit]")
    assert "8 caractères" in page.locator(".ad-lerr").inner_text()
    page.fill("#adNew", "un-bon-mot-de-passe")
    page.fill("#adNew2", "autre-chose-encore")
    page.click("#adForm button[type=submit]")
    assert "différents" in page.locator(".ad-lerr").inner_text()
    page.fill("#adNew", "un-bon-mot-de-passe")
    page.fill("#adNew2", "un-bon-mot-de-passe")
    page.click("#adForm button[type=submit]")
    page.wait_for_selector("nav a[data-page=overview]")
    assert ["updatePassword", "un-bon-mot-de-passe"] in calls(page)
    assert errors == []
    page.close()


def test_the_sign_in_card_fits_a_phone_with_large_touch_targets(browser):
    page, _ = open_login(browser, width=390)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    for sel in ("#adEmail", "#adPass", "#adForm button[type=submit]", "#adTabLink"):
        assert page.locator(sel).bounding_box()["height"] >= 40
    page.close()


def open_with_link(browser, back, signed_in, clubs="[]", allowed=False):
    """The console opened by the link of an e-mail that carried no page (Supabase then leads to its « Site URL »)."""
    page = browser.new_page()
    body = """window.VolleyAccount = { configured: function () { return true; }, ready: function () { return Promise.resolve(); },
      state: function () { return {}; }, signedIn: function () { return %s; }, onChange: function () {}, userId: function () { return 'u1'; },
      client: function () { return { from: function () { return { select: function () { return { eq: function () { return { limit: function () {
          return Promise.resolve({ data: [{ can_create_club: %s }] }); } }; } }; } }; }, rpc: function (n) { return Promise.resolve({ data: n === 'admin_clubs' ? %s : null, error: null }); } }; } };""" % (
        "true" if signed_in else "false", "true" if allowed else "false", clubs)
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=body))
    for name in ("connexion", "index"):
        page.route("**/%s.html*" % name, lambda r, n=name: r.fulfill(content_type="text/html", body="<title>%s</title>" % n))
    page.goto(ADMIN_URI + back)
    return page


def test_a_confirmation_link_that_opens_the_console_leads_to_the_confirmation_page(browser):
    # Whoever is signed in on this device, the administrator of a club too: the console never answers a confirmation.
    for signed_in, clubs in ((False, "[]"), (True, "[]"), (True, "[{ id: 'c1', name: 'Club Alpha Volley' }]")):
        page = open_with_link(browser, "?code=abc", signed_in, clubs)
        page.wait_for_url("**/connexion.html?code=abc&valide=1")
        page.close()
    page = open_with_link(browser, "#error=access_denied&error_code=otp_expired", signed_in=False)
    page.wait_for_url("**/connexion.html?valide=1#error=access_denied&error_code=otp_expired")
    page.close()


def test_a_link_asked_from_the_console_opens_the_console(browser):
    page = open_with_link(browser, "?console&code=abc", True, "[{ id: 'c1', name: 'Club Alpha Volley' }]")
    page.wait_for_selector("nav")
    page.close()


def test_the_console_never_shows_itself_to_a_person_without_a_club(browser):
    """Product owner, 2026-12-30: « en aucun cas un particulier ne doit être redirigé vers le site d'administration »."""
    for back in ("", "?console&code=abc"):
        page = open_with_link(browser, back, signed_in=True)
        page.wait_for_url("**/index.html")
        page.close()
    # Not signed in, the sign-in screen; allowed to create a club or invited to, the first step.
    page = open_with_link(browser, "", signed_in=False)
    page.wait_for_selector(".ad-lcard")
    page.close()
    for back, allowed in (("", True), ("?bienvenue=1", False)):
        page = open_with_link(browser, back, True, allowed=allowed)
        page.wait_for_selector("#adNewClub")
        page.close()
