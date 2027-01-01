"""The directory « Clubs » of the Spectator View (spectator onboarding S4, mock-up 2B and the club page; SYS-SHARE-47,
-48, UI-SPECTATOR-18). The server is a stand-in: club_directory, club_public_page, public_match, public_notify_target
and follow_public_team answer from window.__dir; the server checks are in
supabase/tests/database/013_directory_and_final_result.test.sql."""
import json

from clubs_support import BIOT, CONFIG, IPHONE_13, MATCH, SERVER, screen, team_results, v2_page
from helpers import calls
from spectator_support import SPECTATOR_URI
from spectator_support import live_rows as rows


def teams_tab(page):
    """A club with a team playing opens on « EN DIRECT » (UI-SPECTATOR-26): these tests look at the team list."""
    tab = page.locator('#clubsScreen [data-clubs-tab="teams"]')
    if tab.count() and "on" not in (tab.get_attribute("class") or "").split():
        tab.click()

# No role stored by the test browser: it would reload the page after the first load (tests/conftest.py).
TEST_ROLE = None


def open_directory(browser, hash_="#clubs", configured=True, session=False, storage=None):
    page = browser.new_page(viewport=IPHONE_13)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    page.add_init_script("if (!window.__rows || !window.__rows.length) window.__rows = %s;" % json.dumps(rows(2)))
    if configured:
        page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    if session:
        page.add_init_script("window.__session = window.__session || { user: { id: 'u1', email: 'camille@exemple.fr' } };")
    for key, value in (storage or {}).items():
        page.add_init_script(
            "if (!sessionStorage.getItem('__seeded_' + %s)) { localStorage.setItem(%s, %s); sessionStorage.setItem('__seeded_' + %s, '1'); }"
            % (json.dumps(key), json.dumps(key), json.dumps(value), json.dumps(key)))
    page.goto(SPECTATOR_URI + hash_)
    page.wait_for_timeout(900)
    teams_tab(page)
    return page, errors


def test_the_directory_shows_the_live_matches_first_then_the_clubs_a_to_z(browser):
    page, errors = open_directory(browser, session=True)
    assert screen(page).is_visible()
    assert page.locator("#spectatorApp").is_hidden()
    text = screen(page).inner_text()
    assert "EN DIRECT" in text
    live = screen(page).locator(".clubs-live")
    assert live.count() == 1
    assert "Biot U15 – Nice" in live.inner_text() and "12 : 9" in live.inner_text() and "AS Biot Volley · Biot" in live.inner_text()
    names = screen(page).locator("[data-clubs-body] .clubs-club b").all_inner_texts()
    assert names == ["Antibes Volley", "AS Biot Volley", "Cannes Volley Club"]
    assert all(c["account"] for c in calls(page, "club_directory")), "the live matches are for the account that follows (050)"
    assert errors == []


def test_a_visitor_reads_the_directory_without_an_account_then_gets_the_live_matches_once_signed_in(browser):
    page, errors = open_directory(browser)
    assert screen(page).locator(".clubs-club").count() == 3 and screen(page).locator(".clubs-live").count() == 0
    assert calls(page, "club_directory")[0]["account"] is False, "read without an account"
    page.evaluate("VolleyAccount.client().auth.signInWithPassword({ email: 'fan@x.fr', password: 'x' })")
    screen(page).locator(".clubs-live").wait_for()
    assert calls(page, "club_directory")[-1]["account"] is True
    assert errors == []


