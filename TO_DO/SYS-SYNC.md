# SYS-SYNC — Data architecture and synchronization (target)

| Field | Value |
|---|---|
| Spec ID | `SYS-SYNC` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 2.1 |
| Applies to | Target architecture after Volley Horizon v1.28.0; reference document schema `volley-live` 2.1.0 |
| Last review | 2026-12-11 |
| Source of truth | None yet for this target. As built: SYS-ARCH, SYS-DATA, SYS-JSON, and for the server SYS-SHARE and SYS-SERVER (`docs/specs/`); the outbox, ACK and sequences of §S6.2 and §S12 are built there, the rest of this document is the target. |
| Related specs | Current: SYS-ARCH, SYS-DATA, SYS-JSON, SYS-SEC, SYS-PWA, SYS-QA, DOM-MATCH, DOM-LINEUP, DOM-ROTATION, DOM-LIBERO, DOM-SUBS, DOM-STATS, UI-CAPTURE, UI-HUB, UI-LIBRARY, UI-REPORTS, UI-COACH, UI-SPECTATOR. Drafts: SYS-SERVER (server side), SYS-SHARE (accounts, sharing), SYS-SUMMARY (summary format), SYS-PROVIDER (DataVolley / Hudl, after the MVP), UI-REPORTS-SEASON, UI-REPORTS-GENERATION-NEXT |

**Target:** Mobile-first web/PWA application for tablets and phones  
**Normative language:** English; technical identifiers and enumeration values are in English. Interface texts follow SYS-I18N (French by default).

This document describes a target architecture. Where it differs from the application as built, Appendix F says which
current requirement changes; Appendix G lists the review findings and what is still open. A behaviour already
specified in `docs/specs/` is referenced, not redefined.

Since version 2.0 (`SYS-CONSOLIDATION`, 2026-12-11) this spec holds the core only: the canonical model, the local-first
client, the synchronization protocol and the delivery plan. The server and the providers have their own specs. The
section numbers of the working spec are kept, cited as §S*n*; a citation of a moved section is found as follows:

| Sections | Now in |
|---|---|
| §S7.1 to §S7.4, §S8, §S13 (API), §S14, §S15 to §S17 | `SYS-SERVER` |
| §S5.3 (DVW import), §S5.4 (live provider), §S7.5, §S12.7, provider endpoints of §S13.1, Appendix E | `SYS-PROVIDER` |
| §S9 (summary fields), §S10 (season) | `SYS-SUMMARY`, `UI-REPORTS-SEASON` |
| Accounts, share links, retention, consumer states | `SYS-SHARE` |

## 1. Purpose

This specification defines the components, data contracts, and mechanisms required to implement the Volley Horizon environment:

1. data producers;
2. local storage and offline operation;
3. the events and their envelope, the match engine rules and the corrections;
4. synchronization, acknowledgements, retries, snapshots, and conflict resolution;
5. the delivery plan (§S20).

It is the reference contract between the capture, the server (`SYS-SERVER`), the consumers and the providers
(`SYS-PROVIDER`).

#### S1.1 Normative vocabulary

- **MUST / MUST NOT:** mandatory requirement.
- **SHOULD / SHOULD NOT:** strong recommendation; deviation requires documentation.
- **MAY:** optional capability.

#### S1.2 Objectives

- Accept match input immediately, even without a network connection.
- Maintain one server-side source of truth whenever the server is reachable.
- Never create two points or two events because of a network retry.
- Make the full match reconstructible from canonical events.
- Recalculate statistics from source data instead of manually correcting aggregates.
- Support multiple simultaneous consumers without direct synchronization between consumers.
- Support correction and voiding without deleting the audit trail.
- Remain compatible with Volley Horizon portable format 2.1.0 and DataVolley/Hudl DVW imports.
- Convert provider live feeds into the canonical model before any consumption.
- Feed Coach View and Spectator View in real time without coupling them to a provider format.
- Separate raw source data, current state, and derived analytics.

#### S1.3 Initially out of scope

- Video refereeing.
- Payment, subscription, and licence management.
- Video streaming.
- Generative AI during a rally.
- Automatic merge of two competing histories when two devices changed the score.
- Exhaustive federation-specific rules beyond the configurable rules defined here.

## 2. Scope

- In scope: the canonical domain model and event envelope, manual capture as a producer, local-first client and
  offline mode, the synchronization protocol (open, send, ACK, batch, retry, ordering, conflicts), business
  invariants, compatibility and migrations, testing, delivery plan.
- Out of scope: the server, its API, security and statistics (SYS-SERVER); accounts, share links, retention and the
  states shown to the user (SYS-SHARE); the summary format (SYS-SUMMARY); DVW import and live provider feeds
  (SYS-PROVIDER); the screens of the consumers (UI-* specs). A behaviour already specified in `docs/specs/` is
  referenced, not redefined.

## 3. Definitions

Normative vocabulary: MUST / MUST NOT (mandatory), SHOULD / SHOULD NOT (strong recommendation, deviation
documented), MAY (optional). The canonical domain model (§S4) defines matches, teams, players, sets, rallies, events,
revisions and their identifiers; the glossary of `docs/specs/README.md` applies.

## 4. Requirements

