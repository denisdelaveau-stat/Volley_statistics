"""UI-SPECTATOR-27: the header, the tabs and the set bar stay at the top of the screen while the page scrolls, as the
tab bar of the Coach View (user request 2026-12-28)."""
from __future__ import annotations

from spectator_support import archive_v2, open_spectator

VIEWPORTS = {
    "iphone13": {"width": 390, "height": 844},
    "ipad_portrait": {"width": 820, "height": 1180},
    "ipad_landscape": {"width": 1180, "height": 820},
    "computer": {"width": 1536, "height": 1024},
}


def long_set():
    rows, home, away = [], 0, 0
    for i in range(24):
        winner = "HOME" if i % 3 else "AWAY"
        home, away = home + (winner == "HOME"), away + (winner == "AWAY")
        rows.append((home, away, winner, winner, winner, "ATTACK", "POINT"))
    return archive_v2(rows)


def test_header_tabs_and_set_bar_stay_visible_when_the_page_scrolls(browser):
    for name, viewport in VIEWPORTS.items():
        page, errors = open_spectator(browser, long_set(), viewport)
        page.locator("#windowSize").select_option("all")
        page.wait_for_timeout(200)
        before = {sel: page.locator(sel).bounding_box() for sel in (".spectator-brand", ".spectator-nav", "#evolutionSet")}
        assert page.evaluate("document.documentElement.scrollHeight > window.innerHeight + 300"), name
        page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
        page.wait_for_timeout(150)
        assert page.evaluate("window.scrollY") > 300, name
        for sel, box in before.items():
            now = page.locator(sel).bounding_box()
            assert abs(now["y"] - box["y"]) < 1, (name, sel, box["y"], now["y"])
        # The tabs still work from the frozen bar, and nothing of the page sits above them.
        nav = page.locator(".spectator-nav").bounding_box()
        top = page.evaluate(
            "([x, y]) => document.elementFromPoint(x, y).closest('.spectator-top') !== null",
            [nav["x"] + nav["width"] / 2, nav["y"] + nav["height"] / 2],
        )
        assert top, name
        page.locator('[data-tab="live-graph"]').click()
        assert page.locator('[data-panel="live-graph"]').is_visible(), name
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), name
        assert not errors, (name, errors)
        page.close()
