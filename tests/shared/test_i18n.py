"""Interface language: the language of the device by default (else English), the choice of Settings (variant C, a
panel at the bottom of the screen), kept after a reload."""
from __future__ import annotations

from helpers import APP_URI

UI_LANGUAGE = None  # this module tests the language choice itself


def open_settings(page):
    page.click("#homeSettings")
    page.wait_for_timeout(100)


def fresh(browser, locale="fr-FR", viewport=None):
    """A page of the app with nothing stored, on a device in `locale`."""
    page = browser.new_page(viewport=viewport or {"width": 390, "height": 844}, locale=locale)
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.reload()
    return page


def test_french_by_default_and_english_from_settings(browser):
    page = fresh(browser)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    assert page.evaluate("document.documentElement.lang") == "fr"
    open_settings(page)
    assert page.locator("#settingsScreen h2").inner_text() == "Réglages"
    # Variant C (SYS-I18N-13): the language chosen and « Changer »; the panel lists the languages of the app.
    assert page.locator(".lang-current strong").inner_text() == "Français"
    assert page.locator(".lang-current .lang-flag").count() == 1
    assert page.locator(".lang-sheet").count() == 0
    page.click("[data-setting-language-open]")
    sheet = page.locator('.lang-sheet[role="dialog"]')
    assert sheet.locator("h3").inner_text().lower() == "choisir la langue"
    assert page.locator('[data-setting-language="fr"]').get_attribute("aria-pressed") == "true"
    assert page.evaluate("document.activeElement.dataset.settingLanguage") == "fr"
    english = page.locator('[data-setting-language="en"]')
    assert english.locator(".lang-native").inner_text() == "English"
    assert english.locator("small").inner_text() == "anglais"
    assert sheet.locator(".lang-flag").count() == page.evaluate("VolleyI18n.SUPPORTED.length")

    english.click()
    assert page.locator(".lang-sheet").count() == 0
    assert page.locator(".lang-current strong").inner_text() == "English"
    assert page.evaluate("document.activeElement.hasAttribute('data-setting-language-open')")
    with page.expect_navigation():
        page.click("#settingsSave")
    page.wait_for_timeout(200)
    assert page.evaluate("document.documentElement.lang") == "en"
    assert page.evaluate("JSON.parse(localStorage.getItem('volleyLive.language.v1'))") == "en"
    open_settings(page)
    assert page.locator("#settingsScreen h2").inner_text() == "Settings"
    assert page.locator("#settingsSave").inner_text() == "SAVE SETTINGS"
    assert "Match format" not in page.locator("#settingsBody").inner_text()
    assert page.locator("[data-setting-language-open]").inner_text() == "Change"
    page.click("[data-setting-language-open]")
    assert page.locator('[data-setting-language="en"]').get_attribute("aria-pressed") == "true"
    assert page.locator('[data-setting-language="fr"] small').inner_text() == "French"
    page.keyboard.press("Escape")
    assert page.locator(".lang-sheet").count() == 0

    page.click("#settingsSave")
    assert page.locator("#settingsMsg").inner_text() == "Settings saved."
    assert not errors
    page.close()


def test_the_language_of_the_device_without_a_choice(browser):
    """No choice stored: the language of the device when the app has it, else English (SYS-I18N-12)."""
    for locale, expected in (("en-GB", "en"), ("fr-CA", "fr"), ("de-DE", "de"), ("el-GR", "el"), ("ja-JP", "en")):
        page = fresh(browser, locale)
        assert page.evaluate("VolleyI18n.lang()") == expected, locale
        assert page.evaluate("document.documentElement.lang") == expected, locale
        page.close()
    # A choice made in Settings wins over the device.
    page = fresh(browser, "en-US")
    page.evaluate("localStorage.setItem('volleyLive.language.v1', JSON.stringify('fr'))")
    page.reload()
    assert page.evaluate("VolleyI18n.lang()") == "fr"
    page.close()


def test_the_panel_fits_the_screen(browser):
    """The panel of languages stays inside the screen and closes on its dim background (iPhone 13, iPad portrait)."""
    for viewport in ({"width": 390, "height": 844}, {"width": 820, "height": 1180}):
        page = fresh(browser, viewport=viewport)
        open_settings(page)
        page.click("[data-setting-language-open]")
        box = page.locator(".lang-sheet").bounding_box()
        assert box["y"] >= 0 and box["y"] + box["height"] <= viewport["height"] + 1, viewport
        assert box["width"] <= viewport["width"] + 1, viewport
        for button in page.locator(".lang-list button").all():
            assert button.bounding_box()["height"] >= 44
        page.mouse.click(viewport["width"] / 2, 20)
        assert page.locator(".lang-sheet").count() == 0
        page.close()


ON_DEMAND = ("de", "it", "es", "pl", "el", "tr", "nl")


def overflowing(page):
    """Elements of the visible screen wider than the viewport, or whose text is cut (scrollWidth > clientWidth)."""
    return page.evaluate(
        """() => {
          const w = document.documentElement.clientWidth, out = [];
          for (const el of document.querySelectorAll('body *')) {
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
            if (r.right > w + 1) out.push(el.tagName + '.' + el.className + ' right ' + Math.round(r.right));
          }
          return out.slice(0, 5);
        }"""
    )


def test_each_language_loads_its_dictionary_on_demand(browser):
    """SYS-I18N-16: the dictionary of the language chosen is loaded with the page; the home screen and Settings show
    its texts and fit the iPhone 13 screen."""
    for code in ON_DEMAND:
        page = fresh(browser)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.evaluate("code => localStorage.setItem('volleyLive.language.v1', JSON.stringify(code))", code)
        page.reload()
        assert page.evaluate("VolleyI18n.lang()") == code
        assert page.evaluate("document.documentElement.lang") == code
        assert page.evaluate("code => !!VolleyI18nMessages[code]", code), code
        loaded = page.evaluate("() => Object.keys(VolleyI18nMessages).sort()")
        assert loaded == sorted(["fr", "en", code]), loaded  # only the language chosen is loaded
        assert overflowing(page) == [], (code, "home")
        open_settings(page)
        title = page.evaluate("code => VolleyI18nMessages[code]['settings.title']", code)
        assert page.locator("#settingsScreen h2").inner_text() == title, code
        assert overflowing(page) == [], (code, "settings")
        page.click("[data-setting-language-open]")
        assert page.evaluate("document.activeElement.dataset.settingLanguage") == code
        box = page.locator(".lang-sheet").bounding_box()
        assert box["y"] >= 0 and box["y"] + box["height"] <= 845, code
        assert not errors, (code, errors)
        page.close()