System acceptance criteria (§S24) and mandatory principles (§S2.1):

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SYNC-01` | A club can operate fully in manual mode without video tools or a data provider. | §S24 |
| `SYS-SYNC-02` | Moved to `SYS-PROVIDER-01`. | Consolidation 2026-12-11 |
| `SYS-SYNC-03` | Both modes feed the same Coach View, Spectator View, reports, and analytics. | §S24 |
| `SYS-SYNC-04` | An action is visible locally without network and survives application restart. | §S24 |
| `SYS-SYNC-05` | Reconnection synchronizes pending data without duplication. | §S24 |
| `SYS-SYNC-06` | A lost ACK does not create another point. | §S24 |
| `SYS-SYNC-07` | The server assigns canonical order. | §S24 |
| `SYS-SYNC-08` | Coach and Spectator views converge on the same score and revision. | §S24 |
| `SYS-SYNC-09` | Clients detect and recover sequence gaps. | §S24 |
| `SYS-SYNC-10` | Correction preserves the original event. | §S24 |
| `SYS-SYNC-11` | Replay reproduces score, rotation, and statistics. | §S24 |
| `SYS-SYNC-12` | Match Summary carries source revision; season consolidation replaces older revisions. | §S24 |
| `SYS-SYNC-13` | Moved to `SYS-PROVIDER-02`. | Consolidation 2026-12-11 |
| `SYS-SYNC-14` | Moved to `SYS-PROVIDER-03`. | Consolidation 2026-12-11 |
| `SYS-SYNC-15` | Moved to `SYS-PROVIDER-04`. | Consolidation 2026-12-11 |
| `SYS-SYNC-16` | Without network or account, every device-side feature of §S6.4 works, and the pending events are sent once the network returns. | §S24 |
| `SYS-SYNC-17` | Moved to `SYS-PROVIDER-05`. | Consolidation 2026-12-11 |
| `SYS-SYNC-18` | Moved to `SYS-PROVIDER-06`. | Consolidation 2026-12-11 |
| `SYS-SYNC-19` | Moved to `SYS-PROVIDER-07`. | Consolidation 2026-12-11 |
| `SYS-SYNC-20` | Moved to `SYS-PROVIDER-08`. | Consolidation 2026-12-11 |
| `SYS-SYNC-21` | Moved to `SYS-PROVIDER-09`. | Consolidation 2026-12-11 |
| `SYS-SYNC-22` | Moved to `SYS-PROVIDER-10`. | Consolidation 2026-12-11 |
| `SYS-SYNC-23` | Moved to `SYS-SERVER-01`. | Consolidation 2026-12-11 |
| `SYS-SYNC-24` | Moved to `SYS-SERVER-02`. | Consolidation 2026-12-11 |
| `SYS-SYNC-25` | Reference, offline, concurrency, provider, security, and migration tests pass. | §S24 |
| `SYS-SYNC-26` | Domain event sourcing: match actions and changes are stored as immutable events. | §S2.1 |
| `SYS-SYNC-27` | Local first: input is committed in one local transaction before synchronization. | §S2.1 |
| `SYS-SYNC-28` | Authoritative server: the server assigns global ordering and publishes canonical state. | §S2.1 |
| `SYS-SYNC-29` | Idempotency: submitting the same `eventId` repeatedly creates one server event. | §S2.1 |
| `SYS-SYNC-30` | Rebuildable projections: score, rotations, statistics, and summaries are projections of valid events. | §S2.1 |
| `SYS-SYNC-31` | RAW / DERIVED separation: aggregates never replace source events. | §S2.1 |
| `SYS-SYNC-32` | Explicit corrections: correction or void events reference the event they replace or invalidate. | §S2.1 |
| `SYS-SYNC-33` | Versioned contracts: events, snapshots, APIs, and exports carry a schema version. | §S2.1 |
| `SYS-SYNC-34` | No view-to-view coupling: Coach View and Spectator View consume server data, never each other. | §S2.1 |
| `SYS-SYNC-35` | Explicit ordering: canonical order uses `serverSequence`, never timestamps alone. | §S2.1 |
| `SYS-SYNC-36` | Complementary acquisition: manual capture and provider feeds converge on the same canonical model and consumers. | §S2.1 |

### S2 Architecture decisions

#### S2.1 Mandatory principles

1. **Domain event sourcing:** match actions and changes are stored as immutable events.
2. **Local first:** input is committed in one local transaction before synchronization.
3. **Authoritative server:** the server assigns global ordering and publishes canonical state.
4. **Idempotency:** submitting the same `eventId` repeatedly creates one server event.
5. **Rebuildable projections:** score, rotations, statistics, and summaries are projections of valid events.
6. **RAW / DERIVED separation:** aggregates never replace source events.
7. **Explicit corrections:** correction or void events reference the event they replace or invalidate.
8. **Versioned contracts:** events, snapshots, APIs, and exports carry a schema version.
9. **No view-to-view coupling:** Coach View and Spectator View consume server data, never each other.
10. **Explicit ordering:** canonical order uses `serverSequence`, never timestamps alone.
11. **Complementary acquisition:** manual capture and provider feeds converge on the same canonical model and consumers.

#### S2.2 Reference technical profile

Behavior is normative; technologies may be replaced if all contracts and guarantees are preserved.

| Area | Recommended profile |
|---|---|
| Client | PWA with service worker and IndexedDB. TypeScript with a build step (decision 19); the current client is classic JavaScript with no build step (SYS-ARCH-01) |
| Synchronous API | HTTPS REST/JSON, or database functions of the managed backend (`SYS-SERVER`) |
| Real time | MVP: the realtime channel of the managed backend (decision 4, `SYS-SERVER` §6.2) |
| Transactional database | PostgreSQL |
| Live cache/projections | Optional Redis |
| Asynchronous processing | Durable queue or transactional outbox |
| Schemas | JSON Schema with validation at ingress |
| Authentication | OIDC/OAuth2 with short-lived tokens |
| Observability | Structured logs, metrics, and distributed traces |

## 5. States, errors and edge cases

### S22 Compatibility and migrations

#### S22.1 Versioning

- **MAJOR:** breaking contract change.
- **MINOR:** backward-compatible addition.
- **PATCH:** correction without contract change.

A version N reads N, supported earlier minor versions, and versions handled by an explicit adapter. The server writes only the active canonical version. Exports state exact `schemaVersion` and `generatedAt`.

The Capture v1 local format and its in-memory migration (SYS-JSON-16 to -18) stay readable: a v1 match enters the canonical journal as `provenance: IMPORT`, with the warnings of SYS-JSON section 5.

A migration never changes the supplied source file; produces a report; preserves provenance; is idempotent; has golden-file tests; and fails atomically when business integrity cannot be guaranteed.

### S23 Decisions required before production

These do not block the baseline but require Architecture Decision Records:

1. Exact editor-lease duration and policy (MVP: one writer per match, no device takeover, `SYS-SHARE` D1).
2. Maximum events per batch.
3. Audit-log retention duration.
4. Self-hosted WebSocket versus managed realtime service — **decided 2026-12-11**: the managed Postgres backend (Supabase, project `volleylive-dev`, EU) and its realtime channel, SSE as fallback (`SYS-SHARE` D2, D8). There is no self-hosted server in the MVP: idempotency, ordering and ACK (§S12) are Postgres constraints and functions, or Edge Functions, behind the API of §S13. The P1 spike confirms latency and cost.
5. Snapshot frequency.
6. Exact behavior when one match is modified on two offline devices (excluded in the MVP by D1).
7. Data allowed in Spectator View.
8. Metrics requiring richer quality than `POINT/NEUTRAL/ERROR`.
9. Provisional-summary publication policy.
10. Local-storage limits and purge strategy.
11. Live interfaces actually offered and contractually available from DataVolley/Hudl VolleyMetrics.
12. Provider authentication, quotas, SLA, licensing, and redistribution rights.
13. Need for an Edge Relay and its supported operating systems.
14. Optional Spectator View publication delay.
15. Takeover and provider-return rules after manual capture.

16. Version of the canonical event envelope (proposed `3.0.0`) and of the next portable document (2.2 or 3.0) that would carry `UNKNOWN` roles, the new lifecycle and provenance values and the `acquisition` block (Appendix F.2).
17. Network use — **decided 2026-11-28**: data is sent to the server over the network when a network is available; without a network the client works in offline mode (§S6.4). SYS-DATA-01 is retired when this is implemented.
18. Undo — **decided 2026-11-28**: the deletion of the last event (UI-CAPTURE-12, SYS-DATA-05) becomes `EVENT_VOIDED`, before synchronization too.
19. Client language and build — **decided 2026-11-28**: TypeScript with a build step and the layout of §S21, as recommended in §S2.2. SYS-ARCH-01 changes when this is implemented.
20. Storage — **decided 2026-11-28**: the localStorage keys of SYS-DATA move to IndexedDB; the matches already stored are migrated once, without loss, and the old keys are kept read-only until the migration has been verified.
21. Sequence numbers — **decided 2026-12-11**: the server assigns `serverSequence` (`SYS-SYNC-07`, `-35`); the producer numbering of `SYS-SHARE` (D4) is the `clientSequence`, kept for ordering and gap detection on the producer side. Consumers apply contiguous `serverSequence` only (§S12.5).
22. Roles — **decided 2026-12-11**: the MVP uses the roles of `SYS-SHARE` §6.4: anonymous (share link) = `VIEWER_PUBLIC`; a spectator has no account (the share link is `VIEWER_PUBLIC`); club `SCORER` = `SCORER`; club `COACH` = `COACH` + `MATCH_ADMIN` (without deletion); club `ADMIN` = `TENANT_ADMIN` + `MATCH_ADMIN`. The other roles of §S15 belong to the provider subsystem and are not offered in the MVP.
23. Multi-club — **decided 2026-12-11**: every match, event, team and player carries a `clubId`; a lone user works in a personal club; a user can belong to several clubs; two clubs playing each other keep separate matches; a privacy review with a rule for minors comes before real data; backups and a quota per club come before the first real club (`SYS-SHARE-23` to `-27`).
24. Delivery — **decided 2026-12-11**: three deliverable slices A (my matches online, individual profile), B (clubs and roles), C (providers and season), now `TO_DO/SERVER-NEXT.md`; the migrations are `supabase/migrations/001_core.sql` (A) and `002_clubs_and_roles.sql` (B).
25. Synchronization engine — **decided 2026-12-11**: the producer's outbox is our own (single writer, append-only events); no third-party synchronization engine.
26. TypeScript and build step — **timing decided 2026-12-11** (by default, no preference expressed): after slice B; decision 19 stands.
27. Local match — **decided 2026-12-11**: a match chosen local at its creation stays local for ever, it is never converted to a synchronized match; its exported file can be imported later as a new synchronized match (`SYS-SHARE-13`, `-31`). The choice is final.
28. Undo in a synchronized match — **decided 2026-12-11** (refines 18): an event not yet sent is taken back from the outbox, an event already sent is cancelled by `EVENT_VOIDED` (§S6.2).
29. Slice A2 transport — **decided 2026-12-11**: the capture objects travel as they are (the capture-v1 document in `{ match }` payloads and the events as payloads of `ACTION_RECORDED` and `LINEUP_CHANGED`); a second device rebuilds the document the Coach View already reads, so the extraction of P0 is not a prerequisite of slice A. The canonical events of §S4 replace this transport in a later migration.

No decision may weaken idempotency, the canonical journal, or source/derived separation.

## 6. Data

### S4 Canonical domain model

#### S4.1 Portable match document

```json
{
  "format": "volley-live",
  "schemaVersion": "2.1.0",
  "documentType": "match",
  "generatedAt": "2026-11-27T14:00:00.000Z",
  "match": {},
  "teams": [],
  "players": [],
  "sets": [],
  "lineups": [],
  "rallies": [],
  "events": [],
  "live": {},
  "dataQuality": {}
}
```

#### S4.2 Identifiers

All identifiers are stable opaque strings. UUID v7 is recommended for newly created objects.

| Identifier | Use |
|---|---|
| `matchId` | Match |
| `clubId` | Club that owns the match, its teams and players (`SYS-SHARE-23`) |
| `teamId` | Team |
| `playerId` | Player reference |
| `setId` | Set |
| `rallyId` | Rally |
| `lineupVersionId` | Immutable lineup version valid over an interval |
| `eventId` | Domain event and idempotency key |
| `clientId` | Client installation |
| `deviceId` | Physical/logical device |
| `correlationId` | User command or synchronization batch |
| `causationId` | Event that caused a new event |

A name, shirt number, or display label MUST NOT be used as a primary key.

#### S4.3 Canonical enumerations

```text
ActionType = SERVICE | RECEPTION | SET | ATTACK | BLOCK | DEFENSE | FREEBALL | OPPONENT_ACTION
ActionEvaluation = POINT | NEUTRAL | ERROR
MatchLifecycleStatus = DRAFT | READY | LIVE | PAUSED | COMPLETED | CANCELLED | ABANDONED
SetStatus = NOT_STARTED | LIVE | COMPLETED | CANCELLED
RallyStatus = OPEN | CLOSED | VOIDED
TeamPhase = SERVE | RECEPTION
PlayerRole = SET | OH | MB | OPP | LIB | UNKNOWN
EventStatus = PENDING | ACTIVE | SUPERSEDED | VOIDED | REJECTED
Provenance = LIVE_CAPTURE | GAMEPAD | IMPORT | PROVIDER_LIVE | SYSTEM | CORRECTION
SyncState = LOCAL_ONLY | QUEUED | SENDING | ACKNOWLEDGED | RETRY | CONFLICT | REJECTED
RallyOutcome = LOST | BREAK_POINT | SIDE_OUT
AcquisitionMode = MANUAL_VOLLEYLIVE | PROVIDER_LIVE
AcquisitionAuthority = VOLLEYLIVE_CAPTURE | EXTERNAL_PROVIDER_LIVE | HYBRID_ANNOTATION | MANUAL_TAKEOVER
```

Adapters normalize legacy/UI values: `POSITIVE → POINT`, `CONTINUE → NEUTRAL`, `SERVE → SERVICE`, `DEFENCE → DEFENSE`, `RELANCE → FREEBALL`. Canonical storage accepts one spelling per value.

- The provider of an import or a feed (DataVolley, Hudl VolleyMetrics) is recorded in `source.provider`, never in `provenance`, so that no logic branches on provider identity (§S5).
- `CANCELLED` ends a match that never started; `ABANDONED` ends a match stopped after it started (FIVB 6.4, default and incomplete team), the value already used by document schema 2.1.
- `UNKNOWN` is an import-only role. Document schema 2.1 requires one of `SET`, `OPP`, `OH`, `MB`, `LIB` (SYS-JSON-07), so a player with an unknown role cannot be exported until the role is resolved or the schema changes (decision 16).
- How each value is written in the portable document 2.1 is given in Appendix F.2.

#### S4.4 Canonical event envelope

Every canonical event MUST contain `schemaVersion`, `eventId`, `eventType`, `matchId`, `occurredAt`, `recordedAt`, `correlationId`, `provenance`, and `payload`. `setId` and `rallyId` are required only for events that belong to those aggregates.

```json
{
  "schemaVersion": "3.0.0",
  "eventId": "019b-event-uuid",
  "eventType": "ACTION_RECORDED",
  "matchId": "match-uuid",
  "setId": "set-2",
  "rallyId": "set-2-rally-12",
  "clientId": "client-uuid",
  "deviceId": "device-uuid",
  "clientSequence": 148,
  "serverSequence": null,
  "baseRevision": 351,
  "occurredAt": "2026-11-27T14:12:01.202Z",
  "recordedAt": "2026-11-27T14:12:01.260Z",
  "correlationId": "command-uuid",
  "causationId": null,
  "provenance": "LIVE_CAPTURE",
  "payload": {}
}
```

Rules:

- `schemaVersion` of a canonical event is the version of the event envelope (proposed `3.0.0`, decision 16): the event types, statuses and provenance values above differ from document schema 2.1, which readers accept for every 2.x version (SYS-JSON-02). The portable document stays `volley-live` 2.1.0 and is produced from the canonical journal through Appendix F.2.
- Create `eventId` before the first local write.
- `clientSequence` is strictly increasing per `(clientId, matchId)` for client-originated events.
- The server assigns a strictly increasing `serverSequence` per match.
- `baseRevision` is the latest known server revision when the command is created.
- `occurredAt` is estimated domain time; `recordedAt` is local persistence time.
- For imports without a reliable date/time/timezone, `occurredAt` MAY be `null`; `source.localTime` and a quality warning then become mandatory.
- The server adds `receivedAt`; clients MUST NOT supply it as trusted data.
- Canonical ordering uses `serverSequence`; timestamps are not ordering authority.

Origin-specific requirements:

| Origin | Additional mandatory fields |
|---|---|
| Volley Horizon client | `clientId`, `deviceId`, `clientSequence`, `baseRevision` |
| DVW import | `source.importId`, source line or source identifier, `source.mappingProfile` |
| Live provider | `source.provider`, `source.feedId`, `source.externalMatchId`, `source.inboxSequence`, `source.mappingProfile` |
| Server/system correction | `causationId` plus system/user actor identity |

#### S4.5 Mandatory event types

| Event | Purpose |
|---|---|
| `MATCH_CREATED` | Create match and rules |
| `MATCH_STARTED` | Enter live state |
| `ACQUISITION_MODE_CHANGED` | Audit acquisition mode or authority change |
| `PLAYER_REGISTERED` | Match roster snapshot |
| `SET_STARTED` | Set and initial lineup |
| `RALLY_STARTED` | Immutable rally context |
| `ACTION_RECORDED` | Atomic contact/action |
| `RALLY_ENDED` | Winner and score after rally |
| `LINEUP_CHANGED` | Substitution or libero replacement |
| `TIMEOUT_RECORDED` | Timeout |
| `SET_ENDED` | Close set |
| `MATCH_PAUSED` / `MATCH_RESUMED` | Pause/resume |
| `MATCH_ENDED` | Close match |
| `EVENT_CORRECTED` | Explicit replacement |
| `EVENT_VOIDED` | Logical void |
| `MATCH_UPDATED` | Slice A2 transport of the capture application: a new version of the match definition in `{ match }` (additive, see `SYS-SERVER` §6.2); it disappears when the canonical events replace the capture objects. |

#### S4.6 `ACTION_RECORDED`

```json
{
  "eventType": "ACTION_RECORDED",
  "eventId": "evt-uuid",
  "matchId": "match-uuid",
  "setId": "set-2",
  "rallyId": "set-2-rally-12",
  "clientSequence": 148,
  "baseRevision": 351,
  "payload": {
    "setNumber": 2,
    "rallyNumber": 12,
    "actionOrder": 4,
    "teamId": "team-home",
    "playerId": "player-08",
    "actionType": "ATTACK",
    "evaluation": "POINT",
    "scoreBefore": {"our": 18, "opponent": 16},
    "scoreAfter": {"our": 19, "opponent": 16},
    "phaseAtStart": "RECEPTION",
    "setterRotationAtStart": "P2",
    "lineupVersionId": "lineup-v7",
    "inputMode": "FLOW"
  }
}
```

The action requires `eventId`, `matchId`, `setId`, `rallyId`, `actionOrder`, `teamId`, `actionType`, `evaluation`, `scoreBefore`, `scoreAfter`, `phaseAtStart`, `setterRotationAtStart`, and `lineupVersionId`. `playerId` is required for an action attributed to a player and is `null` for a generic opponent action.

Field names are those of the rally in document schema 2.1 (SYS-JSON-10); `phaseAtStart` is seen from our team. `inputMode` takes the stored values of the capture (SYS-DATA 6.3): `FOCUS`, `FLOW` (shown as POKER), `GAMEPAD` and `SPEECH` (voice, UI-CAPTURE-VOICE); events recorded before BOARD was removed may hold `SPEED`.

#### S4.7 Rally, lineup, rotation, and correction

A rally MUST freeze score before, serving and receiving teams, analyzed-team phase, setter rotation `P1..P6`, `lineupVersionId`, six on-court players, action order, winner, and score after closure.

- A lineup version is immutable.
- Every substitution and every libero replacement creates a new `lineupVersionId` (SYS-JSON-09).
- History MUST NOT be recalculated from the current lineup.
- A team rotates only after winning a rally that started in reception (FIVB 7.6.2, DOM-ROTATION-01).
- Libero replacement MUST preserve six active players; it is not a substitution (FIVB 19.3.2, DOM-LIBERO).
- Setter and setter position must be determinable for each rally.
- A synchronized event is never physically deleted. Today the capture deletes the last event on undo (UI-CAPTURE-12, SYS-DATA-05); in this architecture undo emits `EVENT_VOIDED` instead, also before synchronization (decision 18).

To replace an action: create the corrected event; create `EVENT_CORRECTED` linking old and new; mark the old event `SUPERSEDED` in projections; recalculate the rally; replay the remainder of the set if score, service, rotation, or lineup changes.

#### S4.8 Acquisition metadata

```json
{
  "acquisition": {
    "mode": "MANUAL_VOLLEYLIVE",
    "authority": "VOLLEYLIVE_CAPTURE",
    "providerLinkId": null,
    "startedAt": "2026-11-27T14:00:00.000Z",
    "lastModeChangeAt": null
  }
}
```

For a provider match, `mode` is `PROVIDER_LIVE`, authority is normally `EXTERNAL_PROVIDER_LIVE`, and `providerLinkId` identifies the provider link. `ACQUISITION_MODE_CHANGED` records old/new mode, old/new authority, reason, actor, and last applicable checkpoint. Historical DVW import is not a third live mode; it keeps `provenance: IMPORT` and its import manifest.

### S9 Match Summary JSON

The format, and the additive fields for summary schema 1.3.0 (`source.matchId`, `source.sourceRevision`, `calculationVersion`, `acquisition`, `coverage`), are in `SYS-SUMMARY` (§F4a). Generation is idempotent per `(source.matchId, source.sourceRevision, calculationVersion)`; reports consume the summary and implement no duplicate formula.

### S10 Season consolidation

The rules (sum numerators and denominators, deduplicate by `matchId`, separate calculation versions, never confuse zero and unavailable) are those of `UI-REPORTS-SEASON`, which reads summary schema 1.x.

### S14 Persistence and consistency

Moved to `SYS-SERVER` §S14.

## 7. Interface

### S3 Overall architecture

```mermaid
flowchart LR
    subgraph P[Data producers]
        T[Tablet / manual capture]
        G[Gamepad]
        D[DVW import<br/>DataVolley / Hudl VolleyMetrics]
        F[Provider live feed<br/>API · Stream · rolling DVW]
        O[Opponent capture]
    end

    subgraph L[Local-first client]
        MC[Local Match Engine]
        ES[Local Event Store]
        Q[Synchronization Outbox]
        LS[Local Snapshot]
    end

    subgraph S[Volley Horizon Data Server]
        API[Ingestion API]
        PI[Provider Inbox]
        PC[Provider Conversion Worker]
        V[Validation + idempotency]
        ME[Match Event Engine]
        CE[Canonical Event Store]
        PE[Projection Engine]
        DB[Read Models]
        ST[Statistics Engine]
        RT[Realtime Gateway]
        MS[Match Summary]
        SC[Season Consolidation]
    end

    subgraph C[Consumers]
        CV[Coach View]
        SV[Spectator View]
        MR[Match Reports]
        SR[Season Analysis]
        CI[Coach Intelligence]
    end

    T --> MC
    G --> MC
    O --> MC
    D --> API
    F --> PI --> PC --> V
    MC --> ES --> Q --> API
    MC --> LS
    API --> V --> ME --> CE --> PE
    PE --> DB
    PE --> ST
    ST --> MS --> SC
    PE --> RT
    ST --> RT
    RT --> CV
    RT --> SV
    MS --> MR
    SC --> SR
    MS --> CI
    SC --> CI
    API -. ACK .-> Q
    DB -. Snapshot / delta .-> LS
