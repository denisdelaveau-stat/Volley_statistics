# UI-SPECTATOR-NOW — What Matters Now: what is not built yet

| Field | Value |
|---|---|
| Status | Draft: tasks not done. Phases 1 and 2 and the first tuning are built and specified in `UI-SPECTATOR-16` ([docs/specs/UI-SPECTATOR.md](../docs/specs/UI-SPECTATOR.md)) |
| Version | 1.5 |
| Last review | 2026-12-20 |
| Related specs | UI-SPECTATOR (`-16`), UI-SPECTATOR-VIDEO, UI-COACH-INSIGHTS, SYS-SHARE-17 |

The requirements below keep the numbers of the draft (version 1.4, in the git history, with the full text of the
built ones, the policy defaults and the wording); they move to UI-SPECTATOR when built.

## 1. Phases left

| Phase | Content |
|---|---|
| 3. Video and Companion | Presentation offset with the video, Companion View, deep-link context, consistency across devices (`-48`, `-53` to `-59`). |
| 4. Tuning | Confirm the thresholds on recorded matches with real times (`tools/wmn_replay.py`); frequency profiles (`-74`, `-75`); telemetry if decided (`-78` to `-81`). |
| Other | `CORRECTION` events of the live stream (`-63`; archive corrections are applied); stale-feed state (`-64`); the service run shared with the Coach View engine (`-83`). |

## 2. Requirements not built

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-NOW-48` | With a video, the card is outside the video iframe and never overlays it; it never permanently reduces the video area because an insight is active, and its appearance and removal do not move the scroll position. | Draft §12.1; UI-SPECTATOR-VIDEO (no Volley Horizon overlay over the iframe) |
| `UI-SPECTATOR-NOW-53` | In a Companion View the devices share the match (`matchId`) and the same insights, but the interaction state (dismissal, switch, frequency) is local to each device: an insight dismissed on the phone stays shown on the tablet in V1. | Draft §13; UI-SPECTATOR-VIDEO (Companion synchronisation) |
| `UI-SPECTATOR-NOW-54` | WMN runs in a Companion View without video (for example tablet: video, phone: WMN + TIMELINE). | Draft §13, §21 |
| `UI-SPECTATOR-NOW-55` | With a calibrated video, an insight is presented at the presentation time of its trigger event, `displayAt = occurredAt + synchronizationOffsetMs`, never before; this time is kept in `videoPresentationAt` and the match data model is not changed by the delay. | Draft §14; UI-SPECTATOR-VIDEO (presentation time) |
| `UI-SPECTATOR-NOW-56` | The detectors read only the events already presented, so an insight never reveals a score or a point that the spectator has not yet seen in the video. | Draft §14 |
| `UI-SPECTATOR-NOW-57` | When a video is shown without a reliable synchronisation (no calibrated offset), the card is hidden. | Draft §14 (« must avoid revealing future score information ») |
| `UI-SPECTATOR-NOW-58` | An insight that becomes due late is shown without a long animation, as late events in UI-SPECTATOR-VIDEO. | UI-SPECTATOR-VIDEO (late events) |
| `UI-SPECTATOR-NOW-59` | A data-only Companion View can run at true live time when the spectator explicitly chooses a non-video-synchronised mode. | Draft §14 |
| `UI-SPECTATOR-NOW-63` | A correction is read the same way from the archive as built (the event keeps its place and changes its `status`, `VOIDED` events are excluded, SYS-JSON-04) and from the live stream of the target (appended `CORRECTION` events, applied in `sequenceNumber` order, SYS-SHARE-05, -20). | SYS-JSON-04, SYS-SHARE-05 |
| `UI-SPECTATOR-NOW-64` | While the source is `STALE` or `RECONNECTING` (SYS-SHARE-17), no new insight is raised; the shown one expires normally. | SYS-SHARE-17 (target); UI-SPECTATOR-FOLLOW (no alert on a stale feed) |
| `UI-SPECTATOR-NOW-74` | Insight frequency is « Minimale », « Équilibrée » (default) or « Fréquente »; it changes the threshold and the cooldown only, never the match data: Minimal threshold 82 and cooldown 75 s, Balanced 70 and 45 s, Frequent 60 and 25 s. | Draft §17; decision D1 |
| `UI-SPECTATOR-NOW-75` | The profile values are configuration (`VolleySpectatorConfig.insights.profiles`) to validate on recorded matches before production tuning is final. | Draft §17, §22 |
| `UI-SPECTATOR-NOW-78` | The product events are `wmn_insight_presented`, `wmn_insight_opened`, `wmn_insight_dismissed`, `wmn_destination_opened`, `wmn_disabled` and `wmn_frequency_changed`. | Draft §18 |
| `UI-SPECTATOR-NOW-79` | Their properties are `matchId`, `insightType`, `relevanceScore`, `priority`, `setNumber`, `scoreState`, `presentationMode`, `hasVideo`, `companionMode` and `timeVisibleMs`; no player name or other personal data. | Draft §18; SYS-SHARE-15 |
| `UI-SPECTATOR-NOW-80` | The application as built sends no data over the network (SYS-DATA-01, SYS-SEC-03): the events are not transmitted until the owner decides D4 and the privacy review of SYS-SHARE-15 is done; until then they are not recorded outside the page. | SYS-SEC-03 |
| `UI-SPECTATOR-NOW-81` | Success is measured by useful engagement (insights opened and dismissed per insight presented), never by maximising the number of cards shown. | Draft §18 |
| `UI-SPECTATOR-NOW-83` | The run, rotation and rally-model computations used by both WMN and UI-COACH-INSIGHTS are implemented once in a shared pure module, not copied; the Coach behaviour does not change. | SYS-SHARE-22 (same principle); UI-COACH-INSIGHTS |
| `UI-SPECTATOR-NOW-64` | Manual: stale and reconnecting states of SYS-SHARE-17. |

## 3. Missing tests

The built part is tested by `tests/unit/spectator-wmn.test.js` and `tests/spectator/test_wmn.py`. Planned in the draft
and not written: a disabled detector raises nothing (`-18`); a replay of the same events gives the same candidates
(`-20` to `-22`); every number of a text is in its evidence (`-04`, `-41`); fields and source ids of an insight resolve
to the document (`-37` to `-40`).

## 4. Decisions to confirm

- D3 — Names: the feature « Ce qui compte maintenant », the French « repère », the French strings of section 8.1
  and whether the feature name stays in English like SCORES / TIMELINE (SYS-I18N-08).
- D4 — Telemetry (`-78` to `-81`): the application as built sends nothing (SYS-SEC-03); transmit or keep local, and
  the privacy review (SYS-SHARE-15) first.
- D6 — Uncalibrated video hides the card (`-57`) and the explicit non-synchronised Companion mode (`-59`), to align
  with UI-SPECTATOR-VIDEO.
- D10 — « Focus » is not in the Spectator View as built: keep it as a target destination or drop it (`-43`, `-45`).
