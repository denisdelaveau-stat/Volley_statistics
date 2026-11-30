# VolleyLive Voice Sequence Capture Specification

**Version:** 1.0  
**Status:** Implementation Specification  
**Feature:** Push-to-Talk Voice Capture  
**Target users:** Coaches and scouts performing live match capture  

---

## 1. Purpose

Voice Sequence Capture provides a fast, hands-light method for entering volleyball events into VolleyLive.

The operator presses and holds a Push-to-Talk control, speaks one structured command, and releases the control at the end of the utterance. VolleyLive then recognizes, parses, validates, and records the event.

The command structure is intentionally limited to:

```text
PLAYER NUMBER + ACTION + STATUS
```

Examples:

```text
12 attack kill
7 serve ace
5 block positive
3 reception perfect
8 serve fault
```

The objective is not to support conversational speech. The objective is to provide a predictable and efficient capture method suitable for noisy courtside environments.

---

## 2. Core UX Principle

> One press, three spoken elements, one volleyball event.

The standard interaction is:

```text
PRESS AND HOLD
      ↓
SPEAK: NUMBER + ACTION + STATUS
      ↓
RELEASE
      ↓
RECOGNIZE AND VALIDATE
      ↓
DISPLAY RESULT FOR 2 SECONDS
      ↓
ADD CANONICAL EVENT TO THE CURRENT RALLY
```

Voice Capture must generate exactly the same canonical VolleyLive event as Touch Capture or Physical Controller Capture.

Voice Capture is an input method. It must not introduce a separate event model, status model, or statistical processing path.

---

## 3. Push-to-Talk Interaction

### 3.1 Start recording

Audio capture starts when the operator presses the Push-to-Talk control.

Recommended input events:

```text
pointerdown
touchstart
controller-specific press event, if supported later
```

While the control is held:

- the microphone is active;
- the interface displays a clear `LISTENING` state;
- the Push-to-Talk control displays its pressed state;
- an optional audio-level indicator or waveform may be displayed;
- an optional live transcription may be displayed;
- the interface must remain responsive.

### 3.2 End recording

Audio capture stops immediately when the operator releases or cancels the control.

Recommended input events:

```text
pointerup
pointercancel
touchend
touchcancel
```

Releasing the button explicitly means that the spoken command is complete. VolleyLive must not wait for automatic silence detection before processing the command.

### 3.3 Press cancellation

If the pointer or touch interaction is cancelled before a usable recording exists:

- recording must stop;
- no event must be created;
- the UI must return to the `IDLE` state;
- no error overlay is required unless an actual recognition attempt was made.

---

## 4. Voice Command Grammar

### 4.1 Canonical grammar

```text
<PLAYER_NUMBER> <ACTION> <STATUS>
```

All three components are mandatory in Version 1.

### 4.2 Order

The order is fixed:

1. player number;
2. action;
3. status.

The following command is valid:

```text
12 attack kill
```

The following alternatives are not required in Version 1:

```text
attack 12 kill
kill attack 12
number 12 makes a kill
```

A strict order reduces ambiguity, improves recognition speed, and helps operators develop muscle memory.

---

## 5. Player Number

The first command component identifies the player using the jersey number.

Recommended accepted range:

```text
0 to 99
```

The recognition layer should accept numeric and spoken-number results.

Examples:

```text
7
seven
12
twelve
23
twenty-three
```

All accepted forms must be normalized to an integer:

```json
{
  "playerNumber": 12
}
```

### 5.1 Roster validation

The recognized number must correspond to a player in the active match roster.

If the recognized number is not present:

```text
PLAYER 97 NOT FOUND
```

VolleyLive must not:

- select the closest jersey number;
- silently associate the command with another player;
- create an event with an unknown player;
- modify the active roster automatically.

No event is created until the command contains a valid player reference.

---

## 6. Actions

The initial voice vocabulary must map to the existing VolleyLive action model.

Recommended canonical actions:

| Spoken value | Canonical value |
|---|---|
| `serve` | `SERVE` |
| `reception` | `RECEPTION` |
| `set` | `SET` |
| `attack` | `ATTACK` |
| `block` | `BLOCK` |
| `defence` | `DEFENCE` |
| `free ball` | `FREE_BALL` |

Optional recognition aliases may be supported internally when they improve recognition accuracy.

Examples:

| Alias | Canonical value |
|---|---|
| `spike` | `ATTACK` |
| `hit` | `ATTACK` |
| `receive` | `RECEPTION` |
| `defense` | `DEFENCE` |

The application UI and onboarding should teach the canonical vocabulary rather than the aliases.

