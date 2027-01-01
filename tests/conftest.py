from pathlib import Path
import re
import sys
import pytest
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent / "support"))
from helpers import CHROMIUM
import js_coverage

BLANK_URI = (Path(__file__).resolve().parent / "support" / "blank.html").as_uri()
LANGUAGE_KEY = "volleyLive.language.v1"
ROLE_KEY = "volleyLive.role.v1"
# The build ships the publishable key of the server (js/sync-config.js, S01). The tests stay in local mode unless they
# set their own server (a stub at x.supabase.co): this init script blanks the built-in key, so no test reaches the
# real project. It touches no storage (see LanguageBrowser). TEST_SYS opens its own contexts and keeps the key.
_BUILT_IN_KEY = re.search(
    r"var KEY = '([^']*)'", (Path(__file__).resolve().parent.parent / "js" / "sync-config.js").read_text(encoding="utf-8")
).group(1)
LOCAL_MODE_SCRIPT = (
    "(() => { let v; Object.defineProperty(window, 'VolleySyncConfig', { configurable: true,"
    " get: () => v, set: (c) => { v = c && c.key === %r ? { url: c.url, key: '' } : c; } }); })();" % _BUILT_IN_KEY
)


def french_device(browser):
    """Without a language chosen in Settings, the app follows the language of the device (SYS-I18N-12), and Playwright
    reports « en-US »: every page and context of the tests gets a French device unless the test names another locale."""
    new_context, new_page = browser.new_context, browser.new_page

    def context_in_french(*args, **kwargs):
        kwargs.setdefault("locale", "fr-FR")
        return new_context(*args, **kwargs)

    def page_in_french(*args, **kwargs):
        kwargs.setdefault("locale", "fr-FR")
        return new_page(*args, **kwargs)

    browser.new_context, browser.new_page = context_in_french, page_in_french
    return browser


@pytest.fixture(scope="session")
def _playwright():
    with sync_playwright() as playwright:
        yield playwright


@pytest.fixture(scope="session")
def _chromium(_playwright):
    executable_path = CHROMIUM if CHROMIUM and Path(CHROMIUM).exists() else None
    instance = _playwright.chromium.launch(executable_path=executable_path, headless=True)
    yield french_device(instance)
    instance.close()


class LanguageBrowser:
    """Chromium browser whose new pages open the app in a given interface language.

    French is the app default: nothing is written. For another language, the choice is written to localStorage
    before the first load of a page of the app (on tests/support/blank.html, same file:// origin), after the first
    navigation to any other page, and before every reload, unless the page already stored one (so a test can still
    switch the language from Settings). It is written the way the tests write their own data, never from an init
    script: a localStorage access at document start made the data a test writes just before a reload get lost,
    intermittently, on the Linux CI."""

    def __init__(self, browser, language, role="admin"):
        self._browser = browser
        self._language = language
        self._role = role
        self._opened = []  # pages and contexts of the test, closed at its end (fixture browser)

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

    # The pages carry a Content-Security-Policy that refuses eval (SYS-SEC-14), and Playwright evaluates the string
    # conditions of wait_for_function with eval in the page: the functional tests drive the page with the policy
    # bypassed; tests/shared/test_csp.py opens every page with the real policy (bypass_csp=False) and fails on any
    # violation.
    def new_page(self, *args, **kwargs):
        kwargs.setdefault("bypass_csp", True)
        page = self._browser.new_page(*args, **kwargs)
        page.add_init_script(LOCAL_MODE_SCRIPT)
        self._opened.append(page)
        if js_coverage.enabled():
            _measure(page)
        if (not self._language or self._language == "fr") and not self._role:
            return page
        goto, reload = page.goto, page.reload

        def goto_in_language(url, *a, **k):
            # The first page of the app (file://) opened in a new page gets its role and language before its first
            # load: they are written on an empty page of the same origin (tests/support/blank.html), which saves one
            # full start of the app per test. Any later navigation keeps the reload (a link that only changes the
            # #fragment must still start the app again).
            if str(url).startswith("file:") and not page.url.startswith("file:"):
                goto(BLANK_URI)
                self._store_language(page)
                return goto(url, *a, **k)
            response = goto(url, *a, **k)
            if self._store_language(page):
                response = reload()
            return response

        def reload_in_language(*a, **k):
            self._store_language(page)
            return reload(*a, **k)

        page.goto, page.reload = goto_in_language, reload_in_language
        return page

    def new_context(self, *args, **kwargs):
        kwargs.setdefault("bypass_csp", True)
        context = self._browser.new_context(*args, **kwargs)
        context.add_init_script(LOCAL_MODE_SCRIPT)
        self._opened.append(context)
        if js_coverage.enabled():
            new_page_of_context, close_context = context.new_page, context.close

            def measured_page(*a, **k):
                return _measure(new_page_of_context(*a, **k))

            def close_measured(*a, **k):
                for page in context.pages:
                    js_coverage.forget(page)
                return close_context(*a, **k)

            context.new_page, context.close = measured_page, close_measured
        return context

    def close_opened(self):
        """Closes what the test opened and left open: each worker keeps one Chromium for the whole run, so a page left
        open would keep its context, its app and its timers alive until the end."""
        for item in reversed(self._opened):
            try:
                if js_coverage.enabled() and hasattr(item, "goto"):
                    js_coverage.forget(item)
                item.close()
            except Exception:  # already closed by the test, or the browser is gone
                pass
        self._opened.clear()

    def __getattr__(self, name):
        return getattr(self._browser, name)


