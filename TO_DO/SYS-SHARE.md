# SYS-SHARE — Real-time match sharing, accounts and share links

| Field | Value |
|---|---|
| Spec ID | `SYS-SHARE` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 0.4 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | None yet. The application as built keeps every match on the device (SYS-DATA). |
| Related specs | SYS-SYNC (target data architecture, synchronization protocol), SYS-JSON (schema 2.1 document), SYS-DATA, SYS-SEC, UI-HUB (conflict dialog), UI-SPECTATOR, UI-COACH |

## 1. Purpose

A person capturing a match pushes each accepted event to a server in real time; spectators and coaches on their own
devices receive every update as it happens. Matches can be downloaded for offline viewing, and locally captured
matches can be pushed to an account later. Base features work without an account; sharing and history need one.

## 2. Scope

- In scope: one authenticated capturing device (producer) per match; any number of read-only consumers (Spectator
  View, Coach View); anonymous access through share links; accounts, club accounts, ownership, history, retention;
  offline download and later upload.
- Out of scope: changing device during a match (no handover); several producers on the same match; public discovery
  or listing of matches (access by link only); chat, video, biometric data; the canonical server model, statistics
  engine and provider feeds (SYS-SYNC).

## 3. Definitions

- Producer: the capture device that owns the live match and writes its events.
- Consumer: a Spectator View or Coach View that reads a match, live or from a downloaded copy.
- Share link: a read-only link to one match, anonymous by default.
- Club account: an ordinary account used by several people, with its own history.
- Outbox: the events accepted locally and not yet confirmed by the server, persisted on the device.

## 4. Requirements

### 4.1 Live sharing

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SHARE-01` | When online and signed in, each accepted event reaches the server within 3 s of capture on a typical mobile network. | R1 |
| `SYS-SHARE-02` | Spectator and Coach views reflect every update without a manual reload. | R2 |
| `SYS-SHARE-03` | Capture keeps working offline; scoring never waits for the network. Queued events are sent in `sequenceNumber` order on reconnection, without loss or duplicate. | R3, D6 |
| `SYS-SHARE-04` | A consumer that opens or reconnects mid-match gets the full current state (snapshot), then continues with the live channel from its last applied sequence. | R6, D4 |
| `SYS-SHARE-05` | Corrections and undo propagate as appended `CORRECTION` events; stored events are never edited in place. | R7, D5 |
| `SYS-SHARE-06` | Existing event meaning is unchanged; historical archives and imports still load. | R5 |

### 4.2 Access and ownership

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SHARE-07` | One writer per match: writes require the owner's authenticated producer session; a second device trying to write is refused with the Match Hub conflict message; no takeover. | D1, R4 |
| `SYS-SHARE-08` | Consumers are read-only: through a share link (anonymous session) or signed in. A share link can never write, through the interface or the API. | D7, D9 |
| `SYS-SHARE-09` | Features without an account: local capture, viewing a shared match live, downloading a shared match. Features that need an account: pushing a live match, uploading a local match, personal history across devices, creating and revoking share links, club account. | R8, §6.2 |
| `SYS-SHARE-10` | Each match has one owner account; each user sees only their own history; a club account sees its own history; the club account admin adds and removes members. | D10, D14, R11 |
| `SYS-SHARE-11` | A share link expires one month after creation by default; the owner can revoke it at any time. | D13 |