---

## 7. Status

The final command component identifies the result or quality of the action.

Examples:

```text
12 attack kill
7 serve ace
7 serve fault
4 reception perfect
4 reception positive
11 attack error
8 block kill
```

Example normalized output:

```json
{
  "playerNumber": 12,
  "action": "ATTACK",
  "status": "KILL"
}
```

The accepted statuses must be derived from the canonical VolleyLive action and status definitions. Voice Capture and Manual Capture must use the same identifiers.

### 7.1 Action-status compatibility

The parser must validate that the recognized status is allowed for the recognized action.

Conceptual structure:

```typescript
const VALID_STATUS_BY_ACTION = {
  SERVE: [],
  RECEPTION: [],
  SET: [],
  ATTACK: [],
  BLOCK: [],
  DEFENCE: [],
  FREE_BALL: []
};
```

An impossible action-status combination must be rejected even when all words have been recognized with high confidence.

---

## 8. Recognition and Processing Pipeline

```text
Push-to-Talk pressed
        ↓
Microphone recording starts
        ↓
Operator speaks one command
        ↓
Push-to-Talk released
        ↓
Microphone recording stops
        ↓
Speech-to-text processing
        ↓
Vocabulary normalization
        ↓
Structured command parsing
        ↓
Roster and action-status validation
        ↓
Canonical VolleyLive event creation
        ↓
2-second validated-result overlay
        ↓
Match engine, statistics, Coach View and Spectator View
```

The recognition pipeline must run asynchronously and must not block the main capture interface.

---

## 9. Normalized Command Model

Recommended parsed-command interface:

```typescript
interface VoiceCommand {
  playerNumber: number;
  action: VolleyballAction;
  status: ActionStatus;
  confidence: number;
  rawTranscript: string;
}
```

Example:

```text
Raw transcript: "twelve attack kill"
```

Normalized command:

```json
{
  "playerNumber": 12,
  "action": "ATTACK",
  "status": "KILL",
  "confidence": 0.94,
  "rawTranscript": "twelve attack kill"
}
```

---

## 10. Vocabulary Normalization

A dedicated normalization layer must be placed between the Speech-to-Text service and the command parser.

Examples:

```typescript
normalizePlayer("twelve") // 12
normalizeAction("spike") // "ATTACK"
normalizeStatus("kill") // "KILL"
```

Responsibilities:

- normalize spoken numbers;
- remove irrelevant punctuation;
- normalize casing;
- map accepted aliases to canonical actions;
- map language-specific terms to canonical status values;
- preserve the raw transcript for diagnostics;
- reject unknown or ambiguous tokens.

The canonical event model must remain independent of the recognition language.

---

## 11. Voice Capture States

```typescript
type VoiceCaptureState =
  | "IDLE"
  | "LISTENING"
  | "PROCESSING"
  | "CONFIRMED"
  | "AMBIGUOUS"
  | "ERROR";
```

| State | Expected UI |
|---|---|
| `IDLE` | `HOLD TO TALK` |
| `LISTENING` | active microphone and `LISTENING...` |
| `PROCESSING` | `PROCESSING...` without blocking new UI rendering |
| `CONFIRMED` | validated result overlay for 2 seconds |
| `AMBIGUOUS` | probable result with `CONFIRM` and `RETRY` |
| `ERROR` | concise error and immediate retry option |

---

## 12. Voice Capture UI

### 12.1 Idle state

The primary control should be a large Push-to-Talk surface rather than a small microphone icon.

Label:

```text
HOLD TO TALK
```

The control must be easy to press without precise visual targeting while the operator watches the court.

### 12.2 Listening state

While pressed, display:

```text
LISTENING...
```

Recommended feedback:

- active microphone indicator;
- visually pressed control;
- high-contrast recording state;
- optional waveform or audio-level indicator;
- optional live token recognition.

Example live token feedback:

```text
12 → ATTACK → KILL
```

### 12.3 Processing state

After release and before validation, display:

```text
PROCESSING...
```

The processing indicator should be subtle because the expected duration is short.

---

## 13. Validated Result Overlay

### 13.1 Two-second display requirement

After a voice command is successfully recognized and validated, VolleyLive must display the result prominently for exactly **2 seconds**.

This behavior must be identical to the validated-result feedback used by Physical Controller Capture.

Example command:

```text
12 attack kill
```

Example result:

```text
✓
#12
ATTACK
KILL
```

### 13.2 Shared component requirement

Voice Capture and Physical Controller Capture must use the same result-overlay component.

The following properties must be shared:

- screen position;
- dimensions;
- typography;
- status colors;
- background treatment;
- entry animation;
- exit animation;
- 2,000 ms display duration;
- accessibility behavior.

Only the input mechanism differs.

Physical Controller Capture:

```text
Player → Action → Status → Validate → 2-second result
```

Voice Capture:

```text
Hold → Speak → Release → Recognize → Validate → 2-second result
```

### 13.3 Overlay timing

```typescript
const VALIDATED_RESULT_DISPLAY_MS = 2000;
```

Required behavior:

1. The overlay appears immediately after event validation.
2. The overlay remains visible for 2,000 ms.
3. It disappears automatically.
4. No user action is required to dismiss it.
5. It must not block the next capture operation.
6. A new Push-to-Talk recording may start while the current result remains visible.
7. If another event is validated before the timer expires, the overlay content is replaced by the latest event.
8. When replaced, the 2-second timer restarts for the latest event.
9. An outdated timer must never hide a newer result overlay.

Recommended timer handling:

```typescript
function showValidatedResult(event: VolleyballEvent): void {
  clearTimeout(activeResultTimer);
  renderValidatedResult(event);

  activeResultTimer = window.setTimeout(() => {
    hideValidatedResult();
  }, VALIDATED_RESULT_DISPLAY_MS);
}
```

### 13.4 Non-blocking behavior

The overlay is feedback, not a modal dialog.

It must not:

- capture focus unnecessarily;
- disable the Push-to-Talk control;
- pause rally capture;
- require confirmation for high-confidence commands;
- prevent Undo;
- delay publication of the event to live consumers.

---

## 14. Automatic Validation

When all three components are recognized, valid, and above the automatic acceptance confidence threshold, VolleyLive must create the event without requesting an additional tap.

Example:

```text
12 attack kill
```

Result:

```text
✓ #12 ATTACK KILL
```

The event is immediately:

- added to the current rally;
- sent to the canonical match engine;
- included in live statistics;
- made available to Coach View;
- made available to Spectator View when applicable;
- displayed in the shared result overlay for 2 seconds.

---

## 15. Confidence Handling

Suggested initial thresholds:

| Confidence | Behavior |
|---:|---|
| `>= 0.85` | Automatically accept and display the result for 2 seconds |
| `0.65–0.84` | Request confirmation or retry |
| `< 0.65` | Reject and request a new command |

These are initial tuning values. They must be configurable and calibrated using recordings from real volleyball environments.

Potential noise sources include:

- whistles;
- crowd noise;
- player calls;
- music;
- public-address announcements;
- ball impacts;
- nearby conversations.

### 15.1 Medium-confidence result

Example:

```text
#12 · ATTACK · KILL ?
```

Controls:

```text
CONFIRM
RETRY
```

The event must not be added before confirmation.

### 15.2 Low-confidence result

Display:

```text
NOT RECOGNIZED
HOLD TO RETRY
```

No event is created.

---

## 16. Error Handling

### 16.1 Valid command

Input:

```text
12 attack kill
```

Output:

```text
✓ #12 ATTACK KILL
```

The event is created and the result is displayed for 2 seconds.

### 16.2 Missing status

Input:

```text
12 attack
```

Output:

```text
12 · ATTACK · ?
STATUS NOT RECOGNIZED
```

No event is created.

### 16.3 Unknown action

Input:

```text
12 something kill
```

Output:

```text
ACTION NOT RECOGNIZED
```

No event is created.

### 16.4 Unknown player

Input:

```text
97 attack kill
```

Output:

```text
PLAYER 97 NOT FOUND
```

No event is created.

### 16.5 Invalid action-status pair

Output:

```text
STATUS NOT VALID FOR THIS ACTION
```

No event is created.

### 16.6 Empty recording

If no usable speech is captured:

```text
NO COMMAND DETECTED
HOLD TO RETRY
```

No event is created.

---

## 17. Undo and Correction

A validated event may still be incorrect due to speech recognition or operator error.

The operator must have immediate access to the existing VolleyLive Undo behavior.

Requirements:

- the latest event can be undone with one action;
- displaying the result for 2 seconds must not disable Undo;
- Undo must remove the event from the rally and dependent live statistics;
- Undo must use the same event correction path as other capture methods;
- Voice Capture must not implement an independent event deletion mechanism.

Recommended result overlay:

```text
✓ #12 ATTACK KILL
UNDO
```

The overlay may disappear after 2 seconds while the normal capture history continues to provide access to event correction.

---

## 18. Visual, Haptic, and Audio Feedback

### 18.1 Visual feedback

