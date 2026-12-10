# UI-COACH-ROSTER — Coach View: « Équipe », the squad with momentum

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-ROSTER` |
| Status | Current |
| Version | 2.7 |
| Applies to | VolleyLive v1.28.0 (builds 310 to 313) |
| Last review | 2026-12-10 |
| Source of truth | `js/coach-roster.js` (page, selection, launches), `js/coach-roster-model.js` (entries, momentum), `css/coach-roster.css`, `js/coach-nav.js` (tab), `js/coach-home.js` (card), `coach.js` (dispatch, state reset) |
| Related specs | UI-COACH (shell, tabs), UI-COACH-HOME (card), UI-PLAYER-CARD (player model, sheet), DOM-STATS (trends), UI-COACH-DUEL (destination of the launch) and UI-COACH-ANALYSIS (destination of « Analyser ») |

## 1. Purpose

The page « Équipe » shows every player of our team as a square card with a **momentum band** (rising, stable, falling or
insufficient), the status on court, on the bench or unavailable, and a selection ring. It replaces the former page
« Joueurs » (ranking table). It is the way into three things: the player sheet (one player), the **Analyse · Joueurs ×
Actions** (two to four players) and the **Duel de poste** (two players of the same position). It is for the coach on an
iPad, at any moment of a match.

Look of the page (Nuit theme, illustrative data): [Équipe](../img/coach/roster_night.png).

## 2. Scope

- In scope: the tab and its home card, the heading with its filters, the cards, the momentum, the selection, the action
  panel, the launches of the sheet, the Duel and the Analysis, empty variant.
- Out of scope: the destinations themselves (the player sheet UI-PLAYER-CARD, the Duel UI-COACH-DUEL and the Analysis
  UI-COACH-ANALYSIS); the players of the opposing team and players without a jersey number (our team only); a filter
  by position after the first tap (dropped: the selection is free, up to four players of any position, and the Duel
  needs two of the same position, `-12`).

## 3. Definitions

- Momentum: the direction a player is going (not a level), from the trends of the indicators of his position (`-07`).
- Counted indicators: the PERFORMANCE indicators of the position (`VolleyRoster.COUNTED`); workload and profile indicators are never counted.
- Slot: the colour of a selected card by order of selection: 1 cyan, 2 lavender, 3 amber, 4 pink.
- Position groups, in the fixed order of the page: R4 (réceptionneurs-attaquants), Pointus, Centraux, Passeurs, Libéros.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROSTER-01` | « Équipe » is the tab after « Rotations » (`⌂`, « Vue coach », « Live court », « Rotations », « Équipe », « Classement », « Rallye Matrix », « Synthèse »), with a card on the home screen; the page « Joueurs » no longer exists. | Product (2026-12-07) |
| `UI-COACH-ROSTER-02` | The title « Équipe. » and the filters are on one line like « Analyse des rotations »: the position tabs (« Tous », « R4 », « Pointus », « Centraux », « Passeurs », « Libéros ») and the three momentum toggles (↗ « En hausse », → « Stable », ↘ « En baisse », « NA »), as segmented groups 28 px high, cyan selection; on a narrow window (under 648 px) they wrap. | UI-COACH-ROTATIONS-01 |
| `UI-COACH-ROSTER-03` | One card per player of the roster, in the fixed order of the position groups then ascending jersey number, whatever the momentum: the filters and the momentum never reorder. | Product |
| `UI-COACH-ROSTER-04` | A card shows: the jersey number, the status mark right of it (● on court, ○ on the bench, ⊘ unavailable; the libero on court included), the name in capitals on **one line, whole** (its font shrinks until it fits), the position chip in the role colour (tab « Tous » only), the momentum band and the selection ring at the top right. No ball or other mark for the players on court. | Product (2026-12-07) |
| `UI-COACH-ROSTER-05` | The bottom of the card is the band of the counted indicators (`-07`): one segment per indicator with its letter and the arrow of its trend, in the colour of its **level** (green « Bon », orange « À surveiller », red « Difficulté », grey « NA »). The card itself is tinted with the level of the player, the one of his Live court card on the current set (UI-COACH-LIVE-03); the arrow of his momentum is beside the status mark and has no colour. The segments of the indicators the coach did not pick are faded (`-62`). | UI-COACH-18; product owner, 2026-12-10 |
| `UI-COACH-ROSTER-06` | The grid has square cards: 5 per row from 1000 px (the sixth column holds the action panel, `-12`), 4 per row under 1000 px, 3 under 700 px, 2 under 648 px; no horizontal scroll. | iPad landscape and portrait |
| `UI-COACH-ROSTER-07` | Momentum of a player: the counted indicators of his position, A B D S R P as per position (OH: A R D S; OPP and MB: A B D S; S: P B D S; L: R D P). An indicator is computable when the player model gives its trend (`trendKnown`, DOM-STATS-13); with no computable indicator the momentum is « NA » (never « Stable » by default); otherwise rising minus falling indicators decides (≥ 1 rising, ≤ −1 falling, else stable). The momentum reads the whole match, beyond chance. An unavailable player has no momentum computed. | DOM-STATS-13, UI-PLAYER-CARD-14 |
| `UI-COACH-ROSTER-08` | The momentum reads the whole match whatever the period of the Coach View; the page has no period control, and its legend gives the level colours (« Niveau · set n »), the momentum arrows (« Momentum · match ») and the status symbols with « N sur le terrain ». | Product; decision of 2026-12-08 |
| `UI-COACH-ROSTER-62` | **Indicators that count**: above the cards, six buttons A B D S R P (44 px, `aria-pressed`); the coach picks 0 to 4 of them; none picked (default) means the indicators of the position; picked ones replace the position's for the momentum of every card; the legend of the card follows. State in memory only (`C.rosterIndicators`). | Product; decision of 2026-12-08 |
| `UI-COACH-ROSTER-09` | A position tab keeps the players of that position; the momentum toggles combine with the tab (and between them: a card is kept when its momentum is one of the toggled ones); the position chip is hidden inside a position tab. | Product |
| `UI-COACH-ROSTER-10` | **A tap anywhere on a card selects it, a second tap unselects it** (the card is one button; it no longer opens the player sheet). Up to four players, of any position; the selected cards take the colour of their slot (2 px border, tinted background, ring filled with a check). | Product (2026-12-07) |
| `UI-COACH-ROSTER-11` | An unavailable player cannot be selected, nor a fifth player: the card is `aria-disabled` and a tap shows a notice for about 3 seconds (« Joueur indisponible », « Quatre joueurs sont déjà choisis. Retirez-en un pour en changer. ») in the panel; when four are selected the other cards are dimmed (the text is not). | Product |
| `UI-COACH-ROSTER-12` | The action panel is the sixth column from 1000 px (sticky under the tab bar) and a bar under the cards below: three buttons in this order, « Fiche joueur » (enabled with exactly one player selected), « Analyser » (two to four), « Lancer le Duel de poste » (exactly two of the same position), then a fixed help text or the refusal notice. The panel never shows the names of the selected players and has no « Effacer » button: the selection is cleared by tapping the cards again. | Product (2026-12-07) |
| `UI-COACH-ROSTER-13` | « Fiche joueur » opens the sheet of the selected player; the arrows of the sheet go through the cards shown, and « ← Retour » comes back to « Équipe » with its tab, its filters, its selection and its scroll. | UI-PLAYER-CARD-70 |
| `UI-COACH-ROSTER-14` | « Lancer le Duel de poste » opens the Duel with the two players; the one on court is on the left when only the second selected is on court; the period of the Coach View is passed. With a single selected player the button is also enabled when the position has another available player: the Duel fills the other slot by default (UI-COACH-DUEL-11). | UI-COACH-DUEL-159, -11 |
| `UI-COACH-ROSTER-15` | « Analyser » opens « Analyse · Joueurs × Actions » with the selected players in the order of the selection and the period of the Coach View; « Équipe » stays the highlighted tab on both destinations. | UI-COACH-ANALYSIS-01 |
| `UI-COACH-ROSTER-16` | Without a match, « Équipe » shows its empty variant (« 0 joueur », « Aucun match chargé ») like the other pages. | UI-COACH-15 |
| `UI-COACH-ROSTER-17` | **Signaux contrastés**: when one counted indicator rises and another falls (`mixedSignals` of the model), the card shows a « ⇅ » in the accent colour at the top right, next to the status mark; the accessible name of the card adds « Signaux contrastés » and the legend explains « ⇅ Signaux contrastés ». The card keeps the colour of its level. | Product (2026-12-08, variant A) |
| `UI-COACH-ROSTER-18` | A selected player who becomes unavailable (the data changes while the page is open) is removed from the selection, the others are kept, and the panel shows « Joueur indisponible : sélection retirée » for about 3 seconds. | Product (2026-12-08) |
| `UI-COACH-ROSTER-19` | **Comparer avec un autre joueur**: the button « ⇄ Comparer » (tooltip « Comparer avec un autre joueur ») of the player sheet (UI-PLAYER-CARD-162) comes back to « Équipe » with this player as the only selected one and the tab of his position; the momentum filters are cleared; the coach then taps the second player. | Product (2026-12-08) |
| `UI-COACH-ROSTER-63` | « Fiche par poste », at the end of the line of the indicators (`-62`), opens the page of UI-COACH-TEAM-SHEET. | Product owner, 2026-12-10 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| A player with no computable trend | Momentum « NA », never « Stable » (`-07`). |
| Too few actions in the current set | Grey card: the level is not judged (`-05`). |
| Unavailable player (not present) | Dashed border, band « Indisponible », not selectable (`-11`). |
| Four players selected | The other cards are dimmed and refuse the tap with a notice (`-11`). |
| Two players of different positions | « Analyser » only: the Duel needs the same position (`-12`). |
| Return from a sheet, the Duel or the Analysis | Tab, filters, selection and scroll are restored (`-13`). |
| Source (match) changes | The selection, the filters and the tab are reset. |
| A selected player becomes unavailable | Removed from the selection with a notice of about 3 seconds (`-18`). |
| Contrasted signals (one indicator up, another down) | « ⇅ » on the card and in the legend (`-17`). |

