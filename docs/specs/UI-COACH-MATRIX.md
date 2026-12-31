# UI-COACH-MATRIX — Coach View: « Rallye Matrix »

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-MATRIX` |
| Status | Current |
| Version | 1.5 |
| Applies to | VollEYes v1.28.0 |
| Last review | 2026-12-31 |
| Source of truth | `js/coach-matrix.js` (`renderMatrix`, `matrixModel`), `css/coach-matrix.css`, `coach.js` (controls), `js/coach-nav.js` (tab), `js/coach-home.js` (card) |
| Related specs | UI-COACH (shell, tabs), UI-COACH-HOME (card), UI-COACH-LIVE (on-court rule, outcome of an action), UI-SPECTATOR (GRAPH order and visible rallies), SYS-DESIGN |

## 1. Purpose

One screen that shows every player of the team against every rally of a set: who was on court, who touched the ball,
who scored and who made a fault. The coach sees at a glance who is involved and who is not, rally after rally.
Change request REQ5, validated on the iPad on 2026-12-01 (baseline below).

Reference rendering (validated): [Nuit](../img/coach/rallye_matrix_night.png),
[Carbone](../img/coach/rallye_matrix_carbon.png), [Clair](../img/coach/rallye_matrix_light.png).

## 2. Scope

- In scope: the « Rallye Matrix » tab, home card, set choice, column order, visible rallies, cell rules, row order.
- Out of scope: opponent players, filters by skill, export.
- In scope (filters): one position and / or one player.

## 3. Definitions

- Touch: an action of the player recorded in the rally (any skill).
- Point: an action of the player in the rally with a positive outcome on attack, block or serve (as on Live court).
- Fault: an action of the player in the rally with a negative outcome (as on Live court).
- On court: in the line-up of the rally with the libero applied (`VolleyRotation.onCourt`), or with an action in it;
  the replaced middle blocker is not on court while the libero is in.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-MATRIX-01` | A « Rallye Matrix » tab (after « Équipe ») and home card open the page when a match is loaded; no tab without a match. The page has no top bar and its title is compact (same heading layout as « Rotations »). | REQ5 |
