"""Privacy (migration 010, mock-ups 1A, 2A, 3 and 4): the « 15 ans ou plus » box of the sign-up, « Supprimer mon compte »
with the word SUPPRIMER, « Supprimer du serveur » of a match, and the Confidentialité page. A stub replaces supabase-js."""
from account_support import unfold_account
from helpers import APP_URI

STUB = """
window.__session = null;
window.__authHandler = null;
window.__rpc = [];
window.__preview = { blockingClubs: [], erasedMatches: 4, keptMatches: 12 };
window.__deleteError = null;
window.__data = {
  clubs: [{ id: 'club-p', name: 'Personal', kind: 'PERSONAL' }, { id: 'club-1', name: 'US Horizon', kind: 'CLUB' }],
  club_members: [{ club_id: 'club-p', role: 'ADMIN' }, { club_id: 'club-1', role: 'ADMIN' }],
  matches: [{ id: 'm-1', title: 'US Horizon_vs_Les Mouettes_2026-12-12', status: 'ENDED', last_sequence: 5,
              created_at: '2026-12-12T18:00:00Z' }]
};
function builder(table) {
  var b = {};
  ['select', 'eq', 'limit', 'order'].forEach(function (k) { b[k] = function () { return b; }; });
  b.then = function (res, rej) { return Promise.resolve({ data: (window.__data[table] || []).slice() }).then(res, rej); };
  return b;
}
window.__stub = { createClient: function () { return {
  auth: {
    getSession: async function () { return { data: { session: window.__session } }; },
    onAuthStateChange: function (fn) { window.__authHandler = fn; },
    signInWithPassword: async function (c) {
      window.__session = { user: { id: 'u1', email: c.email } };
      window.__authHandler && window.__authHandler('SIGNED_IN', window.__session);
      return { data: { session: window.__session } };
    },
    signUp: async function (c) { window.__signUp = c.email; return { data: { user: { id: 'u2' }, session: null } }; },
    signOut: async function () { window.__session = null; window.__authHandler && window.__authHandler('SIGNED_OUT', null); return {}; }
  },
  from: builder,
  rpc: async function (name, args) {
    window.__rpc.push(name);
    if (name === 'account_deletion_preview') return { data: window.__preview };
    if (name === 'delete_my_account') return window.__deleteError ? { error: { message: window.__deleteError } } : { data: null };
    if (name === 'delete_match') {
      window.__data.matches = window.__data.matches.filter(function (m) { return m.id !== args.p_match_id; });
      return { data: null };
    }
    return { data: null };
  }
}; } };
Object.defineProperty(window, 'supabase', { get: function () { return __stub; }, set: function () {}, configurable: true });
"""


def open_app(browser, signed_in=False, width=390, height=844):
    page = browser.new_page(viewport={"width": width, "height": height})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(STUB)
    if signed_in:
        page.add_init_script("window.__session = { user: { id: 'u1', email: 'camille@exemple.fr' } };")
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.evaluate("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}))")
    if signed_in:
        page.evaluate("localStorage.setItem('volleyLive.activeClub.v1', JSON.stringify({userId: 'u1', clubId: 'club-1'}))")
    page.reload()
    page.wait_for_timeout(300)
    return page, errors


