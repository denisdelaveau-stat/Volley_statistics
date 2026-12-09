"""Coach View « Duel de poste » (UI-PLAYER-CARD 4.15, docs/specs/UI-COACH-DUEL.md): the player sheet in two columns for two
players of the same position, from the roster; K1 tiles with the two halves, the difference indicator and one chart, K2 and
K3 rows with mirrored bars, the two attack panels, no verdict."""
from helpers import open_reference
from test_coach_consistency import V1, open_coach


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


def test_identity_cards_read_the_presence_of_each_player(browser):
    # UI-COACH-DUEL-13: « Sur le terrain », « Sur le banc » or « Indisponible » under each identity card.
    page, errors = _launch(browser)
    labels = page.locator("[data-duel-presence]")
    assert labels.count() == 2
    assert set(labels.evaluate_all("x => x.map(e => e.dataset.duelPresence)")) <= {"court", "bench", "out"}
    assert all(t.strip() for t in labels.all_inner_texts())
    assert not errors


def test_k1_tiles_show_the_two_halves_the_difference_and_follow_the_model(browser):
    page, errors = _launch(browser, period="match")
    ids = page.evaluate(
        "() => { const P = window.VolleyCoachParts, V = window.VolleyPlayer, p = P.playerInfo(P.C.data.match, P.C.duel.left.playerId);"
        " return V.tiers(p.position).K1; }"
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
    if page.locator("[data-duel-k3]").count():  # K3 is empty for a position without a detail indicator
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


def _open_detail(page, selector):
    page.locator(selector).first.click()
    page.wait_for_timeout(150)


def test_the_detail_panel_opens_on_a_tap_and_closes_four_ways(browser):
    """UI-COACH-DUEL-87, -87b, -88, -89: a tap on a K1 tile opens a sheet with the figures of the two players, the
    reference, the gap, the sample and the trend; ✕, the dimmed page, Escape and the second tap close it, and the focus
    comes back to the tile."""
    page, errors = _launch(browser, period="match")
    tile = ".duel-tile[data-duel-detail]"
    metric = page.locator(tile).first.get_attribute("data-duel-detail")
    assert page.locator(".duel-detail").count() == 0
    _open_detail(page, tile)
    panel = page.locator(".duel-detail")
    assert panel.is_visible() and panel.get_attribute("role") == "dialog"
    assert page.locator(f'{tile}[data-duel-detail="{metric}"]').first.get_attribute("class").count("duel-open") == 1
    title = page.locator("#duelDetailTitle").inner_text()
    assert title.endswith("· MATCH") and "A ·" not in title, title
    assert [h.split(" ·")[0] for h in panel.locator("thead th").all_inner_texts()[1:]] == ["A", "B"]
    labels = panel.locator("tbody th").all_inner_texts()
    assert labels[0] == "Valeur" and "Repère staff" in labels and "Écart au repère" in labels
    assert "Échantillon" in labels and "Tendance" in labels, labels
    if metric == "attackEfficiency":
        assert "Kill % / faute %" in labels
    # The close button is 44 px and takes the focus; ✕ closes and the focus returns to the tile.
    close = page.locator(".duel-detail-x")
    box = close.bounding_box()
    assert box["width"] >= 44 and box["height"] >= 44
    assert page.evaluate("document.activeElement.className") == "duel-detail-x"
    close.click()
    page.wait_for_timeout(150)
    assert page.locator(".duel-detail").count() == 0
    assert page.evaluate("document.activeElement.dataset.duelDetail") == metric
    # Escape, the dimmed page and Enter on the tile.
    page.keyboard.press("Enter")
    page.wait_for_timeout(150)
    assert page.locator(".duel-detail").is_visible()
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)
    assert page.locator(".duel-detail").count() == 0
    _open_detail(page, tile)
    page.locator(".duel-scrim").click(position={"x": 5, "y": 5})
    page.wait_for_timeout(150)
    assert page.locator(".duel-detail").count() == 0
    assert errors == []
    page.close()


