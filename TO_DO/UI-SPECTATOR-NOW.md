# UI-SPECTATOR-NOW — Spectator View: What Matters Now (live insights)

| Field | Value |
|---|---|
| Spec ID | `UI-SPECTATOR-NOW` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 1.4 (phases 1 and 2 built 2026-12-15, variant D of the mock-ups; first tuning 2026-12-16) |
| Applies to | Target, after Volley Horizon v1.28.0 |
| Last review | 2026-12-17 |
| Source of truth | First slice: `js/spectator-wmn.js` (engine: detectors, relevance, policy; pure), `js/spectator-wmn-view.js` (card), `spectator-live-config.js` (`VolleySpectatorConfig.insights`), `#wmnCard` in `spectator.html`, `spectator.css`. Official wording in `UI-SPECTATOR-16` (docs/specs). |
| Related specs | As built: [UI-SPECTATOR](../docs/specs/UI-SPECTATOR.md) (shell, set bar, HOME / AWAY), [UI-SPECTATOR-SCORE](../docs/specs/UI-SPECTATOR-SCORE.md) (momentum), [UI-SPECTATOR-TIMELINE](../docs/specs/UI-SPECTATOR-TIMELINE.md), [UI-SPECTATOR-GRAPH](../docs/specs/UI-SPECTATOR-GRAPH.md), [UI-SPECTATOR-RANKING](../docs/specs/UI-SPECTATOR-RANKING.md), [UI-COACH-INSIGHTS](../docs/specs/UI-COACH-INSIGHTS.md) (the Coach « Alertes »), [UI-COACH-ROTATIONS](../docs/specs/UI-COACH-ROTATIONS.md), [DOM-STATS](../docs/specs/DOM-STATS.md), [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md), [DOM-MATCH](../docs/specs/DOM-MATCH.md), [SYS-JSON](../docs/specs/SYS-JSON.md), [SYS-DATA](../docs/specs/SYS-DATA.md), [SYS-ARCH](../docs/specs/SYS-ARCH.md), [SYS-I18N](../docs/specs/SYS-I18N.md), [SYS-DESIGN](../docs/specs/SYS-DESIGN.md), [SYS-SEC](../docs/specs/SYS-SEC.md), [SYS-PWA](../docs/specs/SYS-PWA.md). Drafts: [UI-SPECTATOR-VIDEO](UI-SPECTATOR-VIDEO.md) (video, Companion View, presentation offset), [UI-SPECTATOR-FOLLOW](../docs/specs/UI-SPECTATOR-FOLLOW.md) (Follow a player, built), [SYS-SHARE](SYS-SHARE.md) (live updates, `CORRECTION` events), [SYS-SYNC](SYS-SYNC.md) |

> **First slice built (2026-12-15, phase 1, variant D of the mock-ups: an ordinary insight is a quiet line, a set or match
> point a large amber banner).** Built, with the official wording in `UI-SPECTATOR-16` (docs/specs): `-01` to `-07`,
> `-08`, `-09`, `-10` (without the name of the server), `-11` to `-16`, `-17` (positive reception only), `-18`, `-19`, `-20` to `-36`,
> `-37` to `-40` (fields used by the page: id, type, class, priority, relevance, team, set, evidence, source rally, target
> view; no time fields, the policy keeps the times), `-41`, `-42`, `-43` to `-45` (SCORES, TIMELINE, GRAPH, FOLLOW for a player), `-46`,
> `-47`, `-49`, `-50`, `-51`, `-52`, `-60` to `-62`, `-65` to `-70`, `-82`, `-84` to `-95`. Not built: `-48`, `-53` to `-59` (video and Companion View, phase 3), `-63` (the `CORRECTION` events of the live stream:
> the archive corrections are applied), `-64` (stale feed), `-74` (frequency: D1 keeps the profile « Équilibrée » fixed), `-75` (no profiles; the defaults are tuned with `tools/wmn_replay.py`), `-78` to `-81` (telemetry, D4), `-83` (the service run of WMN is computed in the
> engine; the shared module with the Coach is still to do).
>
> Decisions taken with the build: D1, the switch « REPÈRES ON / OFF » beside « SON ON » (variant A, `-72`, `-73`, `-76`, `-77`; key `spectatorInsightsEnabled` = `volleySpectator.insights.enabled`), no frequency control; D2, the card is a region of the shell on every tab, below the set bar; D5, live set
> only, and also nothing between two sets; D8, the mapping of `-34` and the persistence of `-36`; D9, HOME / AWAY in the
> texts. Deviations: a momentum shift needs the full momentum window (8 points), so that the text always reads « n des 8
> derniers points »; novelty is 100 for every candidate (repetition is handled by the cooldown and by the instance that
> never comes back once expired or dismissed); a set or match point passes the threshold and the cooldown (it is never
> held back); a set or match point always carries the recent flow (« après n des 5 derniers rallyes », or « mais AWAY a
> gagné n des 5 derniers rallyes » when the other team has it), so it always adds context to the scoreboard (`-16`); a
> comeback replaces the lead change of the same team; French wording of the lead change « CHANGEMENT EN TÊTE » · « HOME
> passe devant à 23–22. » (not in section 8.1); the service run reads « HOME : 4 points d’affilée au service. ».

> **Phase 2 built (2026-12-15).** Rotation to Watch (`-11`): the rotation entered after a side-out of HOME (the next
> one, P3 → P2, P1 → P6, as recorded in `setterRotationAtStart`), point differential over the match of at least 4 on at
> least 6 rallies, and a share of points won that departs from the team share by 15 % (the « team baseline »); holds
> while HOME stays in that rotation. Player Hot Stretch (`-12`): 3 or more attack points in a row of one HOME player
> (blocks and serves are not counted in V2). Performance Change (`-17`): the good-reception share (grade 2 of
> DOM-THRESHOLDS-03) in the set against the sets before, 10 receptions on each side, 15 points of change; no other
> metric yet. A replay of the reference match gives 8 to 12 insights per set of about 40 rallies, set points
> included: to tune in phase 4 (`-74`, `-75`). The Spectator model now carries, per rally, the setter rotation of HOME
> and its recorded actions, and the rallies of the sets before (`history`).

> **Phase 4, first tuning (2026-12-16).** Replayed on the test reference and on the demonstration match « Atlantique
> V3 » (`tools/wmn_replay.py`, 30 s per rally, the matches carry no time): from 8 to 12 cards per set to 4 to 7 (about 5),
> set point included. Changes: a run of set points of one team is one instance whose score follows (`-31`); nothing once
> the set is won on the score (`-15`); the cooldown is per type and team, 6 minutes (`-30`); momentum shift, service
> run, comeback and lead change are one story per team: after one of them, another one about the same team waits for
> the cooldown unless it is of a higher class (`-30`); no momentum shift and no service run for a team that already led
> by more than 4 points when its run began (`-09`, `-10`). The threshold stays 70 (75 changes almost nothing). To
> confirm on recorded matches with real times; the frequency profiles (`-74`) are not built (D1).

## 1. Purpose

What Matters Now (WMN) is a live contextual-intelligence layer of the Spectator View. It answers one question:
« what is important in the match right now, and why? ». Volley Horizon evaluates the match events, identifies noteworthy
situations, ranks them and shows only the single most relevant insight, when its relevance is high enough. The
spectator remains free to ignore it and keep watching the match. WMN is not another statistics dashboard.

WMN complements the existing capabilities and replaces none of them:

| Capability | Question it answers |
|---|---|
| TIMELINE (UI-SPECTATOR-TIMELINE) | What happened. |
| Momentum (UI-SPECTATOR-SCORE) | How the balance of the match is evolving. |
| GRAPH, score evolution (UI-SPECTATOR-GRAPH) | How the score developed. |
| Focus (not in the Spectator View as built) | A deeper look at a selected topic or context. |
| Follow a player (UI-SPECTATOR-FOLLOW) | Personalised monitoring of a selected player. |
| What Matters Now | What deserves the spectator's attention at this exact moment. |

WMN is system-driven: the spectator does not choose a metric before receiving the insight. On request it hands off to
the view that gives more detail (`UI-SPECTATOR-NOW-43`).

