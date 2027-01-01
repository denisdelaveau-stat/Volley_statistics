"""SYS-OFFICIAL (slice CO5): the official standings on the team page, « feuille imprimée punaisée » (variant B of
2026-12-23): five rows around the team on the wall, one button to the CLASSEMENT tab with every row in the official
order; « Classement indisponible » when they cannot be read; nothing for a team without an official page; « heure à
confirmer » and « Source officielle FFVolley » on an official match. Against the stand-in of test_clubs.py."""
import json

from clubs_support import CONFIG, IPHONE_13, SERVER, screen, team_results, v2_page
from spectator_support import SPECTATOR_URI

UI_LANGUAGE = None
TEST_ROLE = None

ROWS = [("VB Estuaire", 22), ("Les Albatros", 20), ("Côte Sauvage", 19), ("Biot Seniors F", 18), ("Les Mouettes", 15),
        ("Les Goélands", 12), ("VB Océan", 9), ("Les Cormorans", 4)]
STANDINGS = {"t-sen": {
    "poolLabel": "R2F - CHAMPIONNAT REGIONAL 2 FEMININ POULE A", "season": "2026/2027", "source": "FFVolley",
    "retrievedAt": "2026-12-22T06:00:00Z", "stale": False,
    "rows": [{"position": i + 1, "team": n, "points": p, "played": 9, "won": 9 - i, "lost": i, "me": n == "Biot Seniors F"}
             for i, (n, p) in enumerate(ROWS)]}}


OFFICIAL_RESULT = {"matchId": None, "official": True, "teamId": "t-sen", "team": "Biot Seniors F",
                   "endedAt": "2026-12-19T19:00:00+00:00", "opponent": "Côte Sauvage", "home": True,
                   "competition": "Régionale 2 F · Poule A", "setsA": 1, "setsB": 3, "sets": [], "won": False, "mvp": None}


def open_team(browser, viewport=IPHONE_13, standings=STANDINGS, flag=True, official_next=False, results=None,
              hash_="#clubs&c=as-biot-volley&t=biot-seniors-f"):
    page_data = v2_page()
    if results is not None:
        page_data["results"] = results["t-sen"]
    page_data["teams"][1]["standings"] = flag
    if official_next:
        for m in page_data["upcoming"]:
            if m["id"] == "p2":
                m.update(official=True, timeTbc=True)
        page_data["next"] = page_data["teams"][1]["next"] = [m for m in page_data["upcoming"] if m["id"] == "p2"][0]
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    page.add_init_script("window.__session = { user: { id: 'u1', email: 'fan@x.fr' } };")  # the results are for the followers (050)
    page.add_init_script("window.__page = %s; window.__results = %s; window.__standings = %s;"
                         % (json.dumps(page_data), json.dumps(results or team_results()), json.dumps(standings)))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + hash_)
    page.wait_for_timeout(900)
    return page, errors


def test_the_sheet_on_the_wall_shows_five_rows_around_the_team_and_opens_the_full_standings(browser):
    page, errors = open_team(browser, {"width": 1280, "height": 900})
    sheet = screen(page).locator(".tp-sheet")
    assert sheet.count() == 1 and sheet.evaluate("e => e.tagName") == "BUTTON"
    names = sheet.locator("tbody td:nth-child(2)").all_inner_texts()
    assert names == ["Les Albatros", "Côte Sauvage", "Biot Seniors F", "Les Mouettes", "Les Goélands"]
    assert sheet.locator("tr.me").inner_text().startswith("4")
    assert "Source FFVolley · 22 déc." in sheet.inner_text()
    assert "Biot Seniors F 4e" in sheet.get_attribute("aria-label")
    sheet.click()
    rows = screen(page).locator(".tp-rank tbody tr")
    assert rows.count() == 8, "every row of the pool"
    assert [r.split("\t")[1] for r in rows.all_inner_texts()][:2] == ["VB Estuaire", "Les Albatros"], "official order"
    assert screen(page).locator(".tp-rank tr.me").get_attribute("aria-current") == "true"
    assert screen(page).locator('[data-clubs-tab="rank"].cp-tab').get_attribute("aria-selected") == "true"
    assert errors == []
    page.close()


def test_on_an_iphone_the_sheet_follows_the_poster_without_widening_the_page(browser):
    page, errors = open_team(browser)
    order = page.evaluate("""() => [...document.querySelectorAll('.tp-row > *, .tp-side > *')]
        .filter(e => getComputedStyle(e).display !== 'none' && !e.classList.contains('tp-side'))
        .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
        .map(e => e.className.split(' ')[0])""")
    assert order[:2] == ["tp-poster", "tp-sheet"]
    assert "glisse pour voir le classement et les MVP" in screen(page).inner_text()
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    assert errors == []
    page.close()


def test_unavailable_standings_say_so_and_are_not_a_button(browser):
    page, errors = open_team(browser, {"width": 1280, "height": 900}, standings={})
    none = screen(page).locator(".tp-sheet-none")
    assert none.count() == 1 and none.evaluate("e => e.tagName") == "DIV"
    assert "Classement indisponible" in none.inner_text()
    assert errors == []
    page.close()


def test_a_team_without_an_official_page_has_no_sheet_nor_tab(browser):
    page, errors = open_team(browser, flag=False)
    assert screen(page).locator(".tp-sheet").count() == 0
    assert screen(page).locator('[data-clubs-tab="rank"]').count() == 0
    assert not any(c["name"] == "team_public_standings" for c in page.evaluate("window.__calls"))
    assert errors == []
    page.close()


def test_an_official_match_without_time_says_time_to_be_confirmed(browser):
    page, errors = open_team(browser, official_next=True)
    poster = screen(page).locator(".tp-poster").inner_text()
    assert "heure à confirmer" in poster.lower() and "SOURCE OFFICIELLE FFVOLLEY" in poster.upper()
    screen(page).locator('[data-clubs-tab="cal"]').click()
    row = screen(page).locator('[data-cp-planned="p2"]').inner_text()
    assert "heure à confirmer" in row and "FFVolley" in row
    assert errors == []
    page.close()


def test_an_official_result_is_in_the_results_with_its_score_and_the_source_without_sets_nor_mvp(browser):
    results = team_results()
    results["t-sen"] = sorted(results["t-sen"] + [OFFICIAL_RESULT], key=lambda r: r["endedAt"], reverse=True)
    page, errors = open_team(browser, results=results)
    screen(page).locator('[data-clubs-tab="cal"]').click()
    row = screen(page).locator("[data-cp-official]")
    assert row.count() == 1
    text = row.inner_text()
    assert "Côte Sauvage" in text and "PERDU 1–3" in text and "À domicile · FFVolley" in text
    assert "MVP" not in text
    assert screen(page).locator("[data-cp-result]").count() == 5, "mixed with the captured results"
    assert errors == []
    page.close()
    page, errors = open_team(browser, results=results, hash_="#clubs&c=as-biot-volley")
    screen(page).locator('[data-clubs-tab="res"]').click()
    club_row = screen(page).locator("[data-cp-official]")
    assert club_row.count() == 1 and "FFVolley" in club_row.inner_text()
    assert errors == []
    page.close()
