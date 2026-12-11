"""LIVE COURT / PLAYER FOCUS v1.13.0 acceptance tests."""
from __future__ import annotations

import copy
import json
from pathlib import Path

from helpers import APP_URI, base_match
from capture_v1 import capture_v1

UI_LANGUAGE = "en"  # assertions below use the English interface

ROOT = Path(__file__).resolve().parents[2]
V2_FIXTURE = json.loads((ROOT / "statistics/data/match_record_reference.json").read_text(encoding="utf-8"))
V1_REFERENCE = capture_v1()


def _open_with_raw(browser, raw, viewport=None):
    page = browser.new_page(viewport=viewport or {"width": 1280, "height": 800})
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


def _status_match():
    match = base_match(focus_off=())
    match["currentSet"] = 1
    events = []
    score_a = score_b = 0

    def add(player, results):
        nonlocal score_a, score_b
        for result in results:
            if result == "point":
                score_a += 1
                winner = "team1"
            elif result == "error":
                score_b += 1
                winner = "team2"
            else:
                winner = None
            events.append(
                {
                    "id": len(events) + 1,
                    "set": 1,
                    "player": player,
                    "action": "attack",
                    "result": result,
                    "winningTeam": winner,
                    "scoreA": score_a,
                    "scoreB": score_b,
                }
            )
            if winner is None:
                score_a += 1
                events.append(
                    {
                        "id": len(events) + 1,
                        "set": 1,
                        "player": "A",
                        "action": "adverse",
                        "result": "error",
                        "winningTeam": "team1",
                        "scoreA": score_a,
                        "scoreB": score_b,
                    }
                )

    add(3, ["point", "point", "neutral", "point", "point", "point"])
    add(5, ["point", "neutral", "point", "error", "error"])
    add(7, ["point", "neutral", "point", "error", "error", "error"])
    return {"format": "volley-live-capture", "version": 1, "match": match, "events": events}


def test_live_court_focus_navigation_and_landscape_layout(browser):
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    page, errors = _open_with_raw(browser, fixture)

    assert page.locator(".live-court-view").is_visible()
    assert page.locator(".live-player-card").count() == 6
    # No zone badge on the cards (product owner, 2026-12-06); the zones stay in order in data-position.
    assert page.locator(".live-position").count() == 0
    assert page.locator(".live-player-card").evaluate_all("x => x.map(e => e.dataset.position)") == ["4", "3", "2", "5", "6", "1"]
    assert page.locator(".live-rally").count() == 12
    assert page.locator(".live-rally.now em").inner_text() == "Now"

    target = page.locator('[data-live-player="15"]')
    assert target.count() == 1
    target.click()
    assert page.locator(".player-focus-view").is_visible()
    assert page.locator('[data-coach-tab="player-focus"]').get_attribute("aria-selected") == "true"
    before = page.locator(".focus-player-card").inner_text()
    page.locator("[data-focus-next]").click()
    after = page.locator(".focus-player-card").inner_text()
    assert before != after
    page.locator("[data-focus-prev]").click()
    assert page.locator(".focus-player-card").inner_text() == before
    page.locator("[data-focus-court]").click()
    assert page.locator(".live-court-view").is_visible()

    dimensions = page.evaluate("({w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight})")
    assert dimensions["w"] == 1280 and dimensions["h"] == 800
    assert dimensions["sw"] <= 1280 and dimensions["sh"] <= 800
    assert not errors
    page.close()


def test_the_live_court_card_of_the_home_warns_when_a_player_on_court_is_in_the_red(browser):
    page, errors = _open_with_raw(browser, _status_match())
    red = page.locator(".live-player-card.status-difficulty").count()
    assert red >= 1
    page.locator('[data-coach-tab="home"]').click()
    card = page.locator('[data-home-open="live-court"]')
    assert "att-warning" in card.get_attribute("class")
    assert card.locator(".ch-status").inner_text() == ("1 player in difficulty" if red == 1 else f"{red} players in difficulty")
    assert errors == []
    page.close()


