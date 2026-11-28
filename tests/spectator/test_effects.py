"""Spectator timeline effects (js/spectator-effects.js, css/spectator-effects.css): KILL, ACE, BLOCK and FAULT cues for
live points of Activity Focus players. Acceptance A01-A14 of the effects spec (UI-SPECTATOR-TIMELINE)."""
import copy

from spectator_support import SPECTATOR_URI

KEY = "volleySpectator.archive.v1"
SOUND_KEY = "volleylive.spectator.soundEnabled"

# Audio is recorded instead of played: window.__played lists the cue files actually started (not the silent unlock).
RECORD_AUDIO = """
window.__played = [];
HTMLMediaElement.prototype.play = function () {
  if (!this.muted) window.__played.push(this.src.split('/').pop());
  return window.__rejectAudio ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve();
};
HTMLMediaElement.prototype.pause = function () {};
"""


def archive(events):
    roster = [
        {"number": 12, "name": "Sam", "position": "oh", "focus": True},
        {"number": 7, "name": "Lou", "position": "opp", "focus": False},
    ]
    match = {
        "id": "fx", "name": "Effects", "status": "in_progress", "detailLevel": "advanced",
        "team": {"name": "HOME", "roster": roster}, "opponent": {"name": "AWAY"}, "currentSet": 1,
        "firstRally": {"antibesState": "reception"},
    }
    return {"format": "volley-live-capture", "version": 1, "match": match, "events": copy.deepcopy(events), "chartData": []}


class Rallies:
    """Builds v1 events with running scores: home point / away point."""

    def __init__(self):
        self.events, self.a, self.b = [], 0, 0

    def add(self, player, action, result):
        home_wins = (player != "A" and result == "point") or (player == "A" and result == "error")
        if home_wins:
            self.a += 1
        else:
            self.b += 1
        self.events.append({
            "id": len(self.events) + 1, "set": 1, "player": player, "action": action, "result": result,
            "winningTeam": "team1" if home_wins else "team2", "scoreA": self.a, "scoreB": self.b,
        })
        return self.events[-1]["id"]


def open_view(browser, data, reduced_motion=None):
    page = browser.new_page(viewport={"width": 1536, "height": 1024})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(RECORD_AUDIO)
    if reduced_motion:
        page.emulate_media(reduced_motion=reduced_motion)
    page.goto(SPECTATOR_URI)
    page.evaluate("localStorage.clear()")
    page.evaluate("d => localStorage.setItem('volleySpectator.archive.v1', JSON.stringify(d))", data)
    page.reload()
    page.wait_for_timeout(120)
    return page, errors


def push(page, data):
    """A live update from the capture tab: the archive changes and a storage event arrives."""
    page.evaluate(
        """d => { const v = JSON.stringify(d); localStorage.setItem('volleySpectator.archive.v1', v);
          window.dispatchEvent(new StorageEvent('storage', {key: 'volleySpectator.archive.v1', newValue: v})); }""",
        data,
    )
    page.wait_for_timeout(60)


def card(page, event_id):
    return page.locator(f'#timelineList [data-event-id="{event_id}"]')


def played(page):
    return page.evaluate("window.__played")


def test_live_focus_points_and_faults_trigger_their_effect_and_sound(browser):
    r = Rallies()
    history = r.add(12, "attack", "point")
    page, errors = open_view(browser, archive(r.events))
    # A09: an eligible event already there on entry stays static and silent.
    assert "vl-effect" not in (card(page, history).get_attribute("class") or "")
    assert played(page) == []

    expected = [
        ("attack", "point", "kill", "💥 KILL"),  # A01
        ("service", "point", "ace", "⚡ ACE"),  # A02
        ("block", "point", "block", "🧱 BLOCK"),  # A03
        ("attack", "error", "fault", "✕ FAUTE"),  # A04
    ]
    for action, result, effect, badge in expected:
        event_id = r.add(12, action, result)
        push(page, archive(r.events))
        target = card(page, event_id)
        assert f"vl-effect-{effect}" in target.get_attribute("class"), effect
        assert target.locator(".vl-effect-badge").inner_text() == badge
        assert played(page)[-1] == f"{effect}.wav"
    assert played(page) == ["kill.wav", "ace.wav", "block.wav", "fault.wav"]

    # The cue lasts 1.2 s, then the card is back to normal.
    page.wait_for_timeout(1300)
    assert page.locator("#timelineList .vl-effect").count() == 0
    assert page.locator("#timelineList .vl-effect-badge").count() == 0
    assert errors == []
    page.close()


