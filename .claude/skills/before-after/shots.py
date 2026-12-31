"""Screenshots of the screens of the VollEYes checkout at ROOT into OUT (skill before-after, SYS-FACTORY-14).

    python shots.py ROOT OUT [--theme night] [--only home,coach,capture,spectator,console] [--lang de]

ROOT is a checkout (the branch, or a worktree of main); its own tests/support helpers open the screens, so both sides
use the same fixtures. Devices: iPhone 13 (390 x 844), iPad landscape (1180 x 820), iPad portrait (820 x 1180),
computer (1440 x 900); the Coach View on iPad only (it is not optimised for the iPhone). « console » is the club console
(admin.html): every page of the menu, the sheet of a match and the invitation window, on the same in-memory data
(CONSOLE_STUBS below), so a change of the console needs no hand-written capture script. --lang shows the app in that
language (stored before each page runs); without it, the French of the fixtures."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

DEVICES = {
    "iphone": {"width": 390, "height": 844},
    "ipad": {"width": 1180, "height": 820},
    "ipadp": {"width": 820, "height": 1180},
    "pc": {"width": 1440, "height": 900},
}
COACH_DEVICES = ("ipad", "ipadp")
COACH_VIEWS = ["overview", "live-court", "rotations", "roster", "ranking", "matrix", "set-summary", "insights"]
CONSOLE_PAGES = ["overview", "clubs", "members", "team-list", "players", "teams", "club-matches", "calendar"]
# In-memory data of the console captures: staff in three roles with a pending invitation, two followers, five matches
# of which four finished with their public state, the rule « après mon accord ». Functions a side does not call are harmless.
CONSOLE_STUBS = """
  var D = 24 * 3600 * 1000, now = Date.parse('2026-12-27T12:00:00Z');
  function at(ms) { return new Date(ms).toISOString(); }
  rpc.admin_club_members = function () { return ok({ owner_id: 'u1', transfer: null, members: [
    { user_id: 'u1', email: 'marie@exemple.fr', role: 'ADMIN', first_name: 'Marie', last_name: 'Durand', since: at(now - 9 * D), me: true, owner: true, teams: [] },
    { user_id: 'u2', email: 'paul@exemple.fr', role: 'COACH', first_name: 'Paul', last_name: 'Martin', since: at(now - 5 * D), me: false, teams: ['t1'] },
    { user_id: 'u3', email: 'zoe@exemple.fr', role: 'SCORER', first_name: 'Zoé', last_name: 'Roux', since: at(now - 2 * D), me: false, teams: [] }],
    invitations: [{ id: 'i1', role: 'COACH', first_name: 'Léo', last_name: 'Petit', email: 'leo@exemple.fr', teams: ['t2'],
                    created_at: at(now - D), expires_at: at(now + 6 * D) }] }); };
  rpc.admin_club_followers = function () { return ok([
    { user_id: 'f1', name: 'Sam', email: 'sam@exemple.fr', since: at(now - 3 * D), all_teams: true, teams: [] },
    { user_id: 'f2', name: null, email: 'lea@exemple.fr', since: at(now - D), all_teams: false, teams: ['U18 F'] }]); };
  var pubR = [
    { matchId: 'm1', team: 'Seniors F', endedAt: at(now - 2 * D), opponent: 'Les Mouettes', setsA: 3, setsB: 0, sets: [], mvp: { type: 'PLAYER', number: 9, name: 'Lina' }, state: 'PUBLISHED', mvpHidden: false, public: true },
    { matchId: 'm2', team: 'U18 F', endedAt: at(now - 3 * D), opponent: 'Les Goélands', setsA: 1, setsB: 3, sets: [], mvp: { type: 'TEAM' }, state: 'PENDING', mvpHidden: false, public: true },
    { matchId: 'm3', team: 'Seniors F', endedAt: at(now - 9 * D), opponent: 'Les Albatros', setsA: 3, setsB: 2, sets: [], mvp: { type: 'NONE' }, state: 'HIDDEN', mvpHidden: false, public: true }];
  rpc.admin_publication = function () { return ok({ policy: 'APPROVAL', results: pubR, log: [] }); };
  rpc.club_match_list = function () { return ok(pubR.map(function (r) {
    return { id: r.matchId, title: r.team + ' – ' + r.opponent, status: 'ENDED', created_at: r.endedAt, team: r.team,
             result: { setsA: r.setsA, setsB: r.setsB, sets: [{ a: 25, b: 20 }] } }; }).concat([
    { id: 'm5', title: 'U18 F – En cours', status: 'LIVE', created_at: at(now), team: 'U18 F', result: null }])); };
  rpc.club_storage = function () { return ok({ used: 4, quota: 100 }); };
