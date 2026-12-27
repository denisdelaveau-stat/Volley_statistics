# UI-TEAMS — Team Management

| Field | Value |
|---|---|
| Spec ID | `UI-TEAMS` |
| Status | Current |
| Version | 1.5 |
| Applies to | Volley Horizon v1.30.0 |
| Last review | 2026-12-27 |
| Source of truth | `team-management.js` (`window.VolleyTeams`), `team-management.css`, `index.html` (`#teamsScreen`) |
| Related specs | UI-WIZARD (uses the teams), UI-HOME (entry), SYS-DATA 6.6 (team library), DOM-LIBERO-01 (libero position) |

## 1. Purpose

Creates, edits, deletes and imports the reusable team rosters offered by the New Match wizard. It belongs to the write
workspace PRÉPARATION & SAISIE.

## 2. Scope

- In scope: overview, editor, validation, CSV import.
- Out of scope: the roster of a match in progress (copied into the match, UI-WIZARD).

## 3. Definitions

- Position: `setter` (SET), `oh` (OH), `mb` (MB), `opp` (OPP), `libero` (LIB); sorting order setter, oh, mb, opp,
  libero.

## 4. Requirements

### 4.1 Overview

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-TEAMS-01` | The overview shows, in this order: the title « GESTION DES ÉQUIPES » (« DES ÉQUIPES » in cyan) with « Créez, organisez et réutilisez vos effectifs. », the « NOUVELLE ÉQUIPE » card, « ÉQUIPES ENREGISTRÉES » with its counter and the sentence « Ces équipes restent sur cet appareil. Les équipes de votre club se gèrent dans la console du club. » (passe 1.0 S27 T9; merging both lists is after 1.0), and « IMPORTER UNE ÉQUIPE » (CSV, first row « Numéro, Nom, Poste », translated in English). | Product |
| `UI-TEAMS-02` | A registered team opens for editing by click, Enter, Space or ✎; × deletes it after confirmation (« Supprimer l’équipe enregistrée « nom » ? »). | Product |
| `UI-TEAMS-03` | One back button, at the top: « ‹ PRÉPARATION » on the overview returns to PRÉPARATION & SAISIE (UI-HOME-07); « ‹ ÉQUIPES » in the editor returns to the overview without saving (passe 1.0 S27 T1). | UI-HOME; passe 1.0 S27 |

### 4.2 Editor

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-TEAMS-04` | Team name required (80 characters at most); a player needs a number 1–99 unique in the team, a name (80 characters at most) and a position; « + AJOUTER » (full width under the fields) or Enter adds the player only when the three fields are valid. Examples in the empty fields: « ex. Volley Club Horizon », « N° », « Nom du joueur » (passe 1.0 S27 T2, T4, T8). | Data integrity; passe 1.0 S27 |
| `UI-TEAMS-05` | A team holds 40 players at most; × removes a player. | Product |
| `UI-TEAMS-06` | The roster sorts by NUMÉRO, NOM or POSTE; choosing the active key again reverses the order. Each row shows the number, the name with the position in words under it (« Passeur », « Réceptionneur-attaquant », « Central », « Pointu », « Libéro »; passe 1.0 S27 T6), the position pill and ×. | Product; passe 1.0 S27 |
| `UI-TEAMS-13` | Touching a player row (or Enter, Space) fills the form with that player and outlines the row in green; the button becomes « ✓ ENREGISTRER » and changes that player (the number may change if it stays unique); then the form empties and the button is « + AJOUTER » again (passe 1.0 S27 T7). | Passe 1.0 S27 |
| `UI-TEAMS-07` | « ENREGISTRER L’ÉQUIPE » requires a name and at least one player and checks the whole roster again; saving under the name of another existing team asks « Remplacer l’équipe enregistrée « nom » ? ». « ANNULER » or ‹ returns without saving. « ANNULER » and « ENREGISTRER L’ÉQUIPE » stay in a bar fixed at the bottom of the screen (passe 1.0 S27 T5). | Data integrity; passe 1.0 S27 |
| `UI-TEAMS-08` | An error about a field shows under the player fields (or under the team name) in red, the field gets a red border and `aria-invalid`, and both clear as soon as the field changes (passe 1.0 S27 T3); the other errors and the confirmations stay in the message area. The texts: « Le numéro doit être un entier de 1 à 99. », « Saisissez le nom du joueur. », « Choisissez le poste du joueur. », « Les numéros des joueurs doivent être uniques. », « 40 joueurs au maximum. », « Saisissez le nom de l’équipe. », « Ajoutez au moins un joueur. », « Chaque joueur doit avoir un numéro, un nom et un poste. ». | Product |

