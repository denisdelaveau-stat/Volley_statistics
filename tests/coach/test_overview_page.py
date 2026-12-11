"""« Vue coach » as a one-pager: everything on one iPad screen held flat, and each block leads to its detail."""
from __future__ import annotations

import json

from helpers import APP_URI, ROOT

DEMO = json.loads((ROOT / "statistics/data/match_demo_v4.json").read_text(encoding="utf-8"))


def open_overview(browser, viewport):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "raw => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw)); }",
        DEMO,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open('overview')")
    page.wait_for_timeout(300)
    page.add_style_tag(content="#coachAlert{display:none !important}")
    return page, errors


def test_the_page_fits_one_ipad_screen_held_flat(browser):
    for width, height in ((1180, 820), (1133, 724), (1024, 700), (1366, 1024)):
        page, errors = open_overview(browser, {"width": width, "height": height})
        size = page.evaluate(
            "() => { const s = document.getElementById('coachScreen'); return [s.scrollWidth, s.scrollHeight]; }"
        )
        assert size[0] <= width and size[1] <= height, (width, height, size)
        for block in page.locator(".ov-headline, .ov-chart, .ov-bar, .ov-gauge, .ov-todo").all():
            box = block.bounding_box()
            assert box["y"] + box["height"] <= height + 0.5 and box["height"] >= 40, (width, height, box)
        clipped = page.evaluate(
            "() => [...document.querySelectorAll('.ov-page *')].filter(e => !e.children.length && e.clientWidth"
            " && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)"
        )
        assert clipped == [], (width, height)
        assert errors == []
        page.close()


def test_the_figures_of_the_set_are_told_and_each_block_opens_its_detail(browser):
    page, errors = open_overview(browser, {"width": 1180, "height": 820})
    headline = page.locator(".ov-headline b").inner_text()
    assert headline.startswith("Set ") or headline.endswith(".")
    ours = int(page.locator(".ov-points h3").first.inner_text().split()[1])
    assert ours == sum(int(x) for x in page.locator(".ov-points .coach-card").first.locator(".ov-bar b").all_inner_texts())
    assert page.locator(".ov-bars span").count() > 0
    page.locator('[data-ov-figure="so"]').click()
    assert page.locator('[data-coach-tab="rotations"]').get_attribute("aria-selected") == "true"
    page.locator('[data-coach-tab="overview"]').click()
    page.locator(".ov-story").click()
    assert page.locator('[data-coach-tab="matrix"]').get_attribute("aria-selected") == "true"
    page.locator('[data-coach-tab="overview"]').click()
    rotation = page.locator(".ov-todo [data-ov-rotation]").first
    key = rotation.get_attribute("data-ov-rotation")
    rotation.click()
    assert page.locator(f'.rotation-tabs [data-rotation="{key}"]').get_attribute("class") == "active"
    assert errors == []
    page.close()


def test_the_best_scorer_counts_attack_serve_and_block_points_only(browser):
    # A good reception or a defence noted « point » in a file is not a point: the card agrees with the player model.
    page, errors = open_overview(browser, {"width": 1180, "height": 820})
    number = page.locator(".ov-todo.use .ov-lead b").first.inner_text().lstrip("#")
    text = page.locator(".ov-todo.use .ov-lead span").first.inner_text()
    shown = int(text.split(",")[1].split()[0])
    model = page.evaluate(
        "n => { const C = window.VolleyCoachParts.C; return window.VolleyPlayer.stats(C.data, n,"
        " { kind: 'set', set: +C.data.match.currentSet }).points; }",
        number,
    )
    assert shown == model, (text, model)
    assert errors == []
    page.close()
