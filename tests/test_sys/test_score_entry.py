"""TEST_SYS: team points without a player on the real server (docs/specs/UI-WIZARD.md, UI-WIZARD-11, UI-CAPTURE-26,
UI-CAPTURE-27, UI-LIBRARY-31; Backlog/RELEASE-1.0.md §2).
- SCORE: the phone records two points with the team buttons (authors T and A, no action); the server keeps them and the
  entry mode; the PC opens it in the Spectator View, then lists it with « SCORE » and « serveur » and the Spectator View only.
- JOUEUR: a point of the tile T (another player of our team: an action, no player number) reaches the server as it is."""
import pytest
from sys_support import APP_URI, needs_server

pytestmark = needs_server


def start_entry_match(phone, opponent, mode="SCORE"):
    p = phone.page
    p.click("#homeSetupCapture")
    p.click("#setupMatchCapture")
    p.click("#homeNew")
    p.click(f'[data-entry-mode="{mode}"]')
    p.click("#suNext")
    p.select_option("#suTeamSelect", "Antibes U18")
    p.fill("#suOpp", opponent)
    p.click('[data-capture-mode="synchronized"]')
    p.click("#suNext")
    if mode == "PLAYER":  # the followed player and its zone
        p.click('[data-focus-player="7"]')
        p.click('[data-focus-zone="p2"]')
    p.click('[data-first="service"]')
    p.click("#suNext")
    ready = '[data-runtime-score="T"]' if mode == "SCORE" else ".runtime-focus-context"
    match = None
    for _ in range(30):  # the creation waits for the server, then the app reloads into the capture screen
        p.wait_for_timeout(500)
        try:
            match = p.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1'))")
        except Exception:
            match = None
        if match and p.locator(ready).count():
            break
    assert match and match["entryMode"] == mode and match["capture"]["mode"] == "synchronized", match
    return match


def test_a_score_match_reaches_the_server_and_opens_in_the_spectator_view_only(device, run_id):
    phone = device("iphone", "alice")
    phone.seed_team()
    opponent = f"E2E-SCORE-{run_id}"
    match = start_entry_match(phone, opponent)
    match_id = match["capture"]["serverMatchId"]
    try:
        phone.page.click('[data-runtime-score="T"]')
        phone.page.wait_for_timeout(600)
        phone.page.click('[data-runtime-score="A"]')
        phone.page.wait_for_timeout(600)
        phone.wait_synced()

        # The server keeps both points, authors T and A without action, and the entry mode of the match.
        rows = phone.rest(f"match_events?match_id=eq.{match_id}&select=event_type,payload&order=server_sequence")
        assert isinstance(rows, list), rows
        points = [r["payload"] for r in rows if r["event_type"] == "ACTION_RECORDED"]
        assert [(p.get("player"), p.get("result")) for p in points] == [("T", "point"), ("A", "point")], points
        docs = [r["payload"] for r in rows if r["event_type"] in ("MATCH_CREATED", "MATCH_UPDATED")]
        assert any((d.get("match") or d).get("entryMode") == "SCORE" for d in docs), docs

        # The PC of the same account: the match of the server, not downloaded yet, says « serveur » and no mode (its
        # mode is unknown until it is opened); « Vue coach » downloads it, then opens the Spectator View instead.
        pc = device("pc", "alice")
        pc.open_library()
        pc.refresh_server()
        row = pc.row(opponent)
        row.wait_for(timeout=15000)
        assert "serveur" in row.inner_text() and row.locator(".library-entry").count() == 0
        row.click()
        pc.page.click("#libraryOpenCoach")
        pc.page.wait_for_url("**/spectator.html#live-score", timeout=20000)
        pc.page.goto(APP_URI)
        pc.open_library()
        row = pc.row(opponent)
        row.wait_for(timeout=15000)
        assert row.locator(".library-entry-score").count() == 1
        row.click()
        assert pc.page.locator("#libraryOpenCoach").is_disabled()
        assert pc.page.locator("#libraryOpenSpectator").is_enabled()
    finally:
        phone.page.goto(APP_URI)
        phone.page.evaluate("window.VolleyAccount.ready()")
        phone.rpc("delete_match", {"p_match_id": match_id})


def test_a_team_point_of_the_player_mode_reaches_the_server(device, run_id):
    phone = device("iphone", "alice")
    phone.seed_team()
    match = start_entry_match(phone, f"E2E-JOUEUR-{run_id}", "PLAYER")
    match_id = match["capture"]["serverMatchId"]
    try:
        p = phone.page
        p.click("[data-runtime-change]")
        p.click('[data-runtime-author="T"]')
        p.click('[data-runtime-action="block"]')
        p.click('[data-runtime-result="point"]')
        p.wait_for_timeout(600)
        phone.wait_synced()

        # The server keeps the point as the phone made it: author T, role TEAM, an action, no player number, the score.
        rows = phone.rest(f"match_events?match_id=eq.{match_id}&select=event_type,payload&order=server_sequence")
        assert isinstance(rows, list), rows
        points = [r["payload"] for r in rows if r["event_type"] == "ACTION_RECORDED"]
        assert [
            (x.get("player"), x.get("playerRole"), x.get("playerNumber"), x.get("action"), x.get("winningTeam"))
            for x in points
        ] == [("T", "TEAM", None, "block", "team1")], points
        assert (points[0].get("set"), points[0].get("scoreA"), points[0].get("scoreB")) == (1, 1, 0), points
    finally:
        phone.page.goto(APP_URI)
        phone.page.evaluate("window.VolleyAccount.ready()")
        phone.rpc("delete_match", {"p_match_id": match_id})


@pytest.mark.db  # run on every pull request too (test-sys-db.yml), not only at night
def test_an_account_with_no_club_is_a_particulier_and_enters_a_score_or_a_player_only(device):
    """UI-HOME-32 on the real server: the role comes from the clubs of the account, the personal club does not count."""
    p = device("iphone", role=None).page
    p.wait_for_function("window.VolleyRole.current() === 'spectator'")
    assert not p.locator("#homeSetupCapture").is_visible()
    phone = device("iphone", "nour", role=None)
    p = phone.page
    p.wait_for_function("window.VolleyRole.current() === 'person'")
    phone.seed_team()
    p.wait_for_function("window.VolleyRole.current() === 'person'")
    assert not p.locator("#homeInsights").is_visible()
    p.click("#homeSetupCapture")
    p.click("#setupMatchCapture")
    p.click("#homeNew")
    modes = p.locator("[data-entry-mode]").evaluate_all("b => b.map(x => x.dataset.entryMode)")
    assert modes == ["SCORE", "PLAYER"]
