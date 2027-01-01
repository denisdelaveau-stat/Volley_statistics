"""One frame for the screens opened from the home (SYS-DESIGN-13): the back button and the VollEYes logo never move, the
title is above one large card and aligned with it, in the three themes, on an iPhone 13 and an iPad. The cards of the home
have one height (UI-HOME-38)."""
import json

import pytest
from clubs_support import CONFIG, SERVER
from helpers import APP_URI
from spectator_support import SPECTATOR_URI

IPHONE_13 = {"width": 390, "height": 844}
IPAD = {"width": 1180, "height": 820}
SCREENS = {
    "setup": ["#homeSetupCapture"],
    "capture": ["#homeSetupCapture", "#setupMatchCapture"],
    "teams": ["#homeSetupCapture", "#setupTeamManagement"],
    "insights": ["#homeInsights"],
    "library": ["#homeInsights", "#insightsMatchLibrary"],
    "watch": ["#homeWatch"],
    "settings": ["#homeSettings"],
}
FRAME = """() => {
  const shown = (s) => [...document.querySelectorAll(s)].filter((e) => e.checkVisibility());
  const one = (s) => { const l = shown(s); if (l.length !== 1) throw new Error(s + ' ' + l.length); return l[0]; };
  const box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); };
  const back = one('.app-back'), c = getComputedStyle(back), title = one('.app-head h2'), panel = one('.app-panel');
  return { logo: box(one('.app-bar-logo .brand-logo')), back: [...box(back).slice(0, 2), box(back)[3]],
    shape: [c.borderRadius, c.fontSize, c.fontWeight, c.backgroundColor, c.borderTopColor], title: box(title),
    size: getComputedStyle(title).fontSize, panel: box(panel), fits: document.documentElement.scrollWidth <= innerWidth };
}"""


def open_home(browser, viewport):
    page = browser.new_page(viewport=viewport)
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    return page, errors


@pytest.mark.parametrize("theme", ["nuit", "carbon", "light"])
@pytest.mark.parametrize("viewport", [IPHONE_13, IPAD], ids=["iphone", "ipad"])
def test_the_logo_and_the_back_button_never_move(browser, viewport, theme):
    page, errors = open_home(browser, viewport)
    page.evaluate("t => localStorage.setItem('volleyLive.theme.v1', JSON.stringify(t))", theme)
    found = {}
    for name, clicks in SCREENS.items():
        page.reload()
        for selector in clicks:
            page.locator(selector).click()
        found[name] = page.evaluate(FRAME)
    page.goto(SPECTATOR_URI + "#clubs")
    page.locator("#clubsScreen .app-panel").wait_for()
    found["clubs"] = page.evaluate(FRAME)
    first = found["setup"]
    for name, frame in found.items():
        for part in ("logo", "back", "shape", "size"):
            assert frame[part] == first[part], (name, part)
        assert frame["title"][:2] == first["title"][:2], (name, "the title")
        assert frame["title"][0] == frame["panel"][0], (name, "the title starts where the large card starts")
        assert frame["title"][1] + frame["title"][3] <= frame["panel"][1], (name, "the title is above the card")
        assert frame["fits"], name
    assert first["back"][2] >= 44
    assert errors == []


def test_the_club_page_has_the_same_back_button(browser):
    page = browser.new_page(viewport=IPHONE_13)
    page.add_init_script(SERVER)
    page.add_init_script(f"localStorage.setItem('volleyLive.syncConfig.v1', {json.dumps(CONFIG)});")
    page.goto(SPECTATOR_URI + "#clubs")
    page.locator("[data-clubs-club]").first.wait_for()
    where = "e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.height, getComputedStyle(e).borderRadius]; }"
    directory = page.locator(".app-back").evaluate(where)
    page.locator("[data-clubs-club]").first.click()
    page.locator(".clubs-head-club .cp-id").wait_for(state="attached")
    assert page.locator(".app-back").evaluate(where) == directory


@pytest.mark.parametrize("viewport", [IPHONE_13, IPAD, {"width": 844, "height": 390}], ids=["iphone", "ipad", "side"])
def test_the_cards_of_the_home_have_one_height(browser, viewport):
    page, errors = open_home(browser, viewport)
    cards = page.locator(".home-zone-card:visible, #homeSettings")
    assert cards.count() == 5
    heights = {round(cards.nth(i).bounding_box()["height"]) for i in range(5)}
    assert heights == {68}
    assert errors == []


def test_the_place_of_the_logo_is_kept_while_its_file_loads(browser):
    page, errors = open_home(browser, IPHONE_13)
    page.locator("#homeSettings").click()
    loaded = page.evaluate(FRAME)["logo"]
    page.add_style_tag(content="html body .app-bar-logo .brand-logo { content: url('not-there.svg') !important; }")
    assert page.evaluate(FRAME)["logo"] == loaded
    assert errors == []
