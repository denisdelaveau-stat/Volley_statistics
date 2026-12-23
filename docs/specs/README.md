# Volley Horizon specifications

This folder holds the specifications of Volley Horizon as built (v1.28.0 and later): one specification per interface,
feature or system concern, all written on the same template, each requirement numbered and traced to the tests that
verify it.

Requirements not implemented yet are in `Backlog/` (release 1.0) or `Backlog/APRES-1.0.md` (later), not here. `tests/unit/specs.test.js` checks every rule of section 1 that a program can check. Earlier documents are kept in `docs/archive/`; change requests once done in `docs/archive/change-requests/`.

## 1. Conventions

| Topic | Rule |
|---|---|
| Template | [`_TEMPLATE.md`](_TEMPLATE.md): every spec has the same sections, in the same order. |
| Atomicity | One spec per screen, sheet, domain rule set or system concern. A behaviour is specified in one place only; other specs link to it. |
| As built | A spec describes what the code does today. A change of behaviour updates the spec in the same commit. |
| Spec ID | `SYS-…` (system), `DOM-…` (domain rules), `UI-…` (interface). The file name is the ID: `SYS-DATA.md`. |
| Requirement ID | `<SPEC-ID>-<nn>`, for example `DOM-SUBS-04`; a letter may follow a requirement added between two others (`UI-COACH-DUEL-87b`). IDs are never reused or renumbered; a removed requirement is marked "Retired" (one left out of a release says where it waits, for example `Backlog/APRES-1.0.md`). A requirement ID cited anywhere must exist in its spec. |
| Wording | Present tense, one testable behaviour per requirement ("The capture refuses …"). Rules cite their source (FIVB Official Volleyball Rules 2025-2028, product decision). |
| Traceability | Section 9 of each spec maps every requirement to an automated test (`tests/…`) or to a manual check with its procedure. |
| Language | Specifications are written in English. Interface texts are quoted in French (the default language), with the translation key when useful. |
| Versioning | A spec has its own version (1.0, 1.1 …) and a history table: the header gives the version of its last line, and "Last review" is not older than that line. "Applies to" gives the app version. |
| Status | Draft (being written), Current (matches the code: no « Not built » in its section 9), Superseded (kept for history, moved to `docs/archive/`). |
| Code headers | Every script and style sheet of the application names, in its header comment, the specs it implements: `Spec: docs/specs/UI-TEAMS.md`, possibly followed by other IDs (`Spec: docs/specs/UI-HUB.md, UI-LIBRARY, UI-HOME.`); each one must exist. |

## 2. Catalogue

### 2.1 System

| ID | Title | Status |
|---|---|---|
| [SYS-ARCH](SYS-ARCH.md) | Architecture: modules, load order, shared contracts | Current |
| [SYS-DATA](SYS-DATA.md) | Local data model and storage | Current |
| [SYS-JSON](SYS-JSON.md) | Match document: unified JSON v2.1 and Capture v1 migration | Current |
| [SYS-I18N](SYS-I18N.md) | Interface language (French / English) | Current |
| [SYS-PWA](SYS-PWA.md) | Offline application, installation and updates | Current |
| [SYS-SHARE](SYS-SHARE.md) | Server: real-time match sharing, accounts, clubs, share links, supporters, notifications | Current |
| [SYS-SERVER](SYS-SERVER.md) | Server as built: Supabase database, writing function, access rules, notifications | Current |
| [SYS-OFFICIAL](SYS-OFFICIAL.md) | Official FFVolley calendar and standings: link, server job, import, standings sheet | Current |
| [SYS-SEC](SYS-SEC.md) | Security and data integrity | Current |
| [SYS-QA](SYS-QA.md) | Quality: tests, gate and continuous integration | Current |
| [SYS-DESIGN](SYS-DESIGN.md) | Visual design system | Current |
| [SYS-FACTORY](SYS-FACTORY.md) | Development factory: skills, subagents and MCP servers | Draft |

### 2.2 Domain rules

| ID | Title | Status |
|---|---|---|
| [DOM-MATCH](DOM-MATCH.md) | Sets, scoring and end of match | Current |
| [DOM-LINEUP](DOM-LINEUP.md) | Starting line-up per set | Current |
| [DOM-ROTATION](DOM-ROTATION.md) | Rotation and service | Current |
| [DOM-LIBERO](DOM-LIBERO.md) | Liberos: replacement, second libero, re-designation | Current |
| [DOM-SUBS](DOM-SUBS.md) | Substitutions | Current |
| [DOM-STATS](DOM-STATS.md) | Statistics and indicators | Current |
| [DOM-THRESHOLDS](DOM-THRESHOLDS.md) | Performance thresholds by position (NAIA MEN — DEFAULT) | Current |

