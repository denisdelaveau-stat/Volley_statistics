"""Coach View « Fin de set » (UI-COACH-SET-SUMMARY): automatic opening at the end of a set, navigation, colours,
scrubber, set switch, integrity footer and layout without horizontal scroll."""
import json

from helpers import APP_URI, ROOT

V1 = json.loads((ROOT / "tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json").read_text(encoding="utf-8"))
LAST = V1["events"][-1]  # point of A that ends set 2 at 21–25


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
    assert page.locator(".ss-view .coach-title").inner_text() == "Fin de set 2."
    # The live match wins over the replay held by the session.
    assert page.locator(".ss-banner").inner_text().split("\n")[:2] == ["Nous", "21"]
    assert page.locator(".ss-pill").inner_text() == "SET TERMINÉ"
    assert "SET PERDU" in page.locator(".ss-result").inner_text()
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
    # Completed sets only; the last one is shown.
    assert page.locator("[data-summary-set]").all_inner_texts() == ["SET 1", "SET 2"]
    assert page.locator("[data-summary-set].active").inner_text() == "SET 2"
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
    assert detail.inner_text().startswith("Rally 46 · 21–25")
    page.locator("[data-summary-scrub]").fill("0")
    assert detail.inner_text() == "Début du set · 0–0"
    page.locator("[data-summary-scrub]").fill("1")
    assert detail.inner_text().startswith("Rally 1 · ")
    # Switching set re-renders and resets the scrubber.
    page.locator('[data-summary-set="1"]').click()
    page.wait_for_timeout(100)
    assert page.locator(".ss-view .coach-title").inner_text() == "Fin de set 1."
    rallies = int(page.locator("[data-summary-scrub]").get_attribute("max"))
    assert page.locator("[data-summary-scrub]").input_value() == str(rallies)
    footer = page.locator(".ss-footer").inner_text()
    assert f"= {rallies} rallys" in footer and "cohérents ✓" in footer
    assert page.locator(".ss-warning").count() == 0
    # At most three leads, each one worded as a lead.
    leads = page.locator(".ss-leads li").all_inner_texts()
    assert 1 <= len(leads) <= 3 and all("Piste :" in lead for lead in leads)
    # From the Coach View, « Retour » goes back to the tab that opened the card.
    page.locator(".ss-top [data-summary-close]").click()
    assert page.locator('[data-coach-tab="overview"]').get_attribute("aria-selected") == "true"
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
