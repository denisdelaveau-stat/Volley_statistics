# UI-HOME — Home, navigation and Settings

| Field | Value |
|---|---|
| Spec ID | `UI-HOME` |
| Status | Current |
| Version | 1.16 |
| Applies to | Volley Horizon v1.28.0 |
| Last review | 2026-12-13 |
| Source of truth | `index.html` (`#homeScreen`, `#setupCaptureScreen`, `#insightsScreen`, `#settingsScreen`), `js/index-navigation-new-match.js` (`VolleyShell`), `settings.js`, `js/shared-theme.js`, `js/shared-role.js`, `js/orientation-advice.js`, `match-hub.js` (`displayScreen`), `match-hub.css` |
| Related specs | UI-HUB, UI-TEAMS, UI-LIBRARY, UI-COACH, UI-SPECTATOR, UI-REPORTS, UI-CAPTURE (gamepad, orientation), SYS-I18N (language), SYS-DESIGN-09 (themes), SYS-PWA (install hint), DOM-MATCH-05 (format) |

## 1. Purpose

The application shell: the Home screen, the two workspaces that separate writing official match data from reading
it, the navigation between screens, and Settings.

## 2. Scope

- In scope: Home, the PRÉPARATION & SAISIE and ANALYSE & CONSULTATION workspaces, screen switching and back paths,
  Settings (match format, language, theme, gamepad setup, recommended capture orientation).
- Out of scope: the screens opened from the workspaces (their own UI-* specs).

## 3. Definitions

- Write workspace: PRÉPARATION & SAISIE (official data). Read workspace: ANALYSE & CONSULTATION (read only).

## 4. Requirements

