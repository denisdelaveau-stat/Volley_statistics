"""Coach View « Roster Ranking »: the ranking of the Spectator View for the bench, by set or on the whole match."""
from __future__ import annotations

import json
from pathlib import Path

from coach_support import open_replay as _open

UI_LANGUAGE = "en"

ROOT = Path(__file__).resolve().parents[2]
DEMO = json.loads((ROOT / "statistics/data/match_demo_v4.json").read_text(encoding="utf-8"))


def test_sets_and_all_attempts_efficiency_order_and_sheet(browser):
    """One button per set then « ALL »; the attack card gives attempts and efficiency and can be ranked by efficiency
    (under 3 attempts last, dimmed); a row opens the player sheet."""
    page, errors = _open(browser, DEMO, {"width": 744, "height": 1133})
    page.locator('[data-coach-tab="ranking"]').click()
    assert page.locator("[data-ranking-set]").all_inner_texts() == ["SET 1", "SET 2", "SET 3", "SET 4", "SET 5", "ALL"]
    attack = page.locator('.ranking-card[data-category="attack"]')
    summary = lambda: page.locator(".ranking-section-title p").inner_text()
    one_set = summary()
    page.locator('[data-ranking-set="all"]').click()
    assert summary() != one_set
    assert "att." in attack.locator(".ranking-extra").first.inner_text()
    assert "eff." in attack.locator(".ranking-extra").first.inner_text()
    assert page.locator('.ranking-card[data-category="block"] .ranking-extra').count() == 0

    page.locator("[data-ranking-eff]").click()
    assert page.locator("[data-ranking-eff]").get_attribute("aria-pressed") == "true"
    rows = attack.locator(".ranking-row")
    ranked = []
    for row in rows.all():
        value = row.locator(".ranking-value > b").inner_text().replace("−", "-").replace("%", "")
        attempts = int(row.locator(".ranking-extra").inner_text().split()[0])
        ranked.append((attempts >= 3, int(value)))
    assert ranked == sorted(ranked, reverse=True)
    assert attack.locator(".ranking-row.ranking-low").count() == sum(1 for enough, _ in ranked if not enough)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    number = rows.first.get_attribute("data-open-player")
    rows.first.click()
    assert page.locator(".focus-position-card").count() == 1
    assert number in page.locator(".focus-player-card, .pc-card").first.inner_text()
    page.locator("[data-focus-court]").click()
    assert page.locator(".coach-ranking").count() == 1
    assert errors == []
    page.close()


def test_rows_name_what_they_count(browser):
    # Only the attack and the block count points: aces, good receptions and defences kept in play say what they are.
    page, errors = _open(browser, DEMO, {"width": 1180, "height": 820})
    page.locator('[data-coach-tab="ranking"]').click()
    page.locator('[data-ranking-set="all"]').click()
    texts = lambda category: page.locator(f'.ranking-card[data-category="{category}"] .ranking-row small').all_inner_texts()
    details = lambda category: [d for d in texts(category) if " err" in d and "att." not in d]
    assert all(" pt" in d for d in details("attack") + details("block"))
    assert all("good" in d and "pt" not in d for d in details("reception"))
    assert all("in play" in d and "pt" not in d for d in details("defence"))
    assert all("ace" in d and "pt" not in d for d in details("service"))
    assert errors == []
    page.close()
