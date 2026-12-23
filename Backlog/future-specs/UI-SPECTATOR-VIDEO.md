# UI-SPECTATOR-VIDEO — Spectator View: optional Twitch live video

| Field | Value |
|---|---|
| Spec ID | `UI-SPECTATOR-VIDEO` (full target; a short version is built and specified in `docs/specs/UI-SPECTATOR-VIDEO.md`, 2026-12-16) |
| Status | Draft |
| Version | 1.0 |
| Applies to | Target, after Volley Horizon v1.28.0 |
| Last review | 2026-12-04 |
| Source of truth | None yet. The application as built has no video: the Spectator View is `spectator.html` (UI-SPECTATOR). |
| Related specs | Current: UI-SPECTATOR (shell, set selector), UI-SPECTATOR-SCORE, UI-SPECTATOR-TIMELINE, UI-SPECTATOR-GRAPH, UI-SPECTATOR-RANKING, UI-HUB (where the match is managed), SYS-ARCH, SYS-DATA, SYS-JSON, SYS-PWA, SYS-SEC, SYS-I18N, SYS-DESIGN, SYS-QA. Drafts: SYS-SHARE (accounts, share links, realtime), SYS-SYNC (event envelope, HTTP API, roles), UI-SPECTATOR-FOLLOW, UI-SPECTATOR-NOW |

Working title: « Optional Twitch Live Video Integration for Spectator View » (draft « Volley Horizon Twitch Optional Video
Integration specification », target platforms: responsive web on desktop, tablet and mobile).

> **2026-12-16:** the short version is built (`docs/specs/UI-SPECTATOR-VIDEO.md`): channel in the match object (no
> video API), notice, layout E, delay per device (6 s). This draft keeps the later phases: video API and central
> calibration, online / offline detection, Companion View, telemetry, provider abstraction.

## 1. Purpose

A club can connect a Twitch channel to a match. While that channel is live, spectators watch the video inside the
Spectator View, next to the live score, the timeline, the momentum and the score and fault evolution, all driven by the
Volley Horizon event stream. Twitch only delivers the video; Volley Horizon stays responsible for the match data, the score, the
events, the statistics, the synchronization, the navigation, the branding and the whole spectator experience. The
Spectator View works fully without video, and video is never required to create, capture, view or report a match.

## 2. Scope

- In scope: the optional video configuration of a match, the administrator workflow, the Twitch player embed, the
  Data-Only, Video-First and Companion presentation modes, the responsive layouts, the manual synchronization between
  video and events, the video states, the video HTTP API, the front-end modules, the privacy notices and consents, the
  video accessibility and performance rules, the observability events.
- Out of scope (V1):
  - Twitch chat, Twitch Follow / Subscribe workflows;
  - remote control of one spectator device from another;
  - several camera feeds, camera switching, picture-in-picture cameras;
  - direct streaming from Volley Horizon to Twitch, Twitch stream-key management, storage of Twitch account credentials;
  - automatic computer-vision synchronization, player tracking, frame-accurate synchronization guarantees;
  - Volley Horizon AR overlays placed over the Twitch iframe;
  - automatic replay generation;
  - the content of each Spectator tab (its own spec), accounts, share links, realtime transport and the HTTP API
    conventions (SYS-SHARE, SYS-SYNC), the offline application (SYS-PWA).

## 3. Definitions

Shared terms (HOME / AWAY, rally, Unified JSON v2.1) are in the glossary of `docs/specs/README.md`.

- Data-Only mode: the Spectator View without video, as specified by UI-SPECTATOR and its tab specs.
- Video-Enhanced mode: the Spectator View with the Twitch player beside the Volley Horizon panels. Video-First mode is its
  default layout: the player uses most of the viewport and no panel is open.
- Panel: a Volley Horizon block opened beside or below the player: TIMELINE, MOMENTUM, GRAPH (and RANKING in Companion
  View). Each reuses the content of an existing Spectator tab (`UI-SPECTATOR-VIDEO-28`).
- Companion View: a presentation of the same public match on a second device, dedicated to Volley Horizon data.
- Share link: the read-only, anonymous link to a match of SYS-SHARE (`SYS-SHARE-08`, `SYS-SHARE-11`).
- Match administrator, operator, spectator: the three roles of this spec, mapped to the roles of SYS-SYNC §S15
  (`UI-SPECTATOR-VIDEO-07` to `-09`).
- Presentation offset (`synchronizationOffsetMs`): the delay, calibrated by hand, between the moment a point is played
  and the moment it is seen in the Twitch video.
- Presentation queue: the local buffer on a spectator device that holds confirmed events until their display time.
- Video presentation state: `CONSENT_REQUIRED`, `DISABLED`, `CONFIGURED`, `LOADING`, `LIVE`, `OFFLINE`,
  `PLAYBACK_BLOCKED` or `ERROR` (section 4.10).
- Channel name: the Twitch login of the channel (for example `volleyliveclub`).
- Parent domain: the host name given to Twitch in the `parent` parameter of the embed.

## 4. Requirements

All French texts in this spec are proposed wording, in the default language (SYS-I18N-01); to confirm.

### 4.1 Principles

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-01` | A match runs either in Data-Only mode or in Video-Enhanced mode; Data-Only mode is the Spectator View of UI-SPECTATOR, unchanged, and stays fully functional. | Core principle: the Spectator View works without video |
| `UI-SPECTATOR-VIDEO-02` | Video is never required to create, capture, view or report a match, and a match never requires a video configuration. | Core principle |
| `UI-SPECTATOR-VIDEO-03` | The absence, interruption or failure of the Twitch video (channel offline, stream ended, player unavailable, playback blocked by the browser, wrong embedding domain, poor network, unsupported device or viewport) never blocks match capture, score updates, event processing, statistics, timeline, score graph, momentum or match reports, and leaves a usable Data-Only view. | Core principle; graceful degradation |
| `UI-SPECTATOR-VIDEO-04` | Twitch is a video transport provider only: the score, set state, events, statistics and navigation come from the Volley Horizon match data, and nothing sporting is read from Twitch; V1 embeds the video player only, with no Twitch chat, Follow or Subscribe. | Product decision (V1); UI-SPECTATOR-05 |
| `UI-SPECTATOR-VIDEO-05` | The Twitch video and the Volley Horizon live-data connection are technically independent: the data connection never waits for the Twitch initialization, and the essential score and event UI loads without it. | Performance; SYS-SHARE-04 |
| `UI-SPECTATOR-VIDEO-06` | Video enhances the Spectator View and never controls it: no video state changes the match data, the selected set or the consumption of the event stream. | Architectural decision (section 7.5) |

### 4.2 Roles

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-07` | The match administrator (the owner of the match or a club admin, role `MATCH_ADMIN`) enables or disables the video, configures the Twitch channel, tests the player, calibrates, adjusts and resets the synchronization, and removes the video configuration. | SYS-SYNC §S15; SYS-SHARE-10 |
| `UI-SPECTATOR-VIDEO-08` | The match operator (the producer session, role `SCORER`) sees the video connection status and calibrates or adjusts the synchronization; the capture continues whatever the video state. | SYS-SYNC §S15; SYS-SHARE-07 |
| `UI-SPECTATOR-VIDEO-09` | The spectator (role `VIEWER_PUBLIC`, through a share link, or signed in) opens the normal spectator link, watches the video when available, follows the match without it, switches panels and starts playback by hand when the browser requires it; the spectator never writes the video configuration. | SYS-SYNC §S15; SYS-SHARE-08 |

