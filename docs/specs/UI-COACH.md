# UI-COACH — Coach View: shell, data source and overview

| Field | Value |
|---|---|
| Spec ID | `UI-COACH` |
| Status | Current |
| Version | 1.18 |
| Applies to | VolleyLive v1.28.0 |
| Last review | 2026-12-10 |
| Source of truth | `coach.js` (`window.VolleyCoach`), `js/coach-core.js` (data loading, rally model, shared cards, empty states), `js/coach-overview.js`, `coach.css`, `index.html` (`#coachScreen`) |
| Related specs | UI-COACH-HOME, UI-COACH-ROTATIONS, UI-COACH-ROSTER, UI-COACH-LIVE, UI-COACH-SET-SUMMARY, UI-LIBRARY (entry), DOM-STATS (indicators), SYS-JSON (data), SYS-ARCH-07 (read only) |

## 1. Purpose

The Coach View is a read-only analysis of the selected match for the coach: live court, team and rotation analysis,
player performance. This spec covers its shell, its data source and the overview tab « Vue coach ».

## 2. Scope

- In scope: entry and exit, tabs, header, data source, period selector, overview content,
  empty state.
- Out of scope: the other tabs (UI-COACH-ROTATIONS, UI-COACH-ROSTER, UI-COACH-LIVE); indicator formulas (DOM-STATS).

## 3. Definitions

- Source: the replay document chosen in the Match Library or loaded with « Charger JSON », or the live match.
- Period: the rallies analysed: current set, whole match or the last 10 rallies (DOM-STATS-08).

## 4. Requirements

### 4.1 Shell

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-01` | The Coach View opens from the Match Library (« Vue coach », double-click or Enter on a row), on its visual home screen (UI-COACH-HOME); « ← ACCUEIL » closes it and returns to the screen that opened it (Match Library by default), focus on its entry control. | UI-LIBRARY-09 |
| `UI-COACH-02` | Tabs (a fixed bar, no user configuration; source `js/coach-nav.js`): « ⌂ » (home screen, UI-COACH-HOME), « Vue coach » (overview), « Live court », « Rotations », « Équipe » (UI-COACH-ROSTER), « Classement » (UI-COACH-RANKING), « Rallye Matrix » (UI-COACH-MATRIX), « Synthèse » (visible when there is a set in progress on the live match or a completed set, UI-COACH-SET-SUMMARY), « Alertes » (UI-COACH-INSIGHTS) and « PLAYER FOCUS », the last one visible only while a player is focused; PLAYER FOCUS is a full-screen view; « Live court » and « Synthèse » show the tab bar like the other pages (« Live court » with its score line under it, « Synthèse » with no « ‹ Retour » and no status pill). The bar is a rail (`--cv-nav-rail`) holding rounded cells (`--cv-nav-cell`, `--cv-nav-text`), the page you are on being a bright cyan pill with a shadow (`--cv-active`); the bar is **frozen** at the top of the screen when the page is scrolled (`position: sticky`). « Équipe » stays the highlighted tab on the Duel and the Analysis launched from it. | Product |
| `UI-COACH-03` | The header carries « ← ACCUEIL » and the brand. The pill of the source (« AUCUN MATCH », « REPLAY · MATCH », « V2.1 · MATCH » or « LIVE · MATCH ») stays in the page (`#coachLiveLabel`) but is hidden (product decision of 2026-12-06); « Accueil », « Vue coach », « Rotations », « Équipe », « Classement » and « Rallye Matrix » have no header at all (« Synthèse » has no top bar either: the tab bar comes first, then the title and the « Moment » list): the tab bar comes first and the title, with its compact selectors, follows on one line (UI-COACH-ROTATIONS-01). | Product |
| `UI-COACH-04` | Nothing in the Coach View writes the active match, except the timeouts recorded from the « Synthèse » page, kept in a key of their own (UI-COACH-SET-SUMMARY-26, -27). | SYS-ARCH-07 |

