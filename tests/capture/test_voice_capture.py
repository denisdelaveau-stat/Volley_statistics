"""SPEECH, the voice capture (UI-CAPTURE-VOICE): press and hold, « number · action · result », release; the same event
as a tap, the shared 2-second card, errors without any event, confirmation of a doubtful command, privacy, the speech
model downloaded once. The Vosk engine is replaced by a scripted one (window.VolleyVoiceEngine defined before
js/voice-engine.js, which then keeps it): window.__voiceNext holds the text it will return."""
from capture_support import open_runtime

FAKE_ENGINE = """
(() => {
  window.__voiceStarts = 0;
  window.__voiceCancels = 0;
  window.__voiceMicOpen = false;
  const state = { status: window.__voiceInitialStatus || 'ready', progress: 1, error: '' };
  window.VolleyVoiceEngine = {
    CONFIG: {},
    state,
    supported: () => !window.__voiceUnsupported,
    cached: () => Promise.resolve(!!window.__voiceCached),
    load(onChange) {
      state.status = 'loading';
      state.progress = 0.4;
      onChange && onChange();
      // The model loads in 60 ms; with __voiceHoldLoad the test ends the loading itself (window.__voiceFinishLoad()),
      // so the « loading » state can be read without a race.
      return new Promise(resolve => {
        const done = () => {
          state.status = 'ready';
          state.progress = 1;
          onChange && onChange();
          resolve();
        };
        if (window.__voiceHoldLoad) window.__voiceFinishLoad = done;
        else setTimeout(done, 60);
      });
    },
    listen(h) {
      window.__voiceStarts++;
      window.__voiceMicOpen = true;
      // The microphone opens a moment after the press; with __voiceHoldMic the test opens it itself
      // (window.__voiceOpenMic()), so the state before the microphone hears can be read without a race.
      const open = () => {
        if (!window.__voiceMicOpen) return;
        if (window.__voiceError) h.onError(window.__voiceError);
        else h.onReady();
      };
      if (window.__voiceHoldMic) window.__voiceOpenMic = open;
      else setTimeout(open, 15);
      return {
        finish() {
          window.__voiceMicOpen = false;
          const next = window.__voiceNext || ['', null];
          return new Promise(resolve => setTimeout(() => resolve({ text: next[0], confidence: next[1] }), 20));
        },
        cancel() { window.__voiceMicOpen = false; window.__voiceCancels++; },
      };
    },
  };
})();
"""


def open_speech(browser, viewport=None, setup=""):
    class Pages:
        def new_page(self, viewport):
            page = browser.new_page(viewport=viewport)
            page.add_init_script(setup + FAKE_ENGINE)
            return page

    return open_runtime(Pages(), "SPEECH", viewport or {"width": 390, "height": 844})


def say(page, text="", confidence=None, error=None):
    page.evaluate("([n, e]) => { window.__voiceNext = n; window.__voiceError = e; }", [[text, confidence], error])
    page.dispatch_event("[data-voice-ptt]", "pointerdown")
    page.wait_for_timeout(40)
    page.dispatch_event("[data-voice-ptt]", "pointerup")
    page.wait_for_timeout(120)


def events(page):
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.events.v1') || '[]')")


def test_speech_is_the_last_tab_and_records_the_same_event_as_a_tap(browser):
    page, errors = open_speech(browser)
    assert page.locator(".runtime-mode-tabs [data-runtime-mode]").all_inner_texts() == ["FOCUS", "POKER", "GAMEPAD", "SPEECH"]
    button = page.locator("[data-voice-ptt]")
    assert "MAINTENIR POUR PARLER" in button.inner_text()
    # The microphone is never used before a press.
    assert page.evaluate("window.__voiceStarts") == 0
    page.evaluate("window.__voiceNext = ['trois attaque point', 1]; window.__voiceHoldMic = true")
    page.dispatch_event("[data-voice-ptt]", "pointerdown")
    # « PATIENTEZ… » until the microphone really listens, then « PARLEZ ».
    assert "PATIENTEZ" in button.inner_text() and button.get_attribute("aria-pressed") == "true"
    assert "ready" not in button.get_attribute("class")
    page.evaluate("window.__voiceHoldMic = false; window.__voiceOpenMic()")
    page.wait_for_timeout(60)
    assert "PARLEZ" in button.inner_text() and "ready" in button.get_attribute("class")
    assert page.evaluate("window.__voiceMicOpen") is True
    page.dispatch_event("[data-voice-ptt]", "pointerup")
    page.wait_for_timeout(120)
    # The microphone is closed at the release.
    assert page.evaluate("window.__voiceMicOpen") is False
    recorded = events(page)
    assert len(recorded) == 1
    e = recorded[0]
    assert (e["player"], e["action"], e["result"]) == (3, "attack", "point")
    assert (e["inputSource"], e["inputMode"], e["actionCode"], e["status"]) == ("voice", "SPEECH", "ATTACK", "POSITIVE")
    assert e["scoreAfter"] == {"home": 1, "away": 0}
    # The shared result card, the controller's, for 2 seconds; it does not take taps.
    card = page.locator("#runtimePadCard")
    assert card.is_visible() and "runtime-pad-card-voice" in card.get_attribute("class")
    assert "ATTAQUE" in card.inner_text() and "3" in card.inner_text()
    # Every press works, one after the other; the next one replaces the card.
    say(page, "a service faute", 1)
    assert len(events(page)) == 2 and events(page)[1]["player"] == "A"
    assert "SERVICE" in card.inner_text()
    page.wait_for_timeout(2100)
    assert not card.is_visible()
    # Undo goes through the usual path.
    page.locator("[data-runtime-undo]").click()
    assert len(events(page)) == 1
    assert errors == []
    page.close()


