"""Manual plan part 12 automated on the server side: the start of a match queues ONE notification, sent only to the
devices of supporters who follow its team and kept the switch on. Needs SUPABASE_DB_URL (the queue is not readable
by any account). The browser side (the notification shown, the click that opens the match) is tests/unit/sw-push."""
import pytest

from sys_support import needs_database, needs_server, notification, subscribe

pytestmark = needs_server


def push_on(pc, run_id):
    endpoint = f"https://push.example.com/sys-{run_id}-{pc.name}"
    r = pc.rpc("save_push_subscription", {"p_endpoint": endpoint, "p_p256dh": "B" * 40, "p_auth": "a" * 16})
    assert r is None, r
    return endpoint


@needs_database
def test_12_one_notification_only_for_the_followed_team_and_the_switch_on(club_with_link, device, run_id):
    phone, _, _, _, link = club_with_link
    pc, _ = subscribe(device, link)
    pc.page.locator("[data-sup-team]").first.check()
    pc.page.wait_for_timeout(800)
    endpoint = push_on(pc, run_id)  # 12.3: the switch is on for this device

    started = phone.start_synchronized_match(f"N1-{run_id}")["capture"]["serverMatchId"]  # 12.4
    for n in range(3):
        phone.add_event(f"{run_id}-n{n}")
    phone.wait_synced()
    state = notification(started)
    assert state["queued"] == 1 and endpoint in state["endpoints"], ("12.4", state)
    assert state["endpoints"].count(endpoint) == 1, "12.6: one notification per match, not one per point"

    other = phone.start_synchronized_match(f"N2-{run_id}", team="Antibes U15")["capture"]["serverMatchId"]  # 12.7
    assert endpoint not in notification(other)["endpoints"], "12.7: a team that is not ticked"

    pc.page.locator("[data-sup-team]").first.uncheck()  # 12.8
    pc.page.wait_for_timeout(1000)
    unticked = phone.start_synchronized_match(f"N3-{run_id}")["capture"]["serverMatchId"]
    assert endpoint not in notification(unticked)["endpoints"], "12.8: unticked"

    pc.page.locator("[data-sup-team]").first.check()
    pc.page.wait_for_timeout(1000)
    assert pc.rpc("remove_push_subscription", {"p_endpoint": endpoint}) is None  # 12.9: the switch is off
    off = phone.start_synchronized_match(f"N4-{run_id}")["capture"]["serverMatchId"]
    assert endpoint not in notification(off)["endpoints"], "12.9: switch off"
    for m in (started, other, unticked, off):
        phone.rpc("delete_match", {"p_match_id": m})


def test_12_10_the_switch_says_why_it_cannot_notify_in_this_browser(club_with_link, device):
    """A page that cannot receive push (no installed app, no permission) shows a disabled switch with its reason."""
    _, _, _, _, link = club_with_link
    pc, dialog = subscribe(device, link)
    pc.page.wait_for_timeout(1500)
    text = dialog.inner_text()
    reasons = ("Notifications refusées", "ne sait pas recevoir", "ajoute d", "pas encore disponibles", "Me notifier")
    assert any(r in text for r in reasons), text
