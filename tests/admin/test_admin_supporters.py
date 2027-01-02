"""UI-ADMIN-76: the tab « Directs des supporters » of « Matchs », against an in-memory stand-in for the functions of
supabase/migrations/055_supporter_live.sql."""
import pytest

from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

SUP = """
  var H = 3600 * 1000, T = Date.now();
  function ago(h) { return new Date(T - h * H).toISOString(); }
  function row(id, team, opp, h, user, state, result, shown, sets) {
    return { id: id, teamId: 't1', team: team, title: team + '_vs_' + opp + '_2027-01-02', startedAt: ago(h), endedAt: null,
      userId: user, email: user + '@exemple.fr', state: state, resultState: result, shown: shown, blocked: false,
      score: { setsA: 3, setsB: 1, sets: sets } };
  }
  var four = [{ a: 25, b: 20 }, { a: 25, b: 22 }, { a: 21, b: 25 }, { a: 25, b: 18 }];
  window.__sup = { accepted: false, blocked: [], broadcasts: [
    row('b1', 'U18 F', 'Nice', 1, 'camille', 'LIVE', 'NONE', true, [{ a: 25, b: 20 }, { a: 8, b: 12 }]),
    row('b2', 'Seniors F', 'Cannes', 72, 'paul', 'ENDED', 'PENDING', false, four),
    row('b3', 'Seniors F', '<img src=x onerror=window.__xss=1>', 200, 'leo', 'HIDDEN', 'NONE', false, four)
  ] };
  function find(id) { return window.__sup.broadcasts.filter(function (b) { return b.id === id; })[0]; }
  rpc.admin_publication = function () { return ok({ policy: 'AUTO', results: [], log: [
    { id: 1, at: ago(1), author: 'Camille', matchId: null, object: 'Directs des supporters', action: 'SUPPORTER_RULE', before: 'REFUSED', after: 'ACCEPTED' }] }); };
  rpc.club_directory_settings = function () { return ok({ listed: false, city: null }); };
  rpc.club_match_list = function () { return ok([]); };
  rpc.club_storage = function () { return ok({ used: 0, quota: 100 }); };
  rpc.club_supporter_broadcasts = function () { return ok(JSON.parse(JSON.stringify(window.__sup))); };
  rpc.set_supporter_lives = function (a) { window.__sup.accepted = a.p_accept; return ok(null); };
  rpc.moderate_supporter_broadcast = function (a) {
    var b = find(a.p_id);
    if (a.p_action === 'HIDE') b.state = 'HIDDEN';
    if (a.p_action === 'SHOW') return ko('TEAM_BUSY');
    if (a.p_action === 'PUBLISH') b.resultState = 'PUBLISHED';
    if (a.p_action === 'IGNORE') b.resultState = 'IGNORED';
    return ok(null);
  };
  rpc.block_supporter = function (a) {
    window.__sup.broadcasts.forEach(function (b) {
      if (b.userId !== a.p_user) return;
      b.blocked = a.p_blocked;
      if (a.p_blocked && b.state === 'LIVE') b.state = 'HIDDEN';
    });
    window.__sup.blocked = a.p_blocked ? [{ userId: a.p_user, email: a.p_user + '@exemple.fr', at: ago(0) }] : [];
    return ok(null);
  };
"""
FAKE = FAKE_ACCOUNT.replace("  window.VolleyAccount = {", SUP + "  window.VolleyAccount = {")


def open_tab(browser, fake=FAKE, lang="fr", width=1280):
    page = browser.new_page(viewport={"width": width, "height": 860})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/js/sync-account.js", lambda r: r.fulfill(content_type="text/javascript", body=fake))
    page.goto(ADMIN_URI + "?lang=" + lang)
    page.wait_for_selector(".ad-tile")
    page.evaluate("document.querySelector('nav a[data-page=club-matches]').click()")
    page.wait_for_selector("[data-pub-tab]")
    return page, errors


def rpc_calls(page, name):
    return page.evaluate("n => window.__rpcLog.filter(c => c[0] === n).map(c => c[1])", name)


def state_of(page, row):
    return page.locator(f"tr[data-sup={row}] .ad-ps").inner_text()


