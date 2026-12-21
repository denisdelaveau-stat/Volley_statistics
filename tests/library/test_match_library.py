"""Match Library single-row redesign acceptance for VolleyLive v1.28.0."""
from __future__ import annotations

import json
from playwright.sync_api import expect
from helpers import APP_URI, base_match

UI_LANGUAGE = "en"  # assertions below use the English interface


def archive(match_id, home, away, date, score=(3, 1), status="completed"):
    match = base_match()
    match.update({
        "id": match_id, "name": f"{home}_vs_{away}", "status": status,
        "matchDate": date, "updatedAt": date, "homeSetsWon": score[0], "awaySetsWon": score[1],
        "team": {**match["team"], "name": home}, "opponent": {"name": away},
    })
    return {"format": "volley-live-capture", "version": 1, "match": match, "events": [], "chartData": []}


def open_empty(browser, viewport=None):
    page = browser.new_page(viewport=viewport or {"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.reload()
    return page, errors


def open_library(page, mode="library"):
    page.locator("#homeInsights").click()
    page.locator({"library": "#insightsMatchLibrary", "coach": "#insightsCoach", "spectator": "#insightsSpectator", "reports": "#insightsReports"}[mode]).click()


def seed_active(page):
    match = base_match()
    match.update({"id": "active-1", "status": "paused", "currentSet": 2, "updatedAt": "2026-11-24T07:00:00Z", "homeSetsWon": 1, "awaySetsWon": 1})
    events = [{"set": 2, "player": 3, "action": "attack", "result": "point", "winningTeam": "team1", "scoreA": 18, "scoreB": 16}]
    page.evaluate(
        """payload => {
          localStorage.setItem('volleyCapture.match.v1', JSON.stringify(payload.match));
          localStorage.setItem('volleyCapture.events.v1', JSON.stringify(payload.events));
          localStorage.setItem('volleyCapture.chartData.v1', '[]');
        }""", {"match": match, "events": events}
    )
    page.reload()


def test_empty_library_has_new_header_filters_and_disabled_actions(browser):
    page, errors = open_empty(browser)
    open_library(page)
    assert page.locator("#matchLibraryTitle").inner_text() == "MATCH LIBRARY"
    assert page.locator("#matchLibrarySubtitle").inner_text() == "Choose a match, then open a view."
    assert page.locator(".library-filters button").all_inner_texts() == ["All 0", "Live 0", "Finished 0"]
    assert "No matches yet." in page.locator("#matchLibraryList").inner_text()
    assert page.locator("[data-empty-import]").is_visible()
    assert page.locator(".library-action-bar button:disabled").count() == 3
    assert page.locator("#libraryLegend").is_hidden()
    assert "Cannes" not in page.locator("#matchLibraryScreen").inner_text()
    assert not errors
    page.close()


def test_live_match_is_one_selected_row_with_fixed_action_bar(browser):
    page, errors = open_empty(browser)
    seed_active(page)
    open_library(page, "coach")
    assert page.locator("#libraryAllCount").inner_text() == "1"
    assert page.locator("#libraryLiveCount").inner_text() == "1"
    assert page.locator(".library-row").count() == 1
    row = page.locator(".library-row")
    assert row.get_attribute("aria-selected") == "true"
    assert "Antibes" in row.inner_text() and "Nice" in row.inner_text()
    assert "1 – 1" in row.inner_text() and "Set 2 · 18–16" in row.inner_text()
    assert page.locator(".library-row .library-check").inner_text() == "✓"
    assert page.locator("#libraryOpenCoach").is_enabled()
    assert page.locator("#libraryOpenSpectator").is_enabled()
    assert page.locator("#libraryOpenReports").is_enabled()
    assert not errors
    page.close()


def test_finished_filter_includes_local_and_imported_matches(browser):
    page, errors = open_empty(browser)
    rows = [
        {"id": "finished", "raw": archive("finished", "Home", "Away", "2026-11-22T10:00:00Z"), "sourceName": "local.json", "sourceType": "finished"},
        {"id": "imported", "raw": archive("imported", "Import Home", "Import Away", "2026-11-21T10:00:00Z"), "sourceName": "import.json", "sourceType": "imported"},
    ]
    page.evaluate("rows => localStorage.setItem('volleyMatchHub.history.v1', JSON.stringify(rows))", rows)
    page.reload(); open_library(page)
    assert page.locator(".library-filters button").all_inner_texts() == ["All 2", "Live 0", "Finished 2"]
    page.locator("[data-library-filter=finished]").click()
    assert page.locator(".library-row").count() == 2
    assert "Home" in page.locator("#matchLibraryList").inner_text()
    assert "Import Home" in page.locator("#matchLibraryList").inner_text()
    page.locator(".library-row").nth(1).locator(".library-info").click()
    assert page.locator("#matchInfoDialog").is_visible()
    assert "Imported" in page.locator("#matchInfoFields").inner_text()
    assert "Read only" in page.locator("#matchInfoFields").inner_text()
    assert "import.json" in page.locator("#matchInfoFields").inner_text()
    assert not errors
    page.close()


def test_filter_and_selection_are_persisted_and_keyboard_accessible(browser):
    page, errors = open_empty(browser)
    rows = [
        {"id": "one", "raw": archive("one", "Alpha", "Beta", "2026-11-22T10:00:00Z"), "sourceName": "one.json", "sourceType": "finished"},
        {"id": "two", "raw": archive("two", "Gamma", "Delta", "2026-11-23T10:00:00Z"), "sourceName": "two.json", "sourceType": "finished"},
    ]
    page.evaluate("rows => localStorage.setItem('volleyMatchHub.history.v1', JSON.stringify(rows))", rows)
    page.reload(); open_library(page)
    page.locator("[data-library-filter=finished]").click()
    page.locator("#matchLibraryList").press("ArrowDown")
    selected = page.locator(".library-row.selected")
    assert "Alpha" in selected.inner_text()
    assert page.evaluate("JSON.parse(localStorage.getItem('vl.library.filter'))") == "finished"
    assert page.evaluate("JSON.parse(localStorage.getItem('vl.library.selectedId')).id") == "one"
    page.reload(); open_library(page)
    assert page.locator("[data-library-filter=finished]").get_attribute("aria-current") == "page"
    assert "Alpha" in page.locator(".library-row.selected").inner_text()
    assert not errors
    page.close()


def test_import_validation_duplicate_and_read_only_metadata_remain_available(browser):
    page, errors = open_empty(browser)
    open_library(page)
    page.locator("#matchLibraryFile").set_input_files({"name": "bad.json", "mimeType": "application/json", "buffer": b"{bad"})
    expect(page.locator("#matchLibraryStatus")).to_contain_text("Invalid JSON syntax")

    raw = archive("import-ok", "Imported", "Opponent", "2026-11-23T10:00:00Z")
    payload = json.dumps(raw).encode()
    page.locator("#matchLibraryFile").set_input_files({"name": "valid.json", "mimeType": "application/json", "buffer": payload})
    expect(page.locator("#matchLibraryStatus")).to_contain_text("read-only mode")
    assert page.locator("#libraryFinishedCount").inner_text() == "1"
    assert page.locator(".library-row.selected").count() == 1
    assert page.evaluate("JSON.parse(localStorage.getItem('vl.library.filter'))") == "all"

    page.locator("#matchLibraryFile").set_input_files({"name": "valid.json", "mimeType": "application/json", "buffer": payload})
    expect(page.locator("#matchLibraryStatus")).to_contain_text("already in the library")
    assert page.locator("#matchHubDuplicate").is_visible()
    assert page.locator("#matchHubImportCopy").is_visible()
    assert not errors
    page.close()


def test_each_mode_of_analyse_et_consultation_offers_its_own_actions(browser):
    """UI-LIBRARY-18: the card of the library offers the three actions, each other card one only."""
    page, errors = open_empty(browser)
    seed_active(page)
    expected = {
        "library": {"#libraryOpenCoach", "#libraryOpenSpectator", "#libraryOpenReports"},
        "coach": {"#libraryOpenCoach"},
        "spectator": {"#libraryOpenSpectator"},
        "reports": {"#libraryOpenReports"},
    }
    page.locator("#homeInsights").click()
    cards = {"library": "#insightsMatchLibrary", "coach": "#insightsCoach", "spectator": "#insightsSpectator", "reports": "#insightsReports"}
    for mode, visible in expected.items():
        page.locator(cards[mode]).click()
        shown = {sel for sel in ("#libraryOpenCoach", "#libraryOpenSpectator", "#libraryOpenReports") if page.locator(sel).is_visible()}
        assert shown == visible, (mode, shown)
        assert page.locator("#matchLibraryList").is_visible()
        page.locator("#matchLibraryBack").click()
    assert not errors
    page.close()


def test_selected_match_actions_keep_coach_spectator_and_reports_routes(browser):
    page, errors = open_empty(browser)
    seed_active(page); open_library(page, "coach")
    page.locator("#libraryOpenCoach").click()
    assert page.locator("#coachScreen").is_visible()
    assert page.locator("#coachLiveLabel").inner_text() == "LIVE · MATCH"
    page.locator("#coachScreen [data-coach-tab=home]").click()  # « ⌂ » on the Coach View home goes back to the library
    assert page.locator("#matchLibraryScreen").is_visible()
    # The « VUE COACH » mode offers the Coach view only (UI-LIBRARY): the reports have their own card.
    assert page.locator("#libraryOpenReports").is_hidden()
    page.locator("#matchLibraryBack").click()
    page.locator("#insightsReports").click()
    page.locator("#libraryOpenReports").click()
    assert page.locator("#matchReportDialog").is_visible()
    assert "READ ONLY" in page.locator("#matchReportText").inner_text()
    assert page.locator("#matchReportDialog .mh-dialog-actions button").all_inner_texts() == [
        "Match report (interactive HTML)", "PDF report (print)", "Export the player page",
        "Export the events (HTML)", "Export event CSV", "Export official JSON", "Close"
    ]
    assert not errors
    page.close()


def test_rows_keep_the_match_and_its_details_readable_at_narrow_phone_width(browser):
    page, errors = open_empty(browser, {"width": 360, "height": 800})
    rows = [{"id": "long", "raw": archive("long", "A very long home team name", "Another very long away team name", "2026-11-22T10:00:00Z"), "sourceName": "long.json", "sourceType": "finished"}]
    page.evaluate("rows => localStorage.setItem('volleyMatchHub.history.v1', JSON.stringify(rows))", rows)
    page.reload(); open_library(page)
    # Variant C: the match above, its details centred below; nothing runs out of the row.
    box = page.locator(".library-row").bounding_box()
    assert box and box["height"] <= 96
    assert page.locator(".library-row").evaluate("el => el.scrollWidth <= el.clientWidth")
    main, meta = page.locator(".library-main").bounding_box(), page.locator(".library-meta").bounding_box()
    assert meta["y"] >= main["y"] + main["height"] - 1
    assert "22/11" in page.locator(".library-meta").inner_text()
    assert not errors
    page.close()


def test_the_reference_match_is_a_match_of_the_library_like_any_other(browser):
    # The reference match is listed, read only, selectable and openable like any other match; without the file nothing is added.
    from helpers import ROOT

    reference = (ROOT / "statistics/data/match_demo_v4.json").read_text(encoding="utf-8")
    page, errors = open_empty(browser, {"width": 1180, "height": 820})
    # Served over file:// the fetch is blocked: the page answers the file under its address, as the site does.
    page.evaluate(
        "text => { window.fetch = url => String(url).includes('match_demo_v4.json')"
        " ? Promise.resolve(new Response(text, { status: 200 })) : Promise.reject(new Error('offline')); }",
        reference,
    )
    open_library(page)
    page.wait_for_timeout(500)
    assert page.locator(".library-row").count() == 1
    row = page.locator(".library-row")
    assert "Atlantique V4" in row.inner_text()
    # Selectable like any other: a tap selects it and the actions of the bar open it in the Coach View.
    row.first.click()
    assert row.first.get_attribute("aria-selected") == "true"
    assert page.locator("#libraryOpenCoach").is_enabled() and page.locator("#libraryOpenSpectator").is_enabled()
    page.locator("#libraryOpenCoach").click()
    page.wait_for_timeout(400)
    assert page.locator("#coachScreen").is_visible() or page.locator(".coach-screen").first.is_visible()
    # Opened again it is not added twice.
    page.reload()
    page.evaluate(
        "text => { window.fetch = url => Promise.resolve(new Response(text, { status: 200 })); }", reference
    )
    open_library(page)
    page.wait_for_timeout(500)
    assert page.locator(".library-row").count() == 1
    # Without the file: no match, no error.
    page.evaluate("() => { localStorage.clear(); }")
    page.reload()
    page.evaluate("() => { window.fetch = () => Promise.reject(new Error('offline')); }")
    open_library(page)
    page.wait_for_timeout(300)
    assert page.locator(".library-row").count() == 0
    assert not errors
    page.close()


def test_the_older_reference_copy_is_removed_and_a_changed_demo_match_replaces_the_stored_one(browser):
    # The device keeps the match: an older copy never hides the served file. A copy that carries the revision of the
    # served file (DEMO_REV) is up to date: the library no longer downloads nor compares it (audit lot F).
    from helpers import ROOT

    demo = (ROOT / "statistics/data/match_demo_v4.json").read_text(encoding="utf-8")
    older = json.loads(demo)
    older["events"] = older["events"][:20]
    reference = json.loads((ROOT / "statistics/data/match_record_reference.json").read_text(encoding="utf-8"))
    page, errors = open_empty(browser, {"width": 1180, "height": 820})
    page.evaluate(
        "([ref, old]) => localStorage.setItem('volleyMatchHub.history.v1', JSON.stringify(["
        "{id: ref.match.matchId, raw: ref, sourceName: 'match_record_reference.json', sourceType: 'imported'},"
        "{id: old.match.matchId, raw: old, sourceName: 'match_demo_v4.json', sourceType: 'imported', demoRev: 'old'}]))",
        [reference, older],
    )
    stored = (
        "() => Object.values(localStorage).map(v => { try { return JSON.parse(v) } catch (e) { return null } })"
        ".filter(Array.isArray).flat().filter(r => r && r.raw).map(r => [r.sourceName, r.raw.events.length])"
    )
    serve = (
        "text => { window.__demoFetches = 0; window.fetch = url => { window.__demoFetches += 1;"
        " return Promise.resolve(new Response(text, { status: 200 })); }; }"
    )
    full = [["match_demo_v4.json", len(json.loads(demo)["events"])]]
    page.evaluate(serve, demo)
    open_library(page)
    page.wait_for_timeout(600)
    assert page.evaluate(stored) == full
    assert page.locator(".library-row").count() == 1
    assert page.evaluate("window.__demoFetches") == 1
    # Opened again: the copy is up to date, nothing is downloaded.
    page.reload()
    page.evaluate(serve, demo)
    open_library(page)
    page.wait_for_timeout(400)
    assert page.evaluate(stored) == full
    assert page.locator(".library-row").count() == 1
    assert page.evaluate("window.__demoFetches") == 0
    assert not errors
    page.close()


def test_a_score_or_player_match_opens_in_the_spectator_view_only(browser):
    # Entry modes (docs/specs/UI-WIZARD.md): the Coach View and the reports need the FULL entry.
    page, errors = open_empty(browser)
    seed_active(page)
    page.evaluate(
        "() => { const m = JSON.parse(localStorage.getItem('volleyCapture.match.v1')); m.entryMode = 'SCORE';"
        " localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m)); }"
    )
    page.reload()
    open_library(page)
    assert page.locator("#libraryOpenSpectator").is_enabled()
    assert page.locator("#libraryOpenCoach").is_disabled()
    assert page.locator("#libraryOpenReports").is_disabled()
    page.locator(".library-row").dblclick()
    page.wait_for_timeout(300)
    assert page.locator("#coachScreen").is_hidden()
    assert not errors
