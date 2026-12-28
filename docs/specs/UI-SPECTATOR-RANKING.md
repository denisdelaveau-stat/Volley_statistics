# UI-SPECTATOR-RANKING — Spectator View: ranking

| Field | Value |
|---|---|
| Spec ID | `UI-SPECTATOR-RANKING` |
| Status | Current |
| Version | 1.7 |
| Applies to | Volley Horizon v1.28.0 (implementation last changed in v1.26.x) |
| Last review | 2026-12-28 |
| Source of truth | `js/shared-player-model.js` (`VolleyPlayer.stats`: counts of each skill, UI-PLAYER-CARD-54), `js/shared-ranking.js` (`VolleyRanking`: categories, figures, orders, cards), `js/spectator-ranking.js` (`renderRanking`), `spectator.html` (`[data-panel="ranking"]`), `css/ranking.css` |
| Related specs | UI-COACH-RANKING (the same ranking for the coach), UI-SPECTATOR (shell, set selector), DOM-STATS-19 (ranking metrics), SYS-I18N-08 (the tab name RANKING kept in English) |

## 1. Purpose

RANKING ranks our team's players (HOME) per skill category, in three views (Highlight, Lowlight, Delta), computed only
from the loaded match document of the selected set.

## 2. Scope

- In scope: filters, data scope, categories and outcomes, rows and sorting, summary, empty states, layout.
- Out of scope: whole-match aggregation, opponent ranking, role comparison, playing time (not implemented).

## 3. Definitions

- Eligible action: a non-voided action of a HOME player of the selected set whose action maps to a category.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-RANKING-01` | The tab shows « VUE SPECTATEUR », « Classement de l’équipe » and « Classement calculé à partir des actions saisies pendant le match. », a « Catégorie » list (no « Vue » list since 2026-12-28, `-12`; the only view is Points marqués) and the « Catégorie » list (Toutes, Attaque, Bloc, Défense, Réception, Service; default Toutes); in English the same places read « SPECTATOR VIEW », « Roster Ranking », Highlight, All, Attack… (UI-SPECTATOR-RANKING-11); a change re-renders at once; the choices are not stored. | Product |
| `UI-SPECTATOR-RANKING-02` | Only the actions of the selected set count (no whole-match aggregation); changing the set re-renders the ranking. | UI-SPECTATOR-06 |
| `UI-SPECTATOR-RANKING-03` | Only HOME players are ranked: v2.1 players of our team; Capture v1 roster by jersey number. Opponent actions and actions without a known HOME player are ignored; voided events are excluded. | Product |
| `UI-SPECTATOR-RANKING-04` | Actions map to categories after upper-casing and folding accents: attack (A, ATTACK, ATTAQUE, SPIKE), block (B, BLOCK, CONTRE), defence (D, DEFENCE, DEFENSE, DIG), reception (R, RECEPTION, RECEIVE), service (SV, SERVICE, SERVE); other actions are ignored. Cards are always ordered Attack, Block, Defence, Reception, Service. | Product |
| `UI-SPECTATOR-RANKING-05` | Outcomes: point (POINT, KILL, ACE, WIN, WINNER, POSITIVE, SUCCESS), error (ERROR, FAULT, OUT, NET, NEGATIVE, FAIL), neutral (NEUTRAL, CONTINUE, CONTINUOUS, IN_PLAY, PLAY, ZERO); neutral and unclassified actions count in the total only. | DOM-STATS-19 |
| `UI-SPECTATOR-RANKING-06` | Each row shows the rank (« #1 »…, gold, silver and bronze for the first three as decoration only, none when the main value is 0 or less), the name (« Joueur n » when missing), « #number · role », the main value and its detail: the points (« p pts », « 1 pt » in the singular; no error is shown, `-12`). The Coach View keeps its three views and its detail « p pts · e err ». The unit follows the category (DOM-STATS-05, -10): on « Service » the points are the aces (« 1 ace », « n aces »), on « Reception » the good receptions (« n bonnes »), on « Defence » the balls kept in play (« n en jeu »); « pts » only on Attack and Block. Sorting follows DOM-STATS-19; ties get distinct ranks. | DOM-STATS-19 |
| `UI-SPECTATOR-RANKING-07` | The summary counts the ranked players and the eligible actions of the category (or of all five): « n joueur(s) · m action(s) ». | Product |
| `UI-SPECTATOR-RANKING-08` | A category without eligible action shows an empty card (grey « 0 », « Non disponible », « 0 action »; « NA » in English); with All and no action, five empty cards and « 0 joueur · 0 action »; the same without archive. No demonstration value is ever shown. | Product |
| `UI-SPECTATOR-RANKING-09` | The note explains the view (« Points marqués : actions gagnantes. »). | Transparency |
| `UI-SPECTATOR-RANKING-10` | Two card columns for All, one centred column (max 720 px) for one category; heading and filters stack at ≤ 780 px, filters in one column at ≤ 480 px; no horizontal overflow at 390, 768 and 1536 px. | SYS-DESIGN-05 |
| `UI-SPECTATOR-RANKING-11` | In French every word of the RANKING tab is French: « VUE SPECTATEUR », « Classement de l’équipe », the view Points marqués, the categories Attaque, Bloc, Défense, Réception, Service, « Toutes », « Non disponible » and the note; in English they are SPECTATOR VIEW, Roster Ranking, Highlight, All, Attack… and NA. The tab is named CLASSEMENT in French and RANKING in English (user request 2026-12-28); the coach ranking is unchanged. On a phone (≤ 480 px) the header is compact: no « VUE SPECTATEUR » line, a 20 px title, the « Catégorie » list alone. | User decision 2026-12-28 (variant A) |
| `UI-SPECTATOR-RANKING-12` | **Nothing that exposes a weakness** (product owner 2026-12-28, variant A). The spectator ranking has one view, « Points marqués »: no « Vue » list, no « Erreurs », no « Bilan », no error count in a row, and the order of equal points never depends on errors. The Coach View ranking is unchanged. | User decision 2026-12-28 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Invalid archive | Fatal screen (UI-SPECTATOR-03); no ranking. |
| Player name too long | One line with an ellipsis. |

## 6. Data

Reads the archive (UI-SPECTATOR); writes nothing.

## 7. Interface

`#rankingTitle`, `#rankingView`, `#rankingCategory`, `#rankingSection` (`mode-<view>`, `is-empty`),
`#rankingModeTitle`, `#rankingSummary`, `#rankingCards` (`.ranking-card`, `.empty-ranking`, `.ranking-row`),
`.ranking-note`. Colours: Highlight `#5fd8f5`, Lowlight `#ff8d9f`, Delta `#f4fbff`.