def test_my_clubs_lists_the_followed_clubs_above_the_search(browser):
    """UI-SPECTATOR-33: signed in, the clubs with at least one followed team come first, above the search."""
    page, errors = open_directory(browser, session=True)
    mine = screen(page).locator("[data-clubs-mine]")
    assert mine.locator("h3").inner_text() == "MES CLUBS"
    # A large card of its own, apart from the one of the search and the list, with its pictogram (2027-01-01).
    panels = screen(page).locator(".app-panel")
    assert panels.count() == 2 and panels.nth(0).get_attribute("data-clubs-mine") is not None
    assert panels.nth(1).locator("[data-clubs-search]").count() == 1
    assert mine.locator(".clubs-mine-icon svg path").count() >= 1
    assert mine.locator(".clubs-club b").all_inner_texts() == ["AS Biot Volley"]
    assert mine.locator("small").inner_text() == "🔔 Biot Seniors F", "only the followed team is named"
    search = screen(page).locator("[data-clubs-search]")
    assert mine.bounding_box()["y"] + mine.bounding_box()["height"] <= search.bounding_box()["y"]
    search.fill("cannes")  # the search filters the whole list, not « MES CLUBS »
    assert mine.locator(".clubs-club").count() == 1
    assert screen(page).locator("[data-clubs-body] .clubs-club b").all_inner_texts() == ["Cannes Volley Club"]
    asked = calls(page, "my_subscriptions")
    assert asked and all(c["account"] for c in asked), "read with the account"
    # The club is opened from there; no team followed any more: the section goes away.
    mine.locator(".clubs-club").click()
    page.locator(".clubs-head-club").wait_for()
    page.evaluate("window.__page.teams.forEach((t) => { t.followed = false; })")
    page.locator("[data-clubs-back]").click()
    page.wait_for_function("!document.querySelector('[data-clubs-mine]').innerHTML")
    assert errors == []


def test_signed_out_there_is_no_my_clubs_section(browser):
    page, errors = open_directory(browser)
    assert screen(page).locator("[data-clubs-mine]").inner_html() == ""
    assert screen(page).locator("[data-clubs-mine]").is_hidden(), "no empty card"
    assert calls(page, "my_subscriptions") == []
    assert errors == []


def test_the_search_finds_a_club_by_name_or_city_without_accents(browser):
    page, errors = open_directory(browser, session=True)
    search = screen(page).locator("[data-clubs-search]")
    search.fill("cannes")
    assert screen(page).locator("[data-clubs-body] .clubs-club b").all_inner_texts() == ["Cannes Volley Club"]
    assert screen(page).locator(".clubs-live").count() == 0
    search.fill("BIÔT")
    assert screen(page).locator("[data-clubs-body] .clubs-club b").all_inner_texts() == ["AS Biot Volley"]
    assert screen(page).locator(".clubs-live").count() == 1
    assert page.evaluate("document.activeElement.hasAttribute('data-clubs-search')"), "the field keeps the focus"
    search.fill("zzz")
    assert "Aucun club trouvé" in screen(page).inner_text()
    assert errors == []


def test_a_live_match_opens_with_the_account_and_back_returns_to_the_directory(browser):
    page, errors = open_directory(browser, session=True)
    screen(page).locator(".clubs-live").click()
    page.wait_for_timeout(900)
    assert screen(page).is_hidden() and page.locator("#spectatorApp").is_visible()
    assert calls(page, "public_match")[0]["args"]["p_match_id"] == MATCH
    assert all(c["account"] for c in calls(page, "public_match")), "the server refuses a reader who does not follow (050)"
    assert "Sam" in page.locator("#spectatorApp").inner_text(), "the match is shown"
    assert calls(page, "public_notify_target")[0]["args"] == {"p_match_id": MATCH}
    assert page.locator("#notifyTeam").is_visible(), "« ÊTRE PRÉVENU » for the public team"
    page.locator("#clubBack").click()
    page.wait_for_timeout(500)
    assert screen(page).is_visible() and page.locator("#spectatorApp").is_hidden()
    assert errors == []


def test_the_club_page_shows_its_public_teams_watch_and_follow(browser):
    page, errors = open_directory(browser)
    screen(page).locator('[data-clubs-club="%s"]' % BIOT).click()
    page.wait_for_timeout(400)
    teams_tab(page)
    assert calls(page, "club_public_page")[0]["args"] == {"p_club": BIOT}
    text = screen(page).inner_text()
    assert "AS Biot Volley" in text and "Biot U15" in text and "Biot Seniors F" in text
    assert "ne se voient qu’avec un lien du club" in text
    assert screen(page).locator('[data-clubs-follow]').count() == 0, "no « SUIVRE » per team (product owner, 2026-12-31)"
    assert screen(page).locator(".clubs-live-in").count() == 1
    assert page.evaluate("location.hash") == "#clubs&c=as-biot-volley", "the stable address replaces the id"
    screen(page).locator("[data-clubs-back]").click()
    page.wait_for_timeout(300)
    assert screen(page).locator(".clubs-club").count() == 3
    assert errors == []


