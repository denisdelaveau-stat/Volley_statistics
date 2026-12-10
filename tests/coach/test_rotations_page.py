"""Page « Rotations » of the Coach View (product owner, 2026-12-06): no top bar, the title and the three selectors on
one line, the court and five indicator cards sharing the screen, the comparison in two modes with diverging bars, and
the overview table of the indicators of every rotation."""
import re

from test_coach_consistency import open_coach


def _open(browser, viewport=None):
    page, errors = open_coach(browser, viewport or {"width": 1180, "height": 820})
    page.locator('[data-coach-tab="rotations"]').click()
    page.wait_for_timeout(150)
    return page, errors


def test_title_and_selectors_share_one_line_and_the_top_bar_is_gone(browser):
    for viewport in ({"width": 1180, "height": 820}, {"width": 820, "height": 1180}):
        page, errors = _open(browser, viewport)
        assert not page.locator(".coach-top").is_visible()
        title = page.locator(".rotations-head .coach-title").bounding_box()
        bar = page.locator(".rotations-bar").bounding_box()
        # The title and the bar (P1-P6, period, phase) are on the same line.
        assert abs((title["y"] + title["height"] / 2) - (bar["y"] + bar["height"] / 2)) < 20, viewport
        assert page.locator(".rotations-bar > *").count() == 3
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        assert errors == []
        page.close()


def test_court_and_five_indicators_share_the_screen_with_status_colours(browser):
    page, errors = _open(browser)
    split = page.locator(".rotations-split").bounding_box()
    court = page.locator(".rotations-split > .coach-court-card").bounding_box()
    cards = page.locator(".rotation-kpis > .coach-kpi")
    assert cards.count() == 5
    titles = cards.locator("h3").all_inner_texts()
    assert titles[:2] == ["Side-out", "Break point"] and titles[2:4] == ["Attaque SO", "Attaque BP"], titles
    # Half and half; Side-out and Break point on the first line, the three others below.
    assert abs(court["width"] - split["width"] / 2) < 12
    top = [cards.nth(i).bounding_box()["y"] for i in range(5)]
    assert top[0] == top[1] and top[2] == top[3] == top[4] and top[2] > top[0], top
    assert abs(court["height"] - page.locator(".rotation-kpis").bounding_box()["height"]) < 2
    # A weak sample (under 3) is dotted; the figure of a strong / watch / critical indicator takes its colour.
    colours = {"strong": "rgb(25, 237, 186)", "watch": "rgb(255, 140, 43)", "critical": "rgb(255, 107, 107)"}
    seen = set()
    for rotation in ("p1", "p2", "p3", "p4", "p5", "p6"):
        page.locator(f'.rotation-tabs [data-rotation="{rotation}"]').click()
        states = page.locator(".rotation-kpis > .coach-kpi").evaluate_all(
            "x => x.map(e => [e.className, getComputedStyle(e.querySelector('.value')).color])"
        )
        for cls, colour in states:
            for status, rgb in colours.items():
                if status in cls.split():
                    assert colour == rgb, (rotation, cls, colour)
                    seen.add(status)
            if "low-sample" in cls:
                assert "neutral" in cls.split(), (rotation, cls)
    assert len(seen) >= 2, seen
    assert errors == []
    page.close()


def test_comparison_modes_keep_the_same_layout_and_bars_diverge_from_zero(browser):
    page, errors = _open(browser)
    chart = page.locator(".rotation-chart")
    assert chart.locator(".coach-subtitle").count() == 0
    assert chart.locator(".rotation-phase").all_inner_texts() == ["CONSOLIDÉ"] or [
        t.upper() for t in chart.locator(".rotation-phase").all_inner_texts()
    ] == ["CONSOLIDÉ"]
    first_y = chart.locator(".rotation-bar").first.bounding_box()["y"]
    assert chart.locator(".rotation-bar").count() == 6
    # Negative differentials go left of the centre line, positive ones right, in the colours of the criteria.
    for bar in chart.locator(".rotation-bar").all():
        diff = int(bar.locator("strong").inner_text())
        track = bar.locator(".rotation-track").bounding_box()
        fill = bar.locator(".rotation-fill").bounding_box()
        centre = track["x"] + track["width"] / 2
        if diff < 0:
            assert fill["x"] + fill["width"] <= centre + 2
        elif diff > 0:
            assert fill["x"] >= centre - 2
        else:
            assert fill["width"] == 0
    assert chart.locator(".rotation-bar.strong, .rotation-bar.good, .rotation-bar.watch, .rotation-bar.critical").count() == 6
    # A negative differential is necessarily red (critical).
    for bar in chart.locator(".rotation-bar").all():
        if int(bar.locator("strong").inner_text()) < 0:
            assert "critical" in bar.get_attribute("class").split(), bar.get_attribute("class")
    page.locator('[data-rotation-view="detail"]').click()
    page.wait_for_timeout(100)
    assert [t.upper() for t in chart.locator(".rotation-phase").all_inner_texts()] == ["RÉCEPTION", "SERVICE"]
    assert chart.locator(".rotation-bar").count() == 12
    assert abs(chart.locator(".rotation-bar").first.bounding_box()["y"] - first_y) < 2  # same layout in both modes
    assert errors == []
    page.close()


