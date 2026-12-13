# SYS-SLICES — Deliverable slices of the server work (working note)

| Field | Value |
|---|---|
| Status | Working note (not a spec); delete when the slices are done |
| Date | 2026-12-13 |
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

### A1 Foundation and spike (no screen) — done 2026-12-11

- Done: `001_core.sql` and `002_clubs_and_roles.sql` applied to the throw-away project `volleylive-test`; the pgTAP
  files (`supabase/tests/database/`, 58 assertions with `003`) green through the Docker-free runner
  `supabase/tests/run-remote.mjs`; measures taken with `supabase/spike/latency.html` (results and the realtime choice in
  `SYS-SERVER` §6.2: « Postgres changes » for coaches, polling of `shared_match()` for link viewers). Commit `b855b62`.
- Not needed: the shared derivation module (P0) is no longer a prerequisite. The Coach View already reads
  `{ match, events, chartData }`, which a second device rebuilds from the events of the server (A2), so the extraction of
  `buildRallies`, `currentState` and `setSummary` out of `js/coach-core.js` is dropped from slice A. It stays useful for
  a canonical-event migration and is then planned with it.

### A2 Account and push — built 2026-12-11, exit tested by TEST_SYS 2026-12-13

- Delivered: sign-up and sign-in (individual profile) in a « Compte » card of Settings and a status pill on the home
  (`UI-HOME-19`, `-20`); the capture mode chosen when a match is created, local or synchronized (`UI-WIZARD-09`,
  `SYS-SHARE-31`, `-33`, `-34`); the outbox, ACK, retry with backoff and offline batch (`js/sync-outbox.js`,
  `js/sync-client.js`, `SYS-SYNC` §S6.2, §S12); the bridge from the local journal to the outbox (`js/sync-capture.js`:
  `MATCH_CREATED`, `MATCH_STARTED`, one event per action, `MATCH_UPDATED` for each new version of the match,
  `MATCH_ENDED`; undo is taken back or sent as `EVENT_VOIDED`); the matches of the server in the Match Library
  (`UI-LIBRARY-20`, `js/sync-document.js`, `js/sync-library.js`). Migration `003_match_updated.sql`.
- Rules decided: a local match stays local for ever, it can be imported later from an exported file, never converted
  (`SYS-SHARE-31`); the choice of the mode is final; the synchronization stays off on a device until its public key is
  set (`js/sync-config.js`, `volleyLive.syncConfig.v1`).
- Storage: the outbox of the match in progress is in `localStorage` (`volleyLive.outbox.v1`); IndexedDB and the move of
  the other keys (decision 20) are not part of this slice.
- Built since: the Coach View of a server match follows it without reload (`SYS-SHARE-02`, build 390); the time of the
  last sync in the capture (`SYS-SHARE-16`); a local match file sent to the account once (`SYS-SHARE-13`, build 391).
- Not done yet: download of a match as a file from the list of the server; the rule for the copies kept on
  a shared device after sign-out is decided and built (sign-out removes them, `SYS-SHARE` O5).
- Exit (two devices, on `volleylive-test`): a match captured on device 1 appears on device 2; 2 min offline then
  reconnection, no loss, no duplicate; a second account sees none of it; the gate and the pgTAP tests are green.

### A3 Sharing — A3a, A3b and A3c built 2026-12-12, tested by TEST_SYS 2026-12-13

- A3a, built: create, expire (one month) and revoke the link of a match, from the library (`UI-LIBRARY-21`) and from the
  capture screen (`UI-CAPTURE-25`); the person who records can do it (`SYS-SHARE-39`, migration `004`).
- A3b, built: the Spectator View opened by a link without an account, read every second, with the states `EN DIRECT`,
  `RECONNEXION`, `FIGÉ DEPUIS HH:MM`, `COPIE HORS LIGNE`, `MATCH TERMINÉ` and the invalid-link screen
  (`UI-SPECTATOR-10`, `SYS-SHARE-08`, `-11`, `-17`, `-18`). The link carries the project and the public key; to decide in
  A4: keep that, or put the public key in `js/sync-config.js`.
