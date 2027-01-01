# UI-HOME — Home, navigation and Settings

| Field | Value |
|---|---|
| Spec ID | `UI-HOME` |
| Status | Current |
| Version | 1.47 |
| Applies to | VollEYes v1.30.0 |
| Last review | 2027-01-01 |
| Source of truth | `index.html` (`#homeScreen`, `#setupCaptureScreen`, `#insightsScreen`, `#settingsScreen`), `js/index-navigation-new-match.js` (`VolleyShell`), `settings.js`, `js/shared-theme.js`, `js/shared-role.js`, `js/orientation-advice.js`, `match-hub.js` (`displayScreen`), `match-hub.css` |
| Related specs | UI-HUB, UI-TEAMS, UI-LIBRARY, UI-COACH, UI-SPECTATOR, UI-REPORTS, UI-CAPTURE (gamepad, orientation), SYS-I18N (language), SYS-DESIGN-09 (themes), SYS-PWA (install hint), DOM-MATCH-05 (format) |

## 1. Purpose

The application shell: the Home screen, the two workspaces that separate writing official match data from reading
it, the navigation between screens, and Settings.

## 2. Scope

- In scope: Home, the PRÉPARATION & SAISIE and ANALYSE & CONSULTATION workspaces, screen switching and back paths,
  Settings (language, theme, gamepad setup, recommended capture orientation).
- Out of scope: the screens opened from the workspaces (their own UI-* specs).

## 3. Definitions

- Write workspace: PRÉPARATION & SAISIE (official data). Read workspace: ANALYSE & CONSULTATION (read only).

## 4. Requirements

### 4.1 Home and workspaces

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-HOME-01` | Home shows, over the official artwork shown in every theme (a coach in front of a holographic Coach View in a gym during a match, in one file `images/home/home-scene.jpg` at 2:3; portrait: the picture fills the whole page, only cropped at the sides, never stretched, the brand above the cards, lowered to the bottom of the net so that it does not hide the head of the coach nor the virtual screen (product owner, 2026-12-31), and all the cards visible in the foreground at the bottom, over the court; landscape: the picture at full height on the left, not resized, the brand and the cards on the right; the brand stays light with a dark halo for legibility, only the cards follow the theme), the brand « VollEYes », (the cards shown depend on the role, `-17`) a compact write card « PRÉPARATION & SAISIE », a compact read card « ANALYSE & CONSULTATION », the « RÉGLAGES » card — without tagline or explanation lines under the titles — and the build label « Version `<VERSION>` · build `<n>` » (the branch only in its tooltip), stamped at each commit by `tools/stamp_build.py` (`n` = commits of the branch, merged commits included). | Product |
| `UI-HOME-02` | PRÉPARATION & SAISIE offers, in this order, « SAISIE DE MATCH » (UI-HUB) and « GESTION DES ÉQUIPES » (UI-TEAMS), and reminds that score, service, rotation and events can only be changed in Match Capture. | SYS-ARCH-07 |
| `UI-HOME-03` | ANALYSE & CONSULTATION offers, in this order, « BIBLIOTHÈQUE DE MATCHS », « VUE COACH », « VUE SPECTATEUR » and « RAPPORTS DE MATCH », and reminds that nothing can be changed from these views. Coach View, Spectator View and reports are always reached through a match chosen in the Match Library, which then offers only the action of the card chosen (UI-LIBRARY-18). | SYS-ARCH-07 |
| `UI-HOME-04` | On the home in the Nuit theme, the write card is cyan and the read cards violet (the screens they open share one frame and one accent, SYS-DESIGN-13); in Carbone and Clair, the write card carries the theme accent and the read card stays neutral (SYS-DESIGN-09). Red, green and yellow are not used for navigation. | SYS-DESIGN |
| `UI-HOME-05` | No Advanced Statistics entry or route exists (removed in v1.25.0). | Product decision |

### 4.2 Navigation

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-HOME-06` | Exactly one screen is visible at a time; opening a screen hides the others and resets its scroll position. | Product |
| `UI-HOME-07` | Each back button (« ‹ ACCUEIL », « ‹ PRÉPARATION », « ‹ ANALYSE ») returns to the parent screen and puts the focus on the card that opened the child. Below 390 px the back buttons show « ‹ » only, their label staying available to screen readers. | Accessibility |
| `UI-HOME-08` | The MATCH CAPTURE entry refreshes the Match Hub each time it opens; « Reprendre la saisie » summarises the active match. | UI-HUB |

