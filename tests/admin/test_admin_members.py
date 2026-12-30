"""Console: « Staff » of a club (UI-ADMIN-46, -57 to -59; variant B of 2026-12-26, migrations 037 and 042): one list of
the members (name, address, role changed on the spot, removed after a confirmation, never oneself) and of the pending
invitations (« En attente », sent again, link copied, cancelled); « + Inviter une personne » asks the first name, the
name, the address and the role, sends the e-mail and shows the link; the rights of a coach and a scorer; against
in-memory stand-ins."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

STUBS = """
  var members = [
    { user_id: 'u1', email: 'marie@exemple.fr', role: 'ADMIN', since: '2026-12-24T10:00:00Z', me: true, owner: true },
    { user_id: 'u2', email: 'paul@exemple.fr', role: 'COACH', first_name: 'Paul', last_name: 'Martin', since: '2026-12-25T10:00:00Z', me: false, teams: ['t1'] },
    { user_id: 'u3', email: 'zoe@exemple.fr', role: 'SCORER', first_name: 'Zoé', last_name: 'Roux', since: '2026-12-25T12:00:00Z', me: false, teams: [] }
  ];
  var invitations = [{ id: 'i1', role: 'SCORER', first_name: 'Léo', last_name: 'Petit', email: 'leo@exemple.fr', teams: ['t2'],
                       created_at: '2026-12-25T10:00:00Z', expires_at: '2027-01-01T10:00:00Z' }];
  window.__mails = [];
  var transfer = null;
  rpc.admin_club_members = function () { return ok({ members: JSON.parse(JSON.stringify(members)), invitations: invitations.slice(), owner_id: 'u1', transfer: transfer }); };
  rpc.admin_club_followers = function () { return ok([
    { user_id: 'f1', name: 'Sam', email: 'sam@exemple.fr', since: '2026-12-26T10:00:00Z', all_teams: true, teams: [] },
    { user_id: 'f2', name: null, email: 'lea@exemple.fr', since: '2026-12-27T10:00:00Z', all_teams: false, teams: ['U18 F', 'Seniors F'] }]); };
  rpc.propose_club_transfer = function (a) { transfer = { to: a.p_to, from: 'u1', to_me: false }; return ok(null); };
  rpc.cancel_club_transfer = function () { transfer = null; return ok(null); };
  rpc.leave_staff = function () { return ok(null); };
  rpc.set_member = function (a) { members.forEach(function (m) { if (m.user_id === a.p_user) m.role = a.p_role; }); return ok(null); };
  rpc.remove_member = function (a) { members = members.filter(function (m) { return m.user_id !== a.p_user; }); return ok(null); };
  rpc.revoke_invitation = function (a) { invitations = invitations.filter(function (i) { return i.id !== a.p_id; }); return ok(null); };
  rpc.create_staff_invitation = function (a) {
    invitations.unshift({ id: 'i2', role: a.p_role, first_name: a.p_first_name, last_name: a.p_last_name,
                          email: a.p_email.toLowerCase(), created_at: '2026-12-25T11:00:00Z', expires_at: '2027-01-01T11:00:00Z' });
    return ok({ id: 'i2', token: 'tok123' });
  };
  rpc.renew_staff_invitation = function (a) { return ok({ id: a.p_id, token: 'tok456', email: 'leo@exemple.fr' }); };
  rpc.set_staff_teams = function (a) { members.forEach(function (m) { if (m.user_id === a.p_user) m.teams = a.p_teams; }); return ok(null); };
  rpc.set_member_name = function (a) { members.forEach(function (m) { if (m.user_id === a.p_user) { m.first_name = a.p_first_name; m.last_name = a.p_last_name; } }); return ok(null); };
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
    assert "marie@exemple.fr" in text and "vous" in text and "Paul Martin" in text and "paul@exemple.fr" in text
    # one list (variant B): the pending invitation in the same table, « En attente »
    assert page.locator(".ad-members:not(.ad-followers) table").count() == 1
    pending = page.locator("tr.ad-pending")
    assert pending.count() == 1 and "Léo Petit" in pending.inner_text() and "En attente" in pending.inner_text()
    assert "Marqueur" in pending.inner_text()
    assert "3 membres · 1 invitation en attente" in text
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
    assert "Paul Martin" in page.locator("#adModal").inner_text()  # the name when known
    page.click("#adFormOk")
    page.wait_for_function("!document.querySelector('[data-member-remove=\"u2\"]')")
    assert calls(page, "remove_member") == [{"p_club": "c1", "p_user": "u2"}]
    assert errors == []


