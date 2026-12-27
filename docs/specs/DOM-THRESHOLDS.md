# DOM-THRESHOLDS — Performance thresholds by position (NAIA MEN — DEFAULT)

| Field | Value |
|---|---|
| Spec ID | `DOM-THRESHOLDS` |
| Status | Current |
| Version | 1.7 |
| Applies to | Volley Horizon v1.28.0 |
| Last review | 2026-12-27 |
| Source of truth | `coach-live-config.js` (`performanceThresholds`), `js/coach-live.js` (`performance`, `receptionGrade`, `setsPlayed`, `gradeValue`, `sampleOf`) |
| Related specs | DOM-STATS (indicators), UI-COACH-LIVE (PLAYER FOCUS display), DOM-LIBERO, DOM-ROTATION (players on court) |

## 1. Purpose

Defines the colour (green, orange, red, grey) given to a player's attack, block, reception and defence indicators
for the coach, according to the skill **and the player's position**. The default preset is « NAIA MEN — DEFAULT »:
Volley Horizon coaching benchmarks for NAIA men's volleyball, not official NAIA classifications. The coach sees at once
whether a player meets the benchmark of his position.

## 2. Scope

- In scope: formulas, thresholds by position, sample-size rules, reception error override, not-applicable cases,
  grading of a capture result (✓ / O / ✕) for each skill.
- Out of scope: how the values are displayed (UI-COACH-LIVE); team indicators and other screens (DOM-STATS); the
  player card status good / watch / difficulty of Live court (UI-COACH-LIVE-04).

## 3. Definitions

- **✓ / O / ✕**: the three capture results of an action (`point` / `continue` / `error`, see DOM-STATS): positive,
  neutral (playable, continued), negative.
- **Position**: S (setter), OH (outside hitter), MB (middle blocker), OPP (opposite), L (libero), from the roster.
- **Sets played**: sets in which the player was on court in at least one rally (line-up of the rally with the libero
  applied, DOM-LIBERO) or recorded an action.
- **Rule** `[green from, orange from]`: green when the value is at least the first number, orange when at least the
  second, red below.

## 4. Requirements

### 4.1 Formulas

| ID | Requirement | Rule / source |
|---|---|---|
| `DOM-THRESHOLDS-01` | Attack efficiency = (✓ − ✕) / (✓ + O + ✕) × 100, on the attacks of the player in the current set. | NAIA attack percentage |
| `DOM-THRESHOLDS-02` | Blocks per set = block points of the player / sets he played, over the period of the screen (set, match or last 10 rallies). The capture does not tell solo from assist blocks: each block point counts 1. | NAIA blocks per set |
| `DOM-THRESHOLDS-03` | Reception has **three levels**, the one rule of every reception figure: 0 = point lost (direct fault), 1 = poor reception, ball still in play, 2 = good. A recorded quality wins over the result (perfect or positive = 2, anything lower in play = 1; a 0 without any result stays a 0); else ✓ = 2, O = 1, ✕ = 0. Good reception % = receptions of level 2 / receptions × 100; reception error % = level 0 / receptions. The capture records the three levels (UI-CAPTURE-23). | Product owner, 2026-12-10 |
| `DOM-THRESHOLDS-04` | Defence % = balls kept in play / (all defences) × 100: only a fault (✕) is lost, a point (✓) and a « continuez » (O) both count (the capture records no point on a defence). The limits of `-06` were set for the former « controlled » definition and still apply until the product owner revises them. | Product owner, 2026-12-11 |

### 4.2 Thresholds by position (green from / orange from)

| ID | Requirement | Rule / source |
|---|---|---|
| `DOM-THRESHOLDS-05` | Attack efficiency: MB 35 / 25, OPP 30 / 20, OH 27.5 / 17.5, S 25 / 15; L not applicable. | NAIA MEN — DEFAULT |
| `DOM-THRESHOLDS-06` | Blocks per set: MB 0.90 / 0.60, OPP 0.65 / 0.40, OH 0.45 / 0.25, S 0.40 / 0.20; L not applicable. | NAIA MEN — DEFAULT |
| `DOM-THRESHOLDS-07` | Good reception: L 55 / 40, OH 50 / 35, OPP 45 / 30, S 45 / 30; MB not applicable unless he records receptions, then 45 / 30. | NAIA MEN — DEFAULT |
| `DOM-THRESHOLDS-08` | Controlled defence: L 60 / 45, OH 50 / 35, S 50 / 35, OPP 45 / 30, MB 40 / 25. | NAIA MEN — DEFAULT |
| `DOM-THRESHOLDS-09` | Reception error override: above 10 % errors the reception colour goes one step down (green → orange, orange → red); above 5 % and up to 10 % the colour is kept with a warning. | NAIA MEN — DEFAULT |
| `DOM-THRESHOLDS-14` | Serve: (aces + good serves) / judged serves × 100 (DOM-STATS-05); S, OH, MB, OPP 40 / 25; L not applicable. Sample rule of `-10`. | Product owner, 2026-12-11 |