### 4.3 Match video configuration

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-10` | A match has at most one optional video configuration, for one provider (`TWITCH`) and one Twitch channel, with the fields and the default of section 6.1; a match without configuration reads as `enabled: false`, status `NOT_CONFIGURED`. | Product decision (V1) |
| `UI-SPECTATOR-VIDEO-11` | The video configuration and the consent record are not part of the schema 2.1 match document, the event journal, the Match Summary or any export: the document keeps its format and `SYS-JSON-03` is unchanged. | SYS-JSON, SYS-SYNC §S4.1 |
| `UI-SPECTATOR-VIDEO-12` | The channel input is a channel name, `https://www.twitch.tv/<name>` or `https://twitch.tv/<name>`; it is normalized to a lower-case channel name (4 to 25 letters, digits or `_`) and the canonical URL `https://www.twitch.tv/<name>`; any other input is refused with an actionable message (« Nom ou URL de chaîne Twitch non valide. Exemple : volleyliveclub ») and nothing is saved. | Twitch channel naming; product decision |
| `UI-SPECTATOR-VIDEO-13` | A channel that is currently offline can be saved, because the stream may start later. | Product decision |
| `UI-SPECTATOR-VIDEO-14` | The video can be disabled at any time (`DELETE …/video`): the configuration, including its synchronization, is removed and no match data or event is deleted or modified. | Optionality |
| `UI-SPECTATOR-VIDEO-15` | `status` is `NOT_CONFIGURED` or `CONFIGURED` for the stored configuration; `ONLINE`, `OFFLINE` and `ERROR` give the result of the last player test or check, for information only. | Product decision |

### 4.4 Administrator workflow

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-16` | The video settings are a « VIDÉO EN DIRECT » section of the sharing settings of the match (Spectator View), reached from the Match Hub, for the administrator; it says « La vidéo est facultative. La vue Spectateur fonctionne sans elle. » and offers « Pas de vidéo » (default) and « Twitch en direct ». | UI-HUB; placement to confirm |
| `UI-SPECTATOR-VIDEO-17` | Choosing « Twitch en direct » shows « CHAÎNE TWITCH », the field « Nom ou URL de la chaîne » (examples `volleyliveclub`, `https://www.twitch.tv/volleyliveclub`, `https://twitch.tv/volleyliveclub`) and the button « TESTER LA VIDÉO », which loads the player in the page. | Product decision |
| `UI-SPECTATOR-VIDEO-18` | A successful test shows « ✓ Chaîne Twitch configurée », « Chaîne : <name> » and « UTILISER CETTE CHAÎNE », which saves the configuration; for an offline channel it shows « Chaîne configurée », « La chaîne Twitch est actuellement hors ligne. La vidéo apparaîtra quand la chaîne sera en direct. » and the same button. | Product decision; `-13` |
| `UI-SPECTATOR-VIDEO-19` | The synchronization calibration and fine adjustment (section 4.9) are offered in the same section to the administrator and to the operator, next to the player; the Spectator View itself never writes. | SYS-SEC-06; SYS-SHARE-08 |

### 4.5 Twitch player integration

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-20` | The player is the official video-only embed of Twitch, an `iframe` on `https://player.twitch.tv/` with `channel`, `parent` and `autoplay=false`, `allowfullscreen`, `scrolling="no"` and a descriptive `title`; the chat is not embedded. | Twitch embed rules |
| `UI-SPECTATOR-VIDEO-21` | The `parent` value is a host name from the deployment configuration (for example `volleylive.app` and `www.volleylive.app`), equal to the host of the page; it never comes from user input or from the match configuration; opened from `file://` or from another host, the video is unavailable (`ERROR`); in production the application is served over HTTPS. | Deployment configuration; SYS-SEC; SYS-PWA-01 |
| `UI-SPECTATOR-VIDEO-22` | The player container keeps `aspect-ratio: 16 / 9`, respects the minimum embed dimensions of Twitch, and the image is never stretched. | Twitch embed rules |
| `UI-SPECTATOR-VIDEO-23` | `autoplay` is `false` and the playback never depends on autoplay; no sound starts without a user action. | Mobile browser rules; WCAG 2.2 1.4.2 |
| `UI-SPECTATOR-VIDEO-24` | The native Twitch controls stay available and are neither hidden nor rebuilt: play / pause, mute / volume, quality / settings, fullscreen and the required Twitch branding. | Twitch terms |
| `UI-SPECTATOR-VIDEO-25` | No Volley Horizon control, card, score bar, trajectory or AR graphic is placed over the Twitch iframe; every Volley Horizon element is beside, above or below the player. | Product decision (V1) |
| `UI-SPECTATOR-VIDEO-26` | The player events (channel online or offline, playback started or blocked, load error) are read through the Twitch embed script, loaded only for a video-enabled match after the spectator's choice (`-89`); they drive the presentation state (section 4.10). | Product decision; exception to SYS-SEC-03 |