def test_overview_table_has_one_coloured_row_per_rotation_and_frames_the_selection(browser):
    page, errors = _open(browser)
    table = page.locator(".rotation-matrix")
    heads = table.locator("thead th").all_inner_texts()
    assert heads[1:] == ["Side-out", "Break point", "Attaque SO", "Attaque BP", "Bonnes réceptions"], heads
    rows = table.locator("tbody tr")
    assert rows.count() == 6 and table.locator(".rm-cell").count() == 30
    # Four colours (green, yellow, orange, red) or neutral for a weak sample.
    assert table.locator(".rm-cell.strong, .rm-cell.good, .rm-cell.watch, .rm-cell.critical, .rm-cell.neutral").count() == 30
    # All the cells have the same size (a dotted one too) and are close to each other without touching.
    sizes = table.locator(".rm-cell").evaluate_all("x => x.map(e => [Math.round(e.offsetWidth), Math.round(e.offsetHeight)])")
    assert len({s[1] for s in sizes}) == 1 and max(s[0] for s in sizes) - min(s[0] for s in sizes) <= 1, sizes
    # The 2 px border (transparent, or dotted for a weak sample) is what keeps them close without touching.
    widths = table.locator(".rm-cell").evaluate_all("x => x.map(e => getComputedStyle(e).borderLeftWidth)")
    assert set(widths) == {"2px"}, set(widths)
    # The selected rotation is framed by a rectangle around its whole row; the selector of the phase sits by the title.
    selected = table.locator("tr.selected")
    current = page.locator(".rotation-tabs button.active").inner_text()
    assert selected.count() == 1 and selected.locator("th button").inner_text() == current
    border = selected.evaluate("e => [getComputedStyle(e).borderTopWidth, getComputedStyle(e).borderTopColor]")
    assert border[0] == "2px" and border[1] != "rgba(0, 0, 0, 0)", border
    assert table.locator(".rotation-chart-head [data-phase]").count() == 3
    table.locator('[data-rotation="p4"]').click()
    assert table.locator("tr.selected th button").inner_text() == "P4"
    assert page.locator('.rotation-tabs [data-rotation="p4"]').get_attribute("class") == "active"
    assert errors == []
    page.close()


def test_overview_table_switches_between_percentages_and_numbers(browser):
    page, errors = _open(browser)
    table = page.locator(".rotation-matrix")
    assert table.locator("[data-matrix-view].active").inner_text() == "%"
    big = table.locator(".rm-cell b").all_inner_texts()
    assert all(x == "NA" or x.endswith("%") for x in big), big
    assert table.locator(".rm-cell small").count() == 0  # percentages only (the attempts are in the numbers view)
    table.locator('[data-matrix-view="numbers"]').click()
    page.wait_for_timeout(100)
    assert table.locator("[data-matrix-view].active").inner_text() == "Nombres"
    big = table.locator(".rm-cell b").all_inner_texts()
    # Side-out / break point / reception: n/d; attack: points / continuing attempts / errors (2/5/0), explained by a legend under the table.
    assert all(x == "NA" or "/" in x for x in big), big
    assert any(re.fullmatch(r"\d+/\d+/\d+", x) for x in big), big
    assert "points / tentatives" in table.locator(".coach-note").inner_text()
    # Only numbers in this mode: no percentage and no second line in the cells.
    assert not any("%" in x for x in big) and table.locator(".rm-cell small").count() == 0
    assert table.locator("tr.selected").count() == 1  # the selection and the phase selector stay
    assert table.locator(".rotation-chart-head [data-phase]").count() == 3
    assert errors == []
    page.close()


def test_no_best_rotation_no_watch_card_and_no_comparison_through_the_players(browser):
    """UI-COACH-ROTATIONS-06: the page names no best rotation, no « À surveiller » card and no link « Comparer via les joueurs »."""
    page, errors = _open(browser)
    text = page.locator("#coachContent").inner_text()
    for sentence in ("Meilleure rotation", "À surveiller", "Comparer via les joueurs"):
        assert sentence not in text, sentence
    assert errors == []
    page.close()
