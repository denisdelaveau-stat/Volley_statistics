"""Share a synchronized match by link (slice A3a): create, show once, list, revoke."""
from library_support import SHARE, open_library
from library_support import SHARE_TOKEN as TOKEN


def select_server_match(page):
    page.locator('[data-library-row][data-id="server_srv-1"]').click()
    page.wait_for_timeout(200)


def test_the_share_button_only_shows_for_a_match_of_the_server_when_signed_in(browser):
    page, errors = open_library(browser, extra=SHARE)
    select_server_match(page)
    assert page.locator("#libraryShare").is_visible()
    page.close()
    page, errors = open_library(browser, signed_in=False, extra=SHARE)
    assert page.locator("#libraryShare").is_hidden()
    assert errors == []


def test_the_sheet_lists_only_the_working_links(browser):
    page, errors = open_library(browser, extra=SHARE)
    select_server_match(page)
    page.locator("#libraryShare").click()
    page.wait_for_timeout(400)
    sheet = page.locator("#matchShareDialog")
    assert "ACTIFS (1)" in sheet.inner_text(), "the revoked and the expired links are not listed"
    assert sheet.locator("[data-share-list] li").count() == 1
    assert errors == []


def test_creating_a_link_shows_it_once_with_the_public_key_and_never_the_token_again(browser):
    page, errors = open_library(browser, extra=SHARE)
    select_server_match(page)
    page.locator("#libraryShare").click()
    page.locator("[data-share-create]").click()
    page.wait_for_timeout(500)
    url = page.locator("[data-share-link]").inner_text()
    assert "spectator.html#share=" + TOKEN in url
    assert url.endswith("&p=x&k=sb_publishable_test"), "project and PUBLIC key travel with the link"
    assert "sb_secret" not in url
    assert url.startswith("file:///")
    calls = page.evaluate("window.__shareCalls")
    assert calls[0]["name"] == "create_share_link" and calls[0]["args"]["p_match_id"] == "srv-1"
    assert "ACTIFS (2)" in page.locator("#matchShareDialog").inner_text()
    page.locator("[data-share-close]").click()
    page.locator("#libraryShare").click()
    page.wait_for_timeout(400)
    assert TOKEN not in page.locator("#matchShareDialog").inner_text()
    assert page.locator("[data-share-link]").count() == 0
    assert errors == []


def test_revoking_asks_for_a_confirmation_then_removes_the_link(browser):
    page, errors = open_library(browser, extra=SHARE)
    select_server_match(page)
    page.locator("#libraryShare").click()
    page.wait_for_timeout(400)
    page.locator("[data-share-revoke]").click()
    assert "Révoquer ?" in page.locator("#matchShareDialog").inner_text()
    page.locator("[data-share-revoke-no]").click()
    assert page.evaluate("window.__shareCalls.length") == 0
    page.locator("[data-share-revoke]").click()
    page.locator("[data-share-revoke-yes]").click()
    page.wait_for_timeout(500)
    assert page.evaluate("window.__shareCalls[0].name") == "revoke_share_link"
    assert page.evaluate("window.__shareCalls[0].args.p_link_id") == "l-old"
    assert "ACTIFS (0)" in page.locator("#matchShareDialog").inner_text()
    assert errors == []


def test_the_sheet_fits_a_phone(browser):
    page, errors = open_library(browser, extra=SHARE)
    select_server_match(page)
    page.locator("#libraryShare").click()
    page.locator("[data-share-create]").click()
    page.wait_for_timeout(500)
    box = page.locator("#matchShareDialog").bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 391
    assert page.evaluate("document.documentElement.scrollWidth") <= 391
    assert errors == []


CLUB_TOKEN = "e5" * 24


def test_the_club_link_button_creates_a_link_with_no_expiry_and_a_club_fragment(browser):
    page, errors = open_library(browser, extra=SHARE)
    button = page.locator("#libraryClubLink")
    assert button.is_visible()
    button.click()
    page.wait_for_timeout(400)
    sheet = page.locator("#matchShareDialog")
    assert "LIEN DU CLUB" in sheet.inner_text()
    sheet.locator("[data-share-create]").click()
    page.wait_for_timeout(500)
    url = page.locator("[data-share-link]").inner_text()
    assert "spectator.html#club=" + CLUB_TOKEN in url and url.endswith("&p=x&k=sb_publishable_test")
    assert "Sans date d’expiration" in sheet.inner_text()
    calls = page.evaluate("window.__shareCalls")
    assert calls[0]["name"] == "create_club_link" and calls[0]["args"]["p_club"] == "club-1"
    assert errors == []