## 6. Data

Reads the Coach View data through `VolleyRoster.entries(data, scope)`: one entry per player (`playerId`, `jerseyNumber`,
`displayName`, `position`, `status` ON_COURT / BENCH / UNAVAILABLE, `momentum`). The trends come only from the player
model (`VolleyPlayer.stats`, `trend` and `trendKnown`): no second trend definition. Writes nothing. The state
(`C.rosterTab`, `C.rosterMomentum`, `C.rosterSelected`, `C.rosterNotice`) is kept in memory only; launches set `C.duel`
(`{screen, position, left, right, period}`) and `C.analysis` (`{players, period}`).

## 7. Interface

View `C.view = 'roster'`; tab `[data-coach-tab="roster"]`; heading `.rotations-head` with `.rs-filters` (`.rs-tabs`,
`.rs-status`); `.rs-split` holding the grid `.rs-grid` (`data-open-list`) and the panel `.rs-actions`
(`.rs-sheet`, `[data-roster-analyse]`, `[data-roster-launch]`, `.rs-message`); card `article.rs-card` (`.rs-court`,
`.rs-bench`, `.rs-out`, `.rs-m-rising|stable|falling|none`, `.rs-slot1…4`, `.rs-dim`) with one button
`.rs-body[data-roster-select][data-roster-player]` holding `.rs-ring`, `.rs-num`, `.rs-dot`, `.rs-name`, `.rs-pos` and
`.rs-band`, and `.rs-mixed` (« ⇅ ») for contrasted signals. Colours are the tokens `--rs-*` of `.rs-view` (light variants under `html[data-tone='light']`).

