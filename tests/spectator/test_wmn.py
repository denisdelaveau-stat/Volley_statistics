"""What Matters Now (« Ce qui compte maintenant »), the card of the Spectator View: variant D (docs/specs/UI-SPECTATOR-NOW.md)."""
from __future__ import annotations

import copy

from spectator_support import archive_v2, open_spectator

IPHONE_13 = {"width": 390, "height": 844}
IPAD_MINI_LANDSCAPE = {"width": 1133, "height": 744}


def rows(winners, first="AWAY", skill="ATTACK"):
    """Rows of archive_v2 from the winners, 'H' or 'A' per rally; every point is an action of that skill by the winner
    (by default an attack, by the same HOME player: from 3 HOME points, a player to watch)."""
    home = away = 0
    serving, out = first, []
    for c in winners:
        winner = "HOME" if c == "H" else "AWAY"
        if winner == "HOME":
            home += 1
        else:
            away += 1
        out.append((away, home, winner, serving, winner, skill))
        serving = winner
    return out


MOMENTUM = "HAHAHAHHAHHHH"  # 6 of the last 8 points for HOME: momentum shift
SET_POINT = "HA" * 22 + "HAH"  # 24–23
SIDE_OUT = "HA" * 8  # nothing worth saying, with blocks (not counted for a player to watch)


def card(page):
    return page.evaluate(
        """() => { const c = document.getElementById('wmnCard');
          return { hidden: c.hidden, priority: c.dataset.priority, type: c.dataset.type,
                   label: c.hidden ? '' : document.getElementById('wmnType').textContent.trim(),
                   message: c.hidden ? '' : document.getElementById('wmnMessage').textContent.trim() }; }"""
    )


def test_a_momentum_shift_is_a_quiet_line_under_the_set_bar_on_every_tab(browser):
    page, errors = open_spectator(browser, archive_v2(rows(MOMENTUM)))
    c = card(page)
    assert not c["hidden"]
    assert c["priority"] == "HIGH" and c["type"] == "MOMENTUM_SHIFT"
    assert c["label"] == "▲ CHANGEMENT DE MOMENTUM"
    assert c["message"] == "HOME a gagné 6 des 8 derniers points."
    # Below the set bar, above the content, on every tab; the tab never changes by itself.
    assert page.locator('[data-tab="live-timeline"]').get_attribute("aria-selected") == "true"
    for tab in ["live-score", "live-timeline", "live-graph", "ranking", "follow"]:
        page.click(f'[data-tab="{tab}"]')
        bar = page.locator(".spectator-livebar").bounding_box()
        box = page.locator("#wmnCard").bounding_box()
        panel = page.locator(f'[data-panel="{tab}"]').bounding_box()
        assert bar["y"] + bar["height"] <= box["y"] + 1 and box["y"] + box["height"] <= panel["y"] + 1, tab
    # Variant D: an ordinary insight is a line, not a banner.
    assert page.evaluate("getComputedStyle(document.querySelector('#wmnCard .wmn-line')).borderTopStyle") == "none"
    assert errors == []
    page.close()


def test_a_set_point_becomes_the_amber_banner_with_the_recent_flow(browser):
    page, errors = open_spectator(browser, archive_v2(rows(SET_POINT)))
    c = card(page)
    assert c["priority"] == "CRITICAL" and c["type"] == "CRITICAL_SCORE"
    assert c["label"] == "● BALLE DE SET"
    assert c["message"] == "HOME mène 24–23 après 3 des 5 derniers rallyes."
    assert page.evaluate("getComputedStyle(document.querySelector('#wmnCard .wmn-line')).borderTopStyle") == "solid"
    assert errors == []
    page.close()


def test_nothing_is_shown_when_nothing_matters(browser):
    page, errors = open_spectator(browser, archive_v2(rows(SIDE_OUT, skill="BLOCK")))
    assert card(page)["hidden"]
    assert page.locator("#wmnCard").bounding_box() is None, "no placeholder, no empty card"
    page.close()


def test_no_card_once_the_match_is_over(browser):
    page, errors = open_spectator(browser, archive_v2(rows(MOMENTUM), status="COMPLETED"))
    assert card(page)["hidden"]
    page.close()


def test_why_shows_the_facts_and_view_context_opens_the_momentum(browser):
    page, errors = open_spectator(browser, archive_v2(rows(MOMENTUM)))
    assert page.locator("#wmnEvidence").is_hidden()
    page.click("#wmnWhy")
    assert page.locator("#wmnWhy").get_attribute("aria-expanded") == "true"
    dots = page.locator("#wmnEvidence .wmn-dots i").all_text_contents()
    assert "".join(dots) == MOMENTUM[-8:]
    assert dots.count("H") == 6
    page.click("[data-wmn-open]")
    assert page.locator('[data-tab="live-score"]').get_attribute("aria-selected") == "true"
    assert not card(page)["hidden"], "the insight stays shown"
    assert errors == []
    page.close()


