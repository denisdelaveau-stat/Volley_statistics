# SYS-I18N — Interface language (9 languages)

| Field | Value |
|---|---|
| Spec ID | `SYS-I18N` |
| Status | Current |
| Version | 1.21 |
| Applies to | VollEYes v1.28.0 |
| Last review | 2027-01-01 |
| Source of truth | `js/shared-i18n.js` (`window.VolleyI18n`), `js/i18n/<code>.js`, one per language (`window.VolleyI18nMessages`), `settings.js` (language choice) |
| Related specs | UI-HOME (Settings), SYS-ARCH (load order), SYS-QA (test language), every UI-* spec (texts) |

## 1. Purpose

Defines how the interface is shown in each of its 9 languages: where texts come from, how the language is chosen, and the
rules every screen follows so that no text is left untranslated.

## 2. Scope

- In scope: dictionaries, translation functions, static and dynamic texts, language choice, terms kept in English.
- Out of scope: match data (team and player names are never translated); the content of the PDF/Word reference
  documents.

## 3. Definitions

- Key: the identifier of a text, `area.name` (for example `capture.setFinished`), with optional `{placeholders}`.
- Static text: text written in the HTML; dynamic text: text produced by a script.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `SYS-I18N-01` | The product has 9 languages, in this order: French, English, German, Italian, Spanish, Polish, Greek, Turkish, Dutch (`VolleyI18n.LANGUAGES`, product owner 2026-12-31). All 9 are offered (`VolleyI18n.SUPPORTED`): each has a complete dictionary, the 7 after French and English translated from English (2026-12-31). French is the language of the texts written in the HTML. | Product decision |
| `SYS-I18N-02` | The language is chosen in Settings and stored (`volleyLive.language.v1`); saving another language reloads the page so that every screen is rendered again. Only the languages offered are accepted (`SYS-I18N-01`). | Product decision |
| `SYS-I18N-03` | Every interface text comes from the dictionaries: scripts call `VolleyI18n.t('key', params)`, static HTML uses `data-i18n="key"` (text) and `data-i18n-attr="aria-label:key;title:key"` (attributes). | Maintainability |
| `SYS-I18N-04` | The 9 dictionaries have the same keys, the same placeholders and the same HTML tags, and no empty text; every key used by the code exists and every key is used. | Completeness |
| `SYS-I18N-05` | A key missing in a language falls back to English, then to French (a key missing in English falls back to French); a key missing everywhere shows the key itself and is reported once in the console. | Robustness |
| `SYS-I18N-06` | Each page translates its static text once its markup is parsed and before its app scripts render (`VolleyI18n.apply()`), so that static text never overwrites what a script has rendered. | SYS-ARCH-03 |
| `SYS-I18N-07` | `<html lang>` follows the chosen language. | Accessibility |
| `SYS-I18N-08` | Product names (VollEYes, LIVE COURT, PLAYER FOCUS), statistic codes (PTS, ERR, EFF, SO, BP, KILL…), HOME / AWAY and the Spectator View tab names (SCORES, TIMELINE, GRAPH, FOLLOW) stay the same in every language; the ranking tab reads CLASSEMENT in French and RANKING in English (2026-12-28). The ranking view names (Highlight, Lowlight, Delta) stay in English in the coach view; the Spectator View RANKING tab is French in French (UI-SPECTATOR-RANKING-11). | Decision of 2026-11-27; spectator ranking in French, user decision 2026-12-28 |
| `SYS-I18N-09` | Text inserted as HTML is escaped (`VolleyDom.esc(t(…))`) like any other value. | SYS-SEC |
| `SYS-I18N-10` | Dates and times use the chosen language (`Intl` / `toLocaleTimeString` with `VolleyI18n.lang()`). | Product rule |
| `SYS-I18N-11` | The French texts address the user with « vous » everywhere, never « tu » (product owner, 2026-12-25; it replaces the « tu » rule of passe 1.0, S08). | Product owner, 2026-12-25 |
| `SYS-I18N-12` | Without a language chosen in Settings, the app follows the language of the device: the first language of `navigator.languages` that the app offers (« de-AT » counts as « de »), else English. A choice made in Settings wins over the device. The tests run on a French device unless they name another one. | Product owner, 2026-12-31 |
| `SYS-I18N-13` | **Choice of the language, variant C** (product owner, 2026-12-31): the card « Langue » of Settings shows the language chosen, with its flag and its own name, and a button « Changer » (at least 44 px high). « Changer » opens a panel at the bottom of the screen (`role="dialog"`), « Choisir la langue », with one line per language offered: its flag, its own name (with its `lang`), and, under it, its name in the language of the interface (« anglais »), or a check mark for the language chosen. A tap chooses and closes the panel; the dim background, « ✕ » and Escape close it; the focus goes to the language chosen when it opens and back to « Changer » when it closes. The panel stays inside the screen (iPhone 13, iPad). « ENREGISTRER » applies the choice (`SYS-I18N-02`). | Product owner |
| `SYS-I18N-14` | The flags are drawn inline (`VolleyI18n.flag(code)`: an SVG without image file nor `id`, `aria-hidden`); English is shown with the flag of the United Kingdom. | Product owner (« des petits drapeaux, comme ça se fait en général ») |
| `SYS-I18N-16` | **Dictionaries loaded on demand**: a page loads `js/i18n/fr.js` and `js/i18n/en.js` before `js/shared-i18n.js`; for another language (`VolleyI18n.ON_DEMAND`) `js/shared-i18n.js` writes the script of its dictionary while the page is parsed, so it runs before the scripts of the page (same origin: allowed by the CSP). The 9 dictionaries are in the precache of `sw.js`, so a language works offline. When its dictionary cannot load, the texts fall back to English, then French (`SYS-I18N-05`). | Weight of the page (about 125 kB a language) |
| `SYS-I18N-15` | **Public site, variant E** (product owner, 2026-12-31): the header has a button « FR ▾ » (flag and code; the flag is left out on a phone) that opens the list of the 9 languages of the site (`SYS-I18N-20`), each with its flag, its own name and its code, the current one marked (`aria-current`); the footer lists the same languages with their flags. Escape or a click outside closes the list; a language keeps the section being read (the `#fragment`). Generated by `tools/site_gen.py` (`LANGUAGES`, `FLAGS`). | Product owner |
| `SYS-I18N-17` | **Public pages in every language**: `connexion.html`, `rejoindre.html`, `club-request.html`, `aide.html` and `privacy.html` load `js/page-i18n.js` before their own script. It picks the language (`?lang=`, then the stored choice `volleyLive.language.v1`, then the device, then English); for a language other than French and English it writes `js/i18n/pages/<code>.js` while the page is parsed (a table from the English text to the translated one), replaces each English block of the page, sets `lang`, and translates the messages of the page script (`I.t`, `I.fill`). A text missing from the table stays in English. The privacy policy says in each translation that only the French version is authoritative. The language is chosen with the picker of `-18`. | Product owner 2026-12-31: « l'app, le site, l'interface d'admin, les user guides dans toutes les langues » |
| `SYS-I18N-18` | **Language picker of the public pages** (variant A chosen by the product owner on 2026-12-31). In the head of the five pages of `-17`, in place of the FR / EN buttons: one pill « flag + code ▾ » (44 px, `aria-expanded`) that opens a menu of the 9 languages, in the order of `VolleyI18n.LANGUAGES`, each named in its own language with its flag (44 px rows, the current one marked ✓ and `aria-current`). A choice stores the language for the app too (`volleyLive.language.v1`) and opens the page again with `?lang=<code>`, the rest of the query and the hash kept. Escape or a tap outside closes the menu. Fits the iPhone 13. | Product owner 2026-12-31: « ok pour la pastille et menu » |
| `SYS-I18N-19` | **Administration console in every language**: the French texts stay in the code of the console, each wrapped in `tx('…', {params})`; `js/admin-i18n.js` (`VolleyAdminI18n`) takes the language of `VolleyPageI18n` (`?lang=`, the stored choice, the device, English) and, for a language other than French, writes `js/i18n/admin/en.js` and `js/i18n/admin/<code>.js` while the page is parsed (a table from the French text to the translated one, 8 tables). A missing text falls back to English, then French; `{name}` placeholders are filled after the translation; dates and numbers follow the locale of the language, plurals its rule. The delete confirmation word is translated and the French one stays accepted (accents ignored). Column headers and positions of an imported roster are also read in the language. The picker is the one of SYS-I18N-18 (`VolleyPageI18n.mount`), in the top bar and on the sign-in screen. | Product owner 2026-12-31: « l'interface d'admin dans toutes les langues » |
| `SYS-I18N-20` | **Public site in every language**: `tools/site_gen.py` builds one page a language from `tools/site/template.html` and `tools/site/content.json` (each key with its text in the 9 languages, same tags in each): `site/index.html` (French) and `site/<code>/index.html`, with `<html lang>` set. The links to the app pages carry `?lang=<code>` (`SYS-I18N-17`). The terms are those of the app (Coach View, scorer, clubs). The screenshots are French for French, English for the other languages until they are taken in each language; the download buttons offer the user guide of the page language, then the English one (French page: French, then English; `SYS-I18N-21`). No text says « gratuit » / « free » (memory paid-mode). The headers of the rights table may break inside a word on a phone (`hyphens`, `overflow-wrap`). `site_gen.py --check` fails when a page differs from its sources. | Product owner 2026-12-31: « l'app, le site, l'interface d'admin, les user guides dans toutes les langues » |
| `SYS-I18N-21` | **User guides in every language**: `docs/guides/GUIDE_UTILISATEUR_FR.md`, `USER_GUIDE_EN.md` and `USER_GUIDE_<CODE>.md` for de, it, es, pl, el, tr, nl, each turned into `site/downloads/` PDF by `tools/guide_pdf.py` (`GUIDES`). A translation keeps the chapters, headings, pictures and tables of the English guide; it quotes each button and label as the app shows it in that language (dictionaries of `js/i18n/`, `js/i18n/pages/`, `js/i18n/admin/`) and addresses the reader as the app does (Sie, tu, usted, ty, εσείς, siz, je). The pictures are the English ones until they are taken in each language. The console is described in the language of the guide (`SYS-I18N-19`). | Product owner 2026-12-31: « l'app, le site, l'interface d'admin, les user guides dans toutes les langues » |
| `SYS-I18N-22` | **E-mails of the sign-in in every language**: `tools/email_templates.py` writes the three templates of `supabase/email-templates/` (access link, confirmation of the address, new password), pasted by hand in the dashboard of Supabase. Supabase sends one template per kind, so each holds a branch per language chosen with `.Data.lang`: the text in that language, then the English one (the French one under the English); an account without a language gets the French text then the English one, as before. `js/sync-account.js` keeps the language of the interface in the metadata of the account (`lang`): at sign-up, with a link that creates the account, with the club request (`js/page-club-request.js`), and once when a signed-in person uses the app in another language (never during a password reset). The invitation of a staff member carries the language of the administrator who sends it. The privacy policy says it (version 8 of `privacy.html`, 2027-01-01, in the 9 languages): « la langue choisie dans l’appli (pour vous écrire dans votre langue) ». | Product owner 2027-01-01: « continue avec les mails Supabase » |
| `SYS-I18N-23` | **Screenshots in every language**: tools/site_shots.py takes the screenshots of the site (site/img/<code>/) and of the guides (docs/guides/img/<code>/, guide_*) in each of the 9 languages, with the locale of the language. The site page of a language and its guide show the picture of their language when it exists, else the English one (tools/site_gen.py own_images; the image paths of USER_GUIDE_<CODE>.md). The Coach View pictures replay the reference match, whose figures the texts of the site quote, with fictional names: the tool stops when a real name is left. Only the hero scene and the architecture stay English. | SYS-I18N-20, SYS-I18N-21 |
| `SYS-I18N-24` | **Long words on a phone.** At 390 px wide, in the 9 languages: the title of the match library is never under « Importer » (a one-word title carries a soft hyphen, de and nl), each filter of the library is as wide as its name and its count, and each tab of the Spectator View is as wide as its name plus an equal share of the rest, so that the last one does not touch the edge. | Product owner 2027-01-01: « corrige le titre de la bibliothèque et l'onglet grec » |
| `SYS-I18N-25` | **Dates, countdown and long words**: the club and team pages write their dates with the locale of the chosen language and the countdown with its letter (J-3, D-3, T-3, G-3, Η-3); the rotation and phase labels of Live court and the « not available » filter of the roster are in the language, written once; a long word stays inside its poster or its menu button. | SYS-I18N-20, UI-SPECTATOR-22 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Stored language unknown or unreadable | The language of the device, else English (`SYS-I18N-12`). |
| Key missing | Fallback of `SYS-I18N-05`; the unit test fails before release. |
| A word longer than the room it has (tab, chip, badge) | A shorter word of that language in that place (for example « Bilans », « LIVE », « REPLAY »), or a soft hyphen (U+00AD) where the label may break; checked on iPhone 13 and iPad by the capture tool (`shots.py --lang`). |
| `statistics/adapter.js` in Node (no dictionaries) | Returns the key instead of the text. |
| Admin console (`admin.html`, UI-ADMIN) | French only: its translation is after release 1.0 (`Backlog/APRES-1.0.md` §4, decision of 2026-12-21). |