### 4.6 Spectator modes

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-27` | When the video is disabled, unavailable or removed, the Spectator View is in Data-Only mode: the tabs SCORES, TIMELINE, GRAPH and RANKING of UI-SPECTATOR, no reserved video area, and no video control (never a misleading one). | UI-SPECTATOR-02 |
| `UI-SPECTATOR-VIDEO-28` | The panels reuse existing content, with no new calculation: TIMELINE is the timeline (UI-SPECTATOR-TIMELINE), MOMENTUM the « MOMENTUM ACTUEL » card (UI-SPECTATOR-SCORE), GRAPH the score and fault evolution (UI-SPECTATOR-GRAPH), RANKING the ranking (UI-SPECTATOR-RANKING). | UI-SPECTATOR-05 |
| `UI-SPECTATOR-VIDEO-29` | When the Twitch video is enabled and available, the Spectator View opens in Video-First mode: first a compact persistent match header, then the player using most of the viewport, then the persistent panel controls outside the iframe. | Product decision |
| `UI-SPECTATOR-VIDEO-30` | The compact header shows the teams (HOME left or on top, AWAY right or below), the current score, the set and the live status of UI-SPECTATOR-06, from the score card data; it stays visible outside the player. | UI-SPECTATOR-08, UI-SPECTATOR-SCORE-02 |
| `UI-SPECTATOR-VIDEO-31` | The panel controls are « TIMELINE », « MOMENTUM » and « GRAPH » (names kept in English, `SYS-I18N-08`), never cover the iframe, and expose their selected state visually and through `aria-pressed`. | SYS-I18N-08; WCAG 2.2 4.1.2 |
| `UI-SPECTATOR-VIDEO-32` | No panel is open by default and the video is the visually dominant element; closing every panel restores the near-full-screen video layout. | Product decision |
| `UI-SPECTATOR-VIDEO-33` | Each control toggles its panel: one selected shows the video with that panel, several selected show the video with combined panels, and activating a selected control again closes its panel. | Product decision |
| `UI-SPECTATOR-VIDEO-34` | The panel selection is local to the device (a phone selection never changes a tablet) and is kept for the browser session only (`sessionStorage`), not across sessions. | Product decision |
| `UI-SPECTATOR-VIDEO-35` | In Video-First mode the tab hash of UI-SPECTATOR-02 does not open a panel (Data-Only mode keeps the hash behaviour unchanged), and the set selector and « Retour au direct » of UI-SPECTATOR-06 and UI-SPECTATOR-07 stay available and drive every panel; the video is not affected by the selected set. | UI-SPECTATOR-02, -06, -07 |

### 4.7 Responsive layouts

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-36` | On desktop with no panel selected, the video occupies most of the content viewport, with a recommended maximum width of 1440 px, a 16:9 ratio and the native controls. | Product decision |
| `UI-SPECTATOR-VIDEO-37` | On desktop with a panel selected, the video keeps at least 55–60 % of the main content width where the viewport permits, the panels sit in a right-side column of 32–40 % with a gap of 16–24 px, and the column has a close action; when the available height is limited, the priority is the selected panel content, then the compact header, then secondary explanatory text. | Product decision |
| `UI-SPECTATOR-VIDEO-38` | On tablet in landscape the desktop split layout is used when the player stays compliant and readable, with about 62–68 % for the video and 32–38 % for the panels; in portrait the video comes first, the panel controls directly below the player and the selected panels below the controls. | Product decision |
| `UI-SPECTATOR-VIDEO-39` | On mobile the layout is one column: compact score header, video, current event card (the last rally, as the last timeline row), the panel controls, then the selected panel content. | Product decision |
| `UI-SPECTATOR-VIDEO-40` | On mobile the video stays visible while data is consulted, opening a panel never navigates away from the match, and on a narrow screen only one panel is expanded by default; when several are selected they are rendered as compact stacked sections or an accessible panel switcher. | Product decision |
| `UI-SPECTATOR-VIDEO-41` | Combined panels, on sufficiently large screens, follow the order TIMELINE, MOMENTUM, GRAPH and use compact variants that never reduce the video below its usable Twitch embed size; when space is insufficient, the video stays usable, lower-priority panels collapse into tabs or accordions, and the video is never stretched or covered. | Product decision |
| `UI-SPECTATOR-VIDEO-42` | When the Twitch player cannot be rendered correctly at a narrow viewport, Data-Only mode stays operational and an explicit action « Ouvrir la vidéo séparément » opens the Twitch channel in a new tab (`rel="noopener noreferrer"`). | Product decision |
| `UI-SPECTATOR-VIDEO-43` | The desktop layout starts at a viewport width of 1024 px and the one-column mobile layout applies below 720 px; the page never scrolls horizontally, down to 360 px wide, in portrait and landscape, and every video control is at least 44 × 44 CSS px. | Product decision (proposed breakpoints); SYS-DESIGN-04, -05 |
| `UI-SPECTATOR-VIDEO-44` | The video layout uses the Spectator tokens (`--sp-*`), so every theme applies to it; the Twitch iframe itself is not themed. | SYS-DESIGN-09 |

### 4.8 Companion View

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-45` | The Companion View is a presentation mode of the same public match on a second device: not a second match session and not a separate data source; each device chooses its own presentation (Video, TIMELINE, MOMENTUM, GRAPH or RANKING). | Product decision |
| `UI-SPECTATOR-VIDEO-46` | « Ouvrir sur un autre appareil » shows a QR code, the copyable public match link and « Scannez pour ouvrir ce match en direct sur un autre écran »; the QR code is generated on the device, without a third-party service. | SYS-SEC-03 |
| `UI-SPECTATOR-VIDEO-47` | The public match link is the share link through which the match is read (SYS-SHARE), with the parameter `view=companion`; the Spectator View does not create a link, no spectator account is needed for a public match unless the match access policy requires authentication, and the link exposes no internal database identifier, Twitch credential, stream key or privileged operator token and can never write. | SYS-SHARE-08, -09, -11 |
| `UI-SPECTATOR-VIDEO-48` | After opening the link, the second device shows the same match identity and live score, a choice of Video or Companion View when video is available, and the quick choices TIMELINE, MOMENTUM, GRAPH and RANKING (« Live Statistics »). | Product decision |
| `UI-SPECTATOR-VIDEO-49` | On a narrow mobile device reached through the companion link, Companion View is preselected with TIMELINE open, and the spectator can switch to the video at any time. | Product decision |
| `UI-SPECTATOR-VIDEO-50` | Every device subscribes to the same `matchId` and the same ordered event stream (score, set state, corrections, TIMELINE, MOMENTUM and GRAPH derive from it), and after a network reconnection gets the latest snapshot, then the following events. | SYS-SHARE-02, -04, -20 |
| `UI-SPECTATOR-VIDEO-51` | Device layouts and selected panels stay independent; V1 has no device-to-device discovery, Bluetooth or local-network pairing, and no remote control; the Companion View is available even when no video is configured. | Product decision (V1) |

### 4.9 Synchronization

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-52` | The synchronization is a best-effort manual presentation offset: Volley Horizon does not control the Twitch latency, and the interface never claims a frame-accurate synchronization. | Product decision (V1) |
| `UI-SPECTATOR-VIDEO-53` | The synchronization uses the event time `occurredAt` of the canonical event, or `recordedAt` when `occurredAt` is absent, and no other timing field is added to the events; the order of events stays the `sequenceNumber`, timestamps being used only for the display time. | SYS-SYNC §S4.4; SYS-JSON-04, -11 |
| `UI-SPECTATOR-VIDEO-54` | « Régler la synchronisation vidéo » shows « SYNCHRONISATION VIDÉO », « Attendez que le point choisi apparaisse dans la vidéo. Quand vous VOYEZ le point, appuyez sur POINT MAINTENANT. », the reference point chosen among the recent events (for example « 18–16 • n° 12 Martin • Attaque (point) ») and the button « POINT MAINTENANT ». | Product decision |
| `UI-SPECTATOR-VIDEO-55` | « POINT MAINTENANT » computes `synchronizationOffsetMs = pressedAt − referenceEvent.occurredAt` and stores it with `synchronizationMode: "MANUAL_OFFSET"`, `calibratedAt`, `calibratedByUserId` and the `referenceEventId`; the standard workflow shows only « ✓ Synchronisation vidéo calibrée » and never milliseconds. | Product decision |
| `UI-SPECTATOR-VIDEO-56` | An advanced control adjusts the offset by −500, −100, +100 and +500 ms (« Plus tôt » / « Plus tard ») within the supported range of 0 to 60 seconds (a value outside it is refused), and « RÉINITIALISER LA SYNCHRONISATION » resets it: the mode is then `NONE` and the offset `null`. | Product decision |
| `UI-SPECTATOR-VIDEO-57` | In a calibrated video session each confirmed event enters a local presentation queue, is displayed at `displayAt = occurredAt + synchronizationOffsetMs`, and is released in `sequenceNumber` order, never reordered. | Product decision; SYS-JSON-04 |
| `UI-SPECTATOR-VIDEO-58` | The presentation delay applies only to what the spectator view displays: the queue sits before `VolleySpectator.setArchive()`, and the match data, the stored events and the other consumers are not modified or delayed; without calibration, or in Data-Only mode, nothing is delayed. | UI-SPECTATOR-04; SYS-ARCH-07 |
| `UI-SPECTATOR-VIDEO-59` | The compact header score, the current event card and every panel are fed by the same queue, so that no score is shown before its point is seen in the video. | Product decision (to confirm) |
| `UI-SPECTATOR-VIDEO-60` | An event that arrives before its `displayAt` is held in the queue. | Product decision |
| `UI-SPECTATOR-VIDEO-61` | An event that arrives less than 2 seconds after its `displayAt` is displayed immediately. | Product decision |
| `UI-SPECTATOR-VIDEO-62` | An event that arrives substantially late updates the score and statistics at once, keeps its timeline row, and replays no obsolete long animation (no effect or sound of UI-SPECTATOR-TIMELINE-17). | UI-SPECTATOR-TIMELINE-17, -21 |
| `UI-SPECTATOR-VIDEO-63` | A corrected event updates the score, TIMELINE, statistics, GRAPH, MOMENTUM and the current event card at once, and the original event animation is not replayed. | UI-SPECTATOR-04; UI-SPECTATOR-TIMELINE-21 |
| `UI-SPECTATOR-VIDEO-64` | Events still in the queue when the live channel closes (match end, reconnection) are displayed at their `displayAt`, not dropped. | SYS-SHARE-18 |
| `UI-SPECTATOR-VIDEO-65` | The offset is stored once per match and applies to the video-synchronized panels of every device. | Product decision |