```

#### S3.1 Nominal flow

```text
User input
  → local validation
  → eventId creation
  → local transaction: event + projection + outbox
  → immediate display
  → send to server
  → validation/idempotency
  → serverSequence assignment
  → ACK
  → server projection
  → realtime publication
  → client convergence
```

#### S3.2 Source and derived data

**Source data:** frozen match rules, teams and players; sets; rallies; lineups; substitutions; game actions; score before/after; timeouts; sanctions; enabled notes; corrections; voids; provenance metadata.

**Derived data:** current match state; live score; rotations; serve/reception phase; action efficiency; side-out and break-point; player rankings; trends; `Match Summary JSON`; season aggregates.

Derived data MUST NOT become the only data from which the match can be reconstructed.

### S5 Data producers

#### S5.0 Complementary acquisition modes

| Mode | Target users | Authoritative input | External dependency |
|---|---|---|---|
| **Volley Horizon manual capture** | Clubs without video/data tools | Volley Horizon tablet/gamepad | None; local-first operation |
| **Live provider data** | Equipped clubs and providers | Provider feed linked to the match | API/stream/DVW according to contract |

Both paths converge before projection:

```mermaid
flowchart LR
    M[Volley Horizon manual capture<br/>FOCUS · POKER · GAMEPAD · SPEECH]
    P[Live data provider<br/>DataVolley · Hudl VolleyMetrics]
    LM[Local Match Engine<br/>Outbox]
    CV[Server-side provider conversion]
    E[Match Event Engine]
    C[Volley Horizon canonical model<br/>Event Store + projections]
    CO[Coach View]
    SP[Spectator View]
    RP[Reports]
    AN[Match and season analytics]

    M --> LM --> E
    P --> CV --> E
    E --> C
    C --> CO
    C --> SP
    C --> RP
    C --> AN
