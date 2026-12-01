# VolleyLive Specification
## Optional Twitch Live Video Integration for Spectator View

**Document status:** Draft for implementation  
**Language:** English  
**Feature:** Optional Twitch live video in Spectator View  
**Target platforms:** Responsive web, desktop, tablet, and mobile  
**Primary layout:** Video-first with on-demand VolleyLive panels  
**Video provider:** Twitch  
**Core principle:** Spectator View must remain fully functional without video.

---

## 1. Purpose

VolleyLive shall optionally integrate a Twitch live stream into Spectator View.

The club may connect a Twitch channel to a match. When that channel is live, spectators can watch the video inside VolleyLive alongside synchronized match information:

- Live score
- Event timeline
- Score evolution
- Momentum
- Player and action information
- Set status
- Contextual statistics

Twitch shall only provide video delivery. VolleyLive remains responsible for match data, score, events, statistics, synchronization, navigation, branding, and the overall spectator experience.

Video must never be required to create, capture, view, or report a match.

---

## 2. Product Principles

### 2.1 Video is optional

A match can operate in either mode:

```text
DATA-ONLY SPECTATOR VIEW
```

or:

```text
VIDEO-ENHANCED SPECTATOR VIEW
```

The absence, interruption, or failure of Twitch video must not block:

- Match capture
- Score updates
- Event processing
- Statistics
- Timeline
- Score Graph
- Momentum
- Match reports

### 2.2 Twitch is a video transport provider

The spectator should experience VolleyLive as the product. Twitch provides the video player and distribution only.

VolleyLive must not depend on Twitch for sporting data or match state.

### 2.3 No Twitch chat in V1

The initial implementation shall use the Twitch video player only. Twitch chat is excluded.

### 2.4 Graceful degradation

Any Twitch failure shall result in a usable Data-Only Spectator View.

Typical cases include:

- Channel offline
- Stream terminated
- Twitch player unavailable
- Playback blocked by the browser
- Incorrect embedding domain configuration
- Poor network conditions
- Unsupported device or viewport

---

## 3. Scope

### 3.1 Included in V1

- Optional Twitch channel configuration per match
- One Twitch channel per match
- Responsive Twitch video embed
- Video-first default layout with near-full-screen playback
- On-demand Timeline, Momentum, and Score Evolution panels
- Multi-panel combined analytics layout
- Companion View for a second phone, tablet, or computer
- QR-code and share-link handoff to the same live match
- Manual video/event synchronization
- Configurable synchronization offset
- Event presentation buffer
- Online/offline/error states
- Automatic Data-Only fallback
- Spectator share link
- Responsive desktop, tablet, and mobile layouts

### 3.2 Excluded from V1

- Twitch chat
- Twitch Follow/Subscribe workflows
- Remote control of one spectator device from another
- Multiple camera feeds
- Camera switching
- Picture-in-picture cameras
- Direct streaming from VolleyLive to Twitch
- Twitch stream-key management
- Automatic computer-vision synchronization
- Player tracking
- VolleyLive AR overlays placed over the Twitch iframe
- Frame-accurate synchronization guarantees
- Automatic replay generation
- Twitch account credential storage

---

## 4. User Roles

### 4.1 Match Administrator

Can:

- Enable or disable video
- Configure the Twitch channel
- Test the player
- Calibrate synchronization
- Adjust or reset synchronization
- Remove the video configuration

### 4.2 Match Operator

Can:

- See video connection status
- Perform synchronization calibration
- Adjust synchronization when necessary
- Continue match capture independently of video state

### 4.3 Spectator

Can:

- Open the normal VolleyLive spectator link
- Watch Twitch video when available
- Continue following the match without video
- Switch between Video + Timeline, Score Graph, and Momentum
- Manually start playback when required by the browser

---

## 5. Match Video Configuration

Each match shall contain an optional video configuration.

