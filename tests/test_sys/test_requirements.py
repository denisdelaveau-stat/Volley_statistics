"""SYS-SHARE and SYS-SERVER requirements that the manual plan did not check (cross-check of 2026-12-13).
Each test names its requirement. A requirement not built yet is an expected failure (xfail) with its reason, so the
report shows it instead of hiding it."""
import re
import time
import uuid

import pytest

from sys_support import VIEWPORTS, account_email, finish_wizard, needs_database, needs_server, open_spectator

pytestmark = needs_server
STATE = "(document.getElementById('shareState') || {}).innerText || ''"
LAST = "window.__docs.length ? window.__docs[window.__docs.length - 1] : null"


def link_of(phone):
    phone.page.evaluate("document.querySelector('[data-runtime-share],[data-sync-share]').click()")
    sheet = phone.page.locator("#matchShareDialog")
    sheet.wait_for(state="visible", timeout=10000)
    sheet.locator("[data-share-create]").click()
    phone.page.wait_for_selector("[data-share-link]", timeout=15000)
    url = phone.page.locator("[data-share-link]").inner_text().strip()
    phone.close_sheet()
    return url[url.index("#"):]


@pytest.fixture
def follower(live_match, _chromium):
    """A visitor who follows the live match by its link (opened after five points: a late join)."""
    phone, _, match_id = live_match
    context = _chromium.new_context(**VIEWPORTS["pc"])
    page = open_spectator(context, link_of(phone))
    page.wait_for_function(f"/EN DIRECT/.test({STATE})", timeout=20000)
    page.wait_for_function(f"!!({LAST})", timeout=20000)
    yield phone, match_id, page
    context.close()


def journal_ids(phone):
    return phone.page.evaluate(
        "JSON.parse(localStorage.getItem(window.VolleyDomain.STORAGE.captureEvents) || '[]').map(e => e.eventId)"
    )


def doc_ids(page):
    return page.evaluate(f"({LAST}).events.map(e => e.eventId)")


def test_share_01_a_point_reaches_the_follower_within_3_seconds(follower, run_id):
    phone, _, page = follower
    worst = 0.0
    for n in range(3):
        before = page.evaluate(f"({LAST}).events.length")
        start = time.monotonic()
        phone.add_event(f"{run_id}-lat{n}")
        page.wait_for_function(f"({LAST}).events.length > {before}", timeout=10000)
        worst = max(worst, time.monotonic() - start)
    assert worst <= 3.0, f"SYS-SHARE-01: slowest point took {worst:.1f} s"


def test_share_04_a_late_follower_gets_the_whole_current_state(follower):
    phone, _, page = follower
    assert doc_ids(page) == journal_ids(phone), "SYS-SHARE-04: same events, same order as the scorer"


def test_share_05_an_undo_reaches_the_follower(follower, run_id):
    phone, _, page = follower
    phone.add_event(f"{run_id}-undo")
    phone.wait_synced()
    page.wait_for_function(f"({LAST}).events.some(e => e.eventId === '{run_id}-undo')", timeout=10000)
    phone.remove_event(f"{run_id}-undo")
    phone.wait_synced()
    page.wait_for_function(f"!({LAST}).events.some(e => e.eventId === '{run_id}-undo')", timeout=10000)
    assert doc_ids(page) == journal_ids(phone)


def test_share_07_a_second_device_cannot_write_the_match(live_match, device):
    phone, _, match_id = live_match
    pad = device("ipad", "alice")  # same account, another device: the server knows the first writer only
    event = {
        "eventId": f"intruder-{uuid.uuid4()}", "eventType": "ACTION_RECORDED", "schemaVersion": "2.1",
        "correlationId": str(uuid.uuid4()), "provenance": "LIVE_CAPTURE", "clientSequence": 1, "payload": {},
    }
    r = pad.rpc("ingest_events", {"p_match_id": match_id, "p_client_id": "dev-intruder", "p_events": [event]})
    assert isinstance(r, dict) and "WRITER_CONFLICT" in r.get("error", ""), ("SYS-SHARE-07", r)
    assert event["eventId"] not in [e["event_id"] for e in phone.rest(f"match_events?match_id=eq.{match_id}&select=event_id")]


