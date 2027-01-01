# SYS-SEC — Security and data integrity

| Field | Value |
|---|---|
| Spec ID | `SYS-SEC` |
| Status | Current |
| Version | 1.11 |
| Applies to | VollEYes v1.28.0 |
| Last review | 2027-01-01 |
| Source of truth | `js/shared-dom.js` (`VolleyDom.esc`), `statistics/adapter.js` (`validate`), `match-hub.js` (import, `safeName`), `js/index-navigation-new-match.js` (`fileName`), `js/shared-domain.js` (`readStored`), `js/admin-page-clubs.js` (club sheet), `js/spectator-clubs.js` (club page) |
| Related specs | SYS-JSON (validation rules), SYS-DATA, SYS-I18N-09, UI-LIBRARY (import), UI-TEAMS (CSV import) |

## 1. Purpose

Defines how VollEYes protects the user and the data: text from files or from other users never runs as code, an
imported document is checked before use, and a damaged or unexpected value never corrupts the active match.

## 2. Scope

- In scope: HTML escaping, document import, generated files, absence of network and of dynamic code.
- Out of scope: device security and browser storage protection (handled by the platform).

## 3. Definitions

- Untrusted text: any value that does not come from the application code: team, player and match names, imported
  files (JSON, CSV), stored values.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-SEC-01` | Every untrusted value inserted with `innerHTML` or `insertAdjacentHTML` goes through `VolleyDom.esc()`, which escapes `&`, `<`, `>`, `"` and `'`; otherwise the value is set with `textContent` or as an attribute through the DOM API. | OWASP XSS prevention |