### 4.3 CSV import

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-TEAMS-09` | A UTF-8 `.csv` file (BOM tolerated, LF or CRLF) is read with its separator detected from the header (comma, semicolon or tab), quoted cells and `""` supported; headers are case and accent insensitive (Numero/Number, Nom/Name, Poste/Position). | Robustness |
| `UI-TEAMS-10` | Position labels are normalised: set, setter, passeur, passeuse → SET; oh, outside, outside hitter, réceptionneur(-euse) attaquant(e), ra → OH; mb, middle, middle blocker, central(e) → MB; opp, opposite, pointu(e) → OPP; lib, libero → LIB. | Product |
| `UI-TEAMS-11` | Any error stops the import and gives the line: invalid number, missing name, unsupported position, duplicate number, more than 40 players, missing headers. | SYS-SEC-04 |
| `UI-TEAMS-12` | A valid file opens the editor filled in (team name from the file name) with the count of imported players; nothing is stored until « ENREGISTRER L’ÉQUIPE ». | Data integrity |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No team | « ÉQUIPES ENREGISTRÉES » is empty; the wizard offers to open Team Management (UI-WIZARD-03). |
| Player name with HTML | Shown as text (SYS-SEC-01). |

## 6. Data

`volleyCapture.library.v1`, `team[<name>]` (SYS-DATA 6.6); the team name is the key.

**Server model (decided 2026-12-13, built: migration 008, administration console UI-ADMIN).** On the server the base element is the player, attached to one or more teams; in each team the membership carries the position and the number (one current value, no history), and the teams are attached to a club (`docs/specs/SYS-SERVER.md`). The rosters of this screen are local and stay as they are: they are neither migrated to the server model nor read from it. The rule for minors is left for later (`Backlog/APRES-1.0.md` §3).

## 7. Interface

`#teamsScreen`: overview `#teamOverview` (`#teamNew`, `#teamsBody`, `#teamCount`, `#teamImport`, `#teamsBack`);
editor `#teamEditor` (`#teamName`, `#teamPlayerNumber`, `#teamPlayerName`, `#teamPlayerPosition`, `#teamAdd`,
`#teamsSave`, `#teamCancel`); messages `#teamsMsg`.

## 8. Accessibility and language

Touch targets at least 44 px (add button 48 × 48); no horizontal overflow at 390 × 844 and 1024 × 768; rows reachable
with the keyboard. Texts: `teams.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-TEAMS-01`, `-03` | `tests/teams/test_team_management.py::test_team_management_shell_matches_requested_information_architecture` |
| `UI-TEAMS-02`, `-03` (editor), `-04` to `-08`, `-13` | `tests/teams/test_team_management.py::test_add_validate_sort_save_and_reopen_team`; `tests/teams/test_teams_library.py::test_team_management_editor_saves_reusable_team` |
| `UI-TEAMS-09` to `-12` | `tests/teams/test_team_management.py::test_csv_import_maps_french_headers_and_roles`; error lines: manual (import a file with a duplicate number) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; replaces `docs/archive/superseded-specs/VolleyLive_Team_Management_Specification.md` (texts now quoted in French). |
| 1.1 | 2026-12-13 | Target data model noted in section 6: player, membership (position, number), team, club (not built). |
| 1.2 | 2026-12-21 | Audit lot D: the server model of section 6 is built (migration 008, UI-ADMIN); the local rosters of this screen stay separate. |
| 1.3 | 2026-12-21 | Audit lot G: the CSV hint of the import card is translated (`-01`). |
| 1.4 | 2026-12-23 | Passe 1.0 saisie L5 (S27): note on where the teams live (`-01`), one back button (`-03`), « + AJOUTER » and examples (`-04`), fixed bottom bar (`-07`), errors under the fields (`-08`), position in words (`-06`), changing a player (`-13`). |
| 1.5 | 2026-12-27 | Lot C review (audit 2026-12-27): only the French texts of index.html in « vous », the Settings subtitle « Langue, thème et rôle ». No requirement changes. |
