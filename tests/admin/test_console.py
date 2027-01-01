"""Administration console, slice C1 (docs/specs/UI-ADMIN.md, mock-up C with the overview of B): overview, lists with sort,
search and CSV, detail beside the list, directory and team levels, platform screens. The server is a stand-in; the server
rules are in supabase/tests/database/014_admin_console.test.sql."""
from pathlib import Path

from helpers import ROOT

UI_LANGUAGE = None
TEST_ROLE = None
ADMIN_URI = (ROOT / "admin.html").as_uri()

STUB = """
(function () {
  var club = { id: 'c1', name: 'AS Biot Volley' };
  var teams = [{ id: 't1', name: 'Biot U15' }, { id: 't2', name: 'Biot Seniors F' }, { id: 't3', name: 'Biot M13' }];
  var players = [
    { id: 'p1', name: 'Léa Martin', memberships: [{ team_id: 't1', position: 'setter', number: 1 }] },
    { id: 'p2', name: 'Inès Dubois', memberships: [{ team_id: 't1', position: 'oh', number: 4 }, { team_id: 't2', position: 'oh', number: 9 }] },
    { id: 'p3', name: 'Clara Laurent', memberships: [] }
  ];
  var follow = [
    { id: 't1', name: 'Biot U15', followable: true, public: true, followers: 58 },
    { id: 't2', name: 'Biot Seniors F', followable: true, public: false, followers: 37 },
    { id: 't3', name: 'Biot M13', followable: false, public: false, followers: 0 }
  ];
  var dir = { listed: false, city: null, personal: false };
  var platform = !!window.__platform;
  window.__rpcLog = [];
  function ok(data) { return Promise.resolve({ data: data, error: null }); }
  function ko(code) { return Promise.resolve({ data: null, error: { message: code } }); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  var rpc = {
    admin_me: function () { return ok({ platform: platform }); },
    admin_clubs: function () { return ok([club, { id: 'c2', name: 'Antibes Volley' }]); },
    admin_club: function (a) {
      if (a.p_club === 'c2') return ok({ club: { id: 'c2', name: 'Antibes Volley' }, teams: [], players: [] });
      return ok(copy({ club: club, teams: teams, players: players }));
    },
    team_follow_counts: function (a) { return a.p_club === 'c1' ? ok(copy(follow)) : ok([]); },
    subscription_sources: function () {
      return ok({ total: 95, sources: [{ source: 'qr', n: 41 }, { source: 'poster', n: 18 }, { source: 'insta', n: 9 },
        { source: 'invite', n: 14 }, { source: 'notify', n: 3 }, { source: 'directory', n: 7 }, { source: 'link', n: 3 }] });
    },
    club_directory_settings: function (a) { return a.p_club === 'c1' ? ok(copy(dir)) : ok({ listed: true, city: 'Antibes', personal: false }); },
    set_club_directory: function (a) {
      if (a.p_listed && !a.p_city) return ko('CITY_NEEDED');
      dir = { listed: a.p_listed, city: a.p_city, personal: false };
      return ok(null);
    },
    set_team_visibility: function (a) {
      follow.forEach(function (f) { if (f.id === a.p_team) { f.followable = a.p_level !== 'NONE'; f.public = a.p_level === 'PUBLIC'; } });
      return ok(null);
    },
    admin_account_deletion_preview: function (a) {
      return ok({ blockingClubs: a.p_user === 'u1' ? [{ id: 'c1', name: 'AS Biot Volley' }] : [], erasedMatches: 2, keptMatches: 1 });
    },
    admin_delete_account: function (a) { window.__deleted = a.p_user; return ok({}); },
    admin_accounts: function () {
      return ok([
        { id: 'u1', email: 'camille@exemple.fr', name: 'Camille', createdAt: '2026-12-10T10:00:00Z', lastSignIn: '2026-12-18T09:00:00Z', confirmedAt: '2026-12-10T10:05:00Z',
          canCreateClub: true, platform: false, roles: [{ clubId: 'c1', club: 'AS Biot Volley', role: 'ADMIN' }], subscriptions: 0, follows: 0, devices: 1 },
        { id: 'u2', email: 'fan@exemple.fr', name: 'fan', createdAt: '2026-12-12T10:00:00Z', lastSignIn: null, confirmedAt: null,
          canCreateClub: false, platform: false, roles: [], subscriptions: 1, follows: 2, devices: 0 },
        { id: 'u3', email: 'plateforme@exemple.fr', name: 'P', createdAt: '2026-12-01T10:00:00Z', lastSignIn: null, confirmedAt: '2026-12-01T10:00:00Z',
          canCreateClub: true, platform: true, roles: [], subscriptions: 0, follows: 0, devices: 0 }
      ].filter(function (x) { return x.id !== window.__deleted; }));
    },
    admin_subscriptions: function () {
      return ok([{ userId: 'u2', email: 'fan@exemple.fr', clubId: 'c1', club: 'AS Biot Volley', source: 'qr',
        createdAt: '2026-12-12T10:00:00Z', teams: ['Biot U15', 'Biot Seniors F'] }]);
    },
    admin_all_matches: function () {
      return ok([{ id: 'm1', clubId: 'c1', club: 'AS Biot Volley', team: 'Biot U15', title: 'Biot U15_vs_Nice', status: 'ENDED',
        createdAt: '2026-12-14T15:00:00Z', events: 412, owner: 'camille@exemple.fr', score: null,
        result: { setsA: 3, setsB: 1, sets: [{ a: 25, b: 21 }, { a: 22, b: 25 }, { a: 25, b: 18 }, { a: 25, b: 20 }] } }]);
    },
    admin_health: function () {
      if (window.__healthDown) return ko('FUNCTION_NOT_FOUND');
      return ok({ checkedAt: '2026-12-21T17:42:00Z', alerts: ['CLUB_QUOTA', 'LIVE_SILENT', 'SYNC_REJECTED'],
        db: { bytes: 138412032, limitBytes: 8589934592 },
        clubsNearQuota: [{ clubId: 'c1', club: 'AS Biot Volley', used: 172, quota: 200 }],
        stuckNotifications: [],
        silentLive: [{ matchId: 'm1', title: 'Biot U15_vs_Nice', club: 'AS Biot Volley', lastEventAt: '2026-12-21T13:05:00Z' }],
        rejections: { total: 3, lastDay: 1, byCode: [{ code: 'QUOTA_REACHED', n: 2 }, { code: 'CLIENT_SEQUENCE_GAP', n: 1 }],
          recent: [{ code: 'QUOTA_REACHED', matchId: null, title: null, club: 'AS Biot Volley', at: '2026-12-21T10:00:00Z' }] },
        activity: { events24h: 1284, notificationsSent7d: 46, live: 1 } });
    },
    admin_share_links: function () {
      return ok([{ id: 'l1', scope: 'MATCH', clubId: 'c1', club: 'AS Biot Volley', match: 'Biot U15_vs_Nice', author: 'camille@exemple.fr',
        createdAt: '2026-12-14T15:00:00Z', expiresAt: '2027-01-14T15:00:00Z', revokedAt: null, state: 'ACTIVE' }]);
    }
  };
  var matches = [
    { id: 'm1', title: 'Biot U15_vs_Nice', status: 'LIVE', created_at: '2026-12-18T15:00:00Z' },
    { id: 'm2', title: 'Biot Seniors F_vs_Cannes', status: 'ENDED', created_at: '2026-12-14T15:00:00Z' }
  ];
  function query() {
    var q = { select: function () { return q; }, eq: function () { return q; }, order: function () { return Promise.resolve({ data: copy(matches), error: null }); } };
    return q;
  }
  window.VolleyAccount = {
    configured: function () { return true; },
    ready: function () { return Promise.resolve(); },
    signedIn: function () { return true; },
    signOut: function () { return Promise.resolve(); },
    signIn: function () { return Promise.resolve({ ok: true }); },
    client: function () {
      return {
        rpc: function (name, args) { window.__rpcLog.push([name, args]); return rpc[name] ? rpc[name](args) : ko('NOT_FOUND'); },
        from: function () { return query(); }
      };
    }
  };
})();
"""


