"""The planned match in the New Match screen (public pages P1, variant 2 of 2026-12-22; UI-WIZARD-14 to -16): the match
of the day planned by the club is already chosen, another one or none can be picked, and the match keeps it and links its
server match to it (link_planned_match, migration 020)."""
from account_support import STUB
from helpers import APP_URI, page_errors
from setup_support import LIBRARY, finish_wizard

# The club planned two matches for the team: today at 12:00 (device time) and in three days.
PLANNED = """(function () { var cc = __stub.createClient; __stub.createClient = function () { var c = cc(), rpc = c.rpc;
  c.rpc = function (name, args) {
    if (name === 'team_planned_matches') {
      window.__plannedAsked = args;
      var d = new Date(); d.setHours(12, 0, 0, 0); var later = new Date(d.getTime() + 3 * 86400000);
      return Promise.resolve({ data: [
        { id: 'pm2', teamId: 't1', team: args.p_team_name, startsAt: later.toISOString(), opponent: 'VB Estuaire', home: false, venue: 'Gymnase du Port', competition: 'Régionale 2', status: 'POSTPONED', matchId: null },
        { id: 'pm1', teamId: 't1', team: args.p_team_name, startsAt: d.toISOString(), opponent: 'Les Mouettes', home: true, venue: 'Salle Océane', competition: 'Régionale 2', status: 'SCHEDULED', matchId: null }
      ] });
    }
    return rpc ? rpc.apply(c, arguments) : new Promise(function () {});
  };
  return c; }; })();"""


def open_new_match(browser, extra=""):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = page_errors(page)
    page.add_init_script(STUB)
    page.add_init_script(PLANNED + extra)
    page.add_init_script("window.__session = { user: { id: 'u1', email: 'coach@exemple.com' } };")
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.evaluate("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}))")
    page.evaluate(LIBRARY)
    page.reload()
    page.wait_for_timeout(250)
    page.evaluate("VolleyRole.set('admin')")  # the staff of a club (js/role-account.js)
    page.click("#homeSetupCapture")
    page.click("#setupMatchCapture")
    page.click("#homeNew")
    page.click("#suNext")
    page.select_option("#suTeamSelect", "Antibes U18")
    page.locator(".su-planned-card").wait_for()
    return page, errors


def test_the_match_of_the_day_is_already_chosen_and_kept_in_the_match(browser):
    page, errors = open_new_match(browser)
    assert page.evaluate("window.__plannedAsked") == {"p_club": "club-1", "p_team_name": "Antibes U18"}
    card = page.locator(".su-planned-card")
    assert "Les Mouettes · aujourd’hui 12:00" in card.locator(".su-planned-chosen").inner_text()
    assert "Match prévu · Domicile · Salle Océane · Régionale 2" in card.inner_text()
    assert card.locator("[data-planned-more]").inner_text() == "Autre match prévu (1)"
    assert page.input_value("#suOpp") == "Les Mouettes"
    assert "Les Mouettes" in page.input_value("#suName")
    match = finish_wizard(page)
    assert match["opponent"]["name"] == "Les Mouettes"
    assert match["planned"]["id"] == "pm1" and match["planned"]["venue"] == "Salle Océane" and match["planned"]["home"] is True
    assert match["competition"] == "Régionale 2"
    assert errors == []


def test_another_planned_match_or_none_can_be_chosen(browser):
    page, errors = open_new_match(browser)
    page.click("[data-planned-more]")
    rows = page.locator(".su-planned-list .su-planned")
    assert rows.count() == 3  # two planned, then « Match non prévu »
    assert "VB Estuaire" in rows.nth(1).inner_text() and "Extérieur" in rows.nth(1).inner_text()
    rows.nth(1).click()
    assert page.input_value("#suOpp") == "VB Estuaire"
    page.click("[data-planned-none]")
    assert page.input_value("#suOpp") == ""
    assert page.locator(".su-planned-card [data-planned-more]").inner_text() == "Choisir un match prévu (2)"
    page.fill("#suOpp", "Nice")
    match = finish_wizard(page)
    assert "planned" not in match and match["opponent"]["name"] == "Nice"
    assert errors == []


def test_the_server_match_is_linked_to_its_planned_match_once(browser):
    page, errors = open_new_match(browser)
    # From the reload into the capture screen: a server that records the calls (as tests/setup/test_sync_capture.py).
    page.add_init_script(
        """window.__links = []; window.__created = [];
        (function () { var cc = __stub.createClient; __stub.createClient = function () { var c = cc();
          c.rpc = function (name, args) {
            if (name === 'link_planned_match') { window.__links.push(args); return Promise.resolve({ data: null }); }
            if (name === 'create_match') { window.__created.push(args.p_id); return Promise.resolve({ data: args.p_id }); }
            if (args && args.p_events) return Promise.resolve({ data: { acks: args.p_events.map(function (e) {
              return { eventId: e.eventId, status: 'ACKNOWLEDGED' }; }), acceptedUpTo: 0 } });
            return Promise.resolve({ data: [] });
          }; return c; }; })();"""
    )
    match = finish_wizard(page)
    assert match["capture"]["mode"] == "synchronized"
    page.wait_for_function("window.__links && window.__links.length === 1", timeout=10000)
    assert page.evaluate("window.__links") == [{"p_planned": "pm1", "p_match": match["capture"]["serverMatchId"]}]
    page.wait_for_timeout(300)
    assert page.evaluate("window.VolleySyncCapture.outbox().plannedLinked") is True
    assert errors == []