### 2.3 Interfaces

| ID | Title | Status |
|---|---|---|
| [UI-HOME](UI-HOME.md) | Home, navigation and Settings | Current |
| [UI-WIZARD](UI-WIZARD.md) | New Match wizard | Current |
| [UI-TEAMS](UI-TEAMS.md) | Team Management | Current |
| [UI-CAPTURE](UI-CAPTURE.md) | Capture screen: score, input modes, history, end of set | Current |
| [UI-CAPTURE-VOICE](UI-CAPTURE-VOICE.md) | Capture screen: voice capture SPEECH (push-to-talk) | Current |
| [UI-SUBS](UI-SUBS.md) | Substitution and libero sheet | Current |
| [UI-SETLINEUP](UI-SETLINEUP.md) | Set line-up sheet | Current |
| [UI-HUB](UI-HUB.md) | Match Hub (Match Capture) | Current |
| [UI-LIBRARY](UI-LIBRARY.md) | Match Library | Current |
| [UI-ADMIN](UI-ADMIN.md) | Administration web page: clubs, teams, players, memberships | Current |
| [UI-REPORTS](UI-REPORTS.md) | Match reports and exports | Current |
| [UI-REPORTS-GENERATION](UI-REPORTS-GENERATION.md) | Match report generation: interactive HTML and PDF | Current |
| [UI-COACH](UI-COACH.md) | Coach View: shell, data source and overview | Current |
| [UI-COACH-HOME](UI-COACH-HOME.md) | Coach View: visual home screen | Current |
| [UI-COACH-INSIGHTS](UI-COACH-INSIGHTS.md) | Coach View: Live Coach Intelligence « Alertes » | Current |
| [UI-COACH-RANKING](UI-COACH-RANKING.md) | Coach View: « Classement » (Roster Ranking) by set or on the whole match | Current |
| [UI-COACH-TEAM-SHEET](UI-COACH-TEAM-SHEET.md) | Coach View: « Fiche par poste » | Current |
| [UI-COACH-ROTATIONS](UI-COACH-ROTATIONS.md) | Coach View: rotations | Current |
| [UI-COACH-ROSTER](UI-COACH-ROSTER.md) | Coach View: « Équipe », the squad with momentum | Current |
| [UI-COACH-DUEL](UI-COACH-DUEL.md) | Coach View: « Duel de poste », two players on the same charts | Current |
| [UI-COACH-LIVE](UI-COACH-LIVE.md) | Coach View: Live court and PLAYER FOCUS | Current |
| [UI-COACH-MVP](UI-COACH-MVP.md) | Match MVP: the coach's post-match choice | Current |
| [UI-COACH-SET-SUMMARY](UI-COACH-SET-SUMMARY.md) | Coach View: « Synthèse » (end of set and timeouts) | Current |
| [UI-COACH-MATRIX](UI-COACH-MATRIX.md) | Coach View: « Rallye Matrix » (players × rallies) | Current |
| [UI-PLAYER-CARD](UI-PLAYER-CARD.md) | Player model, shared player blocks and player sheet | Current |
| [UI-SPECTATOR](UI-SPECTATOR.md) | Spectator View: shell, navigation and set selection | Current |
| [UI-SPECTATOR-SCORE](UI-SPECTATOR-SCORE.md) | Spectator View: live score and momentum | Current |
| [UI-SPECTATOR-TIMELINE](UI-SPECTATOR-TIMELINE.md) | Spectator View: timeline | Current |
| [UI-SPECTATOR-CELEBRATIONS](UI-SPECTATOR-CELEBRATIONS.md) | Spectator View: action overlays | Current |
| [UI-SPECTATOR-GRAPH](UI-SPECTATOR-GRAPH.md) | Spectator View: score and fault evolution | Current |
| [UI-SPECTATOR-RANKING](UI-SPECTATOR-RANKING.md) | Spectator View: ranking | Current |
| [UI-SPECTATOR-FOLLOW](UI-SPECTATOR-FOLLOW.md) | Spectator View: follow a player, player detail, highlights and alerts | Current |
| [UI-SPECTATOR-VIDEO](UI-SPECTATOR-VIDEO.md) | Spectator View: Twitch live video (short version) | Current |