def test_a_workload_indicator_shows_only_its_figures_and_the_sample(browser):
    """UI-COACH-DUEL-87b: an indicator without a staff reference (a share of the team's actions) has no reference,
    gap or trend row."""
    page, errors = _launch(browser, period="match")
    page.locator('[data-duel-tab], .duel-row[data-duel-detail]').first.wait_for()
    ids = page.locator(".duel-row[data-duel-detail], .duel-tile[data-duel-detail]").evaluate_all("x => x.map(e => e.dataset.duelDetail)")
    workload = [i for i in ids if i in ("attackInvolvement",)]
    performance = [i for i in ids if i not in workload]
    assert performance, ids
    if workload:
        _open_detail(page, f'[data-duel-detail="{workload[0]}"]')
        labels = page.locator(".duel-detail tbody th").all_inner_texts()
        assert "Repère staff" not in labels and "Tendance" not in labels and "Échantillon" in labels, labels
        page.keyboard.press("Escape")
        page.wait_for_timeout(150)
    assert errors == []
    page.close()


def test_the_launch_payload_has_two_players_of_one_position_and_nothing_is_stored(browser):
    """UI-COACH-DUEL-02, -04, -159: the launch carries the screen, the position, the two slots and the period; the
    Duel compares two players of the same position and writes nothing (no storage key is created or changed)."""
    page, errors = open_coach(browser, {"width": 1180, "height": 820})
    page.locator('[data-coach-tab="roster"]').click()
    page.wait_for_timeout(120)
    snapshot = "() => JSON.stringify([Object.entries(localStorage).sort(), Object.entries(sessionStorage).sort()])"
    before = page.evaluate(snapshot)
    ids = page.locator(".rs-body").evaluate_all("x => x.map(e => e.dataset.rosterPlayer)")
    positions = dict(zip(ids, page.locator(".rs-pos").all_inner_texts()))
    a, b = [(a, b) for a in ids for b in ids if a < b and positions[a] == positions[b]][0]
    page.locator(f'[data-roster-select="{a}"]').click()
    page.locator(f'[data-roster-select="{b}"]').click()
    page.locator("[data-roster-launch]").click()
    page.wait_for_timeout(200)
    duel = page.evaluate("window.VolleyCoachParts.C.duel")
    assert duel["screen"] == "DUEL" and duel["period"] in ("CURRENT_SET", "MATCH", "RECENT")
    assert (duel["left"]["slot"], duel["right"]["slot"]) == ("LEFT", "RIGHT")
    assert {duel["left"]["playerId"], duel["right"]["playerId"]} == {a, b}
    ours = page.evaluate(
        "ids => ids.map(i => window.VolleyCoachParts.playerInfo(window.VolleyCoachParts.C.data.match, i).position)",
        [duel["left"]["playerId"], duel["right"]["playerId"]],
    )
    assert ours[0] == ours[1] and ours[0].lower() == duel["position"].lower()
    # Changing B, the period and the tab writes nothing either.
    page.locator('[data-duel-tab="pressure"]').click()
    page.locator('.duel-tools [data-period="match"]').click()
    page.wait_for_timeout(150)
    assert page.evaluate(snapshot) == before
    assert errors == []
    page.close()


def test_one_player_alone_launches_with_the_default_mate(browser):
    # UI-COACH-DUEL-11: a single selected player is paired with the first bench player of the position (ascending number);
    # a bench player opened alone takes the right slot, against the player on court.
    page, errors = open_coach(browser, {"width": 1180, "height": 820})
    page.locator('[data-coach-tab="roster"]').click()
    page.wait_for_timeout(120)
    ids = page.locator(".rs-body").evaluate_all("x => x.map(e => e.dataset.rosterPlayer)")
    launched = 0
    for pid in ids:
        page.locator(f'[data-roster-select="{pid}"]').click()
        if page.locator("[data-roster-launch]").is_enabled():
            page.locator("[data-roster-launch]").click()
            page.wait_for_timeout(200)
            duel = page.evaluate("window.VolleyCoachParts.C.duel")
            assert duel["left"]["playerId"] != duel["right"]["playerId"]
            assert pid in (duel["left"]["playerId"], duel["right"]["playerId"])
            presences = page.locator("[data-duel-presence]").evaluate_all("x => x.map(e => e.dataset.duelPresence)")
            assert presences[0] == "court" or presences[1] == "court"
            launched += 1
            page.locator("[data-duel-back]").click()
            page.wait_for_timeout(150)
            page.locator(f'[data-roster-select="{pid}"]').click()  # the selection is kept: clear it
        else:
            page.locator(f'[data-roster-select="{pid}"]').click()
    assert launched >= 1 and not errors