def test_errors_create_no_event_and_say_why(browser):
    page, errors = open_speech(browser)
    feedback = page.locator(".voice-feedback")
    cases = (
        ("quatre-vingt-dix-sept attaque point", "JOUEUR 97 ABSENT DE L’EFFECTIF"),
        ("trois attaque", "RÉSULTAT NON RECONNU"),
        ("trois [unk] point", "ACTION NON RECONNUE"),
        ("quatre réception point", "RÉSULTAT IMPOSSIBLE POUR CETTE ACTION"),
    )
    for text, message in cases:
        say(page, text, 1)
        assert message in feedback.inner_text(), text
    say(page, "trois attaque", 1)
    assert "#3 · ATTAQUE · ?" in feedback.inner_text()
    # The diagnostic gives the words heard and the timeline of the press.
    assert "« trois attaque »" in feedback.inner_text() and "release" in feedback.inner_text()
    say(page)  # nothing heard
    assert "AUCUNE COMMANDE ENTENDUE" in feedback.inner_text()
    say(page, error="permission")
    assert "MICRO REFUSÉ" in feedback.inner_text()
    say(page, "trois attaque point", 0.4)
    assert "NON RECONNU" in feedback.inner_text()
    assert events(page) == []
    # A local log of recognitions, without audio.
    log = page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.voiceLog.v1'))")
    assert len(log) >= 8 and log[0]["inputMode"] == "VOICE" and "audio" not in log[0]
    assert errors == []
    page.close()


def test_doubtful_command_waits_for_confirmation_and_cancel_records_nothing(browser):
    page, errors = open_speech(browser)
    say(page, "trois attaque point", 0.72)
    assert "#3 · ATTAQUE · POINT ?" in page.locator(".voice-question").inner_text()
    assert events(page) == []
    page.locator("[data-voice-retry]").click()
    assert page.locator(".voice-question").count() == 0 and events(page) == []
    say(page, "trois attaque point", 0.72)
    page.locator("[data-voice-confirm]").click()
    page.wait_for_timeout(60)
    assert len(events(page)) == 1 and events(page)[0]["inputSource"] == "voice"
    # A cancelled press (another gesture) closes the microphone and records nothing.
    page.evaluate("window.__voiceNext = ['un service ace', 1]")
    page.dispatch_event("[data-voice-ptt]", "pointerdown")
    page.dispatch_event("[data-voice-ptt]", "pointercancel")
    page.wait_for_timeout(80)
    assert page.evaluate("window.__voiceMicOpen") is False and page.evaluate("window.__voiceCancels") == 1
    assert "MAINTENIR POUR PARLER" in page.locator("[data-voice-ptt]").inner_text()
    assert len(events(page)) == 1
    assert errors == []
    page.close()


def test_without_voice_support_the_other_modes_stay_available(browser):
    page, errors = open_speech(browser, setup="window.__voiceUnsupported = true;")
    assert "Saisie vocale indisponible" in page.locator(".voice-message").inner_text()
    assert page.locator("[data-voice-ptt]").count() == 0
    page.locator('[data-runtime-mode="FOCUS"]').click()
    assert page.locator("[data-runtime-author]").count() >= 7
    assert errors == []
    page.close()


