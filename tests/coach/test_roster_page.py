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
    # The momentum of a card is its colour (class rs-m-*) and its accessible name.
    bands = lambda: page.locator(".rs-body").evaluate_all(
        "x => x.map(e => (e.getAttribute('aria-label').match(/Momentum : ([^,]+)/) || [])[1])"
    )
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


def test_players_on_court_are_shown_by_the_dot_only_no_ball(browser):
    page, errors = _open(browser)
    court = page.locator(".rs-card.rs-court")
    assert court.count() == 6, "the six players of LIVE COURT"
    assert page.locator(".rs-ball").count() == 0
    assert "6 sur le terrain" in page.locator(".rs-legend").inner_text()
    assert errors == []
    page.close()


def test_names_stay_on_one_line_and_complete(browser):
    page, errors = _open(browser)
    for viewport in ({"width": 1180, "height": 820}, {"width": 820, "height": 1180}, {"width": 680, "height": 900}):
        page.set_viewport_size(viewport)
        page.wait_for_timeout(200)
        sizes = page.locator(".rs-name").evaluate_all(
            "x => x.map(e => [getComputedStyle(e).whiteSpace, e.scrollWidth <= e.clientWidth + 1, e.getBoundingClientRect().height < 1.6 * parseFloat(getComputedStyle(e).fontSize)])"
        )
        assert all(s[0] == "nowrap" and s[1] and s[2] for s in sizes), (viewport, sizes)
    assert errors == []
    page.close()


def test_momentum_band_is_tinted_with_the_trend_and_spans_the_card(browser):
    page, errors = _open(browser)
    card = page.locator(".rs-card").first
    box, band = card.bounding_box(), card.locator(".rs-band").bounding_box()
    assert abs(band["x"] - (box["x"] + 1)) < 2 and abs(band["width"] - (box["width"] - 2)) < 3, (box, band)
    assert card.locator(".rs-seg").first.evaluate("e => getComputedStyle(e).backgroundColor") != "rgba(0, 0, 0, 0)"
    assert errors == []
    page.close()


def test_card_content_square_shape_circle_momentum_band_and_legend(browser):
    page, errors = _open(browser)
    card = page.locator(".rs-card").first
    box = card.bounding_box()
    assert abs(box["width"] - box["height"]) < 2 and box["width"] >= 150, box  # a big square (about 175 px in landscape)
    assert card.locator(".rs-num").count() == 1 and card.locator(".rs-dot").count() == 1
    assert card.locator(".rs-name").count() == 1 and card.locator(".rs-band").count() == 1
    # The whole card is the selection button; its circle is at the top right, 34 px.
    circle = card.locator(".rs-ring").bounding_box()
    zone = card.locator(".rs-body").bounding_box()
    assert 33 <= circle["width"] <= 35 and zone["width"] >= 150 and zone["height"] >= 150, (circle, zone)
    assert abs((circle["x"] + circle["width"]) - (box["x"] + box["width"])) < 14 and abs(circle["y"] - box["y"]) < 14
    assert card.locator("[data-open-player]").count() == 0, "a tap on the card no longer opens the sheet"
    # In « Tous » the position is written under the name; in a position tab it is hidden (-29).
    assert card.locator(".rs-pos").count() == 1
    # The band: one segment per indicator of the position, a letter and a colour only.
    letters = [x.strip() for x in page.locator(".rs-seg").all_inner_texts()]
    assert letters and set(letters) <= {"A", "B", "D", "S", "R", "P"}, letters
    legend = page.locator(".rs-legend").inner_text()
    assert "Momentum · match" in legend and "En hausse" in legend and "sur le terrain" in legend
    label = card.locator(".rs-body").get_attribute("aria-label")
    assert label.startswith("#") and "Momentum :" in label, label
    page.locator('[data-roster-tab="OH"]').click()
    assert page.locator(".rs-tabs button.active").inner_text() == "R4"
    assert page.locator(".rs-card").count() >= 1 and page.locator(".rs-pos").count() == 0
    assert errors == []
    page.close()


def test_selection_of_up_to_four_players_with_slot_colours(browser):
    page, errors = _open(browser)
    select = lambda number: page.locator(f'[data-roster-select="{number}"]')
    ids = page.locator(".rs-body").evaluate_all("x => x.map(e => e.dataset.rosterPlayer)")
    positions = dict(zip(ids, page.locator(".rs-pos").all_inner_texts()))
    # Any position can be picked together (the Duel needs two of the same position, the Analysis two to four of any).
    mixed = []
    for i in ids:
        if all(positions[i] != positions[k] for k in mixed) and len(mixed) < 2:
            mixed.append(i)
    assert len(mixed) == 2
    select(mixed[0]).click()
    assert page.locator(".rs-slot1").count() == 1 and select(mixed[0]).get_attribute("aria-pressed") == "true"
    assert select(mixed[0]).locator(".rs-ring").inner_text() == "✓"
    assert page.locator(".rs-dim").count() == 0 and page.locator('[data-roster-select][aria-disabled="true"]').count() == 0
    select(mixed[1]).click()
    assert page.locator(".rs-slot2").count() == 1
    rest = [i for i in ids if i not in mixed]
    select(rest[0]).click()
    select(rest[1]).click()
    assert [page.locator(f".rs-slot{k}").count() for k in (1, 2, 3, 4)] == [1, 1, 1, 1]
    borders = [page.locator(f".rs-slot{k}").evaluate("e => getComputedStyle(e).borderTopColor") for k in (1, 2, 3, 4)]
    assert len(set(borders)) == 4, "four slot colours, one per selected player"
    # Four selected: nobody else can be picked (circle disabled, card dimmed).
    assert page.locator(".rs-dim").count() == len(ids) - 4
    assert all(select(i).get_attribute("aria-disabled") == "true" for i in rest[2:])
    # The selection stays through a filter change (-25); tapping the circle again deselects.
    page.locator('[data-roster-tab="L"]').click()
    page.locator('[data-roster-tab="all"]').click()
    assert page.locator(".rs-slot1, .rs-slot2, .rs-slot3, .rs-slot4").count() == 4
    select(mixed[0]).click()
    assert page.locator(".rs-slot1, .rs-slot2, .rs-slot3, .rs-slot4").count() == 3 and page.locator(".rs-dim").count() == 0
    assert not page.locator(".player-focus-view").is_visible()  # a tap on the circle never opens the sheet
    assert errors == []
    page.close()