def test_an_invitation_by_name_address_and_role_sends_the_e_mail_and_shows_the_link(browser):
    page, errors = open_members(browser)
    page.evaluate("""() => { window.VolleyAccount.sendInviteLink = (e, url) => { window.__mails.push([e, url]); return Promise.resolve({ ok: true }); }; }""")
    page.click("#adInvite")
    assert page.locator("#adF_role option").all_inner_texts()[2].startswith("Administrateur")
    page.fill("#adF_first", "Julie")
    page.fill("#adF_last", "Bernard")
    page.fill("#adF_email", "pas-une-adresse")
    assert page.locator("#adF_teams").is_visible()  # UI-ADMIN-60: the teams of a coach (the first role)
    page.select_option("#adF_role", "ADMIN")
    assert page.locator("#adF_teams").is_hidden()  # an administrator sees every team
    page.click("#adFormOk")
    assert "non valide" in page.locator("#adFormErr").inner_text()
    page.fill("#adF_email", "Julie@Exemple.fr")
    page.click("#adFormOk")
    page.wait_for_selector(".ad-toast.on")
    assert calls(page, "create_staff_invitation") == [{"p_club": "c1", "p_role": "ADMIN", "p_first_name": "Julie",
                                                      "p_last_name": "Bernard", "p_email": "Julie@Exemple.fr", "p_teams": []}]
    mails = page.evaluate("window.__mails")
    assert mails[0][0] == "julie@exemple.fr" and mails[0][1].endswith("rejoindre.html?invite=tok123")
    assert "Invitation envoyée à julie@exemple.fr" in page.locator(".ad-toast.on").inner_text()
    assert page.locator("#adInviteLink").count() == 0, "no link shown: the e-mail only"
    page.wait_for_function("document.querySelectorAll('tr.ad-pending').length === 2")
    assert errors == []
    page.close()


def test_the_invitation_window_fits_a_short_screen_and_closes_only_on_cancel(browser):
    # UI-ADMIN-62: the button stays in view, the fields scroll, a tap beside the window keeps it open
    page, errors = open_members(browser)
    page.set_viewport_size({"width": 1024, "height": 420})
    page.click("#adInvite")
    ok = page.locator("#adFormOk").bounding_box()
    assert ok and ok["y"] + ok["height"] <= 420, "the Envoyer button is inside the screen"
    card = page.locator(".ad-modal-card").bounding_box()
    assert card["y"] >= 0 and card["y"] + card["height"] <= 420
    first, last = page.locator("#adF_first").bounding_box(), page.locator("#adF_last").bounding_box()
    assert abs(first["y"] - last["y"]) < 2, "first name and name share a line"
    page.mouse.click(5, 5)
    assert page.locator("#adModal").count() == 1, "a tap beside the window does not close it"
    page.keyboard.press("Escape")
    assert page.locator("#adModal").count() == 0
    page.click("#adInvite")
    page.click("#adFormNo")
    assert page.locator("#adModal").count() == 0
    assert errors == []


