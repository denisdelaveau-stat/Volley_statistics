"""Spectator video tests: the page is served from a fake web host (Twitch refuses its player from a file) and the
Twitch player is a local stand-in: nothing is requested from the real Twitch."""
from __future__ import annotations

import copy
import mimetypes
import os

from helpers import ROOT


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
            route.fulfill(status=404, body="")
            return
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
