"""The public pages in the 9 languages (SYS-I18N-17): connexion, rejoindre, club-request, aide and privacy open in the
language asked (?lang=), every English block is replaced, nothing spills out of an iPhone 13. The texts themselves
are checked by tests/unit/page-i18n.test.js."""
import pytest

from helpers import ROOT

UI_LANGUAGE = None
TEST_ROLE = None
PAGES = ["connexion.html", "rejoindre.html", "club-request.html", "aide.html", "privacy.html"]
CODES = ["de", "it", "es", "pl", "el", "tr", "nl"]
STUB = ("window.supabase = { createClient: function () { return { rpc: function () { return Promise.resolve({ data: null, error: null }); },"
        " auth: { getSession: function () { return Promise.resolve({ data: { session: null } }); },"
        " onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; } } }; } };")


@pytest.mark.parametrize("code", CODES)
def test_each_public_page_opens_in_the_language_and_fits_an_iphone_13(browser, code):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/vendor/supabase/supabase.js", lambda r: r.fulfill(content_type="text/javascript", body=STUB))
    for name in PAGES:
        page.goto((ROOT / name).as_uri() + "?lang=" + code)
        page.wait_for_timeout(250)
        assert page.evaluate("document.documentElement.lang") == code, name
        left = page.evaluate("""() => [...document.querySelectorAll('body [lang="en"]')]
            .filter(e => !e.parentElement.closest('[lang="en"]')).map(e => e.textContent.trim().slice(0, 50))""")
        assert left == [], (name, left)
        assert page.evaluate("document.documentElement.scrollWidth <= 390"), name
    assert errors == []
    page.close()


def open_page(browser, name, query=""):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/vendor/supabase/supabase.js", lambda r: r.fulfill(content_type="text/javascript", body=STUB))
    page.goto((ROOT / name).as_uri() + query)
    page.wait_for_timeout(200)
    return page, errors


# SYS-I18N-18 (variant A, product owner 2026-12-31): one pill « flag + code ▾ » and a menu of the 9 languages.
def test_the_pill_opens_the_9_languages_and_a_choice_reopens_the_page_and_stays(browser):
    page, errors = open_page(browser, "club-request.html", "?lang=tr&x=1#top")
    pill = page.locator(".lang-pill")
    assert pill.inner_text().replace("\n", " ").strip() == "TR ▾" and pill.bounding_box()["height"] >= 44
    assert pill.get_attribute("aria-expanded") == "false" and page.locator(".lang-menu").is_hidden()
    pill.click()
    menu = page.locator(".lang-menu")
    assert menu.is_visible() and pill.get_attribute("aria-expanded") == "true"
    names = [n.strip() for n in menu.locator(".lang-item").all_inner_texts()]
    assert names == ["Français", "English", "Deutsch", "Italiano", "Español", "Polski", "Ελληνικά", "Türkçe", "Nederlands"]
    assert menu.locator('[aria-current="true"]').get_attribute("data-page-lang") == "tr"
    assert all(b["height"] >= 44 for b in (i.bounding_box() for i in menu.locator(".lang-item").all()))
    box = menu.bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= 390
    with page.expect_navigation():
        menu.locator('[data-page-lang="de"]').click()
    assert page.evaluate("document.documentElement.lang") == "de"
    assert page.evaluate("location.search") == "?x=1&lang=de" and page.evaluate("location.hash") == "#top"
    assert page.evaluate("JSON.parse(localStorage.getItem('volleyLive.language.v1'))") == "de", "the app follows"
    assert "Vereinsname" in page.locator("body").inner_text() or "Verein" in page.locator("body").inner_text()
    assert errors == []
    page.close()


def test_the_menu_closes_with_escape_and_a_tap_outside(browser):
    page, errors = open_page(browser, "aide.html", "?lang=fr")
    page.click(".lang-pill")
    page.keyboard.press("Escape")
    assert page.locator(".lang-menu").is_hidden()
    page.click(".lang-pill")
    page.mouse.click(20, 600)
    assert page.locator(".lang-menu").is_hidden()
    assert page.locator(".lang-pill").inner_text().startswith("FR")
    assert errors == []
    page.close()


@pytest.mark.parametrize("name", PAGES)
def test_every_public_page_has_the_pill_in_its_head_and_fits_an_iphone_13(browser, name):
    page, errors = open_page(browser, name, "?lang=el")
    pill = page.locator("header .lang-pill")
    assert pill.count() == 1 and page.locator("[data-lang]").count() == 0, "no FR / EN buttons left"
    page.click(".lang-pill")
    assert page.evaluate("document.documentElement.scrollWidth <= 390")
    assert errors == []
    page.close()
