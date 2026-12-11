# SYS-SLICES — Deliverable slices of the server work (working note)

| Field | Value |
|---|---|
| Status | Working note (not a spec); delete when the slices are done |
| Date | 2026-12-11 |
| Concerns | SYS-SYNC §S20 (the delivery plan, which points here), SYS-SHARE, SYS-SERVER, `supabase/` |

## 1. Principle

Each slice is usable on its own, tested, and leaves the application in a releasable state. A slice never depends on a
later one. Local mode (SYS-SHARE-31) keeps working unchanged in every slice.

| Slice | User value | Profile | Migrations |
|---|---|---|---|
| **A** My matches online | Push my own matches, find them on another device, share a live link with spectators | Individual | `001_core.sql` |
| **B** Clubs and roles | A club with coaches and scorers; the club section | Club, individual | `002_clubs_and_roles.sql` |
| **C** Providers and season | DataVolley / Hudl import and season analysis | Club | later |

## 2. Slice A: My matches online

### A1 Foundation and spike (no screen)

- Deliver: the shared derivation module extracted from the capture engine, the capture unchanged, gate green
  (`SYS-SHARE-22`); `001_core.sql` reviewed and applied to a throw-away project; the isolation tests of
  `supabase/tests/database/001_core_isolation.test.sql` green; a measurement note.
- Measures (SYS-SHARE §6.3): capture to viewer ≤ 3 s; reconnection after 2 min offline (about 20 events) with all
  events in order and no duplicate; download of a match under 5 s.
- Decision to record in SYS-SERVER §6.2: realtime for spectators by « Postgres changes » or by private Broadcast
  channels (to be chosen on the measures; Broadcast is expected to hold more viewers).
- Exit: tests green on the throw-away project; measures recorded; the realtime choice written.

### A2 Account and push

- Deliver: sign up and sign in (individual profile), the personal environment, an account section in Settings; the
  capture mode chosen when a match is created, local or synchronized (`SYS-SHARE-31`, `-33`, `-34`); the outbox,
  ACK, retry and offline batch (`SYS-SYNC` §S6.2, §S12); the producer indicator (`SYS-SHARE-16`); my matches list
  across devices; download of a match.
- Storage: the outbox of synchronized matches may live in IndexedDB alone; the move of the other localStorage keys
  (decision 20) is not part of this slice.
- Exit (two devices): a match captured on device 1 appears on device 2; 2 min offline then reconnection, no loss, no
  duplicate; a second account sees none of it; the gate and the pgTAP tests are green.

### A3 Sharing

- Deliver: create, expire (one month) and revoke a share link for a match, and one link per club listing its live
  matches (`SYS-SHARE-38`); the Spectator View opened by a link without an account, live, with the states `LIVE`, `RECONNECTING`, `STALE since HH:MM`, `OFFLINE COPY`
  (`SYS-SHARE-08`, `-11`, `-12`, `-17`, `-18`); the publication filter (no private notes, no correction reasons).
- Exit: a viewer without account follows a live match; a revoked or expired link stops; a link never writes and never
  opens another match (tests).

### A4 Ready for real users

- Deliver: a paid plan with backups, and a restoration tried once (`SYS-SHARE-27`, `SYS-SERVER-16`); the privacy review
  with the rule for minors, recorded (`SYS-SHARE-26`); a storage quota; deletion of a match and handling of the deletion of
  an account (`owner_id` is restrictive today); basic monitoring; `sw.js` assets; SYS-ARCH updated.
- Exit: the checklist above is ticked; the slice A specs move to `docs/specs/` with their tests.

## 3. Slice B: Clubs and roles

- **B1 Club creation.** The platform administrator grants the right (`grant_club_creation`); a minimal way to do it (a
  documented procedure first, a screen later); the club section of the application and the active-club switch
  (`SYS-SHARE-24`, `-36`).
- **B2 Members and roles.** `set_member` and `remove_member`; members join by an invitation link (`SYS-SHARE-37`, `create_invitation`, `accept_invitation`); the coach and scorer screens limited by role (the role of Settings stays a display preference, `-30`); the
  scorer assigned to a match (open).
- **B3 Conversion.** An individual profile becomes a club (`SYS-SHARE-35`).
- Exit: `002_clubs_roles.test.sql` green; each role tried on each action of SYS-SHARE §6.4.
- Decided: a scorer does not see the Coach View; invitation by link; one link per club shows the live matches (built in A3). Open: a match assigned to one named scorer.

## 4. Slice C: Providers and season

- **C1** DVW import (`SYS-PROVIDER` §S5.3). **C2** live provider feeds (§S5.4), only if a provider contract exists.
  **C3** season consolidation (`UI-REPORTS-SEASON`) on the summaries of the clubs.

## 5. Outside the slices

TypeScript with a build step and the monorepo layout (SYS-SYNC decision 19, §S21) change SYS-ARCH-01 and block nothing
above: they are a separate track, to decide before or after slice B.