def test_the_stable_address_of_a_club_and_of_a_team_opens_the_club_page(browser):
    """P3 (SYS-SERVER-24): « #clubs&c={slug}&t={slug} » is read back with public_address, then the page opens."""
    page, errors = open_directory(browser, hash_="#clubs&c=as-biot-volley&t=biot-seniors-f")
    assert calls(page, "public_address")[0]["args"] == {"p_club": "as-biot-volley", "p_team": "biot-seniors-f"}
    assert calls(page, "club_public_page")[0]["args"] == {"p_club": BIOT}
    assert "Biot Seniors F" in screen(page).inner_text()
    assert page.evaluate("location.hash") == "#clubs&c=as-biot-volley&t=biot-seniors-f"
    assert errors == []


def test_an_older_address_with_the_id_still_opens_and_shows_the_stable_one(browser):
    page, errors = open_directory(browser, hash_="#clubs&c=" + BIOT)
    assert calls(page, "public_address") == []
    assert calls(page, "club_public_page")[0]["args"] == {"p_club": BIOT}
    assert page.evaluate("location.hash") == "#clubs&c=as-biot-volley"
    assert errors == []


def test_an_unknown_address_shows_the_directory_with_a_message(browser):
    page, errors = open_directory(browser, hash_="#clubs&c=club-disparu")
    assert calls(page, "club_public_page") == []
    assert screen(page).locator(".clubs-club").count() == 3
    assert "plus dans l’annuaire" in screen(page).inner_text()
    assert errors == []


def team_hash(team="biot-u15"):
    """The team page, where « 🔔 SUIVRE » of one team stays (the club page has none, product owner 2026-12-31)."""
    return "#clubs&c=as-biot-volley&t=" + team


def test_a_guest_who_follows_gets_the_sign_in_sheet_and_the_request_waits(browser):
    page, errors = open_directory(browser, hash_=team_hash())
    page.wait_for_timeout(300)
    screen(page).locator('[data-clubs-follow="t-u15"]').first.click()
    sheet = page.locator("#notifySheet")
    assert sheet.is_visible() and "Biot U15" in sheet.inner_text()
    page.fill("#notifyEmail", "camille@exemple.fr")
    page.check("#notifyAge")
    sheet.locator("[data-notify=link]").click()
    page.wait_for_timeout(200)
    assert page.evaluate("window.__otp")[0]["options"]["emailRedirectTo"].endswith("/spectator.html")
    pending = json.loads(page.evaluate("localStorage.getItem('volleySpectator.notifyPending.v1')"))
    assert pending["teamId"] == "t-u15" and pending["hash"] == team_hash()
    assert calls(page, "follow_public_team") == []
    assert errors == []


def test_back_from_the_e_mail_link_the_public_team_is_followed(browser):
    pending = json.dumps({"at": 9_999_999_999_999, "hash": team_hash(), "token": "clubs", "teamId": "t-u15",
                          "matchId": None})
    page, errors = open_directory(browser, hash_="?code=abc", session=True,
                                  storage={"volleySpectator.notifyPending.v1": pending})
    page.wait_for_timeout(600)
    assert calls(page, "follow_public_team")[0]["args"] == {"p_team": "t-u15"}
    assert screen(page).is_visible(), "back on the directory"
    assert errors == []


def test_signed_in_follow_is_one_tap(browser):
    page, errors = open_directory(browser, hash_=team_hash(), session=True)
    page.wait_for_timeout(300)
    assert calls(page, "club_public_page")[-1]["account"] is True, "asked with the account: what is followed"
    screen(page).locator('[data-clubs-follow="t-u15"]').first.click()
    page.wait_for_timeout(400)
    assert calls(page, "follow_public_team")[0]["args"] == {"p_team": "t-u15"}
    assert errors == []


def test_a_public_match_link_opens_without_the_directory(browser):
    page, errors = open_directory(browser, hash_="#public=" + MATCH)
    page.wait_for_timeout(300)
    assert page.locator("#spectatorApp").is_visible()
    assert calls(page, "public_match")[0]["args"]["p_match_id"] == MATCH
    assert page.locator("#clubsScreen").count() == 0
    assert errors == []


def test_without_a_server_on_the_device_the_directory_says_so(browser):
    page, errors = open_directory(browser, configured=False)
    assert "pas disponible sur cet appareil" in screen(page).inner_text()
    assert errors == []