```typescript
type MatchVideoConfig = {
  enabled: boolean;
  provider: "TWITCH" | null;

  twitchChannelName: string | null;
  twitchChannelUrl: string | null;

  synchronizationMode: "NONE" | "MANUAL_OFFSET";
  synchronizationOffsetMs: number | null;
  calibratedAt: string | null;
  calibratedByUserId: string | null;

  status:
    | "NOT_CONFIGURED"
    | "CONFIGURED"
    | "ONLINE"
    | "OFFLINE"
    | "ERROR";

  createdAt: string;
  updatedAt: string;
};
```

### Default configuration

```json
{
  "enabled": false,
  "provider": null,
  "twitchChannelName": null,
  "twitchChannelUrl": null,
  "synchronizationMode": "NONE",
  "synchronizationOffsetMs": null,
  "status": "NOT_CONFIGURED"
}
```

A match must never require video configuration.

---

## 6. Administrator Workflow

Location:

```text
Match Settings
└── Spectator View
    └── Live Video
```

Initial screen:

```text
LIVE VIDEO

Video is optional. Spectator View works without it.

● No video
○ Twitch Live
```

When Twitch is selected:

```text
TWITCH CHANNEL

Channel name or URL

[ volleyliveclub________________ ]

[ TEST VIDEO ]
```

Accepted examples:

```text
volleyliveclub
https://www.twitch.tv/volleyliveclub
https://twitch.tv/volleyliveclub
```

VolleyLive normalizes the input to a Twitch channel name and canonical URL.

### Successful configuration

```text
✓ Twitch channel configured

Channel: volleyliveclub

[ USE THIS CHANNEL ]
```

### Offline channel

```text
Channel configured

The Twitch channel is currently offline.
Video will appear when the channel goes live.

[ USE THIS CHANNEL ]
```

The club must be allowed to save an offline channel because the stream may be started later.

---

## 7. Twitch Player Integration

### 7.1 Player type

Use Twitch's official video-only embedded player. Do not include Twitch chat.

Conceptual implementation:

```html
<iframe
  src="https://player.twitch.tv/?channel=volleyliveclub&parent=volleylive.app&autoplay=false"
  allowfullscreen
  scrolling="no"
  title="Live match video">
</iframe>
```

The actual embedding hostname must be supplied through Twitch's required `parent` parameter.

### 7.2 Domain configuration

Embedding domains shall come from deployment configuration, never user input.

Example:

```env
TWITCH_EMBED_PARENT_DOMAINS=volleylive.app,www.volleylive.app
```

The application must use HTTPS in production.

### 7.3 Player dimensions

The Twitch player must comply with Twitch's minimum supported embed dimensions.

The preferred VolleyLive video container uses:

```css
aspect-ratio: 16 / 9;
```

The image must never be stretched.

### 7.4 Autoplay

V1 recommendation:

```text
autoplay=false
```

Playback must not depend on autoplay. Mobile browsers may require explicit user interaction.

### 7.5 Native controls

Keep Twitch's native controls available, including:

- Play/pause
- Mute/volume
- Quality/settings
- Fullscreen
- Required Twitch branding

VolleyLive must not hide or rebuild Twitch player controls.

### 7.6 No VolleyLive HTML overlay over Twitch

Do not place VolleyLive HTML controls, cards, score bars, trajectories, or AR graphics over the Twitch iframe.

All VolleyLive information must be positioned beside, above, or below the player.

---

## 8. Spectator View Modes

#### 8.1 Data-Only Mode

When video is disabled, unavailable, or intentionally removed, show the normal data experience.

Available views:
- Timeline
- Score Evolution
- Momentum
- Statistics

Do not reserve a large empty video area.

#### 8.2 Video-First Default Mode

When Twitch video is enabled and available, Spectator View shall open in **Video-First Mode**.

The default hierarchy is:
1. Compact persistent match header with teams, current score, set, and live status
2. Twitch player using most of the available viewport
3. Persistent panel-selection controls outside the Twitch iframe

Default controls:
- Timeline
- Momentum
- Score Evolution

Requirements:
- No analytics panel is open by default
- Video remains the visually dominant element
- Score and set remain visible outside the player
- Controls never cover or obscure the Twitch iframe
- The selected state of every control is visually and programmatically exposed
- Closing all panels restores the near-full-screen video layout

#### 8.3 On-Demand Panel Behavior

Each control acts as a toggle.

