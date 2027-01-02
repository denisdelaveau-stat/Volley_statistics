"""SPECTATOR VIEW SUIVRE tab, variant A « fiche joueur » (UI-SPECTATOR-FOLLOW, 2026-12-28): the followed players as
chips, the list of the team, the star, the limit of three, undo, persistence on the device, the card of one player
(successes only), its highlights, the alerts, the touch targets. The fixture is the ranking one with two more players."""
from __future__ import annotations

import json

from helpers import ROOT
from spectator_support import archive_v2, open_spectator, ranking_fixture

KEY = "volleySpectator.follow.v1"


def fixture():
    data = ranking_fixture()
    data["players"] += [
        {"playerId": "p9", "teamId": "home", "number": 9, "name": "Casey", "role": "S"},
        {"playerId": "p3", "teamId": "home", "number": 3, "name": "Drew", "role": "L"},
    ]
    return data


def follow_tab(browser, viewport=None, data=None):
    page, errors = open_spectator(browser, data or fixture(), viewport or {"width": 390, "height": 844})
    page.locator('[data-tab="follow"]').click()
    page.wait_for_selector(".follow-chips", state="attached")
    return page, errors


def follow(page, number):
    """Chooses the player in the drop box: it is followed and its card is shown."""
    page.locator("#followPick").select_option(f"HOME:{number}")


def test_only_one_player_is_followed_and_choosing_another_replaces_it(browser):
    # -124 (2026-12-28): one player at most; the drop box keeps every HOME player and shows the one followed; choosing
    # another replaces the first (no chip, no limit message); the empty choice stops following.
    page, errors = follow_tab(browser)
    follow(page, 7)
    follow(page, 8)
    stored = json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))
    assert [f["number"] for f in stored["followed"]] == ["8"] and stored["selected"]["number"] == "8"
    assert page.locator(".follow-chip, .follow-caption").count() == 0
    assert page.locator("#followPick").input_value() == "HOME:8"
    assert page.locator("#followPick option").count() == 6, "every player stays in the list"
    assert "ALEX" not in page.locator("#followPick option:checked").inner_text().upper()
    page.locator("#followPick").select_option("")
    stored = json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))
    assert stored["followed"] == [] and page.locator(".follow-figures").count() == 0
    assert not errors
    page.close()


def test_an_old_save_with_three_followed_players_keeps_only_the_selected_one(browser):
    page, errors = follow_tab(browser)
    follow(page, 7)
    saved = json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))
    for n, slot in (("8", 1), ("9", 2)):
        saved["followed"].append({"team": "HOME", "number": n, "name": "X", "playerId": None, "slot": slot})
    saved["selected"] = {"team": "HOME", "number": "8"}
    page.evaluate("(v) => localStorage.setItem('%s', JSON.stringify(v))" % KEY, saved)
    page.reload()
    page.wait_for_selector(".follow-figures")
    stored = json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))
    assert [f["number"] for f in stored["followed"]] == ["8"]
    assert not errors
    page.close()


def test_the_choice_stays_on_the_device_and_survives_a_reload(browser):
    page, _ = follow_tab(browser)
    follow(page, 7)
    stored = json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))
    assert [f["number"] for f in stored["followed"]] == ["7"]
    assert stored["selected"] == {"team": "HOME", "number": "7"}
    page.reload()
    page.wait_for_selector(".follow-chips", state="attached")
    assert page.locator("#followPick").input_value() == "HOME:7" and "ALEX" in page.locator("#followPick option:checked").inner_text().upper()
    page.close()


def test_an_unreadable_stored_value_gives_the_empty_default_without_an_error(browser):
    page, errors = open_spectator(browser, fixture(), {"width": 390, "height": 844})
    page.evaluate(f"localStorage.setItem('{KEY}', '{{not json')")
    page.reload()
    page.locator('[data-tab="follow"]').click()
    page.wait_for_selector(".follow-chips", state="attached")
    assert page.locator(".follow-figures").count() == 0
    assert not errors
    page.close()


def test_every_touch_target_is_at_least_44_px_on_a_phone(browser):
    page, _ = follow_tab(browser)
    follow(page, 7)
    small = page.evaluate(
        """() => [...document.querySelectorAll('.follow-pick-select, .follow-chip, .follow-seg button, .follow-body, .follow-cta, .follow-btn, .follow-more')]
          .map(e => { const r = e.getBoundingClientRect(); return [e.className, Math.round(r.width), Math.round(r.height)]; })
          .filter(([, w, h]) => w < 44 || h < 44)"""
    )
    assert small == []
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "no horizontal scroll"
    page.close()


