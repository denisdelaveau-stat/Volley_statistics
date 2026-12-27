# UI-COACH-MVP — Match MVP: the coach's post-match choice

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-MVP` |
| Status | Current |
| Version | 1.7 |
| Applies to | Volley Horizon v1.29.0, slices M1 to M4 |
| Last review | 2026-12-27 |
| Source of truth | `js/match-mvp-model.js` (`window.VolleyMvpModel`: candidates, ranking, decision), `js/match-mvp.js` (`window.VolleyMvp`: dialog), `css/match-mvp.css`, `js/index-capture-tools.js` (`VolleyCapture.setMvp`, automatic opening, « MVP » button), `js/coach-set-summary.js` and `coach.js` (« MVP du match ▶ »), `coach-live-config.js` (`mvp` limits); M2: `js/report.js` and `js/report-html.js` (cover), `match-hub.js` (`mvpEntries`, match details, library copy), `js/coach-mvp-history.js` (`window.VolleyMvpHistory`), `js/coach-team.js`, `js/coach-sheet.js`; M3: `js/spectator-mvp.js` (`window.VolleySpectatorMvp`), `js/spectator-celebrations.js` (effect `MVP`), `js/spectator-effects.js` (sound), `spectator.js`, `css/spectator-celebrations.css`; M4: `js/match-mvp-card.js` (`window.VolleyMvpCard`), `js/match-mvp-media.js` (`window.VolleyMvpMedia`) |
| Related specs | UI-CAPTURE-17 (end of match), UI-COACH-SET-SUMMARY-05 (last set), DOM-MATCH-13 (entry modes), DOM-STATS-09 and -10 (efficiencies), UI-PLAYER-CARD (player model), UI-REPORTS, SYS-DATA, SYS-JSON, SYS-I18N, SYS-DESIGN |

## 1. Purpose

After the last set, the coach chooses the match MVP. Volley Horizon suggests candidates from the match figures, but
the coach always decides: a suggested player, any other player of the team, the entire team, or no MVP. The choice is
saved in the match and syncs with it. Built from the external brief « Volley Horizon — Post-Match MVP Selection v1.0 »,
aligned with the application on 2026-12-22 (decisions D1 to D6 of the product owner, recorded in the requirements below).

## 2. Scope

- In scope (slice M1): the « MVP du match » dialog (variant A, three columns), its opening after the match, the
  ranking of the suggestions, « Autre joueur », « Toute l'équipe », « Pas de MVP », « Passer », the decision stored in
  the match and the « MVP » button of the capture.
- In scope (slice M2): the MVP on the cover of the full match report, in the details of a library match, the « Palmarès
  MVP » of the team page and the awards on the player sheet of the Coach View.
- In scope (slice M3): the MVP announcement in the Spectator View.
- Out of scope: the club colours on the card gradient (`Backlog/APRES-1.0.md` §4).
  The opponent's players are never offered (they are not recorded).

## 3. Definitions

- Decision: `match.mvp`, one per match: a player (`PLAYER`), the entire team (`TEAM`) or no MVP (`NONE`). No
  `match.mvp` = undecided.
- « Passer » leaves the match undecided; « Pas de MVP » saves `NONE`.
- Kept ball: a defence action that is not a fault (DOM-STATS-10, defense; the capture records no defence point).
- Attack on his sets: the efficiency of our attacks after a setter's sets (DOM-STATS-10, `attackOnSets`); the pass
  itself is not graded (DOM-STATS-09).

## 4. Requirements

### 4.1 Opening

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-MVP-01` | COMPLET match: the « Synthèse » of the last set, opened by the capture, shows « MVP du match ▶ » in place of « Rapport de match ▶ »; it opens the dialog. Once the coach confirms or chooses « Passer », the match report opens, as before. « ‹ Retour » closes the dialog and leaves the « Synthèse » open. | D4, UI-COACH-SET-SUMMARY-05 |
| `UI-COACH-MVP-02` | SCORE and JOUEUR matches (no Coach View): the dialog opens by itself when the match is won, once per match in the session (`volleyLive.mvpShown.v1`), and not when a decision exists. | D4 |
| `UI-COACH-MVP-03` | The « MATCH TERMINÉ » box of the capture shows a « MVP » button (58 px high): « MVP » while undecided, « MVP : #9 NAME », « MVP : toute l'équipe » or « MVP : aucun » once decided; it opens the dialog on the saved choice. | D4 |