"""
APP_SCREENS = [("#homeSettings", "settings"), ("#homeTeams", "teams"), ("#homeInsights", "insights")]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("out")
    ap.add_argument("--theme", default="night")
    ap.add_argument("--only", default="home,coach,capture,spectator")
    ap.add_argument("--lang", default=None)
    args = ap.parse_args()
    root, out = Path(args.root).resolve(), Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    only = set(args.only.split(","))
    sys.path.insert(0, str(root / "tests" / "support"))
    import capture_support
    import helpers
    import spectator_support
    from playwright.sync_api import sync_playwright

    assert Path(helpers.ROOT).resolve() == root, f"helpers of {helpers.ROOT}, not of {root}"
    theme = f"window.VolleyTheme && VolleyTheme.set('{args.theme}')"

    def shot(page, name):
        page.wait_for_timeout(700)
        page.screenshot(path=str(out / f"{name}.png"), full_page=True, animations="disabled")

    with sync_playwright() as p:
        browser = p.chromium.launch()
        if args.lang:  # every page of the run, the fixtures' own pages included, starts in that language
            new_page = browser.new_page
            init = "localStorage.setItem('volleyLive.language.v1', JSON.stringify(%r))" % args.lang

            def lang_page(*a, **kw):
                page = new_page(*a, **kw)
                page.add_init_script(init)
                return page

            browser.new_page = lang_page
        for dev, vp in DEVICES.items():
            pre = f"{args.theme}-{dev}"
            if "home" in only:
                page = browser.new_page(locale="fr-FR", viewport=vp)
                page.goto(helpers.APP_URI)
                page.evaluate("() => { localStorage.clear(); localStorage.setItem('volleyLive.role.v1', JSON.stringify('admin')); }")
                page.reload()
                page.evaluate(theme)
                shot(page, pre + "-home")
                for sel, name in APP_SCREENS:
                    if page.locator(sel).count() and page.locator(sel).is_visible():
                        page.locator(sel).click()
                        shot(page, f"{pre}-{name}")
                        if name == "insights" and page.locator("#insightsMatchLibrary").count():
                            page.locator("#insightsMatchLibrary").click()
                            shot(page, pre + "-library")
                        page.goto(helpers.APP_URI)
                        page.evaluate(theme)
                page.close()
            if "coach" in only and dev in COACH_DEVICES:
                for view in COACH_VIEWS:
                    page, _ = helpers.open_reference(browser, vp)
                    page.evaluate(theme)
                    page.evaluate("v => window.VolleyCoach.open(v)", view)
                    shot(page, f"{pre}-coach-{view}")
                    page.close()
            if "capture" in only and dev != "pc":
                for mode in ("FOCUS", "FLOW"):
                    page, _ = capture_support.open_runtime(browser, mode, vp)
                    page.evaluate(theme)
                    shot(page, f"{pre}-capture-{mode}")
                    page.close()
            if "console" in only:  # the console follows the light or dark setting of the device, not the app theme
                import admin_support

                body = admin_support.FAKE_ACCOUNT.replace("  window.VolleyAccount = {", CONSOLE_STUBS + "  window.VolleyAccount = {")
                go = "pg => { const a = document.querySelector('nav a[data-page=' + pg + ']'); if (a) a.click(); return !!a; }"
                for scheme in ("light", "dark"):
                    cpre = f"{scheme}-{dev}-console"
                    page = browser.new_page(locale="fr-FR", viewport=vp, color_scheme=scheme)
                    page.route("**/js/sync-account.js", lambda rt: rt.fulfill(content_type="text/javascript", body=body))
                    page.goto(admin_support.ADMIN_URI + (f"?lang={args.lang}" if args.lang else ""))
                    page.wait_for_selector(".ad-tile")
                    for pg in CONSOLE_PAGES:
                        if page.evaluate(go, pg):
                            page.mouse.move(1, 1)
                            shot(page, f"{cpre}-{pg}")
                            if pg == "club-matches" and page.locator("tr.row[data-match]").count():
                                page.evaluate("() => document.querySelector('tr.row[data-match]').click()")
                                shot(page, f"{cpre}-match-sheet")
                            if pg == "members" and page.locator("#adInvite").count():
                                page.evaluate("() => document.getElementById('adInvite').click()")
                                shot(page, f"{cpre}-invite")
                                page.keyboard.press("Escape")
                    page.close()
            if "spectator" in only:
                page, _ = spectator_support.open_spectator(browser, spectator_support.evolution_fixture(), vp)
                page.evaluate(theme)
                shot(page, pre + "-spectator")
                tabs = page.locator(".spectator-nav button")
                for i in range(tabs.count()):
                    if tabs.nth(i).is_visible():
                        tabs.nth(i).click()
                        shot(page, f"{pre}-spectator-tab{i}")
                page.close()
        browser.close()
    print(len(list(out.glob("*.png"))), "captures dans", out)


if __name__ == "__main__":
    main()