def test_the_card_shows_the_successes_the_highlights_and_the_scope_toggle_and_nothing_else(browser):
    # -36, -39, -40, -106, -107, -125: no card of the player (the drop box names it), Match / Set n, counts of successes, « Ses moments forts »; no form, no chart, no
    # team switch, no percentage.
    page, errors = follow_tab(browser)
    follow(page, 7)
    page.wait_for_selector(".follow-figures")
    assert "#7" in page.locator("#followPick option:checked").inner_text().upper(), "the player is named in the drop box, no card of the player"
    assert page.locator(".follow-banner, .follow-cta, .follow-card-a .name").count() == 0
    assert "Points marqués" in page.locator(".follow-tiles").inner_text()
    assert page.locator(".follow-label", has_text="Ses moments forts").count() == 1
    for gone in (".follow-chart", ".follow-pill", ".follow-form", "[data-follow-team]", "[data-follow-form-info]", ".follow-roster", ".follow-list"):
        assert page.locator(gone).count() == 0, gone
    assert "%" not in page.locator(".follow-card-a").inner_text()
    page.locator('[data-follow-scope="set"]').click()
    assert page.locator('[data-follow-scope="set"]').get_attribute("aria-pressed") == "true"
    assert json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))["scope"] == "set"
    assert not errors
    page.close()


def test_the_players_are_chosen_in_a_drop_box_by_jersey_number(browser):
    # -24 to -26, -118: no player button on the page, one drop box « + Suivre un joueur » with the HOME players by jersey
    # number and public position; choosing one follows it and shows its card; 
    # the player followed stays in the list.
    page, errors = follow_tab(browser)
    assert page.evaluate("location.hash") == "#follow"
    assert page.locator('[data-tab="follow"]').inner_text().strip() == "SUIVRE"
    assert page.locator("button[data-follow-open], [data-follow-star], .follow-row, .follow-list").count() == 0
    assert "Choisissez un joueur" in page.locator(".follow-pick").inner_text()
    options = page.locator("#followPick option").all_inner_texts()
    assert [o.split()[0] for o in options] == ["+", "#3", "#7", "#8", "#9", "#12"], options
    assert any("Pointu" in o for o in options) and any("Libéro" in o for o in options)
    follow(page, 7)
    assert "ALEX" in page.locator("#followPick option:checked").inner_text().upper(), "the player chosen is shown in the drop box"
    assert "#7" in " ".join(page.locator("#followPick option").all_inner_texts()), "the player followed stays in the list"
    assert not errors
    page.close()


def test_a_match_with_only_the_score_has_no_follow_tab_and_a_focus_match_follows_its_player(browser):
    # -123 (2026-12-28): SCORE: the tab is absent (and the timeline takes its place when it was open); PLAYER (one player
    # followed, match.focus.player): that player is followed and shown by default, with no drop box and no « Suivi » button;
    # FULL: the drop box.
    score = fixture()
    score["match"]["detailLevel"] = "basic"
    page, errors = open_spectator(browser, score, {"width": 390, "height": 844})
    assert page.locator('[data-tab="follow"]').is_hidden()
    assert page.locator(".spectator-nav.four-tabs").count() == 1
    page.evaluate("location.hash = '#follow'; location.reload()")
    page.wait_for_timeout(300)
    assert page.locator('[data-tab="live-timeline"]').get_attribute("aria-selected") == "true"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth") and not errors
    page.close()
    focus = fixture()
    focus["match"]["entryMode"] = "PLAYER"
    focus["match"]["focus"] = {"player": 7}
    page, errors = follow_tab(browser, data=focus)
    assert "ALEX" in page.locator(".follow-pick-fixed").inner_text().upper() and page.locator("#followPick").count() == 0
    assert page.locator(".follow-figures").is_visible()
    stored = json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))
    assert [f["number"] for f in stored["followed"]] == ["7"] and stored["selected"]["number"] == "7"
    assert not errors
    page.close()
    page, errors = follow_tab(browser)
    assert page.locator('[data-tab="follow"]').is_visible() and page.locator("#followPick").is_visible()
    page.close()


