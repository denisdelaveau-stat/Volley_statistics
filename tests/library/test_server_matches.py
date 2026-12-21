"""Matches of the server in the Match Library (slice A2, variant C): one list, a cloud mark, a copy downloaded on opening."""
from library_support import open_library


def rows(page):
    return page.locator("[data-library-row]")


def test_server_matches_appear_in_the_one_list_with_a_cloud_mark(browser):
    page, errors = open_library(browser)
    assert rows(page).count() == 2
    assert page.locator('[data-library-row][data-source="server"]').count() == 2
    text = page.locator("#matchLibraryList").inner_text()
    assert "Nice" in text and "Cannes" in text
    assert page.locator(".library-row .library-cloud").count() == 2 and "serveur" in text
    assert page.locator("#libraryServerRefresh").is_visible()
    assert page.locator('[data-library-filter="live"]').inner_text().strip().endswith("1")
    assert errors == []


def test_signed_out_there_is_no_server_list_and_no_refresh_button(browser):
    page, errors = open_library(browser, signed_in=False)
    assert rows(page).count() == 0
    assert page.locator("#libraryServerRefresh").is_hidden()
    assert errors == []


def test_opening_a_server_match_downloads_a_copy_kept_on_the_device(browser):
    page, errors = open_library(browser)
    page.locator('[data-library-row][data-id="server_srv-1"]').click()
    page.locator("#libraryOpenCoach").click()
    page.wait_for_timeout(600)
    history = page.evaluate("JSON.parse(localStorage.getItem('volleyMatchHub.history.v1') || '[]')")
    assert len(history) == 1
    copy = history[0]
    assert copy["sourceType"] == "server"
    assert copy["raw"]["match"]["id"] == "match_dev1"
    assert copy["raw"]["events"][0]["eventId"] == "a1"
    assert copy["raw"]["serverSequence"] == 3
    assert errors == []


def test_signing_out_removes_the_server_copies_but_keeps_local_matches(browser):
    local = [
        {
            "id": "local_1",
            "sourceName": "Completed local match",
            "sourceType": "finished",
            "raw": {
                "format": "volley-live-capture", "version": 1,
                "match": {"id": "local_1", "status": "completed", "team": {"name": "Mine"}, "opponent": {"name": "Other"}},
                "events": [], "chartData": [],
            },
        }
    ]
    page, errors = open_library(browser, local_history=local)
    page.locator('[data-library-row][data-id="server_srv-1"]').click()
    page.locator("#libraryOpenCoach").click()
    page.wait_for_timeout(600)
    page.evaluate("window.VolleyMatchHub.openLibrary('library', 'insights')")
    page.wait_for_timeout(300)
    assert page.evaluate("JSON.parse(localStorage.getItem('volleyMatchHub.history.v1')).length") == 2
    page.evaluate("window.VolleyAccount.signOut()")
    page.wait_for_timeout(400)
    history = page.evaluate("JSON.parse(localStorage.getItem('volleyMatchHub.history.v1'))")
    assert [row["id"] for row in history] == ["local_1"]
    assert page.evaluate("localStorage.getItem('volleyLive.serverMatches.v1')") is None
    assert errors == []


def test_a_match_already_on_the_device_is_not_listed_twice(browser):
    local = [
        {
            "id": "match_dev1",
            "sourceName": "Completed local match",
            "sourceType": "finished",
            "raw": {
                "format": "volley-live-capture",
                "version": 1,
                "match": {
                    "id": "match_dev1", "status": "completed", "team": {"name": "Antibes U18"}, "opponent": {"name": "Nice"},
                    "capture": {"mode": "synchronized", "serverMatchId": "srv-1"},
                },
                "events": [], "chartData": [],
            },
        }
    ]
    page, errors = open_library(browser, local_history=local)
    assert rows(page).count() == 2, "the local copy and the other server match, not three"
    assert page.locator('[data-library-row][data-id="server_srv-1"]').count() == 0
    assert errors == []


def test_refresh_offline_keeps_the_last_list_and_says_so(browser):
    page, errors = open_library(browser)
    page.evaluate("window.__listFails = true")
    page.locator("#libraryServerRefresh").click()
    page.wait_for_timeout(300)
    assert "indisponible" in page.locator("#matchLibraryStatus").inner_text()
    assert rows(page).count() == 2
    assert errors == []
