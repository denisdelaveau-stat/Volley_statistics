# SYS-DATA — Local data model and storage

| Field | Value |
|---|---|
| Spec ID | `SYS-DATA` |
| Status | Current |
| Version | 1.36 |
| Applies to | VollEYes v1.29.0 |
| Last review | 2027-01-01 |
| Source of truth | `js/shared-domain.js` (`STORAGE`, `readStored`), `js/index-navigation-new-match.js` (match creation, team library, settings), `js/index-capture-tools.js` (events, chart data), `runtime-input.js` (preferences, substitutions), `team-management.js`, `match-hub.js` (history, library state) |
| Related specs | SYS-ARCH, SYS-JSON (exported and imported documents), DOM-MATCH, DOM-LINEUP, DOM-SUBS, DOM-LIBERO, UI-* |

## 1. Purpose

Specifies everything VollEYes keeps in the browser: the storage keys, who writes and reads them, and the format of
the active match (Capture v1). Without an account nothing is sent to a server; what an account sends is specified by
SYS-SHARE and SYS-SERVER.

## 2. Scope

- In scope: localStorage and sessionStorage keys, the Capture v1 match, event, substitution and chart formats, the
  team library, settings and preferences, reading rules.
- Out of scope: the unified JSON v2.1 document and the exported file formats (SYS-JSON, UI-REPORTS).

## 3. Definitions