## 6. Data

`volleyLive.language.v1` (SYS-DATA). Dictionaries: `window.VolleyI18nMessages.<code>`, one object of `key: text` per
language; fr and en are grouped by area with a comment per area, the 7 others follow the order of en.

## 7. Interface

`window.VolleyI18n`:

| Member | Description |
|---|---|
| `SUPPORTED`, `ON_DEMAND`, `DEFAULT` | the 9 codes of `LANGUAGES`; the 7 loaded on demand; `'fr'` |
| `lang()` | Current language |
| `t(key, params)` | Text of the key, `{name}` placeholders replaced (plain text: escape before `innerHTML`) |
| `setLanguage(lang)` | Stores a supported language; the caller reloads the page |
| `apply(root)` | Translates `data-i18n` and `data-i18n-attr` under `root` (the whole page by default) |

## 8. Accessibility and language

`aria-label` and `title` attributes are translated like visible text (`data-i18n-attr`). The test modules declare the
language of their assertions (`UI_LANGUAGE`, SYS-QA).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `SYS-I18N-01`, `-02`, `-07` | `tests/shared/test_i18n.py::test_french_by_default_and_english_from_settings`; `tests/unit/i18n.test.js` « the choice of Settings, else the language of the device, else English; unknown choices ignored », « the 9 languages of the product, each with its own name and a flag, all offered », « setLanguage stores supported languages only » |
| `SYS-I18N-03`, `-04` | `tests/unit/i18n.test.js` « the 9 dictionaries have the same keys, no empty text, the same placeholders and the same tags », « every key used in the code exists, and every key is used » |
| `SYS-I18N-05` | `tests/unit/i18n.test.js` « placeholders are replaced, missing keys fall back to the key and are reported once », « a key missing in English falls back to French », « a key missing in another language falls back to English, then to French » |
| `SYS-I18N-06` | `tests/spectator/test_ranking.py` and the other Spectator visual baselines (French text identical after translation); `tests/capture/test_set_lineup.py::test_next_set_line_up_is_prefilled_changed_and_used_for_that_set` (French texts rendered by scripts) |
| `SYS-I18N-08` | `tests/coach/test_live_court.py::test_good_watch_difficulty_and_alert_strips` (codes and HOME/AWAY in English mode); manual check of the Spectator tabs in French; `tests/spectator/test_ranking.py::test_ranking_in_english_keeps_the_product_terms` |
| `SYS-I18N-09` | `tests/shared/test_html_escaping.py::test_capture_screen_escapes_names` |
| `SYS-I18N-10` | Manual: Match Library dates and times shown in the chosen language |
| `SYS-I18N-11` | `tests/unit/i18n.test.js` « the French texts use vous, not tu » |
| `SYS-I18N-12` | `tests/shared/test_i18n.py::test_the_language_of_the_device_without_a_choice`; `tests/unit/i18n.test.js` « the choice of Settings, else the language of the device, else English; unknown choices ignored » |
| `SYS-I18N-13` | `tests/shared/test_i18n.py::test_french_by_default_and_english_from_settings`, `::test_the_panel_fits_the_screen` |
| `SYS-I18N-14` | `tests/unit/i18n.test.js` « the 9 languages of the product, each with its own name and a flag, all offered » |
| `SYS-I18N-16` | `tests/unit/i18n.test.js` « the dictionary of a language loaded on demand is written while the page is parsed », « index.html and spectator.html load fr and en only, before js/shared-i18n.js » |
| `SYS-I18N-15` | `tests/shared/test_site_gen.py::test_the_choice_of_language_variant_e`; manual: the menu opens and closes (before/after of 2026-12-31) |
| `SYS-I18N-17` | `tests/unit/page-i18n.test.js` (same keys and tags in the 7 tables, every text of the page scripts translated, order of the language, page-i18n before the page script); `tests/shared/test_page_languages.py` (the 5 pages in each language: no English block left, iPhone 13) |
| `SYS-I18N-18` | `tests/shared/test_page_languages.py` (the pill and its 9 languages, a choice reopens the page and is stored, Escape and a tap outside close, the pill on the 5 pages without FR / EN, iPhone 13) |
| `SYS-I18N-19` | `tests/unit/admin-i18n.test.js` (every tx text a literal, the 8 tables with every key, no extra key, same placeholders and tags; fallback language → en → fr; script order of admin.html); `tests/admin` (console unchanged in French); before/after of 2026-12-31 (80 screens, en, de, el checked on iPhone 13 and iPad) |
| `SYS-I18N-20` | `tests/shared/test_site_gen.py::test_every_language_has_its_page_with_every_text` (every key in the 9 languages, same tags, no « gratuit », `lang`, `?lang=` links), `::test_the_committed_site_is_what_the_generator_gives`; `tests/shared/test_csp.py` (the 9 pages); before/after of 2027-01-01 (FR/EN unchanged at the pixel, 7 languages on iPhone 13 and computer) |
| `SYS-I18N-21` | `tests/shared/test_guides.py` (9 guides; each translation with the headings, pictures and tables of the English guide; every picture and PDF exists; no « gratuit » / « free »); PDF pages checked by eye (de, el, tr) on 2027-01-01 |
| `SYS-I18N-22` | `tests/shared/test_email_templates.py` (files match the generator; one branch per language, each with its two buttons; French then English without a language); `tests/unit/sync-account.test.js` « language of the e-mails: kept in the account … », « … nothing written without a language, nor during a password reset » |
| `SYS-I18N-19` | tests/admin/test_console.py::test_the_tab_name_and_the_player_drawer_follow_the_language (title and drawer label in French and German) |
| `SYS-I18N-23` | tests/shared/test_site_gen.py::test_each_language_shows_its_own_screenshots_else_the_english_ones; tests/shared/test_guides.py::test_a_picture_taken_in_the_language_of_the_guide_is_the_one_shown; before/after of the 7 languages (iPhone 13) |
| `SYS-I18N-24` | tests/shared/test_long_labels.py (9 languages, iPhone 13) |
| `SYS-I18N-25` | tests/shared/test_long_words.py (13 cases: the wall in 9 languages, the Coach View menu in de, el, nl, tr) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-27 | First version; replaces the i18n row of `docs/ARCHITECTURE.md`. |
| 1.1 | 2026-12-14 | The Spectator tab « FOLLOW » joins the English labels kept in both languages (`-08`). |
| 1.2 | 2026-12-21 | Audit lot G: the controller panel, the source labels of the match library, the CSV hint of team management and the back link of `privacy.html` go through the dictionaries; the admin console stays French until after 1.0 (section 5). |
| 1.3 | 2026-12-23 | Passe 1.0 saisie (S08): French texts say « tu » everywhere (`-11`). |
| 1.4 | 2026-12-25 | French texts say « vous » everywhere, no longer « tu » (`-11`). |
| 1.5 | 2026-12-27 | Lot C review (audit 2026-12-27): two keys added (capture.sync.teamNotGiven, -Hint) in both languages. No requirement changes. |
| 1.6 | 2026-12-28 | SYS-I18N-08: the Spectator View RANKING tab is French in French; the coach keeps Highlight / Lowlight / Delta. |
| 1.7 | 2026-12-28 | SYS-I18N-08: the ranking tab reads CLASSEMENT in French. |
| 1.8 | 2026-12-31 | 9 languages, device language (else English), choice variant C with flags (SYS-I18N-01, -02, -05, -12 to -14) |
| 1.9 | 2026-12-31 | The 9 languages in the app: German, Italian, Spanish, Polish, Greek, Turkish and Dutch dictionaries, loaded on demand and precached (SYS-I18N-01, -04, -08, -16) |
| 1.10 | 2026-12-31 | -17: the public pages (connexion, rejoindre, club-request, aide, privacy) in the 9 languages. |
| 1.11 | 2026-12-31 | -18: the picker of the 9 languages on the public pages (variant A). |
| 1.12 | 2026-12-31 | Console in the 9 languages (SYS-I18N-19). |
| 1.13 | 2027-01-01 | Public site in the 9 languages (SYS-I18N-20); SYS-I18N-15 lists the 9 languages. |
| 1.14 | 2027-01-01 | User guides in the 9 languages (SYS-I18N-21); the site links the guide of its language (SYS-I18N-20). |
| 1.15 | 2027-01-01 | Sign-in e-mails in the 9 languages (SYS-I18N-22). |
| 1.16 | 2027-01-01 | SYS-I18N-22: the privacy policy (version 8) names the language kept in the account. |
| 1.17 | 2027-01-01 | Console: the tab name and the label of the player drawer follow the language |
| 1.18 | 2027-01-01 | Screenshots in each language, the English one when missing |
| 1.19 | 2027-01-01 | Home screenshots retaken in the 9 languages (cards without a tag); guides and PDFs updated |
| 1.20 | 2027-01-01 | Long words on a phone: library title, filters, Spectator tabs |
| 1.21 | 2027-01-01 | Every screenshot of the site and the guides taken in the 9 languages, Coach View included, in the common theme (SYS-I18N-23); dates, countdown and long words (SYS-I18N-25). |
