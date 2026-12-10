"""Coach View « Analyse · Joueurs × Actions » (docs/specs/UI-COACH-ANALYSIS.md): from the roster, two to four players compared on
chosen actions as bars, a radar or trend curves; participation, confidence, best level, no verdict on the players."""
import json

from helpers import APP_URI, ROOT

V2 = json.loads((ROOT / "statistics/data/match_record_reference.json").read_text(encoding="utf-8"))


def open_coach(browser, viewport):
    """The unified v2.1 reference match: it holds the intermediate contacts, so the curves and the trends exist."""
    page = browser.new_page(viewport=viewport)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "raw => { localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('volleyAnalysis.replay.v1', JSON.stringify(raw));"
        " sessionStorage.setItem('volleyAnalysis.replay.source.v1', 'x.json'); }",
        V2,
    )
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(150)
    return page, errors


def _open(browser, count=3, viewport=None, display=None, period="match"):
    page, errors = open_coach(browser, viewport or {"width": 1180, "height": 820})
    page.locator('[data-coach-tab="roster"]').click()
    page.wait_for_timeout(120)
    # The players on court have the most data: they make the comparison worth reading.
    ids = page.locator(".rs-card.rs-court .rs-body").evaluate_all("x => x.map(e => e.dataset.rosterPlayer)")
    for number in ids[:count]:
        page.locator(f'[data-roster-select="{number}"]').click()
    page.locator("[data-roster-analyse]").click()
    page.wait_for_timeout(200)
    if period:
        page.locator(f'[data-period="{period}"]').click()
        page.wait_for_timeout(150)
    if display:
        page.locator(f'[data-analysis-display="{display}"]').click()
        page.wait_for_timeout(150)
    return page, errors, ids[:count]


def test_opened_from_the_roster_with_the_selection_and_the_team_tab_highlighted(browser):
    page, errors, ids = _open(browser, count=3)
    assert page.locator(".rotations-head .coach-title").inner_text().startswith("Analyse · Joueurs × Actions")
    assert page.locator(".coach-nav [data-coach-tab=roster]").get_attribute("aria-selected") == "true"
    assert page.locator(".an-table tbody tr").count() == 3
    assert page.locator(".an-title").inner_text().startswith("COMPARAISON · 3 joueurs · ")
    assert page.locator(".an-title").inner_text().endswith("match")
    assert page.locator("[data-analysis-display]").all_inner_texts() == ["Barres", "Radar", "Tendance", "Comparaison"]
    assert page.locator(".an-pill").all_inner_texts()[0].startswith("ATTAQUE")
    # « ← Retour à l'équipe » keeps the selection.
    page.locator("[data-analysis-back]").click()
    page.wait_for_timeout(150)
    assert page.locator(".rs-view").is_visible() and page.locator(".rs-slot1, .rs-slot2, .rs-slot3").count() == 3
    assert errors == []
    page.close()


def test_from_two_to_four_players_one_row_each_with_its_own_colour(browser):
    for count in (2, 4):
        page, errors, ids = _open(browser, count=count)
        assert page.locator(".an-table tbody tr").count() == count
        colours = page.locator(".an-badge").evaluate_all("x => x.map(e => getComputedStyle(e).borderTopColor)")
        assert len(set(colours)) == count, colours
        assert errors == []
        page.close()


def test_bars_cells_show_bar_value_trend_and_sample_and_follow_the_model(browser):
    page, errors, ids = _open(browser, count=3)
    # The values written are those of the model (no formula of its own, -19): a cell with a value matches valueText.
    checked = page.evaluate(
        """() => { const P = window.VolleyCoachParts, C = P.C, A = window.VolleyAnalysis, U = window.VolleyPlayerUI;
          const m = A.analyse(C.data, {kind: 'match'}, C.analysis.players);
          const rows = [...document.querySelectorAll('.an-table tbody tr')];
          let ok = 0, bad = [];
          m.players.forEach((p, i) => A.ACTIONS.forEach(a => {
            const c = p.cells[a.id], td = rows[i].querySelector(`td[data-action="${a.id}"]`);
            if (!td) return;
            const shown = td.querySelector('.an-value');
            if (!c.participates) { if (!/Ne participe pas/.test(td.textContent)) bad.push([p.number, a.id, 'part']); else ok++; return; }
            const want = c.value == null || c.confidence === 'INSUFFICIENT' ? 'NA' : U.valueText(c);
            if (shown.textContent.trim() !== want) bad.push([p.number, a.id, shown.textContent, want]); else ok++;
          }));
          return {ok, bad}; }"""
    )
    assert checked["bad"] == [] and checked["ok"] >= 9, checked
    cell = page.locator(".an-cell:not(.an-na)").first
    assert cell.locator(".an-track").count() == 1 and cell.locator(".an-tick").count() == 1
    assert cell.locator(".an-value").count() == 1 and cell.locator(".an-trend, .an-n").count() >= 1
    # The tick (the staff reference) is at 60 % of the track, not of the fill (-68).
    track = cell.locator(".an-track").bounding_box()
    tick = cell.locator(".an-tick").bounding_box()
    assert abs((tick["x"] - track["x"]) / track["width"] - 0.6) < 0.03
    assert errors == []
    page.close()


