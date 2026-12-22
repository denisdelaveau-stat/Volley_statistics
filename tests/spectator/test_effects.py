"""Spectator live effects: the action overlays KILL, BLOCK, ACE for every player of our team (js/spectator-celebrations.js,
UI-SPECTATOR-CELEBRATIONS C1) and the FAULT card cue of Activity Focus players (js/spectator-effects.js, acceptance
A01-A14 of UI-SPECTATOR-TIMELINE)."""
import copy

from spectator_support import SPECTATOR_URI

KEY = "volleySpectator.archive.v1"
SOUND_KEY = "volleylive.spectator.soundEnabled"
ANIM_KEY = "volleySpectator.animations.enabled"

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


def overlay(page):
    """The overlay on screen: its effect, title and badge, or None."""
    return page.evaluate(
        """() => { const l = document.querySelector('.vl-cel-layer'), b = l && !l.hidden && l.querySelector('.vl-cel');
          if (!b) return null;
          const badge = b.querySelector('.vl-cel-badge');
          return {effect: b.className.match(/vl-cel-(kill|block|ace|setpoint|setwon|setlost|matchwon|matchlost)/)[1], title: b.querySelector('.vl-cel-title').textContent,
                  badge: badge ? badge.textContent : null}; }"""
    )


def test_live_points_show_the_overlay_and_faults_their_card_cue(browser):
    r = Rallies()
    history = r.add(12, "attack", "point")
    page, errors = open_view(browser, archive(r.events))
    # A09 / -31: an eligible event already there on entry plays nothing.
    assert "vl-effect" not in (card(page, history).get_attribute("class") or "")
    assert overlay(page) is None
    assert played(page) == []

    for action, effect, title in [("attack", "kill", "KILL!"), ("service", "ace", "ACE!"), ("block", "block", "BLOCK!")]:
        event_id = r.add(12, action, "point")
        push(page, archive(r.events))
        assert overlay(page) == {"effect": effect, "title": title, "badge": "#12 SAM"}, effect  # -10, -11, -12
        # -13: the card of the event no longer animates.
        assert "vl-effect" not in (card(page, event_id).get_attribute("class") or "")
        assert played(page)[-1] == f"{effect}.wav"
    # A04: a fault of an Activity Focus player keeps its card cue.
    event_id = r.add(12, "attack", "error")
    push(page, archive(r.events))
    target = card(page, event_id)
    assert "vl-effect-fault" in target.get_attribute("class")
    assert target.locator(".vl-effect-badge").inner_text() == "✕ FAUTE"
    assert played(page) == ["kill.wav", "ace.wav", "block.wav", "fault.wav"]
    page.wait_for_timeout(2100)  # ACE lasts 2 s, the card cue 1.2 s
    assert overlay(page) is None
    assert page.locator("#timelineList .vl-effect").count() == 0
    assert errors == []
    page.close()


def test_every_player_of_our_team_gets_the_overlay_never_the_opponent(browser):
    r = Rallies()
    page, errors = open_view(browser, archive(r.events))
    r.add(7, "attack", "point")  # D3: a teammate without Activity Focus
    push(page, archive(r.events))
    assert overlay(page)["badge"] == "#7 LOU"
    page.evaluate("VolleySpectatorCelebrations.cancel()")
    played_before = len(played(page))
    for player, action, result in [
        (7, "attack", "error"),  # a fault without Activity Focus: nothing
        ("A", "adverse", "point"),  # A07: opponent
        (99, "attack", "point"),  # A14: unknown player
    ]:
        r.add(player, action, result)
        push(page, archive(r.events))
        assert overlay(page) is None, player
        assert page.locator("#timelineList .vl-effect").count() == 0, player
    # A05: a Continue does not close a rally: nothing new on the timeline, no cue.
    r.events.append({"id": 50, "set": 1, "player": 12, "action": "reception", "result": "neutral", "scoreA": r.a, "scoreB": r.b})
    push(page, archive(r.events))
    assert overlay(page) is None
    assert len(played(page)) == played_before
    assert page.locator("#timelineList .event-card").count() >= 2
    assert errors == []
    page.close()


def test_badge_without_first_name_shows_the_number_only(browser):
    data = archive([])
    data["match"]["team"]["roster"].append({"number": 5, "position": "mb", "focus": False})
    r = Rallies()
    page, errors = open_view(browser, data)
    r.add(5, "block", "point")
    data["events"] = r.events
    push(page, data)
    assert overlay(page) == {"effect": "block", "title": "BLOCK!", "badge": "#5"}
    assert page.locator("#celebrationLive").inner_text() == "Block du numéro 5"
    assert errors == []
    page.close()


