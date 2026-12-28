"""Spectator View: a trusted spectator adds, changes or removes the Twitch video of the match (js/spectator-video-share.js,
UI-SPECTATOR-VIDEO-18 to -23, mock-ups A + B of 2026-12-17). The account and the server are stand-ins: the rights come
from a fake match_video_rights, set_match_video is recorded; the server checks themselves are in
supabase/tests/database/009_match_video.test.sql and the reading of the server video in tests/unit/sync-share-view.test.js."""
from __future__ import annotations

import copy
import re

from spectator_support import archive_v1
from video_support import IPHONE_13, open_video, shot, with_video

FAKE_ACCOUNT = """(rights) => {
  window.__rpc = [];
  window.VolleyAccount = {
    configured: () => true,
    ready: () => Promise.resolve(),
    signedIn: () => rights !== null,
    onChange: () => {},
    client: () => ({ rpc: (name, args) => { window.__rpc.push({ name, args });
      if (name === 'match_video_rights') return Promise.resolve({ data: rights });
      return Promise.resolve({ data: { video: null } }); } }),
  };
  window.VolleySpectatorVideoShare.setMatch('m1');
}"""
TRUSTED = {"canSet": True, "me": "Camille", "as": "SUPPORTER", "team": "HOME", "setBy": "Alex", "setAt": "2026-12-17T19:14:00Z"}


def live_match():
    d = copy.deepcopy(archive_v1())
    d["match"]["status"] = "in_progress"
    return d


def as_account(page, rights):
    page.evaluate(FAKE_ACCOUNT, rights)
    page.wait_for_timeout(100)


def rpc(page, name):
    return [c["args"] for c in page.evaluate("window.__rpc") if c["name"] == name]


def test_a_trusted_spectator_sees_the_button_and_the_invitation_and_adds_the_video(browser):
    page, errors, twitch = open_video(browser, live_match(), viewport=IPHONE_13)
    as_account(page, TRUSTED)
    shot(page, "video-share-iphone13-invite")
    assert page.locator(".spectator-livebar #videoAdd").is_visible()
    assert page.locator("#videoAdd").inner_text() == "＋ VIDÉO"
    invite = page.locator("#videoInvite")
    assert invite.is_visible() and "Vous filmez ce match sur Twitch ?" in invite.inner_text()
    # Right under the frozen top block that holds the set bar (UI-SPECTATOR-27).
    assert page.evaluate("document.querySelector('#videoInvite').previousElementSibling.classList.contains('spectator-top')")
    page.click("#videoInviteGo")
    sheet = page.locator("#videoShareSheet")
    assert sheet.is_visible()
    shot(page, "video-share-iphone13-sheet")
    assert "AJOUTER LA VIDÉO DU MATCH" in sheet.inner_text()
    assert "Connecté : Camille · supporter de HOME" in sheet.inner_text()
    assert "Si une vidéo est déjà affichée, la vôtre la remplace." in sheet.inner_text()
    # Nothing is sent without a valid channel and the confirmation.
    page.fill("#videoShareInput", "not a channel!")
    page.click("#videoShareSave")
    assert "non valide" in page.locator(".video-share-msg").inner_text()
    page.fill("#videoShareInput", "https://www.twitch.tv/Fan_Cam")
    page.click("#videoShareSave")
    assert "Cochez la confirmation" in page.locator(".video-share-msg").inner_text()
    assert rpc(page, "set_match_video") == []
    page.check("#videoShareConsent")
    page.click("#videoShareSave")
    page.wait_for_timeout(100)
    assert rpc(page, "set_match_video") == [{"p_match_id": "m1", "p_channel": "fan_cam", "p_consent": True, "p_consent_version": 2}]
    assert sheet.is_hidden()
    # The next read of the match brings the channel: the button and the invitation go, the video comes.
    page.evaluate("d => VolleySpectator.setLive(d)", with_video(live_match(), "fan_cam"))
    page.wait_for_timeout(100)
    assert page.locator("#videoAdd").is_hidden() and page.locator("#videoInvite").is_hidden()
    assert page.evaluate("VolleySpectator.video.getChannelName()") == "fan_cam"
    assert twitch == [] and errors == []
    page.close()


def test_the_invitation_closes_for_the_session_the_button_stays(browser):
    page, errors, _ = open_video(browser, live_match(), viewport=IPHONE_13)
    as_account(page, TRUSTED)
    page.click("#videoInviteClose")
    assert page.locator("#videoInvite").is_hidden()
    assert page.evaluate("sessionStorage.getItem('volleySpectator.video.inviteOff')") == "1"
    assert page.locator("#videoAdd").is_visible()
    page.click("#videoAdd")
    assert page.locator("#videoShareSheet").is_visible()
    page.click("#videoShareCancel")
    assert page.locator("#videoShareSheet").is_hidden()
    assert errors == []
    page.close()


def test_nothing_shows_to_other_spectators(browser):
    for rights in (None, {"canSet": False}):  # not signed in; signed in but not trusted
        page, errors, _ = open_video(browser, live_match(), viewport=IPHONE_13)
        as_account(page, rights)
        assert page.locator("#videoAdd").is_hidden() and page.locator("#videoInvite").is_hidden()
        assert rpc(page, "set_match_video") == []
        assert errors == []
        page.close()


def test_the_invitation_only_while_the_match_is_live(browser):
    page, errors, _ = open_video(browser, archive_v1(), viewport=IPHONE_13)  # finished match
    as_account(page, TRUSTED)
    assert page.locator("#videoInvite").is_hidden()
    assert page.locator("#videoAdd").is_visible()
    assert errors == []
    page.close()


def test_with_a_video_the_delay_sheet_changes_or_removes_the_channel(browser):
    page, errors, _ = open_video(browser, with_video(live_match()), viewport=IPHONE_13, consent=True)
    as_account(page, TRUSTED)
    assert page.locator("#videoAdd").is_hidden() and page.locator("#videoInvite").is_hidden()
    page.click("#videoDelay")
    assert page.locator("#videoChange").inner_text() == "Changer la chaîne Twitch ›"
    shot(page, "video-share-iphone13-delay-link")
    page.click("#videoChange")
    sheet = page.locator("#videoShareSheet")
    assert "CHANGER LA VIDÉO DU MATCH" in sheet.inner_text()
    assert page.input_value("#videoShareInput") == "club_44"
    assert re.search(r"Ajoutée par Alex à \d\d:\d\d\.", sheet.inner_text())
    shot(page, "video-share-iphone13-change")
    page.click("#videoShareRemove")
    page.wait_for_timeout(100)
    assert rpc(page, "set_match_video") == [{"p_match_id": "m1", "p_channel": "", "p_consent": False, "p_consent_version": 2}]
    assert sheet.is_hidden()
    assert errors == []
    page.close()


def test_an_untrusted_spectator_has_no_change_link(browser):
    page, errors, _ = open_video(browser, with_video(live_match()), viewport=IPHONE_13, consent=True)
    as_account(page, {"canSet": False})
    page.click("#videoDelay")
    assert page.locator("#videoChange").count() == 0
    assert errors == []
    page.close()
