"""The Content-Security-Policy of every page with the policy really enforced (SYS-SEC-14): the other browser tests bypass
it (Playwright evaluates its waits with eval). Each page is served over http, as in production, opened on the iPhone 13
and must load without one violation or script error; the Coach View keeps its voice engine (a Worker made from a blob and
WebAssembly), and a script injected into the page is refused."""
import functools
import http.server
import socketserver
import threading

import pytest
from helpers import ROOT

UI_LANGUAGE = None
TEST_ROLE = None
PAGES = ["index.html", "spectator.html", "admin.html", "aide.html", "privacy.html", "club-request.html",
         "connexion.html", "rejoindre.html", "site/index.html"] + ["site/%s/index.html" % c for c in ("en", "de", "it", "es", "pl", "el", "tr", "nl")]


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class _Server(socketserver.ThreadingTCPServer):
    # The home loads more than a hundred files at once: the default queue of 5 refuses some of them under load.
    request_queue_size = 256
    daemon_threads = True
    allow_reuse_address = True


@pytest.fixture(scope="module")
def server():
    handler = functools.partial(_Quiet, directory=str(ROOT))
    httpd = _Server(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield "http://127.0.0.1:%d/" % httpd.server_address[1]
    httpd.shutdown()
    httpd.server_close()


def open_enforced(browser, url):
    context = browser.new_context(viewport={"width": 390, "height": 844}, bypass_csp=False, service_workers="block")
    page = context.new_page()
    problems = []
    page.on("console", lambda m: problems.append(m.text) if "Content Security Policy" in m.text else None)
    page.on("pageerror", lambda e: problems.append("pageerror: %s" % e))
    page.on("requestfailed", lambda r: problems.append("not loaded: %s" % r.url))
    page.goto(url, wait_until="load")
    page.wait_for_timeout(600)
    return page, problems


@pytest.mark.parametrize("name", PAGES)
def test_the_page_loads_under_its_policy_without_a_violation(browser, server, name):
    page, problems = open_enforced(browser, server + name)
    assert page.evaluate("() => !!document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]')")
    assert problems == []


def test_the_voice_engine_still_runs_and_an_injected_script_is_refused(browser, server):
    page, problems = open_enforced(browser, server + "index.html")
    result = page.evaluate(
        """async () => {
          const out = {};
          try { new Worker(URL.createObjectURL(new Blob(['1'], { type: 'text/javascript' }))); out.worker = 'ok'; }
          catch (e) { out.worker = String(e); }
          try { await WebAssembly.compile(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); out.wasm = 'ok'; }
          catch (e) { out.wasm = String(e); }
          window.__injected = false;
          const s = document.createElement('script');
          s.textContent = 'window.__injected = true';
          document.body.appendChild(s);
          const img = document.createElement('div');
          img.innerHTML = '<img src="data:image/png;base64,AA" onerror="window.__injected = true">';
          document.body.appendChild(img);
          await new Promise((r) => setTimeout(r, 300));
          out.injected = window.__injected;
          return out;
        }"""
    )
    assert result == {"worker": "ok", "wasm": "ok", "injected": False}
    assert problems and all("Content Security Policy" in p for p in problems), problems
