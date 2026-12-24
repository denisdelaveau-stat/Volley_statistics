# UI-ADMIN — Administration web page: clubs, teams, players and memberships

| Field | Value |
|---|---|
| Spec ID | `UI-ADMIN` |
| Status | Current |
| Version | 2.5 |
| Applies to | Volley Horizon v1.29.0 (console C1, built 2026-12-18) |
| Last review | 2026-12-24 |
| Source of truth | `admin.html`, `css/admin.css`, `js/admin.js` (`window.VolleyAdmin`); server: `supabase/migrations/008_players.sql` (functions `admin_*`), `014_admin_console.sql` (platform reads), `019_club_media.sql` (logo and photos); `js/admin-media.js` (`window.VolleyAdminMedia`) |
| Related specs | [SYS-SERVER](SYS-SERVER.md) (migration 008, player model), [UI-TEAMS](UI-TEAMS.md), [SYS-SEC](SYS-SEC.md), [SYS-PWA](SYS-PWA.md); next steps: [`Backlog/APRES-1.0.md`](../../Backlog/APRES-1.0.md) §4 (slices C2 to C5 of the external spec FS-SPEC-ADMIN-001, aligned) |

## 1. Purpose

To let the administrator of a club (and the platform administrator) manage, from a web page on a computer, the teams of the
club, its players and the membership of each player in each team (position and number). It is the comfortable place for
bulk preparation; the capture of a match stays in the application.

## 2. Scope

- In scope: sign-in, choice of the club, list and search of the players, player sheet, board of the teams with drag and
  drop, creation / renaming / deletion of teams and players, messages of refusal. Since C1: overview, lists of clubs and
  teams with their detail, directory and team levels, sort, search and CSV, light theme, platform screens.
- Out of scope: members and invitations, coaches and scorers (C2), support role and audit log (C4), connection
  statistics (C5, after 1.0); the rule for
  minors (decided for later); the English interface (French only in this first version); the migration of the rosters
  already embedded in the matches (no migration, SYS-SERVER migration 008).

## 3. Definitions

- **Player**: one identity in a club (name), whatever the number of teams.
- **Membership**: the link of a player to a team with a position (R4, Po, C, Pa, L) and a number from 0 to 99. One current
  value, no history.
