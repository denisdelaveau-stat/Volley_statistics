"""Coach View visual home screen (UI-COACH-HOME): the Coach View opens on it, one card per page in a fixed order,
3 / 2 / 1 columns, attention states with a symbol and a text, previews equal to their page, one tap to open a page,
scroll position kept, replay and empty variants."""
import json

from helpers import APP_URI, ROOT

V1 = json.loads((ROOT / "tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json").read_text(encoding="utf-8"))
LIVE_EVENTS = V1["events"][:-6]  # set 2 still being played: « Temps mort » is offered, set 1 is complete


def open_home(browser, viewport, events=LIVE_EVENTS, replay=False):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "([m, ev, replay]) => { localStorage.clear(); sessionStorage.clear();"
        " if (replay) sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(replay));"
        " else if (m) { localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev)); } }",
        [V1["match"] if events is not None else None, events, V1 if replay else None],
    )
    page.reload()
    page.wait_for_timeout(200)
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(150)
    return page, errors


def columns(page):
    return page.evaluate("getComputedStyle(document.querySelector('.ch-grid')).gridTemplateColumns.split(' ').length")


def test_home_opens_first_with_one_card_per_page_and_attention_states(browser):
    page, errors = open_home(browser, {"width": 1180, "height": 820})
    assert page.locator(".ch-heading").inner_text() == "Accueil."
    assert page.locator('[data-coach-tab="home"]').get_attribute("aria-selected") == "true"
    assert "SET 2 · SETS 1–0" in page.locator(".ch-score").inner_text()
    assert page.locator(".ch-title").all_inner_texts() == [
        "Vue coach",
        "Alertes",
        "LIVE COURT",
        "Équipe",
        "Joueurs",
        "Part & efficacité",
        "Temps mort",
        "Fin de set",
    ]
    assert columns(page) == 3
    # UI-COACH-HOME-18 (REQ1, REQ2): no configurator, no profiles, no « Analyse »; a fixed tab bar.
    assert page.locator("[data-config-open], .ch-config, .ch-actions, .cp-select, .cc-more").count() == 0
    assert page.locator('[data-home-open="analysis"], [data-coach-tab="analysis"]').count() == 0
    assert page.locator(".coach-nav [data-coach-tab]").evaluate_all("b => b.map(x => x.dataset.coachTab)") == [
        "home",
        "overview",
        "live-court",
        "rotations",
        "players",
        "timeout",
        "set-summary",
    ]
    for view in ("analysis", "config", "profiles"):
        page.evaluate("v => window.VolleyCoach.open(v)", view)
        page.wait_for_timeout(80)
        assert page.locator(".ch-heading").inner_text() == "Accueil."
    # Attention: a weak rotation is a warning (border, ⚠ and a text); the partial capture makes « Part & efficacité »
    # unavailable-looking, never colour alone.
    team = page.locator('[data-home-open="rotations"]')
    assert "att-warning" in team.get_attribute("class")
    assert team.locator(".ch-mark").inner_text() == "⚠"
    assert "à surveiller" in team.locator(".ch-status").inner_text()
    assert team.get_attribute("aria-label").startswith("Ouvrir Équipe. ")
    assert page.locator('[data-home-open="attack"] .ch-status').inner_text() == "Saisie partielle"
    # No timeout recorded: the card says so instead of 0/2.
    assert "TM : non saisis" in page.locator('[data-home-open="timeout"]').inner_text()
    assert errors == []
    page.close()


def test_card_values_equal_the_page_one_tap_opens_it_and_the_scroll_is_kept(browser):
    page, errors = open_home(browser, {"width": 820, "height": 700})
    assert columns(page) == 2
    so = page.locator('[data-home-open="overview"] .ch-tile').first.locator("b").inner_text()
    screen = page.locator("#coachScreen")
    screen.evaluate("s => { s.scrollTop = 300; }")
    page.evaluate("document.querySelector('[data-home-open=\"overview\"]').click()")
    page.wait_for_timeout(100)
    assert page.locator('[data-coach-tab="overview"]').get_attribute("aria-selected") == "true"
    overview_so = page.locator("#coachContent .coach-kpi").first.locator(".value").inner_text()
    assert so.replace(" ", "") == overview_so.replace(" ", "")
    page.locator('[data-coach-tab="home"]').click()
    page.wait_for_timeout(100)
    assert screen.evaluate("s => s.scrollTop") == 300
    # The « Temps mort » card opens the timeout card; « ‹ Retour » comes back home.
    page.locator('[data-home-open="timeout"]').click()
    assert page.locator(".ss-view .coach-title").inner_text() == "Temps mort."
    page.locator(".ss-top [data-summary-close]").click()
    assert page.locator(".ch-heading").count() == 1
    assert errors == []
    page.close()


