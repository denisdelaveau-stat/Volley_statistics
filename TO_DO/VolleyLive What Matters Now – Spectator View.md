# VolleyLive Specification
## What Matters Now for Spectator View

**Document status:** Proposal for implementation  
**Language:** English  
**Feature:** What Matters Now  
**Primary target:** Spectator View  
**Principle:** Show the spectator the single most relevant match insight at the moment it becomes useful.

---

## 1. Purpose

What Matters Now (WMN) is a live contextual-intelligence layer for VolleyLive Spectator View.

It answers one question:

> **What is important in the match right now, and why?**

WMN must not become another statistics dashboard. VolleyLive continuously evaluates the canonical live event stream, identifies noteworthy match situations, ranks candidate insights, and surfaces only the most relevant insight when its relevance is high enough.

The spectator remains free to ignore the insight and continue watching the match.

---

## 2. Product Positioning

WMN complements existing VolleyLive capabilities rather than replacing them.

- **Timeline:** what happened.
- **Momentum:** how the balance of the match is evolving.
- **Score Evolution:** how the score developed.
- **Focus:** deeper exploration of a selected topic/context.
- **Follow a Player:** personalized monitoring of a selected player.
- **What Matters Now:** what deserves the spectator's attention at this exact moment.

### Core distinction

WMN is **system-driven**. The spectator does not have to choose a metric before receiving the insight.

WMN should be able to hand off to Focus or another relevant VolleyLive view when the spectator asks for more detail.

---

## 3. Goals

1. Make a volleyball match easier to understand for spectators without requiring statistical expertise.
2. Surface meaningful changes while they are happening.
3. Reduce the need to inspect multiple charts and statistics.
4. Explain an insight with transparent, factual evidence.
5. Work with and without live video.
6. Remain useful on phone, tablet, desktop, and Companion View.
7. Reuse the existing VolleyLive event model and derived metrics.

---

## 4. Non-Goals

V1 shall not:

- Predict the winner of the match.
- Generate betting probabilities or odds.
- Produce tactical recommendations for the coach.
- Replace Focus.
- Replace Timeline, Momentum, Score Evolution, or standard statistics.
- Generate an insight for every rally.
- Invent explanations that are not supported by captured data.
- Require AI/LLM-generated text to operate.

---

## 5. UX Principle: Signal, Not Noise

The defining WMN rule is:

> **No insight is better than an unimportant insight.**

At most **one primary WMN insight** is active at a time.

WMN must use:

- a configurable minimum relevance threshold;
- cooldown rules;
- duplicate suppression;
- insight expiry;
- priority handling for important score states.

Initial recommended defaults:

```text
minimumRelevanceScore = 70 / 100
normalInsightMinLifetime = 12 s
normalInsightMaxLifetime = 30 s
sameInsightTypeCooldown = 45 s
maximumSimultaneousPrimaryInsights = 1
```

These values are configuration defaults and must be tuned using real match data.

---

## 6. Initial Insight Families

### 6.1 Momentum Shift

Detect a significant short-term change in point flow.

Example:

> **MOMENTUM SHIFT**  
> Tigers have won 5 of the last 6 points.

Candidate evidence:
- last N rallies;
- run length;
- lead regained;
- point differential over the recent window.

### 6.2 Serving Run

Detect sustained scoring during one service turn.

Example:

> **SERVICE RUN**  
> #7 Lopez has served 4 consecutive Falcons points.

### 6.3 Rotation to Watch

Identify a rotation currently entering play whose performance in the current match is materially different from the team's match baseline.

Example:

> **ROTATION TO WATCH**  
> Falcons enter Rotation 4: +5 point differential today.

Only show this when sample size is sufficient. V1 recommended minimum: **6 completed rallies involving that rotation**, configurable.

### 6.4 Player Hot Stretch

Detect a clearly supported short-term offensive or serving contribution.

Example:

> **PLAYER TO WATCH**  
> #12 Martin: 3 kills on the last 3 recorded attacks.

Do not label players with subjective terms such as "unstoppable" or "struggling" unless a later product policy explicitly defines objective conditions and wording.

### 6.5 Comeback / Lead Change

Example:

> **MATCH SHIFT**  
> Tigers have erased a 5-point deficit and tied the set at 22–22.

### 6.6 Critical Score Context

Examples:

> **SET POINT**  
> Falcons lead 24–23 after winning 4 of the last 5 rallies.

> **MATCH POINT**  
> Tigers face match point at 23–24.

The score state itself may always be shown by the normal scoreboard. WMN should appear only if there is useful additional context.

### 6.7 Performance Change

Show a material change from an earlier match period only when the denominator is statistically meaningful.

Example:

> **RECEPTION CHANGE**  
> Falcons positive reception has dropped from 61% to 42% in this set.

The metric definition and minimum sample size must be explicit in the implementation.

---

