"""Spectator View, Twitch video, layout E « vidéo d'abord, données sur demande » (js/spectator-video.js,
short version of docs/archive/future-specs/UI-SPECTATOR-VIDEO.md). The page is served from a fake web host (Twitch refuses its player
from a file) and the Twitch player is a local stand-in: nothing is requested from the real Twitch."""
from __future__ import annotations

import copy
import mimetypes
import os

from helpers import ROOT
from spectator_support import archive_v1, evolution_fixture

HOST = "http://vh.test/"
IPHONE_13 = {"width": 390, "height": 844}
IPHONE_13_LANDSCAPE = {"width": 844, "height": 390}
COMPUTER = {"width": 1440, "height": 900}
SHOTS = os.environ.get("VIDEO_SHOTS")  # a folder: screenshots for a visual review by hand


def with_video(doc, channel="club_44"):
    d = copy.deepcopy(doc)
    d["match"]["status"] = "in_progress"
    d["match"]["video"] = {"provider": "TWITCH", "channel": channel}
    return d


def serve(page, twitch_requests):
    def site(route):
        path = route.request.url[len(HOST):].split("?")[0].split("#")[0] or "index.html"
        file = ROOT / path
        if not file.is_file():
            return route.fulfill(status=404, body="")
        route.fulfill(body=file.read_bytes(), content_type=mimetypes.guess_type(str(file))[0] or "text/plain")

    def twitch(route):
        twitch_requests.append(route.request.url)
        route.fulfill(body="<html><body style='margin:0;background:#123'>stand-in player</body></html>", content_type="text/html")

    page.route(HOST + "**", site)
    page.route("https://player.twitch.tv/**", twitch)
    page.route("https://*.twitch.tv/**", twitch)


def open_video(browser, doc, viewport=COMPUTER, consent=False):
    page = browser.new_page(viewport=viewport)
    errors, twitch = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    serve(page, twitch)
    page.goto(HOST + "spectator.html")
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.evaluate("d => localStorage.setItem('volleySpectator.archive.v1', JSON.stringify(d))", doc)
    if consent:
        page.evaluate("localStorage.setItem('volleySpectator.video.consent', '1')")
    page.reload()
    page.wait_for_timeout(150)
    return page, errors, twitch


def shot(page, name):
    if SHOTS:
        page.screenshot(path=os.path.join(SHOTS, name + ".png"), full_page=False)


def box(page, selector):
    return page.locator(selector).bounding_box()


def test_without_a_channel_the_spectator_view_is_unchanged(browser):
    page, errors, twitch = open_video(browser, archive_v1())
    assert page.locator("#videoStage").is_hidden()
    assert page.locator("#videoToggle").is_hidden()
    assert page.locator(".spectator-nav").is_visible()
    assert page.evaluate("VolleySpectator.video.getState()") == "DISABLED"
    assert twitch == [] and errors == []
    page.close()


def test_nothing_is_asked_from_twitch_before_the_notice_is_accepted(browser):
    page, errors, twitch = open_video(browser, with_video(archive_v1()), viewport=IPHONE_13)
    shot(page, "video-iphone13-notice")
    assert page.evaluate("VolleySpectator.video.getState()") == "CONSENT_REQUIRED"
    assert page.locator("#videoConsent").is_visible()
    assert page.locator(".spectator-nav").is_hidden()
    assert page.locator("iframe").count() == 0 and twitch == []
    page.click("#videoConsent")
    page.wait_for_timeout(100)
    assert page.evaluate("VolleySpectator.video.getState()") == "LIVE"
    src = page.locator("#videoFrame iframe").get_attribute("src")
    assert src == "https://player.twitch.tv/?channel=club_44&parent=vh.test&autoplay=false"
    assert page.evaluate("localStorage.getItem('volleySpectator.video.consent')") == "1"
    assert errors == []
    page.close()


