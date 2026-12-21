"""Spectator View as an installable, offline app (audit lot A-2, UI-SPECTATOR): spectator.html links its own manifest
(spectator.webmanifest, start page spectator.html) and registers the service worker of the app (js/index-pwa.js), so a
supporter can add it to the home screen and reopen it without network. Served over http:// on 127.0.0.1, where
browsers allow a service worker, like serve_local.py."""
from __future__ import annotations

import functools
import http.server
import json
import threading

import pytest

from helpers import ROOT


class _Server(http.server.ThreadingHTTPServer):
    # The worker caches the whole app at once: with the default queue of 5 connections, a busy machine refused some
    # of them and the worker never installed.
    request_queue_size = 128


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@pytest.fixture(scope="module")
def server():
    handler = functools.partial(_QuietHandler, directory=str(ROOT))
    httpd = _Server(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{httpd.server_address[1]}/"
    httpd.shutdown()
    httpd.server_close()


def test_the_manifest_opens_the_spectator_view():
    manifest = json.loads((ROOT / "spectator.webmanifest").read_text(encoding="utf-8"))
    assert manifest["start_url"] == "./spectator.html"
    assert manifest["id"] == "./spectator.html"
    assert manifest["display"] == "standalone"
    for icon in manifest["icons"]:
        assert (ROOT / icon["src"]).is_file()
    assert "'spectator.webmanifest'" in (ROOT / "sw.js").read_text(encoding="utf-8")


def test_spectator_registers_the_worker_and_reopens_offline(browser, server):
    context = browser.new_context(viewport={"width": 390, "height": 844})
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(server + "spectator.html")
    assert page.evaluate("document.querySelector('link[rel=manifest]').getAttribute('href')") == "spectator.webmanifest"
    page.wait_for_function("navigator.serviceWorker.controller !== null", timeout=30000)
    assert page.evaluate("navigator.serviceWorker.ready.then(r => r.scope)") == server
    context.set_offline(True)
    page.reload()
    assert page.title() == "Volley Horizon · Spectateur"
    assert page.locator("body").inner_text().strip() != ""
    context.close()
    assert errors == []
