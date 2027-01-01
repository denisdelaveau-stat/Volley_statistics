"""Manual plan parts 13 and 14 automated, without the server: the launch animation (in Chromium AND WebKit, the
engine of Safari on iPhone and iPad), the brand, and the layout of the main screens on the three devices, in both
languages and both themes. Runs in every test run (no key needed)."""
import io
import time
import json

import pytest
from PIL import Image, ImageStat

from sys_support import APP_URI, ROOT, SPECTATOR_URI, VIEWPORTS

NOT_A_ROBOT = "Object.defineProperty(navigator, 'webdriver', { get: () => false });"  # the real start-up path


@pytest.fixture(scope="module", params=["chromium", "webkit"])
def engine(request, _playwright, _chromium):
    if request.param == "chromium":
        yield "chromium", _chromium
        return
    browser = None
    try:
        browser = _playwright.webkit.launch(headless=True)
    except Exception as error:  # not installed: python -m playwright install webkit
        pytest.skip(f"WebKit is not installed ({str(error).splitlines()[0][:80]})")
    yield "webkit", browser
    browser.close()


def launch(engine, kind="iphone", language=None, reduced=False):
    name, browser = engine
    options = dict(VIEWPORTS[kind])
    if name == "webkit":
        options.pop("is_mobile", None) if kind == "pc" else None
    context = browser.new_context(locale="fr-FR", reduced_motion="reduce" if reduced else "no-preference", **options)
    context.add_init_script(NOT_A_ROBOT)
    if language:
        context.add_init_script(f"localStorage.setItem('volleyLive.language.v1', JSON.stringify('{language}'));")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(APP_URI)
    return context, page, errors


def pink_lines(png):
    """Rows or columns where most pixels are pink/red (the iPhone artefact of build 376-378)."""
    img = Image.open(io.BytesIO(png)).convert("RGB")
    w, h = img.size
    px = img.load()

    def pink(x, y):
        r, g, b = px[x, y]
        return r > 170 and r - g > 70 and b > 90

    rows = [y for y in range(0, h, 1) if sum(pink(x, y) for x in range(0, w, 3)) > 0.5 * (w / 3)]
    cols = [x for x in range(0, w, 1) if sum(pink(x, y) for y in range(0, h, 3)) > 0.5 * (h / 3)]
    return rows, cols


def mean_light(png):
    return ImageStat.Stat(Image.open(io.BytesIO(png)).convert("L")).mean[0]


def test_14_1_to_14_3_the_animation_starts_dark_dawns_shows_the_slogan_without_artefact(engine):
    context, page, errors = launch(engine)
    # The animation runs on the clock of the page (performance.now() of js/splash.js), which starts before page.goto
    # returns: on a busy machine the load alone can take seconds. Times are counted on that clock.
    opened = time.monotonic() - page.evaluate("performance.now()") / 1000

    def at(ms):
        # Waits until `ms` on the clock of the page: the time a screenshot takes (long on a busy machine) does not add
        # up over the 8.2 s of the animation.
        page.wait_for_timeout(max(0, ms - (time.monotonic() - opened) * 1000))

    assert page.locator("#vhSplash").count() == 1, "14.1: it starts at once"
    assert page.evaluate("getComputedStyle(document.documentElement).backgroundColor") == "rgb(1, 3, 10)", "14.1: no white"
    at(600)
    night_at = page.evaluate("performance.now()")
    if night_at >= 1500:
        # The load of the page ended too late to see the night sky (CI under load, 2026-12-27: WebKit past the 8.2 s of
        # the animation, both screenshots the same): the animation cannot be followed in this run.
        context.close()
        pytest.skip(f"page loaded {night_at:.0f} ms after its start: the animation was already past its night sky")
    night = mean_light(page.screenshot())
    assert night < 40, ("14.2: night sky first", night)
    at(5400)
    # The dawn is read until it shows, up to 6.2 s on the clock of the page: under load (CI 2026-12-31, WebKit) a
    # screenshot can return the last painted frame again, exactly the night one.
    dawn = mean_light(page.screenshot())
    while dawn <= night + 5 and page.evaluate("performance.now()") < 6200:
        page.wait_for_timeout(150)
        dawn = mean_light(page.screenshot())
    if dawn == night:
        # Not one new frame was painted in 5 s: the renderer of this run stalled, the animation cannot be judged.
        context.close()
        pytest.skip(f"no frame painted between the night sky and the dawn ({night:.2f}): renderer stalled under load")
    assert dawn > night + 5, ("14.2: the dawn lights the screen", night, dawn)
    at(6300)
    words = page.locator("#vhSplash .slogan span").all_inner_texts()
    shot = page.screenshot()
    assert " ".join(words).upper() == "SEE BEYOND THE SCORE", words
    rows, cols = pink_lines(shot)
    assert rows == [] and cols == [], ("14.3: no pink line", engine[0], rows[:5], cols[:5])
    page.wait_for_selector("#vhSplash", state="detached", timeout=6000)
    assert page.locator("#homeScreen").is_visible(), "14.2: then the home"
    page.reload()
    page.wait_for_timeout(300)
    assert page.locator("#vhSplash").count() == 0, "14.5: once per session"
    assert errors == []
    context.close()


