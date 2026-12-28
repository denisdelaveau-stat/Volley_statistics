"""SPECTATOR VIEW FOLLOW tab (UI-SPECTATOR-FOLLOW): the followed players row, the star, the limit of three, undo,
persistence on the device, the touch targets. The fixture is the ranking one with two more players."""
from __future__ import annotations

import json

from spectator_support import archive_v2, open_spectator, ranking_fixture

KEY = "volleySpectator.follow.v1"


def fixture():
    data = ranking_fixture()
    data["players"] += [
        {"playerId": "p9", "teamId": "home", "number": 9, "name": "Casey", "role": "S"},
        {"playerId": "p3", "teamId": "home", "number": 3, "name": "Drew", "role": "L"},
    ]
    return data


def follow_tab(browser, viewport=None):
    page, errors = open_spectator(browser, fixture(), viewport or {"width": 390, "height": 844})
    page.locator('[data-tab="follow"]').click()
    page.wait_for_selector(".follow-card")
    return page, errors


def star(page, number):
    return page.locator(f'[data-follow-star="HOME:{number}"]').first


def test_the_tab_lists_the_home_roster_by_jersey_number_with_public_positions(browser):
    page, errors = follow_tab(browser)
    assert page.evaluate("location.hash") == "#follow"
    assert page.locator('[data-tab="follow"]').get_attribute("aria-selected") == "true"
    numbers = page.locator(".follow-card .num").all_inner_texts()
    assert numbers == ["3", "7", "8", "9", "12"]
    cards = page.locator(".follow-card").all_inner_texts()
    assert any("Pointu" in c for c in cards) and any("Libéro" in c for c in cards)
    assert not errors
    page.close()


def test_following_is_limited_to_three_and_the_fourth_is_refused_with_a_message(browser):
    page, errors = follow_tab(browser)
    for n in (7, 8, 9):
        star(page, n).click()
    assert page.locator(".follow-chip:not(.add)").count() == 3
    assert page.locator(".follow-chip.add").count() == 0, "no empty slot when three are followed"
    star(page, 12).click()
    assert "déjà 3 joueurs" in page.locator(".follow-toast").inner_text()
    assert page.locator(".follow-chip:not(.add)").count() == 3
    assert not errors
    page.close()


def test_slots_keep_their_colour_and_an_unfollow_can_be_undone(browser):
    page, _ = follow_tab(browser)
    for n in (7, 8, 9):
        star(page, n).click()
    colours = page.evaluate("[...document.querySelectorAll('.follow-chip:not(.add)')].map(c => c.style.getPropertyValue('--slot'))")
    assert colours == ["#21e4df", "#b497f5", "#ffd15b"]
    star(page, 8).click()
    assert "Joueur retiré" in page.locator(".follow-toast").inner_text()
    assert page.locator(".follow-chip:not(.add)").count() == 2
    page.locator("[data-follow-undo]").click()
    colours = page.evaluate("[...document.querySelectorAll('.follow-chip:not(.add)')].map(c => c.style.getPropertyValue('--slot'))")
    assert colours == ["#21e4df", "#b497f5", "#ffd15b"], "back in the same slot"
    page.close()


def test_the_add_slot_starts_a_mode_where_the_next_star_follows_and_ends_it(browser):
    page, _ = follow_tab(browser)
    page.locator("[data-follow-add]").click()
    assert "étoile" in page.locator(".follow-caption").inner_text()
    assert page.locator(".follow-card.pulse").count() == 5
    # The stars pulse without end: Playwright clicks only an element that does not move, which took about 8 seconds of
    # retries. The animation is paused (the star stays visible, and the click still checks that it receives it).
    page.add_style_tag(content=".follow-star { animation-play-state: paused !important; }")
    star(page, 7).click()
    assert "étoile d’un joueur" not in page.locator(".follow-caption").inner_text(), "the add mode ended"
    assert page.locator(".follow-card.pulse").count() == 0
    page.close()


def test_the_choice_stays_on_the_device_and_survives_a_reload(browser):
    page, _ = follow_tab(browser)
    star(page, 7).click()
    page.locator('[data-follow-open="HOME:7"]').first.click()
    stored = json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))
    assert [f["number"] for f in stored["followed"]] == ["7"]
    assert stored["selected"] == {"team": "HOME", "number": "7"}
    page.reload()
    page.wait_for_selector(".follow-card")
    assert page.locator(".follow-chip:not(.add)").count() == 1
    assert "ALEX" in page.locator(".follow-banner").inner_text().upper()
    page.close()


