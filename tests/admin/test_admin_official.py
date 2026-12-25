"""SYS-OFFICIAL (slice CO4): the official FFVolley page of a team in the console team sheet, against an in-memory
stand-in for the server functions of supabase/migrations/027_official_calendar.sql: the address checked before it is
sent, the reading waiting, the team to confirm, connected with « Mettre à jour », a failed reading, removing the link."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

URL = "https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=2026/2027&codent=LICA&poule=PMA&calend=COMPLET&equipe=6"
OFFICIAL = """
  // Kept in sessionStorage so that a test can change the state « on the server » and reload the console.
  window.__official = JSON.parse(sessionStorage.getItem('off') || '[]');
  function keep() { sessionStorage.setItem('off', JSON.stringify(window.__official)); }
  rpc.club_official_sources = function () { return ok(JSON.parse(JSON.stringify(window.__official))); };
  rpc.save_official_source = function (a) {
    window.__official = [{ id: 's1', teamId: a.p_team, team: 'Seniors F', url: a.p_url, season: a.p_season, pool: a.p_pool,
      state: 'PENDING', teams: [], poolLabel: null, officialTeam: null, requestedAt: new Date().toISOString(),
      lastSyncAt: null, lastSuccessAt: null, error: null, matches: 0, standings: 0 }];
    keep();
    return ok(window.__official[0]);
  };
  rpc.confirm_official_team = function (a) {
    var s = window.__official[0]; s.state = 'VERIFIED'; s.officialTeam = a.p_name; keep(); return ok(s);
  };
  rpc.request_official_sync = function () {
    var s = window.__official[0]; s.requestedAt = new Date().toISOString(); keep(); return ok(s);
  };
  rpc.remove_official_source = function () { window.__official = []; keep(); return ok(null); };
"""
FAKE = FAKE_ACCOUNT.replace("  window.VolleyAccount = {", OFFICIAL + "  window.VolleyAccount = {")


def open_team(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda d: d.accept())
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=FAKE))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    page.locator("nav a[data-page=team-list]").click()
    page.locator("tr.row", has_text="Seniors F").click()
    page.wait_for_selector("#adOffUrl")
    return page, errors


def calls(page, name):
    return page.evaluate("(n) => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def set_state(page, **values):
    """The server job has read the page: the state changes on the server, the administrator opens the team again."""
    page.evaluate("(v) => { const l = JSON.parse(sessionStorage.getItem('off')); Object.assign(l[0], v); sessionStorage.setItem('off', JSON.stringify(l)); }", values)
    page.reload()
    page.wait_for_selector(".ad-tile")
    page.locator("nav a[data-page=team-list]").click()
    page.locator("tr.row", has_text="Seniors F").click()


def test_a_wrong_address_is_explained_and_never_sent(browser):
    page, errors = open_team(browser)
    assert "Compétition officielle (FFVolley)" in page.locator("#adDetail").text_content()
    page.fill("#adOffUrl", "https://www.exemple.fr/calendrier")
    page.click("#adOffSave")
    assert "Seules les pages du site FFVolley" in page.locator("#adOffErr").inner_text()
    assert page.locator("#adOffUrl").get_attribute("aria-invalid") == "true"
    page.fill("#adOffUrl", "https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=2026")
    page.click("#adOffSave")
    assert "Ce n’est pas une page de calendrier" in page.locator("#adOffErr").inner_text()
    assert calls(page, "save_official_source") == []
    assert errors == []
    page.close()


def test_link_confirm_the_team_update_then_remove(browser):
    page, errors = open_team(browser)
    page.fill("#adOffUrl", URL)
    page.click("#adOffSave")
    page.wait_for_selector("[data-off-state=PENDING]")
    sent = calls(page, "save_official_source")[0]
    assert sent["p_season"] == "2026/2027" and sent["p_pool"] == "PMA"
    assert sent["p_url"].startswith("https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=2026%2F2027")
    assert "Lecture en attente" in page.locator(".ad-off").inner_text()
    assert "Rien n’est public avant votre confirmation" in page.locator(".ad-off").inner_text()

    set_state(page, state="TO_CONFIRM", poolLabel="PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A",
              teams=["VB Estuaire", "AS Biot Volley", "Les Mouettes"])
    page.wait_for_selector("#adOffTeam")
    page.click("#adOffConfirm")
    assert calls(page, "confirm_official_team") == []  # nothing chosen yet
    page.select_option("#adOffTeam", "AS Biot Volley")
    page.click("#adOffConfirm")
    page.wait_for_selector("[data-off-state=VERIFIED]")
    assert calls(page, "confirm_official_team")[0]["p_name"] == "AS Biot Volley"

    set_state(page, requestedAt=None, lastSuccessAt="2026-12-23T08:00:00Z", matches=11, standings=12)
    text = page.locator(".ad-off").inner_text()
    assert "Connecté" in text and "AS Biot Volley" in text and "11" in text and "12 équipes" in text
    page.click("#adOffSync")
    page.wait_for_selector("#adOffSync[disabled]")
    assert "mise à jour demandée" in page.locator(".ad-off").inner_text()

    page.locator(".ad-off-change summary").click()
    page.click("#adOffRemove")
    page.wait_for_selector("[data-off-state]", state="detached")
    assert page.locator("#adOffUrl").input_value() == ""
    assert errors == []
    page.close()


def test_a_failed_first_reading_says_why(browser):
    page, errors = open_team(browser)
    page.fill("#adOffUrl", URL)
    page.click("#adOffSave")
    page.wait_for_selector("[data-off-state=PENDING]")
    set_state(page, state="ERROR", error="HTTP_503", lastSyncAt="2026-12-23T08:00:00Z")
    page.wait_for_selector("[data-off-state=ERROR]")
    assert "le site fédéral a répondu 503" in page.locator(".ad-off").inner_text()
    assert errors == []
    page.close()
