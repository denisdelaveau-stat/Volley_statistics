# UI-COACH-DUEL — Coach View: « Duel de poste », the player sheet in two columns

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-DUEL` |
| Status | Current |
| Version | 3.5 (promoted from the draft 2.1 of `TO_DO/`; the part not built stays in `TO_DO/UI-COACH-DUEL-NEXT.md`) |
| Applies to | VolleyLive v1.28.0 and later (builds 294 to 313) |
| Last review | 2026-12-10 |
| Source of truth | `js/coach-duel.js` (page, pair, picker, tiles, rows, detail panel), `js/coach-duel-model.js` (difference between the two players), `css/coach-duel.css`; the launch is `launch()` of `js/coach-roster.js`. The layout of the two columns, the indicators, the charts and the rules are those of `UI-PLAYER-CARD` 4.15 (player model `VolleyPlayer`, components `VolleyPlayerUI`). |
| Related specs | [UI-PLAYER-CARD](UI-PLAYER-CARD.md) (4.15: the layout of the Duel, `-125` to `-138`), [UI-COACH-ROSTER](UI-COACH-ROSTER.md) (selection and launch), [UI-COACH-ANALYSIS](UI-COACH-ANALYSIS.md) (the Analysis offers a shortcut to the Duel), [DOM-STATS](DOM-STATS.md), [DOM-THRESHOLDS](DOM-THRESHOLDS.md), [UI-COACH](UI-COACH.md) |

## 1. Purpose

The « Duel de poste » is the substitution-oriented companion of the squad page. It compares two players of the same
position, usually the one on court and one from the bench, and lets the coach answer, during a timeout: « If I bring
the other player in, what do I gain and what do I lose? ».

The Duel is the player sheet in two columns: the key indicators with the two values side by side and the difference
chevrons, the superimposed curves, the mirrored rows, « Où ils marquent » and « Attaque sous pression » are specified
in `UI-PLAYER-CARD` 4.15 and built from the same model. This spec holds what the sheet does not have: how the Duel is
entered and which pair it shows, how B is changed, and the **detail panel** opened by a tap on an indicator.

## 2. Scope

- In scope: the entry from « Équipe », the launch payload, the pair and the picker of B, what the page writes, the
  detail panel of an indicator.
- Out of scope: the two-column layout, the indicators, the charts, the tabs and the colours (UI-PLAYER-CARD); the
  selection of the players and the launch button (UI-COACH-ROSTER); what is not built yet (live behaviour, setter
  distribution, position fields of the panel, « Sur le terrain » / « Sur le banc » on the identity cards):
  `TO_DO/UI-COACH-DUEL-NEXT.md`.

## 3. Definitions

- Pair: the two players A (left, cyan) and B (right, lavender) of the same position.
- Detail panel: the sheet from the bottom of the screen opened by a tap on an indicator tile (K1) or row (K2, K3).
- Staff reference: the thresholds of the preset « Défaut compétition » (DOM-THRESHOLDS, « NAIA MEN — DEFAULT »).
- Other terms (K1 / K2 / K3, tiers, low sample, status colours): UI-PLAYER-CARD.

## 4. Requirements

### 4.1 Entry, pair and principles

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-01` | The Duel opens from « Équipe » with « Lancer le Duel de poste » (UI-COACH-ROSTER-14). « ← Retour à l’équipe » returns to « Équipe » with its tab and its selection. | UI-COACH-ROSTER-14 |
| `UI-COACH-DUEL-02` | The Duel writes nothing: the pair, the period, the tab, the folded state of K3 and the detail panel live in the Coach View state for the session, and no storage key is created or changed. | UI-COACH-04, SYS-ARCH-07 |
| `UI-COACH-DUEL-03` | The Duel is a fixed page: its content cannot be recomposed or configured; the only choices are B, the period, the tab of the attack panels and the folding of K3. | REQ1, REQ2 |
| `UI-COACH-DUEL-04` | A Duel compares exactly two players of the same position, never more: the launch is refused for any other selection and the picker of B lists the players of the position of A only. | UI-PLAYER-CARD-125 |
| `UI-COACH-DUEL-05` | The page is descriptive only: no text says « avantage », « meilleur », « recommandé » or « remplacer », no score, no ranking, no count of indicators won. | UI-PLAYER-CARD-137 |
| `UI-COACH-DUEL-07` | Only the events of the open match in the selected period (« Set en cours », « Match » or « 10 derniers ») are used; previous matches and season data are never mixed in. | Product decision |
| `UI-COACH-DUEL-08` | When the source lacks a field an element needs, the element shows its « not available » state (« NA »); no value is estimated and a missing value is never shown as zero. | DOM-STATS-06, UI-PLAYER-CARD-133 |
| `UI-COACH-DUEL-10` | Every value comes from the player model (`VolleyPlayer.stats`) recomputed on each render; no region keeps a total of its own. | UI-PLAYER-CARD-04 |
| `UI-COACH-DUEL-11` | A single selected player can launch the Duel: a player on court is paired (right) with the first bench player of the position in ascending jersey number; a bench player takes the right slot against the player on court (the first one in ascending number when several are on court). Two selected players keep their own slots (`-159`). | UI-COACH-ROSTER-51 |
| `UI-COACH-DUEL-12` | « ⇄ Changer B » is a list of the players of the position of A (A excluded); choosing one replaces B only, A and the period stay. No suggestion is made. | UI-PLAYER-CARD-126 |
| `UI-COACH-DUEL-13` | Under each identity card the presence reads « Sur le terrain », « Sur le banc » or « Indisponible » (`data-duel-presence`), from `VolleyPlayer.identity`; a libero off court reads « Sur le banc ». | `coach.roster.statusCourt`, `.statusBench`, `.statusOut` |
| `UI-COACH-DUEL-90b` | The detail panel of the attack indicator adds two rows, « Après réception » and « Transition »: the number of attacks and the net efficiency of each player in that phase, from the attack model (`VolleyAttackShare.byPhase`); « NA » without attack. The other indicators have no such row. | UI-COACH-OPP-24 |
| `UI-COACH-DUEL-93` | When the live match changes (a capture in another tab, or the document event `volleylive:data-changed`), the open Duel is computed again from the match events, 150 ms after the last change; tile values, curves, trends, zones, pressure and the distribution follow. As built the whole page is rendered again, not only the affected player and indicator; a replayed file is never updated. | UI-COACH-OPP-17 |
| `UI-COACH-DUEL-95` | A correction, a deletion (undo) or a substitution of the live match is a live change (`-93`): the windows, percentages, trends and low-sample marks are recomputed. | UI-COACH-OPP-17, -18 |
| `UI-COACH-DUEL-96` | The pair and its sides (A left, B right), the order of the rows, the period and the open detail panel do not change during a live update; the scroll position is kept. | Product decision |
| `UI-COACH-DUEL-98` | The arrangement is the one of the sheet for every position; only the indicators of K1, K2 and K3 follow `VolleyPlayer.tiers(position)`. | UI-PLAYER-CARD-125 |
| `UI-COACH-DUEL-100` | For two setters the tab « Attaque par zone / pression » is replaced by « Où ils distribuent »: for each setter, his sets followed by an attack of our team, counted by role of the hitter who attacks next (neutral segments, share and count) and by player, with the sample (« n passes suivies d'une attaque »). A set with no attack after it is not counted. Descriptive: a balanced distribution is never shown as better. Source: `VolleyPlayer.distribution`. | DOM-STATS; UI-PLAYER-CARD-04 |
| `UI-COACH-DUEL-101` | The duel of two liberos has no attack and no block indicator (the position has none in the tiers). | DOM-THRESHOLDS-05, -06 |
| `UI-COACH-DUEL-102` | A position with a single player (a 5-1 setter, a single libero) cannot be launched: the button stays disabled until a second player of the position exists (or is selected) and is available. | UI-COACH-ROSTER-14 |
| `UI-COACH-DUEL-159` | The launch carries `{ screen: "DUEL", position, left: { playerId, slot: "LEFT" }, right: { playerId, slot: "RIGHT" }, period }` (section 6); the Duel opens with exactly these two players. When only one of the two is on court he is the left player, otherwise the first selected is on the left (UI-COACH-ROSTER-51). | UI-COACH-ROSTER 6.4 |

### 4.2 Detail panel

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-87` | Every function works by tap (hover is only an enhancement): a tap, `Enter` or `Space` on a K1 tile or on a K2 / K3 row opens the detail panel of that indicator. Tiles and rows are `role="button"` with the accessible name « Détail de {indicator} ». | Product decision |
| `UI-COACH-DUEL-87b` | **The panel as built (build 311, product choice of 2026-12-08: a sheet from the bottom).** A sheet over a dimmed page (at most 78 % of the height, it scrolls) with a handle, the title « INDICATOR · period » (for example « ATTAQUE · SET 3 »: the two players are the columns, so their names are not repeated in the title), a close button ✕ of 44 px, and a table whose columns are A (cyan) and B (lavender). Rows: the value; the figures (the counts line of the tile); for the attack, « Kill % / faute % »; the staff reference (« vert ≥ x · rouge < y · Défaut compétition »); the gap to the reference (points, or blocks per set); the sample (size and « normal », « faible » or « insuffisant »); the trend (arrow and word). A workload indicator (share of the team's actions) shows only the value, the figures and the sample. The tapped indicator is outlined in cyan while the panel is open. | Product decision (2026-12-08) |
| `UI-COACH-DUEL-88` | The detail panel is the place where the raw figures appear in full; the tiles and rows keep their compact form. | Product decision |
| `UI-COACH-DUEL-89` | The panel states the source of the reference. In this version only « Défaut compétition » (the DOM-THRESHOLDS preset) occurs. | DOM-THRESHOLDS-12 |
| `UI-COACH-DUEL-91` | The panel title reads « INDICATOR · period » (refined by `-87b`: A and B are the table columns, named « A · NAME » and « B · NAME »). | Product decision |
| `UI-COACH-DUEL-92` | Retired in 3.0: the comparison table of the tapped indicator is the panel itself (`-87b`), not a separate table. | Product decision (2026-12-08) |
| `UI-COACH-DUEL-87c` | The panel closes with ✕, a tap on the dimmed page, `Escape` or the second tap on its indicator; the focus goes to ✕ on opening and returns to the tapped indicator on closing. The state (`C.duelDetail`) is kept in memory only, survives a re-render of the page and is cleared when the Duel is launched again. | WCAG 2.2 (2.1.2, 2.4.3) |

### 4.3 Retired

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-06`, `-09`, `-14` to `-86` | Retired in 2.0 (product owner, 2026-12-07): regions A to E, the frozen layout, the butterfly chart, the sparklines, « Où ils marquent », « Attaque sous pression », the windows and sample thresholds are those of UI-PLAYER-CARD 4.15 and 4.16 (`-125` to `-138`, `-153` to `-155`) and of DOM-STATS / DOM-THRESHOLDS. | Product decision of 2026-12-07 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | « Équipe » is not offered; no Duel. |
| Position with one player | The launch button stays disabled (`-102`). |
| No data for an indicator | « NA » on that side, no chevron, no gap (UI-PLAYER-CARD-133, `-08`). |
| Two selected players of different positions | The launch is refused; « Analyser » offers the Analysis instead (UI-COACH-ROSTER-15). |
| No Duel in progress when the page is rendered | The page goes back to « Équipe ». |

## 6. Data

Launch payload (« Équipe » → Duel), produced by `launch()` of `js/coach-roster.js`:

```json
{
  "screen": "DUEL",
  "position": "OPP",
  "left":  { "playerId": "p9",  "slot": "LEFT"  },
  "right": { "playerId": "p14", "slot": "RIGHT" },
  "period": "CURRENT_SET"
}
```

`period` is `CURRENT_SET`, `MATCH` or `RECENT`. The values are `VolleyPlayer.stats(source, number, scope)` for each
player (UI-PLAYER-CARD 4.14). The state `C.duel`, `C.duelDetail`, `C.duelTab` and `C.duelK3` is in memory only.

## 7. Interface

The page: a title line with « ← Retour à l’équipe » and the period buttons (`.duel-tools`); the pair with the two
identity cards and « VS » with the picker of B (`.duel-pair`); K1 as tiles (`.duel-tile`, `data-duel-detail`), K2 and
K3 as rows (`.duel-row`, `data-duel-detail`), then the tabs « Où ils marquent » and « Attaque sous pression »
(`data-duel-tab`). The detail panel is `.duel-detail` (`role="dialog"`, `aria-modal="true"`) over `.duel-scrim`, with
`.duel-detail-x` (✕). Detail panel of an indicator (A left, B right):

```text
ATTAQUE · SET 3                              ✕
                    A · MOREAU     B · DURAND
Valeur              +34 %          +21 %
Chiffres            ✓ 12 · O 15 …  ✓ 7 · O 15 …
Kill % / faute %    41 % / 7 %     29 % / 8 %
Repère staff        vert ≥ 30 · rouge < 15 · Défaut compétition
Écart au repère     +4 pts         −9 pts
Échantillon         29 · normal    24 · normal
Tendance            ↗ En hausse    → Stable
```

The validated visual reference of the first drafts is `docs/img/coach/UI-COACH-DUEL.png`.

## 8. Accessibility and language

The panel is a dialog that takes the focus on ✕ and returns it to the tile that opened it; the tiles and rows are
buttons with an accessible name; the chevrons and gaps keep their written value (UI-PLAYER-CARD-138); colour is never
the only signal (the letters A and B tell the players apart). Texts: `coach.duel.*` keys in French and English
(`coach.duel.detail.*` for the panel).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-DUEL-01`, `-05` | `tests/coach/test_duel_page.py::test_the_duel_gives_no_verdict_and_back_returns_to_the_roster` |
| `UI-COACH-DUEL-02`, `-04`, `-159` | `tests/coach/test_duel_page.py::test_the_launch_payload_has_two_players_of_one_position_and_nothing_is_stored` |
| `UI-COACH-DUEL-03`, `-12` | `tests/coach/test_duel_page.py::test_two_identity_cards_the_period_and_the_picker_of_b` |
| `UI-COACH-DUEL-07`, `-10` | `tests/coach/test_duel_page.py::test_k1_tiles_show_the_two_halves_the_difference_and_follow_the_model` |
| `UI-COACH-DUEL-08` | `tests/unit/duel-model.test.js` « a side without data shows neither chevron nor gap, never a zero (-133) » |
| `UI-COACH-DUEL-98`, `-101` | `tests/coach/test_duel_page.py::test_k2_rows_k3_folded_and_the_attack_panels_of_both_players`; `tests/unit/player-model.test.js` « the indicators of a position come in one list, the main one first; the Duel keeps the default tiers (-106) » |
| `UI-COACH-DUEL-102` | `tests/coach/test_roster_page.py::test_action_bar_messages_clear_notices_and_launch` |
| `UI-COACH-DUEL-11` | `tests/coach/test_duel_page.py::test_one_player_alone_launches_with_the_default_mate` |
| `UI-COACH-DUEL-13` | `tests/coach/test_duel_page.py::test_identity_cards_read_the_presence_of_each_player` |
| `UI-COACH-DUEL-90b` | `tests/coach/test_duel_page.py::test_the_attack_detail_adds_the_position_fields_after_reception_and_transition` |
| `UI-COACH-DUEL-100` | `tests/unit/player-model.test.js` « setter distribution counts the sets followed by an attack, by hitter and by role, and never invents one (-100) »; `tests/coach/test_duel_page.py::test_a_setter_duel_replaces_the_attack_tab_by_the_distribution` |
| `UI-COACH-DUEL-93`, `-95`, `-96` | `tests/coach/test_duel_page.py::test_a_live_update_computes_the_open_page_again_and_keeps_its_state` |
| `UI-COACH-DUEL-87`, `-87b`, `-87c`, `-88`, `-89`, `-91` | `tests/coach/test_duel_page.py::test_the_detail_panel_opens_on_a_tap_and_closes_four_ways`, `::test_a_workload_indicator_shows_only_its_figures_and_the_sample` |
| `UI-COACH-DUEL-92` | Retired (merged into `-87b`) |
| Layout on iPad portrait | `tests/coach/test_duel_page.py::test_the_duel_fits_an_ipad_in_portrait_without_horizontal_scroll` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 3.0 | 2026-12-08 | Promoted to `docs/specs/` as built (builds 294 to 313): entry from « Équipe », pair and picker of B, payload, detail panel (a sheet from the bottom). The requirements not built (default pair with a bench player, « Sur le terrain » / « Sur le banc », position fields of the panel, live behaviour, setter distribution, usability trial) are in `TO_DO/UI-COACH-DUEL-NEXT.md`. History of the drafts 1.0 to 2.1: `TO_DO/UI-COACH-DUEL-NEXT.md`. |
| 3.1 | 2026-12-08 | `-11` (one selected player launches with a default mate) and `-13` (presence on the identity cards) built and tested. |
| 3.2 | 2026-12-08 | `-90b`: « Après réception » and « Transition » rows in the attack detail panel; the rest of `-90` stays in `TO_DO`. |
| 3.3 | 2026-12-08 | `-100` built: « Où ils distribuent » for two setters (model member `VolleyPlayer.distribution`). |
| 3.4 | 2026-12-08 | Live update (`-93`, `-95`, `-96`): the open page is computed again on a live change; shared with the Analysis (decision D4). |
| 3.5 | 2026-12-10 | « NA » for a missing value (`-08`); the counts under a value wrap instead of being cut. |
