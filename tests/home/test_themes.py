"""Visual themes (js/shared-theme.js, css/themes.css): chosen in Settings, stored, applied on load to Home, Settings
and the capture screen; Nuit (default) leaves the base styles untouched."""
from helpers import APP_URI
from capture_support import open_runtime

THEME_KEY = "volleyLive.theme.v1"


def open_home(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.reload()
    page.wait_for_timeout(150)
    return page, errors


def theme_attribute(page):
    return page.evaluate("document.documentElement.getAttribute('data-theme')")


def test_theme_is_chosen_in_settings_stored_and_applied_on_load(browser):
    page, errors = open_home(browser)
    assert theme_attribute(page) is None
    page.locator("#homeSettings").click()
    assert page.locator('[data-setting-theme]').count() == 3
    assert page.locator('[data-setting-theme="night"]').get_attribute("aria-pressed") == "true"

    page.locator('[data-setting-theme="carbon"]').click()
    assert theme_attribute(page) == "carbon"
    assert page.locator('[data-setting-theme="carbon"]').get_attribute("aria-pressed") == "true"
    assert page.evaluate(f"JSON.parse(localStorage.getItem('{THEME_KEY}'))") == "carbon"
    assert page.locator('meta[name="theme-color"]').get_attribute("content") == "#0a0b0d"
    assert page.locator("#settingsScreen").evaluate("e => getComputedStyle(e).backgroundColor") == "rgb(10, 11, 13)"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    page.reload()
    page.wait_for_timeout(150)
    assert theme_attribute(page) == "carbon"
    assert page.locator(".home-brand h1 span").evaluate("e => getComputedStyle(e).color") == "rgb(200, 169, 106)"

    page.locator("#homeSettings").click()
    page.locator('[data-setting-theme="night"]').click()
    assert theme_attribute(page) is None
    assert page.evaluate(f"JSON.parse(localStorage.getItem('{THEME_KEY}'))") == "night"
    assert page.locator('meta[name="theme-color"]').get_attribute("content") == "#1e2a4a"
    assert errors == []
    page.close()


def test_themes_restyle_the_capture_screen_and_keep_role_meaning(browser):
    expected = {
        # theme: (opposite player key background, active mode tab background)
        "carbon": ("rgb(23, 35, 49)", "rgb(200, 169, 106)"),
        "cement": ("rgb(183, 214, 242)", "rgb(31, 79, 209)"),
    }
    for theme, (opposite_key, active_tab) in expected.items():
        page, errors = open_runtime(browser, "SPEED", {"width": 390, "height": 844})
        page.evaluate(f"localStorage.setItem('{THEME_KEY}', JSON.stringify('{theme}'))")
        page.reload()
        page.wait_for_timeout(150)
        assert theme_attribute(page) == theme
        assert page.locator(".runtime-matrix-player.runtime-role-opp").evaluate(
            "e => getComputedStyle(e).backgroundColor"
        ) == opposite_key
        assert page.locator(".runtime-mode-tabs button.active").evaluate(
            "e => getComputedStyle(e).backgroundColor"
        ) == active_tab
        # Opponent A stays a dark key in every theme.
        assert page.locator(".runtime-matrix-opponent").evaluate("e => getComputedStyle(e).color") == "rgb(255, 255, 255)"
        assert errors == []
        page.close()


def test_unknown_stored_theme_falls_back_to_night(browser):
    page, errors = open_home(browser)
    page.evaluate(f"localStorage.setItem('{THEME_KEY}', JSON.stringify('neon'))")
    page.reload()
    page.wait_for_timeout(150)
    assert theme_attribute(page) is None
    assert page.evaluate("VolleyTheme.current()") == "night"
    assert page.evaluate("VolleyTheme.set('neon')") is False
    assert errors == []
    page.close()