def test_the_main_administrator_is_marked_and_transmits_the_responsibility(browser):
    # UI-ADMIN-63: a crown marks the main administrator, who cannot be removed; he offers the responsibility to
    # another administrator, who must accept; the offer is cancelled before
    page, errors = open_as(browser, "ADMIN")
    page.locator("nav a[data-page=members]").click()
    page.wait_for_selector(".ad-members table")
    rows = page.locator(".ad-members tbody tr:not(.ad-sec)")
    assert rows.nth(0).locator(".ad-crown").count() == 1 and page.locator(".ad-crown").count() == 1
    assert "principal" in rows.nth(0).inner_text()
    assert page.locator('[data-member-remove="u1"]').count() == 0 and page.locator("#adLeave").count() == 0
    page.click("#adTransfer")
    assert "Nommez d" in page.locator("#adModal").inner_text(), "no other administrator yet"
    page.click("#adFormOk")
    page.select_option('[data-member-role="u2"]', "ADMIN")
    page.wait_for_selector(".ad-toast.on")
    page.click("#adTransfer")
    assert page.locator("#adF_to option").all_inner_texts() == ["Paul Martin"]
    page.click("#adFormOk")
    page.wait_for_selector("#adTransferBox")
    assert calls(page, "propose_club_transfer") == [{"p_club": "c1", "p_to": "u2"}]
    assert "Paul Martin" in page.locator("#adTransferBox").inner_text()
    page.click("#adTransferNo")
    page.wait_for_function("!document.querySelector('#adTransferBox')")
    assert len(calls(page, "cancel_club_transfer")) == 1
    assert errors == []


def test_the_person_offered_the_responsibility_accepts_or_refuses_and_a_member_may_leave(browser):
    stub = """
  members = [
    { user_id: 'u1', email: 'marie@exemple.fr', role: 'ADMIN', since: '2026-12-24T10:00:00Z', me: false, owner: true, first_name: 'Marie', last_name: 'Durand' },
    { user_id: 'u2', email: 'paul@exemple.fr', role: 'ADMIN', since: '2026-12-25T10:00:00Z', me: true, first_name: 'Paul', last_name: 'Martin' }
  ];
  transfer = { to: 'u2', from: 'u1', to_me: true };
  rpc.accept_club_transfer = function () { return ok(null); };
  rpc.leave_staff = function () { sessionStorage.setItem('left', '1'); return ok(null); };
"""
    page, errors = open_as(browser, "ADMIN", stub=stub)
    page.locator("nav a[data-page=members]").click()
    page.wait_for_selector("#adTransferBox")
    assert "Marie Durand" in page.locator("#adTransferBox").inner_text() and page.locator("#adTransferYes").is_visible()
    assert page.locator(".ad-crown").count() == 1 and page.locator("#adTransfer").count() == 0
    page.click("#adTransferYes")
    page.wait_for_selector(".ad-toast.on")
    assert calls(page, "accept_club_transfer") == [{"p_club": "c1"}]
    # not the main administrator: he may leave the club
    page.click("#adLeave")
    assert "Quitter le club" in page.locator("#adModal").inner_text()
    page.click("#adFormOk")
    page.wait_for_function("sessionStorage.getItem('left') === '1'")  # the console then reloads
    assert errors == []