def open_console(browser, platform=False, scheme="dark", query=""):
    context = browser.new_context(viewport={"width": 1440, "height": 900}, color_scheme=scheme, accept_downloads=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda d: d.accept())
    if platform:
        page.add_init_script("window.__platform = true;")
    page.route("**/js/sync-account.js", lambda route: route.fulfill(content_type="text/javascript", body=STUB))
    page.goto(ADMIN_URI + query)
    page.wait_for_selector(".ad-tile")
    page.wait_for_timeout(200)
    return page, errors


def calls(page, name):
    return [c[1] for c in page.evaluate("window.__rpcLog") if c[0] == name]


def go(page, name):
    page.locator(f"nav a[data-page={name}]").click()
    page.wait_for_timeout(150)


def test_the_sign_out_leaves_nothing_of_the_club_in_the_page(browser):
    """UI-ADMIN-75: the page is loaded again, so that no late answer draws the console over the sign-in screen."""
    page, errors = open_console(browser)
    page.evaluate(
        """() => {
          window.__before = true;
          VolleyAccount.signOut = function () { sessionStorage.setItem('out', '1'); return Promise.resolve({ ok: true }); };
        }"""
    )
    page.unroute("**/js/sync-account.js")
    signed_out = STUB.replace("signedIn: function () { return true; }", "signedIn: function () { return !sessionStorage.getItem('out'); }")
    assert signed_out != STUB
    page.route("**/js/sync-account.js", lambda route: route.fulfill(content_type="text/javascript", body=signed_out))
    page.locator("#adOut").click()
    page.wait_for_selector("#adForm")
    assert page.evaluate("window.__before") is None
    assert page.locator(".ad-top").count() == 0
    assert errors == []
    page.context.close()