## 7. Candidate Generation

After each canonical event that can materially affect match state, WMN evaluates insight detectors.

Conceptual flow:

```text
Canonical Event
      ↓
Update Match State
      ↓
Update Derived Metrics
      ↓
Run WMN Detectors
      ↓
Candidate Insights
      ↓
Relevance Scoring
      ↓
Priority / Cooldown / Duplicate Rules
      ↓
Publish or Keep Silent
```

WMN should not run expensive computations for presentation-only events that cannot change any detector input.

---

## 8. Relevance Scoring

Every candidate returns a normalized score from **0 to 100**.

Recommended scoring dimensions:

| Dimension | Purpose |
|---|---|
| Magnitude | How large is the observed effect? |
| Recency | Is it happening now? |
| Match importance | Is the score/set situation important? |
| Statistical confidence | Is there enough data behind the observation? |
| Novelty | Has the spectator already seen this information? |
| Persistence | Is the condition still true? |

Example conceptual formula:

```text
relevance =
    magnitude        * 0.25
  + recency          * 0.20
  + matchImportance  * 0.25
  + confidence       * 0.15
  + novelty          * 0.15
```

Weights are product configuration, not permanent constants.

A candidate below the active threshold is discarded from presentation.

---

## 9. Priority and Replacement Rules

Recommended priority classes:

1. **Critical score context**
2. **Major comeback / lead change**
3. **Strong momentum shift**
4. **Rotation context**
5. **Player or service streak**
6. **Performance change**

A new candidate replaces the current insight only when:

- the existing insight has expired; or
- the new candidate is a higher priority class; or
- the new candidate exceeds the active candidate by a configurable relevance margin.

Recommended initial replacement margin: **+15 points**.

---

## 10. Insight Data Model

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
  rotation?: number;

  titleKey: string;
  messageKey: string;
  evidence: InsightEvidence[];

  targetView?: 'FOCUS' | 'TIMELINE' | 'MOMENTUM' | 'SCORE_EVOLUTION' | 'PLAYER';
  targetContext?: Record<string, string | number>;

  createdAt: string;
  validFrom: string;
  expiresAt: string;
  videoPresentationAt?: string;
}
```

Evidence shall remain structured so presentation text can be localized and regenerated without recomputing the insight.

---

## 11. Evidence and Explainability

Every insight must be traceable to factual VolleyLive data.

Example:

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

The UI may expose a short **Why?** or **View context** action.

WMN must never fabricate statistics to make an insight more engaging.

---

## 12. Spectator View Presentation

### 12.1 Video-First Mode

WMN appears as a compact, non-obstructive card **outside the Twitch video iframe**.

Example:

> 🔥 **Momentum Shift**  
> Tigers have won 5 of the last 6 points.  
> **View context ›**

The card must not permanently reduce the video area solely because WMN is active.

### 12.2 Data-Only Spectator View

Place WMN close to the live score and current match context, before secondary analytics.

### 12.3 Expanded Context

Selecting **View context** opens the most relevant existing VolleyLive view.

Examples:

- Momentum Shift → Momentum
- Rotation to Watch → Focus with rotation context
- Player Hot Stretch → player context / Focus
- Comeback → Timeline or Score Evolution

WMN should pass context so the destination opens at the relevant team/player/rotation/time range.

### 12.4 Dismissal

The spectator can dismiss the active insight.

Dismissal suppresses that insight instance, not the entire WMN feature.

Provide a separate setting to disable WMN for the session.

---

## 13. Companion View

WMN is particularly suitable for Companion View.

Example configuration:

- Tablet: Twitch video almost full screen.
- Phone: WMN + Timeline.

Both devices subscribe to the same `matchId`, but WMN interaction state is device-local.

An insight dismissed on the phone does not need to disappear from the tablet in V1.

---

## 14. Video Synchronization

When a spectator is watching delayed Twitch video, WMN must align with what the spectator is seeing, not with the undisplayed real-time rally.

If VolleyLive uses a presentation buffer/offset:

```text
canonicalInsightTime + videoOffset = spectatorPresentationTime
```

The same presentation policy used for Timeline, Momentum, and Score Evolution should be applied to WMN.

Without reliable synchronization, WMN must avoid revealing future score information relative to the video image.

Data-only Companion View may optionally run at true live time if the user explicitly chooses a non-video-synchronized mode.

---

## 15. Corrections and Event Revisions

If an event is corrected:

1. recompute affected match state;
2. invalidate insights whose evidence is no longer true;
3. recompute candidates from the corrected state;
4. publish replacement insight only if it passes normal thresholds.

An invalid insight must not remain visible until its normal expiry.

---

## 16. Localization and Wording

Insight generation should use structured templates in V1.

Example:

```text
key: WMN_COMEBACK_TIED
params:
  teamName: Tigers
  deficit: 5
  homeScore: 22
  awayScore: 22