```

Rules:

- Acquisition mode is selected per match and stored in `acquisition.mode`.
- Both modes produce the same canonical event types.
- Granularity differences remain in `source`, `quality`, and `dataQuality`.
- Score, projection, and statistics logic MUST NOT branch on provider identity.
- Consumers use the same read models.
- Richer provider data may enable optional dimensions without changing core metrics.
- In-match mode changes use an audited takeover/reconciliation workflow.
- Equivalent business scenarios MUST demonstrate convergence of score and shared KPIs.

#### S5.1 Tablet/manual capture

The input controller collects actor, action, and result; supports FOCUS, POKER (`FLOW`), GAMEPAD and SPEECH (voice) without changing the domain contract; validates a local command; asks the match engine for score impact; atomically persists event, local projection, and outbox; and displays the result without waiting for the network.

Standard capture SHOULD remain possible in three taps. A double tap on the result MUST create only one `eventId`.

- **FOCUS:** sequential actor/action/result screens.
- **POKER** (stored value `FLOW`): actor, action, and result visible together.
- **GAMEPAD:** touch wheels (players, actions) and the three results.
- **SPEECH:** push-to-talk « number · action · result », recognised on the device (UI-CAPTURE-VOICE); same command
  and transaction as a tap, with `inputSource: voice`.

The modes, the authors offered and the double-tap guard are specified by UI-CAPTURE-02 to -04, UI-CAPTURE-VOICE and SYS-DATA-05; this section adds only the transaction and the outbox.

#### S5.2 Gamepad

The gamepad is a command adapter, not a domain engine.

```text
Physical signal → versioned mapping profile → Volley Horizon command → validation → canonical event
```

Requirements: a second press of the same button within 40 ms is ignored (UI-CAPTURE-21 (gamepad, as built), which governs the mapping, timings and haptics); no release event after a handled press; ambiguous mappings disabled; visual feedback; the same idempotency as touch input; touch continuation of a gamepad-started selection.

### S5.3 and S5.4 DVW import and live provider feeds

Moved to `SYS-PROVIDER` §S5.3 and §S5.4 without change (outside the first release). Whatever the origin, events converge on the canonical model of §S4 (§S5.0).

#### S5.5 Opponent capture

Two levels are supported: generic opponent (`teamId`, `playerId: null`) and detailed opponent roster. UI shortcut `A` is never stored as a local player. Opponent actions use the same canonical action types and evaluations.

### S6 Local-first client and offline mode

#### S6.1 Components and stores

| Component | Responsibility |
|---|---|
| `InputController` | Input state machine |
| `LocalMatchEngine` | Validation and match transitions |
| `LocalEventStore` | Immutable local event journal |
| `LocalProjectionStore` | Current score, set, rotation, display state |
| `SyncOutbox` | Unacknowledged events |
| `SnapshotStore` | Latest server snapshot and local projection |
| `SyncCoordinator` | Send, resume, reconcile |
| `RealtimeClient` | Receive server updates |
| `Repository` | Persistence abstraction; UI never accesses IndexedDB directly |

Minimum stores: `matches`, `events`, `outbox`, `projections`, `snapshots`, `conflicts`, `imports`, and `metadata`.

#### S6.2 Capture transaction and outbox

One user action MUST use one local transaction:

```text
validate command
→ append event
→ update local projection
→ enqueue outbox item
→ commit
→ notify UI
```

On failure, no write is visible and score does not change. An ACK removes an item from the active outbox but the event remains in the local journal.

As built in slice A2 (`js/sync-outbox.js`, `js/sync-capture.js`), the local journal stays the source of truth on the device and the outbox is brought in line with it after each change (`reconcile`): an event seen for the first time is queued with its own `eventId`; an event gone from the journal (undo) is taken back from the outbox when it has not left (the numbering goes back with it, so that the server never sees a gap) and otherwise cancelled by an `EVENT_VOIDED` event; while a batch is on its way an undo is always cancelled, never taken back. An item refused by the server is set aside and nothing overtakes it; only an explicit decision of the user removes it.

Outbox items track event ID, match ID, client sequence, state, attempts, next attempt, last error, payload hash, and creation/update time. Connectivity states are `ONLINE`, `DEGRADED`, `OFFLINE`, `SYNCING`, `CONFLICT`, and `STALE`. Offline input remains enabled.

#### S6.3 Local snapshot

A local snapshot includes `matchId`, `revision`, `lastServerSequence`, lifecycle state, active set, score, service/phase/rotation, current lineup, set counters, content hash, and generation time. It accelerates startup but never replaces events.

#### S6.4 Offline mode

Data is sent to the server over the network when a network is available (decision 17). Without a network, the client
works in offline mode. Offline mode is a normal operating mode, not an error: no feature that works on the device
waits for the network.

| Topic | Behaviour |
|---|---|
| Entering offline mode | The client is `OFFLINE` when the browser reports no network, when the server does not answer (request timeout, or two missed heartbeats, §S12.5), or when the user chose « Travailler hors ligne ». It never blocks the interface while it checks. |
| Manual offline mode | Settings offer « Travailler hors ligne » (on / off, default off). While on, nothing is sent or received; events are still queued. Turning it off starts synchronization. |
| Starting without network | Once installed, the application opens and starts without network (SYS-PWA-01 to -03), from the local snapshot (§S6.3) and the local journal. |
| What works offline | Everything that runs on the device: New Match wizard, Team Management, set line-ups, capture in every input mode and with the gamepad, substitutions and liberos, undo (`EVENT_VOIDED`), end of set and of match, Match Hub and Match Library, Coach View, Spectator View and reports of local matches, JSON export, JSON and DVW import (§S5.3.5). |
| Local mode | A match created in local mode (`SYS-SHARE-31`) has no outbox and is never sent: its events stay `LOCAL_ONLY`. It is the mode of a user without an account, and a signed-in user can choose it for a match. Only an explicit upload (`SYS-SHARE-13`) turns it into a club match, with its events entering the canonical journal as `IMPORT`. |
| Without an account | Only local mode is offered; the other features that run on the device work the same. |
| Writes | Each action is committed locally in one transaction (§S6.2) and queued in the outbox with its `eventId` and `clientSequence`. |
| Indicator | The capture shows the connectivity state (`ONLINE`, `OFFLINE`, `SYNCING`, `CONFLICT`), the number of pending events and the time of the last successful synchronization (`SYS-SHARE-16`). Texts come from the translation dictionaries (SYS-I18N). |
| Consumers on another device | A downloaded match is viewed without network (`OFFLINE COPY`, `SYS-SHARE` D12). A live view that loses the network keeps the last state and shows `STALE since HH:MM`; it never invents points. |
| Features that need the server | Live provider feeds, share links, season consolidation across devices and the history of other devices are shown as « Disponible en ligne » and disabled; no error is raised. |
| Return of the network | The outbox is sent in `clientSequence` order (§S12.3), with retries and idempotency (§S12.4): no event is duplicated or lost, and the user has nothing to do. Conflicts follow §S12.6. |
| Duration | No limit: pending events never expire (§S12.4). Before the storage quota is reached, the client warns the user; it never drops an event to free space (decision 10). |

### S7 Volley Horizon Data Server and S8 Statistics engine

Moved to `SYS-SERVER` §S7.1 to §S7.4 and §S8; the provider subsystem (§S7.5) to `SYS-PROVIDER`. On the managed backend the server is the database and its functions (`SYS-SERVER` §6.2).

### S11 Consumers

All consumers are acquisition-mode independent. They receive the same canonical snapshots, deltas, and summaries from manual capture or DataVolley/Hudl feeds. Acquisition mode and freshness may be displayed for traceability but MUST NOT alter formulas or create duplicate view implementations.

#### S11.1 Coach View

Consumes canonical live state, recent events, live KPIs, rotations, on-court players, and set trends. It loads an initial snapshot, subscribes after `lastServerSequence`, applies incremental updates, displays a `STALE` banner on connection loss, and can drill from a KPI to its supporting events. Read-only deployment sends no domain write commands.

#### S11.2 Spectator View

Receives publication-filtered score, set, service, allowed events, and simple statistics. Share links, anonymous read access and their expiry follow `SYS-SHARE` (D7, D13); the consumer shows `LIVE`, `RECONNECTING`, `STALE since HH:MM` or `OFFLINE COPY` (`SYS-SHARE-17`). The tabs keep their rules (UI-SPECTATOR and its tab specs). It excludes private notes, correction reasons, and technical diagnostics. A configurable publication delay is allowed. Delivery uses the same snapshot + delta mechanism.

#### S11.3 Match Reports

The current `Match Summary JSON` is the only analytical source. HTML/PDF rendering is deterministic, states source revision and calculation version, escapes names/notes, and never executes imported content.

#### S11.4 Season Analysis and Coach Intelligence

Season Analysis filters by period, competition, opponent, player, role, and rotation; it displays sample size, coverage, and excluded/partial matches. Coach Intelligence uses only versioned analytics; every recommendation is traceable to metrics and source matches; findings, comparisons, and recommendations are distinguished; it never writes directly to the Event Store.

### S12 Synchronization protocol

#### S12.1 Match open/resume

```mermaid
sequenceDiagram
    participant C as Client
    participant A as API
    participant S as Snapshot Service
    participant R as Realtime Gateway

    C->>A: GET match state + lastServerSequence
    A->>S: resolve snapshot/delta
    alt delta available
        S-->>C: events after lastServerSequence
    else snapshot required
        S-->>C: canonical snapshot + revision
    end
    C->>C: transactional apply + replay local outbox
    C->>R: subscribe after lastServerSequence
    R-->>C: ordered realtime messages
