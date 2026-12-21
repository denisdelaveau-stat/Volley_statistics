"""Manual plan parts 8 to 11 automated: the club makes a team followable, a supporter subscribes by the link, follows
the live match, then the club and the supporter end it. Fresh fictional accounts at every run."""
from playwright.sync_api import expect

from sys_support import CREATED, PASSWORD, account_email, followed_teams, needs_server, subscribe, wait_until

pytestmark = needs_server


def test_8_9_a_supporter_subscribes_by_the_link_and_ticks_the_team(club_with_link, device):
    _, pad, _, _, link = club_with_link
    assert link.startswith("#subscribe=")
    pc = device("pc", configured=False, hash=link)
    pc.page.locator("#supporterDialog").wait_for(state="visible", timeout=15000)
    stored = pc.page.evaluate("JSON.parse(localStorage.getItem('volleyLive.syncConfig.v1'))")
    assert stored and stored["key"], "9.1: the device takes the project and key of the link"
    assert "subscribe" not in pc.page.evaluate("location.hash"), "9.2: the token leaves the address bar"
    pc.page.fill("#supEmail", account_email("samir"))
    pc.page.fill("#supPassword", PASSWORD)
    pc.page.locator("#supAge").check()  # « J'ai 15 ans ou plus » (SYS-SHARE-26)
    pc.page.locator("[data-sup-up]").click()
    CREATED.add(account_email("samir"))
    pc.page.wait_for_selector("[data-sup-team]", timeout=15000)
    teams = pc.page.locator("[data-sup-team]")
    assert teams.count() == 1, "9.4: only the followable teams are offered"
    assert "Antibes U18" in pc.page.locator("#supporterDialog").inner_text()
    teams.first.check()
    wait_until(pc.page, lambda: "Antibes U18" in followed_teams(pc), "9.5: the server keeps the tick")
    pc.page.reload()
    pc.page.evaluate("window.VolleyMatchHub.openLibrary('library', 'home')")
    pc.page.click("#libraryMyTeams")
    pc.page.wait_for_selector("[data-sup-team]", timeout=15000)
    assert pc.page.locator("[data-sup-team]").first.is_checked(), "9.5: the tick is kept"
    sheet = pad.open_supporters()
    text = sheet.inner_text()
    assert "1 supporter" in text, "9.7: the club sees one supporter"
    assert account_email("samir") not in text and "samir" not in text.lower(), "9.7: never a name or an e-mail"
    assert pc.errors == [] and pad.errors == []


def test_10_the_supporter_follows_the_live_match_and_sees_its_points(club_with_link, device, run_id):
    phone, _, opponent, match_id, link = club_with_link
    pc, _ = subscribe(device, link)
    pc.page.locator("[data-sup-team]").first.check()
    wait_until(pc.page, lambda: "Antibes U18" in followed_teams(pc), "the server keeps the tick")
    pc.page.locator("[data-sup-live]").click()
    card = pc.page.locator("#libraryLiveTeams [data-sup-match]", has_text=opponent)
    for _ in range(10):  # 10.2: appears in less than 10 seconds (the section refreshes on its own or on reopening)
        if card.count():
            break
        pc.page.wait_for_timeout(1000)
        pc.page.evaluate("window.VolleyMatchHub.openLibrary('library', 'home')")
    assert card.count() == 1, "10.2: the live match of the ticked team is listed"
    pc.page.wait_for_load_state("networkidle")  # the list is drawn again when its last reads come back: click after
    card.click()
    pc.page.wait_for_url("**/spectator.html#supporter=*", timeout=10000)
    expect(pc.page.get_by_text(opponent).first).to_be_visible(timeout=15000)  # the match is shown
    assert pc.page.locator("text=Saisir").count() == 0, "10.3: read only"
    assert pc.page.locator("[data-capture], #captureScreen").count() == 0
    assert pc.errors == []


def test_10_8_a_supporter_never_reads_the_club_matches_themselves(club_with_link, device):
    _, _, _, match_id, link = club_with_link
    pc, _ = subscribe(device, link)
    assert pc.rest(f"matches?id=eq.{match_id}&select=id") == []
    assert pc.rest(f"match_events?match_id=eq.{match_id}&select=event_id") == []


def test_11_the_club_withdraws_the_team_and_the_supporter_leaves(club_with_link, device):
    _, pad, opponent, _, link = club_with_link
    pc, dialog = subscribe(device, link)
    pc.page.locator("[data-sup-team]").first.check()
    wait_until(pc.page, lambda: "Antibes U18" in followed_teams(pc), "the server keeps the tick")
    pad.open_supporters()
    pad.set_followable(False)  # 11.1
    pad.close_sheet()
    wait_until(pc.page, lambda: followed_teams(pc) == [], "11.1: the server no longer offers the team")
    pc.page.reload()
    pc.page.evaluate("window.VolleyMatchHub.openLibrary('library', 'home')")
    expect(pc.page.locator("#libraryLiveTeams [data-sup-match]", has_text=opponent)).to_have_count(0)  # 11.1
    pc.page.click("#libraryMyTeams")
    pc.page.wait_for_selector("[data-sup-leave]", timeout=15000)
    assert pc.page.locator("[data-sup-team]").count() == 0, "11.1: the team left « Mes équipes »"
    pc.page.locator("[data-sup-leave]").first.click()
    pc.page.locator("[data-sup-leave-no]").click()  # 11.3: a confirmation is asked, cancel keeps the club
    assert pc.page.locator("[data-sup-leave]").count() == 1
    pc.page.locator("[data-sup-leave]").first.click()
    pc.page.locator("[data-sup-leave-yes]").click()
    wait_until(pc.page, lambda: (pc.rpc("my_subscriptions", {}) or []) == [], "11.3: the supporter left the club")
    pc.page.reload()
    pc.page.evaluate("window.VolleyMatchHub.openLibrary('library', 'home')")
    expect(pc.page.locator("#libraryLiveTeams")).to_be_hidden()  # 11.3/11.4: no live section without a club
    expect(pc.page.locator("#libraryMyTeams")).to_be_hidden()  # 11.4: no « Mes équipes » button
    pad.open_supporters()
    pad.set_followable(True)
    assert "0 supporter" in pad.page.locator("#matchShareDialog").inner_text(), "11.5"


def test_11_2_a_revoked_subscription_link_is_refused(club_with_link, device):
    _, pad, _, _, link = club_with_link
    sheet = pad.open_supporters()
    revoke = sheet.locator("[data-share-revoke]").first
    revoke.click()
    confirm = sheet.locator("[data-share-revoke-yes], [data-share-confirm]")
    if confirm.count():
        confirm.first.click()
    expect(sheet.locator(".share-msg")).to_contain_text("Lien révoqué", timeout=15000)
    pc = device("pc", configured=False, hash=link)
    pc.page.locator("#supporterDialog").wait_for(state="visible", timeout=15000)
    expect(pc.page.locator("#supporterDialog")).to_contain_text("plus valable", timeout=15000)
