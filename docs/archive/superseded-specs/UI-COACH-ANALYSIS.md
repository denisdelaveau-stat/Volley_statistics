# UI-COACH-ANALYSIS — Coach View: « Analyse · Joueurs × Actions »

> **Removed on 2026-12-10** (product owner): the page was redundant with the Duel, the ranking and « Équipe ». Kept for history.

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-ANALYSIS` |
| Status | Current |
| Version | 2.3 (promoted from the draft 1.1 of `TO_DO/`; what is not built stays in `TO_DO/UI-COACH-ANALYSIS-NEXT.md`) |
| Applies to | VolleyLive v1.28.0 and later (builds 296 to 313) |
| Last review | 2026-12-10 |
| Source of truth | `js/coach-analysis-model.js` (`window.VolleyAnalysis`: actions, cells, normalisation, confidence, best level), `js/coach-analysis.js` (page and the four displays), `css/coach-analysis.css`; the launch is `analyse()` of `js/coach-roster.js` |
| Related specs | [UI-COACH-ROSTER](UI-COACH-ROSTER.md) (selection and launch), [UI-COACH-DUEL](UI-COACH-DUEL.md) (shortcut), [UI-PLAYER-CARD](UI-PLAYER-CARD.md) (player model, values), [DOM-STATS](DOM-STATS.md), [DOM-THRESHOLDS](DOM-THRESHOLDS.md), [UI-COACH](UI-COACH.md) |

## 1. Purpose

The coach picks two to four players in « Équipe » and one or more actions (the fundamentals); the page shows one row
per player and one column per action, as bars, a radar, trend curves or a comparison by action. It lets a coach build
in a few taps the comparison that answers a specific question (« how do my opposites compare on attack and block this
set? ») instead of opening one fixed page per case. The best level of each action is framed. It describes, it never
ranks.

Design principles: who × what (players chosen once in « Équipe », actions chosen once on the page, the result is their
product); live, no « Générer » button; a level is read against the staff reference, always at 60 % of the normalised
scale; a direction is read from the trend, always an arrow and a word.

## 2. Scope

- In scope: the page opened from « Équipe », the six actions, the period, the four displays, the best level, the
  shortcut to the Duel.
- Out of scope: the selection of the players (UI-COACH-ROSTER); the Duel (UI-COACH-DUEL); the saved views, the options
  pane, the player picker of the page, the team value in the headers, the live updates and the hero of a single player:
  `TO_DO/UI-COACH-ANALYSIS-NEXT.md`.

## 3. Definitions

- Action: one of the six fundamentals, in the fixed order ATTAQUE, BLOC, DÉFENSE, SERVICE, PASSE, RÉCEPTION.
- Cell: the value of one player for one action, with its normalised value, confidence and trend.
- Normalised value (`nv`): 0 to 100, with the staff reference at 60 (section 6.1).
- Best level: the player with the highest normalised value of an action among the chosen players (section 6.3).
- Slot colour: the colour of the row of a player (the first four of a palette of this page), never a quality.

## 4. Requirements

### 4.1 Page, entry and principles

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-01` | The page « Analyse · Joueurs × Actions » opens from « Équipe » with « Analyser » (UI-COACH-ROSTER-15), with the two to four players selected there, in the order of the selection. The tab « Équipe » stays highlighted. « ← Retour à l’équipe » returns to « Équipe » with the selection kept. With a single selected player « Équipe » opens his sheet instead; with more than four players the selection is refused. | UI-COACH-ROSTER-15 |
| `UI-COACH-ANALYSIS-02` | The page reads the Coach View data (UI-COACH-05) and the roster of our team only, and writes nothing: no storage key is created. The choice of the actions and of the display lives in the Coach View state for the session. | UI-COACH-04, SYS-ARCH-07 |
| `UI-COACH-ANALYSIS-05` | The page compares two to four chosen players on chosen actions and never ranks the players: no « classement », no « avantage », no « recommandé », no « remplacer », no overall score, no ranking across actions. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-09` | The page never scrolls horizontally, on iPad portrait and landscape; wide content (the table, the radar value table) scrolls inside its own card. | SYS-DESIGN-05; UI-COACH-MATRIX-08 |

### 4.2 Visual language

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-13` | The four slot colours identify players and never encode quality; they are a palette of this page, distinct from the role palette (SYS-DESIGN-02), and need a SYS-DESIGN update (§5, Impact). A player is also identified by number and surname, never by colour alone. | Proposal; SYS-DESIGN-08 |
| `UI-COACH-ANALYSIS-14` | Green, blue and red encode trend and momentum only on this page, never the level of a value; a trend is always an arrow and a word. | Product decision (REF1); SYS-DESIGN-08 |

