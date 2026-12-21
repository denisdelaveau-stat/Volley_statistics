"""« 🔔 ÊTRE PRÉVENU » against the real test server (spectator onboarding S1, migration 011): a visitor opens the match
link, the button follows the club's « followable » switch, the visitor signs in from the sheet and the team lands in
« Mes équipes » without a second tap; the club sees one more follower, never who. Fresh fictional accounts at every run.
Not automated: the e-mail of the link itself (it needs a real mailbox, and the auth server limits e-mails per hour);
what follows the click is covered by tests/spectator/test_notify.py."""
import pytest

from sys_support import PASSWORD, SPECTATOR_URI, VIEWPORTS, account_email, needs_server
from sys_support import create_match_link, server_row

pytestmark = needs_server


@pytest.fixture
def match_hash(live_match, device):
    """Alice's iPad created a match link for the live match; the part after « # » is what the visitor opens."""
    phone, opponent, match_id = live_match
    pad = device("ipad", "alice")
    server_row(pad, opponent)
    _, url = create_match_link(pad)
    pad.close_sheet()
    return pad, url[url.index("#"):], match_id


def open_link(_chromium, hash):
    context = _chromium.new_context(**VIEWPORTS["iphone"])
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(SPECTATOR_URI + hash)
    page.wait_for_function(
        "!!window.VolleySpectatorNotify && /EN DIRECT/.test((document.getElementById('shareState') || {}).innerText || '')",
        timeout=20000,
    )
    page.wait_for_timeout(1500)
    probe = page.evaluate(
        "h => VolleySpectatorShare.rpc('share_notify_target', { p_token: h.slice(7).split('&')[0], p_match_id: null })"
        ".then(r => r.error ? r.error.message : 'ok')",
        hash,
    )
    assert probe == "ok", f"share_notify_target: {probe} (migration 011 applied on the test project?)"
    return context, page, errors


def test_s1_1_the_button_follows_the_followable_switch_of_the_club(match_hash, _chromium):
    pad, hash, _ = match_hash
    context, page, errors = open_link(_chromium, hash)
    try:
        assert page.locator("#notifyTeam").is_hidden(), "S1.1: no button while the team is not followable"
        pad.open_supporters()
        pad.set_followable(True)
        pad.close_sheet()
        page.reload()
        page.wait_for_function("!!document.querySelector('#notifyTeam:not([hidden])')", timeout=20000)
        btn = page.locator("#notifyTeam")
        assert btn.inner_text() == "🔔 ÊTRE PRÉVENU", "S1.1: the button comes once the club made the team followable"
        assert "Antibes U18" in btn.get_attribute("aria-label")
        assert errors == []
    finally:
        context.close()


def test_s1_2_a_visitor_signs_in_from_the_sheet_and_the_team_is_followed(match_hash, _chromium, device):
    pad, hash, match_id = match_hash
    pad.open_supporters()
    pad.set_followable(True)
    pad.close_sheet()
    device("pc", "rita")  # the account exists (created with a password on another device)
    context, page, errors = open_link(_chromium, hash)
    try:
        page.wait_for_function("!!document.querySelector('#notifyTeam:not([hidden])')", timeout=20000)
        page.click("#notifyTeam")
        sheet = page.locator("#notifySheet")
        assert "Antibes U18" in sheet.inner_text()
        page.click("[data-notify=password]")
        page.fill("#notifyEmail", account_email("rita"))
        page.fill("#notifyPassword", PASSWORD)
        page.click("[data-notify=signin]")
        page.wait_for_function("document.querySelector('#notifyTeam').classList.contains('on')", timeout=20000)
        assert page.locator("#notifyTeam").inner_text() == "🔔 PRÉVENU ✓", "S1.2: followed without a second tap"
        assert "Antibes U18" in page.locator("#notifyToast").inner_text()
        subs = page.evaluate("VolleyAccount.client().rpc('my_subscriptions').then(r => r.data)")
        teams = [t for c in subs for t in c["teams"]]
        assert [t["name"] for t in teams if t["followed"]] == ["Antibes U18"], "S1.2: subscribed to the club, team ticked"
        live = page.evaluate("VolleyAccount.client().rpc('my_live_matches').then(r => r.data)")
        assert match_id in [m.get("matchId") or m.get("id") for m in live], "S1.2: the live match is in « Mes équipes »"
        # S1.3: reopening the link shows the follow, and the invitation never comes.
        page.reload()
        page.wait_for_function("document.querySelector('#notifyTeam') && document.querySelector('#notifyTeam').classList.contains('on')", timeout=20000)
        page.evaluate("VolleySpectatorNotify.prompt()")
        assert page.locator("#notifySheet").is_hidden() or page.locator("#notifySheet").count() == 0
        # S1.4: the club counts one follower, and never sees who.
        sheet = pad.open_supporters()
        text = sheet.inner_text()
        assert "1 supporter" in text and account_email("rita") not in text
        assert errors == []
    finally:
        context.close()