## 8. Accessibility and language

Selects at least 44 px high and labelled (« Vue », « Catégorie »); `#rankingSection` is a polite live region; the
rank is text. View and category names are French in French and English in English (UI-SPECTATOR-RANKING-11); the tab name RANKING stays (SYS-I18N-08). Texts: `spectator.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-SPECTATOR-RANKING-01` | `tests/spectator/test_ranking.py::test_archive_tabs_are_renamed_and_ranking_is_available` |
| `UI-SPECTATOR-RANKING-02` | `tests/spectator/test_set_navigation.py::test_shared_set_selector_defaults_to_live_and_controls_every_tab` |
| `UI-SPECTATOR-RANKING-03` to `-07`, `-09` | `tests/spectator/test_ranking.py::test_ranking_filters_and_values_are_derived_from_official_json` |
| `UI-SPECTATOR-RANKING-08` | `tests/spectator/test_ranking.py::test_ranking_empty_state_is_gray_zero_na_and_has_no_demo_values` |
| `UI-SPECTATOR-RANKING-10` | `tests/spectator/test_ranking.py::test_v1_20_visual_baselines_for_ranking` |
| `UI-SPECTATOR-RANKING-11` | `tests/spectator/test_ranking.py::test_archive_tabs_are_renamed_and_ranking_is_available`, `::test_ranking_in_english_keeps_the_product_terms`, `::test_ranking_empty_state_is_gray_zero_na_and_has_no_demo_values` |
| `UI-SPECTATOR-RANKING-12` | tests/spectator/test_ranking.py::test_ranking_filters_and_values_are_derived_from_official_json, ::test_archive_tabs_are_renamed_and_ranking_is_available |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; replaces `docs/archive/superseded-specs/VolleyLive_Spectator_Ranking_Specification.md` and `docs/archive/superseded-specs/ADVANCED_STATISTICS_RANKING_v1.20.0.md`. |
| 1.1 | 2026-12-05 | The figures come from the player model (`VolleyPlayer.stats`: ✓, ✕ and actions of each skill for the set or the match) and each row shows the shared chip (UI-PLAYER-CARD-54, -78); the categories and the three orders are unchanged. |
| 1.2 | 2026-12-10 | The ranking module and its styles are shared with the Coach View (UI-COACH-RANKING); no change of the screen. |
| 1.3 | 2026-12-10 | No medal for a value of 0 or less, singular « pt » and « erreur » (`-06`). |
| 1.4 | 2026-12-27 | Lot C2 review (audit 2026-12-27), against the diff of shared-ranking.js and spectator.html since 2026-12-10: -06 gives the unit of each category (aces on Service, good receptions, balls in play on Defence), built on 2026-12-11 with the serve grades and not written here; new check in test_ranking_filters_and_values_are_derived_from_official_json. |
| 1.5 | 2026-12-28 | RANKING tab in French (variant A of 2026-12-28): title, views, categories, Toutes, Non disponible, note; English keeps the product terms (RANKING-01, -08, -09, new -11). |
| 1.6 | 2026-12-28 | Tab CLASSEMENT in French; compact phone header (-11). |
| 1.7 | 2026-12-28 | Public ranking: Points marqués only; Erreurs and Bilan removed (-12) |
