"""Manual plan part 7b (the club link) and the single steps of parts 0b, 1, 4, 5, 8 and 10 not covered elsewhere."""
from sys_support import (
    APP_URI, CREATED, PASSWORD, SPECTATOR_URI, VIEWPORTS, account_email, ensure_account, needs_server, open_spectator,
    share_state, subscribe,
)

pytestmark = needs_server
STATE = "(document.getElementById('shareState') || {}).innerText || ''"


def test_0b_the_app_comes_configured_and_settings_signs_in(device):
    dev = device("iphone", configured=False)
    p = dev.page
    p.click("#homeSettings")
    # 0b.4: the build ships the server (js/sync-config.js, S01): no server form, the sign-in is offered at once
    p.wait_for_selector("#accEmail", timeout=10000)
    assert p.locator("#accCfgUrl").count() == 0, "0b.4: the server is built in, nothing to set up"
    p.fill("#accEmail", account_email("olivia"))  # 0b.5
    p.fill("#accPassword", PASSWORD)
    ensure_account("olivia")  # « Confirm email » on: the account exists already, confirmed; the card signs in
    if account_email("olivia") not in CREATED:  # « Confirm email » off: the sign-up page is tested apart
        p.evaluate("([e, w]) => VolleyAccount.signUp(e, w)", [account_email("olivia"), PASSWORD])
    else:
        p.locator("[data-account-in]").click()
    CREATED.add(account_email("olivia"))
    p.wait_for_selector("[data-account-email]", timeout=15000)
    assert p.locator("[data-account-email]").inner_text() == account_email("olivia")
    p.goto(APP_URI)
    p.wait_for_function("/CONNECTÉ/.test(document.getElementById('homeAccountPill').innerText)", timeout=15000)
    assert "build" in p.locator("#appVersion").text_content(), "0b.3: the build is shown at the top of Settings"


def test_1_2_and_1_6_green_dot_no_banner_and_the_sync_bubble(live_match):
    phone, _, _ = live_match
    p = phone.page
    p.wait_for_selector("#syncDot", timeout=15000)
    p.wait_for_function("document.getElementById('syncDot').dataset.tone === 'ok'", timeout=15000)  # 1.2
    assert p.locator("#syncBanner").count() == 0
    p.locator("#syncDot").click()  # 1.6
    bubble = p.locator("#syncBubble")
    bubble.wait_for(state="visible", timeout=5000)
    assert "0" in bubble.inner_text() and account_email("alice") in bubble.inner_text()
    p.locator("#syncDot").click()
    p.wait_for_timeout(300)
    assert p.locator("#syncBubble").count() == 0 or p.locator("#syncBubble").is_hidden()


def test_4_5_4_8_4_9_send_share_from_the_dot_and_revoke_the_first_of_two_links(live_match):
    phone, _, _ = live_match
    p = phone.page
    p.evaluate("navigator.share = d => { window.__shared = d; return Promise.resolve(); }")
    p.locator("#syncDot").click()  # 4.8: from the dot
    p.locator("[data-sync-share]").click()
    sheet = p.locator("#matchShareDialog")
    sheet.wait_for(state="visible", timeout=10000)
    sheet.locator("[data-share-create]").click()
    p.wait_for_selector("[data-share-link]", timeout=15000)
    p.evaluate("navigator.share = d => { window.__shared = d; return Promise.resolve(); }")
    if sheet.locator("[data-share-send]").count():  # 4.5: the system share sheet receives the link
        sheet.locator("[data-share-send]").click()
        assert "#share=" in p.evaluate("window.__shared.url")
    phone.close_sheet()  # 4.9: a second link (the sheet shows one new link at a time)
    p.evaluate("document.querySelector('[data-runtime-share],[data-sync-share]').click()")
    sheet.wait_for(state="visible", timeout=10000)
    sheet.locator("[data-share-create]").click()
    p.wait_for_function("document.querySelectorAll('[data-share-revoke]').length === 2", timeout=15000)
    sheet.locator("[data-share-revoke]").first.click()
    sheet.locator("[data-share-revoke-yes]").click()
    p.wait_for_function("document.querySelectorAll('[data-share-revoke]').length === 1", timeout=15000)


def test_5_3_two_visitors_follow_the_same_link(live_match, _chromium):
    phone, _, _ = live_match
    phone.page.evaluate("document.querySelector('[data-runtime-share],[data-sync-share]').click()")
    sheet = phone.page.locator("#matchShareDialog")
    sheet.wait_for(state="visible", timeout=10000)
    sheet.locator("[data-share-create]").click()
    phone.page.wait_for_selector("[data-share-link]", timeout=15000)
    url = phone.page.locator("[data-share-link]").inner_text().strip()
    contexts = [_chromium.new_context(**VIEWPORTS["pc"]) for _ in range(2)]
    try:
        pages = [open_spectator(c, url[url.index("#"):]) for c in contexts]
        for page in pages:
            page.wait_for_function(f"/EN DIRECT/.test({STATE})", timeout=20000)
    finally:
        for c in contexts:
            c.close()


def test_8_6_the_scorer_phone_shows_the_club_buttons_and_no_supporter_section(live_match):
    phone, _, _ = live_match
    phone.page.goto(APP_URI)
    phone.page.wait_for_timeout(500)
    phone.open_library()
    assert phone.page.locator("#librarySupporters").is_visible()
    assert phone.page.locator("#libraryClubLink").is_visible()
    assert phone.page.locator("#libraryLiveTeams").is_hidden()


