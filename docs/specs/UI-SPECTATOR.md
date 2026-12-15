# UI-SPECTATOR — Spectator View: shell, navigation and set selection

| Field | Value |
|---|---|
| Spec ID | `UI-SPECTATOR` |
| Status | Current |
| Version | 1.9 |
| Applies to | Volley Horizon v1.28.0 |
| Last review | 2026-12-14 |
| Source of truth | `spectator.html`, `spectator.js` (`window.VolleySpectator`), `js/spectator-core.js` (state, view models), `js/spectator-graph.js` (`updateSetSelector`), `spectator.css` |
| Related specs | UI-SPECTATOR-SCORE, UI-SPECTATOR-TIMELINE, UI-SPECTATOR-GRAPH, UI-SPECTATOR-RANKING, UI-SPECTATOR-FOLLOW (draft, `TO_DO/`), UI-LIBRARY-10 (entry), SYS-JSON, SYS-DATA, SYS-I18N-08 |

## 1. Purpose

The Spectator View is the read-only page (`spectator.html`) for the public: score and momentum, timeline, score and
fault evolution, ranking, followed players. This spec covers what all five tabs share.

## 2. Scope

- In scope: entry, tabs and address, header, data loading and validation, live refresh, the shared set selector,
  empty and fatal states, HOME / AWAY conventions.
- Out of scope: the content of each tab (its own spec).

## 3. Definitions

