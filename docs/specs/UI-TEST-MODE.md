# UI-TEST-MODE — TEST mode: the demonstration match played step by step

| Field | Value |
|---|---|
| Spec ID | `UI-TEST-MODE` |
| Status | Current |
| Version | 1.3 |
| Applies to | Volley Foresight v1.28.0 and later (branch `test_mode`) |
| Last review | 2026-12-10 |
| Source of truth | `js/shared-testmode.js` (`window.VolleyTestMode`, the bar, the position), `css/test-mode.css`; the blocks marked « TEST MODE (removable) » of `js/coach-core.js`, `coach.js`, `spectator.js`, `index.html`, `spectator.html`, `sw.js` and the dictionaries `js/i18n/*.js` |
| Related specs | [UI-HOME](UI-HOME.md) (roles), [UI-COACH](UI-COACH.md), [UI-COACH-INSIGHTS](UI-COACH-INSIGHTS.md) (alerts), [UI-COACH-SET-SUMMARY](UI-COACH-SET-SUMMARY.md) (timeouts), [UI-SPECTATOR](UI-SPECTATOR.md), [SYS-QA](SYS-QA.md) (the reference match, `SYS-QA-13`) |

## 1. Purpose

To watch the application work without a real match: in the role TEST the demonstration match is played one rally at a time
from a bar available on every screen, and the Coach View (indicators, alerts, timeouts) and the Spectator view (every
tab) evolve as they would during a live match.

## 2. Scope

- In scope: the role TEST, the bar (play, pause, next and previous rally, speed, position), the match played so far as
  the source of the Coach View and of the Spectator view, the timeout notification, the removal of the mode.
- Out of scope: any other match (only the demonstration match is played); recording or exporting a session; the capture
  screen (the TEST mode never writes a match).

## 3. Definitions

- **Step**: one rally. A timeout or a substitution taken between two rallies is shown with the rally that precedes it.
- **Position**: the number of rallies played, from 0 (before the match) to the number of rallies of the match (127).
- **Match played so far**: the reference document cut at the position, a valid unified v2.1 document (SYS-JSON).

## 4. Requirements

| ID | Requirement | Source |
|---|---|---|
| `UI-TEST-MODE-01` | **Optional and removable.** The mode is carried by `js/shared-testmode.js` and `css/test-mode.css`; every other file holds only small blocks marked « TEST MODE (removable) » that do nothing without the module. Deleting the files and the marked blocks removes the mode at productisation; without the role TEST nothing shows and nothing is read or written. | Product decision |
| `UI-TEST-MODE-02` | The role TEST is added to the roles of Réglages by the module (`VolleyRole.register`); it is chosen like the others (UI-HOME). The home then offers every card, as for ADMIN. | UI-HOME |
| `UI-TEST-MODE-03` | **Discreet bar.** In the role TEST every screen of the application and of the Spectator view carries the bar, folded by default into a small pill at the bottom right (play / pause, next rally, position, an arrow to open it); folded it takes no room on the page. The arrow opens the full bar: back to the start, previous rally, play / pause, next rally, speed (×1, ×2, ×4), slider, position « Set 2 · rallye 62/127 · 15-6 ». All its controls are at least 44 px. | Product decision |
| `UI-TEST-MODE-04` | The position is the source of the views: the Coach View reads the match played so far (source « Mode TEST · match de référence », label « TEST · MATCH »), the Spectator view reads it for its four tabs. Before the first rally there is no match (the empty variants). | UI-COACH, UI-SPECTATOR |
| `UI-TEST-MODE-05` | A step computes the open page again, whatever the page: indicators, rotations, team, matrix, alerts, synthesis for the Coach View; scores, timeline, graph, ranking for the Spectator view, with its effects for the new rally. The slider, the previous rally and the start only recompute (no effect). | UI-COACH-INSIGHTS, UI-SPECTATOR |
| `UI-TEST-MODE-06` | **Play** steps one rally every 1.4 s at ×1 (0.7 s at ×2, 0.35 s at ×4) until the end of the match or a pause; a manual step, the slider and the previous rally pause it. The position is stored (`volleyLive.testMode.v1`) and shared by every page and tab of the browser: a step on one page moves the others. | Product decision |
| `UI-TEST-MODE-07` | **Timeout.** When a step reaches a timeout of the match a notification « Temps-mort {équipe} · set {n} · {score} » is shown and the play pauses; Play resumes it. Each timeout is announced once, by the step that reveals it. | UI-COACH-SET-SUMMARY |
| `UI-TEST-MODE-08` | Every position is a valid unified v2.1 document: the rallies, events and lineups played, the score and the set of the last rally, the sets finished marked completed and the others in progress; the last position is the whole match. | SYS-JSON |
| `UI-TEST-MODE-09` | The mode never touches the matches of the user: it writes only its position, not the capture, the library or the archive of the Spectator view. | SYS-DATA |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| The reference file cannot be read | The bar shows « Le match de référence est introuvable. »; the views stay empty. |
| End of the match | The play stops; « Rallye suivant » is disabled; Play starts again from the beginning. |
| Role changed away from TEST | The bar is removed, the play stops and the views read their normal source again. |
| Reload | The position and the fold state are kept. |