### 4.3 Settings

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-HOME-09` | « Réglages » has no match format (removed on 2026-12-24, product owner): the format is chosen at the start of the match, on the entry screen of New Match (UI-WIZARD-10), which proposes the last choice (« 3 SETS GAGNANTS » at first). | DOM-MATCH-05 |
| `UI-HOME-10` | « Réglages » sets the language, Français or English (SYS-I18N-02). | SYS-I18N |
| `UI-HOME-11` | « ENREGISTRER » saves and shows « Réglages enregistrés. » (and reloads when the language changed); « ← ACCUEIL » returns without saving. The capture input modes are not set here (UI-CAPTURE-11). | Product |
| `UI-HOME-12` | « Thème » offers « NUIT » (default), « CARBONE » and « CLAIR » (EN: NIGHT, CARBON, LIGHT) with their subtitles (« bleu nuit · cyan », « noir · graphite · champagne », « gris · cobalt »), three on one row from 720 px, one column below (SYS-DESIGN-09); the chosen theme applies at once, is stored on the device and is restored before the page is painted; a stored « ciment » or « intense » (removed theme) becomes « CLAIR ». | SYS-DESIGN-09 |
| `UI-HOME-13` | « Manette » opens the gamepad setup: the VALIDATE, BACK and UNDO bindings (learned by pressing a controller button) and haptics, in the interface language; the panel keeps the keyboard focus and Escape closes it (SYS-DESIGN-12); the controller drives FOCUS only (UI-CAPTURE-21). The capture screen has no setup button of its own. | UI-CAPTURE-11 |
| `UI-HOME-14` | « Orientation conseillée pour la saisie » recognises the device from its screen size (or names the closest known one) and shows, for each input mode, the smallest input-button size in portrait and in landscape and the advised orientation (bigger buttons; « Indifférent » below 4 px of difference); « Voir tous les appareils » shows the full matrix. Data: `js/orientation-matrix.js`, generated by `tools/orientation_matrix.py`. | UI-CAPTURE |
| `UI-HOME-15` | Settings shows the card « Reconnaissance vocale (SPEECH) »: the recognition test and the two controller buttons of the voice capture (UI-CAPTURE-VOICE-17). | UI-CAPTURE-VOICE-17 |
| `UI-HOME-17` | **Role.** The home offers the card of the role of the user, « Réglages » staying for everyone: SCORER → « PRÉPARATION & SAISIE » (`-02`); COACH (default) → « ANALYSE & CONSULTATION » (`-03`); SPECTATOR → « VOIR MATCHS » (a read card like the insights, `#homeWatch`); ADMIN → every card at once. The role is `html[data-role]`, applied before the first paint, stored under `volleyLive.role.v1`; an unknown stored value is COACH. It chooses what the home offers, not what the app allows (SYS-SEC). | Product (2026-12-08) |
| `UI-HOME-18` | « Rôle » in Settings shows the role given by the account (`-32`: SCORER, COACH, SPECTATOR, ADMIN or INDIVIDUAL), shown « SCOREUR », « COACH », « SPECTATEUR », « ADMIN », « PARTICULIER » in French, with its detail and what it allows; it is read only, nothing can be chosen (since 2026-12-30; before, the user picked it). « VOIR MATCHS » opens the match library for the Spectator view (UI-LIBRARY-16) and its back button returns to the home. | Product (2026-12-08) |
| `UI-HOME-16` | Retired on 2026-12-09 (product owner): Settings no longer has the card « Indicateurs de la fiche joueur »; the indicators of the sheet are fixed by the position (UI-PLAYER-CARD 4.14). The key `volleyLive.playerTiers.v1` is deleted when the Coach View loads. | UI-PLAYER-CARD-97 |
| `UI-HOME-19` | **Account** (synchronized mode, SYS-SHARE-29, -33). The first card of Settings is « Compte ». The build ships the publishable key of the server in `js/sync-config.js` (passe 1.0, S01), so nothing is set up on a device and the server fields below are not shown. Only where the synchronization is not configured (a build without key, development) it says that the matches stay local and offers two fields, the server address (filled in) and the public key (`sb_publishable_…`), with « ENREGISTRER ET ACTIVER »: both are required, a secret key (`sb_secret_…`, `service_role`) is refused with a message, and the values are stored in `volleyLive.syncConfig.v1` before the application reloads. Signed out it shows « Non connecté », a short explanation, the fields e-mail and password and the buttons « SE CONNECTER » and « CRÉER UN COMPTE »: empty fields are refused with a message, a refusal of the server is shown as text, and when the server asks to confirm the e-mail address the message says so. Signed in it shows the e-mail, the chips « PROFIL INDIVIDUEL » and « ENVIRONNEMENT PERSONNEL » and « SE DÉCONNECTER ». An anonymous session is never shown as signed in. The card does not scroll sideways on a phone or an iPad. | SYS-SHARE-29 |
| `UI-HOME-20` | **Status pill.** Signed in, the home shows a pill at the top right, « CONNECTÉ »; during a synchronized match (UI-WIZARD-09) it shows the state of the outbox instead: « À JOUR » (green), « N EN ATTENTE » and « NOUVEL ESSAI · N » (orange), « HORS LIGNE · N », « CONFLIT » and « À VÉRIFIER » (red) (SYS-SHARE-16). A tap opens Settings. Hidden when signed out. In the capture screen the same states are shown by a dot and a banner (`UI-CAPTURE-24`). | SYS-SHARE-16 |
| `UI-HOME-21` | **Launch animation.** At the first opening of the application in a session, before the home, a full-screen animation of about 8 seconds plays: a night sky with stars only, the ball of the logo appears in the half-light (since 2026-12-31 the ball of the official logo inside the original gold ring, `images/splash/logo-before.png` and `icons/icon-512.png`, product owner: the eye opening was tried and dropped the same day), the dawn rises with the sun on the ring of the ball, then the signature « See Beyond the Score » appears (the same in both languages, Barlow Semi Condensed italic), and the animation fades into the home. Nothing else is shown (no title, no buttons). It starts at once (it is the first element loaded; the page and the launch image of iOS are night black, no white flash), is skipped by a tap, plays once per session, is not played when the device asks for reduced motion, makes no sound, and is not played in automated tests unless the address carries `?splash`. | Product decision |
| `UI-HOME-22` | **Active club** (SYS-SHARE-24). Signed in, the account card shows the active club in its second chip (« ENVIRONNEMENT PERSONNEL » for the personal one). With two clubs or more, a « Club actif » list shows each club with the role of the account; changing it applies at once: the next match is created in that club, the club link and the supporters sheet are those of that club, and the library shows its server matches. The choice is kept per account; a club the account has left falls back to the personal environment. |
| `UI-HOME-23` | **Age and privacy at sign-up** (SYS-SHARE-26). The box « J’ai 15 ans ou plus » and the acceptance of the privacy policy are asked where the account is created: « Connexion » (UI-ADMIN-42), the sheets of the supporter, the invitation. The account card of Settings only signs in; signed in, it links the privacy page under its buttons. | SYS-SHARE-26, UI-HOME-33 |
| `UI-HOME-24` | **Delete my account** (SYS-SHARE-14, mock-up 2A). Signed in, the account card shows « SUPPRIMER MON COMPTE » (red outline) under « SE DÉCONNECTER », after a separator. It opens a bottom sheet that reads the server first (`account_deletion_preview`): it lists what is erased (the account, the personal space and its n matches, the subscriptions and followed teams), what the club keeps (the n matches recorded for a club, handed to another admin; the line is left out at 0) and that the matches stay on this device. The final button « SUPPRIMER DÉFINITIVEMENT » (red) is enabled only once the word SUPPRIMER (English: DELETE) is typed, in any case; « Annuler » or a tap outside closes the sheet and changes nothing. On success the device is signed out, the account lists of the device are forgotten, the matches of the device stay and the card says « Compte supprimé. Les matchs de cet appareil sont toujours là. ». If the account is the last admin of a club that has other members (`LAST_ADMIN`), the sheet says « SUPPRESSION IMPOSSIBLE POUR L’INSTANT », names the club, asks to name another admin first and offers « GÉRER LE CLUB » (`admin.html`), without a delete button. A server failure is shown in the sheet. The sheet fits the iPhone 13. | SYS-SHARE-14 |
| `UI-HOME-25` | **Privacy page** (SYS-SHARE-26, mock-up 4). The « Confidentialité » link and the version label sit at the top of Settings, in one framed line (passe 1.0, S04; no longer on the home). `privacy.html` is a standalone page, French or English after the language of the application (FR / EN buttons switch it): who is responsible and the contact, without an account, with an account (Supabase, Frankfurt; GitHub Pages), what the publisher sees (accounts, subscriptions, followed teams, the list of matches with score and author, share links, for running and support only; a club sees numbers only, SYS-SHARE-50; the report of a refused point by the device, code and match only, kept 30 days, SYS-SERVER-20; text version 3, 2026-12-21), what spectators see (first name and number, Twitch after consent), notifications, age (15 or older), retention and deletion, rights (CNIL). The publisher name and the contact stay « [À COMPLÉTER] » until the product owner gives them. It fits the iPhone 13 without sideways scroll and is kept by the service worker. | SYS-SHARE-26 |
| `UI-HOME-26` | **Sign-in by a link by e-mail** (spectator onboarding S2, SYS-SHARE-44, mock-up 5). **Changed 2026-12-28 (product owner):** the account card of Settings has no « RECEVOIR UN LIEN PAR E-MAIL » button. Signed out it shows, in this order: the e-mail, the « 15 ans ou plus » box (`-23`), the password, then « SE CONNECTER » and « CRÉER UN COMPTE » (greyed until the box is ticked). The link by e-mail stays in the sign-in sheet of the spectator who follows a team (SYS-SHARE-44) and in the admin console; back from the link, the code leaves the address. | SYS-SHARE-44 |
| `UI-HOME-27` | **Card « CLUBS »** (onboarding S4, SYS-SHARE-47). After the card of `-17` for SPECTATOR, COACH and ADMIN (not for SCORER, who records), a read card « CLUBS » opens the directory of the Spectator View (`spectator.html#clubs`, UI-SPECTATOR-18). | SYS-SHARE-47 |
| `UI-HOME-28` | **Setting « Écran de démarrage »** (product owner, 2026-12-19, mock-up A). After « Thème », a card « Écran de démarrage » holds one box « Afficher l’animation au lancement » (« « See Beyond the Score » · une touche pour la passer »), ticked by default. The change is stored at once, like the theme (`volleyLive.splash.v1`: `on` / `off`); unticked, the animation of `-21` never plays, even when forced by `?splash`. | Product owner |
| `UI-HOME-29` | **Forgotten password** (product owner, 2026-12-19, mock-up A). Signed out, a link « Mot de passe oublié ? » under « SE CONNECTER » / « CRÉER UN COMPTE » needs the typed e-mail (« Saisissez votre adresse e-mail. »), not the « 15 ans ou plus » box, and asks the server for a reset e-mail; the card says « E-mail envoyé à {e-mail}. Ouvrez le lien sur cet appareil pour choisir un nouveau mot de passe. » or the reason of a refusal. The link opens this page on this device, signed in and in recovery (event `PASSWORD_RECOVERY`, or a link used within an hour of the request, key `volleyLive.reset.v1`): Settings open by themselves on a box « NOUVEAU MOT DE PASSE » (« Vous êtes connecté par le lien reçu. Choisissez votre nouveau mot de passe. »), with the new password, its confirmation, « ENREGISTRER » and « ANNULER ». Fewer than 8 characters or two different entries are refused with a message and the typed values stay; saved, the card says « Mot de passe enregistré. » and the box closes. « ANNULER » keeps the account signed in with its password unchanged. Signed in, « CHANGER DE MOT DE PASSE » opens the same box. | SYS-SHARE-29 |
| `UI-HOME-30` | **Settings buttons at the top** (product owner 2026-12-28). On the Settings page « ‹ ACCUEIL » is in the bar at the top left and « ENREGISTRER », filled with the accent, beside the title (SYS-DESIGN-13, 2027-01-01), above the cards, not at the bottom of the page; the « Réglages enregistrés. » message is shown under the title. | User request 2026-12-28 |
| `UI-HOME-31` | **Folded account card** (product owner 2026-12-28, variant A). The card « Compte » of Settings is one line (about 56 px): « Compte », « Non connecté » or the e-mail address, and « Se connecter ›» or « Gérer ›»; a tap unfolds it (the sign-in form or the account), a second tap folds it. It unfolds by itself when it has something to say (a message, the reset link, the password box, a request running) and folds again after a successful sign-in or a sign-out. When the server is not configured the key form stays open. | User request 2026-12-28 |
| `UI-HOME-32` | **Role given, not chosen** (product owner 2026-12-30, variant A, `js/role-account.js`). The user never picks the role. Not signed in: SPECTATOR (public clubs only, no match of a club, no score entry). Signed in with no staff role: INDIVIDUAL (« PARTICULIER »; public clubs, the matches of the followed clubs and teams, a score or one player in focus mode, not the full capture, no « Insights » card; the wizard offers SCORE and PLAYER only). Signed in with a staff role: the highest of ADMIN, COACH, SCORER over the clubs of kind CLUB (the personal club is ignored). Without network an expired session cannot be renewed: while it is still on the device the known role stays (a scorer keeps the capture in a gym); only a real sign-out, or a session the server refuses, gives SPECTATOR. Settings shows the role as a chip with a ✓/✕ list of what it allows, and no button. | Product owner |
| `UI-HOME-33` | **Type of account** (variant B, product owner 2026-12-30). « CRÉER UN COMPTE » of the account card opens the sign-up of « Connexion » (back arrow to the application), which asks first who the person is, in a list: « Un particulier » (e-mail, password, age, privacy), « Un joueur » (« Bientôt », not selectable until the club can validate a player), « Staff d’un club » (explains the invitation by the club), « Un club » (the club request). | Product owner |
| `UI-HOME-34` | **Sign in from the home** (product owner 2026-12-31, variant C: « connexion est caché dans Réglages, ce qui peut être déroutant pour de nouveaux arrivants »). Signed out, with the server configured, the home shows two buttons side by side above « RÉGLAGES »: « SE CONNECTER » (filled, accent colour) opens Settings on the unfolded account card with the e-mail field focused, « CRÉER UN COMPTE » (outlined) opens the sign-up of « Connexion » like the account card (`-33`). Hidden when signed in and while an address waits for its confirmation (the pill of `-20` says it). | Product owner |
| `UI-HOME-35` | **Coloured tiles of the cards** (product owner 2026-12-31, variant B). The icon of each card of the home, of « Préparation & saisie », of « Saisie de match », of « Gestion des équipes » (new team, import) and of « Analyse & consultation » is a drawn white pictogram (inline SVG) on a glossy gradient tile, one colour per function, the same in every theme: cyan for the capture (board and pen), violet for the analysis (chart), gold for watching (eye with a ball), green for the clubs (crest), grey for the Settings (gear), blue for the teams and the match library, teal for the reports. | Product owner |
| `UI-HOME-36` | **Readable signature on the photograph** (variant A, product owner 2026-12-31). In portrait, where the photograph of the net runs behind the brand, the VollEYes logo and the signature « See Beyond the Score » carry a dense dark halo tight on the letters; in landscape and on a computer they sit on the plain blue ground without it. | Product owner |
| `UI-HOME-37` | **Plain cards, whole picture** (product owner 2027-01-01). The cards of the home carry no tag (« MODIFIABLE », « LECTURE SEULE », « SANS COMPTE » removed); no dark band covers the top of the picture in portrait: the head of the coach and the virtual screen are fully visible. | Product owner |
| `UI-HOME-38` | **Cards of one height** (product owner 2027-01-01). Every card of the home has the height of « RÉGLAGES », 68 px, with the icon, the title and the chevron aligned from one card to the next. | Product owner 2027-01-01 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Installed on iPhone | The install hint is hidden (SYS-PWA-07). |
| Active match | The Match Hub shows « Reprendre la saisie » with its summary. |

