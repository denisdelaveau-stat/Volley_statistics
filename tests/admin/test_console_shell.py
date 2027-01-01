"""Console shell « B + C » (docs/specs/UI-ADMIN.md, UI-ADMIN-36): top bar with the club / platform switch and the signed-in
account, menu in two groups with icons, breadcrumb above the page, menu folded behind « ☰ » on a phone."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

PLATFORM = """
  rpc.admin_me = function () { return ok({ platform: true }); };
  rpc.admin_club_requests = function () { return ok([]); };
"""
ME = "    state: function () { return { status: 'SIGNED_IN', email: 'dana_dupont@example.test' }; },\n"


def open_console(browser, platform, width=1280, height=860):
    page = browser.new_page(viewport={"width": width, "height": height})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    body = FAKE_ACCOUNT.replace("  window.VolleyAccount = {", (PLATFORM if platform else "") + "  window.VolleyAccount = {\n" + ME)
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=body))
    page.goto(ADMIN_URI)
    page.wait_for_selector("nav a", state="attached")
    return page, errors


def test_the_top_bar_shows_who_is_signed_in_and_the_role(browser):
    page, errors = open_console(browser, platform=True)
    who = page.locator(".ad-who")
    assert "dana_dupont@example.test" in who.inner_text()
    assert "Administrateur plateforme" in who.inner_text()
    assert page.locator(".ad-av").inner_text() == "DD"
    assert errors == []
    page.close()


def test_a_club_administrator_sees_no_platform_switch_nor_platform_group(browser):
    page, errors = open_console(browser, platform=False)
    assert "Administrateur du club" in page.locator(".ad-who").inner_text()
    assert page.locator("#adPlat").count() == 0
    assert page.locator("#adClub").count() == 0  # one club: nothing to choose in the top bar (UI-ADMIN-50)
    assert page.locator("nav a[data-page=requests]").count() == 0
    assert errors == []
    page.close()


def test_the_switch_opens_the_platform_and_the_menu_comes_back_to_the_club(browser):
    # No club selector in the top bar (product owner 2026-12-31): a club is opened from the page Clubs.
    page, errors = open_console(browser, platform=True)
    assert page.locator("#adClub").count() == 0
    assert page.locator(".ad-top .ad-clubname").inner_text() == "Club Atlantique"
    page.locator("#adPlat").click()
    page.wait_for_selector("nav a[data-page=requests].on")
    assert page.locator("#adPlat.on").count() == 1
    assert page.locator(".ad-top .ad-clubid").count() == 0  # a platform page names no club
    page.locator("nav a[data-page=overview]").click()
    page.wait_for_selector("nav a[data-page=overview].on")
    assert page.locator("#adPlat.on").count() == 0
    assert errors == []
    page.close()


def test_the_breadcrumb_names_the_club_or_the_platform_and_the_page(browser):
    page, _ = open_console(browser, platform=True)
    crumb = page.locator(".ad-crumb")
    assert crumb.inner_text().replace("\n", " ") == "Club Atlantique / Vue d’ensemble"
    page.locator("nav a[data-page=requests]").click()
    page.wait_for_selector(".ad-crumb b:has-text('Demandes')")
    assert crumb.inner_text().startswith("Plateforme")
    page.close()


def test_the_menu_has_two_groups_with_an_icon_on_every_entry(browser):
    page, _ = open_console(browser, platform=True)
    heads = page.locator(".ad-nav-h").all_inner_texts()
    assert heads == ["CLUB", "PLATEFORME"]
    assert page.locator("nav a:not(.ad-soon) .ad-ico").count() == page.locator("nav a:not(.ad-soon)").count()
    page.close()


def test_on_a_phone_the_menu_is_folded_and_the_switch_stays_reachable(browser):
    page, _ = open_console(browser, platform=True, width=390, height=844)
    assert not page.locator("#adNav").is_visible()
    assert page.locator("#adPlat").is_visible() and page.locator(".ad-top .ad-clubname").is_visible()
    page.locator("#adMenu").click()
    assert page.locator("#adNav").is_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.close()


ACCOUNTS = """
  rpc.admin_accounts = function () { return ok([
    { id: 'u1', email: 'a-very-long-address-for-a-test@example.org', name: 'Camille R.', canCreateClub: false, platform: false,
      roles: [{ role: 'ADMIN', club: 'AS Exemple' }], subscriptions: 1, follows: 2, devices: 1, createdAt: '2026-12-12T10:00:00Z', lastSeen: '2026-12-23T09:00:00Z' },
    { id: 'u2', email: 'second@example.org', name: 'Denis D.', canCreateClub: true, platform: true,
      roles: [], subscriptions: 0, follows: 0, devices: 2, createdAt: '2026-12-01T10:00:00Z', lastSeen: '2026-12-24T09:00:00Z' }
  ]); };
