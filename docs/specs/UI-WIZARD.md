# UI-WIZARD — New Match wizard

| Field | Value |
|---|---|
| Spec ID | `UI-WIZARD` |
| Status | Current |
| Version | 1.12 |
| Applies to | VollEYes v1.28.0 |
| Last review | 2027-01-01 |
| Source of truth | `js/index-navigation-new-match.js` (NEW MATCH part), `index.html` (`#setupScreen`), `css/index-theme.css` |
| Related specs | UI-HUB (entry), UI-TEAMS (teams), DOM-LINEUP (set 1 line-up), DOM-MATCH (format, first serve), UI-CAPTURE (next screen), SYS-DATA |

## 1. Purpose

The wizard that creates a match: what will be entered (SCORE, JOUEUR or COMPLET) and the match format, which team
plays whom, then, for COMPLET, which players are present and the starting line-up of set 1. It ends on the capture
screen.

## 2. Scope

- In scope: the three steps, their checks, and the match it creates.
- Out of scope: creating or editing a team (UI-TEAMS), the line-up of later sets (UI-SETLINEUP).

## 3. Definitions

See DOM-LINEUP (roles, setter zone).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-WIZARD-01` | After the entry screen (`-10`), the wizard « Nouveau match » shows its steps from the choice of the mode on (passe 1.0, S17): « 1 MODE · 2 MATCH · 3 ÉQUIPE · 4 ROTATION » for COMPLET, « 1 MODE · 2 MATCH · 3 DÉBUT » for SCORE and JOUEUR, the current one highlighted; « ‹ RETOUR », at the top left as on every screen (SYS-DESIGN-13, 2027-01-01), goes back one step without losing what was entered. « SUIVANT » / « DÉMARRER LE MATCH », alone at the bottom in the accent colour, stays there and the page scrolls under it (S05); the steps are on one line at the top of the large card, and the choices take the colours of the theme, the selected one in the accent. | Product |
| `UI-WIZARD-02` | Step 1 (« Sélectionnez votre équipe »): the scorer chooses a team of the team library (field « Équipe »), types the opponent's name and may change the match name. While it is automatic the field reads « Antibes U18 – Nice · 23 déc. 2026 » and the stored title stays « Antibes U18_vs_Nice_2026-12-23 » (other screens split it on « _vs_ »); a name typed by the scorer is kept as typed. The green button reads « SUIVANT » at every step but the last one, « DÉMARRER LE MATCH » (passe 1.0, S13, S15, S16); without a team or an opponent, « Sélectionnez une équipe. » or « Entrez le nom de l’adversaire. ». | Product |
| `UI-WIZARD-03` | Without any team in the library, step 1 says « Aucune équipe configurée. Créez d’abord une équipe. » and offers « OUVRIR LA GESTION DES ÉQUIPES ». | UI-TEAMS |
| `UI-WIZARD-04` | Step 2 (« JOUEURS PRÉSENTS ») lists the roster, sortable by number, position or name; the scorer marks each player present or absent; there is no « Focus » check box (passe 1.0, S24): every present player is followed in the data (`focus`), and JOUEUR follows one player (`-12`). At least 7 present players are required, including 1 setter, 2 outside hitters, 2 middle blockers, 1 opposite and 1 libero; otherwise « Sélectionnez au moins 7 joueurs présents. » or « Postes manquants : … ». | FIVB 4.1, product |
| `UI-WIZARD-05` | Step 3 (« Rotation initiale »): the scorer picks the setter's starting zone (P1…P6) and a present player for each role (setter, OH 1, MB 1, opposite, OH 2, MB 2) and for the libero; the court shows the resulting rotation (DOM-LINEUP-05); a player can hold one role only. | DOM-LINEUP |
| `UI-WIZARD-06` | Step 3 also asks « Premier rôle du match »: RÉCEPTION or SERVICE; « DÉMARRER LE MATCH » appears once it is chosen and stays disabled while a role is missing (« Sélectionnez : … »). | DOM-MATCH-11 |
| `UI-WIZARD-07` | « DÉMARRER LE MATCH » creates the active match (identifier, name, date, team and roster with presence, opponent, set 1 line-up and rotation, first phase, match format chosen on the entry screen (`-10`), `entryMode: 'FULL'`, set 1, no substitution), empties the events and opens the capture screen. | SYS-DATA 6.2 |
| `UI-WIZARD-08` | The libero is chosen on a separate bench seat below the court, grey when empty, never inside the six court positions. | DOM-LINEUP-06 |
| `UI-WIZARD-09` | **Where to save** (SYS-SHARE-31, -33). The first screen shows, under the opponent and the name, the card « Où enregistrer ce match ? » with « SYNCHRONISÉ » (« sur le serveur, visible sur vos appareils ») and « LOCAL » (« reste sur cet appareil »); it is not shown where the synchronization is not configured (UI-HOME-19). Signed out, « SYNCHRONISÉ » is disabled and a hint sends to Settings; signed in, it is the default and « LOCAL » can still be chosen; the opponent and the name already typed are kept. The choice is final for the match and is stored in `match.capture`: `{ mode: 'local' }`, or `{ mode: 'synchronized', serverMatchId, clubId, clientId }` where `clubId` is the personal environment of the account and `clientId` the identifier of the device (`volleyLive.deviceId.v1`). A local match never calls the server; a synchronized one is created on the server at its first send (`SYS-SYNC` §S6.2). If the personal environment has never been read, the creation says to sign in once with a network. | SYS-SHARE-31 |
| `UI-WIZARD-10` | **What will be entered** (mock-up B, 2026-12-18). « Nouveau match » opens on « Qu’allez-vous saisir ? » (« Choisissez selon le temps que vous avez pendant le match. »): three large cards « SCORE » (« Le score seulement : deux boutons, un par équipe »), « JOUEUR » (« Un joueur suivi : action + statut, le score avance seul ») and « COMPLET » (« Toute l’équipe : présents, rotation, saisie complète »), COMPLET selected; under them « Format du match »: « 2 sets gagnants » (« au meilleur des 3 ») or « 3 sets gagnants » (« au meilleur des 5 »), prefilled with the last format chosen here (the format is no longer a Setting, UI-HOME-09). « SUIVANT » opens step 1, whose subtitle recalls « Mode X · N sets gagnants »; « ‹ RETOUR » on step 1 comes back to this screen. The choice is stored as `match.entryMode` (`SCORE`, `PLAYER`, `FULL`) and `match.format.setsToWin`. | Product owner, 2026-12-18 |
| `UI-WIZARD-11` | **SCORE**: after step 1, one screen « Début du match » asks « <notre équipe> commence en » SERVICE or RÉCEPTION (nothing chosen; « DÉMARRER LE MATCH » stays disabled until one is); it creates the match with the whole roster present, no line-up and no rotation, `detailLevel: 'basic'`, and opens the capture screen (UI-CAPTURE-26). Steps 2 and 3 are skipped. | Product owner, 2026-12-18 |
| `UI-WIZARD-12` | **JOUEUR**: after step 1, one screen « Joueur suivi » asks « Quel numéro suivez-vous ? » (the roster, one player to choose; « DÉMARRER LE MATCH » stays disabled until one is chosen), « Position au début du set (facultatif) » as six zones P4 P3 P2 / P5 P6 P1 (a second tap clears it; « Sans position, elle reste « inconnue » : rien n’est deviné. ») and SERVICE or RÉCEPTION as in `-11`. The match stores `focus: { player }`, `detailLevel: 'focus'` and, when a zone is chosen, a rotation holding that player only (`startingRotation`); steps 2 and 3 are skipped (UI-CAPTURE-27). | Product owner, 2026-12-18 |
| `UI-WIZARD-13` | **Storage of the club** (mock-up A, 2026-12-21; SYS-SHARE-27). Signed in, the « Saisie » card reads once, when the screen opens, the matches of the active club on the server and its quota (`club_storage`, migration 015). From 80 % of the quota a bar and an amber line under the two buttons: « Stockage du club : 82 / 100 matchs. Pense à supprimer les vieux matchs dans la bibliothèque. »; nothing is blocked. At the quota, « SYNCHRONISÉ » is disabled with « limite atteinte », « LOCAL » is chosen, and under the buttons a red bar, « Stockage du club plein : 100 / 100 matchs. » and « Ce match sera saisi en LOCAL. Pour le synchroniser, supprimez d'anciens matchs dans la bibliothèque ou demandez à l'administrateur de relever la limite. ». Unknown storage (offline, server without migration 015): nothing is shown and nothing is blocked; the server keeps the last word (SYS-SHARE-27). | Product owner, 2026-12-21 |
| `UI-WIZARD-14` | **Planned match of the day** (public pages P1, variant 2 of 2026-12-22). Signed in, when a team is chosen, the screen reads the planned matches of that team in the active club (`team_planned_matches`, migration 020: from 12 hours ago to 14 days ahead, not cancelled, not yet captured). When one is planned today (day of the device) and no opponent is typed, it is chosen: a « Match prévu » card shows « {adversaire} · aujourd’hui HH:MM » and « Match prévu · Domicile/Extérieur · salle · compétition », and the opponent and the match name are filled. Unknown (offline, no club, server without 020): nothing is shown. | Product owner, 2026-12-22 |
| `UI-WIZARD-15` | **Another planned match or none.** « Autre match prévu (n) » lists the planned matches of the team with their day and time, then « Match non prévu »; a match chosen in the list fills the opponent. « Match non prévu » clears the opponent it had filled and leaves « Choisir un match prévu (n) ». With no match today, only « Choisir un match prévu (n) » is shown. Touch targets of 44 px at least. | Product owner, 2026-12-22 |
| `UI-WIZARD-16` | **The match keeps it.** A match started from a planned match keeps `planned` (id, start, home, gym, competition) and, when it has none, its `competition` (MVP card, reports). Synchronized, once the server match exists, the app links it to the planned match (`link_planned_match`, once; « déjà lié » is not tried again). Changing the opponent by hand drops the planned match. | Product owner, 2026-12-22 |
| `UI-WIZARD-17` | « Partage du match », under « Où enregistrer ce match ? »: PRIVÉ (default) or EN DIRECT SUR LA PAGE D'UN CLUB with the list of the teams the server allows (public teams followed, clubs that accept the lives of supporters). Shown only for a synchronized match of the personal space, and never when the server does not know the function. The team is proposed when it is the only one or has the name of the team of the match; without a team the match cannot go on. With no team allowed, a person sees the option disabled with what to do; the staff sees nothing. | Product owner, 2026-12-31 (mock-up SL2); 2027-01-01 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| A match is already in progress | The Match Hub asks first (UI-HUB); the wizard never overwrites the active match silently. |
| A player assigned to a role becomes absent | The assignment is cleared. |
| Team edited after the match is created | The match keeps its own copy of the roster. |
| The club storage is full when the match is created on the server (another device took the last place) | The server refuses it (`QUOTA_REACHED`); the first event is set aside and the sync shows « à vérifier »; the match stays complete on this device (`-13`). |

## 6. Data

Reads the team library and the settings; writes `volleyCapture.match.v1`, `volleyCapture.events.v1` (empty) and
`volleyCapture.chartData.v1` (empty) (SYS-DATA).

## 7. Interface

`#setupScreen`: steps `#suS0`…`#suS3` (built by the script), title `#suTitle`, body `#suBody`, message `#suMsg`, buttons `#suBack`,
`#suNext`; entry screen `[data-entry-mode]`, `[data-sets-to-win]`; SCORE and JOUEUR `[data-first]`, `[data-focus-player]`, `[data-focus-zone]`; step 1 `#suTeamSelect`, `#suOpp`, `#suName`, `#suOpenTeams`; step 3 `[data-setter-zone]`, `[data-rotation-role]`,
`[data-first]`.