def test_share_07_a_second_device_holding_the_match_is_told_and_keeps_its_point(live_match, device, run_id):
    """The capture state of the phone is copied to a tablet (as a backup restored on another device): the tablet has
    its own device identity, so the server refuses its points and the capture screen says so; the point stays."""
    phone, _, _ = live_match
    keys = ["volleyCapture.match.v1", "volleyLive.outbox.v1", phone.page.evaluate("window.VolleyDomain.STORAGE.captureEvents")]
    state = phone.page.evaluate("ks => ks.map(k => localStorage.getItem(k))", keys)
    other = device("iphone", "alice")
    other.page.evaluate(
        """([ks, vs]) => { ks.forEach((k, i) => localStorage.setItem(k, vs[i]));
          const id = 'dev-second-' + Date.now();
          const m = JSON.parse(localStorage.getItem(ks[0])); m.capture.clientId = id; localStorage.setItem(ks[0], JSON.stringify(m));
          const o = JSON.parse(localStorage.getItem(ks[1])); o.clientId = id; localStorage.setItem(ks[1], JSON.stringify(o)); }""",
        [keys, state],
    )
    other.page.reload()
    other.page.wait_for_function("!!window.VolleySyncCapture", timeout=15000)
    other.add_event(f"{run_id}-second")
    other.page.wait_for_function("window.VolleySyncStatus && window.VolleySyncStatus.state === 'CONFLICT'", timeout=20000)
    other.page.wait_for_selector("text=UN AUTRE APPAREIL SAISIT CE MATCH", timeout=10000)
    assert f"{run_id}-second" in journal_ids(other), "the point is kept on the device"
    assert f"{run_id}-second" not in [e["event_id"] for e in phone.rest(f"match_events?select=event_id&event_id=eq.{run_id}-second")]


def test_share_14_deleting_a_match_ends_its_link(follower):
    phone, match_id, page = follower
    assert phone.rpc("delete_match", {"p_match_id": match_id}) is None
    page.wait_for_function("!document.getElementById('fatal').hidden", timeout=30000)
    assert "plus valable" in page.locator("#fatalText").inner_text()


def test_share_16_the_capture_shows_pending_events_and_the_account(live_match, run_id):
    phone, _, _ = live_match
    phone.context.set_offline(True)
    phone.add_event(f"{run_id}-p16")
    phone.page.wait_for_function("window.VolleySyncStatus.pending >= 1", timeout=10000)
    phone.page.locator("#syncDot").click()
    assert "1 événement(s) en attente" in phone.page.locator("#syncBubble").inner_text()
    phone.context.set_offline(False)
    phone.page.evaluate("window.dispatchEvent(new Event('online'))")
    phone.wait_synced(timeout=30000)


def test_share_16_the_capture_shows_the_time_of_the_last_sync(live_match):
    phone, _, _ = live_match
    phone.page.locator("#syncDot").click()
    assert re.search(r"\b\d{1,2}:\d{2}\b", phone.page.locator("#syncBubble").inner_text())


def test_share_02_the_coach_view_follows_the_match_without_reload(live_match, device, run_id):
    phone, opponent, _ = live_match
    pad = device("ipad", "alice")
    pad.open_library()
    pad.refresh_server()
    pad.row(opponent).click()
    pad.page.click("#libraryOpenCoach")
    pad.page.wait_for_timeout(1500)
    count = "JSON.parse(localStorage.getItem('volleyMatchHub.history.v1')).find(h => h.sourceType === 'server').raw.events.length"
    before = pad.page.evaluate(count)
    phone.add_event(f"{run_id}-coach")
    phone.wait_synced()
    pad.page.wait_for_function(f"({count}) > {before}", timeout=10000)


def test_share_30_the_role_of_the_settings_grants_no_right(live_match, device):
    _, _, match_id = live_match
    outsider = device("pc", "samir", role="admin")  # every card on the home, no right on Alice's club
    assert outsider.rest(f"match_events?match_id=eq.{match_id}&select=event_id") == []
    r = outsider.rpc("create_share_link", {"p_match_id": match_id})
    assert isinstance(r, dict) and r.get("status", 200) >= 400, ("SYS-SHARE-30", r)


def test_server_05_events_are_append_only(live_match):
    phone, _, match_id = live_match
    r = phone.page.evaluate(
        """async ([url, key, id]) => {
          const k = Object.keys(localStorage).find(n => /^sb-.*-auth-token$/.test(n));
          const h = { apikey: key, Authorization: 'Bearer ' + JSON.parse(localStorage.getItem(k)).access_token,
                      'Content-Type': 'application/json', Prefer: 'return=representation' };
          const upd = await fetch(url + '/rest/v1/match_events?match_id=eq.' + id, { method: 'PATCH', headers: h, body: '{"payload":{}}' });
          const del = await fetch(url + '/rest/v1/match_events?match_id=eq.' + id, { method: 'DELETE', headers: h });
          return [upd.status, await upd.text(), del.status, await del.text()];
        }""",
        [__import__("conftest").URL, __import__("conftest").KEY, match_id],
    )
    for status, body in ((r[0], r[1]), (r[2], r[3])):
        assert status >= 400 or body in ("[]", ""), ("SYS-SERVER-05: no client can change or delete an event", r)
    assert len(phone.rest(f"match_events?match_id=eq.{match_id}&select=event_id")) >= 7


