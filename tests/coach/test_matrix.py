"""Coach View « Rallye Matrix » (UI-COACH-MATRIX, REQ5): one row per player, one column per rally, a coloured cell
for what the player did; order and visible rallies as on the spectator GRAPH; players sorted by touches."""
import json

from helpers import APP_URI, ROOT

V1 = json.loads((ROOT / "tests/data/As_cannes_vs_Frejus_2026-11-15.capture.v1.json").read_text(encoding="utf-8"))
LIVE_EVENTS = V1["events"][:-6]  # set 2 still being played (40 rallies), set 1 complete


def open_matrix(browser, viewport=None, events=LIVE_EVENTS, window="10"):
    page = browser.new_page(viewport=viewport or {"width": 1180, "height": 820})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(APP_URI)
    page.evaluate(
        "([m, ev]) => { localStorage.clear(); sessionStorage.clear();"
        " localStorage.setItem('volleyCapture.match.v1', JSON.stringify(m));"
        " localStorage.setItem('volleyCapture.events.v1', JSON.stringify(ev)); }",
        [V1["match"], events],
    )
    page.reload()
    page.wait_for_timeout(200)
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(100)
    page.locator('[data-coach-tab="matrix"]').click()
    page.wait_for_timeout(100)
    # « Tout le set » by default (REQ5); most checks run on the 10 most recent rallies.
    assert page.locator("[data-matrix-window]").input_value() == "all"
    if window:
        page.locator("[data-matrix-window]").select_option(window)
        page.wait_for_timeout(100)
    return page, errors


def rally_numbers(page):
    # The header shows no rally number (user decision); the number stays in data-rally and in the cell titles.
    assert page.locator(".mx-rally b").count() == 0
    return [int(x) for x in page.locator(".mx-rally").evaluate_all("h => h.map(x => x.dataset.rally)")]