- Archive: the match document shown, stored in `volleySpectator.archive.v1`.
- Live set: the current set of the match; replay set: any other set chosen.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-01` | The Spectator View opens from the Match Library (« Spectateur »), which stores the document and opens `spectator.html#live-score`. | UI-LIBRARY-10 |
| `UI-SPECTATOR-02` | Navigation: home link ⌂ (back to `index.html`), then SCORES, TIMELINE, GRAPH, RANKING, FOLLOW; the address hash selects the tab (`#live-score`, `#live-graph`, `#ranking`, `#follow`, otherwise TIMELINE) and activating a tab writes its hash. | Product |
| `UI-SPECTATOR-03` | Unified v2.1 and Capture v1 documents are accepted after validation; an invalid archive hides the page and shows « Archive indisponible », the reason and « Retour à la page principale ». | SYS-JSON, SYS-SEC-04 |
| `UI-SPECTATOR-04` | When another tab rewrites the archive (storage event), or through `VolleySpectator.setArchive()` / `refresh()`, the view is rebuilt for the selected set at once, so that a correction appears immediately. | Product |
| `UI-SPECTATOR-05` | Everything shown is derived from the document; nothing is typed, hard-coded or invented. | Data integrity |
| `UI-SPECTATOR-06` | The set bar offers « Set » with every set present plus the live set (disabled without data), defaults to the live set, and shows « DIRECT · SET n » (green) on the live set, « REPLAY · SET n » (amber) on another, « AUCUN MATCH » without archive. | Product |
| `UI-SPECTATOR-07` | « Retour au direct » (visible in replay only) returns to the live set and scrolls the active tab into view; the selected set drives every tab and is not stored, so a reload returns to the live set. | Product |
| `UI-SPECTATOR-08` | HOME (our team) is always on the left or on top and AWAY on the right or below, in every tab; the labels HOME and AWAY are not translated. | SYS-I18N-08 |
| `UI-SPECTATOR-09` | The match state is announced (« LIVE » or « TERMINÉ ») for assistive technologies. | Accessibility |
| `UI-SPECTATOR-10` | **Opened by a share link, without an account** (slice A3b, SYS-SHARE-08, -17, -18). `spectator.html#share=TOKEN&p=PROJECT&k=KEY` follows ONE match read only: the server is read every second (`shared_match`, only what is new), the match is shown like any other and is NOT stored as the archive of the device. A pill in the header says `EN DIRECT`, `RECONNEXION` (a read failed), `FIGÉ DEPUIS HH:MM` (no answer for 30 s: the score shown is the one of that time), `COPIE HORS LIGNE` (the copy kept on the device is shown while the network is unreachable) or `MATCH TERMINÉ`; a banner under the header explains the three degraded states. Reads slow down while the server does not answer (5 s at most). At the end of the match the reads stop and the final state stays on screen. A revoked, expired or unknown link stops the reads and shows « Ce lien n’est plus valable » with the offer to ask the coach for a new link; a malformed token does not start the mode. The pill fits a phone. | SYS-SHARE-08, -11, -17, -18 |
| `UI-SPECTATOR-12` | **Opened by a supporter** (slice D1, SYS-SHARE-40). `spectator.html#supporter=MATCH_ID` (from the library section of the supporter) follows one match with the SESSION of the account, through `supporter_match` (publication filter, `-10` states and pill, read every second, final state kept; a match ended less than 30 minutes ago still opens). Without a session, or for a match of a team the account does not follow, the screen shows « Ce lien n’est plus valable ». The match is not stored as the archive of the device. | SYS-SHARE-40 |
| `UI-SPECTATOR-15` | **Compact top on a tablet in landscape** (variant B, 2026-12-15). From 1100 px wide in landscape (the iPad mini and larger), the brand row and the set bar become one thin line of 44 px above the tabs: the brand on the left, then the score of the match (`{HOME} {points} – {points} {AWAY}` and « Sets n–n », the same source as the scoreboard of SCORES, hidden when no match is loaded), the share state and the club link when present, the set selector with « DIRECT · SET n » / « REPLAY · SET n », and the sound button; the tabs are 44 px high below it. Every tab gains the height of the old set bar. Phone and portrait keep the brand row, the tabs and the set bar under them. | Product (mock-up variant B), `UI-SPECTATOR-FOLLOW-83` |
| `UI-SPECTATOR-13` | **Brand.** The header wordmark of the page is « VOLLEY HORIZON » (two words, the second in the accent colour) and the header of the list of the live matches of a club reads « VOLLEY HORIZON · MATCHS DU CLUB ». | Product |
| `UI-SPECTATOR-11` | **Opened by the link of a club, without an account** (slice A3c, SYS-SHARE-38). `spectator.html#club=TOKEN&p=PROJECT&k=KEY` first shows « MATCHS DU CLUB »: the matches of the club that are live now, one card each with the two teams, the score and « Set n · a – b » (or « Match commencé » before the first point). The list is read every 5 seconds and updates by itself: a new match appears, a match that has ended leaves; with none, « Aucun match en direct pour le moment… ». The same pill and banner as `-10` say `EN DIRECT`, `RECONNEXION` or `FIGÉ DEPUIS HH:MM` for the list. A tap on a card opens that match as in `-10` (one match read every second, final state kept at the end); « ‹ Matchs du club » returns to the list. A match that ends while it is open keeps its last score and says `MATCH TERMINÉ`, and is never reported as an invalid link; a revoked or unknown club link shows « Ce lien n’est plus valable ». The list fits a phone. | SYS-SHARE-38 |
| `UI-SPECTATOR-14` | **FOLLOW tab, first to seventh slices** (`UI-SPECTATOR-FOLLOW`, draft in `TO_DO/`). The fifth tab lists the players of the HOME roster, ordered by jersey number, each with the jersey number, the name, the position in public words (Pointu, Réceptionneur, Central, Passeur, Libéro) and, when the document carries the line-up of the last rally, « Sur le terrain » or « Banc » (never a guess). A star on every card follows or unfollows the player; the card body selects it and shows a banner (number, name, position, status). « Mes joueurs » holds at most three followed players, each in a slot with its colour (cyan `#21e4df`, lavender `#b497f5`, amber `#ffd15b`) that identifies the player and never says how they perform; the fourth is refused with « Vous suivez déjà 3 joueurs. Retirez-en un pour en ajouter. »; an empty slot « + Suivre un joueur » starts an add mode of 8 seconds (stars pulse, « Touchez l’étoile d’un joueur ») that the next follow ends; unfollowing shows « Joueur retiré · Annuler » for 5 seconds and undo restores the player in the same slot; a followed player who leaves the roster is removed with « Ce joueur n’est plus disponible au suivi. ». The AWAY roster is offered only when the document publishes it, otherwise the button is disabled with an explanation. On a phone the followed players are stacked, from 648 px they sit side by side; every touch target is at least 44 px. What is followed, the selected player and the team are kept on the device only (`volleySpectator.follow.v1`, SYS-DATA); an unreadable value gives the empty default. The card of the selected player also shows, for a HOME player, a « Suivre » button when not followed, a scope toggle « Match » / « Set n » (n = live set, else last set played; kept on the device as `scope`), counting tiles by position (OPP/OH/MB: Points, Attaques réussies, Blocs, Aces; S: Points, Passes décisives, Blocs, Aces; L: Défenses réussies, Réceptions, Réceptions positives; a figure the document cannot give is left out, never estimated), the step chart « Points au fil du set » (one step per rally of the set, last point marked, text alternative, « Pas encore de point dans ce set. » when empty) and the feed « Moments forts » (newest first: attaque gagnante, bloc, ace, point de set, point de match, série au service, with the chip « Set n · score »; « Aucun moment fort pour l’instant. » when empty). Successes only: no percentage, no error. Third slice, the form label: every HOME card carries a full-width band at its foot with an icon (decorative) and one of four words derived from the player momentum of the Coach View over the set shown (`RISING` → « En forme » ↗ on a cyan band, `STABLE` → « Dans son rythme » →, `FALLING` → « Dans le match » ●, not enough actions → « Prend ses marques » ◔, the last three on a slate band); a falling momentum is never « Dans son rythme »; the label starts again at « Prend ses marques » in each set and changes at most once every 30 seconds per player; the banner of the opened player shows an outlined pill with the same label; the button « ⓘ La forme » shows the explanation of the four words; no red, green or blue; only the label is exposed, never the trends. Fourth slice, highlight alerts: a bar fixed at the foot of the tab shows « Alertes moments forts · désactivées / activées » with a switch (off by default; kept on the device as `alerts` `{ on, system, seen }`); the first activation opens a sheet that explains what is sent (an ace, a block, a set point, a match point or a series of serve points of a followed player, nothing for the others) and offers « Activer les alertes et les notifications » or « Alertes dans l’application seulement »; later activations are direct. A new event is held 10 seconds (an event corrected or deleted in that window raises nothing), at most one alert goes out per 20 seconds, several events of one player are grouped (« 2 moments forts de #n NOM »), an event is processed once; the events present when the page opens, those of a player just followed, those seen while the switch was off and those older than 2 minutes (when the time is known) are history and raise nothing; a kill raises no alert. The banner shows the same sentence as the feed and « Set n · score · touchez pour ouvrir » for 4 seconds on every tab, in the colour of the followed player; a touch selects the player and opens FOLLOW. A system notification with the same text, silent, is raised only when the page is in the background, the spectator asked for it and the browser permission is granted; no push service. Fifth slice, states and strips: a caption under « MES JOUEURS » reads « Touchez l’étoile d’une carte pour suivre un joueur », « Touchez l’étoile d’un joueur » in add mode and « Vous suivez 3 joueurs. » once three players are followed; the bottom strip holds the team selector on the left and « ⓘ La forme » on the right, then the alert bar, then the italic footer « Statistiques publiées par le club · Mises à jour en direct »; « DONNÉES DE DÉMONSTRATION » appears only for a document whose `match.status` is `TEST_FIXTURE`. On the card of a player, the tiles show « – » before the match starts and for a player not known to have been in the match (in a line-up of a rally or with an action), never an invented zero; a known player keeps his figures, zeros included. The tag « NOUVEAU » is on a highlight published less than 60 seconds ago and not shown before (what the player already had when first shown is not new), and never once the match is finished. Sixth slice: a series of three or more consecutive points won on the serve of the player, in one set, is one feed item and one alert « Série au service de #n NOM (k points) » (k = length so far; an alert is raised once per series); « Passes décisives » of the setter counts his sets followed, in the same rally, by a scoring attack of another player, in the scope shown. Seventh slice, the board on a tablet: from 648 px the roster cards are squares and the roster holds 12 of them, then scrolls in place while the card of the player stays; in portrait the roster is 6 wide (2 rows) above the card of the player, in a narrow window (roster under 700 px, split view) 4 wide (3 rows); in landscape from 1100 px the roster is 3 wide (4 rows) on the left and the card of the player on the right, the card size coming from the height left under the compact top (`UI-SPECTATOR-15`, about 100 px on an iPad mini) so that the whole grid fits the screen, the alert switch sits on the top strip beside « MES JOUEURS » and the feed scrolls inside the card. On a square card the status is a dot by the number (● on court, ○ bench; the words stay for screen readers), the name and the position hold on one line each, and on a card of about 100 px the decorative icon of the form gives way to the word. With no player selected on a tablet, the place of the card reads « Touchez un joueur pour voir sa fiche. ». The phone is unchanged (one column, the card of the player above the roster). Not built yet: « Indisponible » form and banner state (no availability data), kick-off time in the banner (the document carries the date only), form switch of the club, alerts of a hidden player, paused alerts on a stale feed and the publication delay (they need the club publication and the shared feed state), club publication. | Product, `UI-SPECTATOR-FOLLOW-01` to `-30`, `-36` to `-50`, `-59` to `-68`, `-69` to `-79`, `-81`, `-82`, `-51`, `-55` (partly), `-56`, `-58`, `-84` to `-88` |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No archive | Each tab shows its empty state; the set selector is disabled; « AUCUN MATCH ». |
| Invalid archive | Fatal screen of `UI-SPECTATOR-03`. |
| Offline | Works once loaded (SYS-PWA). |

## 6. Data

Reads `volleySpectator.archive.v1` (and its name); stores the timeline preferences (UI-SPECTATOR-TIMELINE).

## 7. Interface

`spectator.html`: `.spectator-header` (`#archiveBadge`), `.spectator-nav` (`[data-tab]`, `.spectator-home`),
`.spectator-livebar` (`#evolutionSet`, `#liveSetStatus`, `#returnToLive`), panels `[data-panel]`, fatal `#fatal`
(`#fatalText`). API `window.VolleySpectator`: `buildViewModel`, `setArchive(doc)`, `refresh()`, `getModel()`,
`visibleRows()`.

## 8. Accessibility and language

Tabs expose `aria-selected`; touch targets at least 44 px; `#liveSetStatus` is a status region; reduced motion
respected. Texts: `spectator.*` keys; tab names kept in English (SYS-I18N-08).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-SPECTATOR-01` | `tests/spectator/test_timeline.py::test_match_library_import_opens_valid_v21_in_selected_spectator_view` |
| `UI-SPECTATOR-02`, `-03` | `tests/spectator/test_timeline.py::test_return_home_invalid_archive_tablet_and_accessibility`; `tests/spectator/test_ranking.py::test_archive_tabs_are_renamed_and_ranking_is_available` |
| `UI-SPECTATOR-04` | `tests/spectator/test_timeline.py::test_t11_archive_correction_recomposes_last_point` |
| `UI-SPECTATOR-05` | `tests/spectator/test_live_graph.py::test_live_graph_replaces_stats_and_is_json_driven` |
| `UI-SPECTATOR-06`, `-07` | `tests/spectator/test_set_navigation.py::test_shared_set_selector_defaults_to_live_and_controls_every_tab`, `::test_live_set_is_restored_on_reload_not_stale_replay` |
| `UI-SPECTATOR-08` | `tests/spectator/test_compact_score_delta.py::test_home_left_header_timeline_graph_and_score_semantics_are_preserved` |
| `UI-SPECTATOR-09` | `tests/spectator/test_timeline.py::test_capture_v1_and_basic_score_only_are_supported_without_invention` (TERMINÉ) |
| `UI-SPECTATOR-10` | `tests/spectator/test_share_link.py`, `tests/unit/sync-share-view.test.js` |
| `UI-SPECTATOR-12` | `tests/spectator/test_supporter_link.py` |
| `UI-SPECTATOR-13` | `tests/spectator/test_brand.py` |
| `UI-SPECTATOR-15` | `tests/spectator/test_follow.py::test_ipad_mini_landscape_fits_the_whole_follow_grid_under_a_thin_top_line`, `::test_the_thin_top_line_is_only_for_a_landscape_tablet` |
| `UI-SPECTATOR-11` | `tests/spectator/test_club_link.py`, `tests/unit/sync-share-view.test.js` (list, states, match from the list) |
| `UI-SPECTATOR-14` | `tests/spectator/test_follow.py` (roster, limit of three, slot colours, undo, add mode, persistence, unreadable value, opponent roster, 44 px targets); `tests/unit/spectator-follow-model.test.js` (the rules); `tests/unit/spectator-follow-stats.test.js` (tiles, points of the set, highlights); `tests/unit/spectator-follow-form.test.js` (four words, damping, set reset); `tests/unit/spectator-follow-alerts.test.js` (hold, 20 s grouping, history, deduplication); `test_follow.py` form bands, colours, explanation; `test_follow.py` detail card and scope toggle; `tests/spectator/test_ranking.py::test_archive_tabs_are_renamed_and_ranking_is_available` (five tabs) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; gathers the shared rules of the former Timeline, Ranking, Live Header and Score / Fault Evolution specs. |
| 1.1 | 2026-12-12 | Spectator View opened by a share link, with its states (`-10`). |
| 1.2 | 2026-12-12 | Spectator View opened by the link of a club: list of the live matches, then one match (`-11`). |
| 1.3 | 2026-12-12 | Spectator View opened by a supporter with the session of the account (`-12`). |
| 1.4 | 2026-12-12 | Brand: wordmark « VOLLEY HORIZON » in the header and in the club list (`-13`). |
| 1.5 | 2026-12-14 | FOLLOW tab, first slice: followed players, roster, star, limit of three, undo (`-14`); five tabs (`-02`). |
| 1.6 | 2026-12-14 | FOLLOW tab, second slice: scope toggle, tiles by position, points of the set, highlights (`-14`). |
| 1.7 | 2026-12-14 | FOLLOW tab, third slice: form label on cards and banner, explanation button (`-14`). |
| 1.8 | 2026-12-15 | FOLLOW tab, fourth slice: highlight alerts, switch bar, first-activation sheet, banner, system notification (`-14`). |
| 1.9 | 2026-12-15 | FOLLOW tab, fifth slice: caption, bottom strip, footer, demonstration label, « – » tiles, « NOUVEAU » tag (`-14`). |