### 4.3 Data, indicators and period

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-18` | Six actions are selectable; the display order is always ATTAQUE, BLOC, DÉFENSE, SERVICE, PASSE, RÉCEPTION, whatever the selection order. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-19` | The value shown for an action is the indicator defined by DOM-THRESHOLDS (attack efficiency, blocks per set, good reception %, controlled defence %) for the player and the period, as in PLAYER FOCUS; serve and set values have no as-built definition and follow UI-COACH-COMPARE (archived) (§6.2). This page defines no formula of its own. | DOM-THRESHOLDS-01 to -04; DOM-STATS (screens never compute an indicator of their own) |
| `UI-COACH-ANALYSIS-20` | An action in which a player does not take part (§6.2, participation) is absent from his indicators and shown as `Ne participe pas`; an indicator present with no data yet means the player takes part and is shown as insufficient. | DOM-THRESHOLDS-11 |
| `UI-COACH-ANALYSIS-21` | Each value is normalised (`nv`, 0 to 100, clamped) from the floor, the reference and the ceiling of the indicator for the position of the player (§6.3); the staff reference is always at 60 on the bars, the trend curves and the radar; the scale is fixed and never based on the minimum and maximum of the displayed players. | Product decision (REF1); UI-COACH-COMPARE (archived) |
| `UI-COACH-ANALYSIS-22` | The thresholds come from the threshold preset of the application (« NAIA MEN — DEFAULT », DOM-THRESHOLDS-12) and, in production, through the reference hierarchy of UI-COACH-COMPARE (archived) (individual target, team target for the position, competition default, system fallback); the illustrative thresholds of the prototype (§7.2) are never used. | DOM-THRESHOLDS-12; UI-COACH-COMPARE (archived) |
| `UI-COACH-ANALYSIS-23` | The confidence of a value follows the sample rules of DOM-THRESHOLDS-10 for attack, block, reception and defence, and §6.4 for serve and set: `INSUFFICIENT` (no value or too small a sample), `LOW_SAMPLE` or `NORMAL`. | DOM-THRESHOLDS-10; UI-COACH-COMPARE (archived) |
| `UI-COACH-ANALYSIS-24` | The trend of a value is up, stable or down, or not computable, by the rule of DOM-STATS-13 and UI-COACH-LIVE-14 (last 5 actions against the mean of the actions before, beyond the noise); this page states no threshold of its own (decision O12 on the rule proposed by UI-COACH-COMPARE (archived)). A player who is `UNAVAILABLE`, or whose indicator has no data, is not computable. | DOM-STATS-13; UI-COACH-LIVE-14 |
| `UI-COACH-ANALYSIS-25` | A trend is shown as an arrow, a French word and a colour: `↗` `En hausse` green, `→` `Stable` blue, `↘` `En baisse` red, `–` `Insuffisant` in the secondary colour (§7.1). | Product decision (REF1); UI-COACH-LIVE-15 (blue for neutral) |
| `UI-COACH-ANALYSIS-28` | In the « Comparaison » display the header of an action column shows `équipe {valeur}`: the same indicator over the players of our team who take part in the action, for the active period, weighted by their sample; no value, no mention. | DOM-STATS-03 to -05 |
| `UI-COACH-ANALYSIS-89` | When the live match changes the open Analysis is computed again from the match events (same mechanism as the Duel, `UI-COACH-DUEL-93`): values, samples, trends, momentum, best levels, curves and radar points follow; no section keeps a total of its own. | UI-COACH-OPP-17; DOM-STATS |
| `UI-COACH-ANALYSIS-91` | The order of the players and their slot colours do not change while the player stays selected; the selection, the display, the period and the chosen actions survive a live update. | Product decision |
| `UI-COACH-ANALYSIS-27` | The period is the one of the Coach View (« Set en cours », « Match » or « Récent », the last 10 eligible actions per player and indicator), changed with the period buttons of the page; it applies to values, sample sizes, trends, best levels and displays, and its label appears in the result title (`set en cours`, `match`, `récent`). | Product decision (REF1) |
| `UI-COACH-ANALYSIS-30` | The best level of an action among the selected players follows §6.6: eligible players only, at least two of them, normalised value without the 100 cap, pool of `NORMAL` samples first, ties within 3 points, never a player with an `INSUFFICIENT` value. | Product decision (REF1); O1, O3 |

