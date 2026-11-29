# VolleyLive Spectator Timeline Audio and Visual Effects Specification

**Version:** 1.0  
**Status:** Approved implementation baseline  
**Scope:** Spectator View timeline, Activity Focus players only

## 1. Purpose
This specification defines four synchronized audio and visual cues for live point events in VolleyLive Spectator View: **KILL, ACE, BLOCK, and FAULT**. The feature makes important actions by selected Activity Focus players immediately recognizable without disturbing timeline readability.

## 2. Validated Product Rules
1. Effects apply only to the configured VolleyLive team.
2. The event must reference a player whose `activityFocus` value is `true` at event-processing time.
3. KILL, ACE, BLOCK, and FAULT each have a distinct sound and visual signature.
4. FAULT is red and uses the `✕` icon.
5. CONTINUE never produces audio or animation.
6. Opponent events never produce audio or animation.
7. Historical, replayed, duplicated, reconnect, and backfill events never produce effects.
8. The `SOUND ON/OFF` control is a master audio switch. Visual effects stay enabled when sound is off.
9. The user sound preference is persisted locally.
10. A reduced-motion OS preference must suppress motion while preserving a short color/status indication.

## 3. Event Eligibility
An event is eligible only when all conditions are true:

```text
sound/visual candidate =
  live event
  AND not previously processed
  AND pointWinnerTeamId == configuredOurTeamId
  AND playerId is present
  AND referenced player.activityFocus == true
  AND action IN {KILL, ACE, BLOCK, FAULT}
```

`CONTINUE`, events with no player, and team-only events are silent and static.

## 4. Visual Language
| Action | Icon | Primary color | Motion | Duration | Intent |
|---|---|---|---|---:|---|
| KILL | 💥 | Orange/red `#FF6C35` | Fast scale impact and glow | 1.2 s | Offensive impact |
| ACE | ⚡ | Electric blue `#35C9FF` | Double flash | 1.2 s | Sudden, clean scoring action |
| BLOCK | 🧱 | Violet `#9674FF` | Vertical compression and rebound | 1.2 s | Heavy net impact |
| FAULT | ✕ | Red `#FF3E4D` | Short horizontal shake | 1.2 s | Error/fault state |

The animation is applied to the existing timeline card. It must not move surrounding cards, open a modal, cover the score, or alter timeline scroll position.

## 5. Audio Assets
The package includes original synthetic WAV cues at **44.1 kHz, 16-bit, mono**. They are implementation placeholders suitable for prototype and internal use.

| File | Recommended gain | Approx. duration |
|---|---:|---:|
| `kill.wav` | 0.40 | 0.52 s |
| `ace.wav` | 0.40 | 0.62 s |
| `block.wav` | 0.40 | 0.58 s |
| `fault.wav` | 0.40 | 0.50 s |

Do not normalize cues independently after integration without a listening test. Peak output should remain conservative to avoid clipping when streamed with commentary or arena audio.

## 6. Sound Control
- Label must explicitly show `SOUND ON` or `SOUND OFF`.
- Use `aria-pressed` and an accessible name.
- Persist under `volleylive.spectator.soundEnabled`.
- Default is ON when no preference exists.
- Browser autoplay rejection must not block visual feedback or generate a user-facing error.
- The first explicit user interaction with the control can be used to unlock audio playback.

## 7. Synchronization and Deduplication
The client must deduplicate by canonical `event.id`, not by player, score, action, or timestamp. Mark the current history as processed before subscribing to live events. On reconnect:
1. restore the timeline,
2. mark restored event IDs as processed,
3. subscribe to the live stream,
4. trigger effects only for IDs first observed on that live subscription.

For rapid events, each new eligible event may restart the associated player card animation. Audio should restart from `currentTime = 0`. If multiple eligible events arrive within 150 ms, process in canonical sequence order; do not combine actions.

## 8. Data Contract
```ts
type PointAction = "KILL" | "ACE" | "BLOCK" | "FAULT" | "CONTINUE";
interface SpectatorEvent {
  id: string;
  action: PointAction;
  pointWinnerTeamId: string;
  playerId?: string;
  receivedAt: string;       // ISO 8601
  isHistorical?: boolean;
}
interface PlayerView {
  id: string;
  activityFocus: boolean;
}
```

The Activity Focus state is authoritative at the moment the live event is processed. Changing focus later must not replay old events.

## 9. Integration Sequence
1. Copy `public/sounds/*.wav` to the application's public sound directory.
2. Import `types.ts`, `effectController.ts`, and `effects.css`.
3. Call `preloadEffects()` once after Spectator View mounts.
4. After initial timeline hydration, call `markHistoryProcessed(history.map(e => e.id))`.
5. For each newly received canonical event, call `qualify(event, ourTeamId, players)`.
6. If it returns an action, call `playEffect(event, action, animateCard)`.
7. `animateCard` adds `vl-effect-${action.toLowerCase()}` to the card for 1,200 ms and renders the matching icon overlay.
8. Wire the sound toggle to `setSoundEnabled()`.

## 10. Acceptance Tests
| ID | Scenario | Expected result |
|---|---|---|
| A01 | Focus player scores KILL for our team | Orange KILL animation and kill sound |
| A02 | Focus player scores ACE for our team | Blue ACE animation and ace sound |
| A03 | Focus player scores BLOCK for our team | Violet BLOCK animation and block sound |
| A04 | Focus player generates FAULT event for our team | Red ✕ animation and fault sound |
| A05 | Focus player receives CONTINUE | No sound and no animation |
| A06 | Non-focus teammate scores | No sound and no animation |
| A07 | Opponent scores | No sound and no animation |
| A08 | Eligible event with SOUND OFF | Visual only |
| A09 | Historical eligible event loaded on entry | No sound and no animation |
| A10 | Same event ID received twice | Effect occurs once |
| A11 | Reconnect returns old timeline events | No replay |
| A12 | `prefers-reduced-motion: reduce` | No movement; accessible state indication remains |
| A13 | Audio playback rejected by browser | Visual still works; no crash |
| A14 | Player ID missing or unknown | No effect; event remains visible normally |

## 11. Performance and Accessibility
- Preload only four audio files.
- Avoid layout-changing CSS properties during animation.
- Keep animation work to transform, opacity, background, border, and shadow.
- Maintain at least WCAG 2.1 AA text contrast for persistent text.
- Do not use color as the only identifier: always include the action icon and label.
- Status updates should use a polite `aria-live` region in the simulator, but production live events should avoid excessive screen-reader announcements unless enabled by the user.

## 12. Package Contents
```text
public/sounds/                 Four WAV cues
src/spectator-effects/         TypeScript controller, types, and CSS
 demo/spectator-effects-simulator.html
 docs/SPECTATOR_EFFECTS_SPEC.md
 README.md
```
