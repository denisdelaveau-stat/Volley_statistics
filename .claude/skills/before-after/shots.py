"""Screenshots of the screens of the Volley Horizon checkout at ROOT into OUT (skill before-after, SYS-FACTORY-14).

    python shots.py ROOT OUT [--theme night] [--only home,coach,capture,spectator]

ROOT is a checkout (the branch, or a worktree of main); its own tests/support helpers open the screens, so both sides
use the same fixtures. Devices: iPhone 13 (390 x 844), iPad landscape (1180 x 820), iPad portrait (820 x 1180),
computer (1440 x 900); the Coach View on iPad only (it is not optimised for the iPhone)."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

DEVICES = {
    "iphone": {"width": 390, "height": 844},
    "ipad": {"width": 1180, "height": 820},
    "ipadp": {"width": 820, "height": 1180},
    "pc": {"width": 1440, "height": 900},
}
COACH_DEVICES = ("ipad", "ipadp")
COACH_VIEWS = ["overview", "live-court", "rotations", "roster", "ranking", "matrix", "set-summary", "insights"]
APP_SCREENS = [("#homeSettings", "settings"), ("#homeTeams", "teams"), ("#homeInsights", "insights")]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("out")
    ap.add_argument("--theme", default="night")
    ap.add_argument("--only", default="home,coach,capture,spectator")
    args = ap.parse_args()
    root, out = Path(args.root).resolve(), Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    only = set(args.only.split(","))
    sys.path.insert(0, str(root / "tests" / "support"))
    import capture_support
    import helpers
    import spectator_support
    from playwright.sync_api import sync_playwright

    assert Path(helpers.ROOT).resolve() == root, f"helpers of {helpers.ROOT}, not of {root}"
    theme = f"window.VolleyTheme && VolleyTheme.set('{args.theme}')"

    def shot(page, name):
        page.wait_for_timeout(700)
        page.screenshot(path=str(out / f"{name}.png"), full_page=True, animations="disabled")

    with sync_playwright() as p:
        browser = p.chromium.launch()
        for dev, vp in DEVICES.items():
            pre = f"{args.theme}-{dev}"
            if "home" in only:
                page = browser.new_page(viewport=vp)
                page.goto(helpers.APP_URI)
                page.evaluate("() => { localStorage.clear(); localStorage.setItem('volleyLive.role.v1', JSON.stringify('admin')); }")
                page.reload()
                page.evaluate(theme)
                shot(page, pre + "-home")
                for sel, name in APP_SCREENS:
                    if page.locator(sel).count() and page.locator(sel).is_visible():
                        page.locator(sel).click()
                        shot(page, f"{pre}-{name}")
                        if name == "insights" and page.locator("#insightsMatchLibrary").count():
                            page.locator("#insightsMatchLibrary").click()
                            shot(page, pre + "-library")
                        page.goto(helpers.APP_URI)
                        page.evaluate(theme)
                page.close()
            if "coach" in only and dev in COACH_DEVICES:
                for view in COACH_VIEWS:
                    page, _ = helpers.open_reference(browser, vp)
                    page.evaluate(theme)
                    page.evaluate("v => window.VolleyCoach.open(v)", view)
                    shot(page, f"{pre}-coach-{view}")
                    page.close()
            if "capture" in only and dev != "pc":
                for mode in ("FOCUS", "FLOW"):
                    page, _ = capture_support.open_runtime(browser, mode, vp)
                    page.evaluate(theme)
                    shot(page, f"{pre}-capture-{mode}")
                    page.close()
            if "spectator" in only:
                page, _ = spectator_support.open_spectator(browser, spectator_support.evolution_fixture(), vp)
                page.evaluate(theme)
                shot(page, pre + "-spectator")
                tabs = page.locator(".spectator-nav button")
                for i in range(tabs.count()):
                    if tabs.nth(i).is_visible():
                        tabs.nth(i).click()
                        shot(page, f"{pre}-spectator-tab{i}")
                page.close()
        browser.close()
    print(len(list(out.glob("*.png"))), "captures dans", out)


if __name__ == "__main__":
    main()