def test_the_directory_fits_an_iphone_13(browser):
    page, errors = open_directory(browser)
    assert page.evaluate("document.documentElement.scrollWidth <= 390")
    # UI-SPECTATOR-30: the directory has a way back to the home of the application, at the top
    home = screen(page).locator("a.clubs-home")
    assert home.get_attribute("href") == "index.html" and home.inner_text().strip().upper() == "‹ ACCUEIL"
    box = home.bounding_box()
    assert box["y"] < 60 and box["height"] >= 44
    screen(page).locator('[data-clubs-club="%s"]' % BIOT).click()
    page.wait_for_timeout(400)
    teams_tab(page)
    assert page.evaluate("document.documentElement.scrollWidth <= 390")
    follow = screen(page).locator("[data-clubs-follow-club]").bounding_box()
    assert follow["height"] >= 44
    assert errors == []


# P3, mock-up C (UI-SPECTATOR-20): share the club page or one of its teams.
SHARE_STUBS = """
window.__copied = []; window.__shared = []; window.__printed = 0;
Object.defineProperty(navigator, 'clipboard', { value: { writeText: function (s) { window.__copied.push(s); return Promise.resolve(); } }, configurable: true });
navigator.share = function (o) { window.__shared.push(o); return Promise.resolve(); };
window.print = function () { window.__printed++; };
"""


def open_club_page(browser, viewport=IPHONE_13):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    page.add_init_script(SHARE_STUBS)
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + "#clubs&c=as-biot-volley")
    page.wait_for_timeout(900)
    teams_tab(page)
    return page, errors


def test_the_club_page_has_no_share_button_and_a_team_shares_its_stable_address(browser):
    # Product owner, 2026-12-31: no « ↗ PARTAGER » on the club page; each team keeps its « ↗ » (UI-SPECTATOR-20).
    page, errors = open_club_page(browser)
    assert screen(page).locator("[data-clubs-share]").count() == 0
    screen(page).locator('[data-clubs-share-team="t-sen"]').click()
    sheet = page.locator("#pageShareDialog")
    assert sheet.is_visible()
    url = sheet.locator("svg.kit-qr").get_attribute("data-kit-url")
    assert url.endswith("spectator.html#clubs&c=as-biot-volley&t=biot-seniors-f")
    assert sheet.locator("[data-page-share-addr]").inner_text().endswith("#clubs&c=as-biot-volley&t=biot-seniors-f")
    sheet.locator("[data-page-share-copy]").click()
    page.wait_for_timeout(100)
    assert page.evaluate("window.__copied") == [url]
    assert sheet.locator(".page-share-msg").inner_text() == "Lien copié."
    sheet.locator("[data-page-share-system]").click()
    page.wait_for_timeout(100)
    assert page.evaluate("window.__shared")[0]["url"] == url
    sheet.locator("[data-page-share-poster]").click()
    assert page.evaluate("window.__printed") == 1
    poster = page.locator("#kitPrint").inner_text()
    assert "BIOT SENIORS F" in poster and "Regardez les matchs en direct, sans compte" in poster
    sheet.locator("[data-page-share-close]").click()
    assert not sheet.is_visible()
    assert errors == []


def test_share_a_team_gives_the_address_of_the_team(browser):
    page, errors = open_club_page(browser)
    assert screen(page).locator("[data-clubs-share-team]").count() == 2
    screen(page).locator('[data-clubs-share-team="t-sen"]').click()
    sheet = page.locator("#pageShareDialog")
    assert "Partager l’équipe" in sheet.inner_text() and "Biot Seniors F · AS Biot Volley" in sheet.inner_text()
    assert sheet.locator("svg.kit-qr").get_attribute("data-kit-url").endswith(
        "#clubs&c=as-biot-volley&t=biot-seniors-f")
    assert errors == []


def test_the_share_buttons_and_sheet_fit_an_iphone_13(browser):
    page, errors = open_club_page(browser)
    width = page.evaluate("document.documentElement.scrollWidth")
    assert width <= 390
    head = screen(page).locator(".clubs-head").bounding_box()
    assert head["height"] < 90, "the head stays on one line"
    box = screen(page).locator('[data-clubs-share-team="t-sen"]').bounding_box()
    assert box["height"] >= 44 and box["width"] >= 44
    screen(page).locator('[data-clubs-share-team="t-sen"]').click()
    sheet = page.locator("#pageShareDialog").bounding_box()
    assert sheet["x"] >= 0 and sheet["x"] + sheet["width"] <= 390 and sheet["y"] + sheet["height"] <= 844
    assert errors == []