"""


def open_accounts(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 860})
    body = FAKE_ACCOUNT.replace("  window.VolleyAccount = {", PLATFORM + ACCOUNTS + "  window.VolleyAccount = {\n" + ME)
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=body))
    page.goto(ADMIN_URI)
    page.wait_for_selector("nav a[data-page=accounts]", state="attached")
    if width < 800:
        page.locator("#adMenu").click()
    page.locator("nav a[data-page=accounts]").click()
    page.wait_for_selector("tr.row")
    return page


def test_a_wide_list_scrolls_inside_its_card_and_the_yes_no_column_is_a_pill(browser):
    for width in (1440, 390):
        page = open_accounts(browser, width)
        card = page.locator(".ad-card:has(> table)")
        assert card.evaluate("e => e.scrollWidth >= e.clientWidth && getComputedStyle(e).overflowX === 'auto'")
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        assert page.locator("tr.row .ad-ps.o").count() == 1 and page.locator("tr.row .ad-ps.n").count() == 1
        page.close()


def test_the_live_tile_is_green_only_while_a_match_is_live(browser):
    page, _ = open_console(browser, platform=False)
    page.wait_for_selector(".ad-tile")
    assert page.locator(".ad-tile.on").count() == 0
    page.close()


def test_the_club_page_is_one_block_without_the_teams(browser):
    # « Club », variant C (UI-ADMIN-53): logo, name and figures with one line a piece of information; no list of the
    # teams since 2026-12-26 (product owner) and no creation buttons (they are on « Équipes » and « Joueurs »).
    page, errors = open_console(browser, platform=False)
    page.locator("nav a[data-page=clubs]").click()
    page.wait_for_selector(".ad-detail-full .ad-cblock")
    blocks = page.locator(".ad-detail-full .ad-cblock")
    assert blocks.count() == 1
    assert blocks.nth(0).locator(".ad-media[data-media-kind=CLUB] .ad-media-head h2").count() == 1
    assert "Équipes (" not in page.locator(".ad-detail-full").text_content()
    assert page.locator(".ad-teamlink").count() == 0
    assert page.locator("#adDetail #adNewTeam, #adDetail #adNewPlayer").count() == 0
    assert errors == []
    page.close()


def test_the_top_bar_shows_the_logo_and_the_name_of_the_club(browser):
    # UI-ADMIN-56 (product owner 2026-12-26): the club next to VollEYes, its initials without a logo.
    page, errors = open_console(browser, platform=False)
    assert page.locator(".ad-top .ad-clubname").inner_text() == "Club Atlantique"
    assert page.locator(".ad-top .ad-clublogo").inner_text() == "CA"
    assert page.locator(".ad-top .ad-clubid").get_attribute("title") == "Club Atlantique"
    assert float(page.eval_on_selector(".ad-clubname", "e => parseFloat(getComputedStyle(e).fontSize)")) >= 18
    page.close()
    # With a logo: the picture of the bucket in place of the initials.
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    body = FAKE_ACCOUNT.replace("var club = { id: 'c1', name: 'Club Atlantique' };",
                                "var club = { id: 'c1', name: 'Club Atlantique', logo_path: 'c1/logo.png' };")
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=body))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-top .ad-clublogo img[data-media-src='c1/logo.png']", state="attached")
    page.close()
    # On a phone the club takes the place of VollEYes.
    page, errors2 = open_console(browser, platform=False, width=390, height=844)
    assert page.locator(".ad-top .ad-logo").is_hidden() and page.locator(".ad-top .ad-clubname").is_visible()
    assert errors == [] and errors2 == []
    page.close()