def test_the_club_link_sheet_lists_and_revokes_club_links(browser):
    page, errors = open_library(browser, extra=SHARE)
    page.locator("#libraryClubLink").click()
    page.wait_for_timeout(400)
    page.locator("[data-share-revoke]").first.click()
    assert "matchs du club" in page.locator("#matchShareDialog").inner_text()
    page.locator("[data-share-revoke-yes]").click()
    page.wait_for_timeout(500)
    assert page.evaluate("window.__shareCalls[0].name") == "revoke_share_link"
    assert errors == []


def test_the_club_link_button_is_hidden_when_signed_out(browser):
    page, errors = open_library(browser, signed_in=False, extra=SHARE)
    assert page.locator("#libraryClubLink").is_hidden()
    assert errors == []


def test_the_supporters_sheet_has_followable_switches_counts_and_a_subscription_link(browser):
    page, errors = open_library(browser, extra=SHARE)
    page.locator("#librarySupporters").click()
    page.wait_for_timeout(500)
    sheet = page.locator("#matchShareDialog")
    text = sheet.inner_text()
    assert "SUPPORTERS DU CLUB" in text and "Antibes U18" in text and "4 supporter" in text and "non suivable" in text
    assert page.locator('[data-team-level="t-u15"][data-level="LINK"]').get_attribute("aria-checked") == "true"
    assert page.locator('[data-team-level="t-u18"][data-level="NONE"]').get_attribute("aria-checked") == "true"
    page.locator('[data-team-level="t-u18"][data-level="PUBLIC"]').click()
    page.wait_for_timeout(500)
    assert page.locator('[data-team-level="t-u18"][data-level="PUBLIC"]').get_attribute("aria-checked") == "true"
    toggled = [c for c in page.evaluate("window.__shareCalls") if c["name"] == "set_team_visibility"]
    assert toggled[0]["args"] == {"p_team": "t-u18", "p_level": "PUBLIC"}
    sheet.locator("[data-share-create]").click()
    page.wait_for_timeout(500)
    url = page.locator("[data-share-link]").inner_text()
    assert "index.html#subscribe=" + "f6" * 24 in url and url.endswith("&p=x&k=sb_publishable_test")
    assert errors == []


def test_the_supporters_button_is_hidden_when_signed_out(browser):
    page, errors = open_library(browser, signed_in=False, extra=SHARE)
    assert page.locator("#librarySupporters").is_hidden()
    assert errors == []


# Twitch video of the match (short version of UI-SPECTATOR-VIDEO): set in the share sheet of the match recorded on this
# device, stored in the match object (match.video), so that it travels to the spectators with the next MATCH_UPDATED.
def recorded(page, server_id="srv-1"):
    page.evaluate(
        """id => localStorage.setItem('volleyCapture.match.v1', JSON.stringify(
             { id: 'local-1', name: 'A – B', capture: { mode: 'SYNC', serverMatchId: id } }))""",
        server_id,
    )


def stored_video(page):
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1')).video || null")


def open_sheet(page, server_id="srv-1"):
    page.evaluate("id => VolleyShare.open(id, 'A – B')", server_id)
    page.wait_for_timeout(300)
    return page.locator("#matchShareDialog")


def test_the_share_sheet_sets_and_removes_the_twitch_channel_of_the_recorded_match(browser):
    page, errors = open_library(browser, extra=SHARE)
    recorded(page)
    sheet = open_sheet(page)
    assert sheet.locator(".share-video").is_visible()
    # A wrong channel, then no confirmation: nothing is stored.
    sheet.locator("[data-share-video-input]").fill("not a channel!")
    sheet.locator("[data-share-video-save]").click()
    assert "non valide" in sheet.locator(".share-video-msg").inner_text()
    sheet.locator("[data-share-video-input]").fill("https://www.twitch.tv/Club_44")
    sheet.locator("[data-share-video-save]").click()
    assert "Cochez la confirmation" in sheet.locator(".share-video-msg").inner_text()
    assert stored_video(page) is None
    sheet.locator("[data-share-video-consent]").check()
    sheet.locator("[data-share-video-save]").click()
    video = stored_video(page)
    assert video["provider"] == "TWITCH" and video["channel"] == "club_44" and video["consentTextVersion"] == 2
    assert sheet.locator("[data-share-video-input]").input_value() == "club_44"
    sheet.locator("[data-share-video-remove]").click()
    assert stored_video(page) is None
    assert errors == []


def test_another_device_cannot_set_the_video(browser):
    page, errors = open_library(browser, extra=SHARE)
    recorded(page, "srv-other")
    sheet = open_sheet(page)
    assert "l’appareil qui enregistre" in sheet.locator(".share-video").inner_text()
    assert sheet.locator("[data-share-video-input]").count() == 0
    assert errors == []