def test_the_club_accepts_the_lives_and_sees_who_shares_what(browser):
    page, errors = open_tab(browser)
    assert page.locator("nav a[data-page=club-matches] i").inner_text() == "1", "the result to validate is counted"
    tab = page.locator("[data-pub-tab=supporters]")
    assert tab.inner_text() == "Directs des supporters (1)"
    tab.click()
    assert page.locator("#adSupRule [aria-checked=true]").inner_text() == "REFUSÉS"
    page.locator("#adSupRule [data-value=true]").click()
    page.wait_for_function("document.querySelector('#adSupRule [aria-checked=true]').dataset.value === 'true'")
    assert rpc_calls(page, "set_supporter_lives") == [{"p_club": "c1", "p_accept": True}]
    assert "pas dans l’annuaire" in page.locator(".ad-suprule").inner_text()
    cells = page.locator("tr[data-sup=b1] td").all_inner_texts()
    assert cells[0] == "U18 F – Nice" and cells[2] == "25-20 · 8-12" and cells[3] == "camille@exemple.fr"
    assert [state_of(page, r) for r in ("b1", "b2", "b3")] == ["EN DIRECT", "RÉSULTAT À VALIDER", "MASQUÉ"]
    assert page.evaluate("window.__xss") is None, "the name of the opponent is a text, never code"
    assert errors == []
    page.close()


def test_hide_publish_and_a_refusal_of_the_server(browser):
    page, errors = open_tab(browser)
    page.locator("[data-pub-tab=supporters]").click()
    page.locator("tr[data-sup=b1] [data-sup-act=HIDE]").focus()
    page.keyboard.press("Enter")
    page.wait_for_function("document.querySelector('tr[data-sup=b1] .ad-ps').innerText === 'MASQUÉ'")
    page.locator("tr[data-sup=b2] [data-sup-act=PUBLISH]").click()
    page.wait_for_function("document.querySelector('tr[data-sup=b2] .ad-ps').innerText === 'RÉSULTAT PUBLIÉ'")
    assert page.locator("[data-pub-tab=supporters]").inner_text() == "Directs des supporters"
    assert rpc_calls(page, "moderate_supporter_broadcast") == [
        {"p_id": "b1", "p_action": "HIDE"}, {"p_id": "b2", "p_action": "PUBLISH"}]
    page.locator("tr[data-sup=b3] [data-sup-act=SHOW]").click()
    page.wait_for_function("document.getElementById('adminToast').innerText.includes('Un autre supporter')")
    assert state_of(page, "b3") == "MASQUÉ"
    assert errors == []
    page.close()


def test_an_account_is_blocked_after_a_confirmation_and_unblocked(browser):
    page, errors = open_tab(browser)
    page.locator("[data-pub-tab=supporters]").click()
    page.locator("tr[data-sup=b1] [data-sup-act=BLOCK]").click()
    assert "camille@exemple.fr" in page.locator("#adModal").inner_text()
    page.locator("#adFormNo").click()
    assert rpc_calls(page, "block_supporter") == []
    page.locator("tr[data-sup=b1] [data-sup-act=BLOCK]").click()
    page.locator("#adFormOk").click()
    page.locator("[data-sup-blocked=camille]").wait_for()
    assert state_of(page, "b1") == "COMPTE BLOQUÉ" and page.locator("tr[data-sup=b1] button").count() == 0
    page.locator("[data-sup-blocked=camille] button").click()
    page.wait_for_function("!document.querySelector('[data-sup-blocked]')")
    assert [c["p_blocked"] for c in rpc_calls(page, "block_supporter")] == [True, False]
    assert errors == []
    page.close()


def test_the_log_tells_the_rule_and_an_older_server_has_no_tab(browser):
    page, errors = open_tab(browser)
    page.locator("[data-pub-tab=log]").click()
    line = page.locator("tr.row").inner_text()
    assert "Règle des directs de supporters" in line and "Refusés → Acceptés" in line
    page.close()
    old = FAKE.replace("rpc.club_supporter_broadcasts = function () { return ok(JSON.parse(JSON.stringify(window.__sup))); };",
                       "rpc.club_supporter_broadcasts = function () { return ko('function not found'); };")
    page, more = open_tab(browser, old)
    assert page.locator("[data-pub-tab]").count() == 2 and page.locator("[data-pub-tab=supporters]").count() == 0
    assert errors + more == []
    page.close()


@pytest.mark.parametrize("lang", ["fr", "en", "de", "es", "it", "nl", "pl", "tr", "el"])
def test_the_tab_fits_an_iphone_in_every_language(browser, lang):
    page, errors = open_tab(browser, lang=lang, width=390)
    page.locator("[data-pub-tab=supporters]").click()
    page.locator("tr[data-sup=b1]").wait_for()
    assert page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0
    boxes = page.locator("[data-sup-act]").evaluate_all("bs => bs.map(b => b.getBoundingClientRect()).map(r => [r.left, r.right, r.height])")
    page.add_style_tag(content="* { font-family: Verdana, 'DejaVu Sans', sans-serif !important; }")
    assert page.evaluate("document.documentElement.scrollWidth - innerWidth") <= 0, "a wider font of the device fits too"
    assert len(boxes) == 7 and all(left >= 0 and right <= 390 and height >= 44 for left, right, height in boxes), boxes
    assert errors == []
    page.close()