def test_the_libero_card_shows_no_total_of_receptions(browser):
    # -41 (2026-12-28): with the good receptions, a total would give the reception rate an opponent could read.
    page, errors = follow_tab(browser)
    follow(page, 3)
    labels = page.locator(".follow-tile span").all_inner_texts()
    assert labels == ["Défenses réussies", "Bonnes réceptions"], labels
    assert not errors
    page.close()


def test_the_demo_match_lists_the_highlights_with_good_digs_newest_first_and_see_all(browser):
    # -49 (2026-12-28): « Ses moments forts » of the player, newest first, with the good digs; five, then « Voir tout (n) ».
    demo = json.loads((ROOT / "statistics" / "data" / "match_demo_v4.json").read_text(encoding="utf-8"))
    page, errors = open_spectator(browser, demo, {"width": 390, "height": 844})
    page.locator('[data-tab="follow"]').click()
    follow(page, 4)
    feed = page.locator(".follow-feed li")
    assert feed.count() == 5
    more = page.locator("[data-follow-more]")
    total = int(more.inner_text().split("(")[1].rstrip(")"))
    assert total > 5
    sets = [int(t.split()[1]) for t in page.locator(".follow-feed .when").all_inner_texts()]
    assert sets == sorted(sets, reverse=True), "newest first"
    more.click()
    assert feed.count() == total
    assert "Belle défense" in page.locator(".follow-feed").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors
    page.close()


IPAD_MINI_LANDSCAPE = {"width": 1133, "height": 744}
IPAD_MINI_PORTRAIT = {"width": 744, "height": 1133}


def card(browser, viewport):
    page, errors = open_spectator(browser, fixture(), viewport)
    page.locator('[data-tab="follow"]').click()
    follow(page, 7)
    page.wait_for_selector(".follow-figures")
    return page, errors


def test_on_a_tablet_the_figures_are_left_and_the_highlights_right_on_a_phone_one_column(browser):
    box = "s => { const r = document.querySelector(s).getBoundingClientRect(); return {x: r.x, y: r.y, b: r.bottom}; }"
    for viewport in (IPAD_MINI_LANDSCAPE, IPAD_MINI_PORTRAIT, {"width": 1440, "height": 900}):
        page, errors = card(browser, viewport)
        fig, mom = page.evaluate(box, ".follow-figures"), page.evaluate(box, ".follow-moments")
        assert mom["x"] > fig["x"] + 100, (viewport, fig, mom)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors
        page.close()
    for viewport in ({"width": 390, "height": 844}, {"width": 360, "height": 740}):
        page, errors = card(browser, viewport)
        fig, mom = page.evaluate(box, ".follow-figures"), page.evaluate(box, ".follow-moments")
        assert mom["y"] >= fig["b"] - 1 and abs(mom["x"] - fig["x"]) < 2, (viewport, fig, mom)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors
        page.close()


def test_ipad_mini_landscape_shows_the_thin_top_line_under_the_tabs(browser):
    # -83 (UI-SPECTATOR-15, -28): the tabs, then one thin line (score, set, live status, switches) under them.
    page, errors = card(browser, IPAD_MINI_LANDSCAPE)
    nav = page.evaluate("document.querySelector('.spectator-nav').getBoundingClientRect().toJSON()")
    assert nav["top"] <= 10, ("the tabs come first", nav)
    top = page.evaluate(
        """() => ['#headerMatchScore', '.spectator-livebar', '#soundToggle'].map(s => {
          const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; })"""
    )
    assert all(t >= nav["bottom"] - 1 and bottom <= nav["bottom"] + 48 for t, bottom in top), ("one thin line under the tabs", top)
    assert "HOME" in page.locator("#headerMatchScore").inner_text() and "Sets" in page.locator("#headerMatchScore").inner_text()
    assert page.evaluate("document.querySelector('.follow-pick-select').getBoundingClientRect().bottom") <= 744
    assert not errors
    page.close()


def with_ace_of_seven():
    """The fixture plus one rally in which #7 scores an ace (the next live update)."""
    data = fixture()
    data["rallies"].append(
        {
            "rallyId": "r5", "setId": "s1", "setNumber": 1, "rallyNumber": 5, "status": "CLOSED",
            "servingTeamId": "home", "receivingTeamId": "away", "phaseAtStart": "SERVE",
            "scoreBefore": {"our": 2, "opponent": 2}, "scoreAfter": {"our": 3, "opponent": 2},
            "winnerTeamId": "home", "terminalEventId": "ace5",
        }
    )
    data["events"].append(
        {
            "eventId": "ace5", "eventType": "ACTION", "rallyId": "r5", "setNumber": 1, "sequenceNumber": 40,
            "actionOrder": 40, "teamId": "home", "playerId": "p7", "actionType": "SERVICE", "evaluation": "POINT",
            "winnerTeamId": "home", "scoreAfter": {"our": 3, "opponent": 2}, "status": "ACTIVE",
        }
    )
    return data


