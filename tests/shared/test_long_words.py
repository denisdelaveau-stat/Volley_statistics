"""Words and dates of the 9 languages on the screens of the site pictures (SYS-I18N-25): the team wall writes its dates
and its countdown in the language, and a long word stays inside its poster or its button."""
import pytest
from coach_support import open_coach
from spectator.test_clubs import open_team

# The first letters of the countdown and the months of the wall, never the French ones in another language.
DAYS = {"fr": "J-3", "en": "D-3", "de": "T-3", "it": "G-3", "es": "D-3", "pl": "D-3", "el": "Η-3", "tr": "G-3", "nl": "D-3"}
OVERFLOW = """sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent).filter(e => {
  const r = document.createRange(); r.selectNodeContents(e);
  const t = r.getBoundingClientRect(), b = e.getBoundingClientRect();
  return t.left < b.left - 0.5 || t.right > b.right + 0.5; }).map(e => e.textContent)"""


@pytest.mark.parametrize("language", list(DAYS))
def test_the_team_wall_speaks_the_language_and_fits(browser_in, language):
    page, errors = open_team(browser_in(language, None), {"width": 1000, "height": 695})
    assert DAYS[language] in page.locator(".tp-board").inner_text()
    expected = page.evaluate(
        "l => new Intl.DateTimeFormat(l === 'en' ? 'en-GB' : l, { timeZone: 'Europe/Paris', weekday: 'short' })"
        ".format(new Date(window.__page.next.startsAt))", language)
    assert page.locator(".tp-poster .cp-date").inner_text().lower().startswith(expected.lower())
    assert page.evaluate(OVERFLOW, ".tp-poster .tp-where, .tp-poster .tp-big") == []
    assert errors == []


@pytest.mark.parametrize("language", ["de", "el", "nl", "tr"])
def test_the_coach_menu_fits_with_the_player_tab_and_na_is_written_once(browser_in, language):
    page, errors = open_coach(browser_in(language), {"width": 1180, "height": 820})
    page.locator('[data-coach-tab="roster"]').click()
    none = page.locator('[data-roster-momentum="INSUFFICIENT"]')
    assert none.inner_text().strip() == none.get_attribute("aria-label")
    page.evaluate("window.VolleyCoach.open('player-focus')")
    page.wait_for_timeout(200)
    assert page.evaluate(OVERFLOW, ".coach-nav button:not([hidden])") == []
    assert errors == []