def test_good_watch_difficulty_and_alert_strips(browser):
    page, errors = _open_with_raw(browser, _status_match())
    assert "status-good" in (page.locator('[data-live-player="3"]').get_attribute("class") or "")
    # One judgement (2026-12-10): the card takes the status of the tile of its attack efficiency, from the limits of the
    # position; #7 reads « difficulty » through its 3 errors in a row.
    tile = page.evaluate(
        "n => { const C = window.VolleyCoachParts.C; return window.VolleyPlayer.stats(C.data, n).metrics.attackEfficiency.status; }",
        5,
    )
    assert tile in ("watch", "difficulty")
    assert "status-" + tile in (page.locator('[data-live-player="5"]').get_attribute("class") or "")
    assert "status-difficulty" in (page.locator('[data-live-player="7"]').get_attribute("class") or "")
    # No alert text on the card (product owner, 2026-12-06): a problem colours the border (status) and the indicator
    # it is about — here the attack efficiency (EFF) of #5 in orange and of #7 (3 errors in a row) in red.
    assert page.locator(".live-alert-strip").count() == 0
    assert page.locator('[data-live-player="3"] .pc-cause').count() == 0
    assert "tone-" + tile in page.locator('[data-live-player="5"] .live-mini .pc-cause').get_attribute("class")
    assert "tone-difficulty" in page.locator('[data-live-player="7"] .live-mini .pc-cause').get_attribute("class")
    # The role chip is before the number, and every card has the same size whatever its status.
    first = page.locator('[data-live-player="5"] .live-card-id > *').evaluate_all("x => x.map(e => e.className)")
    assert first[0].startswith("live-role") and first[1] == "live-number"
    sizes = page.locator(".live-player-card").evaluate_all("x => x.map(e => [e.offsetWidth, e.offsetHeight])")
    assert len({tuple(x) for x in sizes}) == 1, sizes
    assert not errors
    page.close()