def test_matrix_tab_card_default_window_and_cell_rules(browser):
    page, errors = open_matrix(browser)
    assert page.locator(".coach-title").inner_text() == "Rallye Matrix."
    assert page.locator('[data-home-open="matrix"]').count() == 0  # the page, not the home screen
    # Default: current set, the 10 most recent rallies, oldest on the left; the rotation of each rally above it.
    assert rally_numbers(page) == list(range(31, 41))
    rotations = page.locator(".mx-rally em").all_inner_texts()
    expected = page.evaluate("() => window.VolleyCoachParts.matrixModel().visible.map(v => v.rally.rotationLabel)")
    assert rotations == expected and all(r in ("P1", "P2", "P3", "P4", "P5", "P6") for r in rotations)
    assert page.locator(".coach-subtitle").inner_text() == "Set 2 · 10 rallyes visibles sur 40"
    # One row per player of the roster; every cell has one of the five states.
    roster = len(V1["match"]["team"]["roster"])
    assert page.locator(".mx-table tbody tr").count() == roster
    states = page.locator(".mx-table tbody .mx-cell").evaluate_all("c => c.map(x => x.className.split(' ')[1])")
    assert len(states) == roster * 10
    assert set(states) <= {"s-point", "s-fault", "s-touch", "s-idle", "s-off"}
    # The cells agree with the events: a player with a winning attack in a rally has a green « + » cell there.
    model = page.evaluate(
        "() => { const m = window.VolleyCoachParts.matrixModel();"
        " return m.visible.map((v, i) => ({n: v.number, events: v.rally.actions.map(e => [String(e.player), e.action,"
        " window.VolleyCoachParts.outcome(e)]), cells: Object.fromEntries(m.rows.map(r => [String(r.player.number),"
        " r.cells[i]]))})); }"
    )
    for col in model:
        for player, action, result in col["events"]:
            if player in ("A", "T"):
                continue
            cell = col["cells"][player]
            if result == "positive" and action in ("attack", "block", "service"):
                assert cell == "point", (col["n"], player)
            else:
                assert cell in ("point", "fault", "touch"), (col["n"], player)
        for player, cell in col["cells"].items():
            if player not in {p for p, _, _ in col["events"]}:
                assert cell in ("idle", "off"), (col["n"], player)
    # Players sorted by touches on the visible rallies, most first.
    touches = [int(x) for x in page.locator(".mx-table tbody .mx-player .mx-count").all_inner_texts()]
    assert touches == sorted(touches, reverse=True)
    # Plain pastel squares, no player name. A band at the top of the cell for the front row (zones 2, 3, 4), at the
    # bottom for the back row (zones 1, 5, 6): 3 + 3 per rally, none when not on court. In a rally where the team
    # touched the ball more than once, its first three touches are numbered 1, 2, 3 in the cells.
    cells = page.locator(".mx-table tbody tr").evaluate_all(
        "rows => rows.map(r => [...r.querySelectorAll('.mx-cell')].map(c => [c.className, c.textContent]))"
    )
    model = page.evaluate(
        "() => window.VolleyCoachParts.matrixModel().visible.map(v => v.rally.actions"
        ".filter(e => e.player !== 'A' && e.player !== 'T').length)"
    )
    for col in range(10):
        column = [row[col] for row in cells]
        assert sum("row-f" in c for c, _ in column) == 3 and sum("row-b" in c for c, _ in column) == 3
        assert all("row-" not in c for c, _ in column if "s-off" in c)
        numbers = sorted(n for _, txt in column for n in txt.split("·") if txt)
        assert numbers == ([str(i) for i in range(1, min(3, model[col]) + 1)] if model[col] > 1 else [])
    assert page.locator(".mx-name").count() == 0
    assert page.locator(".mx-table .s-point").first.get_attribute("title").startswith("Rallye 35 : Point marqué · Ligne ")
    assert page.locator(".mx-legend li").count() == 8  # five states, front row, back row, order
    # The whole legend fits one line in iPad landscape.
    tops = page.locator(".mx-legend > li").evaluate_all("l => l.map(x => Math.round(x.getBoundingClientRect().top + x.offsetHeight / 2))")
    assert max(tops) - min(tops) <= 2, tops
    assert errors == []
    page.close()


def test_order_window_and_set_controls(browser):
    page, errors = open_matrix(browser)
    page.locator('[data-matrix-order="newestFirst"]').click()
    assert rally_numbers(page) == list(range(40, 30, -1))
    page.locator("[data-matrix-window]").select_option("5")
    page.wait_for_timeout(100)
    assert rally_numbers(page) == [40, 39, 38, 37, 36]
    page.locator("[data-matrix-window]").select_option("all")
    page.wait_for_timeout(100)
    assert rally_numbers(page) == list(range(40, 0, -1))
    page.locator('[data-matrix-order="oldestFirst"]').click()
    page.locator('[data-matrix-set="1"]').click()
    page.wait_for_timeout(100)
    numbers = rally_numbers(page)
    assert numbers[0] == 1 and numbers == sorted(numbers) and len(numbers) > 40
    # Constant spacing: every rally column has the same width, one- or two-digit scores alike.
    widths = page.locator(".mx-rally").evaluate_all("h => h.map(x => Math.round(x.getBoundingClientRect().width))")
    assert len(set(widths)) == 1, widths
    # The whole set scrolls inside the table, never the page.
    size = page.evaluate("() => { const s = document.getElementById('coachScreen'); return [s.scrollWidth, s.clientWidth]; }")
    assert size[0] <= size[1]
    assert errors == []
    page.close()


def test_matrix_on_ipad_portrait_and_without_match(browser):
    page, errors = open_matrix(browser, {"width": 820, "height": 1180})
    size = page.evaluate("() => { const s = document.getElementById('coachScreen'); return [s.scrollWidth, s.clientWidth]; }")
    assert size[0] <= size[1]
    assert errors == []
    page.close()
    page = browser.new_page(viewport={"width": 1180, "height": 820})
    page.goto(APP_URI)
    page.evaluate("() => { localStorage.clear(); sessionStorage.clear(); }")
    page.reload()
    page.evaluate("window.VolleyCoach.open()")
    page.wait_for_timeout(100)
    assert page.locator('[data-coach-tab="matrix"]').count() == 0
    page.close()