Product principle: WMN does not try to prove that Volley Horizon knows everything about the match; it proves that
Volley Horizon knows when one piece of information is worth the spectator's attention. « Timeline tells you what
happened. Momentum shows you the flow. Focus lets you investigate. What Matters Now tells you where to look next. »

Notation: « Draft §n » in the column « Rule / source » is section n of the working document
`VolleyLive What Matters Now – Spectator View.md`, which this spec replaces (section 10).

## 2. Scope

- In scope: the insight families, candidate generation, relevance scoring, priority, replacement, cooldown and expiry
  rules, the insight data model and its evidence, the card of the Spectator View and its hand-off to other views, the
  Companion View behaviour, the interaction with a delayed video, corrections, wording and localisation, the settings,
  telemetry, the engine architecture and the detector API.
- Out of scope: the momentum formula and the score, graph and ranking content (UI-SPECTATOR-SCORE, DOM-STATS,
  UI-SPECTATOR-GRAPH, UI-SPECTATOR-RANKING); the video player, the presentation offset and the Companion join workflow
  (UI-SPECTATOR-VIDEO); the player page and alerts on followed players (UI-SPECTATOR-FOLLOW); the live channel and
  share links (SYS-SHARE); the Coach « Alertes » page, its severities and its coach wording (UI-COACH-INSIGHTS).

### 2.1 Goals (Draft §3)

1. Make a volleyball match easier to understand for spectators without statistical expertise.
2. Surface meaningful changes while they happen.
3. Reduce the need to inspect several charts and statistics.
4. Explain an insight with transparent, factual evidence.
5. Work with and without live video.
6. Remain useful on phone, tablet, desktop and Companion View.
7. Reuse the existing Volley Horizon event model and derived metrics.

### 2.2 Non-goals of V1 (Draft §4)

- Predict the winner, generate betting probabilities or odds (`UI-SPECTATOR-NOW-05`).
- Produce tactical recommendations for the coach (`UI-SPECTATOR-NOW-05`).
- Replace Focus, Timeline, Momentum, Score Evolution or the standard statistics (`UI-SPECTATOR-NOW-02`).
- Generate an insight for every rally (`UI-SPECTATOR-NOW-06`).
- Invent explanations not supported by captured data (`UI-SPECTATOR-NOW-04`, `-41`).
- Require AI / LLM-generated text to operate (`UI-SPECTATOR-NOW-06`).

### 2.3 What is shared with UI-COACH-INSIGHTS and what is spectator-specific

The Coach « Alertes » (UI-COACH-INSIGHTS, as built) already detects runs and rotation problems. WMN reuses its
engine principles and its computations; it does not duplicate them (`UI-SPECTATOR-NOW-83`).

| Shared with UI-COACH-INSIGHTS | Spectator-specific (this spec) |
|---|---|
| The rally model of a set (winner, server, setter rotation), the definition of a run, of side-out and of rotation Pn (UI-COACH-INSIGHTS-05, -07, UI-COACH-SET-SUMMARY). | Audience: the public, never the coach; no severity « CRITIQUE / À SURVEILLER / OPPORTUNITÉ », no cause, no advice; presentation priority `NORMAL` / `HIGH` / `CRITICAL` (`-34`). |
| Replay: the result depends only on the events, so a corrected or undone action gives the same result as a log without it (UI-COACH-INSIGHTS-13, -14). | One primary insight at a time (the Coach shows up to 3); a 0–100 relevance score, a threshold, lifetime in seconds, cooldown per type, replacement margin (`-28` to `-35`). |
| Minimum samples, entry and exit thresholds (hysteresis), anti-repetition (UI-COACH-INSIGHTS-11, -12). | Families that do not exist in the Coach: momentum shift, comeback / lead change, critical score context, performance change, player hot stretch (`-09`, `-13` to `-17`, `-12`). |
| Insights traceable to their source rallies and events (UI-COACH-INSIGHTS-01). | Video presentation offset, Companion View, dismissal, settings, telemetry (`-55` to `-59`, `-53`, `-54`, `-51`, `-72` to `-81`). |
| Thresholds in one configuration object, never in the page (UI-COACH-INSIGHTS-15). | Wording about HOME / AWAY, only about the team with recorded players (`-08`, `-68`). |
| Not shared: the serve target, « depuis la dernière décision », the coach history. | |

### 2.4 Implementation phases (Draft §23)

| Phase | Content |
|---|---|
| 1. Deterministic MVP | Four detectors: Momentum Shift, Serving Run, Comeback / Lead Change, Critical Score Context; ranking, threshold, cooldown, one active insight, dismissal, basic card in the Spectator View. |
| 2. Volleyball context | Rotation to Watch, Player Hot Stretch, Performance Change; navigation into Timeline, Momentum, Score Evolution and, where they exist, Focus and the player page. |
| 3. Video and Companion | Video presentation offset, Companion View presentation, deep-link context, cross-device consistency of the underlying insight state. |
| 4. Tuning | Thresholds, detector weights, minimum samples, cooldowns, wording and frequency profiles tuned on recorded match replays and telemetry (`-74`, `-75`). |

## 3. Definitions

Shared terms (rally, side-out, break point, Pn, HOME / AWAY) are in the [glossary](../docs/specs/README.md).

- Insight: a short, factual observation about the live set, with a type, a priority, a relevance score, its evidence
  and a lifetime. In the interface it is called « repère » (proposed, `-66`) to tell it from the Coach « alerte ».
- Candidate: an insight proposed by a detector before scoring and policy.
- Primary insight: the one insight currently shown.
- Relevance: the score from 0 to 100 of a candidate (`-23`).
- Presentation priority: `NORMAL`, `HIGH` or `CRITICAL`, derived from the priority class (`-33`, `-34`); it only
  orders insights and never means an alarm.
- Cooldown: the time after an insight of a type has been presented during which no new insight of that type is shown.
- Instance: one insight, identified by its `id`; dismissing an instance does not disable WMN.
- Momentum window: the last points of the set used by the momentum card (UI-SPECTATOR-SCORE-04, DOM-STATS-18).
- Presentation time: when the spectator is allowed to see an event; with a delayed video it is later than the capture
  time (UI-SPECTATOR-VIDEO).
- Evidence: the structured facts (`metric`, `value`) behind an insight, from which its text is generated.

## 4. Requirements

