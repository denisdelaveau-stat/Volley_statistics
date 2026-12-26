"""UI-ADMIN-20 to -23: the logo of the club, the photo of a team and of a player for the MVP card, set in the console
(variant A of 2026-12-22), against an in-memory stand-in for the server functions and the storage bucket."""
import io

from PIL import Image
from admin_support import ADMIN_URI, FAKE_ACCOUNT

UI_LANGUAGE = None
TEST_ROLE = None

# The fake of test_admin, with the media: admin_set_media on the same objects and a storage bucket in memory.
MEDIA = """
  club.logo_path = null;
  teams.forEach(function (t) { t.photo_path = null; t.photo_consent_at = null; });
  players.forEach(function (p) { p.photo_path = null; p.photo_consent_at = null; });
  window.__files = {};
  window.__removed = [];
  rpc.admin_set_media = function (a) {
    var list = a.p_kind === 'CLUB' ? [club] : a.p_kind === 'TEAM' ? teams : players;
    var o = list.filter(function (x) { return x.id === a.p_id; })[0];
    if (!o) return ko('NOT_FOUND');
    if (a.p_path && a.p_kind !== 'CLUB' && !a.p_consent) return ko('CONSENT_NEEDED');
    var key = a.p_kind === 'CLUB' ? 'logo_path' : 'photo_path';
    var old = o[key];
    o[key] = a.p_path;
    if (a.p_kind !== 'CLUB') o.photo_consent_at = a.p_path ? '2026-12-22T10:00:00Z' : null;
    return ok(old);
  };
  var PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  var storage = { from: function (bucket) { return {
    upload: function (path, blob, opts) { window.__files[path] = { bucket: bucket, type: opts.contentType, size: blob.size }; return Promise.resolve({ data: { path: path }, error: null }); },
    createSignedUrl: function (path) { return Promise.resolve({ data: { signedUrl: PIXEL }, error: null }); },
    remove: function (paths) { window.__removed = window.__removed.concat(paths); return Promise.resolve({ data: [], error: null }); }
  }; } };
"""
FAKE = FAKE_ACCOUNT.replace("  window.VolleyAccount = {", MEDIA + "  window.VolleyAccount = {").replace(
    "client: function () { return { rpc:", "client: function () { return { storage: storage, rpc:"
)


def png(width, height):
    out = io.BytesIO()
    Image.new("RGBA", (width, height), (31, 79, 209, 255)).save(out, "PNG")
    return {"name": "photo.png", "mimeType": "image/png", "buffer": out.getvalue()}


def open_console(browser):
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda d: d.accept())
    page.route("**/js/sync-account.js", lambda route: route.fulfill(content_type="text/javascript", body=FAKE))
    page.goto(ADMIN_URI)
    page.wait_for_selector(".ad-tile")
    return page, errors


def test_the_club_logo_is_set_in_the_club_detail_without_consent(browser):
    page, errors = open_console(browser)
    page.locator("nav a[data-page=clubs]").click()
    box = page.locator(".ad-media[data-media-kind=CLUB]")
    assert "Aucun logo" in box.inner_text() and "200 px au minimum" in box.inner_text()
    assert box.locator("[data-media-agree]").count() == 0  # a logo needs no consent
    box.locator("input[type=file]").set_input_files(png(400, 400))
    page.wait_for_selector(".ad-media[data-media-kind=CLUB] [data-media-del]")
    files = page.evaluate("window.__files")
    (path, f), = files.items()
    assert path.startswith("c1/logo-c1-") and path.endswith(".png") and f["bucket"] == "club-media"
    box = page.locator(".ad-media[data-media-kind=CLUB]")
    assert "Logo enregistré" in box.inner_text() and "Remplacer" in box.inner_text()
    assert box.locator("img").get_attribute("src").startswith("data:image/png")  # the preview through a signed URL
    # Replaced: the new file is recorded, the old one removed from the bucket.
    box.locator("input[type=file]").set_input_files(png(300, 300))
    page.wait_for_function("window.__removed.length === 1")
    assert page.evaluate("window.__removed") == [path]
    assert not errors
    page.close()


def test_the_console_has_no_photo_of_a_player_or_a_team(browser):
    # Product owner 2026-12-26: no photo of the players nor of the teams in the console (the club logo stays).
    page, errors = open_console(browser)
    page.locator("nav a[data-page=players]").click()
    assert "Photo" not in page.locator("thead").inner_text()
    page.locator("tr.row", has_text="Clara Laurent").click()
    assert page.locator("#adDrawer .ad-media").count() == 0
    page.keyboard.press("Escape")
    page.locator("nav a[data-page=team-list]").click()
    assert "Photo" not in page.locator("thead").inner_text()
    page.locator("tr.row", has_text="U18 F").click()
    assert page.locator(".ad-media[data-media-kind=TEAM]").count() == 0
    assert not errors
    page.close()