### 4.3 Offline copies, upload and retention

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SHARE-12` | A consumer can download the full schema 2.1 document and view it without network. | R9, D12 |
| `SYS-SHARE-13` | A match captured locally can be uploaded to the owner's account at any time, idempotently by `matchId` and `eventId`. | R10, D6 |
| `SYS-SHARE-14` | Matches are kept permanently unless deleted by the owner or a club admin, or under a written deletion request; the maintainer runs cleanup only under a written policy. | R12, D11 |
| `SYS-SHARE-15` | No minor-specific handling; player names are personal data under the general privacy review (SYS-SEC), done before any data reaches a server. | D15 |

### 4.4 Behaviour shown to the user

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SHARE-16` | The producer shows the number of pending events and the time of the last successful sync, or « local only » when not signed in. | Transparency |
| `SYS-SHARE-17` | A consumer shows one of `LIVE`, `RECONNECTING`, `STALE since HH:MM` or `OFFLINE COPY`. | Transparency |
| `SYS-SHARE-18` | At match end (`COMPLETED`) the live channel closes after the final event; the consumer keeps the final state on screen. | Product |

### 4.5 Architecture decisions

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SHARE-19` | Transport: producer → server by HTTP POST batches (idempotent, authenticated); server → consumers by the platform's realtime channel, one read-only channel per match; SSE if the platform channel misses `-01`. | D2 |
| `SYS-SHARE-20` | The server event table is the source of truth; snapshots and downloads are derived and can be rebuilt. The producer assigns `sequenceNumber`; the server reports the highest contiguous sequence; consumers apply contiguous events only and refetch from their last sequence on a gap. | D3, D4 |
| `SYS-SHARE-21` | Hosting: a managed Postgres backend (Supabase), EU region, with authentication, row-level security and realtime; validated by a spike (phase P1) before commitment. Alternatives considered: Firebase, a self-hosted Python server. | D8 |
| `SYS-SHARE-22` | The capture and the consumers compute the match state with the same derivation module, extracted from the capture engine first (phase P0). | Shared rules |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Server outage during a match | Capture continues locally; sharing resumes when the server is back; nothing is lost. |
| Re-sent batch | Duplicates are dropped by `eventId`; re-sending is always safe. |
| Share link revoked or match deleted | The consumer's live channel closes and shows « no longer available »; a downloaded copy stays on the device as downloaded. |
| Consumer opened mid-match | Correct score and rotation from the snapshot, then the live channel. |
| Unknown `schemaVersion` from a producer | Rejected, or older versions accepted through the existing adapter. |
| Not signed in | The match stays local; sharing actions are not offered. |

## 6. Data

### 6.1 Contract (draft)

Batch upload, `POST /matches/{matchId}/events` (signed-in owner session):

```json
{ "producerId": "string", "events": [{ "...schema 2.1 event...": "" }] }
```

Response: `{ "acceptedUpTo": 142, "rejected": [{ "eventId": "string", "reason": "string" }] }`.

Snapshot and download, `GET /matches/{matchId}/snapshot` (share link or owner session):
`{ "lastSequence": 142, "document": { "...schema 2.1 document...": "" } }`.

Upload of a local match: the same document, sent once to the owner account. Realtime: one message per event with its
`sequenceNumber`.

Events already carry `eventId`, `matchId`, `sequenceNumber`, `status` (`ACTIVE`, `CORRECTED`, `VOIDED`),
`provenance`, and `eventType` includes `CORRECTION` (SYS-JSON).

### 6.2 Feature split

| Feature | Anonymous | Signed in |
|---|---|---|
| Capture locally, no network, no sharing | Yes | Yes |
| View a shared match live | Yes, via share link | Yes |
| Download a shared match for offline viewing | Yes | Yes |
| Push a live match to the server | No | Yes |
| Upload a locally captured match | No | Yes |
| Personal history across devices | No | Yes |
| Create and revoke share links | No | Yes |
| Club account | No | Yes |

### 6.3 Targets (to validate in P1)

| Metric | Target |
|---|---|
| Capture → consumer display, producer online | ≤ 3 s, typical mobile network |
| Reconnection after 2 min offline (about 20 events) | All events, in order, no duplicates, no reload |
| Download of a full match | Under 5 s; a few hundred KB per match (to measure) |

## 7. Interface

```
 [Capture — producer, signed in to push live]
     local store (always) + outbox
             │  HTTPS POST /matches/{id}/events   (batch, idempotent, authenticated)
             ▼
 [Backend]  accounts and anonymous sessions · matches, events, share links · realtime channel per match
             │  realtime (events in sequence order) · GET snapshot / download (schema 2.1)
             ▼
 [Spectator View] [Coach View]  — anonymous via share link, or signed in · live state | offline copy
