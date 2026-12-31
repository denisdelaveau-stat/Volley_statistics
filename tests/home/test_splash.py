"""Launch animation: night sky, the eye of the logo opens, name and slogan, then the home screen."""
from helpers import APP_URI


def test_splash_plays_once_per_session_and_leaves_the_home_usable(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(APP_URI + "?splash")
    page.evaluate("sessionStorage.clear()")
    page.goto(APP_URI + "?splash")
    assert page.locator("#vhSplash").count() == 1
    assert page.locator("#vhSplash .slogan span").count() == 4  # four words of the slogan
    page.locator("#vhSplash").click()  # a tap skips to the end
    page.wait_for_selector("#vhSplash", state="detached", timeout=4000)
    assert page.locator("#homeScreen").is_visible()
    page.goto(APP_URI)  # automated runs never show it unless forced
    assert page.locator("#vhSplash").count() == 0
    assert not errors
    page.close()


def test_the_setting_turns_the_animation_off_and_on_again(browser):
    # Settings « Écran de démarrage » (option A): one box, ticked by default, stored at once, read by js/splash.js.
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.reload()
    page.locator("#homeSettings").click()
    box = page.locator("[data-setting-splash]")
    assert box.is_checked(), "on by default"
    assert "Écran de démarrage" in page.locator(".su-splash").inner_text()
    label = page.locator(".su-splash .su-check").bounding_box()
    assert label["height"] >= 44 and label["x"] >= 0 and label["x"] + label["width"] <= 390
    box.uncheck()
    assert page.evaluate("localStorage.getItem('volleyLive.splash.v1')") == "off"
    page.evaluate("sessionStorage.clear()")
    page.goto(APP_URI + "?splash")
    assert page.locator("#vhSplash").count() == 0, "turned off, even when forced"
    page.locator("#homeSettings").click()
    assert not page.locator("[data-setting-splash]").is_checked()
    page.locator("[data-setting-splash]").check()
    assert page.evaluate("localStorage.getItem('volleyLive.splash.v1')") == "on"
    page.evaluate("sessionStorage.clear()")
    page.goto(APP_URI + "?splash")
    assert page.locator("#vhSplash").count() == 1
    assert not errors
    page.close()
