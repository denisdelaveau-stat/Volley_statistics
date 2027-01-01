# SYS-DESIGN — Visual design system

| Field | Value |
|---|---|
| Spec ID | `SYS-DESIGN` |
| Status | Current |
| Version | 1.11 |
| Applies to | VollEYes v1.29.0 |
| Last review | 2027-01-01 |
| Source of truth | `css/index-theme.css` (role palette `--role-*`), `css/themes.css` and `js/shared-theme.js` (themes), `runtime-input.css`, `coach.css` (`--coach-*`), `team-management.css` (`--tm-*`), `match-hub.css`, `spectator.css` (`--vl-*`), `icons/` |
| Related specs | SYS-PWA (icons), every UI-* spec (layout of each screen) |

## 1. Purpose

Defines the visual rules shared by every screen: colours, role palette, touch targets, responsive behaviour and
motion, so that the application looks and behaves as one product.

## 2. Scope

- In scope: colour families, role palette, contrast, touch targets, breakpoints, reduced motion, icons.
- Out of scope: the layout of each screen (UI-*).

## 3. Definitions

- Role palette: one colour per player role, used for player circles, chips and court cards everywhere.
- Touch target: the area that reacts to a tap.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-DESIGN-01` | The default theme « Nuit » is a dark navy theme (page `#071a34`, cards in darker or lighter blues), cyan accents for the selected or active state, green for positive actions and confirmation, red for errors and destructive actions, orange for the court. | Product identity |
| `SYS-DESIGN-02` | Each player role has one colour and one text colour, identical on every screen: OPP `#4FA8E8` / `#0A3555`, SET `#F2C94C` / `#4A3600`, OH `#EB6F7A` / `#50141B`, MB `#63C985` / `#123D24`, LIB `#9AA5B1` / `#26313D` (`--role-*` variables, declared once in `css/player-card.css` for the Capture, Coach and Spectator views and overridden per theme in `css/themes.css`, UI-PLAYER-CARD-23). | Recognition |
| `SYS-DESIGN-03` | Text and its background meet WCAG AA contrast (4.5:1 for normal text); the five role pairs reach 4.86:1 to 7.28:1. | WCAG 2.2 1.4.3 |
| `SYS-DESIGN-04` | Every control used during a match is at least 44 × 44 CSS pixels. One exception, decided by the product owner: the compact selectors of the Coach View (period, phase, rotation tabs, view buttons, shortcuts to the sections), used on an iPad, are 28 px high (UI-COACH section 8); the check on a real iPad is an item of `Backlog/RELEASE-1.0.md` §5. | WCAG 2.2 2.5.5, Apple HIG; product owner |
| `SYS-DESIGN-05` | Every screen works without horizontal scrolling from 360 px wide phones to desktop, in portrait and landscape (heights down to 480 px), except where a view scrolls a timeline or chart on purpose. LIVE COURT and PLAYER FOCUS need landscape and ask to rotate the device in portrait. | Mobile first |
| `SYS-DESIGN-06` | Animations and smooth scrolling are disabled when the system asks for reduced motion (`prefers-reduced-motion: reduce`). | WCAG 2.2 2.3.3 |
| `SYS-DESIGN-07` | The application icons are square, opaque and borderless, derived from one master (SYS-PWA-06). | Platform rules |
| `SYS-DESIGN-08` | Colours that carry a meaning (status, role, win or loss) are always completed by a text, a symbol or a position, never colour alone. | WCAG 2.2 1.4.1 |
| `SYS-DESIGN-09` | Settings offers three themes, stored per device (`volleyLive.theme.v1`) and applied before the page is painted: « Nuit » (default, SYS-DESIGN-01); « Carbone » (black `#0A0B0D`, graphite surfaces `#14161A` to `#24282E`, carbon lines `#3B4048`, one champagne accent `#C8A96A`; dark role-tinted keys with the role colour on the edge and the number); « Clair » (formerly « Ciment »: grey `#DDE1E6`, panels `#ECEFF2`, ink `#121519`, one cobalt accent `#1F4FD1`; saturated role keys with a 2 px role-coloured border); the former « Intense » theme was withdrawn (SYS-DESIGN-10). In every theme each role keeps its hue, each status (positive, neutral, error) its colour family, opponent A stays a black key, and every text/background pair meets SYS-DESIGN-03. Themes cover every screen: Home, Settings (dark navy with cyan in Nuit too), the capture screen, « Préparation & saisie », « Saisie de match », the « Nouveau match » wizard (tokens `--ix-*`), « Gestion des équipes » (`--tv-*`), « Analyse & consultation », the match library with its dialogs (`--mh-*`), the Coach View (`--cv-*`) and the Spectator page, which applies the stored theme before it is painted (`--sp-*`). One accent replaces the orange and violet accents of Nuit and accent buttons carry the ink colour. Those tokens fall back to the Nuit colour, so Nuit renders unchanged; the good / watch / difficulty colours keep their meaning and meet SYS-DESIGN-03 on the panels, and the orange court and role colours stay. The Coach View tab bar takes its colours from `--cv-nav-rail`, `--cv-nav-cell` and `--cv-nav-text` (defined by each theme in `css/themes.css`, a blue-night rail and grey-blue cells in Nuit) and the active page from `--cv-active`; in Nuit the match library takes the cyan accent of the Coach View. | Product decision |
| `SYS-DESIGN-10` | Withdrawn on 2026-12-24 (product owner): the « Intense » high-contrast theme, its tokens, rules, reference images and baselines are removed. A stored `intense` becomes `light` and is saved back (SYS-DESIGN-09). | Product decision |
| `SYS-DESIGN-11` | No interface text is smaller than 11 CSS pixels: every `font-size` in pixels of the stylesheets, pages and scripts is at least 11 px (SVG `font-size` attributes, in viewBox units, excepted). | WCAG 2.2 1.4.4; audit lot G |
| `SYS-DESIGN-12` | A dialog built of plain elements (Spectator follow and video sheets, controller panel, matrix detail of the Coach View) keeps the keyboard inside it with `VolleyDom.holdFocus` (SYS-ARCH): the focus goes to its first control when it opens, Tab and Shift+Tab cycle among its controls, Escape closes it where it has a close action, and the focus returns to the control that opened it (or the one the screen names) when it closes. A full screen is not a dialog: the Home screen carries no `role="dialog"`. | WCAG 2.2 2.1.2, 2.4.3; audit lot G |
| `SYS-DESIGN-13` | **One frame for the screens opened from the home** (variant D2, product owner 2027-01-01). Préparation & saisie, Saisie de match, the wizard « Nouveau match », Gestion des équipes, Analyse & consultation, Voir matchs / Bibliothèque de matchs, Réglages and the directory Clubs: the back button (« ‹ » and the name of the screen it opens, 46 px high, 12 px corners) at the top left and the VollEYes logo (24 px high) at the top right, at the same place on every screen; below, the title in capitals, aligned with the left edge of one large card (860 px at most) that holds everything else; the action of the screen beside the title (« Importer » outlined, « ENREGISTRER » filled with the accent). Nuit takes the colours of the match library; Carbone and Clair their own tokens. The bar and the title are **frozen**: only the large card scrolls, under them; a phone on its side hides the subtitle. The match library (« Voir matchs »), born from the Coach View, is the reference of the colours: cards, pictogram tiles, choices, tabs and main buttons of every screen take them. The pages of a club and of a team have the same back button and logo, frozen too, the same ground, cards, tabs and buttons, and stay dark in the theme Clair; their wall and posters keep their own colours. | Product owner 2027-01-01 |