```

Phases: P0 shared derivation module (capture unchanged, gate green); P1 hosting spike (anonymous sign-in, row-level
security so a link is read-only, realtime, download, latency); P2 accounts, ownership, history, club account; P3
producer outbox and sync, upload of a local match; P4 consumers in Spectator and Coach (snapshot, realtime, download,
offline copy); P5 share links (create, expire, revoke), deletion and retention, reconnection, `sw.js` assets, SYS-ARCH.

## 8. Accessibility and language

The producer and consumer states (`-16`, `-17`) are text, never colour alone, and announced politely. Texts follow
SYS-I18N.

## 9. Acceptance and traceability

To be written as automated tests when implemented (two browsers, network throttling).

| Requirement | Verified by |
|---|---|
| `SYS-SHARE-01`, `-02` | Live path: an event captured on device A appears on device B within 3 s. |
| `SYS-SHARE-03` | Offline producer: 2 min offline, about 20 events; on reconnection all arrive in order, no duplicate. Outage: with the server unreachable, capture works end to end. |
| `SYS-SHARE-04` | Late join: a consumer opened mid-match shows the correct score and rotation. Stream drop: recovery without reload or lost sequence. |
| `SYS-SHARE-05`, `-06` | Correction: a `CORRECTION` event updates the consumer exactly as the local state; older archives still load. |
| `SYS-SHARE-07`, `-08` | Read-only: a share link cannot write, through the interface or the API; a second producer is refused. |
| `SYS-SHARE-09` to `-11` | Club account: uploads appear in the club history, individual histories stay separate; link expiry and revocation. |
| `SYS-SHARE-12` | Download: a consumer downloads a match, turns off the network and views it. |
| `SYS-SHARE-13` | Upload: a local match uploaded to an account appears in that account's history and not in another's. |
| `SYS-SHARE-14`, `-15` | Deletion: the owner deletes a match; its channel closes and its link no longer works. Privacy review recorded. |
| `SYS-SHARE-16` to `-18` | Manual: producer counter, consumer states and match end on two devices. |
| `SYS-SHARE-19` to `-22` | P1 spike findings recorded in this spec; P0 gate green. |

## 10. History

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-11-25 | Initial working draft. |
| 0.2 | 2026-11-25 | Owner decisions: hosting (D8), anonymous consumers with accounts for the rest (D7, D9), per-user history and club account (D10), permanent retention with deletion (D11), no device handover (D1), offline download and upload (D6, D12, R9, R10). |
| 0.3 | 2026-11-25 | Owner decisions: club admin manages membership (D14), share links expire after one month (D13), no minor-specific handling (D15). |
| 0.4 | 2026-11-29 | Rewritten on the spec template as `SYS-SHARE` (was `TO_DO/REALTIME_SHARING_WORKING_SPEC.md`); R1–R12 and D1–D15 become `SYS-SHARE-01` to `-22`. |

### Open questions

- O1 — Club account governance: the admin manages membership (D14); still open: how the club account is created.
- O2 — Data export: proposed, a user can export their own matches as schema 2.1 JSON at any time.
- O3 — Deletion policy: definition of « inactive » or « orphaned » data for cleanup, and the notice period.
- O4 — Link re-issue: can a new link be issued after one expires or is revoked? Assumed yes.

### Risks

Personal data (privacy review before any server); vendor dependency (plain SQL, schema 2.1 export, check pricing and
EU residency in P1); two captures by mistake (`-07`); schema drift between producer versions (§5); storage growth
with permanent retention (estimate in P1); scope creep into a live platform (one producer, read-only consumers).