### 4.1 Home and workspaces

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-HOME-01` | Home shows, over the official artwork shown in every theme (a coach in front of a holographic Coach View in a gym during a match, in one file `images/home/home-scene.jpg` at 2:3; portrait: the picture fills the whole page, only cropped at the sides, never stretched, the brand above the cards and all the cards visible in the foreground at the bottom, over the court; landscape: the picture at full height on the left, not resized, the brand and the cards on the right; the brand stays light with a dark halo for legibility, only the cards follow the theme), the brand « Volley Horizon », (the cards shown depend on the role, `-17`) a compact write card « ACCÈS EN ÉCRITURE · PRÉPARATION & SAISIE », a compact read card « LECTURE SEULE · ANALYSE & CONSULTATION », the « RÉGLAGES » card — without tagline or explanation lines under the titles — and the build label « `<branch>` · build `<n>` », stamped at each commit by `tools/stamp_build.py` (`n` = commits of the branch, merged commits included). | Product |
| `UI-HOME-02` | PRÉPARATION & SAISIE offers, in this order, « SAISIE DE MATCH » (UI-HUB) and « GESTION DES ÉQUIPES » (UI-TEAMS), and reminds that score, service, rotation and events can only be changed in Match Capture. | SYS-ARCH-07 |
| `UI-HOME-03` | ANALYSE & CONSULTATION offers, in this order, « BIBLIOTHÈQUE DE MATCHS », « VUE COACH », « VUE SPECTATEUR » and « RAPPORTS DE MATCH », and reminds that nothing can be changed from these views. Coach View, Spectator View and reports are always reached through a match chosen in the Match Library, which then offers only the action of the card chosen (UI-LIBRARY-18). | SYS-ARCH-07 |
| `UI-HOME-04` | In the Nuit theme, write navigation is cyan and read navigation violet; in Carbone, Clair and Intense, the write card carries the theme accent and the read card stays neutral (SYS-DESIGN-09). Red, green and yellow are not used for navigation. | SYS-DESIGN |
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
| `UI-HOME-09` | « Réglages » sets the default match format: « 2 SETS GAGNANTS » (best of 3, third set to 15) or « 3 SETS GAGNANTS » (best of 5, fifth set to 15); it applies to new matches. | DOM-MATCH-05 |
| `UI-HOME-10` | « Réglages » sets the language, Français or English (SYS-I18N-02). | SYS-I18N |
| `UI-HOME-11` | « ENREGISTRER » saves and shows « Réglages enregistrés. » (and reloads when the language changed); « ← ACCUEIL » returns without saving. The capture input modes are not set here (UI-CAPTURE-11). | Product |
| `UI-HOME-12` | « Thème » offers « NUIT » (default), « CARBONE », « CLAIR » and « INTENSE » (EN: NIGHT, CARBON, LIGHT, INTENSE) with their subtitles (« bleu nuit · cyan », « noir · graphite · champagne », « gris · cobalt », « blanc · noir · contraste max »), four on one row from 720 px, two by two below (SYS-DESIGN-09, -10); the chosen theme applies at once, is stored on the device and is restored before the page is painted; a stored « ciment » becomes « CLAIR ». | SYS-DESIGN-09 |
| `UI-HOME-13` | « Manette » opens the gamepad setup: the VALIDATE, BACK and UNDO bindings (learned by pressing a controller button) and haptics; the controller drives FOCUS only (UI-CAPTURE-21). The capture screen has no setup button of its own. | UI-CAPTURE-11 |
| `UI-HOME-14` | « Orientation conseillée pour la saisie » recognises the device from its screen size (or names the closest known one) and shows, for each input mode, the smallest input-button size in portrait and in landscape and the advised orientation (bigger buttons; « Indifférent » below 4 px of difference); « Voir tous les appareils » shows the full matrix. Data: `js/orientation-matrix.js`, generated by `tools/orientation_matrix.py`. | UI-CAPTURE |
| `UI-HOME-15` | Settings shows the card « Reconnaissance vocale (SPEECH) »: the recognition test and the two controller buttons of the voice capture (UI-CAPTURE-VOICE-17). | UI-CAPTURE-VOICE-17 |
| `UI-HOME-17` | **Role.** The home offers the card of the role of the user, « Réglages » staying for everyone: SCORER → « PRÉPARATION & SAISIE » (`-02`); COACH (default) → « ANALYSE & CONSULTATION » (`-03`); SPECTATOR → « VOIR MATCHS » (a read card like the insights, `#homeWatch`); ADMIN → every card at once. The role is `html[data-role]`, applied before the first paint, stored under `volleyLive.role.v1`; an unknown stored value is COACH. It chooses what the home offers, not what the app allows (SYS-SEC). | Product (2026-12-08) |
| `UI-HOME-18` | « Rôle » in Settings offers SCORER, COACH, SPECTATOR and ADMIN with their details (« préparation & saisie », « analyse & consultation », « voir matchs », « tous les rôles à la fois »); like the theme, the choice applies and is stored as soon as it is made. « VOIR MATCHS » opens the match library for the Spectator view (UI-LIBRARY-16) and its back button returns to the home. | Product (2026-12-08) |
| `UI-HOME-16` | Retired on 2026-12-09 (product owner): Settings no longer has the card « Indicateurs de la fiche joueur »; the indicators of the sheet are fixed by the position (UI-PLAYER-CARD 4.14). The key `volleyLive.playerTiers.v1` is deleted when the Coach View loads. | UI-PLAYER-CARD-97 |
| `UI-HOME-19` | **Account** (synchronized mode, SYS-SHARE-29, -33). The first card of Settings is « Compte ». Where the synchronization is not configured on the device (no public key, `js/sync-config.js`) it says that the matches stay local and offers two fields, the server address (filled in) and the public key (`sb_publishable_…`), with « ENREGISTRER ET ACTIVER »: both are required, a secret key (`sb_secret_…`, `service_role`) is refused with a message, and the values are stored in `volleyLive.syncConfig.v1` before the application reloads. Signed out it shows « Non connecté », a short explanation, the fields e-mail and password and the buttons « SE CONNECTER » and « CRÉER UN COMPTE »: empty fields are refused with a message, a refusal of the server is shown as text, and when the server asks to confirm the e-mail address the message says so. Signed in it shows the e-mail, the chips « PROFIL INDIVIDUEL » and « ENVIRONNEMENT PERSONNEL » and « SE DÉCONNECTER ». An anonymous session is never shown as signed in. The card does not scroll sideways on a phone or an iPad. | SYS-SHARE-29 |
| `UI-HOME-20` | **Status pill.** Signed in, the home shows a pill at the top right, « CONNECTÉ »; during a synchronized match (UI-WIZARD-09) it shows the state of the outbox instead: « À JOUR » (green), « N EN ATTENTE » and « NOUVEL ESSAI · N » (orange), « HORS LIGNE · N », « CONFLIT » and « À VÉRIFIER » (red) (SYS-SHARE-16). A tap opens Settings. Hidden when signed out. In the capture screen the same states are shown by a dot and a banner (`UI-CAPTURE-24`). | SYS-SHARE-16 |
| `UI-HOME-21` | **Launch animation.** At the first opening of the application in a session, before the home, a full-screen animation of about 8 seconds plays: a night sky with stars only, the ball of the logo (the exact logo) appears in the half-light, the dawn rises with the sun on the ring of the ball, then the slogan « Voir plus loin » (« See further » in English) appears, and the animation fades into the home. Nothing else is shown (no title, no buttons). It starts at once (it is the first element loaded; the page and the launch image of iOS are night black, no white flash), is skipped by a tap, plays once per session, is not played when the device asks for reduced motion, makes no sound, and is not played in automated tests unless the address carries `?splash`. | Product decision |
| `UI-HOME-22` | **Active club** (SYS-SHARE-24). Signed in, the account card shows the active club in its second chip (« ENVIRONNEMENT PERSONNEL » for the personal one). With two clubs or more, a « Club actif » list shows each club with the role of the account; changing it applies at once: the next match is created in that club, the club link and the supporters sheet are those of that club, and the library shows its server matches. The choice is kept per account; a club the account has left falls back to the personal environment. |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Installed on iPhone | The install hint is hidden (SYS-PWA-07). |
| Active match | The Match Hub shows « Reprendre la saisie » with its summary. |

