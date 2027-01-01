"""Live of a supporter on the page of a club (lot SL2, UI-WIZARD-17, UI-CAPTURE-30): the choice in the new match wizard and the
banner of the capture screen. A fake server follows the rules of the migration 055."""
import json

import pytest
from setup_support import open_wizard
from sync_server_support import SERVER

BIOT = {"teamId": "t-biot", "team": "Biot Seniors F", "clubId": "c-biot", "club": "AS Biot Volley"}
NICE = {"teamId": "t-nice", "team": "Antibes U18", "clubId": "c-nice", "club": "Nice VB"}


def fake(teams):
    return (
        SERVER
        + """
window.__live = { teams: %s, answer: null, row: null, log: [], offline: false };
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc(), rpc = c.rpc, from = c.from, L = window.__live;
    c.from = function () {  // the personal space of the account
      var q = from.apply(c, arguments);
      q.limit = function () { return Promise.resolve({ data: [{ id: 'club-1' }] }); };
      return q;
    };
    c.rpc = function (name, args) {
      if (name.indexOf('supporter_broadcast') < 0) return rpc.call(c, name, args);
      L.log.push([name, args]);
      if (L.offline) return Promise.resolve({ error: { message: 'TypeError: Failed to fetch' } });
      var refuse = function (m, code) { return Promise.resolve({ error: { message: m, code: code || 'P0001' } }); };
      if (name === 'supporter_broadcast_teams')
        return L.teams === 'missing' ? refuse('Could not find the function', 'PGRST202') : Promise.resolve({ data: L.teams });
      if (name === 'start_supporter_broadcast') {
        if (L.answer) return refuse(L.answer);
        L.row = { matchId: args.p_match, teamId: args.p_team, state: 'LIVE', official: false, shown: true };
      }
      if (name === 'stop_supporter_broadcast') { if (L.row && L.row.matchId === args.p_match) L.row.state = 'ENDED'; return Promise.resolve({ data: null }); }
      return Promise.resolve({ data: L.row && Object.assign({}, L.row) });
    };
    return c;
  };
})();
"""
        % json.dumps(teams)
    )


def wizard(browser, teams, extra=""):
    page, errors = open_wizard(browser, signed_in=True, init=fake(teams) + extra)
    page.set_default_timeout(8000)
    return page, errors


def names(page):
    return [c[0].replace("_supporter_broadcast", "") for c in page.evaluate("window.__live.log")]


def start_match(page):
    """The short way: a match where the score alone is entered."""
    page.click("#suBack")
    page.click('[data-entry-mode="SCORE"]')
    page.click("#suNext")
    page.click("#suNext")
    page.click('[data-first="reception"]')
    page.click("#suNext")
    page.wait_for_function(  # the capture is drawn and fitted to the screen
        "!!(window.VolleyCapture && window.VolleyCapture.match) && document.documentElement.classList.contains('runtime-fit')"
    )
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1'))")


def live_match(browser, extra=""):
    page, errors = wizard(browser, [BIOT], extra)
    page.click('[data-live-choice="1"]')
    match = start_match(page)
    page.wait_for_selector("#liveBanner")
    return page, errors, match


def test_the_match_is_private_unless_the_supporter_chooses_the_page_of_a_club(browser):
    page, errors = wizard(browser, [BIOT, NICE])
    page.wait_for_selector("#suLive")
    assert page.locator('[data-live-choice=""]').get_attribute("aria-checked") == "true"
    assert page.locator("#suLiveTeam").count() == 0
    assert "broadcast" not in start_match(page)["capture"]
    page.wait_for_timeout(300)
    assert "start" not in names(page) and page.locator("#liveBanner").count() == 0
    assert errors == []


def test_the_team_is_proposed_only_without_doubt_and_is_needed_to_go_on(browser):
    page, errors = wizard(browser, [BIOT, NICE])
    page.click('[data-live-choice="1"]')
    box, button = page.locator("#suLiveTeam").bounding_box(), page.locator("#suNext").bounding_box()
    assert box["y"] + box["height"] <= button["y"], "the list of the teams is on the screen"
    assert page.input_value("#suLiveTeam") == "t-nice"  # the one named as the team of the match
    assert page.locator("#suLiveTeam option").all_inner_texts()[1] == "Biot Seniors F – AS Biot Volley"
    page.select_option("#suLiveTeam", "")
    assert page.locator("#suNext").is_disabled()
    page.fill("#suOpp", "Cannes")
    assert page.locator("#suNext").is_disabled()
    page.select_option("#suLiveTeam", "t-biot")
    assert page.locator("#suNext").is_enabled() and page.input_value("#suOpp") == "Cannes"
    assert start_match(page)["capture"]["broadcast"] == {"teamId": "t-biot", "team": "Biot Seniors F", "club": "AS Biot Volley"}
    page.context.close()
    page, _ = wizard(browser, [BIOT, {**NICE, "team": "Nice U15"}])
    page.click('[data-live-choice="1"]')
    assert page.input_value("#suLiveTeam") == "" and page.locator("#suNext").is_disabled()
    assert errors == []


