"""More site pictures for tools/site_shots.py: wizard, capture, supporters, team wall and the Coach View."""
from __future__ import annotations

import json
from pathlib import Path

IPAD = {"width": 1180, "height": 820}
COACH_SIZE = (1600, 1112)
COACH = ["overview", "live-court", "rotations", "insights", "set-summary", "roster", "matrix", "ranking"]
# The fictional club of the public pictures, in place of the names of the test fixtures.
NAMES = (("AS Biot Volley", "Volley Club Atlantique"), ("Biot", "Atlantique"))

# The Coach View replays the reference match: the texts of the site quote its figures (25-22, P5, #8, #9).
COACH_MATCH = Path(__file__).resolve().parent.parent / "statistics" / "data" / "match_record_reference.json"
PLAYERS = {1: "LÉA MARTIN", 3: "CAMILLE BERNARD", 4: "INÈS DUBOIS", 5: "MANON MOREAU", 6: "CLARA LAURENT",
           7: "JADE SIMON", 8: "LOLA MICHEL", 9: "ZOÉ LEFEBVRE", 10: "EMMA LEROY", 11: "NINA ROUX", 12: "ALICE DAVID",
           14: "LOU BERTRAND", 15: "MAËLLE MOREL", 16: "ROMANE FOURNIER"}


def coach_match() -> dict:
    """The reference match with fictional names: the real ones never go on a public picture."""
    data = json.loads(COACH_MATCH.read_text(encoding="utf-8"))
    ours = data["match"]["ourTeamId"]
    real = {p["name"] for p in data["players"]} | {t["name"] for t in data["teams"]}
    for player in data["players"]:
        player["name"] = PLAYERS[player["number"]] if player["teamId"] == ours else f"N° {player['number']}"
    for team in data["teams"]:
        team["name"] = "Atlantique" if team["teamId"] == ours else "Méditerranée"
    data["match"].update(name="Atlantique vs Méditerranée", competition="", venue="")
    text = json.dumps(data, ensure_ascii=False)
    left = sorted(name for name in real if name in text)
    if left:
        raise SystemExit(f"site_shots: {len(left)} real names left in the Coach View match")
    return data


def fictional(data) -> str:
    text = json.dumps(data, ensure_ascii=False)
    for old, new in NAMES:
        text = text.replace(old, new)
    return text


def wizard_and_capture(want, browser, out, save):
    from setup.test_sync_capture import add_event, start_synchronized_match
    from setup_support import open_wizard

    if want("06_wizard_where"):
        page, _ = open_wizard(browser(), signed_in=True)
        page.evaluate("VolleyRole.set('person')")
        page.add_style_tag(content=".screen-actions{visibility:hidden}")
        page.evaluate("document.querySelector('#suCapture').scrollIntoView({block: 'center'})")
        page.wait_for_timeout(300)
        save(page.locator("#suCapture").screenshot(animations="disabled"), out / "06_wizard_where.jpg")
        page.close()
    if any(want(n) for n in ("07_capture_synced", "09_capture_offline", "how-1")):
        page, _, _ = start_synchronized_match(browser())
        page.wait_for_timeout(500)
        png = page.screenshot(animations="disabled")
        if want("07_capture_synced"):
            save(png, out / "07_capture_synced.jpg", (780, 1688))
        if want("how-1"):
            save(png, out / "how-1.jpg", (252, 546))
        if want("09_capture_offline"):
            page.evaluate("window.__offline = true")
            for n in range(4):
                add_event(page, f"o{n}")
            page.locator('.runtime-mode-tabs [data-runtime-mode="FLOW"]').click()
            page.wait_for_timeout(500)
            save(page.screenshot(animations="disabled"), out / "09_capture_offline.jpg", (780, 1688))
        page.close()


def supporters(want, browser, out, save):
    if want("17_supporters_sheet"):
        from library.test_directory_settings import open_sheet

        page, _, sheet = open_sheet(browser(), "window.__dirSettings = { listed: true, city: 'Antibes', personal: false };")
        page.set_viewport_size({"width": 500, "height": 1100})
        page.wait_for_timeout(300)
        save(sheet.locator("> *").first.screenshot(animations="disabled"), out / "17_supporters_sheet.jpg")
        page.close()
    if want("23_my_teams_notify"):
        from library.test_supporter import PUSH, open_teams

        page, _ = open_teams(browser(), PUSH)
        page.set_viewport_size({"width": 620, "height": 844})
        page.locator("[data-sup-push]").click()
        page.wait_for_timeout(600)
        save(page.locator("#supporterDialog > *").first.screenshot(animations="disabled"), out / "23_my_teams_notify.jpg")
        page.close()


def team_wall(want, browser, out, save):
    if not want("27_team_wall"):
        return
    from clubs_support import CONFIG, SERVER, team_results, v2_page
    from spectator_support import SPECTATOR_URI

    page = browser(role=None, dpr=1).new_page(viewport={"width": 1000, "height": 695})
    page.add_init_script(SERVER)
    page.add_init_script("window.__session = { user: { id: 'u1', email: 'demo@example.org' } };")
    page.add_init_script(f"window.__page = {fictional(v2_page())}; window.__results = {fictional(team_results())};")
    page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
    page.goto(SPECTATOR_URI + "#clubs&c=as-biot-volley&t=biot-seniors-f")
    page.wait_for_timeout(1200)
    save(page.screenshot(animations="disabled"), out / "27_team_wall.jpg", (1000, 695))
    page.close()


def coach(want, browser, out, save):
    names = [f"coach_{n}" for n in (*COACH, "player", "duel")]
    if not any(want(n) for n in (*names, "how-2")):
        return
    import conftest

    page = browser().new_page(viewport=IPAD)
    page.goto(conftest.BLANK_URI.replace("tests/support/blank.html", "index.html"))
    page.evaluate("m => sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(m))", coach_match())
    page.reload()
    page.wait_for_timeout(500)
    page.add_style_tag(content="#coachAlert,.coach-jumps-float{display:none !important} *:focus{outline:none !important}")

    def shoot(name):
        page.evaluate("() => { document.activeElement && document.activeElement.blur(); document.getElementById('coachScreen').scrollTop = 0; }")
        page.wait_for_timeout(500)
        png = page.screenshot(animations="disabled")
        if want(f"coach_{name}"):
            save(png, out / f"coach_{name}.jpg", COACH_SIZE)
        if name == "overview" and want("how-2"):
            save(png, out / "how-2.jpg", (520, 362))

    for name in COACH:
        page.evaluate("n => window.VolleyCoach.open(n)", name)
        shoot(name)
    if want("coach_player"):
        page.evaluate("() => { window.VolleyCoachParts.C.player = 8; window.VolleyCoach.open('player-focus'); }")
        shoot("player")
    if want("coach_duel"):
        page.evaluate("window.VolleyCoach.open('roster')")
        for number in (8, 12):
            page.locator(f'[data-roster-select="{number}"]').click()
        page.locator("[data-roster-launch]").click()
        shoot("duel")
    page.close()


def take(want, browser, out, save):
    wizard_and_capture(want, browser, out, save)
    supporters(want, browser, out, save)
    team_wall(want, browser, out, save)
    coach(want, browser, out, save)
