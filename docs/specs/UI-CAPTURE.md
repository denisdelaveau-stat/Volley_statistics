# UI-CAPTURE — Capture screen: score, input modes, history, end of set

| Field | Value |
|---|---|
| Spec ID | `UI-CAPTURE` |
| Status | Current |
| Version | 1.26 |
| Applies to | VollEYes v1.29.0+ |
| Last review | 2027-01-01 |
| Source of truth | `runtime-input.js`, `runtime-input.css`, `js/voice-capture.js` (SPEECH), `js/index-capture-tools.js`, `js/index-capture-engine.js`, `index.html` (`#capturePanel`), `css/index-*.css` |
| Related specs | UI-CAPTURE-VOICE (SPEECH), DOM-MATCH, DOM-ROTATION, DOM-LIBERO, UI-SUBS, UI-SETLINEUP, UI-HUB (entry), SYS-DATA (events), SYS-I18N |

## 1. Purpose

The capture screen is where the scorer records the match live, one action at a time: who played, which action, which
result. It shows the score and the sets, lets the scorer correct the last action, and closes each set.

## 2. Scope

- In scope: score header, the four input modes, the options sheet, undo, the history and its last-row deletion, the
  end-of-set and end-of-match boxes.
- Out of scope: the substitution and libero sheet (UI-SUBS), the set line-up sheet (UI-SETLINEUP), the rules that
  give points and lock sets (DOM-MATCH).

## 3. Definitions

- Author: one of the six players on court, « T » for our team without a player (SCORE and JOUEUR, `-26`, `-27`), or
  « A » for the opponent.
- Step: author, action and result; the event is recorded when the result is chosen. FLOW allows author and action to be
  selected in either order on the same screen.

## 4. Requirements