Examples:
- Timeline selected: show Video + Timeline
- Momentum selected: show Video + Momentum
- Score Evolution selected: show Video + Score Evolution
- Multiple controls selected: show Video + Combined Panels
- Selected control activated again: close that panel

Panel selection is local to the current spectator device. Selecting Timeline on a phone must not automatically change the tablet layout.

The client may preserve the selection during the current browser session. V1 does not require persistent preferences across sessions.

#### 8.4 Desktop Layout

With no panel selected:
- Video should occupy most of the content viewport
- Recommended maximum player width: 1440 px
- Maintain a 16:9 player and the native Twitch controls

With one or more panels selected:
- Video should remain at least 55–60% of the main content width where viewport size permits
- Analytics appear in a right-side panel
- Recommended analytics width: 32–40%
- Recommended gap: 16–24 px
- The panel includes a close action

Recommended priority when available height is limited:
1. Selected panel content
2. Compact match header
3. Secondary explanatory text

#### 8.5 Tablet Layout

Tablet landscape:
- Use the desktop split layout when the Twitch player remains compliant and readable
- Prefer approximately 62–68% for video and 32–38% for analytics

Tablet portrait:
- Keep video first
- Place the panel-selection controls directly below the player
- Show selected panels below the controls
- Allow a second tablet or phone to become the Companion View

#### 8.6 Mobile Layout

Mobile uses a single column:
1. Compact score header
2. Twitch video
3. Timeline / Momentum / Score Evolution toggle controls
4. Selected VolleyLive panel content

Requirements:
- Video remains visible while data is consulted
- Opening a panel must not navigate away from the match
- Only one panel should be expanded by default on narrow mobile screens
- If the user selects several panels, render compact stacked sections or an accessible panel switcher
- No page-level horizontal scrolling
- Touch targets should be approximately 44 × 44 CSS px where practical

#### 8.7 Combined Panels

On sufficiently large screens, spectators may select several panels simultaneously.

Recommended order:
1. Timeline
2. Momentum
3. Score Evolution

Combined mode must use compact panel variants. It must not reduce the video below its usable Twitch embed size.

If space is insufficient, VolleyLive shall:
- Keep the video usable
- Collapse lower-priority panels into tabs or accordions
- Never stretch or cover the video

#### 8.8 Companion View

A spectator may open the same public match on a second device and dedicate each device to a different purpose.

Typical arrangement:
- Tablet or computer: Twitch video in Video-First Mode
- Phone: Timeline, Momentum, Score Evolution, or live statistics

Alternative arrangements are allowed. Each device independently chooses its presentation mode while subscribing to the same canonical match data.

Companion View is a presentation mode, not a second match session and not a separate data source.

#### 8.9 Companion Join Workflow

Spectator action:
- Select **Open on another device**

VolleyLive displays:
- QR code
- Copyable public match link
- Short instruction: **Scan to open this live match on another screen**

After opening the link, the second device displays:
- Same match identity and live score
- Choice of Video or Companion View when video is available
- Fast choices: Timeline, Momentum, Score Evolution, Live Statistics

Recommended default:
- On narrow mobile devices reached through the companion link, preselect Companion View with Timeline open
- Allow the spectator to switch to video at any time

No spectator account should be required for a public match unless the match access policy requires authentication.

#### 8.10 Companion Synchronization

All devices subscribe to the same `matchId` and canonical live event stream.

Requirements:
- Score, set state, corrections, Timeline, Momentum, and Score Evolution derive from the same ordered event stream
- The configured video presentation offset applies to video-synchronized panels on every device
- Network reconnection uses the latest server snapshot followed by subsequent events
- Device layouts and selected panels remain independent
- V1 does not require device-to-device discovery, Bluetooth pairing, local-network pairing, or remote control

Conceptual URL:

```text
https://volleylive.app/matches/{publicMatchId}?view=companion
```

The link must not expose internal database identifiers, Twitch credentials, stream keys, or privileged operator tokens.

#### 8.11 Navigation Without Video

If video is disabled, never display a misleading video control.

Use:
- Timeline
- Momentum
- Score Evolution
- Statistics

The Companion View remains available for sharing live match data even when no video is configured.

