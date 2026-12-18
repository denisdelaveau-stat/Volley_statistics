# UI-ADMIN — Administration web page: clubs, teams, players and memberships

| Field | Value |
|---|---|
| Spec ID | `UI-ADMIN` |
| Status | Draft |
| Version | 1.2 |
| Applies to | Volley Horizon v1.28.0 and later (branch `sys-deployment`) |
| Last review | 2026-12-15 |
| Source of truth | `admin.html`, `css/admin.css`, `js/admin.js` (`window.VolleyAdmin`); server: `supabase/migrations/008_players.sql` (functions `admin_*`) |
| Related specs | [SYS-DATABASE](../../TO_DO/SYS-DATABASE.md) (chapter 12, player model), [UI-TEAMS](UI-TEAMS.md), [SYS-SEC](SYS-SEC.md), [SYS-PWA](SYS-PWA.md); next steps: [ADMIN-CONSOLE](../../TO_DO/ADMIN-CONSOLE.md) (external spec FS-SPEC-ADMIN-001 aligned, slices C1 to C5) |

## 1. Purpose

To let the administrator of a club (and the platform administrator) manage, from a web page on a computer, the teams of the
club, its players and the membership of each player in each team (position and number). It is the comfortable place for
bulk preparation; the capture of a match stays in the application.

## 2. Scope

- In scope: sign-in, choice of the club, list and search of the players, player sheet, board of the teams with drag and
  drop, creation / renaming / deletion of teams and players, messages of refusal.
- Out of scope: clubs, members and invitations, matches, shared links (entries of the menu shown « bientôt »); the rule for
  minors (decided for later); the English interface (French only in this first version); the migration of the rosters
  already embedded in the matches (no migration, SYS-DATABASE chapter 12).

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
| `UI-ADMIN-03` | **Club.** The administered clubs are listed by the server (`admin_clubs`); the first one is opened, a selector changes the club; an account without a club sees « Aucun club à administrer ». | SYS-DATABASE 12 |
| `UI-ADMIN-04` | **Players list.** The page lists the players of the club, each with his teams, positions and numbers; a search filters on the name or on a team name, two selectors on the team and on the position; the count is shown. | Product decision |
| `UI-ADMIN-05` | **Player sheet.** A click on a player opens a side sheet: rename, memberships (team, position, number, each saved on change), removal from a team, addition to a team not yet joined, deletion of the player after confirmation. After a save the sheet is drawn again with the answer of the server only if it is still open on that player: a sheet closed in the meantime stays closed. | Product decision |
| `UI-ADMIN-06` | **Board of the teams.** One column per team lists its players by number; a column « Joueurs du club » lists every player, with a search. Teams are created, renamed and deleted (confirmation; the players stay in the club). | Product decision |
| `UI-ADMIN-07` | **Drag and drop.** Dropping a player on a team adds him with the position he already has elsewhere (« R4 » for a new player) and the smallest free number from 1 to 99; a player already in the team or a full team shows a message; the sheet then lets the administrator correct the values. | Product decision |
| `UI-ADMIN-08` | **Server rules.** The rules are enforced by the server, never by the page alone: a number is unique in a team, a team name is unique in a club, a player belongs to one club, and only an administrator of the club (or the platform administrator) can read or write. A refusal shows a clear message (« Ce numéro est déjà pris dans cette équipe. », « Une équipe du club porte déjà ce nom. », « Élément introuvable ou accès refusé. ») and the page reloads the server state. | SYS-SEC, SYS-DATABASE 12 |
| `UI-ADMIN-10` | **Link from the Settings.** For the role ADMIN, the Settings show a card « Administration » with the button « ADMINISTRATION WEB » (`data-setting-admin`), a link to `admin.html`; the card is absent for the other roles. The role is a display choice only (`SYS-SHARE-30`): the page itself decides, by the server, what the account may administer. | Product decision |
| `UI-ADMIN-09` | **Feedback.** Every successful change shows a short confirmation; every refusal a message in red; the page keeps no copy of the data other than the last answer of the server. | Product decision |

## 5. States, errors and edge cases

- Not configured: « Le serveur n'est pas configuré sur cet appareil. » ; not signed in: the form; no club: « Aucun club à administrer ».
- A refusal of the server (number taken, name taken, not found or no access, invalid value) shows its message and reloads
  the state of the server; the sheet stays open on the player.
- A full team (99 numbers used) refuses a new member; a player already in a team cannot be added twice.
- Nothing is written offline: the page needs the network for every change.
- Out of the first version: clubs, members and invitations, matches, shared links (entries of the menu « bientôt »),
  application of the migration 008 and run of the pgTAP test on the real database (by the owner), the rule for minors, the
  English interface.

## 6. Data

Reads `admin_clubs()` and `admin_club(club)` (club, teams, players with their memberships); writes `admin_create_team`,
`admin_rename_team`, `admin_delete_team`, `admin_create_player`, `admin_rename_player`, `admin_delete_player`,
`admin_set_membership`, `admin_remove_membership`. The tables `players` and `team_memberships` have no direct access for
the clients; only these functions.

## 7. Interface

Left menu (Clubs, Équipes, Joueurs, Membres & invitations, Matchs, Liens partagés; the first and the last three greyed out),
club selector and sign-out at the bottom; main area with the page; right drawer for the player. Below 800 px the menu is
hidden. Night-blue look of the product.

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
| `UI-ADMIN-04` to `-07` (real server) | `tests/test_sys/test_admin_web.py::test_16_players_teams_memberships`, `::test_16_19_narrow_window_keeps_the_list_usable` (TEST_SYS, same condition) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-13 | First version: players, teams and memberships with drag and drop; the rules are on the server. |
| 1.1 | 2026-12-13 | The link from the Settings for the role ADMIN is built (`-10`); TEST_SYS checks the page on the real server. |
| 1.2 | 2026-12-15 | A sheet closed while a save is under way is no longer opened again by its answer (`-05`). |
