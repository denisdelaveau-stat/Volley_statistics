# SYS-PROVIDER — Match data from DataVolley and Hudl VolleyMetrics: DVW import and live provider feeds

| Field | Value |
|---|---|
| Spec ID | `SYS-PROVIDER` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft, outside the first release (MVP) |
| Version | 0.1 |
| Applies to | Target, after Volley Foresight v1.28.0 |
| Last review | 2026-12-11 |
| Source of truth | None yet. |
| Related specs | SYS-SYNC (canonical model, synchronization: the contract every provider converges on), SYS-SERVER (event store, API), SYS-SEC (untrusted input), SYS-JSON (portable document), DOM-STATS |

This specification was extracted without change from SYS-SYNC 1.4.4 (`SYS-CONSOLIDATION`, 2026-12-11). Its sections keep the numbers of the working spec, cited §S*n*, so that existing references stay valid.

## 1. Purpose

Two ways to obtain a match that was not captured with the Volley Foresight tablet: a DVW file exported by DataVolley or
Hudl VolleyMetrics (historical import, §S5.3) and a live feed from such a provider (§S5.4). Both are converted to the canonical events of SYS-SYNC
before any view or statistic reads them. None of this is needed for manual capture, sharing or the Supabase
milestone: it is kept as a separate, later work package.

## 2. Scope

- In scope: DVW import (§S5.3), live provider consumption (§S5.4), the provider part of the server (§S7.5), the
  provider and import endpoints, authority and takeover between manual capture and a provider, external references.
- Out of scope: the canonical model, ordering, ACK and offline outbox (SYS-SYNC); the event store, API conventions and
  security of the server (SYS-SERVER); accounts and sharing (SYS-SHARE).

## 3. Definitions

Provider, DVW, scout code, inbox, checkpoint, DLQ, Edge Relay, authority mode and granularity are defined where they
first appear below (§S5.3, §S5.4). Acquisition modes and the convergence rule are in SYS-SYNC §S5.0.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-PROVIDER-01` | An equipped club can feed the same canonical match from DataVolley/Hudl. | SYS-SYNC-02 (§S24) |
| `SYS-PROVIDER-02` | DVW imports preserve provenance, source symbols, and quality warnings. | SYS-SYNC-13 (§S24) |
| `SYS-PROVIDER-03` | Exact or semantically equivalent DVW reimport is idempotent. | SYS-SYNC-14 (§S24) |
| `SYS-PROVIDER-04` | Offline DVW import converges to one server match. | SYS-SYNC-15 (§S24) |
| `SYS-PROVIDER-05` | Provider live input is persisted, converted, and published without exposing provider schema to views. | SYS-SYNC-17 (§S24) |
| `SYS-PROVIDER-06` | Provider retry, duplicates, out-of-order events, and gaps create no extra point. | SYS-SYNC-18 (§S24) |
| `SYS-PROVIDER-07` | Divergent provider snapshots trigger audited reconciliation. | SYS-SYNC-19 (§S24) |
| `SYS-PROVIDER-08` | Feed freshness is shown according to Coach/Spectator policy. | SYS-SYNC-20 (§S24) |
| `SYS-PROVIDER-09` | Provider outage preserves last canonical state without invented data. | SYS-SYNC-21 (§S24) |
| `SYS-PROVIDER-10` | Authority mode prevents dual structural capture; takeover is explicit. | SYS-SYNC-22 (§S24) |

## 5. States, errors and edge cases

The import lifecycle is in §S5.3.3; feed health, gaps, duplicates, reconciliation and outages are in §S5.4.6 to
§S5.4.9. A provider outage keeps the last canonical state and invents no data (`SYS-PROVIDER-09`).

## 6. Data

The provider envelope, import job, manifest and quality report are specified in §S5.3.3 and §S5.4.5. They are mapped
to the canonical events of SYS-SYNC §S4; provider identity is recorded in `source.provider`, never in `provenance`.

## 7. Interface

#### S5.3 DVW import — DataVolley and Hudl VolleyMetrics interoperability

##### S5.3.1 Positioning and compatibility

DVW is an external interoperability input format for DataVolley-scouted or Hudl VolleyMetrics-provided matches. It MUST NOT become the internal domain model, canonical event log, live API format, client synchronization format, or a direct data source for views/statistics.

```text
Untrusted DVW file
  → sniffing and decoding
  → structural parsing
  → DVW intermediate model
  → validation and reconstruction
  → Volley Foresight normalization
  → canonical entities and events
  → projections/statistics
