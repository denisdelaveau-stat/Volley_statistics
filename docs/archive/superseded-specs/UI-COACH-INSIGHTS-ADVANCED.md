# UI-COACH-INSIGHTS-ADVANCED — Coach View: advanced live analysis « Analyse » (Rally DNA, position compare, insight history)

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-INSIGHTS-ADVANCED` |
| Status | Superseded |
| Version | 1.1 |
| Applies to | VolleyLive v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | `js/coach-analysis-model.js` (`window.VolleyCoachAnalysis`: Rally DNA patterns, sample rule, position compare, trends), `js/coach-analysis.js` (« Analyse » page, home card, insights kept with the match), `css/coach-analysis.css`, `js/coach-insights.js` / `js/coach-insights-model.js` (`ALGORITHM`) |
| Related specs | UI-COACH-INSIGHTS (alerts engine), UI-COACH-OPP (efficiency), UI-COACH-HOME, UI-COACH-CONFIG, UI-COACH-PROFILES, UI-REPORTS-GENERATION, SYS-DATA |

## 1. Purpose

Phases 3 and 4 of Live Coach Intelligence, in a view of their own « Analyse »: patterns built from what each rally
records (Rally DNA), a live comparison of our players by position with trends, and the insights of the live match kept
with it, so later reports can tell the alerts seen live from those recomputed by a newer algorithm.

## 2. Scope

- In scope: Rally DNA patterns that today's capture can feed and their sample rule; patterns the capture cannot feed,
  listed as « Données non saisies »; position compare of our team; insights of the live match kept on the device and
  their history set by set.
- Out of scope: the alerts engine, runs, serve target, rotations and « since » windows (UI-COACH-INSIGHTS); the setter,
  the set destination and the opponent server, which the capture does not record; reports that read the kept
  insights (UI-REPORTS-GENERATION); baselines across matches.

## 3. Definitions

- Rally DNA: what a rally records — serving team, rotation (setter zone), its actions (most often only the last one),
  the player and cause of the point, the reception and its quality when recorded, score before / after.
- Pattern: a rate measured on the rallies of one situation (k out of n occurrences) read against the same rate over
  the period (reference); the gap is in percentage points.
- Period: « Set » (current set) or « Match » (default).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-INSIGHTS-ADVANCED-01` | Rally DNA patterns fed by today's capture: end of set (a team at 20 or more in a set to 25, 10 or more to 15) → rally result, in reception and on our serve; reception quality (positive, neutral) → side-out and → efficiency of the first attack; our server → break points; receiver → positive receptions; rotation → share of our direct errors among the points lost. Each against the same rate over the period. Sample rule: under 3 occurrences no pattern; 3–5 « Échantillon faible », detail only; from 6 a pattern stands out (« Motifs marquants ») when the gap reaches 20 points, otherwise « Sans écart marqué ». Thresholds in `VolleyCoachAnalysis.CONFIG`. | Sample rule (was UI-COACH-INSIGHTS-08) |
| `UI-COACH-INSIGHTS-ADVANCED-02` | Patterns that need data not recorded (reception → set destination, rotation → set destination, set destination → result, opponent server → receiver) are listed under « Données non saisies », never guessed. When most rallies hold only their last action, the page says so; without any reception recorded, it says that reception patterns stay empty. | No guess |
| `UI-COACH-INSIGHTS-ADVANCED-03` | Position compare, our team only: « TOUS », OH, MB, OPP, SETTER, LIBERO. Columns by position — TOUS: position, attempts, efficiency, side-out points, break points, errors, trend; OH: attempts, efficiency, kills, errors, receptions and % positive, side-out points, trend; MB: attempts, efficiency, kill %, blocks, trend; OPP: attempts, efficiency, kills, errors, break points, trend; SETTER: points, errors, aces / serve errors, blocks; LIBERO: receptions, % positive, reception errors, digs, trend. Efficiency (kills − errors − blocked) / attempts as in UI-COACH-OPP. What is not recorded is said (quick attacks and block touches, setter distribution). | Our team only (was UI-COACH-INSIGHTS-09) |
| `UI-COACH-INSIGHTS-ADVANCED-04` | Trend ↑ / → / ↓ of the main KPI (attack efficiency; positive receptions for the libero; none for the setter): the player's latest 10 attempts against the period, only with at least 5 of them and more than the window; ↑ / ↓ from 10 points of difference; otherwise « — » and « petit échantillon » under 5. | Never under the minimum sample |
| `UI-COACH-INSIGHTS-ADVANCED-05` | The insights of the live match are kept on the device with it, per set (`volleyLive.coachInsightsLog.v1`): algorithm version (`VolleyCoachInsights.ALGORITHM`), date, rallies, insights (rule, subject, severity, status, title, rallies of creation and resolution, score). Written only for the live match (never a replay), only when something changed; the 20 latest matches are kept. | Derived record (was UI-COACH-INSIGHTS-16) |
| `UI-COACH-INSIGHTS-ADVANCED-06` | « Historique », set by set: « Générées en direct · algorithme vN · n échanges » when kept, else « Pas enregistrées pendant le match »; « Recalculées maintenant · algorithme vN » whenever nothing was kept, the algorithm changed or the result differs, otherwise « Le calcul actuel donne les mêmes alertes. ». The raw events remain the reference. | Live vs recomputed |
| `UI-COACH-INSIGHTS-ADVANCED-07` | The view « Analyse » has tabs « Rally DNA », « Postes », « Historique » and the period « Set » / « Match » (not for the history); it is in the configurator catalogue (`analysis`, primary for « Rally DNA » and « Patterns d'attaque », primary with « Joueurs » for comparing a position, complementary for a player's trend), has a home card after « Alertes » (first pattern that stands out, « n motif(s) marquant(s) », attention when it is unfavourable) and is in the system profiles « Comparaison de postes » and « Analyse d'après-match ». | Integration |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | Empty state of the Coach View with its actions. |
| Fewer than 3 occurrences of a pattern | Not shown. |
| Only terminal actions captured | Note « La saisie n'enregistre que la dernière action… »; patterns limited to what it holds. |
| No player at a position | « Aucun joueur à ce poste dans l'effectif. » |
| Storage full | Nothing kept; the history recomputes from the events. |