def test_the_console_opens_on_the_overview(browser):
    page, errors = open_console(browser)
    tiles = page.locator(".ad-tile").all_inner_texts()
    assert [t.split("\n")[0] for t in tiles] == ["3", "3", "95", "2", "1"], tiles
    assert page.locator("#adChannels").count() == 0  # « D’où viennent les abonnés » removed (2026-12-25)
    attention = page.locator("#adAttention").inner_text()
    assert "1 joueur sans équipe" in attention
    assert "Équipe « Biot M13 » : aucun joueur" in attention
    assert "1 équipe non suivable" in attention
    assert "Équipes publiques, mais le club n’est pas dans l’annuaire" in attention
    assert "Biot U15" in page.locator(".ad-box", has_text="Équipes les plus suivies").inner_text()
    live = page.locator(".ad-box", has=page.locator("h3", has_text="En direct")).inner_text()
    assert "Biot U15 – Nice" in live and "● DIRECT" in live
    # A point of attention opens its list; a tile too.
    page.locator(".ad-warn", has_text="joueur sans équipe").click()
    assert page.locator("nav a.on").inner_text().startswith("Joueurs")
    go(page, "overview")
    page.locator(".ad-tile", has_text="équipes").click()
    assert page.locator("nav a.on").inner_text().startswith("Équipes")
    assert errors == []


def test_the_tab_name_and_the_player_drawer_follow_the_language(browser):
    # SYS-I18N-19: written in French in admin.html, translated when the console starts.
    page, errors = open_console(browser)
    assert page.title() == "VollEYes · Administration"
    assert page.locator("#adDrawer").get_attribute("aria-label") == "Fiche joueur"
    page.context.close()
    page, errors = open_console(browser, query="?lang=de")
    assert page.title() == "VollEYes · Verwaltung"
    assert page.locator("#adDrawer").get_attribute("aria-label") == "Spielerprofil"
    assert errors == []
    page.context.close()


def test_teams_sort_select_and_change_the_level(browser):
    page, errors = open_console(browser)
    go(page, "team-list")
    names = lambda: [r.locator("td").first.inner_text() for r in page.locator("tr.row").all()]
    assert names() == ["Biot M13", "Biot Seniors F", "Biot U15"]
    page.locator("th[data-sort=followers]").click()
    assert names() == ["Biot M13", "Biot Seniors F", "Biot U15"]
    page.locator("th[data-sort=followers]").click()
    assert names() == ["Biot U15", "Biot Seniors F", "Biot M13"]
    assert page.locator("th[data-sort=followers]").get_attribute("aria-sort") == "descending"
    assert page.locator("#adDetail").count() == 0  # UI-ADMIN-61: the list alone by default
    page.locator("tr.row", has_text="Biot Seniors F").click()
    detail = page.locator("#adDetail")
    assert page.locator("tr.row").count() == 0  # the team opens full page
    assert "37 abonnés" in detail.inner_text()
    assert detail.locator('[data-ad-level="LINK"]').get_attribute("aria-checked") == "true"
    assert detail.locator(".ad-rost", has_text="Inès Dubois").locator(".ad-num.p-R4").inner_text() == "9"  # UI-ADMIN-54
    detail.locator('[data-ad-level="PUBLIC"]').click()
    page.wait_for_timeout(300)
    assert calls(page, "set_team_visibility")[-1] == {"p_team": "t2", "p_level": "PUBLIC"}
    assert page.locator('#adDetail [data-ad-level="PUBLIC"]').get_attribute("aria-checked") == "true"
    page.locator("#adTeamsBack").click()  # « ← Équipes » goes back to the list
    assert "PUBLIQUE" in page.locator("tr.row", has_text="Biot Seniors F").inner_text()
    page.locator("tr.row", has_text="Biot M13").click()
    page.locator("nav a[data-page=team-list]").click()  # so does the menu
    assert page.locator("tr.row").count() == 3
    # Search keeps the focus in the field.
    page.locator("#adQ").fill("u15")
    assert names() == ["Biot U15"]
    assert page.evaluate("document.activeElement.id") == "adQ"
    assert errors == []


