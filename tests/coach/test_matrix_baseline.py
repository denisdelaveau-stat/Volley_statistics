"""« Rallye Matrix » baseline (UI-COACH-MATRIX, REQ5 validated on 2026-12-01).

The validated rendering is frozen in tests/visual_baselines/rallye_matrix_v1.json: for each theme, the column headers,
every row (bubble, role, touches) and every cell (state, row band, touch order, computed cell and band colours), the
cell size and the legend. It does not depend on fonts, so it gives the same result on Windows and on the Linux CI
(unlike a PNG comparison). Any visual change of the page makes this test fail; when the change is wanted, regenerate
the baseline with:

    UPDATE_BASELINES=1 python -m pytest tests/coach/test_matrix_baseline.py
"""
import json
import os

from helpers import ROOT
from coach_support import open_matrix

BASELINE = ROOT / "tests" / "visual_baselines" / "rallye_matrix_v1.json"
THEMES = ("night", "carbon", "light", "intense")
SNAPSHOT = """() => {
  const css = (el, pseudo) => getComputedStyle(el, pseudo || null);
  const cells = [...document.querySelectorAll('.mx-table tbody tr')].map(tr => ({
    player: tr.querySelector('.mx-bubble').textContent,
    bubble: css(tr.querySelector('.mx-bubble')).backgroundColor,
    role: tr.querySelector('.mx-role').textContent,
    touches: tr.querySelector('.mx-count').textContent,
    cells: [...tr.querySelectorAll('.mx-cell')].map(c => [
      c.className.replace('mx-cell ', ''),
      c.textContent,
      css(c).backgroundColor,
      css(c, '::before').content === 'none' ? '' : css(c, '::before').backgroundColor,
      css(c).borderTopWidth + ' ' + css(c).borderTopColor,
    ]),
  }));
  const first = document.querySelector('.mx-table tbody .mx-cell').getBoundingClientRect();
  return {
    header: [...document.querySelectorAll('.mx-rally')].map(h => [h.dataset.rally, h.textContent, h.className]),
    rows: cells,
    cellSize: [Math.round(first.width), Math.round(first.height)],
    columnWidths: [...new Set([...document.querySelectorAll('.mx-rally')].map(h => Math.round(h.getBoundingClientRect().width)))],
    legend: [...document.querySelectorAll('.mx-legend > li')].map(li => li.textContent.trim()),
    legendOneLine: new Set([...document.querySelectorAll('.mx-legend > li')].map(li => Math.round(li.getBoundingClientRect().top + li.offsetHeight / 2))).size === 1,
  };
}"""


def snapshot(browser):
    page, errors = open_matrix(browser)
    out = {}
    for theme in THEMES:
        page.evaluate("t => { window.VolleyTheme.set(t); window.VolleyCoach.render(); }", theme)
        page.wait_for_timeout(150)
        out[theme] = page.evaluate(SNAPSHOT)
    assert errors == []
    page.close()
    return out


def test_rallye_matrix_matches_the_validated_baseline(browser):
    current = snapshot(browser)
    if os.environ.get("UPDATE_BASELINES") == "1":
        BASELINE.write_text(json.dumps(current, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    # A missing baseline fails: it is written only on purpose (UPDATE_BASELINES=1), never by a normal run.
    assert BASELINE.exists(), f"Missing baseline {BASELINE.name}: UPDATE_BASELINES=1 writes it"
    expected = json.loads(BASELINE.read_text(encoding="utf-8"))
    for theme in THEMES:
        assert current[theme]["header"] == expected[theme]["header"], theme
        assert current[theme]["legend"] == expected[theme]["legend"], theme
        assert current[theme]["cellSize"] == expected[theme]["cellSize"], theme
        assert current[theme]["columnWidths"] == expected[theme]["columnWidths"], theme
        assert current[theme]["legendOneLine"] is True, theme
        for got, want in zip(current[theme]["rows"], expected[theme]["rows"]):
            assert got == want, (theme, want["player"])
        assert len(current[theme]["rows"]) == len(expected[theme]["rows"]), theme
