"""Player blocks baseline (docs/specs/UI-PLAYER-CARD.md -91), after tests/coach/test_matrix_baseline.py.

Frozen in tests/visual_baselines/player_card_v1.json, for each theme (Nuit, Carbone, Clair): the chip of each
role in its four sizes, the « compact » card of LIVE COURT, the « header » card, the indicator tiles and the section
heads of the player sheet — their size and their computed colours. Colours and sizes do not depend on fonts, except the height of a
tile whose text wraps (a tolerance of 3 px, `close`), so it gives the same result on Windows and on the Linux CI. When a change is wanted, regenerate it with:

    UPDATE_BASELINES=1 python -m pytest tests/coach/test_player_card_baseline.py
"""
import json
import os

from helpers import APP_URI, ROOT

BASELINE = ROOT / "tests" / "visual_baselines" / "player_card_v1.json"
THEMES = ("night", "carbon", "light")
V2_FIXTURE = json.loads((ROOT / "statistics/data/match_record_reference.json").read_text(encoding="utf-8"))
SNAPSHOT = """() => {
  const css = e => getComputedStyle(e);
  const look = e => e ? [css(e).color, css(e).backgroundColor, css(e).borderTopColor, css(e).borderTopWidth] : null;
  const host = document.createElement('div');
  host.innerHTML = ['setter', 'oh', 'mb', 'opp', 'libero'].map(r => ['xs', 'sm', 'md', 'lg']
    .map(size => window.VolleyPlayerUI.chip({ number: 7, name: 'Test', position: r }, { size, role: true })).join('')).join('');
  document.querySelector('.player-focus-view').appendChild(host);
  const chips = [...host.querySelectorAll('.pc-chip')].map(c => {
    const dot = c.querySelector('.pc-chip-dot'), r = dot.getBoundingClientRect();
    return [c.className, Math.round(r.width), Math.round(r.height), css(dot).backgroundColor, css(dot).color];
  });
  host.remove();
  const tile = sel => { const e = document.querySelector(sel); return e ? {
    cls: e.className, size: [Math.round(e.offsetWidth), Math.round(e.offsetHeight)], look: look(e),
    value: look(e.querySelector('.pc-value')), status: look(e.querySelector('.pc-status')) } : null; };
  return {
    chips,
    header: look(document.querySelector('.focus-player-card')),
    pill: look(document.querySelector('.focus-status')),
    k1: tile('.pc-indicators .pc-tile-k1'),
    k2: tile('.pc-indicators .pc-tile-k2'),
    heads: [...document.querySelectorAll('.pc-indicators')].map(look),
    tabs: [...document.querySelectorAll('.sheet-section-title')].map(look),
  };
}"""
COURT = """() => [...document.querySelectorAll('.live-player-card')].map(c => [c.className, Math.round(c.offsetWidth),
  Math.round(c.offsetHeight), getComputedStyle(c).borderTopColor, getComputedStyle(c.querySelector('.live-role')).backgroundColor])"""


def snapshot(browser):
    page = browser.new_page(viewport={"width": 1180, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "raw => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw));"
        " sessionStorage.setItem('volleyAnalysis.replay.source.v1', 'baseline.json'); }",
        V2_FIXTURE,
    )
    page.reload()
    out = {}
    for theme in THEMES:
        page.evaluate("t => { window.VolleyTheme.set(t); window.VolleyCoach.open('live-court'); }", theme)
        page.wait_for_timeout(150)
        court = page.evaluate(COURT)
        page.locator('[data-live-player="15"]').click()
        page.wait_for_timeout(100)
        out[theme] = dict(page.evaluate(SNAPSHOT), court=court)
    assert errors == []
    page.close()
    return out


def close(actual, expected):
    """Equal, except that a tile `size` may differ by up to 3 px: the text of a tile (the counts line) wraps with the
    fonts of the machine, so Windows and the Linux CI do not give the same height; the colours stay exact."""
    if isinstance(actual, dict) and isinstance(expected, dict):
        if actual.keys() != expected.keys():
            return False
        return all(
            all(abs(a - b) <= 3 for a, b in zip(actual[k], expected[k])) if k == "size" else close(actual[k], expected[k])
            for k in actual
        )
    if isinstance(actual, list) and isinstance(expected, list):
        return len(actual) == len(expected) and all(close(a, b) for a, b in zip(actual, expected))
    return actual == expected


def test_player_blocks_match_the_baseline_in_every_theme(browser):
    current = snapshot(browser)
    if os.environ.get("UPDATE_BASELINES") == "1":
        BASELINE.write_text(json.dumps(current, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    # A missing baseline fails: it is written only on purpose (UPDATE_BASELINES=1), never by a normal run.
    assert BASELINE.exists(), f"Missing baseline {BASELINE.name}: UPDATE_BASELINES=1 writes it"
    expected = json.loads(BASELINE.read_text(encoding="utf-8"))
    for theme in THEMES:
        for part in ("chips", "court", "header", "pill", "k1", "k2", "heads", "tabs"):
            same = close(current[theme][part], expected[theme][part])
            assert same, (theme, part)
    # The role colours follow the theme (UI-PLAYER-CARD-23): the setter chip is not the same in Nuit and in Clair.
    assert current["night"]["chips"][0][3] != current["light"]["chips"][0][3]