def test_the_answer_of_the_server_never_disturbs_the_typing(browser):
    page, errors = wizard(browser, [BIOT])
    page.evaluate(
        """() => { window.__late = null; const real = VolleyAccount.client().rpc;
          VolleyAccount.client().rpc = function (name) {
            return name === 'supporter_broadcast_teams' ? new Promise((ok) => { window.__late = () => ok({ data: window.__live.teams }); }) : real.apply(this, arguments); }; }"""
    )
    page.click("#suBack")
    page.click("#suBack")
    page.click("#homeNew")
    page.click("#suNext")
    page.select_option("#suTeamSelect", "Antibes U18")
    page.fill("#suOpp", "")
    page.locator("#suOpp").press_sequentially("Can")
    page.evaluate("window.__field = document.getElementById('suOpp')")
    page.wait_for_function("!!window.__late")
    page.evaluate("window.__late()")
    page.wait_for_selector("#suLive")
    page.keyboard.type("nes")
    assert page.input_value("#suOpp") == "Cannes"
    assert page.evaluate("window.__field === document.getElementById('suOpp')"), "the field is the same one"
    assert errors == []


def test_a_local_match_is_never_shared(browser):
    page, errors = wizard(browser, [BIOT])
    page.click('[data-live-choice="1"]')
    page.click('[data-capture-mode="local"]')
    assert page.locator("#suLive").count() == 0 and page.locator("#suNext").is_enabled()
    assert start_match(page)["capture"] == {"mode": "local"}
    assert errors == []


@pytest.mark.parametrize("teams", ["missing", []])
def test_the_staff_without_a_team_or_an_older_server_sees_no_choice(browser, teams):
    page, errors = wizard(browser, teams)
    page.wait_for_function("window.__live.log.length > 0")
    page.wait_for_timeout(200)
    assert page.locator("#suCapture").count() == 1 and page.locator("#suLive").count() == 0
    assert errors == []


def test_a_person_without_a_team_is_told_what_to_do(browser):
    page, errors = wizard(browser, [])
    page.evaluate("VolleyRole.set('person')")
    page.click("#suBack")
    page.click("#suBack")
    page.click("#homeNew")
    page.click("#suNext")
    page.select_option("#suTeamSelect", "Antibes U18")
    page.wait_for_selector("#suLive")
    assert page.locator('[data-live-choice="1"]').is_disabled()
    assert "suivez une équipe" in page.locator("#suLive .su-hint").inner_text()
    assert errors == []


def test_a_match_of_a_club_is_never_offered(browser):
    page, errors = wizard(browser, [BIOT])
    page.evaluate("VolleyAccount.activeClubId = () => Promise.resolve('club-2')")
    assert page.evaluate("VolleySupporterLive.teams()") is None
    assert errors == []


def test_the_banner_says_the_live_and_stops_it(browser):
    page, errors, match = live_match(browser)
    bar = page.locator("#liveBanner[data-tone=live]")
    bar.wait_for()
    assert "En direct sur la page de AS Biot Volley" in bar.inner_text()
    args = [c[1] for c in page.evaluate("window.__live.log") if c[0].startswith("start")]
    assert args == [{"p_match": match["capture"]["serverMatchId"], "p_team": "t-biot"}]
    box = bar.bounding_box()
    button = bar.locator("button").bounding_box()
    assert button["height"] >= 44 and button["x"] + button["width"] <= 390 and box["width"] <= 390
    # The input area leaves the place of the banner: the screen is as high with it as without it.
    high = "document.documentElement.scrollHeight"
    with_banner = page.evaluate(high)
    bar.locator("button").click()
    page.wait_for_selector("#liveBanner[data-tone=info]")
    assert "Direct arrêté" in page.locator("#liveBanner").inner_text()
    page.click('[data-live-do="close"]')
    assert abs(page.evaluate(high) - with_banner) <= 1
    assert page.evaluate("document.documentElement.style.getPropertyValue('--rt-live-banner')") == ""
    assert [n for n in names(page) if n in ("start", "stop")] == ["start", "stop"]
    assert errors == []


def test_a_stopped_live_resumes(browser):
    page, errors, _ = live_match(browser)
    page.wait_for_selector("#liveBanner[data-tone=live]")
    page.click('[data-live-do="stop"]')
    page.click('[data-live-do="start"]')
    page.wait_for_selector("#liveBanner[data-tone=live]")
    assert [n for n in names(page) if n in ("start", "stop")] == ["start", "stop", "start"]
    assert errors == []


def test_a_stop_without_network_never_says_that_the_live_is_stopped(browser):
    page, errors, _ = live_match(browser)
    page.wait_for_selector("#liveBanner[data-tone=live]")
    page.evaluate("window.__live.offline = true")
    page.click('[data-live-do="stop"]')
    page.wait_for_selector("#liveBanner small")
    text = page.locator("#liveBanner").inner_text()
    assert "En direct sur la page" in text and "le direct continue" in text
    assert errors == []