### 4.10 Video state management

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-66` | The presentation state is one of `CONSENT_REQUIRED`, `DISABLED`, `CONFIGURED`, `LOADING`, `LIVE`, `OFFLINE`, `PLAYBACK_BLOCKED` or `ERROR`, exposed as `data-video-state`, and its dynamic status messages are in a polite live region. | Product decision; WCAG 2.2 4.1.3 |
| `UI-SPECTATOR-VIDEO-67` | `CONSENT_REQUIRED` (added in this spec): the video is configured but the spectator has not yet chosen to load Twitch; the notice of `-89` is shown and nothing is requested from Twitch. | Privacy; SYS-SEC-03 |
| `UI-SPECTATOR-VIDEO-68` | `DISABLED`: Twitch is not initialized, no Twitch script is loaded and the Data-Only view is rendered. | Product decision |
| `UI-SPECTATOR-VIDEO-69` | `LOADING` shows « Chargement de la vidéo en direct… » and reserves the expected player dimensions, so that the layout does not shift. | Performance |
| `UI-SPECTATOR-VIDEO-70` | `LIVE` shows the Twitch video and the video-enhanced layouts. | Product decision |
| `UI-SPECTATOR-VIDEO-71` | `OFFLINE` shows « La chaîne Twitch est actuellement hors ligne. » and « Les données du match restent disponibles. », with the actions « CONTINUER SANS VIDÉO » and « RÉESSAYER LA VIDÉO ». | Product decision |
| `UI-SPECTATOR-VIDEO-72` | `PLAYBACK_BLOCKED` shows « Touchez Lecture pour démarrer la vidéo en direct. ». | Product decision |
| `UI-SPECTATOR-VIDEO-73` | `ERROR` shows « La vidéo en direct n’a pas pu être chargée. » and « Vous pouvez continuer à suivre le score et les événements du match. », with the actions « RÉESSAYER » and « CONTINUER SANS VIDÉO ». | Product decision |
| `UI-SPECTATOR-VIDEO-74` | « RÉESSAYER » and « RÉESSAYER LA VIDÉO » create the player again; « CONTINUER SANS VIDÉO » switches the device to Data-Only mode and keeps the current match context, such as the selected set. | Product decision |
| `UI-SPECTATOR-VIDEO-75` | When the browser is offline, Twitch is not requested and the view is Data-Only; it works from the already loaded data (SYS-PWA). | UI-SPECTATOR §5; SYS-PWA |

### 4.11 Video API

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-76` | The server offers `GET`, `PUT` and `DELETE /v1/matches/{matchId}/video`, and `PUT` and `DELETE /v1/matches/{matchId}/video/synchronization` (section 6.3). | SYS-SYNC §S13 |
| `UI-SPECTATOR-VIDEO-77` | Reading is open to every reader of the match (owner session or share link); writing the configuration is for `MATCH_ADMIN`, writing the synchronization for `MATCH_ADMIN` and `SCORER`; a share link never writes. | SYS-SYNC §S15; SYS-SHARE-08 |
| `UI-SPECTATOR-VIDEO-78` | The API follows SYS-SYNC §S13.2: UTF-8 JSON, ISO 8601 UTC timestamps, `ETag` on reads, Problem Details errors. | SYS-SYNC §S13.2 |
| `UI-SPECTATOR-VIDEO-79` | A read through a share link omits `calibratedByUserId` and any account identifier. | SYS-SYNC §S15 (minimize personal data) |
| `UI-SPECTATOR-VIDEO-80` | The server validates the channel name with the rule of `-12`, the offset range of `-56`, and that `referenceEventId` is an event of the match. | SYS-SEC-09; SYS-SYNC §S15 |

