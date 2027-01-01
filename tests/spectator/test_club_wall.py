"""The wall of the club page (UI-SPECTATOR-23, variant B of 2026-12-23): one poster per team with its next match, the
nearest first, six at most until « Voir toutes les équipes », a colour per team, and the red tab « ★ LEADER » on a
team that leads its official standings (only with a fresh snapshot). Against the stand-in of test_clubs.py."""
import datetime
import json

from clubs_support import CONFIG, IPHONE_13, SERVER, screen, v2_page
from spectator_support import SPECTATOR_URI

UI_LANGUAGE = None
TEST_ROLE = None


# The wall shows the followed teams only (product owner, 2027-01-01): signed in, following the whole club.
FOLLOWED_CLUB = "window.__session = { user: { id: 'u1', email: 'fan@x.fr' } }; window.__clubFollowed = true;"


def eight_teams():
    page = v2_page()
    now = datetime.datetime.now(datetime.timezone.utc)
    base = dict(page["teams"][1])
    teams = []
    for i in range(8):
        tid = "t%d" % i
        team = {**base, "id": tid, "slug": tid, "name": "Équipe %d" % i, "standings": i in (3, 4)}
        team["next"] = None if i == 7 else {
            "id": "n%d" % i, "teamId": tid, "team": team["name"], "timezone": "Europe/Paris", "home": True, "venue": "Salle",
            "startsAt": (now + datetime.timedelta(days=20 - i)).replace(microsecond=0).isoformat(),
            "opponent": "Adverse %d" % i, "competition": "R2", "status": "SCHEDULED"}
        teams.append(team)
    page["teams"] = teams
    return page


def standings(lead, stale=False):
    names = ["Autre A", "Autre B", "Autre C"]
    order = (["Équipe %d" % lead] + names) if lead is not None else names
    return {"poolLabel": "R2 POULE A", "season": "2026/2027", "source": "FFVolley", "retrievedAt": "2026-12-22T06:00:00Z",
            "stale": stale, "rows": [{"position": i + 1, "team": n, "points": 20 - i, "played": 5, "won": 4, "lost": 1,
                                       "me": n.startswith("Équipe")} for i, n in enumerate(order)]}


def open_wall(browser, viewport=IPHONE_13, st=None, follow=FOLLOWED_CLUB, teams_followed=()):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(SERVER)
    if follow:
        page.add_init_script(follow)
    data = eight_teams()
    for team in data["teams"]:
        team["followed"] = team["id"] in teams_followed
    page.add_init_script("window.__page = %s; window.__standings = %s;" % (json.dumps(data), json.dumps(st or {})))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + "#clubs&c=as-biot-volley")
    page.wait_for_timeout(900)
    return page, errors


def test_the_wall_shows_six_posters_nearest_first_and_all_of_them_on_demand(browser):
    page, errors = open_wall(browser)
    posters = screen(page).locator(".cp-tposter")
    assert posters.count() == 6
    assert "Équipe 6" in posters.nth(0).inner_text(), "the nearest match comes first"
    assert "Adverse 6" in posters.nth(0).inner_text() and "dans " in posters.nth(0).inner_text()
    more = screen(page).locator("[data-clubs-wall-all]")
    assert "Voir toutes les équipes (8)" in more.inner_text()
    more.click()
    assert screen(page).locator(".cp-tposter").count() == 8
    assert "Pas de match prévu" in screen(page).locator(".cp-tnone").inner_text()
    assert "Réduire" in screen(page).locator("[data-clubs-wall-all]").inner_text()
    screen(page).locator("[data-clubs-wall-all]").click()
    assert screen(page).locator(".cp-tposter").count() == 6
    assert errors == []


def test_each_team_has_its_own_tone_and_a_poster_opens_the_team_page(browser):
    page, errors = open_wall(browser)
    tones = page.evaluate("[...document.querySelectorAll('.cp-tposter')].map(e => e.className.match(/cp-c\\d/)[0])")
    assert len(set(tones)) == 6, tones
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    screen(page).locator(".cp-tposter").first.click()
    page.wait_for_timeout(300)
    assert screen(page).locator(".tp-wall").count() == 1
    assert errors == []


def test_the_red_tab_marks_a_team_that_leads_its_official_standings(browser):
    page, errors = open_wall(browser, st={"t3": standings(3), "t4": standings(None)})
    page.wait_for_timeout(300)
    tabs = screen(page).locator(".cp-lead")
    assert tabs.count() == 1
    assert "LEADER" in tabs.inner_text()
    assert "Équipe 3" in screen(page).locator(".cp-tposter", has=page.locator(".cp-lead")).inner_text()
    assert errors == []


def test_a_stale_snapshot_shows_no_tab(browser):
    page, errors = open_wall(browser, st={"t3": standings(3, stale=True)})
    page.wait_for_timeout(300)
    assert screen(page).locator(".cp-lead").count() == 0
    assert errors == []


def test_signed_in_the_wall_shows_the_posters_of_the_followed_teams_only(browser):
    follow = "window.__session = { user: { id: 'u1', email: 'fan@x.fr' } };"
    page, errors = open_wall(browser, follow=follow, teams_followed=("t2", "t5"))
    posters = screen(page).locator(".cp-tposter")
    assert posters.count() == 2
    text = " ".join(posters.all_inner_texts())
    assert "Équipe 2" in text and "Équipe 5" in text and "Équipe 0" not in text
    assert screen(page).locator("[data-clubs-wall-all]").count() == 0
    # The list under the tabs (2027-01-01): a bell and the line of the next match on the followed teams only; the
    # others show their name alone (no « Pas de match prévu »).
    rows = screen(page).locator(".clubs-team")
    for i in range(rows.count()):
        row, mine = rows.nth(i), i in (2, 5)
        assert row.locator(".clubs-team-followed").count() == (1 if mine else 0), i
        assert row.locator(".clubs-idle").count() == (1 if mine else 0), i
        assert "Pas de match prévu" not in row.inner_text()
    assert rows.nth(2).locator(".clubs-team-followed").get_attribute("aria-label") == "Équipe suivie"
    assert rows.nth(2).bounding_box()["height"] <= 70, "one card, two lines, no taller than 70 px"
    # iPhone in portrait: nothing of the club in the head, its name and city on the band of the wall.
    assert screen(page).locator(".clubs-head-club .cp-id").bounding_box()["width"] <= 1
    assert screen(page).locator(".cp-name .cp-city").count() == 1
    assert errors == []


def test_without_a_followed_team_a_single_poster_says_so(browser):
    for follow in (None, "window.__session = { user: { id: 'u1', email: 'fan@x.fr' } };"):
        page, errors = open_wall(browser, follow=follow)
        assert screen(page).locator(".cp-tposter").count() == 0
        poster = screen(page).locator(".cp-hall .cp-poster")
        assert poster.count() == 1 and "Pas d’équipe suivie" in poster.inner_text()
        assert screen(page).locator(".cp-board").count() == 0
        assert page.evaluate("document.documentElement.scrollWidth") <= 390
        assert errors == []
        page.close()
