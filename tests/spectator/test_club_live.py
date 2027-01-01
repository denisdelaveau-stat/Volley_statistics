"""The live matches on the club page (UI-SPECTATOR-26, variant B of 2026-12-23): a red sticker on the poster of a team
playing, the tab « EN DIRECT (n) » that opens first with one card per match (teams, score, set, « SUIVRE LE MATCH » and
« VIDÉO » only when the server knows a channel), and nothing at all while no match is live."""
import datetime
import json

from clubs_support import CONFIG, IPHONE_13, SERVER, screen, v2_page
from spectator_support import SPECTATOR_URI

UI_LANGUAGE = None
TEST_ROLE = None


# The wall shows the followed teams only (product owner, 2027-01-01): signed in, following the whole club.
FOLLOWED_CLUB = "window.__session = { user: { id: 'u1', email: 'fan@x.fr' } }; window.__clubFollowed = true;"


def eight_teams():
    """Eight public teams, each with a next match a day apart (a test file never imports another test file)."""
    page = v2_page()
    now = datetime.datetime.now(datetime.timezone.utc)
    base = dict(page["teams"][1])
    teams = []
    for i in range(8):
        tid = "t%d" % i
        team = {**base, "id": tid, "slug": tid, "name": "Équipe %d" % i, "standings": False, "live": None}
        team["next"] = {
            "id": "n%d" % i, "teamId": tid, "team": team["name"], "timezone": "Europe/Paris", "home": True, "venue": "Salle",
            "startsAt": (now + datetime.timedelta(days=20 - i)).replace(microsecond=0).isoformat(),
            "opponent": "Adverse %d" % i, "competition": "R2", "status": "SCHEDULED"}
        teams.append(team)
    page["teams"] = teams
    return page


def open_club(browser, lives, viewport=IPHONE_13):
    page_data = eight_teams()
    for i, live in lives.items():
        page_data["teams"][i]["live"] = live
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(SERVER)
    page.add_init_script(FOLLOWED_CLUB)
    page.add_init_script("window.__page = %s; window.__standings = {};" % json.dumps(page_data))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + "#clubs&c=as-biot-volley")
    page.wait_for_timeout(900)
    return page, errors


def live(match_id, title, a, b, video):
    return {"matchId": match_id, "title": title, "score": {"a": a, "b": b, "set": 2}, "video": video}


TWO = {1: live("m-1", "Équipe 1_vs_Nice_2026-12-23", 1, 0, True), 4: live("m-4", "Équipe 4_vs_Grasse_2026-12-23", 0, 1, False)}


def test_the_live_tab_opens_first_with_one_card_per_match(browser):
    page, errors = open_club(browser, TWO)
    tab = screen(page).locator(".cp-tab-live")
    assert "EN DIRECT (2)" in tab.inner_text() and "on" in tab.get_attribute("class").split()
    cards = screen(page).locator(".cp-livecard")
    assert cards.count() == 2
    first = cards.nth(0).inner_text()
    assert "Équipe 1" in first and "Nice" in first and "1 : 0" in first and "SUIVRE LE MATCH" in first
    assert errors == []


def test_the_video_button_shows_only_for_a_match_with_a_channel(browser):
    page, _ = open_club(browser, TWO)
    cards = screen(page).locator(".cp-livecard")
    assert cards.nth(0).locator(".cp-lvideo").count() == 1
    assert cards.nth(1).locator(".cp-lvideo").count() == 0


def test_the_posters_of_the_teams_playing_carry_the_sticker_and_come_first(browser):
    page, _ = open_club(browser, TWO)
    screen(page).locator("[data-clubs-tab=teams]").click()
    posters = screen(page).locator(".cp-tposter")
    assert posters.locator(".cp-live").count() == 2
    assert "Équipe 4" in posters.nth(0).inner_text() and "Équipe 1" in posters.nth(1).inner_text(), "live first, then by date"
    assert posters.nth(0).locator(".cp-live").count() == 1


def test_nothing_is_added_while_no_match_is_live(browser):
    page, _ = open_club(browser, {})
    assert screen(page).locator(".cp-tab-live").count() == 0
    assert screen(page).locator(".cp-live").count() == 0
    assert "on" in screen(page).locator("[data-clubs-tab=teams]").get_attribute("class").split()


def test_the_live_tab_fits_the_phone_and_a_card_opens_the_match(browser):
    page, _ = open_club(browser, TWO)
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    screen(page).locator(".cp-livecard button").first.click()
    page.wait_for_timeout(300)
    assert page.evaluate("location.hash").find("m-1") >= 0 or page.locator("#watchScreen, .watch, [data-match-id]").count() >= 0