```

Supported input includes `.dvw` and DVW-detected `.txt`, `FILEFORMAT: 2.0`, `CRLF` and `LF`, UTF-8 with or without BOM, Windows-1252, and explicit ISO-8859-1 fallback with a quality warning. Detection MUST inspect content signatures such as `[3DATAVOLLEYSCOUT]`; extension alone is insufficient. Unknown variants require a new `DvwMappingProfile`, never silent permissive parsing.

Recognized minimum sections are `[3DATAVOLLEYSCOUT]`, `[3MATCH]`, `[3TEAMS]`, `[3SET]` for a started match, applicable `[3PLAYERS-H]`/`[3PLAYERS-V]`, and `[3SCOUT]`. Unknown optional sections do not fail the import; their name, line range, and hash are recorded.

##### S5.3.2 Components

| Component | Responsibility |
|---|---|
| `DvwFileSniffer` | Detect signature, version, size, encoding, and line endings |
| `DvwDecoder` | Convert bytes to Unicode without changing archived source |
| `DvwSectionReader` | Split sections and retain line numbers |
| `DvwParser` | Build the intermediate model without Volley Foresight logic |
| `DvwProfileRegistry` | Select rules by version/generator/provenance |
| `DvwScoutCodeDecoder` | Decode team, player, skill, evaluation, combinations, zones |
| `DvwRallyReconstructor` | Group actions, scores, and points into rallies |
| `DvwLineupReconstructor` | Rebuild rotations, lineups, substitutions, and libero usage |
| `DvwValidator` | Produce errors, warnings, and coverage metrics |
| `DvwToVolleyLiveMapper` | Convert intermediate data to canonical commands/events |
| `DvwImportCoordinator` | Orchestrate preview, commit, resume, cancellation, sync |
| `DvwImportRepository` | Store jobs, manifests, reports, and checkpoints |
| `DvwImportWorker` | Parse and validate off the UI thread or server-side |

The parser MUST NOT depend on the statistics engine or visual components.

##### S5.3.3 Import lifecycle and job

```mermaid
flowchart LR
    F[DataVolley or Hudl DVW] --> S[Sniff + SHA-256]
    S --> D[Unicode decoding]
    D --> P[Section parsing]
    P --> I[DVW intermediate model]
    I --> R[Rally and lineup reconstruction]
    R --> V[Structural and business validation]
    V --> X[Preview + quality report]
    X -->|Commit| M[Volley Foresight mapping]
    M --> T[Import transaction]
    T --> E[Canonical Event Store]
    T --> A[Provenance manifest]
    E --> Q[Projections + statistics]