def test_home_layout_on_a_replay_on_a_phone_and_without_match(browser):
    page, errors = open_home(browser, {"width": 390, "height": 844}, replay=True)
    assert columns(page) == 1
    titles = page.locator(".ch-title").all_inner_texts()
    assert "Temps mort" not in titles and "Fin de set" in titles
    size = page.evaluate("() => { const s = document.getElementById('coachScreen'); return [s.scrollWidth, s.clientWidth]; }")
    assert size[0] <= size[1]
    assert errors == []
    page.close()
    page, errors = open_home(browser, {"width": 1180, "height": 820}, events=None)
    assert "Aucun match chargé" in page.locator("#coachContent").inner_text()
    assert page.locator(".ch-card").count() == 4
    assert page.locator(".ch-card .ch-none").first.inner_text() == "Pas assez de données"
    assert errors == []
    page.close()


def test_saved_configuration_profiles_and_analysis_history_are_ignored_then_deleted(browser):
    # UI-COACH-HOME-18 (REQ1 criterion 3): a user who had saved a configuration gets the default Coach View, no error.
    page = browser.new_page(viewport={"width": 1180, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "([m, ev]) => { localStorage.clear(); sessionStorage.clear();"
        " localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev));"
        " localStorage.setItem('volleyLive.coachView.v1', JSON.stringify({schemaVersion: 1, needs: {x: 'ESSENTIAL'}}));"
        " localStorage.setItem('volleyLive.coachProfiles.v1', '{broken');"
        " localStorage.setItem('volleyLive.coachInsightsLog.v1', JSON.stringify({matches: []}));"
        " sessionStorage.setItem('volleyLive.coachSession.v1', JSON.stringify({started: true})); }",
        [V1["match"], LIVE_EVENTS],
    )
    page.reload()
    page.wait_for_timeout(200)
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(150)
    left = page.evaluate(
        "['volleyLive.coachView.v1', 'volleyLive.coachProfiles.v1', 'volleyLive.coachInsightsLog.v1']"
        ".map(k => localStorage.getItem(k)).concat(sessionStorage.getItem('volleyLive.coachSession.v1'))"
    )
    assert left == [None, None, None, None]
    assert page.locator(".coach-nav [data-coach-tab]").count() == 7
    assert page.locator(".ch-card").count() == 8
    assert errors == []


def test_previews_show_the_page_in_small_with_the_page_values(browser):
    # REQ3 (UI-COACH-HOME-08): each preview shows the signature of its page with the same values.
    page, errors = open_home(browser, {"width": 1180, "height": 820})
    court = page.locator('[data-home-open="live-court"] .ch-lp b').all_inner_texts()
    alerts = page.locator('[data-home-open="insights"]').inner_text()
    ranking = page.locator('[data-home-open="players"] .ch-player .name').all_inner_texts()
    tiles = page.locator('[data-home-open="overview"] .ch-tile').count()
    assert tiles == 6
    assert "HISTORIQUE DU SET" in alerts.upper() and "side-out 29 % (2/7) en P2" in alerts
    assert page.locator('[data-home-open="rotations"] .ch-rtab').count() == 6
    assert page.locator('[data-home-open="timeout"] .ch-band').count() >= 1
    page.evaluate("document.querySelector('[data-home-open=\"live-court\"]').click()")
    page.wait_for_timeout(100)
    assert page.locator(".live-player-card .live-number").all_inner_texts() == court
    page.evaluate("window.VolleyCoach.open('players')")
    page.wait_for_timeout(100)
    names = page.locator(".players-table tbody .player-name").all_inner_texts()
    assert [x.split(" #")[0].strip() for x in names][:5] == ranking
    assert errors == []
    page.close()


def test_attack_card_opens_on_the_player_it_shows(browser):
    # The card shows the first OPP; it opens on that player even after another one was chosen in « Joueurs ».
    page, errors = open_home(browser, {"width": 1180, "height": 820})
    shown = page.locator('[data-home-open="attack"] .ch-at-id b').inner_text()
    page.evaluate("window.VolleyCoach.open('players')")
    page.wait_for_timeout(100)
    page.locator('[data-coach-tab="home"]').click()
    page.wait_for_timeout(100)
    page.evaluate("document.querySelector('[data-home-open=\"attack\"]').click()")
    page.wait_for_timeout(150)
    assert shown.split(" ")[0] in page.locator("#coachContent").inner_text().split("\n")[0:40].__str__()
    assert errors == []
    page.close()
