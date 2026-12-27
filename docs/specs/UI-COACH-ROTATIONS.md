# UI-COACH-ROTATIONS — Coach View: rotations

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-ROTATIONS` |
| Status | Current |
| Version | 2.3 |
| Applies to | Volley Horizon v1.28.0 |
| Last review | 2026-12-27 |
| Source of truth | `js/coach-rotations.js` (`rotationMetrics`, `renderRotations`, `chartBlock`, `matrixHTML`), `js/coach-core.js` (`rotationTo`, `courtHTML`, `sharedHeading`), `js/coach-nav.js` (page class), `coach.css` |
| Related specs | UI-COACH (shell, period), UI-COACH-HOME, DOM-ROTATION, DOM-LINEUP, DOM-LIBERO-04, DOM-STATS |

## 1. Purpose

The « Rotations » tab compares the six rotations of our team: how each one does when we receive and when we serve,
in side-out, break point and attack, and which ones to watch. It is read during a match, so it favours one dense
screen with a status colour on every figure.

## 2. Scope

- In scope: the title line and its selectors, the court of a rotation, the five indicator cards, the comparison
  chart (consolidated and detail), the overview table.
- Out of scope: the shell and the period selector logic (UI-COACH), the player sheet (UI-PLAYER-CARD).

## 3. Definitions

- Rotation Pn: the rallies played while our setter stood in zone Pn.
- Differential: rallies won − rallies lost in a rotation.
- Reception rallies / service rallies: the rallies of the rotation whose phase is « receive » / « serve ».
- Weak sample: under 3 rallies (comparison) or under 3 receptions, services or attacks (cards, table).
- Status colours: green (strong), a vivid yellow (upper half of the « to watch » band), a strong orange (lower half), red (critical);
  grey and dotted for a weak sample on a card or a table cell. Limits of DOM-STATS: side-out 60 % and 45 %, good reception 50 % and
  35 %, break point 40 % and 25 %, attack 35 % and 15 %.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROTATIONS-01` | The page has no top bar (« ← ACCUEIL », brand, source pill): the tab bar comes first. Under it, one line holds the title « Analyse des rotations » and three compact segmented selectors, 28 px high: the tabs P1…P6, the period (« SET n », « MATCH », « 10 DERNIERS ») and the phase (« TOUT », « RÉCEPTION », « SERVICE »). Under 700 px the selectors go to the next line instead of overflowing. | Product decision of 2026-12-06 |
| `UI-COACH-ROTATIONS-02` | The tabs P1…P6 select a rotation (current rotation by default); each tab is labelled with its differential for screen readers. | Accessibility |
| `UI-COACH-ROTATIONS-03` | The left half of the screen shows the court of the selected rotation, from the current set's line-up, libero included, the libero in P1 only when the phase filter is RÉCEPTION. No card heading. Each player is a round chip with the number, the name below it (11 px, whole, on two lines if needed) and the role abbreviation (Pa, R4, C, Po, L; S, OH, MB, OPP, L in English); no zone. | DOM-LINEUP, DOM-LIBERO-04, UI-PLAYER-CARD-20 |
| `UI-COACH-ROTATIONS-04` | The right half shows five indicator cards for the selected rotation, as high as the court: « Side-out » and « Break point » on the first line, « Attaque SO », « Attaque BP » and « Bonnes réceptions » on the second. Side-out and Break point follow the phase filter. « Attaque SO » is the net efficiency of the attacks of the reception rallies, « Attaque BP » that of the service rallies, whatever the phase filter. Under the figure: « n/d réceptions », « n/d services », « n att. » (never the rallies won of the rotation). The big figure and the dot take the status colour (green, orange, red); a card under 3 samples is neutral grey and dotted. | DOM-STATS, product decision of 2026-12-06 |
| `UI-COACH-ROTATIONS-05` | « Comparaison des rotations » has two buttons « Consolidé » (default) and « Détail ». Every mode puts a heading above its sections, so the layout does not move when the mode changes: « CONSOLIDÉ » (reception and service rallies added up, one full-width graph) or « RÉCEPTION » and « SERVICE » side by side. Each line shows the rotation, a bar, the differential and the rallies won on played (« 6/8 rallyes » in the consolidated mode, « 6/8 » in the detail). No subtitle: the note under the graphs explains the measure. | Product decision of 2026-12-06 |
| `UI-COACH-ROTATIONS-06` | Retired in 2.0 (product owner): the cards « Meilleure rotation » and « À surveiller », and the button « Comparer via les joueurs ». | Product decision of 2026-12-06 |
| `UI-COACH-ROTATIONS-07` | The bars start from a dotted vertical line, the 0: a positive differential goes to the right, a negative one to the left. All the graphs share one scale (the largest absolute differential, 3 at least). Colours: a negative differential is always red; otherwise green above the strong limit, yellow in the upper half of the « to watch » band, orange in its lower half. The limits are those of the side-out (60 / 45) for the reception rallies, of the break point (40 / 25) for the service rallies, and, in the consolidated mode, the two weighted by the rallies of each phase. A weak sample (under 3 rallies) keeps its colour and is outlined with dots. | Product decision of 2026-12-06 |
| `UI-COACH-ROTATIONS-08` | « Vue globale des rotations », under the comparison, is a table with one row per rotation and five columns: Side-out, Break point, Attaque SO, Attaque BP, Bonnes réceptions. Each cell is green, yellow, orange or red with the limits of section 3 (yellow in the upper half of the « to watch » band), grey and dotted for a weak sample. All cells have the same size, with the same 4 px gap between rows and between columns; the label cells (P1…P6) are as high as the others. The row of the selected rotation is framed by a cyan rectangle; a tap on a label selects the rotation. | Product decision of 2026-12-06 |
| `UI-COACH-ROTATIONS-09` | Two buttons next to the title of the table choose what a cell shows, one figure only: « % » (default), the percentage (the net efficiency for the attack); « Nombres », the counts: « n/d » for Side-out, Break point and Bonnes réceptions, and « 2/5/0 » for the attacks (points, attempts that went on, errors; no total, no letters). A legend under the table explains the figures. The other figure is in the tooltip of the cell. The phase selector « TOUT », « RÉCEPTION », « SERVICE » sits beside them and is the same setting as the one of the title line. | Product decision of 2026-12-06 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | Empty variant: disabled P1…P6, no bar, figures « NA ». |
| Rotation never played | No bar (differential 0), values « NA »; its table cells are empty and neutral. |
| Rotation with a weak sample | Coloured as the others, outlined with dots (bars), grey and dotted (cards, table). |
| Screen under 700 px | The title line wraps; the page does not scroll sideways. |

