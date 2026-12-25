# UI-COACH-LIVE — Coach View: LIVE COURT and PLAYER FOCUS

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-LIVE` |
| Status | Current |
| Version | 1.16 |
| Applies to | Volley Horizon v1.28.0 |
| Last review | 2026-12-24 |
| Source of truth | `js/coach-live.js`, `coach-live-config.js` (`window.VolleyCoachConfig`), `coach.css` |
| Related specs | DOM-THRESHOLDS, UI-COACH (shell), UI-COACH-ROSTER (entry to PLAYER FOCUS), DOM-STATS-09 to -14 (statuses), DOM-ROTATION, SYS-I18N-08 (terms kept in English) |

## 1. Purpose

Two views for the bench during the match (LIVE COURT under the tab bar of the Coach View, PLAYER FOCUS full screen): LIVE COURT shows the six players on court with a status per
player; PLAYER FOCUS details one player skill by skill.

## 2. Scope

- In scope: header, court cards, statuses and alerts, rally timeline, PLAYER FOCUS panels, navigation, portrait
  behaviour.
- Out of scope: status formulas (DOM-STATS), other tabs.

## 3. Definitions

- Status: Bon, À surveiller, Difficulté (`good`, `watch`, `difficulty`, DOM-STATS-12).

## 4. Requirements

### 4.1 LIVE COURT

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-LIVE-01` | The Coach View targets iPad, portrait and landscape. LIVE COURT fills the screen height without scrolling (the court and its six cards, the 12 last rallies); PLAYER FOCUS shows its « Indicateurs » section without scrolling and may scroll below it (UI-PLAYER-CARD-61); every button is at least 44 px. Only a phone held in portrait (width below 700 px) shows « Tournez l’appareil », « LIVE COURT est optimisé pour le mode paysage. » and « Retour à Vue coach »; turning the device renders the view at once. | SYS-DESIGN-04, -05; product decision (coach = iPad) |
| `UI-COACH-LIVE-02` | On LIVE COURT the tab bar of the other Coach View pages is on top (UI-COACH-02), and the header, on the line below, has no brand and no « VUE COACH » button: « SUR LE TERRAIN » with the status legend on the left, the score centred, then the rotation, the phase and SO / BP on the right. In PLAYER FOCUS (full screen) the header shows « Volley Horizon Insight » and a « VUE COACH > JOUEUR » button. The header shows HOME and AWAY scores with « Set n » and set dots, the rotation, the phase (RÉCEPTION / SERVICE) and, on LIVE COURT, SO and BP rates (unsigned, as in the overview). | Product |
| `UI-COACH-LIVE-03` | « SUR LE TERRAIN » shows the six players on court (libero included) in zones 4 3 2 / 5 6 1 under the net (drawn, without a « FILET » label and without lines between the zones, except a white dotted line of the 3 metres between the two rows; the edge line of the court follows its trapezoid on every side), each card of the same fixed size (230 × 169 px from 1133 px of screen, 183 × 169 below; the height does not depend on the font of the machine), without a zone badge, with the role chip before the number, the name in small and complete (up to two lines), the trend arrow, PTS, ERR and the main indicator of the position (EFF for an attacker, UI-PLAYER-CARD-40), and under them, on one line in small, the other key indicators of the player's position (K1 of UI-PLAYER-CARD-106 without the one already shown); and the status legend « ● Bon ● À surveiller ● Difficulté ». A player with too few actions to judge is grey. Under 1060 px of width the score takes a line of its own under the title and the rotation. | DOM-ROTATION-06, DOM-STATS; product decision of 2026-12-06 |
| `UI-COACH-LIVE-04` | Changed on 2026-12-06 (product owner): a card not in good status shows no alert text; its border takes the status colour (orange « À surveiller », red « Difficulté ») and the indicator the problem is about (the one of the alert of DOM-STATS-14, else the main indicator: the third figure or an indicator of the line) is written in the same colour. | DOM-STATS-14; product decision |
| `UI-COACH-LIVE-05` | « 12 DERNIERS RALLYES » shows the last rallies of the set (W / L, rally number, the latest marked « Actuel »). | Product |
| `UI-COACH-LIVE-06` | Retired in 1.15 (product owner): the note under the court about the thresholds to be validated. | Retired |
| `UI-COACH-LIVE-07` | Tapping a card opens PLAYER FOCUS for that player; the sheet also opens from « Joueurs », the Rallye Matrix, the Synthèse, the court of « Vue coach » and « Rotations », and the players named in Alertes (UI-PLAYER-CARD-70 to -75). | Product; UI-PLAYER-CARD |

