"""Visual themes (js/shared-theme.js, css/themes.css): chosen in Settings, stored, applied on load to Home, Settings,
the capture screen and the Coach View; Nuit (default) leaves the base styles untouched."""
import json
from pathlib import Path

from helpers import APP_URI
from capture_support import open_runtime
from capture_v1 import capture_v1

THEME_KEY = "volleyLive.theme.v1"
ROOT = Path(__file__).resolve().parents[2]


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
    assert "volleyes.svg" in page.locator(".home-brand .brand-logo").evaluate("e => getComputedStyle(e).content")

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
        "light": ("rgb(183, 214, 242)", "rgb(31, 79, 209)"),
    }
    for theme, (opposite_key, active_tab) in expected.items():
        page, errors = open_runtime(browser, "FLOW", {"width": 390, "height": 844})
        page.evaluate(f"localStorage.setItem('{THEME_KEY}', JSON.stringify('{theme}'))")
        page.reload()
        page.wait_for_timeout(150)
        assert theme_attribute(page) == theme
        assert page.locator(".runtime-flow-player.runtime-role-opp").evaluate(
            "e => getComputedStyle(e).backgroundColor"
        ) == opposite_key
        assert page.locator(".runtime-mode-tabs button.active").evaluate(
            "e => getComputedStyle(e).backgroundColor"
        ) == active_tab
        # Opponent A stays a dark key in every theme.
        assert page.locator(".runtime-flow-opponent").evaluate("e => getComputedStyle(e).color") == "rgb(255, 255, 255)"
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


def test_themes_restyle_the_coach_view_and_night_keeps_its_colours(browser):
    expected = {
        # theme: (page background, active tab background, LIVE COURT good card border)
        "night": ("rgb(3, 26, 51)", None, "rgb(36, 239, 158)"),
        "carbon": ("rgb(10, 11, 13)", "rgb(200, 169, 106)", "rgb(76, 195, 138)"),
        "light": ("rgb(221, 225, 230)", "rgb(31, 79, 209)", "rgb(23, 118, 63)"),
    }
    for theme, (background, active_tab, good_border) in expected.items():
        page = browser.new_page(viewport={"width": 1180, "height": 820})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(APP_URI)
        page.evaluate(
            "a => { localStorage.clear(); sessionStorage.clear();"
            " sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(a.match));"
            f" if (a.theme !== 'night') localStorage.setItem('{THEME_KEY}', JSON.stringify(a.theme)); }}",
            {"theme": theme, "match": capture_v1()},
        )
        page.reload()
        page.evaluate("window.VolleyCoach.open()")
        page.wait_for_timeout(150)
        app = page.locator(".coach-app")
        if theme != "night":
            assert app.evaluate("e => getComputedStyle(e).backgroundColor") == background
            assert page.locator(".coach-nav button.active").evaluate(
                "e => getComputedStyle(e).backgroundColor"
            ) == active_tab
        else:
            assert "rgb(2, 24, 47)" in app.evaluate("e => getComputedStyle(e).backgroundImage")
        page.click('[data-coach-tab="live-court"]')
        page.wait_for_timeout(150)
        # Too few actions in this set to judge anyone (cards grey): one card is given the « good » state to read the
        # theme's colour of it.
        page.locator("[data-live-player]").first.evaluate(
            "e => { e.classList.remove('status-neutral', 'status-watch', 'status-difficulty');"
            " e.classList.add('status-good'); }"
        )
        card = page.locator("[data-live-player].status-good .live-card-main").first
        assert card.evaluate("e => getComputedStyle(e).borderTopColor") == good_border
        assert errors == []
        page.close()


def test_night_settings_are_dark(browser):
    page, errors = open_home(browser)
    page.locator("#homeSettings").click()
    assert page.locator("#settingsScreen").evaluate("e => getComputedStyle(e).backgroundColor") == "rgb(7, 26, 52)"
    assert page.locator('[data-setting-theme="night"]').evaluate(
        "e => getComputedStyle(e).backgroundColor"
    ) == "rgb(18, 215, 242)"
    assert errors == []
    page.close()


