"""Match MVP (docs/specs/UI-COACH-MVP.md): the dialog after the last set, the three entry modes, the saved decision in
the match, « Passer » against « Pas de MVP », « Autre joueur », the MVP button of the capture, and the match left
untouched."""
from helpers import APP_URI
from capture_v1 import capture_v1

DOC = capture_v1()  # the reference match, won 3-0
IPAD = {"width": 1180, "height": 820}
PHONE = {"width": 390, "height": 844}


def open_finished(browser, viewport=IPAD, mode=None, mvp=None, club=None):
    match = dict(DOC["match"])
    if club:
        match["capture"] = dict(match.get("capture") or {}, clubId=club)
    if mode:
        match["entryMode"] = mode
    if mode == "PLAYER":
        match["focus"] = {"player": 9}
    if mvp:
        match["mvp"] = mvp
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        """d => { localStorage.clear(); sessionStorage.clear();
          localStorage.setItem('volleyCapture.match.v1', JSON.stringify(d.m));
          localStorage.setItem('volleyCapture.events.v1', JSON.stringify(d.e));
          localStorage.setItem('volleyCapture.chartData.v1', '[]');
          sessionStorage.setItem('volleyCapture.stage', 'capture'); }""",
        {"m": match, "e": DOC["events"]},
    )
    page.reload()
    page.wait_for_load_state("load")
    page.wait_for_timeout(150)
    return page, errors


def saved(page):
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1')).mvp || null")


def dialog_open(page):
    return page.evaluate("!!document.getElementById('mvpDialog') && document.getElementById('mvpDialog').open")


def stored_events(page):
    return page.evaluate("localStorage.getItem('volleyCapture.events.v1')")


def test_full_match_last_set_summary_leads_to_the_mvp_then_the_report(browser):
    page, errors = open_finished(browser)
    events_before = stored_events(page)
    page.evaluate("VolleyCoach.openSetSummary(3, 'capture')")
    page.locator("[data-summary-mvp]").click()
    assert dialog_open(page)
    assert page.locator("#mvpTitle").inner_text() == "MVP du match"
    # Passe 1.0 S26 M1: nothing chosen yet, so the title has the focus, not the first option.
    assert page.evaluate("document.activeElement.id") == "mvpTitle"
    groups = page.locator(".mvp-group").all_inner_texts()
    assert groups[:3] == ["MEILLEURS ATTAQUANTS", "MEILLEURS DÉFENSEURS", "MEILLEUR PASSEUR"]
    # Capture v1 keeps the rally-ending actions only: attackers ranked, the other groups say there is not enough data.
    assert page.locator('[data-mvp-group="ATTACKER"]').count() == 2
    assert page.locator(".mvp-empty").count() == 2
    confirm = page.locator("[data-mvp-confirm]")
    assert confirm.is_disabled()
    page.locator('[data-mvp-player="9"]').first.click()
    assert page.locator('[data-mvp-player="9"]').first.get_attribute("aria-checked") == "true"
    assert "n° 9" in page.locator(".mvp-sel").inner_text()
    confirm.click()
    # M4a: « MVP enregistré », the MVP card offered, « Continuer » goes on to the report.
    assert dialog_open(page)
    assert page.locator(".mvp-saved").inner_text().startswith("✓ MVP enregistré : #9 ")
    # S26 M6: the card is shown at once, the button shares it.
    page.wait_for_function("() => (document.getElementById('mvpCardImg') || {}).naturalWidth > 0")
    assert page.locator("[data-mvp-card]").inner_text().endswith("Partager la carte")
    page.locator("[data-mvp-continue]").click()
    assert not dialog_open(page)
    mvp = saved(page)
    assert mvp["type"] == "PLAYER" and mvp["number"] == 9 and mvp["source"] == "RECOMMENDED"
    assert mvp["group"] == "ATTACKER" and mvp["decidedAt"] == mvp["updatedAt"]
    assert page.evaluate("document.getElementById('matchReportDialog').open")
    assert stored_events(page) == events_before  # the score and the events are untouched
    assert errors == []