## 6. Data

Reads the match events, the rally model (UI-COACH-SET-SUMMARY, UI-COACH-INSIGHTS) and the roster. Writes
`volleyLive.coachInsightsLog.v1` (local): `{ schemaVersion: 1, matches: { [matchId]: { matchId, name, updatedAt,
sets: { [n]: { algorithm, computedAt, rallies, insights: [...] } } } } }`, a derived record (SYS-SYNC §S11.4), never
inside the match.

## 7. Interface

`C.view = 'analysis'`; tabs `[data-analysis-tab="dna|positions|history"]`, period `[data-analysis-period="set|match"]`,
positions `[data-analysis-pos]`; patterns `.an-pattern`, details `.an-details` (`.an-level.weak|detail`), unavailable
`.an-unavailable`, table `.an-table`, trend `.an-trend.up|flat|down|none`, history `.an-set`; home card
`[data-home-open="analysis"]`. Model: `VolleyCoachAnalysis.dna`, `positions`.

## 8. Accessibility and language

Tabs with `role="tab"` and `aria-selected`, filters with `aria-pressed`; trends carry a word (`aria-label`) besides the
arrow and colour; table headers with `scope`; buttons 44 px high. Texts: `coachAnalysis.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-INSIGHTS-ADVANCED-01` | `tests/unit/coach-analysis.test.js` « sample rule: no pattern under 3 occurrences, weak from 3 to 5, a pattern from 6 when the gap is large », « reception patterns: side-out and first attack after a positive or neutral reception; receiver quality », « situation and rotation: end of set and the share of our direct errors among points lost »; `tests/coach/test_coach_analysis.py::test_rally_dna_positions_and_home_card` |
| `UI-COACH-INSIGHTS-ADVANCED-02` | `tests/unit/coach-analysis.test.js` « terminal-only capture is reported »; `tests/coach/test_coach_analysis.py::test_rally_dna_positions_and_home_card` |
| `UI-COACH-INSIGHTS-ADVANCED-03`, `-04` | `tests/unit/coach-analysis.test.js` « position compare: our players of the position, KPIs and a trend never under the sample »; `tests/coach/test_coach_analysis.py::test_rally_dna_positions_and_home_card` |
| `UI-COACH-INSIGHTS-ADVANCED-05`, `-06` | `tests/coach/test_coach_analysis.py::test_insights_kept_with_the_live_match_and_history` |
| `UI-COACH-INSIGHTS-ADVANCED-07` | `tests/coach/test_coach_analysis.py::test_rally_dna_positions_and_home_card`; `tests/coach/test_coach_home.py::test_home_opens_first_with_one_card_per_page_and_attention_states` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-29 | Split from UI-COACH-INSIGHTS 2.1 when its phases 1 and 2 were built: requirements -08, -09 and -16 become `UI-COACH-INSIGHTS-ADVANCED-01` to `-03`. |
| 1.1 | 2026-11-29 | Implemented; moved to `docs/specs/` as Current, in a view of its own « Analyse ». Decisions: only patterns today's capture can feed, the others listed as data not recorded (`-02`); setter KPIs limited to what is recorded; trends (`-04`); insights kept on the device per set with the algorithm version, history live vs recomputed (`-05`, `-06`); integration (`-07`). |
| — | 2026-11-30 | Superseded: removed from the app by Change requests REQ1 and REQ2 (`docs/archive/change-requests/VolleyLive_Change_Requests.md`); moved to `docs/archive/superseded-specs/`. |