- **Administrator**: a club administrator for his clubs, or the platform administrator for every club (`can_manage_club`).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-ADMIN-01` | **Separate page.** The page `admin.html` is distinct from the application, installed in its cache (works from the cache, reads and writes need the network), and offers a « Retour à l'appli » link. | Product decision |
| `UI-ADMIN-02` | **Sign-in.** Without a session the page shows a form (e-mail, password); a wrong answer shows « E-mail ou mot de passe incorrect. » ; without configuration it says so. The page never asks for or stores a secret other than through the account of the application. | SYS-SEC |
| `UI-ADMIN-03` | **Club.** The administered clubs are listed by the server (`admin_clubs`); the first one is opened, a selector changes the club; an account without a club sees « Aucun club à administrer ». | SYS-SERVER |
| `UI-ADMIN-04` | **Players list.** The page lists the players of the club, each with his teams, positions and numbers; a search filters on the name or on a team name, two selectors on the team and on the position; the count is shown. | Product decision |
| `UI-ADMIN-05` | **Player sheet.** A click on a player opens a side sheet: rename, memberships (team, position, number, each saved on change), removal from a team, addition to a team not yet joined, deletion of the player after confirmation. After a save the sheet is drawn again with the answer of the server only if it is still open on that player: a sheet closed in the meantime stays closed. | Product decision |
| `UI-ADMIN-06` | **Board of the teams.** One column per team lists its players by number; a column « Joueurs du club » lists every player, with a search. Teams are created, renamed and deleted (confirmation; the players stay in the club). | Product decision |
| `UI-ADMIN-07` | **Drag and drop.** Dropping a player on a team adds him with the position he already has elsewhere (« R4 » for a new player) and the smallest free number from 1 to 99; a player already in the team or a full team shows a message; the sheet then lets the administrator correct the values. | Product decision |
| `UI-ADMIN-08` | **Server rules.** The rules are enforced by the server, never by the page alone: a number is unique in a team, a team name is unique in a club, a player belongs to one club, and only an administrator of the club (or the platform administrator) can read or write. A refusal shows a clear message (« Ce numéro est déjà pris dans cette équipe. », « Une équipe du club porte déjà ce nom. », « Élément introuvable ou accès refusé. ») and the page reloads the server state. | SYS-SEC, SYS-SERVER |
| `UI-ADMIN-10` | **Link from the Settings.** For the role ADMIN, the Settings show a card « Administration » with the button « ADMINISTRATION WEB » (`data-setting-admin`), a link to `admin.html`; the card is absent for the other roles. The role is a display choice only (`SYS-SHARE-30`): the page itself decides, by the server, what the account may administer. | Product decision |
| `UI-ADMIN-09` | **Feedback.** Every successful change shows a short confirmation; every refusal a message in red; the page keeps no copy of the data other than the last answer of the server. | Product decision |
| `UI-ADMIN-11` | **Console layout** (C1, mock-up C with the overview of B, 2026-12-18). PC only. The menu lists « Vue d’ensemble », « Clubs », « Équipes », « Composition » (the board of `-06`), « Joueurs », with their number of rows; « Coachs & marqueurs » and « Membres & invitations » stay greyed out (C2). The page opens on « Vue d’ensemble ». Clubs, Équipes, Joueurs and the platform screens are a list with its detail in a fixed column on the right (« Choisissez … » until a row is chosen); below 1200 px the detail goes under the list. Colours follow the system setting (dark or light theme). | FS-SPEC-ADMIN-001 §5.1, NFR-02 |
| `UI-ADMIN-12` | **Lists.** Every list has a search field over its shown columns (the focus stays while typing), sorting by a click on a column header (ascending, then descending, ▲ / ▼, `aria-sort`; numbers as numbers, text without case or accents, empty values last), the number of rows under it, and « ⬇ CSV » that downloads the rows and columns shown (UTF-8 with BOM, « ; » between cells, for Excel in French; the players file has one column per team with « #number position »). A row is chosen by a click or Entrée; ↑ and ↓ choose the next or the previous row and keep the focus; Échap closes the player sheet. | FS-SPEC-ADMIN-001 FR-LST-01 to -06, NFR-03 |
| `UI-ADMIN-13` | **Overview.** Five key figures (équipes, joueurs, abonnés, matchs, en direct), each opening its list when there is one; « D’où viennent les abonnés » (the seven channels of SYS-SHARE-45 and -48, a yellow bar each); « Points d’attention » (players without a team, a team without players, teams not followable, a club in the directory without a public team, public teams of a club not in the directory), each opening the list concerned, else « Rien à signaler. »; « Équipes les plus suivies » (six at most, with their level); « En direct » (the live matches of the club). A figure the account may not read shows « — » or « Réservé aux membres du club ». | FS-SPEC-ADMIN-001 §6.1 (without the scheduled matches) |
| `UI-ADMIN-14` | **Clubs.** The list of the clubs of the account (all of them for the platform administrator) with their city and « Annuaire » Oui / Non; choosing a club makes it the active club (as the selector of the menu). The detail: teams, players and subscribers, « Ville du club » and the switch « Apparaître dans l’annuaire » (it needs a city: « Indiquez la ville du club… »; a new city is saved when the field is left while the club is listed; a personal club gets a note instead), the teams with their level (a click opens the team), « + Nouvelle équipe ». | SYS-SHARE-47, UI-LIBRARY-29 |
| `UI-ADMIN-15` | **Équipes.** Columns Équipe, Niveau, Joueurs, Abonnés. The detail: players and subscribers, the three-position control « NON SUIVABLE · PAR LIEN · PUBLIQUE » (saved at once, with one sentence on what the level means), the roster by number with the position, « Composition › », « Renommer », « Supprimer » (confirmation; the players stay in the club). | SYS-SHARE-47 |
| `UI-ADMIN-16` | **Joueurs.** The list of `-04`, sortable by name or by number of teams; the player sheet of `-05` is the detail column (on « Composition » it still slides over the board). | `-04`, `-05` |
| `UI-ADMIN-17` | **Platform screens** (migration 014). For the platform administrator only (`admin_me`), a section « PLATEFORME » adds four read-only lists, newest first, with their detail and CSV: « Comptes » (e-mail, name, roles per club and platform, subscriptions, followed teams, devices, created, last sign-in), « Abonnés » (account, club, channel, followed teams, date), « Matchs » (date, club, team, match, state, score: sets and points of each set once ended, the current set while live; events, who recorded it), « Liens partagés » (date, type, club, match, author, state Actif / Expiré / Révoqué, expiry; never the token). « ↻ Actualiser » reads again. The platform administrator also reads and sets the directory, the levels and the subscribers per channel of every club. A club administrator never sees these screens and never learns who subscribed. | Product owner 2026-12-18 (« en tant qu’admin je veux avoir accès à toutes les informations de la database »); SYS-SHARE-50 |
| `UI-ADMIN-18` | **Santé** (variant B, product owner 2026-12-21; migration 017, SYS-SERVER-20). For the platform administrator only, « Santé » is the first entry of PLATEFORME, with an orange dot when the report holds an alert (the report is read once at sign-in). The screen « Santé du service »: « Contrôlé à HH:MM · N points à regarder » (or « rien à signaler ») and « ↻ Actualiser »; a table Contrôle · Valeur · Seuil · État with five rows: Taille de la base (« 132 Mo / 8,0 Go (2 %) », 80 % du forfait), Clubs proches du quota (≥ 80 % du quota), Notifications bloquées (en attente depuis 10 min), Directs sans nouvelles (rien depuis 2 h, « ouvrir le match › » opens it in « Matchs »), Refus de synchro (« N en 24 h · M en 7 jours », au moins 1 en 24 h); the state is « OK » (green) or « À REGARDER » (orange), and only a row to look at shows its detail under it. Under the table: points received in 24 h, notifications sent in 7 days, live matches. When the report cannot be read: « Rapport indisponible… », never a table. | SYS-SERVER-20 |
| `UI-ADMIN-20` | **Logo and photos of the MVP card** (product owner 2026-12-22, variant A: in the existing sheets; UI-COACH-MVP M4b). The detail of the club has « Logo du club · carte MVP », the detail of a team « Photo de l’équipe · carte MVP « Toute l’équipe » », the player sheet « Photo · carte MVP ». Each block: a preview (« Aucun logo » / « Aucune photo »), what the file should be, the state (« Logo enregistré », « Consentement donné le JJ/MM/AAAA ») and « Ajouter… » / « Remplacer », « Supprimer »; a file can also be dropped on the block. The lists of teams and players get a column « Photo » (✓ or —, also in the CSV) and the avatar of a player with a photo shows it. | Product owner, 2026-12-22 |
| `UI-ADMIN-21` | **Consent.** A photo of a player or a team is sent only once « Le joueur (ou ses parents s’il a moins de 15 ans) accepte… » / « Les joueurs sur la photo (ou leurs parents…) acceptent… » is ticked: until then the file button is greyed and disabled. With a photo already there, « Remplacer » first opens the box for the new photo. The server refuses a photo without consent (`CONSENT_NEEDED`) and keeps its date; the logo needs none. | Privacy (SYS-SHARE-26) |
| `UI-ADMIN-22` | **Checks before sending.** PNG, JPEG or WebP (an SVG logo is drawn into a PNG of 1024 px at most, so no SVG is stored), 5 MB at most, at least 1000 px high for a player, 1080 px wide for a team, 200 px for a logo; a refused file shows « Format non accepté… », « Fichier trop lourd : 5 Mo au maximum. » or « Image trop petite : … ». | Product |
| `UI-ADMIN-23` | **Storage.** The file goes to the private bucket `club-media` under the folder of the club, with a new name each time (`<club>/<logo\|team\|player>-<id>-<time>.<ext>`); `admin_set_media` records it and gives back the previous path, which is then removed from the bucket; « Supprimer » (confirmation) clears the record, then the file. A file refused by the server is removed at once. The previews use signed URLs valid one hour. | SYS-SERVER-21 |
| `UI-ADMIN-24` | **Calendrier page** (public pages P1, variant B of 2026-12-22). A menu entry « Calendrier » with the number of matches to come lists the planned matches of the club: date and time in the time of the club (France, whatever the computer), team, opponent with (DOM) or (EXT), competition, state (PRÉVU, REPORTÉ, ANNULÉ struck through). « À venir » (until 3 hours after the start) by date, or « Passés » the latest first; a team filter, a search, sorting and CSV as the other lists. | Product owner, 2026-12-22 |
| `UI-ADMIN-25` | **Planning a match.** « + Prévoir un match », or a row of the list, opens the form beside it: team, date, time, opponent (required, 80 characters), DOMICILE / EXTÉRIEUR, competition, gym « affichée en public » (120 characters), state. A missing opponent or an invalid date is said under the form and nothing is sent; « Enregistrer » calls `save_planned_match` and keeps the match open; « Supprimer » (confirmation) calls `delete_planned_match`. The coach and the administrator of the club plan (SYS-SERVER-22). | Product owner, 2026-12-22 |
| `UI-ADMIN-26` | **Next match in the team sheet** (variant C). Under the level, « Prochain match »: the first match to come that is not cancelled (date, opponent, place, gym and competition, state), or « Aucun match prévu. »; « Calendrier de l’équipe (n) › » opens the page filtered on the team. | Product owner, 2026-12-22 |
| `UI-ADMIN-27` | **Publication page** (public pages P6, variant A of 2026-12-22). For the administrator of the club (or of the platform) only, the menu shows « Publication » with the number of results waiting. Head « Publication · club · ce que la page publique montre », « ⬇ CSV ». The rule of the club « Résultats des matchs finis »: PUBLIÉS À LA FIN (default) or APRÈS MON ACCORD, saved at once, with « n en attente » or « Rien en attente ». Two tabs: « Résultats de la saison » and « Journal ». The results of the season (all teams) in a sortable list with search: date, team, opponent, score, MVP (struck through when withdrawn), « Page publique »: PUBLIÉ, EN ATTENTE, PUBLIÉ · MVP RETIRÉ or RETIRÉ. | SYS-SERVER-26 |
| `UI-ADMIN-28` | **Sheet of a result.** Team – opponent, date, score, points of each set; « Équipe non publique » when its team is not public; the state of the result and of its MVP; the buttons: « Publier » and « Ne pas publier » for a waiting result, « Retirer le résultat » for a published one, « Remettre en ligne » for a withdrawn one, « Retirer le MVP » / « Remettre le MVP » when the MVP is a player or the whole team; then its history (action, before → after, date, author). | SYS-SERVER-26 |
| `UI-ADMIN-29` | **Journal tab.** Every change of the last 12 months, latest first: date, author (« Système » for a result published or waiting at the end of a match), object, action, before → after; search, sort and CSV. | SYS-SERVER-26 |
| `UI-ADMIN-30` | **Create a club, a team, a player from the console** (migration 028). In a window with a form: « + Nouveau club » (name, full name, city, web site address starting with `http(s)://`, and the mandatory acceptance of the privacy policy, dated on the server; the club is not listed in the directory until its administrator decides), « + Nouvelle équipe » (name; the sheet of the team opens for its photo and its players) and « + Nouveau joueur » (name, team, position; the number is proposed; the sheet opens), from the club sheet or from the lists. An account without the right to create a club is told to ask the platform administrator (`FORBIDDEN`, SYS-SHARE-36); an account with no club sees « Créer mon club ». « Comptes » (platform): the column « Peut créer un club » and, in the detail, « Autoriser / Retirer le droit de créer un club » (`grant_club_creation`). The club sheet shows « Identité du club » (full name, web site) with « Enregistrer ». | SYS-SHARE-35, -36 |
| `UI-ADMIN-32` | **Licence number of a player** (migration 030). The player sheet has a « Numéro de licence » field with « Enregistrer la licence » (empty clears it; letters, digits, space, `.`, `/`, `-`, 30 characters at most). Only the administrators of the club read and change it (`player_licences`, `admin_set_player_licence`); no public function, card or share returns it. The photo of the player, with consent, was already in the sheet (`-20`). | SYS-SHARE-35 |
| `UI-ADMIN-33` | **Storage and quota of a club** (migration 015, platform administrator only). In the club sheet a block « Stockage des matchs » shows « used / quota matchs (n %) » and a field « Quota de matchs » (1 to 100 000) with « Enregistrer le quota » (`club_storage`, `admin_set_club_quota`); a club administrator does not see it and the server refuses him (`FORBIDDEN`). | SYS-SHARE-35, -36 |
| `UI-ADMIN-34` | **Help page and club guide**. `aide.html` (French and English, language switch that keeps the page visible) holds the official guide « Créer mon club » in six steps (request, approval e-mail, link and assistant, console, complete the club, first match), what others see, and what is coming. It is linked from the request page, the Settings of the app (`#homeHelp`), the sidebar of the console and the footer of the site, and cached by the service worker. | SYS-SHARE-35 |
| `UI-ADMIN-35` | **Wizard of the creation of a club** (variant A of 2026-12-24, `js/admin-wizard.js`). The link of the approval e-mail (`?bienvenue=1`) and any club without team that was not set up nor left for later open the wizard, full page, five steps with a progress bar: 1 identity (full name, web site), 2 first team (name and level NON SUIVABLE / PAR LIEN / PUBLIQUE), 3 players (name, position, number proposed, one after the other), 4 directory (city, « Apparaître dans l'annuaire »), 5 recap and password (8 characters, confirmed; `auth.updateUser`). Each step is saved when validated (the step is remembered on the device), a step is checked before it is saved, « Plus tard » leaves for the console without coming back by itself, « Création guidée » at the bottom of the menu opens it again. Touch targets of 44 px, fits an iPhone 13. | SYS-SHARE-35, -36 |
| `UI-ADMIN-31` | **Request to create a club** (migration 029, Backlog/CLUB-REQUEST.md). Public page `club-request.html` (entry « Créer mon club » of the site menu; French and English; no account): club name, city, e-mail of the club administrator, acceptance of the privacy policy; a hidden field catches robots; the fields are checked before sending; the server limits the rate (3 a day per e-mail, 200 an hour); the confirmation says that the request waits for the approval and that an e-mail with the link will come (no account to create at this stage). Console, platform section: « Demandes » with the count of the requests waiting in the menu, a list with the detail on the right, « Valider » (creates the club) and « Refuser… » (short reason kept in the console). The account that confirmed the e-mail of an approved request becomes the `ADMIN` of the club, at once or when it confirms its e-mail (no service key). **Approval e-mail (2026-12-24)**: « Valider » sends the person the e-mail « Magic Link » of Supabase (`VolleyAccount.sendInviteLink`, a client of its own in implicit flow, no service key, never the session of the administrator) with a link to `admin.html?bienvenue=1`; « Renvoyer l'e-mail » on an approved request that is not attached yet; a failure is said in the toast and nothing else is lost. The e-mail is sent through the mailer of the Supabase project: a service of sending (SMTP) is needed before the launch. No e-mail is sent to the platform administrator in version 1.0 (count and dot in the console, decision of 2026-12-23). | SYS-SHARE-35, -36 |

## 5. States, errors and edge cases

- Not configured: « Le serveur n'est pas configuré sur cet appareil. » ; not signed in: the form; no club: « Aucun club à
  administrer » (the platform administrator without a club opens on « Comptes »). Known defect, kept for after 1.0
  (`Backlog/APRES-1.0.md` §4): when the server is not configured the form is still shown and a sign-in answers « E-mail ou mot
  de passe incorrect. ».
- A refusal of the server (number taken, name taken, not found or no access, invalid value) shows its message and reloads
  the state of the server; the sheet stays open on the player.
- A full team (99 numbers used) refuses a new member; a player already in a team cannot be added twice.
- Nothing is written offline: the page needs the network for every change.
- A read the account may not do (a coach, or an older server) leaves its block with « — » or « Réservé aux membres du
  club » instead of failing the page.
- Not in this version (`Backlog/APRES-1.0.md` §4): members and invitations, coaches and scorers (C2), the rule for minors,
  the English interface.

## 6. Data

Reads `admin_clubs()` and `admin_club(club)` (club, teams, players with their memberships); writes `admin_create_team`,
`admin_rename_team`, `admin_delete_team`, `admin_create_player`, `admin_rename_player`, `admin_delete_player`,
`admin_set_membership`, `admin_remove_membership`. The tables `players` and `team_memberships` have no direct access for
the clients; only these functions. Since C1 it also reads `team_follow_counts`, `subscription_sources`,
`club_directory_settings` and the `matches` of the club (row-level security), writes `set_club_directory` and
`set_team_visibility`, and for the platform administrator `admin_me`, `admin_accounts`, `admin_subscriptions`,
`admin_all_matches`, `admin_share_links` (migration 014).

## 7. Interface

Left menu (`-11`; section « PLATEFORME » for the platform administrator), club selector and sign-out at the bottom; main
area with the list and its detail column. Below 800 px the menu is folded behind a « ☰ » button above the page and opens as a column (counts on the right), so every screen stays reachable; the « Bientôt » entries are hidden there (PC only: no phone layout, this is for a narrow window). Night-blue look of
the product, or light when the system asks for it.

## 8. Accessibility and language

French only in this first version. Labels on the club selector and on the drawer; every action is a button or a link that
the keyboard reaches; the drag and drop has a keyboard equivalent (the « + Ajouter à cette équipe » button of the sheet).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-ADMIN-01`, `-02`, `-03`, `-09` | `tests/admin/test_admin.py::test_players_list_search_and_drawer_change_position_and_number` (page, session, club, feedback) |
| `UI-ADMIN-04`, `-05` | `tests/admin/test_admin.py::test_players_list_search_and_drawer_change_position_and_number` |
| `UI-ADMIN-06`, `-07` | `tests/admin/test_admin.py::test_teams_board_drag_a_player_into_a_team_takes_the_first_free_number`; `tests/unit/admin-model.test.js` |
| `UI-ADMIN-08` | `supabase/tests/database/008_players.test.sql` (pgTAP, run by the owner); `tests/admin/test_admin.py` (message of the refused number) |
| `UI-ADMIN-10` | `tests/home/test_admin_link.py::test_admin_link_is_offered_to_the_role_admin_only` |
| `UI-ADMIN-02`, `-03` (real server) | `tests/test_sys/test_admin_web.py::test_16_login_form_wrong_password_and_account_without_club`, `::test_16_login_and_the_club_of_the_admin`, `::test_16_rights_of_the_other_accounts` (TEST_SYS: another club never seen, the platform administrator sees every club; needs `SUPABASE_DB_URL`) |
| `UI-ADMIN-11` to `-16` | `tests/admin/test_console.py` (overview figures, channels, points of attention opening their list, live; teams sorted, chosen, level changed, search keeping the focus; city needed for the directory, active club; players detail beside the list, arrows, Échap, sort; CSV of the rows shown; light theme); `tests/unit/admin-model.test.js` (natural sort, CSV, levels, attention) |
| `UI-ADMIN-17` | `tests/admin/test_console.py::test_the_platform_sees_every_account_subscription_match_and_link`, `::test_a_club_admin_has_no_platform_screens`; pgTAP 014 (22 checks, green on the test project 2026-12-18) |
| `UI-ADMIN-18` | `tests/admin/test_console.py::test_health_shows_each_check_with_its_threshold_and_opens_what_to_look_at`, `::test_health_says_when_the_report_is_unavailable`, `::test_a_club_admin_has_no_platform_screens` |
| `UI-ADMIN-20` to `-23` | `tests/admin/test_admin_media.py` (logo without consent, replaced and the old file removed; player photo: disabled before the consent, too small refused, saved with its date, « Remplacer » asks again, ✓ and avatar, deleted; team photo too narrow refused then saved, ✓ in the list), `tests/unit/admin-media.test.js` (types, weight, sizes, paths, escaping), `tests/admin/test_console.py` (CSV with « Photo »); pgTAP 019; Manual: captures validated on 2026-12-22 |
| `UI-ADMIN-24` to `-26` | `tests/admin/test_admin_calendar.py` (list by date with states and filters, past view; a match planned in the time of the club and the form check; postponed then deleted; next match of the team and its calendar), `tests/unit/admin-calendar.test.js` (winter and summer time, invalid dates, lists, next match); pgTAP 020; Manual: captures validated on 2026-12-22 |
| `UI-ADMIN-27` to `-29` | `tests/admin/test_admin_publication.py` (menu count, states, rule, publish, MVP put back, withdrawn result, log tab, no menu without the right); `tests/unit/admin-publication.test.js` (states, buttons, log texts) |
| `UI-ADMIN-30` | `tests/admin/test_admin_club_create.py` (club created with its identity and the privacy acceptance, made active; name required, bad web address and missing acceptance refused; account without the right told whom to ask); `tests/admin/test_admin_create_more.py` (team created from its name, player created with a free number and his sheet opened, identity of the club saved and a bad address refused, right to create a club granted then withdrawn); `supabase/tests/database/028_club_identity.test.sql` |
| `UI-ADMIN-32` | `tests/admin/test_admin_licence.py` (shown, set, cleared, refusal explained); `supabase/tests/database/030_player_licence.test.sql` (administrator only, bad value refused) |
| `UI-ADMIN-33` | `tests/admin/test_admin_quota.py` (storage shown, a bad value refused before sending, quota changed and read again, block hidden from a club administrator) |
| `UI-ADMIN-34` | `tests/home/test_help_page.py` (six steps in both languages, contents links, no placeholder, fits the phone, request page visible in English, links from the places above) |
| `UI-ADMIN-35` | `tests/admin/test_admin_wizard.py` (opens by itself for a club without team, five steps saved in order with the password, a step checked before saving, later and come back, step remembered after a reload, the e-mail link opens it, not for a club with teams, fits the phone); `tests/admin/test_admin_requests.py` (the approval sends the e-mail with the link, an e-mail that did not leave can be sent again, a refusal sends none) |
| `UI-ADMIN-31` | `tests/home/test_club_request.py` (fields and acceptance checked, request sent, server refusal explained, language and phone); `tests/admin/test_admin_requests.py` (count in the menu, approve, refuse with a reason); `supabase/tests/database/029_club_requests.test.sql` (guest asks, robot stores nothing, rate, platform administrator only, account linked at approval and at e-mail confirmation) |
| `UI-ADMIN-04` to `-07` (real server) | `tests/test_sys/test_admin_web.py::test_16_players_teams_memberships`, `::test_16_19_narrow_window_keeps_the_list_usable` (TEST_SYS, same condition) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | First version: players, teams and memberships with drag and drop; the rules are on the server. |
| 1.1 | 2026-12-13 | The link from the Settings for the role ADMIN is built (`-10`); TEST_SYS checks the page on the real server. |
| 1.2 | 2026-12-15 | A sheet closed while a save is under way is no longer opened again by its answer (`-05`). |
| 1.3 | 2026-12-18 | Console C1 (Backlog/ADMIN-CONSOLE.md): layout, lists with sort, search and CSV, overview, clubs with the directory, teams with their level, players beside the list, light theme (`-11` to `-16`); platform screens and full reads for the platform administrator (`-17`, migration 014). |
| 1.4 | 2026-12-18 | Narrow window (under 800 px): the menu becomes a bar above the page instead of disappearing (TEST_SYS 16.19 found the overview could not be left). |
| 1.5 | 2026-12-21 | Audit lot D: status Current, every requirement being built (console C1); what is not built (C2 to C5, known defects) is in `Backlog/APRES-1.0.md` §4; sources point to SYS-SERVER. |
| 1.6 | 2026-12-21 | Screen « Santé » (`-18`, variant B, migration 017). |
| 1.7 | 2026-12-22 | Logo of the club, photo of a team and of a player for the MVP card, with consent (`-20` to `-23`, migration 019). |
| 1.8 | 2026-12-22 | Planned matches: « Calendrier » page and next match in the team sheet (`-24` to `-26`, migration 020; public pages P1). |
| 1.9 | 2026-12-22 | Publication page: rule of the club, results with their public state, sheet with publish / withdraw, log tab (`-27` to `-29`), public pages P6. |
| 2.0 | 2026-12-23 | Web pass 1.0: menu folded behind « ☰ » on a narrow window; « + Nouveau club », « Créer mon club » and the right to create a club in « Comptes » (`-30`). |
| 2.1 | 2026-12-23 | Request to create a club: public page, « Demandes » in the platform section, approval linking the administrator (`-31`, migration 029). |
| 2.2 | 2026-12-23 | Licence number of a player in the player sheet (`-32`, migration 030). |
| 2.3 | 2026-12-23 | Storage and quota of a club in the club sheet, platform administrator only (`-33`). |
| 2.4 | 2026-12-23 | Help page with the official club guide, linked from the app, the console, the request page and the site (`-34`); English switch fixed on the privacy and request pages. |
| 2.5 | 2026-12-24 | New journey of a club request: « en attente » confirmation, approval e-mail with the link (`-31`), wizard of the creation (`-35`), guide rewritten (`-34`). |
