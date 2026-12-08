"""Réglages « Indicateurs de la fiche joueur » (docs/specs/UI-PLAYER-CARD.md 4.14, step 6): one tab per position, a
K1 / K2 / K3 choice per indicator, the locked main indicator, the K1 limits, the resets, the preview, saving only the
differences, and the player sheet that follows the setting."""
import json
from pathlib import Path

from helpers import APP_URI

KEY = "volleyLive.playerTiers.v1"
ROOT = Path(__file__).resolve().parents[2]
V2_FIXTURE = json.loads((ROOT / "statistics/data/match_record_reference.json").read_text(encoding="utf-8"))


def open_settings(browser, stored=None, viewport=None):
    page = browser.new_page(viewport=viewport or {"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "([key, stored]) => { localStorage.clear(); sessionStorage.clear(); if (stored !== null) localStorage.setItem(key, stored); }",
        [KEY, stored],
    )
    page.reload()
    page.wait_for_timeout(150)
    page.locator("#homeSettings").click()
    return page, errors


def stored(page):
    return page.evaluate(f"localStorage.getItem('{KEY}')")


def test_card_tabs_choices_locked_indicator_and_preview(browser):
    page, errors = open_settings(browser)
    card = page.locator(".su-tiers")
    assert card.locator(".field-label").inner_text() == "Indicateurs de la fiche joueur"
    assert card.locator("[data-tiers-position]").all_inner_texts() == ["R4", "Pointu", "Central", "Passeur", "Libero"]
    # R4 (OH): 7 indicators (« RÉGULARITÉ » retired on 2026-12-06), each in exactly one tier; the main indicator is
    # locked in K1 (-109).
    assert card.locator(".su-tier-row").count() == 7
    assert card.locator('.su-tier-btn[aria-pressed="true"]').count() == 7
    assert "RÉGULARITÉ" not in card.inner_text()
    locked = card.locator('[data-tier-metric="attackEfficiency"]')
    assert "Indicateur principal du poste" in card.locator(".su-tier-row").first.inner_text()
    assert locked.evaluate_all("x => x.map(b => b.disabled)") == [False, True, True]
    for h in card.locator(".su-tier-btn").evaluate_all("x => x.map(b => b.getBoundingClientRect().height)"):
        assert h >= 44
    # Preview line of the three tiers (-119); the resets are disabled on the default table (-111).
    assert card.locator(".su-tier-preview").inner_text().startswith("K1 : ATTAQUE, RÉCEPTION, DÉFENSE · K2 : ")
    assert card.locator("[data-tiers-reset]").is_disabled() and card.locator("[data-tiers-reset-all]").is_disabled()
    # No horizontal scroll on the iPhone (iPhone 13).
    width = page.evaluate("[document.documentElement.scrollWidth, innerWidth]")
    assert width[0] <= width[1]
    assert errors == []
    page.close()


def test_moves_refusals_resets_and_save_only_the_differences(browser):
    page, errors = open_settings(browser)
    card = page.locator(".su-tiers")
    card.locator('[data-tier-metric="serveEffectiveness"][data-tier-value="K1"]').click()
    assert card.locator('[data-tier-metric="serveEffectiveness"][data-tier-value="K1"]').get_attribute("aria-pressed") == "true"
    assert "SERVICE" in card.locator(".su-tier-preview").inner_text().split(" · ")[0]
    assert not card.locator("[data-tiers-reset]").is_disabled()
    # A fifth indicator in K1 is refused with the message, the previous choice kept (-110).
    card.locator('[data-tier-metric="blockImpact"][data-tier-value="K1"]').click()
    assert card.locator(".su-tier-msg").inner_text() == "K1 contient 2 à 4 indicateurs."
    assert card.locator('[data-tier-metric="blockImpact"][data-tier-value="K2"]').get_attribute("aria-pressed") == "true"
    # Central (MB): K1 cannot fall under 2.
    card.locator('[data-tiers-position="MB"]').click()
    card.locator('[data-tier-metric="blockImpact"][data-tier-value="K3"]').click()
    assert card.locator(".su-tier-msg").inner_text() == "K1 contient 2 à 4 indicateurs."
    card.locator('[data-tier-metric="defenceQuality"][data-tier-value="K2"]').click()
    # « ← ACCUEIL » leaves without saving (-112).
    page.locator("#settingsBack").click()
    assert stored(page) is None
    # Again, then « ENREGISTRER »: only the differences are stored (-114).
    page.locator("#homeSettings").click()
    card.locator('[data-tier-metric="serveEffectiveness"][data-tier-value="K1"]').click()
    card.locator('[data-tiers-position="MB"]').click()
    card.locator('[data-tier-metric="defenceQuality"][data-tier-value="K2"]').click()
    page.locator("#settingsSave").click()
    assert page.locator("#settingsMsg").inner_text() == "Réglages enregistrés."
    assert json.loads(stored(page)) == {"version": 1, "tiers": {"OH": {"serveEffectiveness": "K1"}, "MB": {"defenceQuality": "K2"}}}
    # « Rétablir la sélection par défaut » for one position, « Tout rétablir » for all; saved, the key is removed.
    card.locator("[data-tiers-reset]").click()
    assert json.loads(stored(page))["tiers"].get("MB") == {"defenceQuality": "K2"}  # not saved yet
    page.locator("#settingsSave").click()
    assert json.loads(stored(page)) == {"version": 1, "tiers": {"OH": {"serveEffectiveness": "K1"}}}
    card.locator("[data-tiers-reset-all]").click()
    page.locator("#settingsSave").click()
    assert stored(page) is None
    assert errors == []
    page.close()


def test_the_player_sheet_follows_the_setting(browser):
    """UI-PLAYER-CARD-107, -116, -120: the sheet reads the tiers of Réglages; the same setting applies to every player
    of the position."""
    setting = json.dumps({"version": 1, "tiers": {"OH": {"serveEffectiveness": "K1", "defensiveInvolvement": "K2"}}})
    page, errors = open_settings(browser, setting, {"width": 1180, "height": 820})
    page.evaluate(
        "raw => { sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw));"
        " sessionStorage.setItem('volleyAnalysis.replay.source.v1', 'tiers.json'); }",
        V2_FIXTURE,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open('live-court')")
    page.locator('[data-live-player="6"]').click()  # an OH (#06, on court at the end of set 3)
    k1 = page.locator(".pc-tier-k1 [data-metric]").evaluate_all("x => x.map(e => e.dataset.metric)")
    assert k1 == ["attackEfficiency", "receptionQuality", "defenceQuality", "serveEffectiveness"]
    k2 = page.locator(".pc-tier-k2 [data-metric]").evaluate_all("x => x.map(e => e.dataset.metric)")
    assert k2 == ["blockImpact", "attackInvolvement", "defensiveInvolvement"]
    # The sheet has no setting control (-113).
    assert page.locator(".player-focus-view [data-tier-metric], .player-focus-view [data-tiers-position]").count() == 0
    assert errors == []
    page.close()


def test_a_broken_setting_is_ignored(browser):
    """UI-PLAYER-CARD-115: unreadable JSON or a setting that breaks the rules gives the default table, never an error."""
    for broken in ("{broken", json.dumps({"version": 1, "tiers": {"OH": {"attackEfficiency": "K3"}}})):
        page, errors = open_settings(browser, broken)
        assert page.locator(".su-tiers [data-tiers-reset-all]").is_disabled()
        assert page.locator('[data-tier-metric="attackEfficiency"][data-tier-value="K1"]').get_attribute("aria-pressed") == "true"
        assert errors == []
        page.close()