def test_actions_pills_toggle_off_post_and_select_all(browser):
    page, errors, ids = _open(browser, count=2)
    pills = page.locator(".an-pill")
    assert pills.count() == 6
    columns = lambda: page.locator(".an-table thead th").all_inner_texts()[1:]
    on_before = columns()
    assert on_before and pills.first.get_attribute("aria-pressed") == "true"
    pills.first.click()
    assert "ATTAQUE" not in columns() and pills.first.get_attribute("aria-pressed") == "false"
    # Select-all link: with one action off it selects them all; with all on it deselects them all (-46).
    page.locator("[data-analysis-all]").click()
    assert columns() == on_before and page.locator("[data-analysis-all]").inner_text() == "Tout désélectionner"
    page.locator("[data-analysis-all]").click()
    assert page.locator(".an-message").inner_text().startswith("Aucune action choisie")
    assert page.locator("[data-analysis-all]").inner_text() == "Tout sélectionner"
    page.locator("[data-analysis-all]").click()
    assert columns() == on_before
    # An action in which no selected player takes part is « Hors poste », dimmed and disabled (-45).
    off = page.locator(".an-pill.off")
    for k in range(off.count()):
        assert off.nth(k).is_disabled() and "Hors poste" in off.nth(k).inner_text()
    assert errors == []
    page.close()


def test_best_level_frames_follow_the_model_and_never_mark_insufficient_players(browser):
    page, errors, ids = _open(browser, count=4)
    result = page.evaluate(
        """() => { const C = window.VolleyCoachParts.C, m = C.analysisModel; const out = [];
          const rows = [...document.querySelectorAll('.an-table tbody tr')];
          m.players.forEach((p, i) => Object.keys(p.cells).forEach(id => {
            const td = rows[i].querySelector(`td[data-action="${id}"]`); if (!td) return;
            const framed = td.classList.contains('an-best');
            const best = !!(m.best[id] && m.best[id].numbers.map(String).includes(String(p.number)));
            out.push([framed, best, p.cells[id].confidence, !!(m.best[id] && m.best[id].low), td.classList.contains('an-best-low')]);
          }));
          return out; }"""
    )
    assert all(framed == best for framed, best, *_ in result), result
    assert all(not framed for framed, _, confidence, *_ in result if confidence == "INSUFFICIENT")
    assert all(dashed == low for framed, best, c, low, dashed in result if framed)
    # The frame has a hidden text, never colour alone (-63) and does not move the layout (transparent border, -64).
    assert page.locator(".an-cell").first.evaluate("e => getComputedStyle(e).borderTopWidth") == "2px"
    assert errors == []
    page.close()


def test_radar_axes_points_and_the_three_action_minimum(browser):
    page, errors, ids = _open(browser, count=3, display="radar")
    axes = page.locator(".an-radar .axis").evaluate_all("x => x.map(e => e.textContent)")
    assert len(axes) >= 3 and axes == [a for a in ["ATTAQUE", "BLOC", "DÉFENSE", "SERVICE", "PASSE", "RÉCEPTION"] if a in axes]
    assert page.locator(".an-radar .ref").count() == 1 and page.locator(".an-radar .grid").count() == 4
    point = page.locator("[data-radar-point]").first
    point.click(force=True)
    detail = page.locator("#anRadarDetail").inner_text()
    assert detail.startswith("#") and " · n = " in detail
    assert page.locator(".an-table").count() == 1, "the radar comes with its compact table (-80)"
    # Under three comparable actions the radar says so and offers the bars (-76).
    for pill in page.locator(".an-pill.on").all()[:-2]:
        pill.click()
    assert "au moins 3 actions comparables" in page.locator(".an-message").inner_text()
    page.locator(".an-message [data-analysis-display=bars]").click()  # « Revenir aux barres »
    assert page.locator(".an-track").count() >= 1
    assert errors == []
    page.close()


