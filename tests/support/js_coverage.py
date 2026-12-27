"""JavaScript coverage of the browser tests (audit lot D, SYS-QA-20), on only when VH_COVERAGE names a folder.

Each page a test opens records the V8 block coverage of Chromium (DevTools protocol, Profiler.startPreciseCoverage)
from its first load. Before a navigation, a reload or a close, the coverage of the page is taken and added to the
coverage of the worker: a character of a file of the app is covered when any test ran it. At the end of the session
each worker writes <VH_COVERAGE>/<worker>.json; tools/js_coverage.py merges them into the report and checks the floor.
Only the files of the app count: tests, vendor and node_modules are left out. WebKit pages are not measured."""

import base64
import json
import os
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import url2pathname

import numpy as np

FOLDER = os.environ.get("VH_COVERAGE")
ROOT = Path(__file__).resolve().parents[2]
SKIPPED = ("tests/", "vendor/", "node_modules/", "site/")

_covered = {}  # path relative to the root -> numpy bool array, one cell per character of the file
_sources = {}  # path -> length of the file in UTF-16 code units (the offsets of V8)
_sessions = {}  # id(page) -> CDP session


def enabled():
    return bool(FOLDER)


def _relative(url):
    if not url.startswith("file:"):
        return None
    try:
        path = Path(url2pathname(urlparse(url).path)).resolve()
        relative = path.relative_to(ROOT).as_posix()
    except (ValueError, OSError):
        return None
    if not relative.endswith(".js") or relative.startswith(SKIPPED):
        return None
    return relative


def _length(relative):
    if relative not in _sources:
        text = (ROOT / relative).read_text(encoding="utf-8")
        _sources[relative] = len(text.encode("utf-16-le")) // 2
    return _sources[relative]


def start(page):
    """Starts the coverage of a new page, before its first load."""
    try:
        session = page.context.new_cdp_session(page)
        session.send("Profiler.enable")
        session.send("Profiler.startPreciseCoverage", {"callCount": False, "detailed": True})
        _sessions[id(page)] = session
    except Exception:  # WebKit, or a page already gone: not measured
        pass


def collect(page):
    """Adds what the page ran since the last collect; harmless on a page that is not measured. A failure of the
    measure never fails the test: the coverage of that page is only lost."""
    try:
        _collect(page)
    except Exception:
        _sessions.pop(id(page), None)


def _collect(page):
    session = _sessions.get(id(page))
    if session is None:
        return
    try:
        result = session.send("Profiler.takePreciseCoverage")["result"]
    except Exception:
        _sessions.pop(id(page), None)
        return
    for script in result:
        relative = _relative(script.get("url", ""))
        if relative is None:
            continue
        size = _length(relative)
        run = np.zeros(size, dtype=bool)
        ranges = [r for f in script["functions"] for r in f["ranges"]]
        # Outer ranges first: a nested range (a branch not taken, count 0) overrides the function around it.
        for item in sorted(ranges, key=lambda r: (r["startOffset"], -r["endOffset"])):
            run[min(item["startOffset"], size) : min(item["endOffset"], size)] = item["count"] > 0
        if relative in _covered:
            _covered[relative] |= run
        else:
            _covered[relative] = run


def forget(page):
    collect(page)
    _sessions.pop(id(page), None)


def dump(worker):
    if not FOLDER or not _covered:
        return
    folder = Path(FOLDER)
    folder.mkdir(parents=True, exist_ok=True)
    data = {
        path: {"size": int(cells.size), "bits": base64.b64encode(np.packbits(cells).tobytes()).decode("ascii")}
        for path, cells in _covered.items()
    }
    (folder / f"{worker}.json").write_text(json.dumps(data), encoding="utf-8")
