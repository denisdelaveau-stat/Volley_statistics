# UI-COACH-INSIGHTS — Coach View: Live Coach Intelligence (live insights and alerts)

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-INSIGHTS` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 2.1 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | None yet. Building blocks as built: `js/coach-set-summary-model.js` (KPIs, runs, targeted receiver, rotations, lead rules), `js/coach-core.js` (rally model). |
| Related specs | UI-COACH-CONFIG (which modules are shown, built), UI-COACH-PROFILES (profiles, draft), UI-COACH-SET-SUMMARY (end-of-set and timeout cards), UI-COACH, UI-COACH-ROTATIONS, UI-COACH-PLAYERS, UI-COACH-HOME (attention states, built), DOM-STATS, SYS-SYNC §S11.4 |

## 1. Purpose

Turn VolleyLive from a capture and statistics tool into a live match-analysis assistant: not only show statistics,
but detect automatically what deserves the coach's attention now. Value chain: capture → match events → live KPIs →
context → trend detection → coach insight. During the match it answers: what is happening, what just changed, where
the problem or the opportunity is, and which facts explain it. It never decides for the coach.

## 2. Scope

- In scope: the Live Coach Assistant (insight model and lifecycle), momentum detector (runs, break-point
  opportunity), serve target detection, rotation intelligence, Rally DNA patterns, position compare live, « since
  timeout » and « since substitution » windows, intelligent alerts (rules, cooldown, hysteresis), real-time and
  correction behaviour, configuration, keeping insights with the match.
- Out of scope (MVP): automatic substitution advice, prescriptive tactical instructions, winner prediction, an
  artificial global performance score, statistics from events the log does not hold, fictitious data, an « Advanced
  Statistics » page. Which modules the coach sees and in which order: UI-COACH-CONFIG.

## 3. Definitions

- Insight: a short, explainable, contextual observation produced from the events (`-01`).
- Severity: `CRITICAL` (strong degradation with an immediate impact, red), `WATCH` (emerging trend, yellow),
  `OPPORTUNITY` (opponent weakness or favourable trend, green), in the Coach View semantic colours.
- Window: the rallies an indicator is computed on: match, current set, current rotation, last N rallies, last N
  passes in a rotation, since timeout, since substitution.
- Rotation P1–P6: the setter's rotation at the start of the rally, as everywhere in the Coach View.
- Common product decisions (shared with UI-COACH-CONFIG): the event log is the only source of truth; KPIs and
  insights are derived, never stored as a second truth; no fictitious figure is shown as real; computable values
  without event show 0, non-computable values NA in grey; correlations are never stated as certain causes; player and
  position comparisons are limited to our team; touch targets ≥ 44 × 44 px.

## 4. Requirements

### 4.1 Insights

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-INSIGHTS-01` | An insight carries `id`, `timestamp`, `severity`, `category`, `team`, `playerIds[]`, `rotation`, `title`, `summary`, `evidence[]`, `comparisonWindow`, `confidence` and the mandatory `sourceEventIds[]`, so every insight traces back to the actions that produced it. | Traceability |
| `UI-COACH-INSIGHTS-02` | Lifecycle `NEW → ACTIVE → ACKNOWLEDGED → RESOLVED → ARCHIVED`; a resolved insight leaves the priority slots but stays in the match timeline. | Product |
| `UI-COACH-INSIGHTS-03` | At most 3 active insights visible at once, recent changes first, each understood in under 3 seconds, detail on selection; an insight never forces a navigation change. | Synthesis before detail |
| `UI-COACH-INSIGHTS-04` | Wording states facts and correlations (« associé à », « observé avec », « sur cette séquence »), never a certain cause; « since » windows say what happened after a decision, never that it caused the result. Example: « ROTATION P4 — À SURVEILLER · Side-out 42 % sur les 6 derniers passages · Réception positive 38 % · #7 a reçu 5 des 7 derniers services adverses ». | No abusive interpretation |

