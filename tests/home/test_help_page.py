"""The help page (aide.html) and its club guide: six steps in French and in English, the language switch keeps the
page visible, the contents links exist, no placeholder is left, it fits the phone, and the places that link to it."""
import re
from helpers import ROOT, choose_page_language

UI_LANGUAGE = None
TEST_ROLE = None
PAGE = (ROOT / "aide.html").as_uri()


def open_page(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(PAGE)
    return page, errors


def test_the_guide_has_six_steps_in_french_and_english(browser):
    page, errors = open_page(browser)
    assert page.locator("ol.steps > li:visible").count() == 6
    choose_page_language(page, "en")
    assert page.locator("html").evaluate("e => getComputedStyle(e).display") != "none"
    assert page.locator("ol.steps > li:visible").count() == 6
    assert "Create my club" in page.locator("main").inner_text()
    assert errors == []


def test_the_contents_links_exist_and_nothing_is_left_to_complete(browser):
    page, _ = open_page(browser)
    for href in page.eval_on_selector_all(".toc a", "els => els.map(e => e.getAttribute('href'))"):
        assert page.locator(href).count() == 1, href
    assert "À COMPLÉTER" not in page.content()


def test_the_page_fits_the_phone_in_both_languages(browser):
    page, _ = open_page(browser)
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    choose_page_language(page, "en")
    assert page.evaluate("document.documentElement.scrollWidth") <= 390


def test_the_request_page_stays_visible_in_english(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.goto((ROOT / "club-request.html").as_uri() + "?lang=en")
    assert page.locator("html").evaluate("e => getComputedStyle(e).display") != "none"
    assert page.locator(".help a span[lang=en]").first.is_visible()


def test_the_help_is_linked_from_the_request_page_the_settings_and_the_site():
    for name in ("club-request.html", "index.html", "tools/site/template.html"):
        assert re.search(r"aide\.html(\?lang=[^#\"]*)?#club", (ROOT / name).read_text(encoding="utf-8")), name
    assert "'aide.html'" in (ROOT / "sw.js").read_text(encoding="utf-8")