def test_the_staff_takes_over_the_club_hides_then_shows_again(browser):
    page, errors, _ = live_match(browser)
    page.wait_for_selector("#liveBanner[data-tone=live]")

    def server(state):
        page.evaluate("s => { Object.assign(window.__live.row, s); VolleySupporterLive.read(); }", state)
        page.wait_for_timeout(150)
        bar = page.locator("#liveBanner")
        return bar.inner_text() if bar.count() else ""

    assert "Le club diffuse ce match lui-même" in server({"official": True, "shown": False})
    page.click('[data-live-do="close"]')
    assert server({}) == ""  # closed: not shown again while nothing changes
    assert "En direct" in server({"official": False, "shown": True})
    assert "En direct" in server({"shown": False})  # once: the page may be late
    assert "n’affiche pas" in server({})
    assert "Le club a masqué" in server({"state": "HIDDEN"})
    assert "En direct" in server({"state": "LIVE", "shown": True})
    assert "Direct arrêté" in server({"state": "ENDED"})
    assert errors == []


@pytest.mark.parametrize(
    "code,text,again",
    [
        ("CLUB_REFUSES", "Ce club n’accepte pas les directs des supporters", False),
        ("TEAM_BUSY", "Un supporter diffuse déjà ce match", True),
        ("FOLLOW_REQUIRED", "Suivez l’équipe pour diffuser", False),
        ("ALREADY_LIVE", "Vous diffusez déjà un autre match", True),
        ("DAILY_LIMIT", "10 directs en 24 heures", False),
        ("NOT_FOUND", "Ce match ne peut pas être diffusé", False),
        ("HIDDEN", "Le club a masqué ce direct", False),
    ],
)
def test_a_refusal_is_explained_and_the_match_goes_on(browser, code, text, again):
    page, errors, _ = live_match(browser, f"window.__live.answer = '{code}';")
    page.wait_for_selector("#liveBanner[data-tone=info]")
    assert text in page.locator("#liveBanner").inner_text()
    assert page.locator('[data-live-do="start"]').count() == (1 if again else 0)
    assert page.evaluate("window.__stored.some(e => e.eventType === 'MATCH_STARTED')")
    if again:
        page.evaluate("window.__live.answer = null")
        page.click('[data-live-do="start"]')
        page.wait_for_selector("#liveBanner[data-tone=live]")
    else:
        page.click('[data-live-do="close"]')
        assert page.locator("#liveBanner").count() == 0
    assert errors == []


def test_without_network_the_live_waits_and_starts_by_itself(browser):
    page, errors = wizard(browser, [BIOT], "window.__live.offline = window.name === 'offline';")
    page.click('[data-live-choice="1"]')
    page.evaluate("window.name = 'offline'")  # kept by the reload; the storage is never read at the start of a document
    start_match(page)
    page.wait_for_function("window.__live.log.some(c => c[0].startsWith('start'))")
    assert "en attente du réseau" in page.locator("#liveBanner[data-tone=wait]").inner_text()
    page.evaluate(
        "() => { window.__live.offline = false; const now = Date.now; Date.now = () => now() + 20000;"
        " window.dispatchEvent(new Event('volleylive:sync-state')); }"
    )
    page.wait_for_selector("#liveBanner[data-tone=live]")
    assert errors == []


def test_the_live_is_read_again_after_a_reload_and_left_by_the_next_match(browser):
    page, errors, match = live_match(browser)
    page.wait_for_selector("#liveBanner[data-tone=live]")
    first = match["capture"]["serverMatchId"]
    page.add_init_script("window.__live.row = { matchId: '%s', state: 'LIVE', official: true, shown: false };" % first)
    page.evaluate("sessionStorage.setItem('volleyCapture.stage', 'capture')")
    page.reload()
    page.wait_for_selector("#liveBanner[data-tone=info]")
    assert names(page).count("my") == 1 and "start" not in names(page)
    # another match, not shared: the live of the first one is stopped, its score would no longer move
    page.evaluate(
        "() => { const k = 'volleyCapture.match.v1', m = JSON.parse(localStorage.getItem(k)); m.id = 'match_2'; m.capture = { mode: 'local' };"
        " localStorage.setItem(k, JSON.stringify(m)); sessionStorage.setItem('volleyCapture.stage', 'capture'); }"
    )
    page.reload()
    page.wait_for_function("window.__live.log.some(c => c[0].startsWith('stop'))")
    assert page.evaluate("window.__live.log.filter(c => c[0].startsWith('stop'))[0][1].p_match") == first
    assert page.evaluate("localStorage.getItem('volleyLive.supporterLive.v1')") is None
    assert page.locator("#liveBanner").count() == 0
    assert errors == []