def test_back_keeps_the_summary_skip_saves_nothing_no_mvp_is_saved(browser):
    page, errors = open_finished(browser)
    page.evaluate("VolleyCoach.openSetSummary(3, 'capture')")
    page.locator("[data-summary-mvp]").click()
    page.locator("[data-mvp-back]").click()
    assert not dialog_open(page)
    assert page.locator("#coachScreen").is_visible()
    page.locator("[data-summary-mvp]").click()
    page.locator("[data-mvp-skip]").click()
    assert saved(page) is None  # « Passer » = undecided
    assert page.evaluate("document.getElementById('matchReportDialog').open")  # then the report, as before
    page.evaluate("document.getElementById('matchReportDialog').close()")
    page.locator("[data-summary-mvp]").click()
    page.locator('[data-mvp-alt="NONE"]').click()
    page.locator("[data-mvp-confirm]").click()
    assert saved(page)["type"] == "NONE"
    assert page.evaluate("document.getElementById('mvpBtn').textContent") == "MVP : aucun"
    assert errors == []


def test_other_player_picker_and_a_later_change_keeps_the_first_date(browser):
    first = {"type": "TEAM", "source": "TEAM", "group": None, "decidedAt": "2026-12-20T20:00:00Z",
             "updatedAt": "2026-12-20T20:00:00Z"}
    page, errors = open_finished(browser, mvp=first)
    assert page.locator("#mvpBtn").inner_text() == "MVP : toute l’équipe"
    page.locator("#mvpBtn").click()
    assert page.locator('[data-mvp-alt="TEAM"]').get_attribute("aria-checked") == "true"
    page.locator('[data-mvp-alt="OTHER"]').click()
    page.locator("#mvpPickQuery").fill("14")
    assert page.locator("[data-mvp-pick]").count() == 1
    page.locator('[data-mvp-pick="14"]').click()
    assert page.locator('[data-mvp-alt="OTHER"]').get_attribute("aria-checked") == "true"
    page.locator("[data-mvp-confirm]").click()
    mvp = saved(page)
    assert mvp["number"] == 14 and mvp["source"] == "OTHER_PLAYER" and mvp["group"] is None
    assert mvp["decidedAt"] == "2026-12-20T20:00:00Z" and mvp["updatedAt"] != mvp["decidedAt"]
    assert page.locator("#mvpBtn").inner_text().startswith("MVP : #14 ")
    assert errors == []


def test_score_match_on_a_phone_opens_once_without_ranking(browser):
    page, errors = open_finished(browser, viewport=PHONE, mode="SCORE")
    assert dialog_open(page)
    assert page.locator(".mvp-cols").count() == 0
    assert "Saisie SCORE" in page.locator(".mvp-context").inner_text()
    width = page.evaluate("document.getElementById('mvpDialog').scrollWidth")
    assert width <= PHONE["width"]
    for sel in ["[data-mvp-alt]", "[data-mvp-back]", "[data-mvp-skip]", "[data-mvp-confirm]"]:
        for box in [page.locator(sel).nth(i).bounding_box() for i in range(page.locator(sel).count())]:
            assert box["height"] >= 44
    page.locator("[data-mvp-skip]").click()
    page.reload()
    page.wait_for_load_state("load")
    page.wait_for_timeout(150)
    assert not dialog_open(page)  # once per match and session
    assert errors == []


def test_player_match_shows_the_followed_player_as_context(browser):
    page, errors = open_finished(browser, viewport=PHONE, mode="PLAYER")
    assert dialog_open(page)
    assert "seul le n° 9" in page.locator(".mvp-context").inner_text()
    assert page.locator('[data-mvp-group="FOCUS"]').count() == 1
    page.locator('[data-mvp-player="9"]').click()
    page.locator("[data-mvp-confirm]").click()
    assert saved(page)["number"] == 9 and saved(page)["group"] is None
    assert errors == []


def archived(match_id, date, mvp):
    match = dict(DOC["match"])
    match.update({"id": match_id, "matchDate": date, "updatedAt": date, "mvp": mvp})
    return {"id": match_id, "raw": {"format": "volley-live-capture", "version": 1, "match": match, "events": DOC["events"], "chartData": []},
            "sourceName": "local.json", "sourceType": "finished"}


