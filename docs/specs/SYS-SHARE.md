# SYS-SHARE — Real-time match sharing, accounts and share links

| Field | Value |
|---|---|
| Spec ID | `SYS-SHARE` |
| Status | Current |
| Version | 1.17 |
| Applies to | VollEYes v1.29.0 |
| Last review | 2027-01-02 |
| Source of truth | `supabase/migrations/` (001 to 026: tables, functions, row-level security), `supabase/functions/` (notifications), `js/sync-*.js` (account, outbox, capture bridge, library, share links, Spectator View by link) |
| Related specs | SYS-SERVER (the server as built), SYS-SUMMARY, SYS-JSON (schema 2.1 document), SYS-DATA, SYS-SEC, UI-HUB (conflict dialog), UI-SPECTATOR, UI-COACH |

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
- Club: the organization that owns matches, teams and players. A user without a club works in a personal club, a club of one. A user can belong to several clubs, with one role per club, and works in one active club at a time.
- Club account: a club used by several people, with its own history.
- Profile types that can push to the server: a **club profile** (a coach, or a scorer of the club) pushes into the club section, where the matches are visible to the members who have the right to see them (§6.4); an **individual profile** pushes into its own personal environment, visible to its owner only (and, read only, to the holders of a share link). The personal environment is the personal club of one.
- Capture mode, chosen per match when it is created: **local** (the match stays on the device, never sent to the server, `-31`) or **synchronized** (the match belongs to a club, its events go to the server through the outbox, `-01`, `-03`). A synchronized match still works offline and is sent on reconnection. A local match becomes synchronized only by an explicit upload (`-13`); a synchronized match is never turned back into a local one.
- Outbox: the events accepted locally and not yet confirmed by the server, persisted on the device.
- Roles: in a club, a member is `ADMIN`, `COACH` or `SCORER` (the person who records the match). A spectator has no account and no role: a share link gives anonymous read access to one match. Their mapping to the roles of SYS-SYNC §S15 is decision 22 there.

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
| `SYS-SHARE-07` | One writer per match: writes require the authenticated producer session of a member of the club who may capture (`SCORER`, `COACH` or `ADMIN`, §6.4); a second device trying to write is refused with the Match Hub conflict message; no takeover. | D1, R4 |
| `SYS-SHARE-08` | Consumers are read-only: through a share link (anonymous session) or signed in. A share link can never write, through the interface or the API. | D7, D9 | The public readers apply the publication filter (migration `005`): no private note, comment, correction reason or diagnostic, at any depth, and no technical column.
| `SYS-SHARE-09` | Features without an account: local capture (a special case kept for now, decided 2026-12-11: the match stays on the device and is not shared), viewing a shared match live, downloading a shared match. Features that need an account: pushing a live match, uploading a local match, personal history across devices, creating and revoking share links, club account. | R8, §6.2 |
| `SYS-SHARE-10` | Each match belongs to one club (a personal club for a user without one) and has one owner account; each user sees the history of the clubs they belong to; the club admin adds and removes members. | D10, D14, R11, 2026-12-11 |
| `SYS-SHARE-23` | Every match, event, team and player belongs to one club; a club never reads the data of another club, whatever the role of the user in a third club. | Multi-club decision |
| `SYS-SHARE-24` | A user can belong to several clubs, with one role per club (`ADMIN`, `COACH` or `SCORER`, §6.4); every screen works in the active club, which the user can change. | Multi-club decision |
| `SYS-SHARE-25` | Two clubs playing each other keep two separate matches: an opponent is a name and a roster inside the match, never a link to another club's data. A link between clubs, by invitation, is a later extension. | Multi-club decision |
| `SYS-SHARE-11` | A match link expires one month after creation by default; the owner can revoke it at any time. A club link (`-38`) has no expiry by default and can be revoked and re-issued. | D13 |