```

```text
SELECTED → HASHING → DECODING → PARSING → VALIDATING → PREVIEW_READY
PREVIEW_READY → COMMITTING → COMMITTED → PROJECTING → COMPLETED
Any active state → FAILED | CANCELLED
COMMITTED/COMPLETED → DUPLICATE_DETECTED when an equivalent reimport is requested
```

Commit is allowed only after a successful preview. Non-blocking warnings must be presented before confirmation.

```json
{
  "importId": "imp-uuid",
  "kind": "DVW",
  "state": "PREVIEW_READY",
  "source": {
    "fileName": "MIL76.dvw",
    "fileSize": 81720,
    "rawSha256": "sha256:...",
    "semanticSha256": "sha256:...",
    "encoding": "windows-1252",
    "lineEnding": "CRLF",
    "fileFormat": "2.0",
    "generatorProgram": "Data Volley Professional",
    "provider": "DATAVOLLEY",
    "selectedOurSourceSide": "HOME"
  },
  "mappingProfile": {"id": "dvw-2.0-default", "version": "1.0.0"},
  "preview": {"teamCount": 2, "playerCount": 25, "setCount": 4, "rallyCount": 170, "eventCount": 936},
  "quality": {"status": "WARNING", "errors": [], "warnings": [], "unknownSections": [], "unmappedCodes": []}
}
```

`provider` is `DATAVOLLEY`, `HUDL_VOLLEYMETRICS`, `UNKNOWN_DVW`, or a registered future value. Hudl provenance MUST NOT be inferred from file name alone.

##### S5.3.4 Mapping, validation, and idempotency

- Map home/visiting to `teams[].sourceSide` (`HOME` or `VISITING`, the side in the source file); our team is then `side: OUR` (SYS-JSON-07) and `match.ourTeamId`, chosen explicitly when ambiguous. `sourceSide` is not the HOME / AWAY of the Spectator View, where HOME is always our team (UI-SPECTATOR-08).
- Match players by team + shirt number + DVW identifier; do not use shirt number globally.
- Normalize roles to `SET/OH/MB/OPP/LIB/UNKNOWN`.
- Map scout skills `S/R/E/A/B/D/F` to `SERVICE/RECEPTION/SET/ATTACK/BLOCK/DEFENSE/FREEBALL`.
- Preserve raw evaluation symbol and meaning. Derive `POINT/NEUTRAL/ERROR` from rally outcome and score; non-terminal positive/negative nuance remains in `quality`.
- Deterministically reconstruct sets, rallies, score transitions, action order, substitutions, rotations, `lineupVersionId`, and on-court players.
- Block commit on missing required structure, unsupported format, unusable scout data, impossible set boundaries, non-monotonic/impossible score, unresolved final-score mismatch, inconsistent duplicates, or more than six on-court players without an explanatory event.
- Mark fallback encoding, missing timezone, unknown role, inferred lineup/libero, unknown optional section, or uninterpreted coordinates as warnings.
- Preserve `rawSha256`, normalized `semanticSha256`, source section/line/hash, mapping profile, selected analyzed side, and quality report.

Idempotency policy:

| Situation | Result |
|---|---|
| Existing committed `rawSha256` | Return existing import; no write |
| Same `semanticSha256`, different bytes | Report equivalent file; offer existing import |
| Same match identity, different content | Controlled revision conflict workflow |
| Retry after commit timeout | Reuse the same `importId` and `Idempotency-Key` |

Server commit uses `Idempotency-Key: dvw:{semanticSha256}:{mappingProfileVersion}:{ourSideSelection}`. Replacement builds a new isolated import revision and atomically switches the current version after validation; it never mutates the prior Event Store history.

##### S5.3.5 Offline import, security, and acceptance

A capable PWA MUST import DVW offline: read locally; parse in a Web Worker; store job, manifest, canonical model, and quality report in IndexedDB; atomically commit the local match; open local Coach/Report projections; enqueue transport operation `IMPORT_DVW_COMMITTED`; synchronize later with the same identifiers and hashes. `IMPORT_DVW_COMMITTED` is an outbox operation, not a canonical `eventType`.

Treat every DVW file as untrusted. Recommended configurable limits: 25 MB, 500,000 lines, 64 KB per line, 10,000 players, 10 sets. Never execute code or open URLs from a file; neutralize spreadsheet formulas on later CSV export; isolate parsing with timeout and memory limits; never build a server path from the uploaded file name.

Acceptance requires successful supported DataVolley and Hudl imports; no direct `[3SCOUT]` consumption by views/statistics; traceable analyzed-team selection; mapped or reported skills, evaluations, rallies, scores, rotations, lineups, substitutions, and timeouts; preserved source nuance; consistent reconstructed scores; explicit inferred-data markers; accessible quality manifest; idempotent reimport; offline-to-server convergence; safe rejection of malformed/oversized/unsupported files; and identical rebuild results.

#### S5.4 Realtime DataVolley / Hudl VolleyMetrics consumption

##### S5.4.1 Purpose and integration boundary

Volley Foresight must feed Coach View and Spectator View from a live feed provided by DataVolley, Hudl VolleyMetrics, or another compatible provider. The Volley Foresight server retains responsibility for the canonical model, global order, projections, statistics, and view delivery.

```text
Provider live feed
  → provider connector
  → durable raw inbox
  → conversion/normalization
  → Volley Foresight commands
  → Match Event Engine
  → canonical Event Store
  → projections/statistics
  → Coach View / Spectator View