def test_non_eligible_events_stay_silent_and_static(browser):
    r = Rallies()
    page, errors = open_view(browser, archive(r.events))
    cases = [
        (7, "attack", "point"),  # A06: teammate without Activity Focus
        ("A", "adverse", "point"),  # A07: opponent
        (99, "attack", "point"),  # A14: unknown player
    ]
    for player, action, result in cases:
        r.add(player, action, result)
        push(page, archive(r.events))
        assert page.locator("#timelineList .vl-effect").count() == 0, player
    # A05: a Continue does not close a rally: nothing new on the timeline, no cue.
    r.events.append({"id": 50, "set": 1, "player": 12, "action": "reception", "result": "neutral", "scoreA": r.a, "scoreB": r.b})
    push(page, archive(r.events))
    assert page.locator("#timelineList .vl-effect").count() == 0
    assert played(page) == []
    # A14: the unknown player's event is still shown normally.
    assert page.locator("#timelineList .event-card").count() >= 2
    assert errors == []
    page.close()


def test_sound_off_keeps_the_visual_and_is_remembered(browser):
    r = Rallies()
    page, errors = open_view(browser, archive(r.events))
    toggle = page.locator("#soundToggle")
    assert toggle.inner_text() == "SON ON" and toggle.get_attribute("aria-pressed") == "true"
    toggle.click()
    assert toggle.inner_text() == "SON OFF" and toggle.get_attribute("aria-pressed") == "false"
    assert page.evaluate(f"localStorage.getItem('{SOUND_KEY}')") == "false"
    # A08: visual only.
    event_id = r.add(12, "attack", "point")
    push(page, archive(r.events))
    assert "vl-effect-kill" in card(page, event_id).get_attribute("class")
    assert played(page) == []
    page.reload()
    page.wait_for_timeout(120)
    assert page.locator("#soundToggle").inner_text() == "SON OFF"
    assert errors == []
    page.close()


def test_duplicates_and_reconnects_never_replay(browser):
    r = Rallies()
    r.add(12, "attack", "point")
    page, errors = open_view(browser, archive(r.events))
    event_id = r.add(12, "block", "point")
    data = archive(r.events)
    push(page, data)
    assert played(page) == ["block.wav"]
    # A10: the same event id again; A11: a reconnect sends the whole timeline again.
    push(page, data)
    push(page, copy.deepcopy(data))
    assert played(page) == ["block.wav"]
    page.wait_for_timeout(1300)
    push(page, data)
    assert "vl-effect" not in card(page, event_id).get_attribute("class")
    assert errors == []
    page.close()


def test_reduced_motion_keeps_a_static_indication(browser):
    r = Rallies()
    page, errors = open_view(browser, archive(r.events), reduced_motion="reduce")
    event_id = r.add(12, "attack", "point")
    push(page, archive(r.events))
    target = card(page, event_id)
    style = target.evaluate("e => ({anim: getComputedStyle(e).animationName, transform: getComputedStyle(e).transform, shadow: getComputedStyle(e).boxShadow})")
    # A12: no movement, but the colour ring and the labelled icon remain.
    assert style["anim"] == "none" and style["transform"] == "none"
    assert style["shadow"] != "none"
    assert target.locator(".vl-effect-badge").inner_text() == "💥 KILL"
    assert errors == []
    page.close()


def test_refused_audio_does_not_block_the_visual(browser):
    r = Rallies()
    page, errors = open_view(browser, archive(r.events))
    page.evaluate("window.__rejectAudio = true")
    event_id = r.add(12, "service", "point")
    push(page, archive(r.events))
    # A13: playback refused by the browser: the card still animates and nothing breaks.
    assert "vl-effect-ace" in card(page, event_id).get_attribute("class")
    page.wait_for_timeout(100)
    assert errors == []
    page.close()