## 6. Data

Reads `statistics/data/match_demo_v4.json` (« Atlantique V4 », an invented 3-2 match in five sets with a squad of 14, generated by `tools/build_demo_match.py`; served with the application, kept by the offline cache) and writes
the position `volleyLive.testMode.v1` `{ rally, speed, folded }`. The document played so far is computed, never stored.

## 7. Interface

`#testBar` (`.test-bar`, `.test-folded`): `[data-test-reset]`, `[data-test-back]`, `[data-test-play]`,
`[data-test-step]`, `[data-test-speed]`, `[data-test-seek]`, `[data-test-label]`, `[data-test-fold]`,
`[data-test-toast]` (`role="status"`). Events on `document`: `volleylive:testmode` `{ rally, reason, timeouts }`,
`volleylive:role`.

## 8. Accessibility and language

The bar is a region with an accessible name; every control has an `aria-label`; the toast is a polite live region;
touch targets of 44 px. Texts: `testmode.*` and `settings.role.test*` keys (French and English).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-TEST-MODE-01`, `-02` | `tests/testmode/test_test_mode.py::test_without_the_role_nothing_shows`, `::test_the_role_is_chosen_in_settings_and_the_home_offers_every_card` |
| `UI-TEST-MODE-03` | `tests/testmode/test_test_mode.py::test_the_bar_is_a_discreet_pill_that_opens_and_never_covers_the_screen` |
| `UI-TEST-MODE-04`, `-05` | `tests/testmode/test_test_mode.py::test_the_coach_view_follows_the_match_played_and_shows_the_test_source`, `::test_alerts_and_the_set_summary_evolve_with_the_match`, `::test_the_spectator_views_follow_the_bar_on_their_own_page` |
| `UI-TEST-MODE-06` | `tests/testmode/test_test_mode.py::test_a_step_plays_one_rally_and_the_position_is_kept`, `::test_the_position_is_shared_between_two_pages` |
| `UI-TEST-MODE-07` | `tests/testmode/test_test_mode.py::test_play_runs_the_rallies_and_stops_on_a_timeout_with_a_notification`; `tests/unit/testmode.test.js` « each timeout of the match is announced by exactly one step, in order, with its set and score » |
| `UI-TEST-MODE-08` | `tests/unit/testmode.test.js` « every position is a valid document, with the rallies, the events and the score played so far », « the last position is the whole match; a set is completed only when all its rallies are played » |
| `UI-TEST-MODE-09` | `tests/testmode/test_test_mode.py::test_without_the_role_nothing_shows` (no key written without the role); manual review: `js/shared-testmode.js` writes only `volleyLive.testMode.v1` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-08 | First version: the role TEST, the discreet bar, the match played one rally at a time in the Coach View and the Spectator view, the timeout notification, removable at productisation. |
| 1.1 | 2026-12-09 | TEST mode plays the demonstration match « Atlantique V3 » (`match_demo_v3.json`); the tests keep the reference match of SYS-QA-13. |
| 1.2 | 2026-12-09 | The demonstration match becomes « Atlantique V3 » (`match_demo_v3.json`): a perfect reception is recorded ✓, and the receptions of the side-outs we win are better, so that « Attaque sous pression » has both groups (good reception → first attack about 45 % net, difficult reception → about 18 %). |
| 1.3 | 2026-12-10 | Demonstration match « Atlantique V4 » (`match_demo_v4.json`): a controlled dig is recorded ✓. |
