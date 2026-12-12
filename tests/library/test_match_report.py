"""Match report generation (UI-REPORTS-GENERATION) from « Rapports de match »: interactive HTML report built from one
model, readable without network, PDF through the browser print, player page alone, error when nothing is recorded."""
import json

from helpers import APP_URI, ROOT
from capture_v1 import capture_v1

V1 = capture_v1()


def open_reports(browser, events):
    page = browser.new_page(viewport={"width": 1180, "height": 820}, accept_downloads=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "([m, ev]) => { localStorage.clear(); sessionStorage.clear();"
        " localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev));"
        " localStorage.setItem('volleyCapture.chartData.v1', '[]'); }",
        [V1["match"], events],
    )
    page.reload()
    page.locator("#homeInsights").click()
    page.locator("#insightsReports").click()
    page.locator("#libraryOpenReports").click()
    assert page.locator("#matchReportDialog").is_visible()
    return page, errors


def test_full_report_pdf_and_player_page(browser):
    page, errors = open_reports(browser, V1["events"])
    assert page.locator("#matchReportFull").is_enabled()
    with page.expect_download() as download:
        page.locator("#matchReportFull").click()
    assert download.value.suggested_filename == "VolleyForesight_Report_2015-01-25_Braslovce_vs_Nova_KBM_Branik.html"
    html = open(download.value.path(), encoding="utf-8").read()
    # Open the file alone: content without network, scope toggle, player link.
    report = browser.new_page(viewport={"width": 1180, "height": 820})
    requests = []
    report.on("request", lambda r: requests.append(r.url))
    report.set_content(html)
    assert report.locator("h1").inner_text() == "Rapport de fin de match"
    assert report.locator('[data-figure-id="match.setsWon"]').inner_text() == "3 – 0"
    assert report.locator(".takeaways li").count() == 4  # what the rules say on this match (at most 5)
    report.locator('[data-scope-btn="set2"]').click()
    assert report.locator('[data-scope-block][data-scope="set2"]').is_visible()
    assert not report.locator('[data-scope-block][data-scope="match"]').is_visible()
    report.locator("#position-filter").select_option("oh")
    assert report.locator("#players-table tbody tr:not([hidden])").count() == 4
    assert report.locator('#players-table tfoot td[data-col="2"]').inner_text() == "21"
    assert report.locator("article.player").count() == 10
    assert all(u.startswith("about:") or u.startswith("data:") for u in requests)
    report.close()
    # PDF: the report opens in a new window on its print dialog.
    with page.expect_popup() as popup:
        page.locator("#matchReportPdf").click()
    assert popup.value.url.endswith("#print")
    popup.value.close()
    # Player page: this player only.
    page.locator("#matchReportPlayer").select_option("15")
    with page.expect_download() as download:
        page.locator("#matchReportPlayerBtn").click()
    assert download.value.suggested_filename == "VolleyForesight_Player_2015-01-25_15_ANJA_HRIBERNIK_97.html"
    player = open(download.value.path(), encoding="utf-8").read()
    assert 'id="player-15"' in player and 'id="player-9"' not in player and "MARKOVIČ" not in player.upper()
    assert errors == []
    page.close()


def test_no_action_recorded_disables_the_report(browser):
    page, errors = open_reports(browser, [])
    assert page.locator("#matchReportFull").is_disabled()
    assert page.locator("#matchReportPdf").is_disabled()
    assert "Aucun match chargé" in page.locator("#matchReportStatus").inner_text()
    assert errors == []
    page.close()