def test_position_and_player_filters(browser):
    page, errors = open_matrix(browser)
    all_rows = page.locator(".mx-table tbody tr").count()
    page.locator('[data-matrix-role="oh"]').click()
    roles = page.locator(".mx-table tbody .mx-role").all_inner_texts()
    assert roles and set(roles) == {"R4"} and len(roles) < all_rows
    # The player list offers the R4 (OH) only; one player shows one row.
    options = page.locator("[data-matrix-player] option").all_inner_texts()
    assert options[0] == "Tous les joueurs" and all(" R4" in o for o in options[1:])
    value = page.locator("[data-matrix-player] option").nth(1).get_attribute("value")
    page.locator("[data-matrix-player]").select_option(value)
    page.wait_for_timeout(100)
    assert page.locator(".mx-table tbody tr").count() == 1
    assert page.locator(".mx-table tbody .mx-bubble").inner_text() == value
    # Back to « Tous »: every player again, sorted by touches.
    page.locator('[data-matrix-role="all"]').click()
    assert page.locator(".mx-table tbody tr").count() == all_rows
    assert page.locator("[data-matrix-player]").input_value() == ""
    assert errors == []
    page.close()


def test_status_highlight(browser):
    page, errors = open_matrix(browser)
    cells = page.locator(".mx-table tbody .mx-cell")
    assert page.locator(".mx-table .mx-cell.dim").count() == 0
    # A cell of a player not on court has no colour.
    off = page.locator(".mx-table .mx-cell.s-off").first.evaluate("c => getComputedStyle(c).backgroundColor")
    assert off == "rgba(0, 0, 0, 0)"
    # One state chosen: only its cells keep their colour.
    page.locator('[data-matrix-status="fault"]').click()
    assert page.locator('[data-matrix-status="fault"]').get_attribute("aria-pressed") == "true"
    kept = cells.evaluate_all("c => c.filter(x => !x.classList.contains('dim')).map(x => x.className.split(' ')[1])")
    assert kept and set(kept) == {"s-fault"}
    # Two states: both kept; unpressing both brings every colour back.
    page.locator('[data-matrix-status="point"]').click()
    kept = cells.evaluate_all("c => c.filter(x => !x.classList.contains('dim')).map(x => x.className.split(' ')[1])")
    assert set(kept) == {"s-fault", "s-point"}
    page.locator('[data-matrix-status="fault"]').click()
    page.locator('[data-matrix-status="point"]').click()
    assert page.locator(".mx-table .mx-cell.dim").count() == 0
    assert errors == []
    page.close()


def test_cell_popup_opens_the_player_sheet(browser):
    page, errors = open_matrix(browser)
    # The top player (most touches) and a cell where he scored.
    row = page.locator(".mx-table tbody tr").first
    number = row.locator(".mx-bubble").inner_text()
    point = row.locator(".mx-cell.s-point").first
    point.click()
    pop = page.locator(".mx-pop")
    assert pop.is_visible()
    text = pop.inner_text()
    assert "Rallye " in text and "Point marqué" in text
    # The totals are in the player sheet (UI-PLAYER-CARD-83): the pop-up offers « Ouvrir la fiche ».
    assert pop.locator(".mx-pop-stat").count() == 0
    assert pop.locator(".mx-pop-open").inner_text().startswith("Ouvrir la fiche")
    # « ✕ », the backdrop and Escape close it.
    pop.locator(".mx-pop-close").click()
    assert page.locator(".mx-pop").count() == 0
    point.click()
    page.keyboard.press("Escape")
    assert page.locator(".mx-pop").count() == 0
    point.click()
    page.locator(".mx-pop-open").click()
    page.wait_for_timeout(100)
    assert page.locator(".player-focus-view").is_visible()
    assert page.locator(".focus-navigation strong").inner_text().startswith("#" + number.zfill(2))
    # The player label of a row opens the sheet too, and « ← Retour » comes back to the matrix (-72, -68).
    page.locator("[data-focus-court]").click()
    page.wait_for_timeout(100)
    page.locator(".mx-player-open").first.click()
    assert page.locator(".player-focus-view").is_visible()
    page.locator("[data-focus-court]").click()
    page.wait_for_timeout(100)
    assert page.locator(".mx-table").is_visible()
    assert errors == []
    page.close()