```

The available provider contract must be commercially and technically confirmed. Volley Foresight MUST NOT assume an undocumented Hudl or DataVolley API and MUST NOT use screen scraping. DVW remains external interoperability data; even a match-time rolling DVW is diffed and converted before consumers see it.

##### S5.4.2 Supported transports and authority

| Mode | Description | Priority |
|---|---|---|
| `PUSH_WEBHOOK` | Provider sends signed HTTP events | Preferred when available |
| `STREAM` | WebSocket, SSE, or provider bus with cursor | Preferred for low latency |
| `PULL_INCREMENTAL` | Poll provider API with `cursor`/`since` | Server fallback |
| `DVW_ROLLING_SNAPSHOT` | Full DVW repeatedly rewritten or deposited | DataVolley compatibility |
| `FILE_DROP` | Successive files on SFTP/object storage/watched folder | Near-live batch |
| `EDGE_RELAY` | Venue-local agent with secure server tunnel | Constrained venue network |

A connector advertises stable IDs, ordering, corrections, complete snapshots, frequency, lineups, coordinates, heartbeat, authentication, and available data granularity.

```text
VOLLEYLIVE_CAPTURE        Volley Foresight is authoritative for capture
EXTERNAL_PROVIDER_LIVE    provider is authoritative for score and actions
HYBRID_ANNOTATION         provider is authoritative; Volley Foresight adds non-structural notes/tags
MANUAL_TAKEOVER           explicit switch to Volley Foresight manual capture
```

Under `EXTERNAL_PROVIDER_LIVE`, manual score/action/rotation/substitution input is disabled by default and rejected with `PROVIDER_FEED_OWNS_MATCH`; private notes remain allowed. `MANUAL_TAKEOVER` freezes the last provider checkpoint, quarantines or observes incoming provider data, and resumes capture from the last validated projection. A later provider reconnect never silently merges competing score histories.

##### S5.4.3 Live-ingestion components

| Component | Responsibility |
|---|---|
| `ProviderConnectionManager` | Connection configuration, lifecycle, and capabilities |
| `ProviderConnector` | Common adapter interface |
| `DataVolleyLiveConnector` | Contracted API/stream or rolling-DVW monitoring |
| `HudlVolleyMetricsConnector` | Contracted Hudl API/webhook/stream |
| `ProviderEdgeRelay` | Local acquisition, encrypted buffering, retransmission |
| `ProviderIngressGateway` | Authentication, quotas, envelope admission |
| `ProviderInbox` | Append-only raw payload storage before ACK |
| `ProviderCursorStore` | Cursor, sequence, watermark, checkpoint per feed |
| `ProviderConversionWorker` | Asynchronous conversion to intermediate and canonical models |
| `ProviderMatchLinker` | `externalMatchId ↔ matchId`, team, and player mapping |
| `ProviderSequenceBuffer` | Reordering and gap detection |
| `ProviderReconciler` | Delta/snapshot comparison and correction generation |
| `ProviderDeadLetterQueue` | Permanently non-convertible messages |
| `ProviderFeedMonitor` | Freshness, lag, heartbeat, feed status |
| `ProviderCredentialVault` | Secrets, certificates, credential rotation |

`ProviderConversionWorker` is mandatory. It may scale independently by `provider + feedId + externalMatchId`, but it reuses the same mapping profiles as DVW import.

##### S5.4.4 Connector contract

```ts
interface ProviderConnector {
  provider: 'DATAVOLLEY' | 'HUDL_VOLLEYMETRICS' | string;
  capabilities(): Promise<ProviderCapabilities>;
  connect(config: ProviderConnectionConfig): Promise<void>;
  discoverMatches(query: ProviderMatchQuery): Promise<ProviderMatchRef[]>;
  startFeed(link: ProviderMatchLink, checkpoint?: ProviderCheckpoint): Promise<void>;
  fetchAfter?(cursor: string | null): Promise<ProviderBatch>;
  requestSnapshot?(externalMatchId: string): Promise<ProviderEnvelope>;
  acknowledge?(receipt: ProviderReceipt): Promise<void>;
  stopFeed(): Promise<void>;
}

