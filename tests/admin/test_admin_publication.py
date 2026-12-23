"""UI-ADMIN-27 to -29: what the public pages of the club show (public pages P6, variant A of 2026-12-22): the page
« Publication » with the rule of the club, the results of the season with their sheet, and the log in a tab, against an
in-memory stand-in for the server functions of supabase/migrations/024_publication_controls.sql."""
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

PUB = """
  var D = 24 * 3600 * 1000, now = Date.now();
  function at(ms) { return new Date(ms).toISOString(); }
  window.__pub = { policy: 'APPROVAL', results: [
    { matchId: 'm1', teamId: 't2', team: 'Seniors F', endedAt: at(now - 2 * D), opponent: 'Les Mouettes', setsA: 3, setsB: 0,
      sets: [{ a: 25, b: 18 }, { a: 25, b: 21 }, { a: 25, b: 19 }], mvp: { type: 'PLAYER', number: 9, name: 'Lina' },
      state: 'PUBLISHED', mvpHidden: false, public: true },
    { matchId: 'm2', teamId: 't1', team: 'U18 F', endedAt: at(now - 3 * D), opponent: 'Les Goélands', setsA: 1, setsB: 3,
      sets: [], mvp: { type: 'TEAM' }, state: 'PENDING', mvpHidden: false, public: true },
    { matchId: 'm3', teamId: 't2', team: 'Seniors F', endedAt: at(now - 9 * D), opponent: 'Les Albatros', setsA: 3, setsB: 2,
      sets: [], mvp: { type: 'PLAYER', number: 4, name: 'Zoé' }, state: 'PUBLISHED', mvpHidden: true, public: true },
    { matchId: 'm4', teamId: 't2', team: 'Seniors F', endedAt: at(now - 15 * D), opponent: 'VB Estuaire', setsA: 1, setsB: 3,
      sets: [], mvp: { type: 'NONE' }, state: 'HIDDEN', mvpHidden: false, public: true }
  ], log: [
    { id: 3, at: at(now - D), author: 'Camille', matchId: 'm3', object: 'Seniors F – Les Albatros', action: 'MVP_HIDDEN', before: '3–2, MVP #4 Zoé', after: null },
    { id: 2, at: at(now - 2 * D), author: 'Camille', matchId: null, object: 'Règle du club', action: 'RULE', before: 'AUTO', after: 'APPROVAL' },
    { id: 1, at: at(now - 9 * D), author: 'Système', matchId: 'm3', object: 'Seniors F – Les Albatros', action: 'PUBLISHED', before: null, after: '3–2, MVP #4 Zoé' }
  ] };
  rpc.admin_publication = function () { return ok(JSON.parse(JSON.stringify(window.__pub))); };
  rpc.set_results_policy = function (a) { window.__pub.policy = a.p_policy; return ok(null); };
  rpc.set_result_publication = function (a) {
    var r = window.__pub.results.filter(function (x) { return x.matchId === a.p_match; })[0];
    if (a.p_action === 'PUBLISH') r.state = 'PUBLISHED';
    if (a.p_action === 'HIDE') r.state = 'HIDDEN';
    if (a.p_action === 'HIDE_MVP') r.mvpHidden = true;
    if (a.p_action === 'SHOW_MVP') r.mvpHidden = false;
    return ok(null);
  };
"""
FAKE = FAKE_ACCOUNT.replace("  window.VolleyAccount = {", PUB + "  window.VolleyAccount = {")


def open_publication(browser, fake=FAKE):
    page = browser.new_page(viewport={"width": 1280, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=fake))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    return page, errors


def rpc_calls(page, name):
    return page.evaluate("n => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def test_the_page_lists_the_results_with_their_public_state_and_the_rule(browser):
    page, errors = open_publication(browser)
    link = page.locator("nav a[data-page=publication]")
    assert link.locator("i").inner_text() == "1", "the menu counts the results waiting"
    link.click()
    page.wait_for_selector("tr.row[data-pub-row]")
    assert page.locator("tr.row td:nth-child(3)").all_inner_texts() == [
        "Les Mouettes", "Les Goélands", "Les Albatros", "VB Estuaire"]
    assert page.locator("tr.row td:nth-child(6)").all_inner_texts() == [
        "PUBLIÉ", "EN ATTENTE", "PUBLIÉ · MVP RETIRÉ", "RETIRÉ"]
    assert page.locator("tr.row").nth(2).locator("td:nth-child(5) s").inner_text() == "#4 Zoé"
    assert page.locator("#adPubRule [aria-checked=true]").inner_text() == "APRÈS MON ACCORD"
    assert "1 en attente" in page.locator(".ad-prule").inner_text()
    page.locator("#adPubRule [data-value=AUTO]").click()
    page.wait_for_function("document.querySelector('#adPubRule [aria-checked=true]').dataset.value === 'AUTO'")
    assert rpc_calls(page, "set_results_policy") == [{"p_club": "c1", "p_policy": "AUTO"}]
    assert errors == []
    page.close()


def test_the_sheet_publishes_a_waiting_result_and_withdraws_or_puts_back_an_mvp(browser):
    page, errors = open_publication(browser)
    page.locator("nav a[data-page=publication]").click()
    page.locator("tr.row[data-pub-row=m2]").click()
    detail = page.locator("#adDetail")
    assert "U18 F – Les Goélands" in detail.inner_text()
    assert detail.locator("[data-pub-act]").all_inner_texts() == ["Publier", "Ne pas publier", "Retirer le MVP"]
    detail.locator("[data-pub-act=PUBLISH]").click()
    page.wait_for_function("document.querySelector('tr.row[data-pub-row=m2] td:nth-child(6)').innerText === 'PUBLIÉ'")
    assert rpc_calls(page, "set_result_publication") == [{"p_match": "m2", "p_action": "PUBLISH"}]
    assert page.locator("nav a[data-page=publication] i").count() == 0, "nothing waits any more"
    page.locator("tr.row[data-pub-row=m3]").click()
    assert "MVP #4 Zoé" in detail.inner_text() and "RETIRÉ" in detail.inner_text()
    assert "MVP retiré · 3–2, MVP #4 Zoé → —" in detail.locator(".ad-plog").inner_text(), "the history of the result"
    detail.locator("[data-pub-act=SHOW_MVP]").click()
    page.wait_for_function("document.querySelector('tr.row[data-pub-row=m3] td:nth-child(6)').innerText === 'PUBLIÉ'")
    page.locator("tr.row[data-pub-row=m4]").click()
    assert detail.locator("[data-pub-act]").all_inner_texts() == ["Remettre en ligne"]
    assert errors == []
    page.close()


def test_the_log_tab_shows_author_object_action_and_before_after(browser):
    page, errors = open_publication(browser)
    page.locator("nav a[data-page=publication]").click()
    page.locator("[data-pub-tab=log]").click()
    rows = page.locator("tr.row")
    assert rows.count() == 3
    first = rows.nth(0).inner_text()
    assert "Camille" in first and "Seniors F – Les Albatros" in first and "MVP retiré" in first
    assert "Après accord" in rows.nth(1).inner_text() and "À la fin → Après accord" in rows.nth(1).inner_text()
    assert "Système" in rows.nth(2).inner_text()
    assert "gardé 12 mois" in page.locator("main").inner_text()
    assert errors == []
    page.close()


def test_without_the_right_the_menu_has_no_publication(browser):
    page, errors = open_publication(browser, FAKE_ACCOUNT)
    assert page.locator("nav a[data-page=publication]").count() == 0
    assert errors == []
    page.close()
