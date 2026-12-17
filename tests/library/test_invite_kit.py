"""Invitation kit (onboarding slice S3): QR, poster, Instagram picture, counts per channel, a supporter invites."""
import re

from test_share_links import SHARE
from test_server_matches import open_library
from test_supporter import LINK, TOKEN, calls, open_app

SUB_TOKEN = "f6" * 24
INVITE_TOKEN = "a7" * 24

# On top of the club sheet: the counts per channel, the clipboard, the printer.
CLUB = SHARE + """
window.__copied = [];
window.__printed = [];
Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function (s) { window.__copied.push(s); return Promise.resolve(); } } });
window.print = function () {
  window.__printed.push({ printing: document.documentElement.classList.contains('kit-printing'),
    page: (document.getElementById('kitPage') || {}).textContent, poster: !!document.querySelector('#kitPrint [data-kit-poster]') });
};
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc(), rpc = c.rpc;
    c.rpc = function (name, args) {
      if (name === 'subscription_sources') return Promise.resolve({ data: { total: 12, sources: [
        { source: 'qr', n: 6 }, { source: 'poster', n: 3 }, { source: 'insta', n: 0 }, { source: 'invite', n: 2 },
        { source: 'notify', n: 1 }, { source: 'link', n: 0 }] } });
      return rpc(name, args);
    };
    return c;
  };
})();
"""

# On top of the supporter side: the invitation link of the supporter.
INVITE = """
window.__inviteError = null;
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc(), rpc = c.rpc;
    c.rpc = function (name, args) {
      if (name === 'create_invite_link') {
        window.__calls.push({ name: name, args: args });
        return Promise.resolve(window.__inviteError ? { error: { message: window.__inviteError } } : { data: '%s' });
      }
      return rpc(name, args);
    };
    return c;
  };
})();
""" % INVITE_TOKEN


def open_kit(browser, club_name="Antibes Volley"):
    page, errors = open_library(browser, extra=CLUB)
    if club_name:
        page.evaluate(
            """name => Promise.resolve(window.VolleyAccount.cachedClubId() || window.VolleyAccount.personalClubId()).then(id =>
              localStorage.setItem('volleyLive.clubs.v1', JSON.stringify({ userId: 'u1', clubs: [{ id: id, name: name }] })))""",
            club_name,
        )
    page.locator("#librarySupporters").click()
    page.wait_for_timeout(500)
    page.locator("#matchShareDialog [data-share-create]").click()
    page.wait_for_timeout(500)
    page.locator("[data-share-kit]").click()
    page.wait_for_timeout(300)
    return page, errors


def kit(page):
    return page.locator("#inviteKitDialog")


def tab(page, name):
    kit(page).locator('[data-kit-tab="%s"]' % name).click()
    page.wait_for_timeout(200)


def test_the_supporters_sheet_counts_the_subscribers_per_channel_never_who(browser):
    page, errors = open_library(browser, extra=CLUB)
    page.locator("#librarySupporters").click()
    page.wait_for_timeout(500)
    sheet = page.locator("#matchShareDialog")
    assert "D’OÙ VIENNENT LES 12 ABONNÉS" in sheet.inner_text()
    rows = sheet.locator("[data-source-list] li")
    assert rows.count() == 6
    assert sheet.locator('[data-source="qr"] b').inner_text() == "6"
    assert "Invitation d’un supporter" in sheet.locator('[data-source="invite"]').inner_text()
    assert errors == []


def test_the_kit_opens_from_the_new_subscription_link_with_four_tabs(browser):
    page, errors = open_kit(browser)
    sheet = kit(page)
    assert sheet.is_visible()
    assert [x.inner_text() for x in sheet.locator("[data-kit-tab]").all()] == ["LIEN", "QR", "AFFICHE", "INSTAGRAM"]
    link = sheet.locator("[data-kit-link]").inner_text()
    assert "#subscribe=" + SUB_TOKEN in link and "src=" not in link, "the plain link counts as « link »"
    sheet.locator("[data-kit-copy]").click()
    page.wait_for_timeout(200)
    assert page.evaluate("window.__copied")[-1] == link
    assert errors == []


def test_the_kit_button_only_comes_with_a_subscription_link(browser):
    page, errors = open_library(browser, extra=CLUB)
    page.locator("#libraryClubLink").click()
    page.wait_for_timeout(400)
    page.locator("#matchShareDialog [data-share-create]").click()
    page.wait_for_timeout(400)
    assert page.locator("[data-share-kit]").count() == 0
    assert errors == []


def test_the_qr_code_carries_the_qr_channel_and_saves_as_a_png(browser):
    page, errors = open_kit(browser)
    tab(page, "qr")
    svg = kit(page).locator("svg.kit-qr")
    assert svg.get_attribute("data-kit-url").endswith("&src=qr")
    assert svg.locator("path").get_attribute("d").count("h1v1h-1z") > 300, "a real QR code, not a placeholder"
    with page.expect_download() as info:
        kit(page).locator("[data-kit-save-qr]").click()
    assert info.value.suggested_filename == "antibes-volley-qr.png"
    assert errors == []