def test_14_4_and_14_10_a_tap_or_a_click_skips_to_the_home(engine):
    for kind in ("iphone", "pc"):
        context, page, errors = launch(engine, kind)
        page.wait_for_timeout(500)
        if page.locator("#vhSplash").count() == 0 and page.evaluate("performance.now()") > 6000:
            # The load of the page took longer than the animation itself (pre-push 2026-12-31, machine busy with 44
            # tests at once): there is nothing left to tap, the skip cannot be tested in this run.
            context.close()
            pytest.skip(f"page loaded after the end of the animation ({kind})")
        # A tap in the middle of the screen, as a finger does: locator.click() waits for the splash to stop moving,
        # which it never does while it plays (WebKit, CI 2027-01-01: "element is not stable", then detached at the end).
        size = page.viewport_size
        page.mouse.click(size["width"] / 2, size["height"] / 2)
        # 10 s: under load (CI 2026-12-31, Chromium) the skip came after 4 s; the animation alone lasts 8.2 s, so the
        # click is still what is tested.
        page.wait_for_selector("#vhSplash", state="detached", timeout=10000)
        assert page.locator("#homeScreen").is_visible()
        assert errors == []
        context.close()


def test_14_6_english_slogan(engine):
    context, page, _ = launch(engine, language="en")
    assert " ".join(page.locator("#vhSplash .slogan span").all_inner_texts()).upper() == "SEE BEYOND THE SCORE"
    context.close()


def test_14_7_reduced_motion_goes_straight_home(engine):
    context, page, _ = launch(engine, reduced=True)
    page.wait_for_timeout(300)
    assert page.locator("#vhSplash").count() == 0
    assert page.locator("#homeScreen").is_visible()
    context.close()


def test_14_8_no_sound(engine):
    context, page, _ = launch(engine)
    page.wait_for_timeout(1500)
    assert page.locator("audio, video").count() == 0
    assert "AudioContext" not in (ROOT / "js" / "splash.js").read_text(encoding="utf-8")
    context.close()


# The clock of the animation (performance.now() of js/splash.js), held by the test: a loaded machine changes nothing.
HELD_CLOCK = "window.__at = 0; performance.now = () => window.__at;"


def test_14_9_ipad_portrait_and_landscape_fill_the_screen(engine):
    for size in ({"width": 820, "height": 1180}, {"width": 1180, "height": 820}):
        name, browser = engine
        context = browser.new_context(locale="fr-FR", viewport=size, has_touch=True)
        context.add_init_script(NOT_A_ROBOT)
        context.add_init_script(HELD_CLOCK)
        page = context.new_page()
        page.goto(APP_URI)
        box = page.locator("#vhSplash canvas").bounding_box()
        assert box and box["width"] >= size["width"] - 1 and box["height"] >= size["height"] - 1, (size, box)
        night = mean_light(page.screenshot())
        # 5.5 s into the animation. Under load a screenshot can return an older frame: it is read until it changes.
        page.evaluate("window.__at = 5500")
        for _ in range(40):
            page.wait_for_timeout(150)
            dawn = mean_light(page.screenshot())
            if dawn > 15:
                break
        assert page.locator("#vhSplash").count() == 1, "the animation is still on the screen"
        assert dawn > 15, ("14.9: no white or black screen at dawn", size, night, dawn)
        context.close()


def test_14_11_14_14_names_of_the_product():
    manifest = json.loads((ROOT / "manifest.webmanifest").read_text(encoding="utf-8"))
    assert manifest["short_name"] == "VollEYes" and manifest["name"] == "VollEYes"
    assert manifest["background_color"] == "#01030a"
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    assert "<title>VollEYes</title>" in html
    assert html.count('rel="apple-touch-startup-image"') == 14, "14.1: iOS launch images (no white flash)"
    # The user guides are published from site/downloads/ (one copy, audit lot F); the database guide stays in docs/.
    for f in ("VollEYes_Guide_Utilisateur_FR.pdf", "VollEYes_User_Guide_EN.pdf"):
        assert (ROOT / "site" / "downloads" / f).exists(), f
    assert (ROOT / "docs" / "VollEYes_Base_de_donnees.pdf").exists()


# ---- 13: layout of the main screens: nothing wider than the screen, in both languages and both themes
SCREENS = {
    "home": None,
    "library": "window.VolleyMatchHub.openLibrary('library', 'insights')",
    "settings": "document.getElementById('homeSettings').click()",
}


@pytest.mark.parametrize("kind", ["iphone", "ipad", "pc"])
@pytest.mark.parametrize("language", ["fr", "en"])
@pytest.mark.parametrize("theme", ["night", "light"])
def test_13_main_screens_fit_every_device_language_and_theme(engine, kind, language, theme):
    name, browser = engine
    options = dict(VIEWPORTS[kind])
    if name == "webkit" and kind != "iphone":
        options.pop("is_mobile", None)
    context = browser.new_context(locale="fr-FR", **options)
    context.add_init_script(
        f"localStorage.setItem('volleyLive.language.v1', JSON.stringify('{language}'));"
        f"localStorage.setItem('volleyLive.theme.v1', JSON.stringify('{theme}'));"
        "localStorage.setItem('volleyLive.role.v1', JSON.stringify('admin'));"
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    for screen, js in SCREENS.items():
        page.goto(APP_URI)
        page.wait_for_timeout(300)
        if js:
            page.evaluate(js)
            page.wait_for_timeout(400)
        over = page.evaluate("document.scrollingElement.scrollWidth - window.innerWidth")
        assert over <= 1, (name, kind, language, theme, screen, over)
    # The layout is measured once the page is drawn, not at its « load » event: in WebKit the spectator page, which
    # also opens the server, missed the load event of 30 s twice under the load of the nightly run (2026-12-24).
    page.goto(SPECTATOR_URI, wait_until="domcontentloaded")
    page.wait_for_selector("body *", timeout=15000)
    page.wait_for_timeout(500)
    assert page.evaluate("document.scrollingElement.scrollWidth - window.innerWidth") <= 1, (kind, "spectator")
    # WebKit refuses a fetch of a local file from a file:// page (the demo match of the spectator page); served over
    # https, as on GitHub Pages, it is allowed. Only that message is set aside.
    assert [e for e in errors if "access control checks" not in e] == []
    context.close()
