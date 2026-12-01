"""Regenerate the Coach View home thumbnails (UI-COACH-HOME-08): one snapshot per page, taken from the real page.

The thumbnails only show what each page looks like; their values do not matter. They are taken in iPad landscape,
in each theme, on the test match tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json (set 2 in progress), and
saved as images/coach-home/<theme>/<page>.jpg (4:3, 560 px wide). Run it again after a page or a theme changes its
look:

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
THEMES = ["night", "carbon", "light", "intense"]  # js/shared-theme.js
WIDTH = 560


def main() -> None:
    data = json.loads(MATCH.read_text(encoding="utf-8"))
    events = data["events"][:-6]  # set 2 still being played: « Temps mort » exists, set 1 is complete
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
        for theme in THEMES:
            page.evaluate("t => window.VolleyTheme.set(t)", theme)
            for name in PAGES:
                shoot(page, theme, name)
        browser.close()


def shoot(page, theme: str, name: str) -> None:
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
    target = OUT / theme / f"{name}.jpg"
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, quality=82, optimize=True, progressive=True)
    print(target)


if __name__ == "__main__":
    main()
