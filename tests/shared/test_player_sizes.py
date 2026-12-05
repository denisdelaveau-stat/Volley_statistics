"""Sizes of the shared player blocks (docs/specs/UI-PLAYER-CARD.md -32, -34 to -36, -40, -42, -46, -48, -50, -90): every
interactive element at least 44 × 44 px, labels at least 11 px, names and values at least 13 px, the card sizes of 7.2,
on iPad landscape, iPad portrait and iPad mini landscape (the Coach View is for the iPad) and the Réglages card on the
iPhone."""
import json

from helpers import APP_URI, ROOT

V2_FIXTURE = json.loads((ROOT / "statistics/data/As_cannes_vs_Frejus_2026-11-15.fixture.v2.json").read_text(encoding="utf-8"))
IPADS = {
    "ipad_landscape": {"width": 1180, "height": 820},
    "ipad_portrait": {"width": 820, "height": 1180},
    "ipad_mini_landscape": {"width": 1133, "height": 744},
}
MEASURE = """root => {
  const view = document.querySelector(root);
  const small = [...view.querySelectorAll('button, input, [tabindex="0"]')]
    .filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && Math.min(r.width, r.height) < 44; })
    .map(e => (e.className || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height));
  const tiny = [];
  view.querySelectorAll('*').forEach(e => {
    if (e.closest('svg') || !e.getClientRects().length) return;
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
    const size = parseFloat(getComputedStyle(e).fontSize);
    if (size < 11) tiny.push((e.className || e.tagName) + ' ' + size + ' px « ' + e.textContent.trim().slice(0, 16) + ' »');
  });
  const values = [...view.querySelectorAll('.pc-value, .pc-tile h3, .focus-player-card > strong, .focus-player-card > b, .pc-chip-dot')]
    .filter(e => e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 13)
    .map(e => e.className + ' ' + getComputedStyle(e).fontSize);
  return { small, tiny, values };
}"""


def _open(browser, viewport):
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "raw => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw));"
        " sessionStorage.setItem('volleyAnalysis.replay.source.v1', 'sizes.json'); }",
        V2_FIXTURE,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open('live-court')")
    page.wait_for_timeout(150)
    return page, errors


def box(page, selector):
    return page.locator(selector).first.evaluate("e => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }")


def test_cards_and_sheet_sizes_on_the_ipads(browser):
    for name, viewport in IPADS.items():
        page, errors = _open(browser, viewport)
        # « compact » card: 230 × 158.5 from 1133 px of width, at least 183 × 158 in portrait (-34).
        w, h = box(page, ".live-player-card")
        assert h >= 158 and (w >= 229 if viewport["width"] >= 1133 else w >= 183), (name, w, h)
        court = page.evaluate(MEASURE, "#coachContent")
        assert court["small"] == [], (name, court["small"])
        page.locator('[data-live-player="15"]').click()
        page.locator("[data-sheet-k3]").click()
        # « header » card: 279 × 294 in landscape, at least 250 × 294 (-35).
        w, h = box(page, ".focus-player-card")
        assert w >= 250 and h >= 294, (name, w, h)
        for tab in page.locator("[data-sheet-tab]").evaluate_all("x => x.map(e => e.dataset.sheetTab)"):
            page.locator(f'[data-sheet-tab="{tab}"]').click()
            page.wait_for_timeout(80)
            sheet = page.evaluate(MEASURE, ".player-focus-view")
            # The header of the Coach View (score, rotation, phase) is not a player block.
            sheet["tiny"] = [x for x in sheet["tiny"] if "live-" not in x.split(" ")[0] and "Rotation" not in x and "Phase" not in x]
            assert sheet["small"] == [], (name, tab, sheet["small"])
            assert sheet["tiny"] == [], (name, tab, sheet["tiny"])
            assert sheet["values"] == [], (name, tab, sheet["values"])
        # K1 tiles at least 200 px high, curve at least 56 px (-46); K3 rows 44 px (-46).
        assert all(x[1] >= 200 for x in page.locator(".pc-tile-k1").evaluate_all("x => x.map(e => [e.offsetWidth, e.offsetHeight])"))
        assert all(h >= 56 for h in page.locator(".pc-tile-k1 .focus-curve").evaluate_all("x => x.map(e => e.getBoundingClientRect().height)"))
        assert all(h >= 44 for h in page.locator(".pc-tile-k3").evaluate_all("x => x.map(e => e.getBoundingClientRect().height)"))
        assert errors == []
        page.close()


def test_settings_card_sizes_on_the_iphone(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate("localStorage.clear(); sessionStorage.clear()")
    page.reload()
    page.locator("#homeSettings").click()
    sizes = page.evaluate(MEASURE, ".su-tiers")
    assert sizes["small"] == [] and sizes["tiny"] == [], sizes
    assert errors == []
    page.close()
