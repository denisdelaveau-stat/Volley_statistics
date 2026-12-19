"""« Nouvelle version prête » (js/update-prompt.js, audit D5, mock-up B): a bubble offers to reload once a new service
worker took over; never during a capture, above the bottom bar of the library."""
from __future__ import annotations

from helpers import APP_URI, base_match


def open_app(browser, capture=False):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        """p => {
          localStorage.clear(); sessionStorage.clear();
          if (p.capture) {
            localStorage.setItem('volleyCapture.match.v1', JSON.stringify(p.match));
            localStorage.setItem('volleyCapture.events.v1', '[]');
            localStorage.setItem('volleyCapture.chartData.v1', '[]');
            sessionStorage.setItem('volleyCapture.stage', 'capture');
          }
        }""", {"capture": capture, "match": base_match(())})
    page.reload()
    return page, errors


def test_no_bubble_until_a_new_version_is_ready(browser):
    page, errors = open_app(browser)
    assert page.locator("#updateBubble").count() == 0
    assert page.evaluate("VolleyUpdate.pending()") is False
    assert errors == []


def test_on_home_the_bubble_offers_to_reload(browser):
    page, errors = open_app(browser)
    page.evaluate("VolleyUpdate.notify()")
    bubble = page.locator("#updateBubble")
    assert bubble.is_visible()
    assert bubble.inner_text().split() == ["Nouvelle", "version", "prête", "Recharger", "›"]
    box = bubble.bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 390 and box["height"] >= 44
    with page.expect_navigation():
        bubble.click()
    assert errors == []


def test_never_during_a_capture_then_shown_back_on_a_menu(browser):
    page, errors = open_app(browser, capture=True)
    assert page.locator("#homeScreen").is_hidden(), "the capture is shown"
    page.evaluate("VolleyUpdate.notify()")
    assert page.locator("#updateBubble").is_hidden()
    page.evaluate("VolleyShell.show(VolleyShell.screens.home)")
    page.locator("#updateBubble").wait_for(state="visible")
    assert errors == []


def test_in_the_library_the_bubble_sits_above_the_bottom_bar(browser):
    page, errors = open_app(browser)
    page.locator("#homeInsights").click()
    page.locator("#insightsMatchLibrary").click()
    page.evaluate("VolleyUpdate.notify()")
    bubble = page.locator("#updateBubble").bounding_box()
    bar = page.locator(".library-action-bar").bounding_box()
    assert bubble["y"] + bubble["height"] <= bar["y"]
    assert errors == []
