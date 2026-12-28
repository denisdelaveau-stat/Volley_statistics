"""Acceptance tests for update 10 / Volley Live Capture v1.17.0 (docs/archive/legacy/update 10.docx)."""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageChops, ImageStat

from spectator_support import V2_FIXTURE, archive_v2, open_spectator
from visual import check_baseline, visual_baselines_or_skip
from helpers import CACHE_NAME

ROOT = Path(__file__).resolve().parents[2]
VIEWPORTS = {
    "1536x1024": {"width": 1536, "height": 1024},
    "1024x768": {"width": 1024, "height": 768},
    "412x915": {"width": 412, "height": 915},
}


def update10_fixture(*, basic=False):
    data = archive_v2([
        (1, 0, "AWAY", "AWAY", "AWAY", "ATTACK", "POINT"),
        (1, 1, "HOME", "AWAY", "HOME", "ATTACK", "POINT"),
        (1, 2, "HOME", "HOME", "HOME", "BLOCK", "POINT"),
        (2, 2, "AWAY", "HOME", "AWAY", "SERVICE", "POINT"),
        (2, 3, "HOME", "AWAY", "HOME", "ATTACK", "POINT"),
        (3, 3, "AWAY", "AWAY", "AWAY", "BLOCK", "POINT"),
        (3, 4, "HOME", "HOME", "HOME", "ATTACK", "POINT"),
    ], basic=basic)
    data["teams"][0]["name"] = "As Cannes"
    data["teams"][1]["name"] = "Frejus"
    data["players"][0].update({"name": "Tristan", "number": 11, "role": "OPP"})
    return data


def contrast_ratio(page, selector):
    return page.locator(selector).first.evaluate(
        r"""e => {
          const rgb=s=>s.match(/\d+/g).slice(0,3).map(Number);
          const lum=s=>{const c=rgb(s).map(v=>v/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));return .2126*c[0]+.7152*c[1]+.0722*c[2]};
          const s=getComputedStyle(e),a=lum(s.color),b=lum(s.backgroundColor);
          return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
        }"""
    )


def test_update10_header_score_connectors_home_delta_and_filters(browser):
    page, errors = open_spectator(browser, update10_fixture(), VIEWPORTS["1536x1024"])
    page.wait_for_timeout(300)

    # Modification 3: real team names never replace the generic labels.
    assert page.locator("#awayName").inner_text() == "AWAY"
    assert page.locator("#homeName").inner_text() == "HOME"
    assert "Frejus" not in page.locator(".timeline-title").inner_text()
    assert "As Cannes" not in page.locator(".timeline-title").inner_text()
    header_boxes = [page.locator("#awayName").bounding_box(), page.locator("#homeName").bounding_box()]
    assert abs(header_boxes[0]["width"] - header_boxes[1]["width"]) < 1
    assert abs(header_boxes[0]["height"] - header_boxes[1]["height"]) < 1

    # Modifications 1 and 4: equal connector tracks and compact delta/card gaps.
    rows = page.locator(".tl-row").evaluate_all(
        """rows => rows.map(r => {
          const rect=s=>r.querySelector(s).getBoundingClientRect().toJSON();
          const marker=r.querySelector('.away-marker'), card=r.querySelector('.event-card.home');
          const homeBar=r.querySelector('.delta-bar.home');
          return {awayConnector:rect('.timeline-connector.away'),homeConnector:rect('.timeline-connector.home'),
                  awayLane:rect('.delta-lane.away'),homeLane:rect('.delta-lane.home'),score:rect('.score-pill'),
                  marker:marker&&marker.getBoundingClientRect().toJSON(),card:card&&card.getBoundingClientRect().toJSON(),
                  homeBar:homeBar&&homeBar.getBoundingClientRect().toJSON()};
        })"""
    )
    for row in rows:
        assert abs(row["awayConnector"]["width"] - row["homeConnector"]["width"]) < 1
        if row["marker"]:
            if row["awayLane"]["width"]:
                assert abs(row["awayLane"]["left"] - row["score"]["right"]) < 1
                assert abs(row["awayConnector"]["left"] - row["awayLane"]["right"]) < 1
            else:
                assert abs(row["awayConnector"]["left"] - row["score"]["right"]) < 1
            assert abs(row["marker"]["left"] - row["awayConnector"]["right"]) < 1
        if row["card"]:
            assert abs(row["homeConnector"]["left"] - row["card"]["right"]) < 1
            if row["homeLane"]["width"]:
                assert abs(row["homeLane"]["left"] - row["homeConnector"]["right"]) < 1
                assert abs(row["score"]["left"] - row["homeLane"]["right"]) < 1
            else:
                assert abs(row["score"]["left"] - row["homeConnector"]["right"]) < 1
            if row["homeBar"]:
                assert abs(row["homeBar"]["right"] - row["homeLane"]["right"]) < 1
                assert abs((row["homeBar"]["top"] + row["homeBar"]["height"] / 2) -
                           (row["card"]["top"] + row["card"]["height"] / 2)) < 1

    # Modifications 2 and 5: attached rally cell, elongated score and equal controls.
    score = page.locator(".score-pill").first.bounding_box()
    rally = page.locator(".rally-caption").first.bounding_box()
    assert score["width"] >= 148
    assert rally["width"] < score["width"]
    assert abs(rally["y"] + rally["height"] - score["y"] - 2) <= 2
    controls = [page.locator('[data-order="oldestFirst"]').bounding_box(),
                page.locator('[data-order="newestFirst"]').bounding_box(),
                page.locator("#windowSize").bounding_box()]
    assert max(c["height"] for c in controls) - min(c["height"] for c in controls) < 1
    assert max(c["width"] for c in controls) - min(c["width"] for c in controls) < 1
    assert contrast_ratio(page, ".segment button.active") >= 4.5
    assert not errors
    page.close()


