"""Coach View « Équipe » (spec TO_DO/UI-COACH-ROSTER.md): one big square card per player with its momentum band and its
selection circle, the position tabs and the status filters on the line of the title, the legend, a tap on a card opens the
player sheet and « ← Retour » comes back to the roster."""
from test_coach_consistency import open_coach

CHIPS = ["R4", "Po", "C", "Pa", "L"]  # position chips, in the fixed order of the page


def _open(browser, viewport=None):
    page, errors = open_coach(browser, viewport or {"width": 1180, "height": 820})
    page.locator('[data-coach-tab="roster"]').click()
    page.wait_for_timeout(150)
    return page, errors


def test_tab_after_rotations_and_a_card_per_player_in_the_fixed_order(browser):
    page, errors = _open(browser)
    tabs = page.locator(".coach-nav [data-coach-tab]").evaluate_all("b => b.map(x => x.dataset.coachTab)")
    assert tabs.index("roster") == tabs.index("rotations") + 1 and "players" not in tabs, tabs
    assert page.locator(".coach-nav [data-coach-tab=roster]").inner_text() == "Équipe"
    assert page.locator(".rs-view h1.coach-title").inner_text() == "Équipe."
    assert page.locator(".rs-tabs button").all_inner_texts() == ["Tous", "R4", "Pointus", "Centraux", "Passeurs", "Libéros"]
    assert page.locator(".rs-tabs button.active").inner_text() == "Tous"
    assert page.locator(".rs-card").count() >= 6
    # Position group (R4, Pointus, Centraux, Passeurs, Libéros), then ascending jersey number; never by momentum (-18).
    order = page.locator(".rs-card .rs-pos").all_inner_texts()
    ranks = [CHIPS.index(r) for r in order]
    assert ranks == sorted(ranks), order
    numbers = page.locator(".rs-card .rs-num").evaluate_all("x => x.map(e => +e.textContent)")
    for i in range(1, len(numbers)):
        if order[i] == order[i - 1]:
            assert numbers[i] > numbers[i - 1], (order, numbers)
    assert errors == []
    page.close()


def test_filters_share_the_line_of_the_title(browser):
    for viewport in ({"width": 1180, "height": 820}, {"width": 820, "height": 1180}):
        page, errors = _open(browser, viewport)
        title = page.locator(".rotations-head .coach-title").bounding_box()
        tabs = page.locator(".rs-tabs").bounding_box()
        status = page.locator(".rs-status").bounding_box()
        for box in (tabs, status):
            assert abs((title["y"] + title["height"] / 2) - (box["y"] + box["height"] / 2)) < 20, (viewport, box)
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        # The momentum toggles: arrow and word in landscape, the arrow only on a narrow window.
        words = page.locator(".rs-status button").evaluate_all("x => x.map(e => e.getAttribute('aria-label'))")
        assert words == ["En hausse", "Stable", "En baisse", "Insuffisant"], words
        assert errors == []
        page.close()


def test_momentum_filters_combine_with_the_position_tab_and_never_sort(browser):
    page, errors = _open(browser)
    total = page.locator(".rs-card").count()
    order = page.locator(".rs-card .rs-num").all_inner_texts()
    move = lambda state: page.locator(f'[data-roster-momentum="{state}"]')
    clean = lambda texts: [b.replace("↗", "").replace("→", "").replace("↘", "").replace("–", "").strip() for b in texts]
    bands = lambda: clean(page.locator(".rs-band").all_inner_texts())
    words = {"RISING": "En hausse", "STABLE": "Stable", "FALLING": "En baisse", "INSUFFICIENT": "Insuffisant"}
    present = [s for s, w in words.items() if w in bands()]
    assert present, "at least one momentum on the page"
    state = present[0]
    move(state).click()
    assert page.locator(".rs-card").count() >= 1 and set(bands()) == {words[state]}
    assert move(state).get_attribute("aria-pressed") == "true"
    other = [s for s in words if s != state][0]
    move(other).click()  # two momentums together
    assert set(bands()) <= {words[state], words[other]} and words[state] in bands()
    move(other).click()
    move(state).click()  # nothing pressed: every player again, in the same order
    assert page.locator(".rs-card").count() == total
    assert page.locator(".rs-card .rs-num").all_inner_texts() == order
    move("INSUFFICIENT").click()
    page.locator('[data-roster-tab="MB"]').click()  # position AND momentum
    assert set(bands()) <= {"Insuffisant"} and set(page.locator(".rs-card .rs-pos").all_inner_texts()) <= {"C"}
    assert errors == []
    page.close()