### 4.4 Actions bar

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-43` | The actions bar is one card at the top of the result area: the title `ACTIONS`, six pills on one line sharing the width equally (height at least 48 px) and, at the right, a select-all link. | Product decision (REF1); SYS-DESIGN-04 |
| `UI-COACH-ANALYSIS-44` | A pill is selected (teal fill, cyan border and text, `✓` under the label, `aria-pressed="true"`) or not (outlined, white text); tapping toggles it. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-45` | A pill is `Hors poste` (dimmed, outlined, caption `Hors poste`, disabled) when none of the selected players takes part in that action; the caption does not change the pill height; with no player selected every pill is enabled. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-46` | The select-all link acts on the allowed actions (those not `Hors poste`): when all of them are selected it reads `Tout désélectionner` and clears them, otherwise `Tout sélectionner` and selects them all (two opposites allow four actions; when those four are on, the link offers to deselect). | Product decision (REF1) |
| `UI-COACH-ANALYSIS-47` | With no action chosen the result reads « Aucune action choisie — Choisissez au moins une action pour afficher les indicateurs. ». | Product decision (REF1) |

### 4.5 Result area

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-60` | The title is « COMPARAISON · {n} joueurs · {m} actions · {période} ». The legend depends on the display (`coach.analysis.legend.*`). | Product decision (REF1) |
| `UI-COACH-ANALYSIS-62` | The best level is marked in Bars and Trend by a rounded frame (2 px, radius 14 px) in the player's colour around the whole cell, and in Radar by a ring (radius 11) around the point; the frame or ring is dashed when the best was chosen among low-sample players only. | Product decision (REF1, v2) |
| `UI-COACH-ANALYSIS-63` | The best-level marker has no badge or number and comes with the visually hidden text `Meilleur niveau sur {ACTION}` (plus ` (échantillon faible)` when dashed); there is none for a single player, for `INSUFFICIENT` players, or when fewer than two players are comparable. | Product decision (REF1); SYS-DESIGN-08 |
| `UI-COACH-ANALYSIS-64` | No layout shift when a frame appears or moves: the frame is a transparent border of the same width, so row heights never change. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-65` | When the selected players do not share a position, the note `Postes différents : les repères staff sont propres à chaque poste, la lecture d’une même barre n’est pas équivalente entre joueurs.` is shown above the result. | Product decision (REF1) |

### 4.6 Display: Barres

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-68` | A bar cell shows, top to bottom: a bar (10 px; track `#1b2c43`; fill in the player colour, width `nv %`; white tick at 60 % of the track, not of the fill), the value (bold, 16 px), the trend arrow and word, and `n = {n}`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-69` | Values are formatted as in PLAYER FOCUS (UI-COACH-LIVE-10): attack efficiency signed whole percent, blocks per set with two decimals, good reception and controlled defence in percent; serve and set as in UI-COACH-COMPARE (archived). | UI-COACH-LIVE-10 (the prototype formats are in §7.2) |
| `UI-COACH-ANALYSIS-70` | A low-sample cell has the bar fill at reduced opacity with a dashed outline and the line `n = {n} · échantillon faible`; an insufficient cell has a dotted empty track, the value `NA`, the text `NA · n = {n}` and no trend colour; a cell of a player who does not take part reads `Ne participe pas` in plain muted text. | Product decision (REF1); DOM-THRESHOLDS-11 |
| `UI-COACH-ANALYSIS-71` | The textual level (`Au-dessus du repère`, `Dans le repère`, `Sous le repère`) is not shown in bar cells (REF1 decision): the level is read from the bar against the tick; it is shown in the radar detail (`-79`). | Product decision (REF1); O5 |

### 4.7 Display: Radar

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-76` | The radar has one axis per comparable action, in the standard action order, evenly spread, the first at the top, clockwise; at least three comparable actions are required, otherwise the radar is replaced by the message `Le radar demande au moins 3 actions comparables` — `{n} action(s) comparable(s) actuellement (les actions sans donnée ne sont pas affichées).` with a button `Revenir aux barres` that sets the display to Bars. Actions with no data for any selected player are listed in the note under the table: `Sans donnée pour ces joueurs (non affichées) : …`. | Product decision (v2); O2 |
| `UI-COACH-ANALYSIS-79` | Tapping a point, or focusing it and pressing `Enter` or `Space`, shows under the chart `#{n} {NOM} · {ACTION} · {valeur} · {niveau} · {flèche mot} · n = {n}` (plus ` · échantillon faible`) and gives the point a white outline; the level reads `Au-dessus du repère` when `nv > 66`, `Sous le repère` when `nv < 54`, otherwise `Dans le repère`; the default text is `Touchez un point pour afficher la valeur, la tendance et l’échantillon.`; the detail line is a polite live region; the selection is cleared when its player or action leaves the view or the display changes. | Product decision (v2) |
| `UI-COACH-ANALYSIS-80` | The radar always comes with a compact value table: one row per player (badge and surname), one column per axis, each cell with the value and the trend arrow (the word for screen readers), the best value outlined, a missing value shown as `–`; the chart and the table stack vertically on narrow screens, the chart width capped at 600 px. | Product decision (v2) |