- A3c, built 2026-12-12: the club link listing the live matches (`SYS-SHARE-38`): creation and revocation in the library
  (`UI-LIBRARY-22`), the list then one match in the Spectator View (`UI-SPECTATOR-11`); the publication filter of the
  public readers (migration `005`: no private note, comment, correction reason or diagnostic, no technical column).
  Migrations `004` and `005` are on `volleylive-test`: TEST_SYS runs the club link and the publication filter there.
- Exit: a viewer without account follows a live match; a revoked or expired link stops; a link never writes and never
  opens another match (tests; the real test: share a match from the phone, open the link on a computer in a private
  window, cut the network to see the states).

### A4 Ready for real users

- Deliver: a paid plan with backups, and a restoration tried once (`SYS-SHARE-27`, `SYS-SERVER-16`); the privacy review
  with the rule for minors, recorded (`SYS-SHARE-26`); a storage quota; deletion of a match and handling of the deletion of
  an account (`owner_id` is restrictive today); basic monitoring; `sw.js` assets; SYS-ARCH updated.
- Exit: the checklist above is ticked; the slice A specs move to `docs/specs/` with their tests.

## 3. Slice B: Clubs and roles

- **B1 Club creation.** The platform administrator grants the right (`grant_club_creation`); a minimal way to do it (a
  documented procedure first, a screen later); the club section of the application and the active-club switch
  (`SYS-SHARE-24`, `-36`). Built: the active-club switch in Settings (`UI-HOME-22`, build 391).
- **B2 Members and roles.** `set_member` and `remove_member`; members join by an invitation link (`SYS-SHARE-37`, `create_invitation`, `accept_invitation`); the coach and scorer screens limited by role (the role of Settings stays a display preference, `-30`); the
  scorer assigned to a match (open).
- **B3 Conversion.** An individual profile becomes a club (`SYS-SHARE-35`).
- Exit: `002_clubs_roles.test.sql` green; each role tried on each action of SYS-SHARE §6.4.
- Decided: a scorer does not see the Coach View; invitation by link; one link per club shows the live matches (built in A3). Open: a match assigned to one named scorer.

## 3b. Slice D: Supporters (D1 and D2 built 2026-12-12, tested by TEST_SYS; real push on a device pending)

- **D1 Supporter accounts, club subscription and followed teams** (`SYS-SHARE-40`, `-41`) — built, migration `006`, tested by TEST_SYS (`test_supporters.py`, `test_notifications.py`). A subscription link per club
  (like the club link), a table of subscriptions and of ticked teams, the switch « followable » per team for the club
  admin, a function that lists the live matches of the ticked teams, a screen « Mes équipes » (list of the followable
  teams of the subscribed clubs, ticks) and a library section « Matchs en direct de mes équipes ». Needs A3c first
  (publication filter) and the decision on minors (`SYS-SHARE-26`, O6).
- **D2 Start-of-match notification** (`SYS-SHARE-42`, O7) — built: migration `007`, Edge Function `notify-match-start`, switch in « Mes équipes », guide `GUIDE_SUPABASE.md` §5.6. Web Push with the application installed on iPhone, a sender on
  the server side triggered by `MATCH_STARTED`, opt-in per device, only for the ticked teams. The hardest part: do it last.

## 4. Slice C: Providers and season

- **C1** DVW import (`SYS-PROVIDER` §S5.3). **C2** live provider feeds (§S5.4), only if a provider contract exists.
  **C3** season consolidation (`UI-REPORTS-SEASON`) on the summaries of the clubs.

## 5. Outside the slices

TypeScript with a build step and the monorepo layout (SYS-SYNC decision 19, §S21) change SYS-ARCH-01 and block nothing
above: they are a separate track, to decide before or after slice B.
