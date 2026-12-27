# UI-COACH-HOME — Coach View: visual home screen

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-HOME` |
| Status | Current |
| Version | 1.17 |
| Applies to | Volley Horizon v1.30.0 |
| Last review | 2026-12-27 |
| Source of truth | `js/coach-home.js` (`renderHome`, card builders), `css/coach-home.css`, `coach.js` (default view, `[data-home-open]`, scroll position), `index.html` (« ⌂ » tab) |
| Related specs | UI-COACH (shell, tabs), UI-COACH-LIVE, UI-COACH-ROTATIONS, UI-COACH-ROSTER (« Équipe », Backlog), UI-COACH-OPP, UI-COACH-SET-SUMMARY, UI-COACH-INSIGHTS (« Alertes » card), SYS-DESIGN |

## 1. Purpose

A fast, visual entry point to every Coach View page during a match, on the iPad. Each page is a thumbnail card that
shows a snapshot of the page, so the coach sees what it looks like. The coach recognises the page, sees
where attention may be needed and opens it with one tap. The Coach View opens here.

Concept mockup (illustrative data): [home screen](../img/coach/home_mockup.png).

## 2. Scope

- In scope: entry point, compact header, grid of cards in a fixed order, thumbnail snapshots of the pages, attention states, empty and replay variants, navigation and return.
- Out of scope: redesign of the destination pages; tactical recommendations (UI-COACH-INSIGHTS); any user configuration
  of the Coach View (removed, `-18`); cards for pages not built yet (no placeholder card).

## 3. Definitions

- Thumbnail card: a snapshot of one page, its title under it, an optional attention marker and an
  optional one-line status; the whole card is the touch target.
- Attention state: neutral, warning (yellow border, « ⚠ »), critical (red border, « ‼ »), unavailable (dashed grey
  border, « ? »).

## 4. Requirements

### 4.1 Entry and layout

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-HOME-01` | The Coach View opens on the home screen; the first tab « ⌂ » (label « Accueil » for screen readers) returns to it. On the home screen itself, « ⌂ » leaves the Coach View for the screen it was opened from (the match library, `coach.js` `closeCoach`). | Product decision |
| `UI-COACH-HOME-02` | The page has no brand header (no « ← ACCUEIL », « VOLLEY HORIZON » or live indicator): the tab bar comes first, then the title « Accueil. » like the other pages. No score information and no configuration or profile control (`-18`). | Product (2026-12-08) |
| `UI-COACH-HOME-03` | Cards in the order of the tabs, only for pages that exist: « Vue coach », LIVE COURT, « Rotations », « Équipe », « Classement » (UI-COACH-RANKING), « Rallye Matrix » (UI-COACH-MATRIX), « Synthèse » (a set in progress on the live match or a completed set), then « Alertes » (UI-COACH-INSIGHTS-20) last. | Fixed order; REQ4 |
| `UI-COACH-HOME-04` | Grid of 4 columns above 1000 px (iPad landscape), 2 columns down to 560 px (iPad portrait), 1 below; constant spacing; no horizontal scroll; in iPad landscape all the cards are visible without scroll. Card positions never change with values or alerts. | SYS-DESIGN-05; muscle memory; REQ3 |
| `UI-COACH-HOME-05` | One tap on a card opens its page (« Rotations » → rotations, « Synthèse » with « Retour » back to the home screen); the « ⌂ » tab brings back the home screen at its previous scroll position. | Product |
| `UI-COACH-HOME-06` | Cards are buttons at least 48 px high, with pressed feedback, a 3 px white focus ring and no hover-only behaviour. | SYS-DESIGN-04 |