# P4, variant C (UI-SPECTATOR-21): the club page v2, the hall and the tabs.


def open_v2(browser, viewport=IPHONE_13, signed_in=False):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    if signed_in:  # the wall shows the followed teams only (2027-01-01): here Biot Seniors F
        page.add_init_script("window.__session = { user: { id: 'u1', email: 'fan@x.fr' } };")
    page.add_init_script("window.__page = %s;" % json.dumps(v2_page()))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + "#clubs&c=as-biot-volley")
    page.wait_for_timeout(900)
    teams_tab(page)
    return page, errors


def test_the_club_page_v2_shows_the_hall_with_the_next_match_and_the_logo(browser):
    page, errors = open_v2(browser, signed_in=True)
    hall = screen(page).locator(".cp-hall")
    text = hall.inner_text()
    assert "PROCHAIN MATCH" in text and "Biot Seniors F" in text and "Les Mouettes" in text
    assert "À domicile · Salle Océane" in text and "dans 3 j" in text
    assert "Annulé VB" not in text, "the next match skips a cancelled one"
    assert screen(page).locator(".cp-board").is_hidden(), "no scoreboard on a phone"
    # iPhone in portrait (2027-01-01): the head keeps the back button only; the name and the city are on the band.
    assert "2 équipes publiques" in screen(page).locator(".cp-id").text_content()
    assert screen(page).locator(".cp-id small").is_hidden() and screen(page).locator("[data-cp-logo]").is_hidden()
    assert screen(page).locator(".cp-name").inner_text().split("\n") == ["AS BIOT VOLLEY", "BIOT"]
    assert calls(page, "download")[0]["args"] == {"bucket": "club-media", "path": BIOT + "/logo.png"}
    assert screen(page).locator("[data-cp-logo] img").count() == 1
    assert "Prochain :" in screen(page).locator(".clubs-team").nth(1).inner_text()
    assert errors == []


def test_the_tabs_show_the_matches_to_come_and_the_results(browser):
    page, errors = open_v2(browser)
    screen(page).locator('[data-clubs-tab="up"]').click()
    rows = screen(page).locator("[data-cp-planned]")
    assert rows.count() == 3
    assert "ANNULÉ" in rows.nth(0).inner_text() and "REPORTÉ" in rows.nth(2).inner_text()
    assert "À l’extérieur · Gymnase du Port" in rows.nth(2).inner_text()
    screen(page).locator('[data-clubs-tab="res"]').click()
    res = screen(page).locator("[data-cp-result]")
    assert "GAGNÉ 3–1" in res.nth(0).inner_text() and "🏅 MVP #9 Lina" in res.nth(0).inner_text()
    assert "25-18 · 21-25" in res.nth(0).inner_text()
    assert "PERDU 1–3" in res.nth(1).inner_text() and "Pas de MVP attribué" in res.nth(1).inner_text()
    screen(page).locator('[data-clubs-tab="teams"]').click()
    assert screen(page).locator(".clubs-team").count() == 2
    assert errors == []


def test_the_club_page_v2_fits_an_iphone_13_and_shows_the_scoreboard_on_an_ipad(browser):
    page, errors = open_v2(browser)
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    for sel in ('[data-clubs-tab="up"]', "[data-clubs-back]"):
        box = screen(page).locator(sel).bounding_box()
        assert box["height"] >= 44
    # UI-SPECTATOR-29: the back button is a labelled pill, not a bare chevron
    back = screen(page).locator("[data-clubs-back]")
    assert back.inner_text().strip().upper() == "‹ CLUBS" and back.bounding_box()["width"] >= 70
    page.close()
    page, errors = open_v2(browser, {"width": 1024, "height": 768}, signed_in=True)
    assert screen(page).locator(".cp-board").is_visible()
    assert "J-3" in screen(page).locator(".cp-board").inner_text()
    assert errors == []


# P5 (UI-SPECTATOR-22): the team page with the gym wall of P8 and the calendar.


def open_team(browser, viewport=IPHONE_13, hash_="#clubs&c=as-biot-volley&t=biot-seniors-f"):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    page.add_init_script("window.__session = { user: { id: 'u1', email: 'fan@x.fr' } };")  # the results are for the followers (050)
    page.add_init_script("window.__page = %s; window.__results = %s;" % (json.dumps(v2_page()), json.dumps(team_results())))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + hash_)
    page.wait_for_timeout(900)
    teams_tab(page)
    return page, errors


