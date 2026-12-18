# SYS-SERVER — Volley Horizon server: event store, API, projections, statistics and security (managed Postgres backend)

| Field | Value |
|---|---|
| Spec ID | `SYS-SERVER` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 0.14 |
| Applies to | Target, after Volley Horizon v1.28.0 |
| Last review | 2026-12-18 |
| Source of truth | None yet. Hosting: Supabase project `volleylive-dev` (EU, PostgreSQL 17), see §6.2. |
| Related specs | SYS-SYNC (events, ordering, ACK, offline), SYS-SHARE (accounts, share links, retention), SYS-SUMMARY (summary format), SYS-SEC, SYS-JSON, DOM-STATS, SYS-PROVIDER (later) |

This specification was extracted from SYS-SYNC 1.4.4 (`SYS-CONSOLIDATION`, 2026-12-11) and adapted to the decision of a
managed backend (SYS-SYNC decision 4). Its sections keep the numbers of the working spec, cited §S*n*.

## 1. Purpose

The server side of Volley Horizon: it receives the events of the capture, stores them as the source of truth, assigns the
canonical order, builds the projections and the statistics, publishes live updates to the consumers, and enforces who can
read and write. The rules of the events themselves (envelope, ACK, ordering, corrections, offline) are in SYS-SYNC; the
product rules of accounts and links are in SYS-SHARE.

## 2. Scope

- In scope: ingestion pipeline, Match Event Engine, event store and read models, snapshots, statistics projections,
  HTTP API, security and privacy, observability, performance targets, and the profile on the managed Postgres backend.
- Out of scope: the event contract and the client (SYS-SYNC); accounts, links and retention rules (SYS-SHARE); the summary
  format (SYS-SUMMARY); provider ingestion (SYS-PROVIDER).

## 3. Definitions