### 4.12 Front-end architecture

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-81` | The feature is made of classic-script modules of the Spectator View (no framework, no TypeScript, no build step) in the private namespace `window.VolleySpectatorParts`, exposed through `window.VolleySpectator`, loaded by `spectator.html` in the fixed order, declared in `eslint.config.js` and listed in `ASSETS` of `sw.js`; its storage keys are defined in `VolleyDomain.STORAGE`, never written as literals. | SYS-ARCH-01, -03, -04, -05, -11; SYS-PWA-02 |
| `UI-SPECTATOR-VIDEO-82` | The Twitch integration is initialized only when `video.enabled === true`, `video.provider === "TWITCH"`, `video.twitchChannelName !== null`, the spectator has chosen to load Twitch (`-89`) and the browser is online; a Data-Only match never initializes Twitch. | Product decision |
| `UI-SPECTATOR-VIDEO-83` | `window.VolleySpectator.video` returns the presentation state, the channel name and the offset in effect, and offers a retry. | Product decision (section 7.3) |
| `UI-SPECTATOR-VIDEO-84` | Every text comes from the dictionaries, under `spectator.video.*`, in French and English with the same keys and placeholders; HOME and AWAY are not translated. | SYS-I18N-03, -04; SYS-I18N-08 |
| `UI-SPECTATOR-VIDEO-85` | Provider logic sits behind a provider interface (embed configuration, live playback, precise timeline, replay seeking, custom overlays), with `TwitchLiveProvider` as the only provider in V1 (phase 4). | Product decision |

### 4.13 Privacy and consent

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-86` | Before the video is enabled, the administrator sees « La vidéo sera diffusée et distribuée par Twitch. Les conditions d’utilisation, la politique de confidentialité et les règles de contenu de Twitch s’appliquent. ». | Product decision |
| `UI-SPECTATOR-VIDEO-87` | The administrator must confirm « Je confirme que l’organisation dispose de l’autorisation nécessaire pour filmer et diffuser ce match. »; without it the configuration is not saved (the server refuses it); the confirmation is stored with the match ID, the confirming user ID, the confirmation timestamp and the version of the consent text. | Product decision |
| `UI-SPECTATOR-VIDEO-88` | Volley Horizon does not assume the permission to record or broadcast participants, and stores no Twitch account credential, stream key or chat. | Product decision; SYS-SYNC §S15 |
| `UI-SPECTATOR-VIDEO-89` | Before the first request to Twitch, the spectator sees « La vidéo est fournie par Twitch. En l’affichant, votre appareil communique avec Twitch. » and chooses « AFFICHER LA VIDÉO »; nothing is requested from Twitch before, and the choice is remembered on the device (`volleySpectator.video.consent`). | SYS-SEC-03, SYS-DATA-01 (added in this spec; to confirm) |

### 4.14 Accessibility

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-90` | The video area is a section labelled « Vidéo du match en direct », and the iframe has a descriptive title such as « Vidéo Twitch en direct : Lyon contre Paris » (team names escaped). | WCAG 2.2 2.4.6, 4.1.2; SYS-SEC-01 |
| `UI-SPECTATOR-VIDEO-91` | Every Volley Horizon video control is keyboard accessible with a visible focus. | WCAG 2.2 2.1.1, 2.4.7 |
| `UI-SPECTATOR-VIDEO-92` | The score and event information exists outside the video. | WCAG 2.2 1.2 |
| `UI-SPECTATOR-VIDEO-93` | A team is never identified by colour alone, and the momentum keeps its text alternative in the video layouts. | SYS-DESIGN-08; UI-SPECTATOR-SCORE-03 |
| `UI-SPECTATOR-VIDEO-94` | Reduced motion is respected by the layout changes and the presentation of events. | SYS-DESIGN-06 |

### 4.15 Performance

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-95` | In Data-Only mode there is no Twitch iframe, no Twitch JavaScript and no video placeholder, and the performance of the existing Spectator View is preserved; the player is destroyed when the spectator leaves the video experience (« CONTINUER SANS VIDÉO »), since background playback is not needed. | Performance |

### 4.16 Observability

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-96` | The application records these events: `twitch_video_configured`, `twitch_video_disabled`, `twitch_player_created`, `twitch_player_load_failed`, `twitch_stream_offline`, `twitch_playback_started`, `twitch_playback_blocked`, `video_sync_started`, `video_sync_completed`, `video_sync_adjusted`, `video_sync_reset`, `spectator_switched_to_data_only`, `spectator_panel_opened`, `spectator_panel_closed`, `spectator_combined_view_opened`, `companion_share_opened`, `companion_qr_scanned`, `companion_view_started`. | Product decision |
| `UI-SPECTATOR-VIDEO-97` | Each event carries only `matchId`, `provider`, `deviceCategory`, `browserFamily`, `viewportWidth` and `videoPresentationState`; it is sent to the Volley Horizon server only, never to a third party, is best effort (a failure is silent and never blocks the view) and is not sent offline; no Twitch credential, Twitch chat content, viewer identity, cookie or persistent viewer identifier is recorded. | Product decision; SYS-SEC-03; SYS-SYNC §S15 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No video configuration | Data-Only mode; no Twitch request (`-01`, `-68`). |
| Channel offline or stream ended | `OFFLINE` with « CONTINUER SANS VIDÉO » and « RÉESSAYER LA VIDÉO »; the data view keeps working. |
| Twitch player unavailable, load error, blocked by an extension or a firewall | `ERROR`; retry or continue without video. |
| Playback blocked by the browser | `PLAYBACK_BLOCKED`; the spectator taps Play. |
| Wrong embedding domain, opened from `file://` | The host is not in the deployment list (`-21`): `ERROR`, Data-Only view. |
| Poor network | Twitch lowers its quality; the live data connection is independent (`-05`). |
| Browser offline | No Twitch request, Data-Only view (`-75`); the installed application still runs offline (SYS-PWA); video is never cached. |
| Spectator did not accept the Twitch notice | `CONSENT_REQUIRED`; Data-Only view with the choice offered (`-89`). |
| Unsupported device or viewport for the player | Data-Only view and « Ouvrir la vidéo séparément » (`-42`). |
| Calibration while no point has been played | The calibration is refused: a reference event is needed (`-54`). |
| Presentation offset changed while spectators watch | Read again at the next opening or reconnection (`-50`). |
| Match document opened from the Match Library (local archive) | No video configuration: Data-Only view (UI-SPECTATOR-01). |
| Replay set selected while the video is live | The panels show the replay set (UI-SPECTATOR-06); the video keeps playing (`-35`). |
| Video removed during a match | Spectators switch to Data-Only mode at the next read, with the match context kept. |

## 6. Data

### 6.1 Match video configuration

The configuration is stored by the server next to the match (SYS-SYNC), outside the schema 2.1 document (`-11`).

| Field | Type | Meaning |
|---|---|---|
| `enabled` | boolean | The video is enabled for the match. |
| `provider` | `"TWITCH"` or `null` | Video provider. |
| `twitchChannelName` | string or `null` | Normalized channel name (`-12`). |
| `twitchChannelUrl` | string or `null` | Canonical URL `https://www.twitch.tv/<name>`. |
| `synchronizationMode` | `"NONE"` or `"MANUAL_OFFSET"` | Synchronization in use. |
| `synchronizationOffsetMs` | integer or `null` | Presentation offset, 0 to 60 000 ms. |
| `calibratedAt` | ISO 8601 UTC string or `null` | Time of the last calibration or adjustment. |
| `calibratedByUserId` | string or `null` | Account that calibrated; not exposed through a share link (`-79`). |
| `referenceEventId` | string or `null` | `eventId` of the reference event of the calibration. |
| `status` | `NOT_CONFIGURED`, `CONFIGURED`, `ONLINE`, `OFFLINE`, `ERROR` | See `-15`. |
| `createdAt`, `updatedAt` | ISO 8601 UTC string | Record times. |

