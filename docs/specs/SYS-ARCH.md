# SYS-ARCH — Architecture: modules, load order, shared contracts

| Field | Value |
|---|---|
| Spec ID | `SYS-ARCH` |
| Status | Current |
| Version | 1.28 |
| Applies to | VollEYes v1.30.0 |
| Last review | 2027-01-02 |
| Source of truth | `index.html`, `spectator.html`, `admin.html`, `connexion.html`, `club-request.html`, `rejoindre.html`, `aide.html`, `privacy.html`, `js/`, `vendor/`, `statistics/adapter.js`, `eslint.config.js` (global namespaces) |
| Related specs | SYS-DATA (storage), SYS-JSON (match document), SYS-I18N, SYS-PWA, SYS-SEC, SYS-QA, SYS-SHARE, SYS-SERVER, every DOM-* and UI-* spec |

## 1. Purpose

Describes how VollEYes is built: the pages, the modules and their load order, the shared contracts between modules
and the rules every module follows. A developer reads this first.

## 2. Scope

- In scope: pages, module map, load order, global and private namespaces, data flow principles.
- Out of scope: storage formats (SYS-DATA, SYS-JSON), offline cache (SYS-PWA), test organisation (SYS-QA), the
  behaviour of each screen (UI-*) and rule set (DOM-*).

## 3. Definitions

- Page: an HTML entry point. Module: a classic script (no ES modules, no bundler) that defines one namespace on
  `window`.
- Active match: the single editable match of the capture (SYS-DATA). Selected document: a read-only match opened from
  the Match Library.

## 4. Requirements

### 4.1 Structure

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-ARCH-01` | The application is static files (HTML, CSS, classic JavaScript) with no build step. Its only third-party code is bundled, unmodified, in `vendor/` and served with the app: `vendor/supabase/supabase.js` (supabase-js, MIT: account, synchronisation and sharing, SYS-SHARE), `vendor/qrcode/qrcode.js` (MIT: QR codes of the invitation kit, UI-LIBRARY) and `vendor/vosk/vosk.js` (vosk-browser 0.0.8, Apache 2.0) with `models/vosk-model-small-fr-0.22.tar.gz`, loaded only when SPEECH is used (UI-CAPTURE-VOICE); the model is not kept in the repository but in the GitHub release `voice-model-fr-0.22`: `tools/fetch_voice_model.py` puts it in `models/` (checked by its SHA-256), the Pages deployment runs it so that the site serves it from its own origin. No script is loaded from another site. Every screen except the server features works from a web server or from `file://` (SPEECH needs a web server: microphone and cache). Node.js is only used by the development tooling. | Product decision |
| `SYS-ARCH-02` | It has eight pages: `index.html` (Home, navigation, Settings, Team Management, New Match wizard, capture, Match Hub, Match Library, reports, Coach View), `spectator.html` (Spectator View, club and team pages), `admin.html` (admin console, UI-ADMIN), `connexion.html` (sign in and sign up), `club-request.html` (request for a club), `rejoindre.html` (answer to a staff invitation), `aide.html` (help and club guide) and `privacy.html` (privacy notice, static, with only an inline language switch). | Product decision |
| `SYS-ARCH-03` | Each page loads its scripts in a fixed order (section 7.1); a module only uses at load time the namespaces of the modules loaded before it. A call to a module loaded later goes through a deferred wrapper. | Classic scripts |
| `SYS-ARCH-04` | A namespace read as a bare name is declared in `eslint.config.js`; ESLint (`no-undef`, zero warnings) rejects any other global. The other namespaces (section 7.2) are read through `window.` and checked for presence by their callers. | Maintainability |
| `SYS-ARCH-05` | The Coach View and Spectator View modules share one private namespace each (`window.VolleyCoachParts`, `window.VolleySpectatorParts`) and expose one public API (`window.VolleyCoach`, `window.VolleySpectator`). | Maintainability |
| `SYS-ARCH-06` | The capture modules communicate through one documented object, `window.VolleyCapture` (section 7.3), not through ad-hoc globals. | Maintainability |