### 2.4 Drafts

`Backlog/` holds everything still to do (2026-12-23): the work of release 1.0 (`Backlog/RELEASE-1.0.md` and the files
beside it), what comes after it (`Backlog/APRES-1.0.md`), and the drafts kept for those ideas in
`Backlog/future-specs/`, to bring up to date before any work restarts. The other
drafts (target synchronization SYS-SYNC, custom server SYS-SERVER-NEXT, report generation NEXT) were deleted on
2026-12-20 and stay in the git history.

| ID | Title |
|---|---|
| [UI-COACH-DUEL-NEXT](../../Backlog/future-specs/UI-COACH-DUEL-NEXT.md) | Coach View: « Duel de poste », rest of the position fields, setter distribution, libero regularity |
| [SYS-SUMMARY](../../Backlog/future-specs/SYS-SUMMARY.md) | Match Summary JSON |
| [UI-REPORTS-SEASON](../../Backlog/future-specs/UI-REPORTS-SEASON.md) | Consolidated season report |
| [SYS-PROVIDER](../../Backlog/future-specs/SYS-PROVIDER.md) | Provider imports (DataVolley, Hudl) |
| [UI-SPECTATOR-VIDEO](../../Backlog/future-specs/UI-SPECTATOR-VIDEO.md) | Spectator View: Twitch live video, full target (API, central calibration, Companion View); the short version is built (`UI-SPECTATOR-VIDEO`) |

## 3. Glossary

| Term | Meaning |
|---|---|
| Rally | One exchange, from the serve to the point. Its last event names the winning team. |
| Side-out (SO) | A rally won by the receiving team; our team then rotates and serves. |
| Break point (BP) | A rally won by the serving team. |
| Zone P1…P6 | Court positions: P1 right back (server), P2 right front, P3 middle front, P4 left front, P5 left back, P6 middle back. |
| Line-up | The six starting players and their rotation order, handed in before each set (FIVB 7.3.2). |
| Acting libero | The libero who may currently play; a team designates up to two liberos (FIVB 19.1.1). |
| Libero replacement | The libero coming in for, or going out for, a back-row player; not a substitution (FIVB 19.3.2). |
| Capture v1 | The local match format written by the capture screen (`volleyCapture.*` keys), see `SYS-DATA`. |
| Unified JSON v2.1 | The official match document read by the Coach and Spectator views, see `SYS-JSON`. |
| HOME / AWAY | Labels of our team and the opponent in the Spectator View. |

## 4. Documents replaced by this folder