def test_vivid_score_accents_keep_exactly_one_black_half(browser):
    page, errors = open_spectator(browser, update10_fixture(), VIEWPORTS["1536x1024"])
    observed = page.locator(".tl-row").evaluate_all(
        """rows => rows.map(r => ({accent:r.dataset.scoreAccent,
          colours:[getComputedStyle(r.querySelector('.score-half.away')).backgroundColor,
                   getComputedStyle(r.querySelector('.score-half.home')).backgroundColor]}))"""
    )
    accents = {"so": "rgb(255, 212, 59)", "bp-home": "rgb(24, 184, 90)", "bp-away": "rgb(217, 4, 41)"}
    for row in observed:
        assert row["colours"].count("rgb(5, 7, 11)") == 1
        assert accents[row["accent"]] in row["colours"]
    assert contrast_ratio(page, ".score-half.score-accent.so") >= 4.5
    assert contrast_ratio(page, ".score-half.score-accent.bp-home") >= 4.5
    assert contrast_ratio(page, ".score-half.score-accent.bp-away") >= 4.5
    assert not errors
    page.close()


def test_live_graph_replaces_stats_and_is_json_driven(browser):
    """The v1.17 tab/JSON contract remains; v1.18 supersedes its two-line chart."""
    data = update10_fixture()
    page, errors = open_spectator(browser, data, VIEWPORTS["1536x1024"])
    assert page.locator('[data-tab="stats"]').count() == 0
    assert page.locator('[data-tab="live-graph"]').inner_text() == "GRAPH"
    page.locator('[data-tab="live-graph"]').click()
    assert page.locator('[data-panel="live-graph"]').is_visible()
    assert page.locator(".score-row.home .evolution-cell").count() == 5
    assert page.locator(".score-row.away .evolution-cell").count() == 5
    assert page.locator(".score-delta-chart .delta-point").count() == 5
    assert page.locator(".fault-delta-chart .delta-point").count() == 5
    observed = page.locator(".score-delta-chart .delta-point").evaluate_all("els => els.map(e => +e.dataset.value)")
    expected = [r["score"]["home"] - r["score"]["away"] for r in page.evaluate("VolleySpectator.visibleRows().rows")]
    assert observed == expected
    assert page.locator(".score-delta-chart").get_attribute("aria-label")
    assert page.locator(".fault-delta-chart").get_attribute("aria-label")

    page.locator("#graphWindowSize").select_option("all")
    assert page.locator("#windowSize").input_value() == "all"
    assert page.locator(".score-delta-chart .delta-point").count() == len(data["rallies"])
    page.locator('[data-graph-order="newestFirst"]').click()
    assert page.locator('[data-order="newestFirst"]').get_attribute("aria-pressed") == "true"
    assert page.evaluate("VolleySpectator.visibleRows().rows[0].rally") == len(data["rallies"])
    assert not errors
    page.close()

def test_live_graph_has_empty_state_and_basic_does_not_invent_actions(browser):
    empty = archive_v2([], basic=True)
    page, errors = open_spectator(browser, empty, VIEWPORTS["1024x768"])
    page.locator('[data-tab="live-graph"]').click()
    assert page.locator("#graphEmpty").is_visible()
    assert page.locator("#graphContent").is_hidden()
    assert page.locator(".delta-point").count() == 0
    page.close()

    page, basic_errors = open_spectator(browser, update10_fixture(basic=True), VIEWPORTS["1024x768"])
    assert page.locator(".event-card,.away-marker,.home-action").count() == 0
    page.locator('[data-tab="live-graph"]').click()
    assert page.locator(".score-delta-chart .delta-point").count() == 5
    assert page.locator(".fault-delta-chart .delta-point").count() == 5
    assert not errors and not basic_errors
    page.close()