### 4.8 Display: Tendance

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-84` | A trend curve has the role `img` and the accessible name `Évolution {action} : {mot de tendance}`. | Product decision (v2) |
| `UI-COACH-ANALYSIS-85` | The curves are the real per-action rolling series of the match, `series` array of `{n, normalizedValue, windowSize, complete}` per player and action (§6.1); no curve is synthesised. | UI-COACH-COMPARE (archived) |

### 4.9 Display: Comparaison

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-50` | The control « Affichage » offers « Barres » (default), « Radar », « Tendance » and « Comparaison » as four buttons (`data-analysis-display`); changing it keeps the players, the actions and the period. | Product decision (v2) |
| `UI-COACH-ANALYSIS-100` | **Fourth display « Comparaison »** (built, build 312; product decision of 2026-12-08, from a mock-up of the product owner): the choice `AFFICHAGE` offers « Barres », « Radar », « Tendance » and « Comparaison ». « Comparaison » shows one column per chosen action (title in capitals), and in each column one lane per player in slot order: « MEILLEUR » and the badge above the best level of the action (same rule as `-30`, dashed when the sample is low, with the hidden text of `-63`); a vertical bar whose height is the normalised value (0 to 100) with the staff reference as a dashed line at 60; the value; the badge; the evolution curve of `-81` to `-85`; the trend as arrow and word; `n`. A player who does not take part in an action shows « Ne participe pas »; an insufficient sample shows a dotted empty bar and « – ». Under the columns, « LECTURE RAPIDE »: one descriptive line per player, for each chosen action in which he takes part, the level against the reference (« au-dessus du repère » above 66, « dans le repère », « sous le repère » below 54, as in `-79`) and, when the trend is rising or falling, the trend; « données insuffisantes » when the sample is insufficient. No verdict, no ranking across actions, no overall score. The legend reads « Barre = niveau · pointillé = repère staff · MEILLEUR = meilleur niveau de l’action · courbe = évolution (fenêtre glissante) · flèche = tendance · n = actions comptées ». | Product decision (2026-12-08) |