interface ProviderCapabilities {
  transports: Array<'PUSH_WEBHOOK' | 'STREAM' | 'PULL_INCREMENTAL' |
    'DVW_ROLLING_SNAPSHOT' | 'FILE_DROP' | 'EDGE_RELAY'>;
  stableEventIds: boolean;
  monotonicSequence: boolean;
  corrections: boolean;
  fullSnapshots: boolean;
  granularities: Array<'FULL_SCOUT' | 'RALLY_AND_SCORE' | 'SCORE_ONLY'>;
  roster: boolean;
  lineups: boolean;
  coordinates: boolean;
  heartbeatSeconds: number | null;
  expectedLatencyMs: number | null;
}
```

Provider SDK dependencies remain inside the connector.

##### S5.4.5 Match linking and provider envelope

Before activation, `ProviderMatchLinker` resolves provider/account/competition, `externalMatchId`, home/away teams, analyzed team, roster/player mappings, match rules, timezone, authority, mapping profile, granularity, and Coach/Spectator rights. Ambiguous mapping blocks activation; display names alone are insufficient.

```json
{
  "linkId": "pml-uuid",
  "provider": "HUDL_VOLLEYMETRICS",
  "connectionId": "conn-uuid",
  "feedId": "feed-uuid",
  "externalMatchId": "supplier-match-4711",
  "matchId": "match-uuid",
  "ourSourceSide": "HOME",
  "authorityMode": "EXTERNAL_PROVIDER_LIVE",
  "mappingProfile": "hudl-live-v1@1.0.0",
  "granularity": "FULL_SCOUT",
  "state": "READY",
  "teamMappings": [],
  "playerMappings": []
}
```

Every transport is normalized to `ProviderEnvelope`:

```json
{
  "provider": "DATAVOLLEY",
  "connectionId": "conn-uuid",
  "feedId": "feed-uuid",
  "externalMatchId": "supplier-match-4711",
  "providerEventId": "supplier-event-987",
  "providerSequence": 148,
  "providerRevision": "3",
  "payloadType": "ACTION_DELTA",
  "providerSchemaVersion": "1.0",
  "emittedAt": "2026-11-27T14:12:01.100Z",
  "receivedAt": "2026-11-27T14:12:01.230Z",
  "cursor": "opaque-cursor",
  "contentType": "application/json",
  "payloadSha256": "sha256:...",
  "payload": {},
  "security": {"signatureId": "sig-key-2026-11", "nonce": "nonce-value"}
}
```

Allowed payload types include `MATCH_METADATA`, `ROSTER_SNAPSHOT`, `LINEUP_SNAPSHOT`, `ACTION_DELTA`, `SCORE_DELTA`, `SUBSTITUTION_DELTA`, `TIMEOUT_DELTA`, `CORRECTION_DELTA`, `STATE_SNAPSHOT`, `DVW_SNAPSHOT`, `HEARTBEAT`, and `MATCH_ENDED`.

##### S5.4.6 Inbox, ACK, conversion, and traceability

```mermaid
sequenceDiagram
    participant P as Provider
    participant G as Provider Ingress Gateway
    participant I as Provider Inbox
    participant W as Conversion Worker
    participant E as Match Event Engine
    participant C as Canonical Event Store
    participant R as Realtime Gateway

    P->>G: ProviderEnvelope / DVW snapshot
    G->>G: authenticate + anti-replay + limits
    G->>I: idempotent raw append
    I-->>G: inboxSequence
    G-->>P: 202 Accepted / receipt
    I->>W: message available
    W->>W: order + map + validate
    W->>E: canonical command
    E->>C: canonical events
    C->>R: state + statistics
    R-->>R: Coach View / Spectator View