```

#### S12.2 Event send and ACK

```mermaid
sequenceDiagram
    participant U as User
    participant C as Local client
    participant A as Ingestion API
    participant E as Event Store
    participant P as Projection/Realtime

    U->>C: record action
    C->>C: event + projection + outbox transaction
    C-->>U: immediate feedback
    C->>A: POST event
    A->>A: auth + schema + idempotency + business validation
    A->>E: event + revision + server outbox transaction
    E-->>A: serverSequence
    A-->>C: ACK
    C->>C: mark ACKNOWLEDGED
    E->>P: publish committed event
    P-->>C: canonical delta
```

```json
{
  "eventId": "evt-uuid",
  "matchId": "match-uuid",
  "status": "ACKNOWLEDGED",
  "serverSequence": 352,
  "matchRevision": 352,
  "idempotentReplay": false,
  "receivedAt": "2026-11-27T14:12:01.500Z"
}
```

If the same `eventId` exists with the same hash, return the same ACK with `idempotentReplay: true`. Different content returns `409 EVENT_ID_PAYLOAD_MISMATCH`.

#### S12.3 Offline batch

```http
POST /v1/matches/{matchId}/events:batch?atomic=true
Idempotency-Key: batch:{clientId}:{firstClientSequence}:{lastClientSequence}
```

The server processes `clientSequence` order. Partial acceptance is allowed only when dependencies remain valid; otherwise use `atomic=true`. The response contains accepted events and ACKs, duplicates, conflicts/rejections, resulting revision, and next expected client sequence.

#### S12.4 Retry and idempotency

- Attempt immediately after local commit.
- Exponential backoff with jitter: recommended 1 s, 2 s, 5 s, 10 s, 30 s, then max 60 s.
- Retry immediately when network returns.
- Never destructively expire pending events.
- Non-transient business 4xx becomes `REJECTED` or `CONFLICT`; 408, 429, and 5xx retry; honor `Retry-After`.
- Primary key is `eventId`; additional checks are `(matchId, clientId, clientSequence)`, stable payload hash, `correlationId`, replayable ACK, and per-projection last `serverSequence`.

#### S12.5 Ordering, reconnection, and realtime

The client may show optimistic local order; the server assigns canonical order. If order changes, the client replays its projection. Two active events in one rally cannot share `actionOrder`. Dependencies may wait or fail with an explicit code. Never sort canonical data only by `occurredAt`.

The producer `sequenceNumber` of `SYS-SHARE` (D4) is the `clientSequence` here; with one writer per match the server keeps that order. The portable document 2.1 exports `serverSequence` as `sequenceNumber` (SYS-JSON-04).

On reconnect, client sends `lastServerSequence`. The server returns a delta or `SNAPSHOT_REQUIRED`. Client transactionally applies the response, then replays its outbox against the new revision. Already accepted local events receive duplicate-safe ACKs.

Realtime subscription:

```json
{
  "type": "SUBSCRIBE_MATCH",
  "matchId": "match-uuid",
  "afterServerSequence": 351,
  "channels": ["STATE", "EVENTS", "STATISTICS", "FEED_HEALTH"]
}
```

Realtime message:

```json
{
  "type": "MATCH_DELTA",
  "matchId": "match-uuid",
  "serverSequence": 352,
  "matchRevision": 352,
  "sourceRevision": 352,
  "payload": {},
  "publishedAt": "2026-11-27T14:12:01.700Z"
}
```

Delivery is at least once. Clients deduplicate by `(matchId, serverSequence, type)`, detect sequence gaps, call delta recovery, send/receive heartbeat every recommended 20–30 seconds, and reconnect with jitter.

#### S12.6 Conflicts and editor lease

Auto-resolved conflicts: same ID/same payload; independent notes/telemetry; lost ACK; realtime delta before HTTP ACK.

Revalidation conflicts: different base score; closed rally; event added to a completed set; occupied `actionOrder`; stale lineup; different rotation; correction of an already corrected event.

For the MVP, one producer device writes a match (`SYS-SHARE`, D1): it holds the editor lease, which renews while active; offline, it continues locally. A second device that tries to write is refused with the Match Hub conflict message (UI-HUB); there is no device takeover in the MVP (decision 1). Other clients are read-only or limited to permitted non-structural events. The provider `MANUAL_TAKEOVER` of §S5.4.2 is a change of acquisition authority, not a device takeover.

Manual conflict resolution shows local event, server state, reason, allowed choices (discard local, apply as correction, reload, duplicate as note), and predicted score/rotation/statistics impact. No silent merge changes score.

#### S12.7 Provider → server → views

Moved to `SYS-PROVIDER` §S12.7.

### S13 HTTP API

Moved to `SYS-SERVER` §S13 (provider and import endpoints to `SYS-PROVIDER` §S13.1). The contract of events and ACKs stays in §S12.

### S15 to S17 Security, observability, performance

Moved to `SYS-SERVER` §S15 to §S17.

### S18 Business validation

#### S18.1 Invariants

- A closed rally has exactly one winner.
- The closing action of a rally adds exactly one point to one team; any other action keeps `scoreAfter` equal to `scoreBefore` (DOM-MATCH-01 to -03).
- A completed set meets the configured target with a two-point lead (DOM-MATCH-06, -07).
- An action of one of our players names one of the six players on court at that rally, libero included (UI-CAPTURE-04), unless it goes through a correction workflow.
- Rotation is one of `P1..P6`.
- Side-out begins in reception; break-point begins on serve.
- Every lineup snapshot contains six players.
- Voided/superseded events do not contribute to aggregates.
- Team totals agree with valid events.
- Projection revision never exceeds match revision.

For `SCORE_ONLY`, an administrative rally may omit a terminal action only with `endReason: PROVIDER_SCORE_ONLY`, valid score transition, and `dataQuality.actionDetailComplete: false`. It cannot award a player point or produce action-efficiency metrics.

#### S18.2 Import tolerance

Imported data may be unverified without blocking when score/rallies remain coherent, reconstruction remains possible, `dataQuality` records a warning, and dependent metrics are marked partial.

### S20 Delivery plan

One plan for the whole target. It replaces the work packages of version 1.4 and the phases of `SYS-SHARE` §7. Each
phase ends with the gate green (`SYS-QA`) and its specs moved to `docs/specs/`.

| Phase | Content | Specs | Replaces |
|---|---|---|---|
| P0 | Shared derivation module extracted from the capture engine: canonical events, pure match engine, replay and invariant tests. The capture is unchanged. Not a prerequisite of slice A any more (decision 29); planned with the migration to the canonical events. | SYS-SYNC §S4, §S18; `SYS-SHARE-22` | Work package 1 (domain) |
| P1 | Hosting spike on `volleylive-dev`: schema and RLS, anonymous sign-in, realtime, download, latency. Findings recorded in `SYS-SERVER` §6.2. | SYS-SERVER, SYS-SHARE-19 to -21 | SYS-SHARE P1 |
| P2 | Accounts, ownership, history, club account. | SYS-SHARE-07 to -11 | SYS-SHARE P2 |
| P3 | Producer: IndexedDB (decision 20), outbox, ACK and retry, offline batch, upload of a local match, user-visible states. | SYS-SYNC §S6, §S12; SYS-SERVER-03 to -07 | Work packages 2 and 3 |
| P4 | Consumers: snapshot, realtime, gap recovery, offline copy; statistics projections and the Match Summary. | SYS-SYNC §S11; SYS-SERVER-08 to -10; SYS-SUMMARY | Work packages 4 and 5; SYS-SHARE P4 |
| P5 | Share links (create, expire, revoke), deletion and retention, reconnection, `sw.js` assets, SYS-ARCH, observability, load and backup tests. | SYS-SHARE-11, -14; SYS-SERVER-02, -13 | Work package 6 (production); SYS-SHARE P5 |
| After the MVP | Season consolidation and Coach Intelligence (`UI-REPORTS-SEASON`, `UI-COACH-INSIGHTS`); DataVolley / Hudl import and live feeds (`SYS-PROVIDER`). | | Work packages 3B and 6 (season) |

The phases are delivered in three slices, now built up to slices A3 and D2 (`docs/specs/SYS-SHARE.md`, `docs/specs/SYS-SERVER.md`; what remains: `TO_DO/SERVER-NEXT.md`): slice A (P0, P1, P3, and the share links and consumers of P4 and P5) gives an individual profile its matches online and a live link; slice B (P2) adds clubs and roles; slice C is the providers and the season. Each slice is usable on its own.

The first work on the backend is P1: a reviewed migration (`supabase/migrations/`), applied to `volleylive-dev` only after
the schema and the RLS policies have been reviewed.

### S21 Recommended code structure

```text
apps/
  capture-pwa/
  coach-view/
  spectator-view/
  admin-console/
  provider-edge-relay/