```

English presentation:

> Tigers have erased a 5-point deficit and tied the set at 22–22.

This design supports later localization without modifying detector logic.

A generative language model may later rewrite presentation copy, but generated wording must never introduce new factual claims beyond the structured evidence.

---

## 17. Settings

Spectator settings:

```text
What Matters Now
[x] Show live insights

Insight frequency
( ) Minimal
(x) Balanced
( ) Frequent
```

Recommended V1 default: **Balanced**.

Frequency changes thresholds/cooldowns, not underlying match data.

Example starting policy:

```text
Minimal:   threshold 82, cooldown 75 s
Balanced:  threshold 70, cooldown 45 s
Frequent:  threshold 60, cooldown 25 s
```

These values require validation against recorded matches before production tuning is final.

---

## 18. Analytics / Telemetry

Recommended product events:

```text
wmn_insight_presented
wmn_insight_opened
wmn_insight_dismissed
wmn_destination_opened
wmn_disabled
wmn_frequency_changed
```

Recommended properties:

```text
matchId
insightType
relevanceScore
priority
setNumber
scoreState
presentationMode
hasVideo
companionMode
timeVisibleMs
```

Success should be measured by useful engagement, not by maximizing the number of cards shown.

---

## 19. Technical Architecture

Recommended implementation:

```text
Canonical VolleyLive Event Stream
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
 Policy Engine
 threshold / cooldown /
 priority / duplication
              │
              ▼
      Active WMN Insight
              │
      ┌───────┴────────┐
      ▼                ▼
 Spectator View   Companion View
```

Where possible, detectors should be deterministic and unit-testable.

---

## 20. Suggested V1 Detector API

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
```

Detectors should be independently enabled/disabled through configuration.

---

## 21. Acceptance Criteria

### Functional

- WMN can produce an insight from the canonical event stream.
- No more than one primary insight is displayed simultaneously.
- Candidates below the configured relevance threshold are not presented.
- Duplicate/cooldown rules prevent repetitive messages.
- Insights expire when no longer relevant.
- Event corrections invalidate incorrect insights.
- The spectator can dismiss an insight.
- The spectator can disable WMN for the session.
- Selecting an insight opens a relevant VolleyLive context when available.

### Data integrity

- Every numeric claim is derived from canonical match data.
- Each insight contains structured evidence.
- Insufficient sample size prevents applicable statistical insights.
- No fabricated or inferred player performance is presented as fact.

### Video

- WMN never obscures the Twitch iframe.
- Video-synchronized WMN respects the configured video presentation offset.
- WMN does not reveal a future score while the spectator is watching an earlier delayed video state.

### Responsive

- WMN works on phone, tablet, and desktop.
- WMN can run in Companion View without video.
- The primary match and video experience remains usable when the card is displayed.

---

## 22. Testing Strategy

### Unit tests

Test each detector against deterministic event sequences:

- normal side-out sequence;
- 5–1 run;
- 5-point comeback;
- service run;
- rotation transitions;
- player attack streak;
- set point and match point;
- corrected event;
- insufficient sample sizes.

### Replay tests

Replay complete recorded VolleyLive matches through the WMN engine.

Review:

- insights per set;
- false-positive rate;
- repetitive insight rate;
- insight lifetime;
- relevance around set endings;
- whether a human reviewer considers each surfaced insight useful.

A practical tuning target for Balanced mode is **a small number of high-value insights per set rather than an insight every few rallies**. Exact production frequency should be set from replay testing, not hard-coded as a product promise.

### Device tests

Validate:

- desktop Chrome/Edge/Safari;
- iPhone Safari;
- iPad Safari portrait/landscape;
- Android Chrome;
- Video-First and Companion configurations.

---

## 23. Implementation Phases

### Phase 1: Deterministic WMN MVP

Implement four detectors:

1. Momentum Shift
2. Serving Run
3. Comeback / Lead Change
4. Critical Score Context

Add ranking, threshold, cooldown, one active insight, dismiss, and basic Spectator View card.

### Phase 2: Volleyball Context

Add:

- Rotation to Watch
- Player Hot Stretch
- Performance Change
- contextual navigation into Focus, Timeline, Momentum, and Score Evolution

### Phase 3: Video and Companion Integration

Add:

- video presentation offset;
- Companion View presentation;
- deep-link context;
- cross-device consistency of underlying insight state.

### Phase 4: Tuning

Use recorded match replays and telemetry to tune:

- thresholds;
- detector weights;
- minimum sample sizes;
- cooldowns;
- wording;
- frequency profiles.

---

## 24. Product Principle

WMN should not try to prove that VolleyLive knows everything about the match.

It should prove that VolleyLive knows **when one piece of information is worth the spectator's attention**.

> **Timeline tells you what happened. Momentum shows you the flow. Focus lets you investigate. What Matters Now tells you where to look next.**