## 6. Data

Rally model rebuilt by DOM-ROTATION (`buildRallies`: rotation, phase, winner per rally). Attack counts come from the
actions of the rallies (`point` = points, `error` = errors, the others went on). State kept in `C`: `rotation`,
`phase`, `rotationView` (« consolidated » or « detail »), `matrixView` (« percent » or « numbers »).

## 7. Interface

`.rotations-head`, `.rotations-bar`, `[data-rotation]` (tabs, table labels), `[data-period]`, `[data-phase]`,
`.rotations-split` (court + `.rotation-kpis`), `.rotation-chart`, `[data-rotation-view]`, `.rotation-bar`
(`strong`, `good`, `watch`, `critical`, `low`), `.rotation-matrix`, `.rm-cell`, `[data-matrix-view]`.

## 8. Accessibility and language

Selector and tab buttons show their state; colour is never the only signal (a weak sample is dotted, the figures are
written). The comparison has a text note. Texts: `coach.*` keys (`coach.pageRotations`, `coach.rotationMatrix`,
`coach.viewConsolidated`, `coach.viewDetail`, `coach.viewPercent`, `coach.viewNumbers`, `coach.attackSO`,
`coach.attackBP`). The selectors are 28 px high, under the 44 px touch target of the rest of the Coach View, by
decision of the product owner.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-ROTATIONS-01` | `tests/coach/test_rotations_page.py::test_title_and_selectors_share_one_line_and_the_top_bar_is_gone`; `tests/coach/test_coach_consistency.py::test_no_horizontal_overflow_on_iphone_and_badge_clear_of_brand` |
| `UI-COACH-ROTATIONS-02` | `tests/coach/test_coach_views.py::test_coach_navigation_live_data_and_player_detail` |
| `UI-COACH-ROTATIONS-03` | `tests/coach/test_coach_views.py::test_coach_courts_use_shared_saturated_role_palette`; `tests/unit/set-lineup.test.js` « the engine replays each set from its own line-up; set 1 is unchanged » |
| `UI-COACH-ROTATIONS-04` | `tests/coach/test_rotations_page.py::test_court_and_five_indicators_share_the_screen_with_status_colours`; `tests/coach/test_coach_consistency.py::test_rotation_side_out_and_break_point_counts_match_their_percentages` |
| `UI-COACH-ROTATIONS-05`, `-07` | `tests/coach/test_rotations_page.py::test_comparison_modes_keep_the_same_layout_and_bars_diverge_from_zero` |
| `UI-COACH-ROTATIONS-06` | `tests/coach/test_rotations_page.py::test_no_best_rotation_no_watch_card_and_no_comparison_through_the_players` |
| `UI-COACH-ROTATIONS-08` | `tests/coach/test_rotations_page.py::test_overview_table_has_one_coloured_row_per_rotation_and_frames_the_selection` |
| `UI-COACH-ROTATIONS-09` | `tests/coach/test_rotations_page.py::test_overview_table_switches_between_percentages_and_numbers` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; replaces the rotations part of `docs/archive/superseded-specs/Volley_Live_Live_Statistics_UI_Specification_v1.1.md`. |
| 1.1 | 2026-11-28 | Side-out and Break point show their own counts (réceptions, services) under the percentage (-04). |
| 2.0 | 2026-12-06 | Page reworked with the product owner: renamed « Rotations », no top bar, title and selectors on one line (-01); court and five indicators sharing the screen, attack split in SO and BP, status colours (-03, -04); comparison in consolidated and detail modes with bars diverging from 0 and four colours (-05, -07); cards of the best and weakest rotation and the button to the players retired (-06); new overview table with its « % » / « Nombres » views (-08, -09). |
| 2.1 | 2026-12-06 | Yellow more vivid and orange more orange so that the two tiers differ clearly (section 3, `-07`, `-08`); the « Nombres » view writes the attack as « 2/5/0 » with a legend under the table (`-09`). |
| 2.2 | 2026-12-10 | « Bonnes réceptions » on its own limits (section 3, `-04`, `-08`, `-09`); « NA »; the bars are shared with « Synthèse » (`-05`, `-07`). |
| 2.3 | 2026-12-27 | Lot C2 review (audit 2026-12-27), against the diff of its sources since 2026-12-10: coach-rotations.js unchanged but for its spec comment; coach-core.js takes the shared helpers and the serve tally of the player model (DOM-STATS-05), lost the TEST mode and gained the highlight of the section shortcuts (UI-COACH-21); coach.css lost dead classes and raised small texts to 11 px (SYS-DESIGN). No requirement changes. |
