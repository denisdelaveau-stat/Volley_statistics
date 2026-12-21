"""Shortcuts to the sections of the long pages (player sheet, « Synthèse »): they stay under the title, are as high as its
buttons, bring the section just below them and highlight the section on screen."""
from coach_support import V1
from coach_support import open_coach_events as open_coach


def jump(page, selector):
    page.locator(f'.coach-jumps [data-jump="{selector}"]').click()
    bar = page.eval_on_selector(".coach-jumps", "e => e.getBoundingClientRect().bottom")
    top = page.eval_on_selector(selector, "e => e.getBoundingClientRect().top")
    assert 0 <= top - bar <= 16, (selector, bar, top)
    page.wait_for_timeout(500)
    assert page.locator(".coach-jumps button.active").evaluate_all("x => x.map(e => e.dataset.jump)") == [selector]


def test_shortcuts_of_the_set_summary_and_of_the_player_sheet(browser):
    page, errors = open_coach(browser, V1["events"][:122])
    page.locator("#coachAlert [data-alert-close]").click()
    page.evaluate("window.VolleyCoach.open('set-summary')")
    buttons = page.locator(".coach-jumps button")
    assert buttons.all_inner_texts() == ["Score", "Écart", "Causes", "Constats", "Rotations", "Joueurs", "Pistes"]
    assert {round(b.bounding_box()["height"]) for b in buttons.all()} == {28}
    page.wait_for_timeout(200)
    assert page.locator(".coach-jumps button.active").inner_text() == "Score", "the top of the page"
    jump(page, ".ss-causes")
    jump(page, ".ss-gap")
    page.evaluate("window.VolleyCoach.open('live-court')")
    page.locator("[data-open-player]").first.click()
    assert page.locator(".coach-jumps button").first.inner_text() == "Indicateurs"
    jump(page, "#sheetPanel-attack")
    jump(page, ".pc-indicators")
    # Scrolling by hand moves the highlight too.
    page.eval_on_selector("#sheetPanel-attack", "e => e.scrollIntoView()")
    page.wait_for_timeout(300)
    assert page.locator(".coach-jumps button.active").get_attribute("data-jump") == "#sheetPanel-attack"
    assert errors == []
    page.close()
