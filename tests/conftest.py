from pathlib import Path
import sys
import pytest
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent / "support"))
from helpers import CHROMIUM

LANGUAGE_KEY = "volleyLive.language.v1"
ROLE_KEY = "volleyLive.role.v1"


@pytest.fixture(scope="session")
def _playwright():
    with sync_playwright() as playwright:
        yield playwright


@pytest.fixture(scope="session")
def _chromium(_playwright):
    executable_path = CHROMIUM if CHROMIUM and Path(CHROMIUM).exists() else None
    instance = _playwright.chromium.launch(executable_path=executable_path, headless=True)
    yield instance
    instance.close()


class LanguageBrowser:
    """Chromium browser whose new pages open the app in a given interface language.

    French is the app default: nothing is written. For another language, the choice is written to localStorage
    after the first navigation and before every reload, unless the page already stored one (so a test can still
    switch the language from Settings). It is written the way the tests write their own data, never from an init
    script: a localStorage access at document start made the data a test writes just before a reload get lost,
    intermittently, on the Linux CI."""

    def __init__(self, browser, language, role="admin"):
        self._browser = browser
        self._language = language
        self._role = role

    def _store_if_missing(self, page, key, value):
        return page.evaluate(
            "([key, value]) => { if (localStorage.getItem(key)) return false;"
            " localStorage.setItem(key, JSON.stringify(value)); return true; }",
            [key, value],
        )

    def _store_language(self, page):
        stored = False
        # The role of the tests is ADMIN (every card of the home) unless a module sets ROLE = "coach" and so on, or
        # ROLE = None for the tests of the role itself; the default role of the app is COACH.
        if self._role:
            stored = self._store_if_missing(page, ROLE_KEY, self._role) or stored
        if self._language and self._language != "fr":
            stored = self._store_if_missing(page, LANGUAGE_KEY, self._language) or stored
        return stored

    def new_page(self, *args, **kwargs):
        page = self._browser.new_page(*args, **kwargs)
        if (not self._language or self._language == "fr") and not self._role:
            return page
        goto, reload = page.goto, page.reload

        def goto_in_language(*a, **k):
            response = goto(*a, **k)
            if self._store_language(page):
                response = reload()
            return response

        def reload_in_language(*a, **k):
            self._store_language(page)
            return reload(*a, **k)

        page.goto, page.reload = goto_in_language, reload_in_language
        return page

    def __getattr__(self, name):
        return getattr(self._browser, name)


@pytest.fixture
def browser(_chromium, request):
    """Each test module may set UI_LANGUAGE = "en" or "fr" (French, the app default, when omitted).
    UI_LANGUAGE = None leaves the language untouched (tests of the language choice itself)."""
    return LanguageBrowser(
        _chromium, getattr(request.module, "UI_LANGUAGE", "fr"), getattr(request.module, "TEST_ROLE", "admin")
    )


@pytest.fixture(autouse=True)
def _visual_baseline_differences():
    """A test that compares screenshots fails at its end with every difference (tests/support/visual.py)."""
    from visual import take_failures

    take_failures()
    yield
    found = take_failures()
    if found:
        pytest.fail("Visual baselines differ:\n" + "\n".join(found), pytrace=False)
