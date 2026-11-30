"""SPEECH, the voice capture (UI-CAPTURE-VOICE): press and hold, « number · action · result », release; the same event
as a tap, the shared 2-second card, errors without any event, confirmation of a doubtful command, privacy.
The browser recogniser is replaced by a scripted one: window.__voiceNext holds the alternatives it will return."""
from capture_support import open_runtime

FAKE_RECOGNITION = """
(() => {
  window.__voiceStarts = 0;
  window.__voiceInstances = 0;
  window.__voiceRunning = null;
  // Safari on iOS, as observed: after a continuous run, or when a run starts while another one has not ended, the
  // recogniser hears nothing and ends with « aborted ».
  window.__voiceContinuousUsed = false;
  class FakeRecognition {
    constructor() { window.__voiceInstances++; }
    finish() {
      if (window.__voiceRunning === this) window.__voiceRunning = null;
      window.__voiceActive = null;
      this.onend && this.onend();
    }
    start() {
      window.__voiceStarts++;
      this.deaf = window.__voiceContinuousUsed || (window.__voiceRunning && window.__voiceRunning !== this);
      if (this.continuous) window.__voiceContinuousUsed = true;
      window.__voiceRunning = this;
      window.__voiceActive = this;
      // The microphone opens a moment after start().
      setTimeout(() => { if (window.__voiceActive === this) this.onaudiostart && this.onaudiostart(); }, 15);
      // A run may end by itself at once, while the button is still held.
      if (window.__voiceEndAtStart > 0) {
        window.__voiceEndAtStart--;
        setTimeout(() => this.finish(), 5);
      }
    }
    stop() {
      const next = window.__voiceNext;
      setTimeout(() => {
        if (this.deaf) {
          this.onerror && this.onerror({ error: 'aborted' });
        } else if (window.__voiceError) {
          this.onerror && this.onerror({ error: window.__voiceError });
        } else if (next && next.length) {
          const result = next.map(a => ({ transcript: a[0], confidence: a[1] }));
          result.isFinal = !window.__voiceNoEnd;
          this.onresult && this.onresult({ results: [result] });
        }
        // Safari on iOS: sometimes no end after stop().
        if (window.__voiceNoEnd) { window.__voiceActive = null; return; }
        this.finish();
      }, 20);
    }
    // abort() releases the microphone at once; its end event comes a little later.
    abort() { if (window.__voiceRunning === this) window.__voiceRunning = null; setTimeout(() => this.finish(), 0); }
  }
  window.SpeechRecognition = FakeRecognition;
  window.webkitSpeechRecognition = FakeRecognition;
})();
"""


def open_speech(browser, viewport=None, fake=True):
    class Pages:
        def new_page(self, viewport):
            page = browser.new_page(viewport=viewport)
            page.add_init_script(FAKE_RECOGNITION if fake else "delete window.SpeechRecognition; delete window.webkitSpeechRecognition;")
            return page

    return open_runtime(Pages(), "SPEECH", viewport or {"width": 390, "height": 844})


def say(page, *alternatives, error=None):
    page.evaluate("([alts, err]) => { window.__voiceNext = alts; window.__voiceError = err; }", [list(alternatives), error])
    page.dispatch_event("[data-voice-ptt]", "pointerdown")
    page.wait_for_timeout(30)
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
    page.evaluate("window.__voiceNext = [['3 attaque point', 0.95]]")
    page.dispatch_event("[data-voice-ptt]", "pointerdown")
    # « PATIENTEZ… » until the microphone really listens, then « PARLEZ ».
    assert "PATIENTEZ" in button.inner_text() and button.get_attribute("aria-pressed") == "true"
    page.wait_for_timeout(60)
    assert "PARLEZ" in button.inner_text() and "ready" in button.get_attribute("class")
    assert page.evaluate("window.__voiceStarts") == 1
    page.dispatch_event("[data-voice-ptt]", "pointerup")
    page.wait_for_timeout(120)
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
    # The next command starts at once and replaces the card.
    say(page, ["A service faute", 0.9])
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
        ("97 attaque point", "JOUEUR 97 ABSENT DE L’EFFECTIF"),
        ("3 attaque", "RÉSULTAT NON RECONNU"),
        ("3 quelque chose point", "ACTION NON RECONNUE"),
        ("4 réception point", "RÉSULTAT IMPOSSIBLE POUR CETTE ACTION"),
    )
    for text, message in cases:
        say(page, [text, 0.95])
        assert message in feedback.inner_text(), text
    say(page, ["3 attaque", 0.95])
    assert "#3 · ATTAQUE · ?" in feedback.inner_text()
    say(page)  # nothing heard: the message says what the browser returned
    assert "AUCUNE COMMANDE ENTENDUE" in feedback.inner_text()
    assert "0 résultat(s) · 0 relance(s)" in feedback.inner_text()
    say(page, ["3 attaque point", 0.95], error="not-allowed")
    assert "MICRO REFUSÉ" in feedback.inner_text()
    say(page, ["3 attaque point", 0.4])
    assert "NON RECONNU" in feedback.inner_text()
    assert events(page) == []
    # A local log of recognitions, without audio.
    log = page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.voiceLog.v1'))")
    assert len(log) >= 8 and log[0]["inputMode"] == "VOICE" and "audio" not in log[0]
    assert errors == []
    page.close()


