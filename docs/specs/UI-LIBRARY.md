# UI-LIBRARY — Match Library

| Field | Value |
|---|---|
| Spec ID | `UI-LIBRARY` |
| Status | Current |
| Version | 1.33 |
| Applies to | VollEYes v1.30.0 |
| Last review | 2027-01-02 |
| Source of truth | `match-hub.js` (`window.VolleyMatchHub`), `match-hub.css`, `index.html` (`#matchLibraryScreen`, `#matchInfoDialog`, `#matchHubDuplicate`) |
| Related specs | UI-HOME (entries), UI-COACH, UI-SPECTATOR, UI-REPORTS, UI-HUB (saved matches), SYS-JSON, SYS-SEC, SYS-DATA |

## 1. Purpose

The single read-only entry point to choose a match and open it in the Coach View, the Spectator View or Match
Reports. It is also the only place where a match JSON is imported. It never modifies the active match.

## 2. Scope

- In scope: sources, list, filters, selection, details, opening a view, JSON import.
- Out of scope: the views themselves; the exports (UI-REPORTS); team CSV import (UI-TEAMS).

## 3. Definitions

- Live match: the active local match while its status is `live`, `paused` or `in_progress`. Finished: every other
  entry (completed local matches and every import).

## 4. Requirements

### 4.1 Sources and list

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-LIBRARY-01` | The list shows the active local match, the saved and completed local matches, and the imported matches (history, max 100); a completed active match is copied once into the history. | SYS-DATA-07 |
| `UI-LIBRARY-02` | « BIBLIOTHÈQUE DE MATCHS » shows « Choisissez un match, puis ouvrez une vue. », the « Importer » action, the filters « Tous », « En cours », « Terminés » with their counts, the list, the note « SCORE et JOUEUR : Vue spectateur seulement » under it and the action bar « Vue coach » (primary), « Spectateur », « Rapports ». On a phone the title wraps on two lines and never runs under « Importer ». | Product |
| `UI-LIBRARY-03` | Matches are sorted live first, then by match date, then by last update, newest first. | Product |
| `UI-LIBRARY-04` | **A row has two levels** (variant C, product owner 2026-12-18). Above, the match: HOME (aligned on the score), the set score, AWAY; a name too long goes on two lines, never cut. Below, centred under the match and separated by small dots: « EN DIRECT » and « Set N · x–y » for a live match, the date (dd/mm/yy) otherwise; the entry mode written in a frame of its colour (« SCORE » amber, « JOUEUR » pale yellow, « COMPLET » blue, UI-WIZARD-10; none for a match of the server not downloaded yet, whose mode is unknown until it is opened); « serveur » with a cloud for a match the server has (`-20`), nothing for a match kept on the device only. A live match shows its score in red (no dot). The selection check opens the row and the details button ⓘ (an outline icon) closes it, both centred on the two levels. Nothing runs out of the row down to 360 px. | Product owner, 2026-12-18 |
| `UI-LIBRARY-05` | Empty states: « Aucun match pour l’instant. » with the import hint (Tous), « Aucun match en cours. », « Aucun match terminé. »; no demonstration data is ever added. | Product |

### 4.2 Selection

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-LIBRARY-06` | Exactly one match is selected; the selection and the filter survive a reload; when the selected match is hidden by the filter, the first visible row is selected. | Product |
| `UI-LIBRARY-07` | Click selects; double-click or Enter opens the Coach View; Arrow up / down, Home and End move the selection; the action bar is disabled while nothing is selected. | Accessibility |
| `UI-LIBRARY-08` | The details button opens « DÉTAILS DU MATCH » (teams, date, score, set scores, status, « Type de saisie » — « SCORE · Vue spectateur seulement » or « COMPLET · Vue coach, spectateur et rapports » —, « Enregistré » — « sur le serveur », « sur cet appareil et sur le serveur » or « sur cet appareil seulement » —, origin, access, file, whose source is shown in the interface language) without changing the selection. | Product |

