"""Coach View « Alertes » (UI-COACH-INSIGHTS, phases 1 and 2): active insights with their facts, the home card and
its attention, « since the timeout / the substitution » windows, history of the set, capture coverage note, link to
the view concerned, and the empty variant."""
import json

from helpers import APP_URI, ROOT

V1 = json.loads((ROOT / "tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json").read_text(encoding="utf-8"))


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
    timeouts = [{"set": 2, "team": "US", "afterRally": 30, "scoreA": 13, "scoreB": 17, "at": ""}]
    page, errors = open_coach(browser, V1["events"][:-12], timeouts)
    # Home card: the most severe active insight gives the attention and the status line.
    card = page.locator('[data-home-open="insights"]')
    assert page.locator(".ch-title").all_inner_texts()[-1] == "Alertes"  # last card of the home
    assert "att-warning" in card.get_attribute("class")
    assert card.locator(".ch-shot").get_attribute("src") == "images/coach-home/night/insights.jpg"
    assert card.locator(".ch-status").inner_text() == "1 alerte active"
    card.click()
    assert page.locator(".ci-title").inner_text() == "Alertes."
    assert "Set 2 · 15–19 · 34 rallys analysés" in page.locator(".ci-score").inner_text()
    # The fixture records no reception: the serve-target detector is announced as off.
    assert "Réceptions non saisies" in page.locator(".ci-coverage").inner_text()
    active = page.locator(".ci-cards").first.locator(".ci-card")
    assert active.count() == 1
    assert active.locator(".ci-badge").inner_text().endswith("À SURVEILLER")
    assert active.locator("h3").inner_text() == "Rotation P2 à surveiller"
    assert active.locator(".ci-evidence li").all_inner_texts() == ["side-out 29 % (2/7) en P2", "P2 : 2–7 rallys dans le set"]
    since = page.locator(".ci-since")
    assert since.nth(0).locator("h3").inner_text() == "Depuis le temps mort (13–17)"
    assert "2–2 sur 4 rallys" in since.nth(0).inner_text()
    assert since.nth(1).locator("h3").inner_text() == "Depuis l’entrée de #6 pour #11 (15–19)"
    assert "Pas encore de rally depuis" in since.nth(1).inner_text()
    history = page.locator(".ci-history li").all_inner_texts()
    assert len(history) == 3 and "A : 5 points d’affilée" in history[0]
    # « Ouvrir la vue » opens the rotations on the rotation concerned.
    active.locator("[data-insight-open]").click()
    page.wait_for_timeout(100)
    assert page.locator('.rotation-tabs [data-rotation="p2"]').get_attribute("class") == "active"
    assert errors == []
    page.close()


def test_alerts_without_match_and_while_a_run_is_on(browser):
    page, errors = open_coach(browser, None)
    page.evaluate("window.VolleyCoach.open('insights')")
    assert "Aucun match chargé" in page.locator("#coachContent").inner_text()
    page.close()
    # Set 2 up to 12–16, A on a run of 4: a critical alert, first in the list.
    page, errors = open_coach(browser, V1["events"][:-18])
    page.evaluate("window.VolleyCoach.open('insights')")
    first = page.locator(".ci-card").first
    assert first.locator(".ci-badge").inner_text().endswith("CRITIQUE")
    assert first.locator("h3").inner_text().startswith("A : ")
    assert page.locator(".ci-card").count() <= 3
    assert errors == []
    page.close()