def test_m2_report_cover_match_details_palmares_and_player_sheet(browser):
    page, errors = open_finished(browser)
    page.evaluate(
        """() => { const m = JSON.parse(localStorage.getItem('volleyCapture.match.v1'));
          VolleyCapture.setMvp(VolleyMvpModel.decide({ type: 'PLAYER', number: 9, group: 'ATTACKER' }, null,
            '2026-12-22T10:00:00Z', m.team.roster)); }"""
    )
    name = saved(page)["name"]
    # 1B: the MVP block of the report cover, with the figures of his group.
    cover = page.evaluate(
        """() => { const r = VolleyReportBuild.build(window.VolleyCoachParts.liveRaw(), {});
          if (!r.model) return 'error: ' + r.error + ' ' + (r.detail || '');
          const html = VolleyReportBuild.html(r.model);
          const box = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-figure-id="match.mvp"]');
          return box ? box.textContent : null; }"""
    )
    assert cover and cover.startswith("MVPMVP du match : #9 " + name)
    assert "Meilleur attaquant · choisi par le coach" in cover and "efficacité" in cover and "attaques" in cover
    # Two older matches of the same team in the library: one more award for #9, one for the whole team.
    rows = [archived("old-1", "2026-12-01T10:00:00Z", {"type": "PLAYER", "number": 9, "name": name}),
            archived("old-2", "2026-12-08T10:00:00Z", {"type": "TEAM"})]
    page.evaluate("rows => localStorage.setItem('volleyMatchHub.history.v1', JSON.stringify(rows))", rows)
    # 2B: the MVP in the details of the match, not on its row.
    page.evaluate("window.VolleyCoach.close(); VolleyMatchHub.openLibrary('library', 'home')")
    current = page.locator('.library-row[data-source="active"]')
    assert "#9" not in current.inner_text()
    current.locator(".library-info").click()
    fields = page.locator("#matchInfoFields").inner_text()
    assert "MVP du match" in fields and ("#9 " + name) in fields
    page.locator("#matchInfoDialog [data-close], #matchInfoDialog .mh-dialog-actions button").first.click()
    # 3C: the palmarès of the team page, and « MVP ×2 » on the player sheet.
    page.evaluate("window.VolleyCoach.open('team-sheet')")
    record = page.locator("[data-mvp-history]")
    assert record.is_visible()
    assert "3 matchs · 3 MVP décidés" in record.inner_text()
    assert record.locator('[data-mvp-history-player="9"] td').all_inner_texts()[2] == "2"
    assert record.locator("[data-mvp-history-team] td").all_inner_texts()[2] == "1"
    page.evaluate("window.VolleyCoach.open('roster')")
    page.locator('#coachContent [data-roster-player="9"]').first.click()
    page.locator(".rs-sheet").click()
    page.wait_for_timeout(130)
    block = page.locator('[data-mvp-player-history="9"]')
    assert block.is_visible()
    assert "MVP ×2" in block.inner_text() and block.locator("li").count() == 2
    # The library copy of the finished match carries the decision too (-44).
    copy = page.evaluate(
        "id => JSON.parse(localStorage.getItem('volleyMatchHub.history.v1')).filter(r => r.id === id)[0].raw.match.mvp",
        DOC["match"]["id"],
    )
    assert copy and copy["number"] == 9
    assert errors == []
    page.close()


def test_m4a_the_mvp_card_image_in_both_formats_and_its_download(browser):
    page, errors = open_finished(browser)
    page.evaluate("VolleyCoach.openSetSummary(3, 'capture')")
    page.locator("[data-summary-mvp]").click()
    page.locator('[data-mvp-player="9"]').first.click()
    page.locator("[data-mvp-confirm]").click()
    page.locator("[data-mvp-card]").click()
    img = page.locator("#mvpCardImg")
    size = lambda: img.evaluate("i => i.decode().then(() => [i.naturalWidth, i.naturalHeight, i.dataset.format])")  # noqa: E731
    assert size() == [1080, 1350, "feed"]
    assert page.locator('[data-mvp-format="feed"]').get_attribute("aria-pressed") == "true"
    # The card: gold band across the middle, club blue at the top left, dark foot band.
    pixels = page.evaluate(
        """() => new Promise(res => { const i = document.getElementById('mvpCardImg'), c = document.createElement('canvas');
          c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
          const at = (px, py) => Array.from(x.getImageData(px, py, 1, 1).data.slice(0, 3));
          res({ band: at(1000, 640), top: at(10, 10), foot: at(540, 1340) }); })"""
    )
    r, g, b = pixels["band"]
    assert r > 180 and g > 150 and b < 140, pixels  # gold
    assert pixels["top"][2] > pixels["top"][0] + 60, pixels  # blue
    assert max(pixels["foot"]) < 60, pixels  # dark foot
    model = page.evaluate("() => VolleyMvpCard.model(VolleyStatsAdapter.fromLocalStorage(localStorage))")
    assert model["name"].startswith("#9 ") and model["score"] == "3 – 0" and len(model["stats"]) == 3
    assert [s[1] for s in model["stats"]] == ["efficacité", "points", "attaques"]
    page.locator('[data-mvp-format="story"]').click()
    assert size() == [1080, 1920, "story"]
    with page.expect_download() as info:
        page.locator("[data-mvp-download]").click()
    name = info.value.suggested_filename
    assert name.startswith("MVP_") and name.endswith("_story.png")
    page.locator("[data-mvp-card-back]").click()
    assert page.locator("[data-mvp-card]").is_visible()
    page.keyboard.press("Escape")  # saved: Escape goes on like « Continuer »
    assert not dialog_open(page)
    assert page.evaluate("document.getElementById('matchReportDialog').open")
    assert errors == []


