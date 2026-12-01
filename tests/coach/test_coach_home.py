"""Coach View visual home screen (UI-COACH-HOME): the Coach View opens on it, one card per page in a fixed order,
3 / 2 / 1 columns, attention states with a symbol and a text, previews equal to their page, one tap to open a page,
scroll position kept, replay and empty variants."""
import json

from helpers import APP_URI, ROOT

V1 = json.loads((ROOT / "tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json").read_text(encoding="utf-8"))
LIVE_EVENTS = V1["events"][:-6]  # set 2 still being played, set 1 is complete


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
        "Live court",
        "Équipe",
        "Joueurs",
        "Rallye Matrix",
        "Part & efficacité",
        "Synthèse",
    ]
    assert columns(page) == 4
    # UI-COACH-HOME-18 (REQ1, REQ2): no configurator, no profiles, no « Analyse »; a fixed tab bar.
    assert page.locator("[data-config-open], .ch-config, .ch-actions, .cp-select, .cc-more").count() == 0
    assert page.locator('[data-home-open="analysis"], [data-coach-tab="analysis"]').count() == 0
    assert page.locator(".coach-nav [data-coach-tab]").evaluate_all("b => b.map(x => x.dataset.coachTab)") == [
        "home",
        "overview",
        "live-court",
        "rotations",
        "players",
        "matrix",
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
    assert errors == []
    page.close()


def test_card_values_equal_the_page_one_tap_opens_it_and_the_scroll_is_kept(browser):
    page, errors = open_home(browser, {"width": 820, "height": 700})
    assert columns(page) == 2
    screen = page.locator("#coachScreen")
    screen.evaluate("s => { s.scrollTop = 300; }")
    page.evaluate("document.querySelector('[data-home-open=\"overview\"]').click()")
    page.wait_for_timeout(100)
    assert page.locator('[data-coach-tab="overview"]').get_attribute("aria-selected") == "true"
    page.locator('[data-coach-tab="home"]').click()
    page.wait_for_timeout(100)
    assert screen.evaluate("s => s.scrollTop") == 300
    # The « Synthèse » card opens it on the set in progress; « ‹ Retour » comes back home.
    page.locator('[data-home-open="set-summary"]').click()
    assert page.locator(".ss-view .coach-title").inner_text() == "Synthèse."
    assert page.locator("[data-summary-moment]").input_value() == "2:now"
    page.locator(".ss-top [data-summary-close]").click()
    assert page.locator(".ch-heading").count() == 1
    assert errors == []
    page.close()


def test_home_layout_on_a_replay_on_a_phone_and_without_match(browser):
    page, errors = open_home(browser, {"width": 390, "height": 844}, replay=True)
    assert columns(page) == 1
    titles = page.locator(".ch-title").all_inner_texts()
    assert "Synthèse" in titles and len(titles) == 8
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


def test_thumbnails_are_snapshots_of_their_page_in_the_current_theme(browser):
    # REQ3 (UI-COACH-HOME-08): each thumbnail is the snapshot of its page in the current theme, loaded (also offline:
    # every snapshot of every theme is listed in sw.js).
    worker = (ROOT / "sw.js").read_text(encoding="utf-8")
    page, errors = open_home(browser, {"width": 1180, "height": 820})
    for theme in ("night", "carbon", "light", "intense"):
        page.evaluate("t => { window.VolleyTheme.set(t); window.VolleyCoach.open(); }", theme)
        page.wait_for_timeout(300)
        shots = page.locator(".ch-card .ch-shot").evaluate_all(
            "s => s.map(i => [i.closest('[data-home-open]').dataset.homeOpen, i.getAttribute('src'),"
            " i.complete && i.naturalWidth])"
        )
        assert len(shots) == 8
        for page_id, src, width in shots:
            assert src == f"images/coach-home/{theme}/{page_id}.jpg"
            assert width == 560
            assert f"'{src}'" in worker
    assert errors == []
    page.close()


def test_attack_card_opens_on_the_first_opp(browser):
    # UI-COACH-HOME-05: the card opens on the first OPP even after another player was chosen in « Joueurs ».
    page, errors = open_home(browser, {"width": 1180, "height": 820})
    shown = page.evaluate("window.VolleyCoachParts.attackHomeModel().player.number")
    page.evaluate("window.VolleyCoach.open('players')")
    page.wait_for_timeout(100)
    page.locator('[data-coach-tab="home"]').click()
    page.wait_for_timeout(100)
    page.evaluate("document.querySelector('[data-home-open=\"attack\"]').click()")
    page.wait_for_timeout(150)
    assert page.locator(".at-name").inner_text().startswith(f"#{shown} ")
    assert errors == []
    page.close()