def test_server_12_an_event_too_large_is_refused(live_match, device):
    phone, _, match_id = live_match
    big = {
        "eventId": f"big-{uuid.uuid4()}", "eventType": "ACTION_RECORDED", "schemaVersion": "2.1",
        "correlationId": str(uuid.uuid4()), "provenance": "LIVE_CAPTURE", "clientSequence": 10**6,
        "payload": {"note": "x" * 70000},
    }
    client = phone.page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1')).capture.clientId")
    r = phone.rpc("ingest_events", {"p_match_id": match_id, "p_client_id": client, "p_events": [big]})
    assert isinstance(r, dict) and r.get("status", 200) >= 400, ("SYS-SERVER-12", str(r)[:200])
    assert big["eventId"] not in [e["event_id"] for e in phone.rest(f"match_events?match_id=eq.{match_id}&select=event_id")]


def test_share_13_a_local_match_file_is_sent_to_the_account_once(device, run_id):
    """SYS-SHARE-13: the file of a local match becomes a new synchronized match, idempotently; the local match itself stays local."""
    phone = device("iphone", "alice")
    phone.seed_team()
    p = phone.page
    opponent = f"Local-{run_id}"
    p.click("#homeSetupCapture")
    p.click("#setupMatchCapture")
    p.click("#homeNew")
    p.click("#suNext")  # « Que vas-tu saisir ? » : COMPLET by default
    p.select_option("#suTeamSelect", "Antibes U18")
    p.fill("#suOpp", opponent)
    p.click('[data-capture-mode="local"]')
    assert finish_wizard(p)["capture"] == {"mode": "local"}
    for n in range(1, 4):
        phone.add_event(f"{run_id}-u{n}")
    p.wait_for_timeout(500)
    before = {m["id"] for m in phone.rest("matches?select=id")}
    phone.start_synchronized_match(f"After-{run_id}")  # « save and start »: the local match goes to the library
    phone.open_library("library")
    phone.row(opponent).first.click()
    button = p.locator("#libraryUpload")
    button.wait_for(state="visible", timeout=10000)
    try:
        for _ in range(2):  # the second send finds everything already there
            button.click()
            p.wait_for_function(
                "document.getElementById('matchLibraryStatus').textContent.includes('Match envoyé')", timeout=30000
            )
            assert {m["id"] for m in phone.rest("matches?select=id")} - before
        mine = {m["id"] for m in phone.rest("matches?select=id")} - before
        uploaded = [i for i in mine if len(phone.rest(f"match_events?match_id=eq.{i}&select=event_id")) == 5]
        assert len(uploaded) == 1, "one new match with the definition, the start and the three events"
        # the local match is not converted: it still has no outbox and no server id
        assert p.evaluate("!JSON.parse(localStorage.getItem('volleyMatchHub.history.v1')).some(h => h.raw && h.raw.match && h.raw.match.capture && h.raw.match.capture.serverMatchId && h.raw.match.name && h.raw.match.name.includes('Local-'))")
    finally:
        for i in {m["id"] for m in phone.rest("matches?select=id")} - before:
            phone.rpc("delete_match", {"p_match_id": i})


@needs_database
def test_share_24_the_active_club_is_chosen_in_the_settings_and_filters_the_library(club, device, run_id):
    """SYS-SHARE-24: an account in two clubs picks the active one; the library and the new matches follow it."""
    alice, match_id = club["phone"], club["match"]
    chloe = device("iphone", "chloe")
    made = alice.rpc("create_staff_invitation", {"p_club": club["club"], "p_role": "COACH", "p_first_name": "Chloé",
                                                  "p_last_name": "Martin", "p_email": account_email("chloe")})
    assert isinstance(made, dict) and made.get("token"), made
    token = made["token"]
    assert chloe.rpc("accept_invitation", {"p_token": token}) == club["club"]
    chloe.page.reload()
    chloe.page.wait_for_function("!!window.VolleyAccount.userId()")
    # Since 044 a coach reads the matches of the teams given to him (UI-ADMIN-60): Alice gives her the team of the match.
    team = alice.rest(f"matches?select=team_id&id=eq.{match_id}")[0]["team_id"]
    assert team, "the live match has its team"
    assert alice.rpc("set_staff_teams", {"p_club": club["club"], "p_user": chloe.page.evaluate("window.VolleyAccount.userId()"),
                                         "p_teams": [team]}) is None
    clubs = chloe.page.evaluate("window.VolleyAccount.clubs()")
    assert {c["kind"] for c in clubs} == {"PERSONAL", "CLUB"}
    personal = next(c["id"] for c in clubs if c["kind"] == "PERSONAL")
    assert chloe.page.evaluate("window.VolleyAccount.activeClubId()") == personal
    assert chloe.page.evaluate("id => window.VolleyAccount.setActiveClub(id)", club["club"])
    assert chloe.page.evaluate("window.VolleyAccount.activeClubId()") == club["club"]
    chloe.open_library("library")
    chloe.refresh_server()
    assert chloe.row(club["opponent"]).count() >= 1, "the matches of the active club"
    assert chloe.page.evaluate("id => window.VolleyAccount.setActiveClub(id)", personal)
    chloe.refresh_server()
    assert chloe.row(club["opponent"]).count() == 0, "the personal environment shows none of the club's matches"
