# UI-COACH-PLAYERS — Coach View: players

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-PLAYERS` |
| Status | Current |
| Version | 1.4 |
| Applies to | VolleyLive v1.28.0 |
| Last review | 2026-12-05 |
| Source of truth | `js/coach-players.js` (`renderPlayers`, `playerStats`, `summaryCards`, `contributionBars`), `coach.js` (player selection, « Voir le détail joueur ») |
| Related specs | UI-COACH (shell), UI-COACH-LIVE (PLAYER FOCUS), UI-COACH-OPP (« Part & efficacité »), DOM-STATS |

## 1. Purpose

The « Joueurs » tab ranks our players by their observed contribution and summarises the selected player.

## 2. Scope

- In scope: filters, ranking table, player summary, opening PLAYER FOCUS.
- Out of scope: PLAYER FOCUS itself (UI-COACH-LIVE).

## 3. Definitions

- Delta: points − errors recorded for a player (DOM-STATS-11).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-PLAYERS-01` | The tab shows « Performance joueurs » and « Contributions observées · delta = points − erreurs » and, on the same line, the period control (compact, like « Rotations ») with no top bar above the tab bar, a scope filter « SUR LE TERRAIN » / « TOUS » and a role filter « TOUS », OH, MB, OPP, S, L. | Product |
| `UI-COACH-PLAYERS-02` | The table ranks the filtered players by delta, then points, then jersey number (rank, chip and player, position, delta) with the count shown (« n affichés ») and the note « Classement explicable : le delta correspond uniquement aux points enregistrés moins les erreurs enregistrées. ». Points, errors and delta come from the player model for the period of the page (`VolleyPlayer.stats`, DOM-STATS-11); the table is the shared table, preset « ranking » (UI-PLAYER-CARD-49, -52). | DOM-STATS; UI-PLAYER-CARD |
| `UI-COACH-PLAYERS-03` | Retired by UI-PLAYER-CARD (step 4, `-71`, `-82`): a row (44 px at least) opens the player sheet by click, Enter or Space; ‹ › of the sheet follow the rows in their order; there is no summary panel. | UI-PLAYER-CARD |
| `UI-COACH-PLAYERS-04` | Retired by UI-PLAYER-CARD (step 4): « Voir le détail joueur » is replaced by the row itself. | UI-PLAYER-CARD |
| `UI-COACH-PLAYERS-05` | When no player matches the filters, the tab says « Aucun joueur ne correspond aux filtres actifs. ». | Product |
| `UI-COACH-PLAYERS-06` | Retired by UI-PLAYER-CARD (step 4): the summary that offered « Part & efficacité › » is gone; its content moves to the tab « Attaque » of the sheet (step 5). | UI-PLAYER-CARD |


## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | Empty variant: « 0 joueur chargé. », zero cards. |

## 6. Data

Events and rally model of the source (UI-COACH), filtered by period.

## 7. Interface

`[data-player-scope]`, `[data-role]`, `tr[data-player]`, `#playerDetailCta`.

## 8. Accessibility and language

Rows are focusable and react to Enter / Space; the detail button has an `aria-label` with the player's number and
name. Texts: `coach.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-PLAYERS-01` to `-03` | `tests/coach/test_coach_views.py::test_coach_navigation_live_data_and_player_detail`, `::test_coach_empty_state_and_accessible_detail`; `tests/coach/test_player_sheet.py::test_every_entry_point_opens_the_right_player` |
| `UI-COACH-PLAYERS-05` | Manual: choose role L with no libero in the data |
| `UI-COACH-PLAYERS-04`, `-06` | Retired |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; replaces the players part of `docs/Volley_Live_Live_Statistics_UI_Specification_v1.1.md`; documents the unreachable detail view. |
| 1.1 | 2026-11-29 | « Part & efficacité › » for attackers (UI-COACH-PLAYERS-06, UI-COACH-OPP). |
| 1.2 | 2026-12-05 | UI-PLAYER-CARD step 4: a row opens the player sheet; summary, « Voir le détail joueur », « Part & efficacité › » and the unreachable `renderDetail` retired (`-03`, `-04`, `-06`). |
| 1.3 | 2026-12-05 | Ranking from the player model, ties by points then jersey, shared table « ranking » (`-02`, UI-PLAYER-CARD step 7a). |
| 1.4 | 2026-12-06 | Same heading layout as « Rotations »: no top bar, title and compact period control on one line; the decorative selector and the data-origin banner removed (`-01`, UI-COACH 1.10). |