def test_themes_restyle_setup_insights_match_hub_and_library(browser):
    expected = {
        # theme: (panel background of Analyse & consultation, active library filter background, its text colour)
        "carbon": ("rgb(20, 22, 26)", "rgb(200, 169, 106)", "rgb(21, 18, 11)"),
        "light": ("rgb(236, 239, 242)", "rgb(31, 79, 209)", "rgb(255, 255, 255)"),
    }
    for theme, (panel, active_filter, active_ink) in expected.items():
        page, errors = open_home(browser)
        page.evaluate(f"localStorage.setItem('{THEME_KEY}', JSON.stringify('{theme}'))")
        page.reload()
        page.locator("#homeSetupCapture").click()
        assert page.locator("#setupCaptureScreen").evaluate("e => getComputedStyle(e).backgroundColor") == (
            "rgb(10, 11, 13)" if theme == "carbon" else "rgb(221, 225, 230)"
        )
        page.locator("#setupMatchCapture").click()
        assert page.locator(".match-hub").evaluate("e => getComputedStyle(e).backgroundImage") == "none"
        page.goto(APP_URI)
        page.locator("#homeInsights").click()
        assert page.locator("#insightsScreen .navigation-panel").evaluate(
            "e => getComputedStyle(e).backgroundColor"
        ) == panel
        page.locator("#insightsMatchLibrary").click()
        active = page.locator("#matchLibraryScreen .library-filters button.active")
        assert active.evaluate("e => getComputedStyle(e).backgroundColor") == active_filter
        assert active.evaluate("e => getComputedStyle(e).color") == active_ink
        assert errors == []
        page.close()


def test_library_title_and_import_button_do_not_overlap_on_iphone_13(browser):
    page, errors = open_home(browser)
    page.locator("#homeInsights").click()
    page.locator("#insightsMatchLibrary").click()
    title = page.locator("#matchLibraryTitle").bounding_box()
    button = page.locator("#matchLibraryImport").bounding_box()
    assert page.locator("#matchLibraryTitle").evaluate("e => e.scrollWidth <= e.clientWidth")
    assert title["x"] + title["width"] <= button["x"]
    assert errors == []
    page.close()


def test_themes_restyle_team_management(browser):
    expected = {"carbon": ("rgb(10, 11, 13)", "rgb(200, 169, 106)"), "light": ("rgb(221, 225, 230)", "rgb(31, 79, 209)")}
    for theme, (background, new_card) in expected.items():
        page, errors = open_home(browser)
        page.evaluate(f"localStorage.setItem('{THEME_KEY}', JSON.stringify('{theme}'))")
        page.reload()
        page.locator("#homeSetupCapture").click()
        page.locator("#setupTeamManagement").click()
        assert page.locator("#teamsScreen").evaluate("e => getComputedStyle(e).backgroundColor") == background
        assert page.locator("#teamNew").evaluate("e => getComputedStyle(e).backgroundColor") == new_card
        assert errors == []
        page.close()


def test_spectator_page_follows_the_stored_theme(browser):
    spectator = ROOT / "spectator.html"
    for theme, page_background, bar in (
        ("night", None, "#0A1628"),
        ("carbon", "rgb(10, 11, 13)", "#0a0b0d"),
        ("light", "rgb(221, 225, 230)", "#dde1e6"),
    ):
        page = browser.new_page(viewport={"width": 390, "height": 844})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(spectator.as_uri())
        page.evaluate(
            f"t => {{ localStorage.clear(); if (t !== 'night') localStorage.setItem('{THEME_KEY}', JSON.stringify(t)); }}",
            theme,
        )
        page.reload()
        page.wait_for_timeout(100)
        assert page.locator('meta[name="theme-color"]').get_attribute("content") == bar
        if page_background:
            assert theme_attribute(page) == theme
            assert page.evaluate("getComputedStyle(document.body).backgroundColor") == page_background
        else:
            assert theme_attribute(page) is None
        assert errors == []
        page.close()


