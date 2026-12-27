# UI-COACH-TEAM-SHEET — Coach View: « Fiche par poste »

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-TEAM-SHEET` |
| Status | Current |
| Version | 1.1 |
| Applies to | Volley Horizon v1.28.0 |
| Last review | 2026-12-27 |
| Source of truth | `js/coach-team.js` (page), `js/shared-player-model.js` (`VolleyPlayer.group`), `css/coach-team.css`, `js/coach-roster.js` (button), `coach.js` (dispatch, state reset) |
| Related specs | UI-COACH-ROSTER (way in), UI-PLAYER-CARD (figures and drawings of the sheet), DOM-THRESHOLDS (limits), UI-COACH (shell) |

## 1. Purpose

Shows the figures of the player sheet added up for the team or for one position: where and how a position attacks,
without any figure of one player.

## 2. Scope

- In scope: the way in and back, the position and period choices, the sections of each position.
- Out of scope: figures of one player (UI-PLAYER-CARD); the opponent.

## 3. Definitions

- Position: Équipe (everyone), R4, Pointus, Centraux, Passeurs, Libéros.
- Share: attacks of the position / attacks of the team.
- Net efficiency: (points − errors − blocked) / attempts × 100.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-TEAM-SHEET-01` | The page « Fiche par poste » opens from « Équipe » (UI-COACH-ROSTER-63); « ← Équipe » comes back. | Product owner, 2026-12-10 |
| `UI-COACH-TEAM-SHEET-02` | Choices on the line of the title: the position (« ÉQUIPE » by default) and the period, one button per set then « ALL » (default); kept in memory, reset when the match source changes. | Product |
| `UI-COACH-TEAM-SHEET-03` | The figures are those of the position as a whole; no player is named and no figure of one player is shown. | Product owner, 2026-12-10 |
| `UI-COACH-TEAM-SHEET-04` | Team and attacking positions: four figures (attacks with the share of the team, net efficiency, % of points, blocks), the net efficiency by rotation with the share, « Après réception / transition », and « Attaque par zone » (zones of UI-PLAYER-CARD-159). « ÉQUIPE » adds a table by position. | Product owner, 2026-12-10 (layout B) |
| `UI-COACH-TEAM-SHEET-05` | « Passeurs »: the distribution by position after a good reception, after a poor reception and in transition, each with the balls and the efficiency of these attacks. | UI-PLAYER-CARD-170 |
| `UI-COACH-TEAM-SHEET-06` | « Libéros »: good receptions and controlled defence, and the good receptions by rotation on the libero limits. | DOM-THRESHOLDS-03, -07 |
| `UI-COACH-TEAM-SHEET-07` | Colours take the attack limits of the position; the whole team has no limit and stays grey, as does a sample under 3. A missing value is « NA ». | DOM-THRESHOLDS; UI-COACH-18, -19 |
| `UI-COACH-TEAM-SHEET-08` | On « ÉQUIPE », the page ends with « 🏅 Palmarès MVP » of the team, as UI-COACH-MVP-41 describes; no other position shows it. | UI-COACH-MVP-41 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No attack in the period | Attacks 0, other figures « NA ». |
| Set chosen that no longer exists | The page goes back to « ALL ». |

## 6. Data

Reads `VolleyPlayer.group(data, position, scope)` (match or set scope); writes nothing.

## 7. Interface

View `C.view = 'team-sheet'`; `.coach-teampage`, `[data-team-sheet]`, `[data-team-back]`, `[data-team-position]`,
`[data-team-set]`, `.tm-kpis`, `.tm-rotations`, `.tm-phases`, `.tm-positions`.

## 8. Accessibility and language

The choices are buttons with `aria-pressed`; every value is written, colour only doubles it. Texts: `teampage.*` keys
(French and English).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-TEAM-SHEET-01` to `-06` | `tests/coach/test_team_sheet.py::test_positions_and_sets_without_any_player_figure` |
| `UI-COACH-TEAM-SHEET-07` | Manual: « ÉQUIPE » is grey; a position with 3 attacks or more takes its colours |
| `UI-COACH-TEAM-SHEET-08` | `tests/coach/test_match_mvp.py::test_m2_report_cover_match_details_palmares_and_player_sheet` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-10 | First version. |
| 1.1 | 2026-12-27 | Lot C2 review (audit 2026-12-27), against the diff of coach.js, coach-roster.js, coach-team.js and shared-player-model.js since 2026-12-10: -08, the page ÉQUIPE ends with the MVP palmarès (UI-COACH-MVP-41); the serve grades and the K1 change of the player model belong to DOM-STATS-10 and UI-PLAYER-CARD, the single-player duel removal to UI-COACH-DUEL-11. |