## 6. Data

Reads and writes `volleyCapture.settings.v1`, `volleyLive.language.v1` and `volleyLive.theme.v1` (SYS-DATA). The account (UI-HOME-19) reads `volleyLive.syncConfig.v1` (public URL and key, empty: local mode only) and keeps `volleyLive.account.v1` (the personal environment of the signed-in account, so that a synchronized match can be created without network) and, for the match in progress, `volleyLive.outbox.v1`.

## 7. Interface

Home `#homeScreen` (`#homeTitle`, `#homeSetupCapture`, `#homeInsights`, `#homeSettings`, `#homeInstall`,
`#appVersion`); workspaces `#setupCaptureScreen` (`#setupMatchCapture`, `#setupTeamManagement`, `#setupCaptureBack`)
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
| `UI-HOME-12` | `tests/home/test_themes.py::test_theme_is_chosen_in_settings_stored_and_applied_on_load`, `::test_unknown_stored_theme_falls_back_to_night`, `::test_intense_theme_and_migration_of_ciment`; `tests/unit/themes.test.js` |
| `UI-HOME-13` | `tests/capture/test_runtime_input.py::test_gamepad_setup_is_opened_from_settings_not_from_capture` |
| `UI-HOME-21` | `tests/home/test_splash.py::test_splash_plays_once_per_session_and_leaves_the_home_usable`; `tests/test_sys/test_launch_layout.py::test_14_1_to_14_3_the_animation_starts_dark_dawns_shows_the_slogan_without_artefact` (Chromium and WebKit: dark start, no white, dawn, slogan, no pink line), `::test_14_4_and_14_10_a_tap_or_a_click_skips_to_the_home`, `::test_14_6_english_slogan`, `::test_14_7_reduced_motion_goes_straight_home`, `::test_14_9_ipad_portrait_and_landscape_fill_the_screen` |
| `UI-HOME-14` | `tests/capture/test_runtime_input.py::test_settings_recommends_an_orientation_for_the_detected_device`; `tests/unit/orientation-advice.test.js` |
| `UI-HOME-15` | `tests/capture/test_voice_capture.py::test_settings_recognition_test_asks_each_word_and_moves_on_when_right` |
| `UI-HOME-17`, `-18` | `tests/home/test_role.py::test_default_role_is_coach_and_settings_stay_for_everyone`, `::test_each_role_shows_its_own_card_and_admin_shows_them_all`, `::test_watch_matches_opens_the_library_with_the_spectator_view_only_and_goes_back_home`; `tests/unit/role.test.js` « the four roles, COACH by default, applied on the document »; `tests/unit/role.test.js` « a role is stored and applied; an unknown role is refused and an unknown stored value falls back to COACH » |
| `UI-HOME-19`, `-20` | `tests/home/test_account.py::test_without_configuration_the_card_says_matches_stay_local`, `::test_signed_out_card_asks_for_credentials_and_refuses_empty_ones`, `::test_sign_in_shows_the_account_and_the_home_pill_then_sign_out_hides_them`, `::test_sign_up_with_confirmation_tells_the_user_to_confirm_the_e_mail`, `::test_card_fits_a_phone_and_an_ipad_without_horizontal_scroll`; `tests/setup/test_sync_capture.py::test_offline_events_wait_then_arrive_in_order_without_duplicate`; `tests/unit/sync-account.test.js` |
| `UI-HOME-22` | `tests/test_sys/test_requirements.py::test_share_24_the_active_club_is_chosen_in_the_settings_and_filters_the_library`; `tests/unit/sync-account.test.js` |
| `UI-HOME-16` | `tests/coach/test_player_sheet.py::test_the_sheet_lists_the_indicators_of_the_position_in_one_list` (no card in Réglages, no tier on the sheet) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; replaces `docs/VolleyLive_Navigation_Home_Specification.md` (texts now quoted in French, language setting added). |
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