### 4.2 Suggestions

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-MVP-10` | COMPLET: three columns, « Meilleurs attaquants » (2), « Meilleurs défenseurs » (2), « Meilleur passeur » (1), from our team only. Each card shows the number, the name, the position, three figures of its group (one for the setter, plus its volume), one sentence that explains it and, when the player is in another group too, « Aussi en … ». Each column ends with its ranking rule. | D5, brief §3.2 |
| `UI-COACH-MVP-11` | Ranking over the whole match (`VolleyPlayer.stats`, scope match): attackers by attack efficiency, then points, then attacks (never a libero); defenders by kept balls, then defence rate, then defence actions; setter (position setter only) by attack on his sets, then its volume. Ties: the lower shirt number. | P4, D3 |
| `UI-COACH-MVP-12` | A player needs at least 5 attacks, 5 defence actions or 10 team attacks after his sets (`VolleyCoachConfig.mvp`) to be ranked in a group; a group with nobody shows « Pas assez de données. » and its rule. Missing actions are never counted as zero. | P3, brief §4.2 |
| `UI-COACH-MVP-13` | JOUEUR: no ranking; a note says only the followed player is tracked, and his card shows attack, points and defence as context. SCORE: no ranking; a note says why. Both keep « Autre joueur », « Toute l'équipe » and « Pas de MVP ». | P2, brief §4.2 |

### 4.3 Choice and saving

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-MVP-20` | One choice at a time (radio group): a card is checked with a ✓ mark and a coloured border; a player in two groups is checked in both, and is one award. The footer says the choice in words. « Confirmer le MVP » is disabled, and grey, until a choice exists. On opening, the focus goes to the checked option, or to the title when nothing is chosen yet (no focus ring on an option nobody touched). A rate that cannot be computed shows « — » (« défense non notée » for the defence), never « NA » (passe 1.0 S26 M1–M3). | brief §5 |
| `UI-COACH-MVP-21` | « Autre joueur » (shown when the match has a roster) opens the team list, sorted by number, with a search field « Nom ou numéro »; picking a player checks « Autre joueur » with his number and name; « Annuler » or Escape closes the list. | brief §3.3 |
| `UI-COACH-MVP-22` | « Confirmer le MVP » saves `match.mvp` (through `VolleyCapture.setMvp`) and closes the dialog; « Passer » closes it and saves nothing; « Pas de MVP » saves `NONE`. Saving twice keeps one decision. A later change keeps the first `decidedAt` and sets `updatedAt`. | P6, brief §5 |
| `UI-COACH-MVP-23` | Choosing the MVP never changes the score, the sets, the events or the statistics; the match status stays `completed`. | brief §5 |
| `UI-COACH-MVP-24` | When the save fails, the dialog stays open with « Le MVP n'a pas pu être enregistré. Le match est intact ; réessayez. ». | brief §8 |