### 4.10 Duel entry point

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-87` | « Ouvrir en Duel de poste → » is offered only with exactly two selected players of the same position and opens the Duel (UI-COACH-DUEL) with those two players and the active period; if exactly one of the two is on court he is the left player, otherwise the first selected is on the left. | Product decision (REF1); UI-COACH-DUEL-159 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | « Équipe » is not offered; no Analysis. |
| Player who does not take part in an action | « Ne participe pas »; ignored for the best level and the radar axes of that action (`-20`). |
| Insufficient sample | Value « NA », « NA · n = {n} », never framed as best (`-70`, `-30`). |
| Radar with fewer than three comparable actions | The message « Le radar demande au moins 3 actions comparables » and a link « Revenir aux barres » (`-76`). |
| No action chosen | The message of `-47`. |
| Capture v1 without intermediate contacts | Curves and trends are not available with their reason, never zero (UI-COACH-LIVE-11). |

## 6. Data

### 6.1 Normalisation

Each indicator has a floor, a reference and a ceiling for the position of the player; the staff reference is always at
60 (the green limit of DOM-THRESHOLDS), the floor at 0 and the ceiling at 100 once normalised. Normalised value `nv`
(0 to 100), clamped, linear on each side of the reference:

```text
raw ≤ floor                  → nv = 0
floor < raw ≤ reference      → nv = 60 · (raw − floor) / (reference − floor)
reference < raw < ceiling    → nv = 60 + 40 · (raw − reference) / (ceiling − reference)
raw ≥ ceiling                → nv = 100
```

The floor is the orange limit minus the band, the ceiling the green limit plus twice the band (as built; serve and set
use the proposed limits of `js/coach-analysis-model.js`).

### 6.2 Confidence

`INSUFFICIENT` (no value, or a sample below the grey limit of DOM-THRESHOLDS-10), `LOW_SAMPLE` (« échantillon faible »)
or `NORMAL`, per action, as the player model gives it.

### 6.3 Best level of an action

For each chosen action, among the chosen players: eligible players have a value and a confidence other than
`INSUFFICIENT`; with fewer than two eligible players there is no best; the ranking score is the normalised value
without the 100 cap; the pool is the eligible players with `NORMAL` confidence (if there is none, all the eligible
players, and the best is flagged low, dashed); the best is the pool maximum and every pool player within 3 points of it
is also best; a player whose own confidence is `INSUFFICIENT` is never framed.

## 7. Interface

`.an-view` holds the title line (« ← Retour à l’équipe », the period buttons), the actions bar (`.an-pill`,
`data-analysis-all`), the control « Affichage » (`data-analysis-display`) and the result: `.an-table` (Barres,
Tendance, and the value table of the Radar), `.an-radar` (SVG), `.an-cmp` (Comparaison), with `.an-note` (mixed
positions) and `.an-message` (empty states), then the action « Ouvrir en Duel de poste → » (`data-analysis-duel`).
Reference renderings of the prototype (illustrative data): [Bars](../../img/coach/UI-COACH-ANALYSIS_bars.png),
[Radar](../../img/coach/UI-COACH-ANALYSIS_radar.png), [Trend](../../img/coach/UI-COACH-ANALYSIS_trend.png).

## 8. Accessibility and language

Pills are buttons with `aria-pressed`; a best level has the hidden text « Meilleur niveau sur {ACTION} » (plus
« (échantillon faible) »); a trend is always an arrow and a word, never colour alone; the curves have the role `img` and
the name « Évolution {action} : {mot de tendance} »; the radar points are focusable and selected with `Enter` or
`Space`. Texts: `coach.analysis.*` keys in French and English.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-ANALYSIS-01`, `-60` | `tests/coach/test_analysis_page.py::test_opened_from_the_roster_with_the_selection_and_the_team_tab_highlighted` |
| `UI-COACH-ANALYSIS-02` | `tests/unit/coach-sources.test.js` « the Analysis page and its model never touch the storage (UI-COACH-ANALYSIS-02) » |
| `UI-COACH-ANALYSIS-05`, `-65`, `-87` | `tests/coach/test_analysis_page.py::test_mixed_positions_note_the_duel_shortcut_and_no_verdict_or_ranking` |
| `UI-COACH-ANALYSIS-09` | `tests/coach/test_analysis_page.py::test_the_page_fits_an_ipad_in_portrait_without_horizontal_scroll_of_the_page` |
| `UI-COACH-ANALYSIS-13` | `tests/coach/test_analysis_page.py::test_from_two_to_four_players_one_row_each_with_its_own_colour` |
| `UI-COACH-ANALYSIS-14`, `-19`, `-20`, `-68` to `-71` | `tests/coach/test_analysis_page.py::test_bars_cells_show_bar_value_trend_and_sample_and_follow_the_model` |
| `UI-COACH-ANALYSIS-18` | `tests/unit/analysis-model.test.js` « the actions are in the fixed order: attack, block, defence, serve, set, reception (-18) » |
| `UI-COACH-ANALYSIS-21`, `-22` | `tests/unit/analysis-model.test.js` « the staff reference is always 60, the floor 0 and the ceiling 100, linear in between (-21, 6.3) », « serve and set use their proposed limits, the others the preset by position » |
| `UI-COACH-ANALYSIS-23`, `-24`, `-25` | `tests/unit/analysis-model.test.js` « cells and best level on a real match: participation, confidence and the 6.6 rules » |
| `UI-COACH-ANALYSIS-28` | `tests/unit/analysis-model.test.js` « team value of an action: the sample-weighted indicator of the team players who take part in it (-28) »; `tests/coach/test_analysis_page.py::test_action_header_shows_the_team_value_of_the_active_period` |
| `UI-COACH-ANALYSIS-89`, `-91` | `tests/coach/test_duel_page.py::test_a_live_update_computes_the_open_page_again_and_keeps_its_state` (shared mechanism of `coach.js`) |
| `UI-COACH-ANALYSIS-27`, `-84`, `-85` | `tests/coach/test_analysis_page.py::test_trend_curves_use_the_model_series_and_the_period_follows_the_coach_view` |
| `UI-COACH-ANALYSIS-30`, `-62` to `-64` | `tests/unit/analysis-model.test.js` « best level: ties within 3 points, pool of normal samples first, none under two eligible players (6.6) »; `tests/coach/test_analysis_page.py::test_best_level_frames_follow_the_model_and_never_mark_insufficient_players` |
| `UI-COACH-ANALYSIS-43` to `-47` | `tests/coach/test_analysis_page.py::test_actions_pills_toggle_off_post_and_select_all` |
| `UI-COACH-ANALYSIS-50` | `tests/coach/test_analysis_page.py::test_opened_from_the_roster_with_the_selection_and_the_team_tab_highlighted` (the four buttons) |
| `UI-COACH-ANALYSIS-76`, `-79`, `-80` | `tests/coach/test_analysis_page.py::test_radar_axes_points_and_the_three_action_minimum` |
| `UI-COACH-ANALYSIS-100` | `tests/coach/test_analysis_page.py::test_comparison_display_columns_bars_best_level_quick_reading_and_no_verdict` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 2.0 | 2026-12-08 | Promoted to `docs/specs/` as built (builds 296 to 313): the page opened from « Équipe », the six actions, the period of the Coach View, the four displays (Barres, Radar, Tendance, Comparaison), the best level, the shortcut to the Duel. The requirements not built (saved views, options pane, player picker of the page, team value, live updates, hero of a single player, baseline) are in `TO_DO/UI-COACH-ANALYSIS-NEXT.md`, which keeps the history of the drafts 1.0 and 1.1. |
| 2.1 | 2026-12-08 | `-28` built (team value in the headers of the « Comparaison » display). `-86` (status message) is retired: the messages live in the action bar of « Équipe » (UI-COACH-ROSTER-55 to -57). |
| 2.2 | 2026-12-08 | Live update (`-89`, `-91`) built with the Duel (decision D4). |
| 2.3 | 2026-12-10 | Good receptions (`-19`, `-69`); « NA » (`-70`). |
