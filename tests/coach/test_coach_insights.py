"""Coach View « Alertes » (UI-COACH-INSIGHTS, phases 1 and 2): active insights with their facts, the home card and
its attention, « since the timeout / the substitution » windows, history of the set, capture coverage note, link to
the view concerned, and the empty variant."""
import json

from helpers import APP_URI, ROOT
from capture_v1 import capture_v1

V1 = capture_v1()


def open_coach(browser, events, timeouts=None):
    page = browser.new_page(viewport={"width": 1180, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "([m, ev, to]) => { localStorage.clear(); sessionStorage.clear();"
        " if (m) { localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev)); }"
        " if (to) localStorage.setItem('volleyCapture.timeouts.v1', JSON.stringify({ matchId: m.id, timeouts: to })); }",
        [V1["match"] if events is not None else None, events, timeouts],
    )
    page.reload()
    page.wait_for_timeout(200)
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(150)
    return page, errors


def test_alerts_page_home_card_since_windows_and_history(browser):
    # Reference match, set 3 at 24–21: the weak rotation P5 is the one active alert; our timeout was taken at 22–16.
    timeouts = [{"set": 3, "team": "US", "afterRally": 38, "scoreA": 22, "scoreB": 16, "at": ""}]
    page, errors = open_coach(browser, V1["events"][:125], timeouts)
    # Home card: the most severe active insight gives the attention and the status line.
    card = page.locator('[data-home-open="insights"]')
    assert page.locator(".ch-title").all_inner_texts()[-1] == "Alertes"  # last card of the home
    assert "att-warning" in card.get_attribute("class")
    assert card.locator(".ch-shot").get_attribute("src") == "images/coach-home/night/insights.jpg"
    assert card.locator(".ch-status").inner_text() == "1 alerte active"
    card.click()
    assert page.locator(".coach-title").inner_text() == "Alertes."
    assert "Set 3 · 24–21 · 45 rallys analysés" in page.locator(".ci-score").inner_text()
    # The reference match records receptions (the faults of ours): the serve-target detector is on, no coverage note.
    assert page.locator(".ci-coverage").count() == 0
    active = page.locator(".ci-cards").first.locator(".ci-card")
    assert active.count() == 1
    assert active.locator(".ci-badge").inner_text().endswith("À SURVEILLER")
    assert active.locator("h3").inner_text() == "Rotation P5 à surveiller"
    assert active.locator(".ci-evidence li").all_inner_texts() == ["side-out 29 % (2/7) en P5", "P5 : 2–7 rallys dans le set", "observé avec 0 % de bonnes réceptions (équipe 0 %)"]
    since = page.locator(".ci-since")
    assert since.nth(0).locator("h3").inner_text() == "Depuis le temps mort (22–16)"
    assert "2–5 sur 7 rallys" in since.nth(0).inner_text()
    assert since.nth(1).locator("h3").inner_text() == "Depuis l’entrée de #8 pour #12 (20–15)"
    assert "4–6 sur 10 rallys" in since.nth(1).inner_text()
    history = page.locator(".ci-history li").all_inner_texts()
    assert len(history) == 2 and "AWAY : 4 points d’affilée" in history[0]
    # « Ouvrir la vue » opens the rotations on the rotation concerned.
    active.locator("[data-insight-open]").click()
    page.wait_for_timeout(100)
    assert page.locator('.rotation-tabs [data-rotation="p5"]').get_attribute("class") == "active"
    assert errors == []
    page.close()
    # A match whose receptions are not recorded (a reception fault becomes a point of A): the detector is announced as off.
    no_reception = [
        dict(e, action="adverse", player="A", result="point", pointOrigin="earned") if e["action"] == "reception" else e
        for e in V1["events"][:125]
    ]
    page, errors = open_coach(browser, no_reception)
    page.evaluate("window.VolleyCoach.open('insights')")
    assert "Réceptions non saisies" in page.locator(".ci-coverage").inner_text()
    assert errors == []
    page.close()


def test_alerts_without_match_and_while_a_run_is_on(browser):
    page, errors = open_coach(browser, None)
    page.evaluate("window.VolleyCoach.open('insights')")
    assert "Aucun match chargé" in page.locator("#coachContent").inner_text()
    page.close()
    # Set 3 up to 22–20, A on a run of 4 points: a critical alert, first in the list.
    page, errors = open_coach(browser, V1["events"][:122])
    page.evaluate("window.VolleyCoach.open('insights')")
    first = page.locator(".ci-card").first
    assert first.locator(".ci-badge").inner_text().endswith("CRITIQUE")
    assert first.locator("h3").inner_text().startswith("AWAY : ")
    assert page.locator(".ci-card").count() <= 3
    assert errors == []
    page.close()


def test_alert_popup_on_every_page_close_and_open(browser):
    # A on a run of 4 points: the pop-up shows the critical alert on every page but « Alertes ».
    page, errors = open_coach(browser, V1["events"][:122])
    popup = page.locator("#coachAlert")
    for view in ["home", "overview", "live-court", "rotations", "roster", "ranking", "set-summary"]:
        page.evaluate("v => window.VolleyCoach.open(v)", view)
        assert popup.is_visible(), view
        assert popup.locator(".ci-badge").inner_text().endswith("CRITIQUE")
        assert popup.locator("strong").inner_text().startswith("AWAY : ")
    # Closed: it stays away on the following pages.
    popup.locator("[data-alert-close]").click()
    assert popup.is_hidden()
    page.evaluate("window.VolleyCoach.open('overview')")
    assert popup.is_hidden()
    assert errors == []
    page.close()
    # « Voir les alertes » opens the page, without pop-up there nor afterwards.
    page, errors = open_coach(browser, V1["events"][:122])
    popup = page.locator("#coachAlert")
    popup.locator("[data-alert-open]").click()
    assert page.locator(".coach-title").inner_text() == "Alertes."
    assert popup.is_hidden()
    page.locator('[data-coach-tab="overview"]').click()
    assert popup.is_hidden()
    assert errors == []
    page.close()


def test_alert_popup_follows_the_live_capture(browser):
    # No alert at the start of the match; the run captured meanwhile brings the pop-up without changing page.
    page, errors = open_coach(browser, V1["events"][:3])
    page.evaluate("window.VolleyCoach.open('live-court')")
    popup = page.locator("#coachAlert")
    assert popup.is_hidden()
    page.evaluate(
        "ev => { localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev));"
        " document.dispatchEvent(new Event('volleylive:data-changed')); }",
        V1["events"][:122],
    )
    popup.wait_for(state="visible")
    assert errors == []
    page.close()
