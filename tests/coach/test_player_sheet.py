"""Player sheet (PLAYER FOCUS) of UI-PLAYER-CARD, step 3: the list of the indicators of the position,
the period selector and the figures of the player model (docs/specs/UI-PLAYER-CARD.md, 4.9 and 4.14)."""
from __future__ import annotations

import copy
import json
import re
from pathlib import Path

from helpers import APP_URI
from capture_v1 import capture_v1

UI_LANGUAGE = "en"

ROOT = Path(__file__).resolve().parents[2]
V2_FIXTURE = json.loads((ROOT / "statistics/data/match_record_reference.json").read_text(encoding="utf-8"))
V1_REFERENCE = capture_v1()


def _open(browser, raw, viewport=None):
    page = browser.new_page(viewport=viewport or {"width": 1180, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        """raw => {
          localStorage.clear(); sessionStorage.clear();
          sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw));
          sessionStorage.setItem('volleyAnalysis.replay.source.v1', 'acceptance.json');
        }""",
        raw,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.locator('[data-coach-tab="live-court"]').click()
    return page, errors


def _fixture():
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    return fixture


def test_a_match_in_progress_marks_its_rotation_and_phase(browser):
    """The rotation in progress is « LIVE » and the court says serving side while the match goes on; the « Per set »
    efficiency of the attack takes the colour of the limits of the position."""
    # The fixture is a finished 3-0 match: keep its first set only, a match still in progress.
    raw = _fixture()
    raw["match"]["status"] = raw["match"]["lifecycleStatus"] = "IN_PROGRESS"
    for key in ("rallies", "events", "sets", "lineups"):
        raw[key] = [x for x in raw[key] if x.get("setNumber", 1) == 1]
    page, errors = _open(browser, raw)
    page.locator('[data-live-player="12"]').click()
    assert page.locator(".at-axis.live").count() == 1
    assert page.locator(".focus-position-card p").inner_text() in ("Receiving", "Attacking")
    page.locator(".sheet-tools button", has_text="MATCH").first.click()
    for cell in page.locator(".at-split td.eff").all():
        assert any(c.startswith("band-") for c in cell.get_attribute("class").split())
    assert errors == []
    page.close()


def test_the_sheet_lists_the_indicators_of_the_position_in_one_list(browser):
    page, errors = _open(browser, _fixture())
    for number in page.locator("[data-live-player]").evaluate_all("x => x.map(e => e.dataset.livePlayer)"):
        page.evaluate("window.VolleyCoach.open('live-court')")
        page.locator(f'[data-live-player="{number}"]').click()
        ids = page.evaluate(
            "n => { const P = window.VolleyCoachParts; return window.VolleyPlayer.indicators(P.playerInfo(P.C.data.match, n).position); }",
            number,
        )
        # One list, the main indicator first, no K1 / K2 / K3 and no fold.
        assert page.locator(".pc-indicators .pc-tier-head").count() == 0, number
        listed = page.locator(".pc-indicators [data-metric]").evaluate_all("x => x.map(e => e.dataset.metric)")
        assert listed[: len(ids)] == ids, (number, listed, ids)
        assert page.locator(".pc-tier").count() == 1 and page.locator("[data-sheet-k3], .pc-tier-badge").count() == 0
        assert "K1" not in page.locator(".sheet-sections").inner_text()
        # Every indicator offered carries a curve, the involvement included (product owner, 2026-12-09).
        assert page.locator(".pc-indicators .pc-tile-k1").count() >= 1
        assert page.locator(".pc-indicators .pc-tile-k2").count() == 0 and page.locator('[data-metric="defensiveInvolvement"]').count() == 0
        if "attackInvolvement" in ids:
            assert page.locator('.pc-indicators [data-metric="attackInvolvement"] .focus-curve').count() == 1
            assert page.locator('.pc-indicators [data-metric="attackInvolvement"] .line.second').count() <= 1  # the second curve: all the attacks
    assert errors == []
    page.close()


def test_period_selector_changes_the_figures_and_the_header(browser):
    page, errors = _open(browser, V1_REFERENCE)
    page.locator("[data-live-player]").first.click()
    number = page.evaluate("window.VolleyCoachParts.C.player")
    scopes = {"set": None, "match": {"kind": "match"}, "last10": {"kind": "last10"}}
    current = page.evaluate("window.VolleyCoachParts.C.data.match.currentSet")
    scopes["set"] = {"kind": "set", "set": current}
    for key, scope in scopes.items():
        page.locator(f'[data-sheet-scope="{key}"]').click()
        assert page.locator(f'[data-sheet-scope="{key}"]').get_attribute("aria-pressed") == "true"
        assert page.locator('.sheet-period [aria-pressed="true"]').count() == 1
        model = page.evaluate(
            "([n, s]) => window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, n, s)", [number, scope]
        )
        mini = page.locator(".focus-player-mini b").all_inner_texts()
        assert mini[:2] == [str(model["points"]), str(model["errors"])], (key, mini, model["points"], model["errors"])
        assert page.locator(f'[data-sheet-scope="{key}"]').evaluate("e => e.getBoundingClientRect().height") >= 28
    assert page.locator('[data-sheet-scope="set"]').inner_text().startswith(f"SET {current}")
    assert errors == []
    page.close()


def test_live_court_cards_and_the_sheet_show_the_same_model_figures(browser):
    """UI-PLAYER-CARD-04, -89: LIVE COURT and the sheet read the same model (set in progress)."""
    page, errors = _open(browser, _fixture())
    numbers = page.locator("[data-live-player]").evaluate_all("x => x.map(e => e.dataset.livePlayer)")
    for number in numbers:
        page.evaluate("window.VolleyCoach.open('live-court')")
        card = page.locator(f'[data-live-player="{number}"] .live-mini b').all_inner_texts()
        page.locator(f'[data-live-player="{number}"]').click()
        sheet = page.locator(".focus-player-mini b").all_inner_texts()
        assert card == sheet, (number, card, sheet)
    assert errors == []
    page.close()


def test_a_skill_not_offered_for_the_position_is_listed_with_its_counts(browser):
    """UI-PLAYER-CARD-103: an indicator the position does not offer, with actions of that skill, closes the list (N/A
    in grey, or coloured when DOM-THRESHOLDS still evaluates it)."""
    raw = copy.deepcopy(V1_REFERENCE)
    # The libero #01 attacks once (attack has no rule for a libero: N/A) and the middle blocker #10 receives once
    # (evaluated with the setter benchmark, DOM-THRESHOLDS).
    for number, action in ((1, "attack"), (10, "reception")):
        extra = dict(raw["events"][0])
        extra.update({"id": f"extra-{number}", "player": number, "action": action, "result": "continue", "winningTeam": None})
        raw["events"].insert(0, extra)
    page, errors = _open(browser, raw)
    data = page.evaluate(
        """() => { const P = window.VolleyCoachParts, V = window.VolleyPlayer;
          return P.teamPlayers(P.C.data.match).map(p => { const s = V.stats(P.C.data, p.number, {kind: 'match'});
            return {number: p.number, extra: ['attackEfficiency', 'receptionQuality', 'defenceQuality', 'serveEffectiveness', 'blockImpact']
              .filter(id => !s.metrics[id].offered && (s.metrics[id].counts.n || s.metrics[id].blocks))
              .map(id => ({id, evaluated: s.metrics[id].evaluated}))}; }).filter(x => x.extra.length); }"""
    )
    found = {(p["number"], e["id"], e["evaluated"]) for p in data for e in p["extra"]}
    assert (1, "attackEfficiency", False) in found and (10, "receptionQuality", True) in found, found
    for player in data:
        page.evaluate("n => { const C = window.VolleyCoachParts.C; C.player = n; window.VolleyCoach.open('player-focus'); }", player["number"])
        page.locator('[data-sheet-scope="match"]').click()
        for extra in player["extra"]:
            row = page.locator(f'.pc-indicators [data-metric="{extra["id"]}"]')
            assert row.count() == 1, (player, extra)
            if not extra["evaluated"]:
                assert row.locator(".pc-status").inner_text() == "N/A"
                assert "pc-tile-na" in row.get_attribute("class")
    assert errors == []
    page.close()


def _title(page):
    import re

    return "#" + re.search(r"#(\d+)", page.locator(".focus-player-card").inner_text()).group(1).zfill(2)


def test_every_entry_point_opens_the_right_player(browser):
    """UI-PLAYER-CARD-58, -59, -68, -70 to -75: each entry point opens the sheet of that player and never another one
    (a substitute included), ‹ › follow the list of origin, « ← Back » returns to the origin with its scroll."""
    page, errors = _open(browser, V1_REFERENCE, {"width": 1180, "height": 820})
    # « Équipe », every player: the sheet opens on him, #6 (substitute of set 2) included.
    page.evaluate("window.VolleyCoach.open('roster')")
    rows = page.locator(".rs-body").evaluate_all("x => x.map(e => e.dataset.rosterPlayer)")
    assert "6" in rows

    def open_sheet(number):  # a tap selects the card, « Fiche joueur » opens it
        page.locator(f'.rs-body[data-roster-player="{number}"]').click()
        page.locator(".rs-sheet").click()

    for number in rows:
        open_sheet(number)
        assert _title(page).startswith("#" + number.zfill(2)), (number, _title(page))
        page.locator("[data-focus-court]").click()
        page.locator(f'.rs-body[data-roster-player="{number}"]').click()  # unselect
    # ‹ › move through the rows in their order, and wrap around.
    open_sheet(rows[0])
    page.locator("[data-focus-next]").click()
    assert _title(page).startswith("#" + rows[1].zfill(2))
    page.locator("[data-focus-prev]").click()
    page.locator("[data-focus-prev]").click()
    assert _title(page).startswith("#" + rows[-1].zfill(2))
    # Back restores the scroll of the origin.
    page.locator("[data-focus-court]").click()
    page.locator(f'.rs-body[data-roster-player="{rows[0]}"]').click()  # unselect
    page.set_viewport_size({"width": 1180, "height": 420})
    last = page.locator(".rs-body").last
    last.scroll_into_view_if_needed()
    before = page.evaluate("document.getElementById('coachScreen').scrollTop")
    assert before > 0
    last.click()
    page.locator(".rs-sheet").click()
    page.locator("[data-focus-court]").click()
    page.wait_for_timeout(150)
    # The click may scroll the card clear of the sticky action bar first: the origin scroll is restored, not reset.
    assert page.evaluate("document.getElementById('coachScreen').scrollTop") > 0
    page.set_viewport_size({"width": 1180, "height": 820})
    # « Vue coach »: a player named by a card opens that player (-74).
    page.evaluate("window.VolleyCoach.open('overview')")
    chip = page.locator(".ov-todo [data-open-player]").first
    number = chip.get_attribute("data-open-player")
    chip.click()
    assert _title(page).startswith("#" + number.zfill(2))
    page.locator("[data-focus-court]").click()
    assert page.locator(".ov-page").count() == 1
    # Synthèse: a row of « Joueurs » opens that player (-73).
    page.evaluate("window.VolleyCoach.open('set-summary')")
    row = page.locator(".ss-players tr[data-open-player]").first
    number = row.get_attribute("data-open-player")
    row.press("Enter")
    assert _title(page).startswith("#" + number.zfill(2))
    page.locator("[data-focus-court]").click()
    assert page.locator(".ss-players").count() == 1
    assert errors == []
    page.close()
    # Alertes (match with alerts naming players): a named player is a link to his sheet (-75).
    page, errors = _open(browser, V2_FIXTURE)
    page.evaluate("window.VolleyCoach.open('insights')")
    links = page.locator(".ci-player")
    assert links.count() > 0
    assert links.first.evaluate("e => e.getBoundingClientRect().height") >= 44
    number = links.first.get_attribute("data-open-player")
    links.first.click()
    assert _title(page).startswith("#" + number.zfill(2))
    page.locator("[data-focus-court]").click()
    assert page.locator(".ci-card").count() > 0
    assert errors == []
    page.close()


def _open_sheet(page, number, tab=None, scope=None):
    page.evaluate(
        "([n, tab, scope]) => { const P = window.VolleyCoachParts; window.VolleyCoach.open('roster');"
        " P.openPlayer(n, {origin: 'roster', tab: tab, scope: scope}); }",
        [number, tab, scope],
    )
    page.wait_for_timeout(120)


def test_the_parts_are_open_in_one_page_in_the_order_of_the_position(browser):
    """UI-PLAYER-CARD-61, -139: under the indicators, « Attaque » (OPP, OH, MB only),
    « Distribution » (setter), « Réception » (libero, OH) and « Service » (all but the libero), then « Impact » and « Match » are sections always open,
    one above the other in this order; there are no tab buttons."""
    page, errors = _open(browser, V1_REFERENCE)
    _open_sheet(page, 11)
    ids = lambda: page.locator(".sheet-tab-panel").evaluate_all("x => x.map(e => e.id)")
    assert ids() == ["sheetPanel-attack", "sheetPanel-reception", "sheetPanel-service", "sheetPanel-impact", "sheetPanel-match"]
    assert page.locator("[data-sheet-tab]").count() == 0
    assert page.locator(".sheet-section-title").all_inner_texts() == ["Attack", "Reception", "Service", "Impact", "Match"]
    tops = page.locator(".sheet-tab-panel").evaluate_all("x => x.map(e => e.getBoundingClientRect().top)")
    assert tops == sorted(tops)
    _open_sheet(page, 4)  # setter: « Distribution » instead of « Attaque »
    assert ids() == ["sheetPanel-setting", "sheetPanel-service", "sheetPanel-impact", "sheetPanel-match"]
    assert errors == []
    page.close()


def test_distribution_reception_and_service_are_graphs_of_the_player_model(browser):
    """UI-PLAYER-CARD-170 to -172: the setter's distribution by first ball (three bars that add up to the attacks),
    reception in six rotation columns (OH, libero) and service by set (aces up, errors down, plural of the aces)."""
    demo = json.loads((ROOT / "statistics/data/match_demo_v4.json").read_text(encoding="utf-8"))
    page, errors = _open(browser, demo)

    def show(number):
        page.evaluate("window.VolleyCoach.open('live-court')")
        page.locator(f'[data-live-player="{number}"]').click()
        page.locator(".sheet-tools button", has_text="MATCH").first.click()
        return page.locator(".sheet-tab-panel").evaluate_all("x => x.map(e => e.id.split('-')[1])")

    assert show(7) == ["setting", "service", "impact", "match"]
    groups = page.locator(".sx-distribution .sx-group")
    assert groups.evaluate_all("x => x.map(e => e.dataset.group)") == ["good", "hard", "transition"]
    for group in groups.all():
        shares = group.locator(".sx-stack > *").evaluate_all("x => x.map(e => e.getBoundingClientRect().width)")
        total = group.locator(".sx-stack").evaluate("e => e.getBoundingClientRect().width")
        assert shares and abs(sum(shares) - total) < 20

    assert show(1) == ["reception", "impact", "match"]
    columns = page.locator(".sx-reception .sx-col")
    assert columns.evaluate_all("x => x.map(e => e.dataset.rotation)") == ["1", "2", "3", "4", "5", "6"]

    assert show(5) == ["attack", "service", "impact", "match"]
    sets = page.locator(".sx-service .sx-col")
    assert sets.evaluate_all("x => x.map(e => e.dataset.set)") == ["1", "2", "3", "4", "5"]
    text = page.locator(".sx-service").inner_text()
    # One pile per set, stacked by grade, then (aces + good) / serves and the number of serves.
    assert "(aces + good) / serves" in text and "Average" in text
    for column in sets.all():
        parts = column.locator(".sx-pile i").evaluate_all("x => x.map(e => +e.textContent)")
        assert f"serves: {sum(parts)}" in column.inner_text()
        assert column.locator(".sx-net").inner_text().endswith("%")
    for number in (7, 1, 5):
        show(number)
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert errors == []
    page.close()


def test_attack_tab_values_rotations_and_panels(browser):
    """UI-PLAYER-CARD-151 to -158 with the values of the former « Part & efficacité » page (UI-COACH-OPP): #09 (opposite) on the
    reference match, the rows labelled « Efficacité nette », the partial capture note, the two panels « not available »
    (decision D11), and no figure of the tiers repeated (no share / efficiency cards)."""
    page, errors = _open(browser, V1_REFERENCE, {"width": 1180, "height": 820})
    _open_sheet(page, 9, "attack", "match")
    panel = page.locator("#sheetPanel-attack")
    # The fixture records only decisive attacks: the note of UI-COACH-OPP-28 stays at the top of the tab.
    assert panel.locator(".at-coverage").count() == 1
    assert panel.locator(".at-coverage").evaluate("e => e.previousElementSibling.classList.contains('sheet-section-title')")
    # « Impact par rotation » (-161, -168): six columns, net efficiency above (colour of the OPP limits 30 / 20) and
    # share below, on scales that follow the values; a tap fills the band below.
    rows = page.evaluate("window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 9, {kind: 'match'}).perRotation")
    bands = page.evaluate(
        """() => window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 9, {kind: 'match'}).perRotation
          .filter(x => x.efficiency != null)
          .map(x => 'band-' + (x.small ? 'none' : window.VolleyPlayer.efficiencyBand('opp', x.efficiency * 100)))"""
    )
    axes = panel.locator(".at-axis")
    assert [axes.nth(i).locator(".at-axis-name").text_content()[:2] for i in range(6)] == ["P1", "P2", "P3", "P4", "P5", "P6"]
    assert panel.locator(".at-eff-bar").evaluate_all("x => x.map(e => e.classList[1])") == bands
    assert " ".join(panel.locator(".at-radar-legend").inner_text().split()).count("≥ 30 %") == 1
    cols = panel.locator(".at-cols")
    solid = [round(x["efficiency"] * 100) for x in rows if not x["small"] and x["efficiency"] is not None]
    top = int(cols.get_attribute("data-eff-max"))
    assert top == max(solid + [0]) or not any(solid), (solid, top)
    share = max(round((x["share"] or 0) * 100) for x in rows)
    assert int(cols.get_attribute("data-share-max")) == share
    assert axes.nth(0).locator(".at-axis-count").text_content() == "3 / 8 att."
    assert axes.nth(0).locator(".at-eff-value").text_content() == "+100 %"
    assert axes.nth(0).locator(".at-share-value").text_content() == "38 %"
    # Three sets won: the match is over, no rotation is « in progress » (-61).
    assert panel.locator(".at-axis.live").count() == 0
    assert page.locator(".focus-position-card p").inner_text() == "Match over"
    assert panel.locator(".at-axis.small").count() >= 1
    page.locator('.at-axis[data-sheet-rot="2"]').click()
    assert page.locator('.at-axis[data-sheet-rot="2"].sel').count() == 1
    page.locator('.at-axis[data-sheet-rot="1"]').focus()
    page.keyboard.press("Enter")
    detail = page.locator(".at-rot-detail")
    assert "3 / 8 team attacks · share 38 %" in detail.inner_text(), detail.inner_text()
    assert detail.locator(".at-key b.mine").inner_text() == "+100 %"
    assert detail.locator(".at-mix").inner_text().split()[:2] == ["3", "kills"]
    gap = 100 - round(rows[0]["othersEfficiency"] * 100)
    assert detail.locator(".at-key b.gap").inner_text().replace("−", "-").lstrip("+") == str(gap)
    assert "P1" in detail.locator(".at-reading").inner_text()
    # « Après réception / transition » (-169): two cards side by side; « Par set » keeps its table (period MATCH).
    cards = page.locator("#sheetPanel-attack .at-phase")
    assert cards.count() == 2
    boxes = [cards.nth(i).bounding_box() for i in range(2)]
    assert abs(boxes[0]["y"] - boxes[1]["y"]) < 1 and boxes[1]["x"] > boxes[0]["x"]
    phases = page.evaluate("window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 9, {kind: 'match'}).attackShare.byPhase")
    for i, key in enumerate(("sideOut", "transition")):
        x = phases[key]
        text = cards.nth(i).inner_text()
        assert f"{x['attempts']} / {x['team']} att." in text, text
        if x["efficiency"] is not None and x["othersEfficiency"] is not None:
            gap = round(x["efficiency"] * 100) - round(x["othersEfficiency"] * 100)
            assert cards.nth(i).locator(".at-key b.gap").inner_text().replace("−", "-").lstrip("+") == str(gap)
    assert page.locator("#sheetPanel-attack .at-split").count() == 1
    assert "NET EFF." in page.locator("#sheetPanel-attack .at-split thead").inner_text()
    # « Où il marque » (-153, -159, -160, product rule of 2026-12-05): zones inferred from the rotation for an OPP —
    # 4 → 4, 2 or 3 → 2, 5, 6 or 1 → 1; every attack of the period is in a zone; a drop-down list chooses the view:
    # where he scores (default), where he attacks in error, where he attacks without finishing the point.
    zones = page.locator("#sheetPanel-attack .pc-zones")
    assert "Zone inferred from the rotation" in zones.inner_text()
    model = page.evaluate("window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 9, {kind: 'match'})")["zones"]
    attempts = {z: model["z" + str(z)]["attempts"] for z in range(1, 7)}
    assert attempts[3] == attempts[5] == attempts[6] == 0
    total = page.evaluate("window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 9, {kind: 'match'}).attack.attempts")
    assert sum(attempts.values()) + model["unknown"] == total
    # Each zone holds all its information (product owner, 2026-12-06): one bar of three segments, green points, blue
    # in play, red faults (errors and blocked), each as wide as its count written inside; no view buttons.
    assert zones.locator("[data-zones-mode]").count() == 0
    for z in (1, 2, 4):
        x = model["z" + str(z)]
        if not x["attempts"]:
            continue
        cell = zones.locator(f'.pc-zone[data-zone="{z}"]')
        counts = {"point": x["kills"], "inplay": x["inPlay"], "fault": x["errors"] + x["blocked"]}
        segs = cell.locator(".pc-zone-bar i").evaluate_all("x => x.map(e => [e.className, e.textContent, e.style.flexGrow])")
        assert segs == [[k, str(v), str(v)] for k, v in counts.items() if v], (z, segs)
        # Only the counts: no zone number, no line of attempts; the bar fills the cell (product owner, 2026-12-06).
        assert cell.inner_text().split() == [str(v) for v in counts.values() if v], z
        assert cell.locator(".pc-zone-bar").evaluate("e => e.offsetHeight >= e.parentElement.clientHeight - 1")
    # The zones the rule never gives for an OPP (3, 5, 6) are greyed and empty; a zone without attack shows nothing.
    for z in (3, 5, 6):
        cell = page.locator(f'#sheetPanel-attack .pc-zone[data-zone="{z}"]')
        assert "off" in cell.get_attribute("class") and cell.inner_text().strip() == "", z
    assert "0 att." not in page.locator("#sheetPanel-attack .pc-zones").inner_text()
    # « Attaque sous pression » (-154, product rule of 2026-12-06): side-out attacks grouped by the result of the
    # reception before them, Point = good, Continue or Erreur = difficult; a group without attack shows nothing.
    pressure = page.evaluate("window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 9, {kind: 'match'}).pressure")
    panel = page.locator("#sheetPanel-attack .pc-pressure")
    assert panel.locator(".pc-unavailable").count() == 0
    for key in ("good", "difficult"):
        row = panel.locator(f'[data-pressure="{key}"]')
        n = pressure[key]["n"]
        if n:
            assert f"n = {n}" in row.inner_text()
            # One segment per outcome present, its percentage inside; the chip « Efficiency » in volleyball format.
            outcomes = [pressure[key][k] for k in ("point", "inPlay", "faultOrBlocked")]
            assert row.locator(".pc-pressure-bar i").count() == sum(1 for v in outcomes if v)
            # The chip « Efficiency » has exactly the height of the bar (product owner, 2026-12-06).
            heights = row.evaluate(
                "r => ['.pc-pressure-bar', '.pc-pressure-eff'].map(q => Math.round(r.querySelector(q).getBoundingClientRect().height))"
            )
            assert heights[0] == heights[1], heights
            eff = pressure[key]["netEfficiency"]
            if n >= 3:
                expected = ("−" if eff < 0 else "") + ("%.2f" % (round(abs(eff)) / 100)).lstrip("0")
                assert row.locator(".pc-pressure-eff b").inner_text() == expected
        else:
            assert row.locator(".pc-pressure-bar").count() == 0 and "n =" not in row.inner_text()
    # A middle blocker attacks at the net: every attack is in zone 3.
    _open_sheet(page, 10, "attack", "match")
    zones = page.locator("#sheetPanel-attack .pc-zones").inner_text()
    assert "not available" not in zones
    assert page.locator("#sheetPanel-attack .pc-zones .pc-zone", has_text=re.compile(r"\d")).count() == 1
    _open_sheet(page, 9, "attack", "match")
    # No list of the 5 latest attacks (product owner, 2026-12-06).
    assert page.locator("#sheetPanel-attack .at-tokens, #sheetPanel-attack .at-last").count() == 0
    assert page.locator("#sheetPanel-attack .at-kpi, #sheetPanel-attack .at-chart").count() == 0
    for viewport in ({"width": 820, "height": 1180}, {"width": 1133, "height": 744}):
        page.set_viewport_size(viewport)
        page.wait_for_timeout(120)
        size = page.evaluate("() => { const s = document.getElementById('coachScreen'); return [s.scrollWidth, s.clientWidth]; }")
        assert size[0] <= size[1], (viewport, size)
    assert errors == []
    page.close()


def test_impact_tab_chart_overlay_cells_and_cursor(browser):
    """UI-PLAYER-CARD-140 to -149: the score-gap chart of VolleyScoreGap with the player's rallies overlaid (colour,
    6 px, an end shape), his Rallye Matrix row on the same columns, a legend of the states present, a cursor moved by
    ‹ ›, the range input and a tap, and a detail line; « MATCH » stacks one chart per set."""
    page, errors = _open(browser, _fixture())
    page.locator('[data-live-player="12"]').click()
    panel = page.locator("#sheetPanel-impact")
    assert panel.locator("h3").first.inner_text() == "When he makes the difference"
    rallies = page.evaluate("window.VolleyCoachParts.C.data.rallies.filter(r => r.set === 1).length")
    assert panel.locator("svg.sg-chart").count() == 1
    # Money time (-164): bar and hatched gold zone from the rally where a team reaches 20 points.
    assert panel.locator("svg.sg-chart .sg-money-line").count() == 1 and panel.locator("svg.sg-chart .sg-money-label").text_content() == "MONEY TIME"
    assert panel.locator(".sg-cells rect").count() == rallies
    states = page.evaluate("window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 12, {kind: 'set', set: 1}).rallies.map(r => r.state)")
    cells = panel.locator(".sg-cells rect").evaluate_all("x => x.map(e => e.getAttribute('class').split(' ')[1].slice(2))")
    assert cells == states
    assert panel.locator(".sg-run").count() > 0
    assert panel.locator(".sg-run .sg-end").count() == panel.locator(".sg-run").count()
    width = panel.locator(".sg-run-line").first.evaluate("e => parseFloat(getComputedStyle(e).strokeWidth)")
    assert width >= 6
    assert panel.locator(".sg-area").count() == 1 and panel.locator(".ss-area-up, .ss-band").count() == 0
    # The curve shows his points, his faults and his attacks without finishing the point (blue), never a mere touch
    # (product owner, 2026-12-06); the matrix row keeps the states of the Rallye Matrix. Two legends.
    impact = page.evaluate(
        "window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 12, {kind: 'set', set: 1}).rallies.map(r => r.impact)"
    )
    runs = panel.locator(".sg-run").evaluate_all(
        "x => x.map(g => [g.getAttribute('class').split(' ')[1].slice(2), +g.dataset.runStart, +g.dataset.runEnd])"
    )
    assert runs and all(all(impact[i - 1] == state for i in range(a, b + 1)) for state, a, b in runs), runs
    assert "attack" in {r[0] for r in runs}
    assert not any(state == "touch" for state, _, _ in runs)
    curve = panel.locator(".sg-legend-curve li").all_inner_texts()
    assert curve[0] == "Curve:" and set(curve[1:]) <= {"Scored", "Fault", "Attacked without finishing"}
    row = panel.locator(".sg-legend-row li").all_inner_texts()
    assert row[0] == "Matrix row:" and set(row[1:]) <= {"Scored", "Fault", "Touched the ball", "On court, no touch"}
    detail = panel.locator("[data-sheet-detail]")
    assert detail.get_attribute("aria-live") == "polite"
    last = detail.inner_text()
    assert last.startswith(f"Rally {rallies} · ")
    page.locator('[data-sheet-cursor="-1"]').click()
    assert detail.inner_text().startswith(f"Rally {rallies - 1} · ")
    page.locator("[data-sheet-scrub]").fill("0")
    assert detail.inner_text().startswith("Rally 1 · ")
    box = panel.locator("svg.sg-chart").bounding_box()
    page.mouse.click(box["x"] + box["width"] * 0.98, box["y"] + box["height"] / 2)
    assert detail.inner_text() == last
    for button in panel.locator(".sg-controls button").all():
        assert button.evaluate("e => e.getBoundingClientRect().height") >= 28
    page.locator('[data-sheet-scope="match"]').click()
    sets = page.evaluate("new Set(window.VolleyCoachParts.C.data.rallies.map(r => r.set)).size")
    assert page.locator("#sheetPanel-impact svg.sg-chart.stacked").count() == sets
    assert errors == []
    page.close()


def test_match_tab_sets_substitutions_and_actions(browser):
    page, errors = _open(browser, V1_REFERENCE)
    _open_sheet(page, 9, "match")
    panel = page.locator("#sheetPanel-match")
    model = page.evaluate("window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 9, {kind: 'match'})")
    rows = panel.locator(".sheet-match-sets tbody tr")
    played = [x for x in model["perSet"] if x["actions"]]
    assert rows.count() == len(played)
    for i, x in enumerate(played):
        cells = rows.nth(i).locator("td").all_inner_texts()
        delta = x["points"] - x["errors"]
        mt = x.get("moneyTime")
        # PTS and ERR carry « (n) » in gold: the figures of the money time of the set (-164); then the delta PTS − ERR.
        assert cells[0] == str(x["actions"])
        assert cells[1] == str(x["points"]) + (f" ({x['moneyPoints']})" if mt else "")
        assert cells[2] == str(x["errors"]) + (f" ({x['moneyErrors']})" if mt else "")
        assert cells[3] == ("+" if delta > 0 else "−" if delta < 0 else "") + str(abs(delta))
    assert played
    assert "Out, replaced by #16 · set 2" in panel.locator(".sheet-match-subs").inner_text()
    # No list of the player's actions (product owner, 2026-12-06).
    assert panel.locator(".sheet-match-actions").count() == 0
    assert errors == []
    page.close()


def test_export_the_sheet_holds_this_player_only(browser):
    """UI-PLAYER-CARD-66, -80, -81, -117: « Exporter la fiche » exports the player page of the report for this player
    alone."""
    page, errors = _open(browser, V1_REFERENCE)
    _open_sheet(page, 9)
    button = page.locator("[data-sheet-export]")
    assert button.evaluate("e => e.getBoundingClientRect().height") >= 28
    button.click()
    out = page.evaluate("window.VolleyCoachParts.lastSheetExport")
    assert out["name"].startswith("VolleyForesight_Player_") and "_9_" in out["name"]
    names = page.evaluate("window.VolleyCoachParts.teamPlayers(window.VolleyCoachParts.C.data.match).map(p => [String(p.number), p.name])")
    for number, name in names:
        if number != "9" and name and len(name) > 3:
            assert name not in out["html"], name
    assert errors == []
    page.close()


def test_every_surface_shows_the_model_figures(browser):
    """UI-PLAYER-CARD-04, -89: for every player of the test match, the sheet, the Synthèse table and the report give
    the points and errors of VolleyPlayer.stats."""
    page, errors = _open(browser, V1_REFERENCE)
    model = page.evaluate(
        """() => { const P = window.VolleyCoachParts, V = window.VolleyPlayer;
          const out = {}; P.teamPlayers(P.C.data.match).forEach(p => { const s = V.stats(P.C.data, p.number, {kind: 'match'});
            out[String(p.number)] = [s.points, s.errors, s.delta]; }); return out; }"""
    )
    # The sheet, period MATCH: PTS and ERR.
    for number in model:
        _open_sheet(page, int(number), None, "match")
        mini = page.locator(".focus-player-mini b").all_inner_texts()
        assert [int(mini[0]), int(mini[1])] == model[number][:2], (number, mini)
    # The report built from the same match: points and errors of each player.
    report = page.evaluate(
        """() => { const raw = window.VolleyCoachParts.replayRaw() || window.VolleyCoachParts.liveRaw();
          const r = window.VolleyReportBuild.build(raw, {});
          return r.model.players.map(p => [String(p.number), p.totals.points, p.totals.errors]); }"""
    )
    for number, points, errors_ in report:
        assert [points, errors_] == model[number][:2], (number, points, errors_, model[number])
    # The Synthèse table of each completed set: the points and errors of the set.
    sets = page.evaluate("[...new Set(window.VolleyCoachParts.C.data.rallies.map(r => r.set))]")
    for set_no in sets:
        page.evaluate(
            "n => { const C = window.VolleyCoachParts.C; window.VolleyCoach.open('set-summary'); C.summaryMoment = n + ':end'; window.VolleyCoach.render(); }",
            set_no,
        )
        for row in page.locator(".ss-players tr[data-open-player]").all():
            number = row.get_attribute("data-open-player")
            cells = row.locator("td").all_inner_texts()
            s = page.evaluate(
                "([n, set]) => { const s = window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, n, {kind: 'set', set}); return [s.points, s.errors]; }",
                [number, set_no],
            )
            assert [int(cells[1]), int(cells[2])] == s, (set_no, number, cells, s)
    assert errors == []
    page.close()


def test_keyboard_and_reduced_motion(browser):
    """UI-PLAYER-CARD-39, -92, -100: a card opens the sheet with Enter, the period works with the
    keyboard, and nothing of the family moves when the reduced motion is asked."""
    page, errors = _open(browser, _fixture())
    page.emulate_media(reduced_motion="reduce")
    card = page.locator('[data-live-player="15"]')
    card.focus()
    page.keyboard.press("Enter")
    assert page.locator(".player-focus-view").is_visible()
    page.locator('[data-sheet-scope="match"]').focus()
    page.keyboard.press("Space")
    assert page.locator('[data-sheet-scope="match"]').get_attribute("aria-pressed") == "true"
    moving = page.evaluate(
        """() => [...document.querySelectorAll('.player-focus-view *')].filter(e => {
          const s = getComputedStyle(e);
          return (s.animationName !== 'none' && parseFloat(s.animationDuration) > 0) || parseFloat(s.transitionDuration) > 0.01;
        }).map(e => e.className).slice(0, 5)"""
    )
    assert moving == [], moving
    assert errors == []
    page.close()


def test_opening_the_sheet_and_switching_a_tab_render_fast(browser):
    """UI-PLAYER-CARD-93: opening the sheet and switching a tab render within 100 ms on the test match (median of 5,
    threshold to confirm on an iPad mini, open point O2)."""
    page, errors = _open(browser, _fixture())
    timing = page.evaluate(
        """() => { const P = window.VolleyCoachParts, open = [], tab = [];
          for (let i = 0; i < 5; i++) {
            let t0 = performance.now(); P.openPlayer(15, { origin: 'live-court' }); open.push(performance.now() - t0);
            t0 = performance.now(); P.openPlayer(15, { origin: 'live-court', tab: 'match' }); tab.push(performance.now() - t0);
            history.back();
          }
          const median = x => x.sort((a, b) => a - b)[2];
          return [median(open), median(tab)]; }"""
    )
    assert timing[0] < 100 and timing[1] < 100, timing
    assert errors == []
    page.close()


def test_a_tap_on_an_indicator_opens_its_evolution_since_the_start_of_the_match(browser):
    """UI-PLAYER-CARD-165: the tile opens a large card with the whole evolution of the match, one vertical bar at the
    start of each set with « Set n » above it; « Fermer » brings the tiles back."""
    page, errors = _open(browser, _fixture())
    page.locator('[data-live-player="12"]').click()
    page.locator('[data-sheet-scope="match"]').click()
    tiles = page.locator(".pc-indicators [data-evo]")
    assert tiles.count() >= 3
    grid = page.locator(".pc-ind-grid").evaluate("e => e.getBoundingClientRect().height")
    for metric in ("attackEfficiency", "attackInvolvement"):
        page.locator(f'[data-evo="{metric}"]').click()
        card = page.locator(".pc-evo")
        assert card.count() == 1 and page.locator(".pc-ind-grid").count() == 0
        assert card.evaluate("e => e.getBoundingClientRect().height") >= grid - 5
        sets = page.evaluate("new Set(window.VolleyCoachParts.C.data.rallies.map(r => r.set)).size")
        labels = card.locator(".pc-evo-set b").all_inner_texts()
        assert labels == [f"Set {n}" for n in range(1, sets + 1)], labels
        if metric == "attackInvolvement":
            assert card.locator("svg .line").count() == 2
        else:
            # The curve stays white; the three zones of the position are drawn behind it with dashed limits.
            assert card.locator("svg .line").count() == 1 and card.locator("svg .seg").count() == 0
            assert card.locator("svg .zone").count() == 3
            assert card.locator("svg line.limit").count() == 2
        # Every action of the period is listed under the chart with its result.
        assert card.locator(".pc-evo-actions span").count() >= 1
        # The card follows the period of the sheet (« SET n », « MATCH », « 10 DERNIERS »).
        page.locator('[data-sheet-scope="last10"]').click()
        assert page.locator(".pc-evo-sub").inner_text() == "Evolution over the last 10 points"
        page.locator('[data-sheet-scope="match"]').click()
        page.locator("[data-evo-close]").click()
        assert page.locator(".pc-evo").count() == 0 and page.locator(".pc-ind-grid").count() == 1
    assert errors == []
    page.close()


def test_a_second_tap_on_the_set_lists_the_sets_and_reads_the_chosen_one(browser):
    """UI-PLAYER-CARD-60: « SET n » opens the list of the sets on a second tap; the chosen set is the period of the
    figures, of the header card and of the charts."""
    page, errors = _open(browser, _fixture())
    page.locator('[data-live-player="12"]').click()
    sets = page.evaluate("[...new Set(window.VolleyCoachParts.C.data.rallies.map(r => r.set))].sort()")
    assert len(sets) >= 2 and page.locator(".sheet-set-menu").count() == 0
    page.locator('[data-sheet-scope="set"]').click()
    assert page.locator(".sheet-set-menu").count() == 1
    assert page.locator(".sheet-set-menu button").all_inner_texts() == [f"SET {n}" for n in sets]
    page.locator('[data-sheet-setno="1"]').click()
    assert page.locator(".sheet-set-menu").count() == 0
    assert page.locator('[data-sheet-scope="set"]').inner_text().startswith("SET 1")
    model = page.evaluate("window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 12, {kind: 'set', set: 1})")
    mini = page.locator(".focus-player-mini b").all_inner_texts()
    assert mini[:2] == [str(model["points"]), str(model["errors"])]
    assert "SET 1" in page.locator(".sheet-tab-impact").inner_text().upper()
    assert errors == []
    page.close()


def test_the_evolution_of_the_block_is_in_blocks_per_set(browser):
    """UI-PLAYER-CARD-165: the block is read in blocks per set, never in percent."""
    page, errors = _open(browser, _fixture())
    page.locator('[data-live-player="12"]').click()
    page.locator('[data-sheet-scope="match"]').click()
    page.locator('[data-evo="blockImpact"]').click()
    labels = page.locator(".pc-evo-y").all_inner_texts()
    assert labels and all(x.endswith("/set") for x in labels), labels
    assert errors == []
    page.close()


def test_every_part_of_the_sheet_follows_the_set_chosen_at_the_top_except_the_match_summary(browser):
    """UI-PLAYER-CARD-60: the indicators, « Attaque » (rotations, phases, zones, pressure) and « Impact » read the set
    chosen under « SET n »; only the table of « Match » keeps every set."""
    page, errors = _open(browser, _fixture())
    page.locator('[data-live-player="12"]').click()
    sets = page.evaluate("[...new Set(window.VolleyCoachParts.C.data.rallies.map(r => r.set))].sort()")
    seen = []
    for n in sets[:3]:
        page.locator('[data-sheet-scope="set"]').click()
        if page.locator(".sheet-set-menu").count() == 0:
            page.locator('[data-sheet-scope="set"]').click()
        page.locator(f'[data-sheet-setno="{n}"]').click()
        assert page.locator('[data-sheet-scope="set"]').inner_text().startswith(f"SET {n}")
        # « Impact »: the chart and its sub-title are the chosen set.
        assert page.locator("#sheetPanel-impact svg.sg-chart").count() == 1
        assert f"SET {n}" in page.locator("#sheetPanel-impact .sheet-tab-head p").inner_text().upper()
        # « Attaque »: its figures change with the set (compared below).
        seen.append((n, page.locator("#sheetPanel-attack").inner_text(), page.locator("#sheetPanel-impact").inner_text()))
        # « Match » keeps every set.
        played = page.evaluate("window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 12, {kind: 'match'}).perSet.filter(x => x.actions).length")
        assert page.locator("#sheetPanel-match .sheet-match-sets tbody tr").count() == played
    assert len({x[2] for x in seen}) == len(seen) and len({x[1] for x in seen}) >= 2, "the parts do not change with the set"
    assert errors == []
    page.close()


def test_the_tab_bar_the_title_line_and_the_left_column_stay_when_the_sheet_scrolls(browser):
    """UI-COACH-16, UI-PLAYER-CARD-61: when the page scrolls, the tab bar, the line of the title and the left column
    stay in view; only the right column moves."""
    page, errors = _open(browser, _fixture(), {"width": 1180, "height": 820})
    page.locator('[data-live-player="12"]').click()
    page.evaluate("document.getElementById('coachScreen').scrollTop = 700")
    page.wait_for_timeout(150)
    box = page.evaluate(
        """() => { const q = s => document.querySelector(s).getBoundingClientRect();
          return { nav: q('.coach-nav'), head: q('.coach-heading-row'), aside: q('.focus-body > aside'),
                   scroll: document.getElementById('coachScreen').scrollTop }; }"""
    )
    assert box["scroll"] > 300
    assert box["nav"]["top"] >= -1 and box["nav"]["top"] <= 1
    assert abs(box["head"]["top"] - box["nav"]["bottom"]) <= 2
    assert box["aside"]["top"] >= box["head"]["bottom"] - 1 and box["aside"]["bottom"] <= 820
    assert errors == []
    page.close()
