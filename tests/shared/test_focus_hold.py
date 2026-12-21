"""Focus of the dialogs built of plain elements (SYS-DESIGN-12, audit lot G): VolleyDom.holdFocus puts the focus on
the first control, keeps Tab and Shift+Tab inside the dialog, closes it on Escape and gives the focus back."""
from __future__ import annotations

from helpers import APP_URI

UI_LANGUAGE = "fr"

DIALOG = """() => {
  document.body.insertAdjacentHTML('beforeend',
    '<button id="opener">open</button>' +
    '<div id="dlg"><button id="first">a</button><input id="mid"><button id="last">b</button></div>');
  document.getElementById('opener').focus();
  window.__closed = 0;
  window.__hold = window.VolleyDom.holdFocus(
    () => document.getElementById('dlg'),
    () => { window.__closed += 1; document.getElementById('dlg').remove(); window.__hold.release(); });
}"""


def test_hold_focus_cycles_tab_closes_on_escape_and_gives_focus_back(browser):
    page = browser.new_page(viewport={"width": 1024, "height": 768})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.wait_for_function("() => window.VolleyDom && window.VolleyDom.holdFocus")
    page.evaluate(DIALOG)
    focused = "() => document.activeElement && document.activeElement.id"
    assert page.evaluate(focused) == "first"
    page.keyboard.press("Tab")
    page.keyboard.press("Tab")
    assert page.evaluate(focused) == "last"
    page.keyboard.press("Tab")
    assert page.evaluate(focused) == "first"
    page.keyboard.press("Shift+Tab")
    assert page.evaluate(focused) == "last"
    page.keyboard.press("Escape")
    assert page.evaluate("() => window.__closed") == 1
    assert page.evaluate(focused) == "opener"
    page.keyboard.press("Escape")
    assert page.evaluate("() => window.__closed") == 1
    assert errors == []
    page.close()
