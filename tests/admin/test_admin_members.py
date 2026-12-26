"""Console: « Staff » (was « Membres ») of a club (UI-ADMIN-46, variant A of 2026-12-25, migration 037): the members with their role,
changed on the spot, removed after a confirmation (never oneself), the pending invitations, cancelled on a click, and
« + Inviter un coach ou un marqueur » that makes a single-use link to rejoindre.html, against in-memory stand-ins."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

STUBS = """
  var members = [
    { user_id: 'u1', email: 'marie@exemple.fr', role: 'ADMIN', since: '2026-12-24T10:00:00Z', me: true },
    { user_id: 'u2', email: 'paul@exemple.fr', role: 'COACH', since: '2026-12-25T10:00:00Z', me: false }
  ];
  var invitations = [{ id: 'i1', role: 'SCORER', created_at: '2026-12-25T10:00:00Z', expires_at: '2027-01-01T10:00:00Z' }];
  rpc.admin_club_members = function () { return ok({ members: JSON.parse(JSON.stringify(members)), invitations: invitations.slice() }); };
  rpc.set_member = function (a) { members.forEach(function (m) { if (m.user_id === a.p_user) m.role = a.p_role; }); return ok(null); };
  rpc.remove_member = function (a) { members = members.filter(function (m) { return m.user_id !== a.p_user; }); return ok(null); };
  rpc.revoke_invitation = function (a) { invitations = invitations.filter(function (i) { return i.id !== a.p_id; }); return ok(null); };
  rpc.create_invitation = function (a) {
    invitations.unshift({ id: 'i2', role: a.p_role, created_at: '2026-12-25T11:00:00Z', expires_at: '2027-01-01T11:00:00Z' });
    return ok('tok123');
  };
"""


def open_members(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript",
               body=FAKE_ACCOUNT.replace("  window.VolleyAccount = {", STUBS + "  window.VolleyAccount = {")))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.locator("nav a[data-page=members]").click()
    page.wait_for_selector(".ad-members table")
    return page, errors


def calls(page, name):
    return page.evaluate("(n) => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def test_the_members_and_the_pending_invitations_are_listed(browser):
    page, errors = open_members(browser)
    text = page.locator("main").inner_text()
    assert "marie@exemple.fr" in text and "vous" in text and "paul@exemple.fr" in text
    assert "Invitations en attente" in text and "Marqueur" in text
    # oneself: no role to change, no « Retirer »
    assert page.locator('[data-member-role="u1"]').count() == 0 and page.locator('[data-member-remove="u1"]').count() == 0
    assert page.locator('[data-member-role="u2"]').input_value() == "COACH"
    assert errors == []


def test_a_role_is_changed_on_the_spot_and_a_member_removed_after_a_confirmation(browser):
    page, errors = open_members(browser)
    page.select_option('[data-member-role="u2"]', "SCORER")
    page.wait_for_selector(".ad-toast.on")
    assert calls(page, "set_member")[-1] == {"p_club": "c1", "p_user": "u2", "p_role": "SCORER"}
    page.click('[data-member-remove="u2"]')
    assert "paul@exemple.fr" in page.locator("#adModal").inner_text()
    page.click("#adFormOk")
    page.wait_for_function("!document.querySelector('[data-member-remove=\"u2\"]')")
    assert calls(page, "remove_member") == [{"p_club": "c1", "p_user": "u2"}]
    assert errors == []


def test_an_invitation_makes_a_single_use_link_and_can_be_cancelled(browser):
    page, errors = open_members(browser)
    page.click("#adInvite")
    page.select_option("#adF_role", "COACH")
    page.click("#adFormOk")
    page.wait_for_selector("#adInviteLink")
    assert page.locator("#adInviteLink").input_value().endswith("rejoindre.html#tok123")
    assert calls(page, "create_invitation") == [{"p_club": "c1", "p_role": "COACH"}]
    assert "mailto:" in page.locator("#adInviteMail").get_attribute("href")
    page.click("#adInviteClose")
    page.wait_for_function("document.querySelectorAll('[data-invite-revoke]').length === 2")
    page.click('[data-invite-revoke="i1"]')
    page.wait_for_function("document.querySelectorAll('[data-invite-revoke]').length === 1")
    assert calls(page, "revoke_invitation") == [{"p_id": "i1"}]
    assert errors == []


def test_the_menu_shows_club_then_staff_then_the_teams(browser):
    # Product owner 2026-12-26 (UI-ADMIN-55): « Club » replaces « Mon club », « Staff » replaces « Membres », and the
    # order Club, Staff, Équipes, Joueurs, Composition, Matchs, Calendrier, Publication.
    page, errors = open_members(browser)
    pages = page.eval_on_selector_all("nav a[data-page]", "els => els.map(e => e.dataset.page)")
    club = ["clubs", "members", "team-list", "players", "teams", "club-matches", "calendar", "publication"]
    assert [p for p in pages if p in club] == [p for p in club if p in pages]
    assert pages.index("members") == pages.index("clubs") + 1
    assert page.locator("nav a[data-page=clubs]").inner_text().strip() == "Club"
    assert page.locator("nav a[data-page=members]").inner_text().startswith("Staff")
    assert "Staff" in page.locator("main h1").first.inner_text()
    assert errors == []
    page.close()
