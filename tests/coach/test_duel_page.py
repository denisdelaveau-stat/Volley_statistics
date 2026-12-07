"""Coach View « Duel de poste » (UI-PLAYER-CARD 4.15, TO_DO/UI-COACH-DUEL.md 2.0): the player sheet in two columns for two
players of the same position, from the roster; K1 tiles with the two halves, the difference indicator and one chart, K2 and
K3 rows with mirrored bars, the two attack panels, no verdict."""
from test_coach_consistency import open_coach


def _launch(browser, viewport=None, period=None):
    page, errors = open_coach(browser, viewport or {"width": 1180, "height": 820})
    page.locator('[data-coach-tab="roster"]').click()
    page.wait_for_timeout(120)
    ids = page.locator(".rs-body").evaluate_all("x => x.map(e => e.dataset.rosterPlayer)")
    positions = dict(zip(ids, page.locator(".rs-pos").all_inner_texts()))
    pairs = [(a, b) for a in ids for b in ids if a < b and positions[a] == positions[b]]
    a, b = pairs[0]
    page.locator(f'[data-roster-select="{a}"]').click()
    page.locator(f'[data-roster-select="{b}"]').click()
    page.locator("[data-roster-launch]").click()
    page.wait_for_timeout(200)
    if period:
        page.locator(f'[data-period="{period}"]').click()
        page.wait_for_timeout(200)
    return page, errors


def test_two_identity_cards_the_period_and_the_picker_of_b(browser):
    page, errors = _launch(browser)
    assert page.locator(".duel-letter").all_inner_texts() == ["A", "B"]
    assert page.locator(".duel-side .focus-player-card").count() == 2
    assert page.locator(".duel-vs").inner_text().startswith("VS") and page.locator("[data-duel-change]").count() == 1
    # The period is the one of the Coach View, changed here by its buttons.
    assert page.locator(".duel-tools [data-period]").count() == 3
    # « ⇄ Changer B » lists the players of the same position and changes B only.
    select = page.locator("[data-duel-change]")
    options = select.evaluate("e => [...e.options].map(o => o.value)")
    left = page.evaluate("window.VolleyCoachParts.C.duel.left.playerId")
    assert left not in options
    if len(options) > 1:
        other = [o for o in options if o != select.input_value()][0]
        select.select_option(other)
        page.wait_for_timeout(150)
        assert page.evaluate("window.VolleyCoachParts.C.duel.right.playerId") == other
        assert page.evaluate("window.VolleyCoachParts.C.duel.left.playerId") == left
    assert errors == []
    page.close()


def test_k1_tiles_show_the_two_halves_the_difference_and_follow_the_model(browser):
    page, errors = _launch(browser, period="match")
    ids = page.evaluate(
        "() => { const P = window.VolleyCoachParts, V = window.VolleyPlayer, p = P.playerInfo(P.C.data.match, P.C.duel.left.playerId);"
        " return V.tiers(p.position, window.VolleyDomain.readStored(window.VolleyDomain.STORAGE.playerTiers, null)).K1; }"
    )
    tiles = page.locator(".duel-tile")
    assert tiles.count() == len(ids) == 3
    for i, metric in enumerate(ids):
        tile = tiles.nth(i)
        assert tile.get_attribute("data-metric") == metric
        assert tile.locator(".duel-half").count() == 2 and tile.locator(".duel-diff").count() == 1
        # The two values written on the tile are those of the model, and the indicator agrees with them.
        shown = tile.locator(".duel-half .pc-value").all_inner_texts()
        expected = page.evaluate(
            """(id) => { const P = window.VolleyCoachParts, V = window.VolleyPlayer, U = window.VolleyPlayerUI, C = P.C;
              const m = n => V.stats(C.data, n, {kind: 'match'}).metrics[id];
              const a = m(C.duel.left.playerId), b = m(C.duel.right.playerId), d = window.VolleyDuel.difference(a, b);
              return [[U.valueText(a), U.valueText(b)], d.kind, d.higher, d.chevrons]; }""",
            metric,
        )
        # A side without data shows « – » (UI-PLAYER-CARD-133), never a zero.
        assert [s.strip() for s in shown] == ["–" if v == "NA" else v for v in expected[0]], (metric, shown, expected)
        diff = tile.locator(".duel-diff")
        assert f"diff-{expected[1]}" in diff.get_attribute("class")
        chev = diff.locator(".chev")
        if expected[1] == "diff":
            glyph = "◀" if expected[2] == "A" else "▶"
            assert chev.inner_text() == glyph * expected[3], (metric, chev.inner_text(), expected)
        else:
            assert chev.count() == 0
        # One chart with the two curves, A solid and B dashed, and its legend.
        assert tile.locator(".duel-curve").count() == 1
    if page.locator("svg.duel-curve").count():  # a chart with data: its legend names the two line styles
        assert "A (trait plein)" in page.locator(".duel-legend").first.inner_text()
    assert errors == []
    page.close()


def test_k2_rows_k3_folded_and_the_attack_panels_of_both_players(browser):
    page, errors = _launch(browser, period="match")
    assert page.locator(".pc-tier-k2 .duel-row").count() >= 1
    row = page.locator(".duel-row").first
    assert row.evaluate("e => e.getBoundingClientRect().height") >= 50
    assert row.locator(".bar-a").count() == 1 and row.locator(".bar-b").count() == 1 and row.locator(".duel-mid .duel-diff").count() == 1
    # K3 is folded by default and opens with its toggle (-136).
    assert page.locator(".pc-tier-k3 .duel-row").count() == 0
    page.locator("[data-duel-k3]").click()
    assert page.locator(".pc-tier-k3 .duel-row").count() >= 1
    page.locator("[data-duel-k3]").click()
    assert page.locator(".pc-tier-k3 .duel-row").count() == 0
    # Two tabs, each panel holds the two players, told apart by their letter.
    assert page.locator(".duel-tabs [data-duel-tab]").all_inner_texts() == ["Attaque par zone", "Attaque sous pression"]
    assert page.locator(".duel-tab-panel .pc-owner").count() == 2
    assert [o.strip()[:1] for o in page.locator(".duel-tab-panel .pc-owner").all_inner_texts()] == ["A", "B"]
    page.locator('[data-duel-tab="pressure"]').click()
    assert page.locator(".duel-tab-panel .pc-pressure-row").count() >= 2 and page.locator(".duel-tab-panel .pc-owner").count() == 2
    assert errors == []
    page.close()


def test_the_duel_gives_no_verdict_and_back_returns_to_the_roster(browser):
    page, errors = _launch(browser, period="match")
    text = page.locator(".duel-view").inner_text().lower()
    for word in ("avantage", "meilleur", "recommandé", "remplacer", "score"):
        assert word not in text, word
    page.locator("[data-duel-back]").click()
    page.wait_for_timeout(150)
    assert page.locator(".rs-view").is_visible() and page.locator(".rs-slot1").count() == 1
    assert errors == []
    page.close()


def test_the_duel_fits_an_ipad_in_portrait_without_horizontal_scroll(browser):
    page, errors = _launch(browser, {"width": 820, "height": 1180}, period="match")
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert page.locator(".duel-tile").count() == 3 and page.locator(".duel-half").count() == 6
    assert errors == []
    page.close()