## 8. Accessibility and language

The card is a button with an accessible name (« #7, Nom, Réceptionneur-attaquant, Sur le terrain, Momentum : En hausse »)
and `aria-pressed`; the panel message is a polite live region; the momentum is an arrow and a word, not a colour only;
the card is much larger than 44 px. Texts: `coach.roster.*` keys (French and English).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-ROSTER-01`, `-03` | `tests/coach/test_roster_page.py::test_tab_after_rotations_and_a_card_per_player_in_the_fixed_order`, `tests/coach/test_coach_home.py::test_home_opens_first_with_one_card_per_page_and_attention_states` |
| `UI-COACH-ROSTER-02` | `tests/coach/test_roster_page.py::test_filters_share_the_line_of_the_title` |
| `UI-COACH-ROSTER-04` | `tests/coach/test_roster_page.py::test_card_content_square_shape_circle_momentum_band_and_legend`, `::test_players_on_court_are_shown_by_the_dot_only_no_ball`, `::test_names_stay_on_one_line_and_complete` |
| `UI-COACH-ROSTER-05` | `tests/coach/test_roster_page.py::test_momentum_band_is_tinted_with_the_trend_and_spans_the_card` |
| `UI-COACH-ROSTER-06` | `tests/coach/test_roster_page.py::test_columns_by_width_and_no_horizontal_scroll` |
| `UI-COACH-ROSTER-07` | `tests/unit/roster-model.test.js` « the indicators counted by position are the PERFORMANCE ones of UI-COACH-ROSTER-59 », `tests/unit/roster-model.test.js` « momentum: one rising indicator among stable ones is RISING, a falling one FALLING, equal numbers STABLE (-63) », `tests/unit/roster-model.test.js` « momentum: with no computable indicator the state is INSUFFICIENT, never STABLE or zero; one is enough », `tests/unit/roster-model.test.js` « momentum: the indicators chosen by the coach alone count, none chosen means those of the position » |
| `UI-COACH-ROSTER-03` (model), `-07` (unavailable) | `tests/unit/roster-model.test.js` « entries of a real match: one per player, fixed order, status and momentum (-09, -10, -18) », `tests/unit/roster-model.test.js` « entries: a player who is not present is UNAVAILABLE with no momentum computed (-11, -63) » |
| `UI-COACH-ROSTER-08` | `tests/coach/test_roster_page.py::test_the_momentum_reads_the_match_and_the_coach_chooses_up_to_four_indicators` |
| `UI-COACH-ROSTER-62` | `tests/coach/test_roster_page.py::test_the_momentum_reads_the_match_and_the_coach_chooses_up_to_four_indicators` |
| `UI-COACH-ROSTER-09` | `tests/coach/test_roster_page.py::test_momentum_filters_combine_with_the_position_tab_and_never_sort` |
| `UI-COACH-ROSTER-10` | `tests/coach/test_roster_page.py::test_selection_of_up_to_four_players_with_slot_colours` |
| `UI-COACH-ROSTER-11` to `-12`, `-14` | `tests/coach/test_roster_page.py::test_action_bar_messages_clear_notices_and_launch`, `tests/coach/test_duel_page.py::test_two_identity_cards_the_period_and_the_picker_of_b` |
| `UI-COACH-ROSTER-13` | `tests/coach/test_roster_page.py::test_a_tap_anywhere_selects_and_the_sheet_opens_from_the_player_sheet_button`, `tests/coach/test_player_sheet.py::test_every_entry_point_opens_the_right_player` |
| `UI-COACH-ROSTER-15` | `tests/coach/test_analysis_page.py::test_opened_from_the_roster_with_the_selection_and_the_team_tab_highlighted` |
| `UI-COACH-ROSTER-16` | `tests/coach/test_empty_state.py::test_coach_empty_file_replay_and_unload` |
| `UI-COACH-ROSTER-17` | `tests/coach/test_roster_signals.py::test_contrasted_signals_mark_the_card_its_name_and_the_legend` |
| `UI-COACH-ROSTER-18` | `tests/coach/test_roster_signals.py::test_a_selected_player_who_becomes_unavailable_is_removed_with_a_notice` |
| `UI-COACH-ROSTER-19` | `tests/coach/test_roster_signals.py::test_compare_on_the_sheet_returns_to_the_roster_with_this_player_and_the_momentum_band_is_shown` |
| `UI-COACH-ROSTER-05` (themes), `-08` (legend), `-12` (panel on the iPad) | Manual: on the iPad, in Nuit, Carbone, Clair and Intense, check the band colours, the legend and the sticky panel in landscape and portrait |
| `UI-COACH-ROSTER-63` | `tests/coach/test_team_sheet.py::test_positions_and_sets_without_any_player_figure` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0–1.4 | 2026-12-07 | Draft `TO_DO/UI-COACH-ROSTER.md` (« Effectif »): roster of square cards with a momentum band, Duel selection of two players. |
| 2.0 | 2026-12-08 | Implemented and moved to `docs/specs/` (builds 293 to 308). Decisions: the page is « Équipe » and replaces « Joueurs »; selection of up to four players serving the Duel (two of the same position) and the Analysis (two to four); a tap anywhere on a card selects it; the action panel on the right (« Fiche joueur », « Analyser », « Lancer le Duel de poste »), no « Effacer » and no names of the selected players; five cards per row in landscape; name on one line; no ball for the players on court; tinted momentum band over the full width; filters like « Analyse des rotations ». The unit tests keep the numbers of the draft in their titles. |
| 2.1 | 2026-12-08 | « Signaux contrastés » ⇅ on the card (`-17`), removal of a player who becomes unavailable (`-18`), « Comparer avec un autre joueur » from the sheet (`-19`); the momentum band of the sheet is in UI-PLAYER-CARD-163. |
| 2.2 | 2026-12-08 | The sheet button of `-19` reads « ⇄ Comparer » (see UI-PLAYER-CARD `-162`). |
| 2.3 | 2026-12-08 | The notes `TO_DO/UI-COACH-ROSTER-NEXT.md` are removed: every item was built (`-17`, `-18`, `-19`, UI-PLAYER-CARD-163), dropped (filter by position after the first tap) or out of scope (our team only), now in section 2. |
| 2.4 | 2026-12-08 | The reference match gives a readable momentum (not « Insuffisant ») to four outside hitters, both opposites and both middles; the bench players who never play stay « Insuffisant » (`-61`). |
| 2.5 | 2026-12-09 | Momentum reads the whole match with the new trend rule (`-07`, `-08`); segmented band, colour only (`-05`); picker of indicators A B D S R P (`-62`). |
| 2.6 | 2026-12-10 | Tab order with « Classement » (`-01`). |
| 2.7 | 2026-12-10 | Colours say the level, arrows the momentum (`-05`, `-08`, `-17`); « NA » (`-02`, `-07`); button « Fiche par poste » (`-63`). |
