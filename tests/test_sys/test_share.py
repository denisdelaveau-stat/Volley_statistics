"""Manual plan parts 4 to 6 automated: share a match, follow it by the link without an account, losing the network,
the end of the match, a revoked or forged link. Fresh fictional accounts at every run."""
import pytest

from conftest import VIEWPORTS, needs_server, open_spectator, share_state

pytestmark = needs_server


def server_row(dev, opponent):
    dev.open_library()
    dev.refresh_server()
    row = dev.row(opponent)
    assert row.count() == 1
    row.click()
    return row


def create_match_link(dev):
    dev.page.click("#libraryShare")
    sheet = dev.page.locator("#matchShareDialog")
    sheet.wait_for(state="visible")
    sheet.locator("[data-share-create]").click()
    dev.page.wait_for_selector("[data-share-link]", timeout=15000)
    url = dev.page.locator("[data-share-link]").inner_text().strip()
    return sheet, url


@pytest.fixture
def match_link(live_match, device):
    phone, opponent, match_id = live_match
    pad = device("ipad", "alice")
    server_row(pad, opponent)
    sheet, url = create_match_link(pad)
    return phone, pad, sheet, url, opponent


@pytest.fixture
def visitor(_chromium):
    """A private window: no session, no configuration."""
    context = _chromium.new_context(**VIEWPORTS["pc"])
    yield context
    context.close()


def test_4_the_coach_shares_a_server_match_and_sees_the_active_link(match_link):
    _, pad, sheet, url, _ = match_link
    assert "/spectator.html#share=" in url, "4.4"
    text = sheet.inner_text()
    assert "expire" in text.lower() or "20" in text, "4.3: the expiry date is given"
    pad.close_sheet()
    pad.page.click("#libraryShare")
    sheet.wait_for(state="visible")
    pad.page.wait_for_timeout(1500)
    assert pad.page.locator("[data-share-link]").count() == 0, "4.6: the link is shown only once"
    assert "(1)" in sheet.inner_text(), "4.6: one active link"


def test_4_a_local_match_has_no_share_button(device):
    phone = device("iphone", "alice")
    phone.open_library()
    rows = phone.page.locator('[data-library-row]:not([data-source="server"])')
    if rows.count():
        rows.first.click()
        assert phone.page.locator("#libraryShare").is_hidden(), "4.2"


def test_4_7_the_scorer_shares_from_the_capture_screen(live_match):
    phone, _, _ = live_match
    phone.page.evaluate("document.querySelector('[data-runtime-share],[data-sync-share]').click()")
    phone.page.locator("#matchShareDialog").wait_for(state="visible", timeout=10000)
    assert "[data-share-create]" and phone.page.locator("#matchShareDialog [data-share-create]").count() == 1


def test_5_a_visitor_follows_live_then_loses_and_finds_the_network(match_link, visitor, run_id):
    phone, _, _, url, _ = match_link
    page = open_spectator(visitor, url[url.index("#"):])
    page.wait_for_function("document.getElementById('shareState') && /EN DIRECT/.test(document.getElementById('shareState').innerText)", timeout=20000)
    before = page.evaluate("window.__docs.length ? window.__docs[window.__docs.length - 1].events.length : -1")
    phone.add_event(f"{run_id}-live")
    phone.wait_synced()
    page.wait_for_function(
        "n => window.__docs.length && window.__docs[window.__docs.length - 1].events.length > n", arg=before, timeout=10000
    )  # 5.2: the point arrives without reloading
    visitor.set_offline(True)
    page.wait_for_function("/RECONNEXION/.test(document.getElementById('shareState').innerText)", timeout=20000)  # 5.4
    page.wait_for_function("/FIGÉ DEPUIS/.test(document.getElementById('shareState').innerText)", timeout=45000)  # 5.5
    visitor.set_offline(False)
    page.wait_for_function("/EN DIRECT/.test(document.getElementById('shareState').innerText)", timeout=20000)  # 5.6
    page.close()
    visitor.set_offline(True)
    page = open_spectator(visitor, url[url.index("#"):])
    page.wait_for_function(
        "document.getElementById('shareState') && /COPIE HORS LIGNE/.test(document.getElementById('shareState').innerText)",
        timeout=20000,
    )  # 5.7
    visitor.set_offline(False)


def test_5_8_the_end_of_the_match_reaches_the_visitor(match_link, visitor):
    phone, _, _, url, _ = match_link
    page = open_spectator(visitor, url[url.index("#"):])
    page.wait_for_function("/EN DIRECT/.test((document.getElementById('shareState') || {}).innerText || '')", timeout=20000)
    phone.end_match()
    page.wait_for_function("/MATCH TERMINÉ/.test(document.getElementById('shareState').innerText)", timeout=20000)  # 5.8
    again = open_spectator(visitor, url[url.index("#"):])
    again.wait_for_function("/MATCH TERMINÉ/.test((document.getElementById('shareState') || {}).innerText || '')", timeout=20000)  # 5.9


def test_6_read_only_revoked_and_forged_links(match_link, visitor):
    _, pad, sheet, url, _ = match_link
    hash_ = url[url.index("#"):]
    page = open_spectator(visitor, hash_)
    page.wait_for_function("/EN DIRECT/.test((document.getElementById('shareState') || {}).innerText || '')", timeout=20000)
    assert page.locator("button", has_text="Partager").count() == 0, "6.4: no share button"
    assert page.locator("[data-capture], #captureScreen, [data-share-create]").count() == 0, "6.4: read only"
    token = hash_.split("share=")[1].split("&")[0]
    forged = hash_.replace(token, ("0" if token[0] != "0" else "1") + token[1:])
    bad = open_spectator(visitor, forged)
    bad.wait_for_function("!document.getElementById('fatal').hidden", timeout=20000)  # 6.2
    assert "plus valable" in bad.locator("#fatalText").inner_text()
    pad.close_sheet()
    pad.page.click("#libraryShare")
    sheet.wait_for(state="visible")
    pad.page.wait_for_selector("[data-share-revoke]", timeout=10000)
    pad.page.locator("[data-share-revoke]").first.click()
    pad.page.locator("[data-share-revoke-yes]").click()
    pad.page.wait_for_timeout(1500)
    page.wait_for_function("!document.getElementById('fatal').hidden", timeout=20000)  # 6.1 without reloading
    assert "plus valable" in page.locator("#fatalText").inner_text()


def test_6_5_the_spectator_page_without_a_link_shows_the_archive(visitor):
    page = visitor.new_page()
    from conftest import SPECTATOR_URI

    page.goto(SPECTATOR_URI)
    page.wait_for_timeout(1500)
    assert page.locator("#shareState").count() == 0, "6.5: no followed match without a link"
