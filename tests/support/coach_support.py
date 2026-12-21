"""Opening the Coach View on the reference match: from a replay file, from the stored match and its events, on the matrix."""
from capture_v1 import capture_v1
from helpers import APP_URI, page_errors


V1 = capture_v1()


LIVE_EVENTS = V1["events"][:-6]  # set 3 still being played (41 of 47 rallies), sets 1 and 2 complete


def open_coach(browser, viewport):
    page = browser.new_page(viewport=viewport)
    errors = page_errors(page)
    page.goto(APP_URI)
    page.evaluate(
        "raw => { localStorage.clear(); sessionStorage.clear();"
        " sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw)); }",
        V1,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(150)
    return page, errors


def open_coach_events(browser, events, timeouts=None):
    page = browser.new_page(viewport={"width": 1180, "height": 820})
    errors = page_errors(page)
    page.goto(APP_URI)
    page.evaluate(
        "([m, ev, to]) => { localStorage.clear(); sessionStorage.clear();"
        " if (m) { localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev)); }"
        " if (to) localStorage.setItem('volleyCapture.timeouts.v1', JSON.stringify({ matchId: m.id, timeouts: to })); }",
        [V1["match"] if events is not None else None, events, timeouts],
    )
    page.reload()
    page.wait_for_timeout(200)
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(150)
    return page, errors


def open_matrix(browser, viewport=None, events=LIVE_EVENTS, window="10"):
    page = browser.new_page(viewport=viewport or {"width": 1180, "height": 820})
    errors = page_errors(page)
    page.goto(APP_URI)
    page.evaluate(
        "([m, ev]) => { localStorage.clear(); sessionStorage.clear();"
        " localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev)); }",
        [V1["match"], events],
    )
    page.reload()
    page.wait_for_timeout(200)
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(100)
    page.locator('[data-coach-tab="matrix"]').click()
    page.wait_for_timeout(100)
    # « Tout le set » by default (REQ5); most checks run on the 10 most recent rallies.
    assert page.locator("[data-matrix-window]").input_value() == "all"
    if window:
        page.locator("[data-matrix-window]").select_option(window)
        page.wait_for_timeout(100)
    return page, errors


def open_replay(browser, raw, viewport=None):
    page = browser.new_page(viewport=viewport or {"width": 1180, "height": 820})
    errors = page_errors(page)
    page.goto(APP_URI)
    page.evaluate(
        """raw => {
          localStorage.clear(); sessionStorage.clear();
          sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw));
          sessionStorage.setItem('volleyAnalysis.replay.source.v1', 'acceptance.json');
        }""",
        raw,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.locator('[data-coach-tab="live-court"]').click()
    return page, errors