def test_not_now_gives_the_usual_view_and_the_video_switch_brings_it_back(browser):
    page, errors, _ = open_video(browser, with_video(archive_v1()), viewport=IPHONE_13)
    page.click("#videoNotNow")
    assert page.locator("#videoStage").is_hidden()
    assert page.locator(".spectator-nav").is_visible()
    # The set bar and the panels are back in their place, in the page order.
    order = page.evaluate(
        "() => [...document.querySelector('#spectatorApp').children].map(e => e.id || e.className || e.tagName).join(' ')"
    )
    assert order.index("spectator-livebar") < order.index("wmnCard") < order.index("MAIN")
    # The switch is at the end of the set bar while the video is off, next to the delay pill while it is on.
    assert page.locator(".spectator-livebar #videoToggle").inner_text() == "▶ VIDÉO"
    page.click("#videoToggle")
    assert page.locator("#videoStage").is_visible()
    assert page.locator(".video-tools #videoToggle").inner_text() == "✕ VIDÉO"
    assert page.locator(".spectator-header #videoToggle").count() == 0
    assert errors == []
    page.close()


def test_iphone_13_portrait_score_video_last_point_and_closed_panels(browser):
    page, errors, _ = open_video(browser, with_video(archive_v1()), viewport=IPHONE_13, consent=True)
    shot(page, "video-iphone13-portrait")
    score, frame, last, switches = (box(page, s) for s in ("#videoScore", "#videoFrame", "#videoLast", ".video-switches"))
    assert score["y"] < frame["y"] < last["y"] < switches["y"]
    assert abs(frame["width"] - 390) < 1 and abs(frame["height"] - 390 * 9 / 16) < 2
    assert "DERNIER POINT" in page.locator("#videoLast").inner_text()
    assert page.locator("#videoDelay").inner_text() == "⏱ Score −6 s"
    # Panels closed at the start; one switch opens its panel under the video.
    assert page.locator('[data-panel="live-timeline"]').is_hidden()
    page.click('[data-video-panel="timeline"]')
    assert page.locator('[data-panel="live-timeline"]').is_visible()
    assert box(page, '[data-panel="live-timeline"]')["y"] > switches["y"]
    page.click('[data-video-panel="momentum"]')
    assert page.locator("#momentumCard").is_visible() and page.locator("#liveScoreboard").is_hidden()
    shot(page, "video-iphone13-portrait-panels")
    assert page.evaluate("document.documentElement.scrollWidth") <= 390
    assert errors == []
    page.close()


def test_iphone_13_landscape_video_on_the_left_column_on_the_right(browser):
    page, errors, _ = open_video(browser, with_video(archive_v1()), viewport=IPHONE_13_LANDSCAPE, consent=True)
    shot(page, "video-iphone13-landscape")
    frame, score, switches = box(page, "#videoFrame"), box(page, "#videoScore"), box(page, ".video-switches")
    assert frame["height"] <= 390 and frame["x"] + frame["width"] <= score["x"] + 1
    assert switches["x"] >= frame["x"] + frame["width"] and switches["y"] + switches["height"] <= 390
    assert page.evaluate("document.documentElement.scrollWidth") <= 844
    assert errors == []
    page.close()


def test_computer_video_almost_full_width_then_about_65_percent_with_a_panel(browser):
    page, errors, _ = open_video(browser, with_video(archive_v1()), consent=True)
    shot(page, "video-computer")
    frame = box(page, "#videoFrame")
    assert frame["width"] > 1000 and frame["y"] + frame["height"] < 900
    page.click('[data-video-panel="timeline"]')
    page.wait_for_timeout(50)
    shot(page, "video-computer-timeline")
    frame, panel, stage = box(page, "#videoFrame"), box(page, "#videoPanels"), box(page, "#videoStage")
    assert 0.55 < frame["width"] / stage["width"] < 0.7
    assert panel["x"] >= frame["x"] + frame["width"]
    assert_timeline_fits_the_column(page)
    assert errors == []
    page.close()


def assert_timeline_fits_the_column(page):
    # The timeline fits the right column: no sideways scroll, no card, score or marker cut at either edge.
    fit = page.evaluate(
        """() => { const b = document.querySelector('#videoPanels .timeline-board'), r = b.getBoundingClientRect();
        const cut = [...b.querySelectorAll('.event-card, .score-pill, .away-marker, .rally-caption')]
          .filter(e => { const q = e.getBoundingClientRect(); return q.left < r.left - 0.5 || q.right > r.right + 0.5; });
        return {scroll: b.scrollWidth - b.clientWidth, cut: cut.length, rows: b.querySelectorAll('.tl-row').length}; }"""
    )
    assert fit["rows"] > 0 and fit["scroll"] <= 1 and fit["cut"] == 0, fit


