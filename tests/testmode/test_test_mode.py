"""TEST mode (docs/specs/UI-TEST-MODE.md): the role TEST plays the reference match a rally at a time from a bar at the
bottom of every screen; the Coach View and the Spectator view follow. Everything is optional: without the role nothing shows."""
import json

from helpers import APP_URI, ROOT

REFERENCE = (ROOT / "statistics/data/match_record_reference.json").read_text(encoding="utf-8")
SPECTATOR_URI = APP_URI.replace("index.html", "spectator.html")


def open_test(browser, page_uri=APP_URI, rally=0, role="test", viewport=None, folded=None):
    page = browser.new_page(viewport=viewport or {"width": 1180, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # The page is served over file:// where fetch is blocked: the reference is given as the site would serve it.
    page.add_init_script("window.VolleyReferenceFixture = " + REFERENCE + ";")
    page.goto(page_uri)
    state = {"rally": rally, "speed": 1}
    if folded is not None:
        state["folded"] = folded
    page.evaluate(
        "([role, state]) => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('volleyLive.role.v1', JSON.stringify(role));"
        " localStorage.setItem('volleyLive.testMode.v1', JSON.stringify(state)); }",
        [role, state],
    )
    page.reload()
    page.wait_for_timeout(300)
    return page, errors


def seek(page, n):
    """Moves the slider of the full bar (the range input fires `input` like a finger would)."""
    page.evaluate(
        "n => { const r = document.querySelector('[data-test-seek]'); r.value = String(n);"
        " r.dispatchEvent(new Event('input', { bubbles: true })); }",
        n,
    )
    page.wait_for_timeout(350)


def label(page):
    return page.locator("[data-test-label]").inner_text()


def test_without_the_role_nothing_shows(browser):
    page, errors = open_test(browser, role="coach")
    assert page.locator("#testBar").count() == 0
    assert page.evaluate("document.documentElement.classList.contains('has-test-bar')") is False
    page.close()
    assert not errors


def test_the_role_is_chosen_in_settings_and_the_home_offers_every_card(browser):
    page, errors = open_test(browser, role="coach")
    page.locator("#homeSettings").click()
    page.locator('[data-setting-role="test"]').click()
    page.wait_for_timeout(200)
    assert page.evaluate("document.documentElement.dataset.role") == "test"
    assert page.locator("#testBar").count() == 1
    page.locator("#settingsBack").click()
    for card in ("#homeSetupCapture", "#homeInsights", "#homeWatch"):
        assert page.locator(card).is_visible(), card
    assert not errors
    page.close()


def test_the_bar_is_a_discreet_pill_that_opens_and_never_covers_the_screen(browser):
    page, errors = open_test(browser)
    bar = page.locator("#testBar")
    assert "test-folded" in bar.get_attribute("class")
    box = bar.bounding_box()
    # 380 px here, 425 px on the Linux CI (wider fonts): a pill, far from the 1180 px of the screen.
    assert box["width"] < 460 and box["height"] < 70, box
    # No room taken on the page while folded; the full bar adds the room it needs.
    assert page.evaluate("document.documentElement.classList.contains('has-test-bar')") is False
    page.locator("[data-test-fold]").click()
    assert "test-folded" not in bar.get_attribute("class")
    assert page.evaluate("document.documentElement.classList.contains('has-test-bar')") is True
    for control in ("reset", "back", "play", "step", "speed", "seek"):
        assert page.locator(f"[data-test-{control}]").is_visible(), control
    assert not errors
    page.close()


def test_a_step_plays_one_rally_and_the_position_is_kept(browser):
    page, errors = open_test(browser)
    assert "127" in label(page) and page.locator("[data-test-step]").is_enabled()
    page.locator("[data-test-step]").click()
    assert "rallye 1/127" in label(page) and "1-0" in label(page)
    page.locator("[data-test-step]").click()
    assert "rallye 2/127" in label(page)
    page.reload()
    page.wait_for_timeout(300)
    assert "rallye 2/127" in label(page), "the position survives a reload"
    page.locator("[data-test-fold]").click()
    page.locator("[data-test-back]").click()
    assert "rallye 1/127" in label(page)
    page.locator("[data-test-reset]").click()
    assert "Avant le match" in label(page)
    seek(page, 127)
    assert "rallye 127/127" in label(page) and "25-22" in label(page)
    assert page.locator("[data-test-step]").is_disabled()
    assert not errors
    page.close()


def test_play_runs_the_rallies_and_stops_on_a_timeout_with_a_notification(browser):
    page, errors = open_test(browser, rally=5, folded=False)
    page.locator("[data-test-speed]").select_option("4")
    page.locator("[data-test-play]").click()
    toast = page.locator("[data-test-toast]")
    toast.wait_for(state="visible", timeout=15000)
    assert "Temps-mort" in toast.inner_text() and "set 1" in toast.inner_text()
    # The play is paused on the timeout; Play resumes it.
    stopped = label(page)
    page.wait_for_timeout(1200)
    assert label(page) == stopped
    assert page.locator("[data-test-play]").get_attribute("aria-label") == "Lecture"
    page.locator("[data-test-play]").click()
    page.wait_for_timeout(1000)
    assert label(page) != stopped
    assert not errors
    page.close()


def test_the_coach_view_follows_the_match_played_and_shows_the_test_source(browser):
    page, errors = open_test(browser, rally=0)
    page.evaluate("window.VolleyCoach.open('overview')")
    page.wait_for_timeout(300)
    assert page.locator("#coachLiveLabel").inner_text() == "AUCUN MATCH", "before the first rally there is no match yet"
    texts = []
    for n in (30, 90):
        seek(page, n)
        texts.append(page.locator("#coachContent, .coach-content").first.inner_text())
    assert page.locator("#coachLiveLabel").inner_text() == "TEST · MATCH"
    assert texts[0] != texts[1], "the indicators evolve with the match"
    assert "Mode TEST" in page.locator(".coach-footer").inner_text()
    assert not errors
    page.close()


def test_alerts_and_the_set_summary_evolve_with_the_match(browser):
    page, errors = open_test(browser, rally=20, folded=False)
    page.evaluate("window.VolleyCoach.open('insights')")
    page.wait_for_timeout(300)
    early = page.locator("#coachContent, .coach-content").first.inner_text()
    seen = {early}
    for n in (35, 50, 65, 80, 100, 120):
        seek(page, n)
        seen.add(page.locator("#coachContent, .coach-content").first.inner_text())
    assert len(seen) >= 3, "the alerts change along the match"
    assert not errors
    page.close()


def test_the_spectator_views_follow_the_bar_on_their_own_page(browser):
    page, errors = open_test(browser, SPECTATOR_URI, rally=0, folded=False)
    assert page.locator("#testBar").count() == 1
    before = page.locator("body").inner_text()
    seek(page, 45)
    mid = page.locator("body").inner_text()
    seek(page, 127)
    end = page.locator("body").inner_text()
    assert before != mid != end
    # Every view of the Spectator follows a step: the tabs are rebuilt with the rally played.
    seek(page, 40)
    seen = set()
    for tab in ("live-score", "live-graph", "ranking", "live-timeline"):
        page.locator(f'[data-tab="{tab}"]').click()
        page.wait_for_timeout(200)
        page.locator("[data-test-step]").click()
        page.wait_for_timeout(300)
        seen.add(label(page))
    assert len(seen) == 4, "four steps, four positions"
    assert not errors
    page.close()


def test_the_position_is_shared_between_two_pages(browser):
    context = browser.new_context(viewport={"width": 1180, "height": 820})
    first, second = context.new_page(), context.new_page()
    errors = []
    for page, uri in ((first, APP_URI), (second, SPECTATOR_URI)):
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script("window.VolleyReferenceFixture = " + REFERENCE + ";")
        page.goto(uri)
        page.evaluate(
            "() => { localStorage.setItem('volleyLive.role.v1', JSON.stringify('test'));"
            " localStorage.setItem('volleyLive.testMode.v1', JSON.stringify({ rally: 0, speed: 1, folded: false })); }"
        )
        page.reload()
        page.wait_for_timeout(300)
    seek(first, 60)
    second.wait_for_timeout(300)
    assert "rallye 60/127" in label(second)
    assert not errors
    context.close()