### 4.2 Thumbnails

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-HOME-07` | A card shows, top to bottom: the attention marker (top right, when not neutral), the preview frame, the title (17 px, at most two lines) and the status line only when it carries live value. | Product |
| `UI-COACH-HOME-08` | The thumbnail presents the feature of its page, not the match in progress (product owner, 2026-12-10): a static image of the real page in miniature, in the current theme (`images/coach-home/<theme>/<page>.jpg`, 560 × 420 px, one set per theme: Nuit, Carbone, Clair), taken in iPad landscape on the demo match by `tools/coach_home_snapshots.py`, without the alert pop-up, the section shortcuts or the focus outline. It shows the top of the page on its whole width, except « Alertes » and « Rallye Matrix », shown closer so that they stay readable. Its values are those of the demo match. The images are regenerated when a page changes its look. | Recognition; REQ3 |
| `UI-COACH-HOME-09` | Every thumbnail frame has the same 4:3 ratio, the image filling it from its top left corner. | Visual consistency; REQ3 |
| `UI-COACH-HOME-10` | The attention state of a card (`-12`) is computed live with the functions of its page (`metrics`, `status`, `rotationMetrics`, `summaryModelFor`, `insightsModel`, `attackHomeModel`); nothing is computed twice. | Single source of truth |
| `UI-COACH-HOME-11` | Live values appear only in the header and the status lines, never in the thumbnails. | REQ3 |

### 4.3 Attention, states and design

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-HOME-12` | Attention rules, from the thresholds of the pages: « Vue coach » warning when the side-out status is critical (« Side-out 38 % »); « Live court » warning when a player on court is in the red (status « difficulty » of the player model, as the red border of his card on LIVE COURT; « 1 joueur en difficulté », « N joueurs en difficulté »); « Rotations » warning when the weakest rotation has a differential of −2 or less (« P4 à surveiller (−3) »); « Synthèse » warning when A is on a run of 3 points in the set in progress, critical from 4 (« Série de 4 points pour A »). | Sample rules |
| `UI-COACH-HOME-13` | Attention is never colour alone: border style, marker symbol and status text; the card's accessible name is « Ouvrir {title}. » followed by the status. | SYS-DESIGN-08 |
| `UI-COACH-HOME-14` | A card whose attention state fails to compute stays, neutral, with its snapshot, title and navigation; the error is logged. | Robustness |
| `UI-COACH-HOME-15` | Without a match, the home screen shows « Aucun match chargé » with « MATCH LIVE » and « CHARGER JSON » (UI-COACH-15), and the four cards « Vue coach », LIVE COURT, « Rotations », « Équipe » with « Pas assez de données ». On a replay, the « Temps mort » card is absent. | UI-COACH-15 |
| `UI-COACH-HOME-16` | Cards are recomputed each time the home screen is displayed (opening the Coach View, returning to it); they do not move or resize when their values change. | Product |
| `UI-COACH-HOME-17` | The screen follows the Coach View visual language and themes (SYS-DESIGN-09); text at least 13 px outside the snapshots; reduced motion removes the pressed animation. | SYS-DESIGN |
| `UI-COACH-HOME-18` | The Coach View has no user configuration: no configurator, no profiles, no « Analyse » page. Every page keeps its fixed content and is reached from the home screen; a link to a removed page (`config`, `profiles`, `analysis`) opens the home screen; the keys left by them (`coachViewProfile`, `coachProfiles`, `coachSession`, `coachInsightsLog`) are never read: a copy left on a device changes nothing and causes no error. | REQ1, REQ2 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | Empty variant (`-15`). |
| New match, no rally | Snapshots as usual; no attention. |

| Set over, next not started | « Synthèse » opens on the end of the set just played. |
| Attention error | Neutral card, still opens its page (`-14`). |

## 6. Data

Reads the Coach View data (UI-COACH-05) through the page functions; writes nothing. Keeps the home scroll position
in the Coach View state (`C.homeScroll`) while a page is open.

## 7. Interface

View `C.view = 'home'` (default of `VolleyCoach.open()`); tab `[data-coach-tab="home"]` (`.home-tab`); grid `.ch-grid`;
cards `.ch-card[data-home-open="overview|live-court|rotations|roster|matrix|set-summary|insights"]` with
`.att-warning`, `.att-critical`, `.att-unavailable`, marker `.ch-mark`, frame `.ch-frame`, title `.ch-title`, status
`.ch-status`, snapshot `.ch-shot`. Helpers exposed by the pages: `P.summaryModelFor(set)`, `P.attackHomeModel()`,
`P.insightsModel()`, `VolleyPlayer.stats(...).status` (Live court card). Snapshots: `images/coach-home/<theme>/<page>.jpg`, listed in `sw.js` for offline use.

## 8. Accessibility and language