def test_the_poster_comes_in_a4_or_a3_and_prints_alone(browser):
    page, errors = open_kit(browser)
    tab(page, "poster")
    poster = kit(page).locator("[data-kit-poster]")
    assert "Suivez nos matchs en direct" in poster.inner_text()
    assert "ANTIBES VOLLEY" in poster.inner_text(), "the name of the club, never the name of the sheet"
    assert "15 ans ou plus" in poster.inner_text()
    assert poster.locator("svg.kit-qr").get_attribute("data-kit-url").endswith("&src=poster")
    kit(page).locator('[data-kit-size="A3"]').click()
    page.wait_for_timeout(150)
    assert kit(page).locator('[data-kit-size="A3"]').get_attribute("aria-checked") == "true"
    kit(page).locator("[data-kit-print]").click()
    page.wait_for_timeout(200)
    printed = page.evaluate("window.__printed")
    assert printed == [{"printing": True, "page": "@page { size: A3 portrait; margin: 0; }", "poster": True}]
    page.wait_for_timeout(1100)
    assert not page.evaluate("document.documentElement.classList.contains('kit-printing')")
    assert errors == []


def test_the_instagram_picture_is_a_square_with_its_caption(browser):
    page, errors = open_kit(browser)
    tab(page, "insta")
    size = page.evaluate("(() => { const c = document.querySelector('#inviteKitDialog [data-kit-insta] canvas'); return [c.width, c.height]; })()")
    assert size == [1080, 1080]
    kit(page).locator("[data-kit-caption]").click()
    page.wait_for_timeout(200)
    caption = page.evaluate("window.__copied")[-1]
    assert caption.startswith("Suivez les matchs de Antibes Volley en direct") and caption.endswith("&src=insta")
    with page.expect_download() as info:
        kit(page).locator("[data-kit-save-insta]").click()
    assert info.value.suggested_filename.endswith("-instagram.png")
    assert errors == []


def test_without_the_name_of_the_club_the_kit_goes_without_it(browser):
    page, errors = open_kit(browser, club_name=None)
    tab(page, "poster")
    assert "SUPPORTERS" not in kit(page).locator("[data-kit-poster]").inner_text()
    tab(page, "insta")
    kit(page).locator("[data-kit-caption]").click()
    page.wait_for_timeout(200)
    assert page.evaluate("window.__copied")[-1].startswith("Suivez nos matchs en direct")
    assert errors == []


def test_the_kit_fits_an_iphone_13_and_forgets_the_link_once_closed(browser):
    page, errors = open_kit(browser)
    for name in ("link", "qr", "poster", "insta"):
        tab(page, name)
        box = kit(page).bounding_box()
        assert box["x"] >= 0 and box["x"] + box["width"] <= 390, name
        assert page.evaluate("document.querySelector('#inviteKitDialog').scrollWidth <= document.querySelector('#inviteKitDialog').clientWidth"), name
    kit(page).locator("[data-kit-close]").click()
    page.wait_for_timeout(200)
    assert kit(page).is_hidden()
    assert SUB_TOKEN not in page.evaluate("document.getElementById('inviteKitDialog').innerHTML")
    assert errors == []


# ------------------------------------------------------------------------------------------------ the supporter side

def test_the_channel_of_the_link_goes_with_the_subscription(browser):
    page, errors = open_app(browser, signed_in=True, link=LINK + "&src=poster")
    assert calls(page, "accept_subscription")[0]["args"] == {"p_token": TOKEN, "p_src": "poster"}
    assert errors == []


def test_an_unknown_channel_is_not_sent(browser):
    page, errors = open_app(browser, signed_in=True, link=LINK + "&src=<evil>")
    assert calls(page, "accept_subscription")[0]["args"] == {"p_token": TOKEN}
    assert errors == []


def open_teams(browser):
    page, errors = open_app(browser, signed_in=True)
    page.add_init_script(INVITE)
    page.reload()
    page.wait_for_timeout(600)
    page.evaluate("window.VolleyMatchHub.openLibrary('library', 'home')")
    page.wait_for_timeout(600)
    page.locator("#libraryMyTeams").click()
    page.wait_for_timeout(500)
    return page, errors


def test_a_supporter_invites_someone_with_a_link_of_its_own(browser):
    page, errors = open_teams(browser)
    dialog = page.locator("#supporterDialog")
    dialog.locator('[data-sup-invite="club-1"]').click()
    page.wait_for_timeout(400)
    assert calls(page, "create_invite_link")[-1]["args"] == {"p_club": "club-1"}
    sheet = kit(page)
    assert sheet.is_visible() and "INVITER UN PROCHE" in sheet.inner_text()
    assert "jamais de qui" in sheet.inner_text()
    assert [x.inner_text() for x in sheet.locator("[data-kit-tab]").all()] == ["LIEN", "QR"]
    link = sheet.locator("[data-kit-link]").inner_text()
    assert re.search(r"index\.html#subscribe=" + INVITE_TOKEN + r"&p=x&k=sb_publishable_test$", link), link
    tab(page, "qr")
    assert "src=" not in sheet.locator("svg.kit-qr").get_attribute("data-kit-url"), "an invitation needs no channel"
    assert errors == []


def test_too_many_invitations_says_so(browser):
    page, errors = open_teams(browser)
    page.evaluate("window.__inviteError = 'TOO_MANY'")
    page.locator('#supporterDialog [data-sup-invite="club-1"]').click()
    page.wait_for_timeout(400)
    assert "10 invitations" in page.locator("#supporterDialog").inner_text()
    assert kit(page).is_hidden()
    assert errors == []