The result overlay must use the same status color conventions as the existing VolleyLive capture interface.

Do not create a separate color system for Voice Capture.

### 18.2 Haptic feedback

Recommended confirmation:

- short vibration when an event is accepted;
- distinct, optional vibration pattern for rejection.

Haptic feedback must respect device capability and user settings.

### 18.3 Audio feedback

An optional short confirmation sound may be used.

It must be:

- subtle;
- configurable;
- distinguishable from match sounds;
- disabled when courtside use or local rules make it inappropriate.

The 2-second visual result remains mandatory even when haptic or audio feedback is enabled.

---

## 19. Consecutive Event Capture

Voice Capture must support rapid consecutive commands.

Example:

```text
[HOLD] 4 reception perfect [RELEASE]
[HOLD] 7 set positive [RELEASE]
[HOLD] 12 attack kill [RELEASE]
```

Generated sequence:

```text
#4 RECEPTION PERFECT
#7 SET POSITIVE
#12 ATTACK KILL
```

The operator must not wait for the previous 2-second overlay to disappear before starting the next command.

When a newer event is validated:

- the displayed result is updated immediately;
- the previous result is replaced;
- the overlay timer restarts at 2 seconds;
- all events remain correctly ordered in the rally history.

---

## 20. Opponent Capture

Opponent Capture should preserve the existing VolleyLive principle: when an individual opponent player is not selected, use a generic opponent marker.

A future voice grammar may support:

```text
opponent attack kill
opponent serve ace
opponent serve fault
```

Canonical output example:

```json
{
  "actor": "OPPONENT",
  "action": "ATTACK",
  "status": "KILL"
}
```

Opponent Voice Capture may be excluded from Version 1 if Version 1 is strictly limited to the `NUMBER + ACTION + STATUS` grammar.

---

## 21. Multilingual Architecture

Language-specific speech recognition must remain separate from the canonical VolleyLive event model.

English example:

```text
twelve attack kill
        ↓
12 / ATTACK / KILL
```

Future French example:

```text
douze attaque point
        ↓
12 / ATTACK / KILL
```

Recommended architecture:

```text
Speech input
     ↓
Language-specific Speech-to-Text
     ↓
Language-specific vocabulary normalization
     ↓
Canonical VoiceCommand
     ↓
Canonical VolleyLive Event
```

Changing the spoken language must not change statistical behavior or event identifiers.

---

## 22. Performance Requirements

Latency is critical during live match capture.

Measurement interval:

```text
Push-to-Talk release → validated result visible
```

Targets:

| Level | Target |
|---|---:|
| Preferred | `<= 500 ms` |
| Acceptable | `<= 1,000 ms` |
| Degraded | `> 1,000 ms` |

Processing must not block:

- the application main thread;
- the next Push-to-Talk interaction;
- manual capture controls;
- physical-controller input;
- live match display updates.

---

## 23. Privacy and Microphone Control

The microphone must only capture audio while the Push-to-Talk control is held.

Requirements:

- no continuous background listening;
- recording starts only after an explicit press;
- recording stops immediately on release or cancellation;
- microphone activity is clearly visible;
- raw audio is not retained by default;
- any diagnostic audio retention requires explicit configuration and appropriate consent;
- application behavior must respect operating-system microphone permissions.

If microphone permission is unavailable, display a clear actionable error and preserve access to other capture modes.

---

## 24. Offline and Connectivity Behavior

The implementation must explicitly define whether Speech-to-Text runs:

- locally on the device;
- through a remote recognition service;
- through a hybrid strategy.

If remote recognition is used and connectivity is unavailable:

- no incomplete event may be created;
- the operator must receive an immediate error;
- Touch Capture and Physical Controller Capture must remain available;
- the UI must not remain indefinitely in `PROCESSING`.

Recommended timeout behavior:

```text
Recognition timeout → VOICE SERVICE UNAVAILABLE → RETRY OR USE ANOTHER CAPTURE MODE
```

---

## 25. Telemetry

Recognition telemetry should be collected without retaining raw audio by default.

Example:

```json
{
  "inputMode": "VOICE",
  "transcription": "twelve attack kill",
  "parsedPlayer": 12,
  "parsedAction": "ATTACK",
  "parsedStatus": "KILL",
  "confidence": 0.94,
  "processingTimeMs": 310,
  "accepted": true,
  "corrected": false,
  "recognitionLanguage": "en-US"
}
```

Recommended KPIs:

- command recognition rate;
- automatic acceptance rate;
- ambiguous-command rate;
- retry rate;
- Undo rate after voice entry;
- average and 95th-percentile processing latency;
- recognition failures by player number;
- recognition failures by action;
- recognition failures by status;
- microphone permission failure rate;
- network or service timeout rate.

Telemetry must distinguish Voice Capture from Touch Capture and Physical Controller Capture while preserving the same canonical event structure.

---

## 26. Canonical Event Integration

All input methods must converge on the same event creation layer.

```text
Touch Capture ─────────────┐
                           │
Physical Controller ───────┼──→ Canonical VolleyLive Event
                           │
Voice Capture ─────────────┤
                           │
Provider Feed ─────────────┘
                                   ↓
                              Match Engine
                                   ↓
                    ┌──────────────┴──────────────┐
                    ↓                             ↓
                Coach View                 Spectator View
```

The canonical event may include input-source metadata:

```json
{
  "playerNumber": 12,
  "action": "ATTACK",
  "status": "KILL",
  "inputSource": "VOICE"
}
```

`inputSource` is diagnostic metadata. It must not change statistical interpretation.

---

## 27. MVP Scope

### Included in Version 1

- Push-to-Talk press-and-hold interaction;
- recording only while pressed;
- fixed `NUMBER + ACTION + STATUS` grammar;
- active-roster number validation;
- canonical VolleyLive actions;
- canonical VolleyLive statuses;
- action-status compatibility validation;
- automatic acceptance for valid high-confidence commands;
- ambiguous-command confirmation;
- rejection of incomplete or invalid commands;
- shared result overlay with Physical Controller Capture;
- mandatory 2-second result display;
- non-blocking consecutive capture;
- fast Undo;
- telemetry without raw audio retention by default;
- canonical event generation.

### Excluded from Version 1

- conversational phrases;
- free-form natural language;
- multiple actions in one utterance;
- full-rally dictation;
- automatic player inference;
- silent correction to another player number;
- long sentences such as `number twelve attacks from zone four and scores`;
- compound sentences such as `four receives, seven sets and twelve kills`.

---

## 28. Acceptance Criteria

### AC-01: Start recording

**Given** Voice Capture is idle  
**When** the operator presses and holds Push-to-Talk  
**Then** microphone recording starts and the UI displays `LISTENING`.

### AC-02: Stop recording

**Given** the microphone is recording  
**When** the operator releases Push-to-Talk  
**Then** recording stops immediately and command processing begins.

### AC-03: Valid command

**Given** player 12 exists in the active roster  
**When** the operator says `12 attack kill`  
**Then** VolleyLive creates the canonical `ATTACK / KILL` event for player 12.

### AC-04: Two-second result

**Given** a voice event is successfully validated  
**When** the event is created  
**Then** the shared validated-result overlay displays the result for 2,000 ms.

### AC-05: Shared controller behavior

**Given** Voice Capture and Physical Controller Capture both produce a valid event  
**Then** both use the same result-overlay component, layout, styling, animation, and duration.

### AC-06: Non-blocking overlay

**Given** a validated result is still visible  
**When** the operator presses Push-to-Talk again  
**Then** the new recording starts without waiting for the overlay to disappear.

### AC-07: New result replaces old result

**Given** a result overlay is visible  
**When** another command is validated  
**Then** the overlay displays the new result and restarts its 2-second timer.

### AC-08: Missing component

**Given** the operator says `12 attack`  
**Then** no event is created and VolleyLive reports that the status was not recognized.

### AC-09: Unknown player

**Given** player 97 is not in the active roster  
**When** the operator says `97 attack kill`  
**Then** no event is created and VolleyLive displays `PLAYER 97 NOT FOUND`.

### AC-10: Invalid action-status pair

**Given** all spoken tokens are recognized  
**When** the status is not valid for the action  
**Then** no event is created and the incompatibility is reported.

### AC-11: Undo

**Given** a voice event was incorrectly accepted  
**When** the operator activates Undo  
**Then** the event and its dependent statistical effects are removed through the standard VolleyLive correction flow.

### AC-12: Microphone privacy

**Given** Push-to-Talk is not pressed  
**Then** Voice Capture does not record or continuously listen to microphone audio.

---

## 29. Implementation Summary

Voice Sequence Capture must provide the following experience:

```text
Hold the button
Speak: "12 attack kill"
Release the button
Validate the structured command
Create the canonical event
Display "#12 ATTACK KILL" for 2 seconds
Allow the next capture immediately
```

The essential product rule is:

> Voice Capture provides a new way to create an event, while event validation, result feedback, Undo, statistics, Coach View, and Spectator View continue to use the existing VolleyLive architecture.
