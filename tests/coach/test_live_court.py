"""LIVE COURT / PLAYER FOCUS v1.13.0 acceptance tests."""
from __future__ import annotations

import copy
import json
from pathlib import Path

from helpers import APP_URI, base_match

UI_LANGUAGE = "en"  # assertions below use the English interface

ROOT = Path(__file__).resolve().parents[2]
V2_FIXTURE = json.loads((ROOT / "statistics/data/As_cannes_vs_Frejus_2026-11-15.fixture.v2.json").read_text(encoding="utf-8"))
V1_REFERENCE = json.loads((ROOT / "tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json").read_text(encoding="utf-8"))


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
    assert page.locator(".live-position").all_inner_texts() == ["4", "3", "2", "5", "6", "1"]
    assert page.locator(".live-rally").count() == 12
    assert page.locator(".live-rally.now em").inner_text() == "Now"

    target = page.locator('[data-live-player="15"]')
    assert target.count() == 1
    target.click()
    assert page.locator(".player-focus-view").is_visible()
    assert page.locator('[data-coach-tab="player-focus"]').get_attribute("aria-selected") == "true"
    before = page.locator(".focus-navigation strong").inner_text()
    page.locator("[data-focus-next]").click()
    after = page.locator(".focus-navigation strong").inner_text()
    assert before != after
    page.locator("[data-focus-prev]").click()
    assert page.locator(".focus-navigation strong").inner_text() == before
    page.locator("[data-focus-court]").click()
    assert page.locator(".live-court-view").is_visible()

    dimensions = page.evaluate("({w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight})")
    assert dimensions["w"] == 1280 and dimensions["h"] == 800
    assert dimensions["sw"] <= 1280 and dimensions["sh"] <= 800
    assert not errors
    page.close()


def test_good_watch_difficulty_and_alert_strips(browser):
    page, errors = _open_with_raw(browser, _status_match())
    assert "status-good" in (page.locator('[data-live-player="3"]').get_attribute("class") or "")
    assert "status-watch" in (page.locator('[data-live-player="5"]').get_attribute("class") or "")
    assert "status-difficulty" in (page.locator('[data-live-player="7"]').get_attribute("class") or "")
    assert page.locator('[data-live-player="3"] .live-alert-strip').count() == 0
    assert "Attack efficiency" in page.locator('[data-live-player="5"] .live-alert-strip').inner_text()
    assert "3 errors in a row" in page.locator('[data-live-player="7"] .live-alert-strip').inner_text()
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

    page.locator(".live-mode-pill").click()
    page.locator('[data-coach-tab="players"]').click()
    page.locator("[data-empty-detail]").click()
    assert page.locator(".player-focus-view").is_visible()
    assert page.locator(".focus-skill-panel").count() == 4
    assert page.locator(".focus-player-card.status-neutral").count() == 1
    assert page.locator(".focus-player-card.status-watch,.focus-player-card.status-difficulty").count() == 0
    assert page.locator(".focus-curve-na").count() == 4
    assert not errors
    page.close()


def test_v2_fixture_derived_pos_good_trend_last_five_and_curves(browser):
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    page, errors = _open_with_raw(browser, fixture)
    page.locator('[data-live-player="15"]').click()

    reception = page.locator(".focus-reception")
    defense = page.locator(".focus-defense")
    attack = page.locator(".focus-attack")
    assert "POS\n≈0" in reception.locator(".focus-stat-grid").inner_text()
    assert "GOOD\n≈7" in defense.locator(".focus-stat-grid").inner_text()
    # REQ6: reception headline is the NAIA perfect reception % (no « ≈ »: it is counted, not derived).
    assert reception.locator(".focus-skill-summary > strong").inner_text() == "0%"
    # DOM-THRESHOLDS: controlled defence ✓ / total; this player's 7 digs are all O (kept alive) → 0 %.
    assert defense.locator(".focus-skill-summary > strong").inner_text() == "0%"
    assert attack.locator(".focus-eff-trend").inner_text() == "↑"
    assert "last 5 contacts" in (attack.locator(".focus-eff-trend").get_attribute("title") or "")

    last_five = attack.locator(".focus-last-five span")
    assert last_five.count() == 5
    assert last_five.all_inner_texts() == ["−", "✓", "−", "✓", "−"]
    assert page.locator("svg.focus-curve").count() == 4
    assert page.locator("svg.focus-curve path.area").count() == 4
    assert page.locator("svg.focus-curve circle.last").count() == 4
    assert "BLK\nNA" in attack.locator(".focus-stat-grid").inner_text()
    assert not errors
    page.close()