def test_an_unreadable_stored_value_gives_the_empty_default_without_an_error(browser):
    page, errors = open_spectator(browser, fixture(), {"width": 390, "height": 844})
    page.evaluate(f"localStorage.setItem('{KEY}', '{{not json')")
    page.reload()
    page.locator('[data-tab="follow"]').click()
    page.wait_for_selector(".follow-card")
    assert page.locator(".follow-chip:not(.add)").count() == 0
    assert not errors
    page.close()


def test_the_opponent_roster_is_not_offered_when_it_is_not_published(browser):
    page, _ = follow_tab(browser)
    assert page.locator('[data-follow-team="AWAY"]').is_disabled()
    assert "adverse" in page.locator(".follow-note").inner_text()
    page.close()


def test_every_touch_target_is_at_least_44_px_on_a_phone(browser):
    page, _ = follow_tab(browser)
    star(page, 7).click()
    small = page.evaluate(
        """() => [...document.querySelectorAll('.follow-star, .follow-chip, .follow-seg button, .follow-body')]
          .map(e => { const r = e.getBoundingClientRect(); return [e.className, Math.round(r.width), Math.round(r.height)]; })
          .filter(([, w, h]) => w < 44 || h < 44)"""
    )
    assert small == []
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "no horizontal scroll"
    page.close()


def test_the_detail_card_shows_the_tiles_the_chart_and_the_highlights_and_the_scope_toggle(browser):
    page, errors = follow_tab(browser)
    page.locator('[data-follow-open="HOME:7"]').first.click()
    page.wait_for_selector(".follow-banner")
    assert page.locator(".follow-cta").count() == 1, "a player not followed offers « Suivre »"
    assert page.locator(".follow-tile").count() >= 1
    assert "Points" in page.locator(".follow-tiles").inner_text()
    assert page.locator(".follow-label", has_text="Moments forts").count() == 1
    page.locator('[data-follow-scope="set"]').click()
    assert page.locator('[data-follow-scope="set"]').get_attribute("aria-pressed") == "true"
    assert json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))["scope"] == "set"
    assert not errors
    page.close()


FORMS = {"En forme", "Dans son rythme", "Dans le match", "Prend ses marques"}


def test_every_home_card_carries_a_form_band_with_one_of_the_four_words(browser):
    page, errors = follow_tab(browser)
    bands = [b.strip().lstrip("↗→●◔ ").strip() for b in page.locator(".follow-card .follow-form").all_inner_texts()]
    assert len(bands) == 5
    assert set(bands) <= FORMS, bands
    assert not errors
    page.close()


def test_form_bands_use_no_red_green_or_blue_and_the_icon_is_decorative(browser):
    page, _ = follow_tab(browser)
    colours = page.evaluate(
        "[...document.querySelectorAll('.follow-form')].map(e => getComputedStyle(e).backgroundColor)"
    )
    allowed = {"rgb(42, 58, 82)", "rgb(33, 228, 223)"}
    assert set(colours) <= allowed, colours
    assert page.locator(".follow-form [aria-hidden='true']").count() == page.locator(".follow-form").count()
    page.close()


def test_the_banner_shows_the_form_and_the_info_button_explains_it(browser):
    page, _ = follow_tab(browser)
    page.locator('[data-follow-open="HOME:7"]').first.click()
    assert page.locator(".follow-banner .follow-pill").count() == 1
    assert page.locator(".follow-explain").count() == 0
    page.locator("[data-follow-form-info]").click()
    text = page.locator(".follow-explain").inner_text()
    assert "allure du set en cours" in text and "Prend ses marques" in text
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
    page, errors = follow_tab(browser)
    bar = page.locator(".follow-alertbar")
    assert "désactivées" in bar.inner_text()
    assert page.locator("[data-follow-alerts]").get_attribute("aria-checked") == "false"
    page.locator("[data-follow-alerts]").click()
    sheet = page.locator(".follow-sheet")
    assert "ace, un bloc, un point de set ou de match" in sheet.inner_text()
    page.locator("[data-follow-alerts-inapp]").click()
    assert page.locator(".follow-sheet").count() == 0
    assert page.locator("[data-follow-alerts]").get_attribute("aria-checked") == "true"
    stored = json.loads(page.evaluate(f"localStorage.getItem('{KEY}')"))["alerts"]
    assert stored == {"on": True, "system": False, "seen": True}
    page.locator("[data-follow-alerts]").click()  # off again: no second explanation
    assert page.locator(".follow-sheet").count() == 0
    assert page.locator("[data-follow-alerts]").get_attribute("aria-checked") == "false"
    assert not errors
    page.close()