### 4.2 Data source

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-05` | The source is chosen in this order: empty after « Décharger »; the replay document of the session; the live match (`VolleyStatsAdapter.fromLocalStorage`); otherwise the raw capture keys, with phase, rotation and line-up rebuilt and a warning. Every document goes through `VolleyStatsAdapter.toCoachData`; « Charger JSON » validates the file first. | SYS-JSON |
| `UI-COACH-06` | Retired in 1.8 (product owner, 2026-12-06): the banner « Origine des données » (and its buttons « Charger JSON », « Match live », « Décharger ») is removed from « Vue coach », « Rotations » and « Équipe ». A file is loaded from the Match Library or from the empty variant (UI-COACH-15). | Product decision of 2026-12-06 |
| `UI-COACH-07` | Changing the source resets the period, phase filter, rotation, scope, role, player and skill. | Product |
| `UI-COACH-08` | Values that rest on inferred context (phase, rotation, line-up) are marked as not backed by the document (`data-json-backed="false"`) and are never presented as measured. | SYS-JSON-16 |

### 4.3 Overview « Vue coach »

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-09` | The overview shows « Vue coach » and « Détecter la dynamique du match », and on the same line, on the right, the three period choices (« SET n », « MATCH », « 10 DERNIERS ») as one compact segmented control (28 px), in the same heading layout as « Rotations » and « Équipe ». | Product |
| `UI-COACH-10` | Retired in 1.8 (product owner, 2026-12-06): the score banner is removed from « Vue coach »; the coach has the scoreboard in front of them during the match. | Product decision of 2026-12-06 |
| `UI-COACH-11` | Seven indicator cards. First line, the five essential indicators of a match: Side-out, Break point, Efficacité attaque, Bonnes réceptions (DOM-STATS-04), Service. Second line: « Erreurs directes » (our errors, with « Att. n · Serv. n · Récep. n · Autres n ») and Bloc. Each has its value, sample (« n/d réceptions », « Échantillon limité »…) and, when thresholds exist, its status colour (DOM-STATS-01 to -07); the errors, the service and the block are neutral. Under 700 px the cards go on two columns, then one. | DOM-STATS, product decision of 2026-12-06 |
| `UI-COACH-12` | « Organisation actuelle » shows the current court (libero included) with « Passeuse en Pn »; under the name of each player, the role abbreviation (Pa, R4, C, Po, L); no zone. | DOM-ROTATION-06 |
| `UI-COACH-13` | Two insights: « À surveiller » (the rotation with the worst won − lost differential, « n/d rallyes gagnés ») and « Point fort » (the best of attack efficiency, good receptions or team momentum). | DOM-STATS |
| `UI-COACH-14` | « Dynamique · 10 derniers points » shows the last 10 rallies (H for HOME, A for AWAY) and the count for each team; the two buttons « Analyser les rotations » and « Voir les joueurs » are removed (the tabs are one tap away). | Product decision of 2026-12-06 |
| `UI-COACH-15` | Without any match, every tab shows its empty variant (0 or NA, « Aucun match chargé », « Chargez un match live issu de Capture ou un fichier JSON pour afficher les statistiques. », « MATCH LIVE », « CHARGER JSON »); no demonstration data is ever loaded. | Product |
| `UI-COACH-16` | **Two frozen lines**: on every page of the Coach View the tab bar and, under it, the second line (the title of the page with its commands: filters, period, buttons) stay at the top when the page is scrolled; only the content under them scrolls. On the player sheet the left column (card, momentum band, position on the court) is frozen under them too. | Product decision of 2026-12-09 |
| `UI-COACH-17` | **Names**: our team is « HOME » and the opponent « AWAY » on every page, in both languages. | Product owner, 2026-12-10 |
| `UI-COACH-18` | **Colour and arrow**: a colour always says the level (green fine, orange not great, red a problem, grey too little to judge); a trend is an arrow, without colour. | Product owner, 2026-12-10 |
| `UI-COACH-19` | A missing value is written « NA » on every page, never « – » or « — ». | Product owner, 2026-12-10 |
| `UI-COACH-20` | The foot of a page only says where the match comes from (« Match live · Capture », « Match rejoué · fichier JSON », « Match chargé », « Aucun match chargé. »): no page reference, no check line and no note to the developer. | Product owner, 2026-12-10 |
| `UI-COACH-21` | **Shortcuts to the sections** of the long pages (player sheet, « Synthèse »): a row of buttons, 44 px high, one per section present, stays under the title; a tap brings the section just below it. The player sheet lists « Indicateurs » then its parts; « Synthèse » lists « Score », « Écart », « Causes », « Constats », « Rotations », « Joueurs », « Pistes ». | Product owner, 2026-12-10 |
## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Invalid file in « Charger JSON » | « Fichier invalide : reason ». |
| Small sample | Status neutral, « Échantillon limité » (DOM-STATS-07). |

## 6. Data

Reads the session replay keys and the live match (SYS-DATA); writes only `volleyAnalysis.*` session keys (replay,
source name, unloaded flag).

## 7. Interface

`#coachScreen` (`data-return-screen`): `#coachHome`, `#coachLiveLabel`, tabs `[data-coach-tab]`, content
`#coachContent`; empty-variant actions `[data-coach-load-file]`, `[data-coach-live]`; period
`[data-period]`; overview links `[data-coach-go]`. Public API `window.VolleyCoach` (`open`, `close`, `render`,
`buildRallies`, `metrics`).

## 8. Accessibility and language