def test_players_on_court_now_have_a_small_orange_ball_at_the_bottom_right(browser):
    page, errors = _open(browser)
    court = page.locator(".rs-card.rs-court")
    assert court.count() == 6, "the six players of LIVE COURT"
    assert page.locator(".rs-ball").count() == 6 and page.locator(".rs-card:not(.rs-court) .rs-ball").count() == 0
    card = court.first
    box = card.bounding_box()
    ball = card.locator(".rs-ball").bounding_box()
    band = card.locator(".rs-band").bounding_box()
    name = card.locator(".rs-name").bounding_box()
    # Bottom right of the card, above the momentum band, 34 px, never on the name.
    assert abs(ball["width"] - 34) < 1 and abs(ball["height"] - 34) < 1, ball
    assert box["x"] + box["width"] - (ball["x"] + ball["width"]) < 20, (box, ball)
    assert ball["y"] + ball["height"] <= band["y"] + 1 and ball["y"] > name["y"] + name["height"] - 1, (ball, name, band)
    colour = card.locator(".rs-ball").evaluate("e => getComputedStyle(e).color")
    assert colour != page.evaluate("getComputedStyle(document.querySelector('.rs-view')).getPropertyValue('--rs-rising')") and "255, 162, 74" in colour, colour
    assert card.locator(".rs-ball").get_attribute("aria-label") == "Sur le terrain"
    assert "6 sur le terrain" in page.locator(".rs-legend").inner_text()
    assert errors == []
    page.close()


def test_names_are_small_and_always_complete(browser):
    page, errors = _open(browser)
    for viewport in ({"width": 1180, "height": 820}, {"width": 820, "height": 1180}, {"width": 680, "height": 900}):
        page.set_viewport_size(viewport)
        page.wait_for_timeout(120)
        sizes = page.locator(".rs-name").evaluate_all(
            "x => x.map(e => [parseFloat(getComputedStyle(e).fontSize), getComputedStyle(e).whiteSpace, getComputedStyle(e).textOverflow, e.scrollWidth <= e.clientWidth + 1])"
        )
        # Smaller than the number, never cut (wraps), whole inside its box.
        assert all(s[0] <= 15.1 and s[1] == "normal" and s[2] != "ellipsis" and s[3] for s in sizes), (viewport, sizes)
    assert errors == []
    page.close()


def test_card_content_square_shape_circle_momentum_band_and_legend(browser):
    page, errors = _open(browser)
    card = page.locator(".rs-card").first
    box = card.bounding_box()
    assert abs(box["width"] - box["height"]) < 2 and box["width"] >= 150, box  # a big square (about 175 px in landscape)
    assert card.locator(".rs-num").count() == 1 and card.locator(".rs-dot").count() == 1
    assert card.locator(".rs-name").count() == 1 and card.locator(".rs-band").count() == 1
    # The selection circle is at the top right, 34 px, in a hit zone of at least 44 px, apart from the card body (-32, -36).
    circle = card.locator(".rs-select i").bounding_box()
    zone = card.locator(".rs-select").bounding_box()
    assert 33 <= circle["width"] <= 35 and zone["width"] >= 44 and zone["height"] >= 44, (circle, zone)
    assert abs((zone["x"] + zone["width"]) - (box["x"] + box["width"])) < 3 and abs(zone["y"] - box["y"]) < 3
    assert card.locator(".rs-body .rs-select").count() == 0, "the circle is not inside the body button"
    # In « Tous » the position is written under the name; in a position tab it is hidden (-29).
    assert card.locator(".rs-pos").count() == 1
    words = {"En hausse", "Stable", "En baisse", "Insuffisant", "Indisponible"}
    bands = [b.replace("↗", "").replace("→", "").replace("↘", "").replace("–", "").strip() for b in page.locator(".rs-band").all_inner_texts()]
    assert set(bands) <= words, bands
    assert all(b for b in page.locator(".rs-band").all_inner_texts())
    legend = page.locator(".rs-legend").inner_text()
    assert "Momentum · set en cours" in legend and "En hausse" in legend and "sur le terrain" in legend
    label = card.locator(".rs-body").get_attribute("aria-label")
    assert label.startswith("#") and "Momentum :" in label, label
    page.locator('[data-roster-tab="OH"]').click()
    assert page.locator(".rs-tabs button.active").inner_text() == "R4"
    assert page.locator(".rs-card").count() >= 1 and page.locator(".rs-pos").count() == 0
    assert errors == []
    page.close()