def test_the_club_needs_a_city_to_be_listed(browser):
    page, errors = open_console(browser)
    go(page, "clubs")
    page.wait_for_timeout(200)
    assert [r.locator("td").first.inner_text() for r in page.locator("tr.row").all()] == ["Antibes Volley", "AS Biot Volley"]
    assert "Antibes" in page.locator("tr.row", has_text="Antibes Volley").inner_text()
    detail = page.locator("#adDetail")
    assert "AS Biot Volley" in detail.inner_text() and "95 abonnés" in detail.inner_text()
    detail.locator("#adListed").click()
    assert "ville" in page.locator(".ad-toast").inner_text()
    assert calls(page, "set_club_directory") == []
    # The city has its own line and « Modifier » (UI-ADMIN-53).
    detail.locator("#adCityEdit").click()
    page.fill("#adF_v", "Biot")
    page.click("#adFormOk")
    page.wait_for_function("window.__rpcLog.filter(c => c[0] === 'set_club_directory').length === 1")
    assert calls(page, "set_club_directory")[-1] == {"p_club": "c1", "p_listed": False, "p_city": "Biot"}
    page.wait_for_function("document.querySelector('#adDetail [data-id=city]').textContent.indexOf('Biot') >= 0")
    detail.locator("#adListed").click()
    page.wait_for_timeout(300)
    assert calls(page, "set_club_directory")[-1] == {"p_club": "c1", "p_listed": True, "p_city": "Biot"}
    assert page.locator("#adListed").get_attribute("aria-checked") == "true"
    assert "Visible, avec ses équipes publiques" in page.locator("#adDetail").inner_text()
    # Choosing another club makes it the active club.
    page.locator("tr.row", has_text="Antibes Volley").click()
    page.wait_for_timeout(300)
    assert page.locator(".ad-top .ad-clubname").inner_text() == "Antibes Volley"  # the active club, no selector
    assert "Antibes Volley" in page.locator("#adDetail h2").inner_text()
    assert errors == []


def test_players_list_full_width_and_the_sheet_opens_in_a_window(browser):
    page, errors = open_console(browser)
    go(page, "players")
    # No detail column: the list takes the whole width, no sheet until a player is chosen (UI-ADMIN-16).
    assert page.locator("#adDetail").count() == 0
    assert page.locator("#adDrawer.on").count() == 0
    page.locator("tr.row", has_text="Clara Laurent").click()
    assert page.locator("#adDrawer.on.pop h2").inner_text() == "Clara Laurent"
    assert page.locator("#adDrawer").get_attribute("aria-modal") == "true"
    assert page.locator("#adSheetBack").is_visible()
    assert page.locator("tr.row.sel").inner_text().startswith("–")  # no team: no number (UI-ADMIN-67)
    page.keyboard.press("ArrowDown")
    assert page.locator("#adDrawer.on.pop h2").inner_text() == "Inès Dubois"
    assert page.evaluate("document.activeElement.getAttribute('data-player')") == "p2"
    page.keyboard.press("Escape")
    assert page.locator("#adDrawer.on").count() == 0
    assert page.locator("#adSheetBack").count() == 0
    # A click on the dark backdrop closes it too.
    page.locator("tr.row", has_text="Léa Martin").click()
    page.mouse.click(10, 10)
    assert page.locator("#adDrawer.on").count() == 0
    # Sorting by the number of teams, most first.
    page.locator("th[data-sort=teams]").click()
    page.locator("th[data-sort=teams]").click()
    assert page.locator("tr.row").first.inner_text().startswith("4")  # the number of the first team of Inès Dubois
    assert errors == []


