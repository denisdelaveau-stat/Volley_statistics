# SYS-SERVER — Server as built: Supabase database, writing function, access rules and notifications

| Field | Value |
|---|---|
| Spec ID | `SYS-SERVER` |
| Status | Current |
| Version | 1.21 |
| Applies to | Volley Horizon v1.29.0 |
| Last review | 2026-12-27 |
| Source of truth | `supabase/migrations/001_core.sql` to `018_notification_claim.sql`, `supabase/functions/notify-match-start/`, `supabase/tests/database/` (pgTAP), `supabase/apply-remote.mjs`, `supabase/tests/run-remote.mjs` |
| Related specs | SYS-SHARE (product rules: accounts, clubs, links, supporters, notifications), SYS-SEC, SYS-JSON, SYS-QA (TEST_SYS) |

The table-by-table description in French is `docs/BASE_DE_DONNEES.md` (migrations 001 to 007; the later ones are
summarized in §6 and §10 below). The requirement numbers come from the draft extracted from SYS-SYNC 1.4.4 on
2026-12-11; those not built (`-02`, `-04`, `-07` to `-11`) described a custom server replaced by Supabase and were dropped on
2026-12-20 (git history); `-16`, backups, is tracked in `Backlog/RELEASE-1.0.md`.

## 1. Purpose

The server side of Volley Horizon as it runs today: a managed Postgres backend (Supabase) that stores the events of the
capture as the source of truth, gives them their server order, lets the consumers read them, and enforces who can read
and write. The product rules (who may share, subscribe, delete) are in SYS-SHARE; this spec says how the database
carries them.

## 2. Scope

- In scope: the tables, the writing function and its acknowledgements, row-level security, the functions open to a
  visitor with a link, the notification queue and its Edge Function, the migrations and their tests, secrets.
- Out of scope: the product rules (SYS-SHARE); the client side of the synchronization (`js/sync-*.js`, SYS-SHARE §6);
  a custom server with an event engine, projections, statistics and a REST API (not planned).

## 3. Definitions

- Backend: the Supabase project (database, authentication, row-level security, Edge Functions). Development and tests
  use `volleylive-test` (Frankfurt, PostgreSQL 17, Free plan); `volleylive-dev` was created on 2026-12-11.