def test_one_overlay_at_a_time_and_a_screen_reader_message(browser):
    r = Rallies()
    page, errors = open_view(browser, archive(r.events))
    r.add(12, "attack", "point")
    r.add(7, "service", "point")
    push(page, archive(r.events))  # two rallies in one read: the last one only (-04, -30)
    assert page.locator(".vl-cel").count() == 1
    assert overlay(page) == {"effect": "ace", "title": "ACE!", "badge": "#7 LOU"}
    assert played(page) == ["ace.wav"]
    live = page.locator("#celebrationLive")
    assert live.get_attribute("aria-live") == "polite" and live.inner_text() == "Ace de Lou, numéro 7"  # -42
    r.add(12, "block", "point")
    push(page, archive(r.events))  # a new action replaces the running one at once
    assert page.locator(".vl-cel").count() == 1 and overlay(page)["effect"] == "block"
    layer = page.evaluate(
        """() => { const l = document.querySelector('.vl-cel-layer'), h = document.querySelector('.spectator-header');
          return {events: getComputedStyle(l).pointerEvents, hidden: l.getAttribute('aria-hidden'),
                  top: l.getBoundingClientRect().top, header: h.getBoundingClientRect().bottom}; }"""
    )
    assert layer["events"] == "none" and layer["hidden"] == "true"  # -01
    assert layer["top"] >= layer["header"] - 1, layer
    assert errors == []
    page.close()


def test_the_title_fits_a_320_px_screen(browser):
    r = Rallies()
    page, errors = open_view(browser, archive(r.events))
    page.set_viewport_size({"width": 320, "height": 640})
    r.add(12, "block", "point")
    push(page, archive(r.events))
    box = page.evaluate(
        """() => { const t = document.querySelector('.vl-cel-title');
          return {width: t.scrollWidth, room: document.querySelector('.vl-cel-layer').clientWidth,
                  hscroll: document.documentElement.scrollWidth > innerWidth}; }"""
    )
    assert box["width"] <= box["room"] and not box["hscroll"], box  # -03
    assert errors == []
    page.close()


def test_animations_off_keeps_the_sound_and_is_remembered(browser):
    r = Rallies()
    page, errors = open_view(browser, archive(r.events))
    # -40: a check box « Anim. » in the header, checked by default, named « Animations » for screen readers.
    box, label = page.locator("#animToggle"), page.locator("#animCheck")
    assert box.is_checked() and box.get_attribute("aria-label") == "Animations"
    assert label.inner_text() == "Anim." and label.get_attribute("title") == "Animations activées"
    label.click()
    assert not box.is_checked() and label.get_attribute("title") == "Animations coupées"
    assert page.evaluate(f"localStorage.getItem('{ANIM_KEY}')") == "false"
    r.add(12, "attack", "point")
    push(page, archive(r.events))
    assert overlay(page) is None  # -40
    assert played(page) == ["kill.wav"]
    page.reload()
    page.wait_for_timeout(120)
    assert not page.locator("#animToggle").is_checked()
    assert errors == []
    page.close()


def test_sound_off_keeps_the_visual_and_is_remembered(browser):
    r = Rallies()
    page, errors = open_view(browser, archive(r.events))
    # UI-SPECTATOR-CELEBRATIONS-40: a check box « Son », checked by default, named « Son » for screen readers.
    box, label = page.locator("#soundToggle"), page.locator("#soundCheck")
    assert box.is_checked() and box.get_attribute("aria-label") == "Son"
    assert label.inner_text() == "Son" and label.get_attribute("title") == "Son activé"
    label.click()
    assert not box.is_checked() and label.get_attribute("title") == "Son coupé"
    assert page.evaluate(f"localStorage.getItem('{SOUND_KEY}')") == "false"
    # A08: visual only.
    r.add(12, "attack", "point")
    push(page, archive(r.events))
    assert overlay(page)["effect"] == "kill"
    assert played(page) == []
    page.reload()
    page.wait_for_timeout(120)
    assert not page.locator("#soundToggle").is_checked()
    assert errors == []
    page.close()


