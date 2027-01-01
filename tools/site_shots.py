"""Screenshots of the app shown on the public site (site/img/<lang>/), taken from the test fixtures in the 9 languages.

    python tools/site_shots.py OUT [--only 01_home,29_admin_console] [--lang fr,en]

Writes OUT/<lang>/<name>.jpg at the size the site uses (iPhone 13 at 2x: 780 wide). Compare them with site/img before
copying them there (skill before-after). tools/site_shots_screens.py holds the wizard, the capture, the supporters,
the team wall and the Coach View; the thumbnails of the Coach home come from tools/coach_home_snapshots.py."""
from __future__ import annotations

import argparse
import base64
import io
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "tests"), str(ROOT / "tests" / "support"), str(ROOT / ".claude" / "skills" / "before-after")]

from PIL import Image  # noqa: E402

IPHONE = {"width": 390, "height": 844}
# The locale of the browser for each language of the app (dates, numbers, the language of the device).
LOCALES = {"fr": "fr-FR", "en": "en-GB", "de": "de-DE", "it": "it-IT", "es": "es-ES", "pl": "pl-PL", "el": "el-GR",
           "tr": "tr-TR", "nl": "nl-NL"}
DEMO = ROOT / "statistics" / "data" / "match_demo_v4.json"


class Scaled:
    """browser.new_page at the device scale of the site pictures and in the language of the page."""

    def __init__(self, browser, lang):
        self.browser, self.lang = browser, lang

    def new_page(self, *args, **kwargs):
        kwargs.setdefault("locale", LOCALES.get(self.lang, "en-GB"))
        kwargs.setdefault("device_scale_factor", kwargs.pop("_dpr", 2))
        return self.browser.new_page(*args, **kwargs)

    def __getattr__(self, name):
        return getattr(self.browser, name)


def save(png: bytes, path: Path, size=None):
    im = Image.open(io.BytesIO(png)).convert("RGB")
    if size and im.size != size:
        w, h = size
        r = max(w / im.width, h / im.height)
        im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
        im = im.crop((0, 0, w, h))
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, quality=86, optimize=True)
    print(path.relative_to(path.parents[1]), im.size)