- Active match: the single editable match (`volleyCapture.match.v1` and its events).
- Capture v1: the local format of the active match; also the format of a saved or exported capture
  (`{format: 'volley-live-capture', version: 1, match, events, chartData}`).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-DATA-01` | Without an account, all data stays on the device, in the browser storage of the application origin, and nothing is sent over the network. With an account (SYS-SHARE-29), the synchronized matches, the clubs, teams and players go to the server of the configuration (SYS-SERVER); a share link sends the public view only (SYS-SHARE). The page `privacy.html` tells the user what is sent, where and for how long. | Product decision (privacy, offline); privacy review 2026-12-17 |
| `SYS-DATA-02` | Every storage key is defined once in `VolleyDomain.STORAGE` (section 6.1); a key never changes meaning: a new format gets a new versioned key. | SYS-ARCH-11 |
| `SYS-DATA-03` | There is one active match at a time; starting a new match requires saving or discarding the current one (UI-HUB). | Product decision |
| `SYS-DATA-04` | The active match is stored as three keys: the match object, its events and its chart data; they are written together after every change. | Product rule |
| `SYS-DATA-05` | Events are append-only: an action, a substitution or a libero change adds an event; only the last event can be deleted (UI-CAPTURE). | Event sourcing |
| `SYS-DATA-06` | Reading a stored value never stops the application: a missing, empty or unreadable value gives the default, and an unreadable value is reported in the console with its key. | Robustness |
| `SYS-DATA-07` | Finished and imported matches are kept in the Match Library history, most recent first, at most 100. | Product rule |
| `SYS-DATA-08` | The document selected for the Coach View is kept for the browser session only (`sessionStorage`); the document selected for the Spectator View is kept in `localStorage` so that a reload shows it again. | Product rule |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Storage unavailable (private mode, quota) | Reads return the default (`SYS-DATA-06`); writes may fail and are reported by the screen that writes; the capture writes its journal and chart data together or not at all (UI-CAPTURE-29). |
| Corrupted JSON in a key | Default value, console warning naming the key. |
| Match recorded by an older version | Read as is: missing fields take their defaults (for example no `setLineups`: DOM-LINEUP-04). |

## 6. Data

### 6.1 Storage keys

| Key (`VolleyDomain.STORAGE`) | Storage | Written by | Content |
|---|---|---|---|
| `captureMatch` = `volleyCapture.match.v1` | local | wizard, capture | Active match object (6.2) |
| `captureEvents` = `volleyCapture.events.v1` | local | capture | Events of the active match (6.3) |
| `captureChartData` = `volleyCapture.chartData.v1` | local | capture | One point per scoring rally of the current set (6.5) |
| `captureStage` = `volleyCapture.stage` | session | navigation | `capture` to reopen the capture screen after a reload |
| `teamLibrary` = `volleyCapture.library.v1` | local | Team Management, wizard | Reusable teams (6.6) |
| `settings` = `volleyCapture.settings.v1` | local | Settings | `{setsToWin: 2 or 3}` |
| `runtimeInputPreferences` = `volleyCapture.runtimeInput.preferences.v1` | local | capture options | `{runtimeMode: 'FOCUS', 'FLOW' or 'SPEECH' (a former 'SPEED' or 'GAMEPAD' opens the default mode), runtimeHighlights, runtimeHaptics, runtimeFocusLayout}` |
| `matchHistory` = `volleyMatchHub.history.v1` | local | Match Hub, Match Library | Saved and imported matches, max 100 and at most 3.5 million characters: beyond, the oldest matches kept on the server are removed first (6.7, UI-LIBRARY-32) |
| `matchLibrarySelected` = `volleyMatchLibrary.selected.v1` | local | Match Library | Last opened match |
| `libraryFilter` = `vl.library.filter`, `librarySelectedId` = `vl.library.selectedId` | local | Match Library | Filter and selected row |
| `analysisReplay` = `volleyAnalysis.replay.v1`, `analysisReplaySource` = `volleyAnalysis.replay.source.v1` | session | Match Library, Coach View | Document opened in the Coach View and its file name |
| `analysisUnloaded` = `volleyAnalysis.unloaded.v1` | session | Coach View | `1` when the coach unloaded the data |
| `coachViewProfile` = `volleyLive.coachView.v1` | local | Removed | Former configuration of the Coach View tab bar; never read (UI-COACH-HOME-18) |
| `coachProfiles` = `volleyLive.coachProfiles.v1` | local | Removed | Former Coach View profiles; never read (UI-COACH-HOME-18) |
| Cache `volleylive-voice-model-v1` | Cache API | voice capture | `vendor/vosk/vosk.js` and `models/vosk-model-small-fr-0.22.tar.gz` (42 MB) after the first SPEECH use; kept by the service worker across versions (UI-CAPTURE-VOICE-15) |
| `voicePad` = `volleyCapture.voicePad.v1` | local | Settings | `{talk, undo}`: controller button indexes of the voice capture (default 7 = R2, 6 = L2; UI-CAPTURE-VOICE-17) |
| `voiceLog` = `volleyCapture.voiceLog.v1` | local | voice capture | The 200 latest recognitions: time, language, transcript, parsed command, confidence, decision, error, time from release; never audio (UI-CAPTURE-VOICE-12) |
| `coachInsightsLog` = `volleyLive.coachInsightsLog.v1` | local | Removed | Former insight history of « Analyse »; never read (UI-COACH-HOME-18) |
| `coachSession` = `volleyLive.coachSession.v1` | session | Removed | Former profile session; never read (UI-COACH-HOME-18) |
| `captureTimeouts` = `volleyCapture.timeouts.v1` | local | Coach View « Synthèse » | `{matchId, timeouts: [{set, team: "US" or "OPP", afterRally, scoreA, scoreB, at}]}`; ignored for another match (UI-COACH-SET-SUMMARY-27) |
| `setSummaryShown` = `volleyLive.setSummaryShown.v1` | session | capture | `<match id>:<set>` of the last end-of-set card opened automatically (UI-COACH-SET-SUMMARY-01) |
| `mvpShown` = `volleyLive.mvpShown.v1` | session | capture | `<match id>` of the last SCORE or JOUEUR match whose MVP dialog opened automatically (UI-COACH-MVP-02) |
| `mvpMediaPaths` = `volleyLive.mvpMediaPaths.v1` | local | capture | `{ "<club id>|<team name>": { logo, team, players: { <number>: path } } }`, the last `team_media` answer per team, so the MVP card finds its media offline; the files themselves are kept in IndexedDB `volleyMvpMedia` (store `files`, key = path) (UI-COACH-MVP-63) |
| `spectatorMvpShown` = `volleySpectator.mvpShown.v1` | local | spectator | `{ <match id>: { s: '<type>:<number>', at } }`, the MVP decisions already announced on this device, the 50 latest matches (UI-COACH-MVP-50) |
| `spectatorArchive` = `volleySpectator.archive.v1`, `spectatorArchiveName` = `volleySpectator.archiveName.v1` | local | Match Library | Document shown by the Spectator View and its name |
| `spectatorTimelineOrder` = `volleySpectator.timeline.order`, `spectatorTimelineWindow` = `volleySpectator.timeline.window` | local | Spectator View | Timeline order and number of rallies shown |
| `spectatorFollow` = `volleySpectator.follow.v1` | local | Spectator View, FOLLOW tab | `{ version: 1, followed: [{ slot 0-2, team HOME/AWAY, number, playerId, name }], selected, team, scope match/set, alerts { on, system, seen } }`: the players followed on this device, at most three; an unreadable value gives the empty default and a console warning (UI-SPECTATOR-14) |
| `language` = `volleyLive.language.v1` | local | Settings | `fr` or `en` (SYS-I18N) |
| `theme` = `volleyLive.theme.v1` | local | Settings | `night`, `carbon` or `light`; a stored `cement` / `ciment` / `intense` is migrated to `light`; any other value means `night` (SYS-DESIGN-09) |
| `splash` = `volleyLive.splash.v1` | local | Settings, `js/splash.js` | `on` or `off`; absent means `on`: the launch animation plays (UI-HOME-21, -28) |
| `reset` = `volleyLive.reset.v1` | local | `js/sync-account.js` | time (ms) of the last « Mot de passe oublié ? » request; a link used within an hour opens the new password (UI-HOME-29); removed once the password is saved or the box cancelled |
| `pendingEmail` = `volleyLive.pendingEmail.v1` | local | `js/sync-account.js` | The address of a sign-up not confirmed yet, for « En attente de validation (e-mail) » (SYS-SHARE-52); removed at the sign-in |
| `pendingToken` = `volleyLive.pendingToken.v1` | local | `js/sync-account.js` | { email, token }: the random token of the waiting sign-up, asked to the server (SYS-SHARE-54); removed at the sign-in. Beside it, IndexedDB `vh-pending-signup`: the password of the sign-up, encrypted, a day at most |
| `invite` = `volleyLive.invite.v1` | local | `rejoindre.html` (`js/page-join.js`) | The token of an invitation link (UI-ADMIN-47), kept while the person signs in or creates an account; removed once the invitation is accepted or refused. |
| `playerTiers` = `volleyLive.playerTiers.v1` | none | Retired on 2026-12-09 (UI-PLAYER-CARD-114) | The key is no longer written nor read; a copy left on a device changes nothing |
| `spectatorSound` = `volleylive.spectator.soundEnabled` | local | Spectator View | `true` / `false`: « Son » check box of the live effects and results, default ON (UI-SPECTATOR-TIMELINE-20) |
| `spectatorAnimations` = `volleySpectator.animations.enabled` | local | Spectator View | `true` / `false`: « Anim. » check box of the action overlays, checked by default (UI-SPECTATOR-CELEBRATIONS-40) |
| `spectatorInsightsEnabled` = `volleySpectator.insights.enabled` | local | Spectator View | `true` / `false`: REPÈRES ON/OFF of What Matters Now, default ON; anything else reads as ON (UI-SPECTATOR-16) |
| `gamepadConfig` = `volleyCapture.gamepadConfig.v1` | local | capture (physical controller) | Button mapping of the controller (UI-CAPTURE) |
| `deviceId` = `volleyLive.deviceId.v1` | local | synchronized capture | `dev-<uuid>`, one per device, kept for ever: the server knows the single writer of a match by it (SYS-SHARE) |
| `syncConfig` = `volleyLive.syncConfig.v1` | local | account, links | `{url, key}`: server address and public key of the device when `js/sync-config.js` has none (development, or given by a subscription or notification link) |
| `account` = `volleyLive.account.v1` | local | `js/sync-account.js` | `{userId, clubId}`: the club the account worked in, for a start without network |
| `clubs` = `volleyLive.clubs.v1`, `activeClub` = `volleyLive.activeClub.v1` | local | `js/sync-account.js` | The clubs of the account and the active one (SYS-SHARE-24) |
| `outbox` = `volleyLive.outbox.v1` | local | synchronized capture | `{matchId, items, …}`: changes not yet acknowledged by the server (SYS-SHARE, SYS-SERVER) |
| `supporterLive` = `volleyLive.supporterLive.v1` | local | synchronized capture (`js/supporter-live.js`) | `{matchId, teamId, club, state, …}`: the live of this match on the page of a club, as last known (UI-WIZARD-17) |
| `serverMatches` = `volleyLive.serverMatches.v1` | local | Match Library | The last list of the server matches, for the signed-in account only |
| `shareToken` = `volleyLive.shareToken.v1` | session | Spectator View | The share or club link being followed (UI-SPECTATOR-11) |
| `shareCopy` = `volleyLive.shareCopy.v1` | local | Spectator View | `{id, rows}`: the last read copy of a shared match, shown offline |
| `subscribe` = `volleyLive.subscribe.v1` | session | supporters | A subscription link waiting for the sign-in (SYS-SHARE) |
| `notifyPending` = `volleySpectator.notifyPending.v1` | local | « 🔔 ÊTRE PRÉVENU » | `{token, hash, at}`: the request waiting for the e-mail link, one hour at most (UI-SPECTATOR-17) |
| `notifyPrompted` = `volleySpectator.notifyPrompted.v1` | local | « 🔔 ÊTRE PRÉVENU » | The matches whose invitation was already shown |
| `videoConsent` = `volleySpectator.video.consent`, `videoDelay` = `volleySpectator.video.delay` | local | Spectator View video | `1` once the video is accepted; the delay in seconds (UI-SPECTATOR-VIDEO) |
| `videoOff` = `volleySpectator.video.off`, `videoPanels` = `volleySpectator.video.panels`, `videoInviteOff` = `volleySpectator.video.inviteOff` | session | Spectator View video | Video hidden, panels shown beside it, invitation closed for the visit |

### 6.2 Match object (Capture v1)

| Field | Content |
|---|---|
| `id`, `name`, `createdAt`, `status` | `match_<time>`, display name, ISO date, `in_progress` or `completed` |
| `detailLevel` | `advanced` (COMPLET, `entryMode` FULL), `basic` (SCORE: the Spectator View shows the score and no player event) or `focus` (JOUEUR); an older match may say `basic` |
| `entryMode` | `SCORE`, `PLAYER` or `FULL`, chosen in the wizard (UI-WIZARD-10); absent on an older match, which reads as `FULL` (`VolleyEntryMode.of`, `js/entry-mode.js`) |
| `focus` | `PLAYER` only: `{player}`, the number of the followed player (UI-WIZARD-12) |
| `setStarts` | `SCORE` and `PLAYER` only: `{<set>: {first: 'service' or 'reception'}}`, the choice made when a set after the first starts (set start sheet, UI-CAPTURE-28); a set without one alternates from the closest earlier known start (DOM-MATCH-12, `VolleyEntryMode.firstServer`) |
| `capture` | `{mode: 'local'}`, or `{mode: 'synchronized', serverMatchId, clubId, clientId}` for a match sent to the server as it is captured (SYS-SHARE) |
| `team` | `{name, rosterMax, players: [numbers present], roster: [{number, name, position, present, focus}]}`; `position` is `setter`, `oh`, `mb`, `opp` or `libero` |
| `opponent` | `{name}` |
| `startingLineup`, `startingRotation`, `setLineups` | Line-up of set 1 and of later sets (DOM-LINEUP); empty in `SCORE`; in `PLAYER` the rotation holds only the followed player, in the zone given at the start of the set, or nothing |
| `firstRally` | `{antibesState: 'service' or 'reception'}` (DOM-MATCH-11) |
| `format` | `{setsToWin, setPoints: 25, decidingSetPoints: 15}` |
| `currentSet` | Number of the set being played |
| `subs` | Substitutions and libero changes (6.4) |

### 6.3 Event

| Field | Content |
|---|---|
| `id`, `eventId` | Order number; unique identifier (`evt_…`), a duplicate is refused |
| `set`, `setNumber`, `timestamp`, `time` | Set, ISO date, local time |
| `player`, `authorSide`, `playerId`, `playerNumber`, `playerRole` | Author: shirt number, `T` (our team) or `A` (opponent); `HOME` / `AWAY`; role code |
| `action`, `actionCode`, `result`, `status` | `service`, `reception`, `set`, `attack`, `block`, `defense`, `freeball` (and `team`, `adverse`); `point`, `error`, `neutral`; canonical codes |
| `winningTeam`, `pointOrigin` | `team1`, `team2` or `null`; `earned` or `opponent_error` (DOM-MATCH) |
| `scoreA`, `scoreB`, `scoreBefore`, `scoreAfter`, `rotation` | Score after the event, score before and after, number of rotations of the set |
| `inputMode`, `inputSource`, `schemaVersion` | `FOCUS`, `FLOW`, `SPEECH` (former events may hold `SPEED` or `GAMEPAD`); `touch`, `gamepad` or `voice` (diagnostic only); `runtime-input-v1` |
| `type` / `eventType` = `SUBSTITUTION` | Substitution or libero change event: `playerOut`, `playerIn`, `exceptional`, `libero`, `unable`, `redesignated` |

### 6.4 Substitution entry (`match.subs[]`)

`{set, at, rally, out, in, position, eventId, ts}` plus `exceptional`, `libero`, `unable`, `redesignated` when they
apply (DOM-SUBS, DOM-LIBERO). `at` is the number of events of the set recorded before it.

### 6.5 Chart point (`volleyCapture.chartData.v1`)

`{n, a, b, w, c, action, result, winningTeam, pointOrigin, ts}`: rally number in the set, score, winning side
(`A` / `B`), author (0 for the opponent). Rebuilt from the events of the current set.

### 6.6 Team library (`volleyCapture.library.v1`)

`{team: {<name>: {team, maxPlayers: 40, roster: [numbers], info: {<number>: {name, pos}}, savedAt}}, lineup, rot}`.

### 6.7 Match history entry (`volleyMatchHub.history.v1`)

A summary (`id`, `status`, teams, current set and points, sets won, dates, `sourceName`, `sourceType`: `finished` or
`imported`) and the full document in `raw` (Capture v1 or unified v2.1).

## 7. Interface

`VolleyDomain.STORAGE` (frozen) and `VolleyDomain.readStored(key, fallback, storage)` (`SYS-DATA-06`).

## 8. Accessibility and language

Not applicable. The interface language is stored under `volleyLive.language.v1` (SYS-I18N).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-DATA-01` | Manual review: without a configuration or a session the application makes no network call other than the service worker cache (SYS-PWA); `tests/home/test_account.py::test_without_configuration_the_card_says_matches_stay_local`; `tests/home/test_privacy.py::test_home_links_the_privacy_page_in_both_languages` |
| `SYS-DATA-02` | `tests/unit/storage.test.js` « returns the stored value »; SYS-ARCH-11 review |
| `SYS-DATA-03` | `tests/library/test_match_hub_save.py::test_save_failure_keeps_the_current_match`, `::test_successful_save_archives_then_clears_the_current_match` |
| `SYS-DATA-04`, `-05` | `tests/capture/test_chart_data.py::test_scoring_rallies_are_stored_reloaded_and_exported_without_a_statistics_panel`; `tests/capture/test_history_delete.py::test_only_latest_row_is_deletable_and_double_delete_is_guarded`; `tests/capture/test_runtime_input.py::test_rapid_double_result_tap_creates_one_event` |
| `SYS-DATA-06` | `tests/unit/storage.test.js` « returns the fallback for corrupted JSON and reports the key », « returns the fallback when the storage itself is unavailable » |
| `SYS-DATA-07` | `tests/library/test_match_library.py::test_finished_filter_includes_local_and_imported_matches` |
| `SYS-DATA-08` | `tests/coach/test_empty_state.py::test_coach_empty_file_replay_and_unload`; `tests/library/test_match_library.py::test_selected_match_actions_keep_coach_spectator_and_reports_routes` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-27 | First version; replaces the "Storage" section of `docs/ARCHITECTURE.md` and the storage parts of the former interface specs. |
| 1.1 | 2026-11-28 | Adds the `theme` key (`volleyLive.theme.v1`). |
| 1.2 | 2026-11-28 | Adds the `spectatorSound` key (`volleylive.spectator.soundEnabled`). |
| 1.3 | 2026-11-29 | Adds the `setSummaryShown` key (`volleyLive.setSummaryShown.v1`). |
| 1.4 | 2026-11-29 | Adds the `captureTimeouts` key (`volleyCapture.timeouts.v1`). |
| 1.5 | 2026-11-29 | Adds the `coachViewProfile` key (`volleyLive.coachView.v1`). |
| 1.6 | 2026-11-29 | Adds the `coachProfiles` and `coachSession` keys; `coachViewProfile` is migrated into a profile then removed. |
| 1.7 | 2026-11-29 | Adds the `coachInsightsLog` key (UI-COACH-INSIGHTS-ADVANCED). |
| 1.8 | 2026-11-30 | `theme`: values `light` (formerly `cement`) and `intense`. |
| 1.9 | 2026-11-30 | Capture: modes without SPEED and with SPEECH, `inputSource`; `voiceLog` key (UI-CAPTURE-VOICE). |
| 1.10 | 2026-11-30 | Cache `volleylive-voice-model-v1` of the speech engine and model (UI-CAPTURE-VOICE-15). |
| 1.11 | 2026-11-30 | `coachViewProfile`, `coachProfiles`, `coachSession`, `coachInsightsLog` removed with the configurator, profiles and « Analyse » (REQ1, REQ2): deleted on load. |
| 1.12 | 2026-12-01 | `captureTimeouts` written by « Synthèse » (« Temps mort » merged, REQ4). |
| 1.13 | 2026-12-05 | Adds the `playerTiers` key (`volleyLive.playerTiers.v1`, UI-PLAYER-CARD 4.14). |
| 1.14 | 2026-12-09 | The `playerTiers` key is retired and deleted on load (UI-PLAYER-CARD 1.18). |
| 1.15 | 2026-12-14 | Adds the `spectatorFollow` key (`volleySpectator.follow.v1`, UI-SPECTATOR-14). |
| 1.16 | 2026-12-14 | `spectatorFollow` gains `scope` (match or set). |
| 1.17 | 2026-12-15 | `spectatorFollow` gains `alerts` (`on`, `system`, `seen`). |
| 1.18 | 2026-12-15 | Adds the `spectatorInsightsEnabled` key (`volleySpectator.insights.enabled`, REPÈRES ON/OFF, UI-SPECTATOR-16). |
| 1.19 | 2026-12-17 | `-01` corrected: nothing leaves the device without an account; with an account or a share link the data goes to the server (SYS-SHARE, SYS-SERVER); the privacy page `privacy.html`. |
| 1.20 | 2026-12-19 | Adds the `splash` key; the history keeps at most 3.5 million characters (UI-LIBRARY-32). |
| 1.21 | 2026-12-19 | Adds the `reset` key (forgotten password, UI-HOME-29). |
| 1.22 | 2026-12-19 | Storage full: the capture writes its journal and chart data together or not at all (UI-CAPTURE-29). |
| 1.23 | 2026-12-21 | Audit lot D: the match object of the entry modes (`entryMode`, `focus`, `setStarts`, `detailLevel` per mode) and `capture` (local or synchronized). |
| 1.24 | 2026-12-21 | Audit lot F: the keys of the server, sharing, notifications, video, gamepad, device and TEST role are listed (all in `VolleyDomain.STORAGE`); the former Coach View keys and `playerTiers` are no longer deleted on load, only never read. |
| 1.25 | 2026-12-21 | Adds the `spectatorAnimations` key (`volleySpectator.animations.enabled`, « Anim. » check box, UI-SPECTATOR-CELEBRATIONS-40). |
| 1.26 | 2026-12-22 | `spectatorSound` is now the « Son » check box (UI-SPECTATOR-CELEBRATIONS-40). |
| 1.27 | 2026-12-22 | Adds the `mvpShown` key (`volleyLive.mvpShown.v1`); the match MVP decision is `match.mvp` (UI-COACH-MVP). |
| 1.28 | 2026-12-22 | Adds the `spectatorMvpShown` key (`volleySpectator.mvpShown.v1`, UI-COACH-MVP M3). |
| 1.29 | 2026-12-22 | Adds the `mvpMediaPaths` key and the IndexedDB `volleyMvpMedia` (UI-COACH-MVP M4b). |
| 1.30 | 2026-12-23 | The `testMode` key is removed with the TEST mode (passe 1.0 saisie, S02). |
| 1.31 | 2026-12-23 | Passe 1.0 saisie (S07): `runtimeMode` no longer takes GAMEPAD (a stored one opens the default mode); `gamepadConfig` is for the physical controller. |
| 1.32 | 2026-12-24 | `theme`: `intense` removed, migrated to `light`. |
| 1.33 | 2026-12-30 | Key pendingEmail (SYS-SHARE-52) |
| 1.34 | 2026-12-30 | Key pendingToken (SYS-SHARE-54) |
| 1.35 | 2026-12-31 | Key invite of the invitation page, now in the map (it was used by an inline script the check did not see). |
| 1.36 | 2027-01-01 | Key `supporterLive` (SL2) |
