"""Match MVP (docs/specs/UI-COACH-MVP.md): the dialog after the last set, the three entry modes, the saved decision in
the match, « Passer » against « Pas de MVP », « Autre joueur », the MVP button of the capture, and the match left
untouched."""
from helpers import APP_URI
from capture_v1 import capture_v1

DOC = capture_v1()  # the reference match, won 3-0
IPAD = {"width": 1180, "height": 820}
PHONE = {"width": 390, "height": 844}


def open_finished(browser, viewport=IPAD, mode=None, mvp=None):
    match = dict(DOC["match"])
    if mode:
        match["entryMode"] = mode
    if mode == "PLAYER":
        match["focus"] = {"player": 9}
    if mvp:
        match["mvp"] = mvp
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        """d => { localStorage.clear(); sessionStorage.clear();
          localStorage.setItem('volleyCapture.match.v1', JSON.stringify(d.m));
          localStorage.setItem('volleyCapture.events.v1', JSON.stringify(d.e));
          localStorage.setItem('volleyCapture.chartData.v1', '[]');
          sessionStorage.setItem('volleyCapture.stage', 'capture'); }""",
        {"m": match, "e": DOC["events"]},
    )
    page.reload()
    page.wait_for_load_state("load")
    page.wait_for_timeout(150)
    return page, errors


def saved(page):
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1')).mvp || null")


def dialog_open(page):
    return page.evaluate("!!document.getElementById('mvpDialog') && document.getElementById('mvpDialog').open")


def stored_events(page):
    return page.evaluate("localStorage.getItem('volleyCapture.events.v1')")


def test_full_match_last_set_summary_leads_to_the_mvp_then_the_report(browser):
    page, errors = open_finished(browser)
    events_before = stored_events(page)
    page.evaluate("VolleyCoach.openSetSummary(3, 'capture')")
    page.locator("[data-summary-mvp]").click()
    assert dialog_open(page)
    assert page.locator("#mvpTitle").inner_text() == "MVP du match"
    groups = page.locator(".mvp-group").all_inner_texts()
    assert groups[:3] == ["MEILLEURS ATTAQUANTS", "MEILLEURS DÉFENSEURS", "MEILLEUR PASSEUR"]
    # Capture v1 keeps the rally-ending actions only: attackers ranked, the other groups say there is not enough data.
    assert page.locator('[data-mvp-group="ATTACKER"]').count() == 2
    assert page.locator(".mvp-empty").count() == 2
    confirm = page.locator("[data-mvp-confirm]")
    assert confirm.is_disabled()
    page.locator('[data-mvp-player="9"]').first.click()
    assert page.locator('[data-mvp-player="9"]').first.get_attribute("aria-checked") == "true"
    assert "n° 9" in page.locator(".mvp-sel").inner_text()
    confirm.click()
    assert not dialog_open(page)
    mvp = saved(page)
    assert mvp["type"] == "PLAYER" and mvp["number"] == 9 and mvp["source"] == "RECOMMENDED"
    assert mvp["group"] == "ATTACKER" and mvp["decidedAt"] == mvp["updatedAt"]
    assert page.evaluate("document.getElementById('matchReportDialog').open")
    assert stored_events(page) == events_before  # the score and the events are untouched
    assert errors == []


def test_back_keeps_the_summary_skip_saves_nothing_no_mvp_is_saved(browser):
    page, errors = open_finished(browser)
    page.evaluate("VolleyCoach.openSetSummary(3, 'capture')")
    page.locator("[data-summary-mvp]").click()
    page.locator("[data-mvp-back]").click()
    assert not dialog_open(page)
    assert page.locator("#coachScreen").is_visible()
    page.locator("[data-summary-mvp]").click()
    page.locator("[data-mvp-skip]").click()
    assert saved(page) is None  # « Passer » = undecided
    assert page.evaluate("document.getElementById('matchReportDialog').open")  # then the report, as before
    page.evaluate("document.getElementById('matchReportDialog').close()")
    page.locator("[data-summary-mvp]").click()
    page.locator('[data-mvp-alt="NONE"]').click()
    page.locator("[data-mvp-confirm]").click()
    assert saved(page)["type"] == "NONE"
    assert page.evaluate("document.getElementById('mvpBtn').textContent") == "MVP : aucun"
    assert errors == []


def test_other_player_picker_and_a_later_change_keeps_the_first_date(browser):
    first = {"type": "TEAM", "source": "TEAM", "group": None, "decidedAt": "2026-12-20T20:00:00Z",
             "updatedAt": "2026-12-20T20:00:00Z"}
    page, errors = open_finished(browser, mvp=first)
    assert page.locator("#mvpBtn").inner_text() == "MVP : toute l’équipe"
    page.locator("#mvpBtn").click()
    assert page.locator('[data-mvp-alt="TEAM"]').get_attribute("aria-checked") == "true"
    page.locator('[data-mvp-alt="OTHER"]').click()
    page.locator("#mvpPickQuery").fill("14")
    assert page.locator("[data-mvp-pick]").count() == 1
    page.locator('[data-mvp-pick="14"]').click()
    assert page.locator('[data-mvp-alt="OTHER"]').get_attribute("aria-checked") == "true"
    page.locator("[data-mvp-confirm]").click()
    mvp = saved(page)
    assert mvp["number"] == 14 and mvp["source"] == "OTHER_PLAYER" and mvp["group"] is None
    assert mvp["decidedAt"] == "2026-12-20T20:00:00Z" and mvp["updatedAt"] != mvp["decidedAt"]
    assert page.locator("#mvpBtn").inner_text().startswith("MVP : #14 ")
    assert errors == []


def test_score_match_on_a_phone_opens_once_without_ranking(browser):
    page, errors = open_finished(browser, viewport=PHONE, mode="SCORE")
    assert dialog_open(page)
    assert page.locator(".mvp-cols").count() == 0
    assert "Saisie SCORE" in page.locator(".mvp-context").inner_text()
    width = page.evaluate("document.getElementById('mvpDialog').scrollWidth")
    assert width <= PHONE["width"]
    for sel in ["[data-mvp-alt]", "[data-mvp-back]", "[data-mvp-skip]", "[data-mvp-confirm]"]:
        for box in [page.locator(sel).nth(i).bounding_box() for i in range(page.locator(sel).count())]:
            assert box["height"] >= 44
    page.locator("[data-mvp-skip]").click()
    page.reload()
    page.wait_for_load_state("load")
    page.wait_for_timeout(150)
    assert not dialog_open(page)  # once per match and session
    assert errors == []


def test_player_match_shows_the_followed_player_as_context(browser):
    page, errors = open_finished(browser, viewport=PHONE, mode="PLAYER")
    assert dialog_open(page)
    assert "seul le n° 9" in page.locator(".mvp-context").inner_text()
    assert page.locator('[data-mvp-group="FOCUS"]').count() == 1
    page.locator('[data-mvp-player="9"]').click()
    page.locator("[data-mvp-confirm]").click()
    assert saved(page)["number"] == 9 and saved(page)["group"] is None
    assert errors == []
