"""Regenerate the Coach View home thumbnails (UI-COACH-HOME-08): one snapshot per page, taken from the real page.

The thumbnails only show what each page looks like; their values do not matter. They are taken in iPad landscape,
default theme, on the test match tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json (set 2 in progress), and
saved as images/coach-home/<page>.jpg (4:3, 560 px wide). Run it again after a page changes its look:

    python tools/coach_home_snapshots.py
"""
from __future__ import annotations

import io
import json
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "images" / "coach-home"
MATCH = ROOT / "tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json"
PAGES = ["overview", "insights", "live-court", "rotations", "players", "attack", "timeout", "set-summary"]
WIDTH = 560


def main() -> None:
    data = json.loads(MATCH.read_text(encoding="utf-8"))
    events = data["events"][:-6]  # set 2 still being played: « Temps mort » exists, set 1 is complete
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1180, "height": 1100})
        page.goto((ROOT / "index.html").as_uri())
        page.evaluate(
            "([m, ev]) => { localStorage.clear(); sessionStorage.clear();"
            " localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
            " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev)); }",
            [data["match"], events],
        )
        page.reload()
        page.wait_for_timeout(300)
        for name in PAGES:
            page.evaluate("window.VolleyCoach.open()")
            page.wait_for_timeout(150)
            page.evaluate("n => document.querySelector(`[data-home-open=\"${n}\"]`).click()", name)
            page.wait_for_timeout(400)
            page.evaluate("document.getElementById('coachScreen').scrollTop = 0")
            box = page.locator("#coachContent").bounding_box()
            width = box["width"]
            shot = page.screenshot(clip={"x": box["x"], "y": box["y"], "width": width, "height": width * 3 / 4})
            image = Image.open(io.BytesIO(shot)).convert("RGB")
            image = image.resize((WIDTH, WIDTH * 3 // 4), Image.LANCZOS)
            image.save(OUT / f"{name}.jpg", quality=82, optimize=True, progressive=True)
            print(OUT / f"{name}.jpg")
        browser.close()


if __name__ == "__main__":
    main()