def test_themes_restyle_the_new_match_wizard(browser):
    expected = {"carbon": ("rgb(10, 11, 13)", "rgb(200, 169, 106)"), "light": ("rgb(221, 225, 230)", "rgb(31, 79, 209)")}
    for theme, (background, active_step) in expected.items():
        page, errors = open_home(browser)
        page.evaluate(
            f"""t => {{ localStorage.setItem('{THEME_KEY}', JSON.stringify(t));
              localStorage.setItem('volleyCapture.library.v1', JSON.stringify({{team: {{'Antibes U18': {{team: 'Antibes U18',
                roster: [1, 2], info: {{1: {{name: 'Setter', pos: 'setter'}}, 2: {{name: 'Libero', pos: 'libero'}}}}}}}}}})); }}""",
            theme,
        )
        page.reload()
        page.locator("#homeSetupCapture").click()
        page.locator("#setupMatchCapture").click()
        page.locator("#homeNew").click()
        page.click("#suNext")  # « Que vas-tu saisir ? » : COMPLET by default
        assert page.locator("#setupScreen").evaluate("e => getComputedStyle(e).backgroundColor") == background
        page.select_option("#suTeamSelect", "Antibes U18")
        page.fill("#suOpp", "Nice")
        page.locator("#suNext").click()
        assert page.locator("#suS2").evaluate("e => getComputedStyle(e).backgroundColor") == active_step
        name = page.locator(".roster-player-name").first.evaluate("e => getComputedStyle(e).color")
        card = page.locator(".roster-player").first.evaluate("e => getComputedStyle(e).backgroundColor")
        assert name != card
        assert errors == []
        page.close()


def test_three_themes_and_migration_of_ciment_and_intense(browser):
    page, errors = open_home(browser)
    page.locator("#homeSettings").click()
    labels = page.locator("[data-setting-theme] strong, [data-setting-theme] b").all_inner_texts() or page.locator(
        "[data-setting-theme]"
    ).all_inner_texts()
    text = " ".join(labels)
    for name in ("NUIT", "CARBONE", "CLAIR"):
        assert name in text
    assert "INTENSE" not in text
    assert page.locator("[data-setting-theme]").count() == 3
    assert "CIMENT" not in page.locator("#settingsScreen").inner_text()
    # Three buttons on one row from 720 px, one column below.
    tops = page.locator("[data-setting-theme]").evaluate_all("l => l.map(e => Math.round(e.getBoundingClientRect().top))")
    assert len(set(tops)) == 3
    page.set_viewport_size({"width": 820, "height": 1180})
    tops = page.locator("[data-setting-theme]").evaluate_all("l => l.map(e => Math.round(e.getBoundingClientRect().top))")
    assert len(set(tops)) == 1
    # A stored « ciment », « cement » or the removed « intense » becomes CLAIR, saved back.
    for legacy in ("ciment", "cement", "intense"):
        page.evaluate(f"localStorage.setItem('{THEME_KEY}', JSON.stringify('{legacy}'))")
        page.reload()
        page.wait_for_timeout(150)
        assert theme_attribute(page) == "light"
        assert page.evaluate(f"JSON.parse(localStorage.getItem('{THEME_KEY}'))") == "light"
    assert errors == []
    page.close()


def test_in_portrait_the_logo_and_signature_have_a_dark_halo_over_the_photograph(browser):
    """UI-HOME-36: the net of the photograph runs behind the brand in portrait; landscape keeps a plain ground."""
    page, errors = open_home(browser)
    for selector in (".home-brand .brand-logo", ".home-brand .brand-signature"):
        halo = page.locator(selector).evaluate("e => getComputedStyle(e).filter")
        assert halo.count("drop-shadow") == 3, halo
    page.set_viewport_size({"width": 844, "height": 390})
    page.wait_for_timeout(100)
    assert page.locator(".home-brand .brand-signature").evaluate("e => getComputedStyle(e).filter") == "none"
    assert errors == []
    page.close()
