"""Who entered a match (SYS-SHARE-56, lot SL3): the rosette of the staff and « Partagé par un particulier »."""
import pytest

from match_mark_support import MATCH, OTHER, STAFF, SUPPORTER, marked, open_marked

CLUB = "#clubs&c=as-biot-volley"
LANGS = ["fr", "en", "de", "es", "it", "nl", "pl", "tr", "el"]


def tab(page, name):
    button = page.locator('#clubsScreen [data-clubs-tab="%s"]' % name)
    button.wait_for()
    button.click()


def test_the_live_matches_of_the_directory_say_who_entered_them(browser):
    page, errors = open_marked(browser)
    staff, other = (page.locator('.clubs-live[data-clubs-match="%s"]' % m) for m in (MATCH, OTHER))
    staff.wait_for()
    assert staff.locator('.clubs-live-teams .mm-rosette[aria-label="Match certifié par le club"]').count() == 1
    assert staff.locator("button, .mm-individual").count() == 0, "no button inside the button of the card"
    assert other.locator(".mm-rosette").count() == 0
    assert other.locator(".mm-individual").inner_text() == "Partagé par un particulier"
    assert errors == []


def test_the_club_page_marks_its_lives_and_results(browser):
    page, errors = open_marked(browser, CLUB)
    tab(page, "live")
    staff, other = (page.locator('[data-cp-live="%s"]' % m) for m in (MATCH, OTHER))
    assert staff.locator(".cp-lt .mm-rosette").count() == 1 and staff.locator(".mm-individual").count() == 0
    assert other.locator(".mm-rosette").count() == 0 and other.locator(".mm-individual").count() == 1
    tab(page, "res")
    rows = page.locator("[data-cp-result]")
    assert [rows.nth(i).locator(".mm-rosette").count() for i in range(3)] == [1, 0, 0]
    assert [rows.nth(i).locator(".mm-individual").count() for i in range(3)] == [0, 1, 0], "nothing on a federation result"
    assert errors == []


def test_the_rosette_explains_itself_at_a_touch(browser):
    page, errors = open_marked(browser, CLUB)
    tab(page, "live")
    rosette = page.locator(".cp-livecard .mm-tap")
    rosette.click()
    tip = page.locator("#matchMarkTip")
    assert tip.inner_text() == "Saisi par le staff du club" and rosette.get_attribute("aria-expanded") == "true"
    box = tip.bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 390 and box["y"] >= 0
    page.keyboard.press("Escape")
    assert tip.count() == 0 and rosette.get_attribute("aria-expanded") == "false"
    assert errors == []


def test_the_team_page_marks_the_live_poster_and_the_calendar(browser):
    page, errors = open_marked(browser, CLUB + "&t=biot-seniors-f")
    page.locator(".tp-live .mm-individual").wait_for()
    assert page.locator(".tp-live .mm-rosette").count() == 0
    tab(page, "cal")
    assert page.locator(".tp-ev-live .mm-individual").count() == 1
    page.locator('[data-cp-result="r1"] .mm-rosette').wait_for()
    assert page.locator('[data-cp-result="r2"] .mm-individual').count() == 1
    assert page.locator('[data-cp-result="r3"]').locator(".mm-rosette, .mm-individual").count() == 0
    assert errors == []


@pytest.mark.parametrize("marks, text", [(STAFF, "Match certifié par le club"), (SUPPORTER, "Partagé par un particulier"), ({}, None)])
def test_the_page_of_a_match_says_it_once_and_only_from_the_server(browser, marks, text):
    page, errors = open_marked(browser, "#public=" + MATCH, match=marks)
    page.locator("#shareState.share-live").wait_for()
    line = page.locator("#shareMark")
    assert line.count() == (1 if text else 0)
    if text:
        assert line.inner_text().strip() == text
    assert errors == []


def test_an_older_server_shows_no_mark(browser):
    page, errors = open_marked(browser, data=marked({}, {}))
    page.locator(".clubs-live").first.wait_for()
    assert page.locator(".mm-rosette, .mm-individual, .mm-person").count() == 0
    assert errors == []


@pytest.mark.parametrize("lang", LANGS)
def test_the_marks_fit_an_iphone_13_in_each_language(browser, lang):
    page, errors = open_marked(browser, CLUB, lang=lang)
    page.wait_for_function("l => document.documentElement.lang === l", arg=lang)
    for name in ("live", "res"):
        tab(page, name)
        out = page.evaluate("""() => { var s = document.getElementById('clubsScreen');
          return [s.scrollWidth - s.clientWidth].concat([...s.querySelectorAll('.mm-rosette, .mm-individual')].map(function (e) {
            var b = e.getBoundingClientRect(), p = e.closest('li').getBoundingClientRect();
            return Math.max(p.left - b.left, b.right - p.right, e.matches('.mm-individual') ? e.scrollWidth - e.clientWidth - 1 : 0); })); }""")
        assert len(out) >= 3 and max(out) <= 0, (lang, name, out)
    assert errors == []
