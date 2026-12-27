# SYS-OFFICIAL — Official FFVolley calendar and standings

| Field | Value |
|---|---|
| Spec ID | `SYS-OFFICIAL` |
| Status | Current |
| Version | 1.5 |
| Applies to | Volley Horizon v1.29.0+ |
| Last review | 2026-12-27 |
| Source of truth | `supabase/migrations/027_official_calendar.sql`, `js/ffv-parser.js` (`window.VolleyFfv`), `supabase/official-sync-core.mjs`, `supabase/official-sync.mjs`, `.github/workflows/official-sync.yml`, `js/admin-official.js` and `js/admin-page-calendar.js` (console), `js/spectator-team-page.js` and `js/spectator-clubs.js` (public team page), `css/spectator-clubs.css`, `css/admin.css` |
| Related specs | SYS-SERVER (database, migrations), UI-ADMIN (console, calendar of the club), UI-SPECTATOR (club and team pages, UI-SPECTATOR-22), SYS-SEC, SYS-I18N |

Prepared from the external « Official Competition Sync » v1.2 and decided by the product owner on 2026-12-23 (D1–D8,
standings board variant B « feuille imprimée punaisée »). The preparation note with the phase 0 facts and the draft
letter to the FFVB is `docs/archive/future-specs/OFFICIAL-CALENDAR.md` on the branch where it was written.

## 1. Purpose

A club whose team plays an official FFVolley competition pastes, once, the address of the official calendar page of
its pool. Volley Horizon then shows the official matches of the team (dates, times, gyms, postponed or cancelled) and
the official standings on the public team page, without anyone typing them again.

## 2. Scope

- In scope: the link in the console team sheet, its checking, the choice of the club team among the teams of the pool,
  the server job that reads the page, the import into the planned matches, the standings snapshot, the standings
  sheet on the wall and the CLASSEMENT tab, « heure à confirmer » and the source line.
- Out of scope (v1): notifications when an official time changes (D7), an .ics file, other federations, the scores of
  the federation page as results (the results stay those captured in Volley Horizon), referees and licensees (D8).

## 3. Definitions

- Official page: `https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=…&codent=…&poule=…`, server HTML in
  windows-1252 with the standings and every match of the pool.
- Official code: the stable code of a match on that page, such as `PMAA006` (pool, A/R for « aller »/« retour », number).
- Source: the official page linked to one team of the club (`official_sources`), in one of four states: PENDING
  (waiting for the first reading), TO_CONFIRM (teams read, the administrator chooses), VERIFIED (imported), ERROR (the
  first reading failed).