def test_players_are_listed_on_one_two_or_three_columns_by_the_width(browser):
    # UI-ADMIN-66: the list of the players fills the width, 1 to 3 players per line (a column is at least 270 px)
    page, errors = open_console(browser)
    go(page, "players")
    ys = lambda: [round(b["y"]) for b in page.evaluate("[...document.querySelectorAll('tr.row')].map(r => r.getBoundingClientRect().toJSON())")]
    assert len(set(ys())) == 1, "three players on one line on a wide screen"
    # UI-ADMIN-67: a card like the ones of Composition: number, name and position on one line, a rounded border
    first = page.locator("tr.row", has_text="Inès Dubois")
    assert abs(first.locator("b").bounding_box()["y"] - first.locator(".ad-pill").first.bounding_box()["y"]) < 12
    assert "#" not in first.inner_text(), "the position only, the number is in the round badge"
    assert first.evaluate("e => getComputedStyle(e).borderTopLeftRadius") == "12px"
    page.set_viewport_size({"width": 390, "height": 800})
    assert len(set(ys())) == 3, "one player per line on a phone"
    assert page.locator("th[data-sort=name]").is_visible() and page.locator("th[data-sort=teams]").is_visible()
    assert errors == []


def test_csv_holds_the_rows_shown_for_excel(browser):
    page, errors = open_console(browser)
    go(page, "team-list")
    page.locator("#adQ").fill("biot s")
    with page.expect_download() as info:
        page.locator("#adCsv").click()
    data = Path(info.value.path()).read_bytes().decode("utf-8")
    assert data.startswith("﻿")
    assert data.splitlines() == ["﻿Équipe;Niveau;Joueurs;Abonnés", "Biot Seniors F;PAR LIEN;1;37"]
    go(page, "players")
    with page.expect_download() as info:
        page.locator("#adCsv").click()
    lines = Path(info.value.path()).read_bytes().decode("utf-8").splitlines()
    assert lines[0] == "﻿Joueur;Biot U15;Biot Seniors F;Biot M13"
    assert "Inès Dubois;#4 R4;#9 R4;" in lines
    assert errors == []


def test_the_platform_sees_every_account_subscription_match_and_link(browser):
    page, errors = open_console(browser, platform=True)
    assert "PLATEFORME" in page.locator("nav").inner_text()
    go(page, "accounts")
    page.wait_for_selector("tr.row")
    rows = page.locator("tr.row")
    assert rows.count() == 3
    assert rows.first.inner_text().startswith("fan@exemple.fr"), "the newest account first"
    assert "Admin · AS Biot Volley" in page.locator("tr.row", has_text="camille").inner_text()
    page.locator("tr.row", has_text="camille").click()
    assert "Dernière connexion" in page.locator("#adDetail").inner_text()
    go(page, "subscriptions")
    page.wait_for_selector("tr.row")
    assert "QR au bord du terrain" in page.locator("tr.row").inner_text()
    assert "Biot U15, Biot Seniors F" in page.locator("tr.row").inner_text()
    go(page, "matches")
    page.wait_for_selector("tr.row")
    assert "3–1 (25-21, 22-25, 25-18, 25-20)" in page.locator("tr.row").inner_text()
    assert "Biot U15 – Nice" in page.locator("tr.row").inner_text()
    go(page, "links")
    page.wait_for_selector("tr.row")
    assert "Actif" in page.locator("tr.row").inner_text()
    assert errors == []


def test_health_shows_each_check_with_its_threshold_and_opens_what_to_look_at(browser):
    # UI-ADMIN-18 (variant B, migration 017): one row per check; a row to look at shows its detail under it.
    page, errors = open_console(browser, platform=True)
    assert page.locator("nav a[data-page=health] .ad-hdot").count() == 1, "the menu shows that something is to look at"
    go(page, "health")
    page.wait_for_selector("tr[data-check]")
    assert page.locator("tr[data-check]").count() == 5
    def row(check):
        return page.locator(f"tr[data-check={check}]").inner_text()
    assert "132 Mo / 8,0 Go (2 %)" in row("DB_SIZE") and "OK" in row("DB_SIZE")
    assert "À REGARDER" in row("CLUB_QUOTA") and "≥ 80 % du quota" in row("CLUB_QUOTA")
    assert "OK" in row("NOTIFICATION_STUCK")
    assert "1 en 24 h · 3 en 7 jours" in row("SYNC_REJECTED")
    details = page.locator("tr.ad-hdet")
    assert details.count() == 3, "only the rows to look at open their detail"
    text = page.locator(".ad-health").inner_text()
    assert "AS Biot Volley : 172 / 200 matchs (86 %)" in text
    assert "2 × QUOTA_REACHED · 1 × CLIENT_SEQUENCE_GAP" in text
    assert "match non créé" in text
    assert "3 points à regarder" in page.locator("main").inner_text()
    assert "Points reçus (24 h) : 1284" in page.locator(".ad-hfoot").inner_text()
    # The silent live match opens in the list of the matches.
    page.locator("tr.ad-hdet button[data-go=matches]").click()
    page.wait_for_selector("tr.row")
    assert page.locator("nav a.on").get_attribute("data-page") == "matches"
    assert errors == []


