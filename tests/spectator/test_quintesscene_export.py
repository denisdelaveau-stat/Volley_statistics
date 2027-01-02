"""Export for QuintesScene: the card of a player (UI-SPECTATOR-FOLLOW-128) and the sheet of the library (UI-LIBRARY-35)."""
import json

import pytest

from helpers import APP_URI, page_errors
from spectator_support import open_spectator

SITE = "https://denisdelaveau-stat.github.io/quintesscene-site/"
LANGS = ["fr", "en", "de", "es", "it", "nl", "pl", "tr", "el"]
FITS = """sel => { var b = document.querySelector(sel); return [document.documentElement.scrollWidth - innerWidth]
  .concat([...b.querySelectorAll('*')].map(e => Math.max(e.scrollWidth - e.clientWidth > 1 && getComputedStyle(e).display !== 'inline'
    && !e.matches('legend, .visually-hidden') ? 1 : 0, e.getBoundingClientRect().right - innerWidth))); }"""


def match(timed=True, mode=None):
    kinds = [("attack", "point", 7), ("attack", "error", 7), ("block", "point", 7), ("reception", "neutral", 8), ("service", "point", 8)]
    events = [{"id": i + 1, "set": 1, "player": p, "action": a, "result": r, "winningTeam": "team2" if r == "error" else "team1",
               "scoreA": i, "scoreB": 1, "timestamp": f"2026-12-18T12:00:{10 + i}.000Z" if timed else None}
              for i, (a, r, p) in enumerate(kinds)]
    roster = [{"number": n, "name": name, "position": "oh", "present": True, "active": True} for n, name in ((7, "Alex"), (8, "Sam"))]
    data = {"id": "m-qs", "name": "Biot U15 vs Nice", "status": "finished", "currentSet": 1, "detailLevel": "advanced",
            "team": {"name": "Biot U15", "roster": roster}, "opponent": {"name": "Nice"}, "firstRally": {"antibesState": "reception"}}
    if mode:
        data["entryMode"] = mode
    return {"format": "volley-live-capture", "version": 1, "match": data, "events": events, "chartData": []}


def set_language(page, lang):
    if lang != "fr":
        page.evaluate("l => localStorage.setItem('volleyLive.language.v1', JSON.stringify(l))", lang)
        page.reload()
        page.wait_for_function("l => document.documentElement.lang === l", arg=lang)


def player_card(browser, data, lang="fr"):
    page, errors = open_spectator(browser, data, {"width": 390, "height": 844})
    set_language(page, lang)
    page.locator('[data-tab="follow"]').click()
    page.locator("#followPick").select_option("HOME:7")
    page.locator(".follow-figures").wait_for()
    return page, errors


def library(browser, data, lang="fr"):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = page_errors(page)
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.reload()
    set_language(page, lang)
    page.evaluate("window.VolleyMatchHub.openLibrary('library', 'insights')")
    page.locator("#matchLibraryFile").set_input_files(
        {"name": "match.json", "mimeType": "application/json", "buffer": json.dumps(data).encode()})
    page.locator("#libraryOpenSpectator:not([disabled])").wait_for()
    return page, errors


def saved(page, button):
    with page.expect_download() as d:
        page.locator(button).click()
    return d.value.suggested_filename, json.loads(open(d.value.path(), encoding="utf8").read())


def test_the_card_of_a_player_exports_his_public_moments_and_links_to_the_site(browser):
    page, errors = player_card(browser, match())
    figures = page.locator(".follow-tile b").all_inner_texts()
    assert figures == ["2", "1", "1", "0"], "a match entered in the application fills the card (UI-SPECTATOR-FOLLOW-09)"
    assert page.locator(".follow-feed li").count() >= 2
    card = page.locator(".qs-card")
    assert "(2)" in card.inner_text()
    link = card.locator("a")
    assert link.get_attribute("href") == SITE and link.get_attribute("rel") == "noopener noreferrer"
    assert card.locator(".qs-go").bounding_box()["height"] >= 44 and link.bounding_box()["height"] >= 44
    name, data = saved(page, ".qs-go")
    assert name == "quintesscene-2026-12-18-biot-u15-nice-7-alex.json"
    assert [(a["type"], a["result"], a["player"]["number"]) for a in data["actions"]] == [("attack", "point", "7"), ("block", "point", "7")]
    assert name in page.locator(".follow-toast").inner_text()
    assert errors == []


def test_no_card_when_the_match_has_no_time(browser):
    page, errors = player_card(browser, match(timed=False))
    assert page.locator(".qs-card").count() == 0
    assert errors == []


def test_the_library_exports_the_team_or_one_player(browser):
    page, errors = library(browser, match())
    page.locator("#libraryQuintesScene").click()
    box = page.locator("#quintessceneDialog")
    assert box.locator(".qs-option").all_inner_texts() == ["Toute l’équipe\n5", "#7 Alex\n3", "#8 Sam\n2"]
    assert box.locator("a").get_attribute("href") == SITE
    _, team = saved(page, "[data-qs-save]")
    assert len(team["actions"]) == 5 and team["player"] is None
    box.locator(".qs-option", has_text="Sam").click()
    assert "(2)" in box.locator("[data-qs-save]").inner_text()
    name, sam = saved(page, "[data-qs-save]")
    assert {a["player"]["number"] for a in sam["actions"]} == {"8"} and name.endswith("-8-sam.json")
    box.locator("[data-qs-close]").click()
    assert not box.is_visible()
    assert errors == []


def test_the_library_says_when_nothing_can_be_exported_and_hides_it_for_a_score_only_match(browser):
    page, errors = library(browser, match(timed=False))
    page.locator("#libraryQuintesScene").click()
    assert "n’est pas enregistrée" in page.locator("#quintessceneDialog").inner_text()
    assert page.locator("[data-qs-save]").count() == 0
    page.close()
    page, more = library(browser, match(mode="SCORE"))
    assert page.locator("#libraryQuintesScene").is_hidden()
    assert errors == more == []


@pytest.mark.parametrize("lang", LANGS)
def test_the_card_and_the_sheet_fit_an_iphone_13_in_each_language(browser, lang):
    page, errors = player_card(browser, match(), lang)
    assert max(page.evaluate(FITS, ".qs-card")) <= 0
    page.close()
    page, more = library(browser, match(), lang)
    page.locator("#libraryQuintesScene").click()
    assert max(page.evaluate(FITS, "#quintessceneDialog")) <= 0
    box = page.locator("#quintessceneDialog").bounding_box()
    assert box["y"] >= 0 and box["y"] + box["height"] <= 844
    assert errors == more == []