def test_empty_landscape_is_neutral_zero_or_na(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.locator('[data-coach-tab="live-court"]').click()

    assert page.locator(".live-player-card.status-neutral").count() == 6
    assert page.locator(".live-player-card.status-watch,.live-player-card.status-difficulty").count() == 0
    assert set(page.locator(".live-number").all_inner_texts()) == {"NA"}
    assert "0" in page.locator(".live-scoreboard").inner_text()
    assert "NA" in page.locator(".live-header-badge").inner_text()

    # No « VUE COACH » button any more: the tab bar of the other pages is on top (2026-12-07).
    assert not page.locator(".live-mode-pill").is_visible() and page.locator('[data-coach-tab="overview"]').is_visible()
    page.locator('[data-coach-tab="overview"]').click()
    page.locator('[data-coach-tab="roster"]').click()
    page.locator("[data-empty-detail]").click()
    assert page.locator(".player-focus-view").is_visible()
    # UI-PLAYER-CARD-67: the empty sheet keeps its list (outside hitter indicators), « NA » and zero counts.
    assert page.locator(".pc-indicators .pc-tile").count() == 6
    assert page.locator(".pc-tile-k1").count() == 6
    assert page.locator(".focus-player-card.status-neutral").count() == 1
    assert page.locator(".focus-player-card.status-watch,.focus-player-card.status-difficulty").count() == 0
    assert page.locator(".pc-tile-k1 .focus-curve-na").count() == 6
    assert not errors
    page.close()


def test_v2_fixture_derived_pos_good_trend_last_five_and_curves(browser):
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    page, errors = _open_with_raw(browser, fixture)
    page.locator('[data-live-player="12"]').click()

    # #12 (R4, set 1: 9 attacks) is an outside hitter: the list opens with attack, reception, defence (UI-PLAYER-CARD-106).
    reception = page.locator(".focus-reception")
    defense = page.locator(".focus-defense")
    attack = page.locator(".focus-attack")
    assert page.locator(".pc-indicators .pc-tile").count() == 6
    # Reception headline: the share of good receptions (grade 2 of 0 · 1 · 2), counted, not derived.
    assert reception.locator(".pc-value").inner_text() == "83 %"
    assert reception.locator(".pc-counts").inner_text().startswith("good 5 / 6")
    # DOM-THRESHOLDS-04 (2026-12-11): a defence is successful when the ball stays in play; this player's 7 digs are all
    # kept alive → 100 %.
    assert defense.locator(".pc-value").inner_text() == "100 %"
    assert "in play 7 / 7" in defense.locator(".pc-counts").inner_text()
    assert attack.locator(".focus-eff-trend").inner_text() == "→"  # 9 attacks: the gap stays within chance
    assert "last 5 contacts" in (attack.locator(".focus-eff-trend").get_attribute("title") or "")

    last_five = attack.locator(".focus-last-five span")
    assert last_five.count() == 5
    assert last_five.all_inner_texts() == ["−", "✓", "−", "−", "✓"]
    assert page.locator("svg.focus-curve").count() == 5
    assert page.locator("svg.focus-curve path.area").count() == 5
    assert page.locator("svg.focus-curve circle.last").count() == 5
    assert not errors
    page.close()

def test_player_focus_continue_colour_by_skill(browser):
    """REQ6: in the last five contacts, « neutre » (continue) is blue for every skill — an average reception, a dig of
    poor quality — and the point green, in every theme (deeper blue on the light themes)."""
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    page, errors = _open_with_raw(browser, fixture)
    page.locator('[data-live-player="12"]').click()
    colour = "e => getComputedStyle(e).color"
    for theme, blue in (("night", "rgb(59, 130, 246)"), ("carbon", "rgb(59, 130, 246)"), ("light", "rgb(31, 95, 196)"), ("intense", "rgb(31, 95, 196)")):
        page.evaluate("t => { window.VolleyTheme.set(t); window.VolleyCoach.render(); }", theme)
        page.wait_for_timeout(100)
        good = page.locator(".focus-player-card").evaluate("e => getComputedStyle(e).getPropertyValue('--live-good').trim()")
        for skill in ("attack", "block", "reception", "defense"):
            for c in page.locator(f".focus-{skill} .focus-last-five .neutral").evaluate_all(f"s => s.map({colour})"):
                assert c == blue, (theme, skill, c)
        assert page.locator(".focus-attack .focus-last-five .neutral").count() > 0
        assert page.locator(".focus-defense .focus-last-five .neutral").count() > 0
        greens = page.locator(".focus-last-five .positive").evaluate_all(f"s => s.map({colour})")
        positive = page.locator(".focus-attack .focus-last-five .positive").first.evaluate(colour)
        assert all(c == positive for c in greens), (theme, greens, good)
    assert not errors
    page.close()


def test_player_card_status_colours_and_sample(browser):
    """REQ6: the player card and its alert zone take the status colour (orange « À surveiller », red
    « Difficulté », drawn without color-mix()); the attack status uses the NAIA limits of the position; « Bon » is
    green only with 5 or more actions of the main skill, grey below."""
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    page, errors = _open_with_raw(browser, fixture)
    page.locator('[data-live-player="6"]').click()  # R4 #06, set 1: attack 0 % on 4 attempts (1 kill, 1 error) → Difficulté
    card = page.locator(".focus-player-card")
    # Compact number and name; the name always on one line.
    name = page.locator(".focus-player-card > b").evaluate(
        "e => [e.getBoundingClientRect().height, parseFloat(getComputedStyle(e).fontSize), getComputedStyle(e).whiteSpace]"
    )
    assert name[0] < name[1] * 1.5 and name[2] == "nowrap", name
    assert "status-difficulty" in card.get_attribute("class")
    red = page.locator(".player-focus-view").evaluate("e => getComputedStyle(e).getPropertyValue('--live-bad').trim()")
    # Role chip before the number; no zone, no status pill, an alert without percentage.
    assert page.locator(".focus-status").count() == 0 and "Zone" not in card.inner_text()
    ident = card.locator(".focus-card-id").evaluate("e => [...e.children].map(c => c.className + ':' + c.textContent)")
    assert ident[0].startswith("live-role") and ident[1] == ":#06", ident
    assert card.locator(".focus-alert").inner_text().strip().endswith("Attack efficiency")
    to_rgb = "c => { const s = document.createElement('span'); s.style.color = c; document.body.appendChild(s); const v = getComputedStyle(s).color; s.remove(); return v; }"
    layer = page.locator(".focus-alert").evaluate("e => [getComputedStyle(e, '::before').backgroundColor, getComputedStyle(e, '::before').opacity]")
    assert layer[0] == page.evaluate(to_rgb, red) and 0 < float(layer[1]) < 1, layer
    assert not errors
    page.close()
    # A player with « Bon » on fewer than 5 actions of his main skill stays grey: #08 (R4, entered in set 3) on the reference match,
    # 2 attacks, all kills.
    page, errors = _open_with_raw(browser, V1_REFERENCE)
    page.locator('[data-live-player="8"]').click()
    assert "status-neutral" in page.locator(".focus-player-card").get_attribute("class")
    assert not errors
    page.close()


def test_player_card_has_the_same_size_for_every_player(browser):
    """REQ6: the PLAYER FOCUS player card keeps the same size from one player to the next (alert zone always present,
    fixed height), in iPad landscape and portrait."""
    for viewport in ({"width": 1180, "height": 820}, {"width": 820, "height": 1180}):
        fixture = copy.deepcopy(V2_FIXTURE)
        fixture["match"]["currentSetNumber"] = 1
        page, errors = _open_with_raw(browser, fixture, viewport)
        heights = set()
        for n in page.locator("[data-live-player]").evaluate_all("x => x.map(e => e.dataset.livePlayer)"):
            page.evaluate("window.VolleyCoach.open('live-court')")
            page.wait_for_timeout(80)
            page.locator(f'[data-live-player="{n}"]').click()
            page.wait_for_timeout(80)
            heights.add(page.locator(".focus-player-card").evaluate("e => Math.round(e.getBoundingClientRect().height)"))
        assert len(heights) == 1, (viewport, heights)
        assert not errors
        page.close()


PERF = (
    "([skill, role, results]) => { const id = {attack: 'attackEfficiency', reception: 'receptionQuality',"
    " defense: 'defenceQuality', block: 'blockImpact'}[skill];"
    " const rallies = results.map((r, i) => ({set: 1, number: i + 1, winner: 'team1', serving: 'A', onCourt: [99],"
    " actions: [typeof r === 'number' ? {action: skill, player: 99, grade: String(r), set: 1}"
    " : {action: skill, player: 99, result: r, set: 1}]}));"
    " const source = {explicitContext: true, match: {currentSet: 1, team: {roster: [{number: 99, position: role}]}},"
    " rallies, events: rallies.flatMap(r => r.actions)};"
    " return window.VolleyPlayer.stats(source, 99, {kind: 'match'}).metrics[id]; }"
)


def _perf(page, skill, role, results):
    return page.evaluate(PERF, [skill, role, results])


def test_naia_men_thresholds_by_position(browser):
    """DOM-THRESHOLDS (REQ6), preset « NAIA MEN — DEFAULT », through the player model: colour by skill and position;
    grey below 5 actions, « low sample » from 5 to 9; N/A (never red) when the skill is not evaluated for the position."""
    page, errors = _open_with_raw(browser, V1_REFERENCE)
    # Attack efficiency (✓ − ✕) / total. OH example of the document: 12 ✓, 18 O, 5 ✕ → 20 % → orange (OH .175–.274).
    oh = _perf(page, "attack", "oh", ["point"] * 12 + ["continue"] * 18 + ["error"] * 5)
    assert (round(oh["value"], 1), oh["status"], oh["sample"]) == (20.0, "watch", "standard")
    att = lambda role, ok, o, x: _perf(page, "attack", role, ["point"] * ok + ["continue"] * o + ["error"] * x)["status"]
    assert [att("mb", 7, 13, 0), att("mb", 6, 14, 0), att("mb", 5, 15, 1)] == ["good", "watch", "difficulty"]  # 35 / 25
    assert [att("opp", 6, 14, 0), att("opp", 4, 16, 0), att("opp", 3, 17, 0)] == ["good", "watch", "difficulty"]
    assert att("setter", 5, 15, 0) == "good" and att("setter", 3, 17, 0) == "watch" and att("setter", 2, 18, 0) == "difficulty"
    libero = _perf(page, "attack", "libero", ["point"] * 10)
    assert libero["evaluated"] is False and libero["status"] == "neutral"
    # Sample sizes: 0–4 grey, 5–9 low sample, 10+ standard.
    assert _perf(page, "attack", "oh", ["point"] * 4)["sample"] == "insufficient"
    assert _perf(page, "attack", "oh", ["point"] * 4)["status"] == "neutral"
    assert _perf(page, "attack", "oh", ["point"] * 5)["sample"] == "low"
    # Reception: good ✓ / total by position; error override. Libero example: 14 ✓, 9 O, 2 ✕ → 56 % green, 8 %
    # errors → warning.
    lib = _perf(page, "reception", "libero", ["point"] * 14 + ["continue"] * 9 + ["error"] * 2)
    assert (round(lib["value"]), lib["status"], lib["warning"]) == (56, "good", True)
    assert _perf(page, "reception", "oh", ["point"] * 10 + ["continue"] * 7 + ["error"] * 3)["status"] == "watch"  # 50 %, 15 % ✕
    assert _perf(page, "reception", "oh", ["point"] * 8 + ["continue"] * 9 + ["error"] * 3)["status"] == "difficulty"  # 40 %, 15 % ✕
    graded = _perf(page, "reception", "oh", [3] * 8 + [2] * 5 + [1] * 5 + [0] * 2)
    assert (round(graded["value"]), graded["errorPct"]) == (65, 10)
    assert _perf(page, "reception", "mb", [])["evaluated"] is False  # a middle who does not receive: N/A
    assert _perf(page, "reception", "mb", ["point"] * 5)["evaluated"] is True  # receiving: setter benchmark
    # Defence: balls kept in play / total (2026-12-11). Setter example: 6 ✓, 3 O, 2 ✕ → 81.8 % → green (S >= 50).
    s = _perf(page, "defense", "setter", ["point"] * 6 + ["continue"] * 3 + ["error"] * 2)
    assert (round(s["value"], 1), s["status"]) == (81.8, "good")
    assert _perf(page, "defense", "mb", ["point"] * 2 + ["continue"] * 4 + ["error"] * 4)["status"] == "good"  # 60 % kept in play
    assert _perf(page, "defense", "libero", ["point"] * 11 + ["error"] * 9)["status"] == "watch"  # 55 % kept in play
    # Blocks per set over the match (3 sets): OPP #9 has 2 blocks → 0.67 → green (opposite: green from 0.65); MB #10 has
    # 2 blocks → 0.67 → orange (middle: green from 0.9); R4 #08 played two sets only → « low sample ».
    block = "n => window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, n, {kind: 'match'}).metrics.blockImpact"
    b9 = page.evaluate(block, 9)
    assert (b9["blocks"], b9["sets"], round(b9["value"], 2), b9["status"], b9["sample"]) == (2, 3, 0.67, "good", "standard")
    b10 = page.evaluate(block, 10)
    assert (b10["blocks"], b10["sets"], round(b10["value"], 2), b10["status"]) == (2, 3, 0.67, "watch")
    assert page.evaluate(block, 8)["sample"] == "low"
    assert page.evaluate(block, 1)["evaluated"] is False  # the libero does not block
    assert not errors
    page.close()

def test_player_focus_panels_show_value_colour_counts_curve_and_trend(browser):
    """REQ6 in the player sheet: each tile value takes the colour of its position rule, one line gives the raw counts
    (low sample: the red « ! » only), the K1 curve takes the colour of the value (block: secondary efficiency), the
    arrow is the trend of the skill itself — all read from the player model (UI-PLAYER-CARD-04)."""
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    page, errors = _open_with_raw(browser, fixture)
    page.locator('[data-live-player="12"]').click()
    ids = {"attack": "attackEfficiency", "block": "blockImpact", "reception": "receptionQuality", "defense": "defenceQuality"}
    for skill, metric in ids.items():
        tile = page.locator(f".focus-{skill}")
        value = tile.locator(".pc-value")
        cls = value.get_attribute("class") or ""
        assert "focus-perf" in cls
        assert tile.locator(".pc-counts").count() == 1
        model = page.evaluate(
            "m => window.VolleyPlayer.stats(window.VolleyCoachParts.C.data, 12, {kind: 'set', set: 1}).metrics[m]", metric
        )
        tone = [c for c in cls.split() if c.startswith("tone-")]
        assert (tone[0][5:] if tone else "neutral") == model["status"], (skill, cls, model["status"])
        if "pc-tile-k1" in (tile.get_attribute("class") or ""):
            curve = [c for c in (tile.get_attribute("class") or "").split() if c.startswith("curve-")][0]
            assert curve == "curve-" + model["curveStatus"], (skill, curve)
        arrow = tile.locator(".focus-eff-trend").get_attribute("class").split()[1]
        assert arrow == model["trend"], (skill, arrow, model["trend"])
        assert tile.locator(".pc-low-sample").count() == (1 if model["sample"] in ("low", "insufficient") else 0)
    assert "✓" in page.locator(".focus-attack .pc-counts").inner_text()
    # The block follows the period like the other indicators: one set here.
    assert "1 set" in page.locator(".focus-block .pc-counts").inner_text()
    assert "NAIA MEN" in (page.locator(".focus-attack .focus-perf").get_attribute("title") or "")
    # No sentence about the sample on a tile (UI-PLAYER-CARD-122).
    text = page.locator(".sheet-sections").inner_text().lower()
    assert "low sample" not in text and "insufficient" not in text
    assert not errors
    page.close()

def test_capture_v1_without_intermediate_contacts_uses_na_curves(browser):
    page, errors = _open_with_raw(browser, V1_REFERENCE)
    page.locator(".live-player-card").filter(has_text="HUGO").click() if page.locator(".live-player-card").filter(has_text="HUGO").count() else page.locator(".live-player-card").first.click()
    # Only the involvement has a curve here: it counts attacks, not intermediate contacts.
    assert page.locator("svg.focus-curve").count() == page.locator('[data-metric="attackInvolvement"] svg.focus-curve').count() <= 1
    assert page.locator(".pc-tile-k1 .focus-curve-na").count() == page.locator(".pc-tile-k1").count() - page.locator("svg.focus-curve").count() > 0
    assert "No intermediate contacts" in page.locator(".focus-curve-na").first.inner_text()
    assert not errors
    page.close()

def test_live_court_requests_rotation_in_portrait(browser):
    page, errors = _open_with_raw(browser, V2_FIXTURE, viewport={"width": 390, "height": 844})
    assert page.locator(".live-landscape-gate").is_visible()
    assert "Rotate the device" in page.locator(".live-landscape-gate").inner_text()
    assert not errors
    page.close()


def test_card_name_is_small_and_complete(browser):
    """Product owner, 2026-12-06: the name of a LIVE COURT card is small and never cut, a long name included; every
    card keeps the same size."""
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    for player in fixture["players"]:
        if player.get("number") == 15:
            player["name"] = "Jean-Baptiste Delacroix-Montbrun"
    page, errors = _open_with_raw(browser, fixture, {"width": 820, "height": 1180})
    name = page.locator('[data-live-player="15"] .live-card-main > b')
    assert name.inner_text() == "JEAN-BAPTISTE DELACROIX-MONTBRUN"
    fits = name.evaluate(
        "e => [parseFloat(getComputedStyle(e).fontSize), e.scrollHeight <= e.clientHeight + 1, e.scrollWidth <= e.clientWidth + 1]"
    )
    assert fits[0] <= 14 and fits[1] and fits[2], fits
    sizes = page.locator(".live-player-card").evaluate_all("x => x.map(e => [e.offsetWidth, e.offsetHeight])")
    assert len({tuple(x) for x in sizes}) == 1, sizes
    assert not errors
    page.close()
