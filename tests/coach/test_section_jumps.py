"""Shortcuts to the sections of the long pages (player sheet, « Synthèse »): they stay under the title, are 44 px high
and bring the section just below them."""
from test_coach_insights import V1, open_coach


def jump(page, selector):
    page.locator(f'.coach-jumps [data-jump="{selector}"]').click()
    bar = page.eval_on_selector(".coach-jumps", "e => e.getBoundingClientRect().bottom")
    top = page.eval_on_selector(selector, "e => e.getBoundingClientRect().top")
    assert 0 <= top - bar <= 16, (selector, bar, top)


def test_shortcuts_of_the_set_summary_and_of_the_player_sheet(browser):
    page, errors = open_coach(browser, V1["events"][:122])
    page.locator("#coachAlert [data-alert-close]").click()
    page.evaluate("window.VolleyCoach.open('set-summary')")
    buttons = page.locator(".coach-jumps button")
    assert buttons.all_inner_texts() == ["Score", "Écart", "Causes", "Constats", "Rotations", "Joueurs", "Pistes"]
    assert min(b.bounding_box()["height"] for b in buttons.all()) >= 44
    jump(page, ".ss-causes")
    jump(page, ".ss-gap")
    page.evaluate("window.VolleyCoach.open('live-court')")
    page.locator("[data-open-player]").first.click()
    assert page.locator(".coach-jumps button").first.inner_text() == "Indicateurs"
    jump(page, "#sheetPanel-attack")
    jump(page, ".pc-indicators")
    assert errors == []
    page.close()
