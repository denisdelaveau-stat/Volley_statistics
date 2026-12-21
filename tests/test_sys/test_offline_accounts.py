"""Manual plan parts 2 and 3 automated: capture without network, then a shared device that changes account."""
from sys_support import needs_server

pytestmark = needs_server


def test_2_points_wait_offline_then_arrive_in_order_without_duplicate(live_match, device, run_id):
    phone, _, match_id = live_match
    phone.context.set_offline(True)
    ids = [f"{run_id}-o{n}" for n in range(1, 6)]
    for i in ids:
        phone.add_event(i)
    phone.page.wait_for_function("window.VolleySyncCapture.outbox().items.length === 5", timeout=10000)
    phone.page.wait_for_function("window.VolleySyncStatus.state === 'OFFLINE'", timeout=15000)  # 2.1
    assert "HORS LIGNE" in phone.page.locator("#homeAccountPill").inner_text()
    phone.page.reload()  # 2.4: the app is closed and reopened with points waiting
    phone.page.wait_for_function("!!window.VolleySyncCapture", timeout=15000)
    assert phone.page.evaluate("window.VolleySyncCapture.outbox().items.length") == 5
    phone.context.set_offline(False)  # 2.2
    phone.page.evaluate("window.dispatchEvent(new Event('online'))")
    phone.wait_synced(timeout=45000)
    rows = phone.rest(f"match_events?match_id=eq.{match_id}&select=event_id&order=server_sequence")
    got = [r["event_id"] for r in rows]
    assert [i for i in got if i in ids] == ids, "2.3: every point, in order"
    assert len(got) == len(set(got)), "2.3: no duplicate"


def test_3_signing_out_removes_the_server_copies_and_signing_in_brings_them_back(live_match, device):
    _, opponent, _ = live_match
    pad = device("ipad", "alice")
    pad.open_library()
    pad.refresh_server()
    pad.row(opponent).click()
    pad.page.click("#libraryOpenCoach")
    pad.page.wait_for_timeout(1500)
    history = "JSON.parse(localStorage.getItem('volleyMatchHub.history.v1') || '[]').filter(h => h.sourceType === 'server').length"
    assert pad.page.evaluate(history) >= 1
    pad.sign_out()  # 3.1
    pad.page.wait_for_function("!window.VolleyAccount.signedIn()", timeout=10000)
    pad.page.wait_for_timeout(800)
    assert pad.page.evaluate(history) == 0, "3.1: the server copy leaves the device"
    pad.sign_in("bruno")  # 3.2
    pad.page.reload()  # back to the home screen (the Coach View was open)
    pad.open_library()
    pad.refresh_server()
    assert pad.row(opponent).count() == 0, "3.2: nothing of Alice for Bruno"
    pad.sign_out()
    pad.page.wait_for_function("!window.VolleyAccount.signedIn()", timeout=10000)
    pad.sign_in("alice")  # 3.3
    pad.page.reload()
    pad.open_library()
    pad.refresh_server()
    assert pad.row(opponent).count() == 1, "3.3: Alice's matches come back"