def test_selection_two_players_of_the_same_position_with_slot_colours(browser):
    page, errors = _open(browser)
    select = lambda number: page.locator(f'[data-roster-select="{number}"]')
    ids = page.locator(".rs-body").evaluate_all("x => x.map(e => e.dataset.rosterPlayer)")
    positions = dict(zip(ids, page.locator(".rs-pos").all_inner_texts()))
    first = ids[0]
    same = [i for i in ids[1:] if positions[i] == positions[first]]
    other = [i for i in ids if positions[i] != positions[first]]
    assert same and other
    select(first).click()
    assert page.locator(".rs-slot1").count() == 1 and select(first).get_attribute("aria-pressed") == "true"
    assert select(first).inner_text() == "✓"
    # The position is locked: the players of another position cannot be picked (circle disabled, card dimmed).
    assert all(select(i).get_attribute("aria-disabled") == "true" for i in other)
    assert page.locator(".rs-dim").count() == len(other)
    select(same[0]).click()
    assert page.locator(".rs-slot2").count() == 1
    border = lambda sel: page.locator(sel).evaluate("e => getComputedStyle(e).borderTopColor")
    assert border(".rs-slot1") != border(".rs-slot2"), "the two slots have their own colour (cyan, lavender)"
    # Two selected: nobody else can be picked, even in the same position.
    assert all(select(i).get_attribute("aria-disabled") == "true" for i in same[1:])
    # The selection stays through a filter change (-25); tapping the circle again deselects.
    page.locator('[data-roster-tab="L"]').click()
    page.locator('[data-roster-tab="all"]').click()
    assert page.locator(".rs-slot1, .rs-slot2").count() == 2
    select(first).click()
    assert page.locator(".rs-slot1, .rs-slot2").count() == 1
    assert select(same[0]).get_attribute("aria-pressed") == "true"
    # A tap on the circle never opens the sheet.
    assert not page.locator(".player-focus-view").is_visible()
    assert errors == []
    page.close()


def test_a_tap_opens_the_player_sheet_and_back_returns_to_the_roster_with_its_tab(browser):
    page, errors = _open(browser)
    page.locator('[data-roster-tab="MB"]').click()
    card = page.locator(".rs-card").first
    number = card.locator(".rs-num").inner_text()
    card.locator(".rs-body").click()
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


def test_columns_by_width_and_no_horizontal_scroll(browser):
    for viewport, expected in (
        ({"width": 1180, "height": 820}, 6),
        ({"width": 1024, "height": 768}, 6),
        ({"width": 820, "height": 1180}, 4),
        ({"width": 680, "height": 900}, 3),
        ({"width": 600, "height": 900}, 2),
    ):
        page, errors = _open(browser, viewport)
        columns = page.evaluate("getComputedStyle(document.querySelector('.rs-grid')).gridTemplateColumns.split(' ').length")
        assert columns == expected, (viewport, columns)
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        assert errors == []
        page.close()


def test_action_bar_messages_clear_notices_and_launch(browser):
    page, errors = _open(browser)
    message = lambda: page.locator(".rs-message").inner_text()
    launch = page.locator("[data-roster-launch]")
    assert message().startswith("Touchez la carte pour ouvrir la page du joueur.")
    assert page.locator("[data-roster-clear]").count() == 0 and launch.is_disabled()  # -55, -57
    assert page.locator(".rs-message").get_attribute("aria-live") == "polite"  # -56
    ids = page.locator(".rs-body").evaluate_all("x => x.map(e => e.dataset.rosterPlayer)")
    positions = dict(zip(ids, page.locator(".rs-pos").all_inner_texts()))
    first = ids[0]
    same = [i for i in ids[1:] if positions[i] == positions[first]][0]
    other = [i for i in ids if positions[i] != positions[first]][0]
    select = lambda number: page.locator(f'[data-roster-select="{number}"]')
    select(first).click()
    assert "choisi · sélectionnez un 2ᵉ joueur" in message() and page.locator("[data-roster-clear]").count() == 1
    # Tapping a disabled circle shows a short message, never nothing (-49), which then goes away.
    select(other).click(force=True)  # a disabled circle still answers with a message
    assert message().startswith("Autre poste : un duel compare deux joueurs du même poste")
    select(same).click()
    assert "contre" in message() and message().endswith("prêt.") and launch.is_enabled()
    rest = [i for i in ids if i not in (first, same)][0]
    select(rest).click(force=True)
    assert message().startswith("Deux joueurs sont déjà choisis.")
    # « Effacer » empties the selection and releases the lock.
    page.locator("[data-roster-clear]").click()
    assert page.locator(".rs-slot1, .rs-slot2").count() == 0 and page.locator(".rs-dim").count() == 0
    assert page.locator("[data-roster-clear]").count() == 0 and launch.is_disabled()
    # Launch: the payload goes to the Duel, the left player first, the period of the Coach View.
    select(first).click()
    select(same).click()
    launch.click()
    page.wait_for_timeout(150)
    payload = page.evaluate("JSON.parse(JSON.stringify(window.VolleyCoachParts.C.duel))")
    assert payload["screen"] == "DUEL" and payload["period"] == "CURRENT_SET"
    assert {payload["left"]["slot"], payload["right"]["slot"]} == {"LEFT", "RIGHT"} and {payload["left"]["playerId"], payload["right"]["playerId"]} == {first, same}
    assert page.locator(".duel-view").is_visible() and page.locator(".duel-letter").all_inner_texts() == ["A", "B"]
    assert page.locator(".coach-nav [data-coach-tab=roster]").get_attribute("aria-selected") == "true"
    page.locator("[data-duel-back]").click()
    page.wait_for_timeout(150)
    assert page.locator(".rs-view").is_visible() and page.locator(".rs-slot1").count() == 1 and page.locator(".rs-slot2").count() == 1
    assert errors == []
    page.close()