Default configuration (a match without video):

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

### 6.2 Consent record, event times and local storage

- Consent record (`-87`): `matchId`, confirming `userId`, `confirmedAt`, `consentTextVersion`.
- Event times: `occurredAt` and `recordedAt` of the canonical event (SYS-SYNC §S4.4); schema 2.1 events carry
  `recordedAt` and `sequenceNumber` (SYS-JSON-11). The `capturedAt` and `confirmedAt` fields of the working draft are not
  created: `capturedAt` is `recordedAt`, and the confirmation time is the server `receivedAt`.
- Device storage (keys to be defined in `VolleyDomain.STORAGE`): `volleySpectator.video.panels` (`sessionStorage`,
  selected panels, `-34`); `volleySpectator.video.consent` (`localStorage`, the choice of `-89`).
- Observability event properties (`-97`):

```json
{
  "matchId": "match-uuid",
  "provider": "TWITCH",
  "deviceCategory": "MOBILE",
  "browserFamily": "SAFARI",
  "viewportWidth": 390,
  "videoPresentationState": "LIVE"
}
```

### 6.3 HTTP API (addition to SYS-SYNC §S13.1)

Get the configuration (share link or owner session):

```http
GET /v1/matches/{matchId}/video
```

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

Save the configuration (`MATCH_ADMIN`; refused without the consent confirmation of `-87`):

```http
PUT /v1/matches/{matchId}/video
```

```json
{
  "enabled": true,
  "provider": "TWITCH",
  "twitchChannelName": "volleyliveclub"
}
```

Disable the video (`MATCH_ADMIN`; no match data is touched):

```http
DELETE /v1/matches/{matchId}/video
```

Save the synchronization (`MATCH_ADMIN` or `SCORER`):

```http
PUT /v1/matches/{matchId}/video/synchronization
```

```json
{
  "mode": "MANUAL_OFFSET",
  "offsetMs": 6400,
  "referenceEventId": "019b-event-uuid"
}
```

Reset the synchronization:

```http
DELETE /v1/matches/{matchId}/video/synchronization
```

Errors use the Problem Details of SYS-SYNC §S13.2 (invalid channel, offset out of range, unknown reference event,
forbidden, consent missing).

## 7. Interface

### 7.1 Layouts

Video-First, no panel (mobile, one column, then desktop split):

```text
Mobile (< 720 px)             Desktop (≥ 1024 px), a panel selected
┌──────────────────────┐      ┌──────────────────────────────────────────────┐
│ compact header       │      │ compact header (HOME ◄ score ► AWAY, set, live)│
│ Twitch player 16:9   │      ├───────────────────────────┬──────────────────┤
│ current event card   │      │ Twitch player 16:9        │ panels (32–40 %) │
│ [TIMELINE][MOMENTUM] │      │ (≥ 55–60 %)               │ TIMELINE / ...   │
│ [GRAPH]              │      │ [TIMELINE][MOMENTUM][GRAPH]  [close]         │
│ selected panel       │      └───────────────────────────┴──────────────────┘
└──────────────────────┘
```

Tablet landscape: the desktop split with about 62–68 % for the video. Tablet portrait: header, video, controls, then the
selected panels.

### 7.2 Elements (planned identifiers)

`#videoPanel` (`data-video-state`), `#twitchPlayer` (iframe container, 16:9), `.video-controls` with
`[data-video-panel="timeline|momentum|graph"]` (`aria-pressed`), `#videoPanels` (right column or stacked sections,
close button), `#videoCurrentEvent`, `#videoRetry`, `#videoContinue`, `#videoConsent` (« AFFICHER LA VIDÉO »),
`#openOnAnotherDevice` and its dialog (`#companionQr`, `#companionLink`), and, in the Match Hub settings,
`#videoSettings` (`#videoChannelInput`, `#videoTest`, `#videoUseChannel`, `#videoSyncPoint`).

### 7.3 Modules (replaces the component tree of the working draft)

| Working draft component | Module (planned) |
|---|---|
| SpectatorView, SpectatorHeader, SpectatorModeNavigation | existing `spectator.html`, `spectator.js`, `js/spectator-core.js` |
| DataOnlyLayout | the existing tabs (UI-SPECTATOR), unchanged |
| VideoEnhancedLayout, panel controls, CurrentEventCard | `js/spectator-video.js` (`VolleySpectatorParts.video`) |
| TwitchVideoPanel, TwitchEmbed, VideoLoadingState, VideoOfflineState, VideoErrorState | `js/spectator-video-player.js` (embed, state machine, consent) |
| presentation queue, offset | `js/spectator-video-sync.js` (pure, unit-tested in Node) |
| LiveTimeline, ScoreGraph, MomentumPanel | the existing renderers in compact variants |
| allowed parent domains, ranges, thresholds | `js/spectator-video-config.js`, like `spectator-live-config.js` |
| administrator and calibration screens | `js/match-hub-video.js` |
| QR code | a vendored generator in `vendor/`, served with the app |

Each module names the spec in its header comment: `Spec: docs/specs/UI-SPECTATOR-VIDEO.md`.

API `window.VolleySpectator.video` (replaces the suggested `useOptionalLiveVideo` hook): `getState()` (presentation
state), `getChannelName()`, `getOffsetMs()`, `retry()`.

### 7.4 Implementation phases (planned)

- Phase 1, optional Twitch player: configuration, video-only embed, responsive desktop and mobile layouts, Data-Only
  fallback, no event buffering.
- Phase 2, manual synchronization: reference event selection, « POINT MAINTENANT », offset persistence, presentation
  queue, fine adjustment.
- Phase 3, operational hardening: better offline and error detection, observability events, consent workflow,
  browser and device validation, embed health monitoring.
- Phase 4, provider abstraction (`-85`): `getEmbedConfiguration()`, `supportsLivePlayback()`,
  `supportsPreciseTimeline()`, `supportsReplaySeeking()`, `supportsCustomOverlays()`; first provider
  `TwitchLiveProvider`; possible future providers `YouTubeLiveProvider`, `VolleyLiveManagedProvider`,
  `ExternalHlsProvider`.

These phases follow SYS-SHARE: the video needs its accounts, share links and realtime channel (P2 to P5).

### 7.5 Architectural decision

The Twitch integration is an optional presentation capability, never part of the match-data dependency chain.

```text
Volley Horizon match events                  Optional Twitch video
   ├── Score                                └── Video-Enhanced Spectator layout
   ├── Timeline
   ├── Score Graph
   ├── Momentum
   └── Reports
```

If Twitch disappears, stops, fails or is disabled, every Volley Horizon data feature continues to work (`-03`, `-06`).
Video enhances Spectator View; video never controls Spectator View. One match may be experienced across several
screens; each screen stays independently useful and synchronized through the same Volley Horizon event model (`-50`).

## 8. Accessibility and language

