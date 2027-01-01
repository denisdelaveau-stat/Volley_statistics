"""Long words of the 9 languages on an iPhone 13 (SYS-I18N-24): the title of the match library never runs under
« Importer », no count of its filters is cut, and the last tab of the Spectator View does not touch the edge of the bar."""
import library_support as lib
import pytest
from conftest import LanguageBrowser
from spectator_support import archive_v1, open_spectator

LANGUAGES = ("fr", "en", "de", "it", "es", "pl", "el", "tr", "nl")
IPHONE_13 = {"width": 390, "height": 844}
TEXT_BOX = """e => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect();
  return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; }"""


@pytest.fixture(params=LANGUAGES)
def phone(request, _chromium):
    wrapper = LanguageBrowser(_chromium, request.param)
    yield wrapper
    wrapper.close_opened()


def test_the_library_title_and_filters_fit(phone):
    page, errors = lib.open_library(phone, extra=lib.SHARE)
    title = page.locator("#matchLibraryTitle").evaluate(TEXT_BOX)
    button = page.locator("#matchLibraryImport").bounding_box()
    assert title["right"] <= button["x"], ("the title runs under the import button", title, button)
    cut = page.evaluate("""() => [...document.querySelectorAll('.library-filters button')]
      .filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.innerText)""")
    assert cut == [], "a filter is cut"
    bar = page.locator(".library-filters").bounding_box()
    last = page.locator("#libraryFinishedCount").bounding_box()
    assert last["x"] + last["width"] <= bar["x"] + bar["width"], "the last count is cut"
    assert errors == []


def test_the_last_spectator_tab_keeps_a_margin(phone):
    page, errors = open_spectator(phone, archive_v1(), IPHONE_13)
    bar = page.locator(".spectator-nav").bounding_box()
    tabs = page.locator(".spectator-nav [data-tab]:visible")
    boxes = [tabs.nth(i).evaluate(TEXT_BOX) for i in range(tabs.count())]
    assert len(boxes) >= 4
    assert bar["x"] + bar["width"] - boxes[-1]["right"] >= 4, "the last tab touches the edge"
    assert all(a["right"] < b["left"] for a, b in zip(boxes, boxes[1:])), "two tabs touch"
    assert errors == []