packages/
  domain/
    events/
    commands/
    aggregates/
    invariants/
    schemas/
  match-engine/
  statistics/
  sync-protocol/
  local-storage/
  realtime-client/
  dvw/
    parser/
    profiles/
    reconstruction/
    validation/
    mapping/
  provider-contracts/
  provider-connectors/
    datavolley/
    hudl-volleymetrics/
  reporting/

services/
  api-gateway/
  event-ingestion/
  projection-worker/
  snapshot-service/
  realtime-gateway/
  summary-service/
  season-service/
  provider-ingress/
  provider-conversion-worker/
  provider-reconciliation-worker/

infrastructure/
  database/
  migrations/
  observability/
  deployment/
  security/

tests/
  unit/
  contract/
  integration/
  offline/
  provider/
  security/
  load/
  regression/
  fixtures/
```

`domain`, `statistics`, and `sync-protocol` MUST NOT depend on UI components.

This is the target layout (decision 19). The current repository is described by SYS-ARCH until the move.

### Appendix A — Event synchronization state machine

```mermaid
stateDiagram-v2
    [*] --> LOCAL_ONLY
    LOCAL_ONLY --> QUEUED: local transaction committed
    QUEUED --> SENDING: synchronization attempt
    SENDING --> ACKNOWLEDGED: server ACK
    SENDING --> RETRY: timeout / 408 / 429 / 5xx
    RETRY --> SENDING: backoff elapsed or network restored
    SENDING --> CONFLICT: business or revision conflict
    SENDING --> REJECTED: permanent validation failure
    CONFLICT --> QUEUED: user resolves as a valid command
    CONFLICT --> REJECTED: user discards local change
    ACKNOWLEDGED --> [*]
    REJECTED --> [*]
```

### Appendix B — Match lifecycle state machine

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> READY: roster and rules valid
    READY --> LIVE: MATCH_STARTED
    LIVE --> PAUSED: MATCH_PAUSED
    PAUSED --> LIVE: MATCH_RESUMED
    LIVE --> COMPLETED: MATCH_ENDED
    DRAFT --> CANCELLED
    READY --> CANCELLED
    PAUSED --> CANCELLED
    COMPLETED --> [*]
    CANCELLED --> [*]
```

## 8. Accessibility and language