def test_doubtful_command_waits_for_confirmation_and_cancel_records_nothing(browser):
    page, errors = open_speech(browser)
    say(page, ["3 attaque point", 0.72])
    assert "#3 · ATTAQUE · POINT ?" in page.locator(".voice-question").inner_text()
    assert events(page) == []
    page.locator("[data-voice-retry]").click()
    assert page.locator(".voice-question").count() == 0 and events(page) == []
    say(page, ["3 attaque point", 0.72])
    page.locator("[data-voice-confirm]").click()
    page.wait_for_timeout(60)
    assert len(events(page)) == 1 and events(page)[0]["inputSource"] == "voice"
    # A cancelled press (another gesture) stops the microphone and records nothing.
    page.evaluate("window.__voiceNext = [['1 service ace', 0.95]]")
    page.dispatch_event("[data-voice-ptt]", "pointerdown")
    page.dispatch_event("[data-voice-ptt]", "pointercancel")
    page.wait_for_timeout(80)
    assert page.evaluate("window.__voiceActive") is None
    assert "MAINTENIR POUR PARLER" in page.locator("[data-voice-ptt]").inner_text()
    assert len(events(page)) == 1
    assert errors == []
    page.close()


def test_without_speech_recognition_the_other_modes_stay_available(browser):
    page, errors = open_speech(browser, fake=False)
    assert "Reconnaissance vocale indisponible" in page.locator(".voice-message").inner_text()
    assert page.locator("[data-voice-ptt]").count() == 0
    page.locator('[data-runtime-mode="FOCUS"]').click()
    assert page.locator("[data-runtime-author]").count() >= 7
    assert errors == []
    page.close()


def test_saying_annule_undoes_the_last_record(browser):
    page, errors = open_speech(browser)
    say(page, ["annule", 0.95])
    assert "RIEN À ANNULER" in page.locator(".voice-feedback").inner_text()
    say(page, ["3 attaque point", 0.95])
    say(page, ["A service faute", 0.95])
    assert len(events(page)) == 2
    page.wait_for_timeout(350)
    say(page, ["annule", 0.95])
    assert [e["player"] for e in events(page)] == [3]
    assert "Dernière saisie annulée" in page.locator(".voice-live").inner_text()
    assert not page.locator("#runtimePadCard").is_visible()
    assert page.evaluate("document.querySelectorAll('#liveScore .digit-box')[0].textContent") == "1"
    assert errors == []
    page.close()


def test_safari_without_end_after_stop_still_records_what_was_heard(browser):
    page, errors = open_speech(browser)
    page.evaluate("window.__voiceNoEnd = true")
    say(page, ["3 attaque point", 0])
    page.wait_for_timeout(1000)
    assert len(events(page)) == 1 and events(page)[0]["inputSource"] == "voice"
    # Nothing heard and no answer: « service indisponible » with its code, after 4 s at most.
    say(page)
    page.wait_for_timeout(4300)
    feedback = page.locator(".voice-feedback").inner_text()
    assert "SERVICE VOCAL INDISPONIBLE" in feedback and "Code : timeout" in feedback
    assert len(events(page)) == 1
    assert errors == []
    page.close()


def test_a_run_ended_by_safari_while_held_is_restarted(browser):
    page, errors = open_speech(browser)
    page.evaluate("window.__voiceEndAtStart = 3; window.__voiceNext = [['3 attaque point', 0.95]]")
    page.dispatch_event("[data-voice-ptt]", "pointerdown")
    page.wait_for_timeout(80)
    assert page.evaluate("window.__voiceStarts") == 4
    assert "listening" in page.locator("[data-voice-ptt]").get_attribute("class")
    page.dispatch_event("[data-voice-ptt]", "pointerup")
    page.wait_for_timeout(150)
    assert len(events(page)) == 1
    assert errors == []
    page.close()


def test_every_press_hears_with_short_runs_that_never_overlap(browser):
    page, errors = open_speech(browser)
    for text in ("3 attaque point", "A service faute", "3 service continue"):
        say(page, [text, 0.95])
        page.wait_for_timeout(350)
    assert len(events(page)) == 3
    assert page.evaluate("window.__voiceContinuousUsed") is False
    assert errors == []
    page.close()