## 6. Data

Reads and writes `volleyCapture.settings.v1`, `volleyLive.language.v1` and `volleyLive.theme.v1` (SYS-DATA). The account (UI-HOME-19) reads `volleyLive.syncConfig.v1` (public URL and key, empty: local mode only) and keeps `volleyLive.account.v1` (the personal environment of the signed-in account, so that a synchronized match can be created without network) and, for the match in progress, `volleyLive.outbox.v1`.

## 7. Interface

Home `#homeScreen` (`#homeTitle`, `#homeSetupCapture`, `#homeInsights`, `#homeSettings`, `#homeInstall`,
`#homePrivacy`, `#appVersion`); workspaces `#setupCaptureScreen` (`#setupMatchCapture`, `#setupTeamManagement`, `#setupCaptureBack`)
and `#insightsScreen` (`#insightsMatchLibrary`, `#insightsCoach`, `#insightsSpectator`, `#insightsReports`,
`#insightsBack`); Settings `#settingsScreen` (`[data-setting-format]`, `[data-setting-language]`,
`[data-setting-theme]`, `[data-setting-gamepad]`, `[data-setting-orientation]`, `[data-setting-orientation-all]`,
`#settingsSave`, `#settingsBack`). Theme API: `window.VolleyTheme` (`THEMES`, `current()`, `set(id)`).