def test_a_dismissed_insight_stays_dismissed_after_a_rebuild(browser):
    doc = archive_v2(rows(MOMENTUM, skill="BLOCK"))
    page, errors = open_spectator(browser, doc)
    page.click("#wmnDismiss")
    assert card(page)["hidden"]
    page.evaluate("window.VolleySpectator.refresh()")
    assert card(page)["hidden"]
    assert errors == []
    page.close()


def test_a_new_point_raises_the_insight_without_moving_the_page(browser):
    page, errors = open_spectator(browser, archive_v2(rows("HAHAHAHHAHH", skill="BLOCK")))
    assert card(page)["hidden"]
    page.click('[data-tab="ranking"]')
    page.evaluate("d => window.VolleySpectator.setArchive(d)", archive_v2(rows("HAHAHAHHAHHH", skill="BLOCK")))
    assert not card(page)["hidden"]
    assert page.locator('[data-tab="ranking"]').get_attribute("aria-selected") == "true"
    assert page.evaluate("document.getElementById('wmnAnnounce').textContent") == (
        "CHANGEMENT DE MOMENTUM. HOME a gagné 6 des 8 derniers points."
    )
    assert errors == []
    page.close()


def test_a_corrected_point_removes_the_insight_at_once(browser):
    doc = archive_v2(rows(SET_POINT))
    page, errors = open_spectator(browser, doc)
    assert card(page)["type"] == "CRITICAL_SCORE"
    fixed = copy.deepcopy(doc)
    fixed["rallies"][-1]["status"] = "VOIDED"
    page.evaluate("d => window.VolleySpectator.setArchive(d)", fixed)
    assert card(page)["type"] != "CRITICAL_SCORE" or card(page)["hidden"]
    assert errors == []
    page.close()


def test_english_wording(browser):
    page, errors = open_spectator(browser, archive_v2(rows(SET_POINT)))
    page.evaluate("localStorage.setItem('volleyLive.language.v1', JSON.stringify('en'))")
    page.reload()
    page.wait_for_timeout(100)
    c = card(page)
    assert c["label"] == "● SET POINT"
    assert c["message"] == "HOME lead 24–23 after winning 3 of the last 5 rallies."
    page.close()


def check_fits(page):
    width = page.evaluate("document.documentElement.scrollWidth")
    assert width <= page.viewport_size["width"], width
    for sel in ["[data-wmn-open]", "#wmnWhy", "#wmnDismiss"]:
        box = page.locator(sel).bounding_box()
        assert box["height"] >= 44 and box["width"] >= 44, sel
        assert box["x"] >= 0 and box["x"] + box["width"] <= page.viewport_size["width"], sel


def test_iphone_13_and_360_px_without_horizontal_scroll(browser):
    for viewport in [IPHONE_13, {"width": 360, "height": 740}]:
        for seq in [MOMENTUM, SET_POINT]:
            page, errors = open_spectator(browser, archive_v2(rows(seq)), viewport=viewport)
            page.click("#wmnWhy")
            check_fits(page)
            assert errors == []
            page.close()


def test_ipad_landscape_card_spans_the_width_under_the_thin_top_line(browser):
    page, errors = open_spectator(browser, archive_v2(rows(SET_POINT)), viewport=IPAD_MINI_LANDSCAPE)
    check_fits(page)
    nav = page.locator(".spectator-nav").bounding_box()
    box = page.locator("#wmnCard").bounding_box()
    assert box["y"] >= nav["y"] + nav["height"] - 1
    assert box["width"] >= nav["width"] - 2
    page.close()


def test_the_insights_switch_turns_every_insight_off_and_is_kept_on_the_device(browser):
    # The « Info » check box beside « Son » and « Anim. » (user request 2026-12-28), checked by default.
    page, errors = open_spectator(browser, archive_v2(rows(MOMENTUM)))
    toggle = page.locator("#wmnToggle")
    assert page.locator("#infoCheck").inner_text() == "Info" and toggle.is_checked()
    assert page.locator("#infoCheck").get_attribute("title") == "Infos en direct affichées"
    assert not card(page)["hidden"]
    page.click("#infoCheck")
    assert not toggle.is_checked() and page.locator("#infoCheck").get_attribute("title") == "Infos en direct masquées"
    assert card(page)["hidden"]
    assert page.evaluate("localStorage.getItem('volleySpectator.insights.enabled')") == "false"
    page.reload()
    page.wait_for_timeout(100)
    assert not page.locator("#wmnToggle").is_checked() and card(page)["hidden"]
    page.evaluate("d => window.VolleySpectator.setArchive(d)", archive_v2(rows(SET_POINT)))
    assert card(page)["hidden"], "switched off: not even a set point"
    page.click("#infoCheck")
    assert card(page)["type"] == "CRITICAL_SCORE", "switched on again: from the current points"
    assert errors == []
    page.close()


