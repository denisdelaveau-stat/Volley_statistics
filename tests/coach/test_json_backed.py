"""UI-COACH-08: a value of the Coach View rebuilt from a Capture v1 is marked `data-json-backed="false"`; the unified
document of the reference match, which holds the contacts, marks its values `true`."""
from capture_v1 import capture_v1
from helpers import APP_URI, open_reference


def _backed(page):
    return page.evaluate("[...document.querySelectorAll('#coachContent [data-json-backed]')].map(e => e.dataset.jsonBacked)")


def test_values_rebuilt_from_a_capture_v1_are_marked_not_json_backed(browser):
    page, errors = open_reference(browser)
    page.evaluate("window.VolleyCoach.open('overview')")
    page.wait_for_timeout(150)
    unified = _backed(page)
    assert unified and "true" in unified
    page.close()
    page = browser.new_page(viewport={"width": 1180, "height": 820})
    page.goto(APP_URI)
    page.evaluate(
        "raw => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw)); }",
        capture_v1(),
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open('overview')")
    page.wait_for_timeout(150)
    rebuilt = _backed(page)
    assert rebuilt and "false" in rebuilt
    assert "false" in rebuilt and rebuilt.count("false") > unified.count("false")
    assert errors == []
    page.close()