def test_the_attack_detail_adds_the_position_fields_after_reception_and_transition(browser):
    # UI-COACH-DUEL-90 (attack): the panel of the attack indicator adds the rows « Après réception » and « Transition ».
    page, errors = _launch(browser)
    page.locator('[data-duel-detail="attackEfficiency"]').first.click()
    page.wait_for_timeout(150)
    rows = page.locator(".duel-detail tbody th").all_inner_texts()
    assert "Après réception" in rows and "Transition" in rows, rows
    page.locator(".duel-detail-x").click()
    # Another indicator has no such rows.
    other = page.locator(".duel-tile[data-duel-detail]:not([data-duel-detail=attackEfficiency])").first
    other.click()
    page.wait_for_timeout(150)
    assert "Après réception" not in page.locator(".duel-detail tbody th").all_inner_texts()
    assert not errors


def test_a_setter_duel_replaces_the_attack_tab_by_the_distribution(browser):
    # UI-COACH-DUEL-100: « Où ils distribuent », neutral segments by role of the next hitter with the sample. The reference
    # has a single setter, so the same one fills both slots here.
    page, errors = open_reference(browser, {"width": 1180, "height": 820})
    page.evaluate(
        "() => { const C = window.VolleyCoachParts.C; C.duel = { screen: 'DUEL', position: 'S', left: { playerId: '4', slot: 'LEFT' }, "
        "right: { playerId: '4', slot: 'RIGHT' }, period: 'MATCH' }; C.period = 'match'; C.view = 'duel'; window.VolleyCoachParts.render(); }"
    )
    page.wait_for_timeout(200)
    assert page.locator('[data-duel-tab="distribution"]').inner_text() == "Où ils distribuent"
    assert page.locator('[data-duel-tab="zones"]').count() == 0
    sides = page.locator("[data-duel-dist]")
    assert sides.count() == 2
    assert "passes suivies" in sides.first.inner_text()
    assert page.locator("[data-duel-dist] li").count() >= 2
    assert not errors


def test_a_live_update_computes_the_open_page_again_and_keeps_its_state(browser):
    # UI-COACH-DUEL-93 / -96 and UI-COACH-ANALYSIS-89 / -91: the page is recomputed on a live change; the pair, the order of
    # the sides, the period and the open detail panel stay.
    page, errors = open_coach(browser, {"width": 1180, "height": 820})
    # The live match of the capture (not a replayed file: a replay is never updated).
    page.evaluate(
        "raw => { sessionStorage.clear(); localStorage.setItem('volleyCapture.match.v1', JSON.stringify(raw.match));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(raw.events)); }",
        V1,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(200)
    page.locator('[data-coach-tab="roster"]').click()
    page.wait_for_timeout(120)
    ids = page.locator(".rs-body").evaluate_all("x => x.map(e => e.dataset.rosterPlayer)")
    positions = dict(zip(ids, page.locator(".rs-pos").all_inner_texts()))
    a, b = [(a, b) for a in ids for b in ids if a < b and positions[a] == positions[b]][0]
    page.locator(f'[data-roster-select="{a}"]').click()
    page.locator(f'[data-roster-select="{b}"]').click()
    page.locator("[data-roster-launch]").click()
    page.wait_for_timeout(200)
    page.locator('[data-period="match"]').click()
    page.wait_for_timeout(150)
    page.locator(".duel-tile[data-duel-detail]").first.click()
    page.wait_for_timeout(150)
    before = page.evaluate("JSON.stringify(window.VolleyCoachParts.C.duel)")
    letters = page.locator(".duel-letter").all_inner_texts()
    page.evaluate("document.querySelector('.duel-view').dataset.old = '1'")
    page.evaluate("document.dispatchEvent(new CustomEvent('volleylive:data-changed'))")
    page.wait_for_timeout(500)
    assert page.locator(".duel-view[data-old]").count() == 0, "the page was computed again"
    assert page.evaluate("JSON.stringify(window.VolleyCoachParts.C.duel)") == before
    assert page.locator(".duel-letter").all_inner_texts() == letters
    assert page.locator(".duel-detail").count() == 1
    assert page.locator("[data-period=match].active, [data-period=match][aria-pressed=true]").count() >= 1
    assert not errors