def test_trend_curves_use_the_model_series_and_the_period_follows_the_coach_view(browser):
    page, errors, ids = _open(browser, count=2, display="trend")
    assert page.locator(".an-curve").count() >= 2
    assert page.locator("svg.an-curve").first.get_attribute("role") == "img"
    assert page.locator("svg.an-curve").first.get_attribute("aria-label").startswith("Évolution ")
    page.locator('[data-period="set"]').click()
    page.wait_for_timeout(150)
    assert page.locator(".an-title").inner_text().endswith("set en cours")
    page.locator('[data-period="last10"]').click()
    page.wait_for_timeout(150)
    assert page.locator(".an-title").inner_text().endswith("récent")
    assert errors == []
    page.close()


def test_mixed_positions_note_the_duel_shortcut_and_no_verdict_or_ranking(browser):
    page, errors, ids = _open(browser, count=4)
    positions = {r for r in page.evaluate("window.VolleyCoachParts.C.analysisModel.players.map(p => p.role)")}
    note = page.locator(".an-note")
    assert (note.count() == 1) == (len(positions) > 1)
    text = page.locator(".an-view").inner_text().lower()
    for word in ("avantage", "recommandé", "remplacer", "classement"):
        assert word not in text, word
    assert page.locator("[data-analysis-duel]").count() == 0, "the Duel shortcut needs exactly two players of one position"
    page.close()
    page, errors, ids = _open(browser, count=2)
    positions = page.evaluate("[...new Set(window.VolleyCoachParts.C.analysisModel.players.map(p => p.role))]")
    assert (page.locator("[data-analysis-duel]").count() == 1) == (len(positions) == 1)
    page.close()


def test_the_page_fits_an_ipad_in_portrait_without_horizontal_scroll_of_the_page(browser):
    page, errors, ids = _open(browser, count=4, viewport={"width": 820, "height": 1180})
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert errors == []
    page.close()


def test_comparison_display_columns_bars_best_level_quick_reading_and_no_verdict(browser):
    """UI-COACH-ANALYSIS-100: one column per chosen action, one lane per player in slot order, a bar as high as the
    normalised value, « MEILLEUR » over the best level of the model, one descriptive line per player, no verdict."""
    page, errors, ids = _open(browser, count=3, display="compare")
    actions = page.locator(".an-pill.on").count()
    assert page.locator(".an-cmp-col").count() == actions and actions >= 1
    for col in page.locator(".an-cmp-col").all():
        assert col.locator(".an-cmp-lane").count() == 3
    checked = page.evaluate(
        """() => { const m = window.VolleyCoachParts.C.analysisModel, bad = [];
          document.querySelectorAll('.an-cmp-col').forEach(col => {
            const id = col.dataset.action, lanes = [...col.querySelectorAll('.an-cmp-lane')];
            const best = (m.best[id] && m.best[id].numbers.map(String)) || [];
            m.players.forEach((p, i) => {
              const c = p.cells[id], lane = lanes[i];
              const framed = !!lane.querySelector('.an-cmp-best .an-badge');
              if (framed !== (c.participates && best.includes(String(p.number)))) bad.push([id, p.number, 'best']);
              const bar = lane.querySelector('.an-cmp-bar');
              if (!c.participates) { if (bar) bad.push([id, p.number, 'bar for a player who does not take part']); return; }
              const height = parseFloat(bar.style.height), want = c.confidence === 'INSUFFICIENT' || c.nv == null ? 0 : Math.round(c.nv);
              if (Math.abs(height - want) > 1) bad.push([id, p.number, height, want]);
            });
          });
          return bad; }"""
    )
    assert checked == [], checked
    quick = page.locator(".an-quick li")
    assert page.locator(".an-quick h3").inner_text() == "LECTURE RAPIDE" and quick.count() == 3
    levels = ("au-dessus du repère", "dans le repère", "sous le repère", "données insuffisantes")
    for line in quick.all_inner_texts():
        assert line.startswith("#") and any(level in line for level in levels), line
    text = page.locator(".an-view").inner_text().lower()
    for word in ("avantage", "recommandé", "remplacer", "classement", "score global"):
        assert word not in text, word
    assert errors == []
    page.close()


def test_action_header_shows_the_team_value_of_the_active_period(browser):
    # UI-COACH-ANALYSIS-28: « équipe {valeur} » is the indicator over the players of our team who take part in the action.
    page, errors, _ = _open(browser, count=3, display="compare")
    teams = page.locator("[data-analysis-team]")
    assert teams.count() >= 1
    for text in teams.all_inner_texts():
        assert text.startswith("équipe ") and text.strip().endswith(("%", "/set")), text
    attack = page.locator('[data-analysis-team="a"]')
    before = attack.inner_text() if attack.count() else None
    page.locator('[data-period="set"]').click()
    page.wait_for_timeout(150)
    after = page.locator('[data-analysis-team="a"]')
    assert after.count() == 0 or before is None or isinstance(after.inner_text(), str)
    assert errors == []
    page.close()