def test_the_team_page_shows_the_wall_with_the_next_match_and_the_mvp_cards(browser):
    page, errors = open_team(browser)
    assert calls(page, "team_public_results")[0]["args"] == {"p_team": "t-sen"}
    head = screen(page).locator(".tp-head").inner_text()
    assert "Biot Seniors F" in head and "AS Biot Volley · Régionale 2" in head and "SUIVIE ✓" in head
    poster = screen(page).locator(".tp-poster").inner_text()
    assert "PROCHAIN MATCH" in poster and "À DOMICILE" in poster and "LES MOUETTES" in poster
    assert "Salle Océane · Régionale 2" in poster and "dans 3 j" in poster and "VENEZ NOMBREUX" in poster
    cards = screen(page).locator("[data-tp-mvp]")
    assert cards.count() == 2, "the last two MVP: a player and the whole team, never « no MVP »"
    assert "#9 LINA" in cards.nth(0).inner_text() and "TOUTE L’ÉQUIPE" in cards.nth(1).inner_text()
    assert "3 – 0 vs Les Mouettes" in cards.nth(0).inner_text()
    assert screen(page).locator(".tp-board").is_hidden() and "glisse pour voir les MVP" in screen(page).inner_text()
    assert page.evaluate("document.documentElement.scrollWidth") <= 390, "the posters slide inside the wall"
    assert errors == []


def test_the_team_calendar_shows_what_comes_then_the_results_with_the_mvp(browser):
    page, errors = open_team(browser)
    screen(page).locator('[data-clubs-tab="cal"]').click()
    planned = screen(page).locator("[data-cp-planned]")
    assert planned.count() == 2, "only the matches of this team"
    assert "ANNULÉ" in planned.nth(0).inner_text() and "Les Mouettes" in planned.nth(1).inner_text()
    res = screen(page).locator("[data-cp-result]")
    assert res.count() == 4
    assert "GAGNÉ 3–0" in res.nth(0).inner_text() and "🏅 MVP #9 Lina" in res.nth(0).inner_text()
    assert "🏅 MVP Toute l’équipe" in res.nth(1).inner_text()
    assert "PERDU 1–3" in res.nth(2).inner_text() and "Pas de MVP attribué" in res.nth(2).inner_text()
    assert "MVP" not in res.nth(3).inner_text(), "not decided: nothing"
    screen(page).locator('[data-clubs-tab="wall"]').click()
    assert screen(page).locator(".tp-wall").count() == 1
    assert errors == []


def test_a_team_opens_from_the_club_page_and_back_returns_to_it(browser):
    page, errors = open_v2(browser)
    screen(page).locator('[data-clubs-team="t-sen"]').click()
    page.wait_for_timeout(300)
    assert screen(page).locator(".tp-wall").count() == 1
    assert page.evaluate("location.hash") == "#clubs&c=as-biot-volley&t=biot-seniors-f"
    screen(page).locator("[data-clubs-up]").click()
    assert screen(page).locator(".cp-hall").count() == 1
    assert page.evaluate("location.hash") == "#clubs&c=as-biot-volley"
    assert errors == []


def test_a_live_team_shows_watch_on_the_poster(browser):
    page, errors = open_team(browser, hash_="#clubs&c=as-biot-volley&t=biot-u15")
    poster = screen(page).locator(".tp-poster")
    assert "EN DIRECT" in poster.inner_text() and "NICE" in poster.inner_text() and "12 : 9" in poster.inner_text()
    poster.locator("[data-clubs-match]").click()
    page.wait_for_timeout(500)
    assert screen(page).is_hidden()
    assert errors == []


def test_the_team_wall_on_an_ipad_shows_the_scoreboard_and_fits(browser):
    page, errors = open_team(browser, {"width": 1024, "height": 768})
    board = screen(page).locator(".tp-board")
    assert board.is_visible() and "J-3" in board.inner_text() and "LES MOUETTES" in board.inner_text()
    assert page.evaluate("document.documentElement.scrollWidth") <= 1024
    for sel in ('[data-clubs-tab="cal"]', "[data-clubs-up]", "[data-clubs-follow]"):
        assert screen(page).locator(sel).bounding_box()["height"] >= 44
    assert errors == []


