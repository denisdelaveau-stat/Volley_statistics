# UI-COACH-RANKING — Coach View: « Classement » (Roster Ranking)

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-RANKING` |
| Status | Current |
| Version | 1.4 |
| Applies to | Volley Horizon v1.28.0, build 342 and later |
| Last review | 2026-12-27 |
| Source of truth | `js/coach-ranking.js` (page), `js/shared-ranking.js` (`VolleyRanking`: figures, orders, cards), `css/ranking.css`, `js/coach-nav.js` (tab), `js/coach-home.js` (card), `coach.js` (dispatch, state reset) |
| Related specs | UI-SPECTATOR-RANKING (the same ranking for the spectator), DOM-STATS-19 (orders), UI-PLAYER-CARD (player model, chip, sheet), UI-COACH (shell), UI-COACH-HOME |

## 1. Purpose

Lets the coach consult, at the bench, the ranking of the team's players per skill that the Spectator View shows, on one
set or on the whole match, and go from a line to the player sheet.

## 2. Scope

- In scope: tab and card, period, views and categories, the attack figures and the order by efficiency, the link to the
  sheet.
- Out of scope: the figures, categories, outcomes and orders shared with the spectator (UI-SPECTATOR-RANKING-03 to -09);
  the Spectator View itself, which has neither « ALL » nor the attempts and efficiency (product decision of 2026-12-10).

## 3. Definitions

- Attack efficiency: (points − errors) / attempts × 100, rounded (DOM-THRESHOLDS-01).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-RANKING-01` | « Classement » is a tab after « Équipe » and a card of the home screen, offered when a match is loaded; the page is titled « Classement ». | Product owner, 2026-12-10 |
| `UI-COACH-RANKING-02` | The period is one button per set of the match then « ALL » (everything since the first rally); the set in progress is chosen when the page is first shown; the choice is forgotten when the match source changes. | Product owner, 2026-12-10 |
| `UI-COACH-RANKING-03` | The lists « Vue » (Highlight, Lowlight, Delta; default Highlight) and « Catégorie » (All, Attack, Block, Defence, Reception, Service; default All), the cards, the rows, the orders, the summary and the empty states are those of the spectator ranking, from the same module (`VolleyRanking`); in the Coach View the title and the categories follow the language (« Toutes », « Attaque », « Bloc », « Défense », « Réception », « Service »). | UI-SPECTATOR-RANKING-01, -04 to -08; DOM-STATS-19 |
| `UI-COACH-RANKING-04` | On the « Attack » card each row also gives, in small under the points and errors, the attempts and the attack efficiency (« 14 att. · eff. +43 % »). The other cards do not. On the « Service » card the points are the aces and the efficiency is the serve % of DOM-STATS-05, unsigned, « NA » without a judged serve. The points are written for what they count: « aces » (service), « bonnes » (réception), « en jeu » (défense), « pts » (attaque, bloc). | Product owner, 2026-12-10 |
| `UI-COACH-RANKING-05` | The button « Efficacité » of the « Attack » card (`aria-pressed`) ranks that card by attack efficiency, whatever the view; the large figure is then the efficiency and the small line gives the attempts only. Ties: more attempts first. A second tap brings the order of the view back. The other cards keep the view. | Product owner, 2026-12-10 |
| `UI-COACH-RANKING-06` | Ordered by efficiency, every player who attacked stays in the list, whatever the position; those with fewer than 3 attempts come after all the others and are dimmed. | Product owner, 2026-12-10 |
| `UI-COACH-RANKING-07` | A tap (Enter or Space) on a row opens the player sheet of that player; « ← Retour » comes back to the page; ‹ › follow the roster by jersey number. | UI-PLAYER-CARD-02, -59, -175 |
| `UI-COACH-RANKING-08` | A note under the cards explains the three views, the order by efficiency and the tap on a row. | Transparency |
| `UI-COACH-RANKING-09` | The title, the period and the two lists wrap on a narrow iPad; no control is cut and the page has no horizontal scroll at 744 px of width. The period buttons and « Efficacité » are at least 44 px high. | SYS-DESIGN-04, -05 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match loaded | The tab and the home card are not offered. |
| Category without action in the period | Empty card (UI-SPECTATOR-RANKING-08). |
| Fewer than 3 attempts, order by efficiency | Dimmed, after the others (`-06`). |

## 6. Data

Reads the data of the Coach View through `VolleyPlayer.stats` (set or match scope); writes nothing. The view, the
category, the period and the order by efficiency are kept in memory only.

## 7. Interface

`.coach-ranking`, `[data-ranking-set]` (a set number or `all`), `select[data-ranking="mode"|"category"]`,
`[data-ranking-eff]`, `.ranking-card[data-category]`, `button.ranking-row[data-open-player]`, `.ranking-extra`,
`.ranking-low`. `VolleyRanking.source(coachData, scope)`, `.rows(source, category, mode)` (`highlight`, `lowlight`,
`delta`, `efficiency`), `.card(category, source, mode, {button, attempts, tool})`, `.summary(source, categories)`.

## 8. Accessibility and language

Rows are buttons with a visible focus ring; the lists are labelled; the rank is text. « ALL » and the names of the views stay in English (SYS-I18N-08). Texts: `ranking.*` and `spectator.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-RANKING-01` | `tests/coach/test_coach_home.py::test_home_opens_first_with_one_card_per_page_and_attention_states`, `::test_thumbnails_are_snapshots_of_their_page_in_the_current_theme` |
| `UI-COACH-RANKING-02`, `-04` to `-07`, `-09` | `tests/coach/test_ranking_page.py::test_sets_and_all_attempts_efficiency_order_and_sheet` |
| `UI-COACH-RANKING-03` | `tests/spectator/test_ranking.py::test_ranking_filters_and_values_are_derived_from_official_json` (shared module) |
| `UI-COACH-RANKING-08` | Manual: read the note under the cards |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-10 | First version (build 342). |
| 1.1 | 2026-12-10 | French title and categories in the Coach View (`-01`, `-03`); « 1 pt » and no medal for 0 (UI-SPECTATOR-RANKING-06). |
| 1.2 | 2026-12-11 | Serve: aces and serve % (`-04`). |
| 1.3 | 2026-12-11 | Units of the rows by category (`-04`). |
| 1.4 | 2026-12-27 | Lot C2 review (audit 2026-12-27), against the diff of its sources since 2026-12-11: shared-ranking.js takes the shared esc; coach-nav.js no longer deletes the keys of the removed configurator; coach.js as in UI-COACH-INSIGHTS 2.9. No requirement changes. |