Known gap (to address in a later change, not a requirement yet): colour and spacing variables are defined per area
(`--coach-*`, `--tm-*`, `--vl-*`) and the breakpoints vary from one stylesheet to another (360, 380, 430, 480, 520,
620, 780, 800, 1100 px); only the role palette is shared.

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Very narrow phone (< 360 px) | Best effort; labels may shorten (icon-only back buttons below 390 px). |
| Disabled control | Lower contrast and no pointer, still readable. |

## 6. Data

No data. Configuration lives in the stylesheets listed in the header.

## 7. Interface

CSS custom properties: `--role-opp`, `--role-opp-surface`, `--role-opp-text` and the same for `setter`, `oh`, `mb`,
`libero` (`css/index-theme.css`); area variables `--coach-*`, `--tm-*`, `--vl-*`.

## 8. Accessibility and language

See `SYS-DESIGN-03`, `-04`, `-06`, `-08`, `-11`, `-12`. Every button shown as a symbol only (✕, ‹, ×) has an accessible name (`aria-label`, or `title` in the admin console). Texts never live in images (except the app icon), so they are translated
(SYS-I18N).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-DESIGN-01`, `-02` | `tests/shared/test_visual_theme.py::test_saturated_role_palette_and_coach_setup_background`, `::test_theme_css_preserves_orange_courts_and_coloured_actions`; `tests/capture/test_player_court_palette.py` |
| `SYS-DESIGN-03` | `tests/capture/test_player_court_palette.py::test_five_role_colors_are_saturated_and_wcag_aa` |
| `SYS-DESIGN-04` | `tests/home/test_home.py::test_home_workspaces_library_and_landscape_are_responsive_with_touch_targets` |
| `SYS-DESIGN-05` | `tests/home/test_navigation_visual.py::test_home_visual_geometry_at_phone_tablet_and_landscape`; `tests/capture/test_history_delete.py::test_history_delete_fits_390_by_844_without_horizontal_overflow`; `tests/library/test_match_library.py::test_rows_keep_the_match_and_its_details_readable_at_narrow_phone_width`; `tests/coach/test_live_court.py::test_live_court_requests_rotation_in_portrait` |
| `SYS-DESIGN-06` | `tests/spectator/test_score_fault_evolution.py::test_empty_one_rally_accessibility_keyboard_touch_and_reduced_motion` |
| `SYS-DESIGN-07` | `tests/shared/test_icon.py::test_icons_are_full_square_opaque_and_borderless` |
| `SYS-DESIGN-08` | Manual review of each screen (status text next to colours, for example Live Court alerts and the Spectator legend) |
| `SYS-DESIGN-09`, `-10` | `tests/unit/themes.test.js` (WCAG AA pairs of Carbone and Clair, Coach View status colours, accepted themes); `tests/home/test_themes.py::test_theme_is_chosen_in_settings_stored_and_applied_on_load`, `::test_themes_restyle_the_capture_screen_and_keep_role_meaning`, `::test_themes_restyle_the_coach_view_and_night_keeps_its_colours`, `::test_themes_restyle_setup_insights_match_hub_and_library`, `::test_night_settings_are_dark`, `::test_themes_restyle_team_management`, `::test_themes_restyle_the_new_match_wizard`, `::test_spectator_page_follows_the_stored_theme`, `::test_unknown_stored_theme_falls_back_to_night` |
| `SYS-DESIGN-11` | `tests/unit/font-size.test.js` « no font-size below 11 px in the application » |
| `SYS-DESIGN-12` | `tests/shared/test_focus_hold.py::test_hold_focus_cycles_tab_closes_on_escape_and_gives_focus_back` |
| `SYS-DESIGN-13` | `tests/shared/test_common_frame.py::test_the_logo_and_the_back_button_never_move`; `::test_the_wizard_keeps_its_frame_from_one_step_to_the_next`; `::test_the_club_page_has_the_same_back_button`; `::test_the_bar_and_the_title_are_frozen_while_the_card_scrolls`; `::test_the_place_of_the_logo_is_kept_while_its_file_loads` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-27 | First version; replaces `docs/archive/superseded-specs/ROLE_PALETTE_CONTRAST_v1.15.0.md`. |
| 1.1 | 2026-11-28 | Adds the Carbone and Ciment themes chosen in Settings (SYS-DESIGN-09); Nuit becomes the named default theme. |
| 1.2 | 2026-11-28 | Themes cover the Coach View through `--cv-*` tokens (SYS-DESIGN-09). |
| 1.3 | 2026-11-29 | Themes cover Préparation & saisie, Saisie de match, Analyse & consultation and the match library (`--mh-*`); Settings is dark in Nuit (SYS-DESIGN-09). |
| 1.4 | 2026-11-29 | Themes cover the Nouveau match wizard, Gestion des équipes and the Spectator page (SYS-DESIGN-09). |
| 1.5 | 2026-11-30 | Ciment renamed « Clair » (id `light`; a stored `ciment` / `cement` migrates); new high-contrast theme « Intense » (SYS-DESIGN-10). |
| 1.6 | 2026-12-08 | Coach View tab bar tokens `--cv-nav-*` per theme; Nuit match library in the cyan accent (`-09`). |
| 1.7 | 2026-12-21 | Audit lot D: `-04` names its one exception, the 28 px selectors of the Coach View (UI-COACH section 8), until the check on a real iPad. |
| 1.8 | 2026-12-21 | Audit lot G: minimum text size 11 px (`-11`); focus held in the dialogs built of plain elements, Home screen no longer a dialog (`-12`); symbol buttons named (section 8). |
| 1.9 | 2026-12-24 | Theme « Intense » withdrawn (product owner): three themes; a stored `intense` becomes `light` (SYS-DESIGN-09, -10). |
| 1.10 | 2027-01-01 | One frame for the screens opened from the home, variant D2 (`-13`, css/app-screen.css). |
| 1.11 | 2027-01-01 | The wizard « Nouveau match » joins the common frame (`-13`). |
