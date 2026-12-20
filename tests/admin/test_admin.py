"""UI-ADMIN: players, teams and memberships of a club, against an in-memory stand-in for the server functions."""
from helpers import ROOT

UI_LANGUAGE = None
TEST_ROLE = None
ADMIN_URI = (ROOT / "admin.html").as_uri()

# Replaces js/sync-account.js: a signed-in account whose rpc() behaves like supabase/migrations/008_players.sql.
FAKE_ACCOUNT = """
(function () {
  var club = { id: 'c1', name: 'Club Atlantique' };
  var teams = [{ id: 't1', name: 'U18 F' }, { id: 't2', name: 'Seniors F' }];
  var players = [
    { id: 'p1', name: 'Léa Martin', memberships: [{ team_id: 't1', position: 'oh', number: 3 }] },
    { id: 'p2', name: 'Inès Dubois', memberships: [{ team_id: 't1', position: 'opp', number: 1 }] },
    { id: 'p3', name: 'Clara Laurent', memberships: [] }
  ];
  window.__rpcLog = [];
  function ok(data) { return Promise.resolve({ data: data, error: null }); }
  function ko(code) { return Promise.resolve({ data: null, error: { message: code } }); }
  var rpc = {
    admin_clubs: function () { return ok([club]); },
    admin_club: function () { return ok(JSON.parse(JSON.stringify({ club: club, teams: teams, players: players }))); },
    admin_set_membership: function (a) {
      var p = players.filter(function (x) { return x.id === a.p_player; })[0];
      var clash = players.some(function (x) { return x.id !== a.p_player && x.memberships.some(function (m) { return m.team_id === a.p_team && m.number === a.p_number; }); });
      if (clash) return ko('NUMBER_TAKEN');
      var m = p.memberships.filter(function (x) { return x.team_id === a.p_team; })[0];
      if (m) { m.position = a.p_position; m.number = a.p_number; } else p.memberships.push({ team_id: a.p_team, position: a.p_position, number: a.p_number });
      return ok(null);
    },
    admin_remove_membership: function (a) {
      var p = players.filter(function (x) { return x.id === a.p_player; })[0];
      p.memberships = p.memberships.filter(function (m) { return m.team_id !== a.p_team; });
      return ok(null);
    }
  };
  window.VolleyAccount = {
    configured: function () { return true; },
    ready: function () { return Promise.resolve(); },
    signedIn: function () { return true; },
    signOut: function () { return Promise.resolve(); },
    signIn: function () { return Promise.resolve({ ok: true }); },
    client: function () { return { rpc: function (name, args) { window.__rpcLog.push([name, args]); return rpc[name](args); } }; }
  };
})();
"""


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
    assert "L · #12" in page.locator("tr.row").inner_text()
    # a number already used in the team is refused with a message and nothing changes
    page.locator("#adDrawer [data-field=number]").fill("1")
    page.locator("#adDrawer [data-field=number]").dispatch_event("change")
    page.wait_for_selector(".ad-toast.bad")
    assert "numéro" in page.locator(".ad-toast").inner_text()
    assert not errors
    page.close()


def test_teams_board_drag_a_player_into_a_team_takes_the_first_free_number(browser):
    page, errors = open_admin(browser)
    page.locator("nav a[data-page=teams]").click()
    page.wait_for_selector(".ad-board")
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