def test_duplicates_and_reconnects_never_replay(browser):
    r = Rallies()
    r.add(12, "attack", "point")
    page, errors = open_view(browser, archive(r.events))
    r.add(12, "block", "point")
    data = archive(r.events)
    push(page, data)
    assert played(page) == ["block.wav"]
    # A10: the same event id again; A11: a reconnect sends the whole timeline again.
    push(page, data)
    push(page, copy.deepcopy(data))
    assert played(page) == ["block.wav"]
    page.wait_for_timeout(1600)
    push(page, data)
    assert overlay(page) is None
    assert errors == []
    page.close()


def test_reduced_motion_shows_the_title_still(browser):
    r = Rallies()
    page, errors = open_view(browser, archive(r.events), reduced_motion="reduce")
    r.add(12, "attack", "point")
    push(page, archive(r.events))
    # -41: the band, the title and the badge, still, without streaks or movement, for about 1 s.
    assert overlay(page) == {"effect": "kill", "title": "KILL!", "badge": "#12 SAM"}
    still = page.evaluate(
        """() => ({moving: document.querySelectorAll('.vl-cel-speed').length,
                 anim: getComputedStyle(document.querySelector('.vl-cel-title')).animationName,
                 opacity: getComputedStyle(document.querySelector('.vl-cel-title')).opacity})"""
    )
    assert still == {"moving": 0, "anim": "none", "opacity": "1"}, still
    page.wait_for_timeout(1100)
    assert overlay(page) is None
    assert errors == []
    page.close()


def test_refused_audio_does_not_block_the_visual(browser):
    r = Rallies()
    page, errors = open_view(browser, archive(r.events))
    page.evaluate("window.__rejectAudio = true")
    r.add(12, "service", "point")
    push(page, archive(r.events))
    # A13: playback refused by the browser: the overlay still shows and nothing breaks.
    assert overlay(page)["effect"] == "ace"
    page.wait_for_timeout(100)
    assert errors == []
    page.close()


# ---------------------------------------------------------------- results (UI-SPECTATOR-CELEBRATIONS C2)
class Match:
    """v1 events with the score of each set: HOME is team1, the opponent team2."""

    def __init__(self):
        self.events, self.score = [], {}

    def point(self, set_no, home, player=None, action=None, result=None):
        a, b = self.score.get(set_no, (0, 0))
        a, b = (a + 1, b) if home else (a, b + 1)
        self.score[set_no] = (a, b)
        if player is None:
            player, action, result = (12, "attack", "point") if home else ("A", "adverse", "point")
        self.events.append({
            "id": len(self.events) + 1, "set": set_no, "player": player, "action": action, "result": result,
            "winningTeam": "team1" if home else "team2", "scoreA": a, "scoreB": b,
        })
        return self

    def to(self, set_no, home, away):
        """Reach home-away in the set: HOME points first, then the opponent's."""
        a, b = self.score.get(set_no, (0, 0))
        for _ in range(home - a):
            self.point(set_no, True)
        for _ in range(away - b):
            self.point(set_no, False)
        return self

    def data(self, live_set, sets_to_win=3):
        doc = archive(self.events)
        doc["match"]["currentSet"] = live_set
        doc["match"]["format"] = {"setsToWin": sets_to_win}
        return doc


def test_set_point_shows_once_per_entry_never_at_deuce(browser):
    m = Match().to(1, 23, 23)
    page, errors = open_view(browser, m.data(1))
    m.point(1, True)  # 24-23: HOME enters set point (-20)
    push(page, m.data(1))
    assert overlay(page) == {"effect": "setpoint", "title": "SET POINT", "badge": "HOME"}
    assert played(page) == ["setpoint.wav"]  # the result replaces the kill of the same rally (-30), with its sound (-25)
    assert page.locator("#celebrationLive").inner_text() == "Balle de set pour HOME"
    page.evaluate("VolleySpectatorCelebrations.cancel()")
    m.point(1, False)  # 24-24: nobody
    push(page, m.data(1))
    assert overlay(page) is None
    m.point(1, False)  # 24-25: AWAY enters set point
    push(page, m.data(1))
    assert overlay(page) == {"effect": "setpoint", "title": "SET POINT", "badge": "AWAY"}
    page.evaluate("VolleySpectatorCelebrations.cancel()")
    push(page, m.data(1))  # the same read again: nothing (-31)
    assert overlay(page) is None
    assert errors == []
    page.close()