### 4.2 PLAYER FOCUS

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-LIVE-08` | « ← Terrain » (from LIVE COURT) or « ← Retour » (from another screen) returns to the screen of origin with its scroll; ‹ and › move through the list of origin: the six players on court from LIVE COURT, the rows from a table, else the roster by jersey number (UI-PLAYER-CARD-59, -68). | Product; UI-PLAYER-CARD |
| `UI-COACH-LIVE-09` | The player card shows the role chip before the number, the name, the status (border colour), the alert, PTS, ERR and the main indicator (UI-PLAYER-CARD-35, -40); « POSITION SUR LE TERRAIN » shows the player's zone on a mini court (the circles centred in their cell; under the court the phase of the team, « En réception » when the opponent serves and « En attaque » when we do, instead of « Avant (4-3-2) » and « Arrière (5-6-1) »; « Match terminé » when the match is over). | Product |
| `UI-COACH-LIVE-10` | Changed by UI-PLAYER-CARD (step 3): the four fixed panels are replaced by the indicator tiles of the section « Indicateurs » (one list, chosen per position by `VolleyPlayer.indicators`) and drawn by `VolleyPlayerUI.indicatorTile` (UI-PLAYER-CARD-43, -44, -97 to -106, -121 to -124; LIVE COURT itself still reads the default tiers, `VolleyPlayer.tiers`). Each value is the measure of DOM-THRESHOLDS for the player's position (attack efficiency « +21 % », blocks per set « 0.50/set » over the match, good reception %, controlled defence %), coloured green / orange / red by the position rule, grey below the sample, « N/A » when not evaluated; a tooltip gives the preset, position and limits; one line gives the raw counts, a low sample is the red « ! » only; then the trend, the 5 last actions (oldest → newest, legend in the tooltip) and, in K1, the curve. The period « SET n », « MATCH », « 10 DERNIERS » (UI-PLAYER-CARD-60) applies to the whole sheet. | DOM-THRESHOLDS, DOM-STATS-10, -13, REQ6, UI-PLAYER-CARD |
| `UI-COACH-LIVE-11` | Without intermediate contacts (Capture v1) or contacts in the document, curves and block values show NA with the reason (« Contacts intermédiaires absents de cet export Capture v1 », « Aucune action de ce type sur la période »). | Transparency |
| `UI-COACH-LIVE-13` | The curve of a panel plots the same measure as its value (good reception %, controlled defence %; attack and block efficiency) and (line, points, area) takes the colour of its value, never the skill identity colour; the block curve is the secondary block efficiency (DOM-THRESHOLDS-13). The area is the colour at 20 % fill-opacity, not color-mix(), so it never turns black on Safari. | REQ6 |
| `UI-COACH-LIVE-14` | Each tile's trend arrow is the trend of its own skill by the rule of DOM-STATS-13, not the trend of the player's main skill. | REQ6 |
| `UI-COACH-LIVE-15` | In « 5 derniers », a « neutre » (continue, −) is blue for every skill — an average reception, a dig of poor quality — and a point (✓) green, in every theme (deeper blue on Clair); the legend reads « ● Bon » green, « ● Neutre » blue, « ● Erreur » red. | REQ6, coach decision |
| `UI-COACH-LIVE-16` | In PLAYER FOCUS the player card border and the alert zone take the status colour (green « Bon », orange « À surveiller », red « Difficulté »); the tinted backgrounds are a colour layer with opacity, not color-mix(). « Bon » is green only with 5 or more actions of the main skill; below, the card stays grey. Number (26 px) and name (18 px) are compact; the name stays on one line, cut with « … » if very long. The card has the same size for every player: the alert zone (48 px, two lines at most) is always there, empty and invisible without an alert. | REQ6 |
| `UI-COACH-LIVE-17` | The player status uses, for an attacker (main skill attack), the attack efficiency limits of his position (DOM-THRESHOLDS-05): « Difficulté » below the orange limit, « À surveiller » below the green limit; the other rules of `-04` are unchanged. | REQ6 |
| `UI-COACH-LIVE-12` | Product names (LIVE COURT, PLAYER FOCUS), statistic codes and HOME / AWAY stay in English in both languages. | SYS-I18N-08 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | Neutral cards with 0 or NA, empty timeline (« 0 rallye »). |
| Player with fewer than 3 main-skill actions | Status Bon, no alert. |

## 6. Data

Events of the current set and rally model (DOM-ROTATION); thresholds in `coach-live-config.js`.

## 7. Interface

`[data-live-player]`, `[data-focus-court]`, `[data-focus-prev]`, `[data-focus-next]`, `.live-alert-strip`,
`.focus-stat-grid`, `.focus-curve`, `.live-landscape-gate`.

## 8. Accessibility and language

Each card is a button labelled « Ouvrir Player Focus pour nom »; previous / next have labels; status is text, not
colour only. Texts: `coach.live.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-LIVE-01` | `tests/coach/test_live_court.py::test_live_court_requests_rotation_in_portrait`; `tests/coach/test_coach_consistency.py::test_live_court_on_ipad_portrait_and_rotation_from_the_phone_gate`, `::test_live_court_and_player_focus_fit_an_ipad_mini_with_44_px_targets` |
| `UI-COACH-LIVE-02`, `-03`, `-07`, `-08`, `-09` | `tests/coach/test_live_court.py::test_live_court_focus_navigation_and_landscape_layout` |
| `UI-COACH-LIVE-04`, `-06` | `tests/coach/test_live_court.py::test_good_watch_difficulty_and_alert_strips` |
| `UI-COACH-LIVE-05` | `tests/coach/test_live_court.py::test_empty_landscape_is_neutral_zero_or_na` |
| `UI-COACH-LIVE-10` | `tests/coach/test_live_court.py::test_v2_fixture_derived_pos_good_trend_last_five_and_curves`, `::test_player_focus_panels_show_value_colour_counts_curve_and_trend`, `::test_naia_men_thresholds_by_position`; `tests/coach/test_coach_consistency.py::test_player_focus_colours_values_by_status_not_by_skill` |
| `UI-COACH-LIVE-13`, `-14` | `tests/coach/test_live_court.py::test_player_focus_panels_show_value_colour_counts_curve_and_trend`; black area on Safari: manual on the iPad (Nuit theme) |
| `UI-COACH-LIVE-15` | `tests/coach/test_live_court.py::test_player_focus_continue_colour_by_skill` |
| `UI-COACH-LIVE-16`, `-17` | `tests/coach/test_live_court.py::test_player_card_status_colours_and_sample`, `::test_player_card_has_the_same_size_for_every_player`; Safari rendering: manual on the iPad |
| `UI-COACH-LIVE-11` | `tests/coach/test_live_court.py::test_capture_v1_without_intermediate_contacts_uses_na_curves` |
| `UI-COACH-LIVE-12` | `tests/coach/test_live_court.py::test_good_watch_difficulty_and_alert_strips` (English module); manual check in French |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; replaces the LIVE COURT part of `docs/archive/superseded-specs/VolleyLive_Coach_View_Specification.md`. |
| 1.1 | 2026-11-28 | PLAYER FOCUS values coloured by status, signed efficiencies, trend colour by direction (-10); the full-screen header fits iPhone landscape. |
| 1.2 | 2026-11-28 | Coach View targets iPad: LIVE COURT and PLAYER FOCUS fit the screen in portrait and landscape with 44 px buttons; the rotate screen only on phones held in portrait and re-rendered on rotation; SO/BP unsigned (-01, -02). |
| 1.3 | 2026-12-01 | PLAYER FOCUS (REQ6): values coloured by position with the NAIA MEN — DEFAULT preset (DOM-THRESHOLDS) and their raw counts line (`-10`); curve coloured by value, no black area on Safari (`-13`); trend per skill (`-14`); « neutre » blue and point green for every skill (`-15`); status card, pill and alert in the status colour, « Bon » green only with enough sample (`-16`); attack status by position (`-17`). |
| 1.4 | 2026-12-06 | LIVE COURT card: role chip before the number, the key indicators of the position on one line, no alert text (the border and the indicator in cause take the status colour), the same size for every card (`-03`, `-04`, UI-PLAYER-CARD 1.6). |
| 1.5 | 2026-12-06 | LIVE COURT card: no zone badge, the name in small and complete; the net without its « FILET » label (`-03`, UI-PLAYER-CARD 1.7). |
| 1.6 | 2026-12-06 | PLAYER FOCUS card: role chip before the number, no zone, no status pill, the alert without percentage (`-09`, `-16`, UI-PLAYER-CARD 1.12). |
| 1.7 | 2026-12-06 | LIVE COURT: no lines between the zones; the tab « Équipe » is « Rotations » (`-03`, `-07`; UI-COACH-ROTATIONS 2.0). |
| 1.8 | 2026-12-07 | LIVE COURT shows the tab bar, the score line below it, and a dotted line of the 3 metres (`-02`, `-03`). |
| 1.9 | 2026-12-07 | « SUR LE TERRAIN » on the score line, the score centred, a white 3 m line, the edge line of the court drawn on its slanted sides (`-02`, `-03`). |
| 1.10 | 2026-12-07 | Purpose reworded: LIVE COURT is no longer a full-screen view (`-02`). |
| 1.11 | 2026-12-07 | The LIVE COURT card has a fixed height of 169 px (`-03`): the continuous integration, with other fonts, measured 161 px. |
| 1.12 | 2026-12-09 | The sheet has one list of indicators (`-10`); the trend follows DOM-STATS-13 (`-14`). |
| 1.13 | 2026-12-10 | Third figure of the cards is the main indicator, no « ≈ » (`-03`, `-09`); « Match terminé » under the mini court (`-09`); card status follows the tile (DOM-STATS-12). |
| 1.14 | 2026-12-10 | Message of a curve without action reworded (`-11`). |
| 1.15 | 2026-12-10 | Grey card below the sample, score on its own line in portrait (`-03`); thresholds note retired (`-06`); good receptions (`-10`, `-13`). |
| 1.16 | 2026-12-24 | Intense theme removed (`-15`). |
