"""v1.16.1 layout acceptance rules from `docs/archive/legacy/time line2.docx`."""
from __future__ import annotations

from spectator_support import archive_v2, open_spectator


def layout_fixture():
    data = archive_v2([
        (14, 8, "AWAY", "AWAY", "AWAY", "ATTACK", "POINT"),
        (14, 9, "HOME", "AWAY", "HOME", "BLOCK", "POINT"),
        (15, 9, "AWAY", "HOME", "AWAY", "SERVICE", "POINT"),
    ])
    data["players"][0]["name"] = "Tristan"
    data["players"][0]["number"] = 11
    data["players"][0]["role"] = "OPP"
    return data


def test_desktop_spine_is_home_left_mirrored_and_away_delta_hugs_score(browser):
    page, errors = open_spectator(browser, layout_fixture(), viewport={"width": 1536, "height": 1024})
    page.wait_for_timeout(250)
    geometry = page.locator(".timeline-board").evaluate(
        """board => {
          const row=board.querySelector('.tl-row');
          const node=row.querySelector('.score-node').getBoundingClientRect();
          const lane=row.querySelector('.delta-lane.away').getBoundingClientRect();
          const bar=row.querySelector('.delta-bar.away').getBoundingClientRect();
          const box=board.getBoundingClientRect();
          return {boardLeft:box.left, boardWidth:box.width,
                  spine:(node.left+node.right)/2,
                  laneLeft:lane.left, barLeft:bar.left,
                  scoreRight:node.right};
        }"""
    )
    relative_spine = (geometry["spine"] - geometry["boardLeft"]) / geometry["boardWidth"]
    assert 0.49 <= relative_spine <= 0.51
    assert abs(geometry["barLeft"] - geometry["scoreRight"]) < 1
    assert abs(geometry["barLeft"] - geometry["laneLeft"]) < 1
    assert not errors
    page.close()


def test_home_card_is_content_sized_with_balanced_side_padding(browser):
    page, errors = open_spectator(browser, layout_fixture(), viewport={"width": 1536, "height": 1024})
    geometry = page.locator(".event-card.home").evaluate(
        """card => {
          const c=card.getBoundingClientRect();
          const avatar=card.querySelector('.avatar').getBoundingClientRect();
          const copy=card.querySelector('.event-copy').getBoundingClientRect();
          const slot=card.closest('.event-slot').getBoundingClientRect();
              const connector=card.closest('.tl-row').querySelector('.timeline-connector.home').getBoundingClientRect();
          return {cardWidth:c.width, slotWidth:slot.width,
                  leftPad:avatar.left-c.left, rightPad:c.right-copy.right,
                      connectorGap:connector.left-c.right};
        }"""
    )
    assert abs(geometry["cardWidth"] - geometry["slotWidth"]) < 1
    assert abs(geometry["leftPad"] - geometry["rightPad"]) <= 1
    assert 14 <= geometry["leftPad"] <= 16
    assert abs(geometry["connectorGap"]) < 1
    assert not errors
    page.close()


def test_phone_portrait_timeline_fits_without_sideways_scroll_and_shows_the_first_name(browser):
    # UI-SPECTATOR-TIMELINE-16 (variant A of 2026-12-28): on a phone the board fits the screen, HOME card | score | AWAY.
    data = layout_fixture()
    data["players"][0]["name"] = "Tristan Martin-Lefebvre"
    page, errors = open_spectator(browser, data, viewport={"width": 412, "height": 915})
    page.wait_for_timeout(250)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    board = page.locator(".timeline-board")
    dimensions = board.evaluate("e => ({client:e.clientWidth, scroll:e.scrollWidth})")
    assert dimensions["scroll"] <= dimensions["client"]
    card = page.locator(".event-card.home").first
    assert card.bounding_box()["x"] >= 0
    assert card.locator(".event-first").inner_text() == "Tristan"
    assert not card.locator(".event-name").is_visible()
    marker = page.locator(".away-marker").first.bounding_box()
    assert marker["x"] + marker["width"] <= 412
    title = page.locator(".timeline-title").bounding_box()
    assert title["x"] >= 0 and title["x"] + title["width"] <= 412
    assert page.locator(".timeline-connector:visible, .delta-bar:visible").count() == 0
    for selector in ("[data-order=oldestFirst]", "[data-order=newestFirst]", "#windowSize"):
        assert page.locator(selector).bounding_box()["height"] >= 44
    assert not errors
    page.close()


def test_iphone_rally_number_alone_and_filter_boxes_aligned(browser):
    # User request 2026-12-28: « Rallye 12 » wrapped on an iPhone in portrait; the phone shows « 12 ».
    rows, home, away = [], 0, 0
    for i in range(12):
        winner = "HOME" if i % 2 else "AWAY"
        home, away = home + (winner == "HOME"), away + (winner == "AWAY")
        rows.append((home, away, winner, winner, winner, "ATTACK", "POINT"))
    page, errors = open_spectator(browser, archive_v2(rows), viewport={"width": 390, "height": 844})
    page.wait_for_timeout(250)
    captions = page.locator(".rally-caption")
    texts = [text.strip() for text in captions.all_inner_texts()]
    assert texts and all(text.isdigit() for text in texts), texts
    assert "12" in texts
    for box in [c.bounding_box() for c in captions.all()]:
        assert box["height"] <= 20, box
    inner = captions.last.locator(".rally-no").evaluate("e => e.getClientRects().length")
    assert inner == 1  # one line box: the number does not wrap
    # « Nombre d’actions » as high as « Plus anciennes | Plus récentes », its label on the line of « En haut ».
    legend = page.locator(".timeline-panel .timeline-filterbar legend").bounding_box()
    label = page.locator(".timeline-panel .timeline-filterbar label > span").bounding_box()
    segment = page.locator(".timeline-panel .segment").bounding_box()
    select = page.locator("#windowSize").bounding_box()
    assert abs(legend["y"] - label["y"]) < 1
    assert abs(segment["height"] - select["height"]) < 1 and abs(segment["y"] - select["y"]) < 1
    page.close()
    # Wider than a phone, the word stays.
    page, errors2 = open_spectator(browser, archive_v2(rows), viewport={"width": 1024, "height": 768})
    page.wait_for_timeout(250)
    assert page.locator(".rally-caption").last.inner_text().strip().startswith("Rallye ")
    assert not errors and not errors2
    page.close()
