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


def test_a_player_photo_needs_the_consent_and_its_size_and_shows_in_the_list(browser):
    page, errors = open_console(browser)
    page.locator("nav a[data-page=players]").click()
    page.wait_for_selector("tr.row")
    assert page.locator("thead th").nth(2).inner_text().strip().upper() == "PHOTO"
    page.locator("tr.row", has_text="Léa Martin").click()
    box = page.locator("#adDrawer .ad-media[data-media-kind=PLAYER]")
    assert "1000 px de haut au minimum" in box.inner_text()
    assert box.locator("input[type=file]").is_disabled()  # nothing can be sent before the consent
    assert "ad-media-pick off" in box.locator(".ad-media-pick").get_attribute("class")
    box.locator("[data-media-agree]").check()
    assert not box.locator("input[type=file]").is_disabled()
    box.locator("input[type=file]").set_input_files(png(300, 400))
    page.wait_for_selector(".ad-toast.on.bad")
    assert page.locator("#adminToast").inner_text() == "Image trop petite : 1000 px de haut au minimum."
    assert page.evaluate("Object.keys(window.__files).length") == 0
    box.locator("input[type=file]").set_input_files(png(800, 1200))
    page.wait_for_selector("#adDrawer .ad-media [data-media-del]")
    assert "Consentement donné le 22/12/2026" in page.locator("#adDrawer .ad-media").inner_text()
    # A new photo needs a new consent: « Remplacer » opens the box, hidden while the photo is there.
    box = page.locator("#adDrawer .ad-media")
    assert not box.locator("[data-media-agree]").is_visible() and not box.locator(".ad-media-pick").is_visible()
    box.locator("[data-media-replace]").click()
    assert box.locator("[data-media-agree]").is_visible() and box.locator("input[type=file]").is_disabled()
    row = page.locator("tr.row", has_text="Léa Martin")
    assert row.locator("td").nth(2).inner_text() == "✓"
    page.wait_for_selector("tr.row .ad-av.photo")
    # Deleted: the record is cleared, then the file.
    page.locator("#adDrawer [data-media-del]").click()
    page.wait_for_function("window.__removed.length === 1")
    assert page.evaluate("window.__removed")[0].startswith("c1/player-p1-")
    assert "Aucune photo" in page.locator("#adDrawer .ad-media").inner_text()
    assert not errors
    page.close()


def test_a_team_photo_is_set_in_the_team_detail_and_marked_in_the_list(browser):
    page, errors = open_console(browser)
    page.locator("nav a[data-page=team-list]").click()
    page.locator("tr.row", has_text="U18 F").click()
    box = page.locator(".ad-media[data-media-kind=TEAM]")
    assert "1080 px de large au minimum" in box.inner_text()
    assert "Consentement" in box.inner_text()  # the full sentence is behind « ? » (UI-ADMIN-05)
    assert "Les joueurs sur la photo" in box.locator(".ad-help-tip").last.text_content()
    box.locator("[data-media-agree]").check()
    box.locator("input[type=file]").set_input_files(png(900, 600))
    page.wait_for_selector(".ad-toast.on.bad")
    assert "1080 px de large" in page.locator("#adminToast").inner_text()
    box.locator("input[type=file]").set_input_files(png(1200, 800))
    page.wait_for_selector(".ad-media[data-media-kind=TEAM] [data-media-del]")
    assert page.locator("tr.row", has_text="U18 F").locator("td").last.inner_text() == "✓"
    assert not errors
    page.close()


def test_the_player_sheet_starts_with_the_photo_and_hides_the_advice_behind_a_question_mark(browser):
    page, errors = open_console(browser)
    page.locator("nav a[data-page=players]").click()
    page.locator("tr.row", has_text="Clara Laurent").click()
    sheet = page.locator("#adDrawer.on")
    assert sheet.locator("h3").first.inner_text() == "Photo · carte MVP"
    tip = sheet.locator(".ad-help-tip").first
    page.mouse.move(5, 5)  # the pointer of the click may rest where the window opens
    assert not tip.is_visible()  # « Un PNG déjà détouré… » only on demand
    sheet.locator(".ad-help-btn").first.hover()
    assert tip.is_visible() and "détouré" in tip.inner_text()
    page.mouse.move(5, 5)
    sheet.locator(".ad-help-btn").first.click()  # a click keeps it open (touch screens)
    assert tip.is_visible()
    assert sheet.locator(".ad-help-btn").first.get_attribute("aria-expanded") == "true"
    sheet.locator("h2").click()
    assert not tip.is_visible()
    consent = sheet.locator(".ad-media-agree")
    assert "Consentement" in consent.inner_text() and "accepte" not in consent.inner_text()
    assert "accepte l’usage de sa photo" in consent.locator("[data-media-agree]").get_attribute("aria-label")
    consent.locator(".ad-help-btn").click()
    assert not consent.locator("[data-media-agree]").is_checked()  # the « ? » never ticks the box
    assert not errors
    page.close()
