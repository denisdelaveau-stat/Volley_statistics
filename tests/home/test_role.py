"""Role (Settings, js/shared-role.js): SCORER, COACH, SPECTATOR or ADMIN chooses the cards of the home; « VOIR MATCHS »
opens the match library for the Spectator view only."""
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
    page.locator("#homeSettings").click()
    page.locator(f'[data-setting-role="{role}"]').click()
    page.locator("#settingsBack").click()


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
        # TEST (docs/specs/UI-TEST-MODE.md, removable): every card, like ADMIN, and the bar of the reference match.
        "test": ["SETUP & CAPTURE", "INSIGHTS & VIEWING", "WATCH MATCHES", "CLUBS", "SETTINGS"],
    }
    page.locator("#homeSettings").click()
    assert page.locator("[data-setting-role]").evaluate_all("b => b.map(x => x.dataset.settingRole)") == list(expected)
    page.locator("#settingsBack").click()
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
