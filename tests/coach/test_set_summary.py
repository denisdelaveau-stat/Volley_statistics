"""Coach View « Synthèse » (UI-COACH-SET-SUMMARY, « Temps mort » and « Fin de set » merged by REQ4): automatic opening at the end of a set, navigation, colours,
scrubber, set switch, integrity footer and layout without horizontal scroll."""
import json

from helpers import APP_URI, ROOT
from capture_v1 import capture_v1

V1 = capture_v1(upto_set=2)  # the reference match stopped at the end of set 2 (25–16, 25–14)
LAST = V1["events"][-1]  # the point of ours that ends set 2 at 25–14


def hidden(page):
    return page.evaluate("document.getElementById('coachScreen').hidden")


def open_replay(browser, viewport):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "raw => { localStorage.clear(); sessionStorage.clear();"
        " sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw)); }",
        V1,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(100)
    return page, errors


def open_live_before_last_point(browser):
    page = browser.new_page(viewport={"width": 1180, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    other = dict(V1, match=dict(V1["match"], id="another_match"))
    page.evaluate(
        "([m, ev, replay]) => { localStorage.clear(); sessionStorage.clear();"
        " localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev));"
        " sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(replay));"
        " sessionStorage.setItem('volleyCapture.stage', 'capture'); }",
        [V1["match"], V1["events"][:-1], other],
    )
    page.reload()
    page.wait_for_timeout(200)
    return page, errors


def score_last_point(page):
    page.evaluate("([p, a, r]) => window.VolleyCapture.commit(p, a, r)", [LAST["player"], LAST["action"], LAST["result"]])
    page.wait_for_timeout(200)


def test_card_opens_once_at_the_end_of_a_set_on_the_live_match(browser):
    page, errors = open_live_before_last_point(browser)
    assert hidden(page)
    score_last_point(page)
    assert not hidden(page)
    assert page.locator(".ss-view .coach-title").inner_text() == "Synthèse."
    assert page.locator("[data-summary-moment]").input_value() == "2:end"
    # The live match wins over the replay held by the session.
    assert page.locator(".ss-banner").inner_text().split("\n")[:2] == ["Nous", "25"]
    assert page.locator(".ss-pill").count() == 0 and page.locator(".ss-back").count() == 0  # no top bar (2026-12-07)
    assert "SET GAGNÉ" in page.locator(".ss-result").inner_text()
    # « Fermer » goes back to the capture screen; a reload does not open the card again.
    page.locator(".ss-actions [data-summary-close]").click()
    assert hidden(page)
    assert page.locator("#setOver").is_visible()
    page.reload()
    page.wait_for_timeout(300)
    assert hidden(page)
    # Undo the last point and score it again: the card opens again; « Set 3 ▶ » opens the set line-up sheet.
    page.evaluate("window.VolleyCapture.deleteLastAction()")
    page.wait_for_timeout(600)
    score_last_point(page)
    assert not hidden(page)
    next_button = page.locator("[data-summary-next]")
    assert next_button.inner_text() == "Set 3 ▶"
    next_button.click()
    assert hidden(page)
    assert page.locator("#setLineupSheet").is_visible()
    assert errors == []
    page.close()


def test_card_content_colours_scrubber_set_switch_and_integrity(browser):
    page, errors = open_replay(browser, {"width": 1180, "height": 820})
    tab = page.locator('[data-coach-tab="set-summary"]')
    assert tab.is_visible()
    tab.click()
    page.wait_for_timeout(100)
    # A replay: the ends of set only (no timeout recorded, no set in progress), the last one is shown.
    options = page.locator("[data-summary-moment] option").all_inner_texts()
    assert options == ["Set 1 · Fin de set 25–16", "Set 2 · Fin de set 25–14"]
    assert page.locator("[data-summary-moment]").input_value() == "2:end"
    assert page.locator(".ss-kpi").count() == 4
    # Points for us are green, points for A are red, on every bar, dot and counter.
    colours = page.evaluate(
        """() => {
          const bg = (el) => getComputedStyle(el).backgroundColor;
          return {
            us: [...document.querySelectorAll('.ss-track i.us, .ss-mdot.us')].map(bg),
            opp: [...document.querySelectorAll('.ss-track i.opp, .ss-mdot.opp')].map(bg),
            chart: getComputedStyle(document.querySelector('.ss-chart')).backgroundColor,
          };
        }"""
    )
    assert set(colours["us"]) == {"rgb(25, 237, 186)"}
    assert set(colours["opp"]) == {"rgb(255, 107, 107)"}
    assert colours["chart"] == "rgba(0, 0, 0, 0)"
    # No timeout is recorded: the banner says so; the scrubber starts on the last rally.
    assert "TM : non saisis" in page.locator(".ss-meta").inner_text()
    detail = page.locator("[data-ss-detail]")
    assert detail.inner_text().startswith("Rally 39 · 25–14")
    page.locator("[data-summary-scrub]").fill("0")
    assert detail.inner_text() == "Début du set · 0–0"
    page.locator("[data-summary-scrub]").fill("1")
    assert detail.inner_text().startswith("Rally 1 · ")
    # Choosing another moment re-renders and resets the scrubber.
    page.locator("[data-summary-moment]").select_option("1:end")
    page.wait_for_timeout(100)
    assert page.locator(".ss-view .coach-title").inner_text() == "Synthèse."
    assert page.locator("[data-summary-moment]").input_value() == "1:end"
    rallies = int(page.locator("[data-summary-scrub]").get_attribute("max"))
    assert page.locator("[data-summary-scrub]").input_value() == str(rallies)
    footer = page.locator(".ss-footer").inner_text()
    assert f"= {rallies} rallys" in footer and "cohérents ✓" in footer
    assert page.locator(".ss-warning").count() == 0
    # At most three leads, each one worded as a lead.
    leads = page.locator(".ss-leads li").all_inner_texts()
    assert 1 <= len(leads) <= 3 and all("Piste :" in lead for lead in leads)
    # From the Coach View, « Fermer » goes back to the tab that opened the card.
    page.locator(".ss-actions [data-summary-close]").click()
    assert page.locator('[data-coach-tab="home"]').get_attribute("aria-selected") == "true"
    assert errors == []
    page.close()


def test_card_has_no_horizontal_scroll_from_320_px_to_ipad(browser):
    for width, height in ((320, 700), (390, 844), (820, 1180), (1180, 820)):
        page, errors = open_replay(browser, {"width": width, "height": height})
        page.locator('[data-coach-tab="set-summary"]').click()
        page.wait_for_timeout(100)
        size = page.evaluate(
            "() => { const s = document.getElementById('coachScreen'); return [s.scrollWidth, s.clientWidth]; }"
        )
        assert size[0] <= size[1], (width, size)
        wide = page.locator(".ss-players th.ss-wide").first
        assert wide.is_visible() == (width > 520), width
        assert errors == []
        page.close()


def test_set_summary_tab_is_hidden_without_a_completed_set(browser):
    page = browser.new_page(viewport={"width": 1180, "height": 820})
    page.goto(APP_URI)
    page.evaluate("() => { localStorage.clear(); sessionStorage.clear(); }")
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(100)
    assert not page.locator('[data-coach-tab="set-summary"]').is_visible()
    page.close()


def test_timeout_card_is_the_set_card_on_the_current_set_and_records_timeouts(browser):
    """« Synthèse » on the set being played (« En cours »): TM nous / TM A record timeouts (two per set), the last one
    can be undone; each timeout becomes a moment of the drop-down list, shown as the set was at that rally; the end of
    set then shows the counts and the marks."""
    set2 = [i for i, e in enumerate(V1["events"]) if e["set"] == 2]
    cut = set2[0] + 12
    page = browser.new_page(viewport={"width": 1180, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "([m, ev]) => { localStorage.clear(); sessionStorage.clear();"
        " localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev));"
        " sessionStorage.setItem('volleyCapture.stage', 'capture'); }",
        [V1["match"], V1["events"][:cut]],
    )
    page.reload()
    page.wait_for_timeout(200)
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(100)
    page.locator('[data-coach-tab="set-summary"]').click()
    page.wait_for_timeout(100)
    assert page.locator(".ss-view .coach-title").inner_text() == "Synthèse."
    assert page.locator(".coach-subtitle").first.inner_text().startswith("Set 2 en cours · ")
    assert "SET EN COURS" in page.locator(".ss-result").inner_text()
    assert page.locator("[data-summary-moment]").input_value() == "2:now"
    assert "TM : non saisis" in page.locator(".ss-meta").inner_text()
    us = page.locator('[data-timeout-record="US"]')
    opp = page.locator('[data-timeout-record="OPP"]')
    us.click()
    assert "TM : NOUS 1/2 · A 0/2" in page.locator(".ss-meta").inner_text()
    assert page.locator(".ss-timeout.us").count() == 1
    opp.click()
    us.click()
    assert page.locator('[data-timeout-record="US"]').is_disabled()
    assert "TM : NOUS 2/2 · A 1/2" in page.locator(".ss-meta").inner_text()
    page.locator("[data-timeout-undo]").click()
    assert "TM : NOUS 1/2 · A 1/2" in page.locator(".ss-meta").inner_text()
    # The recorded timeouts are moments of the list; the first one shows the set as it was at that rally, read-only.
    options = page.locator("[data-summary-moment] option").all_inner_texts()
    assert options[0] == "Set 1 · Fin de set 25–16" and options[-1].startswith("Set 2 · En cours ")
    assert options[1].startswith("Set 2 · TM nous à ") and options[2].startswith("Set 2 · TM A à ")
    page.locator("[data-summary-moment]").select_option("2:t0")
    page.wait_for_timeout(100)
    assert page.locator("[data-summary-moment] option:checked").inner_text().startswith("Set 2 · TM nous à ")
    assert page.locator(".coach-subtitle").first.inner_text().startswith("Set 2 · temps mort à ")
    assert page.locator("[data-timeout-record]").count() == 0
    assert "TM : NOUS 1/2 · A 0/2" in page.locator(".ss-meta").inner_text()
    page.locator("[data-summary-moment]").select_option("2:now")
    page.wait_for_timeout(100)
    stored = page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.timeouts.v1'))")
    assert stored["matchId"] == V1["match"]["id"]
    assert [(x["set"], x["team"]) for x in stored["timeouts"]] == [(2, "US"), (2, "OPP")]
    # « Fermer » goes back to the Coach View tab.
    page.locator(".ss-actions [data-summary-close]").click()
    assert page.locator('[data-coach-tab="home"]').get_attribute("aria-selected") == "true"
    page.evaluate("window.VolleyCoach.close()")
    # The match file carries the timeouts.
    saved = page.evaluate("window.VolleyMatchHub.archiveCurrent()")
    assert len(saved["timeouts"]) == 2
    # Finish the set: the end-of-set card shows the recorded timeouts.
    for e in V1["events"][cut:]:
        page.evaluate("([p, a, r]) => window.VolleyCapture.commit(p, a, r)", [e["player"], e["action"], e["result"]])
    page.wait_for_timeout(300)
    assert page.locator(".ss-view .coach-title").inner_text() == "Synthèse."
    assert page.locator("[data-summary-moment]").input_value() == "2:end"
    assert "TM : NOUS 1/2 · A 1/2" in page.locator(".ss-meta").inner_text()
    assert page.locator(".ss-timeout").count() == 2
    assert page.locator("[data-ss-detail]").inner_text().startswith("Rally 12 · ")
    assert errors == []
    page.close()


def test_one_synthese_tab_and_the_former_timeout_link_opens_it(browser):
    page, errors = open_replay(browser, {"width": 1180, "height": 820})
    assert page.locator('[data-coach-tab="timeout"]').count() == 0
    assert page.locator('[data-coach-tab="set-summary"]').inner_text() == "Synthèse"
    page.evaluate("window.VolleyCoach.open('timeout')")
    page.wait_for_timeout(100)
    assert page.locator(".ss-view .coach-title").inner_text() == "Synthèse."
    assert page.locator("[data-summary-moment]").input_value() == "2:end"
    assert errors == []
    page.close()