### 4.3 Sample and applicability

| ID | Requirement | Rule / source |
|---|---|---|
| `DOM-THRESHOLDS-10` | Attack, reception, defence, serve: 0–4 actions grey (« données insuffisantes »), 5–9 coloured with « échantillon faible », 10 or more standard. Block: 0–1 set grey, 2 sets coloured with « échantillon faible », 3 or more standard. | Live sample rule |
| `DOM-THRESHOLDS-11` | A skill not evaluated for the position shows « N/A » in grey, never red; raw counts stay visible. The absence of a positive action never counts as a negative one. | Coaching rule |
| `DOM-THRESHOLDS-12` | Thresholds are configurable in `coach-live-config.js` `performanceThresholds` (preset name, sample limits, one rule per skill and position); a rule is `[green from, orange from]` or `null` for not applicable. | Configurable preset |
| `DOM-THRESHOLDS-13` | The secondary block efficiency (✓ − ✕) / total, shown as the curve of the block panel, is green from 20 %, orange from 10 %, red below, grey below 5 block actions. | Volley Horizon coaching benchmark |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No action for the skill | Value « NA », grey, no colour. |
| Position unknown | Treated as not applicable (« N/A »). |
| Middle blocker who receives | Evaluated with the 45 / 30 reception rule (`-07`). |
| Player changing position during the match | The roster position is used for the whole match; event-level position is not recorded. |
| Shared (assist) block | Counted 1 for each player recorded (`-02`). |

## 6. Data

Reads the match events (`player`, `action`, `result`, optional `grade` / `quality`), the rallies (line-up, serving
team) and the roster positions (SYS-JSON); writes nothing.

## 7. Interface

`VolleyCoachParts.performance(skill, player, events)` returns `{skill, role, rule, applicable, counts: {ok, o, x, n},
value, tone: good | watch | difficulty | neutral, sample: insufficient | low | standard, warning}`, plus `blocks` and
`sets` for the block and `errorPct` for the reception.

## 8. Accessibility and language

Colours are always doubled by text (value, « N/A », sample label, warning) and a tooltip giving the preset, the
position and the green / red limits. Texts: `coach.live.perf*`, `coach.live.counts`, `coach.live.blockSub`,
`coach.live.blockEff`, `coach.live.recExtra`, `coach.live.sample*`, `coach.live.errorWarning`.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `DOM-THRESHOLDS-01` to `-13` | `tests/coach/test_live_court.py::test_naia_men_thresholds_by_position` (worked examples: OH attack 20 % orange, libero reception 56 % green with warning, setter defence 54.5 % green, MB 1.00 blocks per set green with low sample) |
| `DOM-THRESHOLDS-14` | `tests/coach/test_player_sheet.py::test_distribution_reception_and_service_are_graphs_of_the_player_model` (graph); limits: manual, `coach-live-config.js` |
| `DOM-THRESHOLDS-10`, `-11`, `-13` (display) | `tests/coach/test_live_court.py::test_player_focus_panels_show_value_colour_counts_curve_and_trend`, `tests/coach/test_coach_consistency.py::test_player_focus_colours_values_by_status_not_by_skill` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-01 | First version: preset « NAIA MEN — DEFAULT » (change request REQ6, `docs/archive/change-requests/VolleyLive_Change_Requests_REQ3-REQ6.md`), from the coach's documents on NAIA men's thresholds (position-specific, reception, block). |
| 1.1 | 2026-12-10 | Serve rule (`-14`); blocks per set follow the period (`-02`). |
| 1.2 | 2026-12-10 | Serve limits accepted by the product owner (`-14`). |
| 1.3 | 2026-12-10 | A reception error is a direct fault only (`-03`, product owner): the override of `-09` no longer counts the bad receptions kept in play. |
| 1.4 | 2026-12-10 | Reception on three levels, one indicator « bonnes réceptions » (`-03`, `-07`). |
| 1.5 | 2026-12-11 | Serve limits 40 / 25 on (aces + good) / serves, replacing 5 / −10 on aces minus errors (`-14`); the capture records the reception levels (`-03`). |
| 1.6 | 2026-12-11 | Defence counts the balls kept in play (`-04`); limits to revise. |
| 1.7 | 2026-12-27 | Lot C review (audit 2026-12-27): coach-live-config.js only gained the MVP limits, specified in UI-COACH-MVP; the spec comments of coach-live.js. No requirement changes. |