FAKE_MEDIA = """() => {
  const png = (w, h, color) => new Promise(res => { const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, w, h); c.toBlob(res, 'image/png'); });
  window.__asked = [];
  window.__online = true;
  const files = { 'c1/logo-c1-1.png': png(400, 400, '#ff0000'), 'c1/player-p9-1.png': png(600, 1000, '#00c000') };
  window.VolleyAccount = {
    configured: () => true, ready: () => Promise.resolve(), signedIn: () => window.__online,
    client: () => ({
      rpc: (name, args) => { window.__asked.push([name, args]);
        return Promise.resolve({ data: { logo: 'c1/logo-c1-1.png', team: null, players: { '9': 'c1/player-p9-1.png' } }, error: null }); },
      storage: { from: () => ({ download: p => files[p].then(b => ({ data: b, error: null })) }) }
    })
  };
}"""


def test_m4b_the_card_takes_the_club_logo_from_the_server_never_a_photo_and_keeps_it_offline(browser):
    # No photo of a player or a team since 2026-12-26 (product owner): only the logo of the club.
    page, errors = open_finished(browser, club="c1")
    page.evaluate(FAKE_MEDIA)
    page.evaluate("VolleyCoach.openSetSummary(3, 'capture')")
    page.locator("[data-summary-mvp]").click()
    page.locator('[data-mvp-player="9"]').first.click()
    page.locator("[data-mvp-confirm]").click()
    page.locator("[data-mvp-card]").click()
    team = page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1')).team.name")
    page.wait_for_function("window.__asked.length === 1")
    assert page.evaluate("window.__asked")[0] == ["team_media", {"p_club": "c1", "p_team_name": team}]
    probe = """() => new Promise(res => { const i = document.getElementById('mvpCardImg');
        i.decode().then(() => { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
        const x = c.getContext('2d'); x.drawImage(i, 0, 0); const at = (px, py) => Array.from(x.getImageData(px, py, 1, 1).data.slice(0, 3));
        res({ logo: at(100, 70), photo: at(980, 420), left: at(300, 420) }); }); })"""
    page.wait_for_function(
        """() => { const i = document.getElementById('mvpCardImg'); const c = document.createElement('canvas');
           c.width = i.naturalWidth; c.height = i.naturalHeight; if (!c.width) return false; const x = c.getContext('2d');
           x.drawImage(i, 0, 0); const d = x.getImageData(100, 70, 1, 1).data; return d[0] > 200 && d[1] < 60; }"""
    )
    px = page.evaluate(probe)
    assert px["logo"][0] > 200 and px["logo"][1] < 60, px  # the logo top left, in place of the team name
    assert not (px["photo"][1] > 120 and px["photo"][0] < 80), px  # no player photo on the right, even if one is stored
    # Offline (signed out, no answer): the last paths and the device copies still give the images.
    page.evaluate("window.__online = false")
    got = page.evaluate(
        """() => VolleyMvpMedia.load(VolleyStatsAdapter.fromLocalStorage(localStorage), { type: 'PLAYER', number: 9 })
             .then(r => [!!r.logo, 'photo' in r])"""
    )
    assert got == [True, False]
    assert page.evaluate("window.__asked.length") == 1
    # No club on the match (local only): nothing asked, the card stays as in M4a.
    none = page.evaluate("() => VolleyMvpMedia.load({ match: { team: { name: 'X' } } }, { type: 'TEAM' }).then(r => [r.logo, 'photo' in r])")
    assert none == [None, False]
    assert errors == []