# P7 + 054 (UI-SPECTATOR-23, variant A of 2026-12-31): « 🔔 SUIVRE LE CLUB » opens a sheet that chooses the teams,
# « Toutes les équipes (et les futures) » ticked first; the guest signs in after the choice.
def sheet_of(page):
    return page.locator("#notifySheet")


def test_a_guest_chooses_the_teams_then_gets_the_sign_in_sheet_and_the_choice_waits(browser):
    page, errors = open_directory(browser, hash_="#clubs&c=" + BIOT)
    page.wait_for_timeout(300)
    button = screen(page).locator("[data-clubs-follow-club]")
    assert button.inner_text() == "🔔 SUIVRE LE CLUB" and button.bounding_box()["height"] >= 44
    button.click()
    sheet = sheet_of(page)
    assert sheet.is_visible() and "Suivre AS Biot Volley" in sheet.inner_text()
    assert sheet.locator("[data-notify-all]").is_checked(), "the whole club first"
    assert sheet.locator('[data-notify-pick="t-u15"]').is_checked() and sheet.locator('[data-notify-pick="t-sen"]').is_checked()
    assert sheet.locator('[data-notify="choose"]').inner_text() == "🔔 SUIVRE LE CLUB"
    assert sheet.locator('[data-notify="leave"]').count() == 0
    sheet.locator('[data-notify-pick="t-sen"]').uncheck()
    assert not sheet.locator("[data-notify-all]").is_checked(), "a team left out: no more « toutes »"
    assert sheet.locator('[data-notify="choose"]').inner_text() == "🔔 SUIVRE 1 ÉQUIPE"
    sheet.locator('[data-notify-pick="t-u15"]').uncheck()
    assert sheet.locator('[data-notify="choose"]').is_disabled(), "no team: nothing to follow"
    sheet.locator('[data-notify-pick="t-u15"]').check()
    sheet.locator('[data-notify="choose"]').click()
    assert sheet.is_visible() and sheet.locator("#notifyEmail").is_visible(), "then the sign-in"
    page.fill("#notifyEmail", "camille@exemple.fr")
    page.check("#notifyAge")
    sheet.locator("[data-notify=link]").click()
    page.wait_for_timeout(200)
    pending = json.loads(page.evaluate("localStorage.getItem('volleySpectator.notifyPending.v1')"))
    assert pending["clubId"] == BIOT and pending["teamId"] is None and pending["teams"] == ["t-u15"]
    assert calls(page, "set_club_follow") == []
    assert errors == []


def test_back_from_the_e_mail_link_the_club_is_followed_with_the_choice(browser):
    pending = json.dumps({"at": 9_999_999_999_999, "hash": "#clubs&c=" + BIOT, "token": "clubs", "teamId": None,
                          "clubId": BIOT, "teams": ["t-u15"], "matchId": None})
    page, errors = open_directory(browser, hash_="?code=abc", session=True,
                                  storage={"volleySpectator.notifyPending.v1": pending})
    page.wait_for_timeout(600)
    assert calls(page, "set_club_follow")[0]["args"] == {"p_club": BIOT, "p_teams": ["t-u15"]}
    assert calls(page, "follow_public_team") == []
    assert errors == []


