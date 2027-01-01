"""v1.26.0 Home, workspace hierarchy, and responsive navigation acceptance."""
import re

from helpers import APP_URI, ROOT, base_match

UI_LANGUAGE = "en"  # assertions below use the English interface


def open_empty(browser, viewport=None):
    page = browser.new_page(viewport=viewport or {"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.reload()
    return page, errors


def test_home_separates_write_and_read_workspaces_and_keeps_settings():
    home = (ROOT / "index.html").read_text(encoding="utf-8")
    assert 'id="homeSetupCapture"' in home
    assert 'id="homeInsights"' in home
    assert 'id="homeSettings"' in home
    assert "ADVANCED STATISTICS" not in home
    assert 'id="homeStatistics"' not in home
    assert not (ROOT / "statistics/index.html").exists()


def test_the_cards_have_no_tag_and_nothing_covers_the_top_of_the_picture(browser):
    # Product owner, 2027-01-01: no « MODIFIABLE », « LECTURE SEULE », « SANS COMPTE » on the cards; no dark band over the
    # coach and the virtual screen.
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.goto(APP_URI)
    page.wait_for_selector("#homeClubs")
    text = page.locator("#homeScreen").inner_text()
    assert not [tag for tag in ("MODIFIABLE", "LECTURE SEULE", "SANS COMPTE", "READ ONLY", "NO ACCOUNT") if tag in text], text
    image = page.evaluate("getComputedStyle(document.getElementById('homeScreen')).backgroundImage")
    assert "home-scene.jpg" in image and "gradient" not in image
    page.close()


def test_home_workspace_navigation_and_back_paths(browser):
    page, errors = open_empty(browser)
    assert "images/home/home-scene.jpg" in page.locator("#homeScreen").evaluate("e => getComputedStyle(e).backgroundImage")
    assert page.locator("#homeTitle img").get_attribute("alt") == "VollEYes"
    assert page.locator("#homeScreen .home-main").all_inner_texts() == [
        "SETUP & CAPTURE", "INSIGHTS & VIEWING", "WATCH MATCHES", "CLUBS", "SETTINGS"  # the test role is ADMIN: every card
    ]
    # Version and build number: « dev » in the repository, the real number is stamped at deployment (tools/stamp_build.py).
    # Shown at the top of Settings, no longer on the home (passe 1.0, S04).
    assert page.locator("#settingsScreen #appVersion").count() == 1 and page.locator("#homeScreen #appVersion").count() == 0
    assert re.fullmatch(r"Version \d+\.\d+\.\d+ · build (\d+|dev)", page.locator("#appVersion").text_content())

    page.locator("#homeSetupCapture").click()
    assert page.locator("#setupCaptureTitle").inner_text() == "SETUP & CAPTURE"
    assert page.locator("#setupCaptureScreen .navigation-mode").count() == 0  # no « write access » kicker (passe 1.0, S09)
    assert page.locator("#setupCaptureScreen .navigation-card strong").all_inner_texts() == ["MATCH CAPTURE", "TEAM MANAGEMENT"]
    page.locator("#setupMatchCapture").click()
    assert page.locator("#matchHubTitle").inner_text() == "MATCH CAPTURE"
    assert page.locator(".match-hub-card .mh-title").first.inner_text() == "NEW MATCH"
    assert page.locator("#homeContinue").is_hidden()  # no match in progress: no « CONTINUE CAPTURE » card (S22)
    page.locator("#matchHubBack").click()
    page.locator("#setupCaptureBack").click()

    page.locator("#homeInsights").click()
    assert page.locator("#insightsTitle").inner_text() == "INSIGHTS & VIEWING"
    assert page.locator("#insightsScreen .navigation-mode").inner_text() == "READ ONLY"
    assert page.locator("#insightsScreen .navigation-card strong").all_inner_texts() == [
        "MATCH LIBRARY", "COACH VIEW", "SPECTATOR VIEW", "MATCH REPORTS"
    ]
    page.locator("#insightsBack").click()
    assert page.locator("#homeScreen").is_visible()
    assert not errors
    page.close()


def test_match_capture_continue_summary_uses_current_official_match(browser):
    page, errors = open_empty(browser)
    match = base_match()
    match["updatedAt"] = "2026-11-23T18:30:00Z"
    page.evaluate(
        """m => {
          localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));
          localStorage.setItem('volleyCapture.events.v1', JSON.stringify([
            {set:1, action:'attack', result:'point', winningTeam:'team1', scoreA:1, scoreB:0}
          ]));
          localStorage.setItem('volleyCapture.chartData.v1', '[]');
        }""",
        match,
    )
    page.reload()
    page.locator("#homeSetupCapture").click()
    page.locator("#setupMatchCapture").click()
    assert page.locator("#homeContinue").is_visible() and not page.locator("#homeContinue").is_disabled()
    assert page.locator("#homeContinueInfo").inner_text() == "Resume data entry"
    summary = page.locator("#matchHubActiveSummary").inner_text()
    assert "Antibes vs Nice" in summary and "Set 1" in summary and "1 – 0" in summary
    assert not errors
    page.close()


def test_home_workspaces_library_and_landscape_are_responsive_with_touch_targets(browser):
    viewports = ({"width": 390, "height": 844}, {"width": 768, "height": 1024}, {"width": 844, "height": 390})
    for viewport in viewports:
        page, errors = open_empty(browser, viewport)
        home = page.locator("#homeScreen").evaluate("e => ({client:e.clientWidth, scroll:e.scrollWidth})")
        assert home["scroll"] <= home["client"] + 1
        for selector in ("#homeSetupCapture", "#homeInsights", "#homeSettings"):
            assert page.locator(selector).evaluate("e => e.getBoundingClientRect().height") >= 44
        page.locator("#homeInsights").click()
        insights = page.locator("#insightsScreen").evaluate("e => ({client:e.clientWidth, scroll:e.scrollWidth})")
        assert insights["scroll"] <= insights["client"] + 1
        page.locator("#insightsMatchLibrary").click()
        library = page.locator("#matchLibraryScreen").evaluate("e => ({client:e.clientWidth, scroll:e.scrollWidth})")
        assert library["scroll"] <= library["client"] + 1
        for selector in ("#matchLibraryBack", "[data-library-filter=all]", "[data-library-filter=live]", "[data-library-filter=finished]", "#matchLibraryImport"): 
            assert page.locator(selector).evaluate("e => e.getBoundingClientRect().height") >= 44
        assert not errors
        page.close()


def test_the_cards_show_a_coloured_tile_with_a_drawn_pictogram(browser):
    # UI-HOME-35 (product owner, 2026-12-31, variant B): one colour per function, a drawn pictogram, no glyph.
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.goto(APP_URI)
    tiles = page.evaluate("""() => [...document.querySelectorAll('.icon-tile')].map(t => ({
        id: t.parentElement.id, svg: !!t.querySelector('svg path, svg circle, svg rect'), text: t.textContent.trim(),
        tile: [...t.classList].find(c => c.startsWith('tile-')) }))""")
    ids = {t["id"]: t["tile"] for t in tiles}
    assert ids == {"homeSetupCapture": "tile-cyan", "homeInsights": "tile-violet", "homeWatch": "tile-gold",
                   "homeClubs": "tile-green", "homeSettings": "tile-grey", "setupMatchCapture": "tile-cyan",
                   "setupTeamManagement": "tile-blue", "homeNew": "tile-cyan", "homeContinue": "tile-blue",
                   "teamNew": "tile-cyan", "teamImport": "tile-blue", "insightsMatchLibrary": "tile-blue",
                   "insightsCoach": "tile-violet", "insightsSpectator": "tile-gold", "insightsReports": "tile-teal"}
    assert all(t["svg"] and t["text"] == "" for t in tiles)
    bg = page.evaluate("getComputedStyle(document.querySelector('#homeWatch .icon-tile')).backgroundImage")
    assert "linear-gradient" in bg
    page.evaluate("VolleyTheme.set('light')")
    assert "linear-gradient" in page.evaluate("getComputedStyle(document.querySelector('#homeSettings .icon-tile')).backgroundImage"), \
        "the themed frame of the settings icon does not cover the tile"