| `UI-COACH-MATRIX-02` | One row per player **who played in the set** (on court in at least one of its rallies, whatever the window; a player who never entered has no row): role bubble with the jersey number in the role colour (shared palette), role (S, OH, MB, OPP, L) and, next to them, the number of touches on the visible rallies; no name. The label is a button that opens the player sheet (UI-PLAYER-CARD-72); ‹ › of the sheet follow the rows. | REQ5; SYS-DESIGN-02; UI-PLAYER-CARD |
| `UI-COACH-MATRIX-03` | One column per visible rally: the rotation of the rally (setter zone, « P1 » to « P6 »), then the score after it (no rally number: it is in the cell titles) on two lines (ours above, so every column keeps the width of a cell and the spacing stays constant), a green underline when we won it, red when lost. | REQ5 |
| `UI-COACH-MATRIX-04` | A cell is a plain square in a vivid colour, without symbol, and takes the first state that applies: green the player scored; red the player made a fault; blue the player touched the ball; grey the player was on court without touching it (discreet, `-13`); no colour (outline only) the player was not on court. A cell of a player on court has a band in a darker shade of its colour (every theme): at the top for the front row (zones 2, 3, 4), at the bottom for the back row (zones 1, 5, 6), from the line-up of the rally, libero applied. When the team touched the ball more than once in the rally, its first three touches are numbered « 1 », « 2 », « 3 » in the cells of the players who made them (« 1·3 » for a player with two); when the same player has two touches in a row among them (impossible, a capture error), no order is shown for that rally. A legend names the five states, the two bands and the numbers; each cell has a title « Rallye n : état ». | REQ5 (user decisions: colour only, pastel; row bands; touch order) |
| `UI-COACH-MATRIX-05` | « Chrono » (default, oldest first) / « Inverse » (newest first) sets the column order; the window list 5, 10 or « Tout le set » (default) keeps the most recent rallies of the set, as on the spectator GRAPH view. | REQ5; UI-SPECTATOR |
| `UI-COACH-MATRIX-06` | Rows are sorted by touches on the visible rallies, most first, then by points, then by jersey number; the order follows every change of window, order or set. | REQ5 |
| `UI-COACH-MATRIX-07` | The current set is shown by default; « SET n » buttons (when the match has more than one set) show another set. | Product |
| `UI-COACH-MATRIX-09` | Filter: position buttons « Tous », S, OH, MB, OPP, L limit the rows shown; the ranking of the rows is kept. There is no player list: a player has his sheet (`-02`). All the filters (set, order, window, position) are on **one line** with the title, built like the selectors of « Analyse des rotations » (segmented groups, 28 px, rounded cells, cyan selection; the positions take the free width) with no subtitle; they wrap under 700 px, and go to a second line under the title when they do not fit next to it (longer words of another language, iPad portrait) instead of shrinking under their text. | REQ5; Product (2026-12-08) |
| `UI-COACH-MATRIX-10` | The five states of the legend are toggles (40 px high, accent outline when on): with one or more chosen, only the cells of those states keep their colour and band, the others turn neutral (outline only); with none chosen, every cell is coloured. Rows and columns are unchanged. | REQ5 |
| `UI-COACH-MATRIX-11` | A tap on a cell opens a pop-up: the player (bubble, name, position), « Rallye n · Pn · score », the state of the cell and the row, the actions of the player in that rally, and « Ouvrir la fiche › », which opens the player sheet; the totals are in the sheet (UI-PLAYER-CARD-72, -83). « ✕ », the backdrop or Escape close it; the focus goes back to the cell. | REQ5; UI-PLAYER-CARD |
| `UI-COACH-MATRIX-12` | The legend fits one line in iPad landscape with short labels: « Point », « Faute », « Touché », « Pas touché », « Hors terrain », « Avant », « Arrière », « 1 2 3 : ordre des touches »; the pop-up says « Point marqué », « Faute », « Touché », « Pas touché », « Pas sur le terrain ». | REQ5 |
| `UI-COACH-MATRIX-13` | Colour hierarchy: the events (point, fault, touch) stand out more than « Pas touché ». Dark themes: bright events on a dark grey « Pas touché » (#34465e, Carbone #3a3f47); light theme (Clair): deep events (#0a8a5c, #d32f2f, #1f5fc4, at least 3:1 on the page) on a very light grey (#d5dbe2). « Hors terrain » is drawn with a 1 px border, visible in every theme. On Carbone the band of « Pas touché » is dark grey (#272b31), not black, so it stays visible on the black page. | REQ5 colour review |
| `UI-COACH-MATRIX-08` | The table scrolls sideways inside its own box with the player column kept visible; the page never scrolls sideways (iPad landscape and portrait); cells are 30 px. | SYS-DESIGN-05 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | No tab, no card. |
| Set without rally | « 0 rallye ». |
| Capture with decisive actions only | No blue cell: a touch that does not end the rally is not recorded. |

## 6. Data

Reads the Coach View rallies (UI-COACH-05) and the roster; writes nothing. Page state: `C.matrixSet`, `C.matrixOrder`
(`oldestFirst`, `newestFirst`), `C.matrixWindow` (`5`, `10`, `all`, default `all`), `C.matrixRole`, `C.matrixPlayer`, `C.matrixStatus` (chosen states), kept while the Coach View is open.

## 7. Interface

View `C.view = 'matrix'`; tab `[data-coach-tab="matrix"]`; home card `[data-home-open="matrix"]`; controls
`[data-matrix-set]`, `[data-matrix-order]`, `[data-matrix-role]`, `[data-matrix-status]`, `select[data-matrix-window]`, `select[data-matrix-player]`; table `.mx-table`, cells
`.mx-cell.s-point|s-fault|s-touch|s-idle|s-off`; model `P.matrixModel()`.

## 8. Accessibility and language

The states are told by colour only (user decision, REQ5; exception to SYS-DESIGN-08); the legend and the cell titles name them. Texts: `matrix.*` keys
and the spectator `spectator.order*`, `spectator.visibleRallies`, `spectator.wholeSet` keys (SYS-I18N).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-MATRIX-01` to `-04`, `-06` | `tests/coach/test_matrix.py::test_matrix_tab_card_default_window_and_cell_rules`; `-01` card: `tests/coach/test_coach_home.py` |
| `UI-COACH-MATRIX-05`, `-07`, `-08` | `tests/coach/test_matrix.py::test_order_window_and_set_controls`, `::test_matrix_on_ipad_portrait_and_without_match` |
| `UI-COACH-MATRIX-09` | `tests/coach/test_matrix.py::test_position_and_player_filters` |
| `UI-COACH-MATRIX-10` | `tests/coach/test_matrix.py::test_status_highlight` |
| `UI-COACH-MATRIX-11` | `tests/coach/test_matrix.py::test_cell_popup_opens_the_player_sheet` |
| `UI-COACH-MATRIX-12` | `tests/coach/test_matrix.py::test_matrix_tab_card_default_window_and_cell_rules` (single line at 1180 px) |
| `UI-COACH-MATRIX-13` | `tests/coach/test_matrix.py::test_colour_hierarchy_and_off_court_cells_visible_in_every_theme` |
| Validated rendering (all requirements, 4 themes) | `tests/coach/test_matrix_baseline.py::test_rallye_matrix_matches_the_validated_baseline` against `tests/visual_baselines/rallye_matrix_v1.json` (cell states, bands, orders, computed colours, sizes, legend; font-independent, so identical on Windows and on the Linux CI). A wanted visual change regenerates it with `UPDATE_BASELINES=1`. |
| `UI-COACH-MATRIX-04` (band) | `tests/coach/test_matrix.py::test_row_band_is_a_darker_shade_of_the_cell_in_every_theme` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-01 | First version (change request REQ5, `docs/archive/change-requests/VolleyLive_Change_Requests_REQ3-REQ6.md`): plain pastel squares, no symbol, no player name; on court without touching: light grey; not on court: no colour; vivid cell colours with a darker row band. |
| 1.1 | 2026-12-01 | Validated on the iPad: colour review (`-13`), reference images and the font-independent baseline `tests/visual_baselines/rallye_matrix_v1.json`. |
| 1.2 | 2026-12-06 | Heading layout of the other Coach View pages: no top bar, compact title (`-01`). |
| 1.3 | 2026-12-08 | Only the players who played have a row (`-02`); « Chrono » / « Inverse » (`-05`); the player list and the subtitle are removed and every filter is on the title line like « Analyse des rotations » (`-09`). The baseline `rallye_matrix_v1.json` lost the row of the player who did not play. |
| 1.4 | 2026-12-24 | Intense theme removed (`-13`). |
| 1.5 | 2026-12-31 | Filters go to a second line when they do not fit next to the title (UI-COACH-MATRIX-09) |
