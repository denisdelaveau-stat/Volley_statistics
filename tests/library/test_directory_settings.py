"""Slices S4 and S5 in the app: the « SUPPORTERS DU CLUB » sheet (directory switch and city, three levels per team,
mock-up 4A) and « MES ÉQUIPES » (start and final result per followed team, mock-up 6)."""
from test_invite_kit import CLUB
from test_server_matches import open_library
from test_supporter import calls as sup_calls
from test_supporter import open_app

DIRECTORY = CLUB + """
window.__dirSettings = { listed: false, city: null, personal: false };
window.__dirCalls = [];
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc(), rpc = c.rpc;
    c.rpc = function (name, args) {
      if (name === 'club_directory_settings') return Promise.resolve({ data: window.__dirSettings });
      if (name === 'set_club_directory') {
        window.__dirCalls.push(args);
        if (args.p_listed && !args.p_city) return Promise.resolve({ error: { message: 'CITY_NEEDED' } });
        window.__dirSettings = { listed: args.p_listed, city: args.p_city, personal: false };
        return Promise.resolve({ data: null });
      }
      return rpc(name, args);
    };
    return c;
  };
})();
"""

PREFS = """
window.__subs[0].teams.forEach(function (t) { t.notifyStart = true; t.notifyEnd = t.id !== 't-u15'; });
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc(), rpc = c.rpc;
    c.rpc = function (name, args) {
      if (name === 'set_follow_notify') {
        window.__calls.push({ name: name, args: args });
        return Promise.resolve({ data: null });
      }
      return rpc(name, args);
    };
    return c;
  };
})();
"""


def open_sheet(browser, extra=""):
    page, errors = open_library(browser, extra=DIRECTORY + extra)
    page.locator("#librarySupporters").click()
    page.wait_for_timeout(500)
    return page, errors, page.locator("#matchShareDialog")


def test_each_team_has_three_levels(browser):
    page, errors, sheet = open_sheet(browser)
    u15 = sheet.locator('li[data-team="t-u15"]')
    assert [b.inner_text() for b in u15.locator("[data-level]").all()] == ["NON SUIVABLE", "PAR LIEN", "PUBLIQUE"]
    assert u15.locator('[data-level="LINK"]').get_attribute("aria-checked") == "true"
    u15.locator('[data-level="PUBLIC"]').click()
    page.wait_for_timeout(400)
    assert sheet.locator('li[data-team="t-u15"] [data-level="PUBLIC"]').get_attribute("aria-checked") == "true"
    sheet.locator('li[data-team="t-u15"] [data-level="NONE"]').click()
    page.wait_for_timeout(400)
    assert "non suivable" in sheet.locator('li[data-team="t-u15"]').inner_text()
    levels = [c["args"]["p_level"] for c in page.evaluate("window.__shareCalls") if c["name"] == "set_team_visibility"]
    assert levels == ["PUBLIC", "NONE"]
    assert errors == []


def test_the_club_appears_in_the_directory_only_with_a_city(browser):
    page, errors, sheet = open_sheet(browser)
    assert "ANNUAIRE « CLUBS »" in sheet.inner_text()
    switch = sheet.locator("[data-dir-listed]")
    assert switch.get_attribute("aria-checked") == "false"
    switch.click()
    page.wait_for_timeout(300)
    assert "Indique la ville du club" in sheet.inner_text()
    assert page.evaluate("window.__dirCalls") == [], "nothing sent without a city"
    sheet.locator("[data-dir-city]").fill("Biot")
    sheet.locator("[data-dir-listed]").click()
    page.wait_for_timeout(400)
    assert page.evaluate("window.__dirCalls")[-1]["p_listed"] is True
    assert page.evaluate("window.__dirCalls")[-1]["p_city"] == "Biot"
    assert sheet.locator("[data-dir-listed]").get_attribute("aria-checked") == "true"
    assert "apparaît dans l’annuaire" in sheet.inner_text()
    # A new city is saved when the field is left.
    sheet.locator("[data-dir-city]").fill("Biot 06")
    sheet.locator("[data-dir-city]").dispatch_event("change")
    page.wait_for_timeout(400)
    assert page.evaluate("window.__dirCalls")[-1] == {"p_club": page.evaluate("window.__dirCalls")[-1]["p_club"],
                                                      "p_listed": True, "p_city": "Biot 06"}
    assert errors == []


def test_a_personal_club_is_never_listed(browser):
    page, errors, sheet = open_sheet(browser, "window.__dirSettings = { listed: false, city: null, personal: true };")
    assert "Un club personnel n’apparaît jamais dans l’annuaire" in sheet.inner_text()
    assert sheet.locator("[data-dir-listed]").count() == 0
    assert errors == []


def test_the_directory_counts_as_its_own_channel(browser):
    page, errors, sheet = open_sheet(browser)
    assert sheet.locator('[data-source="directory"]').count() == 0, "the stand-in of 012 has six channels"
    assert errors == []


def test_a_follower_chooses_the_start_and_the_final_result_per_team(browser):
    page, errors = open_app(browser, signed_in=True)
    page.add_init_script(PREFS)
    page.reload()
    page.wait_for_timeout(600)
    page.evaluate("window.VolleyMatchHub.openLibrary('library', 'home')")
    page.wait_for_timeout(600)
    page.locator("#libraryMyTeams").click()
    page.wait_for_timeout(500)
    dialog = page.locator("#supporterDialog")
    prefs = dialog.locator('[data-sup-pref="t-u15"]')
    assert prefs.count() == 2, "only the followed team has choices"
    assert dialog.locator('[data-sup-pref="t-u18"]').count() == 0
    assert "Début du match" in dialog.inner_text() and "Résultat final" in dialog.inner_text()
    end = dialog.locator('[data-sup-pref="t-u15"][data-pref="end"]')
    assert end.get_attribute("aria-checked") == "false"
    end.click()
    page.wait_for_timeout(400)
    assert sup_calls(page, "set_follow_notify")[-1]["args"] == {"p_team": "t-u15", "p_start": None, "p_end": True}
    assert dialog.locator('[data-sup-pref="t-u15"][data-pref="end"]').get_attribute("aria-checked") == "true"
    dialog.locator('[data-sup-pref="t-u15"][data-pref="start"]').click()
    page.wait_for_timeout(400)
    assert sup_calls(page, "set_follow_notify")[-1]["args"] == {"p_team": "t-u15", "p_start": False, "p_end": None}
    assert errors == []