## 8. Accessibility and language

Setter zone tabs use `role="tab"` and `aria-selected`; messages are shown in `#suMsg`. Texts: `wizard.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-WIZARD-01`, `-02`, `-06`, `-07` | `tests/setup/test_rotation_setup.py::test_settings_and_new_match_sequence`; `tests/shared/test_common_frame.py::test_the_wizard_keeps_its_frame_from_one_step_to_the_next` |
| `UI-WIZARD-03` | Manual: empty the team library, open NEW MATCH; the message and the button appear |
| `UI-WIZARD-04` | `tests/setup/test_rotation_setup.py::test_settings_and_new_match_sequence` (present players); missing positions: manual |
| `UI-WIZARD-05` | `tests/setup/test_rotation_setup.py::test_settings_and_new_match_sequence`; `tests/unit/set-lineup.test.js` « rotationFromRoles follows the New Match wizard… » |
| `UI-WIZARD-08` | `tests/setup/test_rotation_setup.py::test_initial_rotation_has_default_grey_libero_circle_on_centred_bench`; `tests/setup/test_libero_bench.py::test_initial_rotation_libero_bench_is_compact_centred_and_label_removed` |
| `UI-WIZARD-09` | `tests/setup/test_capture_mode.py::test_without_configuration_the_choice_is_not_shown_and_the_match_is_local`, `::test_signed_out_the_synchronized_button_is_disabled_and_the_match_is_local`, `::test_signed_in_the_match_is_synchronized_by_default_with_its_server_identity`, `::test_signed_in_the_user_can_still_choose_local`; `tests/setup/test_sync_capture.py::test_a_local_match_never_calls_the_server`, `::test_a_synchronized_match_is_created_on_the_server_then_its_events_follow` |
| `UI-WIZARD-10` | `tests/setup/test_entry_modes.py::test_the_wizard_opens_on_the_entry_choice_with_full_and_the_last_format` |
| `UI-WIZARD-11` | `tests/setup/test_entry_modes.py::test_score_needs_no_player_and_two_buttons_give_the_points` |
| `UI-WIZARD-12` | `tests/setup/test_entry_modes.py::test_player_selects_the_followed_player_by_default_and_follows_its_zone`, `::test_player_without_a_zone_keeps_it_unknown_and_poker_offers_7_t_a` |
| `UI-WIZARD-13` | `tests/setup/test_capture_mode.py::test_below_80_percent_nothing_is_said`, `::test_from_80_percent_the_card_warns_and_the_match_stays_synchronized`, `::test_when_the_club_is_full_the_match_is_local_and_the_card_says_what_to_do` |
| `UI-WIZARD-14` to `-16` | `tests/setup/test_planned_match.py` (match of the day chosen and kept, another one then none, server match linked once); `tests/unit/planned-match.test.js` (match of the day, cancelled left out, texts, card and escaping); pgTAP 020 |
| `UI-WIZARD-17` | `tests/setup/test_supporter_live.py` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; replaces the setup sections of `docs/archive/superseded-specs/FUNCTIONAL_SPEC.md` and `docs/archive/superseded-specs/IMPLEMENTATION_SPEC.md` (v1.6.x). |
| 1.1 | 2026-12-11 | The first screen offers « Où enregistrer ce match ? », local or synchronized (`-09`). |
| 1.2 | 2026-12-18 | Entry screen « Qu’allez-vous saisir ? » with the match format (`-10`); SCORE (`-11`) and JOUEUR (`-12`) skip the present players and the rotation; `-01`, `-07` for COMPLET. |
| 1.3 | 2026-12-21 | Storage of the club in the « Saisie » card: warning from 80 %, « SYNCHRONISÉ » disabled at the quota (`-13`, mock-up A). |
| 1.4 | 2026-12-22 | Planned match of the day chosen, another one or none, kept in the match and linked on the server (`-14` to `-16`, public pages P1). |
| 1.5 | 2026-12-23 | Passe 1.0 saisie (S24): no « Focus » check box at step 2, every present player is followed (`-04`). |
| 1.6 | 2026-12-23 | Passe 1.0 saisie: readable match name in the field, field « Équipe », « SUIVANT » at every step but the last (S13, S15, S16, `-02`); « Joueur suivi », « Quel numéro suivez-vous ? » (S11, S12, `-10`, `-12`). |
| 1.7 | 2026-12-23 | Passe 1.0 saisie: step indicator from the mode on, four steps for COMPLET and three for SCORE / JOUEUR (S17); buttons fixed at the bottom (S05) (`-01`). |
| 1.8 | 2026-12-24 | The format is prefilled with the last choice, not with a Setting. |
| 1.9 | 2026-12-25 | Examples of `-13` with the quota of 100 matches (SYS-SHARE-27). |
| 1.10 | 2027-01-01 | The wizard in the common frame: « ‹ RETOUR » at the top left, one button at the bottom, steps and choices in the colours of the theme (`-01`, `-10`). |
| 1.11 | 2027-01-01 | Sharing the match live on the page of a club (SL2) |
| 1.12 | 2027-01-01 | An answer of the server never disturbs the typing: the choice of sharing is added to the screen, the quota and the planned matches keep the field, its text and its cursor (found by TEST_SYS on PR 178) |