def test_sign_up_needs_the_15_or_older_box_and_sign_in_does_not(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()
    unfold_account(page)
    card = page.locator("#accountCard")
    assert "J’ai 15 ans ou plus" in card.inner_text()
    assert card.locator("a.acc-link").get_attribute("href") == "privacy.html"
    assert page.locator("[data-account-up]").is_disabled()
    assert page.locator("[data-account-in]").is_enabled()
    page.fill("#accEmail", "new@exemple.com")
    page.fill("#accPassword", "good-password")
    page.locator("#accAge").check()
    assert page.locator("[data-account-up]").is_enabled()
    page.locator("[data-account-up]").click()
    page.wait_for_timeout(150)
    assert page.evaluate("window.__signUp") == "new@exemple.com"
    assert "En attente de validation" in page.locator("#accountCard").inner_text()
    # The box stays ticked after the card redraws, and unticking it greys the button again.
    assert page.locator("#accAge").is_checked()
    page.locator("#accAge").uncheck()
    assert page.locator("[data-account-up]").is_disabled()
    assert errors == []


def test_delete_my_account_shows_the_preview_and_needs_the_word(browser):
    page, errors = open_app(browser, signed_in=True)
    page.locator("#homeSettings").click()
    unfold_account(page)
    page.locator("[data-account-delete]").click()
    sheet = page.locator("#accDeleteSheet")
    sheet.locator("#accDeleteWord").wait_for()
    text = sheet.inner_text()
    assert "SUPPRIMER MON COMPTE ?" in text
    assert "4 matchs" in text and "12 matchs" in text and "restent sur cet appareil" in text
    go = sheet.locator("#accDeleteGo")
    assert go.is_disabled()
    sheet.locator("#accDeleteWord").fill("supprim")
    assert go.is_disabled()
    sheet.locator("#accDeleteWord").fill("supprimer")
    assert go.is_enabled()
    go.click()
    page.wait_for_timeout(200)
    assert page.evaluate("window.__rpc").count("delete_my_account") == 1
    assert not sheet.evaluate("d => d.open")
    assert "Compte supprimé" in page.locator("#accMsg").inner_text()
    assert "Non connecté" in page.locator("#accountCard").inner_text()
    assert page.evaluate("localStorage.getItem('volleyLive.clubs.v1')") is None
    assert errors == []


def test_cancel_keeps_the_account(browser):
    page, errors = open_app(browser, signed_in=True)
    page.locator("#homeSettings").click()
    unfold_account(page)
    page.locator("[data-account-delete]").click()
    page.locator("#accDeleteWord").wait_for()
    page.locator("#accDeleteSheet [data-delete-close]").click()
    assert not page.locator("#accDeleteSheet").evaluate("d => d.open")
    assert "delete_my_account" not in page.evaluate("window.__rpc")
    assert page.locator("[data-account-email]").inner_text() == "camille@exemple.fr"
    assert errors == []


def test_the_last_admin_of_a_club_is_sent_to_the_club_page(browser):
    page, errors = open_app(browser, signed_in=True)
    page.evaluate("window.__preview = { blockingClubs: [{ id: 'club-1', name: 'US Horizon' }], erasedMatches: 0, keptMatches: 3 }")
    page.locator("#homeSettings").click()
    unfold_account(page)
    page.locator("[data-account-delete]").click()
    sheet = page.locator("#accDeleteSheet")
    sheet.locator(".acc-delete-warn").wait_for()
    assert "SUPPRESSION IMPOSSIBLE" in sheet.inner_text()
    assert "dernier admin de US Horizon" in sheet.inner_text()
    assert sheet.locator("#accDeleteGo").count() == 0
    assert sheet.locator("a[href='admin.html']").count() == 1
    assert errors == []


def test_delete_sheet_fits_the_iphone_13(browser):
    page, errors = open_app(browser, signed_in=True)
    page.locator("#homeSettings").click()
    unfold_account(page)
    page.locator("[data-account-delete]").click()
    page.locator("#accDeleteWord").wait_for()
    box = page.locator("#accDeleteSheet").bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 390 and box["y"] + box["height"] <= 844 + 1
    assert page.locator("#accDeleteGo").bounding_box()["y"] + 40 <= 844
    assert errors == []


def open_library_info(page):
    page.locator("#homeInsights").click()
    page.locator("#insightsMatchLibrary").click()
    page.wait_for_timeout(300)
    page.locator(".library-row").first.locator(".library-info").click()


def test_a_club_admin_deletes_a_match_from_the_server(browser):
    page, errors = open_app(browser, signed_in=True)
    open_library_info(page)
    box = page.locator("#matchInfoServer")
    assert box.is_visible()
    box.locator("[data-server-delete]").click()
    assert "SUPPRIMER CE MATCH DU SERVEUR ?" in box.inner_text()
    assert "La copie sur cet appareil reste" in box.inner_text()
    box.locator("[data-server-delete-cancel]").click()
    assert box.locator("[data-server-delete]").is_visible()
    box.locator("[data-server-delete]").click()
    box.locator("[data-server-delete-go]").click()
    page.wait_for_timeout(300)
    assert "delete_match" in page.evaluate("window.__rpc")
    assert page.locator("#matchInfoDialog").is_hidden()
    assert "supprimé du serveur" in page.locator("#matchLibraryStatus").inner_text()
    assert "Les Mouettes" not in page.locator("#matchLibraryList").inner_text()
    assert errors == []


def test_a_coach_does_not_see_delete_from_the_server(browser):
    page, errors = open_app(browser, signed_in=True)
    page.add_init_script("window.__data.club_members[1].role = 'COACH';")
    page.evaluate("localStorage.removeItem('volleyLive.clubs.v1')")
    page.reload()
    page.wait_for_timeout(300)
    open_library_info(page)
    assert page.locator("#matchInfoDialog").is_visible()
    assert page.locator("#matchInfoServer").is_hidden()
    assert errors == []


def test_home_links_the_privacy_page_in_both_languages(browser):
    page, errors = open_app(browser)
    page.locator("#homeSettings").click()  # the link sits at the top of Settings (passe 1.0, S04)
    link = page.locator("#homePrivacy")
    assert link.is_visible() and link.get_attribute("href") == "privacy.html"
    link.click()
    page.wait_for_load_state()
    assert "QUI EST RESPONSABLE" in page.locator("main").inner_text().upper()
    assert "Prénom" in page.locator("main").inner_text() or "prénom" in page.locator("main").inner_text()
    assert "[À COMPLÉTER]" in page.locator("main").inner_text()
    assert "CE QUE VOIT L’ÉDITEUR" in page.locator("main").inner_text().upper()  # SYS-SHARE-50
    page.locator("[data-lang=en]").click()
    assert "WHO IS RESPONSIBLE" in page.locator("main").inner_text().upper()
    assert "WHAT THE PUBLISHER SEES" in page.locator("main").inner_text().upper()
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    assert errors == []