Requirements `-90` to `-94` (with `-23`, `-31`, `-43`, `-66`) give the roles, labels, focus, touch targets, live
regions and reduced motion; the iframe title and the status messages are text, never colour alone. Texts come from the
dictionaries under `spectator.video.*` (`-84`); the French texts of this spec are the default language, and the names
TIMELINE, MOMENTUM, GRAPH, RANKING, HOME and AWAY stay in English in both languages (SYS-I18N-08). The Twitch player
keeps its own language and controls.

## 9. Acceptance and traceability

Nothing is implemented: every test below is planned. Browser tests serve a local stand-in for the Twitch embed and
assert that no request reaches `twitch.tv` unless a test expects it; the server tests belong to the backend suite of
SYS-SYNC.

| Requirement | Verified by |
|---|---|
| `UI-SPECTATOR-VIDEO-01`, `-02` | Planned: `tests/spectator/test_video_layout.py` (a match without configuration gives the UI-SPECTATOR view; match creation and capture without video); manual: create, capture and report a match with no video |
| `UI-SPECTATOR-VIDEO-03` | Planned: `tests/spectator/test_video_states.py` (offline channel, player error, blocked playback, wrong host: score and timeline keep updating, Data-Only view usable) |
| `UI-SPECTATOR-VIDEO-04` | Planned: `tests/spectator/test_video_layout.py` (the iframe URL is the player, not the chat embed; no chat, Follow or Subscribe); manual review: the video modules read no sporting value from Twitch |
| `UI-SPECTATOR-VIDEO-05` | Planned: `tests/spectator/test_video_states.py` (Twitch initialization delayed or failing: the live data updates the score meanwhile) |
| `UI-SPECTATOR-VIDEO-06` | Planned: `tests/spectator/test_video_states.py` (changing the video state keeps the selected set and the match data) |
| `UI-SPECTATOR-VIDEO-07` to `-09` | Planned: backend tests `tests/backend/test_video_api.py` (location per SYS-SYNC): roles `MATCH_ADMIN`, `SCORER`, share link |
| `UI-SPECTATOR-VIDEO-10`, `-11` | Planned: `tests/backend/test_video_api.py` (default read; the exported schema 2.1 document is unchanged) |
| `UI-SPECTATOR-VIDEO-12` | Planned: `tests/unit/video-channel.test.js` (name, two URL forms, invalid inputs) |
| `UI-SPECTATOR-VIDEO-13` to `-15` | Planned: `tests/library/test_match_hub_video.py` (offline channel saved, disable keeps the match data, status semantics) |
| `UI-SPECTATOR-VIDEO-16` to `-19` | Planned: `tests/library/test_match_hub_video.py` (section, choices, test, results, calibration offered to administrator and operator only) |
| `UI-SPECTATOR-VIDEO-20`, `-22`, `-25` | Planned: `tests/spectator/test_video_layout.py` (iframe attributes and URL, 16:9, no element over the iframe) |
| `UI-SPECTATOR-VIDEO-21` | Planned: `tests/unit/video-channel.test.js` (parent from the deployment list only); manual: production host over HTTPS, and a wrong host gives `ERROR` |
| `UI-SPECTATOR-VIDEO-23`, `-24` | Manual: real Twitch player on iPhone Safari, Android Chrome and desktop: no autoplay with sound, native controls and branding intact |
| `UI-SPECTATOR-VIDEO-26` | Planned: `tests/spectator/test_video_states.py` (stub player events drive the states) |
| `UI-SPECTATOR-VIDEO-27`, `-28` | Planned: `tests/spectator/test_video_layout.py` (Data-Only tabs and no video control; panels equal the tab content) |
| `UI-SPECTATOR-VIDEO-29` to `-35` | Planned: `tests/spectator/test_video_layout.py` (Video-First hierarchy, header, controls and `aria-pressed`, toggles, session selection, hash, set selector) |
| `UI-SPECTATOR-VIDEO-36` to `-38` | Planned: `tests/spectator/test_video_layout.py` (geometry at 1440 × 900, 1024 × 768 landscape, 768 × 1024 portrait) |
| `UI-SPECTATOR-VIDEO-39` to `-43` | Planned: `tests/spectator/test_video_layout.py` (390 × 844 and 360 × 640: order, one panel, stacked sections, no horizontal overflow, 44 px targets, breakpoints, fallback action) |
| `UI-SPECTATOR-VIDEO-44` | Planned: `tests/home/test_themes.py` (the video layout follows each theme) |
| `UI-SPECTATOR-VIDEO-45` to `-51` | Planned: `tests/spectator/test_video_companion.py` (QR, link, device choices, preselection, no account); manual: two browsers, reconnection and snapshot |
| `UI-SPECTATOR-VIDEO-52`, `-53` | Planned: `tests/unit/video-sync.test.js` (timing field choice, ordering); manual review: no « frame-perfect » wording |
| `UI-SPECTATOR-VIDEO-54` to `-56` | Planned: `tests/unit/video-sync.test.js` (offset computation, range, reset); `tests/library/test_match_hub_video.py` (calibration screen, texts, no milliseconds, adjust buttons) |
| `UI-SPECTATOR-VIDEO-57` to `-65` | Planned: `tests/unit/video-sync.test.js` (`displayAt`, hold, 2 s rule, late events, order, queue kept at channel close); `tests/spectator/test_video_sync.py` (queue before `setArchive`, header and panels delayed together, corrections immediate, no replayed effect) |
| `UI-SPECTATOR-VIDEO-66` to `-75` | Planned: `tests/spectator/test_video_states.py` (each state, texts, actions, live region, offline browser) |
| `UI-SPECTATOR-VIDEO-76` to `-80` | Planned: `tests/backend/test_video_api.py` (endpoints, authorization, conventions, validation, no match data touched, anonymous read) |
| `UI-SPECTATOR-VIDEO-81` | CI ESLint step; manual review of `spectator.html` order, `sw.js` `ASSETS` and `VolleyDomain.STORAGE` |
| `UI-SPECTATOR-VIDEO-82`, `-95` | Planned: `tests/spectator/test_video_states.py` (no request to `twitch.tv` in Data-Only, before consent or offline; the player is destroyed on « CONTINUER SANS VIDÉO ») |
| `UI-SPECTATOR-VIDEO-83` | Planned: `tests/spectator/test_video_states.py` (`VolleySpectator.video` values) |
| `UI-SPECTATOR-VIDEO-84` | `tests/unit/i18n.test.js` (dictionary parity, keys used); manual check of the French texts |
| `UI-SPECTATOR-VIDEO-85` | Manual: phase 4 review of the provider interface |
| `UI-SPECTATOR-VIDEO-86` to `-88` | Planned: `tests/library/test_match_hub_video.py` (notice, confirmation required); `tests/backend/test_video_api.py` (consent record, refusal without it); manual privacy review |
| `UI-SPECTATOR-VIDEO-89` | Planned: `tests/spectator/test_video_states.py` (notice, no request before « AFFICHER LA VIDÉO », choice remembered) |
| `UI-SPECTATOR-VIDEO-90` to `-94` | Planned: `tests/spectator/test_video_layout.py` (section label, iframe title, keyboard and focus, score outside the video, momentum label, reduced motion); manual screen-reader check |
| `UI-SPECTATOR-VIDEO-96`, `-97` | Planned: `tests/backend/test_video_api.py` (event ingestion and properties); `tests/spectator/test_video_states.py` (no request to a third party, none offline); manual privacy review |