### 4.3 Offline copies, upload and retention

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SHARE-12` | A consumer can download the full schema 2.1 document and view it without network. | R9, D12 |
| `SYS-SHARE-13` | The file of a match captured locally (`-32`) can be imported into the owner's account by a signed-in user, as a new synchronized match, idempotently by `matchId` and `eventId`. The local match itself is not converted (`-31`). Built: « Envoyer vers mon compte » in the library (`UI-LIBRARY-26`); the id of the server match comes from the account and the local id, the id of each event from the file, the sender is `import-<server id>`, so a second send adds nothing. | R10, D6 |
| `SYS-SHARE-14` | Matches are kept permanently unless deleted by the owner or a club admin, or under a written deletion request; the maintainer runs cleanup only under a written policy. A club admin deletes a match from the server in the match details of the Match Library (« SUPPRIMER DU SERVEUR », UI-LIBRARY-27); the copy on the device stays. An account deletes itself (« SUPPRIMER MON COMPTE », built 2026-12-17, migration 010): its account, its personal environment and its matches, its subscriptions and follows are erased; the matches it recorded for a club stay with the club and pass to another admin; the last admin of a club that has other members is refused (`LAST_ADMIN`) until another admin is named; a club where it is alone is erased with it. No retention limit (decision 2026-12-17). | R12, D11; product owner, 2026-12-17 |
| `SYS-SHARE-15` | Retired in 0.6 (replaced by `-26`). | D15 |
| `SYS-SHARE-26` | Player names and data are personal data, and a club may hold data of minors: a privacy review (SYS-SEC), with a rule for minors, is done and recorded before any real data reaches a server. Rule for minors (decision 2026-12-17): an account needs « J’ai 15 ans ou plus » ticked at sign-up, wherever it is created (Settings, the subscription dialog of a supporter, the « ÊTRE PRÉVENU » sheet of the Spectator View); every public view (match link, club link, supporter) shows a player by first name and number only, the family name never leaves the club (migration 010, `public_names`). The review is `Backlog/PRIVACY-REVIEW.md`; the user-facing text is `privacy.html` (FR/EN), linked from the home, the sign-up and the account. No photo of a player or a team is kept (2026-12-26, version 7 of the page; migration 041): only the logo of the club, private to the club for the MVP card (SYS-SERVER-21). Version 8 (2027-01-01) adds the language chosen in the app, kept with the account to write the e-mails in that language (SYS-I18N-22). | Multi-club decision; product owner, 2026-12-17 |
| `SYS-SHARE-28` | Protection of user data: a user reads or changes only the content that belongs to a club they are a member of, or the single match of a share link they hold (read only). Everything else is refused by default, whatever the screen, the API or the realtime channel used, and a refusal never reveals whether the content exists. | Data protection decision |
| `SYS-SHARE-29` | Every club role (`ADMIN`, `COACH`, `SCORER`) needs an account and a signed-in session; a spectator needs none. The role of a member in a club decides what they can do in that club, as in the table of §6.4; the server checks it on every request. | Club roles decision |
| `SYS-SHARE-30` | The role chosen in the Settings of the application (home screen cards) is a display preference only: it never grants a right. The rights come from the role of the account in the club. | Club roles decision |
| `SYS-SHARE-31` | Local mode: a match captured in local mode stays on the device. It has no outbox, nothing is sent to the server, and no live sharing (share link) is offered for it. It is never converted: the mode is chosen when the match is created and is final. Its exported file can be imported to the server later (`-13`, `-32`). | Local mode decision |
| `SYS-SHARE-32` | A local match can be exported as a schema 2.1 file (SYS-JSON) and sent by any means, for example by email, and imported on another device. The imported match is a local match of that device (`-31`): importing never sends it to the server, and the file is validated as any import (SYS-SEC). | Local mode decision |
| `SYS-SHARE-33` | Two profile types can push to the server: a club profile, whose matches go to the club section and are visible to the club members according to their rights (§6.4); and an individual profile, whose matches go to the personal environment of the account. | Profile types decision |
| `SYS-SHARE-34` | The personal environment is private to its owner: no other account can read it, it has no members until it is converted (`-35`), and its matches are shared only by share link (`-08`) or by file (`-32`). | Profile types decision |
| `SYS-SHARE-35` | A person can hold both an individual profile and club profiles with the same account. An individual profile can become a club: the owner converts the personal environment into a club, keeps all its matches, becomes its `ADMIN` and can then invite members; the conversion is explicit and is never turned back. | Profile types decision |
| `SYS-SHARE-36` | Only an account to which the platform administrator has granted the right can create a club or convert its personal environment into one (`-35`); every other account can join a club only by invitation. The platform administrator is not a club role: they grant and withdraw that right, and have no access to the matches of a club or of a personal environment through the application; any other access is audited. | Club creation decision |
| `SYS-SHARE-37` | A person joins a club by an invitation made by the club `ADMIN`: single use, valid 7 days by default, and accepted by a signed-in account; the link can be revoked before use. Since 2026-12-26 (migration 042, UI-ADMIN-58) the invitation names the person (first name, name), her e-mail address and her role (`COACH`, `SCORER` or `ADMIN`): it is sent by e-mail and accepted only by an account with that address; an invitation as `ADMIN` promotes an existing member, any other keeps his role. Since migration 049 an invitation without an address is neither made nor accepted, the address of the account must be confirmed, and an administrator cannot add an account to the staff without an invitation (SYS-SERVER-35). | Invitation decision (proposed values) |
| `SYS-SHARE-38` | One link per club: its holder, with no account, sees the matches of the club that are live now, and opens them as in `-08`; a match that has ended leaves the list. The club `COACH` or `ADMIN` creates and revokes it. | Club link decision | Built (slice A3c): `UI-LIBRARY-22` creates and revokes it, `UI-SPECTATOR-11` shows the list then one match; a match that has ended less than 30 minutes ago can still be opened by a viewer who is watching it (final score), though it no longer appears in the list.
| `SYS-SHARE-39` | The person who records a match (`SCORER`, `COACH` or `ADMIN` of the club) can create and revoke the share links of that match, from the library and from the capture screen (`UI-LIBRARY-21`, `UI-CAPTURE-25`). A link is valid one month, its token is shown once and only its hash is stored, and it carries the project and the public key so that a device without configuration can read the match. The club link (`-38`) stays reserved to `COACH` and `ADMIN`. The `SCORER` still does not read the events of the match. Built (slice A3a, migration `004`). | Product owner, 2026-12-12 |
| `SYS-SHARE-40` | **Supporter account and club subscription** (built, slice D1, 2026-12-12; verified on the test server by TEST_SYS, 2026-12-13). A person can create an account with no club role. It has no right on any club and reads like a link holder (`-08`). It subscribes to a club through a **subscription link** that the club distributes (made and revoked by the club `COACH` or `ADMIN`, like the club link `-38`; there is no open search of clubs). Once subscribed, the supporter sees the list of the followable teams of that club (`-41`) and ticks those to follow; a library section « Matchs en direct de mes équipes » lists the live matches of the ticked teams and opens them in the Spectator View (`UI-SPECTATOR-10` states). The supporter can untick a team or leave the club at any time. A spectator can still follow a single match with a link and no account (`-09`). | Product owner, 2026-12-12 |
| `SYS-SHARE-41` | **Followable teams** (built, slice D1, 2026-12-12; verified on the test server by TEST_SYS, 2026-12-13). Teams are created from the team name of each synchronized match (a typo makes a second team; accepted for D1). The club `ADMIN` decides, per team, whether it appears in the list offered to subscribers, and which of its matches are public; the default is not followable. A supporter never sees a team that is not followable, nor a club they are not subscribed to. What a supporter sees goes through the publication filter (no private notes, no correction reasons, A3c) and respects the rule for minors (`-26`). The choice of teams is a private list of the supporter: the club sees at most a count per team, never who follows. | Product owner, 2026-12-12 |
| `SYS-SHARE-42` | **Start-of-match notification** (built, slice D2, 2026-12-12; the queue and its recipients verified by TEST_SYS when the database is reachable; the delivery by the push service checked by hand). Decided: the sender is an Edge Function woken by a database webhook on a queue table filled once per match (when `MATCH_STARTED` has been received less than 15 minutes ago and the match has a team); the switch « Me notifier » is in « Mes équipes », per device. A supporter who ticked a team (`-40`) and has allowed notifications receives one notification when a match of that team starts (`MATCH_STARTED`), once per match, with the team names only. Opt-in per device, and a supporter can turn it off per team (unticking the team also stops it). Delivery is best effort: on iPhone it needs the application installed on the home screen (iOS 16.4 or later) and a permission asked after a tap; no notification is a promise. The private key of the sender stays on the server side and never in the repository. Hardened (audit of 2026-12-19, lot A point 3): `notify-match-start` compares the webhook secret in constant time and claims the notification before sending (`claim_notification`, migration 018): a webhook delivered twice, or two calls at once, send once; a failure while sending is not retried. | Product owner, 2026-12-12 |
| `SYS-SHARE-43` | **Trusted spectator and the match video** (built 2026-12-17, migration 009, UI-SPECTATOR-VIDEO-18 to -23; pgTAP 009 green on the test server). A supporter who is signed in, subscribed to the club (`-40`) and follows the team of the match (`-41`) is a trusted spectator: besides the club staff, they may set, change or remove the Twitch channel of that match, and nothing else. The channel is kept on the server; the last change wins; the server keeps who and when, shown only to those who may change it, never to a link holder. A link holder (`-08`, `-09`) still only reads. To be restricted later if abused (product owner: « on verra plus tard si on restreint »). | Product owner, 2026-12-17 |
| `SYS-SHARE-44` | **Be notified from a share link** (spectator onboarding S1 + S2, built 2026-12-17, migration 011, UI-SPECTATOR-17). A spectator who opened a match link, or a live match of a club link, may ask to be told when the team of that match plays (« 🔔 ÊTRE PRÉVENU »), only if the club made the team followable (`-41`). Signed in, the account is then subscribed to the club (`-40`) and follows the team, as with a subscription link; the club still sees a count, never who. A visitor without an account signs in from the Spectator View: by a link sent by e-mail (no password; a new address creates the account, with the « 15 ans ou plus » box, `-26`) or with a password. The request waits on the device and is applied by itself once signed in, also when the e-mail link brings the visitor back (same browser only). The link by e-mail is also offered in Settings (UI-HOME-26). Watching never needs an account. | External spec FS-SPEC-ONBOARD-001 v0.2 (§6.2, §6.3, §6.6.3), product owner 2026-12-17 |
| `SYS-SHARE-45` | **Invitation kit and channels** (spectator onboarding S3, built 2026-12-17, migration 012, UI-LIBRARY-28). When the club makes a subscription link (`-40`), it can make from it, while the link is still shown: a QR code (PNG), a poster A4 or A3 (printed by the browser, or saved as a PDF) and a square Instagram picture with its caption. Each support adds its channel to the link (`&src=qr`, `poster`, `insta`); the plain link counts as « link ». The account keeps the channel of its FIRST subscription to the club (`qr`, `poster`, `insta`, `invite`, `notify` for « 🔔 ÊTRE PRÉVENU » `-44`, `link`; an unknown channel counts as `link`; subscriptions made before 012 count as `link`). The club `COACH` or `ADMIN` sees the number of subscribers per channel, never who. | External spec FS-SPEC-ONBOARD-001 v0.2 (§5, FR-KIT, FR-DSH-02), product owner 2026-12-17 (mock-up B) |
| `SYS-SHARE-46` | **A supporter invites someone** (spectator onboarding S3, built 2026-12-17, migration 012). A subscribed supporter (or a member of the club) makes an invitation link to the club from « Mes équipes » (« 👋 INVITER UN PROCHE »): a subscription link of its own, valid one month, shown once (link and QR code); at most 10 working invitations per account and club (`TOO_MANY`). It opens the same landing page as a subscription link; whoever subscribes with it counts as `invite`, whatever the address says. The club sees only that a subscriber came from an invitation, never from whom; the club can revoke it like its own links. | Product owner, 2026-12-17 (« oui » to a supporter inviting) |
| `SYS-SHARE-47` | **Public teams and the « CLUBS » directory** (spectator onboarding S4, built 2026-12-18, migration 013, UI-SPECTATOR-18, UI-LIBRARY-29). Each team of a club has one of three levels, set by the club `ADMIN`: « NON SUIVABLE » (no follow, no directory), « PAR LIEN » (followable with a subscription link, as `-41`) or « PUBLIQUE » (also in the directory; only a followable team can be public, making a team non-followable makes it private again). The club `ADMIN` lists the club in the directory (off by default) and gives its city, which is required; a personal club is never listed. Anyone, without an account, opens the directory « CLUBS »: the live matches of the public teams of the listed clubs first, with their score, then the clubs from A to Z with their city, a search by name or city (accents ignored), and a club page with its public teams, each with « REGARDER » when it plays and « 🔔 SUIVRE ». A public match is read as through a match link (`-08`, publication filter) while it is live and for 30 minutes after its end, then no more. Other teams of the club are seen only with a link of the club. No « members only » level, no « near me ». | External spec FS-SPEC-ONBOARD-001 v0.2 (§6.6, §7.2), product owner 2026-12-18 (« Publique + par lien », « l'admin l'activez », mock-ups 2B and 4A) |
| `SYS-SHARE-48` | **Follow a public team from the directory** (spectator onboarding S4, built 2026-12-18, migration 013). « 🔔 SUIVRE » on a public team, or « 🔔 ÊTRE PRÉVENU » (`-44`) on a match opened from the directory, follows the team and subscribes the account to its club, with the channel `directory` (`-45`); the club sees a count per channel, never who. Signed in, it is one tap; without an account, the sign-in sheet of `-44` opens and the request waits on the device, applied once signed in (also back from the e-mail link, to the club page). Watching never needs an account. | External spec FS-SPEC-ONBOARD-001 v0.2 (§6.6.3), product owner 2026-12-18 |
| `SYS-SHARE-49` | **Final result notification** (spectator onboarding S5, built 2026-12-18, migration 013). When a match of a followed team ends (`MATCH_ENDED` received less than 15 minutes after it happened), each follower gets one notification « Fin du match : {vainqueur} gagne » with « {A} – {B} : n sets à m (25-21, 22-25, …) », as `-42` (same devices, same switch « Me notifier »). In « Mes équipes », each followed team has two switches, « Début du match » and « Résultat final », both on by default; the club sees nothing of them. The score of each set is the last score recorded in it. Not built: the reminder one hour before, quiet hours, the e-mail digest. | External spec FS-SPEC-ONBOARD-001 v0.2 (§8, NOT-02), product owner 2026-12-18 (« Résultat final ») |
| `SYS-SHARE-50` | **The platform administrator reads everything** (admin console C1, built 2026-12-18, migration 014, UI-ADMIN-17). The platform administrator (SYS-SHARE-33 to -36, table `platform_admins`, granted by SQL only) reads every account with its e-mail, roles, subscriptions, followed teams, devices and dates, every subscription with its channel and followed teams, every match with its score and author, every share link with its state and author (never its token), and reads and sets the directory, the team levels and the subscribers per channel of every club. This is for the administration and the support of the service by its publisher (SYS-SHARE-26, privacy page). A club, whatever its role, still sees counts only, never who subscribed (`-40`, `-45`). | Product owner 2026-12-18 |
| `SYS-SHARE-27` | Before the first real club: backups of the database are in place and a storage quota per club is defined. The quota counts matches: 100 per club by default (200 until migration 040, product owner 2026-12-25) (about 1 MB each), a lone user counting through the personal club; `create_match` refuses a new match beyond it (`QUOTA_REACHED`) and never a match that exists, so a match in progress is never cut; members read the count (`club_storage`), only the platform administrator changes a club's quota (`admin_set_club_quota`); the New Match screen warns from 80 % and offers LOCAL at the quota (UI-WIZARD-13). Migration 015. | Multi-club decision; product owner, 2026-12-21 |

### 4.4 Behaviour shown to the user

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SHARE-16` | The producer shows the number of pending events and the time of the last successful sync, or « local only » when not signed in. | Transparency |
| `SYS-SHARE-17` | A consumer shows one of `LIVE`, `RECONNECTING`, `STALE since HH:MM` or `OFFLINE COPY`. | Transparency |
| `SYS-SHARE-18` | At match end (`COMPLETED`) the live channel closes after the final event; the consumer keeps the final state on screen. | Product |