## 9. Synchronization Model

### 9.1 Principle

VolleyLive does not control Twitch's end-to-end stream latency.

The synchronization mechanism therefore uses a manually calibrated presentation offset.

V1 provides best-effort synchronization, not frame-perfect synchronization.

### 9.2 Event timestamps

Each canonical VolleyLive event must retain:

```typescript
type MatchEventTiming = {
  occurredAt: string;
  capturedAt: string;
  confirmedAt: string;
};
```

Synchronization uses `occurredAt` whenever available.

### 9.3 Calibration workflow

Operator selects:

```text
Adjust video synchronization
```

Display:

```text
VIDEO SYNCHRONIZATION

Wait until the selected point appears in the video.
When you SEE the point, press POINT NOW.

Reference point:
18–16 • #12 Martin • Attack Kill

[ POINT NOW ]
```

Calculate:

```typescript
synchronizationOffsetMs =
  calibrationButtonPressedAt - referenceEvent.occurredAt;
```

Display only:

```text
✓ Video timing calibrated
```

Do not expose milliseconds in the standard workflow.

### 9.4 Fine adjustment

An advanced control may provide:

```text
Earlier            Later
[−500] [−100]  [+100] [+500] ms

[ RESET SYNCHRONIZATION ]
```

Initial supported range:

```text
0–60 seconds
```

### 9.5 Event presentation

For a calibrated video session:

```typescript
displayAt = event.occurredAt + synchronizationOffsetMs;
```

Confirmed events enter a local presentation queue.

The match data model itself must not be modified by this presentation delay.

### 9.6 Late events

If an event arrives before `displayAt`:

- Hold it in the presentation queue.

If it arrives less than two seconds after `displayAt`:

- Display immediately.

If it arrives substantially late:

- Update score/statistics immediately
- Avoid replaying obsolete long animations
- Preserve the timeline event

### 9.7 Corrections

Corrected events update:

- Score
- Timeline
- Statistics
- Score Graph
- Momentum
- Current event card

Do not replay the original event animation.

---

## 10. Video State Management

```typescript
type VideoPresentationState =
  | "DISABLED"
  | "CONFIGURED"
  | "LOADING"
  | "LIVE"
  | "OFFLINE"
  | "PLAYBACK_BLOCKED"
  | "ERROR";
```

### DISABLED

- Do not initialize Twitch
- Do not load Twitch scripts
- Render Data-Only Spectator View

### LOADING

Display:

```text
Loading live video…
```

Reserve the expected player dimensions to avoid layout shift.

### LIVE

Display Twitch video and video-enhanced spectator layouts.

### OFFLINE

Display:

```text
The Twitch channel is currently offline.

Match data remains available.
```

Actions:

```text
[ CONTINUE WITHOUT VIDEO ]
[ RETRY VIDEO ]
```

### PLAYBACK_BLOCKED

Display:

```text
Tap Play to start the live video.
```

### ERROR

Display:

```text
Live video could not be loaded.

You can continue following the score and match events.
```

Actions:

```text
[ RETRY ]
[ CONTINUE WITHOUT VIDEO ]
```

---

## 11. Responsive Requirements

### Desktop

Recommended breakpoint:

```css
@media (min-width: 1024px)
```

Target layout:

```text
Timeline: 24–28%
Gap:      16–24 px
Video:    remaining width
```

### Tablet

Portrait:

- Video first
- Timeline below or in a secondary panel
- Touch-friendly controls

Landscape:

- Use two-column layout when the video remains large enough

### Mobile

Recommended breakpoint:

```css
@media (max-width: 719px)
```

Requirements:

- Single-column layout
- No page-level horizontal scrolling
- Video before timeline
- Compact score header
- Current event immediately below video
- Timeline below current event
- Stacked statistics
- Touch targets approximately 44 × 44 CSS px where practical

If the Twitch player cannot be rendered correctly at a narrow viewport:

1. Keep Data-Only Spectator View operational
2. Offer an explicit action to open the video separately
3. Never introduce page-level horizontal scrolling

---

## 12. Backend API

### Get configuration

```http
GET /api/v1/matches/{matchId}/video
```