Identifiers and enumeration values in English; interface texts follow SYS-I18N (French by default). Consumers show
data freshness and sync states in text, never colour alone (§S11, §S12).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-SYNC-01` to `-36` (those not moved) | Reference, offline, concurrency and migration test suites of §S19, run per phase of §S20; Definition of Done (§S25); review checklist (Appendix C). The moved requirements are traced in `SYS-SERVER` and `SYS-PROVIDER`. |

### S19 Testing

#### S19.1 Unit and contract tests

Unit tests cover enumeration normalization, scoring/set completion, rotation/service, side-out/break-point classification, statistics/division by zero, event apply/replay, correction/void, deduplication, backoff, schema migration, DVW profile mappings, rally/score/lineup reconstruction, raw/semantic hashes, deterministic IDs, acquisition-authority transitions, provider granularities, and absence of false zeroes.

Contract tests cover every event JSON Schema, client/server compatibility, ACK/errors, realtime messages, Match Summary, Volley Horizon 2.1.0 import/export, `DvwImportJob`/manifest/quality report, `ProviderConnector`/`ProviderEnvelope`/checkpoints/feed states, and contracted provider fixtures per enabled transport.

#### S19.2 Integration and convergence tests

Reference scenario: deterministic 25–22 set with 47 rallies, every rotation, substitutions, libero, each action/evaluation, one correction, and one reconnect.

Verify final score, rally count, action order, lost-ACK retry without duplication, offline batch, delta reconnect, snapshot requirement, historical correction, statistics equality before/after rebuild, portrait/landscape parity, summary generation, and identical shared score/rally/KPIs when the scenario is manually captured and provider-injected.

`SCORE_ONLY` tests require correct score, no player actions, and unsupported metrics at `INSUFFICIENT_DATA`. Provider→manual takeover must yield one audited canonical history and no duplicate point.

#### S19.3 Concurrency, offline, security, and regression

Concurrency tests: same `eventId` twice; two IDs for one `actionOrder`; lease loss; concurrent correction; WebSocket before ACK; set change during reconnect; crash between event commit and outbox publication; two workers on one provider partition; provider duplicate before/after ACK; crash between canonical commit and provider checkpoint.

Offline tests: start the installed application without network; switch « Travailler hors ligne » on and off; use every feature of §S6.4 offline; lose network during a live set; capture a full set; close/reopen PWA; synchronize after hours; receive score conflict; prove no event loss; distinguish pending/synced/conflict.

Security tests: malicious JSON/DVW; invalid enumerations; oversized or compressed payloads; unauthorized match; modified replay; HTML injection; API saturation; expired token; unsigned/invalid/replayed provider webhook; cross-tenant access; unauthorized feed diagnostics.

Tests follow SYS-QA: browser tests by screen under `tests/<screen>/`, unit tests under `tests/unit/`, and each requirement traced to its tests once it moves to `docs/specs/`.

Regression uses legally obtained anonymized real exports and validates import, migration, replay, score, statistics, re-export, reports, and all provider/DVW golden fixtures.

### S25 Definition of Done

A Volley Horizon data feature is complete only when:

1. Its event or read model is documented.
2. Its schema is versioned.
3. Client and server validations exist.
4. Offline behavior is defined.
5. Idempotency is tested.
6. Errors have machine-readable codes.
7. Projections can rebuild.
8. Corrections are audited.
9. Views do not read unabstracted storage directly.
10. Metrics, logs, and alerts exist.
11. Unit, contract, integration, and recovery tests pass.
12. Import/export compatibility is verified.
13. Demo data is never treated as real data.
14. Provider integration tests inbox, checkpoint, mapping, reconciliation, freshness, and recovery.
15. Functional convergence with manual mode is verified for shared data.
16. Documentation and related ADRs are current.

### Appendix C — Pull-request review checklist

- [ ] No duplicated business logic in UI.
- [ ] No canonical ordering based only on timestamp.
- [ ] `eventId` created before local write.
- [ ] Local transaction includes outbox.
- [ ] Endpoint is idempotent.
- [ ] `serverSequence` and `sourceRevision` propagate.
- [ ] Errors are coded and tested.
- [ ] Projection is replayable.
- [ ] Correction does not physically delete events.
- [ ] Imported data is treated as untrusted.
- [ ] DVW mapping profile, fingerprints, quality report, and source lines are preserved.
- [ ] Provider payload is durable before ACK; checkpoint advance and canonical commit are safe.
- [ ] Provider order, gap, duplicate, correction, snapshot, and stale behavior are tested.
- [ ] No consumer depends directly on a provider schema.
- [ ] User-provided fields are escaped.
- [ ] Offline and reconnect paths are tested.
- [ ] No sensitive data in logs or exports.
- [ ] Schema documentation is updated.

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0.0 | 2026-11-27 | Data architecture, Event Store, statistics, and synchronization |
| 1.1.0 | 2026-11-27 | DVW interoperability profile for DataVolley and Hudl VolleyMetrics |
| 1.2.0 | 2026-11-27 | Two complementary acquisition modes, live-provider ingestion, server conversion, and common Coach/Spectator delivery |
| 1.2.1 | 2026-11-27 | Consistency review: origin-specific envelopes, provider granularity, audited acquisition, aligned APIs and diagrams |
| 1.3.0 | 2026-11-28 | Review and alignment with `docs/specs/` and the other `TO_DO/` specifications: identity table, enumerations and field names, envelope version, Match Summary contract, gamepad debounce, one writer per match, NA display, FIVB and spec references, decisions 16 to 20, Appendices F and G. Replaces the French version 1.0.0. |
| 1.4.0 | 2026-11-28 | Owner decisions 17 to 20 recorded (network use, undo as `EVENT_VOIDED`, TypeScript with a build step, IndexedDB migration). New §S6.4 Offline mode, with a manual « Travailler hors ligne » setting; offline tests and acceptance criterion. |
| 1.4.1 | 2026-11-29 | Regrouped under the ten sections of the spec template as `TO_DO/SYS-SYNC.md` (content unchanged, cited §S*n*); acceptance criteria and principles numbered `SYS-SYNC-01` to `-36`; related drafts renamed (SYS-SHARE, SYS-SUMMARY, UI-REPORTS-SEASON, UI-REPORTS-GENERATION, UI-COACH-INSIGHTS-ADVANCED, UI-COACH-PROFILES). |
| 1.4.2 | 2026-11-30 | Capture modes brought up to date: FOCUS, POKER (`FLOW`), GAMEPAD, SPEECH (UI-CAPTURE 1.12, UI-CAPTURE-VOICE); BOARD (`SPEED`) removed. |
| 1.4.3 | 2026-11-30 | Related specs: UI-COACH-CONFIG, UI-COACH-PROFILES and UI-COACH-INSIGHTS-ADVANCED removed (REQ1, REQ2). |
| 2.0 | 2026-12-11 | Consolidation with SYS-SHARE and SYS-SUMMARY (`SYS-CONSOLIDATION`). The spec keeps the core (model, client, protocol, plan); the server goes to `SYS-SERVER`, DVW and live providers to `SYS-PROVIDER`, the summary fields to `SYS-SUMMARY`. Decision 4 settled (managed backend), decisions 21 (server sequence) and 22 (roles). One delivery plan (§S20). `SYS-SYNC-02`, `-13` to `-15`, `-17` to `-22` moved to `SYS-PROVIDER`, `-23`, `-24` to `SYS-SERVER`. |
| 2.1 | 2026-12-11 | Slice A2 as built: `MATCH_UPDATED` (§S4.5), the outbox follows the local journal and the undo rule (§S6.2), decisions 27 (local match stays local), 28 (undo), 29 (A2 transport; P0 no longer a prerequisite). |

### Appendix D — Consolidated design references

This specification consolidates and aligns:

- `VolleyLive_Statistics_Implementation_Specification.md` (now DOM-STATS; archived) — events, statistics, timeline, corrections, and formulas;
- `spécification_saisie_action.md` (now UI-CAPTURE; archived) — FOCUS, SPEED+, FLOW, capture transaction, and local idempotency;
- `VolleyLive_Match_Hub_Implementation_Specification.md` (now UI-HUB; archived) — match resume, import, and list-summary model;
- `VolleyLive_Match_Library_Redesign_Spec.md` (now UI-LIBRARY, UI-REPORTS) — match selection and Coach/Spectator/Report opening;
- `MIL76_VolleyLive_v1.25.0.json` (not in the repository; the reference document is now the fixture of SYS-JSON) — `volley-live` 2.1.0 document, lineups, rallies, events, and quality;
- `IMPLEMENTATION_REPORT_v1.7.0.md` (now SYS-PWA, SYS-DATA; in `docs/archive/release-history/`) — PWA compatibility, capture, local storage, and import/export.

For the target architecture, this specification governs the cross-cutting contract. For the application as built, the specifications in `docs/specs/` govern until a change is implemented; the implementing commit updates them (`docs/specs/README.md`, "As built"). Canonical storage uses long `ActionType` values and `POINT | NEUTRAL | ERROR`; UI or historical values are converted by adapters.

### Appendix E — External DVW references

Moved to `SYS-PROVIDER`.

### Appendix F — Alignment with the current specifications

### F.1 Specifications of the application as built (`docs/specs/`)

"Aligned": this document reuses the rule as it is. "Changes": implementing this document changes the current
requirement, and the implementing commit updates that spec.

| Current requirement | This document | Alignment |
|---|---|---|
| SYS-ARCH-01: static files, classic JavaScript, no build step | §S2.2, §S21 (TypeScript, monorepo layout) | Changes (decision 19, decided) |
| SYS-DATA-01: nothing is sent over the network | §S6.4, §S7, §S12 | Changes (decision 17, decided): sent when a network is available, offline mode otherwise |
| SYS-DATA-02 to -04: localStorage keys, three keys for the active match | §S6.1 (IndexedDB stores, outbox) | Changes (decision 20, decided) |
| SYS-DATA-05, UI-CAPTURE-12: only the last event can be deleted | §S4.7, §S7.2 (undo emits `EVENT_VOIDED`) | Changes (decision 18, decided) |
| SYS-DATA-05: a double tap creates one event | §S5.1 (one `eventId`) | Aligned |
| SYS-DATA 6.3: `inputMode` `FOCUS`, `FLOW`, `GAMEPAD`, `SPEECH` (former `SPEED`) | §S4.6, §S5.1 | Aligned (BOARD / `SPEED` removed, UI-CAPTURE 1.12) |
| SYS-JSON-02: readers accept every 2.x document | §S4.4 (envelope 3.0.0) | Aligned: the envelope gets its own major version, the document stays 2.1 |
| SYS-JSON-04: `sequenceNumber` orders the journal | §S12.5 (`serverSequence`) | Aligned through F.2 |
| SYS-JSON-05: stable opaque identifiers | §S4.2 | Aligned |
| SYS-JSON-07: team `side` `OUR` / `OPPONENT`, five roles | §S4.3, §S5.3.4 (`sourceSide`, `UNKNOWN`) | Aligned through F.2; `UNKNOWN` needs decision 16 |
| SYS-JSON-09, -10: immutable line-up snapshots, rally context | §S4.6, §S4.7 | Aligned (field names `phaseAtStart`, `setterRotationAtStart`) |
| SYS-JSON-11: event types, statuses, provenance | §S4.3, §S4.5 | Mapped in F.2 |
| SYS-JSON-12: fixtures and synthetic events | §S25 item 13 (demo data never real) | Aligned: fixtures never enter the canonical journal |
| SYS-JSON-16 to -18: Capture v1 migration | §S22 | Aligned: a v1 match is imported as `IMPORT` |
| SYS-SEC-01: escaping of names and imported fields | §S15 | Aligned |
| SYS-SEC-09: 10 MB JSON import, no unsafe keys | §S15 | Aligned |
| SYS-PWA-01 to -04: service worker, offline | §S2.2, §S6.4 | Aligned; offline mode adds offline writes and the outbox |
| UI-HOME (Settings) | §S6.4 (« Travailler hors ligne ») | Changes: new setting |
| SYS-QA: tests by screen, gate, CI | §S19 | Aligned |
| DOM-MATCH-01 to -03, -06, -07: point rules, set target, two-point lead | §S18.1 | Aligned |
| DOM-ROTATION-01, -02: rotation on side-out, winner serves | §S4.7 | Aligned |
| DOM-LINEUP: line-up per set (FIVB 7.3.2) | §S4.5 `SET_STARTED`, §S4.7 | Aligned |
| DOM-LIBERO, DOM-SUBS: libero replacement is not a substitution | §S4.5 `LINEUP_CHANGED`, §S4.7 | Aligned |
| DOM-STATS-03, -06, -10, -15: formulas, NA, side-out and break point | §S8.2, §S5.4.7 | Aligned (« NA », reception rate as DOM-STATS-10) |
| UI-CAPTURE-02 to -04: input modes, authors on court, opponent « A » | §S5.1, §S5.5, §S18.1 | Aligned |
| UI-HUB: one active match, conflict dialog | §S12.6 | Aligned: the dialog refuses a second writer |
| UI-SPECTATOR-08: HOME is our team | §S5.3.4, §S5.4.5 (`sourceSide`, `ourSourceSide`) | Aligned: source side and display side are distinct |

### F.2 Canonical journal to portable document 2.1

The portable document (`volley-live` 2.1.0, SYS-JSON) is produced from the canonical journal with this mapping.
Values without a 2.1 equivalent wait for decision 16.

| Canonical (this document) | Document schema 2.1 |
|---|---|
| `serverSequence` | `events[].sequenceNumber` |
| `ACTION_RECORDED` | `ACTION` event |
| `RALLY_STARTED`, `RALLY_ENDED` | `rallies[]` item (`status`, `scoreBefore`, `scoreAfter`, `winnerTeamId`, `terminalEventId`) |
| `LINEUP_CHANGED` (substitution) | `SUBSTITUTION` event and a new `lineups[]` snapshot |
| `LINEUP_CHANGED` (libero replacement) | new `lineups[]` snapshot only (not counted as a substitution) |
| `TIMEOUT_RECORDED` | `TIMEOUT` event |
| `EVENT_CORRECTED` | `CORRECTION` event; the replaced event gets `status: CORRECTED` |
| `EVENT_VOIDED` | the target event gets `status: VOIDED` |
| `MATCH_CREATED`, `MATCH_STARTED`, `MATCH_PAUSED`, `MATCH_RESUMED`, `MATCH_ENDED`, `SET_STARTED`, `SET_ENDED`, `ACQUISITION_MODE_CHANGED` | `MATCH_STATE` event, and the `match` and `sets[]` objects |
| `PLAYER_REGISTERED` | `players[]` item |
| Event status `ACTIVE`, `SUPERSEDED`, `VOIDED` | `ACTIVE`, `CORRECTED`, `VOIDED` |
| Event status `PENDING`, `REJECTED` | not exported (local or refused events) |
| Provenance `LIVE_CAPTURE`, `GAMEPAD` | `CAPTURED` |
| Provenance `IMPORT`, `PROVIDER_LIVE` | `IMPORTED` |
| Provenance `CORRECTION` | `CORRECTED` |
| Provenance `SYSTEM` | no event: carried by `rallies[]`, `sets[]` and `match` |
| Lifecycle `DRAFT`, `READY` | `SCHEDULED` |
| Lifecycle `LIVE`, `PAUSED` | `IN_PROGRESS` |
| Lifecycle `COMPLETED` | `COMPLETED` |
| Lifecycle `CANCELLED`, `ABANDONED` | `ABANDONED` |
| Role `SET`, `OH`, `MB`, `OPP`, `LIB` | same |
| Role `UNKNOWN` | no value (decision 16) |
| `teams[].sourceSide` | not in 2.1; `side` is `OUR` or `OPPONENT` |
| `acquisition` | not in 2.1; recorded in `dataQuality` until decision 16 |

### F.3 Other draft specifications in `TO_DO/`

| Specification | Shared topic | Alignment |
|---|---|---|
| `SYS-SHARE` (v0.5) | Accounts, links, retention, consumer states | Product rules only; the technical contract is this spec and `SYS-SERVER`. One writer per match and no device takeover (D1) in §S12.6; the producer sequence (D4) is the `clientSequence` and the server assigns `serverSequence` (decision 21); hosting (D2, D8) is decision 4; consumer states are `SYS-SHARE-16`, `-17`; share links (D7, D13) are in §S11.2. The latency of `SYS-SHARE-01` (3 s) is the acceptance threshold; the stricter targets of `SYS-SERVER-13` apply. |
| UI-CAPTURE-21 (gamepad, as built) | Gamepad as a command adapter | Debounce 40 ms (was 150 ms) in §S5.2; mapping, haptics and timings governed there. |
| `SYS-SUMMARY` (1.3) | Summary contract | Governs the format and the five additive fields for summary schema 1.3.0 (§F4a there). |
| `UI-REPORTS-SEASON` | Season consolidation | its rules (sum numerators and denominators, deduplicate by match, separate calculation versions) match it; it reads summary schema 1.x, unchanged by the 1.3.0 additions. |
| `UI-COACH-INSIGHTS` (was the unified Coach Intelligence spec; the configurator and « Analyse » were removed by REQ1, REQ2) | Coach Intelligence | §S11.4: reads versioned analytics only, never writes to the Event Store. |
| UI-COACH-SET-SUMMARY (end-of-set and timeout cards, as built), `UI-REPORTS-GENERATION` | Consumers of statistics | Read projections or the summary; no formula of their own (§S9). |

### Appendix G — Review of version 1.2.1

### G.1 Findings corrected in 1.3.0

| # | Finding in 1.2.1 | Correction |
|---|---|---|
| 1 | Events claimed `schemaVersion: 2.1.0` but used event types, statuses and provenance values that schema 2.1 refuses; because readers accept every 2.x (SYS-JSON-02), such events would be read and misunderstood. | Envelope version 3.0.0 (proposed), document kept at 2.1 through F.2. |
| 2 | `MatchLifecycleStatus` had no value for a match stopped after it started (schema 2.1 `ABANDONED`). | `ABANDONED` added. |
| 3 | `Provenance` contained the provider name `DATAVOLLEY`, against the rule that logic never branches on provider identity. | Removed; the provider is in `source.provider`. |
| 4 | Action payload used `phase` and `setterRotation`, the rally uses `phaseAtStart` and `setterRotationAtStart`. | Names aligned on SYS-JSON-10. |
| 5 | `inputMode: SPEED_PLUS`, while the capture stores `SPEED`. | `SPEED`. |
| 6 | Gamepad debounce 150 ms, against 40 ms in the gamepad specification. | 40 ms, gamepad spec governs. |
| 7 | `ourSide: HOME` (DVW side) could be read as the Spectator HOME, which is always our team. | `ourSourceSide`, `selectedOurSourceSide`, `sourceSide` explained. |
| 8 | Missing metrics shown as `—`; the application shows « NA » (DOM-STATS-06). | « NA ». |
| 9 | "Reception positive rate" undefined with a three-level evaluation. | Reception rate as DOM-STATS-10; positive rate left to decision 8. |
| 10 | Match Summary example contradicted the Match Summary specification (version field, block names). | §S9 refers to that spec and proposes additive fields only. |
| 11 | Editor lease allowed a device takeover, against owner decision D1 of the real-time sharing spec. | No device takeover in the MVP. |
| 12 | Invariant "`scoreAfter` adds exactly one point" was false for non-closing actions. | Restricted to the closing action. |
| 13 | Rotation, libero and set rules stated without their source. | FIVB and DOM references added. |
| 14 | Appendix D pointed to documents now archived or absent. | Pointers to the current specs. |
| 15 | No statement of which document governs while the target is not built. | `docs/specs/` governs the application as built (Appendix D). |

### G.2 Still open

| Topic | Where |
|---|---|
| Envelope and document versions, `UNKNOWN` role, `acquisition` in the document | Decision 16 |
| Requirement IDs (`SYS-SYNC-nn`) and traceability (template sections 4 and 9) | When the first work package is planned, the requirements of that package move to `docs/specs/` with IDs and tests. |
