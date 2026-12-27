"""UI-ADMIN: players, teams and memberships of a club, against an in-memory stand-in for the server functions."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None


def open_admin(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/js/sync-account.js", lambda route: route.fulfill(content_type="text/javascript", body=FAKE_ACCOUNT))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")  # the console opens on the overview (docs/specs/UI-ADMIN.md, C1)
    page.locator("nav a[data-page=players]").click()
    page.wait_for_selector("tr.row")
    return page, errors


def test_players_list_search_and_drawer_change_position_and_number(browser):
    page, errors = open_admin(browser)
    assert page.locator("tr.row").count() == 3
    page.fill("#adQ", "seniors")
    assert page.locator("tr.row").count() == 0
    page.fill("#adQ", "léa")
    assert page.locator("tr.row").count() == 1
    page.locator("tr.row").click()
    assert page.locator("#adDrawer.on").count() == 1
    page.select_option("#adDrawer [data-field=position]", "libero")
    page.wait_for_selector(".ad-toast.on")
    page.locator("#adDrawer [data-field=number]").fill("12")
    page.locator("#adDrawer [data-field=number]").dispatch_event("change")
    page.wait_for_function("document.querySelector('#adDrawer [data-field=number]').value === '12'")
    assert page.locator("tr.row").inner_text().replace("\n", " ").startswith("12 ") and "L" in page.locator("tr.row .ad-pill").all_inner_texts()  # the number in the badge, the position in the pill (UI-ADMIN-67)
    # a number already used in the team is refused with a message and nothing changes
    page.locator("#adDrawer [data-field=number]").fill("1")
    page.locator("#adDrawer [data-field=number]").dispatch_event("change")
    page.wait_for_selector(".ad-toast.bad")
    assert "numéro" in page.locator(".ad-toast").inner_text()
    assert not errors
    page.close()


def test_composition_has_no_creation_or_deletion_and_orders_the_players(browser):
    # UI-ADMIN-64: creating, renaming and deleting a team or a player is done on the pages Équipes and Joueurs; the
    # Composition orders the players of every team by number (default), name or position
    page, errors = open_admin(browser)
    page.locator("nav a[data-page=teams]").click()
    page.wait_for_selector(".ad-board")
    for sel in ("#adNewTeam", "#adNew", "[data-rename]", "[data-delete]"):
        assert page.locator(sel).count() == 0, sel
    names = lambda: [t.split("\n")[0] for t in page.locator('.ad-drop[data-team="t1"] .ad-chip b').all_inner_texts()]
    assert names() == ["Inès Dubois", "Léa Martin"], "by number: 1 then 3"
    page.click('[data-compo-sort="position"]')
    assert names() == ["Léa Martin", "Inès Dubois"], "receiver-attacker before opposite"
    assert page.locator('[data-compo-sort="position"]').get_attribute("aria-checked") == "true"
    page.click('[data-compo-sort="name"]')
    assert names() == ["Inès Dubois", "Léa Martin"], "alphabetical"
    page.click('[data-compo-sort="number"]')
    assert names() == ["Inès Dubois", "Léa Martin"]
    # the same order for the players of the club above the teams (the player without team comes last)
    pool = lambda: page.locator(".ad-pool .ad-chip b").all_text_contents()  # the pool is folded: text, not inner text
    assert pool() == ["Inès Dubois", "Léa Martin", "Clara Laurent"], "by number"
    page.click('[data-compo-sort="name"]')
    assert pool() == ["Clara Laurent", "Inès Dubois", "Léa Martin"], "by name"
    page.click('[data-compo-sort="position"]')
    assert pool() == ["Léa Martin", "Inès Dubois", "Clara Laurent"], "by position"
    assert errors == []
    page.close()


def test_teams_board_drag_a_player_into_a_team_takes_the_first_free_number(browser):
    page, errors = open_admin(browser)
    page.locator("nav a[data-page=teams]").click()
    page.wait_for_selector(".ad-board")
    # the players of the club are folded above the teams (UI-ADMIN-44): open them to drag one
    assert page.locator(".ad-pool .ad-chip").first.is_hidden()
    page.locator("#adPoolBox summary").click()
    assert page.locator('.ad-drop[data-team="t2"] .ad-chip').count() == 0
    page.locator(".ad-pool .ad-chip", has_text="Léa Martin").drag_to(page.locator('.ad-drop[data-team="t2"]'))
    page.wait_for_selector('.ad-drop[data-team="t2"] .ad-chip')
    chip = page.locator('.ad-drop[data-team="t2"] .ad-chip').inner_text()
    assert "Léa Martin" in chip and "1" in chip  # first free number of the empty team
    assert any(c[0] == "admin_set_membership" and c[1]["p_position"] == "oh" for c in page.evaluate("window.__rpcLog"))
    page.locator('.ad-drop[data-team="t2"] [data-remove]').click()
    page.wait_for_function("document.querySelectorAll('.ad-drop[data-team=\"t2\"] .ad-chip').length === 0")
    assert not errors
    page.close()


def test_the_cards_of_composition_carry_the_colour_of_the_position(browser):
    # UI-ADMIN-54: the number in the colour of the position (as the player token of the application), on a light grey
    # card; the position labels are solid and readable in the light theme (the libero too).
    page = browser.new_page(viewport={"width": 1280, "height": 860}, color_scheme="light")
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=FAKE_ACCOUNT))
    page.goto(ADMIN_URI)
    page.wait_for_selector("nav a")
    page.locator("nav a[data-page=teams]").click()
    chip = page.locator('.ad-drop[data-team="t1"] .ad-chip', has_text="Inès Dubois")
    assert "p-Po" in chip.get_attribute("class")
    num = chip.locator(".ad-num").evaluate("e => getComputedStyle(e).backgroundColor")
    assert num == "rgb(79, 168, 232)"  # --role-opp of the application
    card = chip.evaluate("e => getComputedStyle(e).backgroundColor")
    column = page.locator('.ad-col').first.evaluate("e => getComputedStyle(e).backgroundColor")
    assert card != column and card != "rgb(255, 255, 255)"  # never white on white
    pill = chip.locator(".ad-pill").evaluate("e => getComputedStyle(e).color")
    assert pill == "rgb(10, 53, 85)"  # dark text on the light surface
    page.close()