### 4.3 Opening a view

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-LIBRARY-09` | « Vue coach » keeps the document for the session (`volleyAnalysis.replay.v1`) and opens the Coach View, which comes back to the library on exit. | SYS-DATA-08 |
| `UI-LIBRARY-10` | « Spectateur » stores the document for the Spectator View (`volleySpectator.archive.v1` and its name) and opens `spectator.html#live-score`. | SYS-DATA-08 |
| `UI-LIBRARY-11` | « Rapports » opens the reports dialog for the selected match (UI-REPORTS). | UI-REPORTS |

### 4.4 Import

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-LIBRARY-12` | An imported file is checked in this order, any failure showing its message and storing nothing: `.json` and 10 MB at most, valid JSON, no unsafe key, valid document (SYS-JSON-14, -15), stable match identifier and both team names. | SYS-SEC-04, -09 |
| `UI-LIBRARY-13` | A match whose identifier already exists is selected and « Match déjà présent » offers « Ouvrir l’existant », « Importer comme copie » (new identifier) or « Annuler ». | SYS-SEC-05 |
| `UI-LIBRARY-14` | A successful import says « Match importé en lecture seule. » (or « …comme copie… ») in a polite live region and selects the match. | Product |
| `UI-LIBRARY-16` | **Spectator mode** (role SPECTATOR, card « VOIR MATCHS », UI-HOME-17): the library offers the Spectator view only, as the main action of the bar (the buttons « Vue coach » and « Rapports » are hidden), and its back button reads « ‹ ACCUEIL » and returns to the home; opened from « ANALYSE & CONSULTATION » it keeps the three views and returns to it. | Product (2026-12-08) |
| `UI-LIBRARY-17` | In the Nuit theme the library takes the cyan accent of the Coach View (active filter, primary buttons, selected row, logo, borders) instead of its former violet; the other themes keep their own accent (SYS-DESIGN-09). The button « Vue coach » carries a volleyball court icon (rectangle, net with its posts, the two attack lines). | Product (2026-12-08) |
| `UI-LIBRARY-18` | **Modes of « ANALYSE & CONSULTATION »** (UI-HOME-03): the card « BIBLIOTHÈQUE DE MATCHS » offers the three actions « Vue coach », « Spectateur » and « Rapports »; « VUE COACH » offers « Vue coach » only; « VUE SPECTATEUR » « Spectateur » only; « RAPPORTS DE MATCH » « Rapports » only, as a full-width button of the action bar. The list, the filters and the back button « ‹ ANALYSE » are the same in every mode. | Product (2026-12-08) |
| `UI-LIBRARY-19` | **Demonstration match**: the match « Atlantique V4 » (`statistics/data/match_demo_v4.json`, served with the application and kept by the offline cache) is a match of the library like any other: listed, read only, selectable, openable in the Coach View, the Spectator view and the Reports. When the library opens it is added if absent and replaced when the served file has changed (so a new version of the demonstration is always the one loaded): the copy on the device carries the revision of the file (`demoRev`, the first 12 hex digits of the SHA-256 of its JSON; constant `DEMO_REV` of `match-hub.js`), and a copy with the current revision is neither downloaded nor compared again; and the rows of the former copies (`match_record_reference.json`, `match_demo_v2.json`, `match_demo_v3.json`) are removed; it is never added twice. When the file cannot be read (offline without cache) nothing is changed and no message is shown. | UI-LIBRARY-03, UI-TEST-MODE |
| `UI-LIBRARY-15` | Library events are dispatched as `volleylive:telemetry` browser events and never sent over the network. | SYS-DATA-01 |
| `UI-LIBRARY-20` | **Matches of the server** (slice A2). When an account is signed in, the matches of its clubs on the server (`SYS-SERVER` §6.2) are listed with the matches of the device in one list, each marked « serveur » with a cloud (`-04`). A match of the server not yet on the device is shown from its title and its date; opening it (any view, or Enter) downloads a copy, rebuilt from its events, and keeps it in the history of the device (source `server`); a copy already kept is refreshed when it is opened and still opens offline with the last copy. A match already on the device (same `capture.serverMatchId`) is never listed twice. A match in progress on the server counts as « En cours » in the filters. « ☁ ACTUALISER LE SERVEUR » reads the list again (also read when the library opens, quietly) and says when the server is unavailable, keeping the last list; it is hidden, and the list empty, when signed out. The list is kept per account (`volleyLive.serverMatches.v1`). **Sign-out** removes from the device the copies of the server (source `server`) and the list of the account (`volleyLive.serverMatches.v1`): the matches captured as local matches stay, and the matches of the server come back as « ☁ » lines after a new sign-in (shared device, `SYS-SHARE` O5); the same at the start of the application and at every change of account, when the copies belong to another account or the sign-out was made on another page (a session waiting for the network is not a sign-out). | SYS-SHARE-33 |
| `UI-LIBRARY-21` | **Share a match by link** (slice A3a, SYS-SHARE-39). For a match of the server (selected, signed in) the action bar offers « 🔗 PARTAGER CE MATCH » under the three views; it is hidden otherwise (local match, signed out). It opens a sheet: « ＋ CRÉER UN LIEN DE SUIVI » creates a link valid one month, shown ONCE with « COPIER » (and « ENVOYER… » where the system offers it) and the expiry date; closing the sheet forgets the link. For the match recorded on this device the sheet also sets its optional Twitch channel (« VIDÉO EN DIRECT (FACULTATIF) », UI-SPECTATOR-VIDEO-02 to -04); the change is also written on the server, where a trusted spectator may change it too, and a failure there is said (UI-SPECTATOR-VIDEO-19, -23). The sheet lists the links still working (not revoked, not expired) as « LIENS ACTIFS (n) » with their dates; « RÉVOQUER » asks for a confirmation, then the link stops working. The link is `spectator.html#share=TOKEN&p=PROJECT&k=PUBLISHABLE_KEY`: the token stays after the `#` so that it is never sent to a web server, the public key lets a device without configuration read the match. The sheet fits a phone. | SYS-SHARE-39, SYS-SHARE-11 |
| `UI-LIBRARY-23` | **Supporters, club side** (slice D1, SYS-SHARE-40, -41). « 👥 SUPPORTERS » sits beside « 🔗 LIEN DU CLUB » for a signed-in account. The sheet « SUPPORTERS DU CLUB » lists the teams of the club (created by the synchronized matches) under « ÉQUIPES SUIVABLES », each with a switch (default off, « non suivable ») and, when on, « n supporter(s) » (a count, never names); « ＋ CRÉER LE LIEN D’ABONNEMENT » creates a link shown ONCE (`index.html#subscribe=TOKEN&p=PROJECT&k=KEY`, no expiry) with « COPIER »; working links are listed and revocable with a confirmation (« les abonnés restent »). | SYS-SHARE-40, -41 |
| `UI-LIBRARY-24` | **Supporters, supporter side** (slice D1). Opening a subscription link shows « Suivre les matchs de CLUB » over the home: e-mail and password, the box « J’ai 15 ans ou plus et j’ai lu la politique de confidentialité » (link to `privacy.html`), « CRÉER MON COMPTE » (greyed until the box is ticked, SYS-SHARE-26) or « J’AI DÉJÀ UN COMPTE » (no box needed); a device with no configuration takes the project and public key of the link, and the token leaves the address bar. Then « MES ÉQUIPES »: the followable teams of each subscribed club with a tick each, « QUITTER CE CLUB » (confirmation), « VOIR LES MATCHS EN DIRECT ». At the top of « MES ÉQUIPES », a switch « Me notifier quand un match commence (cet appareil) » (slice D2, SYS-SHARE-42), drawn as a 44 × 26 px switch (dark track, green when on), never stretched by the row: on a tap it asks the permission and subscribes the device; it is disabled with a reason when notifications are not available yet, the browser cannot, the permission is refused, or (iPhone, iPad) the application is not installed on the home screen. A notification shows « Match commencé » and the two team names; a tap opens the match. A signed-in account with a subscription sees in the library « MATCHS EN DIRECT DE MES ÉQUIPES » (one card per live match of the ticked teams, with the score; a tap opens `spectator.html#supporter=ID`) and a « MES ÉQUIPES » button; an account with no subscription sees neither. A supporter sees no match of the club in the list of the library. | SYS-SHARE-40, -41 |
| `UI-LIBRARY-22` | **Club link** (slice A3c, SYS-SHARE-38). For a signed-in account, « 🔗 LIEN DU CLUB » sits beside « ☁ ACTUALISER LE SERVEUR » (the two side by side on a phone). It opens the sheet of `-21` for the club of the account (its personal club until the clubs of slice B): « ＋ CRÉER LE LIEN DU CLUB » creates a link that lists the live matches of the club, shown ONCE with « COPIER », with no expiry (« sans expiration »); the working club links are listed and « RÉVOQUER » asks for a confirmation (« Ceux qui l’ont reçu ne verront plus les matchs du club »). The link is `spectator.html#club=TOKEN&p=PROJECT&k=PUBLISHABLE_KEY`. Hidden when signed out. | SYS-SHARE-38 |
| `UI-LIBRARY-25` | **Layout of the list.** The screen is a column: heading, filters, optional strip of live teams, server tools (refresh, club link, supporters, my teams), the scrollable list, the status line and the action bar. Only the list scrolls and it takes all the remaining height, whatever optional blocks are shown: the server tools never push the list to the bottom nor overlap a row. The wordmark of the top bar is « VollEYes ». | Product |
| `UI-LIBRARY-26` | **Send to my account** (SYS-SHARE-13). For a signed-in account, a match kept on the device only (not the one being captured, not a copy of the server, with its events) shows « ☁ ENVOYER VERS MON COMPTE » in the action bar, a 48 px button like the others. It sends the match to the active club as a new synchronized match, then refreshes the server list; sending it again adds nothing. Status messages: sending, sent, or the reason of the failure. The local match stays local. |
| `UI-LIBRARY-27` | **Delete from the server** (SYS-SHARE-14, migration 010 mock-up 3). In the details of a match of the server (a copy or a match not yet downloaded), an admin of the active club sees « SUPPRIMER DU SERVEUR » under the fields; it is hidden for another role, when signed out, for a local match and for the match being captured on this device. The button opens a confirmation in the same sheet: the match and all its actions are erased from the server for the whole club, its share links stop working, the copy on this device stays and can still be exported; « SUPPRIMER DU SERVEUR » (red) or « Annuler ». On success the sheet closes, the match leaves the server list and the status says « Match supprimé du serveur. La copie de cet appareil reste. »; a failure gives its reason and keeps the sheet. | SYS-SHARE-14 |
| `UI-LIBRARY-28` | **Invitation kit** (onboarding S3, mock-up B). In « SUPPORTERS DU CLUB », above the followable teams, « D’OÙ VIENNENT LES N ABONNÉS » lists six channels with a number and a yellow bar each: QR au bord du terrain, Affiche, Instagram, Invitation d’un supporter, « 🔔 ÊTRE PRÉVENU » en direct, Lien copié / autre (hidden when the server does not answer). Once a subscription link is made, « 🎁 KIT D’INVITATION » (yellow, full width) opens a sheet « KIT D’INVITATION » that says the link will not be shown again, with four tabs: LIEN (the link, « Copier », « Envoyer »), QR (the QR code, « ⬇︎ ENREGISTRER LE QR (PNG) », 1024 px), AFFICHE (preview of the poster: club name, « Suivez nos matchs en direct », QR code, « Scannez · abonnez-vous · soyez prévenu », three steps including « 15 ans ou plus »; A4 / A3; « 🖨 IMPRIMER / PDF » prints the poster alone on the page) and INSTAGRAM (a 1080 × 1080 picture: club name, « Nos matchs en direct », QR code, « 🔔 Soyez prévenu à chaque match »; « ⬇︎ ENREGISTRER L’IMAGE » shares the file on iPhone and iPad, downloads it elsewhere; « COPIER LA LÉGENDE », with the link, and a note that Instagram links are clickable only in the bio or a story). The club name comes from the clubs of the account kept on the device; without it the kit goes without the name. In « MES ÉQUIPES », each club has « 👋 INVITER UN PROCHE » (yellow): the sheet « INVITER UN PROCHE » with LIEN and QR only, and a line saying the club never sees from whom; « Vous avez déjà 10 invitations en cours… » when the limit is reached. Closing a sheet forgets the link. | SYS-SHARE-45, -46 |
| `UI-LIBRARY-29` | **Three levels and the directory, club side** (onboarding S4, mock-up 4A, SYS-SHARE-47). In « SUPPORTERS DU CLUB », the section « ANNUAIRE « CLUBS » » comes first: a switch « Apparaître dans l’annuaire » and the field « Ville du club »; the switch needs a city (« Indiquez la ville du club pour apparaître dans l’annuaire. ») and then says « Le club apparaît dans l’annuaire, avec ses équipes publiques. »; a new city is saved when the field is left; a personal club gets a note instead (« Un club personnel n’apparaît jamais dans l’annuaire. »). The channels of `-28` gain « Annuaire « Clubs » » (seven). Each team of the list has a three-position control « NON SUIVABLE · PAR LIEN · PUBLIQUE » (one choice, radio semantics, 44 px), saved at once. Only the club `ADMIN` can change them; a refusal of the server is shown. | SYS-SHARE-47 |
| `UI-LIBRARY-30` | **Start and final result, supporter side** (onboarding S5, SYS-SHARE-49). In « MES ÉQUIPES », under each followed team, two switches « Début du match » and « Résultat final » (on by default), saved at once for that team; a team not followed has none. The device switch « Me notifier » stays the one of `-24`. | SYS-SHARE-49 |
| `UI-LIBRARY-31` | **Views of a match in SCORE or JOUEUR** (product owner, 2026-12-18). Such a match opens in the Spectator View only: « Vue coach » and « Rapports » are disabled in the action bar while it is selected, and a double-click or Enter opens the Spectator View; a COMPLET match keeps the three views (UI-COACH-25). A match of the server not downloaded yet keeps the three buttons: opening it downloads it first, then a SCORE or JOUEUR match opens in the Spectator View, and its row then shows its mode. | Product owner, 2026-12-18 |
| `UI-LIBRARY-32` | **Room of the device** (audit D4, mock-up C, `js/library-storage.js`). The browser gives the application about 5 MB; the history of the library keeps at most 3.5 MB of it. Beyond, the oldest matches kept on the server (downloaded from it, or captured synchronized) leave the device first; they can be downloaded again. A match kept on this device only is never removed by this budget. | Product owner, 2026-12-19 |
| `UI-LIBRARY-33` | From 80 % of the room used by the application, a banner « Appareil presque plein » sits above the list with the room used (« 4,1 Mo sur les 5,0 Mo de l’appareil ») and « Libérer de la place › », which opens the sheet of `-34`. | Product owner, 2026-12-19 |
| `UI-LIBRARY-34` | When saving to the library fails because the device is full, the save throws as before (the current match is never cleared) and the sheet « Plus de place sur l’appareil » opens at the bottom: a bar of the room used, « N matchs · X Mo utilisés sur l’appareil », « Exporter puis supprimer les anciens » (the oldest matches are ticked until the application would use 60 % of the room), « Choisir les matchs à supprimer » (nothing ticked) and « Plus tard ». The list shows each match with its date, its size and « aussi sur le serveur »; neither the current match nor the demonstration match is offered. Exporting saves each match as its own `.json` file that the library can import again (shared in one go on iPhone and iPad, downloaded one by one elsewhere); the matches are deleted only once the export went through. | Product owner, 2026-12-19 |
| `UI-LIBRARY-35` | **Export for QuintesScene** (mock-up C). For the selected match, « Exporter pour QuintesScene » opens a sheet: the whole team (chosen first) or one player, each with its number of actions, then the export (SYS-JSON-19, all results) and the link to the site. A match of the server is read first. The button is absent for a match entered by the score only; a match without recorded times says so and offers no export. | Product owner 2027-01-02 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Offline | « HORS LIGNE » in the top bar; everything works. |
| Imported name with HTML | Shown as text (SYS-SEC-01). |
| Device full | Banner from 80 % (`-33`); a failed save keeps the current match and opens the sheet (`-34`). |

