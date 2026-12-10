"""Coach View « Duel de poste » (UI-PLAYER-CARD 4.15, docs/specs/UI-COACH-DUEL.md): two players of the same position on
the same charts, from the roster; compact cards, section shortcuts, one card per indicator with both curves, attack,
zones, setting, reception, service, moments of the score and sets; no verdict."""
import pytest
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
    assert page.locator(".duel-side .duel-figures b").count() == 6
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
        " const t = V.tiers(p.position); return t.K1.concat(t.K2, t.K3); }"
    )
    tiles = page.locator(".duel-tile")
    assert tiles.count() == len(ids)
    for i, metric in enumerate(ids):
        tile = tiles.nth(i)
        assert tile.get_attribute("data-metric") == metric
        assert tile.locator(".duel-half").count() == 2 and tile.locator(".duel-diff").count() == 1
        # The two values written on the tile are those of the model, and the difference agrees with them.
        shown = tile.locator(".duel-half .pc-value").all_inner_texts()
        expected = page.evaluate(
            """(id) => { const P = window.VolleyCoachParts, V = window.VolleyPlayer, U = window.VolleyPlayerUI, C = P.C;
              const m = n => V.stats(C.data, n, {kind: 'match'}).metrics[id];
              const a = m(C.duel.left.playerId), b = m(C.duel.right.playerId), d = window.VolleyDuel.difference(a, b);
              return [[U.valueText(a), U.valueText(b)], d.kind, d.higher, a.kind]; }""",
            metric,
        )
        # A side without data shows « NA » (UI-PLAYER-CARD-133), never a zero.
        assert [x.strip() for x in shown] == expected[0], (metric, shown, expected)
        diff = tile.locator(".duel-diff")
        assert f"diff-{expected[1]}" in diff.get_attribute("class")
        # The letter of the higher player stands over the gap.
        key = diff.locator(".duel-letter-s")
        if expected[1] == "diff":
            assert key.inner_text() == expected[2], (metric, key.inner_text(), expected)
        else:
            assert key.count() == 0
        # One chart with the two curves (a workload indicator has none).
        assert tile.locator(".duel-curve").count() == (0 if expected[3] == "WORKLOAD" else 1)
    if page.locator("svg.duel-curve").count():  # a chart with data: its legend names the two line styles
        assert "A (trait plein)" in page.locator(".duel-legend").first.inner_text()
    assert errors == []
    page.close()


def test_the_sections_follow_the_position_and_hold_both_players(browser):
    page, errors = _launch(browser, period="match")
    role = page.evaluate(
        "() => { const P = window.VolleyCoachParts; return P.normalizedRole(P.playerInfo(P.C.data.match, P.C.duel.left.playerId).position); }"
    )
    expected = ["indicators"]
    if role in ("opp", "oh", "mb"):
        expected += ["attack", "zones"]
    if role == "setter":
        expected += ["setting"]
    if role in ("libero", "oh"):
        expected += ["reception"]
    if role != "libero":
        expected += ["service"]
    expected += ["moments", "match"]
    assert page.locator(".duel-sec").evaluate_all("x => x.map(e => e.dataset.duelSec)") == expected
    # One shortcut per section, under the two cards.
    jumps = page.locator(".duel-view .coach-jumps [data-jump]")
    assert jumps.evaluate_all("x => x.map(e => e.dataset.jump)") == ["#duel-" + x for x in expected]
    assert page.locator(".duel-pair").bounding_box()["y"] < jumps.first.bounding_box()["y"]
    # Both players everywhere: two bars per group, two lines per zone, two piles per box.
    for group in page.locator("[data-duel-group]").all():
        assert group.locator(".duel-bar.a").count() == 1 and group.locator(".duel-bar.b").count() == 1
    for cell in page.locator(".duel-cell:not(.off)").all():
        assert cell.locator("[data-duel-line]").evaluate_all("x => x.map(e => e.dataset.duelLine)") == ["A", "B"]
    assert page.locator("[data-duel-moment]").count() == 4
    assert page.locator("[data-duel-moment] [data-duel-balance]").count() == 8
    assert errors == []
    page.close()


def test_the_figures_of_the_attack_follow_the_situation_touched(browser):
    page, errors = _launch(browser, period="match")
    if not page.locator('[data-duel-chart="rotation"]').count():
        page.close()
        return
    chart = page.locator('[data-duel-chart="rotation"]')
    assert chart.locator(".duel-picked strong").inner_text() == "P1"
    chart.locator('[data-duel-pick="rotation:4"]').click()
    page.wait_for_timeout(150)
    assert chart.locator(".duel-picked strong").inner_text() == "P4"
    assert chart.locator('[data-duel-pick="rotation:4"]').get_attribute("aria-pressed") == "true"
    assert page.evaluate("document.activeElement.dataset.duelPick") == "rotation:4"
    assert errors == []
    page.close()