def test_an_unreadable_switch_value_reads_as_on(browser):
    page, errors = open_spectator(browser, archive_v2(rows(MOMENTUM)))
    page.evaluate("localStorage.setItem('volleySpectator.insights.enabled', '{oops')")
    page.reload()
    page.wait_for_timeout(100)
    assert page.locator("#wmnToggle").is_checked() and not card(page)["hidden"]
    page.close()


def test_a_phone_shows_only_direct_in_the_status_chip_so_the_four_switches_hold_on_the_line(browser):
    # Variant B of 2026-12-28 (UI-SPECTATOR-FOLLOW-126): « DIRECT · SET 2 » is cut to « DIRECT » under 480 px (the list says the set).
    page, errors = open_spectator(browser, archive_v2(rows(MOMENTUM)), viewport=IPHONE_13)
    assert page.locator("#liveSetStatus").inner_text().strip() in ("DIRECT", "REPLAY")
    assert "SET" in page.locator("#liveSetStatus").text_content()
    alerts, setlist = page.locator("#alertsCheck").bounding_box(), page.locator("#evolutionSet").bounding_box()
    assert alerts["y"] < setlist["y"] + setlist["height"], "the four switches share the line of the set list"
    assert not errors
    page.close()


def test_the_tabs_come_first_and_the_switches_hold_on_one_line_on_a_phone(browser):
    # The « Info », « Son » and « Anim. » check boxes, 44 px each (UI-SPECTATOR-CELEBRATIONS-40, -16), under the tabs;
    # no logo nor name; on an iPhone 13 they share the line of the set list (UI-SPECTATOR-28, user request 2026-12-28).
    for viewport in [IPHONE_13, {"width": 360, "height": 740}]:
        page, errors = open_spectator(browser, archive_v2(rows(MOMENTUM)), viewport=viewport)
        assert page.locator(".spectator-brand, .brand-logo").count() == 0
        for _ in range(2):  # checked, then not checked
            nav, setlist, wmn, sound, anim = page.evaluate(
                """() => ['.spectator-nav', '#evolutionSet', '#infoCheck', '#soundCheck', '#animCheck'].map(s => document.querySelector(s).getBoundingClientRect().toJSON())"""
            )
            assert wmn["top"] >= nav["bottom"] - 1 and setlist["top"] >= nav["bottom"] - 1, (viewport, nav, wmn)
            assert setlist["right"] <= wmn["left"] - 4 and wmn["right"] <= sound["left"], (viewport, setlist, wmn)
            assert sound["right"] <= anim["left"] and anim["right"] <= viewport["width"], (viewport, sound, anim)
            if viewport is IPHONE_13:
                assert wmn["top"] < setlist["bottom"] and wmn["bottom"] > setlist["top"], ("one line", setlist, wmn)
            assert wmn["width"] >= 44 and sound["width"] >= 44 and anim["width"] >= 44
            assert abs(wmn["height"] - sound["height"]) < 1
            assert wmn["top"] == sound["top"] == anim["top"] or abs(wmn["top"] - anim["top"]) < 6
            page.click("#infoCheck")
            page.click("#soundCheck")
            page.click("#animCheck")
        assert not errors
        page.close()


def reference_in_play(set_number, rallies_in_set):
    """The reference match cut during set `set_number` after `rallies_in_set` rallies, still in progress."""
    import json

    from spectator_support import V2_FIXTURE

    doc = json.loads(V2_FIXTURE.read_text(encoding="utf-8"))
    keep = [r for r in doc["rallies"] if r["setNumber"] < set_number]
    keep += [r for r in doc["rallies"] if r["setNumber"] == set_number][:rallies_in_set]
    ids = {r["rallyId"] for r in keep}
    doc["rallies"] = keep
    doc["events"] = [e for e in doc["events"] if e.get("rallyId") in ids or not e.get("rallyId")]
    doc["match"]["lifecycleStatus"] = "IN_PROGRESS"
    doc["match"]["status"] = "IN_PROGRESS"
    doc["match"]["currentSetNumber"] = set_number
    doc["sets"] = [s for s in doc["sets"] if s["setNumber"] <= set_number]
    doc["sets"][-1]["status"] = "IN_PROGRESS"
    doc["sets"][-1].pop("finalScore", None)
    return doc


def test_a_player_to_watch_from_the_reference_match_opens_follow_on_that_player(browser):
    # Phase 2 (-12, -43): on the recorded match, set 2 after 8 rallies, a HOME attacker has 3 points on his last 3 attacks.
    page, errors = open_spectator(browser, reference_in_play(2, 8))
    c = card(page)
    assert c["type"] == "PLAYER_HOT_STRETCH" and c["label"] == "▲ JOUEUR À SUIVRE", c
    assert " : 3 points sur ses 3 dernières attaques saisies." in c["message"] and c["message"].startswith("#"), c
    number = c["message"].split(" ")[0][1:]
    page.click("[data-wmn-open]")
    assert page.locator('[data-tab="follow"]').get_attribute("aria-selected") == "true"
    assert page.locator("#followPick option:checked").inner_text().find("#" + number) >= 0
    assert errors == []
    page.close()
