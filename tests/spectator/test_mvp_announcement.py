"""MVP of the match in the Spectator View (docs/specs/UI-COACH-MVP.md, slice M3, variant C): the gold « MVP DU MATCH »
overlay once per device and per decision, then the permanent strip under the tabs; nothing without a decision or for
« Pas de MVP »; the « Anim. » check box turns the overlay off, not the strip."""
from capture_v1 import capture_v1
from spectator_support import open_spectator

PHONE = {"width": 390, "height": 844}
IPAD = {"width": 1180, "height": 820}


def doc(mvp):
    d = capture_v1()
    d["match"]["status"] = "finished"
    if mvp is not None:
        d["match"]["mvp"] = mvp
    return d


def overlay(page):
    return page.evaluate(
        """() => { const l = document.querySelector('.vl-cel-layer'), b = l && !l.hidden && l.querySelector('.vl-cel-mvp');
          return b ? { title: b.querySelector('.vl-cel-title').textContent, badge: (b.querySelector('.vl-cel-badge') || {}).textContent } : null; }"""
    )


def reopen(page, archive):
    page.evaluate("d => localStorage.setItem('volleySpectator.archive.v1', JSON.stringify(d))", archive)
    page.reload()
    page.wait_for_timeout(150)


def test_the_mvp_is_announced_once_then_stays_in_the_strip(browser):
    player = {"type": "PLAYER", "number": 9, "name": "Lina", "source": "RECOMMENDED", "group": "ATTACKER"}
    page, errors = open_spectator(browser, doc(player), PHONE)
    page.wait_for_timeout(150)
    assert overlay(page) == {"title": "MVP DU MATCH", "badge": "#9 LINA"}
    strip = page.locator("#spectatorMvp")
    assert strip.is_visible()
    assert strip.inner_text().splitlines() == ["MVP", "MVP DU MATCH · CHOIX DU COACH", "#9 Lina"]
    # Under the tabs, inside the screen, on every tab.
    nav = page.locator(".spectator-nav").bounding_box()
    box = strip.bounding_box()
    assert box["y"] >= nav["y"] + nav["height"] - 1 and box["x"] >= 0 and box["x"] + box["width"] <= 390
    page.locator('[data-tab="ranking"]').click()
    assert strip.is_visible()
    # Opened again on this device: no second overlay, the strip stays.
    reopen(page, doc(player))
    assert overlay(page) is None
    assert page.locator("[data-spectator-mvp]").inner_text() == "#9 Lina"
    # A new decision (the whole team) is announced again.
    reopen(page, doc({"type": "TEAM", "source": "TEAM", "group": None}))
    assert overlay(page) == {"title": "MVP DU MATCH", "badge": "TOUTE L’ÉQUIPE"}
    assert page.locator("[data-spectator-mvp]").inner_text() == "Toute l’équipe"
    assert errors == []
    page.close()


def test_no_strip_without_a_decision_or_for_no_mvp_and_anim_off_keeps_the_strip(browser):
    page, errors = open_spectator(browser, doc(None), IPAD)
    assert not page.locator("#spectatorMvp").is_visible()
    reopen(page, doc({"type": "NONE", "source": "NONE", "group": None}))
    assert not page.locator("#spectatorMvp").is_visible() and overlay(page) is None
    page.locator("#animToggle").uncheck()
    reopen(page, doc({"type": "PLAYER", "number": 4, "name": "Inès", "source": "OTHER_PLAYER", "group": None}))
    assert overlay(page) is None
    assert page.locator("[data-spectator-mvp]").inner_text() == "#4 Inès"
    assert errors == []
    page.close()