def test_the_names_follow_the_shortcuts_once_the_cards_are_scrolled_away(browser):
    page, errors = _launch(browser, period="match")
    assert not page.locator(".duel-stuck").is_visible()
    page.locator('[data-jump="#duel-match"]').click()
    page.wait_for_timeout(300)
    names = page.locator(".duel-stuck")
    assert names.is_visible()
    assert [x.strip()[:1] for x in names.locator(".duel-who").all_inner_texts()][0] == "A"
    assert names.locator("[data-duel-change-bar]").count() == 1
    assert errors == []
    page.close()


@pytest.mark.parametrize("theme", ["night", "carbon", "light", "intense"])
def test_the_two_players_keep_their_own_colour_in_every_theme(browser, theme):
    page, errors = _launch(browser, period="match")
    page.evaluate("t => window.VolleyTheme.set(t)", theme)
    page.wait_for_timeout(150)
    colour = "e => getComputedStyle(e).backgroundColor"
    a = page.locator(".duel-left .duel-letter").evaluate(colour)
    b = page.locator(".duel-right .duel-letter").evaluate(colour)
    light = theme in ("light", "intense")
    assert a == ("rgb(11, 31, 58)" if light else "rgb(244, 248, 255)"), (theme, a)
    assert b == ("rgb(224, 0, 122)" if light else "rgb(255, 46, 166)"), (theme, b)
    # The bars and the letters of the tiles use the same pair.
    for key, expected in (("a", a), ("b", b)):
        assert page.locator(f".duel-half .duel-{key}-key").first.evaluate(colour) == expected
    assert errors == []
    page.close()


def test_the_duel_gives_no_verdict_and_back_returns_to_the_roster(browser):
    page, errors = _launch(browser, period="match")
    text = page.locator(".duel-view").inner_text().lower()
    for word in ("avantage", "meilleur", "recommandé", "remplacer", "score global", "note"):
        assert word not in text, word
    page.locator("[data-duel-back]").click()
    page.wait_for_timeout(150)
    assert page.locator(".rs-view").is_visible() and page.locator(".rs-slot1").count() == 1
    assert errors == []
    page.close()


def test_the_duel_fits_an_ipad_in_portrait_without_horizontal_scroll(browser):
    page, errors = _launch(browser, {"width": 820, "height": 1180}, period="match")
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert page.locator(".duel-half").count() == 2 * page.locator(".duel-tile").count()
    # The two players are side by side, never one under the other, and « Changer B » stays between them.
    a, b = [x.bounding_box() for x in page.locator(".duel-side").all()]
    assert a["y"] == b["y"] and a["x"] + a["width"] <= b["x"]
    pick = page.locator(".duel-vs select").bounding_box()
    assert a["x"] + a["width"] <= pick["x"] and pick["x"] + pick["width"] <= b["x"]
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
    page.locator('.duel-tile[data-duel-detail]').first.wait_for()
    ids = page.locator(".duel-tile[data-duel-detail]").evaluate_all("x => x.map(e => e.dataset.duelDetail)")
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
    # Changing B, the period and the situation touched writes nothing either.
    page.locator("[data-duel-pick]").last.click()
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


def test_a_setter_duel_replaces_the_attack_by_the_distribution(browser):
    # UI-COACH-DUEL-100: « Où ils distribuent », who gets the ball after each kind of first ball. The reference has a
    # single setter, so the same one fills both slots here.
    page, errors = open_reference(browser, {"width": 1180, "height": 820})
    page.evaluate(
        "() => { const C = window.VolleyCoachParts.C; C.duel = { screen: 'DUEL', position: 'S', left: { playerId: '4', slot: 'LEFT' }, "
        "right: { playerId: '4', slot: 'RIGHT' }, period: 'MATCH' }; C.period = 'match'; C.view = 'duel'; window.VolleyCoachParts.render(); }"
    )
    page.wait_for_timeout(200)
    section = page.locator('[data-duel-sec="setting"]')
    assert section.locator("h2").inner_text() == "Où ils distribuent"
    assert page.locator('[data-duel-sec="attack"], [data-duel-sec="zones"]').count() == 0
    assert section.locator("[data-duel-situation]").count() == 3
    assert "passes" in section.locator(".duel-after").first.inner_text()
    assert section.locator("[data-duel-group]").count() >= 9
    assert not errors


def test_a_live_update_computes_the_open_page_again_and_keeps_its_state(browser):
    # UI-COACH-DUEL-93 / -96: the page is recomputed on a live change; the pair, the order of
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