### 4.2 Data flow

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-ARCH-07` | Only the New Match wizard and the capture write the active match; the Match Library, Coach View, Spectator View and reports read a document and never modify the active match. The one exception: the Coach View records the timeouts of the live match, in a key of their own (`volleyCapture.timeouts.v1`, UI-COACH-SET-SUMMARY-27). | Write / read separation |
| `SYS-ARCH-08` | Score, sets, service, rotation, libero, statistics and reports are rebuilt from the recorded events; no derived value is the source of another. The chart data (`volleyCapture.chartData.v1`) and the per-event snapshots (rotation, scores) are caches written with the events. | Event sourcing |
| `SYS-ARCH-09` | The volleyball rules live in pure modules without DOM access (`VolleySets`, `VolleyRotation`, `VolleySubstitutions`, `VolleyDomain.lineup`), shared by every screen and unit-tested in Node. | Single source of truth |
| `SYS-ARCH-10` | `statistics/adapter.js` is the boundary for match documents (validation, Capture v1 migration, Coach and Spectator data); it also runs in Node, so it keeps its own copy of the rotation and line-up rules, kept identical by a consistency test. | SYS-JSON, DOM-ROTATION-08 |
| `SYS-ARCH-11` | Storage keys and role maps are only defined in `js/shared-domain.js` (`VolleyDomain`); no module writes a key as a literal, except those that run without it, whose literal is the value of the map: `statistics/adapter.js` (see `SYS-ARCH-10`; it also reads the keys of former formats), `js/splash.js` (loaded before it), `js/sync-config.js` and `js/sync-account.js` (also on `admin.html`), `js/spectator-follow-model.js` (also loaded by Node). Small helpers shared by the screens live there too: `readStored`, `pct`, `parseHash`, `hhmm`; HTML escaping is `VolleyDom.esc` only. | SYS-DATA, audit lot F |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| A module throws while loading | The page reports the error in the console; the tests fail on any page error (SYS-QA). |
| Spectator opened without a selected document | Empty state (UI-SPECTATOR). |
| Coach View opened without a match | Empty state (UI-COACH). |

## 6. Data

See SYS-DATA (browser storage) and SYS-JSON (match document). The pages exchange data only through storage: the
Match Library writes the selected document for the Coach View (`sessionStorage`) or the Spectator View
(`localStorage`).

## 7. Interface

### 7.1 Load order

The lists below are the `<script>` tags of each page, in order; `tests/unit/arch-load-order.test.js` checks them
against the pages.

`index.html`, in the head: `js/splash.js`, `js/shared-dom.js`, `js/shared-domain.js`, `js/shared-theme.js`, `js/shared-role.js`, `js/i18n/fr.js`, `js/i18n/en.js`, `js/shared-i18n.js`, `js/shared-player-ui.js`, `js/shared-match-mark.js`, `js/quintesscene-export.js`, `js/shared-score-gap.js`, `statistics/adapter.js`, `js/shared-player-model.js`, `js/i18n-apply.js`; in the body: `VolleyI18n.apply()` (inline), `js/index-match-rules.js`, `js/entry-mode.js`, `js/index-rotation.js`, `js/index-substitution-rules.js`, `js/index-capture-engine.js`, `js/index-report.js`, `js/report-model.js`, `js/report-html.js`, `js/report.js`, `js/index-set-lineup.js`, `js/index-set-start.js`, `js/index-capture-tools.js`, `js/planned-match.js`, `js/index-navigation-new-match.js`, `team-management.js`, `js/orientation-matrix.js`, `js/orientation-advice.js`, `vendor/supabase/supabase.js`, `js/sync-config.js`, `js/sync-outbox.js`, `js/sync-client.js`, `js/sync-account.js`, `js/sync-account-ui.js`, `js/role-account.js`, `js/sync-document.js`, `js/sync-library.js`, `js/supporter-live.js`, `js/sync-capture.js`, `js/sync-capture-ui.js`, `js/shared-video.js`, `vendor/qrcode/qrcode.js`, `js/invite-kit.js`, `js/sync-share.js`, `js/push-config.js`, `js/push.js`, `js/supporter.js`, `settings.js`, `js/index-pwa.js`, `js/update-prompt.js`, `coach-live-config.js`, `js/coach-core.js`, `js/coach-rotations.js`, `js/coach-overview-model.js`, `js/coach-overview.js`, `js/coach-roster-model.js`, `js/coach-roster.js`, `js/coach-duel-model.js`, `js/coach-duel.js`, `js/shared-ranking.js`, `js/coach-ranking.js`, `js/coach-team.js`, `js/coach-live.js`, `js/coach-sheet.js`, `js/coach-sheet-tabs.js`, `js/coach-matrix.js`, `js/coach-set-summary-model.js`, `js/coach-set-summary.js`, `js/match-mvp-model.js`, `js/match-mvp-media.js`, `js/match-mvp-card.js`, `js/match-mvp.js`, `js/coach-mvp-history.js`, `js/coach-attack-model.js`, `js/coach-home.js`, `js/coach-nav.js`, `js/coach-insights-model.js`, `js/coach-insights.js`, `coach.js`, `js/library-storage.js`, `match-hub.js`, `runtime-input.js`, `js/gamepad-input.js`, `js/voice-command.js`, `js/voice-engine.js`, `js/voice-capture.js`, `js/voice-test.js` (`vendor/vosk/vosk.js` is loaded by `js/voice-engine.js` only when SPEECH is used).

`spectator.html`, in the head: `js/shared-dom.js`, `js/shared-domain.js`, `js/shared-theme.js`, `js/shared-role.js`; in the body: `js/i18n/fr.js`, `js/i18n/en.js`, `js/shared-i18n.js`, `js/shared-player-ui.js`, `js/shared-match-mark.js`, `js/quintesscene-export.js`, `js/i18n-apply.js`, `VolleyI18n.apply()` (inline), `statistics/adapter.js`, `js/shared-player-model.js`, `coach-live-config.js`, `spectator-live-config.js`, `js/spectator-core.js`, `js/spectator-live-score.js`, `js/shared-ranking.js`, `js/spectator-ranking.js`, `js/spectator-follow-model.js`, `js/coach-roster-model.js`, `js/spectator-follow-alerts.js`, `js/spectator-follow-stats.js`, `js/spectator-follow.js`, `js/spectator-timeline.js`, `js/spectator-graph.js`, `js/spectator-celebrations.js`, `js/spectator-effects.js`, `js/spectator-wmn.js`, `js/spectator-wmn-view.js`, `vendor/supabase/supabase.js`, `js/sync-config.js`, `js/sync-account.js`, `js/sync-document.js`, `js/sync-share-view.js`, `js/spectator-share.js`, `js/spectator-club-page.js`, `js/spectator-team-page.js`, `js/spectator-clubs.js`, `vendor/qrcode/qrcode.js`, `js/invite-kit.js`, `js/spectator-page-share.js`, `js/spectator-mvp.js`, `spectator.js`, `js/shared-video.js`, `js/spectator-video.js`, `js/spectator-video-share.js`, `js/sync-library.js`, `js/push-config.js`, `js/push.js`, `js/index-pwa.js`, `js/spectator-notify.js`.

`admin.html`: `js/shared-dom.js`, `js/page-i18n.js`, `js/admin-i18n.js`, `vendor/supabase/supabase.js`, `js/sync-config.js`, `js/sync-account.js`, `js/admin-media.js`, `js/admin-calendar.js`, `js/ffv-parser.js`, `js/admin-official.js`, `js/admin-wizard.js`, `js/admin-publication.js`, `js/admin-page-clubs.js`, `js/admin-page-calendar.js`, `js/admin-page-players.js`, `js/admin-page-platform.js`, `js/admin-page-staff.js`, `js/admin-page-matches.js`, `js/admin.js`.

`connexion.html`: `vendor/supabase/supabase.js`, `js/sync-config.js`, `js/sync-account.js`, `js/page-i18n.js`, `js/page-connexion.js`.

`rejoindre.html`: `vendor/supabase/supabase.js`, `js/sync-config.js`, `js/sync-account.js`, `js/page-i18n.js`, `js/page-join.js`.

`club-request.html`: `vendor/supabase/supabase.js`, `js/sync-config.js`, `js/page-i18n.js`, `js/page-club-request.js`.

`aide.html`: `js/page-i18n.js`, `js/page-legal.js`.

`privacy.html`: `js/page-i18n.js`, `js/page-legal.js`.

### 7.2 Namespaces

| Namespace | Module | Role | Spec |
|---|---|---|---|
| (none) | `js/i18n-apply.js` | Applies the language once the page exists (index, spectator), out of the page for the CSP | SYS-I18N, SYS-SEC-14 |
| (none) | `js/page-legal.js`, `js/page-club-request.js`, `js/page-connexion.js`, `js/page-join.js` | Script of the help and privacy pages, of the club request, of the sign-in page and of the invitation page, out of the pages for the CSP | UI-ADMIN, SYS-SHARE, SYS-SEC-14 |
| `VolleyDom` | `js/shared-dom.js` | `esc()` for HTML; `holdFocus()` keeps the keyboard in a dialog built of plain elements | SYS-SEC, SYS-DESIGN-12 |
| `VolleyDomain` | `js/shared-domain.js` | Storage keys, `readStored()`, `pct()`, `parseHash()`, `hhmm()`, role maps, `court`, `lineup` | SYS-DATA, DOM-ROTATION, DOM-LINEUP |
| `VolleyTheme` | `js/shared-theme.js` | Visual theme (NUIT, CARBONE, CLAIR), applied before the first paint | SYS-DESIGN, UI-HOME |
| `VolleyRole` | `js/shared-role.js` | Role chosen in Settings (home cards) | UI-HOME |
| `VolleyI18nMessages`, `VolleyI18n` | `js/i18n/*.js`, `js/shared-i18n.js` | Translations | SYS-I18N |
| `VolleyStatsAdapter` | `statistics/adapter.js` | Validation, migration, Coach / Spectator data | SYS-JSON |
| `VolleyPlayer` | `js/shared-player-model.js` | Player model: identity, figures per scope, indicator tiers K1 / K2 / K3 | UI-PLAYER-CARD |
| `VolleyMatchMark` | `js/shared-match-mark.js` | Who entered a match: rosette of the staff, « Partagé par un particulier » | SYS-SHARE, UI-SPECTATOR |
| `VolleyQuintesScene` | `js/quintesscene-export.js` | File of the times of the actions for QuintesScene: card of a player, sheet of the library | SYS-JSON, UI-SPECTATOR-FOLLOW, UI-LIBRARY |
| `VolleyPlayerUI` | `js/shared-player-ui.js` | Shared player blocks: role labels, « Zone n », chip, indicator tile, attack panels | UI-PLAYER-CARD |
| `VolleyScoreGap` | `js/shared-score-gap.js` | Score-gap chart, rally by rally (Synthèse, tab « Impact » of the player sheet) | UI-COACH-SET-SUMMARY, UI-PLAYER-CARD |
| `VolleyRanking` | `js/shared-ranking.js` | Player ranking, shared by the Coach View and the Spectator View | UI-COACH-RANKING, UI-SPECTATOR-RANKING |
| `VolleyVideo` | `js/shared-video.js` | Twitch channel of a match | UI-SPECTATOR-VIDEO |
| `VolleySets`, `VolleyStats` | `js/index-match-rules.js` | Set and match rules; report statistics | DOM-MATCH, DOM-STATS |
| `VolleyEntryMode` | `js/entry-mode.js` | Entry modes (advanced, basic, focus) and their detail level | UI-WIZARD, UI-CAPTURE |
| `VolleyRotation` | `js/index-rotation.js` | Rotation and libero replay | DOM-ROTATION, DOM-LIBERO |
| `VolleySubstitutions` | `js/index-substitution-rules.js` | Substitution and libero change rules | DOM-SUBS, DOM-LIBERO |
| `VolleyCapture` | `js/index-capture-engine.js` | Capture contract (7.3) | UI-CAPTURE |
| `VolleyReport` | `js/index-report.js` | HTML report | UI-REPORTS |
| `VolleyReportModel`, `VolleyReportHtml`, `VolleyReportBuild` | `js/report-model.js`, `js/report-html.js`, `js/report.js` | Full match report: model, HTML / print, generation | UI-REPORTS-GENERATION |
| `VolleySetLineup` | `js/index-set-lineup.js` | Set line-up sheet | UI-SETLINEUP |
| `VolleySetStart` | `js/index-set-start.js` | Set start (serving team) of the SCORE and JOUEUR modes | UI-CAPTURE |
| `VolleyPlannedMatch` | `js/planned-match.js` | Planned match offered in New Match, linked to the server match | UI-WIZARD, SYS-SERVER |
| `VolleyShell` | `js/index-navigation-new-match.js` | Screen navigation helpers, JSON file save | UI-HOME, UI-WIZARD |
| `VolleyTeams` | `team-management.js` | Team Management | UI-TEAMS |
| `VolleyOrientationMatrix`, `VolleyOrientation` | `js/orientation-matrix.js`, `js/orientation-advice.js` | Screen orientation per screen and the advice to turn the device | UI-HOME, UI-CAPTURE |
| `VolleySyncConfig`, `VolleySyncHome` | `js/sync-config.js` | Server address and public key; accepted servers (`js/spectator-notify.js` may set the config from a link) | SYS-SHARE, SYS-SEC |
| `VolleySync` | `js/sync-outbox.js` | Outbox of the changes to send | SYS-SHARE, SYS-SERVER |
| `VolleySyncClient` | `js/sync-client.js` | Server client | SYS-SHARE, SYS-SERVER |
| `VolleyAccount`, `VolleyAccountUi` | `js/sync-account.js`, `js/sync-account-ui.js` | Account (sign-in by e-mail link) and its screens | UI-HOME, SYS-SHARE |
| `VolleyRoleAccount` | `js/role-account.js` | Role given by the account (spectator, person, or the highest staff role) | UI-HOME |
| `VolleySyncDocument` | `js/sync-document.js` | Match document read from and written to the server | SYS-SHARE, SYS-SERVER |
| `VolleySyncLibrary` | `js/sync-library.js` | Server matches in the Match Library | SYS-SHARE, UI-LIBRARY |
| `VolleySyncCapture`, `VolleySyncStatus`, `VolleyCaptureSyncUi` | `js/sync-capture.js`, `js/sync-capture-ui.js` | Synchronized capture and its status | SYS-SHARE, SYS-SERVER |
| `VolleySupporterLive` | `js/supporter-live.js` | Live of a supporter on the page of a club: choice in the wizard, banner of the capture | UI-WIZARD, UI-CAPTURE |
| `VolleyInviteKit` | `js/invite-kit.js` | Invitation kit (link, QR code) | UI-LIBRARY, SYS-SHARE |
| `VolleyShare` | `js/sync-share.js` | Share links of a match | SYS-SHARE, UI-LIBRARY |
| `VolleyPushConfig`, `VolleyPush` | `js/push-config.js`, `js/push.js` | Push notifications (not deployed for release 1.0) | SYS-SHARE |
| `VolleySupporter` | `js/supporter.js` | Supporters of a team | SYS-SHARE, UI-HOME |
| `VolleyUpdate` | `js/update-prompt.js` | « New version » prompt | SYS-PWA |
| `VolleyCoachConfig`, `VolleyCoachParts`, `VolleyCoach` | `coach-live-config.js`, `js/coach-*.js`, `coach.js` | Coach View | UI-COACH* |
| `VolleyOverviewModel` | `js/coach-overview-model.js` | Model of the Coach View overview | UI-COACH |
| `VolleyRoster` | `js/coach-roster-model.js` | Roster model and momentum (also loaded by the Spectator View) | UI-COACH-ROSTER |
| `VolleyDuel` | `js/coach-duel-model.js` | Duel model | UI-COACH-DUEL, UI-PLAYER-CARD |
| `VolleySetSummary` | `js/coach-set-summary-model.js` | Set summary model | UI-COACH-SET-SUMMARY |
| `VolleyAttackShare` | `js/coach-attack-model.js` | Attack distribution of the tab « Attaque » | UI-PLAYER-CARD |
| `VolleyCoachInsights` | `js/coach-insights-model.js` | Insights model | UI-COACH-INSIGHTS |
| `VolleyMvpModel`, `VolleyMvpMedia`, `VolleyMvpCard`, `VolleyMvp`, `VolleyMvpHistory` | `js/match-mvp-model.js`, `js/match-mvp-media.js`, `js/match-mvp-card.js`, `js/match-mvp.js`, `js/coach-mvp-history.js` | Match MVP: candidates and decision, club logo, card, dialog, history | UI-COACH-MVP |
| `VolleyMatchHub` | `match-hub.js` | Match Hub and Match Library | UI-HUB, UI-LIBRARY |
| `VolleyLibraryStorage` | `js/library-storage.js` | Room of the device kept by the Match Library | UI-LIBRARY |
| `VolleyGamepad` | `js/gamepad-input.js` | Physical controller (FOCUS, SPEECH) and its setup | UI-CAPTURE |
| `VolleyVoiceCommand`, `VolleyVoiceEngine`, `VolleyVoiceCapture`, `VolleyVoiceTest`, `VolleyVoicePad` | `js/voice-*.js` | SPEECH capture and its test screen | UI-CAPTURE-VOICE |
| `VolleySpectatorConfig`, `VolleySpectatorParts`, `VolleySpectator` | `spectator-live-config.js`, `js/spectator-*.js`, `spectator.js` | Spectator View | UI-SPECTATOR* |
| `VolleyFollowModel`, `VolleyFollowAlerts`, `VolleyFollowStats` | `js/spectator-follow-*.js` | Followed player | UI-SPECTATOR-FOLLOW |
| `VolleySpectatorEffects` | `js/spectator-effects.js` | Timeline effects | UI-SPECTATOR-TIMELINE |
| `VolleyWmn` | `js/spectator-wmn.js` | « What matters now » engine (not shown yet) | UI-SPECTATOR |
| `VolleyShareView`, `VolleySpectatorShare` | `js/sync-share-view.js`, `js/spectator-share.js` | Match opened from a share link | SYS-SHARE, UI-SPECTATOR |
| `VolleySpectatorClubs` | `js/spectator-clubs.js` | Directory « Clubs » of the Spectator View | UI-SPECTATOR, SYS-SHARE |
| `VolleySpectatorVideoShare` | `js/spectator-video-share.js` | Video of a shared match | UI-SPECTATOR-VIDEO |
| `VolleySpectatorNotify` | `js/spectator-notify.js` | « 🔔 ÊTRE PRÉVENU »: follow the team of a shared match | UI-SPECTATOR, SYS-SHARE |
| `VolleySpectatorCelebrations` | `js/spectator-celebrations.js` | Action and result overlays | UI-SPECTATOR-CELEBRATIONS |
| `VolleySpectatorMvp` | `js/spectator-mvp.js` | MVP announced in the Spectator View | UI-COACH-MVP |
| `VolleyPageI18n`, `VolleyPageMessages` | `js/page-i18n.js` | The language of the public pages and their tables in 7 languages (`js/i18n/pages/`) | SYS-I18N-17 |
| `VolleyAdminI18n`, `VolleyAdminMessages` | `js/admin-i18n.js` | The language of the console and its tables in 8 languages (`js/i18n/admin/`), French text as key | SYS-I18N-19 |
| `VolleyClubPage`, `VolleyTeamPage`, `VolleyPageShare` | `js/spectator-club-page.js`, `js/spectator-team-page.js`, `js/spectator-page-share.js` | Public club and team pages, their sharing | UI-SPECTATOR, SYS-SHARE |
| `VolleyAdmin` | `js/admin.js` | Admin console | UI-ADMIN |
| `VolleyAdminPages` | `js/admin-page-clubs.js`, `js/admin-page-calendar.js`, `js/admin-page-players.js`, `js/admin-page-platform.js`, `js/admin-page-staff.js`, `js/admin-page-matches.js` | Pages of the console (one file per group of pages), installed by `js/admin.js` with its kernel (state, server calls, shared helpers); a page reads another page's names on the kernel at call time | UI-ADMIN |
| (none) | `js/splash.js`, `js/index-pwa.js`, `js/index-capture-tools.js` | Launch animation; offline cache and install hint; capture screen controller (members of `VolleyCapture`, 7.3) | UI-HOME, SYS-PWA, UI-CAPTURE |
| `VolleyAdminMedia`, `VolleyAdminCalendar`, `VolleyAdminOfficial`, `VolleyAdminWizard`, `VolleyAdminPublication` | `js/admin-media.js`, `js/admin-calendar.js`, `js/admin-official.js`, `js/admin-wizard.js`, `js/admin-publication.js` | Console parts: club logo, calendar, official page of a team, club creation wizard, publication | UI-ADMIN, SYS-OFFICIAL |
| `VolleyFfv` | `js/ffv-parser.js` | Reader of an official FFVolley calendar page (pure; also run by `supabase/official-sync.mjs`) | SYS-OFFICIAL |

### 7.3 Capture contract (`window.VolleyCapture`)

| Member | Set by | Used by |
|---|---|---|
| `match` | `js/index-capture-engine.js` (active match, or `null`) | `js/index-capture-tools.js`, `runtime-input.js` |
| `updateScoreService(side)` | `js/index-capture-engine.js` | `runtime-input.js` |
| `commit(player, action, result)`, `logSubstitution(event)`, `deleteLastAction()`, `buildReport()`, `deletesBlocked` | `js/index-capture-tools.js` | `runtime-input.js`, tests |
| `refreshCourt(events)`, `runtimeContext` | `runtime-input.js` | `js/index-capture-tools.js` |

## 8. Accessibility and language

Every page loads the translation layer before its app scripts and calls `VolleyI18n.apply()` once its markup is
parsed (SYS-I18N). Accessibility rules are specified per screen (UI-*) and globally in SYS-DESIGN.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-ARCH-01`, `-02` | Every browser test opens `index.html`, `spectator.html` or `admin.html` from `file://` (for example `tests/home/test_home.py::test_home_workspace_navigation_and_back_paths`); `tests/capture/test_capture_regressions.py::test_pwa_cache_version_and_shell_assets` |
| `SYS-ARCH-03`, `-04` | CI steps « JavaScript syntax » and « ESLint (no warnings allowed) » (`.github/workflows/tests.yml`); browser tests fail on any page error; `tests/unit/arch-load-order.test.js` (section 7.1 is the order of the `<script>` tags of every page, every module of `js/` is loaded and named in 7.2) |
| `SYS-ARCH-05`, `-06` | ESLint globals (`eslint.config.js`); `tests/capture/test_runtime_input.py::test_same_sequence_produces_same_canonical_event_across_modes` (contract used end to end) |
| `SYS-ARCH-07` | `tests/library/test_match_library.py::test_selected_match_actions_keep_coach_spectator_and_reports_routes`; `tests/library/test_match_hub_save.py::test_successful_save_archives_then_clears_the_current_match` |
| `SYS-ARCH-08` | `tests/capture/test_history_delete.py::test_delete_rolls_back_sideout_rotation`, `::test_deleted_state_persists_after_reload` |
| `SYS-ARCH-09` | `tests/unit/` (rules loaded in a Node `vm` context without DOM: `tests/unit/load-browser-scripts.js`) |
| `SYS-ARCH-10` | `tests/unit/court-consistency.test.js` « rotation engine and adapter give the same players on court at every event » |
| `SYS-ARCH-11` | `tests/unit/storage-keys.test.js` (every literal key is in the map and in an allowed module); `tests/unit/storage.test.js` « returns the stored value »; `tests/unit/shared-domain.test.js`; `tests/unit/admin-pages.test.js` (one escaping, the pages of the console on their kernel) |
| `SYS-ARCH-01` | `tests/shared/test_fetch_voice_model.py` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-27 | First version; replaces the module map and contracts of `docs/ARCHITECTURE.md` (now a pointer to this folder). |
| 1.1 | 2026-11-29 | Load order: adds `js/coach-set-summary-model.js` and `js/coach-set-summary.js` (UI-COACH-SET-SUMMARY). |
| 1.2 | 2026-11-29 | SYS-ARCH-07: the Coach View records the timeouts of the live match. |
| 1.3 | 2026-11-29 | Load order: adds `js/coach-attack-model.js` and `js/coach-attack.js` (UI-COACH-OPP). |
| 1.4 | 2026-11-29 | Load order: adds `js/coach-home.js` (UI-COACH-HOME). |
| 1.5 | 2026-11-29 | Load order: adds `js/coach-config-model.js` and `js/coach-config.js` (UI-COACH-CONFIG). |
| 1.6 | 2026-11-29 | Load order: adds `js/coach-insights-model.js` and `js/coach-insights.js` (UI-COACH-INSIGHTS). |
| 1.7 | 2026-11-29 | Load order: adds `js/coach-profiles-model.js` and `js/coach-profiles.js` (UI-COACH-PROFILES). |
| 1.8 | 2026-11-29 | Load order: adds `js/coach-analysis-model.js` and `js/coach-analysis.js` (UI-COACH-INSIGHTS-ADVANCED). |
| 1.9 | 2026-11-29 | Load order and globals: `js/report-model.js`, `js/report-html.js`, `js/report.js` (UI-REPORTS-GENERATION). |
| 1.10 | 2026-11-30 | Load order: `js/gamepad-input.js`, `js/voice-command.js`, `js/voice-capture.js` after `runtime-input.js` (UI-CAPTURE-VOICE). |
| 1.11 | 2026-11-30 | Load order: `js/voice-engine.js`; third-party code in `vendor/`, the speech model in `models/`. |
| 1.12 | 2026-11-30 | `-01`: the speech engine in `vendor/` and its model in `models/` are the only third-party code, loaded on demand. |
| 1.13 | 2026-11-30 | Load order: `js/coach-nav.js` (fixed tab bar) replaces the configurator, profiles and « Analyse » modules (REQ1, REQ2). |
| 1.14 | 2026-12-05 | UI-PLAYER-CARD: namespaces `VolleyPlayer`, `VolleyPlayerUI`, `VolleyScoreGap`; load order with the player model, the player sheet and its tabs; `js/coach-attack.js` removed (its rows are the tab « Attaque »). |
| 1.15 | 2026-12-21 | Audit lot D: four pages (`admin.html`, `privacy.html`); bundled `vendor/supabase` and `vendor/qrcode` in `-01`; load order regenerated from the pages (theme, role, entry mode, set start, sync, sharing, push, supporters, roster, duel, ranking, team, test mode, video, follow, WMN, notifications); namespaces table completed; `-04` states which namespaces ESLint declares. |
| 1.16 | 2026-12-21 | Audit lot F: `-11` lists the modules that may keep a literal key and the shared helpers (`pct`, `parseHash`, `hhmm`, `VolleyDom.esc` only); `admin.html` loads `js/shared-dom.js`; the unused alias `VolleyMatchLibrary` is removed. |
| 1.17 | 2026-12-21 | Audit lot G: `VolleyDom.holdFocus` (focus of the dialogs built of plain elements, SYS-DESIGN-12). |
| 1.18 | 2026-12-23 | Passe 1.0 saisie (S02): the TEST mode is removed, `js/shared-testmode.js` and `css/test-mode.css` with it; `UI-TEST-MODE` archived. |
| 1.19 | 2026-12-23 | Passe 1.0 saisie (S07): `VolleyGamepad` keeps the physical controller only, the touch GAMEPAD mode is removed. |
| 1.20 | 2026-12-24 | Themes: Intense removed. |
| 1.21 | 2026-12-27 | Lot C review (audit 2026-12-27): eight pages in -02 (connexion, club-request, rejoindre, aide); 7.1 regenerated from the pages (console parts, MVP, club and team pages, planned match) and checked by tests/unit/arch-load-order.test.js; 7.2 names the modules added since (MVP, celebrations, club pages, console parts, FFVolley reader). |
| 1.22 | 2026-12-27 | Audit lot E: load order of admin.html with the six js/admin-page-*.js before js/admin.js (7.1); namespace row VolleyAdminPages (7.2); -11 holds: js/match-mvp.js no longer keeps its own copy of esc. |
| 1.23 | 2026-12-27 | -01: the voice model leaves the repository for the GitHub release voice-model-fr-0.22; tools/fetch_voice_model.py fetches and checks it, the Pages deployment serves it from the same origin. |
| 1.24 | 2026-12-31 | js/page-i18n.js on the five public pages (SYS-I18N-17). |
| 1.25 | 2026-12-31 | admin.html loads js/page-i18n.js and js/admin-i18n.js after js/shared-dom.js (SYS-I18N-19); namespace VolleyAdminI18n. |
| 1.26 | 2027-01-01 | Module `js/supporter-live.js` (SL2) |
| 1.27 | 2027-01-02 | `js/shared-match-mark.js` (`VolleyMatchMark`). |
| 1.28 | 2027-01-02 | `js/quintesscene-export.js` (`VolleyQuintesScene`). |