def test_the_teams_of_a_coach_are_shown_and_changed_in_the_staff_list(browser):
    # UI-ADMIN-60 (variant A, product owner 2026-12-26): a column « Équipes »; « Toutes » for an administrator, « Aucune
    # équipe » for a member without team; « Modifier » opens the check boxes of the teams of the club.
    page, errors = open_members(browser)
    assert "équipes" in page.locator(".ad-members:not(.ad-followers) thead").inner_text().lower()
    me = page.locator(".ad-members tr", has_text="marie@exemple.fr")
    assert "Toutes" in me.locator("td.ad-teams").inner_text()
    paul = page.locator(".ad-members tr", has_text="Paul Martin")
    assert paul.locator(".ad-team").all_inner_texts() == ["U18 F"]
    assert "Aucune équipe" in page.locator(".ad-members tr", has_text="Zoé Roux").inner_text()
    assert page.locator("tr.ad-pending .ad-team").all_inner_texts() == ["Seniors F"]
    page.click('[data-member-teams="u3"]')
    assert page.locator("#adF_teams input").count() == 2
    page.locator("#adF_teams label", has_text="Seniors F").click()
    page.click("#adFormOk")
    page.wait_for_function("document.querySelector('[data-member-teams=\"u3\"]').parentNode.innerText.indexOf('Seniors F') >= 0")
    assert calls(page, "set_staff_teams") == [{"p_club": "c1", "p_user": "u3", "p_teams": ["t2"]}]
    # an invitation of a coach carries the teams checked
    page.evaluate("""() => { window.VolleyAccount.sendInviteLink = () => Promise.resolve({ ok: true }); }""")
    page.click("#adInvite")
    page.fill("#adF_first", "Jo")
    page.fill("#adF_last", "Coach")
    page.fill("#adF_email", "jo@exemple.fr")
    page.locator("#adF_teams label", has_text="U18 F").click()
    page.click("#adFormOk")
    page.wait_for_selector(".ad-toast.on")
    assert calls(page, "create_staff_invitation")[-1]["p_teams"] == ["t1"]
    assert errors == []
    page.close()


def test_a_coach_without_team_sees_nothing_but_a_message(browser):
    page, errors = open_as(browser, "COACH", stub="  rpc.admin_club = function () { return ok({ club: { id: 'c1', name: 'Club Atlantique' }, scope: 'TEAMS', teams: [], players: [] }); };\n")
    assert "Aucune équipe ne vous est confiée" in page.locator("main").inner_text()
    assert page.locator("nav a[data-page=team-list]").count() == 0 and page.locator("nav a[data-page=players]").count() == 0
    page.locator("nav a[data-page=clubs]").click()  # the club stays readable
    assert "Aucune équipe ne vous est confiée" not in page.locator("main").inner_text()
    assert errors == []
    page.close()


def test_without_the_e_mail_the_person_is_told_and_no_link_is_shown(browser):
    page, errors = open_members(browser)
    page.evaluate("""() => { window.VolleyAccount.sendInviteLink = () => Promise.resolve({ ok: false, error: 'SMTP' }); }""")
    page.click("#adInvite")
    page.fill("#adF_first", "Julie")
    page.fill("#adF_last", "Bernard")
    page.fill("#adF_email", "julie@exemple.fr")
    page.click("#adFormOk")
    page.wait_for_selector(".ad-toast.on")
    assert "Renvoyer" in page.locator(".ad-toast.on").inner_text()
    assert page.locator("#adInviteLink").count() == 0
    assert errors == []
    page.close()


def test_a_pending_invitation_is_sent_again_or_cancelled(browser):
    page, errors = open_members(browser)
    page.evaluate("""() => { window.VolleyAccount.sendInviteLink = (e, url) => { window.__mails.push([e, url]); return Promise.resolve({ ok: true }); }; }""")
    page.click('[data-invite-resend="i1"]')
    page.wait_for_selector(".ad-toast.on")
    assert page.evaluate("window.__mails")[0] == ["leo@exemple.fr", page.evaluate("location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '')") + "rejoindre.html?invite=tok456"]
    assert page.locator("[data-invite-link]").count() == 0, "no « Copier le lien »"
    page.click('[data-invite-revoke="i1"]')
    page.wait_for_function("document.querySelectorAll('tr.ad-pending').length === 0")
    assert calls(page, "revoke_invitation") == [{"p_id": "i1"}]
    assert calls(page, "renew_staff_invitation") == [{"p_id": "i1"}]
    assert errors == []
    page.close()


def test_the_creator_gives_his_name(browser):
    page, errors = open_members(browser)
    page.click("#adMyName")
    page.fill("#adF_first", "Marie")
    page.fill("#adF_last", "Durand")
    page.click("#adFormOk")
    page.wait_for_function("document.querySelector('main').innerText.indexOf('Marie Durand') >= 0")
    assert calls(page, "set_member_name") == [{"p_club": "c1", "p_user": "u1", "p_first_name": "Marie", "p_last_name": "Durand"}]
    assert errors == []
    page.close()