### 4.2 Detectors

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-INSIGHTS-05` | Negative run: 3 points lost in a row → WATCH, 4 or more → CRITICAL (configurable); the engine looks for common factors of the run (reception quality, rotation, opposing server, targeted player, set destination, attack efficiency, direct errors). A positive run is raised only with an exploitable feature. Break-point opportunity: a recurring weakness of A in the rotation or the recent window. | Momentum |
| `UI-COACH-INSIGHTS-06` | Serve target: per receiver, serves received, share, positive and perfect reception, errors, recent trend; WATCH when a player receives at least 5 of the last 10 serves of A and at least 50 % of the observed serves, only above the minimum sample. Example: « SERVICE CIBLÉ · #12 reçoit 7 des 10 derniers services · réception positive #12 : 31 % · équipe : 54 % ». | Same definition as UI-COACH-SET-SUMMARY « Qui est ciblé » |
| `UI-COACH-INSIGHTS-07` | Rotation intelligence: for P1–P6, side-out, break point, positive and perfect reception, attack efficiency, points won / lost, direct errors, set distribution and sample size; compared with the other rotations of the match, with the current set and with the match so far; explanations are chains of observed correlations (« P5 faible → réception positive en baisse → plus de passes hors système → attaques concentrées vers OH4 → efficacité plus faible »). | UI-COACH-ROTATIONS |
| `UI-COACH-INSIGHTS-08` | Rally DNA: each rally is a structured sequence (serving team, rotation, ordered actions, players and positions, quality / result of each action, final result, score before / after). First patterns: reception → set destination; reception quality → attack efficiency; rotation → set destination; set destination → result; server → receiver; targeted player → reception quality; situation → rally result. Under 3 occurrences no insight; 3–5 weak, detail only; 6 or more eligible if the gap is large enough (configurable). | Sample rule |
| `UI-COACH-INSIGHTS-09` | Position compare live: selector ALL, OH, MB, OPP, SETTER, LIBERO (our team only) with KPIs specific to each position (OH: efficiency, kills, errors, reception, side-out contribution; MB: efficiency, kill %, blocks and touches, quick attacks; OPP: efficiency, kills, errors, break-point contribution — UI-COACH-OPP; setter: distribution by zone / position, side-out after the set, distribution under positive / negative reception; libero: positive and perfect reception, errors, digs if recorded) and a trend ↑ / → / ↓ from a recent window against the set or match, never under the minimum sample. | Our team only |
| `UI-COACH-INSIGHTS-10` | Since timeout: each timeout (UI-COACH-SET-SUMMARY-26) opens a `SINCE_TIMEOUT` window with score since, points won / lost, side-out, break point, attack efficiency, positive reception and current run. Since substitution: `SINCE_SUBSTITUTION(playerOut, playerIn)`, kept with that substitution even after later changes. | Tactical events |

### 4.3 Alerts, real time and correction

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-INSIGHTS-11` | Each alert rule has `ruleId`, `metric`, `scope`, `minimumSample`, `threshold`, `comparisonType`, `severity`, `cooldown`, `enabled`; levels CRITICAL, WATCH, OPPORTUNITY; no alert under its minimum sample. | Rules |
| `UI-COACH-INSIGHTS-12` | Anti-spam: a rule is re-evaluated after a cooldown (3 rallies by default) unless the level gets worse; exit thresholds differ from entry thresholds (hysteresis: enter WATCH below 40 % side-out, leave at 47 % or more with enough sample). | No oscillation |
| `UI-COACH-INSIGHTS-13` | After a confirmed action: add to the log, update the score, recompute the affected KPIs incrementally, update the windows, re-evaluate the affected rules, update the Coach View; local processing under 250 ms on the iPad; the capture workflow is never changed. | Real time |
| `UI-COACH-INSIGHTS-14` | When a past action is corrected or removed: score recomputed, dependent KPIs and patterns invalidated and recomputed, insights that became false removed or resolved, windows kept chronologically consistent; no insight stays visible if it rests on cancelled events. | Correction |
| `UI-COACH-INSIGHTS-15` | Analytical thresholds live in one configuration, never in the interface (`maxVisibleInsights` 3, `negativeRunWatch` 3, `negativeRunCritical` 4, `serveTargetWindow` 10, `serveTargetMinimum` 5, `serveTargetRatio` 0.50, `alertCooldownRallies` 3, `patternMinimumSamples` 6), development values to validate on real matches; shared with `VolleySetSummary.CONFIG` where the same notion exists. | Configurable |
| `UI-COACH-INSIGHTS-16` | Insights generated during the match can be kept with it for the Coach View, Match Reports, the Match Library and post-match analysis; a report distinguishes raw events, computed KPIs, insights generated live and insights recomputed later by a newer algorithm. | UI-REPORTS-GENERATION |
| `UI-COACH-INSIGHTS-17` | Every insight can be derived from the official match document; NA when a metric cannot be computed; no demonstration data mixed with real data. | No invented value |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Under the minimum sample | No insight, no alert, no trend; values shown with their sample. |
| More than 3 candidate insights | The 3 most severe and recent are active; the others wait in the timeline. |
| Corrected or undone action | Insights resting on it are removed or resolved at once (`-14`). |
| No timeout recorded | No `SINCE_TIMEOUT` window. |
| Missing data for a KPI | NA in grey; dependent rules do not fire. |