- `serverSequence`: the order the server gives to the events of one match, 1, 2, 3 … with no gap.
- `clientSequence`: the order the capturing device gives to its own events.
- `matchRevision`: a counter of the match, raised by every accepted event.
- RPC: a database function called by the browser; it is the only way to write.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SERVER-01` | Access controls prevent unauthorized read and write: every table has row-level security, clients write only through functions, and a refused request never says whether the content exists (`NOT_FOUND` for missing and forbidden alike). | SYS-SYNC-23, SYS-SHARE-28 |
| `SYS-SERVER-03` | Events are written by one function, `ingest_events(match, client, events)`, in one transaction, all or nothing: signed-in account, membership of the club of the match with role `SCORER`, `COACH` or `ADMIN`, one writing device per match (`WRITER_CONFLICT`), envelope fields present (`INVALID_EVENT`), `EVENT_CORRECTED` only for `COACH` and `ADMIN`, `clientSequence` without gap (`CLIENT_SEQUENCE_GAP` with the next expected one), then the next `serverSequence` and `matchRevision`, and an acknowledgement per event. An `eventId` already stored with the same payload is acknowledged again (`idempotentReplay: true`) and nothing is written; with another payload it is refused (`EVENT_ID_PAYLOAD_MISMATCH`). | SYS-SYNC §S7.1, §S12.2 |
| `SYS-SERVER-05` | The event table is append-only: no client updates or deletes a row; `eventId` is unique; `(matchId, serverSequence)` is the key. An undo is a new `EVENT_VOIDED` event. Rows are removed only with their match (`delete_match`, account deletion, SYS-SHARE-14). | SYS-SYNC §S7.3 |
| `SYS-SERVER-06` | The event, the new `matchRevision`, the `serverSequence` and the state of the match (`LIVE` on `MATCH_STARTED`, `ENDED` on `MATCH_ENDED`) are written in the same transaction; the acknowledgement is returned only after it. | SYS-SYNC §S14 |
| `SYS-SERVER-12` | Traffic is TLS only (Supabase); authorization is checked per match; an event payload over 64 KB is refused (`match_events.payload`); secrets and share-link tokens never appear in the data a client reads (only a token hash is stored). | SYS-SYNC §S15 |
| `SYS-SERVER-13` | An event reaches a viewer within 3 s on a mobile network (SYS-SHARE-01). Measured: coach views by « Postgres changes », median 500 ms, p95 744 ms; link viewers by polling `shared_match()` every second, median 887 ms, p95 1271 ms; ingestion round trip median 232 ms. | SYS-SHARE-01 |
| `SYS-SERVER-14` | The service-role key and the database password are never in the client code or in the repository; the browser uses the publishable key only. The private keys of the notifications (`VAPID_PRIVATE_KEY`, `WEBHOOK_SECRET`) are secrets of the Edge Function. | Security |
| `SYS-SERVER-15` | Every table that holds club data carries `club_id`, each event row included; the row-level-security policies test club membership with an indexed function, never a single owner. | SYS-SHARE-23 |
| `SYS-SERVER-17` | Deny by default: row-level security is on for every table of the exposed schema, a table without a policy is unreadable and unwritable, and a visitor without an account reads only through functions that apply the publication filter (no private note, comment, correction reason or diagnostic; first name and number only, SYS-SHARE-26). | SYS-SHARE-28 |
| `SYS-SERVER-18` | The schema lives in Git as numbered migrations (`supabase/migrations/`), each with a pgTAP test file (`supabase/tests/database/`); a migration is applied to the test project by `supabase/apply-remote.mjs`, which records it like `db push`, and its pgTAP file passes there before the next one. | Delivery rule |
| `SYS-SERVER-19` | Notifications go through a queue table filled by the database (a trigger on `MATCH_STARTED` and `MATCH_ENDED`, once per match and kind) and an Edge Function `notify-match-start` woken by a database webhook; it sends Web Push to the devices of the followers and forgets a device the push service no longer knows (404, 410). | SYS-SHARE-42, -49 |
| `SYS-SERVER-20` | **Basic monitoring** (release 1.0, product owner 2026-12-21). `health_report` (owner of the database only) gives the state of the service: database size against the limit of the plan, clubs at 80 % or more of their match quota, start notifications queued more than 10 minutes ago and not sent, LIVE matches with no event for 2 hours, sync refusals reported by the devices (7 days, by code, the last 20), activity (events in 24 h, notifications sent in 7 days, live matches), and `alerts`: `DB_SIZE`, `CLUB_QUOTA`, `NOTIFICATION_STUCK`, `LIVE_SILENT`, `SYNC_REJECTED` (a refusal in the last 24 h). `admin_health` gives it to the platform administrator (UI-ADMIN-18). A device reports an event set aside for good (REJECTED or CONFLICT) once with `report_sync_rejection(match, code)`: the code, the match, its club and the account, never the event; 50 a day per account at most, kept 30 days. Every night `.github/workflows/health-nightly.yml` runs `supabase/health-check.mjs` on the project of the secret `HEALTH_DB_URL` (limit of the plan: variable `HEALTH_DB_LIMIT_BYTES`, 8 GB by default) and fails on an alert, so GitHub e-mails the owner; without the secret it stops without failing. Migration 017. | Release 1.0 §2 |
| `SYS-SERVER-21` | **Media of the MVP card** (UI-COACH-MVP M4b, product owner 2026-12-22: set in the web console, stored on the server). The files live in the private storage bucket `club-media` (never public, 5 MB, PNG, JPEG or WebP), under a folder named after the club: members of the club read them, only an administrator of the club or of the platform writes, updates or deletes them (policies on `storage.objects`). `admin_set_media(kind, id, path, consent)` sets or clears the logo (`CLUB`); since migration 041 a team photo (`TEAM`) or a player photo (`PLAYER`) is refused (`NO_PHOTO`, product owner 2026-12-26: only the logos of the clubs) and the photos recorded before are forgotten (their files are removed by hand from the bucket); the path must sit in the folder of the club (`INVALID_REQUEST`); it returns the previous path. `team_media(club, team name)` gives a member the logo only (`team` null, `players` empty). No supporter, share link or visitor reads them. Migrations 019, 041. | Privacy (SYS-SHARE-26) |
| `SYS-SERVER-22` | **Planned matches** (public pages P1, product owner 2026-12-22). Table `planned_matches` (club, team, start, time zone `Europe/Paris`, opponent, home, gym, competition, state `SCHEDULED` / `POSTPONED` / `CANCELLED`, linked server match), no grant to the accounts. `save_planned_match` creates or changes one and `delete_planned_match` removes it: the coach or the administrator of the club, or a platform administrator (`can_plan_club`); a team of another club, an empty opponent or an unknown state is refused. `club_planned_matches(club)` lists them for the console; `team_planned_matches(club, team name)` gives a member the matches of a team from 12 hours ago to 14 days ahead, not cancelled and not linked; `link_planned_match(planned, match)` links a server match of the same club once (`ALREADY_LINKED` for another match). Nothing is public yet (P4, P5). Migration 020. | docs/archive/change-requests/PUBLIC-PAGES.md |
| `SYS-SERVER-23` | **Public summary of a finished match** (public pages P2, product owner 2026-12-22: « résumé gardé sans limite »). Table `match_summaries` (match, club, end date, opponent, sets won by each side, points of each set, MVP in public form), no grant to the accounts, deleted with its match. The first `MATCH_ENDED` makes it; after it, every `MATCH_UPDATED` (the MVP chosen or changed by the coach, UI-COACH-MVP) or late `ACTION_RECORDED` rebuilds it. The MVP in public form is `{ type: PLAYER, number, name }` with the first name only, `{ type: TEAM }` or `{ type: NONE }`; not decided, an unknown type or a player without a number give nothing. `team_public_results(team)`, open to anyone, gives the results of the current season (1 August → 31 July, Paris time) of a public team of a listed club, the latest first, with home and competition from the linked planned match (`SYS-SERVER-22`); a team by link or of an unlisted club is `NOT_FOUND`. The matches already ended get their summary when the migration runs. Migration 021. | docs/archive/change-requests/PUBLIC-PAGES.md |
| `SYS-SERVER-24` | **Stable public addresses** (public pages P3, product owner 2026-12-22). Each club of kind `CLUB` gets a `slug` unique on the platform, each team one unique in its club: made from the name when the row is created, whatever function creates it (lower case, accents removed, « œ » → « oe », other characters → « - », 56 characters at most; `club` or `equipe` when nothing is left; « -2 », « -3 »… when taken), kept when the club or the team is renamed. The clubs and teams already there get theirs, oldest first. `public_address(club, team)`, open to anyone, reads back a slug or an id (older addresses) of a listed club and of one of its public teams, case and spaces ignored: `{ clubId, clubSlug, teamId, teamSlug }`, else `NOT_FOUND`. `club_public_page` gives the slug of the club and of each team; `club_directory_settings` the slug of the club for the console. Migration 022. | docs/archive/change-requests/PUBLIC-PAGES.md |
| `SYS-SERVER-25` | **Club page v2** (public pages P4, variant C, product owner 2026-12-22). Anyone downloads the logo file of a listed club from the private bucket `club-media` (policy `club_media_public_logo`: that file only, nothing else of the bucket, nothing of an unlisted club; the check goes through the security definer function `is_public_club_logo`, migration 026, because a guest has no right on `clubs`). `club_public_page` also gives `logo` (its path), `next` (the first planned match of its public teams that is not cancelled), `upcoming` (planned matches of its public teams from 3 hours ago to 60 days ahead, 12 at most, not yet ended, with team, start, time zone, opponent, home, gym, competition and state), `results` (the last 10 summaries of the season of its public teams, `SYS-SERVER-23`, with the team) and the `next` match of each team. A team by link stays out. `season_start()` gives 1 August in Paris time. Migration 023. | docs/archive/change-requests/PUBLIC-PAGES.md |
| `SYS-SERVER-26` | **Publication controls and log** (public pages P6, variant A, product owner 2026-12-22). Each club has a rule for its results: `AUTO` (published at the end, default) or `APPROVAL`. A new summary (021) is `PUBLISHED` or `PENDING` by that rule; the administrator of the club publishes a waiting or withdrawn result (`PUBLISH`), withdraws it (`HIDE`), withdraws or puts back only its MVP (`HIDE_MVP`, `SHOW_MVP`). The public functions (`team_public_results`, `club_public_page`) give only the published results, without a withdrawn MVP. Every change (end of match, rule, action) writes one line of `publication_log`: author (name of the account, else its e-mail; « Système » at the end of a match), object, action, before, after; lines older than 12 months are forgotten at the next change. `admin_publication` gives the rule, the results of the season with their state and the log; no direct access to the tables. | UI-ADMIN-27 to -29 |
| `SYS-SERVER-27` | **Follow a club without a team** (public pages P7, product owner 2026-12-22). `follow_public_club` (signed in, listed club) subscribes the account (`club_subscriptions.all_teams`, source `directory`) and follows all the public teams of the club; a team made public later is followed at once by these accounts (trigger on `club_teams`); a team by link is not. `club_followed` tells the account whether it follows the whole club. | UI-SPECTATOR-23 |
| `SYS-SERVER-28` | **Staff of a club** (UI-ADMIN-57 to -59, product owner 2026-12-26). `can_read_club` (the staff and the platform administrator) reads the console of the club (`admin_clubs` with the role of the caller, `admin_club`); `can_edit_roster` (`ADMIN`, `COACH`) changes the memberships (`admin_set_membership`, `admin_remove_membership`); every other `admin_*` function keeps `can_manage_club` (`ADMIN`). `create_staff_invitation(club, role, first name, name, address)` (`ADMIN`, roles `ADMIN`/`COACH`/`SCORER`, `INVALID_REQUEST`, `ALREADY_MEMBER`; a pending invitation to the same address is replaced) gives `{ id, token }`; `renew_staff_invitation` gives a new token and 7 days; `accept_invitation` refuses another address (`WRONG_ACCOUNT`), copies the name, promotes to `ADMIN` only; `invitation_info` adds the first name and the address; `admin_club_members` gives the names and the addresses of the invitations; `set_member_name` (`ADMIN`, or the member himself). Migration 042. | Product owner |
| `SYS-SERVER-29` | **Teams of the staff** (UI-ADMIN-60, product owner 2026-12-26). `club_staff_teams` (club, member, team; gone with the member or the team) holds the teams given to a coach or a scorer; `set_staff_teams` (administrators) replaces them, a team of another club is refused (`INVALID_REQUEST`); `create_staff_invitation` takes `p_teams` (kept on `club_invitations.team_ids`, none for an administrator) and `accept_invitation` gives them. `sees_team` (administrator, platform administrator, or a member given the team) and `sees_player` (administrator, a player without team, or one of his teams seen) filter `admin_club` (with `scope` ALL or TEAMS; the memberships of the other teams are left out), `club_match_list` and `club_planned_matches`, and guard `admin_set_membership`, `admin_remove_membership`, `save_planned_match` and `delete_planned_match` (`NOT_FOUND`). The functions of the app (`team_planned_matches`, `link_planned_match`, `team_follow_counts`) are unchanged until the second lot. | SYS-SERVER-28 |
| `SYS-SERVER-30` | **Teams of the staff in the app** (second lot of UI-ADMIN-60). The policies `matches_select` and `match_events_select` (`sees_match`) give a coach or a scorer the matches of his teams and those he recorded, an administrator every match of the club (a scorer still reads no event); `club_match_list` follows the same rule. `register_match_team`: an administrator names any team (created when new), a coach or a scorer only one of his teams, else `TEAM_NOT_GIVEN` and the match keeps no team. `team_planned_matches` and `link_planned_match` keep to his teams. | SYS-SERVER-29 |
| `SYS-SERVER-31` | **Main administrator** (UI-ADMIN-63, product owner 2026-12-27). `clubs.owner_id` is the main administrator of the club (its creator at first; the oldest administrator for a club that existed; a trigger sets it on creation and on conversion of a personal environment). `propose_club_transfer` (main administrator only, to another administrator of the Staff), `accept_club_transfer` (the person offered only) and `cancel_club_transfer` (the offerer withdraws, the person offered declines) move the responsibility through one pending offer per club (`club_owner_transfers`); nothing changes before the answer. `set_member` and `remove_member` refuse the main administrator (`OWNER_PROTECTED`); `leave_staff` lets any member leave, except the main administrator (`OWNER_MUST_TRANSFER`) and the last administrator (`LAST_ADMIN`); `claim_club_owner` lets an administrator take a club left without main administrator. `admin_club_members` gives `owner` per member, `owner_id` and `transfer`. | UI-ADMIN-63 |
| `SYS-SERVER-32` | **Welcome of a new member** (UI-ADMIN-65). `invitation_welcome(club)`, for a member of a club only (`NOT_FOUND` otherwise), returns the club name and city, his role and first name, the name of the person who invited him (never an address; null when not invited) and, for a coach or a scorer, the names of his teams (null for an administrator). | UI-ADMIN-65 |
| `SYS-SERVER-33` | **Answer to an invitation** (UI-ADMIN-68, migration 047). `invitation_preview(token)` gives the club, city, role, first name, inviter and team names of a valid invitation to the account of its address (`WRONG_ACCOUNT` for another, `NOT_FOUND` when used, cancelled, refused or expired) and joins nothing. `decline_invitation(token)` records `declined_at`; a refused invitation cannot be accepted (`accept_invitation` ignores it), `invitation_info` says `DECLINED`, `admin_club_members` returns `declined_at`, and `renew_staff_invitation` (« Renvoyer ») makes it pending again. | UI-ADMIN-68 |
| `SYS-SERVER-34` | **People who follow the club** (UI-ADMIN-70, migration 048). `admin_club_followers(club)`, for the administrator of a club only (`NOT_FOUND` otherwise), lists every account that follows the whole club or at least one of its teams: display name, e-mail, first follow date, whole club or team names. Read only. | UI-ADMIN-70 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Same `eventId`, same content | The same acknowledgement, `idempotentReplay: true`; nothing is written. |
| Same `eventId`, different content | `EVENT_ID_PAYLOAD_MISMATCH`; the batch is refused. |
| Match of another club, or missing | `NOT_FOUND`, the same answer in both cases. |
| A second device writes the match | `WRITER_CONFLICT`; the capture shows the Match Hub conflict message (SYS-SHARE-07). |
| Gap in `clientSequence` | `CLIENT_SEQUENCE_GAP` with the next expected sequence; the outbox sends again from there. |
| Backend unavailable | The capture keeps working on the device; the outbox sends later (SYS-SHARE-03). |
| Last admin deletes their account while the club has other members | `LAST_ADMIN` until another admin is named (SYS-SHARE-14). |

## 6. Data

| Migration | Content |
|---|---|
| `001_core` | `profiles`, `platform_admins`, `clubs` (`kind` `CLUB` or `PERSONAL`), `club_members` (one role per club), `matches` (`club_id`, `owner_id`, `last_sequence`, `match_revision`, `status`, writer), `match_events`, `share_links` (token hash, expiry, revocation); `ingest_events`, `delete_match`, `shared_match` |
| `002_clubs_and_roles` | `club_invitations`; club creation granted by the platform, conversion of the personal club, invitations, members and roles |
| `003_match_updated` | Event type `MATCH_UPDATED`: the match object travels in `{ match }` of `MATCH_CREATED` and each `MATCH_UPDATED`; a reader takes the last one |
| `004_scorer_share_links` | A `SCORER` creates and revokes the links of a match; the club link stays `COACH` and `ADMIN` |
| `005_publication_filter` | `strip_private`, `public_events`; `shared_match`, `shared_club_live`, `shared_club_match` (a match ended less than 30 minutes ago still opens) |
| `006_supporters` | `club_teams`, `club_subscriptions`, `team_follows`, `matches.team_id`; subscription links, followable teams, live matches of the followed teams, `supporter_match` |
| `007_match_start_notifications` | `push_subscriptions`, `match_notifications` (queue), recipients, sent marks |
| `008_players` | Players and memberships of the administration page (UI-ADMIN) |
| `009_match_video` | `matches.video`; who may set the Twitch channel (SYS-SHARE-43) |
| `010_privacy` | First name only in public views (`public_names`); `delete_my_account`; author columns set to null on deletion |
| `011_notify_from_share` | « ÊTRE PRÉVENU » from a link (SYS-SHARE-44) |
| `012_invite_kit` | Channel of the first subscription, invitation by a supporter (SYS-SHARE-45, -46) |
| `013_directory_and_final_result` | Team levels, club directory, `public_match`, final result notification (SYS-SHARE-47 to -49) |
| `014_admin_console` | Lists and settings for the platform administrator (SYS-SHARE-50) |
| `015_club_quota` | Storage quota per club: `clubs.match_quota` (200, then 100 since migration 040), `club_storage`, `create_match` refuses a new match beyond it, `admin_set_club_quota` (SYS-SHARE-27) |
| `016_video_consent_version` | Version of the filming authorization text kept with the video: `matches.video_consent_version`, `set_match_video(…, p_consent_version)` (UI-SPECTATOR-VIDEO-24) |
| `017_health` | Monitoring: `sync_rejections`, `report_sync_rejection`, `health_report`, `admin_health` (`-20`, UI-ADMIN-18) |
| `018_notification_claim` | `claim_notification`: the sender marks a notification sent and gets its recipients in one statement; `notification_content` (internal); `notification_targets` built on it (SYS-SHARE-42) |
| `019_club_media` | Columns `clubs.logo_path`, `club_teams.photo_path`/`photo_consent_at`, `players.photo_path`/`photo_consent_at`; private bucket `club-media` (5 MB, PNG/JPEG/WebP) with policies on `storage.objects` by the club folder (`media_club`); `admin_set_media`, `admin_club` with the media, `team_media` (SYS-SERVER-21) |
| `020_planned_matches` | Table `planned_matches`; `can_plan_club`, `save_planned_match`, `delete_planned_match`, `club_planned_matches`, `team_planned_matches`, `link_planned_match` (SYS-SERVER-22) |
| `021_match_summaries` | Table `match_summaries`; `public_mvp`, `refresh_match_summary`, trigger `match_events_summary`, `team_public_results` (SYS-SERVER-23) |
| `022_public_addresses` | Columns `clubs.slug`, `club_teams.slug`; `slugify`, triggers `clubs_slug` and `club_teams_slug`, `public_address`; `club_public_page` and `club_directory_settings` with the slugs (SYS-SERVER-24) |
| `023_club_page_v2` | Storage policy `club_media_public_logo`; `season_start`; `club_public_page` with the logo, the next match, the matches to come and the results (SYS-SERVER-25) |
| `024_publication_controls` | `clubs.results_policy`; `match_summaries.state` and `mvp_hidden`; table `publication_log` (no grant); triggers on new summaries; `team_public_results` and `club_public_page` with the published results only; `admin_publication`, `set_results_policy`, `set_result_publication` (authenticated, administrator of the club). |
| `025_follow_club` | `club_subscriptions.all_teams`; `follow_public_club`, `club_followed` (authenticated); trigger `club_teams_public_follow`. |
| `026_public_logo_policy` | Fix of 023: `is_public_club_logo` (security definer); policy `club_media_public_logo` replaced so a guest reads the bucket without « permission denied » (SYS-SERVER-25). |
| `042_staff` | Columns of the name and the address on `club_invitations` and `club_members`, role `ADMIN` allowed on an invitation; `can_read_club`, `can_edit_roster`; `create_staff_invitation`, `renew_staff_invitation`, `set_member_name`; `admin_clubs`, `admin_club`, `admin_set_membership`, `admin_remove_membership`, `accept_invitation`, `invitation_info`, `admin_club_members` replaced (SYS-SERVER-28). |
| `043_staff_teams` | Table `club_staff_teams`, column `club_invitations.team_ids`; `sees_team`, `sees_player`, `club_team_ids`, `set_staff_teams`; `create_staff_invitation` with `p_teams` (old signature dropped); `admin_club`, `admin_set_membership`, `admin_remove_membership`, `club_match_list`, `save_planned_match`, `delete_planned_match`, `club_planned_matches`, `accept_invitation`, `admin_club_members` replaced (SYS-SERVER-29). |
| `044_staff_teams_app` | `sees_match`; policies `matches_select`, `match_events_select` replaced; `club_match_list`, `register_match_team`, `team_planned_matches`, `link_planned_match` replaced (SYS-SERVER-30). |
| `045_club_owner` | Column `clubs.owner_id`, trigger `clubs_set_owner`, table `club_owner_transfers`; `propose_club_transfer`, `cancel_club_transfer`, `accept_club_transfer`, `claim_club_owner`, `leave_staff`; `set_member`, `remove_member`, `admin_club_members` replaced (`-31`). |
| `046_invitation_welcome` | `invitation_welcome` (`-32`). |
| `041_no_photos` | No photo of a team or a player: paths and consents cleared, `admin_set_media` takes the logo only (`NO_PHOTO`), `team_media` gives the logo only (SYS-SERVER-21). |

A second device rebuilds the capture document from the events (`js/sync-document.js`): the last match object, the
action and line-up events in server order without those voided by `EVENT_VOIDED`, and the chart data of the current set.

## 7. Interface

The browser calls the functions through the Supabase client with the publishable key: `ingest_events` for the capture,
`shared_match`, `shared_club_live`, `shared_club_match`, `public_match` and `club_directory` for a visitor, and the
account, club, link, supporter and administration functions listed per migration in §6. The Edge Function
`notify-match-start` is called only by the database webhook. Deployment: `supabase/apply-remote.mjs` (migrations),
`supabase/deploy-function.mjs` (function), guide `supabase/GUIDE_SUPABASE.md`.

## 8. Accessibility and language

The server returns machine-readable error codes; the clients translate them (SYS-I18N). Nothing in this spec is shown to
the user as is.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-SERVER-01`, `-15`, `-17` | pgTAP 001 to 018 on the test project, run by `tests/test_sys/test_database.py::test_0b_every_pgtap_check_passes_on_the_test_project` (base); `tests/test_sys/test_devices.py::test_3_accounts_are_isolated_bruno_never_sees_alices_matches`, `::test_7_a_scorer_reads_neither_events_nor_links_but_sees_the_club` (base), `tests/test_sys/test_supporters.py::test_10_8_a_supporter_never_reads_the_club_matches_themselves` |
| `SYS-SERVER-03` | `tests/test_sys/test_offline_accounts.py::test_2_points_wait_offline_then_arrive_in_order_without_duplicate` (no duplicate after a resend); `tests/test_sys/test_requirements.py::test_share_07_a_second_device_cannot_write_the_match` (`WRITER_CONFLICT`); pgTAP 001 |
| `SYS-SERVER-05` | `tests/test_sys/test_requirements.py::test_server_05_events_are_append_only` |
| `SYS-SERVER-06` | pgTAP 001 (revision, sequence and state in one call); `tests/test_sys/test_share.py::test_5_8_the_end_of_the_match_reaches_the_visitor` |
| `SYS-SERVER-12` | `tests/test_sys/test_requirements.py::test_server_12_an_event_too_large_is_refused`; the rate limit is not tested |
| `SYS-SERVER-13` | `tests/test_sys/test_requirements.py::test_share_01_a_point_reaches_the_follower_within_3_seconds`; spike `supabase/spike/latency.html` (2026-12-11) |
| `SYS-SERVER-14` | `tests/test_sys/test_secrets.py::test_server_14_no_secret_in_the_repository` |
| `SYS-SERVER-18` | pgTAP files 001 to 026, one per migration, green on the test project (`tests/test_sys/test_database.py::test_0b_every_pgtap_check_passes_on_the_test_project`) |
| `SYS-SERVER-19` | pgTAP 007 and 013 (queue, recipients, kinds); `tests/test_sys/test_notifications.py::test_12_one_notification_only_for_the_followed_team_and_the_switch_on` (base); delivery by the push service: by hand (SYS-MANUAL-TESTS §3, §6), not yet installed on the test project |
| `SYS-SERVER-20` | pgTAP `017_health.test.sql` (16 checks: reports kept as code only, unknown code as OTHER, 50 a day, visitors and club admins refused, the alerts and the rows named, DB_SIZE from the limit); `tests/unit/sync-client.test.js` (a set-aside event reported once, again after a new refusal, a failed report harmless); `tests/admin/test_console.py` (screen « Santé ») |
| `SYS-SERVER-21` | pgTAP `019_club_media.test.sql` (14 checks with 041: private bucket, logo set, player and team photos refused, path of another club and unknown kind refused, the console and a coach read the logo and no photo, a coach cannot write, outsiders and visitors refused, old path returned and logo cleared); `tests/admin/test_admin_media.py`; `tests/coach/test_match_mvp.py::test_m4b_the_card_takes_the_club_logo_from_the_server_never_a_photo_and_keeps_it_offline` |
| `SYS-SERVER-22` | pgTAP `020_planned_matches.test.sql` (18 checks: the administrator and the coach plan and change, trimmed opponent, list by date with team names, empty opponent, unknown state and team of another club refused, the scorer reads but does not plan nor reads the console list, cancelled and far matches left out, link once, again harmless, another match refused, a linked match no longer offered, outsiders and visitors refused); `tests/admin/test_admin_calendar.py`; `tests/setup/test_planned_match.py` |
| `SYS-SERVER-23` | pgTAP `021_match_summaries.test.sql` (15 checks: no summary during the match, the end keeps opponent, sets and points, the MVP chosen after the end with the first name only, changed to the whole team then to none, incomplete or unknown MVP not shown, the table and the rebuild closed to the accounts, nothing while the club is not listed, the public result of a public team without the match in progress, nothing for a team by link, home and competition from the linked planned match) |
| `SYS-SERVER-24` | pgTAP `022_public_addresses.test.sql` (17 checks: address from the name, « -2 » for a second club or team, the same team address in another club, fallback, length, kept on rename, console settings, nothing for an unlisted club, read back by slug in any case and by the older id, public team only, club page with the slugs) |
| `SYS-SERVER-25` | pgTAP `023_club_page_v2.test.sql` (14 checks: no file and no page of an unlisted club, the logo and nothing else once listed, logo path, three matches to come without the far one nor the team by link, cancelled and postponed marked, next match skipping the cancelled one, gym, team name, one result of the season with the MVP in public form and the opponent, next match of each team, team by link out) |
| `SYS-SERVER-26` | pgTAP `024_publication_controls.test.sql` (19 checks: published at the end by default with « Système » in the log, rule logged with the name, waiting result off both pages, published, MVP withdrawn on both pages and seen by the console, result withdrawn, log order and before, unknown action or rule refused, no console for another account, log not readable, 12 months) |
| `SYS-SERVER-27` | pgTAP `025_follow_club.test.sql` (10 checks: guest refused, state before and after, unlisted club refused, twice is fine, only the public teams, one subscription for the whole club, a team made public later followed, not by other accounts); pgTAP `026_public_logo_policy.test.sql` for `-25` (6 checks: a guest and a signed-in stranger read the bucket without error, nothing while not listed, then the logo only, another file not public) |
| `SYS-SERVER-28` | pgTAP `042_staff.test.sql` (26 checks: invitation with trimmed name and small-letter address, wrong address, missing name, member refused, greeting; renewed link replaces the old one; another account refused, the invited one joins as administrator with the name; a coach reads, moves a player, creates, renames, deletes and invites nothing; a scorer reads only; a stranger reads nothing; the creator names himself) |
| `SYS-SERVER-29` | pgTAP `043_staff_teams.test.sql` (26 checks: teams given, team of another club refused, listed in the staff; the administrator sees every team and match; a coach reads his team, its players and the player without team, not the membership of another team; adds a player without team, cannot take a player of another team, put one in or take one out of a team not his; reads the matches of his team only, not the planned matches of another, cannot plan or delete them, plans one of his team; cannot give himself a team; a scorer sees his team, a coach without team none; an invitation keeps the teams of the club and gives them when accepted; a deleted team leaves the staff); `020`, `038` and `042` give the team to their coach |
| `SYS-SERVER-30` | pgTAP `044_staff_teams_app.test.sql` (18 checks: the administrator reads every match and event and still creates a team by naming it; a coach reads the matches and events of his team and his own match, the console list too, names his team, not another nor a new name, sees the planned matches of his team only and cannot link another; a scorer reads the matches of his team, no event, links a planned match of his team; a coach without team reads no match; a refused name changes and creates nothing); `002` and `020` give the team to their coach and scorer |
| `SYS-SERVER-31` | pgTAP `045_club_owner.test.sql` (26 checks: the creator is the main administrator; the offer is made only by him, only to an administrator, accepted only by the person offered; nothing changes before; he cannot be removed, demoted or leave; the offer is declined; a member leaves; a club without main administrator is claimed once) |
| `SYS-SERVER-32` | pgTAP `046_invitation_welcome.test.sql` (9 checks: club, city, role, inviter by name, teams of a coach, first name; an administrator gets no list nor inviter; an outsider reads nothing) |
| `SYS-SERVER-33` | pgTAP `047_invitation_decision.test.sql` (12 checks: preview, nothing joined, another address refused, refusal, a refused invitation not accepted, state DECLINED, shown in the Staff list, sent again then accepted); `tests/test_sys/test_invitations.py` (end to end on the test project) |
| `SYS-SERVER-34` | pgTAP `048_club_followers.test.sql` (7 checks: the list, the display name, the whole club, a team, who follows nothing, a coach and an outsider read nothing) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-11 | Draft extracted from SYS-SYNC 1.4.4; profile on the managed backend. |
| 0.2 – 0.6 | 2026-12-11 – 12 | Slices A1 to A3 and D1, D2: migrations 001 to 007, realtime choice and measures. |
| 0.7 | 2026-12-13 | TEST_SYS traces `-03`, `-05`, `-12`, `-13`, `-14`, `-15`, `-17`. |
| 0.8 – 0.14 | 2026-12-17 – 18 | Migrations 009 to 014 (video, privacy, notify from a link, invitation kit, directory and final result, admin console); `apply-remote.mjs`; test data cleanup by `tests/test_sys/db.mjs cleanup`. |
| 1.0 | 2026-12-20 | The built part moves to `docs/specs/` with status Current: `-01`, `-03`, `-05`, `-06`, `-12` to `-15`, `-17`, rewritten to match the code; new `-18` (migrations and their tests) and `-19` (notification queue). The target (`-02`, `-04`, `-07` to `-11`, `-16`, event engine, projections, statistics, API, observability) stays in `docs/archive/future-specs/SYS-SERVER-NEXT.md`. |
| 1.1 | 2026-12-21 | Migration 015 (storage quota per club, SYS-SHARE-27) and its pgTAP file. |
| 1.2 | 2026-12-21 | Migration 016 (version of the filming authorization, UI-SPECTATOR-VIDEO-24) and its pgTAP file. |
| 1.3 | 2026-12-21 | Basic monitoring (`-20`): migration 017, its pgTAP file, the report of the devices, the nightly check. |
| 1.4 | 2026-12-21 | Migration 018 (a notification claimed before it is sent) and its pgTAP file; `notify-match-start` hardened. |
| 1.5 | 2026-12-22 | Migration 019 (logo and photos of the MVP card in a private bucket, consent) and its pgTAP file (`-21`). |
| 1.6 | 2026-12-22 | Migration 020 (planned matches) and its pgTAP file (`-22`). |
| 1.7 | 2026-12-22 | Migration 021 (public summary of a finished match, MVP in public form, results of a public team) and its pgTAP file (`-23`). |
| 1.8 | 2026-12-22 | Migration 022 (stable public addresses of clubs and teams) and its pgTAP file (`-24`). |
| 1.9 | 2026-12-22 | Migration 023 (club page v2: public logo, next match, matches to come, results) and its pgTAP file (`-25`). |
| 1.10 | 2026-12-22 | Migration 024 (publication controls and log) and its pgTAP file (`-26`); pgTAP files 001 to 025. |
| 1.11 | 2026-12-22 | Migration 025 (follow a club without a team) and its pgTAP file (`-27`); pgTAP files 001 to 025. |
| 1.12 | 2026-12-22 | Migration 026: the public logo policy of 023 checked through a security definer function (a guest read failed, `-25`); pgTAP files 001 to 026. |
| 1.13 | 2026-12-25 | Migration 040: default storage quota of a club 100 matches (was 200), and its pgTAP file. |
| 1.14 | 2026-12-26 | Migration 041: no photo of a team or a player, the logo of the club only (`-21`); pgTAP 019 brought in step. |
| 1.15 | 2026-12-26 | Migration 042: staff of a club, invitation by name, address and role, rights of the coach and the scorer (`-28`), and its pgTAP file. |
| 1.16 | 2026-12-26 | Migration 043: a coach or a scorer attached to his teams (`-29`), and its pgTAP file. |
| 1.17 | 2026-12-26 | Migration 044: the app follows the teams of the staff (`-30`), and its pgTAP file. |
| 1.18 | 2026-12-27 | Migration 045: main administrator, transfer with acceptance, leaving the Staff (`-31`), and its pgTAP file. |
| 1.19 | 2026-12-27 | Migration 046: welcome of a new member (`-32`), and its pgTAP file. |
| 1.20 | 2026-12-27 | Migration 047: answer to an invitation (`-33`), and its pgTAP file. |
| 1.21 | 2026-12-27 | Migration 048: people who follow the club (`-34`), and its pgTAP file. |