def test_responsive_internal_scrolling_accessibility_and_offline_cache(browser):
    long_data = archive_v2([(i, 0, "AWAY", "AWAY") for i in range(1, 13)])
    for name, viewport in VIEWPORTS.items():
        page, errors = open_spectator(browser, long_data, viewport)
        page.locator("#windowSize").select_option("all")
        page.locator('[data-tab="live-graph"]').click()
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), name
        scroll = page.locator(".evolution-scroll").evaluate("e => ({client:e.clientWidth,scroll:e.scrollWidth,tab:e.tabIndex})")
        if viewport["width"] <= 780:
            assert scroll["scroll"] > scroll["client"], name
        assert scroll["tab"] == 0
        assert page.locator(".score-legend").get_attribute("aria-label") == "Légende des cellules de score"
        assert not errors, name
        page.close()

    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    assert CACHE_NAME in sw
    for asset in ("spectator.html", "spectator.css", "spectator.js"):
        assert asset in sw

def test_update10_visual_baselines_at_three_viewports(browser, tmp_path):
    visual_baselines_or_skip()
    data = json.loads(V2_FIXTURE.read_text(encoding="utf-8"))
    for name, viewport in VIEWPORTS.items():
        page, errors = open_spectator(browser, data, viewport)
        page.wait_for_timeout(350)
        actual = tmp_path / f"timeline_{name}.png"
        page.screenshot(path=str(actual), full_page=False)
        baseline = ROOT / f"tests/visual_baselines/timeline_{name}_v1_26_1.png"
        check_baseline(actual, baseline, 5.0, (name, "timeline"), (viewport["width"], viewport["height"]))
        assert not errors, name
        page.close()



def test_money_time_marks_the_last_five_points_of_the_set_on_both_charts_as_on_the_coach_side(browser):
    # Product owner 2026-12-28 (UI-SPECTATOR-GRAPH-MONEY, as UI-PLAYER-CARD-164): a hatched gold zone and a bar from the rally
    # where a team reaches 20; nothing for a set that stays under it.
    rows = [(max(0, i // 4), i, "HOME", "HOME") for i in range(1, 31)]
    page, errors = open_spectator(browser, archive_v2(rows), {"width": 1280, "height": 900})
    page.locator('[data-tab="live-graph"]').click()
    page.wait_for_selector(".delta-line-chart")
    assert page.locator(".sp-money").count() == 2, "score chart and faults chart"
    assert "MONEY TIME" in page.locator(".sp-money-label").first.text_content().upper()
    assert page.locator(".score-delta-chart .sp-money-line").count() == 0, "the last 5 rallies are all in it: no bar, the whole chart"
    page.locator("#graphWindowSize").select_option("all")
    page.wait_for_selector(".score-delta-chart .sp-money-line", state="attached")
    line = page.locator(".score-delta-chart .sp-money-line").first
    assert float(line.get_attribute("x1")) > 0, "the bar is where the money time starts"
    assert page.locator(".score-delta-chart .sp-money-zone").first.is_visible()
    page.locator('[data-graph-order="newestFirst"]').click()
    assert page.locator(".score-delta-chart .sp-money-line").count() == 1, "the zone follows the order of the rallies"
    page.close()
    short, errors2 = open_spectator(browser, update10_fixture(), {"width": 1280, "height": 900})
    short.locator('[data-tab="live-graph"]').click()
    short.wait_for_selector(".delta-line-chart")
    assert short.locator(".sp-money").count() == 0, "a set that stays under 20 has no money time"
    assert not errors and not errors2
    short.close()


def test_money_time_hatches_the_timeline_rows_from_the_rally_that_reaches_20_with_a_label(browser):
    # Variant B of 2026-12-28 (UI-SPECTATOR-TIMELINE money time): the rows from the rally where a team reaches 20 are
    # hatched gold, the first of them carries the bar and the label « MONEY TIME »; under the limit nothing is marked.
    rows = [(max(0, i // 4), i, "HOME", "HOME") for i in range(1, 31)]
    page, errors = open_spectator(browser, archive_v2(rows), {"width": 390, "height": 844})
    assert page.locator(".tl-row.money").count() == 5 and page.locator(".tl-row.money-start").count() == 0, "last 5: all in it, no bar"
    page.locator("#windowSize").select_option("all")
    page.wait_for_selector(".tl-row.money-start")
    assert page.locator(".tl-row.money-start").get_attribute("data-rally") == "20"
    assert page.locator(".tl-row.money").count() == 11 and page.locator(".tl-row:not(.money)").count() == 19
    label = page.locator(".tl-row.money-start").evaluate("e => getComputedStyle(e, '::before').content")
    assert "MONEY TIME" in label
    page.locator('[data-order="newestFirst"]').click()
    assert page.locator(".tl-row.money-start.newest-first").count() == 1
    page.close()
    short, errors2 = open_spectator(browser, update10_fixture(), {"width": 390, "height": 844})
    assert short.locator(".tl-row.money").count() == 0
    assert not errors and not errors2
    short.close()
