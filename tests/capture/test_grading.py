"""Serve and reception graded on the quality of the reception: four serve choices, three reception choices."""
from __future__ import annotations

from helpers import events
from capture_support import open_runtime

IPHONE_13 = {"width": 390, "height": 844}
IPAD = {"width": 1180, "height": 820}

# What each choice records: (label, result, quality).
SERVE = [("ACE", "point", None), ("BON", "neutral", "positive"), ("MOYEN", "neutral", "poor"), ("ERREUR", "error", None)]
RECEPTION = [("BONNE", "neutral", "positive"), ("MAUVAISE", "neutral", "poor"), ("POINT PERDU", "error", None)]


def button(page, result, quality):
    selector = f'[data-runtime-result="{result}"]'
    selector += f'[data-runtime-quality="{quality}"]' if quality else ":not([data-runtime-quality])"
    return page.locator(selector)


def select(page, action, author="3"):
    page.wait_for_timeout(540)
    page.locator(f'[data-runtime-author="{author}"]').click()
    page.locator(f'[data-runtime-action="{action}"]').click()


def labels(page, selector):
    return [text.split("\n")[0].strip() for text in page.locator(selector).all_inner_texts()]


def assert_on_screen(page, selector):
    width, height = page.viewport_size["width"], page.viewport_size["height"]
    for box in [item.bounding_box() for item in page.locator(selector).all()]:
        assert box["x"] >= 0 and box["x"] + box["width"] <= width + 0.5
        assert box["y"] >= 0 and box["y"] + box["height"] <= height + 0.5
        assert box["width"] >= 44 and box["height"] >= 44


def test_focus_offers_four_serve_grades_and_three_reception_grades_and_records_the_quality(browser):
    page, errors = open_runtime(browser, "FOCUS", IPHONE_13)
    for action, choices in (("service", SERVE), ("reception", RECEPTION)):
        for label, result, quality in choices:
            select(page, action)
            assert labels(page, ".runtime-result") == [choice[0] for choice in choices]
            assert_on_screen(page, ".runtime-result")
            button(page, result, quality).click()
            saved = events(page)[-1]
            assert (saved["result"], saved.get("quality")) == (result, quality), label
    # An ace scores for us, a lost reception for the opponent, a ball left in play for nobody.
    assert [event["winningTeam"] for event in events(page)] == ["team1", None, None, "team2", None, None, "team2"]
    assert errors == []
    page.close()


def test_other_actions_keep_point_neutral_and_error(browser):
    page, errors = open_runtime(browser, "FOCUS", IPHONE_13)
    select(page, "attack")
    assert page.locator(".runtime-result").count() == 3
    assert page.locator("[data-runtime-quality]").count() == 0
    button(page, "neutral", None).click()
    assert "quality" not in events(page)[-1]
    assert errors == []
    page.close()


def test_poker_and_gamepad_offer_the_same_grades(browser):
    for mode, viewport, selector in (
        ("FLOW", IPHONE_13, ".runtime-flow-status"),
        ("FLOW", IPAD, ".runtime-flow-status"),
        ("GAMEPAD", IPHONE_13, ".gamepad-inline-status button"),
        ("GAMEPAD", IPAD, ".gamepad-inline-status button"),
    ):
        page, errors = open_runtime(browser, mode, viewport)
        for action, choices in (("service", SERVE), ("reception", RECEPTION)):
            page.wait_for_timeout(540)
            page.evaluate(f"VLRuntimeInput.selectPlayer('3'); VLRuntimeInput.selectAction('{action}')")
            assert labels(page, selector) == [choice[0] for choice in choices], (mode, action)
            assert_on_screen(page, selector)
            page.locator(selector).nth(1).click()
            saved = events(page)[-1]
            assert (saved["action"], saved["result"], saved["quality"]) == (action, choices[1][1], choices[1][2])
        assert errors == [], (mode, errors)
        page.close()


def test_last_action_and_history_say_the_grade(browser):
    page, errors = open_runtime(browser, "FLOW", IPAD)
    page.evaluate("VLRuntimeInput.selectPlayer('3'); VLRuntimeInput.selectAction('service')")
    button(page, "neutral", "poor").click()
    assert page.locator(".runtime-flow-last").inner_text() == "Dernière action : #3 · Service · Moyen"
    assert "Moyen" in page.locator(".history-latest .result-badge").text_content()
    assert errors == []
    page.close()
