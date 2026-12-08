"""« Équipe » and the player sheet on the reference match (UI-COACH-ROSTER-17 to -19, UI-PLAYER-CARD-162, -163):
contrasted signals, a selected player who becomes unavailable, « Comparer » and the momentum band of the sheet."""
from helpers import open_reference

MODEL = """() => { const P = window.VolleyCoachParts, C = P.C;
  const sc = C.period === 'match' ? {kind: 'match'} : C.period === 'last10' ? {kind: 'last10'} : {kind: 'set', set: +C.data.match.currentSet || 1};
  return window.VolleyRoster.entries(C.data, sc).map(e => ({id: e.playerId, number: String(e.jerseyNumber), position: e.position,
    status: e.status, state: e.momentum.state, mixed: !!e.momentum.mixedSignals})); }"""


# The reference match ends without a player whose indicators go both ways: #6 is given one rising and one falling.
CONTRASTED = """() => { const V = window.VolleyPlayer, stats = V.stats;
  window.VolleyPlayer = Object.assign({}, V, { stats: (source, number, scope) => { const s = stats(source, number, scope);
    if (String(number) !== '6') return s;
    const m = Object.assign({}, s.metrics);
    m.attackEfficiency = Object.assign({}, m.attackEfficiency, {trend: 'up', trendKnown: true});
    m.receptionQuality = Object.assign({}, m.receptionQuality, {trend: 'down', trendKnown: true});
    return Object.assign({}, s, {metrics: m}); } }); }"""


def _roster(browser, period="match"):
    page, errors = open_reference(browser)
    page.evaluate(CONTRASTED)
    page.evaluate("p => { const P = window.VolleyCoachParts; P.C.period = p; }", period)
    page.locator('[data-coach-tab="roster"]').click()
    page.wait_for_timeout(150)
    return page, errors


def test_contrasted_signals_mark_the_card_its_name_and_the_legend(browser):
    """UI-COACH-ROSTER-17: a « ⇅ » on the card of a player whose indicators go both ways, « Signaux contrastés » in its
    accessible name and in the legend; none on the other cards."""
    page, errors = _roster(browser)
    entries = page.evaluate(MODEL)
    mixed = {e["id"] for e in entries if e["mixed"]}
    assert mixed and len(mixed) < len(entries), "the reference match has players with and without contrasted signals"
    marked = page.locator(".rs-card:has(.rs-mixed) .rs-body").evaluate_all("x => x.map(e => e.dataset.rosterPlayer)")
    assert set(marked) == mixed
    for card in page.locator(".rs-card").all():
        body = card.locator(".rs-body")
        has = body.get_attribute("data-roster-player") in mixed
        assert (card.locator(".rs-mixed").count() == 1) == has
        assert ("Signaux contrastés" in body.get_attribute("aria-label")) == has
    assert "⇅ Signaux contrastés" in page.locator(".rs-legend .mixed").inner_text()
    # The band keeps the momentum colour: the mark does not replace the state.
    state = {e["id"]: e["state"] for e in entries}
    for pid in mixed:
        cls = page.locator(f'[data-roster-player="{pid}"]').evaluate("e => e.closest('.rs-card').className")
        assert f"rs-m-{ {'RISING': 'rising', 'STABLE': 'stable', 'FALLING': 'falling'}[state[pid]] }" in cls
    assert errors == []
    page.close()


def test_a_selected_player_who_becomes_unavailable_is_removed_with_a_notice(browser):
    """UI-COACH-ROSTER-18: the others stay selected, the message says why and goes away after about 3 seconds."""
    page, errors = _roster(browser)
    ids = page.evaluate(MODEL)
    first, second = ids[0]["id"], ids[1]["id"]
    for pid in (first, second):
        page.locator(f'[data-roster-select="{pid}"]').click()
    assert page.evaluate("window.VolleyCoachParts.C.rosterSelected") == [first, second]
    page.evaluate(
        """id => { const R = window.VolleyRoster, original = R.entries;
          R.entries = (data, scope) => original.call(R, data, scope).map(e => e.playerId === id ? Object.assign({}, e, {status: 'UNAVAILABLE'}) : e);
          window.VolleyCoachParts.renderRoster(); window.__restoreEntries = () => { R.entries = original; }; }""",
        first,
    )
    assert page.evaluate("window.VolleyCoachParts.C.rosterSelected") == [second]
    assert page.locator(".rs-message").inner_text().startswith("Joueur indisponible : sélection retirée")
    assert page.locator(f'[data-roster-select="{second}"]').get_attribute("aria-pressed") == "true"
    page.wait_for_timeout(3400)
    assert not page.locator(".rs-message").inner_text().startswith("Joueur indisponible")
    page.evaluate("window.__restoreEntries()")
    assert errors == []
    page.close()


def test_compare_on_the_sheet_returns_to_the_roster_with_this_player_and_the_momentum_band_is_shown(browser):
    """UI-PLAYER-CARD-162, -163, UI-COACH-ROSTER-19: « ⇄ Comparer » before « Exporter la fiche », 44 px high; it selects
    this player alone on the tab of his position and clears the momentum filters. The band under the header card
    carries the momentum of the model and the « ⇅ » only for contrasted signals."""
    page, errors = _roster(browser)
    entries = page.evaluate(MODEL)
    for want_mixed in (True, False):
        target = next(e for e in entries if e["mixed"] == want_mixed and e["status"] != "UNAVAILABLE" and e["state"] != "INSUFFICIENT")
        page.evaluate("window.VolleyCoachParts.C.rosterMomentum = ['FALLING', 'RISING']")
        page.evaluate("p => window.VolleyCoachParts.openPlayer(p, {origin: 'roster', scope: 'match'})", target["number"])
        page.wait_for_timeout(200)
        band = page.locator(".sheet-momentum")
        assert band.count() == 1
        word = {"RISING": "En hausse", "STABLE": "Stable", "FALLING": "En baisse"}[target["state"]]
        assert f"Momentum : {word}" in band.inner_text(), band.inner_text()
        assert ("⇅" in band.inner_text()) == want_mixed
        assert band.evaluate("e => e.getBoundingClientRect().top") >= page.locator(".focus-player-card").evaluate("e => e.getBoundingClientRect().bottom") - 1
        order = page.locator(".sheet-actions button").evaluate_all("x => x.map(e => e.dataset.sheetCompare !== undefined ? 'compare' : e.dataset.sheetExport !== undefined ? 'export' : 'period')")
        assert order.index("compare") + 1 == order.index("export")
        compare = page.locator("[data-sheet-compare]")
        assert compare.inner_text().startswith("⇄") and "Comparer avec un autre joueur" in compare.get_attribute("title")
        assert compare.bounding_box()["height"] >= 44
        compare.click()
        page.wait_for_timeout(200)
        assert page.locator(".rs-view").is_visible()
        selected = page.evaluate("window.VolleyCoachParts.C.rosterSelected")
        assert selected == [target["id"]]
        assert page.evaluate("window.VolleyCoachParts.C.rosterTab") == (target["position"] or "all")
        assert page.evaluate("window.VolleyCoachParts.C.rosterMomentum") == []
        page.locator('[data-coach-tab="roster"]').click()
    assert errors == []
    page.close()