- Job: `supabase/official-sync.mjs`, run by GitHub Actions once a week, on Sunday evening (19:00 UTC), and by hand for the first reading of a page; never the browser.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-OFFICIAL-01` | No page of the federation is read without its written consent: the job reads nothing unless the variable `FFVB_PERMISSION` is `granted`, and the workflow does not run without it. The request letter is prepared; the product owner sends it. | FFVB legal notice (prior express authorisation), 2026-12-23 |
| `SYS-OFFICIAL-02` | The console team sheet has « Compétition officielle (FFVolley) » with an optional address field. « Vérifier le lien » first checks the address in the browser (`VolleyFfv.checkUrl`): an address that is not https/http, not `www.ffvbbeach.org`, with a login or another port, not the calendar page, or without a season `AAAA/AAAA`, an entity and a pool, is explained under the field and never sent. The address is rebuilt from its parts on https before it is stored; the server checks it again. | Spec v1.2 §4; SYS-SEC |
| `SYS-OFFICIAL-03` | Only the administrator of the club (or of the platform) adds, replaces, confirms, refreshes or removes an official page. A new address starts again from PENDING and drops the standings. | SYS-SHARE (rights) |
| `SYS-OFFICIAL-04` | After the first reading the console proposes the teams of the pool; the administrator picks the club team and confirms. Only a name read on the page is accepted. Nothing is public before this confirmation. | Spec v1.2 §4 (confirm the mapping) |
| `SYS-OFFICIAL-05` | The job reads one page at a time with 2 s between pages, follows no redirection, accepts HTML only, 1 MB and 15 s at most, and sends a generic user agent. A source is read when asked for, or when it was not read for 6 days (once a week on Sunday evening, decision of 2026-12-23, migration 031); the first reading of a newly linked page is run by hand from the workflow, and « Mettre à jour » waits for the next run. | D3, D4; SYS-SEC |
| `SYS-OFFICIAL-06` | The import keeps one planned match per official code: a new code adds a match, a changed date, time, opponent, gym or state changes it, a code missing from one reading is kept, a match already captured is never changed. Postponed and cancelled are read from the row. A time 00:00 or missing is stored as « heure à confirmer » (`time_tbc`). | Spec v1.2 §7, §10; D2 |
| `SYS-OFFICIAL-07` | The standings are stored as read, in the official order (never sorted again, never computed from Volley Horizon data): position, team, points, played, won, lost (a blank won or lost cell, the site's way of writing 0, is read as 0). They are replaced by each successful reading; a reading without standings keeps the last ones. | D5 |
| `SYS-OFFICIAL-08` | A failed reading records a short code (redirection, HTTP status, not HTML, too large, unreachable, team not found, nothing read), never the page; the console says it in words. « Mettre à jour » asks for a reading at most once every 10 minutes. Removing the link keeps the imported matches as ordinary planned matches. | Spec v1.2 §9, §11 |
| `SYS-OFFICIAL-09` | Referees, players and licensees of the federation page are never read nor stored; only teams, dates, times, gyms, states, codes and the standings. | D8; privacy |
| `SYS-OFFICIAL-10` | On the public wall of a team whose page is confirmed, the standings sheet (variant B: white printed sheet, red pin, blue header, the team row in gold) shows five rows around the team, the pool, « Source FFVolley · date » and « Classement complet › ». The whole sheet is one button to the CLASSEMENT tab. On a phone it slides right after the poster and the hint says « glisse pour voir le classement et les MVP »; on a wide screen it heads the right column. The wall itself does not change. | Product owner, variant B (2026-12-23); spec v1.2 « preserve existing wall » |
| `SYS-OFFICIAL-11` | The CLASSEMENT tab lists every row in the official order with #, Équipe, Pts, J, G, P, the team row marked (`aria-current`), and the source with its date; data older than 8 days say so. When the standings cannot be read the wall shows « Classement indisponible », not a button, and never an invented rank. A team without an official page has neither sheet nor tab. | Spec v1.2 « Official standings integration » |
| `SYS-OFFICIAL-12` | An official match shows « heure à confirmer » instead of a time when the federation has not given it, on the poster and in the calendar, and « Source officielle FFVolley » on the poster (« FFVolley » in the calendar line). | Spec v1.2 §11 |
| `SYS-OFFICIAL-13` | The competition of an imported match is the short name of the pool (`VolleyFfv.shortPool`): the level written out (Pré-Nationale, Nationale 3, Élite, Régionale 2, Départementale), M or F, « · Poule A »; « PMA - CHAMPIONNAT PRE NATIONAL MASCULIN POULE A » becomes « Pré-Nationale M · Poule A ». An unknown level gives the pool code. The full label stays above the standings. | Product owner, 1 A (2026-12-23), after a real pool page |
| `SYS-OFFICIAL-14` | Team and gym names written in capitals only are shown in capitals and small letters (`VolleyFfv.niceName`): each word starts with a capital, the small words (de, la, du, des, et…) stay small, acronyms (VB, AS, V.B., ASPTT…) and words with digits stay as written; a name with small letters is kept. Only the case changes, so the team row is still found. | Product owner, 3 B (2026-12-23) |
| `SYS-OFFICIAL-15` | The score in sets of a played official match is kept (`official_sets_for`, `official_sets_against`). The results of the team and of the club show the official results of the season among the captured ones, newest first, with GAGNÉ/PERDU, the side and « FFVolley », without sets detail nor MVP (the federation does not give them). A match captured in the app wins: an official result linked to a match, or on the same day as a published result of the team, is not shown. | Product owner, 2 A (2026-12-23) |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Consent not received | The workflow does not start; run by hand, the script says « désactivé » and reads nothing. Sources stay PENDING. |
| First reading fails | State ERROR with the code; the console says why; the administrator may change the address. |
| A later reading fails | The source stays VERIFIED, the public data stay as they were, the console shows « dernière lecture en échec ». |
| The team disappears from the page | Code TEAM_NOT_FOUND; nothing is imported, nothing is deleted. |
| Page without standings | The matches are imported; the last standings stay; with none ever read the wall says « Classement indisponible ». |
| Migration 027 not applied | The console hides the block (the call fails softly); the public pages ignore the new keys. |

## 6. Data

- `official_sources`: club, team (one source per team), address, season, pool, state, preview (pool label, team names),
  official team name, pool label, times of the request, of the last reading and of the last success, last error code.
- `official_standings`: source, position, team name, points, played, won, lost, time of the reading.
- `planned_matches` gains `source_id`, `official_code` (unique per source) and `time_tbc`.
- No grant on the tables; console functions for the administrator; job functions without grant (run by the owner of
  the database); `team_public_standings` and `club_public_page` (two keys more: `timeTbc`, `official`; and
  `teams[].standings`) for everyone.

## 7. Interface

- `VolleyFfv.checkUrl(url)`, `.decode(bytes, contentType)`, `.parse(html)`, `.forTeam(parsed, name)`, `.sameTeam(a, b)`.
- Console RPC: `save_official_source(team, url, season, pool)`, `confirm_official_team(team, name)`,
  `request_official_sync(team)`, `remove_official_source(team)`, `club_official_sources(club)`.
- Job RPC: `official_sources_due()`, `official_record_preview(source, label, teams)`,
  `official_apply(source, label, teams, fixtures, standings)`, `official_record_error(source, code)`.
- Public RPC: `team_public_standings(team)`.
- Workflow `Official calendar`: weekly (Sunday 19:00 UTC) and on demand; variable `FFVB_PERMISSION`, secret `OFFICIAL_SYNC_DB_URL`.

## 8. Accessibility and language

The standings sheet is a button with a spoken summary (« Classement … : équipe Ne. Voir le classement complet »); its
table is hidden from screen readers. The table of the CLASSEMENT tab has headers and marks the team row. Texts in
French and English (SYS-I18N); the smallest text is 11 px; the console field errors are announced (`role="alert"`).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-OFFICIAL-01` | Manual: run `node supabase/official-sync.mjs` without `FFVB_PERMISSION`: « désactivé », exit 0; the workflow has `if: vars.FFVB_PERMISSION == 'granted'` |
| `SYS-OFFICIAL-02` | `tests/unit/ffv-parser.test.js` « checkUrl keeps an official calendar address and rebuilds it on https », « checkUrl refuses another site, another page, a login in the address and a bad season »; `tests/admin/test_admin_official.py::test_a_wrong_address_is_explained_and_never_sent`; `supabase/tests/database/027_official_calendar.test.sql` (another site refused) |
| `SYS-OFFICIAL-03`, `-04` | `supabase/tests/database/027_official_calendar.test.sql` (stranger refused, teams to confirm, unknown name refused, nothing public before); `tests/admin/test_admin_official.py::test_link_confirm_the_team_update_then_remove` |
| `SYS-OFFICIAL-05` | `supabase/tests/database/031_official_weekly.test.sql` (not due after 3 days, due after 7 days, due at once when asked for); `tests/unit/official-sync.test.js` « a page not confirmed yet: the teams of the pool are recorded for the administrator », « pages are read one at a time with a pause between them », « an address that is not an official calendar is never fetched »; `supabase/tests/database/027_official_calendar.test.sql` (the job sees the source) |
| `SYS-OFFICIAL-06` | `tests/unit/ffv-parser.test.js` « parse: a played match, a match without time, postponed and cancelled »; `supabase/tests/database/027_official_calendar.test.sql` (added, changed, kept, time known) |
| `SYS-OFFICIAL-07` | `tests/unit/ffv-parser.test.js` « parse: the pool label, the standings in the official order, the matches with their code »; `tests/unit/official-sync.test.js` « a confirmed page: the matches of the team and the standings with its row marked »; `supabase/tests/database/027_official_calendar.test.sql` (official order) |
| `SYS-OFFICIAL-08` | `tests/unit/official-sync.test.js` « failures are short codes: redirection, error status, not HTML, too large, unreachable, team not on the page »; `tests/admin/test_admin_official.py::test_a_failed_first_reading_says_why`; `supabase/tests/database/027_official_calendar.test.sql` (TOO_SOON, removal keeps the matches) |
| `SYS-OFFICIAL-09` | `tests/unit/ffv-parser.test.js` « the referees are never read » |
| `SYS-OFFICIAL-10` | `tests/spectator/test_team_standings.py::test_the_sheet_on_the_wall_shows_five_rows_around_the_team_and_opens_the_full_standings`, `::test_on_an_iphone_the_sheet_follows_the_poster_without_widening_the_page` |
| `SYS-OFFICIAL-11` | `supabase/tests/database/031_official_weekly.test.sql` (stale after 8 days, not at 5); `tests/spectator/test_team_standings.py::test_unavailable_standings_say_so_and_are_not_a_button`, `::test_a_team_without_an_official_page_has_no_sheet_nor_tab` |
| `SYS-OFFICIAL-12` | `tests/spectator/test_team_standings.py::test_an_official_match_without_time_says_time_to_be_confirmed` |
| `SYS-OFFICIAL-13` | `tests/unit/ffv-parser.test.js` « shortPool: the level written out, the sex and the pool; the code when the level is not recognised », « forTeam: names in capitals come out readable, each fixture carries the short pool name »; `supabase/tests/database/027_official_calendar.test.sql` (short pool name kept) |
| `SYS-OFFICIAL-14` | `tests/unit/ffv-parser.test.js` « niceName: capitals and small letters, acronyms and small words kept, mixed names untouched », « forTeam: names in capitals come out readable, each fixture carries the short pool name » |
| `SYS-OFFICIAL-15` | `supabase/tests/database/027_official_calendar.test.sql` (played match with its score, in the results of the team and of the club page); `tests/spectator/test_team_standings.py::test_an_official_result_is_in_the_results_with_its_score_and_the_source_without_sets_nor_mvp` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-23 | First version: slices CO1 to CO5 built (migration 027, page reader, job switched off until the FFVB consent, console block, standings sheet variant B and CLASSEMENT tab, « heure à confirmer »). |
| 1.1 | 2026-12-23 | -07: a blank won or lost cell is read as 0 (seen on a real pool page: the last team showed no won count). |
| 1.2 | 2026-12-23 | -13 short pool name, -14 names in capitals and small letters, -15 official results in the results (choices 1 A, 2 A, 3 B). |
| 1.3 | 2026-12-23 | Reading once a week on Sunday evening (6 days, standings stale after 8 days), first reading by hand (-05, -11, migration 031). |
| 1.4 | 2026-12-27 | Lot C2 review (audit 2026-12-27), against the diff of its sources since 2026-12-23: js/admin-official.js only says « vous »; no line of js/admin.js or css/admin.css about the official page changed (the console changes of that period are UI-ADMIN). No requirement changes. |
| 1.5 | 2026-12-27 | Audit lot E: the official page of a team moved from js/admin.js to js/admin-page-calendar.js, code unchanged. |