def test_a_followed_player_ace_raises_one_banner_after_the_hold_and_a_tap_opens_the_player(browser):
    page, errors = follow_tab(browser)
    star(page, 7).click()
    page.locator("[data-follow-alerts]").click()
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
    page.locator("[data-follow-alerts]").click()
    page.locator("[data-follow-alerts-inapp]").click()  # on, but nobody is followed
    page.clock.install()
    push(page, with_ace_of_seven())
    page.clock.run_for(40000)
    assert page.locator("#followBanner").count() == 0 or page.locator("#followBanner").is_hidden()
    page.close()


def test_the_caption_follows_the_state_and_the_bottom_strip_holds_team_and_form(browser):
    page, errors = follow_tab(browser)
    caption = page.locator(".follow-caption")
    assert "Touchez l’étoile d’une carte" in caption.inner_text()
    for n in (7, 8, 9):
        star(page, n).click()
    assert "Vous suivez 3 joueurs." in caption.inner_text()
    strip = page.locator(".follow-strip")
    assert strip.locator("[data-follow-team]").count() == 2
    assert strip.locator("[data-follow-form-info]").count() == 1
    assert "Mises à jour en direct" in page.locator(".follow-foot").inner_text()
    assert not errors
    page.close()


def test_a_player_not_known_to_have_been_in_the_match_shows_dashes_not_zeros(browser):
    page, _ = follow_tab(browser)
    page.locator('[data-follow-open="HOME:3"]').first.click()  # the libero of the fixture has no action and no line-up
    values = page.locator(".follow-tile b").all_inner_texts()
    assert values and set(values) == {"–"}, values
    page.close()


def test_the_demonstration_label_appears_only_for_a_fixture(browser):
    data = fixture()
    data["match"]["status"] = "TEST_FIXTURE"
    page, _ = open_spectator(browser, data, {"width": 390, "height": 844})
    page.locator('[data-tab="follow"]').click()
    page.wait_for_selector(".follow-card")
    assert "DONNÉES DE DÉMONSTRATION" in page.locator(".follow-demo").inner_text()
    page.close()
    page, _ = follow_tab(browser)
    assert page.locator(".follow-demo").count() == 0
    page.close()


def test_a_new_highlight_carries_the_tag_for_60_seconds_and_history_never_does(browser):
    page, errors = follow_tab(browser)
    page.locator('[data-follow-open="HOME:7"]').first.click()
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


# ------------------------------------------------------------------ the board on a tablet (UI-SPECTATOR-FOLLOW-11 to -16)
IPAD_MINI_LANDSCAPE = {"width": 1133, "height": 744}
IPAD_MINI_PORTRAIT = {"width": 744, "height": 1133}

BOARD = """() => {
  const box = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
  const roster = document.querySelector('.follow-roster');
  const cards = [...document.querySelectorAll('.follow-roster .follow-card')].map(c => c.getBoundingClientRect());
  const tops = [...new Set(cards.map(c => Math.round(c.top)))];
  return {
    main: box('.follow-main'), side: box('.follow-side'), roster: box('.follow-roster'),
    columns: cards.filter(c => Math.round(c.top) === tops[0]).length,
    square: cards.every(c => Math.abs(c.width - c.height) <= 1),
    width: cards.length ? Math.round(cards[0].width) : 0,
    visibleRows: roster ? Math.round(roster.clientHeight / (cards[0].height + 8)) : 0,
    scrolls: roster ? roster.scrollHeight > roster.clientHeight + 1 : false,
    clipped: [...document.querySelectorAll('.follow-form')].filter(f => f.scrollWidth > f.clientWidth + 1).length,
    smallText: [...document.querySelectorAll('.follow-roster .follow-card *')].filter(e => e.offsetParent && e.children.length === 0
      && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 11).length,
    overlap: cards.some((a, i) => cards.some((b, j) => i < j && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)),
    hscroll: document.documentElement.scrollWidth > innerWidth,
  };
}"""