def push(page, data):
    page.evaluate(
        """d => { const v = JSON.stringify(d); localStorage.setItem('volleySpectator.archive.v1', v);
          window.dispatchEvent(new StorageEvent('storage', {key: 'volleySpectator.archive.v1', newValue: v})); }""",
        data,
    )


def test_alerts_are_off_by_default_and_the_first_activation_explains_what_is_sent(browser):
    # -126 (2026-12-28): the switch « Alertes » is in the header with Info, Son and Anim.; no bar at the bottom of the tab
    page, errors = follow_tab(browser)
    assert page.locator(".follow-alertbar, [data-follow-alerts]").count() == 0
    box = page.locator("#alertsToggle")
    assert page.locator("#alertsCheck").is_visible() and "Alertes" in page.locator("#alertsCheck").inner_text()
    assert not box.is_checked()
    box.click(force=True)
    sheet = page.locator(".follow-sheet")
    assert "ace, un bloc, un point de set ou de match" in sheet.inner_text()
    assert not box.is_checked(), "still off until the choice is made"
    page.locator("[data-follow-alerts-inapp]").click()
    assert page.locator(".follow-sheet").count() == 0
    assert box.is_checked()
    stored = json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))["alerts"]
    assert stored == {"on": True, "system": False, "seen": True}
    box.click(force=True)  # off again: no second explanation
    assert page.locator(".follow-sheet").count() == 0
    assert not box.is_checked()
    assert not errors
    page.close()


def test_the_alerts_switch_is_next_to_info_and_opens_the_explanation_from_any_tab(browser):
    page, errors = open_spectator(browser, fixture(), {"width": 390, "height": 844})
    assert page.locator('[data-tab="live-timeline"]').get_attribute("aria-selected") == "true"
    info, alerts = page.locator("#infoCheck").bounding_box(), page.locator("#alertsCheck").bounding_box()
    assert abs(info["y"] - alerts["y"]) < 4 and alerts["x"] > info["x"], "same line, next to Info"
    page.locator("#alertsToggle").click(force=True)
    assert page.locator('[data-tab="follow"]').get_attribute("aria-selected") == "true", "the sheet lives in the tab"
    assert page.locator(".follow-sheet").is_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    score = fixture()
    score["match"]["detailLevel"] = "basic"
    page.close()
    page, errors = open_spectator(browser, score, {"width": 390, "height": 844})
    assert page.locator("#alertsCheck").is_hidden(), "no player data, no alerts"
    assert not errors
    page.close()


def test_a_followed_player_ace_raises_one_banner_after_the_hold_and_a_tap_opens_the_player(browser):
    page, errors = follow_tab(browser)
    follow(page, 7)
    page.locator("#alertsToggle").click(force=True)
    page.locator("[data-follow-alerts-inapp]").click()
    page.clock.install()
    push(page, with_ace_of_seven())
    page.clock.run_for(5000)
    assert page.locator("#followBanner").is_hidden(), "still inside the 10 s hold window"
    page.clock.run_for(6000)
    banner = page.locator("#followBanner")
    assert banner.is_visible()
    text = banner.inner_text()
    assert "Ace de #7 ALEX" in text and "Set 1 · 3-2" in text, text
    page.clock.run_for(4500)
    assert banner.is_hidden(), "the banner stays 4 seconds"
    assert not errors
    page.close()


def test_nothing_is_raised_for_a_player_not_followed_or_while_the_switch_is_off(browser):
    page, _ = follow_tab(browser)
    page.locator("#alertsToggle").click(force=True)
    page.locator("[data-follow-alerts-inapp]").click()  # on, but nobody is followed
    page.clock.install()
    push(page, with_ace_of_seven())
    page.clock.run_for(40000)
    assert page.locator("#followBanner").count() == 0 or page.locator("#followBanner").is_hidden()
    page.close()


