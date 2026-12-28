"""SPECTATOR VIEW Ranking acceptance retained after Advanced Statistics removal."""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageChops, ImageStat

from helpers import APP_URI
from spectator_support import archive_v2, open_spectator, ranking_fixture
from visual import check_baseline, visual_baselines_or_skip

ROOT = Path(__file__).resolve().parents[2]


def test_archive_tabs_are_renamed_and_ranking_is_available(browser):
    page, errors = open_spectator(browser, ranking_fixture())
    labels = page.locator(".spectator-nav [data-tab]").all_inner_texts()
    assert labels == ["SCORES", "TIMELINE", "GRAPH", "CLASSEMENT", "SUIVRE"]  # French names (user request 2026-12-28)
    assert page.locator('[data-tab="live-timeline"]').get_attribute("aria-selected") == "true"
    page.locator('[data-tab="ranking"]').click()
    assert page.locator('[data-panel="ranking"]').is_visible()
    # Every word of the tab is French in French (UI-SPECTATOR-RANKING-11); the tab keeps its name.
    assert page.locator("#rankingTitle").inner_text() == "Classement de l’équipe"
    assert page.locator("#rankingView").count() == 0, "one public view: no Erreurs, no Bilan"
    assert page.locator("#rankingCategory option").all_inner_texts() == ["Toutes", "Attaque", "Bloc", "Défense", "Réception", "Service"]
    assert page.locator(".ranking-card").count() == 5
    assert page.locator(".ranking-card h3").all_inner_texts() == ["Attaque", "Bloc", "Défense", "Réception", "Service"]
    assert page.locator("#rankingModeTitle").inner_text() == "Points marqués"
    assert "JSON" not in page.locator('[data-panel="ranking"]').inner_text()
    assert not errors
    page.close()


def test_ranking_in_english_keeps_the_product_terms(browser):
    page, errors = open_spectator(browser, ranking_fixture())
    page.evaluate("localStorage.setItem('volleyLive.language.v1', JSON.stringify('en'))")
    page.reload()
    page.locator('[data-tab="ranking"]').click()
    assert page.locator('[data-tab="ranking"]').inner_text() == "RANKING"
    assert page.locator("#rankingTitle").inner_text() == "Roster Ranking"
    assert page.locator("#rankingView").count() == 0
    assert page.locator("#rankingCategory option").all_inner_texts() == ["All", "Attack", "Block", "Defence", "Reception", "Service"]
    assert page.locator(".ranking-card h3").first.inner_text() == "Attack"
    assert page.locator("#rankingModeTitle").inner_text() == "Highlight"
    assert not errors
    page.close()


def test_ranking_filters_and_values_are_derived_from_official_json(browser):
    page, errors = open_spectator(browser, ranking_fixture())
    page.locator('[data-tab="ranking"]').click()
    page.locator("#rankingCategory").select_option("attack")

    rows = page.locator(".ranking-row")
    assert rows.count() == 2
    assert rows.nth(0).locator(".ranking-player b").inner_text() == "Alex"
    assert rows.nth(0).locator(".ranking-value b").inner_text() == "2"
    assert rows.nth(1).locator(".ranking-player b").inner_text() == "Blair"
    assert rows.nth(1).locator(".ranking-value b").inner_text() == "1"
    assert "Opponent" not in page.locator("#rankingCards").inner_text()

    # UI-SPECTATOR-RANKING-12: nothing shows the errors of a player (no « err », no « erreur », no balance)
    text = page.locator("#rankingCards").inner_text().lower()
    assert "err" not in text and "bilan" not in text and "lowlight" not in text
    assert "1 pt" in text or "2 pts" in text

    page.locator("#rankingCategory").select_option("service")
    assert page.locator(".ranking-row").count() == 1
    assert page.locator(".ranking-player b").inner_text() == "Alex"
    assert page.locator(".ranking-value b").inner_text() == "0", "the aces, not the service errors"
    # UI-SPECTATOR-RANKING-06: on the Service card the points are aces, on Defence balls kept in play.
    assert "0 ace" in page.locator(".ranking-row").first.inner_text()
    page.locator("#rankingCategory").select_option("defence")
    assert "en jeu" in page.locator("#rankingCards").inner_text()
    assert " pts" not in page.locator("#rankingCards").inner_text()
    assert not errors
    page.close()


def test_ranking_empty_state_is_gray_zero_na_and_has_no_demo_values(browser):
    page, errors = open_spectator(browser, archive_v2([]), {"width": 390, "height": 844})
    page.locator('[data-tab="ranking"]').click()
    assert page.locator(".ranking-card.empty-ranking").count() == 5
    assert page.locator(".ranking-empty strong").all_inner_texts() == ["Non disponible"] * 5
    assert page.locator(".ranking-empty span").all_inner_texts() == ["0"] * 5
    assert page.locator("#rankingSummary").inner_text() == "0 joueur · 0 action"
    color = page.locator(".ranking-empty strong").first.evaluate("e => getComputedStyle(e).color")
    assert color == "rgb(154, 167, 182)"
    assert not errors
    page.close()


def test_v1_20_visual_baselines_for_ranking(browser, tmp_path):
    visual_baselines_or_skip()
    ranking_viewports = {
        "phone_390x844": {"width": 390, "height": 844},
        "tablet_768x1024": {"width": 768, "height": 1024},
        "desktop_1536x1024": {"width": 1536, "height": 1024},
    }
    for name, viewport in ranking_viewports.items():
        page, errors = open_spectator(browser, ranking_fixture(), viewport)
        page.locator('[data-tab="ranking"]').click()
        page.wait_for_timeout(250)
        actual = tmp_path / f"ranking_{name}.png"
        page.screenshot(path=str(actual), full_page=True)
        baseline = ROOT / "tests" / "visual_baselines" / f"ranking_{name}_v1_26_0.png"
        check_baseline(actual, baseline, 3.0, name)
        assert not errors
        page.close()
