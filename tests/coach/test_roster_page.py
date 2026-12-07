"""Coach View « Effectif » (spec TO_DO/UI-COACH-ROSTER.md, first slice): one square card per player with its momentum
band, the six tabs, the legend, a tap on a card opens the player sheet and « ← Retour » comes back to the roster."""
from test_coach_consistency import open_coach


def _open(browser, viewport=None):
    page, errors = open_coach(browser, viewport or {"width": 1180, "height": 820})
    page.locator('[data-coach-tab="roster"]').click()
    page.wait_for_timeout(150)
    return page, errors


def test_tab_after_players_and_a_card_per_player_in_the_fixed_order(browser):
    page, errors = _open(browser)
    tabs = page.locator(".coach-nav [data-coach-tab]").evaluate_all("b => b.map(x => x.dataset.coachTab)")
    assert tabs.index("roster") == tabs.index("players") + 1, tabs
    assert page.locator(".rs-view h1.coach-title").inner_text() == "Effectif."
    assert page.locator(".rs-tabs button").all_inner_texts() == ["Tous", "R4", "Pointus", "Centraux", "Passeurs", "Libéros"]
    assert page.locator(".rs-tabs button.active").inner_text() == "Tous"
    cards = page.locator(".rs-card")
    assert cards.count() >= 6
    # Position group (R4, Pointus, Centraux, Passeurs, Libéros), then ascending jersey number; never by momentum (-18).
    order = page.locator(".rs-card .live-role").evaluate_all("x => x.map(e => e.dataset.playerRole)")
    ranks = [["oh", "opp", "mb", "setter", "libero"].index(r) for r in order]
    assert ranks == sorted(ranks), order
    numbers = page.locator(".rs-card .rs-num").evaluate_all("x => x.map(e => +e.textContent)")
    for i in range(1, len(numbers)):
        if order[i] == order[i - 1]:
            assert numbers[i] > numbers[i - 1], (order, numbers)
    assert errors == []
    page.close()


def test_card_content_square_shape_momentum_band_and_legend(browser):
    page, errors = _open(browser)
    card = page.locator(".rs-card").first
    box = card.bounding_box()
    assert abs(box["width"] - box["height"]) < 2 and box["width"] >= 98, box  # a square of at least 98.7 px
    assert card.locator(".rs-num").count() == 1 and card.locator(".rs-dot").count() == 1
    assert card.locator(".rs-name").count() == 1 and card.locator(".rs-band").count() == 1
    # In « Tous » the position is a role chip; in a position tab it is hidden (-29).
    assert card.locator(".rs-pos .live-role").count() == 1
    words = {"En hausse", "Stable", "En baisse", "Insuffisant", "Indisponible"}
    bands = [b.replace("↗", "").replace("→", "").replace("↘", "").replace("–", "").strip() for b in page.locator(".rs-band").all_inner_texts()]
    assert set(bands) <= words, bands
    # Every state is told by a colour, an arrow and a word (-07): the band is never empty.
    assert all(b for b in page.locator(".rs-band").all_inner_texts())
    legend = page.locator(".rs-legend").inner_text()
    assert "Momentum · set en cours" in legend and "En hausse" in legend and "sur le terrain" in legend
    # The accessible name of a card carries the number, the name, the position, the status and the momentum (-85).
    label = card.get_attribute("aria-label")
    assert label.startswith("#") and "Momentum :" in label, label
    page.locator('[data-roster-tab="OH"]').click()
    assert page.locator(".rs-tabs button.active").inner_text() == "R4"
    assert page.locator(".rs-card").count() >= 1 and page.locator(".rs-pos").count() == 0
    assert set(page.locator(".rs-card .live-role").evaluate_all("x => x.map(e => e.dataset.playerRole)") or ["oh"]) <= {"oh"}
    assert errors == []
    page.close()


def test_a_tap_opens_the_player_sheet_and_back_returns_to_the_roster_with_its_tab(browser):
    page, errors = _open(browser)
    page.locator('[data-roster-tab="MB"]').click()
    card = page.locator(".rs-card").first
    number = card.locator(".rs-num").inner_text()
    card.click()
    page.wait_for_timeout(200)
    assert page.locator(".player-focus-view").is_visible()
    assert number in page.locator(".focus-player-card").inner_text()
    page.locator("[data-focus-court]").first.click()
    page.wait_for_timeout(200)
    assert page.locator(".rs-view").is_visible()
    assert page.locator(".rs-tabs button.active").inner_text() == "Centraux"
    assert errors == []
    page.close()


def test_the_page_follows_the_period_and_has_no_period_control_of_its_own(browser):
    page, errors = _open(browser)
    assert page.locator(".rs-view [data-period]").count() == 0
    page.evaluate("window.VolleyCoachParts.C.period = 'match'; window.VolleyCoach.render()")
    page.wait_for_timeout(100)
    assert "Momentum · match" in page.locator(".rs-legend").inner_text()
    page.evaluate("window.VolleyCoachParts.C.period = 'last10'; window.VolleyCoach.render()")
    page.wait_for_timeout(100)
    assert "Momentum · récent" in page.locator(".rs-legend").inner_text()
    assert errors == []
    page.close()


def test_narrow_window_two_columns_and_no_horizontal_scroll(browser):
    page, errors = _open(browser, {"width": 600, "height": 900})
    columns = page.evaluate("getComputedStyle(document.querySelector('.rs-grid')).gridTemplateColumns.split(' ').length")
    assert columns == 2, columns
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert errors == []
    page.close()