## 8. Accessibility and language

Every screen is labelled (`aria-labelledby`); touch targets at least 44 px; visible focus; reduced motion respected;
layouts validated at 390 × 844, 844 × 390 and 768 × 1024 without horizontal overflow. Texts: `home.*`, `nav.*`,
`settings.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-HOME-01`, `-05` | `tests/home/test_home.py::test_home_separates_write_and_read_workspaces_and_keeps_settings`; `tests/shared/test_unified_json.py::test_home_keeps_shared_v2_adapter_and_removes_advanced_route` |
| `UI-HOME-02`, `-03`, `-06`, `-07` | `tests/home/test_home.py::test_home_workspace_navigation_and_back_paths` |
| `UI-HOME-04` | `tests/home/test_navigation_visual.py::test_write_and_read_navigation_have_distinct_non_semantic_accents` |
| `UI-HOME-08` | `tests/home/test_home.py::test_match_capture_continue_summary_uses_current_official_match` |
| `UI-HOME-09` | `tests/setup/test_rotation_setup.py::test_settings_and_new_match_sequence` |
| `UI-HOME-10`, `-11` | `tests/shared/test_i18n.py::test_french_by_default_and_english_from_settings`; `tests/capture/test_runtime_input.py::test_settings_screen_does_not_offer_runtime_mode` |
| `UI-HOME-12` | `tests/home/test_themes.py::test_theme_is_chosen_in_settings_stored_and_applied_on_load`, `::test_unknown_stored_theme_falls_back_to_night`, `::test_three_themes_and_migration_of_ciment_and_intense`; `tests/unit/themes.test.js` |
| `UI-HOME-13` | `tests/capture/test_runtime_input.py::test_gamepad_setup_is_opened_from_settings_not_from_capture`; `tests/unit/i18n.test.js` (gamepad keys in both languages) |
| `UI-HOME-21` | `tests/home/test_splash.py::test_splash_plays_once_per_session_and_leaves_the_home_usable`; `tests/test_sys/test_launch_layout.py::test_14_1_to_14_3_the_animation_starts_dark_dawns_shows_the_slogan_without_artefact` (Chromium and WebKit: dark start, no white, dawn, slogan, no pink line), `::test_14_4_and_14_10_a_tap_or_a_click_skips_to_the_home`, `::test_14_6_english_slogan`, `::test_14_7_reduced_motion_goes_straight_home`, `::test_14_9_ipad_portrait_and_landscape_fill_the_screen` |
| `UI-HOME-14` | `tests/capture/test_runtime_input.py::test_settings_recommends_an_orientation_for_the_detected_device`; `tests/unit/orientation-advice.test.js` |
| `UI-HOME-15` | `tests/capture/test_voice_capture.py::test_settings_recognition_test_asks_each_word_and_moves_on_when_right` |
| `UI-HOME-17`, `-18` | `tests/home/test_role.py::test_default_role_is_coach_and_settings_stay_for_everyone`, `::test_each_role_shows_its_own_card_and_admin_shows_them_all`, `::test_watch_matches_opens_the_library_with_the_spectator_view_only_and_goes_back_home`; `tests/unit/role.test.js` « the four roles, COACH by default, applied on the document »; `tests/unit/role.test.js` « a role is stored and applied; an unknown role is refused and an unknown stored value falls back to COACH » |
| `UI-HOME-19`, `-20` | `tests/home/test_account.py::test_without_configuration_the_card_says_matches_stay_local`, `::test_signed_out_card_asks_for_credentials_and_refuses_empty_ones`, `::test_sign_in_shows_the_account_and_the_home_pill_then_sign_out_hides_them`, `::test_a_sign_up_waits_for_the_validation_by_e_mail_until_the_sign_in`, `::test_card_fits_a_phone_and_an_ipad_without_horizontal_scroll`; `tests/setup/test_sync_capture.py::test_offline_events_wait_then_arrive_in_order_without_duplicate`; `tests/unit/sync-account.test.js` |
| `UI-HOME-22` | `tests/test_sys/test_requirements.py::test_share_24_the_active_club_is_chosen_in_the_settings_and_filters_the_library`; `tests/unit/sync-account.test.js` |
| `UI-HOME-23` | `tests/home/test_privacy.py::test_the_account_card_leaves_the_15_or_older_box_to_the_sign_up_page`; `tests/home/test_connexion_page.py::test_signing_up_as_an_individual_needs_the_age_and_the_privacy_acceptance` |
| `UI-HOME-24` | `tests/home/test_privacy.py::test_delete_my_account_shows_the_preview_and_needs_the_word`, `::test_cancel_keeps_the_account`, `::test_the_last_admin_of_a_club_is_sent_to_the_club_page`, `::test_delete_sheet_fits_the_iphone_13`; `tests/unit/sync-account.test.js` « account deletion »; pgTAP 010 |
| `UI-HOME-25` | `tests/home/test_privacy.py::test_home_links_the_privacy_page_in_both_languages` |
| `UI-HOME-26` | `tests/home/test_account.py::test_the_account_card_has_no_link_by_e_mail_button_only_the_password_form`; `tests/unit/sync-account.test.js` « a link by e-mail », « back from the e-mail link », « PKCE » |
| `UI-HOME-27` | `tests/home/test_role.py` (the card per role), `tests/home/test_home.py::test_home_workspace_navigation_and_back_paths` |
| `UI-HOME-28` | `tests/home/test_splash.py::test_the_setting_turns_the_animation_off_and_on_again` |
| `UI-HOME-29` | `tests/home/test_account.py::test_forgot_password_sends_the_reset_e_mail_to_the_typed_address`, `::test_back_from_the_reset_link_settings_open_on_the_new_password`, `::test_signed_in_the_password_can_be_changed_or_the_box_cancelled`; `tests/unit/sync-account.test.js` « forgot password » |
| `UI-HOME-16` | `tests/coach/test_player_sheet.py::test_the_sheet_lists_the_indicators_of_the_position_in_one_list` (no card in Réglages, no tier on the sheet) |
| `UI-HOME-30` | tests/home/test_role.py::test_the_settings_buttons_are_at_the_top_of_the_page |
| `UI-HOME-31` | tests/home/test_account.py::test_the_account_card_is_one_line_until_it_is_opened |
| `UI-HOME-18` | tests/home/test_role.py::test_the_scorer_role_is_called_scoreur_in_french_and_scorer_in_english |
| `UI-HOME-32` | tests/unit/role-account.test.js, tests/home/test_role.py::test_the_settings_show_the_given_role_and_its_possibilities_without_any_choice, tests/home/test_role.py::test_an_individual_enters_a_score_or_one_player_but_not_the_full_capture, tests/home/test_role.py::test_the_account_gives_the_role_and_the_open_settings_follow_it, tests/home/test_role.py::test_without_network_an_expired_session_keeps_the_role_until_a_real_sign_out, tests/test_sys/test_score_entry.py::test_an_account_with_no_club_is_a_particulier_and_enters_a_score_or_a_player_only |
| `UI-HOME-33` | tests/home/test_account.py::test_create_an_account_opens_the_choice_of_the_type_of_account, tests/home/test_connexion_page.py::test_the_sign_up_asks_the_type_of_account_first |
| `UI-HOME-34` | tests/home/test_account.py::test_signed_out_the_home_offers_sign_in_and_sign_up_above_the_settings, tests/home/test_account.py::test_signed_in_or_without_a_server_the_home_has_no_sign_in_buttons |
| `UI-HOME-35` | tests/home/test_home.py::test_the_cards_show_a_coloured_tile_with_a_drawn_pictogram |
| `UI-HOME-36` | tests/home/test_themes.py::test_in_portrait_the_logo_and_signature_have_a_dark_halo_over_the_photograph |
| `UI-HOME-37` | tests/home/test_home.py::test_the_cards_have_no_tag_and_nothing_covers_the_top_of_the_picture |
| `UI-HOME-38` | tests/shared/test_common_frame.py::test_the_cards_of_the_home_have_one_height |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; replaces `docs/archive/superseded-specs/VolleyLive_Navigation_Home_Specification.md` (texts now quoted in French, language setting added). |
| 1.1 | 2026-11-28 | Settings adds the theme (UI-HOME-12), the gamepad setup (-13) and the recommended capture orientation (-14); Home shows the branch and build label; navigation colours per theme (-04). |
| 1.2 | 2026-11-28 | The gamepad setup keeps the VALIDATE, BACK and UNDO bindings and haptics (UI-HOME-13). |
| 1.3 | 2026-11-30 | Theme « CIMENT » renamed « CLAIR »; fourth theme « INTENSE »; 2 × 2 layout below 720 px (UI-HOME-12). |
| 1.4 | 2026-11-30 | Home: the official gym artwork in every theme, cards in the colours of the theme, smaller cards, no tagline and no lines under the card titles (UI-HOME-01). |
| 1.5 | 2026-11-30 | Settings: card « Reconnaissance vocale (SPEECH) » (UI-HOME-15). |
| 1.6 | 2026-12-05 | Settings: card « Indicateurs de la fiche joueur » (UI-HOME-16, UI-PLAYER-CARD step 6), a limited exception to REQ1 (decision D9). |
| 1.7 | 2026-12-08 | Role in Settings: SCORER, COACH (default), SPECTATOR, ADMIN choose the cards of the home; new card « VOIR MATCHS » (`-17`, `-18`). |
| 1.8 | 2026-12-08 | ANALYSE & CONSULTATION: each card opens the library in its own mode (`-03`, UI-LIBRARY-18). |
| 1.9 | 2026-12-09 | The card « Indicateurs de la fiche joueur » is removed from Settings (`-16` retired). |
| 1.10 | 2026-12-11 | Settings: card « Compte » (`-19`); home: status pill of the account and of the synchronization (`-20`). |
| 1.11 | 2026-12-12 | Unconfigured card: entry of the server address and the public key on the device (`-19`). |
| 1.12 | 2026-12-12 | Reference to the dot and banner of the capture screen (`-20`, `UI-CAPTURE-24`). |
| 1.13 | 2026-12-12 | Home artwork replaced by the coach scene (one 2:3 file, full page in portrait); product renamed « Volley Horizon » (`-01`). |
| 1.14 | 2026-12-13 | Launch animation: night sky, ball, dawn, slogan « Voir plus loin », then the home (`-21`). |
| 1.15 | 2026-12-13 | The launch animation is checked in Chromium and WebKit by TEST_SYS (`-21`): dark start without white, dawn, slogan, no pink line, tap, reduced motion, iPad orientations. |
| 1.16 | 2026-12-13 | « Club actif » in the account card (`-22`, SYS-SHARE-24). |
| 1.17 | 2026-12-17 | Privacy: the « 15 ans ou plus » box at sign-up (`-23`), « SUPPRIMER MON COMPTE » (`-24`), the « Confidentialité » link and `privacy.html` (`-25`). |
| 1.18 | 2026-12-17 | « RECEVOIR UN LIEN PAR E-MAIL » first in the account card (`-26`). |
| 1.19 | 2026-12-18 | Card « CLUBS » to the directory (`-27`). |
| 1.20 | 2026-12-18 | `-09`: the format of Settings is the default proposed in New Match (UI-WIZARD-10). |
| 1.21 | 2026-12-19 | Setting « Écran de démarrage », a box ticked by default (`-28`, mock-up A). |
| 1.22 | 2026-12-19 | « Mot de passe oublié ? », the new password back from the link and « CHANGER DE MOT DE PASSE » (`-29`, mock-up A). |
| 1.23 | 2026-12-21 | Audit lot G: the controller panel is translated and holds the focus (`-13`); the Home screen is no longer marked as a dialog (SYS-DESIGN-12). |
| 1.24 | 2026-12-21 | `-25`: the privacy page says what the publisher sees (SYS-SHARE-50), text version 2, validated by the product owner. |
| 1.25 | 2026-12-21 | `-25`: the device reports a refused point (SYS-SERVER-20), text version 3. |
| 1.26 | 2026-12-23 | Passe 1.0 saisie (S02): no TEST role any more; the roles are shown in French (`-18`, `-27`); S03: the home shows « Version … · build … », no branch name (`-01`). |
| 1.27 | 2026-12-23 | Passe 1.0 saisie (S01): the publishable key ships with the build, the server fields of the account card are no longer shown (`-19`). |
| 1.28 | 2026-12-23 | Passe 1.0 saisie (S09): the write card kicker reads « MODIFIABLE » (`-01`). |
| 1.29 | 2026-12-23 | Passe 1.0 saisie (S04): « Confidentialité » and the version move to the top of Settings (`-25`). |
| 1.30 | 2026-12-24 | Match format removed from Settings (`-09`); theme « Intense » removed, three themes (`-04`, `-12`). |
| 1.31 | 2026-12-27 | Lot C review (audit 2026-12-27): only the French texts of index.html in « vous », the Settings subtitle « Langue, thème et rôle ». No requirement changes. |
| 1.32 | 2026-12-28 | Settings: « ← ACCUEIL » and « ENREGISTRER » at the top of the page |
| 1.33 | 2026-12-28 | Settings: the card Compte is folded to one line (variant A, UI-HOME-31) |
| 1.34 | 2026-12-28 | Account card: the button « Recevoir un lien par e-mail » is removed (-26) |
| 1.35 | 2026-12-29 | Role label SAISIE becomes SCOREUR (-18) |
| 1.36 | 2026-12-30 | Role given by the account, shown read only (UI-HOME-18, -32) |
| 1.37 | 2026-12-30 | UI-HOME-33: « Créer un compte » asks the type of account; -23: the age box leaves the card |
| 1.38 | 2026-12-31 | Product renamed « VollEYes » (product owner, 2026-12-30: « Volley Horizon » already used): the logo of images/brand/ (white and orange, Barlow Semi Condensed italic) and the signature « See Beyond the Score » on the home, the top of the picture darkened behind them; the launch animation shows the signature (`-21`, `-28`). |
| 1.39 | 2026-12-31 | Launch animation: the eye of the official logo opens (UI-HOME-21), replacing the dawn on the ball |
| 1.40 | 2026-12-31 | Portrait home: the brand lowered to the bottom of the net (UI-HOME-01) |
| 1.41 | 2026-12-31 | Launch animation back to the dawn on the ball, with the ball of the official logo (UI-HOME-21) |
| 1.42 | 2026-12-31 | UI-HOME-34: « SE CONNECTER » and « CRÉER UN COMPTE » on the home when signed out |
| 1.43 | 2026-12-31 | UI-HOME-35: coloured tiles with drawn pictograms on the cards |
| 1.44 | 2026-12-31 | Home: a dark halo on the logo and the signature in portrait (variant A, UI-HOME-36) |
| 1.45 | 2027-01-01 | Cards without a tag; nothing over the top of the picture |
| 1.46 | 2027-01-01 | Cards of one height (`-38`); Settings in the common frame (`-30`), accent of the screens (`-04`). |
| 1.47 | 2027-01-01 | Coloured tiles on the cards of « Saisie de match » and « Gestion des équipes » too (`-35`). |