Example response:

```json
{
  "enabled": true,
  "provider": "TWITCH",
  "twitchChannelName": "volleyliveclub",
  "status": "CONFIGURED",
  "synchronizationMode": "MANUAL_OFFSET",
  "synchronizationOffsetMs": 6400,
  "calibratedAt": "2026-11-30T15:22:18.000Z"
}
```

### Save configuration

```http
PUT /api/v1/matches/{matchId}/video
```

```json
{
  "enabled": true,
  "provider": "TWITCH",
  "twitchChannelName": "volleyliveclub"
}
```

### Disable video

```http
DELETE /api/v1/matches/{matchId}/video
```

This must not delete or modify match data.

### Save synchronization

```http
PUT /api/v1/matches/{matchId}/video/synchronization
```

```json
{
  "mode": "MANUAL_OFFSET",
  "offsetMs": 6400,
  "referenceEventId": "evt_01JABC123"
}
```

### Reset synchronization

```http
DELETE /api/v1/matches/{matchId}/video/synchronization
```

---

## 13. Frontend Component Architecture

```text
SpectatorView
├── SpectatorHeader
├── SpectatorModeNavigation
├── DataOnlyLayout
└── VideoEnhancedLayout
    ├── TwitchVideoPanel
    │   ├── TwitchEmbed
    │   ├── VideoLoadingState
    │   ├── VideoOfflineState
    │   └── VideoErrorState
    ├── CurrentEventCard
    ├── LiveTimeline
    ├── ScoreGraph
    └── MomentumPanel
```

Suggested hook:

```typescript
type UseOptionalLiveVideoResult = {
  enabled: boolean;
  provider: "TWITCH" | null;
  presentationState: VideoPresentationState;
  channelName: string | null;
  synchronizationOffsetMs: number;
  retry: () => void;
};
```

### Conditional loading

Load Twitch integration only when:

```typescript
video.enabled === true &&
video.provider === "TWITCH" &&
video.twitchChannelName !== null
```

Data-Only matches must not initialize Twitch.

---

## 14. Privacy and Consent

Before video is enabled, display:

```text
The video will be broadcast and delivered by Twitch.
Twitch terms, privacy rules, and content policies apply.
```

The club must confirm:

```text
I confirm that the organization has the required authorization
to film and broadcast this match.
```

Store:

- Match ID
- Confirming user ID
- Confirmation timestamp
- Consent-text version

VolleyLive must not assume permission to record or broadcast participants.

---

## 15. Accessibility

Requirements:

- Descriptive title for video area
- Keyboard-accessible VolleyLive controls
- Visible focus indication
- `aria-live` for dynamic status messages
- Team identification must not rely on color alone
- No forced autoplay with sound
- Score and event information must exist outside video
- Text alternative for Momentum information

Example:

```html
<section aria-labelledby="live-video-title">
  <h2 id="live-video-title">Live match video</h2>
  <div id="twitch-player"></div>
  <p aria-live="polite">Live video available.</p>
</section>
```

Iframe title example:

```html
title="Twitch live video for Lyon versus Paris"
```

---

## 16. Performance Requirements

### Data-Only

- No Twitch iframe
- No Twitch JavaScript
- No video placeholder consuming major screen space
- Existing Spectator View performance preserved

### Video-Enhanced

- Reserve player dimensions before load
- Load essential score/event UI independently
- Match WebSocket must not wait for Twitch initialization
- Destroy the player when leaving the video experience if background playback is unnecessary

Twitch video and VolleyLive live-data connections must remain technically independent.

---

## 17. Analytics and Observability

Record application events such as:

```text
twitch_video_configured
twitch_video_disabled
twitch_player_created
twitch_player_load_failed
twitch_stream_offline
twitch_playback_started
twitch_playback_blocked
video_sync_started
video_sync_completed
video_sync_adjusted
video_sync_reset
spectator_switched_to_data_only
  spectator_panel_opened
  spectator_panel_closed
  spectator_combined_view_opened
  companion_share_opened
  companion_qr_scanned
  companion_view_started
```

Useful properties:

```json
{
  "matchId": "match_2026_001",
  "provider": "TWITCH",
  "deviceCategory": "MOBILE",
  "browserFamily": "SAFARI",
  "viewportWidth": 390,
  "videoPresentationState": "LIVE"
}
```

Do not store spectator Twitch credentials, Twitch chat, or unnecessary viewer identity data.

---

## 18. Acceptance Criteria

### Optionality

- [ ] Match creation does not require video
- [ ] Match capture does not require video
- [ ] Spectator View works fully without video
- [ ] Twitch resources are not loaded for Data-Only matches
- [ ] Removing video preserves all match data

### Configuration

- [ ] Admin can enter a Twitch channel name
- [ ] Admin can paste a Twitch channel URL
- [ ] VolleyLive normalizes the channel
- [ ] Invalid input produces an actionable error
- [ ] Offline channels can still be configured
- [ ] Video can be disabled at any time

### Player

- [ ] Video-only Twitch player is displayed
- [ ] Twitch chat is not displayed
- [ ] Correct production `parent` domain is supplied
- [ ] Production uses HTTPS
- [ ] Native Twitch controls remain usable
- [ ] VolleyLive does not obscure the Twitch player
- [ ] Fullscreen works

### Responsive Layout

- [ ] Desktop displays timeline left and video right
- [ ] Mobile displays video before timeline
- [ ] No page-level horizontal scrolling
- [ ] Video is not stretched
- [ ] Data-Only fallback remains usable on narrow devices


  #### Companion View
  -  Open on Another Device displays a QR code and share link
  -  QR code opens the same public match on the second device
  -  Second device receives the current score and live events without manual setup
  -  Each device can independently select Video, Timeline, Momentum, or Score Evolution
  -  A phone can operate as a data-only Companion View while a tablet displays video
  -  Companion reconnection restores the latest match snapshot and subsequent events
  -  Public companion links contain no privileged credentials or internal identifiers

### Synchronization

- [ ] Operator can select a reference event
- [ ] `POINT NOW` calculates an offset
- [ ] Offset is stored per match video session
- [ ] Confirmed events can be delayed for presentation
- [ ] Synchronization can be adjusted
- [ ] Synchronization can be reset
- [ ] UI never claims frame-perfect synchronization

### Failure Handling

- [ ] Offline Twitch channel does not block the match
- [ ] Twitch initialization errors do not block live score updates
- [ ] Retry action is available
- [ ] Continue Without Video action is available
- [ ] Switching to Data-Only preserves current match context

---

## 19. Recommended Implementation Phases

### Phase 1 — Optional Twitch Player

- Match video configuration
- Twitch video-only embed
- Responsive desktop/mobile integration
- Data-Only fallback
- No event buffering initially

### Phase 2 — Manual Synchronization

- Reference event selection
- `POINT NOW` calibration
- Offset persistence
- Event presentation queue
- Fine adjustment controls

### Phase 3 — Operational Hardening

- Better offline/error detection
- Analytics
- Consent workflow
- Browser/device validation
- Embed health monitoring

### Phase 4 — Provider Abstraction

Introduce:

```typescript
interface LiveVideoProvider {
  getEmbedConfiguration(): VideoEmbedConfiguration;
  supportsLivePlayback(): boolean;
  supportsPreciseTimeline(): boolean;
  supportsReplaySeeking(): boolean;
  supportsCustomOverlays(): boolean;
}
```

Initial provider:

```text
TwitchLiveProvider
```

Possible future providers:

```text
YouTubeLiveProvider
VolleyLiveManagedProvider
ExternalHlsProvider
```

---

## 20. Architectural Decision

The Twitch integration is an optional presentation capability, never part of the match-data dependency chain.

```text
VolleyLive Match Events
        │
        ├── Score
        ├── Timeline
        ├── Score Graph
        ├── Momentum
        └── Reports

Optional Twitch Video
        │
        └── Video-Enhanced Spectator Layout
```

If Twitch disappears, stops, fails, or is disabled, every VolleyLive data feature continues to work.

> **Video enhances Spectator View. Video never controls Spectator View.**

**One match may be experienced across several screens. Each screen remains independently useful and synchronized through the same VolleyLive event model.**