`role="tablist"` / `role="tab"` with `aria-selected`; the view title receives the focus after each render; touch
targets at least 44 px (except the compact selectors of the title line and of the sections of « Vue coach », « Rotations », « Équipe », « Rallye Matrix » and « Synthèse » — period, phase, rotation tabs, view buttons — 28 px, by decision of the product owner). Texts: `coach.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-01`, `-02` | `tests/coach/test_coach_views.py::test_coach_navigation_live_data_and_player_detail`; `tests/library/test_match_library.py::test_selected_match_actions_keep_coach_spectator_and_reports_routes` |
| `UI-COACH-03`, `-05` to `-07`, `-15` | `tests/coach/test_empty_state.py::test_coach_empty_file_replay_and_unload`, `::test_no_automatic_reference_fixture_loading_and_no_advanced_route`; `tests/coach/test_coach_views.py::test_coach_empty_state_and_accessible_detail` |
| `UI-COACH-16` | `tests/coach/test_player_sheet.py::test_the_tab_bar_the_title_line_and_the_left_column_stay_when_the_sheet_scrolls` |
| `UI-COACH-04` | `tests/library/test_match_library.py::test_selected_match_actions_keep_coach_spectator_and_reports_routes` |
| `UI-COACH-08` | `tests/coach/test_json_backed.py::test_values_rebuilt_from_a_capture_v1_are_marked_not_json_backed` |
| `UI-COACH-09` to `-14` | `tests/coach/test_coach_views.py::test_coach_navigation_live_data_and_player_detail`, `::test_coach_courts_use_shared_saturated_role_palette`; `tests/coach/test_empty_state.py::test_coach_court_is_compact_without_legend_at_phone_and_tablet` |
| `UI-COACH-17`, `-19`, `-20` | `tests/coach/test_empty_state.py::test_coach_empty_file_replay_and_unload`; `tests/coach/test_set_summary.py::test_card_content_colours_scrubber_set_switch_and_integrity` |
| `UI-COACH-18` | `tests/coach/test_roster_page.py::test_momentum_band_is_tinted_with_the_trend_and_spans_the_card` |
| `UI-COACH-21` | `tests/coach/test_section_jumps.py::test_shortcuts_of_the_set_summary_and_of_the_player_sheet` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; replaces `docs/VolleyLive_Coach_View_Specification.md` (shell, data) and the overview part of `docs/Volley_Live_Live_Statistics_UI_Specification_v1.1.md`. |
| 1.1 | 2026-11-29 | Adds the « Fin de set » tab (UI-COACH-02, UI-COACH-SET-SUMMARY). |
| 1.2 | 2026-11-29 | Adds the « Temps mort » tab (UI-COACH-02); the Coach View records timeouts (UI-COACH-04). |
| 1.3 | 2026-11-29 | UI-COACH-10: the sets won count the current set once it is over (a set just ended reads « SETS 1–1 », not « 1–0 »). |
| 1.4 | 2026-11-29 | The Coach View opens on the visual home screen; « ⌂ » tab first (UI-COACH-01, -02, UI-COACH-HOME). |
| 1.5 | 2026-11-29 | The tab bar can be configured (UI-COACH-02, UI-COACH-CONFIG). |
| 1.6 | 2026-11-30 | Fixed tab bar: the configurator, profiles and the « Analyse » page are removed (UI-COACH-02); Change requests REQ1 and REQ2 (`docs/archive/change-requests/VolleyLive_Change_Requests.md`). |
| 1.7 | 2026-12-01 | « Temps mort » and « Fin de set » tabs merged into « Synthèse »; « LIVE COURT » written « Live court »; « Rallye Matrix » tab (UI-COACH-02, REQ3, REQ4, REQ5). |
| 1.8 | 2026-12-06 | Coach View review with the product owner: tab « Équipe » renamed « Rotations » (`-02`); status pill hidden (`-03`); data-origin banner retired (`-06`); period choices as a compact control in the heading (`-09`); score banner retired (`-10`); role abbreviation under the players of the court, no zone (`-12`); bottom buttons removed (`-14`). |
| 1.9 | 2026-12-06 | « Vue coach » indicators: five essentials on the first line, « Erreurs directes » added with the block on the second (`-11`). |
| 1.10 | 2026-12-06 | « Vue coach » and « Joueurs » get the heading layout of « Rotations »: no top bar, compact title and period control on one line (`-03`, `-09`). |
| 1.11 | 2026-12-06 | « Rallye Matrix » and « Synthèse » get the same heading layout (`-03`; UI-COACH-MATRIX, UI-COACH-SET-SUMMARY). |
| 1.12 | 2026-12-07 | « Synthèse » shows the tab bar (`-02`, `-03`). |
| 1.13 | 2026-12-07 | « Live court » shows the tab bar; « Synthèse » loses its « ‹ Retour » and its pill (`-02`, `-03`). |
| 1.14 | 2026-12-07 | Accessibility note: the 28 px selectors are on three pages (section 8). |
| 1.15 | 2026-12-08 | Tab « Joueurs » replaced by « Équipe » (UI-COACH-ROSTER); the tab bar is a rail with a floating cyan pill for the active page and is frozen when scrolling (`-02`); « Accueil » has no header either (`-03`); the selectors of every page are 28 px segmented groups (section 8). |
| 1.16 | 2026-12-09 | The second line of every page (title and commands) is frozen under the tab bar (`-16`). |
| 1.17 | 2026-12-10 | Tab « Classement » after « Équipe » (`-02`, `-03`; UI-COACH-RANKING). |
| 1.18 | 2026-12-10 | Tab « Alertes » (`-02`); names HOME / AWAY, colour for the level and arrow for the trend, « NA » (`-17` to `-19`); developer texts removed from the pages (`-20`); shortcuts to the sections (`-21`); « Bonnes réceptions » (`-11`, `-13`). |