def test_saying_annule_undoes_the_last_record(browser):
    page, errors = open_speech(browser)
    say(page, "annule", 1)
    assert "RIEN À ANNULER" in page.locator(".voice-feedback").inner_text()
    say(page, "trois attaque point", 1)
    say(page, "a service faute", 1)
    assert len(events(page)) == 2
    page.wait_for_timeout(350)
    say(page, "annule", 1)
    assert [e["player"] for e in events(page)] == [3]
    assert "Dernière saisie annulée" in page.locator(".voice-live").inner_text()
    assert not page.locator("#runtimePadCard").is_visible()
    assert page.evaluate("document.querySelectorAll('#liveScore .digit-box')[0].textContent") == "1"
    assert errors == []
    page.close()


def test_the_model_is_downloaded_once_then_loaded_by_itself(browser):
    # First use: nothing downloaded without asking.
    page, errors = open_speech(browser, setup="window.__voiceInitialStatus = 'absent'; window.__voiceHoldLoad = true;")
    assert "42 Mo" in page.locator(".voice-model").inner_text()
    assert page.locator("[data-voice-ptt]").count() == 0
    page.locator("[data-voice-download]").click()
    assert "Chargement du modèle vocal" in page.locator(".voice-model").inner_text()
    assert page.locator("[data-voice-ptt]").count() == 0
    page.evaluate("window.__voiceFinishLoad()")
    page.wait_for_timeout(150)
    assert page.locator("[data-voice-ptt]").count() == 1
    page.close()
    # Already in the cache: loaded at once, without a click.
    page, errors2 = open_speech(browser, setup="window.__voiceInitialStatus = 'absent'; window.__voiceCached = true;")
    page.wait_for_timeout(200)
    assert page.locator("[data-voice-ptt]").count() == 1
    assert errors == [] and errors2 == []
    page.close()


def test_slow_engine_gives_service_unavailable_with_the_timeline(browser):
    page, errors = open_speech(browser)
    page.evaluate("""() => {
      const listen = VolleyVoiceEngine.listen;
      VolleyVoiceEngine.listen = h => { const r = listen(h); r.finish = () => new Promise(() => {}); return r; };
    }""")
    say(page, "trois attaque point", 1)
    page.wait_for_timeout(4200)
    feedback = page.locator(".voice-feedback").inner_text()
    assert "SERVICE VOCAL INDISPONIBLE" in feedback and "timeout" in feedback
    assert events(page) == []
    assert errors == []
    page.close()


CONNECT_PAD = """() => {
  window.__pad = {
    id: 'Test pad', index: 0, mapping: 'standard', connected: true, axes: [0, 0, 0, 0], vibrationActuator: null,
    buttons: Array.from({length: 18}, () => ({pressed: false, value: 0}))
  };
  Object.defineProperty(navigator, 'getGamepads', {value: () => [window.__pad], configurable: true});
  const event = new Event('gamepadconnected');
  event.gamepad = window.__pad;
  window.dispatchEvent(event);
}"""


def hold(page, index, down):
    page.evaluate("([i, d]) => { window.__pad.buttons[i] = { pressed: d, value: d ? 1 : 0 }; }", [index, down])
    page.wait_for_timeout(80)


def test_controller_r2_talks_while_held_and_l2_undoes(browser):
    page, errors = open_speech(browser)
    page.evaluate(CONNECT_PAD)
    page.wait_for_timeout(80)
    assert "R2 maintenu : parler · L2 : annuler la dernière saisie" in page.locator(".runtime-pad-status").inner_text()
    assert page.locator(".runtime-pad-notice").count() == 0
    page.evaluate("window.__voiceNext = ['trois attaque point', 1]")
    hold(page, 7, True)
    assert page.evaluate("window.__voiceMicOpen") is True
    assert "PARLEZ" in page.locator("[data-voice-ptt]").inner_text()
    hold(page, 7, False)
    page.wait_for_timeout(100)
    assert [(e["player"], e["action"]) for e in events(page)] == [(3, "attack")]
    # L2: undo the last record.
    page.wait_for_timeout(350)
    hold(page, 6, True)
    hold(page, 6, False)
    assert events(page) == []
    assert "Dernière saisie annulée" in page.locator(".voice-live").inner_text()
    # L2 while R2 is held: the listening is cancelled, nothing recorded.
    hold(page, 7, True)
    hold(page, 6, True)
    assert page.evaluate("window.__voiceMicOpen") is False
    hold(page, 6, False)
    hold(page, 7, False)
    page.wait_for_timeout(100)
    assert events(page) == []
    assert errors == []
    page.close()


def open_settings(browser):
    from helpers import APP_URI

    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(FAKE_ENGINE)
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.reload()
    page.wait_for_timeout(150)
    page.locator("#homeSettings").click()
    return page, errors