def demo(status="COMPLETED"):
    d = json.loads(DEMO.read_text(encoding="utf-8"))
    d["match"]["lifecycleStatus"] = status
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--only", default="")
    ap.add_argument("--lang", default="fr,en")
    args = ap.parse_args()
    out, only = Path(args.out), set(filter(None, args.only.split(",")))

    import account_support
    import conftest
    import library_support as lib
    import site_shots_screens
    import spectator_support as spec
    import video_support as vid
    from clubs_support import CONFIG, SERVER as CLUBS_SERVER
    from playwright.sync_api import sync_playwright

    def want(name):
        return not only or name in only

    with sync_playwright() as p:
        raw = p.chromium.launch()
        for lang in args.lang.split(","):
            o = out / lang

            def browser(role="admin", dpr=2):
                b = conftest.LanguageBrowser(Scaled(raw, lang), lang, role)
                if dpr != 2:
                    np = b.new_page
                    b.new_page = lambda *a, **k: np(*a, _dpr=dpr, **k)
                return b

            if want("01_home"):
                page = browser().new_page(viewport=IPHONE)
                page.goto(conftest.BLANK_URI.replace("tests/support/blank.html", "index.html"))
                page.wait_for_timeout(1200)
                save(page.screenshot(animations="disabled"), o / "01_home.jpg", (780, 1688))
                page.close()

            if want("12_library_phone") or want("11_share_created"):
                page, _ = lib.open_library(browser(), extra=lib.SHARE)
                page.set_viewport_size({"width": 390, "height": 720})
                page.wait_for_timeout(400)
                if want("12_library_phone"):
                    page.locator('[data-library-row][data-id="server_srv-1"]').click()
                    page.wait_for_timeout(300)
                    save(page.screenshot(animations="disabled"), o / "12_library_phone.jpg", (780, 1440))
                if want("11_share_created"):
                    page.locator('[data-library-row][data-id="server_srv-1"]').click()
                    page.locator("#libraryShare").click()
                    page.locator("[data-share-create]").click()
                    page.wait_for_timeout(600)
                    page.evaluate("""() => { const a = document.querySelector('[data-share-link]');
                      a.textContent = 'https://exemple.github.io/VollEYes/spectator.html#share=3f9a5c71e2d84b06a1c7…&p=abcdefghij&k=sb_publishable_…'; }""")
                    box = page.locator("#matchShareDialog .modal-card, #matchShareDialog > *").first
                    save(box.screenshot(animations="disabled"), o / "11_share_created.jpg")
                page.close()

            if want("15_library_pad"):
                b = browser(dpr=1)
                page, _ = lib.open_library(b, extra=lib.SHARE)
                page.set_viewport_size({"width": 1000, "height": 720})
                page.wait_for_timeout(400)
                page.locator('[data-library-row][data-id="server_srv-1"]').click()
                page.wait_for_timeout(300)
                save(page.screenshot(animations="disabled"), o / "15_library_pad.jpg", (1000, 720))
                page.close()

            if want("24b_live_matches_phone"):
                page, _ = lib.open_app(browser(), signed_in=True)
                page.evaluate("window.VolleyMatchHub.openLibrary('library', 'home')")
                page.wait_for_timeout(700)
                save(page.screenshot(animations="disabled"), o / "24b_live_matches_phone.jpg", (780, 1688))
                page.close()

            if want("20b_club_list_phone"):
                page = browser(role=None).new_page(viewport=IPHONE)
                page.add_init_script(CLUBS_SERVER)
                page.add_init_script("if (!window.__rows || !window.__rows.length) window.__rows = %s;" % json.dumps(spec.live_rows(2)))
                # Signed in: the card « Mes clubs » and the live matches are for the account that follows (UI-SPECTATOR-33).
                page.add_init_script("window.__session = { user: { id: 'u1', email: 'demo@example.org' } };")
                page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
                page.goto(spec.SPECTATOR_URI + "#clubs")
                page.wait_for_timeout(1000)
                save(page.screenshot(clip={"x": 0, "y": 0, "width": 390, "height": 250}, animations="disabled"),
                     o / "20b_club_list_phone.jpg", (780, 500))
                page.close()

            if want("25_spectator_scores") or want("how-3"):
                page, _ = spec.open_spectator(browser(role=None), demo(), IPHONE)
                page.wait_for_timeout(800)
                page.locator(".spectator-nav [data-tab=live-score]").click()
                page.wait_for_timeout(500)
                png = page.screenshot(animations="disabled")
                if want("25_spectator_scores"):
                    save(png, o / "25_spectator_scores.jpg", (780, 1688))
                if want("how-3"):
                    save(png, o / "how-3.jpg", (252, 510))
                page.close()

            if want("19_spectator_link"):
                b = browser(role=None, dpr=1)
                page, _ = spec.open_spectator(b, demo("IN_PROGRESS"), {"width": 1000, "height": 760})
                tabs = page.locator(".spectator-nav button")
                for i in range(tabs.count()):
                    if tabs.nth(i).is_visible() and "timeline" in (tabs.nth(i).inner_text().lower() + (tabs.nth(i).get_attribute("data-tab") or "")):
                        tabs.nth(i).click()
                        break
                page.wait_for_timeout(600)
                save(page.screenshot(animations="disabled"), o / "19_spectator_link.jpg", (1000, 760))
                page.close()

            site_shots_screens.take(want, browser, o, save)

            if want("26_spectator_video"):
                page = browser(role=None).new_page(viewport=IPHONE)
                still = ROOT / "tools" / "site" / "video_still.jpg"  # shown in place of the Twitch player
                vid.serve(page, [])
                b64 = base64.b64encode(still.read_bytes()).decode()
                page.route("https://player.twitch.tv/**", lambda rt: rt.fulfill(
                    content_type="text/html",
                    body="<html><body style='margin:0;background:#0b1730 url(data:image/jpeg;base64,%s) center/cover'></body></html>" % b64))
                page.goto(vid.HOST + "spectator.html")
                page.evaluate("localStorage.clear(); sessionStorage.clear()")
                page.evaluate("d => localStorage.setItem('volleySpectator.archive.v1', JSON.stringify(d))",
                              vid.with_video(demo("IN_PROGRESS"), "volleyesclub"))
                page.evaluate("localStorage.setItem('volleySpectator.video.consent', '1')")
                page.reload()
                page.wait_for_timeout(1500)
                save(page.screenshot(animations="disabled"), o / "26_spectator_video.jpg", (780, 1688))
                page.close()

            # Pictures of the user guides only (tools/guide_pdf.py): the home of each profile, the given role, the
            # account card, the type of account at the sign-up, the entry modes of an individual.
            for role, name in (("spectator", "guide_home_visitor"), ("person", "guide_home_individual"), ("admin", "guide_home_admin")):
                if want(name):
                    page = browser(role=None).new_page(viewport=IPHONE)
                    page.add_init_script(account_support.STUB)
                    if role != "spectator":  # an individual and an administrator are signed in: no sign-in buttons
                        page.add_init_script("window.__session = { user: { id: 'u1', email: 'demo@example.org' } };")
                    page.goto(conftest.BLANK_URI.replace("tests/support/blank.html", "index.html"))
                    page.evaluate("localStorage.clear(); sessionStorage.clear()")
                    page.evaluate("localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({url: 'https://x.supabase.co', key: 'sb_publishable_test'}))")
                    page.reload()
                    page.evaluate(f"VolleyRole.set('{role}')")
                    page.wait_for_timeout(900)
                    save(page.screenshot(animations="disabled"), o / f"{name}.jpg", (780, 1688))
                    if role == "person" and want("guide_settings_role"):
                        page.locator("#homeSettings").click()
                        page.wait_for_timeout(500)
                        save(page.locator(".su-role").screenshot(animations="disabled"), o / "guide_settings_role.jpg")
                    if role == "spectator" and want("guide_settings_account"):
                        page.locator("#homeSettings").click()
                        page.wait_for_timeout(400)
                        page.locator("[data-account-fold]").click()
                        page.wait_for_timeout(300)
                        save(page.locator("#accountCard").screenshot(animations="disabled"), o / "guide_settings_account.jpg")
                    if role == "person" and want("guide_entry_modes"):
                        page.goto(conftest.BLANK_URI.replace("tests/support/blank.html", "index.html"))
                        page.evaluate("VolleyRole.set('person')")
                        page.click("#homeSetupCapture")
                        page.click("#setupMatchCapture")
                        page.click("#homeNew")
                        page.wait_for_timeout(600)
                        save(page.screenshot(animations="disabled"), o / "guide_entry_modes.jpg", (780, 1688))
                    page.close()
            if want("guide_signup_types"):
                page = browser(role=None).new_page(viewport=IPHONE)
                page.add_init_script("localStorage.setItem('volleyLive.syncConfig.v1', %s);" % json.dumps(CONFIG))
                page.route("**/vendor/supabase/supabase.js", lambda r: r.fulfill(content_type="text/javascript", body=(
                    "window.supabase = { createClient: function () { return { rpc: function () { return Promise.resolve({ data: [] }); },"
                    " auth: { getSession: function () { return Promise.resolve({ data: { session: null } }); },"
                    " onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; } } }; } };")))
                page.goto((ROOT / "connexion.html").as_uri() + ("" if lang == "fr" else "?lang=" + lang))
                page.wait_for_timeout(500)
                page.click("#tabUp")
                page.check("#kSolo")
                page.wait_for_timeout(400)
                save(page.screenshot(animations="disabled"), o / "guide_signup_types.jpg", (780, 1688))
                page.close()

            if any(want(n) for n in ("29_admin_console", "30_console_members", "31_console_invite")):
                import admin_support
                from shots import CONSOLE_STUBS

                body = admin_support.FAKE_ACCOUNT.replace("  window.VolleyAccount = {", CONSOLE_STUBS + "  window.VolleyAccount = {")
                go = "pg => { const a = document.querySelector('nav a[data-page=' + pg + ']'); if (a) a.click(); return !!a; }"
                for name, vp, pg in (("29_admin_console", {"width": 1000, "height": 625}, "overview"),
                                     ("30_console_members", {"width": 1440, "height": 900}, "members"),
                                     ("31_console_invite", {"width": 1440, "height": 900}, "members")):
                    if not want(name):
                        continue
                    page = browser(role=None, dpr=1).new_page(viewport=vp, color_scheme="dark")
                    page.route("**/js/sync-account.js", lambda rt: rt.fulfill(content_type="text/javascript", body=body))
                    page.goto(admin_support.ADMIN_URI)
                    page.wait_for_selector(".ad-tile")
                    page.evaluate(go, pg)
                    page.mouse.move(1, 1)
                    page.wait_for_timeout(600)
                    if name == "31_console_invite":
                        page.evaluate("() => document.getElementById('adInvite').click()")
                        page.wait_for_timeout(500)
                        dlg = page.locator("dialog[open] > *, [role=dialog]").first
                        save(dlg.screenshot(animations="disabled"), o / f"{name}.jpg")
                    else:
                        save(page.screenshot(animations="disabled"), o / f"{name}.jpg", (vp["width"], vp["height"]))
                    page.close()
        raw.close()


if __name__ == "__main__":
    main()