## 6. Data

Reads the match events and rally model (UI-COACH-05), timeouts (`volleyCapture.timeouts.v1`) and substitutions.
Writes nothing to the events; insights kept with the match are a derived, versioned record (`-16`, SYS-SYNC §S11.4).

## 7. Interface

```text
MATCH EVENT LOG
 ├── KPI ENGINE
 ├── WINDOW ENGINE      recent rallies · rotation · since timeout · since substitution
 ├── PATTERN ENGINE     Rally DNA · serve target · rotation intelligence
 ├── INSIGHT ENGINE
 └── COACH VIEW         insights · position compare · rotation detail · timeline
```

Which of these modules are visible, their importance and order: UI-COACH-CONFIG (an insight of a hidden module still
exists and can reach the score header, UI-COACH-PROFILES-10).

Delivery phases: 1 foundations (window engine, incremental computation, insight model, rule engine, minimum samples,
cooldown and hysteresis, correction); 2 first insights (negative run, serve target, rotation intelligence, since
timeout, since substitution); 3 advanced analysis (Rally DNA, patterns, position compare with trends, opportunities);
4 multi-match (player and rotation baselines, previous matches, season trends).

## 8. Accessibility and language

Severity is shown by a word and a symbol, not colour alone; insight texts in French by default (SYS-I18N); new
insights announced politely, without stealing focus.

## 9. Acceptance and traceability

To be written as unit tests (detectors, rules, correction) and Playwright tests when implemented.

| Requirement | Verified by |
|---|---|
| `UI-COACH-INSIGHTS-01`, `-17` | Every insight is derivable from the match document and lists its source events. |
| `UI-COACH-INSIGHTS-02`, `-03` | At most 3 active insights; a resolved one leaves the slots and stays in the timeline. |
| `UI-COACH-INSIGHTS-04` | Wording review: no causal statement; « since » windows describe, never attribute. |
| `UI-COACH-INSIGHTS-05` to `-09` | Detector fixtures: runs of 3 and 4, serve target 5 of 10 and 50 %, rotation chains, patterns at 2, 4 and 6 occurrences, position KPIs for our team only. |
| `UI-COACH-INSIGHTS-10` | A timeout and a substitution each create their window. |
| `UI-COACH-INSIGHTS-11`, `-12`, `-15` | No alert under sample; cooldown and hysteresis on a fixture; thresholds read from the configuration. |
| `UI-COACH-INSIGHTS-13`, `-14` | Processing under 250 ms on iPad; a corrected action removes the insights resting on it; capture unchanged. |
| `UI-COACH-INSIGHTS-16` | Report shows the four kinds of data separately. |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | — | `VolleyLive_Live_Coach_Intelligence_Spec.md` (French), archived. |
| 2.0 | — | Part I and Part III of `TO_DO/VolleyLive_Specification_Unifiee_Coach_Intelligence_Coach_View_v2.0.md` (French), with the Coach View Configurator. |
| 2.1 | 2026-11-29 | Split from the unified spec (the configurator became UI-COACH-CONFIG), translated to English and rewritten on the spec template; global acceptance criteria 1–12 become requirements `-01` to `-17`. Aligned with the app: rotations P1–P6, Coach View colours (yellow for WATCH), the targeted receiver and timeouts of UI-COACH-SET-SUMMARY, iPad target. |

Guiding principle: success is not the number of statistics added, but showing the right information at the right
time, with the facts that let the coach understand it. « VolleyLive — Understand the match while it's happening. »