def test_10_4_to_10_7_the_supporter_sees_points_network_end_and_never_an_unticked_team(club_with_link, device, run_id):
    phone, _, opponent, match_id, link = club_with_link
    pc, _ = subscribe(device, link)
    pc.page.locator("[data-sup-team]").first.check()
    pc.page.wait_for_timeout(800)
    page = open_spectator(pc.context, f"#supporter={match_id}")
    page.wait_for_function(f"/EN DIRECT/.test({STATE})", timeout=20000)
    before = page.evaluate("window.__docs.length ? window.__docs[window.__docs.length - 1].events.length : -1")
    phone.add_event(f"{run_id}-s1")  # 10.4
    phone.wait_synced()
    page.wait_for_function(
        "n => window.__docs.length && window.__docs[window.__docs.length - 1].events.length > n", arg=before, timeout=10000
    )
    pc.context.set_offline(True)  # 10.5
    page.wait_for_function(f"/RECONNEXION/.test({STATE})", timeout=20000)
    pc.context.set_offline(False)
    page.wait_for_function(f"/EN DIRECT/.test({STATE})", timeout=20000)
    phone.end_match()  # 10.6
    page.wait_for_function(f"/MATCH TERMINÉ/.test({STATE})", timeout=20000)
    other = phone.start_synchronized_match(f"U15-{run_id}", team="Antibes U15")["capture"]["serverMatchId"]  # 10.7
    phone.add_event(f"{run_id}-u15")
    phone.wait_synced()
    pc.page.goto(APP_URI)
    pc.page.evaluate("window.VolleyMatchHub.openLibrary('library', 'home')")
    pc.page.wait_for_timeout(5000)
    assert pc.page.locator("#libraryLiveTeams [data-sup-match]", has_text=f"U15-{run_id}").count() == 0
    assert other not in str(pc.rpc("my_live_matches", {}))
    phone.rpc("delete_match", {"p_match_id": other})


def test_7b_the_club_link_lists_live_matches_follows_one_and_can_be_revoked(device, _chromium, run_id):
    pad = device("ipad", "alice")
    pad.open_library()
    pad.page.click("#libraryClubLink")  # 7b.1
    sheet = pad.page.locator("#matchShareDialog")
    sheet.wait_for(state="visible", timeout=10000)
    assert "LIEN DU CLUB" in sheet.inner_text()
    sheet.locator("[data-share-create]").click()  # 7b.2
    pad.page.wait_for_selector("[data-share-link]", timeout=15000)
    url = pad.page.locator("[data-share-link]").inner_text().strip()
    text = sheet.inner_text().lower()
    assert "/spectator.html#club=" in url and "sans" in text and "expiration" in text  # « sans (date d')expiration »
    pad.close_sheet()
    visitor = _chromium.new_context(**VIEWPORTS["pc"])
    phone = device("iphone", "alice")
    opponent = f"CLUB-{run_id}"
    try:
        page = open_spectator(visitor, url[url.index("#"):])
        page.wait_for_selector("#clubScreen", timeout=20000)  # 7b.3
        page.wait_for_timeout(1500)
        assert page.locator("[data-club-match]", has_text=opponent).count() == 0
        phone.seed_team()
        match_id = phone.start_synchronized_match(opponent)["capture"]["serverMatchId"]  # 7b.4
        card = page.locator("[data-club-match]", has_text=opponent)
        card.wait_for(timeout=20000)
        assert "Antibes U18" in card.inner_text()
        before = card.inner_text()
        for n in range(3):  # 7b.5
            phone.add_event(f"{run_id}-c{n}")
        phone.wait_synced()
        page.wait_for_function(
            "([o, b]) => [...document.querySelectorAll('[data-club-match]')].some(c => c.innerText.includes(o) && c.innerText !== b)",
            arg=[opponent, before], timeout=20000,
        )
        card.click()  # 7b.6
        page.wait_for_function(f"/EN DIRECT/.test({STATE})", timeout=20000)
        assert page.locator("#clubBack").is_visible()
        phone.end_match()  # 7b.7
        page.wait_for_function(f"/MATCH TERMINÉ/.test({STATE})", timeout=20000)
        assert page.locator("#fatal").is_hidden(), "7b.7: no « invalid link » message"
        page.locator("#clubBack").click()
        page.wait_for_selector("#clubScreen", timeout=10000)
        visitor.set_offline(True)  # 7b.8
        page.wait_for_function("/RECONNEXION/.test((document.getElementById('clubState') || {}).innerText || '')", timeout=30000)
        assert page.locator("#clubScreen").is_visible()
        visitor.set_offline(False)
        token = url.split("club=")[1].split("&")[0]  # 7b.10: a forged token never opens the club
        forged = open_spectator(visitor, url[url.index("#"):].replace(token, ("0" if token[0] != "0" else "1") + token[1:]))
        forged.wait_for_function("!document.getElementById('fatal').hidden", timeout=20000)
        pad.open_library()  # 7b.9
        pad.page.click("#libraryClubLink")
        sheet.wait_for(state="visible", timeout=10000)
        pad.page.wait_for_selector("[data-share-revoke]", timeout=10000)
        sheet.locator("[data-share-revoke]").first.click()
        sheet.locator("[data-share-revoke-yes]").click()
        again = open_spectator(visitor, url[url.index("#"):])
        again.wait_for_function("!document.getElementById('fatal').hidden", timeout=20000)
        assert "plus valable" in again.locator("#fatalText").inner_text()
        phone.rpc("delete_match", {"p_match_id": match_id})
    finally:
        visitor.close()