ROLE_STUB = """
  rpc.admin_clubs = function () { return ok([{ id: 'c1', name: 'Club Atlantique', role: '%s' }]); };
"""


def open_as(browser, role, width=1280, stub=""):
    page = browser.new_page(viewport={"width": width, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    body = FAKE_ACCOUNT.replace("  window.VolleyAccount = {", STUBS + ROLE_STUB % role + stub + "  window.VolleyAccount = {")
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=body))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile, .ad-noteams")
    return page, errors


def test_a_coach_moves_players_but_creates_nothing(browser):
    # UI-ADMIN-59: a coach changes team, position and number; no creation, renaming, deletion, staff nor licence.
    page, errors = open_as(browser, "COACH")
    assert "Coach du club" in page.locator(".ad-who").inner_text()
    assert page.locator("nav a[data-page=members]").count() == 0
    page.locator("nav a[data-page=players]").click()
    assert page.locator("#adNew").is_hidden() and page.locator("#adImport").is_hidden()
    page.locator("tr.row", has_text="Léa Martin").click()
    assert page.locator("#adRenamePlayer").is_hidden() and page.locator("#adDelPlayer").is_hidden()
    assert page.locator("#adLicence").count() == 0
    assert page.locator("#adDrawer [data-field=number]").first.is_enabled()
    assert page.locator("#adDrawer [data-drop]").first.is_visible()
    page.keyboard.press("Escape")
    page.locator("nav a[data-page=team-list]").click()
    page.locator("tr.row").first.click()
    assert page.locator("#adNewTeam").is_hidden() and page.locator("#adRenameTeam").is_hidden()
    assert errors == []
    page.close()


def test_a_scorer_reads_only(browser):
    page, errors = open_as(browser, "SCORER")
    assert "Marqueur du club" in page.locator(".ad-who").inner_text()
    page.locator("nav a[data-page=players]").click()
    page.locator("tr.row", has_text="Léa Martin").click()
    assert page.locator("#adDrawer [data-field=number]").first.is_disabled()
    assert page.locator("#adDrawer [data-drop]").first.is_hidden()
    assert page.locator("#adDrawer .ad-add").count() == 0 or page.locator("#adDrawer .ad-add").is_hidden()
    assert errors == []
    page.close()


def test_the_menu_shows_club_then_staff_then_the_teams(browser):
    # Product owner 2026-12-26 (UI-ADMIN-55): « Club » replaces « Mon club », « Staff » replaces « Membres », and the
    # order Club, Staff, Équipes, Joueurs, Composition, Matchs, Calendrier.
    page, errors = open_members(browser)
    pages = page.eval_on_selector_all("nav a[data-page]", "els => els.map(e => e.dataset.page)")
    club = ["clubs", "members", "team-list", "players", "teams", "club-matches", "calendar"]
    assert [p for p in pages if p in club] == [p for p in club if p in pages]
    assert pages.index("members") == pages.index("clubs") + 1
    assert page.locator("nav a[data-page=clubs]").inner_text().strip() == "Club"
    assert page.locator("nav a[data-page=members]").inner_text().startswith("Effectif")
    assert "Effectif" in page.locator("main h1").first.inner_text()
    assert errors == []
    page.close()


def test_the_overview_points_at_the_invitations_waiting(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript",
               body=FAKE_ACCOUNT.replace("  window.VolleyAccount = {", STUBS + "  window.VolleyAccount = {")))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.wait_for_function("document.querySelector('#adAttention').innerText.indexOf('invitation') >= 0")
    warn = page.locator("#adAttention [data-go=members]")
    assert warn.inner_text().endswith("invitation en attente de réponse")
    warn.click()
    page.wait_for_selector(".ad-members table")
    assert errors == []
    page.close()