def test_video_timeline_fits_its_column_with_a_long_set(browser):
    for viewport in (COMPUTER, {"width": 1024, "height": 768}, IPHONE_13, IPHONE_13_LANDSCAPE):
        doc = evolution_fixture()
        doc["match"]["video"] = {"provider": "TWITCH", "channel": "club_44"}
        page, errors, _ = open_video(browser, doc, viewport=viewport, consent=True)
        page.click('[data-video-panel="timeline"]')
        page.wait_for_timeout(100)
        shot(page, "video-timeline-%dx%d" % (viewport["width"], viewport["height"]))
        assert_timeline_fits_the_column(page)
        # Number above the action, no player name in this column.
        card = page.locator("#videoPanels .event-card").first
        assert card.locator(".event-name").is_hidden()
        assert card.locator(".avatar").bounding_box()["y"] < card.locator(".home-action").bounding_box()["y"]
        # The « À SUIVRE » card names the player by the number only while the video is on, by name without it.
        wmn = page.locator("#wmnCard")
        assert "#12" in wmn.inner_text() and "Sam" not in wmn.inner_text()
        page.click("#videoToggle")
        assert "#12 Sam Delaveau" in wmn.inner_text()
        assert errors == []
        page.close()


def test_the_score_waits_the_delay_and_the_pill_changes_it(browser):
    page, errors, _ = open_video(browser, with_video(archive_v1()), viewport=IPHONE_13, consent=True)
    page.click("#videoDelay")
    shot(page, "video-iphone13-delay")
    for _ in range(4):
        page.click('[data-delay-step="-1"]')
    assert page.locator("#videoDelay").inner_text() == "⏱ Score −2 s"
    assert page.evaluate("localStorage.getItem('volleySpectator.video.delay')") == "2"
    page.click("#videoDelayOk")
    assert page.locator("#videoDelaySheet").is_hidden()
    # A new point arrives: it waits 2 s before the score shows it.
    doc = with_video(archive_v1())
    doc["events"].append({"id": 3, "set": 1, "player": 12, "action": "attack", "result": "point", "winningTeam": "team1", "scoreA": 2, "scoreB": 1})
    before = page.evaluate("VolleySpectator.getModel().score.home")
    page.evaluate("d => VolleySpectator.setLive(d)", doc)
    assert page.evaluate("VolleySpectator.video.waiting()") == 1
    assert page.evaluate("VolleySpectator.getModel().score.home") == before
    page.wait_for_timeout(2300)
    assert page.evaluate("VolleySpectator.video.waiting()") == 0
    assert page.evaluate("VolleySpectator.getModel().score.home") == before + 1
    # 0 s: nothing waits any more.
    page.click("#videoDelay")
    page.click("#videoDelayZero")
    doc["events"].append({"id": 4, "set": 1, "player": 12, "action": "attack", "result": "point", "winningTeam": "team1", "scoreA": 3, "scoreB": 1})
    page.evaluate("d => VolleySpectator.setLive(d)", doc)
    assert page.evaluate("VolleySpectator.getModel().score.home") == before + 2
    assert errors == []
    page.close()


def test_from_a_file_the_video_is_unavailable_with_a_link_to_twitch(browser):
    page = browser.new_page(viewport=IPHONE_13)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("https://*.twitch.tv/**", lambda r: r.abort())
    page.goto((ROOT / "spectator.html").as_uri())
    page.evaluate("localStorage.clear()")
    page.evaluate("d => localStorage.setItem('volleySpectator.archive.v1', JSON.stringify(d))", with_video(archive_v1()))
    page.evaluate("localStorage.setItem('volleySpectator.video.consent', '1')")
    page.reload()
    page.wait_for_timeout(100)
    assert page.evaluate("VolleySpectator.video.getState()") == "ERROR"
    assert page.locator("#videoOpenTwitch").get_attribute("href") == "https://www.twitch.tv/club_44"
    assert page.locator("#videoDelay").is_hidden()
    assert errors == []
    page.close()