| `SYS-SEC-02` | The application never evaluates text as code (no `eval`, `new Function`, string timers, or inline handlers built from data). | OWASP |
| `SYS-SEC-03` | The application loads no script from another origin: the server client `vendor/supabase/supabase.js` is served with the app. The only third-party content is the Twitch player of a match video, in a frame, after the spectator accepts it (UI-SPECTATOR-VIDEO). Data goes over the network only to the server of the configuration, with an account or a share link (SYS-DATA-01, SYS-SHARE), and to the push service of the browser when a supporter turns the alert on. The only third-party code, the speech engine `vendor/vosk/vosk.js` and its French model, is served with the app and runs in the page; the microphone is used only while the push-to-talk is held and no audio leaves the device or is kept (UI-CAPTURE-VOICE-10). | Privacy |
| `SYS-SEC-04` | An imported match document is validated (SYS-JSON-14, -15) before anything is stored; an invalid document is refused with its reasons and changes nothing. | Data integrity |
| `SYS-SEC-05` | Importing a match whose identifier already exists asks the user to open the existing match or import a copy; it never silently replaces a stored match. | Data integrity |
| `SYS-SEC-06` | Viewing a document (Coach View, Spectator View, reports) never modifies the active match (SYS-ARCH-07). | Data integrity |
| `SYS-SEC-07` | An unreadable stored value falls back to its default without stopping the application, and is reported in the console (SYS-DATA-06). | Robustness |
| `SYS-SEC-08` | Generated files are built in the browser (`Blob`) and their names keep only safe characters (letters, digits, `_`, `-`). | Robustness |
| `SYS-SEC-09` | A file import accepts `.json` files only, of 10 MB at most, and rejects any object key `__proto__`, `prototype` or `constructor` at any depth (« Les clés d’objet non sûres sont interdites. »). | OWASP (prototype pollution) |
| `SYS-SEC-10` | A share, supporter or notification link may carry a project and a publishable key for a device never set up; only the project of the build (`js/sync-config.js`, `window.VolleySyncHome`) is accepted. A link naming another project neither configures the device nor reads anything (audit D1, 2026-12-19). | Phishing |
| `SYS-SEC-11` | A malformed value in a link (a lone « % ») is ignored; the rest of the link still works and no module stops. | Robustness |
| `SYS-SEC-12` | The CSV export of the admin console prefixes with « ' » a text cell that starts with `=`, `+`, `-`, `@`, a tab or a return, so that a spreadsheet shows it as text; a plain number (`-3`, `+2,5 %`) stays a number. | CSV injection (OWASP) |
| `SYS-SEC-13` | A web address that comes from data (the web site of a club) becomes a link only when it starts with `http://` or `https://`; any other value (`javascript:` …) is shown as not given, in the console club sheet and on the public club page, even though the base refuses it (migration 028). | OWASP XSS; audit of 2026-12-27, lot G |
| `SYS-SEC-14` | **Content-Security-Policy on every page** (application and site): scripts come only from the site (`script-src 'self'`, plus `'wasm-unsafe-eval'` for the voice engine): no inline script, no inline handler, no eval; `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`; the only outside frame is the Twitch player and the only outside connection the Supabase project. The page scripts live in `js/page-*.js`, `js/i18n-apply.js`, `site/site*.js`. | OWASP, product owner 2026-12-31 |
| `SYS-SEC-15` | **Isolation of the data** (product owner 2026-12-31: « un club ne peut en aucun cas voir les données d'un autre club »; « un particulier ne peut voir que ses données, les données publiques ou celles des clubs qu'il suit »): the administrator of a club reads no row of another club, no function taking a club answers about another club, a supporter reads nothing of a club he does not follow, a person reads no row of another person. Tested on every table and every function that takes a club, so a new one is covered without a change of the test. | Product owner |
| `SYS-SEC-16` | **Surface without an account**: a visitor has no right on any table or view and can call only the 16 reviewed public functions (`club_directory`, `club_public_page`, `invitation_info`, `is_public_club_logo`, `public_address`, `public_match`, `public_notify_target`, `request_club`, `share_notify_target`, `shared_club_live`, `shared_club_match`, `shared_match`, `signup_confirmed`, `subscription_club`, `team_public_results`, `team_public_standings`); the only one that writes, `request_club`, is capped (3 a day per address, 200 an hour, 1000 a day). A new one fails the tests until it is reviewed and added; migration 053 removed the right of anon on every other function (the default privileges of the project grant each new function to anon). | OWASP API Security |
| `SYS-SEC-17` | **Static guards of the rights**: every table of the migrations enables row level security, every `security definer` function sets its `search_path`, no migration grants a table to `anon`. | Supabase security advisor |
| `SYS-SEC-18` | **Supply chain**: every GitHub Action is pinned to a full commit, every workflow declares its token rights and none uses `pull_request_target`; dependencies locked and audited in the CI (`npm audit --audit-level=moderate`), updated weekly by Dependabot (`.github/dependabot.yml`); CodeQL on every change and every week (`.github/workflows/codeql.yml`); `SECURITY.md` gives the private way to report a flaw. | OpenSSF Scorecard |
| `SYS-SEC-19` | **Backup of the database** (product owner 2026-12-31: « mets en place la sauvegarde de la base », Cloudflare R2 in the EU, 30 days): every night `.github/workflows/backup.yml` dumps the schemas `public`, `auth` and `storage`, restores the dump into an empty Postgres and compares the row count of every table, read in the same snapshot as the dump, which must be equal (a backup that does not restore fails the run), encrypts it with age for the owner's public key (the private key never enters the repository nor the CI), stores it with a manifest of counts on R2 in the EU jurisdiction and deletes the backups older than 30 days (and a lifecycle rule of the bucket does the same). A pull request runs the dump and the check only and stores nothing. Setup and restoration: `docs/BACKUP.md`. | Product owner, RGPD art. 32 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Player named `<img src=x onerror=…>` | Shown as text on every screen (`SYS-SEC-01`). |
| JSON file that is not a match | Refused: « Format non reconnu… » (SYS-JSON-01). |
| Corrupted stored match | Default empty state; console warning naming the key. |

## 6. Data

No data of its own. Applies to every storage key (SYS-DATA) and document (SYS-JSON).

## 7. Interface

`VolleyDom.esc(value)`; `VolleyStatsAdapter.validate(document)`; `VolleyDomain.readStored(key, fallback)`.

## 8. Accessibility and language

