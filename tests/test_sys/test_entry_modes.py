"""TEST_SYS: a match entered in SCORE on the real server (TO_DO/MATCH-ENTRY-MODES.md, UI-WIZARD-11, UI-CAPTURE-26,
UI-LIBRARY-31). The phone records two points with the team buttons (authors T and A, no action); the server keeps
them and the entry mode; the PC opens it in the Spectator View, then lists it with « SCORE » and « serveur » and the Spectator View only."""
from conftest import APP_URI, needs_server

pytestmark = needs_server


def start_score_match(phone, opponent):
    p = phone.page
    p.click("#homeSetupCapture")
    p.click("#setupMatchCapture")
    p.click("#homeNew")
    p.click('[data-entry-mode="SCORE"]')
    p.click("#suNext")
    p.select_option("#suTeamSelect", "Antibes U18")
    p.fill("#suOpp", opponent)
    p.click('[data-capture-mode="synchronized"]')
    p.click("#suNext")
    p.click('[data-first="service"]')
    p.click("#suNext")
    match = None
    for _ in range(30):  # the creation waits for the server, then the app reloads into the capture screen
        p.wait_for_timeout(500)
        try:
            match = p.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1'))")
        except Exception:
            match = None
        if match and p.locator('[data-runtime-score="T"]').count():
            break
    assert match and match["entryMode"] == "SCORE" and match["capture"]["mode"] == "synchronized", match
    return match


def test_a_score_match_reaches_the_server_and_opens_in_the_spectator_view_only(device, run_id):
    phone = device("iphone", "alice")
    phone.seed_team()
    opponent = f"E2E-SCORE-{run_id}"
    match = start_score_match(phone, opponent)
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
