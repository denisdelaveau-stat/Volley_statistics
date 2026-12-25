"""Entry modes SCORE · JOUEUR · COMPLET (docs/specs/UI-WIZARD.md, mock-up B, JOUEUR with the existing input modes).
A stub replaces supabase-js; the library has one team of eight players."""
import json
from account_support import STUB
from helpers import APP_URI
from setup_support import LIBRARY


def open_entry(browser, viewport=None):
    page = browser.new_page(viewport=viewport or {"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(STUB)
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.evaluate(LIBRARY)
    page.reload()
    page.wait_for_timeout(250)
    page.click("#homeSetupCapture")
    page.click("#setupMatchCapture")
    page.click("#homeNew")
    return page, errors


def to_team_step(page, mode):
    page.click(f'[data-entry-mode="{mode}"]')
    page.click("#suNext")
    page.select_option("#suTeamSelect", "Antibes U18")
    page.fill("#suOpp", "Nice")
    page.click("#suNext")


def match(page):
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1'))")


def events(page):
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.events.v1') || '[]')")


def start_player_match(browser, zone="p2", first="reception"):
    page, errors = open_entry(browser)
    to_team_step(page, "PLAYER")
    page.click('[data-focus-player="7"]')
    if zone:
        page.click(f'[data-focus-zone="{zone}"]')
    page.click(f'[data-first="{first}"]')
    page.click("#suNext")
    page.wait_for_timeout(500)
    return page, errors


def test_the_wizard_opens_on_the_entry_choice_with_full_and_the_settings_format(browser):
    page, errors = open_entry(browser)
    assert page.locator("#setupScreen").get_attribute("data-setup-step") == "-1"
    assert page.locator('[data-entry-mode="FULL"]').get_attribute("aria-checked") == "true"
    assert page.locator('[data-sets-to-win="3"]').get_attribute("aria-pressed") == "true"
    assert page.locator("#suS0").inner_text() == "1 MODE" and page.locator("#suS0").get_attribute("class") == "on"
    page.click('[data-entry-mode="SCORE"]')  # SCORE and JOUEUR: three steps (passe 1.0, S17)
    assert page.locator(".su-steps span").all_inner_texts() == ["1 MODE", "2 MATCH", "3 DÉBUT"]
    page.click('[data-entry-mode="FULL"]')
    page.click("#suNext")
    assert page.locator("#suTitle").inner_text() == "Sélectionnez votre équipe"
    assert page.locator("#suSub").inner_text() == "Mode COMPLET · 3 sets gagnants"
    page.click("#suBack")
    assert page.locator("#setupScreen").get_attribute("data-setup-step") == "-1"
    assert errors == []


def test_score_needs_no_player_and_two_buttons_give_the_points(browser):
    page, errors = open_entry(browser)
    page.click('[data-sets-to-win="2"]')
    to_team_step(page, "SCORE")
    assert page.locator("#suTitle").inner_text() == "Début du match"
    assert page.locator("#suNext").is_disabled()
    page.click('[data-first="service"]')
    page.click("#suNext")
    page.wait_for_timeout(500)
    m = match(page)
    assert m["entryMode"] == "SCORE" and m["format"]["setsToWin"] == 2 and m["startingRotation"] == {}
    assert page.locator(".runtime-mode-tabs").count() == 0
    assert "au service" in page.locator('[data-runtime-score="T"]').inner_text()
    page.click('[data-runtime-score="T"]')
    page.wait_for_timeout(560)
    page.click('[data-runtime-score="A"]')
    page.wait_for_timeout(560)
    evs = events(page)
    assert [(e["player"], e["result"], e["winningTeam"]) for e in evs] == [
        ("T", "point", "team1"),
        ("A", "point", "team2"),
    ]
    assert all(e.get("playerNumber") is None and e["timestamp"] for e in evs)
    assert "Nice" in page.locator(".runtime-last").inner_text()
    page.click("[data-runtime-undo]")
    page.wait_for_timeout(500)
    assert len(events(page)) == 1
    # The Coach View needs the FULL entry mode: a notice instead of the statistics.
    page.evaluate("window.VolleyCoach.open()")
    assert "demande la saisie COMPLET" in page.locator("#coachScreen").inner_text()
    assert page.locator(".coach-kpis").count() == 0
    assert errors == []


def test_score_on_an_ipad_records_points_and_greys_the_buttons_during_the_guard(browser):
    # POKER is the default input mode above 620 px: SCORE must still record a point without an action (passe 1.0).
    page, errors = open_entry(browser, {"width": 1180, "height": 820})
    to_team_step(page, "SCORE")
    page.click('[data-first="service"]')
    page.click("#suNext")
    page.wait_for_timeout(500)
    page.click('[data-runtime-score="T"]')
    # S25: both buttons are disabled while the 500 ms guard runs, then enabled again.
    assert page.locator('[data-runtime-score="A"]').is_disabled()
    page.wait_for_timeout(600)
    assert page.locator('[data-runtime-score="A"]').is_enabled()
    assert [(e["player"], e["result"]) for e in events(page)] == [("T", "point")]
    # S18: « Dernier point » with the score, shown in landscape too.
    last = page.locator(".runtime-last")
    assert last.is_visible() and last.inner_text() == "Dernier point : Antibes U18 (1–0)"
    assert errors == []


def test_player_selects_the_followed_player_by_default_and_follows_its_zone(browser):
    page, errors = open_entry(browser)
    to_team_step(page, "PLAYER")
    assert page.locator("#suNext").is_disabled()
    page.click('[data-focus-player="7"]')
    page.click('[data-focus-zone="p2"]')
    page.click('[data-first="reception"]')
    page.click("#suNext")
    page.wait_for_timeout(500)
    m = match(page)
    assert m["entryMode"] == "PLAYER" and m["focus"] == {"player": 7} and m["startingRotation"] == {"p2": 7}
    # FOCUS opens on the actions of the followed player: only the action and the status are entered.
    assert page.locator(".runtime-author-chip, .runtime-focus-context").first.inner_text().startswith("#7 · Po · P2")
    page.click('[data-runtime-action="attack"]')
    page.click('[data-runtime-result="point"]')
    page.wait_for_timeout(560)
    assert [(e["player"], e["action"], e["winningTeam"]) for e in events(page)] == [(7, "attack", "team1")]
    # Side-out won in reception: one rotation, P2 → P1; the followed player is selected again.
    assert "#7 · Po · P1" in page.locator(".runtime-focus-context").inner_text()
    page.click("[data-runtime-change]")
    tiles = page.locator("[data-runtime-author]").evaluate_all("l => l.map(b => b.dataset.runtimeAuthor)")
    assert tiles == ["7", "T", "A"]
    page.click('[data-runtime-author="T"]')
    page.click('[data-runtime-action="block"]')
    page.click('[data-runtime-result="point"]')
    page.wait_for_timeout(560)
    last = events(page)[-1]
    assert (last["player"], last["action"], last["winningTeam"], last["playerRole"]) == ("T", "block", "team1", "TEAM")
    assert "#7" in page.locator(".runtime-focus-context").inner_text()
    assert errors == []


def test_player_without_a_zone_keeps_it_unknown_and_poker_offers_7_t_a(browser):
    page, errors = start_player_match(browser, zone=None)
    assert "position inconnue" in page.locator(".runtime-focus-context").inner_text()
    page.get_by_text("POKER", exact=True).first.click()
    page.wait_for_timeout(300)
    tiles = page.locator("[data-runtime-author]").evaluate_all("l => l.map(b => b.dataset.runtimeAuthor)")
    assert tiles == ["7", "T", "A"]
    assert page.locator('[data-runtime-author="7"]').get_attribute("aria-pressed") == "true"
    assert errors == []


def test_a_new_set_asks_serve_or_reception_with_the_alternation_and_the_zone(browser):
    page, errors = start_player_match(browser, zone="p2", first="service")
    seeded = [
        {"id": i + 1, "eventId": f"e{i}", "set": 1, "player": "T", "result": "point", "winningTeam": "team1"}
        for i in range(25)
    ]
    page.wait_for_load_state("load")  # under load the wizard may still be navigating
    page.wait_for_function("!!window.VolleyDomain")
    page.evaluate(
        "evs => { localStorage.setItem('volleyCapture.events.v1', JSON.stringify(evs));"
        " sessionStorage.setItem(window.VolleyDomain.STORAGE.captureStage, 'capture'); }",
        seeded,
    )
    page.reload()
    page.wait_for_timeout(500)
    assert page.locator("#coachScreen").is_hidden()  # no end-of-set Coach View outside FULL
    page.click("#nextSetBtn")
    assert page.locator("#setStartSheet").is_visible()
    assert page.locator('[data-start-first="reception"]').get_attribute("aria-pressed") == "true"
    assert page.locator("[data-lineup-zone]").count() == 0
    page.click('[data-start-zone="p5"]')
    page.click("[data-start-confirm]")
    page.wait_for_timeout(600)
    m = match(page)
    assert m["currentSet"] == 2 and m["setStarts"] == {"2": {"first": "reception"}}
    assert m["setLineups"]["2"]["startingRotation"] == {"p5": 7}
    assert "#7 · Po · P5" in page.locator(".runtime-focus-context").inner_text()
    assert json.dumps(errors) == "[]"