def test_player_focus_continue_colour_by_skill(browser):
    """REQ6: in the last five contacts, « neutre » (continue) is blue for every skill — an average reception, a dig of
    poor quality — and the point green, in every theme (deeper blue on the light themes)."""
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    page, errors = _open_with_raw(browser, fixture)
    page.locator('[data-live-player="15"]').click()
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
    """REQ6: the player card, its status pill and its alert zone take the status colour (orange « À surveiller », red
    « Difficulté », drawn without color-mix()); the attack status uses the NAIA limits of the position; « Bon » is
    green only with 5 or more actions of the main skill, grey below."""
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    page, errors = _open_with_raw(browser, fixture)
    page.locator('[data-live-player="15"]').click()  # OH, attack 17 % on 12 attacks: below 17.5 → Difficulté
    card = page.locator(".focus-player-card")
    # Compact number and name; the name always on one line.
    name = page.locator(".focus-player-card > b").evaluate(
        "e => [e.getBoundingClientRect().height, parseFloat(getComputedStyle(e).fontSize), getComputedStyle(e).whiteSpace]"
    )
    assert name[0] < name[1] * 1.5 and name[2] == "nowrap", name
    assert "status-difficulty" in card.get_attribute("class")
    red = page.locator(".player-focus-view").evaluate("e => getComputedStyle(e).getPropertyValue('--live-bad').trim()")
    pill = page.locator(".focus-status")
    assert pill.inner_text() == "Difficulty"  # English module (UI_LANGUAGE)
    to_rgb = "c => { const s = document.createElement('span'); s.style.color = c; document.body.appendChild(s); const v = getComputedStyle(s).color; s.remove(); return v; }"
    assert pill.evaluate("e => getComputedStyle(e).color") == page.evaluate(to_rgb, red)
    for zone in (".focus-status", ".focus-alert"):
        layer = page.locator(zone).evaluate("e => [getComputedStyle(e, '::before').backgroundColor, getComputedStyle(e, '::before').opacity]")
        assert layer[0] == page.evaluate(to_rgb, red) and 0 < float(layer[1]) < 1, (zone, layer)
    assert not errors
    page.close()
    # A player with « Bon » on fewer than 5 actions of his main skill stays grey: Louca #14 on the reference match,
    # 3 attacks, all kills.
    page, errors = _open_with_raw(browser, V1_REFERENCE)
    page.locator('[data-live-player="14"]').click()
    assert page.locator(".focus-status").inner_text() == "Good"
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
    "([skill, role, results]) => window.VolleyCoachParts.performance(skill, {number: 99, position: role},"
    " results.map(r => (typeof r === 'number' ? {action: skill, player: 99, grade: String(r)} : {action: skill, player: 99, result: r})))"
)


def _perf(page, skill, role, results):
    return page.evaluate(PERF, [skill, role, results])


def test_naia_men_thresholds_by_position(browser):
    """DOM-THRESHOLDS (REQ6), preset « NAIA MEN — DEFAULT »: colour by skill and position; grey below 5 actions,
    « low sample » from 5 to 9; N/A (never red) when the skill is not evaluated for the position."""
    page, errors = _open_with_raw(browser, V1_REFERENCE)
    # Attack efficiency (✓ − ✕) / total. OH example of the document: 12 ✓, 18 O, 5 ✕ → 20 % → orange (OH .175–.274).
    oh = _perf(page, "attack", "oh", ["point"] * 12 + ["continue"] * 18 + ["error"] * 5)
    assert (round(oh["value"], 1), oh["tone"], oh["sample"]) == (20.0, "watch", "standard")
    att = lambda role, ok, o, x: _perf(page, "attack", role, ["point"] * ok + ["continue"] * o + ["error"] * x)["tone"]
    assert [att("mb", 7, 13, 0), att("mb", 6, 14, 0), att("mb", 5, 15, 1)] == ["good", "watch", "difficulty"]  # 35 / 25
    assert [att("opp", 6, 14, 0), att("opp", 4, 16, 0), att("opp", 3, 17, 0)] == ["good", "watch", "difficulty"]
    assert att("setter", 5, 15, 0) == "good" and att("setter", 3, 17, 0) == "watch" and att("setter", 2, 18, 0) == "difficulty"
    libero = _perf(page, "attack", "libero", ["point"] * 10)
    assert libero["applicable"] is False and libero["tone"] == "neutral"
    # Sample sizes: 0–4 grey, 5–9 low sample, 10+ standard.
    assert _perf(page, "attack", "oh", ["point"] * 4)["sample"] == "insufficient"
    assert _perf(page, "attack", "oh", ["point"] * 4)["tone"] == "neutral"
    assert _perf(page, "attack", "oh", ["point"] * 5)["sample"] == "low"
    # Reception: perfect ✓ / total by position; error override. Libero example: 14 ✓, 9 O, 2 ✕ → 56 % green, 8 %
    # errors → warning.
    lib = _perf(page, "reception", "libero", ["point"] * 14 + ["continue"] * 9 + ["error"] * 2)
    assert (round(lib["value"]), lib["tone"], lib["warning"]) == (56, "good", True)
    assert _perf(page, "reception", "oh", ["point"] * 10 + ["continue"] * 7 + ["error"] * 3)["tone"] == "watch"  # 50 %, 15 % ✕
    assert _perf(page, "reception", "oh", ["point"] * 8 + ["continue"] * 9 + ["error"] * 3)["tone"] == "difficulty"  # 40 %, 15 % ✕
    graded = _perf(page, "reception", "oh", [3] * 8 + [2] * 5 + [1] * 5 + [0] * 2)
    assert (round(graded["value"]), graded["positivePct"], graded["errorPct"]) == (40, 65, 10)
    assert _perf(page, "reception", "mb", [])["applicable"] is False  # a middle who does not receive: N/A
    assert _perf(page, "reception", "mb", ["point"] * 5)["applicable"] is True  # receiving: setter benchmark
    # Defence: controlled ✓ / total. Setter example: 6 ✓, 3 O, 2 ✕ → 54.5 % → green (S >= 50).
    s = _perf(page, "defense", "setter", ["point"] * 6 + ["continue"] * 3 + ["error"] * 2)
    assert (round(s["value"], 1), s["tone"]) == (54.5, "good")
    assert _perf(page, "defense", "mb", ["point"] * 4 + ["continue"] * 6)["tone"] == "good"  # 40 %
    assert _perf(page, "defense", "libero", ["point"] * 11 + ["continue"] * 9)["tone"] == "watch"  # 55 %
    # Blocks per set over the match (2 sets): MB #2 has 2 blocks → 1.00 → green, « low sample » at 2 sets.
    b2 = page.evaluate(
        "() => { const P = window.VolleyCoachParts; return P.performance('block', P.playerInfo(P.C.data.match, 2), []); }"
    )
    assert (b2["blocks"], b2["sets"], round(b2["value"], 2), b2["tone"], b2["sample"]) == (2, 2, 1.0, "good", "low")
    b8 = page.evaluate(
        "() => { const P = window.VolleyCoachParts; return P.performance('block', P.playerInfo(P.C.data.match, 8), []); }"
    )
    assert b8["applicable"] is False
    assert not errors
    page.close()