def test_settings_recognition_test_asks_each_word_and_moves_on_when_right(browser):
    page, errors = open_settings(browser)
    card = page.locator(".su-voice")
    assert "Reconnaissance vocale" in card.inner_text()
    page.locator("[data-voice-test-open]").click()
    test = page.locator("#voiceTest")
    assert test.is_visible()
    assert "1 / 35 · numéros" in test.inner_text()
    assert page.locator("[data-voice-test-target]").inner_text() == "1"
    assert "« un »" in test.inner_text()

    def say_test(text):
        page.evaluate("t => { window.__voiceNext = [t, 1]; }", text)
        page.dispatch_event("[data-voice-test-ptt]", "pointerdown")
        page.wait_for_timeout(40)
        page.dispatch_event("[data-voice-test-ptt]", "pointerup")
        page.wait_for_timeout(100)

    # Right: ✓, then the next word by itself.
    say_test("un")
    assert "✓ Bon : « un »" in page.locator(".voice-test-feedback").inner_text()
    page.wait_for_timeout(800)
    assert page.locator("[data-voice-test-target]").inner_text() == "2"
    # Wrong: asked again, on the same word.
    say_test("trois")
    assert "redites « deux »" in page.locator(".voice-test-feedback").inner_text()
    assert page.locator("[data-voice-test-target]").inner_text() == "2"
    say_test("deux")
    page.wait_for_timeout(800)
    assert page.locator("[data-voice-test-target]").inner_text() == "3"
    # Skip the rest: the actions and results come after the numbers, then the summary.
    targets = []
    for _ in range(33):
        targets.append(page.locator("[data-voice-test-target]").inner_text())
        page.locator("[data-voice-test-skip]").click()
    assert targets[-10:] == ["SERVICE", "RÉCEPTION", "PASSE", "ATTAQUE", "BLOC", "DÉFENSE", "RELANCE", "POINT", "CONTINUE", "FAUTE"]
    summary = test.inner_text()
    assert "1 / 35 reconnus du premier coup" in summary
    assert "2 · 2 essai(s) · entendu : « trois », « deux »" in summary
    page.locator("[data-voice-test-close]").first.click()
    assert not test.is_visible()
    # Nothing was recorded in a match.
    assert page.evaluate("localStorage.getItem('volleyCapture.events.v1')") in (None, "[]")
    assert errors == []
    page.close()


def test_settings_choose_the_controller_buttons_for_talk_and_undo(browser):
    page, errors = open_settings(browser)
    rows = page.locator(".su-voice-pad")
    assert rows.nth(0).locator("b").inner_text() == "R2" and rows.nth(1).locator("b").inner_text() == "L2"
    page.evaluate(CONNECT_PAD)
    page.wait_for_timeout(60)
    page.locator('[data-voice-pad-change="talk"]').click()
    assert "appuyez sur un bouton" in page.locator('[data-voice-pad-button="talk"]').inner_text()
    hold(page, 5, True)
    hold(page, 5, False)
    assert page.locator('[data-voice-pad-button="talk"]').inner_text() == "R1"
    assert page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.voicePad.v1'))") == {"talk": 5, "undo": 6}
    # Choosing for « annuler » the button of « parler » swaps them.
    page.locator('[data-voice-pad-change="undo"]').click()
    hold(page, 5, True)
    hold(page, 5, False)
    assert page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.voicePad.v1'))") == {"talk": 6, "undo": 5}
    assert errors == []
    page.close()


def test_chosen_controller_button_talks_in_speech(browser):
    page, errors = open_speech(browser, setup="localStorage.setItem('volleyCapture.voicePad.v1', JSON.stringify({talk: 5, undo: 4}));")
    page.evaluate(CONNECT_PAD)
    # Under load the event can come before the screen listens: sent again until the pad is shown (CI flake 2026-12-22).
    page.wait_for_function(
        """() => { if (document.querySelector('.runtime-pad-status')) return true;
            const e = new Event('gamepadconnected'); e.gamepad = window.__pad; window.dispatchEvent(e); return false; }""",
        polling=200,
        timeout=10000,
    )
    assert "R1 maintenu : parler · L1 : annuler la dernière saisie" in page.locator(".runtime-pad-status").inner_text()
    page.evaluate("window.__voiceNext = ['trois attaque point', 1]")
    hold(page, 5, True)
    hold(page, 5, False)
    page.wait_for_timeout(100)
    assert len(events(page)) == 1
    assert errors == []
    page.close()