Acceptance criteria of the working draft:

| Group | Criteria | Requirements |
|---|---|---|
| Optionality | Match creation and capture need no video; the Spectator View works fully without video; no Twitch resource is loaded for Data-Only matches; removing video keeps all match data | `-01`, `-02`, `-14`, `-95` |
| Configuration | The administrator enters a channel name or pastes a URL; it is normalized; an invalid input gives an actionable error; an offline channel can be configured; the video can be disabled at any time | `-12` to `-14` |
| Player | Video-only player, no chat, correct production `parent` domain, HTTPS, native controls usable, player never obscured, fullscreen works | `-04`, `-20` to `-25` |
| Responsive layout | Desktop split with the video dominant, mobile video before the panels, no page-level horizontal scrolling, video not stretched, Data-Only fallback usable on narrow devices | `-36` to `-43` |
| Companion View | QR code and link, same public match, current score and live events without set-up, independent device choices, phone as data-only companion beside a tablet with video, reconnection, no privileged credential or internal identifier in the link | `-45` to `-51` |
| Synchronization | Reference event selection, « POINT MAINTENANT » computes the offset, stored per match, confirmed events can be delayed, adjust and reset, never frame-perfect wording | `-52` to `-65` |
| Failure handling | An offline channel or a Twitch error never blocks the match or the live score; retry and « CONTINUER SANS VIDÉO » exist; Data-Only keeps the match context | `-03`, `-66` to `-74` |

Acceptance criterion « Desktop displays timeline left and video right » of the working draft is replaced by `-37` (see
open questions).

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-04 | First version on the spec template, from `VolleyLive Twitch Optional Video Integration specification.md` (that file is replaced by this one). |

### Impact on official specs

This draft changes as-built behaviour. When it is implemented, update:

| Official spec | Requirement | Change |
|---|---|---|
| SYS-DATA | `SYS-DATA-01` | « Nothing is sent over the network » gets the exceptions of SYS-SHARE and of this spec: the video configuration, the consent, the observability events (`-97`) and the exchanges with Twitch. |
| SYS-SEC | `SYS-SEC-03` | The Twitch player iframe and the Twitch embed script (`-20`, `-26`) are loaded only for a video-enabled match, after the spectator's choice (`-89`); the rest of the rule (no other third-party code, no data sent) stays. If a CSP is added to `spectator.html` (as in `UI-REPORTS-GENERATION-13`), it allows `frame-src` and `script-src` `https://player.twitch.tv`. A new requirement states the privacy rules of section 4.13. |
| SYS-ARCH | `SYS-ARCH-01`, `-04`, `-05`, `-11` | New Spectator modules and a vendored QR generator (`-46`, `-81`); ESLint globals; storage keys in `VolleyDomain.STORAGE` (`-81`); a Match Hub module for the settings. |
| SYS-PWA | `SYS-PWA-02`, `-03` | New files in `ASSETS`; the Twitch requests are cross-origin and never cached; the video is unavailable offline (`-75`). |
| SYS-I18N | `SYS-I18N-08` | MOMENTUM joins the English names (SCORES, TIMELINE, GRAPH, RANKING). |
| SYS-DESIGN | `SYS-DESIGN-04`, `-05`, `-09` | Video layout breakpoints, touch targets and no horizontal scroll (`-43`), themes (`-44`). |
| UI-SPECTATOR | `UI-SPECTATOR-02`, `-04`, `-06`, `-07`; § 7 | New Video-First layout beside the tabs; hash and set selector in video mode (`-35`); presentation queue before `setArchive()` (`-58`). |
| UI-SPECTATOR-SCORE | `UI-SPECTATOR-SCORE-01` | The score card also serves as the compact persistent header, and the momentum card as a panel (`-28`, `-30`). |
| UI-SPECTATOR-TIMELINE | `-16`, `-17`, `-21` | Compact timeline variant in the panel; effects and sounds follow the presentation queue and are skipped for late events (`-62`). |
| UI-SPECTATOR-GRAPH, UI-SPECTATOR-RANKING | § 7 | Compact variants for the panel and the Companion View. |
| UI-HUB | § 7 | The « VIDÉO EN DIRECT » section of the match settings (`-16`). |
| SYS-SYNC | §S13.1, §S15 | The five video endpoints (`-76`); the roles for configuration and synchronization (`-77`); the video configuration is not part of the portable document. |
| SYS-SHARE | `SYS-SHARE-08`, `-11`, `-17` | The share link carries the Companion View parameter (`-47`); the consumer states of `SYS-SHARE-17` are independent of the video states. |
| `docs/specs/README.md` | § 2.4 | The draft is in the catalogue as `UI-SPECTATOR-VIDEO`. |

### Open questions

- O1 — Where the video settings live: « Paramètres du match › Vue Spectateur › Vidéo en direct » of the working draft
  does not exist as built; proposed, the sharing settings reached from the Match Hub (`-16`), with the placement of the
  share-link creation in SYS-SHARE.
- O2 — Desktop layout: the working draft gave three variants (panels on the right at 32–40 % in its section 8.4, a
  timeline column of 24–28 % on the left in its section 11, « timeline left, video right » in its acceptance
  criteria). `-37` keeps the first; to confirm.
- O3 — Mobile order: the working draft had « header, video, controls, panel » (8.6) and « video, current event,
  timeline » (11). `-39` merges them: header, video, current event, controls, panel.
- O4 — Whether the header score is delayed with the video (`-59`, spoiler prevention) or shown at once.
- O5 — Whether RANKING (« Live Statistics ») is a fourth control in Video-First mode, or only in the Companion View
  (`-31`, `-48`).
- O6 — Spectator consent before loading Twitch (`-67`, `-89`) and the anonymous observability events
  (`-96`, `-97`): both are added by this alignment; the working draft only asked for the club's consent.
- O7 — Local use without a server: the video needs the accounts, share links and realtime channel of SYS-SHARE; a
  local-only mode (video beside a local archive) is not specified.
- O8 — Breakpoints 1024 px and 720 px (`-43`) differ from the CSS breakpoints already in `spectator.css` (1100, 900,
  780, 480 px).

### Risks

Clock differences between the calibrating device, the producer and the spectator devices add to the offset (the
formula of `-55` compares the time on the calibrating device with the event time, `-57` compares it with the spectator
device time); a server time reference may be needed (SYS-SYNC). The Twitch embed and its API are third-party and may
change; a Twitch outage never affects the data (`-06`). Ad blockers and tracking protection may block the player (`-73`).