def test_player_focus_panels_show_value_colour_counts_curve_and_trend(browser):
    """REQ6 in PLAYER FOCUS: each panel value takes the colour of its position rule, a line gives the raw ✓ / O / ✕
    counts and the sample state, the curve takes the colour of the value (block: secondary efficiency), the arrow is
    the trend of the skill itself."""
    fixture = copy.deepcopy(V2_FIXTURE)
    fixture["match"]["currentSetNumber"] = 1
    page, errors = _open_with_raw(browser, fixture)
    page.locator('[data-live-player="15"]').click()
    for skill in ("attack", "block", "reception", "defense"):
        panel = page.locator(f".focus-{skill}")
        value = panel.locator(".focus-skill-summary > strong")
        cls = value.get_attribute("class") or ""
        assert "focus-perf" in cls
        assert panel.locator(".focus-perf-sub").count() == 1
        if skill != "block":
            assert "✓" in panel.locator(".focus-perf-sub").inner_text()
            curve = [c for c in (panel.get_attribute("class") or "").split() if c.startswith("curve-")][0]
            tone = [c for c in cls.split() if c.startswith("tone-")]
            assert curve == ("curve-" + tone[0][5:] if tone else "curve-neutral"), (skill, cls, curve)
        arrow = panel.locator(".focus-eff-trend").get_attribute("class").split()[1]
        expected = page.evaluate(
            "s => { const P = window.VolleyCoachParts; return P.skillTrend(s, P.C.data.events.filter(e =>"
            " String(e.player) === '15' && e.action === s && (+e.set || 1) === 1)); }",
            skill,
        )
        assert arrow == expected, (skill, arrow, expected)
    assert "sets" in page.locator(".focus-block .focus-perf-sub").inner_text()
    assert "NAIA MEN" in (page.locator(".focus-attack .focus-perf").get_attribute("title") or "")
    assert not errors
    page.close()


def test_capture_v1_without_intermediate_contacts_uses_na_curves(browser):
    page, errors = _open_with_raw(browser, V1_REFERENCE)
    page.locator(".live-player-card").filter(has_text="HUGO").click() if page.locator(".live-player-card").filter(has_text="HUGO").count() else page.locator(".live-player-card").first.click()
    assert page.locator("svg.focus-curve").count() == 0
    assert page.locator(".focus-curve-na").count() == 4
    assert "No intermediate contacts" in page.locator(".focus-curve-na").first.inner_text()
    assert "BLK\nNA" in page.locator(".focus-attack .focus-stat-grid").inner_text()
    assert not errors
    page.close()


def test_live_court_requests_rotation_in_portrait(browser):
    page, errors = _open_with_raw(browser, V2_FIXTURE, viewport={"width": 390, "height": 844})
    assert page.locator(".live-landscape-gate").is_visible()
    assert "Rotate the device" in page.locator(".live-landscape-gate").inner_text()
    assert not errors
    page.close()
