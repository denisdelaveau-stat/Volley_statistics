"""Coach View « Fiche par poste »: the figures of the team or of one position, never of one player."""
from __future__ import annotations

import json
from pathlib import Path

from coach_support import open_replay as _open

UI_LANGUAGE = "en"

ROOT = Path(__file__).resolve().parents[2]
DEMO = json.loads((ROOT / "statistics/data/match_demo_v4.json").read_text(encoding="utf-8"))


def test_positions_and_sets_without_any_player_figure(browser):
    """Opened from « Roster »: the whole team by default on ALL, one view per position, back to « Roster »."""
    page, errors = _open(browser, DEMO, {"width": 744, "height": 1133})
    page.locator('[data-coach-tab="roster"]').click()
    names = page.locator("[data-roster-player]").evaluate_all("x => x.map(e => e.innerText)")
    page.locator("[data-team-sheet]").click()
    assert page.locator('[data-coach-tab="roster"]').get_attribute("aria-selected") == "true"
    pressed = lambda attribute: page.locator(f'[{attribute}][aria-pressed="true"]').get_attribute(attribute)
    assert (pressed("data-team-position"), pressed("data-team-set")) == ("all", "all")
    assert page.locator(".tm-positions tbody tr").count() >= 3
    attacks = lambda: int(page.locator(".tm-kpi b").first.inner_text())
    team = attacks()
    by_position = 0
    for position in ("oh", "opp", "mb"):
        page.locator(f'[data-team-position="{position}"]').click()
        by_position += attacks()
        assert page.locator(".tm-col").count() == 6
        assert page.locator(".pc-zone").count() == 6
        assert page.locator(".tm-positions").count() == 0
    assert 0 < by_position <= team

    page.locator('[data-team-position="mb"]').click()
    assert page.locator(".tm-zone").count() == 1  # a middle blocker attacks in zone 3 only
    page.locator('[data-team-set="1"]').click()
    assert attacks() < by_position
    page.locator('[data-team-position="setter"]').click()
    assert page.locator(".sx-group").count() == 3
    page.locator('[data-team-position="libero"]').click()
    assert page.locator(".tm-col").count() == 6

    for position in ("all", "oh", "opp", "mb", "setter", "libero"):
        page.locator(f'[data-team-position="{position}"]').click()
        text = page.locator(".coach-teampage").inner_text().upper()
        for name in names:
            for line in name.split("\n"):
                if " " in line:
                    assert line.upper() not in text
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")

    page.locator("[data-team-back]").click()
    assert page.locator("[data-team-sheet]").count() == 1
    assert errors == []
    page.close()