## 6. Data

Reads the active match and the history; writes the history (imports), the filter and selection keys, and the
selected document for a view (SYS-DATA 6.1).

## 7. Interface

`#matchLibraryScreen`: `#matchLibraryBack`, `#matchLibraryImport` / `#matchLibraryFile`, `[data-library-filter]`,
`#libraryAllCount`, `#libraryLiveCount`, `#libraryFinishedCount`, list `#matchLibraryList` (`role="listbox"`),
`.library-main`, `.library-meta`, `.library-entry-score|player|full`, `.library-cloud`, `[data-library-info]`, `#libraryLegend` (the note), `#matchLibraryStatus`, `.library-action-bar` (`[data-library-open]`);
dialogs `#matchInfoDialog`, `#matchHubDuplicate` (`#matchHubOpenExisting`, `#matchHubImportCopy`); room of the device `#libraryStorageBanner`, `#libraryStorageDialog` (`[data-storage-step]`, `[data-storage-pick]`, `[data-storage-go]`), `window.VolleyLibraryStorage`.

## 8. Accessibility and language

Listbox semantics and keyboard navigation; touch targets at least 44 px, and at least 48 px for the buttons of the action bar, « 🔗 PARTAGER CE MATCH » included; the action bar respects the safe areas.
Texts: `library.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-LIBRARY-01`, `-03` | `tests/library/test_match_library.py::test_finished_filter_includes_local_and_imported_matches`, `::test_live_match_is_one_selected_row_with_fixed_action_bar` |
| `UI-LIBRARY-02`, `-05` | `tests/library/test_match_library.py::test_empty_library_has_new_header_filters_and_disabled_actions`; `tests/home/test_themes.py::test_library_title_and_import_button_do_not_overlap_on_iphone_13` |
| `UI-LIBRARY-04` | `tests/library/test_match_library.py::test_rows_keep_the_match_and_its_details_readable_at_narrow_phone_width`; `tests/home/test_navigation_visual.py::test_match_library_rows_and_fixed_actions_fit_phone_and_tablet` |
| `UI-LIBRARY-06`, `-07` | `tests/library/test_match_library.py::test_filter_and_selection_are_persisted_and_keyboard_accessible` |
| `UI-LIBRARY-08`, `-12` to `-14` | `tests/library/test_match_library.py::test_import_validation_duplicate_and_read_only_metadata_remain_available` |
| `UI-LIBRARY-09` to `-11` | `tests/library/test_match_library.py::test_selected_match_actions_keep_coach_spectator_and_reports_routes` |
| `UI-LIBRARY-18` | `tests/library/test_match_library.py::test_each_mode_of_analyse_et_consultation_offers_its_own_actions` |
| `UI-LIBRARY-19` | `tests/library/test_match_library.py::test_the_reference_match_is_a_match_of_the_library_like_any_other`, `::test_the_older_reference_copy_is_removed_and_a_changed_demo_match_replaces_the_stored_one`; `tests/unit/demo-revision.test.js` |
| `UI-LIBRARY-16` | `tests/home/test_role.py::test_watch_matches_opens_the_library_with_the_spectator_view_only_and_goes_back_home` |
| `UI-LIBRARY-17` | Manual: on the iPad, in Nuit, Carbone and Clair, check the accent of the library and the court icon |
| `UI-LIBRARY-15` | Manual review: `match-hub.js` `emit()` dispatches a `CustomEvent` only |
| `UI-LIBRARY-20` | `tests/library/test_server_matches.py::test_server_matches_appear_in_the_one_list_with_a_cloud_mark`, `::test_signed_out_there_is_no_server_list_and_no_refresh_button`, `::test_opening_a_server_match_downloads_a_copy_kept_on_the_device`, `::test_a_match_already_on_the_device_is_not_listed_twice`, `::test_refresh_offline_keeps_the_last_list_and_says_so`, `::test_signed_out_from_another_page_the_copies_leave_at_the_next_start`, `::test_another_account_never_finds_the_copies_of_the_previous_one`, `::test_offline_with_a_session_waiting_the_copies_stay`; `tests/unit/sync-document.test.js` |
| `UI-LIBRARY-21` | `tests/library/test_share_links.py` (button, list of working links, creation shown once, revocation with confirmation, phone); `tests/home/test_navigation_visual.py::test_match_library_rows_and_fixed_actions_fit_phone_and_tablet` (the four buttons of the bar are at least 48 px); `tests/test_sys/test_share.py::test_4_the_coach_shares_a_server_match_and_sees_the_active_link` (TEST_SYS, real server) |
| `UI-LIBRARY-23` | `tests/library/test_share_links.py::test_the_supporters_sheet_has_followable_switches_counts_and_a_subscription_link`, `::test_the_supporters_button_is_hidden_when_signed_out`; `tests/test_sys/test_devices.py::test_8_the_coach_supporters_sheet_lists_the_team_and_makes_it_followable` (TEST_SYS, real server) |
| `UI-LIBRARY-24` | `tests/library/test_supporter.py` (landing, the 15 or older box, configuration from the link, revoked link, subscription, live list, no section without subscription, leaving, notification switch), `tests/unit/sw-push.test.js` |
| `UI-LIBRARY-25` | Visual check (6 matches, 2 live, phone 390 px); no automated test yet. |
| `UI-LIBRARY-26` | `tests/test_sys/test_requirements.py::test_share_13_a_local_match_file_is_sent_to_the_account_once` |
| `UI-LIBRARY-27` | `tests/home/test_privacy.py::test_a_club_admin_deletes_a_match_from_the_server`, `::test_a_coach_does_not_see_delete_from_the_server`; pgTAP 001 (`delete_match`, club admin only) |
| `UI-LIBRARY-28` | `tests/library/test_invite_kit.py` (counts per channel, four tabs, plain link, channel of the QR, PNG, poster A4/A3 printed alone, Instagram 1080 × 1080 and caption, no club name, iPhone 13 width, link forgotten, channel sent with the subscription, unknown channel dropped, invitation by a supporter, `TOO_MANY`) |
| `UI-LIBRARY-29` | `tests/library/test_directory_settings.py` (three levels, directory needs a city, new city saved, personal club, channels); `tests/library/test_share_links.py`; pgTAP 013 |
| `UI-LIBRARY-30` | `tests/library/test_directory_settings.py::test_a_follower_chooses_the_start_and_the_final_result_per_team`; pgTAP 013 |
| `UI-LIBRARY-22` | `tests/library/test_share_links.py::test_the_club_link_button_creates_a_link_with_no_expiry_and_a_club_fragment`, `::test_the_club_link_sheet_lists_and_revokes_club_links`, `::test_the_club_link_button_is_hidden_when_signed_out` |
| `UI-LIBRARY-31` | `tests/library/test_match_library.py::test_a_score_or_player_match_opens_in_the_spectator_view_only`; TEST_SYS `tests/test_sys/test_score_entry.py::test_a_score_match_reaches_the_server_and_opens_in_the_spectator_view_only` (real server: points T and A kept, mode known after the download) |
| `UI-LIBRARY-32` | `tests/unit/library-storage.test.js` « over the budget, the oldest matches kept on the server leave the device first » |
| `UI-LIBRARY-33` | `tests/library/test_storage_room.py::test_no_banner_while_the_device_has_room`, `::test_from_80_percent_the_banner_says_the_device_is_almost_full` |
| `UI-LIBRARY-34` | `tests/library/test_storage_room.py::test_a_failed_save_opens_the_sheet_and_keeps_the_current_match`, `::test_choosing_the_matches_deletes_only_those_from_the_device`, `::test_export_then_delete_downloads_each_oldest_match_as_its_own_file`; `tests/unit/library-storage.test.js` « the oldest matches are proposed until enough room is freed, never the current or the demonstration match » |
| `UI-LIBRARY-35` | `tests/spectator/test_quintesscene_export.py` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; replaces the library part of `docs/archive/superseded-specs/VolleyLive_Match_Library_Specification.md` (texts now quoted in French). |
| 1.1 | 2026-11-29 | The title wraps on phones instead of running under « Importer » (-02). |
| 1.2 | 2026-12-08 | Spectator mode « VOIR MATCHS » (`-16`); cyan accent in Nuit and a volleyball court icon on « Vue coach » (`-17`). |
| 1.3 | 2026-12-08 | The cards of ANALYSE & CONSULTATION open the library in their own mode (`-18`). |
| 1.4 | 2026-12-08 | The reference match is listed in the library like any other match (`-19`). |
| 1.5 | 2026-12-09 | The library holds the demonstration match « Atlantique V3 » instead of the test reference; refreshed when its content changes (`-19`). |
| 1.6 | 2026-12-09 | The demonstration match is « Atlantique V3 »; the copy of V2 is removed from the device (`-19`). |
| 1.7 | 2026-12-10 | Demonstration match « Atlantique V4 » (controlled digs recorded, so that the defence is no longer 0 % for everyone); the copy of V3 is removed from the device (`-19`). |
| 1.8 | 2026-12-11 | Matches of the server in the same list, with a copy downloaded on opening (`-20`). |
| 1.9 | 2026-12-12 | Sign-out removes the copies of the server from the device (`-20`, `SYS-SHARE` O5). |
| 1.10 | 2026-12-12 | Share a match by link (`-21`). |
| 1.11 | 2026-12-12 | Club link button and sheet (`-22`). |
| 1.13 | 2026-12-12 | Notification switch in « Mes équipes » (`-24`). |
| 1.12 | 2026-12-12 | Supporters: club sheet (`-23`), supporter landing, « Mes équipes » and live section (`-24`). |
| 1.14 | 2026-12-12 | List layout: the server tools no longer push the list down (`-25`); wordmark « Volley Horizon ». |
| 1.15 | 2026-12-13 | The share button of the action bar is a 48 px touch target like the three others (it was 44 px); TEST_SYS traces `-21`, `-22`, `-23` on the real server. |
| 1.16 | 2026-12-13 | « Envoyer vers mon compte » in the action bar (`-26`, SYS-SHARE-13). |
| 1.17 | 2026-12-16 | The share sheet sets the optional Twitch channel of the recorded match (`-21`, UI-SPECTATOR-VIDEO). |
| 1.18 | 2026-12-16 | The « Me notifier » switch of « MES ÉQUIPES » is a 44 × 26 px switch (`-24`; it was shown as an unstyled white button). |
| 1.19 | 2026-12-17 | The Twitch channel set in the share sheet is also written on the server (`-21`, UI-SPECTATOR-VIDEO-19). |
| 1.20 | 2026-12-17 | `-27` delete a match from the server in the match details (club admin, the copy on the device stays). |
| 1.21 | 2026-12-17 | `-24` the « 15 ans ou plus » box to create a supporter account. |
| 1.22 | 2026-12-17 | `-28` invitation kit (QR, poster, Instagram), subscribers per channel, « INVITER UN PROCHE » (onboarding S3). |
| 1.23 | 2026-12-18 | `-29` three levels per team and the directory section, `-30` start and final result per followed team (onboarding S4 + S5). |
| 1.24 | 2026-12-18 | Row in two levels: the match, then centred below « EN DIRECT » or the date, the entry mode and « serveur »; red score instead of the live dot; outline ⓘ (`-04`, mock-up C); the legend becomes one note (`-02`); details give the entry mode and where the match is saved (`-08`); SCORE and JOUEUR open in the Spectator View only (`-31`). |
| 1.25 | 2026-12-19 | Room of the device (audit D4, mock-up C chosen by the product owner): budget of the library (`-32`), banner from 80 % (`-33`), sheet to export then delete or choose the matches (`-34`). |
| 1.26 | 2026-12-21 | Audit lot F: `-19` the demonstration match carries its revision (`demoRev`); a copy with the current revision is neither downloaded nor compared at each opening. |
| 1.27 | 2026-12-21 | Audit lot G: the source of the file in the details is translated (`-08`). |
| 1.28 | 2026-12-24 | Intense theme removed (`-17`). |
| 1.29 | 2026-12-27 | Lot C review (audit 2026-12-27): only the French texts of index.html in « vous », the Settings subtitle « Langue, thème et rôle ». No requirement changes. |
| 1.30 | 2026-12-30 | UI-LIBRARY-20: the copies of another account leave the device at the start and at a change of account |
| 1.31 | 2026-12-31 | The wordmark of the top bar is the VollEYes logo (`-25`). |
| 1.32 | 2027-01-02 | The live matches of the followed teams carry the marks of SYS-SHARE-56. |
| 1.33 | 2027-01-02 | UI-LIBRARY-35: export of the actions of a match for QuintesScene. |
