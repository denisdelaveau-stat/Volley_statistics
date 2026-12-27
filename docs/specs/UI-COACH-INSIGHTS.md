# UI-COACH-INSIGHTS — Coach View: Live Coach Intelligence « Alertes »

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-INSIGHTS` |
| Status | Current |
| Version | 2.9 |
| Applies to | Volley Horizon v1.28.0 |
| Last review | 2026-12-27 |
| Source of truth | `js/coach-insights-model.js` (`window.VolleyCoachInsights`: rule engine, detectors, thresholds, « since » windows), `js/coach-insights.js` (data mapping, « Alertes » page), `css/coach-insights.css`, `js/coach-home.js` (« Alertes » card), `coach.js` (« Ouvrir la vue ») |
| Related specs | UI-COACH-HOME, UI-COACH-SET-SUMMARY (timeouts, rally model), UI-COACH-ROTATIONS, DOM-SUBS, DOM-STATS |

## 1. Purpose

Detect automatically what deserves the coach's attention now, from the real match events, and show it as short,
explainable facts: what is happening, what just changed, where, and the facts behind it. It never decides for the
coach and never states a cause.

## 2. Scope

- In scope (phases 1 and 2): insight model and lifecycle, rule engine replayed rally by rally, minimum samples,
  cooldown and hysteresis, recomputation after corrections; detectors run of A, run of ours with a feature, serve
  target, rotation side-out; « since the timeout » and « since the substitution » windows; the « Alertes » page, its
  home card.
- Out of scope: Rally DNA, position compare live, insights kept with the match (the « Analyse » page was removed by
  REQ2);
  substitution advice, tactical instructions, predictions, a global performance score.

## 3. Definitions

- Insight: a short observation produced by a rule on the current set, with a severity, a title, its facts, the rally
  it started at and the rallies and events it rests on.
- Severity: `CRITICAL` (« ‼ CRITIQUE », red), `WATCH` (« ⚠ À SURVEILLER », yellow), `OPPORTUNITY` (« ▲ OPPORTUNITÉ »,
  green).
- Replay: the engine evaluates its rules after each rally of the current set, from the first one; the result depends
  only on the events, so a corrected or undone action gives the same result as a log that never had it.
- Rotation Pn, side-out, receiver and quality: as in UI-COACH-SET-SUMMARY (setter rotation at the start of the rally,
  first reception of ours in a rally served by A).

## 4. Requirements

### 4.1 Insights and engine

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-INSIGHTS-01` | A jersey number of the roster named in a title or an evidence line (« #15 ») is a link that opens the player sheet (UI-PLAYER-CARD-75). An insight carries `id`, `rule`, `subject`, `severity`, `status`, `title` and `evidence` (translation keys with values), the view to open, `createdAt` / `updatedAt` / `resolvedAt` (rally numbers), the score when it started, and the mandatory `sourceRallies` and `sourceEventIds`, so it traces back to the actions that produced it. | Traceability |
| `UI-COACH-INSIGHTS-02` | Lifecycle `ACTIVE → RESOLVED`: an insight is created when its rule fires, updated while it holds (a worse severity upgrades it), resolved when it stops; resolved insights leave « Maintenant » and are listed in « Historique du set » (« active du rally a au b »). | Product |
| `UI-COACH-INSIGHTS-03` | At most 3 active insights shown, most severe first then most recent; the others are named under them (« n autre(s) en attente : … »). An insight never changes the view by itself. | Synthesis before detail |
| `UI-COACH-INSIGHTS-04` | Wording states facts and correlations (« observé avec »), never a cause; « since » windows say « Ce qui s'est passé depuis, pas ce que la décision a causé. ». | No abusive interpretation |

### 4.2 Detectors

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-INSIGHTS-05` | Run of the opponent: 3 points lost in a row → WATCH « AWAY : n points d'affilée », 4 or more → CRITICAL (the same insight upgraded), with the facts « n points perdus d'affilée (from → to) », « tous en Pn » when the rotation did not change, « dont n fautes directes », « #p a reçu n services pendant la série »; resolved when we score. A run of ours of 4 or more is an OPPORTUNITY only with a feature: same server of ours (« n points d'affilée au service de #p ») or same rotation. | Momentum |
| `UI-COACH-INSIGHTS-06` | Serve target: among the last 10 serves of A with a recorded receiver (at least 5), one player receives at least 5 and at least 50 % → WATCH « Service ciblé sur #p » with « #p reçoit n des d derniers services AWAY », his good receptions and the team's; resolved under 40 %. Without recorded receptions the detector is silent and the page says « Réceptions non saisies : la détection du joueur ciblé au service est inactive. ». | Same definitions as UI-COACH-SET-SUMMARY |
| `UI-COACH-INSIGHTS-07` | Rotation: with at least 5 receptions (rallies served by A) in a rotation, a side-out under 40 % → WATCH « Rotation Pn à surveiller » with « side-out x % (n/d) en Pn », « Pn : won–lost rallys dans le set » and, from 3 recorded receptions, « observé avec x % de bonnes réceptions (équipe y %) »; resolved from 47 %. | UI-COACH-ROTATIONS |
| `UI-COACH-INSIGHTS-08` | Retired in 2.2 (Rally DNA; its page « Analyse » was removed by REQ2). | Retired |
| `UI-COACH-INSIGHTS-09` | Retired in 2.2 (position compare live; removed with « Analyse », REQ2). | Retired |
| `UI-COACH-INSIGHTS-10` | « Depuis la dernière décision »: since the last timeout of the set (UI-COACH-SET-SUMMARY-26) and since the last substitution (its event index, DOM-SUBS), the score « won–lost sur n rallys », side-out and break point as fractions and the current run; « Pas encore de rally depuis » right after the decision. | Tactical events |

### 4.3 Rules, real time and correction

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-INSIGHTS-11` | No insight under its minimum sample (5 receptions for the serve target and a rotation). | Rules |
| `UI-COACH-INSIGHTS-12` | Anti-repetition: a rule resolved less than 3 rallies ago does not raise a new insight of the same or a lower severity; exit thresholds differ from entry thresholds (serve target 50 % / 40 %, rotation 40 % / 47 %). | No oscillation |
| `UI-COACH-INSIGHTS-13` | The insights are recomputed each time the page or the home screen is displayed, from the events, without changing the capture. | Real time |
| `UI-COACH-INSIGHTS-14` | A corrected or undone action changes the insights exactly as the log does: an insight resting on a removed rally disappears or comes back with the replay. | Correction |
| `UI-COACH-INSIGHTS-15` | Thresholds live in `VolleyCoachInsights.CONFIG` (max visible 3, run 3 / 4, positive run 4, serve window 10, minimum 5, ratio 0.5 / exit 0.4, rotation minimum 5, 0.40 / exit 0.47, cooldown 3), never in the page. | Configurable |
| `UI-COACH-INSIGHTS-16` | Retired in 2.2 (insight history; removed with « Analyse », REQ2). | Retired |
| `UI-COACH-INSIGHTS-17` | Every insight comes from the official match events; a missing value reads NA; no demonstration data. | No invented value |

### 4.4 Page and integration

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-INSIGHTS-18` | The « Alertes » page, a tab of the Coach View after « Synthèse » with the heading of the other pages, shows « Alertes. », « Set n · us–them · n rallys analysés », the capture note when relevant, « Maintenant » (cards with the severity badge, « depuis le rally n · score », the title, the facts and « Ouvrir la vue › »), « Depuis la dernière décision » and « Historique du set »; without a match it shows « Aucun match chargé » with its actions. | Product owner, 2026-12-10 |
| `UI-COACH-INSIGHTS-19` | « Ouvrir la vue › » opens the page concerned: « Rotations » on the rotation of a rotation insight, « Synthèse » on the set in progress for a run (« Retour » back to « Alertes »), « Joueurs » for a serve target. | Navigation |
| `UI-COACH-INSIGHTS-20` | The home screen has an « Alertes » card right after « Vue coach »: the active titles with their severity dots, « n alerte(s) active(s) », and the attention of the most severe insight (critical, warning, positive). | UI-COACH-HOME |
| `UI-COACH-INSIGHTS-21` | **Pop-up**: while an alert is active, every page of the Coach View but « Alertes » shows a window at the bottom with the severity badge and the title of the most severe one, « + n autre(s) » when there are more, « Voir les alertes › » (opens the page) and « × » (closes it). It does not block the page, whose content can be scrolled above it (the Live court keeps its height and lies under it until closed). | Product owner, 2026-12-10 |
| `UI-COACH-INSIGHTS-22` | An alert closed or consulted on its page does not pop up again; a new alert, or one whose severity gets worse, does. When the live match changes, the window follows without changing page. Kept in memory only. | Product |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Under the minimum sample | No insight; nothing invented. |
| More than 3 candidate insights | The 3 most severe and recent shown; the others named. |
| No reception recorded | Serve target silent, coverage note on the page. |
| Decision after the last rally | « Pas encore de rally depuis ». |
| Replay of a finished match | The current set of the document is analysed; no timeout window when none recorded. |

## 6. Data

Reads the Coach View rally model of the current set (UI-COACH-05) through the end-of-set mapping (winner, server,
rotation, cause, receiver), the timeouts (`volleyCapture.timeouts.v1`) and the substitutions (`match.subs`, event
index `at`). Writes nothing.

## 7. Interface

View `C.view = 'insights'`; pop-up `#coachAlert` (`[data-alert-open]`, `[data-alert-close]`); cards `.ci-card.critical|watch|opportunity`, `.ci-badge`, `.ci-evidence`, open
`[data-insight-open]` (`[data-insight-rotation]`), windows `.ci-since`, history `.ci-history`, note `.ci-coverage`.
Engine: `VolleyCoachInsights.build({ rallies, timeouts, substitutions, config })` returns `insights`, `visible`,
`waiting`, `resolved`, `receptionsRecorded`, `sinceTimeout`, `sinceSubstitution`; `P.insightsModel()` for the home card.

## 8. Accessibility and language

Severity is a word and a symbol besides its colour; the active cards are a polite live region; « Ouvrir la vue »
buttons are 44 px high. Texts: `coachInsights.*` keys, returned by the engine as keys with values (SYS-I18N).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-INSIGHTS-01`, `-02`, `-05`, `-14` | `tests/unit/coach-insights.test.js` « a run of A: WATCH at 3, CRITICAL at 4 (same insight), resolved when we score », « a run of ours is an opportunity only with a feature (same server) » |
| `UI-COACH-INSIGHTS-06`, `-11` | `tests/unit/coach-insights.test.js` « serve target: one receiver takes at least 5 of the last 10 serves and 50 % »; `tests/coach/test_coach_insights.py::test_alerts_page_home_card_since_windows_and_history` (coverage note) |
| `UI-COACH-INSIGHTS-07`, `-12`, `-15` | `tests/unit/coach-insights.test.js` « rotation side-out: enters under 40 %, stays until 47 % (hysteresis) » |
| `UI-COACH-INSIGHTS-03`, `-10` | `tests/unit/coach-insights.test.js` « at most three visible insights, by severity then recency; « since » windows »; `tests/coach/test_coach_insights.py::test_alerts_page_home_card_since_windows_and_history` |
| `UI-COACH-INSIGHTS-04`, `-13`, `-17` to `-20` | `tests/coach/test_coach_insights.py::test_alerts_page_home_card_since_windows_and_history`, `::test_alerts_without_match_and_while_a_run_is_on` |
| `UI-COACH-INSIGHTS-08`, `-09`, `-16` | Retired |
| `UI-COACH-INSIGHTS-21`, `-22` | `tests/coach/test_coach_insights.py::test_alert_popup_on_every_page_close_and_open`, `tests/coach/test_coach_insights.py::test_alert_popup_follows_the_live_capture` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | — | `VolleyLive_Live_Coach_Intelligence_Spec.md` (French), archived. |
| 2.0 | — | Part I and Part III of the unified Coach Intelligence spec (French). |
| 2.1 | 2026-11-29 | Draft on the spec template in `Backlog/`. |
| 2.2 | 2026-11-29 | Phases 1 and 2 implemented; moved to `docs/specs/` as Current. Lifecycle reduced to ACTIVE / RESOLVED; recomputation by replay on display instead of an incremental engine; page, home card and configurator view added (`-18` to `-20`); Rally DNA, position compare and insight history moved to the draft UI-COACH-INSIGHTS-ADVANCED. |
| 2.3 | 2026-11-29 | The engine carries an algorithm version (`VolleyCoachInsights.ALGORITHM`), kept with the insights of the live match (UI-COACH-INSIGHTS-ADVANCED-05). |
| 2.4 | 2026-11-30 | Configurator view and « Analyse » links removed (`-19`, `-20`); the algorithm version is no longer kept with the match. Change requests REQ1 and REQ2 (`docs/archive/change-requests/VolleyLive_Change_Requests.md`). |
| 2.5 | 2026-12-01 | « Ouvrir la vue › » of a run opens « Synthèse » (UI-COACH-INSIGHTS-19, REQ4). |
| 2.6 | 2026-12-05 | Players named in an insight open the player sheet (UI-PLAYER-CARD-75). |
| 2.7 | 2026-12-06 | The page « Équipe » is « Rotations » (`-19`; UI-COACH-ROTATIONS 2.0). |
| 2.8 | 2026-12-10 | « Alertes » is a tab with the shared heading (`-18`); pop-up of the active alerts on every page (`-21`, `-22`); AWAY and « bonnes réceptions » in the texts (`-05` to `-07`). |
| 2.9 | 2026-12-27 | Lot C2 review (audit 2026-12-27), against the diff of its sources since 2026-12-10: the insights modules only take the shared pct and a format change; coach.js gained the COMPLET-only notice (UI-COACH-25), the MVP from the last Synthèse (UI-COACH-MVP) and the focus hold of the Rallye Matrix pop-up. No requirement changes. |