def test_a_refused_invitation_shows_refusee_and_can_be_sent_again(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    stub = STUBS + "  invitations.forEach(function (i) { i.declined_at = '2026-12-27T10:00:00Z'; });\n"
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript",
               body=FAKE_ACCOUNT.replace("  window.VolleyAccount = {", stub + "  window.VolleyAccount = {")))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.wait_for_function("document.querySelector('#adAttention').innerText.indexOf('refusée') >= 0")
    assert "invitation en attente" not in page.locator("#adAttention").inner_text()
    page.locator("nav a[data-page=members]").click()
    page.wait_for_selector(".ad-members table")
    assert page.locator("tr.ad-pending .ad-refused").inner_text() == "Refusée"
    assert "1 refusée" in page.locator("main").inner_text()
    assert page.locator("[data-invite-resend]").count() == 1
    assert errors == []
    page.close()


def test_the_staff_is_grouped_by_role_with_the_main_administrator_first(browser):
    # Product owner 2026-12-27: sections Administrateurs, Coachs, Marqueurs; the main administrator opens the first one;
    # the invitations stand in the section of their role.
    page, errors = open_as(browser, "ADMIN")
    page.locator("nav a[data-page=members]").click()
    page.wait_for_selector(".ad-members table")
    titles = page.locator("tr.ad-sec").all_inner_texts()
    assert [t.split("\n")[0].split(" ")[0] for t in titles] == ["ADMINISTRATEURS", "COACHS", "MARQUEURS"][: len(titles)]
    first = page.locator(".ad-members tbody tr").nth(1)
    assert first.locator(".ad-crown").count() == 1, "the main administrator is first under « Administrateurs »"
    assert errors == []
    page.close()


def test_the_followers_have_their_own_page_apart_from_the_staff(browser):
    # Product owner 2026-12-27 (UI-ADMIN-70, migration 048), moved on 2026-12-28 (UI-ADMIN-72): the page « Abonnés » with the
    # name, the address, what they follow; the Staff page shows only the staff.
    page, errors = open_as(browser, "ADMIN")
    page.locator("nav a[data-page=members]").click()
    page.wait_for_selector(".ad-members")
    assert page.locator("#adFollowers").count() == 0, "no followers in the Staff page"
    nav = page.locator("nav#adNav a").all_inner_texts()
    assert any(t.strip().startswith("Abonnés") for t in nav) and nav.index(next(t for t in nav if t.strip().startswith("Abonnés"))) == nav.index(next(t for t in nav if t.strip().startswith("Effectif"))) + 1
    page.locator("nav a[data-page=followers]").click()
    page.wait_for_selector("#adFollowers")
    assert "Abonnés" in page.locator(".ad-head, h1").first.inner_text()
    rows = page.locator("#adFollowers tr.ad-fol")
    assert rows.count() == 2
    assert "Abonnés · 2" in page.locator("#adFollowers h2").inner_text()
    assert "Sam" in rows.nth(0).inner_text() and "sam@exemple.fr" in rows.nth(0).inner_text() and "Tout le club" in rows.nth(0).inner_text()
    assert "U18 F, Seniors F" in rows.nth(1).inner_text() and "—" in rows.nth(1).inner_text()
    assert errors == []
    page.close()


def test_the_staff_section_titles_stand_out_as_a_band_with_a_count(browser):
    # UI-ADMIN-71: Administrateurs / Coachs / Marqueurs are bands (background, rule above), not grey small text
    page, errors = open_members(browser)
    css = page.evaluate("""() => { const td = document.querySelector('tr.ad-sec td'); const s = getComputedStyle(td);
        const c = getComputedStyle(td.querySelector('.ad-mut'));
        return [s.backgroundColor, s.borderTopWidth, s.fontSize, c.borderRadius, td.getBoundingClientRect().height]; }""")
    assert css[0] != "rgba(0, 0, 0, 0)", "the band has a background"
    assert css[1] == "2px" and css[2] == "13px" and css[4] >= 36
    assert css[3] != "0px", "the count is a pill"
    assert errors == []
    page.close()