### 4.1 Principles and positioning

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-01` | WMN is system-driven: it evaluates the match events and shows at most one primary insight without the spectator choosing a metric first. | Draft §1, §2 |
| `UI-SPECTATOR-NOW-02` | WMN adds to the Spectator View and removes nothing: SCORES (score, momentum), TIMELINE, GRAPH and RANKING keep their content and rules. | Draft §2, §4 |
| `UI-SPECTATOR-NOW-03` | When no candidate reaches the active threshold, nothing is shown: no placeholder, no « aucun repère » text, no empty card. | Draft §5 (« no insight is better than an unimportant insight ») |
| `UI-SPECTATOR-NOW-04` | Every insight is derived from the official match document (UI-SPECTATOR-05); nothing is typed, hard-coded or invented and no demonstration insight exists. | Draft §11, UI-SPECTATOR-05 |
| `UI-SPECTATOR-NOW-05` | WMN states facts only: no winner prediction, no probability or odds, no tactical recommendation, in line with « Indicateur de dynamique, pas une prédiction. » (UI-SPECTATOR-SCORE-08). | Draft §4 |
| `UI-SPECTATOR-NOW-06` | WMN works with deterministic detectors and structured templates, without any generative model; it does not produce an insight for every rally. | Draft §4, §16 |
| `UI-SPECTATOR-NOW-07` | An insight never changes the tab, the set, the scroll position or the focus by itself, opens no modal and plays no sound; the spectator can ignore it. | Draft §1; UI-COACH-INSIGHTS-03 |

### 4.2 Insight families and detectors

The detectors read the selected live set only. Numbers that exist as built (momentum window, thresholds of
statuses, minimum samples of DOM-THRESHOLDS) are referenced, not copied; the figures below that belong to this spec
are configuration defaults (`UI-SPECTATOR-NOW-27`).

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-08` | Insights about a team (momentum shift, serving run, comeback, lead change, critical score) concern HOME or AWAY; insights about a player, a rotation or a performance metric (`-11`, `-12`, `-17`) concern HOME only, because only HOME players, rotations and receptions are recorded (the opponent is the « A » marker, `playerId` null). | SYS-JSON-11, UI-SPECTATOR-RANKING-03, UI-SPECTATOR-TIMELINE-09 |
| `UI-SPECTATOR-NOW-09` | Momentum Shift: a candidate is raised when the leader of the momentum window changes to a team (window size, minimum points and advantage threshold read from `VolleySpectatorConfig.momentum`, DOM-STATS-18); its evidence is the points won by each team in the window, the current streak, the lead regained and the point differential over the window. Example: « HOME a gagné 6 des 8 derniers points. » Not raised for a team that already led by more than `maxLeadAtStart` (4) points when its run began: it only widens a lead the scoreboard shows. | Draft §6.1; UI-SPECTATOR-SCORE-04, -05, -07 |
| `UI-SPECTATOR-NOW-10` | Serving Run: a candidate is raised when one team wins at least a minimum number of consecutive rallies while serving (consecutive break points, DOM-STATS-15; default minimum 4); when the same HOME server served them, the evidence names him (« 4 points d'affilée au service de #7 Lopez »); for AWAY the insight is about the team, never a player. Not raised either for a team that led by more than 4 points before the run. | Draft §6.2; UI-COACH-INSIGHTS-05 (same run definition and wording) |
| `UI-SPECTATOR-NOW-11` | Rotation to Watch: a candidate is raised when the rotation Pn of HOME that enters play (setter rotation at the start of the next rally, SYS-JSON-10) has a point differential in this match materially different from the team baseline; it requires a minimum sample, default 6 completed rallies in that rotation, configurable. Example: « HOME entre en P4 : +5 de différentiel de points aujourd'hui. » Rotations are named P1 to P6. | Draft §6.3; UI-COACH-ROTATIONS, UI-COACH-INSIGHTS-07, -11 |
| `UI-SPECTATOR-NOW-12` | Player Hot Stretch: a candidate is raised when a HOME player has a clearly supported short-term contribution on his last recorded actions of one kind (for example 3 points on his last 3 recorded attacks, evaluation `POINT`), neutral and error actions breaking the streak; only positive contributions are detected in V1. | Draft §6.4; DOM-STATS-19, DOM-MATCH-01 |
| `UI-SPECTATOR-NOW-13` | Comeback: a candidate (type `COMEBACK`) is raised when a team erases a deficit of at least a minimum number of points (example: 5) and ties or takes the lead in the set; evidence: the previous deficit and the score. Example: « HOME a effacé un retard de 5 points et égalisé à 22–22. » | Draft §6.5 |
| `UI-SPECTATOR-NOW-14` | Lead Change: a candidate (type `LEAD_CHANGE`) is raised when the lead of the set passes from one team to the other; it is shown only if its relevance reaches the threshold (`-26`). | Draft §6.5, §10 |
| `UI-SPECTATOR-NOW-15` | Critical Score Context: a candidate is raised when a team has a set point or a match point, judged with the set targets, the two-point lead and the sets won (DOM-MATCH-06, -07, -08; `match.rules` of SYS-JSON-06). Examples: « BALLE DE SET : HOME mène 24–23 après 4 des 5 derniers rallyes. », « BALLE DE MATCH : HOME fait face à une balle de match à 23–24. » No candidate at all once the set is won on the score (target reached with two points ahead), until the next set. | Draft §6.6 |
| `UI-SPECTATOR-NOW-16` | A Critical Score Context insight is shown only when it adds context the scoreboard does not give (for example the recent flow); the score state itself stays on the scoreboard (UI-SPECTATOR-SCORE-02). | Draft §6.6 |
| `UI-SPECTATOR-NOW-17` | Performance Change: a candidate is raised when a HOME metric changes materially between an earlier period of the match and the current set; the metric uses its definition of DOM-STATS / DOM-THRESHOLDS (for example positive reception, DOM-THRESHOLDS-03) and both periods reach the standard sample of DOM-THRESHOLDS-10, otherwise nothing is raised. Example: « La réception positive de HOME est passée de 61 % à 42 % dans ce set. » | Draft §6.7; DOM-THRESHOLDS-10, -11 |
| `UI-SPECTATOR-NOW-18` | Each detector is enabled or disabled independently through the configuration. | Draft §20 |
| `UI-SPECTATOR-NOW-19` | Below its minimum sample a detector raises nothing; a missing value reads NA and is never completed by an assumption. | Draft §4, §21; UI-COACH-INSIGHTS-11, -17 |

### 4.3 Candidate generation and relevance

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-20` | The detectors run after each event that can materially change the match state (a rally-closing action, a substitution, a set start or end, a correction, a voided event); presentation-only events (tab change, effects, sound) trigger no computation. | Draft §7 |
| `UI-SPECTATOR-NOW-21` | The flow is: event → match state → derived metrics → detectors → candidates → relevance scoring → priority, cooldown and duplicate rules → publish or stay silent. | Draft §7, §19 |
| `UI-SPECTATOR-NOW-22` | The candidates are a pure function of the events of the selected live set (replay): the same events give the same candidates after a reload, a rebuild of the view or a correction; the time-based state (lifetime, cooldown, dismissal) is kept apart from detection. | UI-COACH-INSIGHTS-13, -14; UI-SPECTATOR-04 |
| `UI-SPECTATOR-NOW-23` | Every candidate has a relevance score normalised from 0 to 100 from six dimensions: magnitude, recency, match importance, statistical confidence, novelty and persistence. | Draft §8 |
| `UI-SPECTATOR-NOW-24` | relevance = 0.25 × magnitude + 0.20 × recency + 0.25 × matchImportance + 0.15 × confidence + 0.15 × novelty, each dimension from 0 to 100; the weights are configuration, not constants. | Draft §8 |
| `UI-SPECTATOR-NOW-25` | Persistence is not weighted: it is checked when the candidate is published and while it is shown, and a candidate whose condition no longer holds is dropped. | Draft §8 (« Is the condition still true? »); the draft's formula has five weights |
| `UI-SPECTATOR-NOW-26` | A candidate below the active threshold (default 70 out of 100, set by the frequency profile, `-74`) is discarded from presentation. | Draft §5, §8 |
| `UI-SPECTATOR-NOW-27` | Every threshold, weight, window, minimum sample, lifetime, cooldown and margin of WMN lives in one configuration object (`VolleySpectatorConfig.insights` in `spectator-live-config.js`), never in the page or the detectors; the values are defaults to tune on recorded matches. Performance statuses and samples of the coach thresholds stay those of DOM-THRESHOLDS. | Draft §5, §17; UI-COACH-INSIGHTS-15, DOM-THRESHOLDS-12 |

### 4.4 Priority, lifetime and replacement

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-28` | At most one primary insight is shown at a time (`maximumSimultaneousPrimaryInsights` = 1). | Draft §5 |
| `UI-SPECTATOR-NOW-29` | A normal insight stays shown at least 12 s and at most 30 s (defaults), then expires at its `expiresAt`. | Draft §5 |
| `UI-SPECTATOR-NOW-30` | After an insight of a type about a team was presented, no new insight of the same type about that team is shown for the cooldown (default 6 min, tuned 2026-12-16; the draft said 45 s for the type); momentum shift, service run, comeback and lead change are one story (family) per team: after one of them, another one about the same team waits for the cooldown unless it is of a higher class. | Draft §5; tuning on replays (`-75`) |
| `UI-SPECTATOR-NOW-31` | A condition that still holds does not create a new instance: the `id` of an insight is stable for its type, subject and trigger, so a duplicate is suppressed. A run of set or match points of one team is one instance, whose score follows (tuning 2026-12-16). | Draft §5; UI-COACH-INSIGHTS-12 |
| `UI-SPECTATOR-NOW-32` | Entry and exit thresholds of a detector differ (hysteresis), so a condition oscillating around its threshold does not raise and drop an insight repeatedly. | UI-COACH-INSIGHTS-12 |
| `UI-SPECTATOR-NOW-33` | The priority classes, from highest, are: 1 critical score context, 2 major comeback / lead change, 3 strong momentum shift, 4 rotation context, 5 player or service streak, 6 performance change. | Draft §9 |
| `UI-SPECTATOR-NOW-34` | The presentation priority of an insight is `CRITICAL` for class 1, `HIGH` for classes 2 and 3, `NORMAL` for classes 4 to 6 (proposed mapping). | Draft §10 (the draft gives the enumeration but not the mapping) |
| `UI-SPECTATOR-NOW-35` | A new candidate replaces the shown insight only when the shown one has expired, or the candidate is of a higher priority class, or its relevance exceeds the shown one by a margin (default +15 points). | Draft §9 |
| `UI-SPECTATOR-NOW-36` | A `CRITICAL` insight is not expired by the normal maximum lifetime while its condition holds, and ends when its condition ends (for example the set point is played); this is the « priority handling for important score states ». | Draft §5 (proposed detail) |

### 4.5 Insight data model and evidence

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-37` | An insight carries the fields of section 6.2: identifiers, type, priority, relevance score, team / player / rotation, title and message keys, structured evidence, source rallies and events, target view and context, and its time fields. | Draft §10; UI-COACH-INSIGHTS-01 |
| `UI-SPECTATOR-NOW-38` | `type` is one of `MOMENTUM_SHIFT`, `SERVICE_RUN`, `ROTATION_TO_WATCH`, `PLAYER_HOT_STRETCH`, `COMEBACK`, `LEAD_CHANGE`, `CRITICAL_SCORE`, `PERFORMANCE_CHANGE`; `priority` is one of `NORMAL`, `HIGH`, `CRITICAL`; `relevanceScore` is from 0 to 100. | Draft §10 |
| `UI-SPECTATOR-NOW-39` | Evidence stays structured (`metric`, `value`), so the text can be localised and regenerated without recomputing the insight. | Draft §10 |
| `UI-SPECTATOR-NOW-40` | Every insight traces back to the rallies and events that produced it (`sourceRallyIds`, `sourceEventIds`). | UI-COACH-INSIGHTS-01 |
| `UI-SPECTATOR-NOW-41` | Every numeric claim of a text comes from an evidence item, itself derived from the match events; a statistic is never fabricated or inferred to make an insight more engaging. | Draft §11, §21 |
| `UI-SPECTATOR-NOW-42` | The card offers a short « Pourquoi ? » action that shows the evidence (the facts behind the insight). | Draft §11 |

### 4.6 Presentation in the Spectator View

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-43` | « Voir le contexte › » opens the most relevant existing view for the insight type (`targetView`): Momentum Shift → SCORES (momentum card); Serving Run, Comeback, Lead Change, Critical Score → TIMELINE or GRAPH (score evolution) on the set of the insight; Rotation to Watch → Focus with the rotation; Player Hot Stretch → the player context (UI-SPECTATOR-FOLLOW) or Focus; Performance Change → Focus. | Draft §12.3 |
| `UI-SPECTATOR-NOW-44` | The hand-off passes the context (team, player, rotation, rally range) so that the destination opens at the relevant place; a destination that cannot apply a parameter ignores it and still opens. | Draft §12.3 |
| `UI-SPECTATOR-NOW-45` | Focus and the player page do not exist in the Spectator View as built (the tabs are SCORES, TIMELINE, GRAPH, RANKING): until they exist, `FOCUS` and `PLAYER` fall back to the closest existing tab (TIMELINE for a rotation, RANKING for a player, SCORES for a team metric), and the insight stays shown. | UI-SPECTATOR-02 |
| `UI-SPECTATOR-NOW-46` | The card is one region of the Spectator shell, below the set bar and above the tab content, so that it is seen on every tab, close to the live score and before secondary analytics. | Draft §12.2, §13 (phone: WMN + Timeline) |
| `UI-SPECTATOR-NOW-47` | The card is compact and shows: a type label with its symbol, the message, « Voir le contexte › », « Pourquoi ? » and a dismiss button; it never covers the score, the controls or the video. | Draft §12.1 |
| `UI-SPECTATOR-NOW-48` | With a video, the card is outside the video iframe and never overlays it; it never permanently reduces the video area because an insight is active, and its appearance and removal do not move the scroll position. | Draft §12.1; UI-SPECTATOR-VIDEO (no Volley Horizon overlay over the iframe) |
| `UI-SPECTATOR-NOW-49` | The primary match and video experience stays usable while the card is displayed, on phone, tablet and desktop. | Draft §21 (responsive) |
| `UI-SPECTATOR-NOW-50` | The spectator can dismiss the active insight; the dismissal suppresses that instance (same `id`) on that device, including after a rebuild of the view, and does not disable WMN. | Draft §12.4 |
| `UI-SPECTATOR-NOW-51` | WMN is evaluated for the live set only (« DIRECT · SET n »): in replay of another set (« REPLAY · SET n »), without archive, and once the match is « TERMINÉ », the card is hidden and no insight is raised (proposed). | UI-SPECTATOR-06, -07, -09 |
| `UI-SPECTATOR-NOW-52` | At the end of a set, an insight about the set expires at once. | Draft §6.6 (proposed detail) |
| `UI-SPECTATOR-NOW-53` | In a Companion View the devices share the match (`matchId`) and the same insights, but the interaction state (dismissal, switch, frequency) is local to each device: an insight dismissed on the phone stays shown on the tablet in V1. | Draft §13; UI-SPECTATOR-VIDEO (Companion synchronisation) |
| `UI-SPECTATOR-NOW-54` | WMN runs in a Companion View without video (for example tablet: video, phone: WMN + TIMELINE). | Draft §13, §21 |

### 4.7 Video synchronisation

The video presentation policy (offset, presentation queue, late events) belongs to UI-SPECTATOR-VIDEO; WMN applies it
like the timeline, the momentum and the score evolution.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-55` | With a calibrated video, an insight is presented at the presentation time of its trigger event, `displayAt = occurredAt + synchronizationOffsetMs`, never before; this time is kept in `videoPresentationAt` and the match data model is not changed by the delay. | Draft §14; UI-SPECTATOR-VIDEO (presentation time) |
| `UI-SPECTATOR-NOW-56` | The detectors read only the events already presented, so an insight never reveals a score or a point that the spectator has not yet seen in the video. | Draft §14 |
| `UI-SPECTATOR-NOW-57` | When a video is shown without a reliable synchronisation (no calibrated offset), the card is hidden. | Draft §14 (« must avoid revealing future score information ») |
| `UI-SPECTATOR-NOW-58` | An insight that becomes due late is shown without a long animation, as late events in UI-SPECTATOR-VIDEO. | UI-SPECTATOR-VIDEO (late events) |
| `UI-SPECTATOR-NOW-59` | A data-only Companion View can run at true live time when the spectator explicitly chooses a non-video-synchronised mode. | Draft §14 |

### 4.8 Corrections and event revisions

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-60` | When an event is corrected, voided or undone, the match state and the derived metrics are recomputed and the insights are rebuilt from the corrected events, as the rest of the Spectator View (UI-SPECTATOR-04). | Draft §15; UI-SPECTATOR-04, SYS-JSON-04 |
| `UI-SPECTATOR-NOW-61` | An insight whose evidence is no longer true is invalidated at once and does not stay shown until its normal expiry. | Draft §15 |
| `UI-SPECTATOR-NOW-62` | After a correction, candidates are recomputed and a replacement insight is shown only if it passes the normal threshold, cooldown and priority rules. | Draft §15 |
| `UI-SPECTATOR-NOW-63` | A correction is read the same way from the archive as built (the event keeps its place and changes its `status`, `VOIDED` events are excluded, SYS-JSON-04) and from the live stream of the target (appended `CORRECTION` events, applied in `sequenceNumber` order, SYS-SHARE-05, -20). | SYS-JSON-04, SYS-SHARE-05 |
| `UI-SPECTATOR-NOW-64` | While the source is `STALE` or `RECONNECTING` (SYS-SHARE-17), no new insight is raised; the shown one expires normally. | SYS-SHARE-17 (target); UI-SPECTATOR-FOLLOW (no alert on a stale feed) |

### 4.9 Localisation and wording

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-65` | An insight text is built from a structured template: a dictionary key and its parameters (team, numbers, score, player), not from free text; detector logic does not depend on the language. | Draft §16; SYS-I18N-03 |
| `UI-SPECTATOR-NOW-66` | The texts are keys `spectator.wmn.*` present in French and English with the same placeholders (the French default applies, SYS-I18N-01, -04); the French wording of section 8.1 is proposed and the English wording is its translation. | Draft §16; SYS-I18N-01, -04, -05 |
| `UI-SPECTATOR-NOW-67` | A change of language re-renders the shown insight from its evidence, without recomputing it. | Draft §10, §16 |
| `UI-SPECTATOR-NOW-68` | The texts name the teams « HOME » and « AWAY », not translated, and HOME players as « #n Nom » (« Joueur HOME » when the name is missing); « #n » only while the video is on (UI-SPECTATOR-VIDEO-17). | UI-SPECTATOR-08, SYS-I18N-08, UI-SPECTATOR-TIMELINE-08 |
| `UI-SPECTATOR-NOW-69` | The wording states facts: no cause, no subjective label (« imbattable », « en difficulté ») and no claim beyond the evidence. | Draft §6.4; UI-COACH-INSIGHTS-04 |
| `UI-SPECTATOR-NOW-70` | Texts and names inserted as HTML are escaped (`VolleyDom.esc`). | SYS-I18N-09, SYS-SEC-01 |
| `UI-SPECTATOR-NOW-71` | If a generative model rewrites the copy in a later version, the generated wording never introduces a factual claim beyond the structured evidence; V1 has none. | Draft §16 |

### 4.10 Settings (decision to confirm)

The Coach View configuration was removed by REQ1 (`docs/archive/change-requests/VolleyLive_Change_Requests.md`) as
too complicated to use during a match. The settings below are kept from the draft; whether the Spectator View needs
them, and which of them, is a decision to confirm (section 10, D1). The minimum viable option is the switch alone
with the « Balanced » profile fixed.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-72` | A switch « Afficher les repères en direct » shows or hides WMN; it is on by default. | Draft §17; decision D1 |
| `UI-SPECTATOR-NOW-73` | With the switch off, the card is hidden and no detector runs; switching it on resumes from the current events, without a backlog of insights. | Draft §12.4, §17 |
| `UI-SPECTATOR-NOW-74` | Insight frequency is « Minimale », « Équilibrée » (default) or « Fréquente »; it changes the threshold and the cooldown only, never the match data: Minimal threshold 82 and cooldown 75 s, Balanced 70 and 45 s, Frequent 60 and 25 s. | Draft §17; decision D1 |
| `UI-SPECTATOR-NOW-75` | The profile values are configuration (`VolleySpectatorConfig.insights.profiles`) to validate on recorded matches before production tuning is final. | Draft §17, §22 |
| `UI-SPECTATOR-NOW-76` | The choices are stored on the device in keys defined once in `VolleyDomain.STORAGE`: `volleySpectator.insights.enabled` (`true` / `false`) and `volleySpectator.insights.frequency` (`minimal`, `balanced`, `frequent`); an unreadable value gives the default. The draft's « disable for the session » is read as a device choice until D1 says otherwise. | SYS-DATA-02, -06, SYS-ARCH-11; keys named like `volleySpectator.timeline.*` |
| `UI-SPECTATOR-NOW-77` | The controls are in the Spectator header next to « SON ON / OFF » (UI-SPECTATOR-TIMELINE-20), not in the Home Settings, so that they are reached from the page itself. | Proposed; decision D1 |

### 4.11 Telemetry (decision to confirm)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-78` | The product events are `wmn_insight_presented`, `wmn_insight_opened`, `wmn_insight_dismissed`, `wmn_destination_opened`, `wmn_disabled` and `wmn_frequency_changed`. | Draft §18 |
| `UI-SPECTATOR-NOW-79` | Their properties are `matchId`, `insightType`, `relevanceScore`, `priority`, `setNumber`, `scoreState`, `presentationMode`, `hasVideo`, `companionMode` and `timeVisibleMs`; no player name or other personal data. | Draft §18; SYS-SHARE-15 |
| `UI-SPECTATOR-NOW-80` | The application as built sends no data over the network (SYS-DATA-01, SYS-SEC-03): the events are not transmitted until the owner decides D4 and the privacy review of SYS-SHARE-15 is done; until then they are not recorded outside the page. | SYS-SEC-03 |
| `UI-SPECTATOR-NOW-81` | Success is measured by useful engagement (insights opened and dismissed per insight presented), never by maximising the number of cards shown. | Draft §18 |

### 4.12 Technical architecture

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-82` | The engine is a pure module without DOM access, a namespace of `window.VolleySpectatorParts`, loaded in the fixed order of `spectator.html`, declared in `eslint.config.js`, listed in `ASSETS` of `sw.js` and unit-tested in Node. | SYS-ARCH-03, -04, -05, -09, SYS-PWA-02 |
| `UI-SPECTATOR-NOW-83` | The run, rotation and rally-model computations used by both WMN and UI-COACH-INSIGHTS are implemented once in a shared pure module, not copied; the Coach behaviour does not change. | SYS-SHARE-22 (same principle); UI-COACH-INSIGHTS |
| `UI-SPECTATOR-NOW-84` | A detector is an object `{ id, evaluate(context) }` that returns candidates without side effect and without reading the clock; the policy engine alone applies threshold, cooldown, priority and duplicates. | Draft §19, §20 |
| `UI-SPECTATOR-NOW-85` | WMN reads the archive and never modifies the active match or the archive. | SYS-ARCH-07, SYS-SEC-06 |
| `UI-SPECTATOR-NOW-86` | Each module of WMN names its spec in its header comment: `Spec: docs/specs/UI-SPECTATOR-NOW.md`. | README (code headers) |
| `UI-SPECTATOR-NOW-87` | WMN loads no script from another origin and needs no network once the page is loaded. | SYS-SEC-03, SYS-PWA-03 |
| `UI-SPECTATOR-NOW-88` | The set of the insight, the events and the rally model come from the same document as the other tabs (`VolleySpectator.getModel()`), so that an insight and the tab it opens agree. | UI-SPECTATOR (API) |

### 4.13 Accessibility and responsive behaviour

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-89` | The card is a polite live region; a new insight is announced once, with its type and message. | UI-SPECTATOR-TIMELINE (live region); UI-SPECTATOR-SCORE (announce on change) |
| `UI-SPECTATOR-NOW-90` | The type is a word and a symbol besides its colour; the card colour never carries the meaning alone. | SYS-DESIGN-08 |
| `UI-SPECTATOR-NOW-91` | The card uses the team colours of the Spectator View and never the side-out / break-point colours. | UI-SPECTATOR-SCORE-10 |
| `UI-SPECTATOR-NOW-92` | Every control of the card is at least 44 × 44 CSS pixels, reachable by keyboard, with a visible focus; text meets 4.5:1. | SYS-DESIGN-03, -04 |
| `UI-SPECTATOR-NOW-93` | With reduced motion, the card appears and disappears without animation. | SYS-DESIGN-06 |
| `UI-SPECTATOR-NOW-94` | The card works from 360 px wide phones to desktop, without horizontal scrolling, in portrait and landscape. | SYS-DESIGN-05 |
| `UI-SPECTATOR-NOW-95` | The card follows the four themes through the Spectator tokens (`--sp-*`). | SYS-DESIGN-09 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No archive, invalid archive | No card (UI-SPECTATOR-03, `-51`). |
| No candidate reaches the threshold | Nothing is shown (`-03`). |
| Score-only or basic data (no player, no rotation) | Only team-level insights (momentum, serving run without player name, comeback, lead change, critical score); player, rotation and performance detectors stay silent (`-19`; UI-SPECTATOR-TIMELINE-11). |
| Insufficient sample | The statistical insight is not raised (`-11`, `-17`, `-19`). |
| Opponent actions | AWAY has no players, rotations or receptions: no such insight about AWAY (`-08`). |
| Candidate while another insight is shown | Replacement rules (`-35`). |
| Set point reached during a normal insight | The `CRITICAL` candidate replaces it (`-33`, `-35`). |
| Insight dismissed | Not shown again on that device (`-50`); a new instance of the same type waits for the cooldown (`-30`). |
| Correction or undo of the trigger event | The insight is invalidated at once and the candidates recomputed (`-60` to `-62`). |
| Set ends, match « TERMINÉ », replay of another set | The insight expires or is not shown (`-51`, `-52`). |
| Video shown, offset not calibrated | The card is hidden (`-57`). |
| Insight due late (video) | Shown without a long animation (`-58`). |
| Source `STALE`, `RECONNECTING` | No new insight (`-64`). |
| WMN switched off | No card, no computation (`-73`). |
| Stored choice unreadable | Defaults: on, Balanced (`-76`). |
| Event that cannot change the state | No detector run (`-20`). |

## 6. Data

### 6.1 Reads and writes

Reads the match document of the Spectator View (`volleySpectator.archive.v1`; unified v2.1 or Capture v1 migrated,
SYS-JSON): the rallies of the set (`servingTeamId`, `winnerTeamId`, `setterRotationAtStart`, `scoreBefore`,
`scoreAfter`, SYS-JSON-10), the `ACTION` events (`teamId`, `playerId`, `actionType`, `evaluation`) and their `status`,
the sets and `match.rules` (SYS-JSON-06, -08). Reads `VolleySpectatorConfig.insights` for every parameter (`-27`).
Writes only the two device keys of `-76` (`spectatorInsightsEnabled`, `spectatorInsightsFrequency` in
`VolleyDomain.STORAGE`; SYS-DATA section 6.1 to update on implementation). The shown insight and the dismissals live
in memory (`-50`).

### 6.2 Insight

```ts
interface WhatMattersNowInsight {
  id: string;
  matchId: string;
  setNumber: number;
  triggerEventId?: string;

  type:
    | 'MOMENTUM_SHIFT'
    | 'SERVICE_RUN'
    | 'ROTATION_TO_WATCH'
    | 'PLAYER_HOT_STRETCH'
    | 'COMEBACK'
    | 'LEAD_CHANGE'
    | 'CRITICAL_SCORE'
    | 'PERFORMANCE_CHANGE';

  priority: 'NORMAL' | 'HIGH' | 'CRITICAL';
  relevanceScore: number; // 0..100

  teamId?: string;
  playerId?: string;
  rotation?: 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6';

  titleKey: string;
  messageKey: string;
  evidence: InsightEvidence[];
  sourceRallyIds: string[];
  sourceEventIds: string[];

  targetView?: 'FOCUS' | 'TIMELINE' | 'MOMENTUM' | 'SCORE_EVOLUTION' | 'PLAYER';
  targetContext?: Record<string, string | number>;

  createdAt: string;
  validFrom: string;
  expiresAt: string;
  videoPresentationAt?: string;
}
```

Aligned on the match document: `matchId`, `teamId`, `playerId`, `eventId` are the opaque identifiers of SYS-JSON-05;
`rotation` is the setter rotation name `P1` to `P6` (the draft used a number); `sourceRallyIds` and `sourceEventIds`
come from the traceability of UI-COACH-INSIGHTS-01. `targetView` values `MOMENTUM`, `SCORE_EVOLUTION` and `TIMELINE`
map to the tabs SCORES, GRAPH and TIMELINE (`-43`, `-45`).

### 6.3 Evidence

```json
{
  "type": "COMEBACK",
  "relevanceScore": 92,
  "evidence": [
    { "metric": "previousDeficit", "value": 5 },
    { "metric": "currentScoreHome", "value": 22 },
    { "metric": "currentScoreAway", "value": 22 }
  ]
}
```

Localisation example: key `spectator.wmn.comebackTied` (draft name `WMN_COMEBACK_TIED`) with the parameters `team`
(« HOME »), `deficit` (5), `homeScore` (22), `awayScore` (22) gives the text of `-13` (`-65`).

### 6.4 Policy defaults (to tune on replays, `-27`)

```text
minimumRelevanceScore = 70 / 100
normalInsightMinLifetime = 12 s
normalInsightMaxLifetime = 30 s
sameInsightTypeCooldown = 6 min, per type and team (45 s before the tuning of 2026-12-16)
runStoryFamily = momentum shift, service run, comeback, lead change (one cooldown per team, a higher class passes)
maxLeadAtStart = 4 points (momentum shift and service run of a team already further ahead are not raised)
maximumSimultaneousPrimaryInsights = 1
replacementMargin = 15 points
```

## 7. Interface

### 7.1 Card and controls (proposed identifiers)

Region `#wmnCard` (`.spectator-wmn`, `data-type`, `data-priority`, `data-insight-id`) in the shell between
`.spectator-livebar` and the panels: `#wmnType`, `#wmnMessage`, `[data-wmn-open]` (« Voir le contexte › »),
`#wmnWhy` (« Pourquoi ? ») with `#wmnEvidence`, `#wmnDismiss`. Header: `#wmnToggle` and the frequency control
`#wmnFrequency` (`-72` to `-77`). Example of the card (video mode and data-only mode):

> ▲ **Changement de momentum** — HOME a gagné 6 des 8 derniers points. **Voir le contexte ›**

### 7.2 Flow and architecture (Draft §7, §19)

```text
Canonical Volley Horizon Event Stream (the archive; the live stream of SYS-SHARE in the target)
              │
              ▼
        Match State Engine
              │
        ┌─────┴────────┐
        ▼              ▼
 Derived Metrics    Score State
        │              │
        └─────┬────────┘
              ▼
         WMN Detectors
              │
              ▼
       Candidate Ranker
              │
              ▼
 Policy Engine: threshold / cooldown / priority / duplicates
              │
              ▼
      Active WMN Insight
              │
      ┌───────┴────────┐
      ▼                ▼
 Spectator View   Companion View
```

The video presentation cut (`-55`, `-56`) applies between the event stream and the match state: the engine only
sees the events already presented.

### 7.3 V1 detector API (Draft §20)

```ts
interface InsightDetector {
  id: string;
  evaluate(context: InsightContext): InsightCandidate[];
}

interface InsightCandidate {
  type: WhatMattersNowInsight['type'];
  priority: WhatMattersNowInsight['priority'];
  relevanceScore: number;
  evidence: InsightEvidence[];
  targetView?: WhatMattersNowInsight['targetView'];
  targetContext?: Record<string, string | number>;
}

interface InsightEvidence { metric: string; value: number | string; }
```

`InsightContext` (proposed) holds the rally model of the selected set, the score and sets state (`match.rules`), the
configuration and the presentation cut; it holds no clock and no DOM (`-84`). Detectors are independently enabled
through the configuration (`-18`).

## 8. Accessibility and language

Behaviour: `-89` to `-95`. Texts: `spectator.wmn.*` keys, French default, English translation (SYS-I18N). « HOME »,
« AWAY », tab names and codes stay unchanged in both languages (SYS-I18N-08).

### 8.1 French wording (proposed)

The draft has English examples only; the French strings below are proposed and to validate (D3). The English
presentation is the draft's, with HOME / AWAY in place of the example team names.

| Element | Français (proposed) | English (draft) |
|---|---|---|
| Feature, setting title | « Ce qui compte maintenant » | « What Matters Now » |
| Momentum Shift | « CHANGEMENT DE MOMENTUM » · « HOME a gagné 6 des 8 derniers points. » | « MOMENTUM SHIFT » · « HOME have won 6 of the last 8 points. » |
| Serving Run | « SÉRIE AU SERVICE » · « 4 points d'affilée au service de #7 Lopez. » | « SERVICE RUN » · « #7 Lopez has served 4 consecutive HOME points. » |
| Rotation to Watch | « ROTATION À SURVEILLER » · « HOME entre en P4 : +5 de différentiel de points aujourd'hui. » | « ROTATION TO WATCH » · « HOME enter P4: +5 point differential today. » |
| Player Hot Stretch | « JOUEUR À SUIVRE » · « #12 Martin : 3 points sur ses 3 dernières attaques saisies. » | « PLAYER TO WATCH » · « #12 Martin: 3 kills on the last 3 recorded attacks. » |
| Comeback | « RETOURNEMENT » · « HOME a effacé un retard de 5 points et égalisé à 22–22. » | « MATCH SHIFT » · « HOME have erased a 5-point deficit and tied the set at 22–22. » |
| Critical score | « BALLE DE SET » · « HOME mène 24–23 après 4 des 5 derniers rallyes. » ; « BALLE DE MATCH » · « HOME fait face à une balle de match à 23–24. » | « SET POINT » · « HOME lead 24–23 after winning 4 of the last 5 rallies. » ; « MATCH POINT » · « HOME face match point at 23–24. » |
| Performance Change | « CHANGEMENT DE RÉCEPTION » · « La réception positive de HOME est passée de 61 % à 42 % dans ce set. » | « RECEPTION CHANGE » · « HOME positive reception has dropped from 61% to 42% in this set. » |
| Actions | « Voir le contexte › », « Pourquoi ? », « Masquer ce repère » | « View context › », « Why? », « Dismiss » |
| Settings | « Afficher les repères en direct » ; « Fréquence des repères » : « Minimale », « Équilibrée », « Fréquente » | « Show live insights » ; « Insight frequency »: « Minimal », « Balanced », « Frequent » |

## 9. Acceptance and traceability

First slice built: `tests/unit/spectator-wmn.test.js` and `tests/spectator/test_wmn.py` cover it (rows marked « Built »); the other tests are planned. Test files follow the existing layout of `tests/`: pure rules
in `tests/unit/` (Node, `tests/unit/load-browser-scripts.js`), Spectator screens in `tests/spectator/` (Playwright,
`tests/support/spectator_support.py`), the reference match `statistics/data/match_record_reference.json` (the only reference, SYS-QA-13)
and fixtures for replays.

### 9.1 Traceability

| Requirement | Verified by |
|---|---|
| `UI-SPECTATOR-NOW-01`, `-02`, `-07` | Built: `tests/spectator/test_wmn.py::test_a_momentum_shift_is_a_quiet_line_under_the_set_bar_on_every_tab`, `::test_a_new_point_raises_the_insight_without_moving_the_page`. Planned `tests/spectator/test_insights.py`: an insight appears from the event stream; the other tabs keep their content; no tab, scroll or modal change when it appears. |
| `UI-SPECTATOR-NOW-03`, `-26` | Planned `tests/unit/spectator-insights.test.js`: a candidate below the threshold is discarded; `tests/spectator/test_insights.py`: no card without candidate. |
| `UI-SPECTATOR-NOW-04`, `-41`, `-70` | Planned `tests/unit/spectator-insights.test.js`: every number of a text is in its evidence; `tests/shared/test_html_escaping.py` (card escapes names). |
| `UI-SPECTATOR-NOW-05`, `-06`, `-71` | Manual: review of the keys `spectator.wmn.*` (no prediction, odds, advice, subjective label); no model call in the source. |
| `UI-SPECTATOR-NOW-08`, `-19` | Planned `tests/unit/spectator-insights.test.js`: score-only and Capture v1 fixtures give team-level insights only; AWAY never gets a player, rotation or performance insight. |
| `UI-SPECTATOR-NOW-09`, `-10`, `-13` to `-16` | Built: `tests/unit/spectator-wmn.test.js` (side-out, momentum and hysteresis, service run, comeback, lead change, set point, match point, deciding set). Planned `tests/unit/spectator-insights.test.js`: normal side-out sequence (no insight); 5–1 run; 5-point comeback; lead change; service run; set point and match point (25 / 15, two-point lead, sets won). |
| `UI-SPECTATOR-NOW-11`, `-12`, `-17` | Built: `tests/unit/spectator-wmn.test.js` (rotation and its sample, player series, reception with and without the sample); `tests/spectator/test_wmn.py::test_a_player_to_watch_from_the_reference_match_opens_follow_on_that_player`. Planned `tests/unit/spectator-insights.test.js`: rotation transitions and the 6-rally sample; player attack streak; performance change with sufficient and insufficient samples. |
| `UI-SPECTATOR-NOW-18` | Planned `tests/unit/spectator-insights.test.js`: a disabled detector raises nothing. |
| `UI-SPECTATOR-NOW-20`, `-21`, `-22` | Planned `tests/unit/spectator-insights.test.js`: replaying the same events gives the same candidates; presentation-only events run no detector. |
| `UI-SPECTATOR-NOW-23` to `-25` | Planned `tests/unit/spectator-insights.test.js`: formula and weights from the configuration, relevance bounded 0..100, persistence gate. |
| `UI-SPECTATOR-NOW-27`, `-75` | Built: `tools/wmn_replay.py` (replay of the recorded matches, counts per set and type; manual). Planned `tests/unit/spectator-insights.test.js`: every parameter read from `VolleySpectatorConfig.insights`; manual review: no threshold literal in the detectors or the page. |
| `UI-SPECTATOR-NOW-28` to `-36` | Built: `tests/unit/spectator-wmn.test.js` (policy tests). Planned `tests/unit/spectator-insights.test.js`: one primary insight, lifetimes, cooldown, duplicate suppression, hysteresis, priority classes and mapping, replacement margin, `CRITICAL` persistence. |
| `UI-SPECTATOR-NOW-37` to `-40` | Planned `tests/unit/spectator-insights.test.js`: fields, enumerations, structured evidence, source ids resolve to events of the document. |
| `UI-SPECTATOR-NOW-42`, `-47` | Planned `tests/spectator/test_insights.py`: the card shows type, message, « Voir le contexte › », « Pourquoi ? » with the evidence, and the dismiss button. |
| `UI-SPECTATOR-NOW-43` to `-45` | Planned `tests/spectator/test_insights.py`: each family opens its destination with its context; `FOCUS` and `PLAYER` fall back to an existing tab. |
| `UI-SPECTATOR-NOW-46`, `-48`, `-49` | Planned `tests/spectator/test_insights.py`: position of the card in the shell on every tab, no overlay on a video placeholder, no scroll shift; manual check with a Twitch iframe once UI-SPECTATOR-VIDEO exists. |
| `UI-SPECTATOR-NOW-50` | Built: `tests/spectator/test_wmn.py::test_a_dismissed_insight_stays_dismissed_after_a_rebuild`. Planned `tests/spectator/test_insights.py`: a dismissed insight stays dismissed after a rebuild; the next instance is shown. |
| `UI-SPECTATOR-NOW-51`, `-52` | Planned `tests/spectator/test_insights.py`: no card in replay, without archive or when « TERMINÉ »; end of set clears the insight. |
| `UI-SPECTATOR-NOW-53`, `-54` | Manual: two devices on the same match (UI-SPECTATOR-VIDEO Companion View): dismissal stays local; phone without video. |
| `UI-SPECTATOR-NOW-55` to `-59` | Planned `tests/unit/spectator-insights.test.js`: presentation time = `occurredAt` + offset, only presented events read, uncalibrated video hides the card, late insight without animation, explicit non-synchronised mode; manual check with a delayed video. |
| `UI-SPECTATOR-NOW-60` to `-63` | Planned `tests/unit/spectator-insights.test.js` and `tests/spectator/test_insights.py`: a corrected, voided or undone trigger event invalidates the insight at once and a replacement passes the normal rules (as `tests/spectator/test_timeline.py::test_t11_archive_correction_recomposes_last_point` for the rest of the view); `CORRECTION` events once SYS-SHARE exists. |
| `UI-SPECTATOR-NOW-64` | Manual: stale and reconnecting states of SYS-SHARE-17. |
| `UI-SPECTATOR-NOW-65` to `-69` | Planned `tests/unit/i18n.test.js` (existing: same keys and placeholders in both languages, every key used); `tests/spectator/test_insights.py`: French default, language switch re-renders the shown insight, « HOME » / « AWAY ». |
| `UI-SPECTATOR-NOW-72` to `-74`, `-76`, `-77` | Planned `tests/spectator/test_insights.py`: switch, profiles (threshold and cooldown) and reload; `tests/unit/storage.test.js`: keys defined once and unreadable value gives the default. |
| `UI-SPECTATOR-NOW-78` to `-81` | Planned `tests/unit/spectator-insights.test.js`: events and properties without personal data; manual review before any transmission (decision D4). |
| `UI-SPECTATOR-NOW-82` to `-88` | Planned: ESLint globals (`eslint.config.js`), `tests/capture/test_capture_regressions.py::test_pwa_cache_version_and_shell_assets` (assets); `tests/unit/` (Node without DOM); `tests/unit/spectator-insights.test.js` (detector contract, shared Coach module gives the same runs and rotations as `tests/unit/coach-insights.test.js`); manual review (header comment, no network). |
| `UI-SPECTATOR-NOW-89` to `-95` | Planned `tests/spectator/test_insights.py`: live region, label word and symbol, team colours, 44 px targets and keyboard, reduced motion, 360 / 390 / 768 / 1536 px without horizontal scroll, the four themes. |

### 9.2 Acceptance criteria (Draft §21)

| Criterion | Requirements |
|---|---|
| WMN produces an insight from the event stream. | `-01`, `-22` |
| No more than one primary insight is shown. | `-28` |
| Candidates below the threshold are not shown. | `-26` |
| Duplicate and cooldown rules prevent repetition. | `-30`, `-31`, `-32` |
| Insights expire when no longer relevant. | `-25`, `-29`, `-36` |
| Corrections invalidate incorrect insights. | `-60` to `-62` |
| The spectator can dismiss an insight and disable WMN. | `-50`, `-72`, `-73` |
| Selecting an insight opens a relevant context when available. | `-43` to `-45` |
| Every numeric claim derives from canonical match data; each insight has structured evidence. | `-04`, `-39` to `-41` |
| Insufficient samples prevent statistical insights; no fabricated performance. | `-19`, `-41` |
| WMN never obscures the video; it respects the presentation offset and never reveals a future score. | `-48`, `-55` to `-57` |
| WMN works on phone, tablet, desktop and in a Companion View without video; the experience stays usable. | `-49`, `-54`, `-94` |

### 9.3 Testing strategy (Draft §22)

- Unit tests: each detector against deterministic event sequences: a normal side-out sequence, a 5–1 run, a 5-point
  comeback, a service run, rotation transitions, a player attack streak, set point and match point, a corrected
  event, insufficient sample sizes.
- Replay tests: complete recorded Volley Horizon matches (the recorded match of `tests/data/` and fixtures) replayed
  through the engine; review the insights per set, the false-positive rate, the repetition rate, the insight
  lifetime, the relevance around set endings and whether a human reviewer finds each insight useful. The aim of the
  Balanced profile is a small number of high-value insights per set rather than one every few rallies; the exact
  frequency comes from replay testing and is not a product promise.
- Device tests: desktop Chrome, Edge and Safari; iPhone Safari; iPad Safari portrait and landscape; Android Chrome;
  Video-First and Companion configurations (the video ones once UI-SPECTATOR-VIDEO exists).

### 9.4 Impact on official specs

On implementation, these as-built specs are updated in the same commit (the draft deliberately adds behaviour they
do not have; where it does not contradict them, it aligns on them).

| Official spec | Update |
|---|---|
| UI-SPECTATOR | New requirement and section 7 elements for the WMN region of the shell (`-46`) and the header controls (`-77`); « Related specs » and the live / replay rule (`-51`) cross-referenced; UI-SPECTATOR-02 and -06 unchanged. |
| UI-SPECTATOR-SCORE | Cross-reference only: WMN reads the momentum window of UI-SPECTATOR-SCORE-04, -05 and `VolleySpectatorConfig.momentum`; UI-SPECTATOR-SCORE-01 (« exactly one score card then the momentum card ») stays true because the WMN card is in the shell, not in the tab (if D2 puts it in the SCORES tab, UI-SPECTATOR-SCORE-01 changes). |
| SYS-DATA | Section 6.1: keys `spectatorInsightsEnabled` and `spectatorInsightsFrequency` (`-76`), history row. |
| SYS-ARCH, SYS-PWA | Load order of `spectator.html` (SYS-ARCH-03), namespace (SYS-ARCH-05), `ASSETS` (SYS-PWA-02) for the new modules (`-82`). |
| SYS-I18N | Key prefix `spectator.wmn.*`; SYS-I18N-08 if the feature name stays in English (D3). |
| SYS-SEC, SYS-DATA-01 | SYS-SEC-03 (« sends no data over the network ») and SYS-DATA-01 change only if D4 accepts transmitting telemetry (`-78` to `-80`). |
| UI-COACH-INSIGHTS | « Source of truth » and « Related specs » when the run and rotation computations move to a shared module (`-83`); no requirement of UI-COACH-INSIGHTS changes if its behaviour is kept. |
| DOM-STATS | New derived indicators if implemented there: break-point run, comeback deficit, lead change, set point and match point (`-10`, `-13` to `-15`). |
| SYS-DESIGN | SYS-DESIGN-09: the Spectator tokens `--sp-*` cover the WMN card. |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-04 | First version on the spec template, from `VolleyLive What Matters Now – Spectator View.md` (proposal for implementation, replaced). Draft §1–§24 become sections 1 to 9 and requirements `-01` to `-95`; the English examples use HOME / AWAY and Pn (UI-SPECTATOR-08, README glossary); French wording added as proposed; aligned on UI-COACH-INSIGHTS, UI-SPECTATOR-SCORE, DOM-STATS, DOM-THRESHOLDS, SYS-JSON, SYS-DATA, SYS-ARCH, SYS-I18N, SYS-DESIGN and SYS-SEC. |
| 1.1 | 2026-12-15 | First slice built (phase 1, variant D): four detectors, relevance, policy, card; decisions D2, D5, D8, D9 taken; deviations at the top of this document; traceability rows marked « Built ». |
| 1.2 | 2026-12-15 | Phase 2 built (rotation, player, reception) and D1 switch; note at the top. |
| 1.3 | 2026-12-16 | First tuning on replays (note at the top): set point run, set won, cooldown per type and team 6 min, story family, large lead (`-09`, `-10`, `-15`, `-30`, `-31`); `tools/wmn_replay.py`. |
| 1.4 | 2026-12-17 | `-68`: a HOME player is « #n » only while the video is on (UI-SPECTATOR-VIDEO-17). |

### Decisions to confirm

- D1 — Settings (REQ1): the draft's switch and frequency profiles are configuration; the Coach View configuration was
  removed by REQ1 as too complicated during a match. Keep both, keep the switch only (Balanced fixed), or none? And
  « for the session » or stored on the device (`-72` to `-77`)?
- D2 — Placement: a region of the shell visible on every tab (`-46`, proposed), or a card in the SCORES tab (which
  changes UI-SPECTATOR-SCORE-01).
- D3 — Names: the feature « Ce qui compte maintenant », the French « repère », the French strings of section 8.1
  and whether the feature name stays in English like SCORES / TIMELINE (SYS-I18N-08).
- D4 — Telemetry (`-78` to `-81`): the application as built sends nothing (SYS-SEC-03); transmit or keep local, and
  the privacy review (SYS-SHARE-15) first.
- D5 — Live set only (`-51`): no card in replay or when the match is « TERMINÉ ».
- D6 — Uncalibrated video hides the card (`-57`) and the explicit non-synchronised Companion mode (`-59`), to align
  with UI-SPECTATOR-VIDEO.
- D7 — HOME-only player, rotation and performance insights (`-08`): the opponent's players are not recorded; the
  draft's examples about both teams are limited to team-level insights.
- D8 — Presentation priority mapping (`-34`) and `CRITICAL` persistence (`-36`), added to the draft.
- D9 — Examples use HOME / AWAY instead of team names (`-68`), as the other Spectator tabs do.
- D10 — « Focus » is not in the Spectator View as built: keep it as a target destination or drop it (`-43`, `-45`).
