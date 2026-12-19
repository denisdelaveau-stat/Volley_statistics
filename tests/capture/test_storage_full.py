"""Capture with a full storage (audit lot B-3): a point or a substitution that cannot be written is never lost in
silence. The capture says so (« Enregistrement impossible : plus de place sur l’appareil »), keeps the selection, and a
second tap once there is room records the point once; the capture never stays blocked."""
from __future__ import annotations

from helpers import events
from capture_support import open_runtime

# From the n-th write of the capture journal on (1 = the next one), every write fails like a full storage.
FULL = """n => {
  const original = Storage.prototype.setItem;
  window.__failFrom = n; window.__writes = 0;
  Storage.prototype.setItem = function (key, value) {
    if (key === 'volleyCapture.events.v1') {
      window.__writes++;
      if (window.__failFrom && window.__writes >= window.__failFrom) {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      }
    }
    return original.call(this, key, value);
  };
}"""


def choose(page, author="3", action="attack"):
    page.locator(f'[data-runtime-author="{author}"]').click()
    page.locator(f'[data-runtime-action="{action}"]').click()


def tap_result(page, result="point"):
    page.locator(f'[data-runtime-result="{result}"]').click()
    page.wait_for_timeout(600)


def chart_data(page):
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.chartData.v1') || '[]')")


def test_a_refused_point_is_said_kept_selected_then_recorded_once(browser):
    page, errors = open_runtime(browser, "FOCUS")
    page.evaluate(FULL, 1)
    choose(page)
    tap_result(page)
    assert events(page) == [] and chart_data(page) == []
    alert = page.locator(".runtime-error[role=alert]")
    assert alert.inner_text().strip() == "Enregistrement impossible : plus de place sur l’appareil"
    assert page.evaluate("VLRuntimeInput.getState()")["stage"] == "result", "the selection is kept"
    page.evaluate("window.__failFrom = 0")
    tap_result(page)
    saved = events(page)
    assert [e["scoreAfter"] for e in saved] == [{"home": 1, "away": 0}], "one tap, one point"
    assert len(chart_data(page)) == 1
    assert errors == []


def test_a_failure_after_the_point_is_written_never_blocks_the_capture(browser):
    page, errors = open_runtime(browser, "FOCUS")
    page.evaluate(FULL, 2)
    choose(page)
    tap_result(page)
    assert len(events(page)) == 1
    assert page.evaluate("VLRuntimeInput.getState()")["pending"] is False
    page.evaluate("window.__failFrom = 0")
    choose(page, "4")
    tap_result(page)
    assert [e["scoreAfter"] for e in events(page)] == [{"home": 1, "away": 0}, {"home": 2, "away": 0}]
    assert errors == []


def test_a_refused_substitution_keeps_the_sheet_and_the_previous_line_up(browser):
    page, errors = open_runtime(browser, "FOCUS")
    page.evaluate(FULL, 1)
    page.locator("[data-runtime-sub-open]").click()
    page.locator("[data-sub-out]").first.click()
    page.locator("[data-sub-in]").first.click()
    page.wait_for_timeout(150)
    assert page.locator(".runtime-subs-error").inner_text().strip() == (
        "Enregistrement impossible : plus de place sur l’appareil"
    )
    assert page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.match.v1')).subs || []") == []
    assert events(page) == []
    assert errors == []

