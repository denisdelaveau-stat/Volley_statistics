"""Coach View consistency fixes: rotation KPI counts, skill value colours in PLAYER FOCUS, no horizontal overflow on
iPhone 13 (portrait and landscape), brand and source badge never overlap."""
import json

from helpers import APP_URI, ROOT
from capture_v1 import capture_v1

V1 = capture_v1()


def open_coach(browser, viewport):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "raw => { localStorage.clear(); sessionStorage.clear();"
        " sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw)); }",
        V1,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(150)
    return page, errors


def test_rotation_side_out_and_break_point_counts_match_their_percentages(browser):
    page, errors = open_coach(browser, {"width": 1180, "height": 820})
    page.locator('[data-coach-tab="rotations"]').click()
    for rotation in ("p1", "p2", "p3", "p4", "p5", "p6"):
        page.locator(f'.rotation-tabs [data-rotation="{rotation}"]').click()
        cards = page.locator(".rotation-kpis > *")
        for index, unit in ((0, "réceptions"), (1, "services")):
            text = cards.nth(index).inner_text()
            if "%" not in text:
                continue
            value = int(text.split("%")[0].split()[-1])
            counts = [line for line in text.splitlines() if unit in line][0]
            n, d = (int(x) for x in counts.split()[0].split("/"))
            assert round(n * 100 / d) == value, (rotation, text)
    assert errors == []
    page.close()


def test_player_focus_colours_values_by_status_not_by_skill(browser):
    page, errors = open_coach(browser, {"width": 1180, "height": 800})
    page.locator('[data-coach-tab="live-court"]').click()
    page.locator('[data-live-player]').last.click()  # #14 Louca: 3 kills, 0 error
    page.wait_for_timeout(150)
    attack = page.locator(".focus-attack .pc-value")
    assert attack.inner_text() == "+100 %"
    # DOM-THRESHOLDS (NAIA MEN — DEFAULT): 3 attacks is below the 5-action sample, so the value stays grey whatever
    # it is — never the skill colour, never green on so few actions.
    assert "tone-neutral" in attack.get_attribute("class")
    # Low sample: only the red « ! » on the counts line, no sentence (UI-PLAYER-CARD-122).
    assert page.locator(".focus-attack .pc-counts .pc-low-sample").count() == 1
    muted = page.evaluate("getComputedStyle(document.querySelector('.player-focus-view')).getPropertyValue('--live-muted').trim()")
    assert attack.evaluate("e => getComputedStyle(e).color") == page.evaluate(
        "c => { const s = document.createElement('span'); s.style.color = c; document.body.appendChild(s);"
        " const v = getComputedStyle(s).color; s.remove(); return v; }",
        muted,
    )
    assert errors == []
    page.close()


def test_no_horizontal_overflow_on_iphone_and_badge_clear_of_brand(browser):
    for viewport, views in (
        ({"width": 390, "height": 763}, ("overview", "rotations", "roster")),
        ({"width": 750, "height": 369}, ("overview", "live-court", "rotations", "roster")),
    ):
        for view in views:
            page, errors = open_coach(browser, viewport)
            if view != "overview":
                page.locator(f'[data-coach-tab="{view}"]').click()
                page.wait_for_timeout(120)
            width = page.evaluate(
                "Math.max(document.documentElement.scrollWidth, document.getElementById('coachScreen').scrollWidth)"
            )
            assert width <= viewport["width"], (viewport, view, width)
            if view == "overview":
                overlap = page.evaluate(
                    """() => { const a = document.querySelector('.coach-brand').getBoundingClientRect(),
                      b = document.querySelector('.coach-live').getBoundingClientRect();
                      return !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top); }"""
                )
                assert not overlap, viewport
            assert errors == []
            page.close()


def test_live_court_on_ipad_portrait_and_rotation_from_the_phone_gate(browser):
    # iPad portrait: the court shows (only phones held in portrait are asked to rotate).
    page, errors = open_coach(browser, {"width": 820, "height": 1136})
    page.locator('[data-coach-tab="live-court"]').click()
    page.wait_for_timeout(120)
    assert page.locator(".live-landscape-gate").count() == 0
    assert page.locator(".live-player-card").count() == 6
    page.close()
    # Phone portrait shows the gate; turning the phone renders the court without any other action.
    page, errors = open_coach(browser, {"width": 390, "height": 844})
    page.locator('[data-coach-tab="live-court"]').click()
    page.wait_for_timeout(120)
    assert page.locator(".live-landscape-gate").count() == 1
    page.set_viewport_size({"width": 844, "height": 390})
    page.wait_for_timeout(300)
    assert page.locator(".live-landscape-gate").count() == 0
    assert page.locator(".live-player-card").count() == 6
    assert errors == []
    page.close()


def test_live_court_and_player_focus_fit_an_ipad_mini_with_44_px_targets(browser):
    for viewport in ({"width": 1133, "height": 724}, {"width": 744, "height": 1089}):
        page, errors = open_coach(browser, viewport)
        page.locator('[data-coach-tab="live-court"]').click()
        page.wait_for_timeout(150)
        for view in ("live-court", "player-focus"):
            if view == "player-focus":
                page.locator("[data-live-player]").last.click()
                page.wait_for_timeout(150)
            size = page.evaluate(
                "() => { const s = document.getElementById('coachScreen'); return {h: s.scrollHeight, w: s.scrollWidth}; }"
            )
            assert size["w"] <= viewport["width"], (viewport, view, size)
            if view == "live-court":
                assert size["h"] <= viewport["height"] + 2, (viewport, view, size)
            else:
                # UI-PLAYER-CARD-61 and O8: the sheet may scroll below the first row of indicators on an iPad mini; that row is fully visible.
                bottom = page.evaluate("() => document.querySelector('.pc-indicators .pc-tile').getBoundingClientRect().bottom")
                assert bottom <= viewport["height"], (viewport, bottom)
            # The section shortcuts are 28 px, as the period buttons beside them (product owner, 2026-12-11).
            small = page.evaluate(
                "() => [...document.querySelectorAll('#coachContent button:not(.rs-back):not(.coach-period button):not(.coach-jumps button)')].map(b => b.getBoundingClientRect())"
                ".filter(r => r.width && Math.min(r.width, r.height) < 44).length"
            )
            assert small == 0, (viewport, view)
        assert errors == []
        page.close()
