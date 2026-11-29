"""Coach View configurator (UI-COACH-CONFIG, phases 1 and 2): needs and importance, proposed views with « à venir »
ones, coverage warning, automatic and manual order, save on the device, configured tab bar with « PLUS », and the
way back to the default tab bar."""
import json

from helpers import APP_URI, ROOT

V1 = json.loads((ROOT / "tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json").read_text(encoding="utf-8"))
KEY = "volleyLive.coachView.v1"


def open_coach(browser, viewport, profile=None):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "([m, ev, key, profile]) => { localStorage.clear(); sessionStorage.clear();"
        " localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev));"
        " if (profile) localStorage.setItem(key, JSON.stringify(profile)); }",
        [V1["match"], V1["events"][:-6], KEY, profile],
    )
    page.reload()
    page.wait_for_timeout(200)
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(100)
    return page, errors


def tabs(page):
    return [b.get_attribute("data-coach-tab") for b in page.locator(".coach-nav > [data-coach-tab]").all()]


def test_configure_needs_views_order_and_save(browser):
    page, errors = open_coach(browser, {"width": 1180, "height": 820})
    assert tabs(page) == ["home", "overview", "live-court", "rotations", "players", "timeout", "set-summary"]
    page.locator("[data-config-open]").click()
    assert page.locator(".cc-title").inner_text() == "Configurer la vue coach."
    assert page.locator(".cc-steps button").all_inner_texts() == [
        "1 Besoins",
        "2 Priorités",
        "3 Vues",
        "4 Organisation",
        "5 Validation",
    ]
    # Step 1: tick needs, choose importance (Important by default once ticked).
    for need, importance in (
        ("compare-rotations", "ESSENTIAL"),
        ("serve-target", "ESSENTIAL"),
        ("momentum", None),
        ("last-events", "SECONDARY"),
    ):
        page.locator(f'[data-config-need="{need}"]').click()
        if importance:
            page.locator(f'[data-config-imp="{need}:{importance}"]').click()
    assert page.locator('[data-config-need="momentum"]').get_attribute("aria-checked") == "true"
    assert page.locator('[data-config-imp="momentum:IMPORTANT"]').get_attribute("aria-pressed") == "true"
    page.locator("[data-config-filter='noview']").click()
    assert page.locator('[data-config-need="analyse-setter"] .cc-noview').count() == 1
    # Step 3: proposals; views not built yet are listed « À venir » without a toggle.
    page.locator('.cc-steps [data-config-goto="3"]').click()
    assert page.locator(".cc-group").all_inner_texts()[0] == "FORTEMENT RECOMMANDÉES"
    reception = page.locator(".cc-view.future", has_text="Réception")
    assert reception.count() == 1 and reception.locator("[data-config-toggle]").count() == 0
    page.locator('[data-config-toggle="timeout"]').click()
    page.locator('[data-config-toggle="set-summary"]').click()
    page.locator('[data-config-toggle="insights"]').click()
    assert "« Identifier le joueur ciblé au service » n’est plus couvert" in page.locator(".cc-warning").inner_text()
    page.locator("[data-config-reset-views]").click()
    assert page.locator(".cc-warning").count() == 0
    # Step 4: order by priority, then a manual move and back to the priority order.
    page.locator('.cc-steps [data-config-goto="4"]').click()
    assert page.locator(".cc-order strong").all_inner_texts() == ["Équipe", "Temps mort", "Fin de set", "Alertes"]
    page.locator('[data-config-move="set-summary:start"]').click()
    assert page.locator(".cc-order strong").all_inner_texts() == ["Fin de set", "Équipe", "Temps mort", "Alertes"]
    assert page.locator(".cc-mode").inner_text().startswith("Ordre manuel")
    page.locator("[data-config-auto]").click()
    assert page.locator(".cc-order strong").all_inner_texts()[0] == "Équipe"
    # Step 5: summary, previews, save.
    page.locator('.cc-steps [data-config-goto="5"]').click()
    assert "4 cochés · 2 essentiels · 1 importants · 1 secondaires" in page.locator(".cc-summary").inner_text()
    # The active profile is a VolleyLive one (read only): the configuration is saved as a new profile.
    page.locator("[data-config-name]").fill("Mon match")
    page.locator('[data-config-save="new"]').click()
    assert tabs(page) == ["home", "rotations", "timeout", "set-summary", "insights"]
    store = page.evaluate("JSON.parse(localStorage.getItem('volleyLive.coachProfiles.v1'))")
    profile = store["profiles"][0]
    assert store["activeId"] == profile["id"] and profile["name"] == "Mon match"
    assert profile["revision"] == 1 and profile["config"]["needs"]["serve-target"] == "ESSENTIAL"
    assert "Profil : Mon match" in page.locator("[data-profile-menu]").inner_text()
    # The configuration survives a reload; « Revenir à la vue coach par défaut » restores today's tab bar.
    page.reload()
    page.wait_for_timeout(200)
    page.evaluate("window.VolleyCoach.open()")
    assert tabs(page) == ["home", "rotations", "timeout", "set-summary", "insights"]
    page.locator("[data-config-open]").click()
    page.locator('.cc-steps [data-config-goto="5"]').click()
    page.locator("[data-config-default]").click()
    assert tabs(page) == ["home", "overview", "live-court", "rotations", "players", "timeout", "set-summary"]
    assert errors == []
    page.close()


def test_plus_menu_keeps_the_active_tab_visible(browser):
    profile = {
        "schemaVersion": 1,
        "needs": {
            "follow-score": "ESSENTIAL",
            "compare-rotations": "ESSENTIAL",
            "compare-attackers": "IMPORTANT",
            "follow-player": "IMPORTANT",
            "compare-position": "IMPORTANT",
            "since-timeout": "SECONDARY",
            "direct-errors": "SECONDARY",
        },
        "excluded": [],
        "includedManual": [],
        "layoutMode": "AUTO_PRIORITY",
    }
    page, errors = open_coach(browser, {"width": 760, "height": 1024}, profile)
    visible = tabs(page)
    assert page.locator("[data-coach-more]").count() == 1
    page.locator("[data-coach-more]").click()
    menu = page.locator(".cc-more-menu [data-coach-tab]")
    hidden = [b.get_attribute("data-coach-tab") for b in menu.all()]
    assert hidden and not set(hidden) & set(visible)
    menu.first.click()
    page.wait_for_timeout(100)
    # The tab chosen in « PLUS » is now in the bar and selected.
    active = page.locator(".coach-nav > [data-coach-tab].active").get_attribute("data-coach-tab")
    assert active == hidden[0]
    assert page.locator(".cc-more-menu").count() == 0
    assert errors == []
    page.close()
