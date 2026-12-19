"""Room of the device for the Match Library (js/library-storage.js, audit D4, mock-up C): a banner from 80 % of the
room, a sheet to export then delete the oldest matches or to choose them, the current match never deleted."""
from __future__ import annotations

import json

from helpers import APP_URI, base_match

HISTORY = "volleyMatchHub.history.v1"


def archive(match_id, home, away, date):
    match = base_match()
    match.update({"id": match_id, "name": f"{home}_vs_{away}", "status": "completed", "matchDate": date,
                  "updatedAt": date, "homeSetsWon": 3, "awaySetsWon": 1,
                  "team": {**match["team"], "name": home}, "opponent": {"name": away}})
    return {"format": "volley-live-capture", "version": 1, "match": match, "events": [], "chartData": []}


def rows():
    # Newest first, as the library writes them.
    games = [("m3", "Antibes", "Nice", "2026-12-18"), ("m2", "Antibes", "Cannes", "2026-12-10"),
             ("m1", "Antibes", "Grasse", "2026-12-01")]
    return [{"id": i, "raw": archive(i, h, a, d), "sourceName": i + ".json", "sourceType": "imported",
             "importedAt": d, "updatedAt": d} for i, h, a, d in games]


def open_library(browser, filler=0):
    page = browser.new_page(viewport={"width": 390, "height": 844}, accept_downloads=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        """p => {
          localStorage.clear(); sessionStorage.clear();
          localStorage.setItem(p.key, JSON.stringify(p.rows));
          if (p.filler) localStorage.setItem('test.filler', 'x'.repeat(p.filler));
        }""", {"key": HISTORY, "rows": rows(), "filler": filler})
    page.reload()
    page.locator("#homeInsights").click()
    page.locator("#insightsMatchLibrary").click()
    page.wait_for_selector("#matchLibraryList .library-row")
    return page, errors


def history_ids(page):
    return [r["id"] for r in json.loads(page.evaluate("localStorage.getItem(%r)" % HISTORY))]


def test_no_banner_while_the_device_has_room(browser):
    page, errors = open_library(browser)
    assert page.locator("#libraryStorageBanner").is_hidden()
    assert errors == []


def test_from_80_percent_the_banner_says_the_device_is_almost_full(browser):
    page, errors = open_library(browser, filler=4_100_000)
    banner = page.locator("#libraryStorageBanner")
    assert banner.is_visible()
    assert "Appareil presque plein" in banner.inner_text()
    assert "4,1 Mo sur les 5,0 Mo" in banner.inner_text()
    box = banner.bounding_box()
    assert box["width"] <= 390 and box["x"] >= 0
    assert errors == []


def test_choosing_the_matches_deletes_only_those_from_the_device(browser):
    page, errors = open_library(browser, filler=4_100_000)
    page.locator("#libraryStorageBanner [data-storage-open]").click()
    sheet = page.locator("#libraryStorageDialog")
    assert sheet.is_visible() and "3 matchs" in sheet.inner_text()
    page.locator("[data-storage-step='choose']").click()
    go = page.locator("[data-storage-go]")
    assert go.is_disabled()
    page.locator("[data-storage-pick='m2']").check()
    assert go.inner_text() == "Supprimer (1)"
    go.click()
    assert sheet.is_hidden()
    assert history_ids(page) == ["m3", "m1"]
    assert page.locator("#matchLibraryList .library-row").count() == 2
    assert errors == []


def test_export_then_delete_downloads_each_oldest_match_as_its_own_file(browser):
    # Enough filler that freeing room down to 60 % takes the two oldest matches.
    page, errors = open_library(browser, filler=4_100_000)
    page.evaluate("VolleyLibraryStorage.open('near')")
    page.locator("[data-storage-step='export']").click()
    picked = page.locator("[data-storage-pick]:checked")
    assert picked.count() == 3, "the filler cannot be freed: every match of the library is proposed"
    page.locator("[data-storage-pick='m3']").uncheck()
    with page.expect_download() as first:
        page.locator("[data-storage-go]").click()
    assert first.value.suggested_filename.endswith(".json")
    page.wait_for_timeout(300)
    assert history_ids(page) == ["m3"]
    assert errors == []


def test_a_failed_save_opens_the_sheet_and_keeps_the_current_match(browser):
    # « Enregistrer et commencer un autre » with a full storage: the current match stays, the sheet offers to free room.
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        """match => {
          localStorage.clear(); sessionStorage.clear();
          localStorage.setItem('volleyCapture.match.v1', JSON.stringify(match));
          localStorage.setItem('volleyCapture.events.v1', '[]');
          localStorage.setItem('volleyCapture.chartData.v1', '[]');
        }""", base_match(()))
    page.reload()
    page.click("#homeSetupCapture")
    page.click("#setupMatchCapture")
    page.click("#homeNew")
    page.evaluate(
        """() => {
          const original = Storage.prototype.setItem;
          Storage.prototype.setItem = function (key, value) {
            if (key === 'volleyMatchHub.history.v1') throw new DOMException('full', 'QuotaExceededError');
            return original.call(this, key, value);
          };
        }""")
    page.click("#matchHubSaveStart")
    sheet = page.locator("#libraryStorageDialog")
    sheet.wait_for(state="visible")
    assert "Plus de place sur l’appareil" in sheet.inner_text()
    assert "Le match en cours est conservé" in sheet.inner_text()
    assert page.evaluate("localStorage.getItem('volleyCapture.match.v1')") is not None
    page.locator("[data-storage-close]").click()
    assert sheet.is_hidden()
    assert errors == []
