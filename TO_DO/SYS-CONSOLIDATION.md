# SYS-CONSOLIDATION — Consolidation of SYS-SYNC, SYS-SHARE and SYS-SUMMARY (working note)

| Field | Value |
|---|---|
| Status | Working note (not a spec); delete when the specs move to `docs/specs/` |
| Date | 2026-12-11 |
| Slices | `TO_DO/SYS-SLICES.md` (deliverables) |
| Concerns | `SYS-SYNC` 2.0, `SYS-SERVER` 0.1, `SYS-PROVIDER` 0.1, `SYS-SHARE` 0.5, `SYS-SUMMARY` 1.3 |

## 1. Why

The three drafts overlapped and disagreed on four points: who numbers the events, the shape of the batch request and
its answer, the choice between a home-made server and a managed backend, and the vocabulary of roles. SYS-SYNC (1861
lines) also held eight topics, contrary to the rule « one spec per concern » of `docs/specs/README.md`.

## 2. Decisions (2026-12-11)

| # | Decision | Recorded in |
|---|---|---|
| 1 | **Managed backend, no home-made server**: Supabase, project `volleylive-dev` (Frankfurt, PostgreSQL 17). Idempotency, ordering and ACK are database constraints and one ingestion function. | SYS-SYNC decision 4; SYS-SERVER §6.2; SYS-SHARE-21 |
| 2 | **The server numbers the events** (`serverSequence`); the producer's number is the `clientSequence`. | SYS-SYNC decision 21; SYS-SHARE-20 |
| 3 | **Roles**: anonymous (share link), owner, club member, club admin, mapped to the roles of SYS-SYNC §S15. | SYS-SYNC decision 22; SYS-SERVER §S15 |
| 4 | **Server and providers are separate specs.** DataVolley / Hudl (DVW import, live feeds) is outside the first release. | SYS-SERVER, SYS-PROVIDER |
| 5 | **One delivery plan**, P0 to P5 (the phases of SYS-SHARE and the work packages of SYS-SYNC merged). | SYS-SYNC §S20 |
| 6 | **The club is the unit of ownership.** Every match, event, team and player carries a `clubId`; a lone user works in a personal club (club of one), so there is a single case in the access rules. | SYS-SHARE-23; SYS-SYNC decision 23; SYS-SERVER-15 |
| 7 | **Several clubs per user**, one role per club, one active club. | SYS-SHARE-24 |
| 8 | **Two clubs playing each other keep separate matches**; no link between clubs in the first version. | SYS-SHARE-25 |
| 9 | **Privacy review with a rule for minors before any real data** (`SYS-SHARE-15` retired). | SYS-SHARE-26 |
| 10 | **Backups and a storage quota per club before the first real club**; the free project is for development only. | SYS-SHARE-27; SYS-SERVER-16 |
| 11 | **Three deliverable slices**: A my matches online (individual profile), B clubs and roles, C providers and season. | SYS-SLICES; SYS-SYNC decision 24 |
| 12 | **Own outbox**, no third-party synchronization engine (single writer, append-only events). | SYS-SYNC decision 25 |
| 13 | **Realtime for spectators decided on measures** in slice A1 (Postgres changes or Broadcast). | SYS-SERVER §6.2 |
| 14 | **Members join by an invitation link** (single use, 7 days, role COACH or SCORER). | SYS-SHARE-37 |
| 15 | **A scorer does not see the Coach View.** | SYS-SHARE §6.4 |
| 16 | **One link per club** shows the matches that are live; one link per match stays for the others. | SYS-SHARE-38 |
| 17 | **TypeScript after slice B** (no preference expressed). | SYS-SYNC decision 26 |

## 3. One topic, one owner

| Topic | Owner | Others only point to it |
|---|---|---|
| Event envelope, identifiers, enumerations, corrections | SYS-SYNC §S4 | SHARE, SERVER, SUMMARY |
| Local-first client, outbox, offline mode | SYS-SYNC §S6 | SHARE (`-03`, `-16`) |
| ACK, batch, retry, ordering, gaps, conflicts, one writer | SYS-SYNC §S12 | SHARE-03, -04, -07 |
| Delivery plan | SYS-SYNC §S20 | SHARE |
| Event store, ingestion, API, snapshots, statistics projections | SYS-SERVER | SYNC, SHARE |
| Security, privacy, roles, observability, performance targets | SYS-SERVER §S15 to §S17 | SHARE-15 |
| Hosting, tables, row-level security | SYS-SERVER §6.2 | SHARE-21 |
| Accounts, club account, ownership, share links, retention, states shown to the user | SYS-SHARE | SYNC §S11.2 |
| Summary format, additive fields 1.3.0, own-team rules | SYS-SUMMARY | SYNC §S9, UI-REPORTS-* |
| Season consolidation | UI-REPORTS-SEASON | SYNC §S10 |
| DVW import, live provider feeds, authority and takeover between modes | SYS-PROVIDER | SYNC §S5.0 |

## 4. What moved

| From SYS-SYNC 1.4.4 | To |
|---|---|
| §S7.1 to §S7.4, §S8, §S13, §S14, §S15 to §S17 | SYS-SERVER (same section numbers) |
| §S5.3, §S5.4, §S7.5, §S12.7, provider endpoints, Appendix E | SYS-PROVIDER (same section numbers) |
| §S9 (five additive fields) | SYS-SUMMARY §F4a |
| §S10 | pointer to UI-REPORTS-SEASON |
| §S20 work packages and SYS-SHARE phases | SYS-SYNC §S20 (one plan) |
| `SYS-SYNC-02`, `-13` to `-15`, `-17` to `-22` | `SYS-PROVIDER-01` to `-10` |
| `SYS-SYNC-23`, `-24` | `SYS-SERVER-01`, `-02` |

Requirement ids of SYS-SHARE and SYS-SUMMARY are unchanged (`SYS-SUMMARY-17` added). The moved blocks are word for word.

## 5. Still open

| # | Question | Where |
|---|---|---|
| O-1 | Is the Match Summary generated on the device or on the server? Same document either way. | SYS-SUMMARY §F3, SYS-SERVER §6.2 |
| O-2 | Creation of a club account (SHARE O1); definition of « inactive » data and notice period (SHARE O3). | SYS-SHARE |
| O-3 | Whether the client moves to TypeScript with a build step (decision 19) before or after P3; it changes SYS-ARCH-01. | SYS-SYNC §S23 |
| O-4 | The reference to « the server » in the remaining text of SYS-SYNC (§S6, §S12) means the backend of SYS-SERVER §6.2. | SYS-SYNC |
| O-5 | First backend step: the P1 migration (`supabase/migrations/001_initial_schema.sql`) and its RLS policies, shown for review before anything is applied to `volleylive-dev`. | SYS-SYNC §S20, SYS-SERVER §6.2 |
