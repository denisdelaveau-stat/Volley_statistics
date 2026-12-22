"""UI-ADMIN-24 to -26: the planned matches of the club in the console (public pages P1, variants B + C of 2026-12-22): the
page « Calendrier » with its list and its form, and the next match in the team sheet, against an in-memory stand-in for
the server functions of supabase/migrations/020_planned_matches.sql."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

PLANNED = """
  var H = 3600 * 1000, now = Date.now();
  function at(ms) { return new Date(ms).toISOString(); }
  window.__planned = [
    { id: 'pm1', teamId: 't2', team: 'Seniors F', startsAt: at(now + 50 * H), opponent: 'Les Mouettes', home: true, venue: 'Salle Océane', competition: 'Régionale 2', status: 'SCHEDULED', matchId: null },
    { id: 'pm2', teamId: 't2', team: 'Seniors F', startsAt: at(now + 200 * H), opponent: 'VB Estuaire', home: false, venue: 'Gymnase du Port', competition: 'Régionale 2', status: 'POSTPONED', matchId: null },
    { id: 'pm3', teamId: 't1', team: 'U18 F', startsAt: at(now + 20 * H), opponent: 'Les Goélands', home: false, venue: null, competition: null, status: 'CANCELLED', matchId: null },
    { id: 'pm4', teamId: 't2', team: 'Seniors F', startsAt: at(now - 100 * H), opponent: 'Les Albatros', home: true, venue: null, competition: null, status: 'SCHEDULED', matchId: 'm1' }
  ];
  rpc.club_planned_matches = function () { return ok(JSON.parse(JSON.stringify(window.__planned))); };
  rpc.save_planned_match = function (a) {
    var team = teams.filter(function (t) { return t.id === a.p_team; })[0];
    var row = { id: a.p_id || 'new1', teamId: a.p_team, team: team.name, startsAt: a.p_starts_at, opponent: a.p_opponent.trim(),
      home: a.p_home, venue: a.p_venue || null, competition: a.p_competition || null, status: a.p_status, matchId: null };
    window.__planned = window.__planned.filter(function (p) { return p.id !== row.id; }).concat([row]);
    return ok(row.id);
  };
  rpc.delete_planned_match = function (a) {
    window.__planned = window.__planned.filter(function (p) { return p.id !== a.p_id; });
    return ok(null);
  };
"""
FAKE = FAKE_ACCOUNT.replace("  window.VolleyAccount = {", PLANNED + "  window.VolleyAccount = {")


def open_calendar(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda d: d.accept())
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=FAKE))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.locator("nav a[data-page=calendar]").click()
    page.wait_for_selector("tr.row[data-planned-row]")
    return page, errors


def opponents(page):
    return [t.split(" (")[0] for t in page.locator("tr.row td:nth-child(3)").all_inner_texts()]


def test_the_calendar_lists_the_matches_to_come_by_date_with_their_state_and_filters(browser):
    page, errors = open_calendar(browser)
    assert page.locator("nav a[data-page=calendar] i").inner_text() == "3"
    assert opponents(page) == ["Les Goélands", "Les Mouettes", "VB Estuaire"]
    assert page.locator("tr.row td:nth-child(5)").all_inner_texts() == ["ANNULÉ", "PRÉVU", "REPORTÉ"]
    assert "(EXT)" in page.locator("tr.row").nth(0).inner_text()
    page.select_option("#adCalTeam", "t2")
    assert opponents(page) == ["Les Mouettes", "VB Estuaire"]
    page.select_option("#adCalView", "past")
    assert opponents(page) == ["Les Albatros"]
    assert errors == []
    page.close()


def test_a_match_is_planned_in_the_time_of_the_club_and_the_form_checks_it(browser):
    page, errors = open_calendar(browser)
    page.click("#adCalNew")
    form = page.locator("#adCalForm")
    form.locator("select[name=team]").select_option("t1")
    form.locator("input[name=date]").fill("2030-01-10")
    form.locator("input[name=time]").fill("14:00")
    page.click("#adCalForm button[type=submit]")
    assert page.locator("#adCalErr").inner_text() == "Indiquez l’adversaire."
    assert not page.evaluate("window.__rpcLog.some(c => c[0] === 'save_planned_match')")
    form.locator("input[name=opponent]").fill("Côte Sauvage VB")
    form.locator("input[name=competition]").fill("Coupe")
    form.locator("[data-cal-seg=home] [data-value=false]").click()
    page.click("#adCalForm button[type=submit]")
    page.wait_for_selector("tr.row[data-planned-row=new1]")
    args = page.evaluate("window.__rpcLog.filter(c => c[0] === 'save_planned_match')[0][1]")
    assert args["p_id"] is None and args["p_team"] == "t1"
    assert args["p_starts_at"] == "2030-01-10T13:00:00.000Z"  # 14:00 in France, winter time
    assert args["p_home"] is False and args["p_status"] == "SCHEDULED" and args["p_competition"] == "Coupe"
    # The new match stays open in the form.
    assert page.locator("#adDetail h2").inner_text() == "U18 F – Côte Sauvage VB"
    assert errors == []
    page.close()


def test_a_planned_match_is_postponed_then_deleted(browser):
    page, errors = open_calendar(browser)
    page.locator("tr.row[data-planned-row=pm1]").click()
    assert page.locator("#adCalForm input[name=opponent]").input_value() == "Les Mouettes"
    page.locator("[data-cal-seg=status] [data-value=POSTPONED]").click()
    page.click("#adCalForm button[type=submit]")
    page.wait_for_function("window.__planned.some(p => p.id === 'pm1' && p.status === 'POSTPONED')")
    page.click("#adCalDelete")
    page.wait_for_function("!window.__planned.some(p => p.id === 'pm1')")
    page.wait_for_function("!document.querySelector('tr.row[data-planned-row=pm1]')")
    assert errors == []
    page.close()


def test_the_team_sheet_shows_the_next_match_and_opens_its_calendar(browser):
    page, errors = open_calendar(browser)
    page.locator("nav a[data-page=team-list]").click()
    page.locator("tr.row", has_text="U18 F").click()
    # The only match of U18 F is cancelled: no next match, but it counts in the calendar.
    assert "Aucun match prévu." in page.locator("#adDetail").inner_text()
    page.locator("nav a[data-page=team-list]").click()
    page.locator("tr.row", has_text="Seniors F").click()
    detail = page.locator("#adDetail")
    assert "Les Mouettes" in detail.locator(".ad-ev").inner_text()
    assert detail.locator("#adTeamCalendar").inner_text() == "Calendrier de l’équipe (2) ›"
    page.click("#adTeamCalendar")
    assert page.locator("#adCalTeam").input_value() == "t2"
    assert opponents(page) == ["Les Mouettes", "VB Estuaire"]
    assert errors == []
    page.close()
