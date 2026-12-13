"""Launch animation: night sky, ball, dawn, slogan, then the home screen."""
from helpers import APP_URI


def test_splash_plays_once_per_session_and_leaves_the_home_usable(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(APP_URI + "?splash")
    page.evaluate("sessionStorage.clear()")
    page.goto(APP_URI + "?splash")
    assert page.locator("#vhSplash").count() == 1
    assert page.locator("#vhSplash .slogan span").count() == 3  # three words of the slogan
    page.locator("#vhSplash").click()  # a tap skips to the end
    page.wait_for_selector("#vhSplash", state="detached", timeout=4000)
    assert page.locator("#homeScreen").is_visible()
    page.goto(APP_URI)  # automated runs never show it unless forced
    assert page.locator("#vhSplash").count() == 0
    assert not errors
    page.close()