def test_set_won_and_set_lost_replace_the_action(browser):
    m = Match().to(1, 24, 22)
    page, errors = open_view(browser, m.data(1))
    m.point(1, True, 12, "block", "point")  # 25-22
    push(page, m.data(1))
    assert overlay(page) == {"effect": "setwon", "title": "SET GAGNÉ !", "badge": "HOME"}  # -21
    assert page.locator(".vl-cel-symbol").inner_text() == "🏆"
    assert played(page) == ["setwon.wav"]
    color = page.evaluate("getComputedStyle(document.querySelector('.vl-cel')).getPropertyValue('--vl-cel-color')")
    assert color.strip().lower() == "#35e5a2"
    page.close()

    m = Match().to(1, 23, 24)
    page, errors = open_view(browser, m.data(1))
    m.point(1, False)  # 23-25: HOME loses the set, red (-22)
    push(page, m.data(1))
    assert overlay(page) == {"effect": "setlost", "title": "SET PERDU", "badge": "HOME"}
    color = page.evaluate("getComputedStyle(document.querySelector('.vl-cel')).getPropertyValue('--vl-cel-color')")
    assert color.strip().lower() == "#e5383b"
    assert page.locator("#celebrationLive").inner_text() == "Set perdu par HOME"
    assert errors == []
    page.close()


def test_the_match_ending_point_shows_the_match_result_only(browser):
    # Best of 3: HOME won set 1; set 2 at 24-20, then an ace: VICTOIRE only (-23, -30).
    m = Match().to(1, 25, 20).to(2, 24, 20)
    page, errors = open_view(browser, m.data(2, sets_to_win=2))
    m.point(2, True, 12, "service", "point")
    push(page, m.data(2, sets_to_win=2))
    assert overlay(page) == {"effect": "matchwon", "title": "VICTOIRE !", "badge": "HOME"}
    assert page.locator(".vl-cel-symbol").inner_text() == "👑"
    assert played(page) == ["matchwon.wav"]
    color = page.evaluate("getComputedStyle(document.querySelector('.vl-cel')).getPropertyValue('--vl-cel-color')")
    assert color.strip().lower() == "#22c55e"
    page.close()

    # AWAY won set 1; set 2 at 20-24, then the opponent scores: MATCH PERDU, red (-24).
    m = Match().to(1, 20, 25).to(2, 20, 24)
    page, errors = open_view(browser, m.data(2, sets_to_win=2))
    m.point(2, False)
    push(page, m.data(2, sets_to_win=2))
    assert overlay(page) == {"effect": "matchlost", "title": "MATCH PERDU", "badge": "HOME"}
    assert played(page) == ["matchlost.wav"]
    assert errors == []
    page.close()


def test_deciding_set_point_is_at_14(browser):
    m = Match().to(1, 25, 20).to(2, 20, 25).to(3, 13, 13)
    page, errors = open_view(browser, m.data(3, sets_to_win=2))
    m.point(3, True)  # 14-13 in the deciding set (15 points)
    push(page, m.data(3, sets_to_win=2))
    assert overlay(page)["effect"] == "setpoint"
    assert errors == []
    page.close()


def test_a_team_only_point_counts_and_history_plays_nothing(browser):
    m = Match().to(1, 23, 23)
    page, errors = open_view(browser, m.data(1))
    m.point(1, True, "T", "generic", "point")  # a point without a recorded action (team only)
    push(page, m.data(1))
    assert overlay(page)["effect"] == "setpoint"
    page.close()
    # A match already ended when the view opens: nothing (-33).
    m = Match().to(1, 25, 20).to(2, 25, 21)
    page, errors = open_view(browser, m.data(2, sets_to_win=2))
    assert overlay(page) is None and played(page) == []
    assert errors == []
    page.close()


def test_results_respect_the_animations_check_box_and_rank_above_actions(browser):
    m = Match().to(1, 24, 20)
    page, errors = open_view(browser, m.data(1))
    m.point(1, True)  # 25-20: SET GAGNÉ (3 s)
    push(page, m.data(1))
    assert overlay(page)["effect"] == "setwon"
    m.point(2, True, 12, "attack", "point")  # a kill of the next set during the set result: it does not replace it
    push(page, m.data(2))
    assert overlay(page)["effect"] == "setwon"
    assert played(page) == ["setwon.wav", "kill.wav"]
    page.locator("#animCheck").click()  # unchecked: no overlay, the sounds stay (-40)
    m.to(2, 24, 0).point(2, True)
    push(page, m.data(2))
    assert overlay(page) is None and played(page)[-1] == "setwon.wav"
    assert errors == []
    page.close()