### 4.4 Layout

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-MVP-30` | iPad (landscape and portrait): a modal dialog up to 1180 × 820 px, header (title, « Suggéré d'après les statistiques du match. La décision finale est la vôtre. » or « La décision est la vôtre. » without ranking, score and set scores), body that scrolls, footer « ‹ Retour », the choice, « Passer », « Confirmer le MVP ». Colours follow the theme (Nuit by default: the Coach View blues). | D5, SYS-DESIGN |
| `UI-COACH-MVP-31` | Phone (≤ 700 px): full screen, one column, the choice on its own line above the buttons; no horizontal scroll at 390 px. | iPhone 13 |

### 4.5 Report and history (slice M2, variants 1B, 2B, 3C of 2026-12-22)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-MVP-40` | The cover of the full match report (HTML, print, PDF; UI-REPORTS-GENERATION) shows, under the set scores, a block « MVP du match : #N Nom » with a medal, why (« Meilleur attaquant / défenseur / passeur · choisi par le coach », « Choisi dans la liste de l'équipe » for « Autre joueur ») and the figures of his group as on the MVP screen (attacker: efficacité, points, attaques; defender: gardés, taux, défenses; setter: attaque sur ses passes, attaques); for a player picked from the list, the group his match fits (setter, else attacker when he attacked, else defender). « Toute l'équipe »: the block without figures (« Distinction collective · choisie par le coach »). Undecided or « Pas de MVP »: no block. | Product owner, variant 1B |
| `UI-COACH-MVP-41` | The team page of the Coach View (« Fiche par poste », tab ÉQUIPE only) ends with « 🏅 Palmarès MVP »: « {matches} matchs · {decided} MVP décidés », then one row per awarded player (#N Nom, latest award « contre {adversaire} · jj/mm », count) sorted by awards, then latest award, then lower number, and a row « Toute l'équipe » when the team was awarded; « Aucun MVP décidé pour l'instant. » otherwise. Counted from the matches of the library of the same team (team id, else team name) and the current match, each match once; « Pas de MVP » counts as decided, not as an award. Nothing is stored apart. | Product owner, variant 3C |
| `UI-COACH-MVP-42` | The player sheet of the Coach View shows, under the court of the left column, « 🏅 MVP ×N » and his last five awards (opponent, date, result) when he has at least one; nothing otherwise. | Product owner, variant 3C |
| `UI-COACH-MVP-43` | The details (ⓘ) of a library match show a row « MVP du match »: « #N Nom », « Toute l'équipe », « Pas de MVP » or « Non décidé ». The row of the match in the list does not change. | Product owner, variant 2B |
| `UI-COACH-MVP-44` | The library copy of a finished current match follows its MVP: a decision taken or changed after the end of the match is written into the copy, so the palmarès keeps it once a new match replaces the current one. | Palmarès (-41) |

### 4.6 Spectator View (slice M3, variant C of 2026-12-22)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-MVP-50` | When the shared match carries a decision (a player or the whole team), the Spectator View plays once per device and per decision the « MVP DU MATCH » overlay of the celebrations (UI-SPECTATOR-CELEBRATIONS: gold manga band, 🏅, 5 s, the caption « #N NOM » or « TOUTE L'ÉQUIPE », a polite live-region message « MVP du match : … »), with the victory sound when « Son » is checked; at the opening of an already decided match too. A changed decision is announced again. « Anim. » unchecked: no overlay. | Product owner, variant C |
| `UI-COACH-MVP-51` | Then, and whenever the match is open, a gold strip under the tabs, on every tab: medal « MVP », « MVP DU MATCH · CHOIX DU COACH » and « #N Nom » or « Toute l'équipe »; one line, cut with an ellipsis when too long, never wider than the screen. | Product owner, variant C |
| `UI-COACH-MVP-52` | « Pas de MVP », an undecided match or a decision without a number: no overlay and no strip. The number and the name as given to the team, as in the rest of the Spectator View (SYS-SHARE-26). | Privacy, P6 |
| `UI-COACH-MVP-60` | After « Valider » with a player or the whole team, the dialog shows « ✓ MVP enregistré : #N Nom » (or « Toute l'équipe ») with the card preview (feed format) under it, « ⇪ Partager la carte » (opens the formats, download and share of `-61`) and « Continuer › » (passe 1.0 S26 M6); « Continuer » or Escape goes on as before (the report opens). « Pas de MVP » and « Passer » close the dialog as before. | Product owner, 2026-12-22 (button after the choice) |
| `UI-COACH-MVP-61` | « Carte MVP » shows the card as a PNG preview in two formats, « Fil 4:5 » (1080 × 1350, default) and « Story 9:16 » (1080 × 1920), look A without photo: club gradient, the team name top left and the competition top right (only when the match has one, never the match name), « MVP DU MATCH », the gold band « #N NOM » with the position (or « TOUTE L'ÉQUIPE » with the team name), the large number (or a star) in the background, three figures (the decision's figures; for the team: sets, points scored, players), the score, the opponent and the date at the foot. Every text shrinks to its room, never overlapping. | Product owner, look A (2026-12-22) |
| `UI-COACH-MVP-62` | « Télécharger » saves `MVP_<équipe>_<date>_<feed\|story>.png`; « Partager » uses the device share sheet and appears only where the device can share files; « Retour » goes back to the saved view. The card is drawn on the device, nothing is sent. | Product owner, 2026-12-22 |
| `UI-COACH-MVP-63` | **Media (M4b).** When the match belongs to a club (`capture.clubId`) and the account is signed in, the card asks `team_media` for the logo of the club, set in the web console (UI-ADMIN-20); no photo of a player or a team since 2026-12-26 (product owner: only the logos of the clubs; migration 041). The file is downloaded once and kept on the device with the last answer, so the card is the same offline. The preview first shows the card without media, then again with them (6 s at most). A local match, an account signed out with nothing kept, or no file: the card of `-61`. | Product owner, 2026-12-22 |
| `UI-COACH-MVP-64` | **Look A with the logo** (validated 2026-12-22; photos withdrawn 2026-12-26): the logo replaces the team name top left; the rest is the card of `-61` (number watermark, « MVP » full size). The look « avec photo » is withdrawn: no photo is drawn, even one kept on the device. | Product owner, 2026-12-22 / 2026-12-26 |
| `UI-COACH-MVP-65` | The logo is shown on this card only, never in the Spectator View, a share link or the report; the card made with them is shared only by the coach. | Privacy (SYS-SHARE-26) |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Match reopened by deleting its last point | The « MVP » button hides; a saved decision stays in the match and is shown again when the match is won again. |
| Statistics change after a decision | The decision is kept as saved; the suggestions are computed again when the dialog opens. |
| No roster (SCORE match without players) | « Autre joueur » is not offered; « Toute l'équipe » and « Pas de MVP » remain. |
| Player removed from the roster after the decision | The saved number and name stay in the match. |
| Library of another team | Its matches are not counted in the palmarès of this team (`-41`). |
| A match archived before M2 (no `mvp`) | Undecided: not counted as decided, « Non décidé » in its details. |
| Offline | The decision is saved on the device in the match and syncs with it later (SYS-SHARE). |

## 6. Data

Writes `match.mvp` in the active match (`volleyCapture.match.v1`, SYS-DATA): `{ type: 'PLAYER' | 'TEAM' | 'NONE',
number, name, source: 'RECOMMENDED' | 'OTHER_PLAYER' | 'TEAM' | 'NONE', group: 'ATTACKER' | 'DEFENDER' | 'SETTER' |
null, decidedAt, updatedAt }` (`number` and `name` for `PLAYER` only, the name as a snapshot). Session key
`volleyLive.mvpShown.v1` (`VolleyDomain.STORAGE.mvpShown`). Reads the match, its events and its roster, and the
limits `VolleyCoachConfig.mvp = { attacks: 5, defences: 5, setterAttacks: 10 }`.

## 7. Interface

- `window.VolleyMvpModel` (pure): `options({ data, roster, mode, focus, limits })` →
  `{ mode, ranked, groups: [{ id, enough, items: [{ number, name, position, figures, also }] }], focus, roster,
  limits }`; `decide(choice, previous, nowIso, roster)` → the `match.mvp` object or `null`; `label(mvp)`; `limits()`.
- `window.VolleyMvp`: `open({ after })` (false when no match), `close()`, `isOpen()`.
- `window.VolleyCapture.setMvp(mvp)`.
- M2: `VolleyMvpModel.of(raw)` (the saved decision of a stored match), `figures(mvp, data, roster)` → `{ group, items:
  [{ label, value }] }`, `history(entries, team)` → `{ matches, decided, players: [{ number, name, count, matches }],
  team: { count, matches } }`; `VolleyMatchHub.mvpEntries()` → `[{ id, date, title, opponent, result, teamId,
  teamName, mvp }]`; `window.VolleyMvpHistory.palmares(match)`, `.playerBlock(match, number)`; report model
  `model.mvp`; selectors `[data-figure-id="match.mvp"]`, `[data-mvp-history]`, `[data-mvp-history-player]`,
  `[data-mvp-history-team]`, `[data-mvp-player-history]`.
- Dialog `#mvpDialog` (`.mvp-dialog`): cards `[data-mvp-player][data-mvp-group]` and `[data-mvp-alt="OTHER" | "TEAM"
  | "NONE"]` (`role="radio"`, `aria-checked`), `[data-mvp-back]`, `[data-mvp-skip]`, `[data-mvp-confirm]`, picker
  `#mvpPickQuery`, `[data-mvp-pick]`, `[data-mvp-pick-cancel]`. Capture `#mvpBtn`; « Synthèse » `[data-summary-mvp]`.

## 8. Accessibility and language

A native modal `<dialog>` (focus kept inside, Escape closes the list then the dialog); the body is a `radiogroup`
named by the title; the choice is announced by the footer (`aria-live="polite"`) and never shown by colour alone (✓
mark). Touch targets at least 44 px (cards 48 px, buttons 48 px, list rows 52 px). Texts: `mvp.*`, `summary.mvp`, `fullReport.mvp*`, `mvpHistory.*`, `library.fieldMvp`, `library.mvpUndecided`, `spectator.celebration.mvp`, `spectator.celebration.sayMvp`, `spectator.mvp.label`
(SYS-I18N), French and English.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-MVP-01` | `tests/coach/test_match_mvp.py::test_full_match_last_set_summary_leads_to_the_mvp_then_the_report`, `::test_back_keeps_the_summary_skip_saves_nothing_no_mvp_is_saved` |
| `UI-COACH-MVP-02` | `tests/coach/test_match_mvp.py::test_score_match_on_a_phone_opens_once_without_ranking`, `::test_player_match_shows_the_followed_player_as_context` |
| `UI-COACH-MVP-03` | `tests/coach/test_match_mvp.py::test_other_player_picker_and_a_later_change_keeps_the_first_date`, `::test_back_keeps_the_summary_skip_saves_nothing_no_mvp_is_saved` |
| `UI-COACH-MVP-10`, `-11` | `tests/unit/mvp-model.test.js` « COMPLET: two attackers, two defenders, one setter, ranked by their main figure », « a libero is never an attacker; the setter group takes setters only », « a player in two groups is the same award, flagged in each card »; `tests/coach/test_match_mvp.py::test_full_match_last_set_summary_leads_to_the_mvp_then_the_report` |
| `UI-COACH-MVP-12` | `tests/unit/mvp-model.test.js` « below the limits a group says not enough data instead of ranking »; `tests/coach/test_match_mvp.py::test_full_match_last_set_summary_leads_to_the_mvp_then_the_report` |
| `UI-COACH-MVP-13` | `tests/unit/mvp-model.test.js` « JOUEUR shows the followed player without ranking; SCORE ranks nobody »; `tests/coach/test_match_mvp.py::test_score_match_on_a_phone_opens_once_without_ranking`, `::test_player_match_shows_the_followed_player_as_context` |
| `UI-COACH-MVP-20`, `-21` | `tests/coach/test_match_mvp.py::test_full_match_last_set_summary_leads_to_the_mvp_then_the_report`, `::test_other_player_picker_and_a_later_change_keeps_the_first_date` |
| `UI-COACH-MVP-22` | `tests/unit/mvp-model.test.js` « decide: player, team or none; a later change keeps the first date; an unknown player saves nothing »; `tests/coach/test_match_mvp.py::test_back_keeps_the_summary_skip_saves_nothing_no_mvp_is_saved` |
| `UI-COACH-MVP-23` | `tests/coach/test_match_mvp.py::test_full_match_last_set_summary_leads_to_the_mvp_then_the_report` (events unchanged) |
| `UI-COACH-MVP-24` | Manual: in the browser console, `VolleyCapture.setMvp = () => { throw new Error() }`, confirm a choice: the message shows and the dialog stays open |
| `UI-COACH-MVP-30`, `-31` | `tests/coach/test_match_mvp.py::test_score_match_on_a_phone_opens_once_without_ranking` (390 px, 44 px targets); Manual: before/after page of 2026-12-22 (iPad and iPhone 13) |

| `UI-COACH-MVP-50` to `-52` | `tests/spectator/test_mvp_announcement.py` (once, again for a new decision, strip on every tab inside 390 px, nothing for « Pas de MVP » or undecided, « Anim. » off keeps the strip); Manual: captures validated on 2026-12-22 (iPhone 13, iPad) |
| `UI-COACH-MVP-60` to `-62` | `tests/coach/test_match_mvp.py::test_m4a_the_mvp_card_image_in_both_formats_and_its_download` (saved view, both sizes, colours, model, file name, back, Escape) and the first M1 test (« Continuer »); Manual: captures validated on 2026-12-22 (iPhone 13, iPad) |
| `UI-COACH-MVP-63` to `-65` | `tests/coach/test_match_mvp.py::test_m4b_the_card_takes_the_club_logo_from_the_server_never_a_photo_and_keeps_it_offline` (asked once with club and team, logo top left, no photo even when one is stored, offline from the device copy, local match asks nothing); Manual: captures validated on 2026-12-22 (feed, story, team) |
| `UI-COACH-MVP-40` to `-44` | `tests/coach/test_match_mvp.py::test_m2_report_cover_match_details_palmares_and_player_sheet`; `tests/unit/mvp-model.test.js` « M2: the saved decision of a stored match, and the figures of the report cover », « M2: the palmarès counts the awards of one team, latest first, ties by the lower number »; Manual: captures validated on 2026-12-22 (report screen and print, iPhone 13 and iPad details, team page and player sheet on iPad) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-22 | Slice M1 built from the external brief v1.0: dialog variant A, suggestions per group with limits, three entry modes, « Autre joueur », « Toute l'équipe », « Pas de MVP », « Passer », decision stored in the match, « MVP » button of the capture. |
| 1.1 | 2026-12-22 | Slice M2: MVP block on the report cover (1B), MVP in the match details (2B), « Palmarès MVP » on the team page and awards on the player sheet (3C) (`-40` to `-43`); the library copy of the finished match follows its MVP (`-44`). |
| 1.2 | 2026-12-22 | Slice M3: the MVP in the Spectator View, overlay once then a permanent strip (variant C, `-50` to `-52`). |
| 1.3 | 2026-12-22 | Slice M4a: the MVP card without photo, feed and story, download and share (`-60` to `-62`). |
| 1.4 | 2026-12-22 | Slice M4b: club logo and player or team photo on the card, from the console, kept on the device (`-63` to `-65`). |
| 1.5 | 2026-12-23 | Passe 1.0 saisie L5 (S26): focus on the title, grey disabled button, « — » instead of NA (`-20`); card preview in « MVP enregistré », « Partager la carte » (`-60`). |
| 1.6 | 2026-12-26 | No photo on the card any more, the logo of the club only (`-63` to `-65`, migration 041). |
| 1.7 | 2026-12-27 | Audit lot E: js/match-mvp.js uses VolleyDom.esc instead of its own copy of the escaping; no visible change. |
