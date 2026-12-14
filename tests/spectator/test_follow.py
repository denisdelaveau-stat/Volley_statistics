"""SPECTATOR VIEW FOLLOW tab (UI-SPECTATOR-FOLLOW): the followed players row, the star, the limit of three, undo,
persistence on the device, the touch targets. The fixture is the ranking one with two more players."""
from __future__ import annotations

import json

from spectator_support import open_spectator
from test_ranking import ranking_fixture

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
    assert "étoile" in page.locator(".follow-hint").inner_text()
    assert page.locator(".follow-card.pulse").count() == 5
    star(page, 7).click()
    assert page.locator(".follow-hint").count() == 0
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