def _measure(page):
    """JavaScript coverage (VH_COVERAGE, tests/support/js_coverage.py): started before the first load, taken before
    each navigation, reload and close, so what a page ran is kept when it leaves its document."""
    js_coverage.start(page)
    goto, reload, close = page.goto, page.reload, page.close

    def goto_measured(*a, **k):
        js_coverage.collect(page)
        return goto(*a, **k)

    def reload_measured(*a, **k):
        js_coverage.collect(page)
        return reload(*a, **k)

    def close_measured(*a, **k):
        js_coverage.forget(page)
        return close(*a, **k)

    page.goto, page.reload, page.close = goto_measured, reload_measured, close_measured
    return page


def pytest_sessionfinish(session):
    js_coverage.dump(getattr(session.config, "workerinput", {}).get("workerid", "main"))


@pytest.fixture
def browser(_chromium, request):
    """Each test module may set UI_LANGUAGE = "en" or "fr" (French, the app default, when omitted).
    UI_LANGUAGE = None leaves the language untouched (tests of the language choice itself)."""
    wrapper = LanguageBrowser(
        _chromium, getattr(request.module, "UI_LANGUAGE", "fr"), getattr(request.module, "TEST_ROLE", "admin")
    )
    yield wrapper
    wrapper.close_opened()


@pytest.fixture(autouse=True)
def _visual_baseline_differences():
    """A test that compares screenshots fails at its end with every difference (tests/support/visual.py)."""
    from visual import take_failures

    take_failures()
    yield
    found = take_failures()
    if found:
        pytest.fail("Visual baselines differ:\n" + "\n".join(found), pytrace=False)

# CI shards (SYS-QA-21): « --shard I/N » keeps the test files whose rank, in a stable order, is I modulo N, so that N
# runners share the suite without a test running twice or being left out. Whole files stay together (their fixtures).
def pytest_addoption(parser):
    parser.addoption("--shard", default=None, help="I/N: run only the I-th of N shares of the test files (0-based)")


def pytest_collection_modifyitems(config, items):
    shard = config.getoption("--shard")
    if not shard:
        return
    index, count = (int(x) for x in shard.split("/"))
    files = sorted({item.nodeid.split("::")[0] for item in items})
    sizes = {}
    for item in items:
        f = item.nodeid.split("::")[0]
        sizes[f] = sizes.get(f, 0) + 1
    # Greedy balance by number of tests: the largest file first, to the share with the fewest tests.
    load = [0] * count
    owner = {}
    for f in sorted(files, key=lambda f: (-sizes[f], f)):
        k = load.index(min(load))
        owner[f] = k
        load[k] += sizes[f]
    kept = [item for item in items if owner[item.nodeid.split("::")[0]] == index]
    dropped = [item for item in items if owner[item.nodeid.split("::")[0]] != index]
    if dropped:
        config.hook.pytest_deselected(items=dropped)
    items[:] = kept


@pytest.fixture
def browser_in(_chromium):
    """browser_in("de"): the browser of a test that goes through several interface languages."""
    opened = []

    def open_in(language, role="admin"):
        opened.append(LanguageBrowser(_chromium, language, role))
        return opened[-1]

    yield open_in
    for wrapper in opened:
        wrapper.close_opened()
