# UI-COACH-INSIGHTS-ADVANCED — Coach View: advanced live analysis (Rally DNA, position compare, insight history)

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-INSIGHTS-ADVANCED` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 1.0 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | None yet. Built today: the « Alertes » page and its engine (UI-COACH-INSIGHTS). |
| Related specs | UI-COACH-INSIGHTS (as built), UI-COACH-OPP, UI-COACH-PLAYERS, UI-REPORTS-GENERATION (draft), SYS-SUMMARY (draft) |

## 1. Purpose

Phases 3 and 4 of Live Coach Intelligence: patterns built from the sequence of actions of each rally (Rally DNA), a
live comparison of the players of one position with trends, and insights kept with the match for the reports and
the library; later, baselines across matches.

## 2. Scope

- In scope: Rally DNA patterns and their sample rules, position compare live, keeping insights with the match.
- Out of scope: the rule engine, runs, serve target, rotations and « since » windows (UI-COACH-INSIGHTS, built).

## 3. Definitions

See UI-COACH-INSIGHTS §3. Rally DNA: the structured sequence of a rally (serving team, rotation, ordered actions,
players and positions, quality / result of each action, final result, score before / after).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-INSIGHTS-ADVANCED-01` | Rally DNA: each rally is a structured sequence (serving team, rotation, ordered actions, players and positions, quality / result of each action, final result, score before / after). First patterns: reception → set destination; reception quality → attack efficiency; rotation → set destination; set destination → result; server → receiver; targeted player → reception quality; situation → rally result. Under 3 occurrences no insight; 3–5 weak, detail only; 6 or more eligible if the gap is large enough (configurable). | Sample rule (was UI-COACH-INSIGHTS-08) |
| `UI-COACH-INSIGHTS-ADVANCED-02` | Position compare live: selector ALL, OH, MB, OPP, SETTER, LIBERO (our team only) with KPIs specific to each position (OH: efficiency, kills, errors, reception, side-out contribution; MB: efficiency, kill %, blocks and touches, quick attacks; OPP: efficiency, kills, errors, break-point contribution — UI-COACH-OPP; setter: distribution by zone / position, side-out after the set, distribution under positive / negative reception; libero: positive and perfect reception, errors, digs if recorded) and a trend ↑ / → / ↓ from a recent window against the set or match, never under the minimum sample. | Our team only (was UI-COACH-INSIGHTS-09) |
| `UI-COACH-INSIGHTS-ADVANCED-03` | Insights generated during the match can be kept with it for the Coach View, Match Reports, the Match Library and post-match analysis; a report distinguishes raw events, computed KPIs, insights generated live and insights recomputed later by a newer algorithm. | UI-REPORTS-GENERATION (was UI-COACH-INSIGHTS-16) |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Fewer than 3 occurrences of a pattern | No insight. |
| Only terminal actions captured | Rally DNA patterns stay silent (sequences too short); the page says so. |

## 6. Data

Reads the match events and the insights of UI-COACH-INSIGHTS; keeping insights with the match needs a versioned,
derived record (SYS-SYNC §S11.4).

## 7. Interface

To be designed: patterns in the « Alertes » page or their own page; a position selector shared with UI-COACH-OPP.

## 8. Accessibility and language

Same rules as UI-COACH-INSIGHTS.

## 9. Acceptance and traceability

To be written when implemented.

| Requirement | Verified by |
|---|---|
| `UI-COACH-INSIGHTS-ADVANCED-01` to `-03` | Pattern fixtures at 2, 4 and 6 occurrences; position KPIs for our team only with trends above the sample; a report shows raw events, KPIs, live insights and recomputed ones separately. |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-29 | Split from UI-COACH-INSIGHTS 2.1 when its phases 1 and 2 were built: requirements -08, -09 and -16 become `UI-COACH-INSIGHTS-ADVANCED-01` to `-03`. |
