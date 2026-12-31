"""Shared browser fixtures for Volley Live Capture v1.6.10 tests."""
from __future__ import annotations

import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP_URI = (ROOT / "index.html").as_uri()
CHROMIUM = os.environ.get("CHROMIUM_PATH", "/opt/pw-browsers/chromium-1228/chrome-linux64/chrome")
VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
CACHE_NAME = f"volley-horizon-v{VERSION}"


def compact_css(text: str) -> str:
    """CSS (or an expected CSS snippet) in one canonical form, so that assertions do not depend on formatting:
    no comments, no spaces around punctuation, unquoted attribute values, leading zero on decimals, lower case."""
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"\s*([{}:;,>()])\s*", r"\1", text)
    text = re.sub(r"=([\"'])([^\"']*)\1\]", r"=\2]", text)
    text = re.sub(r"(?<![\w.])\.(\d)", r"0.\1", text)
    return text.replace(";}", "}").lower().strip()


def base_match(focus_off=(4,)) -> dict:
    positions = ("setter", "libero", "oh", "mb", "oh", "mb", "opp", "oh")
    return {
        "id": "test_match",
        "name": "Antibes_vs_Nice_test",
        "status": "in_progress",
        "createdAt": "2026-11-16T12:00:00Z",
        "detailLevel": "advanced",
        "team": {
            "name": "Antibes",
            "players": list(range(1, 9)),
            "roster": [
                {
                    "number": n,
                    "name": f"Player {n}",
                    "position": positions[n - 1],
                    "focus": n not in focus_off,
                }
                for n in range(1, 9)
            ],
        },
        "opponent": {"name": "Nice"},
        "startingLineup": {
            "oh1": 3,
            "oh2": 5,
            "mb1": 4,
            "mb2": 6,
            "setter": 1,
            "opposite": 7,
            "libero": 2,
        },
        "startingRotation": {"p1": 1, "p2": 3, "p3": 4, "p4": 7, "p5": 5, "p6": 6},
        "firstRally": {"antibesState": "service"},
        "format": {"setsToWin": 3, "setPoints": 25, "decidingSetPoints": 15},
        "currentSet": 1,
        "subs": [],
    }


def open_match(browser, focus_off=(4,), events=None, viewport=None):
    page = browser.new_page(viewport=viewport or {"width": 390, "height": 844}, device_scale_factor=2)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(APP_URI)
    match = base_match(focus_off)
    page.evaluate(
        """payload => {
          localStorage.clear();
          localStorage.setItem('volleyCapture.match.v1', JSON.stringify(payload.match));
          localStorage.setItem('volleyCapture.events.v1', JSON.stringify(payload.events || []));
          localStorage.setItem('volleyCapture.chartData.v1', '[]');
          sessionStorage.setItem('volleyCapture.stage', 'capture');
        }""",
        {"match": match, "events": events or []},
    )
    page.reload()
    page.wait_for_timeout(200)
    return page, errors


def events(page):
    return page.evaluate("JSON.parse(localStorage.getItem('volleyCapture.events.v1') || '[]')")


def wait_guard(page):
    page.wait_for_timeout(470)


def open_reference(browser, viewport=None):
    """The Coach View opened on the single reference match (statistics/data/match_record_reference.json, SYS-QA-13).

    It is the unified document, so it holds the intermediate contacts: the curves, the trends and the momentum exist."""
    import json

    raw = json.loads((ROOT / "statistics/data/match_record_reference.json").read_text(encoding="utf-8"))
    page = browser.new_page(viewport=viewport or {"width": 1180, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "raw => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw));"
        " sessionStorage.setItem('volleyAnalysis.replay.source.v1', 'reference.json'); }",
        raw,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(150)
    return page, errors


def page_errors(page) -> list:
    """The uncaught errors of `page`, collected from now on (a test asserts the list is empty at its end)."""
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    return errors


def calls(page, name) -> list:
    """The calls to the fake server function `name` recorded by the page's stub in window.__calls."""
    return page.evaluate("n => (window.__calls || []).filter(c => c.name === n)", name)


def choose_page_language(page, code):
    """The picker of the public pages (SYS-I18N-18): the pill, then the language; the page opens again in it."""
    page.click(".lang-pill")
    with page.expect_navigation():
        page.click('[data-page-lang="%s"]' % code)
    page.wait_for_function("c => document.documentElement.lang === c", arg=code)
