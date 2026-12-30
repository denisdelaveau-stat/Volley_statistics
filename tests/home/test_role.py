"""Role (Settings, js/shared-role.js): SCORER, COACH, SPECTATOR or ADMIN chooses the cards of the home; « VOIR MATCHS »
opens the match library for the Spectator view only."""
from account_support import STUB
from helpers import APP_URI, base_match

UI_LANGUAGE = "en"  # assertions below use the English interface
TEST_ROLE = None  # these tests choose their role themselves: the default of the app is COACH


def open_empty(browser, viewport=None):
    page = browser.new_page(viewport=viewport or {"width": 1180, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.reload()
    return page, errors


def cards(page):
    return page.locator("#homeScreen .home-btn:visible .home-main").all_inner_texts()


def choose_role(page, role):
    # The role is given by the account (js/role-account.js), never chosen: the tests give it directly.
    page.evaluate(f"VolleyRole.set('{role}')")


def test_default_role_is_coach_and_settings_stay_for_everyone(browser):
    page, errors = open_empty(browser)
    assert page.evaluate("document.documentElement.dataset.role") == "coach"
    assert cards(page) == ["INSIGHTS & VIEWING", "CLUBS", "SETTINGS"]
    assert errors == []
    page.close()


def test_each_role_shows_its_own_card_and_admin_shows_them_all(browser):
    page, errors = open_empty(browser)
    expected = {
        "scorer": ["SETUP & CAPTURE", "SETTINGS"],
        "coach": ["INSIGHTS & VIEWING", "CLUBS", "SETTINGS"],
        "spectator": ["WATCH MATCHES", "CLUBS", "SETTINGS"],
        "admin": ["SETUP & CAPTURE", "INSIGHTS & VIEWING", "WATCH MATCHES", "CLUBS", "SETTINGS"],

    }
    for role, home in expected.items():
        choose_role(page, role)
        assert cards(page) == home, role
    # The role is stored and survives a reload.
    choose_role(page, "scorer")
    page.reload()
    assert page.evaluate("document.documentElement.dataset.role") == "scorer"
    assert cards(page) == ["SETUP & CAPTURE", "SETTINGS"]
    assert errors == []
    page.close()


def test_watch_matches_opens_the_library_with_the_spectator_view_only_and_goes_back_home(browser):
    page, errors = open_empty(browser)
    choose_role(page, "spectator")
    page.locator("#homeWatch").click()
    assert page.locator("#matchLibraryScreen").is_visible()
    assert page.locator("#libraryOpenCoach").is_hidden() and page.locator("#libraryOpenReports").is_hidden()
    assert page.locator("#libraryOpenSpectator").is_visible()
    assert page.locator("#matchLibraryBack").inner_text().strip().endswith("HOME")
    page.locator("#matchLibraryBack").click()
    assert page.locator("#homeScreen").is_visible()
    # Opened by a coach, the same library offers the three views again.
    choose_role(page, "admin")
    page.locator("#homeInsights").click()
    page.locator("#insightsMatchLibrary").click()
    assert page.locator("#libraryOpenCoach").is_visible() and page.locator("#libraryOpenReports").is_visible()
    assert errors == []
    page.close()


def test_the_settings_buttons_are_at_the_top_of_the_page(browser):
    # UI-HOME-30: « ← ACCUEIL » and « ENREGISTRER » come right under the title, before the long list of cards
    page, errors = open_empty(browser)
    page.locator("#homeSettings").click()
    back, save = page.locator("#settingsBack").bounding_box(), page.locator("#settingsSave").bounding_box()
    body = page.locator("#settingsBody").bounding_box()
    assert back["y"] < 140 and save["y"] < 140, (back, save)
    assert back["y"] + back["height"] <= body["y"] and save["y"] + save["height"] <= body["y"], "above the cards"
    assert back["height"] >= 44 and save["height"] >= 44
    assert errors == []
    page.close()


def test_the_scorer_role_is_called_scoreur_in_french_and_scorer_in_english():
    # Product owner 2026-12-29 (UI-HOME-18): « SAISIE » becomes « SCOREUR »; the detail keeps « préparation & saisie ».
    from helpers import ROOT
    fr = (ROOT / "js" / "i18n" / "fr.js").read_text(encoding="utf-8")
    en = (ROOT / "js" / "i18n" / "en.js").read_text(encoding="utf-8")
    assert "'settings.role.scorer': 'SCOREUR'" in fr and "'settings.role.scorerDetail': 'préparation & saisie'" in fr
    assert "'settings.role.scorer': 'SCORER'" in en


def test_the_settings_show_the_given_role_and_its_possibilities_without_any_choice(browser):
    page, errors = open_empty(browser)
    for role, chip, yes in (("spectator", "SPECTATOR", 1), ("person", "INDIVIDUAL", 3), ("admin", "ADMIN", 3)):
        page.evaluate(f"VolleyRole.set('{role}')")
        page.locator("#homeSettings").click()
        assert page.locator("[data-setting-role]").count() == 0
        assert page.locator("[data-setting-role-chip]").inner_text().startswith(chip), role
        assert page.locator(".su-caps li.yes").count() == yes, role
        page.locator("#settingsBack").click()
    assert errors == []
    page.close()


def test_an_individual_enters_a_score_or_one_player_but_not_the_full_capture(browser):
    page, errors = open_empty(browser)
    page.evaluate("VolleyRole.set('person')")
    assert cards(page) == ["SETUP & CAPTURE", "WATCH MATCHES", "CLUBS", "SETTINGS"]
    page.click("#homeSetupCapture")
    page.click("#setupMatchCapture")
    page.click("#homeNew")
    modes = page.locator("[data-entry-mode]").evaluate_all("b => b.map(x => x.dataset.entryMode)")
    assert modes == ["SCORE", "PLAYER"]
    assert errors == []
    page.close()


def test_the_account_gives_the_role_and_the_open_settings_follow_it(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(STUB)
    page.goto(APP_URI)
    page.evaluate(
        "localStorage.clear(); localStorage.setItem('volleyLive.syncConfig.v1',"
        " JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}))"
    )
    page.reload()
    page.wait_for_selector('html[data-role="spectator"]')
    page.locator("#homeSettings").click()
    assert page.locator("[data-setting-role-chip]").inner_text().startswith("SPECTATOR")
    page.evaluate("VolleyAccount.signIn('a@b.fr', 'good-pass')")
    page.wait_for_selector('[data-setting-role-chip="person"]')
    page.evaluate("VolleyAccount.signOut()")
    page.wait_for_selector('[data-setting-role-chip="spectator"]')
    assert errors == []
    page.close()


def test_without_network_an_expired_session_keeps_the_role_until_a_real_sign_out(browser):
    # supabase-js answers « no session » but leaves the session on the device: a scorer in a gym keeps the capture.
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.add_init_script(STUB)
    page.goto(APP_URI)
    page.evaluate(
        """localStorage.clear();
        localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}));
        localStorage.setItem('sb-x-auth-token', JSON.stringify({refresh_token: 'r', user: {id: 'u1'}}));
        VolleyRole.set('scorer')"""
    )
    page.reload()
    page.evaluate("VolleyAccount.ready()")
    page.wait_for_timeout(200)
    assert page.evaluate("VolleyRole.current()") == "scorer"
    page.evaluate("localStorage.removeItem('sb-x-auth-token'); VolleyAccount.signOut()")
    page.wait_for_selector('html[data-role="spectator"]')
    page.close()