def test_a_tap_anywhere_selects_and_the_sheet_opens_from_the_player_sheet_button(browser):
    page, errors = _open(browser)
    page.locator('[data-roster-tab="MB"]').click()
    card = page.locator(".rs-card").first
    number = card.locator(".rs-num").inner_text()
    sheet = page.locator(".rs-sheet")
    assert sheet.is_disabled() and sheet.inner_text() == "Fiche joueur"
    assert page.locator(".rs-actions button").first.get_attribute("class") == "rs-sheet", "first button of the panel"
    card.locator(".rs-name").click()  # not on the circle
    assert page.locator(".rs-slot1").count() == 1 and sheet.is_enabled()
    assert not page.locator(".player-focus-view").count() or not page.locator(".player-focus-view").is_visible()
    sheet.click()
    page.wait_for_timeout(200)
    assert page.locator(".player-focus-view").is_visible()
    assert number in page.locator(".focus-player-card").inner_text()
    page.locator("[data-focus-court]").first.click()
    page.wait_for_timeout(200)
    assert page.locator(".rs-view").is_visible()
    assert page.locator(".rs-tabs button.active").inner_text() == "Centraux"
    assert errors == []
    page.close()


def test_the_momentum_reads_the_match_and_the_coach_chooses_up_to_four_indicators(browser):
    page, errors = _open(browser)
    assert page.locator(".rs-view [data-period]").count() == 0
    page.evaluate("window.VolleyCoachParts.C.period = 'last10'; window.VolleyCoach.render()")
    page.wait_for_timeout(100)
    assert "Momentum · match" in page.locator(".rs-legend").inner_text()
    # None chosen by default: every segment counts.
    assert page.locator(".rs-inds button.active").count() == 0 and page.locator(".rs-seg.rs-off").count() == 0
    for k in "ABDS":
        page.locator(f'[data-roster-ind="{k}"]').click()
    assert page.locator(".rs-inds button.active").count() == 4
    assert page.locator('[data-roster-ind="R"]').is_disabled() and page.locator('[data-roster-ind="P"]').is_disabled()
    assert page.locator(".rs-seg.rs-off").count() > 0
    for k in "ABDS":
        page.locator(f'[data-roster-ind="{k}"]').click()
    assert page.locator(".rs-seg.rs-off").count() == 0
    assert errors == []
    page.close()


def test_columns_by_width_and_no_horizontal_scroll(browser):
    for viewport, expected in (
        ({"width": 1180, "height": 820}, 5),
        ({"width": 1024, "height": 768}, 5),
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
    launch, analyse = page.locator("[data-roster-launch]"), page.locator("[data-roster-analyse]")
    assert message().startswith("Touchez une carte pour la choisir")
    assert page.locator("[data-roster-clear]").count() == 0 and launch.is_disabled() and analyse.is_disabled()  # -55, -57
    assert page.locator(".rs-message").get_attribute("aria-live") == "polite"  # -56
    ids = page.locator(".rs-body").evaluate_all("x => x.map(e => e.dataset.rosterPlayer)")
    positions = dict(zip(ids, page.locator(".rs-pos").all_inner_texts()))
    first = ids[0]
    same = [i for i in ids[1:] if positions[i] == positions[first]][0]
    other = [i for i in ids if positions[i] != positions[first]][0]
    select = lambda number: page.locator(f'[data-roster-select="{number}"]')
    select(first).click()
    assert message().startswith("Touchez une carte") and page.locator(".rs-sheet").is_enabled(), "no player name in the panel"
    assert analyse.is_disabled(), "the analysis needs two players"
    # Two of another position: ready for the analysis only, the Duel needs the same position.
    select(other).click()
    assert page.locator(".rs-sheet").is_disabled() and analyse.is_enabled() and launch.is_disabled()
    select(other).click()
    # Two of the same position: ready for the Duel as well.
    select(same).click()
    assert launch.is_enabled() and analyse.is_enabled()
    # A fifth player is refused with a short message, never nothing (-49), which then goes away.
    others = [i for i in ids if i not in (first, same)]
    select(others[0]).click()
    select(others[1]).click()
    assert analyse.is_enabled()
    select(others[2]).click(force=True)
    assert message().startswith("Quatre joueurs sont déjà choisis.")
    # A second tap on a selected card removes it: the selection is emptied one card at a time.
    for number in (first, same, others[0], others[1]):
        select(number).click()
    assert page.locator(".rs-slot1, .rs-slot2, .rs-slot3, .rs-slot4").count() == 0 and page.locator(".rs-dim").count() == 0
    assert page.locator("[data-roster-clear]").count() == 0 and launch.is_disabled() and analyse.is_disabled()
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
