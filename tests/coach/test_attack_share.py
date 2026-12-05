"""Coach View « Part & efficacité » (UI-COACH-OPP): opened from « Joueurs » for an attacker, values from the events,
Set / Match period, rotation rows and details, chart with its rotation band, and no horizontal scroll on the iPad."""
import json

from helpers import APP_URI, ROOT

V1 = json.loads((ROOT / "tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json").read_text(encoding="utf-8"))


def open_attack(browser, viewport):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "([m, ev]) => { localStorage.clear(); sessionStorage.clear();"
        " localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev)); }",
        [V1["match"], V1["events"]],
    )
    page.reload()
    page.wait_for_timeout(200)
    # The « Joueurs » summary that opened this page is retired (UI-PLAYER-CARD-82); the page itself goes with step 5.
    page.evaluate(
        "() => { const C = window.VolleyCoachParts.C; C.player = 11; C.attackPosition = null; C.attackPlayer = null;"
        " window.VolleyCoach.open('attack'); }"
    )
    page.wait_for_timeout(100)
    return page, errors


def test_attack_share_view_values_period_rotations_and_chart(browser):
    page, errors = open_attack(browser, {"width": 1180, "height": 820})
    assert page.locator(".coach-title").inner_text() == "Part & efficacité."
    assert page.locator('[data-coach-tab="players"]').get_attribute("aria-selected") == "true"
    assert page.locator('[data-attack-pos="opp"]').get_attribute("aria-pressed") == "true"
    assert page.locator('[data-attack-pos="setter"]').is_disabled()
    assert page.locator(".at-name").inner_text().startswith("#11 TRISTAN")
    # Set 2 (current set): 8 of the 16 team attacks while #11 was on court; 4 points, 4 errors.
    cards = page.locator(".at-kpi")
    assert [cards.nth(i).locator("h3").inner_text() for i in range(3)] == ["PART", "EFFICACITÉ", "% POINTS"]
    assert cards.nth(0).locator(".at-value").inner_text() == "50 %"
    assert "8 / 16 attaques de l’équipe" in cards.nth(0).inner_text()
    assert cards.nth(1).locator(".at-value").inner_text() == "0 %"
    assert "4 points · 4 fautes · 0 bloqués sur 8 tentatives" in cards.nth(1).inner_text()
    assert cards.nth(2).locator(".at-value").inner_text() == "50 %"
    # Each card: the recent value (efficiency over the player's last attempts, 8 in set 2), its trend arrow when the
    # window is full enough, and a reference.
    assert "sur 8 dern. tentatives" in cards.nth(1).locator(".at-recent-line").inner_text()
    assert cards.nth(1).locator(".at-trend").count() == 1
    assert cards.nth(1).locator(".at-reference").inner_text().startswith("Autres att. ")
    # Score line in the identity card: set 2 is over, the sets read 1–1 (as on the end-of-set card).
    assert "Sets 1–1" in page.locator(".at-score").inner_text()
    assert [r.inner_text().split("	")[0] for r in page.locator(".at-split tbody th").all()] == [
        "Après réception",
        "Transition",
    ]
    # The fixture records only decisive attacks: the page says so (UI-COACH-OPP-28).
    assert "Saisie partielle : 0 attaques « en jeu » sur " in page.locator(".at-coverage").inner_text()
    # Formulas behind « ⓘ », closed by default; no separate recent block or observation any more.
    assert page.locator(".at-info").get_attribute("open") is None
    assert page.locator(".at-recent, .at-observation").count() == 0
    # Match period: every set.
    page.locator('[data-attack-period="match"]').click()
    assert page.locator(".at-split").count() == 2  # « Par set » with the Match period
    assert page.locator(".at-rot.small").count() >= 1
    kpis = page.locator(".at-kpis").inner_text()
    assert "52 %" in kpis and "16 / 31" in kpis and "+25 %" in kpis
    # Rotation rows P1 to P6 in order, with their numbers next to the bars, one live row, details on tap.
    rows = page.locator(".at-rot")
    assert [rows.nth(i).locator(".at-rot-name").inner_text() for i in range(6)] == ["P1", "P2", "P3", "P4", "P5", "P6"]
    assert rows.nth(0).locator(".at-rot-value.share").inner_text() == "75 %"
    assert rows.nth(0).locator(".at-rot-value.eff").inner_text() == "+33 %"
    assert page.locator(".at-rot.live").count() == 1
    page.locator('[data-attack-rot="1"]').click()
    assert "6 tentatives sur 8 attaques de l’équipe" in page.locator(".at-rot-detail").inner_text()
    # Chart: one plot, two series, the end is the overall value; the scrubber snaps to a rally.
    assert page.locator(".at-chart").count() == 1
    # Rolling lines, faded while their window is not full, then plain.
    assert page.locator(".at-line.share.partial").count() == 1 and page.locator(".at-line.share:not(.cum):not(.partial)").count() == 1
    assert page.locator(".at-line.eff.partial").count() == 1 and page.locator(".at-line.eff:not(.cum):not(.partial)").count() == 1
    # The chart shows rolling values; the cumulative ones are in its header and in grey lines.
    assert "Cumul : part 52 % · efficacité +25 % · rally 93" in page.locator(".at-end").inner_text()
    assert page.locator(".at-line.cum").count() == 2
    page.locator("[data-attack-scrub]").fill("1")
    assert page.locator("[data-at-point]").inner_text().startswith("Rally 1 · set 1 · ")
    assert page.locator(".at-span").count() > 1
    assert len(page.locator(".at-tokens li").all()) == 5
    # Back to « Joueurs ».
    page.locator("[data-attack-back]").click()
    assert page.locator(".coach-title").inner_text().startswith("Performance joueurs")
    assert errors == []
    page.close()


def test_attack_share_view_has_no_horizontal_scroll_on_ipad(browser):
    for width, height in ((820, 1180), (1180, 820), (390, 844)):
        page, errors = open_attack(browser, {"width": width, "height": height})
        size = page.evaluate(
            "() => { const s = document.getElementById('coachScreen'); return [s.scrollWidth, s.clientWidth]; }"
        )
        assert size[0] <= size[1], (width, size)
        assert errors == []
        page.close()