| Former document (in `docs/archive/superseded-specs/`) | Replaced by |
|---|---|
| `ARCHITECTURE_v1.28.0.md` | SYS-ARCH, SYS-DATA, DOM-ROTATION, DOM-LIBERO, DOM-SUBS, DOM-LINEUP |
| `FUNCTIONAL_SPEC.md`, `IMPLEMENTATION_SPEC.md` | DOM-MATCH, UI-WIZARD, UI-CAPTURE |
| `specification_saisie_action.md`, `VolleyLive_Capture2_Portrait_Spec.md`, `VolleyLive_Matrix_Full_Capture_Spec.md`, `PHYSICAL_GAMEPAD_INPUT.md` | UI-CAPTURE |
| `VolleyLive_Voice_Sequence_Capture_Spec.md` | UI-CAPTURE-VOICE |
| `VolleyLive_Navigation_Home_Specification.md` | UI-HOME |
| `VolleyLive_Team_Management_Specification.md` | UI-TEAMS |
| `VolleyLive_Match_Hub_Implementation_Specification.md`, `MATCH_HUB_v1.21.0.md`, `MATCH_HUB_REFERENCE_v1.21.0.png` | UI-HUB |
| `VolleyLive_Match_Library_Specification.md` | UI-LIBRARY, UI-REPORTS |
| `VolleyLive_Coach_View_Specification.md`, `Volley_Live_Live_Statistics_UI_Specification_v1.1.md` | UI-COACH, UI-COACH-ROTATIONS, UI-COACH-ROSTER, UI-COACH-LIVE |
| `UI-COACH-PLAYERS.md` (« Joueurs ») | UI-COACH-ROSTER (« Équipe »): the page « Joueurs » is replaced by « Équipe » (2026-12-07) |
| `UI-COACH-GRID.md` (square-module grid) | Abandoned (2026-12-08): nothing built, the Coach View stays fixed (REQ1, REQ2); the 44 pt touch size is SYS-DESIGN-04, the square card is UI-COACH-ROSTER |
| `UI-COACH-COMPARE.md` (position comparison page) | Abandoned (2026-12-08): not built; the Duel (UI-COACH-DUEL) covers its use; the indicator catalogue is UI-PLAYER-CARD 4.14; setter distribution, libero stability and the volume guard of the middle blockers are in `Backlog/future-specs/UI-COACH-DUEL-NEXT.md` |
| `UI-COACH-ANALYSIS.md`, `UI-COACH-ANALYSIS-NEXT.md` (« Analyse · Joueurs × Actions ») | Removed on 2026-12-10: redundant with the Duel, the ranking and « Équipe » |
| `UI-COACH-ANALYSIS` saved views, options pane, player picker | Abandoned (2026-12-08, REQ1): `docs/archive/superseded-specs/UI-COACH-ANALYSIS-views-and-options.md` |
| `VolleyLive_Mobile_Coach_View_OPP_Rotation_Spec_EN.md` | UI-COACH-OPP |
| `VolleyLive_End_of_Set_Summary_Spec.md`, `Timeout_Card.md` | UI-COACH-SET-SUMMARY |
| `coach_view_visual_home_screen_spec.md` | UI-COACH-HOME |
| `VolleyLive_Specification_Unifiee_Coach_Intelligence_Coach_View_v2.0.md`, `VolleyLive_Live_Coach_Intelligence_Spec.md` | UI-COACH-INSIGHTS |
| `VolleyLive_Live_Header_Momentum_Spec.md`, `LIVE_HEADER_MOMENTUM_v1.19.0.md`, `LIVE_SCORE_MOMENTUM_PLACEMENT_v1.19.1.md` | UI-SPECTATOR-SCORE |
| `VolleyLive_Spectator_Timeline_Specification.md`, `Live_Timeline_Spectator_View_Spec.md`, `LIVE_TIMELINE_UPDATE_v1.16.0.md`, `LIVE_TIMELINE_LAYOUT_v1.16.1.md`, `LIVE_TIMELINE_ALIGNMENT_v1.16.2.md`, `LIVE_TIMELINE_HOME_LEFT_v1.18.1.md`, `VOLLEYLIVE_SPECTATOR_EFFECTS_SPEC.md` | UI-SPECTATOR-TIMELINE |
| `VolleyLive_Score_Fault_Evolution_View_Specification_v1.0.md`, `SCORE_FAULT_EVOLUTION_VIEW_v1.18.0.md`, `LIVE_GRAPH_UPDATE_v1.17.0.md` | UI-SPECTATOR-GRAPH |
| `VolleyLive_Spectator_Ranking_Specification.md`, `ADVANCED_STATISTICS_RANKING_v1.20.0.md` | UI-SPECTATOR-RANKING |
| `VolleyLive_Statistics_Implementation_Specification.md` | DOM-STATS |
| `VolleyLive_Unified_JSON_Format_Specification.md` | SYS-JSON (the JSON Schema `volley-live.match.schema.v2.1.json` stays the normative schema) |
| `IOS_IMPLEMENTATION_SPEC.md`, `INSTALL_IPHONE.md` | SYS-PWA |
| `ROLE_PALETTE_CONTRAST_v1.15.0.md` | SYS-DESIGN |
| `TEST_PLAN_v1.26.0.md` | SYS-QA and section 9 of each spec |
| `Match_Report_Generation.md` | UI-REPORTS-GENERATION, UI-REPORTS-GENERATION-NEXT (draft) |
| `REALTIME_SHARING_WORKING_SPEC.md` | SYS-SHARE (draft) |
| `UI-COACH-CONFIG.md`, `UI-COACH-PROFILES.md`, `UI-COACH-PROFILES-SCOPES.md` (draft), `UI-COACH-INSIGHTS-ADVANCED.md` | Removed from the app by REQ1 and REQ2: fixed Coach View, UI-COACH-02 and UI-COACH-HOME-18 |
| `UI-COACH-OPP.md` (« Part & efficacité ») | UI-PLAYER-CARD (draft, step 5): the tab « Attaque » of the player sheet; share and efficiency are K1 / K2 indicators |

A former document moves to `docs/archive/superseded-specs/` in the same commit as the spec that replaces it, and is listed here.

Besides this folder, `docs/` keeps source material only: the normative JSON Schema (`volley-live.match.schema.v2.1.json`), reference images and screenshots, and the original Word and PDF documents the first versions were built from. They are inputs, not specifications.