def large_squad():
    data = fixture()
    data["players"] += [
        {"playerId": f"x{n}", "teamId": "home", "number": n, "name": f"Extra{n}", "role": "OH"} for n in range(20, 30)
    ]
    return data


def board(browser, viewport, data=None, select=True):
    page, errors = open_spectator(browser, data or fixture(), viewport)
    page.locator('[data-tab="follow"]').click()
    page.wait_for_selector(".follow-card")
    if select:
        page.locator('[data-follow-open="HOME:7"]').first.click()
        page.wait_for_selector(".follow-banner")
    return page, errors, page.evaluate(BOARD)


def test_landscape_tablet_puts_the_roster_left_3_wide_and_the_card_of_the_player_right(browser):
    # -11, -13: roster 3 x 4 square cards on the left, the card of the player on the right; nothing overlaps or is cut.
    page, errors, b = board(browser, IPAD_MINI_LANDSCAPE)
    assert b["side"]["x"] < b["main"]["x"] and b["side"]["y"] == b["main"]["y"], b
    assert b["columns"] == 3 and b["square"] and b["width"] >= 98, b
    assert b["main"]["w"] > 1.8 * b["side"]["w"], "the card of the player is about twice the roster"
    assert not b["overlap"] and b["clipped"] == 0 and b["smallText"] == 0 and not b["hscroll"], {
        k: b[k] for k in ("overlap", "clipped", "smallText", "hscroll", "width")
    }
    assert not errors
    page.close()


def test_portrait_tablet_puts_the_roster_6_wide_above_the_card_of_the_player(browser):
    # -12: roster 6 x 2 square cards above the card of the player.
    page, errors, b = board(browser, IPAD_MINI_PORTRAIT)
    assert b["side"]["y"] < b["main"]["y"] and b["side"]["x"] == b["main"]["x"], b
    assert b["columns"] == 5, "five players: one row, six places"
    assert b["square"] and b["width"] >= 98 and not b["overlap"] and b["clipped"] == 0 and b["smallText"] == 0, b
    assert not b["hscroll"] and not errors
    page.close()


def test_a_squad_larger_than_12_scrolls_inside_the_roster_and_the_card_stays(browser):
    # -14: capacity 12 cards (4 rows of 3 in landscape, 2 rows of 6 in portrait); beyond, the roster scrolls in place.
    for viewport, rows, cols in ((IPAD_MINI_LANDSCAPE, 4, 3), (IPAD_MINI_PORTRAIT, 2, 6)):
        page, errors, b = board(browser, viewport, large_squad())
        assert b["columns"] == cols and b["visibleRows"] == rows and b["scrolls"], (viewport, b)
        main_before = page.evaluate("document.querySelector('.follow-main').getBoundingClientRect().top")
        page.evaluate("document.querySelector('.follow-roster').scrollTop = 1000")
        assert page.evaluate("document.querySelector('.follow-main').getBoundingClientRect().top") == main_before
        assert page.locator('[data-follow-open="HOME:29"]').first.is_visible(), "the last player is reached by scrolling"
        assert not errors
        page.close()


def test_on_a_tablet_the_card_shows_the_status_as_a_dot_and_an_empty_card_invites_to_pick(browser):
    # -32: status dot by the number (words kept for screen readers); with no player selected the right column invites.
    page, errors, b = board(browser, IPAD_MINI_LANDSCAPE, select=False)
    assert page.locator(".follow-pick").is_visible()
    assert page.locator(".follow-pick").inner_text() == "Touchez un joueur pour voir sa fiche."
    dot = page.locator('.follow-card:has([data-follow-open="HOME:7"]) .follow-dot')
    if dot.count():  # only when the document carries the line-up of the last rally
        assert dot.inner_text() in ("●", "○")
        words = page.locator('.follow-card:has([data-follow-open="HOME:7"]) .follow-stt').bounding_box()
        assert words["width"] <= 1 and words["height"] <= 1, "the words are kept for screen readers only"
    page.close()
    page, _ = follow_tab(browser)  # phone: no invitation and no dot, the roster cards keep their words
    assert not page.locator(".follow-pick").is_visible()
    assert page.locator(".follow-dot:visible").count() == 0
    page.close()