Event store, projection, snapshot, `serverSequence`, `matchRevision` and `sourceRevision` are defined in SYS-SYNC §S4
and §S14. « Backend » is the managed Postgres service (database, authentication, row-level security, realtime).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SERVER-01` | Access controls prevent unauthorized read/write. | SYS-SYNC-23 (§S24) |
| `SYS-SERVER-02` | Observability diagnoses blocked synchronization. | SYS-SYNC-24 (§S24) |
| `SYS-SERVER-03` | Event acceptance follows the pipeline of §S7.1: envelope and `schemaVersion`, authentication and match access, idempotency by `eventId`, references and business rules, revision conflict, then assignment of `serverSequence`, and ACK. | §S7.1 |
| `SYS-SERVER-04` | The Match Event Engine is deterministic: the same command on the same state gives the same decision; clock and identifiers are injected. | §S7.2 |
| `SYS-SERVER-05` | The event table is append-only; `eventId` is unique; `(matchId, serverSequence)` is the key; `(matchId, originDedupeKey)` is unique when present. `VOIDED` and `SUPERSEDED` are projected statuses. | §S7.3 |
| `SYS-SERVER-06` | The event, the new match revision, the `serverSequence` and the server outbox entry are written in one transaction; an ACK is sent only after that transaction. | §S14 |
| `SYS-SERVER-07` | Every projection can be rebuilt from `serverSequence = 1`, carries `sourceRevision`, and is replaced atomically after validation. | §S14 |
| `SYS-SERVER-08` | A snapshot is content-hashed, linked to a revision, and generated at set start and end, every 50 events (configurable), after a major correction and on demand. | §S7.4 |
| `SYS-SERVER-09` | Statistics use the formulas of DOM-STATS; a zero denominator gives `null` and is shown « NA », never 0 %. | §S8.2 |
| `SYS-SERVER-10` | Every analytical result carries `sourceRevision`, `calculationVersion`, `generatedAt` and its coverage; incomplete input gives `INSUFFICIENT_DATA` with a reason. | §S8.1, §S8.3 |
| `SYS-SERVER-11` | The API uses UTF-8 JSON, cursor pagination, `ETag` on snapshots, a propagated correlation identifier and RFC Problem Details errors with machine-readable codes. | §S13.2 |
| `SYS-SERVER-12` | TLS is mandatory; authorization is checked per match; limits apply to the size of a payload (10 MB for a document) and to the rate of requests; secrets and tokens never appear in logs or exports. | §S15 |
| `SYS-SERVER-13` | Performance targets of §S17 apply; the stricter of §S17 and `SYS-SHARE-01` (event to consumer within 3 s on a mobile network) governs. | §S17 |
| `SYS-SERVER-15` | Every table that holds club data carries `club_id`, including each event row; the row-level-security policies are written on club membership, never on a single owner. | SYS-SHARE-23 |
| `SYS-SERVER-16` | Backups (a paid plan) and a storage quota per club are in place before the first real user; the free development project is never used for real data. | SYS-SHARE-27 |
| `SYS-SERVER-17` | Deny by default: row-level security is enabled on every table of an exposed schema, and a table without a policy is unreadable and unwritable; views run with the rights of the caller; a private match has a private realtime channel authorized by the same membership test; no data is reachable through a table the API exposes by default without a reviewed policy. | SYS-SHARE-28 |
| `SYS-SERVER-14` | The service-role key and the database password are never in the client code or in the repository; the browser uses the publishable key only. Every exposed table has a reviewed row-level-security policy. | §6.2 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Same `eventId`, same content | The same ACK, `idempotentReplay: true`; nothing is written. |
| Same `eventId`, different content | `409 EVENT_ID_PAYLOAD_MISMATCH`. |
| Event on a match owned by another account | Refused; nothing is written. |
| Gap in `clientSequence` from the producer | The batch is held or refused with the next expected sequence (SYS-SYNC §S12.3). |
| Backend unavailable | The capture keeps working on the device (SYS-SYNC §S6.4); the outbox is sent later. |
| Projection late or failed | The ACK is not affected; the projection is rebuilt from the events. |

## 6. Data

### 6.1 Event store and read models

The logical table of §S7.3 and the read models listed there. The JSON schemas are those of SYS-SYNC §S4 and SYS-JSON.

### 6.2 Profile on the managed Postgres backend (proposed, to validate in the P1 spike)

The backend is Supabase, project `volleylive-dev`, Frankfurt (`eu-central-1`), PostgreSQL 17, Free plan, created on
2026-12-11 with no application table. The backend replaces the gateway, the ingestion service and the realtime gateway
of §S3; the behaviours of SYS-SYNC are kept.

| Need | Implementation |
|---|---|
| Event store (§S7.3) | Table `match_events` as in §S7.3, in the `public` schema, with row-level security (RLS) enabled. No direct `INSERT` by clients. |
| Ingestion, idempotency, ACK, `serverSequence` | One database function (RPC) that takes a batch, locks the match row, checks ownership, drops duplicates by `eventId`, assigns the next `serverSequence` and `matchRevision`, writes the events and returns the ACKs of SYS-SYNC §S12.2. It is the only way to write. |
| Matches, ownership | Table `matches` with `club_id` (not null) and `owner_id`; `matchRevision` kept here. `match_events`, `teams`, `players` and `share_links` also carry `club_id`. |
| Accounts, clubs | Authentication of the backend; table `profiles`; tables `clubs` and `club_members` (many to many, one role `ADMIN`, `COACH` or `SCORER` per club, a `can_create_club` flag on `profiles` that only the platform administrator can set (SYS-SHARE-36; the conversion and club-creation functions check it), SYS-SHARE-10, -24, -29). The role is read by the same indexed function as the membership; the writing function accepts `SCORER`, `COACH` and `ADMIN` only. Table `clubs` has a `kind`: `CLUB` (several members) or `PERSONAL` (one member, the owner, no invitation possible until it is converted: a function switches `kind` to `CLUB` and makes the owner `ADMIN`, SYS-SHARE-35); an individual profile gets its `PERSONAL` club at sign-up and pushes into it (SYS-SHARE-33, -34). Policies test membership with an indexed function, so the cost does not grow with the number of clubs. |
| Share links | Table `share_links` (match, token hash, `created_at`, `expires_at`, `revoked_at`); a link is checked by a function, never by a table read; the default expiry is one month (SYS-SHARE-11). |
| Read access | Owner and club members read their matches; an anonymous session reads one match only through the link function, and can never write (SYS-SHARE-08). |
| Realtime | One read-only channel per match carrying the committed events with their `serverSequence`; a consumer that detects a gap fetches the events after its last sequence. |
| Snapshot and download | A function returns `{ lastSequence, document }` in schema 2.1 (SYS-SHARE-12). |
| Summary | See SYS-SUMMARY, §F3 (open question O-1: device or server). |

The schema is stored in Git as versioned migrations (`supabase/migrations/`: `001_core.sql` for slice A, `002_clubs_and_roles.sql`
for slice B, see `TO_DO/SYS-SLICES.md`), applied to `volleylive-dev` only after review of the schema and of the RLS policies. The
pgTAP isolation tests are in `supabase/tests/database/`.

Migration `003_match_updated.sql` (slice A2) adds the event type `MATCH_UPDATED`. The capture application keeps the match
(line-up, current set, substitutions) in an object that changes during the match; until the canonical events of SYS-SYNC
§S4 replace it, the object travels in the payload `{ match: ... }` of `MATCH_CREATED` (first event) and of each
`MATCH_UPDATED`, and a reader takes the last one. The state of the match on the server comes from `MATCH_STARTED` (LIVE)
and `MATCH_ENDED` (ENDED), sent by the capture bridge. A second device rebuilds the capture document from the events
(`js/sync-document.js`): the last match, the action and line-up events in server order without those cancelled by
`EVENT_VOIDED`, and the chart data of the current set. The migrations are `001_core.sql`, `002_clubs_and_roles.sql`,
`003_match_updated.sql`; the tests count 58 assertions and are run without Docker by `supabase/tests/run-remote.mjs`.

Realtime (decided 2026-12-11 on the slice A1 measures, project `volleylive-test`, Free plan, Frankfurt, from a desktop
browser): the coach views use « Postgres changes » (RLS of the subscriber): capture to viewer median 500 ms, p95 744 ms,
30 events out of 30. Spectators with a share link poll `shared_match()` every second: median 887 ms, p95 1271 ms, 30 out
of 30 (target p95 ≤ 3 s met by both). Round trip of an ingestion batch: median 232 ms, p95 405 ms. After a simulated
2-minute outage, 20 retained events sent in one batch are acknowledged in 697 ms, arrive complete and in order at both
viewers (990 ms and 1130 ms), and re-sending the same batch only replays the acknowledgements (no duplicate). Private
Broadcast channels are not needed at this stage; they are reconsidered only if the number of simultaneous viewers of
one club link makes the polling load a problem. To be re-measured on an iPad over mobile data in slice A4.

## 7. Interface

### S7.1 Gateway and ingestion

The API Gateway terminates TLS, authenticates, authorizes team/match access, applies rate and size limits, sets correlation ID, and routes ingestion/read/realtime traffic.

Ingestion pipeline:

1. validate JSON envelope and `schemaVersion`;
2. authenticate client and authorize match access;
3. check idempotency by `eventId`;
4. validate references and business rules;
5. detect revision conflict;
6. assign `serverSequence` and new match revision;
7. write event and server outbox in one transaction;
8. return ACK;
9. project and publish according to criticality.

#### S7.2 Match Event Engine

The `Match Event Engine` is the central domain entry point. It receives a validated command, loads state at `baseRevision`, enforces match invariants, and produces zero or more canonical events. It is deterministic: the same command on the same state returns the same decision. Clock and ID generation are injected.

Examples: `RecordAction` emits `ACTION_RECORDED` and possibly `RALLY_ENDED`; `StartSet` emits `SET_STARTED` and first `RALLY_STARTED`; `CorrectAction` emits replacement plus `EVENT_CORRECTED`; `UndoLastAction` emits `EVENT_VOIDED`.

A valid client-created `eventId` is preserved. Import/provider IDs follow deterministic source rules. Server-derived events reference their cause through `causationId`.

#### S7.3 Canonical Event Store and read models

Recommended logical table:

```sql
CREATE TABLE match_events (
  match_id            text        NOT NULL,
  server_sequence     bigint      NOT NULL,
  event_id            text        NOT NULL,
  event_type          text        NOT NULL,
  schema_version      text        NOT NULL,
  match_revision      bigint      NOT NULL,
  client_id           text,
  client_sequence     bigint,
  origin_dedupe_key   text,
  correlation_id      text        NOT NULL,
  causation_id        text,
  provenance          text        NOT NULL,
  occurred_at         timestamptz,
  recorded_at         timestamptz,
  received_at         timestamptz NOT NULL,
  payload              jsonb       NOT NULL,
  payload_sha256      text        NOT NULL,
  PRIMARY KEY (match_id, server_sequence),
  UNIQUE (event_id),
  UNIQUE (match_id, origin_dedupe_key)
);
```

Events are append-only. `VOIDED` and `SUPERSEDED` are projected statuses. Recommended read models: current match state, match list summary, set/rally state, lineup history, player/rotation statistics, match summary, season team/player statistics, and provider feed status. Every projection carries `sourceRevision`.

#### S7.4 Match, projection, outbox, and snapshot services

The deterministic match engine manages lifecycle, sets, rallies, score, service/phase, rotation, substitutions/libero, configured winning rules, and impossible-transition validation. Client and server share rules or pass identical conformance tests.

Projection engine consumes `serverSequence` order, applies an event once per projection, stores last offset, rebuilds complete projections or affected sets, and publishes only after projection commit.

The ingestion transaction writes the event and `server_outbox`; a worker publishes to projections and realtime delivery, preventing loss between database and distribution.

Server snapshots are generated at set start/end, every configurable N events (initial recommendation 50), after major corrections, and on demand. Each snapshot is content-hashed and revision-linked.


### S8 Statistics engine

#### S8.1 Inputs and coverage

Use only active events, valid rallies, per-rally lineup snapshots, match-frozen player roles, and phase/rotation at rally start. UI colors/text never enter calculations. If required inputs are incomplete, return `value: null`, `status: INSUFFICIENT_DATA`, and a reason. Missing actions in `SCORE_ONLY` are not zero attempts.

#### S8.2 Minimum formulas

```text
Attack efficiency = (attack points - attack errors) / attack attempts
Serve efficiency = (serve points - serve errors) / serve attempts
Reception rate = receptions not in ERROR / reception attempts
Side-out rate = reception-phase rallies won / reception-phase rallies
Break-point rate = serve-phase rallies won / serve-phase rallies
Player attack share = player attack attempts / team attack attempts
Rally outcome = SIDE_OUT when won from reception; BREAK_POINT when won from serve; otherwise LOST
```

A zero denominator yields `null` and displays « NA », never `0%` (DOM-STATS-06). The formulas already in use are those of DOM-STATS (attack efficiency DOM-STATS-03, skill efficiency DOM-STATS-10, side-out and break point DOM-STATS-15); the server reuses them instead of redefining them. A positive reception rate needs an evaluation richer than `POINT | NEUTRAL | ERROR` (decision 8).

Grouping dimensions: match, set, rally, team, player, role, `P1..P6`, `SERVE/RECEPTION`, action type, evaluation, rally result, and sequence interval.

#### S8.3 Recalculation and versioning

- No-score correction: recalculate rally and set aggregates.
- Score/service/rotation/lineup correction: replay from affected rally to set end.
- Roster/role correction: recalculate match statistics.
- Algorithm-version change: rebuild analytical projections.

Every analytical result contains `sourceRevision`, `calculationVersion`, `generatedAt`, and applicable data-quality/coverage status.


### S13 HTTP API

#### S13.1 Minimum endpoints

```text
POST   /v1/matches
GET    /v1/matches/{matchId}
GET    /v1/matches/{matchId}/snapshot
GET    /v1/matches/{matchId}/events?after={serverSequence}
POST   /v1/matches/{matchId}/events
POST   /v1/matches/{matchId}/events:batch
POST   /v1/matches/{matchId}/commands/correct
POST   /v1/matches/{matchId}/commands/void
GET    /v1/matches/{matchId}/statistics
GET    /v1/matches/{matchId}/summary
POST   /v1/matches/{matchId}/summary:rebuild
GET    /v1/seasons/{seasonId}/statistics
```

#### S13.2 Conventions and errors

Use UTF-8 JSON, ISO 8601 UTC timestamps, cursor pagination, `ETag` for snapshots/read resources, optional `If-Match` for non-Event-Store commands, propagated `X-Correlation-Id`, and RFC Problem Details errors.

```json
{
  "type": "https://volleylive/errors/revision-conflict",
  "title": "Match revision conflict",
  "status": 409,
  "code": "MATCH_REVISION_CONFLICT",
  "detail": "The command was based on revision 351; current revision is 354.",
  "correlationId": "command-uuid",
  "matchId": "match-uuid",
  "currentRevision": 354,
  "recovery": "FETCH_DELTA_AND_REVALIDATE"
}
```

Minimum error families: invalid schema/version/enumeration/reference; unauthorized/forbidden; payload too large/rate limited; event ID payload mismatch; client-sequence conflict; revision conflict; rally/set/match state conflict; score/rotation/lineup conflict; editor lease conflict; snapshot required; unsupported DVW/version/encoding; DVW parse/score/player/section errors; provider authentication/signature/replay/mapping/gap/payload mismatch; provider-owned match; provider feed stale/conflict.

(The provider and import endpoints are in SYS-PROVIDER §S13.1.)

### S14 Persistence and consistency

Event acceptance atomically inserts the event, increments match revision, reserves `serverSequence`, writes server outbox, and records minimum audit data.

Consistency levels:

- **Write/ACK:** strong consistency.
- **Critical live state:** synchronous or within the defined latency target.
- **Live statistics:** short eventual consistency.
- **Summary/season:** eventual consistency with visible `sourceRevision`.

Every projection can rebuild from `serverSequence = 1`. Build into a new projection version and atomically switch after validation.

Backups are encrypted; retention is configurable; restoration is tested periodically; every match supports portable export; audit events are not physically removed before retention expiry.

### S15 Security and privacy

- TLS is mandatory.
- Authorization is enforced at team and match level.
- Read, edit, and administration roles are separated.
- Tokens never appear in exports; secrets never appear in logs.
- Names, notes, and imported fields are escaped (SYS-SEC-01).
- Validate types, lengths, enumerations, and object depth; protect against injection and prototype pollution (SYS-SEC-09).
- Default configurable size limits: 10 MB Volley Horizon JSON (the current import limit, SYS-SEC-09), 25 MB DVW.
- Audit imports, corrections, exports, lease acquisition, remapping, takeover, and resync.
- Minimize personal data in events and use internal IDs in analytical logs.
- Apply rate limiting and anti-abuse controls.

```text
VIEWER_PUBLIC       publication-filtered Spectator View (anonymous share link)
VIEWER_TEAM         team read access (club member, read only)
COACH               Coach View and private annotations
SCORER              authorized manual capture
MATCH_ADMIN         match configuration, correction, deletion, share links
SYSTEM_WORKER       internal processing identity (database functions, jobs)
PLATFORM_ADMIN      grants and withdraws the right to create a club; no access to match content
TENANT_ADMIN        club-wide administration (members, club history)
```

MVP mapping (SYS-SYNC decision 22, table of SYS-SHARE §6.4): an anonymous share link is `VIEWER_PUBLIC` (a spectator has no account); a club `SCORER` is `SCORER`; a club `COACH` is `COACH` + `MATCH_ADMIN` (without deletion); a club `ADMIN` is `TENANT_ADMIN` + `MATCH_ADMIN`. `PROVIDER_INGRESS` belongs to SYS-PROVIDER and is not offered in the MVP.

### S16 Observability

Structured logs minimally include timestamp, level, service, environment, tenant/team/match, correlation ID, event ID, server sequence, client/provider/feed/inbox identifiers when applicable, operation, result, duration, error code, and schema/mapping versions. Never log full tokens, private notes, credentials, or raw personal payloads.

Metrics include accepted/rejected events by type, idempotent replay rate, outbox size/age, local-write and API-ACK latency, event→projection and event→broadcast latency, WebSocket connections, reconnects/gaps, conflicts by code, rebuild duration, import quality/errors, provider message outcomes, provider/conversion/projection/view lag, heartbeat age, reconciliation count/duration, DLQ, score divergence, mapping rates, takeovers, and SLO by provider.

Alerts include ACKed-but-unprojected events, blocked server outbox, projection delay, abnormal conflict rate, 5xx, snapshot checksum failure, summary failure, projected-score divergence, stale live provider feed, unresolved provider gap, nonempty DLQ above threshold, SLO breach, repeated authentication failure, Edge Relay low disk, stuck checkpoint, and unknown mapping profile after provider-version change.

### S17 Performance and availability requirements

Initial targets to validate under load:

| Measure | Target |
|---|---|
| Local visual feedback after tap | p95 < 100 ms |
| Local action transaction | p95 < 50 ms |
| Nominal network API ACK | p95 < 500 ms |
| Event → realtime update | p95 < 1 s |
| Open from local snapshot | p95 < 1 s |
| Rebuild one set on tablet | target < 100 ms |
| Compute one set of statistics | target server < 200 ms |
| Local capture availability | independent of server |
| Event loss after local commit | expected 0 |

Indicative functional sizing per set: 35–65 rallies, 80–250 actions, and 7–14 players per team. Technical limits must be materially higher. Server or provider outage MUST NOT prevent already-open manual capture from committing locally.

## 8. Accessibility and language

The server returns machine-readable error codes; the clients translate them (SYS-I18N). Nothing in this spec is shown to
the user as is.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-SERVER-15`, `-17` | Automated isolation tests run against a test database with three users and two clubs (SYS-SHARE §9, `-23`, `-24`, `-28`): every table, function and channel is tried by a user outside the club and, inside it, by each role for each action of SYS-SHARE §6.4 (a link holder cannot write or read another match, a `SCORER` cannot read the Coach View data or delete); the test fails if a row, a count or a difference of error message leaks. They run in CI on every migration. |
| `SYS-SERVER-01`, `-12`, `-14` | Security tests of SYS-SYNC §S19.3 on the backend: unauthorized match, cross-account access, link that cannot write, expired token; review of every RLS policy. |
| `SYS-SERVER-03` to `-08` | Integration and convergence tests of §S19.2: same `eventId` twice, lost ACK, two workers, rebuild of a projection from sequence 1, snapshot recovery. |
| `SYS-SERVER-09`, `-10` | Statistics equality before and after rebuild; reference match (SYS-JSON fixture). |
| `SYS-SERVER-11` | Contract tests of the API and error codes. |
| `SYS-SERVER-13` | Latency measurement in the P1 spike on two devices (SYS-SHARE §6.3). |
| `SYS-SERVER-02` | Manual review of logs and metrics on the test project. |
| `SYS-SERVER-03` (idempotency), `-05` | TEST_SYS: `tests/test_sys/test_offline_accounts.py::test_2_…` (no duplicate after a resend), `tests/test_sys/test_requirements.py::test_server_05_events_are_append_only` |
| `SYS-SERVER-12` (size) | `tests/test_sys/test_requirements.py::test_server_12_an_event_too_large_is_refused`; the rate limit is not tested |
| `SYS-SERVER-13` | `tests/test_sys/test_requirements.py::test_share_01_a_point_reaches_the_follower_within_3_seconds` |
| `SYS-SERVER-14` | `tests/test_sys/test_secrets.py::test_server_14_no_secret_in_the_repository` (no secret key, service-role key or database password in a tracked file) |
| `SYS-SERVER-15`, `-17` (on the test project) | TEST_SYS: `tests/test_sys/test_devices.py::test_3_…`, `::test_7_…` (base), `test_supporters.py::test_10_8_…`; pgTAP run by `tests/test_sys/test_database.py` (base) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-11 | Extracted from SYS-SYNC 1.4.4 (§S7.1 to §S7.4, §S8, §S13, §S14, §S15 to §S17); `SYS-SYNC-23`, `-24` become `SYS-SERVER-01`, `-02`; profile on the managed backend added (§6.2); roles reduced to the MVP mapping. |
| 0.2 | 2026-12-11 | Slice A1 results (realtime decision, measures) and slice A2: migration `003` (`MATCH_UPDATED`), the match definition in `{ match }` payloads, state of the match by `MATCH_STARTED` and `MATCH_ENDED`, rebuild of the capture document by a second device (§6.2). |
| 0.3 | 2026-12-12 | Slice A3: migration `004` (`create_share_link` and `revoke_share_link` accept `SCORER` for a match link; the club link and its revocation stay `COACH` and `ADMIN`; a `SCORER` lists the match links of the club without the token hash; the events stay unreadable to a `SCORER`). Spectator read through `shared_match` from a device without account. |
| 0.7 | 2026-12-13 | Section 9: TEST_SYS traces `-03`, `-05`, `-12`, `-13`, `-14`, `-15`, `-17` on the test project. |
| 0.6 | 2026-12-12 | Slice D2: migration `007` (tables `push_subscriptions` and `match_notifications`, queue filled by a trigger on `MATCH_STARTED` and by `register_match_team`, functions `save_push_subscription` and `remove_push_subscription` for a supporter, `notification_targets`, `mark_notification_sent` and `drop_push_endpoint` for the service role only); Edge Function `notify-match-start` (secrets `VAPID_*`, `WEBHOOK_SECRET`; the private key never leaves the project). |
| 0.5 | 2026-12-12 | Slice D1: migration `006` (supporters): tables `club_teams`, `club_subscriptions`, `team_follows`, `matches.team_id`, scope `CLUB_SUBSCRIBE` of the share links; functions `register_match_team`, `set_team_followable`, `team_follow_counts` (counts only), `create_subscription_link`, `subscription_club` (open to a visitor), `accept_subscription`, `my_subscriptions`, `follow_team`, `leave_club`, `my_live_matches`, `supporter_match` (publication filter, a match ended less than 30 minutes ago stays readable). A supporter reads no table; the club never sees who follows. |
| 0.4 | 2026-12-12 | Slice A3c: migration `005` (publication filter): `strip_private` and `public_events` (internal), `shared_match`, `shared_club_live` and `shared_club_match` replaced; a public reader receives `server_sequence`, `event_type`, `event_id`, `occurred_at` and a payload without notes, comments, correction reasons or diagnostics; the club list carries the last score; `shared_club_match` also opens a match ended less than 30 minutes ago. |
| 0.8 | 2026-12-17 | Migration `009` (match video): columns `matches.video`, `video_set_at`, `video_set_by`; functions `can_set_match_video` and `video_of` (internal), `match_video_rights` and `set_match_video` (signed-in accounts: club staff or trusted spectator, SYS-SHARE-43); `shared_match`, `shared_club_match` and `supporter_match` replaced to add `video` once the server has one. |
| 0.9 | 2026-12-17 | Migration `010` (privacy): `first_name` and `public_names` (internal) cut a player name to its first word in `public_events` (rosters, `players`, `PLAYER_REGISTERED`), so every public view gets the first name and the number only; `account_deletion_preview` and `delete_my_account` (signed-in accounts, SYS-SHARE-14); author columns (`clubs.created_by`, `matches.owner_id`, `share_links.created_by`, `club_invitations.created_by`, `used_by`) nullable with `on delete set null`. pgTAP 010 (22 checks) green on the test project. |
| 0.10 | 2026-12-17 | Migration `011` (be notified from a share link, SYS-SHARE-44): `share_link_match` (internal: the match of a match link, or of a club link for a live match of that club), `share_notify_target` (anyone with the link: the followable team of the match, with `followed` for the signed-in account, else null) and `notify_from_share` (signed-in account: subscribes to the club and follows the team; `NOT_FOLLOWABLE` otherwise). Auth: sign-in by a link by e-mail (PKCE), the redirect URLs of the app allowed in the dashboard. Applied on the test project 2026-12-17; TEST_SYS green (81 passed). |
| 0.11 | 2026-12-17 | Migration `012` (invitation kit, SYS-SHARE-45, -46): `club_subscriptions.source` (channel of the first subscription), share link scope `CLUB_INVITE` (a supporter's link, one month, 10 working at most per club), `create_invite_link`, `subscription_sources` (COACH / ADMIN: counts per channel), `accept_subscription(token, src)` (the old one-argument call still works), `subscription_club` accepts an invitation, `notify_from_share` records `notify`. |
| 0.12 | 2026-12-18 | Migration `012` applied on the test project with `supabase/apply-remote.mjs` (the Supabase CLI 3.7.0 Windows binary is unsigned and blocked by Windows application control; the tool applies the missing migrations and records them in `supabase_migrations.schema_migrations` like `db push`); pgTAP 012 green (18 checks); TEST_SYS green (81 passed, 8 skipped). |
| 0.13 | 2026-12-18 | Migration `013` (directory and final result, SYS-SHARE-47 to -49): `clubs.listed`, `clubs.city`, `club_teams.is_public` (only a followable team), `set_team_visibility` (`NONE`, `LINK`, `PUBLIC`, ADMIN), `set_team_followable` also clears `is_public`, `club_directory_settings` and `set_club_directory` (ADMIN; `PERSONAL`, `CITY_NEEDED`), for anon: `club_directory`, `club_public_page`, `public_match` (public team of a listed club, live or ended less than 30 minutes ago, through `public_events`) and `public_notify_target`; `follow_public_team` (source `directory`); `team_follows.notify_start` / `notify_end` and `set_follow_notify`; `match_notifications.kind` (`START`, `END`, key `(match_id, kind)`), a trigger on `MATCH_ENDED` queues `END`, `match_score`, `match_result` (sets from the last `ACTION_RECORDED` of each set), `notification_targets` and `mark_notification_sent` take the kind. Edge Function `notify-match-start` sends the `END` text (to redeploy). pgTAP 013 (30 checks), not yet run on the test project. |
| 0.14 | 2026-12-18 | Migration `013` applied on the test project, pgTAP 013 green (30). Migration `014` (admin console C1, SYS-SHARE-50): `admin_me`; `team_follow_counts`, `subscription_sources`, `club_directory_settings` also for the platform administrator; `set_team_visibility`, `set_club_directory`, `set_team_followable` through `can_manage_club` (club ADMIN or platform); platform reads `admin_accounts` (e-mail from `auth.users`), `admin_subscriptions`, `admin_all_matches` (`match_score`, `match_result`), `admin_share_links` (never the token). Applied on the test project, pgTAP 014 green (22). Test data: `tests/test_sys/db.mjs cleanup` deletes the fictional TEST_SYS accounts and the clubs only they are in (events through the `volleylive.deleting_match` switch); run once on 2026-12-18 (1 283 accounts and clubs, 9 matches), then at the end of every TEST_SYS run with `SUPABASE_DB_URL`. |