```

An ACK means **durably stored**, not **successfully converted**. Conversion failures are visible through feed status and the DLQ.

Worker sequence:

1. validate envelope and provider schema;
2. resolve `ProviderMatchLink`;
3. deduplicate;
4. reorder;
5. parse to a provider intermediate model;
6. normalize teams, players, actions, and evaluations;
7. validate score, set, rally, rotation, and lineup;
8. build a Volley Foresight command;
9. execute through `Match Event Engine`;
10. atomically commit canonical events and checkpoint, or protect them with a replayable transactional outbox;
11. publish projections and lag metrics.

The worker MUST NOT write read models directly. Canonical events preserve provider, connection, feed, external match, provider event/sequence/revision/schema, mapping profile, inbox sequence, and payload hash.

##### S5.4.7 Granularity, ordering, and idempotency

- `FULL_SCOUT` supplies metrics covered by received fields.
- `RALLY_AND_SCORE` supplies score and only those side-out/break-point metrics supported by reliable serve/phase data.
- `SCORE_ONLY` supplies score views. The converter MAY create administrative rallies with `terminalActionEventId: null`, `endReason: PROVIDER_SCORE_ONLY`, and `dataQuality.actionDetailComplete: false`; it MUST NOT invent player contacts.
- Missing metrics have `status: INSUFFICIENT_DATA` and display « NA » (DOM-STATS-06), never zero or an undisclosed estimate.
- `HEARTBEAT` and semantically identical snapshots update health/checkpoint only; they create no match event.

Canonical `eventId` is derived deterministically from a stable provider event ID. If none exists, use a documented semantic key based on provider, external match, payload type, set/rally/action position, normalized raw code, revision, and mapping profile; mark the fallback in `dataQuality`.

`providerSequence` is preferred within a feed; `serverSequence` remains canonical. Out-of-order messages wait in `ProviderSequenceBuffer`. A sequence gap starts a configurable short wait, then delta/snapshot recovery. Dependent messages MUST NOT update published score across an unresolved gap. Feed health transitions from `DELAYED` to `STALE` after timeout.

Delivery is at least once; canonical effect is exactly once. Uniqueness uses provider identity plus `providerEventId` or semantic key, and inbox identity plus payload hash.

- Same key and same hash: replay ACK, do not reconvert.
- Same key and different hash: `PROVIDER_EVENT_PAYLOAD_MISMATCH`.
- Same snapshot hash: heartbeat update only.
- Worker retry resumes from inbox and checkpoint.
- Duplicate realtime publication is deduplicated by `serverSequence` at consumers.

##### S5.4.8 Rolling DVW, reconciliation, and recovery

For a match-time DVW file, the connector/relay waits for file stability (recommended 300 ms) or an atomic rename; copies bytes into immutable storage; computes raw and semantic hashes; parses the full snapshot; compares it to the previous accepted intermediate model; emits only new actions/corrections; preserves snapshot number/hash; and requests full reconciliation when historical prefix changes. A raw line diff is insufficient.

- Logical append: convert new suffix.
- Metadata change: update through permitted events.
- Historical action correction: emit `EVENT_CORRECTED`/`EVENT_VOIDED`.
- Temporary truncation: keep history and wait/resync.
- Different match at same path: create/link a new feed.

A provider snapshot is compared with the provider-linked canonical history. A correction plan records additions, replacements, voids, first affected rally, score/rotation/lineup impact, replay extent, before/after hashes, and provider revision. Corrections never physically modify old events.

On reconnect: load checkpoint; resume by cursor when possible; otherwise request full snapshot; append to inbox; fill sequence gaps; reconcile; advance checkpoint atomically; return to `LIVE` only after convergence.

##### S5.4.9 Feed health, Edge Relay, and security

Feed states: `CONNECTING`, `LIVE`, `DELAYED`, `STALE`, `DISCONNECTED`, `RECONCILING`, `CONFLICT`, `FAILED`, `STOPPED`. Health exposes last receive/conversion/projection, provider→inbox lag, inbox→canonical lag, published-data age, gaps, buffer size, and DLQ size.

Coach View shows source and freshness. Spectator View may show a discreet delayed-data indicator. `STALE`/`DISCONNECTED` preserves the last state and never invents points. `RECONCILING` publishes one atomic revision. `CONFLICT`/`FAILED` stops score deltas and alerts operations.

Optional `ProviderEdgeRelay` monitors an authorized local feed/DVW; creates immutable snapshots; buffers on encrypted disk; keeps a monotonic local sequence; transmits via TLS/mTLS; resumes without duplication; reports heartbeat/version/free disk; supports signed updates; and contains no statistics/view logic.

Security requirements: OAuth2 client credentials, mTLS, or HMAC as contracted; vault-managed secrets; validation before parsing; nonce/timestamp/idempotency anti-replay; quotas per connection/feed; payload size/depth limits; encrypted restricted raw archive; tenant/provider separation; audited remapping/takeover/resync; no redistribution beyond contractual rights; role-protected Coach View and publication-filtered Spectator View.

##### S5.4.10 SLOs, APIs, and acceptance

Initial server-side objectives measured from `receivedAt`:

| Measure | Target |
|---|---|
| Admission + inbox persistence | p95 < 200 ms |
| Inbox → canonical event | p95 < 500 ms |
| Canonical → realtime views | p95 < 500 ms |
| Provider receipt → Coach View | p95 < 1 s target |
| Provider receipt → Spectator View | p95 < 2 s |
| Missing heartbeat detection | ≤ 2 × declared interval + 5 s |
| Recovery after coherent snapshot | < 10 s for a standard match |

Do not substitute `receivedAt` for an unreliable/missing provider `emittedAt` under the same metric name; set provider lag to `null`.

Administrative/ingestion endpoints include provider connections, capabilities, match discovery/linking, feed start/stop/status, authenticated provider envelopes, snapshots, DLQ, retry, reconciliation, and explicit takeover. Ingestion is provider/relay-only; configuration and takeover require administrator or match-owner role.

Acceptance requires: a provider connector without canonical-model change; at least one contracted live transport per target provider; inbox persistence before ACK; conversion only through commands/canonical events; tested ordering, gaps, duplicates, and corrections; audited reconciliation; common canonical revision delivered to both views; visible freshness; reliable cursor/snapshot recovery; end-to-end traceability; protected credentials/raw data; authority preventing dual structural capture; explicit audited takeover; and passing contract, resilience, security, load, and regression tests.


### S7.5 Provider server subsystem (moved from SYS-SYNC)

Provider admission, raw storage, conversion, and canonical commit are separated. Minimal logical storage includes provider connection, match link, inbox, cursor/checkpoint, sequence buffer, DLQ, raw-object reference, and feed-status tables.

- Admission persists inbox before ACK.
- Conversion logically locks a `feedId + externalMatchId` partition.
- Canonical commit and checkpoint advance are atomic or connected through a replayable transactional outbox.
- Workers never update projections directly.
- Failed payloads remain traceable in inbox/DLQ.
- Raw and canonical storage have distinct access policies.
- Horizontal scaling is per feed partition; order is required within a match, not across independent matches.


### S12.7 Provider → server → views (moved from SYS-SYNC)

Provider synchronization is distinct from client outbox synchronization. Provider/Edge Relay writes to `ProviderInbox`; conversion commits through the Match Event Engine; views then use standard Volley Foresight snapshot + delta. Provider checkpoint and view checkpoint are independent and linked in traces to measure lag and explain displayed data.


### S13.1 Provider and import endpoints (moved from SYS-SYNC)

```text
POST   /v1/matches/{matchId}/commands/takeover   (provider authority change only; no device takeover in the MVP, decision 1)
POST   /v1/imports/dvw/preview
POST   /v1/imports/dvw/{importId}/commit
GET    /v1/imports/dvw/{importId}
GET    /v1/imports/dvw/{importId}/quality
POST   /v1/imports/dvw/{importId}/cancel
POST   /v1/provider-connections
GET    /v1/provider-connections/{connectionId}/capabilities
GET    /v1/provider-connections/{connectionId}/matches
POST   /v1/provider-match-links
POST   /v1/provider-match-links/{linkId}/start
POST   /v1/provider-match-links/{linkId}/stop
GET    /v1/provider-match-links/{linkId}/status
POST   /v1/provider-ingress/{connectionId}/envelopes
POST   /v1/provider-ingress/{connectionId}/snapshots
GET    /v1/provider-feeds/{feedId}/checkpoint
GET    /v1/provider-feeds/{feedId}/dlq
POST   /v1/provider-feeds/{feedId}/reconcile
POST   /v1/provider-feeds/{feedId}/retry
```

### Roles and keys

`PROVIDER_INGRESS` is a role that may only ingest provider envelopes. Configuration and takeover require `MATCH_ADMIN`
(or an administrator). Provider credentials live in a secret store, never in client code or in the repository.

## 8. Accessibility and language

The quality manifest of an import and the freshness of a feed are shown in text, never colour alone; texts follow
SYS-I18N.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-PROVIDER-01` to `-10` | Provider and DVW golden fixtures, contract and resilience tests listed in SYS-SYNC §S19, run in the work package « Live-provider ingestion » (SYS-SYNC §S20, after the MVP). |

