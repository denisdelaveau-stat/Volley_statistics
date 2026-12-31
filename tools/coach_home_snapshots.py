"""Regenerate the Coach View home thumbnails (UI-COACH-HOME-08): one snapshot per page, taken from the real page.

The thumbnails are static images showing each page at its best. They are taken in iPad landscape, in each theme, on
the demo match (statistics/data/match_demo_v4.json, replayed), without the alert pop-up, the section shortcuts or the
focus outline, and saved as images/coach-home/<theme>/<page>.jpg (4:3, 560 px wide). A thumbnail shows the top of the
page on its whole width, except for the pages listed in ZOOM, which show their top left part closer so that they stay
readable on a card. Run it again after a page or a theme changes its look:

    python tools/coach_home_snapshots.py
"""
from __future__ import annotations

import io
import json
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
MATCH = ROOT / "statistics" / "data" / "match_demo_v4.json"
OUT = ROOT / "images" / "coach-home"
PAGES = ["overview", "insights", "live-court", "rotations", "roster", "ranking", "matrix", "set-summary"]
THEMES = ["night", "carbon", "light"]  # js/shared-theme.js
ZOOM = {"insights": 700, "matrix": 640}  # width of the part shown, in page pixels
# Live court fills the height it is given; the other pages are laid out whole so the clip never meets the fold.
HEIGHT = {"live-court": 900}
CLEAN = "#coachAlert,.coach-jumps{display:none !important} h1:focus,h2:focus,[tabindex]:focus{outline:none !important}"
WIDTH = 560


def main() -> None:
    data = json.loads(MATCH.read_text(encoding="utf-8"))
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(locale="fr-FR", viewport={"width": 1180, "height": 820}, device_scale_factor=2)
        errors: list[str] = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto((ROOT / "index.html").as_uri())
        page.evaluate(
            "m => { localStorage.clear(); sessionStorage.clear();"
            " sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(m)); }",
            data,
        )
        page.reload()
        page.wait_for_timeout(400)
        page.add_style_tag(content=CLEAN)
        for theme in THEMES:
            page.evaluate("t => window.VolleyTheme.set(t)", theme)
            for name in PAGES:
                shoot(page, theme, name)
        browser.close()
        if errors:
            raise SystemExit("Page errors: " + "; ".join(errors[:3]))


def shoot(page, theme: str, name: str) -> None:
    page.set_viewport_size({"width": 1180, "height": 820})
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(200)
    page.evaluate("n => document.querySelector(`[data-home-open=\"${n}\"]`).click()", name)
    page.wait_for_timeout(500)
    page.set_viewport_size({"width": 1180, "height": HEIGHT.get(name, 2400)})
    page.evaluate("() => { document.activeElement && document.activeElement.blur(); document.getElementById('coachScreen').scrollTop = 0; }")
    page.wait_for_timeout(300)
    box = page.locator("#coachContent").bounding_box()
    width = ZOOM.get(name, box["width"])
    top = box["y"] - (8 if name in ZOOM else 0)
    shot = page.screenshot(clip={"x": box["x"], "y": max(0, top), "width": width, "height": width * 3 / 4})
    image = Image.open(io.BytesIO(shot)).convert("RGB")
    image = image.resize((WIDTH, WIDTH * 3 // 4), Image.LANCZOS)
    target = OUT / theme / f"{name}.jpg"
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, quality=86, optimize=True, progressive=True)
    print(target)


if __name__ == "__main__":
    main()