def test_the_phone_keeps_one_column_card_of_the_player_first_then_the_roster(browser):
    # -15: below 648 px, one column, the card of the player above the roster, no horizontal scrolling from 360 px.
    for viewport in ({"width": 390, "height": 844}, {"width": 360, "height": 740}):
        page, errors, b = board(browser, viewport)
        assert b["main"]["y"] < b["side"]["y"] and b["main"]["x"] == b["side"]["x"], (viewport, b)
        assert b["columns"] == 2 and not b["hscroll"] and b["clipped"] == 0, (viewport, b)
        assert not errors
        page.close()


def test_a_narrow_tablet_window_keeps_the_form_words_whole(browser):
    # A split view on an iPad (660 px) and a landscape window under the iPad mini (1000 px): every card keeps the whole
    # form word at 11 px at least, and the roster still shows 12 cards.
    for viewport in ({"width": 660, "height": 900}, {"width": 1000, "height": 700}):
        page, errors, b = board(browser, viewport, large_squad())
        assert b["square"] and b["clipped"] == 0 and b["smallText"] == 0 and not b["overlap"], (viewport, b)
        assert b["visibleRows"] * b["columns"] >= 12, ("capacity of 12 cards", viewport, b)
        assert not b["hscroll"] and not errors
        page.close()


def test_ipad_mini_landscape_fits_the_whole_follow_grid_under_a_thin_top_line(browser):
    # Variant B (-83, -85, -11, -13): the tabs, then one thin line (score, set, live status, switches) under them, no
    # logo nor name (UI-SPECTATOR-28); the alert switch joins « MES JOUEURS »; the 12 cards (about 100 pt) and the card
    # of the player end on the screen.
    page, errors, b = board(browser, IPAD_MINI_LANDSCAPE, large_squad())
    nav = page.evaluate("document.querySelector('.spectator-nav').getBoundingClientRect().toJSON()")
    assert nav["top"] <= 10, ("the tabs come first", nav)
    top = page.evaluate(
        """() => ['#headerMatchScore', '.spectator-livebar', '#soundToggle'].map(s => {
          const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; })"""
    )
    assert all(t >= nav["bottom"] - 1 and bottom <= nav["bottom"] + 48 for t, bottom in top), ("one thin line under the tabs", top)
    assert "HOME" in page.locator("#headerMatchScore").inner_text() and "Sets" in page.locator("#headerMatchScore").inner_text()
    nav_bottom = top[0][1]
    alert = page.evaluate("document.querySelector('.follow-alertbar').getBoundingClientRect().toJSON()")
    caption = page.evaluate("document.querySelector('.follow-caption').getBoundingClientRect().toJSON()")
    assert alert["top"] < caption["bottom"] and alert["bottom"] > caption["top"], "the switch is on the top strip"
    assert alert["top"] > nav_bottom
    bottom = page.evaluate("Math.max(...['.follow-side', '.follow-main'].map(s => document.querySelector(s).getBoundingClientRect().bottom))")
    assert bottom <= 744, ("the grid ends on the screen", bottom)
    assert b["columns"] == 3 and b["visibleRows"] == 4 and 98 <= b["width"] <= 120, b
    assert b["clipped"] == 0 and b["smallText"] == 0 and not b["overlap"], {k: b[k] for k in ("clipped", "smallText", "overlap", "width")}
    cut = page.evaluate(
        """() => [...document.querySelectorAll('.follow-roster .follow-card .nm, .follow-roster .follow-card small:not(.follow-stt)')]
          .filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)"""
    )
    assert cut == [], ("names and positions are whole", cut)
    assert not errors
    page.close()


def test_the_thin_top_line_is_only_for_a_landscape_tablet(browser):
    # Phone and portrait: the tabs, then the set bar and the switches; the header score is not shown.
    for viewport in ({"width": 390, "height": 844}, IPAD_MINI_PORTRAIT):
        page, errors, _ = board(browser, viewport)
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
