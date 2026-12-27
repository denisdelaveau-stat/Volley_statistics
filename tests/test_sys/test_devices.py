"""Manual plan parts 1, 3, 6.3, 7 and 8 automated (fresh fictional accounts at every run): phone records, pad follows, accounts stay isolated, rights hold."""
import json

import pytest

from sys_support import account_email, finish_wizard, needs_database, needs_server

pytestmark = needs_server


def event_ids(device, match_id):
    rows = device.rest(f"match_events?match_id=eq.{match_id}&select=event_id,event_type&order=server_sequence")
    assert isinstance(rows, list), rows
    return rows


def test_1_the_phone_records_and_the_pad_sees_every_point_once(live_match, device, run_id):
    phone, opponent, match_id = live_match
    rows = event_ids(phone, match_id)
    assert [r["event_type"] for r in rows][:2] == ["MATCH_CREATED", "MATCH_STARTED"]
    assert [r["event_id"] for r in rows if r["event_type"] == "ACTION_RECORDED"] == [f"{run_id}-p{n}" for n in range(1, 6)]
    pad = device("ipad", "alice")
    pad.open_library()
    pad.refresh_server()
    assert pad.row(opponent).count() == 1
    pad.row(opponent).click()
    pad.page.click("#libraryOpenCoach")
    pad.page.wait_for_timeout(1200)
    history = pad.page.evaluate("JSON.parse(localStorage.getItem('volleyMatchHub.history.v1') || '[]')")
    mine = [h for h in history if opponent in json.dumps(h["raw"]["match"])]
    assert len(mine) == 1
    ids = [e["eventId"] for e in mine[0]["raw"]["events"] if "eventId" in e]
    assert [i for i in ids if i.startswith(run_id)] == [f"{run_id}-p{n}" for n in range(1, 6)]
    assert phone.errors == [] and pad.errors == []


def test_1_undo_after_sending_voids_the_point_on_the_server(live_match):
    phone, _, match_id = live_match
    phone.remove_event(next(r["event_id"] for r in event_ids(phone, match_id) if r["event_type"] == "ACTION_RECORDED"))
    phone.wait_synced()
    assert "EVENT_VOIDED" in [r["event_type"] for r in event_ids(phone, match_id)]


def test_1_a_local_match_never_reaches_the_server(device, run_id):
    phone = device("iphone", "alice")
    phone.seed_team()
    p = phone.page
    before = len(phone.rest("matches?select=id"))
    p.click("#homeSetupCapture")
    p.click("#setupMatchCapture")
    p.click("#homeNew")
    p.click("#suNext")  # « Que vas-tu saisir ? » : COMPLET by default
    p.select_option("#suTeamSelect", "Antibes U18")
    p.fill("#suOpp", f"Local-{run_id}")
    p.click('[data-capture-mode="local"]')
    assert finish_wizard(p)["capture"] == {"mode": "local"}
    phone.add_event(f"{run_id}-l1")
    p.wait_for_timeout(1500)
    assert len(phone.rest("matches?select=id")) == before


def test_3_accounts_are_isolated_bruno_never_sees_alices_matches(live_match, device):
    _, _, match_id = live_match
    bruno = device("pc", "bruno")
    assert bruno.rest(f"matches?id=eq.{match_id}&select=id") == []
    assert bruno.rest(f"match_events?match_id=eq.{match_id}&select=event_id") == []


@needs_database
def test_7_a_scorer_reads_neither_events_nor_links_but_sees_the_club(club, device):
    alice, match_id = club["phone"], club["match"]
    made = alice.rpc("create_staff_invitation", {"p_club": club["club"], "p_role": "SCORER", "p_first_name": "Chloé",
                                                  "p_last_name": "Martin", "p_email": account_email("chloe")})
    assert isinstance(made, dict) and made.get("token"), made
    token = made["token"]
    chloe = device("iphone", "chloe")
    assert chloe.rpc("accept_invitation", {"p_token": token}) == club["club"]
    assert club["club"] in [c["id"] for c in chloe.rest("clubs?select=id")], "7: the SCORER is a member"
    assert len(alice.rest(f"match_events?match_id=eq.{match_id}&select=event_id")) > 0, "the ADMIN reads the events"
    assert chloe.rest(f"match_events?match_id=eq.{match_id}&select=event_id") == [], "7.3: no Coach View data"
    assert chloe.rest("share_links?scope=neq.MATCH&select=id") == [], "7: no club link"


def test_8_the_coach_supporters_sheet_lists_the_team_and_makes_it_followable(live_match, device):
    pad = device("ipad", "alice")
    pad.open_library()
    button = pad.page.locator("#librarySupporters")
    assert button.is_visible()
    button.click()
    sheet = pad.page.locator("#matchShareDialog")
    sheet.wait_for(state="visible")
    pad.page.wait_for_selector("[data-team-level]")
    assert "SUPPORTERS DU CLUB" in sheet.inner_text() and "Antibes U18" in sheet.inner_text()
    pad.set_followable(True)
    row = pad.team_row()
    assert row.locator("[aria-checked='true']").get_attribute("data-level") in ("LINK", "PUBLIC")
    sheet.locator("[data-share-create]").click()
    pad.page.wait_for_selector("[data-share-link]")
    assert "#subscribe=" in pad.page.locator("[data-share-link]").inner_text()