def test_row_band_is_a_darker_shade_of_the_cell_in_every_theme(browser):
    page, errors = open_matrix(browser)
    darkness = (
        "c => { const sum = s => s.match(/[0-9]+/g).slice(0, 3).map(Number).reduce((a, b) => a + b, 0);"
        " return [sum(getComputedStyle(c).backgroundColor), sum(getComputedStyle(c, '::before').backgroundColor)]; }"
    )
    for theme in ("night", "carbon", "light", "intense"):
        page.evaluate("t => { window.VolleyTheme.set(t); window.VolleyCoach.render(); }", theme)
        page.wait_for_timeout(100)
        for state in ("s-point", "s-fault", "s-idle"):
            cells = page.locator(f".mx-table .mx-cell.{state}.row-f, .mx-table .mx-cell.{state}.row-b")
            if cells.count():
                body, band = cells.first.evaluate(darkness)
                assert band < body, (theme, state)
    assert errors == []
    page.close()


def test_touch_order_and_impossible_sequences(browser):
    page, errors = open_matrix(browser)
    order = lambda players: page.evaluate(
        "p => window.VolleyCoachParts.matrixTouchOrder({actions: p.map(n => ({player: n, action: 'set', result: 'neutral'}))})",
        players,
    )
    assert order(["8"]) == {}
    assert order(["8", "20", "11", "14"]) == {"8": "1", "20": "2", "11": "3"}
    assert order(["11", "20", "11"]) == {"11": "1·3", "20": "2"}
    # Two touches in a row by the same player cannot happen: nothing is shown for that rally.
    assert order(["8", "8", "11"]) == {}
    assert order(["8", "20", "20"]) == {}
    # Opponent events are not touches of the team.
    assert order(["8", "A", "20"]) == {"8": "1", "20": "2"}
    assert errors == []
    page.close()


def test_colour_hierarchy_and_off_court_cells_visible_in_every_theme(browser):
    # Colour review: the events stand out more than « Pas touché » (dark themes), the events reach 3:1 on the light
    # themes, and « Hors terrain » keeps its outline in every theme (Intense removes shadows).
    page, errors = open_matrix(browser)
    lum = (
        "c => { const v = getComputedStyle(c).backgroundColor.match(/[0-9.]+/g).slice(0, 3).map(Number).map(x => {"
        " x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });"
        " return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }"
    )
    for theme in ("night", "carbon", "light", "intense"):
        page.evaluate("t => { window.VolleyTheme.set(t); window.VolleyCoach.render(); }", theme)
        page.wait_for_timeout(100)
        idle = page.locator(".mx-table .mx-cell.s-idle").first.evaluate(lum)
        point = page.locator(".mx-table .mx-cell.s-point").first.evaluate(lum)
        if theme in ("night", "carbon"):
            assert point > idle * 2, theme
        else:
            page_lum = 1.0 if theme == "intense" else 0.86
            assert (page_lum + 0.05) / (point + 0.05) >= 3, theme
        off = page.locator(".mx-table .mx-cell.s-off").first.evaluate(
            "c => [getComputedStyle(c).borderTopWidth, getComputedStyle(c).borderTopColor]"
        )
        assert off[0] == "1px" and not off[1].endswith(", 0)"), (theme, off)
    assert errors == []
    page.close()