def test_signed_in_the_whole_club_is_followed_then_changed_then_left(browser):
    page, errors = open_directory(browser, hash_="#clubs&c=" + BIOT, session=True)
    page.wait_for_timeout(300)
    for t in ("t-u15", "t-sen"):
        page.evaluate("id => window.__page.teams.forEach(t => { if (t.id === id) t.followed = false; })", t)
    screen(page).locator("[data-clubs-back]").click()
    screen(page).locator('[data-clubs-club="%s"]' % BIOT).click()
    page.wait_for_timeout(500)
    teams_tab(page)
    assert calls(page, "club_followed")[0]["args"] == {"p_club": BIOT}
    screen(page).locator("[data-clubs-follow-club]").click()
    sheet_of(page).locator('[data-notify="choose"]').click()
    page.wait_for_timeout(500)
    assert calls(page, "set_club_follow")[0]["args"] == {"p_club": BIOT, "p_teams": None}
    button = screen(page).locator("[data-clubs-follow-club]")
    assert button.inner_text() == "🔔 CLUB SUIVI ✓ · toutes les équipes"
    # « CLUB SUIVI ✓ » opens the same sheet: change the teams, or stop following.
    button.click()
    sheet = sheet_of(page)
    assert "Votre suivi · AS Biot Volley" in sheet.inner_text() and sheet.locator("[data-notify-all]").is_checked()
    sheet.locator('[data-notify-pick="t-u15"]').uncheck()
    assert sheet.locator('[data-notify="choose"]').inner_text() == "ENREGISTRER · 1 ÉQUIPE"
    sheet.locator('[data-notify="choose"]').click()
    page.wait_for_timeout(500)
    assert calls(page, "set_club_follow")[1]["args"] == {"p_club": BIOT, "p_teams": ["t-sen"]}
    assert screen(page).locator("[data-clubs-follow-club]").inner_text() == "🔔 CLUB SUIVI ✓ · 1 équipe"
    screen(page).locator("[data-clubs-follow-club]").click()
    assert not sheet.locator("[data-notify-all]").is_checked()
    assert sheet.locator('[data-notify-pick="t-sen"]').is_checked() and not sheet.locator('[data-notify-pick="t-u15"]').is_checked()
    sheet.locator('[data-notify="leave"]').click()
    page.wait_for_timeout(500)
    assert calls(page, "leave_club")[0]["args"] == {"p_club": BIOT}
    assert not sheet.is_visible()
    assert "Vous ne suivez plus AS Biot Volley." in page.locator("#notifyToast").inner_text()
    assert screen(page).locator("[data-clubs-follow-club]").inner_text() == "🔔 SUIVRE LE CLUB"
    assert errors == []


def test_the_sheet_of_teams_fits_an_iphone_13(browser):
    page, errors = open_directory(browser, hash_="#clubs&c=" + BIOT)
    page.wait_for_timeout(300)
    screen(page).locator("[data-clubs-follow-club]").click()
    sheet = sheet_of(page)
    assert page.evaluate("document.documentElement.scrollWidth <= 390")
    box = sheet.bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 390 and box["y"] + box["height"] <= 844 + 1
    for sel in ("label.notify-pick", '[data-notify="choose"]'):
        assert sheet.locator(sel).first.bounding_box()["height"] >= 44, sel
    assert errors == []


def test_a_visitor_who_does_not_follow_sees_the_teams_but_a_card_in_place_of_the_matches(browser):
    # Product owner 2026-12-29 (UI-SPECTATOR-30, migration 050): the server gives no match to an account that follows
    # nothing; the club page lists the teams and shows the card « Suivez le club pour voir ses matchs », and so does a team.
    from clubs_support import PAGE
    locked = json.loads(json.dumps(PAGE))
    for t in locked["teams"]:
        t.update(live=None, locked=True, followed=False)
    locked.update(matchesLocked=True, upcoming=[], results=[], next=None)
    page = browser.new_page(viewport=IPHONE_13)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(SERVER)
    page.add_init_script("window.__page = %s;" % json.dumps(locked))
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + "#clubs&c=as-biot-volley")
    page.wait_for_timeout(900)
    teams_tab(page)
    assert "Biot U15" in screen(page).inner_text() and "Biot Seniors F" in screen(page).inner_text(), "the teams stay listed"
    lock = screen(page).locator(".cp-lock")
    assert lock.count() == 1 and "Suivez le club pour voir ses matchs" in lock.inner_text()
    assert lock.locator("[data-clubs-follow-club]").count() == 1, "the card holds the button, at the top"
    tabs = screen(page).locator('[data-clubs-tab="teams"]').bounding_box()
    assert lock.bounding_box()["y"] < tabs["y"], "above the tabs, in place of the button (2026-12-31)"
    assert screen(page).locator(".cp-acts").count() == 0
    assert screen(page).locator(".clubs-live-in").count() == 0
    for tab in ("up", "res"):
        screen(page).locator('[data-clubs-tab="%s"]' % tab).click()
        assert screen(page).locator(".cp-lock").count() == 1, tab
    screen(page).locator('[data-clubs-tab="teams"]').click()
    screen(page).locator('[data-clubs-team="t-u15"]').click()
    page.wait_for_timeout(400)
    assert "Suivez l’équipe pour voir ses matchs" in screen(page).locator(".cp-lock").inner_text()
    assert not calls(page, "team_public_results"), "the results of a locked team are not even asked"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors
    page.close()