### 4.5 Architecture decisions

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SHARE-19` | Transport: producer → server by HTTP POST batches (idempotent, authenticated); server → consumers by the platform's realtime channel, one read-only channel per match; SSE if the platform channel misses `-01`. The contract (batch, ACK, errors) is defined once, in SYS-SYNC §S12 and SYS-SERVER §S13. | D2 |
| `SYS-SHARE-20` | The server event table is the source of truth; snapshots and downloads are derived and can be rebuilt. The producer numbers its events with a `clientSequence`; the server assigns the canonical `serverSequence` and reports the highest contiguous one (SYS-SYNC decision 21); consumers apply contiguous `serverSequence` only and refetch from their last one on a gap. | D3, D4 |
| `SYS-SHARE-21` | Hosting: a managed Postgres backend (Supabase), EU region: project `volleylive-dev`, Frankfurt, created 2026-12-11, with authentication, row-level security and realtime; validated by a spike (phase P1) before commitment (SYS-SERVER §6.2). Alternatives considered: Firebase, a self-hosted Python server. | D8 |
| `SYS-SHARE-22` | The capture and the consumers compute the match state with the same derivation module, extracted from the capture engine first (phase P0). | Shared rules |
| `SYS-SHARE-51` | **No sign-in before the address is confirmed** (product owner 2026-12-30: no account can be activated with an address that does not exist). A sign-up creates the account but signs nobody in: the link of the confirmation e-mail activates it. The refusal is made by the server (option « Confirm email » of Supabase, to be on in production with an SMTP server); the screens explain it. « Connexion », after a sign-up or a sign-in too early: « Confirmez votre adresse » with the address, « Renvoyer l’e-mail » (one every 30 seconds), « Corriger l’adresse »; the link opens « Connexion » and signs in, or says that the address is confirmed when it is opened on another device, or that it is no longer valid. The account card of Settings offers « RENVOYER L’E-MAIL »; the invitation page, the sign-in sheets of the Spectator View and the console say that the address is to be confirmed, not that the password is wrong. | Product owner |
| `SYS-SHARE-52` | **The waiting is shown** (product owner 2026-12-30). As long as the address of a sign-up made on the device is not confirmed, the account card of Settings reads « En attente de validation (e-mail) » with the address, folded or not, and offers « RENVOYER L’E-MAIL »; the pill of the home reads « E-MAIL À VALIDER »; « Connexion » has the same title. It stays after a reload and goes at the first sign-in. | Product owner |
| `SYS-SHARE-53` | **After the confirmation** (product owner 2026-12-30). The link of the confirmation e-mail opens `connexion.html?valide=1`, which only says « Votre e-mail est validé », « Votre compte VollEYes particulier est validé », with « Ouvrir l'application »; an expired link never says it. The page is written in the e-mail when it is sent: a link that opens the console (an old e-mail, or the « Site URL » of Supabase) is led to this page, even when an administrator is signed in on the device; the console only takes the links it asked for (`?console`) and the invitation of a club (`?bienvenue=1`). The page of the sign-up, not told when the link is opened in another browser, signs in by itself (`-54`). | Product owner |
| `SYS-SHARE-54` | **The application follows the confirmation** (product owner 2026-12-30). While a sign-up waits and the page is shown, the device asks the server every 5 seconds (SYS-SERVER-39). Once the address is confirmed, on whatever device, the application signs in by itself, also when it was left or closed meanwhile: nothing to type again. The password typed at the sign-up waits on this device only, encrypted (AES-GCM, key not extractable, IndexedDB `vh-pending-signup`), a day at most, and is erased at the sign-in. Without it the app reads « E-mail validé : connectez-vous », the address filled, and asks only the password. | Product owner |
| `SYS-SHARE-55` | Signing out ends the sessions of the account on every device through the server, then always removes the session stored on this device, in 4 s at most, even when the server does not answer or answers an error. | Defect found by the CI, 2027-01-01 |
| `SYS-SHARE-56` | **Who entered a match** (product owner 2026-12-31, mock-up A). A match entered by the staff of the club carries the rosette « Match certifié par le club », explained at a touch or on hover (« Saisi par le staff du club »); a live or a result shared by a supporter never has it and says « Partagé par un particulier » instead. The marks come only from the answer of the server (`certified: true`, `byIndividual: true`, SYS-SERVER-42): without them (official result of the federation, older server, copy kept on the device) nothing is said. They differ by drawing and text, not by colour alone (SYS-DESIGN-08), and the rosette is an own drawing of VollEYes. | Product owner |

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

### 6.1 Contract

This spec owns no technical contract. The batch upload, the ACK, the errors and the realtime messages are those of
SYS-SYNC §S12.2, §S12.3, §S12.5 and SYS-SERVER §S13; the tables, functions and row-level security are in
SYS-SERVER §6.2. What this spec requires of them:

- the upload of one batch is authenticated as the owner and idempotent by `eventId`;
- the snapshot and download, `{ lastSequence, document }` in schema 2.1, are readable with a share link or an owner
  session, and never writable;
- the upload of a local match sends the same document once to the owner account;
- the realtime channel carries one message per event with its `serverSequence`.

Events already carry `eventId`, `matchId`, `status` (`ACTIVE`, `CORRECTED`, `VOIDED`), `provenance`, and `eventType`
includes `CORRECTION` (SYS-JSON); `clientSequence` and `serverSequence` are defined in SYS-SYNC §S4.4.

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

### 6.3 Targets (measured by TEST_SYS, `-01`, `-03`)

| Metric | Target |
|---|---|
| Capture → consumer display, producer online | ≤ 3 s, typical mobile network |
| Reconnection after 2 min offline (about 20 events) | All events, in order, no duplicates, no reload |
| Download of a full match | Under 5 s; a few hundred KB per match (to measure) |

### 6.4 Club roles

| Action in a club | Spectator (share link, no account) | `SCORER` | `COACH` | `ADMIN` |
|---|---|---|---|---|
| Spectator View of the match, live or finished (no private notes, no correction reasons) | Yes, the one match of the link | Yes | Yes | Yes |
| Capture a match (the one writer, `-07`), undo its last action | No | Yes | Yes | Yes |
| Coach View: statistics, rotations, player sheets | No | No | Yes | Yes |
| Create a match, set the line-up, move a player to a team (position, number) | No | No | Yes | Yes |
| Create, rename or delete a team or a player (decision 2026-12-26, migration 042) | No | No | No | Yes |
| See every team of the club, its players and its matches (a coach or a scorer sees only the teams given to him and the matches he recorded, migrations 043 and 044) | No | No | No | Yes |
| Correct an event already sent to the server | No | No | Yes | Yes |
| Reports, season, export | No | No | Yes | Yes |
| Create and revoke the share links of a match (`-39`) | No | Yes | Yes | Yes |
| Create and revoke the club link (`-38`) | No | No | Yes | Yes |
| Subscribe to a club, tick its followable teams, see their live matches (`-40`, `-41`) | Supporter account only | Yes | Yes | Yes |
| Create and revoke the subscription link of the club, make a team followable (`-40`, `-41`) | No | No | Yes | Yes |
| Delete a match | No | No | No | Yes |
| Add, remove members and change their role; club settings | No | No | No | Yes |

The public site shows this table without the platform administrator, in plain words and in French and English, in the section « Qui peut faire quoi » (`site/index.html`, `site/en/index.html`, generated by `tools/site_gen.py`; test `tests/shared/test_site_gen.py`). On a phone the four profile columns stay on screen. Any change here is made there too.

A spectator never needs an account (`SYS-SHARE-09`): a match link (`-08`) opens one match, a club link (`-38`) opens the
matches of the club that are live. A `SCORER` does not see the Coach View (decided 2026-12-11). Open point: whether a match
can be assigned to one named scorer.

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

What remains of the server work (slices A4, B, C, the open questions below) is in `Backlog/APRES-1.0.md`.

## 8. Accessibility and language

The producer and consumer states (`-16`, `-17`) are text, never colour alone, and announced politely. Texts follow
SYS-I18N.

## 9. Acceptance and traceability

Automated by TEST_SYS (`tests/test_sys/`, SYS-QA-15) against the test project: an iPhone, an iPad and a PC as separate
browser contexts, fresh fictional accounts at every test. « (base) » marks a test that runs only when
`SUPABASE_DB_URL` is set; pgTAP is `supabase/tests/database/`. Every requirement is built; `-27`: the storage quota is tested by pgTAP `015_club_quota.test.sql` and UI-WIZARD-13; the backups stay a check before the first real club.

| Requirement | Verified by |
|---|---|
| `SYS-SHARE-01` | `tests/test_sys/test_requirements.py::test_share_01_a_point_reaches_the_follower_within_3_seconds` (measured, three points) |
| `SYS-SHARE-02` | `tests/test_sys/test_share.py::test_5_a_visitor_follows_live_then_loses_and_finds_the_network` (Spectator View without reload); the Coach View polls the server every 3 s and downloads the match again only when `last_sequence` moved: `test_requirements.py::test_share_02_the_coach_view_follows_the_match_without_reload` |
| `SYS-SHARE-03` | `tests/test_sys/test_offline_accounts.py::test_2_points_wait_offline_then_arrive_in_order_without_duplicate` (offline, app closed and reopened, order, no duplicate) |
| `SYS-SHARE-04` | `tests/test_sys/test_requirements.py::test_share_04_a_late_follower_gets_the_whole_current_state`; stream drop: `tests/test_sys/test_share.py::test_5_a_visitor_follows_live_then_loses_and_finds_the_network` |
| `SYS-SHARE-05` | `tests/test_sys/test_devices.py::test_1_undo_after_sending_voids_the_point_on_the_server`, `test_requirements.py::test_share_05_an_undo_reaches_the_follower` |
| `SYS-SHARE-06` | Browser tests of the library and of the import (older archives) |
| `SYS-SHARE-07` | `tests/test_sys/test_requirements.py::test_share_07_a_second_device_cannot_write_the_match` (API), `::test_share_07_a_second_device_holding_the_match_is_told_and_keeps_its_point` (screen); pgTAP 001 |
| `SYS-SHARE-08` | `tests/test_sys/test_share.py::test_6_read_only_revoked_and_forged_links`; pgTAP 001, 005 |
| `SYS-SHARE-09`, `-10` | `tests/test_sys/test_devices.py::test_1_the_phone_records_and_the_pad_sees_every_point_once`, `tests/test_sys/test_offline_accounts.py::test_3_signing_out_removes_the_server_copies_and_signing_in_brings_them_back` |
| `SYS-SHARE-11`, `-39` | `tests/test_sys/test_share.py::test_4_the_coach_shares_a_server_match_and_sees_the_active_link`, `::test_6_read_only_revoked_and_forged_links`, `test_club_link_and_rest.py::test_4_5_4_8_4_9_…`; expiry: pgTAP 001 |
| `SYS-SHARE-12` | `tests/test_sys/test_share.py::test_5_a_visitor_follows_live_then_loses_and_finds_the_network` (« COPIE HORS LIGNE »), `tests/test_sys/test_devices.py::test_1_the_phone_records_and_the_pad_sees_every_point_once` (copy downloaded) |
| `SYS-SHARE-13` | `tests/test_sys/test_requirements.py::test_share_13_a_local_match_file_is_sent_to_the_account_once`; unit `tests/unit/sync-document.test.js` (import: …) |
| `SYS-SHARE-14` | `tests/test_sys/test_requirements.py::test_share_14_deleting_a_match_ends_its_link`; pgTAP 010 (deletion of an account, `LAST_ADMIN`); `tests/home/test_privacy.py` (delete my account, delete from the server); `tests/unit/sync-account.test.js` « account deletion » |
| `SYS-SHARE-15` | Retired in 0.6 (no test) |
| `SYS-SHARE-16` | `tests/test_sys/test_requirements.py::test_share_16_the_capture_shows_pending_events_and_the_account`; the time of the last sync is shown in the bubble of the sync dot (`outbox.lastSyncAt`): `::test_share_16_the_capture_shows_the_time_of_the_last_sync` |
| `SYS-SHARE-17`, `-18` | `tests/test_sys/test_share.py::test_5_a_visitor_follows_live_then_loses_and_finds_the_network`, `::test_5_8_the_end_of_the_match_reaches_the_visitor` |
| `SYS-SHARE-19` to `-22` | P1 spike (`supabase/spike/`), P0 gate green; in use by every TEST_SYS test above |
| `SYS-SHARE-23`, `-28` | `tests/test_sys/test_devices.py::test_3_accounts_are_isolated_bruno_never_sees_alices_matches`, `test_supporters.py::test_10_8_…`; pgTAP 001, 002 |
| `SYS-SHARE-24` | `tests/test_sys/test_requirements.py::test_share_24_the_active_club_is_chosen_in_the_settings_and_filters_the_library` (needs `SUPABASE_DB_URL`); unit `tests/unit/sync-account.test.js` (several clubs, active club) |
| `SYS-SHARE-25` | pgTAP 002 |
| `SYS-SHARE-26`, `-27` | Privacy review and backups recorded before the first real club (not a test); pgTAP 010 (first names in the public views); `tests/home/test_privacy.py::test_the_account_card_leaves_the_15_or_older_box_to_the_sign_up_page` |
| `SYS-SHARE-29` | `tests/test_sys/test_devices.py::test_7_a_scorer_reads_neither_events_nor_links_but_sees_the_club` (base); pgTAP 002, 004 |
| `SYS-SHARE-30` | `tests/test_sys/test_requirements.py::test_share_30_the_role_of_the_settings_grants_no_right` |
| `SYS-SHARE-31` | `tests/test_sys/test_devices.py::test_1_a_local_match_never_reaches_the_server`, `test_share.py::test_4_a_local_match_has_no_share_button` |
| `SYS-SHARE-32` | Browser tests of the export and import of the library |
| `SYS-SHARE-33` to `-36` | `tests/test_sys/conftest.py` fixture `club` (base: grant by the platform, conversion of the personal environment), `test_admin_web.py` (base); pgTAP 002 |
| `SYS-SHARE-37` | `tests/test_sys/test_devices.py::test_7_a_scorer_reads_neither_events_nor_links_but_sees_the_club` (base: invitation made and accepted); pgTAP 002 |
| `SYS-SHARE-38` | `tests/test_sys/test_club_link_and_rest.py::test_7b_the_club_link_lists_live_matches_follows_one_and_can_be_revoked`; pgTAP 001, 005 |
| `SYS-SHARE-40`, `-41` | `tests/test_sys/test_supporters.py` (subscription, ticked teams, count without names, live matches, leaving, revoked link), `test_club_link_and_rest.py::test_10_4_to_10_7_…`; pgTAP 006 |
| `SYS-SHARE-42` | `tests/test_sys/test_notifications.py::test_12_one_notification_only_for_the_followed_team_and_the_switch_on` (base), `::test_12_10_…`; `tests/unit/sw-push.test.js`; pgTAP 007; delivery by the push service: by hand; pgTAP 018 (claimed once); `tests/unit/notify-lib.test.js` (secret compared in constant time, text of the notification) |
| `SYS-SHARE-43` | pgTAP 009 (21 checks); `tests/spectator/test_video_share.py`; `tests/unit/sync-share-view.test.js` |
| `SYS-SHARE-44` | pgTAP 011 (16 checks); `tests/spectator/test_notify.py` (10); `tests/test_sys/test_notify_from_share.py` (real server, green 2026-12-17: TEST_SYS 81 passed); `tests/unit/sync-account.test.js` « a link by e-mail », « PKCE »; the e-mail itself: SYS-MANUAL-TESTS 4.1 to 4.3 |
| `SYS-SHARE-45`, `-46` | pgTAP 012 (green on the test project 2026-12-18; 18 checks: channel kept, unknown channel, invitation by a supporter only, `invite` wins, first channel kept, `TOO_MANY`, `notify`, counts for the club only, revoked invitation); `tests/library/test_invite_kit.py` (12) |
| `SYS-SHARE-47`, `-48` | pgTAP 013 (30 checks with `-49`: levels and their errors, directory of listed clubs only, no personal club, city needed, club page, public match live or ended < 30 min, no private team, follow with `directory`, 7 channels); `tests/spectator/test_clubs.py` (10); `tests/library/test_directory_settings.py`; `tests/library/test_share_links.py`; `tests/test_sys/test_devices.py::test_8_the_coach_supporters_sheet_lists_the_team_and_makes_it_followable` (levels) |
| `SYS-SHARE-49` | pgTAP 013 (preferences, one `END` row per match, recipients with `notify_end`, result `3–1` and its sets); `tests/library/test_directory_settings.py::test_a_follower_chooses_the_start_and_the_final_result_per_team`; delivery by the push service: by hand (SYS-MANUAL-TESTS §6) |
| `SYS-SHARE-50` | pgTAP 014 (22 checks: nobody else reads the platform lists or changes a club, a visitor cannot call them, the platform reads a club it is not member of and sets its level and directory, accounts with subscriptions, follows, roles and the platform mark, subscriptions with channel and teams, matches, links with state and author, never a token); `tests/admin/test_console.py` |
| `SYS-SHARE-51` | tests/test_sys/test_confirmation.py::test_an_account_not_confirmed_is_refused_and_a_confirmed_one_signs_in, tests/home/test_connexion_page.py::test_an_address_not_confirmed_is_not_signed_in_and_the_e_mail_is_sent_again, tests/home/test_connexion_page.py::test_the_link_opened_on_another_device_says_what_to_do, tests/home/test_account.py::test_an_address_not_confirmed_is_not_signed_in_and_the_card_sends_the_e_mail_again, tests/unit/sync-account.test.js |
| `SYS-SHARE-52` | tests/home/test_account.py::test_a_sign_up_waits_for_the_validation_by_e_mail_until_the_sign_in |
| `SYS-SHARE-53` | tests/home/test_connexion_page.py::test_the_confirmation_link_opens_a_page_that_says_the_account_is_active, tests/home/test_connexion_page.py::test_an_expired_confirmation_link_never_says_that_the_account_is_active, tests/home/test_connexion_page.py::test_confirmed_in_another_browser_the_waiting_screen_leads_to_the_application, tests/admin/test_admin_login.py::test_a_confirmation_link_that_opens_the_console_leads_to_the_confirmation_page, tests/admin/test_admin_login.py::test_a_link_asked_from_the_console_opens_the_console, tests/unit/sync-account.test.js |
| `SYS-SHARE-54` | tests/home/test_account.py::test_the_application_follows_the_confirmation_made_on_another_device, tests/home/test_account.py::test_opened_again_after_the_confirmation_the_application_is_signed_in, tests/home/test_account.py::test_the_waiting_password_is_never_readable_on_the_device, tests/home/test_account.py::test_without_the_kept_password_the_application_asks_only_for_it, tests/home/test_account.py::test_the_whole_way_from_the_application_to_the_signed_in_application, tests/unit/sync-account.test.js |
| `SYS-SHARE-55` | `tests/unit/sync-account.test.js` (server fine, in error, silent); TEST_SYS 16 |
| `SYS-SHARE-56` | `tests/unit/match-mark.test.js`, `tests/spectator/test_match_mark.py` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-11-25 | Initial working draft. |
| 0.2 | 2026-11-25 | Owner decisions: hosting (D8), anonymous consumers with accounts for the rest (D7, D9), per-user history and club account (D10), permanent retention with deletion (D11), no device handover (D1), offline download and upload (D6, D12, R9, R10). |
| 0.3 | 2026-11-25 | Owner decisions: club admin manages membership (D14), share links expire after one month (D13), no minor-specific handling (D15). |
| 0.4 | 2026-11-29 | Rewritten on the spec template as `SYS-SHARE` (was `docs/archive/superseded-specs/REALTIME_SHARING_WORKING_SPEC.md`); R1–R12 and D1–D15 become `SYS-SHARE-01` to `-22`. |
| 0.5 | 2026-12-11 | Consolidation with SYS-SYNC (`SYS-CONSOLIDATION`): the canonical sequence is the server's (`serverSequence`; the producer's is `clientSequence`), the technical contract is owned by SYS-SYNC and the new SYS-SERVER (§6.1 reduced to what this spec requires), roles defined, hosting recorded (`volleylive-dev`), the phases P0 to P5 are the plan of SYS-SYNC §S20. Requirement ids unchanged. |
| 0.6 | 2026-12-11 | Invitation link (`-37`), club link (`-38`), profile types (`-33` to `-35`), club creation right (`-36`), local mode (`-31`, `-32`), club roles (`ADMIN`, `COACH`, `SCORER`; a spectator has no account, §6.4, `-29`, `-30`, `-07` reworded), data protection (`-28`) and multi-club decisions (`SYS-CONSOLIDATION` §2): the club owns matches, teams and players; personal club for a lone user; several clubs per user; separate matches for two clubs; privacy review and minors (`-15` retired, `-26`); backups and quota (`-27`). New `-23` to `-27`. |
| 0.7 | 2026-12-11 | A local match stays local for ever; its file can be imported as a new synchronized match (`-13`, `-31`). Open point O5 added (copies kept on a shared device). |
| 0.8 | 2026-12-12 | O5 decided: sign-out removes the copies of the server from the device (`UI-LIBRARY-20`); local matches stay. |
| 0.9 | 2026-12-12 | The person who records can share (`-39`, §6.4: `SCORER` creates and revokes the links of a match, not the club link). Proposed: supporter accounts, followable teams and start-of-match notifications (`-40` to `-42`, O6, O7), slice D. |
| 0.10 | 2026-12-12 | Supporters reworked: a supporter subscribes to a club by a subscription link, then ticks the followable teams in a list (`-40`, `-41`, `-42`, §6.4, O6). |
| 0.11 | 2026-12-12 | Club link built (`-38`); publication filter of the public readers (`-08`, migration `005`). |
| 0.13 | 2026-12-12 | Start-of-match notification built (`-42`, slice D2, migration `007`, Edge Function `notify-match-start`). |
| 0.14 | 2026-12-13 | Section 9 written: every requirement is traced to TEST_SYS (`tests/test_sys/`, end-to-end on the test server), pgTAP or a unit test; not built yet: `-02` (Coach View live), `-16` (time of the last sync), `-13`, `-24`. |
| 0.15 | 2026-12-13 | `-02` (the Coach View of a server match follows it without reload: 3 s read of `last_sequence`, document downloaded again only if it moved) and `-16` (the capture shows « Last sync: HH:MM ») are built; only `-13` and `-24` remain. |
| 0.16 | 2026-12-13 | `-13` (send the file of a local match to the active club, idempotent) and `-24` (clubs of the account with their role, active club chosen in the Settings and followed by the new match, the club link, the supporters and the server library) are built. Not converted: the copies already downloaded on a device keep no club and stay listed whatever the active club. |
| 0.12 | 2026-12-12 | Supporters built (slice D1, migration `006`): subscription link, followable teams, « Mes équipes », live matches of the ticked teams, Spectator View by account (`-40`, `-41`). The notification (`-42`) stays proposed (D2). |
| 0.17 | 2026-12-17 | `-43` trusted spectator: may set the Twitch channel of a match of a followed team (migration 009). |
| 0.18 | 2026-12-17 | Privacy (migration 010): `-14` delete a match from the server, delete my account (club matches kept, `LAST_ADMIN`); `-26` rule for minors (15 or older for an account, first name and number in public views), privacy review and page. |
| 0.19 | 2026-12-17 | `-44` be notified from a share link, sign-in by a link by e-mail (spectator onboarding S1 + S2, migration 011). |
| 0.20 | 2026-12-17 | `-26` the « 15 ans ou plus » box wherever an account is created (also the supporter subscription dialog); `-44` verified on the test server (migration 011 applied, TEST_SYS green). |
| 0.21 | 2026-12-17 | `-45` invitation kit (QR, poster, Instagram) and subscribers counted per channel, `-46` a supporter invites someone (spectator onboarding S3, migration 012). |
| 0.22 | 2026-12-18 | `-47` three levels per team and the « CLUBS » directory, `-48` follow a public team from the directory, `-49` final result notification (spectator onboarding S4 + S5, migration 013). |
| 0.23 | 2026-12-18 | `-50` the platform administrator reads everything (admin console C1, migration 014). |
| 1.0 | 2026-12-20 | Every requirement is built: the spec moves from `Backlog/` to `docs/specs/` with status Current; the open questions move to `Backlog/APRES-1.0.md`. |
| 1.1 | 2026-12-21 | `-27` storage quota built: 200 matches per club, `QUOTA_REACHED` for a new match only, read by members, changed by the platform (migration 015). |
| 1.2 | 2026-12-21 | `-42` hardened: secret compared in constant time, notification claimed before it is sent (migration 018). |
| 1.3 | 2026-12-22 | `-26`: photos of the MVP card private to the club, with consent (migration 019, privacy page version 4). |
| 1.4 | 2026-12-25 | §6.4: the table of rights is shown on the public site (« Qui peut faire quoi », four profiles). |
| 1.5 | 2026-12-25 | `-27`: default quota lowered to 100 matches per club (migration 040); a quota set by the platform is kept. |
| 1.6 | 2026-12-26 | `-26`: no photo of a player or a team any more, the logo of the club only (privacy page version 7, migration 041). |
| 1.7 | 2026-12-26 | `-37`: invitation by name, address and role, accepted by that address only; §6.4: only the `ADMIN` creates, renames or deletes a team or a player, a `COACH` moves players (migration 042). |
| 1.8 | 2026-12-26 | §6.4: a coach or a scorer sees only the teams given to him and the matches he recorded (migrations 043, 044); row added to « Qui peut faire quoi ». |
| 1.9 | 2026-12-27 | SYS-SHARE-37: no invitation without an address, a confirmed address, no member added without an invitation (migration 049, SYS-SERVER-35). |
| 1.10 | 2026-12-30 | SYS-SHARE-51: the address is confirmed from the e-mail before the first sign-in |
| 1.11 | 2026-12-30 | SYS-SHARE-52: the app says that the account waits for the validation by e-mail |
| 1.12 | 2026-12-30 | SYS-SHARE-53: the confirmation link opens « Votre e-mail est validé »; the app signs in when the person comes back |
| 1.13 | 2026-12-30 | SYS-SHARE-54: the app follows the confirmation by itself; -53: the console only takes its own links |
| 1.14 | 2027-01-01 | -26: privacy page version 8 (2027-01-01): the language chosen in the app is kept with the account, for the e-mails (SYS-I18N-22). |
| 1.15 | 2027-01-01 | -26: privacy page version 9 (2027-01-01): new part « Direct d'un supporter » (what the followers and the administrators of the club see, SYS-SERVER-42); the sentence saying that a club only sees numbers is corrected (SYS-SERVER-34). |
| 1.16 | 2027-01-01 | Sign-out: the session is always removed from the device, even when the server is slow or answers an error (found by TEST_SYS 16 on PR 177) |
| 1.17 | 2027-01-02 | SYS-SHARE-56: who entered a match (rosette of the staff, « Partagé par un particulier »), lot SL3. |