Cards are buttons with an accessible name (`-13`); snapshots are hidden from screen readers (`aria-hidden`, empty `alt`), their
meaning being in the name and status; the title takes the focus on opening without scrolling. Texts: `coachHome.*`
keys and the page titles (SYS-I18N).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-HOME-01` to `-03`, `-07`, `-11` to `-13`, `-18` | `tests/coach/test_coach_home.py::test_home_opens_first_with_one_card_per_page_and_attention_states` , `::test_saved_configuration_profiles_and_analysis_history_are_ignored` |
| `UI-COACH-HOME-01` (« ⌂ » on the home), `-02`, `-03` (order) | `tests/library/test_match_library.py::test_selected_match_actions_keep_coach_spectator_and_reports_routes`, `tests/coach/test_coach_home.py::test_home_opens_first_with_one_card_per_page_and_attention_states` |
| `UI-COACH-HOME-12` (LIVE COURT) | `tests/coach/test_live_court.py::test_the_live_court_card_of_the_home_warns_when_a_player_on_court_is_in_the_red` |
| `UI-COACH-HOME-04`, `-15` | `tests/coach/test_coach_home.py::test_home_opens_first_with_one_card_per_page_and_attention_states`, `::test_home_layout_on_a_replay_on_a_phone_and_without_match` |
| `UI-COACH-HOME-05`, `-10`, `-16` | `tests/coach/test_coach_home.py::test_card_values_equal_the_page_one_tap_opens_it_and_the_scroll_is_kept` |
| `UI-COACH-HOME-05`, `-08` | `tests/coach/test_coach_home.py::test_thumbnails_are_snapshots_of_their_page_in_the_current_theme` |
| `UI-COACH-HOME-06`, `-08`, `-09`, `-14`, `-17` | Manual: on the iPad, in Nuit, Carbone and Clair, check each preview against its page, the focus ring with a keyboard, and the pressed feedback |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | — | Proposed working spec `docs/archive/superseded-specs/coach_view_visual_home_screen_spec.md`. |
| 1.1 | 2026-11-29 | Draft on the spec template in `Backlog/`. |
| 1.2 | 2026-11-29 | Implemented; moved to `docs/specs/` as Current. Decisions: the Coach View opens on the home screen; only pages that exist get a card. Cards are recomputed on display (no background refresh while the screen stays open). |
| 1.3 | 2026-11-29 | « ⚙ Configurer » in the header (`-02`, UI-COACH-CONFIG). |
| 1.4 | 2026-11-29 | « Alertes » card after « Vue coach » (`-03`, UI-COACH-INSIGHTS-20). |
| 1.5 | 2026-11-29 | Profile selector in the header (`-02`, UI-COACH-PROFILES-04). |
| 1.6 | 2026-11-29 | « Analyse » card after « Alertes » (`-03`, UI-COACH-INSIGHTS-ADVANCED-07). |
| 1.7 | 2026-11-30 | « ⚙ Configurer », the profile selector and the « Analyse » card removed (`-02`, `-03`, new `-18`); Change requests REQ1 and REQ2 (`docs/archive/change-requests/VolleyLive_Change_Requests.md`). |
| 1.8 | 2026-12-01 | Thumbnails are snapshots of the pages in the current theme (`images/coach-home/<theme>/`, `tools/coach_home_snapshots.py`), frame 4:3 (`-08` to `-11`, `-14`); 4 columns in iPad landscape, all cards without scroll (`-04`); « Part & efficacité » opens on the first OPP whatever was chosen before (`-05`); « 1 alerte active » / « n alertes actives »; one « Synthèse » card instead of « Temps mort » and « Fin de set » (`-03`, `-12`, REQ4). « Rallye Matrix » card (`-03`, REQ5). Change requests REQ3, REQ4, REQ5 (`docs/archive/change-requests/VolleyLive_Change_Requests_REQ3-REQ6.md`). |
| 1.9 | 2026-12-05 | The « Part & efficacité » card is removed with its page (UI-PLAYER-CARD-158, decision D2): at most seven cards (`-03`, `-05`, `-12`). |
| 1.10 | 2026-12-06 | The card « Équipe » is renamed « Rotations », like its page (`-03`, `-05`, `-12`, `-15`; UI-COACH-ROTATIONS 2.0). |
| 1.11 | 2026-12-08 | No brand header and no score on the home (`-02`); « ⌂ » on the home goes back to the match library (`-01`); cards in the order of the tabs with « Alertes » last, « Équipe » replaces « Joueurs » (`-03`, `-15`); LIVE COURT card warns when a player on court is in the red (`-12`). |
| 1.12 | 2026-12-10 | Card « Classement » after « Équipe »: at most eight cards (`-03`). |
| 1.13 | 2026-12-10 | The thumbnails present the features, not the current match (`-08`). |
| 1.14 | 2026-12-10 | Thumbnails taken on the demo match, « Alertes » and « Rallye Matrix » zoomed (`-08`). |
| 1.15 | 2026-12-21 | Audit lot F: `-18` the keys of the removed configuration are never read (no longer deleted at each load). |
| 1.16 | 2026-12-24 | Intense theme removed (`-08`, manual checks). |
| 1.17 | 2026-12-27 | Lot C review (audit 2026-12-27): only the French texts of index.html in « vous », the Settings subtitle « Langue, thème et rôle ». No requirement changes. |