def test_health_says_when_the_report_is_unavailable(browser):
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    page.add_init_script("window.__platform = true; window.__healthDown = true;")
    page.route("**/js/sync-account.js", lambda route: route.fulfill(content_type="text/javascript", body=STUB))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    assert page.locator("nav a[data-page=health] .ad-hdot").count() == 0
    go(page, "health")
    assert "Rapport indisponible" in page.locator("main").inner_text()
    assert page.locator("tr[data-check]").count() == 0, "never a table of OK without a report"


def test_a_club_admin_has_no_platform_screens(browser):
    page, errors = open_console(browser, platform=False)
    assert "PLATEFORME" not in page.locator("nav").inner_text()
    assert page.locator("nav a[data-page=accounts]").count() == 0
    assert page.locator("nav a[data-page=health]").count() == 0
    assert calls(page, "admin_accounts") == []
    assert calls(page, "admin_health") == []
    assert errors == []


def test_the_light_theme_follows_the_system(browser):
    page, errors = open_console(browser, scheme="light")
    assert page.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(243, 246, 251)"
    dark, _ = open_console(browser, scheme="dark")
    assert dark.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(6, 20, 43)"
    assert errors == []


def test_the_accounts_show_whether_the_address_is_confirmed_and_filter_on_it(browser):
    page, errors = open_console(browser, platform=True)
    go(page, "accounts")
    page.wait_for_selector("tr.row")
    waiting = page.locator("tr.row", has_text="fan@exemple.fr")
    assert waiting.locator(".ad-ps.w").inner_text() == "E-mail à valider"
    assert page.locator("tr.row", has_text="camille@exemple.fr").locator(".ad-ps.o").first.inner_text() == "Validé"
    assert "Particulier" in waiting.inner_text(), "the role is always filled"
    assert "Administrateur général" in page.locator("tr.row", has_text="plateforme@exemple.fr").inner_text()
    page.click("[data-account=WAIT]")
    assert page.locator("tr.row").count() == 1 and "fan@exemple.fr" in page.locator("tr.row").inner_text()
    page.click("[data-account=OK]")
    assert page.locator("tr.row").count() == 2
    assert errors == []


def test_an_account_is_deleted_after_the_word_and_never_the_only_administrator_of_a_club(browser):
    page, errors = open_console(browser, platform=True)
    go(page, "accounts")
    page.locator("tr.row", has_text="camille@exemple.fr").click()
    page.click("#adDelAccount")
    page.wait_for_function("document.getElementById('adAccountErr').textContent.indexOf('AS Biot Volley') >= 0")
    assert page.locator("#adModal").count() == 0
    page.locator("tr.row", has_text="plateforme@exemple.fr").click()
    assert page.locator("#adDelAccount").count() == 0, "a platform administrator is not deleted here"
    page.locator("tr.row", has_text="fan@exemple.fr").click()
    page.click("#adDelAccount")
    page.wait_for_selector("#adModal")
    text = page.locator("#adModal").inner_text()
    assert "fan@exemple.fr" in text and "2 matchs" in text and "1 match saisi" in text
    page.click("#adFormOk")
    assert "SUPPRIMER" in page.locator("#adFormErr").inner_text() and calls(page, "admin_delete_account") == []
    page.fill("#adF_word", "supprimer")
    page.click("#adFormOk")
    page.wait_for_function("!document.querySelector('#adModal') && document.querySelectorAll('tr.row').length === 2")
    assert calls(page, "admin_delete_account") == [{"p_user": "u2"}]
    assert "fan@exemple.fr" not in page.locator("table").inner_text()
    assert errors == []