Not applicable. Refusal reasons are translated (`adapter.*`, `library.*` keys).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-SEC-01` | `tests/shared/test_html_escaping.py::test_capture_screen_escapes_names`, `::test_coach_view_escapes_names`, `::test_match_library_escapes_imported_names`, `::test_spectator_view_escapes_names` |
| `SYS-SEC-02` | Manual review: search the sources for `eval(`, `new Function`, `setTimeout('` (none) |
| `SYS-SEC-03` | `tests/shared/test_csp.py` and the CSP guard of `tests/unit/security-guards.test.js` (`script-src 'self'` on every page: a script of another origin is refused); manual review of the network calls: the network calls are the supabase-js client (`js/sync-*.js`, `js/supporter.js`, `js/spectator-*.js`), the push subscription (`js/push.js`) and the service worker cache (`sw.js`); the Twitch frame only after consent (`tests/spectator/test_video.py`) |
| `SYS-SEC-04`, `-05` | `tests/library/test_match_library.py::test_import_validation_duplicate_and_read_only_metadata_remain_available`; `tests/unit/adapter.test.js` « rejects malformed documents with a reason » |
| `SYS-SEC-06` | `tests/library/test_match_library.py::test_selected_match_actions_keep_coach_spectator_and_reports_routes` |
| `SYS-SEC-07` | `tests/unit/storage.test.js` « returns the fallback for corrupted JSON and reports the key » |
| `SYS-SEC-08` | `tests/capture/test_capture_regressions.py::test_set_end_lock_undo_next_set_and_exports` (downloaded JSON file) |
| `SYS-SEC-09` | Manual: import a `.txt` file, a file over 10 MB and a JSON with a `__proto__` key; each is refused with its message |
| `SYS-SEC-10` | `tests/library/test_supporter.py::test_a_link_to_another_server_is_not_taken_as_the_configuration`; `tests/spectator/test_share_link.py::test_a_link_to_another_server_reads_nothing` |
| `SYS-SEC-11` | `tests/spectator/test_share_link.py::test_a_lone_percent_in_the_link_is_ignored_and_the_match_still_opens`; `tests/library/test_supporter.py::test_a_lone_percent_in_the_link_does_not_stop_the_supporter_module` |
| `SYS-SEC-12` | `tests/unit/admin-model.test.js` « console C1: a name that starts like a formula is exported as text, a number stays a number » |
| `SYS-SEC-13` | `tests/admin/test_admin_create_more.py::test_a_web_address_that_is_not_http_is_never_a_link`, `tests/spectator/test_club_identity.py::test_an_address_that_is_not_http_is_never_a_link` |
| `SYS-SEC-14` | `tests/shared/test_csp.py` (every page under its enforced policy, voice engine kept, injected script refused); `tests/unit/security-guards.test.js` « every page has a strict Content-Security-Policy », « no page runs an inline script or an inline event handler » |
| `SYS-SEC-15` | `supabase/tests/database/zz_isolation.test.sql` (assertions 1-8, CI job TEST_SYS database) |
| `SYS-SEC-16` | `supabase/tests/database/zz_isolation.test.sql` (assertions 9-10); `tests/unit/security-guards.test.js` « a visitor without an account can call only the reviewed functions », « no migration gives a visitor a right on a table » |
| `SYS-SEC-17` | `tests/unit/security-guards.test.js` « every table of the migrations has row level security enabled », « every security definer function fixes its search path » |
| `SYS-SEC-18` | `tests/unit/security-guards.test.js` « every GitHub action is pinned… », « every workflow declares its token rights… »; CI job `lint` (`npm audit`) |
| `SYS-SEC-19` | `tests/shared/test_backup.py`; each night the run of `.github/workflows/backup.yml` (restore check) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-27 | First version; gathers the escaping rule of `docs/ARCHITECTURE.md` and the import rules of the former Match Library spec. |
| 1.1 | 2026-11-30 | `-03`: the self-hosted speech engine and the microphone rule of the voice capture. |
| 1.2 | 2026-12-17 | `-03` corrected: the server of the configuration (account, share link), the push service and the Twitch player after consent are the network exchanges; no script from another origin. |
| 1.3 | 2026-12-19 | Audit: links accept only the project of the build (`-10`), a malformed link value is ignored (`-11`), the admin CSV export neutralises formulas (`-12`). |
| 1.4 | 2026-12-27 | Lot C review (audit 2026-12-27): SYS-SEC-13, a web address from data becomes a link only when it starts with http(s) (console club sheet, club page); the reviewer pass of lot G found no other injection in the 158 innerHTML writes. |
| 1.5 | 2026-12-27 | Audit lot E: one HTML escaping left, VolleyDom.esc (js/match-mvp.js no longer has its own); the club sheet moved to js/admin-page-clubs.js. |
| 1.6 | 2026-12-31 | Security pass of 2026-12-31 (product owner: « le facteur cyber sécurité est capital »): Content-Security-Policy on every page (`-14`), isolation of clubs and people tested on the database (`-15`), reviewed surface without an account (`-16`), static guards of the rights (`-17`), supply chain (`-18`). |
| 1.7 | 2026-12-31 | Migration 053: ten functions executable by anon without a grant (default privileges) closed; the list of the reviewed visitor functions is 16 (`-16`). |
| 1.8 | 2026-12-31 | SYS-SEC-03 verified by the CSP tests instead of a manual review of the script tags. |
| 1.9 | 2026-12-31 | Nightly backup of the database, checked by a restore, encrypted, on Cloudflare R2 (EU), kept 30 days (`-19`). |
| 1.10 | 2026-12-31 | The counts and the dump of the backup read one snapshot, the restored counts must be equal |
| 1.11 | 2027-01-01 | CodeQL cleanup: invite kit tab and size kept only from their lists, match id encoded in the supporter link, selector escaping, secret-key test split |