def test_a_player_not_known_to_have_been_in_the_match_shows_dashes_not_zeros(browser):
    page, _ = follow_tab(browser)
    follow(page, 3)  # the libero of the fixture has no action and no line-up
    values = page.locator(".follow-tile b").all_inner_texts()
    assert values and set(values) == {"–"}, values
    page.close()


def test_the_demonstration_label_appears_only_for_a_fixture(browser):
    data = fixture()
    data["match"]["status"] = "TEST_FIXTURE"
    page, _ = open_spectator(browser, data, {"width": 390, "height": 844})
    page.locator('[data-tab="follow"]').click()
    page.wait_for_selector(".follow-chips", state="attached")
    assert "DONNÉES DE DÉMONSTRATION" in page.locator(".follow-demo").inner_text()
    page.close()
    page, _ = follow_tab(browser)
    assert page.locator(".follow-demo").count() == 0
    page.close()


def test_a_new_highlight_carries_the_tag_for_60_seconds_and_history_never_does(browser):
    page, errors = follow_tab(browser)
    follow(page, 7)
    assert page.locator(".follow-new").count() == 0, "what the player already had is not new"
    page.clock.install()
    push(page, with_ace_of_seven())
    page.clock.run_for(1000)
    assert page.locator(".follow-feed .follow-new").count() == 1
    assert "NOUVEAU" in page.locator(".follow-feed .follow-new").inner_text()
    page.clock.run_for(61000)
    assert page.locator(".follow-new").count() == 0
    assert not errors
    page.close()


def test_the_thin_top_line_is_only_for_a_landscape_tablet(browser):
    # Phone and portrait: the tabs, then the set bar and the switches; the header score is not shown.
    for viewport in ({"width": 390, "height": 844}, IPAD_MINI_PORTRAIT):
        page, errors = card(browser, viewport)
        assert not page.locator("#headerMatchScore").is_visible()
        nav = page.evaluate("document.querySelector('.spectator-nav').getBoundingClientRect().bottom")
        bar = page.evaluate("document.querySelector('.spectator-livebar').getBoundingClientRect().top")
        assert bar >= nav - 1, (viewport, "the set bar stays under the tabs")
        page.close()


def test_the_compact_top_leaves_no_gap_on_a_large_screen_with_little_content(browser):
    # -15: on a computer in landscape the page is at least the screen high; the free height goes below the content,
    # never between the top line, the tabs and the tab content.
    page, errors = open_spectator(browser, archive_v2([(0, 1, "HOME", "HOME")]), {"width": 1536, "height": 1024})
    page.click('[data-tab="ranking"]')
    top = page.evaluate(
        """() => ['.spectator-nav', '#soundToggle', 'main'].map(s => Math.round(document.querySelector(s).getBoundingClientRect().top))"""
    )
    assert top[0] <= 10 and top[1] <= 64 and top[2] <= 112, top
    assert not errors
    page.close()


def test_a_match_entered_in_the_application_fills_the_card_of_the_player(browser):
    """UI-SPECTATOR-FOLLOW-09: Capture v1, the format of every live, carries no rally; the card is not empty."""
    kinds = [("attack", "point", 7), ("attack", "error", 7), ("block", "point", 7), ("reception", "neutral", 8), ("service", "point", 8)]
    events = [{"id": i + 1, "set": 1, "player": p, "action": a, "result": r, "winningTeam": "team2" if r == "error" else "team1",
               "scoreA": i, "scoreB": 1, "timestamp": f"2026-12-18T12:00:{10 + i}.000Z"} for i, (a, r, p) in enumerate(kinds)]
    roster = [{"number": n, "name": name, "position": "oh", "present": True, "active": True} for n, name in ((7, "Alex"), (8, "Sam"))]
    data = {"format": "volley-live-capture", "version": 1, "events": events, "chartData": [],
            "match": {"id": "m-live", "name": "Biot U15 vs Nice", "status": "finished", "currentSet": 1, "detailLevel": "advanced",
                      "team": {"name": "Biot U15", "roster": roster}, "opponent": {"name": "Nice"}, "firstRally": {"antibesState": "reception"}}}
    page, errors = open_spectator(browser, data, {"width": 390, "height": 844})
    page.locator('[data-tab="follow"]').click()
    page.locator("#followPick").select_option("HOME:7")
    page.locator(".follow-figures").wait_for()
    assert page.locator(".follow-tile b").all_inner_texts() == ["2", "1", "1", "0"]
    assert page.locator(".follow-feed li").count() == 2
    assert errors == []
    page.close()