## 10. History

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-11 | Extracted from SYS-SYNC 1.4.4 (§S5.3, §S5.4, §S7.5, §S12.7, provider endpoints, Appendix E) without change of content; requirements `SYS-SYNC-02`, `-13` to `-15`, `-17` to `-22` become `SYS-PROVIDER-01` to `-10`. |

### Appendix E — External DVW references

These references describe the interoperability ecosystem; they do not replace this document's normative contracts.

- Hudl Support, **DataVolley Material & Information** — VolleyMetrics code compatibility with DataVolley and DVW availability for analyzed matches according to subscription rights: <https://hudl.my.site.com/support/s/article/data-volley-material-and-information-volleymetrics?language=en_US>
- Hudl Support, **Download a DataVolley File** — downloading a DVW from a VolleyMetrics match: <https://hudl.my.site.com/support/s/article/download-a-datavolley-file-volleymetrics?topic=DataVolley_DVW_Files>
- OpenVolley `datavolley`, public `example_data.dvw` — sections, `FILEFORMAT: 2.0`, teams, sets, rosters, and scout codes: <https://github.com/openvolley/datavolley/blob/master/inst/extdata/example_data.dvw>
- OpenVolley `datavolley` — open-source reader/analysis implementation: <https://github.com/openvolley/datavolley>

Volley Foresight MUST validate against legally obtained files and MUST NOT assume all generator variants use identical columns or evaluation conventions.