### 4.1 Score header

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-CAPTURE-01` | The header shows the score of the current set (our team first), the short name of each team beside its score, a yellow « au service » under the serving team (hidden once the set or the match is over, passe 1.0 S26 M5), a long team name on two lines in a smaller size before it is cut (S26 M4), « Sets 1–0 · S2 » at the right before the options button (no logo), and is green when our team leads, red when it trails, neutral when tied (passe 1.0, S06). | Product; passe 1.0 S06 |

### 4.2 Input

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-CAPTURE-02` | Three input modes share the same event model, in this tab order: FOCUS (three steps; the Player step has no extra prompt; the player, action and status buttons stay in a fixed page position between steps; action and status buttons match the player-tile dimensions; the middle button row remains visible and its three columns stay aligned across all steps), FLOW1 (tab « POKER »: portrait layout matching `docs/img/capture/flow1_portrait_reference.jpg`: last-action caption; action/status grid; six role-colored player cards and black A card; bottom undo/substitution controls) (result buttons across every mode share FOCUS's positive, neutral and error colors) and SPEECH, the last tab (voice: press and hold, say « number · action · result », release; UI-CAPTURE-VOICE). Each touch target is keyboard accessible. FLOW allows player and action selection in either order; status is the final tap, except opponent A may record Point or Error without an action. Point is enabled only for Serve, Attack and Block; Continue and Error are enabled for every action. Serve and reception replace these three results with their grades (`-23`). The touch GAMEPAD mode was removed in the 1.0 pass (S07); the physical controller stays (`-21`). | `docs/img/capture/flow1_portrait_reference.jpg`; passe 1.0 S07 |
| `UI-CAPTURE-03` | The default mode is FOCUS on screens up to 620 px wide and POKER above; the chosen mode is stored and changing it keeps the match, score, events and the selection in progress. A stored BOARD mode (removed in 1.12) or GAMEPAD mode (removed in 1.21) opens the default mode. | Product |
| `UI-CAPTURE-04` | The authors offered are the six players on court as rebuilt by the rotation replay (libero included, DOM-ROTATION), placed by zone, plus the opponent « A ». In FOCUS, A is a centered seventh tile with the same dimensions as player tiles. The opponent is never stored as one of our players. | DOM-ROTATION |
| `UI-CAPTURE-05` | FOCUS and FLOW offer SERVICE, RÉCEPTION, PASSE, ATTAQUE, BLOCK, DÉFENSE and RELANCE. In FOCUS, all seven action buttons, including RELANCE, have equal dimensions; SERVICE is stacked above RÉCEPTION, BLOCK above ATTAQUE, and PASSE above DÉFENSE, with RELANCE centered in the final row. Across all modes, SERVICE/RÉCEPTION share a blue color family, BLOCK/ATTAQUE a rose family, and PASSE/DÉFENSE a green family; each pair uses two surface tones and RELANCE has its own setter-yellow color. With highlights on, the usual actions of the author's role are highlighted without disabling any action or obscuring the shared colors. | Product |
| `UI-CAPTURE-06` | The results are « ✓ POSITIF » (point), « ○ NEUTRE » and « × ERREUR », except for the serve and the reception, which are graded (`-23`); choosing a result records the action immediately as one event, identical whatever the mode. | DOM-MATCH-01 to -03 |
| `UI-CAPTURE-07` | « Changer de joueur » clears the selection in progress without recording anything. | Product |
| `UI-CAPTURE-08` | Duplicate status taps are guarded for 300 ms in FLOW and 500 ms in the other modes; FLOW selection remains available immediately after a recorded event. An event whose identifier already exists is refused. | Robustness |
| `UI-CAPTURE-09` | A message confirms the last recording; the status line shows « Dernière : » and the last action, or « Prêt pour une nouvelle action. »; in SCORE it reads « Dernier point : <équipe> (12–0) », shown in landscape too (passe 1.0, S18). | Feedback |
| `UI-CAPTURE-10` | « Annuler » removes the last event and its score change in one step. It sits at the right of the bottom bar in every mode, « ⇄ Remplacement » at the left (passe 1.0, S19). In FOCUS the free height is shared above and below the tiles, and the end-of-set card with HISTORIQUE sits in the middle of the screen (S21). | Product; passe 1.0 S19, S21 |

Outside FOCUS, the selected player and action remain clearly highlighted until a status is recorded. Where role-preferred action highlights apply, they remain distinct and visible alongside the selection highlight. FOCUS keeps its existing selection behavior.

The visible mode tabs label FLOW as **POKER**; the internal mode identifiers remain unchanged. The tabs read FOCUS · POKER · VOIX (VOICE in English; SPEECH stays the identifier, passe 1.0, S10). POKER writes a small word under each result symbol: « POSITIF », « NEUTRE », « ERREUR » (S20). The block action reads « CONTRE ».
In POKER, the opponent A button is as wide as one adjacent player button is high, while spanning both player rows; the A label matches the player-number font size. POKER action labels use the interface language, like the other modes.

**Fit to screen.** In every mode the input area takes exactly the screen height left under the score header (iPhone 13
and newer, iPad, portrait and landscape): no player, action or status button lies below the screen edge, and button
sizes derive from the available height without going below 44 px. FOCUS step titles (« 1 Joueur »,
« 2 Action », « 3 Statut ») are visually hidden but stay available to screen readers. On phone landscape, the mode tabs
share the bottom row with Undo and Substitution; POKER switches to three rows (vertical Relance column, actions around
the status column, players on the right).

### 4.3 Options

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-CAPTURE-11` | The options sheet (☰) sets the input mode, the role highlights and the vibration feedback; it is only available from the capture screen (not in Settings). The gamepad setup is opened from Settings (« Manette » card), not from the capture screen. | Product |

### 4.4 History

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-CAPTURE-12` | « HISTORIQUE » lists the events of the match, newest first; only the newest row has a delete button; a second delete during the guard is ignored. | Product |
| `UI-CAPTURE-13` | Deleting the last row removes the event and its effects (score, rotation, substitution); the result persists after a reload. | DOM-MATCH-10, SYS-DATA-05 |
| `UI-CAPTURE-14` | The history fits a 390 × 844 screen without horizontal scrolling. | SYS-DESIGN-05 |

### 4.5 End of set and match

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-CAPTURE-15` | When a set is won, a box shows « SET N TERMINÉ », the winner and the score, the sets, and « PRÉPARER LE SET N+1 → » (the sheet it opens says « DÉMARRER », so there is one start button, passe 1.0, S23); the input is locked (DOM-MATCH-09). The Coach View end-of-set card opens over it at once (UI-COACH-SET-SUMMARY-01). | Product |
| `UI-CAPTURE-16` | In a COMPLET match, « PRÉPARER LE SET N+1 » opens the set line-up sheet (UI-SETLINEUP); in SCORE and JOUEUR it opens the set start sheet (`-28`); the new set starts only once the line-up is confirmed. | FIVB 7.3.2 |
| `UI-CAPTURE-17` | When the match is won, the box shows the winner, the sets and the set scores, the button reads « MATCH TERMINÉ » and stays disabled; the match status becomes `completed`. Below it, « MVP » opens the match MVP dialog (UI-COACH-MVP-03). | DOM-MATCH-08 |
| `UI-CAPTURE-18` | « ⇄ Remplacement » opens the substitution and libero sheet (UI-SUBS). | Product |
| `UI-CAPTURE-19` | FLOW1 uses separate blue action (`rgba(13, 54, 93, 0.72)`), violet status (`rgba(155, 114, 243, 0.56)`) and emerald player (`rgba(32, 199, 102, 0.32)`) section backgrounds. Player cards use the shared role palette. SET and DEFENCE are centered together as a pair beneath the action grid. | `docs/img/capture/flow1_portrait_reference.jpg`; `css/index-theme.css`; `runtime-input.css` |
| `UI-CAPTURE-20` | Retired in 1.12: the BOARD mode (SPEED+ Matrix Full) is removed; SPEECH takes its tab (UI-CAPTURE-VOICE). | Retired |
| `UI-CAPTURE-21` | A physical controller (Gamepad API) drives FOCUS only. While one is connected, FOCUS shows under the mode tabs « 🎮 Manette connectée » with the controls of the current step (nothing appears in the score header). The three steps (players, actions, statuses) are driven the same way: the D-pad or either stick (the one pushed further) moves a cursor to the nearest enabled button in the pressed direction; VALIDATE (○ by default) or any shoulder button (L1, R1, L2, R2) picks it; BACK (✕ by default) or □ cancels and goes one step back; UNDO (Create) undoes. The cursor starts on the first player (on the middle blocker in the fixed layout, UI-CAPTURE-22), on ATTAQUE at the action step and on Continue at the status step. A status picked with the controller is recorded with `inputSource` `gamepad` and confirmed by a full-screen check card (« Action enregistrée » and three rectangles in the capture key colours: the player number and role in the role colours, black for the opponent; the action in its action colours; the status in its status colour; a 2-second progress bar) that closes by itself after 2 seconds, or at once with VALIDATE or a tap; BACK (✕) on the card cancels the record and returns to the status step with the same player and action, ready for another status. A stored configuration from older default bindings is replaced by the current defaults. In POKER the controller does nothing (in SPEECH, R2 talks and L2 undoes: UI-CAPTURE-VOICE-16) and a notice offers « Passer en FOCUS ». Bindings and haptics are set in Settings (UI-HOME-13). | Product decision |
| `UI-CAPTURE-22` | In FOCUS, the options sheet offers « Disposition des joueurs » : « Position de rotation » (default: tiles by court zone, p4 p3 p2 then p5 p6 p1, A below) or « Position fixe » (tiles by role whatever the rotation: A on top in the middle; row 1 the front-row outside hitter who attacks from zone 4, the middle blocker in the center, the opposite on the right; row 2 the libero when on court (otherwise the second middle blocker) on the left, the setter in the center, the back-row outside hitter (pipe) on the right). Players matching no slot fill the free ones. In the fixed layout the controller cursor starts on the middle blocker; when a controller is connected, the status step shows Continue on the left, Point in the center (with the cursor by default) and Error on the right (without a controller, or in the rotation layout, the order stays Point, Continue, Error). The choice is stored with the input preferences (`runtimeFocusLayout`). The options sheet scrolls on short screens. | Product decision |
| `UI-CAPTURE-23` | **Grades**: after SERVICE, four choices « ACE » (point), « BON » (neutral, quality `positive`, hint « réception adverse mauvaise »), « MOYEN » (neutral, quality `poor`, hint « réception adverse bonne ») and « ERREUR » (error); after RÉCEPTION, three choices « BONNE » (neutral, quality `positive`), « MAUVAISE » (neutral, quality `poor`) and « POINT PERDU » (error). The same choices in FOCUS (serve on 2 × 2), POKER, SPEECH and the physical controller; the event keeps `quality`, and the last action, the history and the check card say the grade. The other actions record no quality. The list is defined once (`VolleyDomain.grading`). | Product owner, 2026-12-11 |
| `UI-CAPTURE-24` | **Synchronization state** (synchronized match only, SYS-SHARE-16). A coloured dot sits at the right of the header, before « Sets » (passe 1.0, S06): green when everything is sent, orange when events are waiting or being retried, red when offline, in conflict or when an event was refused. Under the header, a thin banner appears only when the coach may need to react: « HORS LIGNE · N EN ATTENTE », « NOUVEL ESSAI · N », « CONFLIT : UN AUTRE APPAREIL SAISIT CE MATCH » or « À VÉRIFIER : UN ÉVÉNEMENT A ÉTÉ REFUSÉ » (the explanation on its right is hidden below 520 px). When the server refuses the team of the match because it is not given to the coach or the scorer (migration 044, UI-ADMIN-60), an orange banner « ÉQUIPE NON CONFIÉE : LE MATCH RESTE SANS ÉQUIPE » asks to see the administrator of the club; a tap closes it, the team is not asked again and the capture goes on. A tap on the dot or on the banner opens a bubble with the number of events waiting, the state and the account; another tap closes it. The bubble never blocks taps. A local match shows neither dot nor banner. Capture is never slowed or blocked by the state. | SYS-SHARE-16, UI-HOME-20 |
| `UI-CAPTURE-25` | **Share the match from the capture screen** (synchronized match only, SYS-SHARE-39). The person who records can share without leaving the match: the options menu ☰ has a line « 🔗 PARTAGER LE LIEN DU MATCH », and the bubble of the synchronization dot (`-24`) has the same button. Both open the sheet of `UI-LIBRARY-21` for the match in progress. Neither exists for a local match. The bubble can be tapped (it no longer lets taps through) and closes on a tap elsewhere or on the dot. | SYS-SHARE-39 |

### 4.6 Entry modes SCORE and JOUEUR (decisions of 2026-12-18)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-CAPTURE-26` | **SCORE** (UI-WIZARD-11). Under the score header, two large buttons, one per team (our team, the opponent), each « +1 »; the side that serves shows « au service ». A tap records one event with the result `point` and no action: author `T` (role `TEAM`) for our team, `A` for the opponent; it counts like any point (DOM-MATCH-01, -13). In a synchronized match the server keeps such a point as it is (no player, no action): it checks only the envelope of an event, never its payload (SYS-SERVER). There are no mode tabs and no « ⇄ Remplacement »; « Annuler », the history and the end of set work as in COMPLET. During the double-tap guard (500 ms after a point) both buttons are greyed and disabled, so an ignored tap is visible (passe 1.0, S25). | Product owner, 2026-12-18 |
| `UI-CAPTURE-27` | **JOUEUR** (UI-WIZARD-12). The three input modes FOCUS, POKER and SPEECH stay available and unchanged; only the player tiles change: the followed player (« #7 · Prénom », then « · P2 » with its rotation zone, or « · position inconnue » when no zone was given), « T » « Équipe » (« autre joueuse ») and « A »; the other tiles stay empty in their place, and the fixed FOCUS layout (`-22`) is not used. The followed player is selected by default and the selection comes back to it after each record and each « Annuler »: the scorer enters the action and the status only. Another player of our team or the opponent: « Changer de joueur », then T or A. SPEECH needs no number (the followed player by default; « équipe », « nous », « team », « us » say T). The zone follows the side-outs as in DOM-ROTATION. There are no « +1 » buttons in JOUEUR. | Product owner, 2026-12-18 |
| `UI-CAPTURE-28` | **Set start sheet** (SCORE and JOUEUR). « PRÉPARER LE SET N+1 » opens « Set N+1 »: « <notre équipe> commence en <service ou réception> (on alterne à chaque set). Changez si besoin. » with SERVICE and RÉCEPTION, the alternation preselected (DOM-MATCH-12); in JOUEUR, « Position de <joueuse> au début du set (facultatif) » with the six zones (a second tap clears it). « Annuler » closes without starting the set; « DÉMARRER LE SET N+1 » stores the choice in `match.setStarts[N+1]` (and, in JOUEUR, the zone in `match.setLineups[N+1]`) and starts the set. The set summary of the Coach View does not open by itself at the end of a set (UI-COACH-25). | Product owner, 2026-12-18 |
| `UI-CAPTURE-29` | **Full storage** (audit lot B-3). A point or a substitution that the device cannot write is never lost in silence: the capture shows « Enregistrement impossible : plus de place sur l’appareil » (another failure gives the browser's reason), the score and the journal stay as before, the selection is kept, and a second tap once there is room records the point once. The journal and the chart data are written together or not at all. A refused substitution keeps the sheet open with the reason and the previous line-up. A failure after the point is written never blocks the capture. | Data integrity |
| `UI-CAPTURE-30` | While a match is shared on the page of a club, a banner under the header says it, with « Arrêter » then « Reprendre ». It also says: no network yet, the staff took over, the club hid the live, the live is not shown, and each refusal of the server with what to do (« Réessayer » when the refusal may end by itself). A stop the server did not receive is never shown as done. The state is read again each minute. The input area leaves the height of the banner: the screen is not higher with it. Entering another match on the device stops the live of the one before. | Product owner, 2026-12-31 (mock-up SL2); 2027-01-01 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No active match | The capture screen is not shown; the Match Hub offers NEW MATCH (UI-HUB). |
| Nothing to undo | Message « Aucun événement à annuler. » |
| Tap during the guard | Ignored. |
| Set won | Input locked until the next set starts or the last action is deleted. |
| Storage full | `UI-CAPTURE-29`; the library frees room (UI-LIBRARY-33, -34). |

## 6. Data

Writes events, the match (`currentSet`, `status`, `subs`, `setLineups`) and the chart data (SYS-DATA); reads the input
preferences (`volleyCapture.runtimeInput.preferences.v1`).

## 7. Interface

`#capturePanel`: header `#liveScore` (`.digit-box`, `.set-badge`), input root `#runtimeInputRoot`
(`[data-runtime-author]`, `[data-runtime-action]`, `[data-runtime-result]`, `[data-runtime-undo]`,
`[data-runtime-options]`, `[data-runtime-sub-open]`), options `#runtimePrefs` (`[data-runtime-pref-mode]`,
`[data-runtime-highlight]`, `[data-runtime-haptic]`), history `#historyToggle`, `#historyPanel`,
`[data-delete-last]`, SCORE buttons `[data-runtime-score="T"|"A"]`, JOUEUR tiles `.runtime-team-tile` and `.runtime-flow-team`, set start sheet `#setStartSheet` (`[data-start-first]`, `[data-start-zone]`, `[data-start-cancel]`, `[data-start-confirm]`), end of set `#setOver`, `#setOverTitle`, `#setOverText`, `#nextSetBtn`. FLOW1 adds
`.runtime-flow-actions`, `.runtime-flow-status-grid` and `.runtime-flow-players` in one portrait capture view. The action, status and player regions have distinct blue, violet and emerald backgrounds; player-card colors use the shared role tokens, and SET/DEFENCE are centered together beneath the grid.
Contract with the
capture modules: `window.VolleyCapture` (SYS-ARCH 7.3).

## 8. Accessibility and language

Steps are headings; selected buttons have `aria-pressed`; the options and substitution sheets are dialogs
(`aria-modal`) closed by their button; buttons are at least 44 px (SYS-DESIGN-04). Texts: `runtime.*`, `capture.*`,
`action.*`, `result.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-CAPTURE-01` | `tests/capture/test_capture_regressions.py::test_set_end_lock_undo_next_set_and_exports` (score and set badges); `tests/capture/test_history_delete.py::test_delete_home_point_restores_empty_score_and_history` |
| `UI-CAPTURE-02` | `tests/capture/test_runtime_input.py::test_focus_is_three_distinct_steps_and_commits_immediately`, `::test_focus_steps_keep_buttons_at_the_same_page_position`, `::test_focus_action_and_status_buttons_match_player_dimensions`, `::test_focus_relance_matches_other_action_button_dimensions_and_is_centered`, `::test_focus_actions_are_arranged_in_vertical_pairs_with_relance_below`, `::test_focus_middle_button_row_is_present_and_aligned_across_steps`, `::test_status_button_colors_match_focus_across_modes`, `::test_action_colors_match_across_input_modes_with_paired_tones`, `::test_flow_shows_player_action_and_shared_status_sections`, `::test_flow1_matches_action_and_player_card_visuals`, `::test_flow_allows_either_selection_order_and_toggles_selection`, `::test_flow_opponent_can_record_point_or_error_without_an_action`, `::test_non_focus_selections_stay_highlighted_until_status`, `::test_gamepad_mode_is_gone_and_a_stored_choice_falls_back` |
| `UI-CAPTURE-03` | `tests/capture/test_runtime_input.py::test_runtime_options_are_available_and_persisted`, `::test_mode_change_preserves_match_score_events_and_pending_selection` |
| `UI-CAPTURE-04` | `tests/capture/test_runtime_input.py::test_opponent_is_not_stored_as_a_local_player`, `::test_focus_opponent_is_seventh_tile_matching_player_dimensions`, `::test_cards_opponent_width_matches_player_button_height`; `tests/capture/test_set_lineup.py::test_next_set_line_up_is_prefilled_changed_and_used_for_that_set` (authors of set 2) |
| `UI-CAPTURE-05` | `tests/capture/test_runtime_input.py::test_action_order_matches_each_mode_layout`, `::test_focus_relance_matches_other_action_button_dimensions_and_is_centered`, `::test_focus_actions_are_arranged_in_vertical_pairs_with_relance_below`, `::test_action_colors_match_across_input_modes_with_paired_tones`, `::test_role_preferences_highlight_without_reordering_or_disabling` |
| `UI-CAPTURE-06` | `tests/capture/test_runtime_input.py::test_same_sequence_produces_same_canonical_event_across_modes` |
| `UI-CAPTURE-07` | `tests/capture/test_runtime_input.py::test_change_player_clears_intermediate_selection_without_event` |
| `UI-CAPTURE-08` | `tests/capture/test_runtime_input.py::test_rapid_double_result_tap_creates_one_event` |
| `UI-CAPTURE-09` | Manual: record a point; the confirmation and the status line « Dernière : #3 … » appear |
| `UI-CAPTURE-10` | `tests/capture/test_runtime_input.py::test_undo_is_atomic_for_event_and_score` |
| `UI-CAPTURE-11` | `tests/capture/test_runtime_input.py::test_runtime_options_are_available_and_persisted`, `::test_settings_screen_does_not_offer_runtime_mode` |
| `UI-CAPTURE-12` | `tests/capture/test_history_delete.py::test_only_latest_row_is_deletable_and_double_delete_is_guarded` |
| `UI-CAPTURE-13` | `tests/capture/test_history_delete.py::test_delete_away_point_error_and_neutral`, `::test_delete_rolls_back_sideout_rotation`, `::test_deleted_state_persists_after_reload`; `tests/capture/test_substitutions.py::test_undo_removes_the_substitution` |
| `UI-CAPTURE-14` | `tests/capture/test_history_delete.py::test_history_delete_fits_390_by_844_without_horizontal_overflow` |
| `UI-CAPTURE-15`, `-16` | `tests/capture/test_capture_regressions.py::test_set_end_lock_undo_next_set_and_exports` |
| `UI-CAPTURE-17` | Manual: win the deciding set; the box shows the match winner and « MATCH TERMINÉ » (disabled) |
| `UI-CAPTURE-18` | `tests/capture/test_substitutions.py::test_substitution_is_recorded_and_the_court_updates` |
| `UI-CAPTURE-19` | `tests/capture/test_runtime_input.py::test_flow1_matches_action_and_player_card_visuals` |
| `UI-CAPTURE-20` | Retired (UI-CAPTURE-VOICE replaces the BOARD tab) |
| `UI-CAPTURE-21` | `tests/capture/test_runtime_input.py::test_physical_controller_drives_the_focus_steps`, `::test_controller_both_sticks_move_and_shoulder_buttons_validate`, `::test_controller_record_shows_a_check_card_that_cross_cancels`, `::test_physical_controller_is_ignored_outside_focus_and_offers_to_switch`, `::test_gamepad_setup_is_opened_from_settings_not_from_capture` |
| `UI-CAPTURE-22` | `tests/capture/test_runtime_input.py::test_focus_fixed_layout_places_players_by_role_with_a_on_top`, `::test_focus_fixed_layout_without_libero_puts_second_middle_bottom_left`, `::test_fixed_layout_with_controller_puts_point_in_the_center_of_the_status_step` |
| `UI-CAPTURE-23` | `tests/capture/test_grading.py::test_focus_offers_four_serve_grades_and_three_reception_grades_and_records_the_quality`, `::test_other_actions_keep_point_neutral_and_error`, `::test_poker_offers_the_grades`, `::test_last_action_and_history_say_the_grade` |
| `UI-CAPTURE-24` | `tests/setup/test_sync_capture.py::test_the_capture_screen_shows_a_dot_and_a_banner_only_when_needed`, `::test_a_local_match_shows_no_synchronization_indicator`, `::test_a_team_that_is_not_given_is_told_once_and_the_notice_closes` |
| `UI-CAPTURE-25` | `tests/setup/test_sync_capture.py::test_the_person_recording_shares_the_match_from_the_sync_bubble`, `::test_the_person_recording_shares_the_match_from_the_options_menu`, `::test_a_local_match_offers_no_share_line_in_the_options_menu` |
| `UI-CAPTURE-26` | `tests/setup/test_entry_modes.py::test_score_needs_no_player_and_two_buttons_give_the_points`; on the real server `tests/test_sys/test_score_entry.py::test_a_score_match_reaches_the_server_and_opens_in_the_spectator_view_only` |
| `UI-CAPTURE-27` | `tests/setup/test_entry_modes.py::test_player_selects_the_followed_player_by_default_and_follows_its_zone`, `::test_player_without_a_zone_keeps_it_unknown_and_poker_offers_7_t_a`; `tests/unit/entry-mode.test.js` « PLAYER offers the followed player and T… », « the followed player moves one zone at each side-out… »; on the real server (a point of the tile T: author T, role TEAM, an action, no player number) `tests/test_sys/test_score_entry.py::test_a_team_point_of_the_player_mode_reaches_the_server` |
| `UI-CAPTURE-28` | `tests/setup/test_entry_modes.py::test_a_new_set_asks_serve_or_reception_with_the_alternation_and_the_zone`; `tests/unit/entry-mode.test.js` « the choice proposed at a set start is the alternation from the previous set » |
| `UI-CAPTURE-29` | `tests/capture/test_storage_full.py::test_a_refused_point_is_said_kept_selected_then_recorded_once`, `::test_a_failure_after_the_point_is_written_never_blocks_the_capture`, `::test_a_refused_substitution_keeps_the_sheet_and_the_previous_line_up` |
| `UI-CAPTURE-30` | `tests/setup/test_supporter_live.py` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-27 | First version; replaces `docs/archive/superseded-specs/specification_saisie_action.md` (design of the input modes) and the capture sections of `docs/archive/superseded-specs/FUNCTIONAL_SPEC.md` and `docs/archive/superseded-specs/IMPLEMENTATION_SPEC.md` (v1.6.x). |
| 1.1 | 2026-11-28 | Adds the portrait, same-screen FLOW capture layout and its selection, status, opponent shortcut and debounce rules. |
| 1.2 | 2026-11-28 | Baselines FLOW1 section backgrounds, shared player-role colors and centered SET/DEFENCE placement. |
| 1.3 | 2026-11-29 | Adds the SPEED+ Matrix Full layouts, flexible selection, status filtering and substitution-slot behavior. |
| 1.7 | 2026-11-28 | Fit-to-screen layout for all modes; CARDS renamed POKER with translated labels; hidden step titles in FOCUS and BOARD; gamepad setup moved to Settings. |
| 1.8 | 2026-11-28 | The physical controller drives FOCUS only (UI-CAPTURE-21); its full-screen capture view and the header indicator are removed. FOCUS offers a fixed, role-based player layout (UI-CAPTURE-22). |
| 1.9 | 2026-11-28 | Controller: both sticks move, ○ and L/R validate, ✕ goes back, the status step is driven like the others (cursor on Continue, on Point in the center with the fixed layout), the action step starts on ATTAQUE, a check card confirms each record and ✕ on it cancels. |
| 1.10 | 2026-11-29 | The end-of-set card « Fin de set » opens automatically when a set ends (UI-CAPTURE-15, UI-COACH-SET-SUMMARY). |
| 1.11 | 2026-11-29 | References only: the FLOW1 and GAMEPAD reference images moved to `docs/img/capture/`, the Matrix Full working spec to `docs/archive/superseded-specs/`. |
| 1.12 | 2026-11-30 | BOARD (SPEED+ Matrix Full) removed: `-20` retired, `-02` to `-05` and the default mode (POKER above 620 px) updated; SPEECH, the voice capture, is the fourth mode and last tab (UI-CAPTURE-VOICE). |
| 1.13 | 2026-12-11 | Serve graded on four choices and reception on three, recorded with their quality (`-23`; `-02`, `-06`). |
| 1.14 | 2026-12-12 | Synchronization state in the capture header: dot and banner (`-24`). |
| 1.15 | 2026-12-12 | Share the match from the options menu and the synchronization bubble (`-25`). |
| 1.16 | 2026-12-18 | Entry modes: SCORE with two buttons (`-26`), JOUEUR in the four input modes with the tiles followed player / T / A (`-27`), set start sheet with serve or reception preselected (`-28`); `-16` for COMPLET only. |
| 1.17 | 2026-12-19 | Audit: `-02` no longer cites a test removed on 2026-11-28. |
| 1.18 | 2026-12-19 | `-29` full storage: nothing lost in silence, a point recorded once after a refusal, the capture never blocked (audit lot B-3). |
| 1.19 | 2026-12-21 | Release 1.0 check: a team point without a player (SCORE « +1 », JOUEUR tile T) is kept by the server as it is, no migration needed; proved by TEST_SYS (`-26`, `-27`). |
| 1.20 | 2026-12-22 | « MVP » button in the « MATCH TERMINÉ » box (`-17`, UI-COACH-MVP-03). |
| 1.21 | 2026-12-23 | Passe 1.0 saisie (S07): the touch GAMEPAD mode is removed, three tabs FOCUS · POKER · SPEECH; a stored GAMEPAD choice opens the default mode; the physical controller stays (`-02`, `-03`, `-05`, `-27`). |
| 1.22 | 2026-12-23 | Passe 1.0 saisie: « Dernier point » in SCORE (S18, `-09`); « PRÉPARER LE SET » then one « DÉMARRER » in the sheet, « on alterne à chaque set » (S23, `-15`, `-16`, `-28`); VOIX tab, CONTRE, words under the POKER symbols (S10, S20); SCORE buttons greyed during the guard (S25, `-26`). |
| 1.23 | 2026-12-23 | Passe 1.0 saisie: team names, « au service » and « Sets 1–0 · S2 » in the header, logo removed, sync dot beside the sets (S06, `-01`, `-24`); « Annuler » on the right in every mode (S19), tiles and end-of-set card centred (S21) (`-10`). |
| 1.24 | 2026-12-23 | Passe 1.0 saisie L5 (S26): team names on two lines, « au service » hidden at the end of a set or of the match (`-01`). |
| 1.25 | 2026-12-26 | `-24`: banner « ÉQUIPE NON CONFIÉE » when the server refuses the team of the match (migration 044). |
| 1.26 | 2027-01-01 | Banner of the live on the page of a club (SL2) |
