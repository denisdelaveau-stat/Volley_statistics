"""Player sheet (PLAYER FOCUS) of UI-PLAYER-CARD, step 3: sections K1 / K2 / K3 from VolleyPlayer.tiers, the K3 fold,
the period selector and the figures of the player model (TO_DO/UI-PLAYER-CARD.md, 4.9 and 4.14)."""
from __future__ import annotations

import copy
import json
from pathlib import Path

from helpers import APP_URI

UI_LANGUAGE = "en"

ROOT = Path(__file__).resolve().parents[2]
V2_FIXTURE = json.loads((ROOT / "statistics/data/As_cannes_vs_Frejus_2026-11-15.fixture.v2.json").read_text(encoding="utf-8"))
V1_REFERENCE = json.loads((ROOT / "tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json").read_text(encoding="utf-8"))


def _open(browser, raw, viewport=None):
    page = browser.new_page(viewport=viewport or {"width": 1180, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        """raw => {
          localStorage.clear(); sessionStorage.clear();
          sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw));
          sessionStorage.setItem('volleyAnalysis.replay.source.v1', 'acceptance.json');
        }""",
        raw,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.locator('[data-coach-tab="live-court"]').click()
    return page, errors


def _fixture():
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    return fixture


def test_sections_follow_the_default_tiers_of_the_position(browser):
    page, errors = _open(browser, _fixture())
    for number in page.locator("[data-live-player]").evaluate_all("x => x.map(e => e.dataset.livePlayer)"):
        page.evaluate("window.VolleyCoach.open('live-court')")
        page.locator(f'[data-live-player="{number}"]').click()
        tiers = page.evaluate(
            "n => { const P = window.VolleyCoachParts; return window.VolleyPlayer.tiers(P.playerInfo(P.C.data.match, n).position); }",
            number,
        )
        # K1 first, always shown; K2 under it; K3 folded (UI-PLAYER-CARD-61, -98 to -100, -105, -120).
        titles = page.locator(".pc-tier .pc-tier-head h2").all_inner_texts()
        assert titles[0] == "Key indicators", (number, titles)
        k1 = page.locator(".pc-tier-k1 [data-metric]").evaluate_all("x => x.map(e => e.dataset.metric)")
        assert k1 == tiers["K1"], (number, k1, tiers)
        k2 = page.locator(".pc-tier-k2 [data-metric]").evaluate_all("x => x.map(e => e.dataset.metric)")
        assert k2 == tiers["K2"], (number, k2)
        assert page.locator(".pc-tier-k3 [data-metric]").count() == 0 or page.locator(".pc-tile-highlight").count() == 1
    assert errors == []
    page.close()


def test_k3_folds_unfolds_and_closes_for_another_player(browser):
    page, errors = _open(browser, _fixture())
    page.locator('[data-live-player="15"]').click()
    toggle = page.locator("[data-sheet-k3]")
    assert toggle.get_attribute("aria-expanded") == "false"
    assert toggle.inner_text().startswith("▼ Show detail (")
    assert toggle.evaluate("e => e.getBoundingClientRect().height") >= 44
    toggle.click()
    assert page.locator("[data-sheet-k3]").get_attribute("aria-expanded") == "true"
    assert page.locator(".pc-tile-k3").count() >= 1
    assert page.locator(".pc-tile-k3").first.evaluate("e => e.getBoundingClientRect().height") >= 44
    assert "Hide detail" in page.locator("[data-sheet-k3]").inner_text()
    # The fold is not stored: the next player opens folded (-100).
    page.locator("[data-focus-next]").click()
    assert page.locator("[data-sheet-k3]").get_attribute("aria-expanded") == "false"
    assert errors == []
    page.close()


def test_period_selector_changes_the_figures_and_the_header(browser):
    page, errors = _open(browser, V1_REFERENCE)
    page.locator("[data-live-player]").first.click()
    number = page.evaluate("window.VolleyCoachParts.C.player")
    scopes = {"set": None, "match": {"kind": "match"}, "last10": {"kind": "last10"}}
    current = page.evaluate("window.VolleyCoachParts.C.data.match.currentSet")
    scopes["set"] = {"kind": "set", "set": current}
    for key, scope in scopes.items():
        page.locator(f'[data-sheet-scope="{key}"]').click()
        assert page.locator(f'[data-sheet-scope="{key}"]').get_attribute("aria-pressed") == "true"
        assert page.locator('.sheet-period [aria-pressed="true"]').count() == 1
        model = page.evaluate(
            "([n, s]) => window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, n, s)", [number, scope]
        )
        mini = page.locator(".focus-player-mini b").all_inner_texts()
        assert mini[:2] == [str(model["points"]), str(model["errors"])], (key, mini, model["points"], model["errors"])
        assert page.locator(f'[data-sheet-scope="{key}"]').evaluate("e => e.getBoundingClientRect().height") >= 44
    assert page.locator('[data-sheet-scope="set"]').inner_text() == f"SET {current}"
    assert errors == []
    page.close()


def test_live_court_cards_and_the_sheet_show_the_same_model_figures(browser):
    """UI-PLAYER-CARD-04, -89: LIVE COURT and the sheet read the same model (set in progress)."""
    page, errors = _open(browser, _fixture())
    numbers = page.locator("[data-live-player]").evaluate_all("x => x.map(e => e.dataset.livePlayer)")
    for number in numbers:
        page.evaluate("window.VolleyCoach.open('live-court')")
        card = page.locator(f'[data-live-player="{number}"] .live-mini b').all_inner_texts()
        page.locator(f'[data-live-player="{number}"]').click()
        sheet = page.locator(".focus-player-mini b").all_inner_texts()
        assert card == sheet, (number, card, sheet)
    assert errors == []
    page.close()


def test_a_skill_not_offered_for_the_position_is_na_in_k3(browser):
    """UI-PLAYER-CARD-103: an indicator the position does not offer is not in K1 / K2; with actions of that skill it
    is in K3 (N/A in grey, or coloured when DOM-THRESHOLDS still evaluates it)."""
    raw = copy.deepcopy(V1_REFERENCE)
    # The libero #8 attacks once (attack has no rule for a libero: N/A) and the middle blocker #2 receives once
    # (evaluated with the setter benchmark, DOM-THRESHOLDS).
    for number, action in ((8, "attack"), (2, "reception")):
        extra = dict(raw["events"][0])
        extra.update({"id": f"extra-{number}", "player": number, "action": action, "result": "continue", "winningTeam": None})
        raw["events"].insert(0, extra)
    page, errors = _open(browser, raw)
    data = page.evaluate(
        """() => { const P = window.VolleyCoachParts, V = window.VolleyPlayer;
          return P.teamPlayers(P.C.data.match).map(p => { const s = V.stats(P.C.data, p.number, {kind: 'match'});
            return {number: p.number, extra: ['attackEfficiency', 'receptionQuality', 'defenceQuality', 'serveEffectiveness', 'blockImpact']
              .filter(id => !s.metrics[id].offered && (s.metrics[id].counts.n || s.metrics[id].blocks))
              .map(id => ({id, evaluated: s.metrics[id].evaluated}))}; }).filter(x => x.extra.length); }"""
    )
    found = {(p["number"], e["id"], e["evaluated"]) for p in data for e in p["extra"]}
    assert (8, "attackEfficiency", False) in found and (2, "receptionQuality", True) in found, found
    for player in data:
        page.evaluate("n => { const C = window.VolleyCoachParts.C; C.player = n; window.VolleyCoach.open('player-focus'); }", player["number"])
        page.locator('[data-sheet-scope="match"]').click()
        if page.locator("[data-sheet-k3]").get_attribute("aria-expanded") == "false":
            page.locator("[data-sheet-k3]").click()
        for extra in player["extra"]:
            row = page.locator(f'.pc-tier-k3 [data-metric="{extra["id"]}"]')
            assert row.count() == 1, (player, extra)
            if not extra["evaluated"]:
                assert row.locator(".pc-status").inner_text() == "N/A"
                assert "pc-tile-na" in row.get_attribute("class")
    assert errors == []
    page.close()


def _title(page):
    return page.locator(".focus-navigation strong").inner_text()


def test_every_entry_point_opens_the_right_player(browser):
    """UI-PLAYER-CARD-58, -59, -68, -70 to -75: each entry point opens the sheet of that player and never another one
    (a substitute included), ‹ › follow the list of origin, « ← Back » returns to the origin with its scroll."""
    page, errors = _open(browser, V1_REFERENCE, {"width": 1180, "height": 820})
    # « Joueurs », every player: the sheet opens on him, #6 (substitute of set 2) included.
    page.evaluate("window.VolleyCoach.open('players')")
    page.locator('[data-player-scope="all"]').click()
    rows = page.locator("tr[data-open-player]").evaluate_all("x => x.map(e => e.dataset.openPlayer)")
    assert "6" in rows
    for number in rows:
        page.locator(f'tr[data-open-player="{number}"]').click()
        assert _title(page).startswith("#" + number.zfill(2)), (number, _title(page))
        page.locator("[data-focus-court]").click()
    # ‹ › move through the rows in their order, and wrap around.
    page.locator(f'tr[data-open-player="{rows[0]}"]').click()
    page.locator("[data-focus-next]").click()
    assert _title(page).startswith("#" + rows[1].zfill(2))
    page.locator("[data-focus-prev]").click()
    page.locator("[data-focus-prev]").click()
    assert _title(page).startswith("#" + rows[-1].zfill(2))
    # Back restores the scroll of the origin.
    page.locator("[data-focus-court]").click()
    page.set_viewport_size({"width": 1180, "height": 420})
    last = page.locator("tr[data-open-player]").last
    last.scroll_into_view_if_needed()
    before = page.evaluate("document.getElementById('coachScreen').scrollTop")
    assert before > 0
    last.click()
    page.locator("[data-focus-court]").click()
    page.wait_for_timeout(150)
    assert page.evaluate("document.getElementById('coachScreen').scrollTop") == before
    page.set_viewport_size({"width": 1180, "height": 820})
    # « Vue coach »: a chip of the court opens that player (-74).
    page.evaluate("window.VolleyCoach.open('overview')")
    chip = page.locator(".coach-player-dot[data-open-player]").first
    number = chip.get_attribute("data-open-player")
    chip.click()
    assert _title(page).startswith("#" + number.zfill(2))
    page.locator("[data-focus-court]").click()
    assert page.locator(".coach-player-dot").count() == 6
    # Synthèse: a row of « Joueurs » opens that player (-73).
    page.evaluate("window.VolleyCoach.open('set-summary')")
    row = page.locator(".ss-players tr[data-open-player]").first
    number = row.get_attribute("data-open-player")
    row.press("Enter")
    assert _title(page).startswith("#" + number.zfill(2))
    page.locator("[data-focus-court]").click()
    assert page.locator(".ss-players").count() == 1
    assert errors == []
    page.close()
    # Alertes (match with alerts naming players): a named player is a link to his sheet (-75).
    page, errors = _open(browser, V2_FIXTURE)
    page.evaluate("window.VolleyCoach.open('insights')")
    links = page.locator(".ci-player")
    assert links.count() > 0
    assert links.first.evaluate("e => e.getBoundingClientRect().height") >= 44
    number = links.first.get_attribute("data-open-player")
    links.first.click()
    assert _title(page).startswith("#" + number.zfill(2))
    page.locator("[data-focus-court]").click()
    assert page.locator(".ci-card").count() > 0
    assert errors == []
    page.close()
