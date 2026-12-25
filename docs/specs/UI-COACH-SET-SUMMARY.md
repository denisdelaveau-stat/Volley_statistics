# UI-COACH-SET-SUMMARY — Coach View: « Synthèse » (end of set and timeouts)

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-SET-SUMMARY` |
| Status | Current |
| Version | 1.10 |
| Applies to | Volley Horizon v1.28.0 |
| Last review | 2026-12-24 |
| Source of truth | `js/coach-set-summary-model.js` (`window.VolleySetSummary`: metrics, rules, thresholds), `js/coach-set-summary.js` (data mapping, rendering), `css/coach-set-summary.css`, `coach.js` (`openSetSummary`, navigation), `js/index-capture-tools.js` (`autoOpenSetSummary`), `js/shared-domain.js` (`VolleyDomain.timeouts`) |
| Related specs | UI-COACH (shell, data source), UI-CAPTURE-15 (end of set), SYS-DATA (timeouts key), SYS-JSON (match file), UI-SETLINEUP, UI-REPORTS, DOM-MATCH (set winner), DOM-ROTATION, DOM-STATS, SYS-DESIGN-09 (themes) |

## 1. Purpose

When a set ends, the coach gets one scrollable page, « Synthèse », that answers four questions in under 30
seconds: how did the set go (score, side-out, break point, direct errors, runs), when did it turn (score gap rally by
rally), who and where (points by cause, targeted receiver, best scorer, rotations, players), and what to change in the
next set (up to three rule-based leads, always worded « Piste », never as a certainty). Every value is derived from
the match events; a value the events cannot support is shown as NA, never invented.

During a timeout, the same page shows the set being played (« En cours »), computed from its first rally; it also
records the timeouts of both teams. A drop-down list brings back every moment already reached: each recorded timeout
(the set as it was at that rally) and each end of set (REQ4: « Temps mort » and « Fin de set » merged).

Visual reference: [card, part 1](../img/set-summary/end_set_card1.jpg),
[part 2](../img/set-summary/end_set_card2.jpg), [part 3](../img/set-summary/end_set_card3.jpg).

## 2. Scope

- In scope: automatic opening at the end of a set, the « Synthèse » tab of the Coach View and its list of moments,
  timeout recording, every section of the card, its rules and thresholds, states, colours and layout.
- Out of scope: the match-level report (UI-REPORTS), export or sharing of the card, a countdown and a run alert suggesting a timeout
  during play, season trends.

## 3. Definitions

- Completed set: a set with a winner under the match rules (`VolleySets.winner`, DOM-MATCH). The set in progress is
  never shown.
- Rally cause: what ended the rally, read from its last action.

| Code | Rally won by us | Code | Rally won by A |
|---|---|---|---|
| `K` | our attack Point (credited to the attacker) | `a` | our attack Error (player at fault) |
| `S` | our serve Point, ace (credited to the server) | `s` | our serve Error |
| `B` | our block Point (credited to the blocker) | `r` | our reception Error (receiver at fault) |
| `E` | an Error of A | `o` | any other Error of ours (defence, set, block, relance) |
| `W` | any other Point of ours | `k` / `c` / `b` | Point of A with action attack / serve / block |
| | | `x` | Point of A recorded without its action |

- Direct errors: rallies lost on `a`, `s`, `r` or `o`. A block point of A (`b`) is not our error.
- Run: consecutive rallies won by the same team. Score gap: points of ours − points of A after each rally.
- Receiver: our first player with a reception action in a rally served by A; quality ✓ (Point), O (Continue) or ✕
  (Error).
- Rotation Pn: the rotation of the setter at the start of the rally, as in the rest of the Coach View (DOM-ROTATION).

## 4. Requirements

### 4.1 Opening and navigation

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-SET-SUMMARY-01` | When the point that ends a set is recorded, the capture opens the card on that set, once: the set is remembered in `volleyLive.setSummaryShown.v1` (session) and forgotten while no set is over, so undoing the last point and scoring it again opens the card again. The card then reads the live match, even when the session holds a replay. | Product decision (D1: automatic) |
| `UI-COACH-SET-SUMMARY-02` | The Coach View shows one « Synthèse » tab (and home card) as soon as there is a moment to show: a set in progress on the live match or a completed set. It opens on the set in progress when there is one, else on the last end of set. A link to the former « timeout » view opens it on the set in progress. | Product; REQ4 |
| `UI-COACH-SET-SUMMARY-03` | A drop-down list « Moment » (48 px high) lists, in chronological order, for each set: its recorded timeouts in the order taken (« Set 2 · TM HOME à 12–16 », « Set 2 · TM AWAY à 15–19 »), then its end (« Set 1 · Fin de set 25–22 ») or, for the set being played on the live match, « Set 2 · En cours 19–21 ». Choosing a moment re-renders every section and resets the scrubber. A timeout moment shows the set up to the rally of that timeout, with the timeouts taken up to it: pill « TEMPS MORT », « Set N · temps mort à a–b · n rallys », no timeout buttons, leads for the restart. | Product; REQ4 |
| `UI-COACH-SET-SUMMARY-04` | « ‹ Retour » (top left) and « Fermer » close the card: back to the capture screen when the capture opened it (the « SET N TERMINÉ » box is still shown), otherwise back to the Coach View tab that opened it. | Product |
| `UI-COACH-SET-SUMMARY-05` | When the capture opened the card on the set that just ended and the match is not over, « Set N+1 ▶ » (2/3 of the width, 70 px high) closes the card and opens the set line-up sheet of the next set (UI-SETLINEUP, as « DÉMARRER LE SET N+1 »). After the last set of the match it reads « MVP du match ▶ » when the capture opened the card: the MVP dialog (UI-COACH-MVP-01), then the match report; otherwise « Rapport de match ▶ » opens the match report dialog (UI-REPORTS). Otherwise only « Fermer » is shown, full width. | UI-CAPTURE-16 |
| `UI-COACH-SET-SUMMARY-06` | The card writes nothing in the match, except the timeouts recorded from the timeout card (`-26`): it is a view of the events. | UI-COACH-04 |

### 4.2 Data

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-SET-SUMMARY-07` | Each rally of the set gives: the winner, the serving team, the rotation (§3), the cause read from its last action (§3 table), the player credited or at fault, and the receiver with its quality when A served. | SYS-JSON, DOM-ROTATION |
| `UI-COACH-SET-SUMMARY-08` | Metrics, on the completed set only: score; side-out = rallies won when A serves ÷ rallies served by A; break point = rallies won when we serve ÷ rallies we serve; direct errors (§3) over the points of A; longest run of each team; points won by cause (K, S, B, E, W) and lost by cause (our errors, k, c, b, x); per rotation won, lost, net, side-out and break point; per player points (K + S + B), errors (a + s + r + o) and receptions with their ✓ / O / ✕ breakdown; momentum on the last 10 rallies. | DOM-STATS |
| `UI-COACH-SET-SUMMARY-09` | Timeouts come from the timeout card (`-26`) or from the match file (`-28`). With timeouts recorded in the match, the banner reads « TM : NOUS n/max · A m/max », the chart marks each one at its rally (« TM nous » gold, « TM A » light blue) and the end-of-set scrubber starts on the first timeout of ours, else of A. With no timeout recorded in the whole match, the banner reads « TM : non saisis » (never « 0/2 »), the chart draws no mark and the scrubber starts on the last rally. | No invented value |
| `UI-COACH-SET-SUMMARY-10` | Thresholds and rules live in one configuration object (`VolleySetSummary.CONFIG`): minimum sample 5; side-out strong ≥ 60 %, watch ≥ 45 %; break point strong ≥ 40 %, watch ≥ 25 %; direct errors strong < 25 %, watch < 40 % of the points of A; longest run of A strong ≤ 2, watch 3, critical ≥ 4; run marks for A from 3 and for us from 4; lead thresholds (`-21`). | Product decision (D5) |

### 4.3 Timeout card

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-SET-SUMMARY-25` | The moment « En cours » (live match only) shows the same page (`-07` to `-24`: same values, rules, thresholds and colours) computed on the current set from its first rally: pill « SET EN COURS » with a yellow dot, « Set N en cours · n rallys depuis le début du set », « SET EN COURS » while the set is played, the timeout buttons under the list, leads titled « Pistes pour la reprise · pistes, pas certitudes », « Fermer » only, scrubber on the last rally. | Product decision: one page |
| `UI-COACH-SET-SUMMARY-26` | Under the title, « TM nous n/max » and « TM A n/max » record a timeout of the current set (set, team, rally count, score, time) for the live match; each is disabled once its team reached the maximum (`match.format.timeoutsPerSet`, 2 by default), when the set is over and on a replay. « Annuler le dernier TM » removes the last timeout of the current set. The card updates at once. | FIVB 15.4 |
| `UI-COACH-SET-SUMMARY-27` | Timeouts are stored in `volleyCapture.timeouts.v1` with the id of their match (SYS-DATA); the timeouts of another match are ignored. | SYS-ARCH-07 |
| `UI-COACH-SET-SUMMARY-28` | The match file (« Enregistrer le match » JSON, archive of the Match Library) carries the timeouts (`timeouts`, SYS-JSON); the Coach View reads them back from a Capture v1 document. | SYS-JSON |

### 4.4 Card content

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-SET-SUMMARY-11` | Sections, top to bottom, in one column at most 1080 px wide: the tab bar of the Coach View (no other top bar: no « ‹ Retour », no status pill; « Fermer » at the bottom closes the card); on one line, title « Synthèse. » with « Bilan du set · n rallys · prépare le set N+1 » (« dernier set du match » after the last set) under it, and the « Moment » list on the right; score banner; four KPI cards; score-gap card; points by cause; « 3 constats du set »; rotations; players; leads; actions. The shortcuts of UI-COACH-21 are under the title. | Reference mockup |
| `UI-COACH-SET-SUMMARY-12` | The score banner shows « HOME » and our score in the accent colour, « – », « AWAY » and its score, « SET n · SETS a–b » (sets after this set), the timeouts (`-09`) and « SET GAGNÉ » (green) or « SET PERDU » (red). | UI-COACH-17 |
| `UI-COACH-SET-SUMMARY-13` | KPI cards Side-out (« n/d quand AWAY sert »), Break point (« n/d quand HOME sert »), Fautes directes (« n / points of A », « p % des points perdus ») and Série max (« +n / –m », « HOME / AWAY »), each with a status dot (green strong, yellow watch, red critical, grey neutral, `-10`). Under the minimum sample the value is « NA » in grey and the sub-line keeps the raw fraction. | DOM-STATS-07 |
| `UI-COACH-SET-SUMMARY-14` | « Écart de score » (chip « RALLY PAR RALLY ») draws the gap rally by rally in an SVG (`viewBox 0 0 640 214`) with the shared component `VolleyScoreGap` (`js/shared-score-gap.js`, mode « summary »), which the tab « Impact » of the player sheet also calls (UI-PLAYER-CARD-149): range ±M with M = max(6, largest lead, largest deficit) rounded up to an even number, grid at ±M, ±M/2 and 0, a label every 10th rally with the score at that rally; area above 0 green and below 0 red (gradients), white curve; runs of A of 3 or more and of ours of 4 or more get a 5 % white band, a cap in the team colour and a label (« A 3–0 » red, « 4–0 » green) that never tint the areas; a cursor line and dot at the scrubber position. | Reference mockup |
| `UI-COACH-SET-SUMMARY-15` | A « Rally » range input (0 to n) moves the cursor; the detail line reads « Rally i · us–them · service nous / service A · Pk · Point pour nous / Point pour A · cause [#player] » (« (récep. #p) » for an ace of A or a reception error), « Début du set · 0–0 » at 0. A legend explains green, red and the run marks. | Product |
| `UI-COACH-SET-SUMMARY-16` | « Dynamique · 10 derniers points » shows up to 10 circles, oldest on the left: green « H » for a point of HOME, red « A » for a point of AWAY, and the counts « HOME n · AWAY m ». | UI-COACH-14, -17 |
| `UI-COACH-SET-SUMMARY-17` | « HOME marque » (Attaques ✓, Aces, Blocs, Fautes AWAY; « Autres » when W > 0) has green bars only; « AWAY marque » (Fautes HOME, label light red, Attaques ✓ AWAY, Aces AWAY, Blocs AWAY; « Non détaillés » when x > 0) has red bars only. Each chip shows the points of the team; bar width = value ÷ largest value of its card. | Colour rule |
| `UI-COACH-SET-SUMMARY-18` | « 3 constats du set »: « Où on perd des points » (errors / points of A, « fautes sur points perdus (p %) », « Attaque a · Service s · Réception r », « · Autres o » when o > 0), red; « Qui est ciblé » (receiver with the most receptions, ties to the lowest jersey: « #n · share % », « n des d réceptions saisies » (d = recorded receptions, share = n / d), chips ✓ / O / ✕), yellow, NA under 5 recorded receptions; « Ce qui marche » (player with the most points, ties to the lowest jersey: « #n · p pts », « x % de nos points hors fautes de A », « A nous a donné E points par ses fautes »), accent colour. | Product |
| `UI-COACH-SET-SUMMARY-19` | « Comparaison des rotations » shows P1 to P6 with the diverging bars of « Rotations » (UI-COACH-ROTATIONS-05, -07): from a dotted 0, to the right when the differential is positive, to the left when negative, with the signed differential, the rallies won on played and « SO … · BP … » (a percentage from 5 rallies, the raw fraction below). Cards « Meilleure rotation » and « À surveiller » give them with « won–lost rallys », or « NA » when none qualifies. | UI-COACH-ROTATIONS; product owner, 2026-12-10 |
| `UI-COACH-SET-SUMMARY-20` | « Joueurs » lists every player with at least one event in the set (points desc, then jersey asc) with a « n affichés » chip: a 34 px jersey bubble in the role colour of the shared palette (SYS-DESIGN-02) with a 3 px white border, the role (S, OH, MB, OPP, L), points in the accent colour, errors (red from 3), receptions « n · ✓a Ob ✕c » or « NA ». A row (44 px at least) opens the player sheet by click, Enter or Space (UI-PLAYER-CARD-73). | SYS-DESIGN-02; UI-PLAYER-CARD |
| `UI-COACH-SET-SUMMARY-21` | « À retenir pour le set N+1 · pistes, pas certitudes » (« À retenir de ce set » after the last set of the match) numbers the first three leads that fire, in this order: (1) direct errors ≥ 40 % of the points of A, type = largest of attack, serve, reception (ties: attack, then serve); (2) weakest rotation with net ≤ −2; (3) targeted receiver share ≥ 40 % of the recorded receptions (« #n prend p % des réceptions »); (4) run of A ≥ 4; (5) best scorer ≥ 40 % of our points without the errors of A; (6) always, the best scorer and their points. Each text states the fact, then « Piste : » and a lead. | Product decision |
| `UI-COACH-SET-SUMMARY-22` | On every render the page checks that the causes, the rotations and the serving teams add up to the score and that the score agrees with the recorded score. Nothing is shown when they do; otherwise a « Données incohérentes » warning at the foot, the values staying visible. | Data integrity; UI-COACH-20 |
| `UI-COACH-SET-SUMMARY-23` | Points of ours are green and points of A are red everywhere on the card (chart areas, run marks, momentum, cause bars); A is always the black « A » badge. The card follows the Nuit, Carbone and Clair themes through the Coach View colours. | SYS-DESIGN-08, -09 |
| `UI-COACH-SET-SUMMARY-24` | Up to 780 px the banner puts the set and timeout lines under the score, the KPIs go 2 × 2 and the findings stack. Up to 520 px « Retour » becomes an icon « ‹ » (44 px), cause cards, award cards and actions stack, the momentum counts move under the circles, the SO / BP text of a rotation wraps under its bar and the Fautes and Réceptions columns are hidden (D3). No horizontal page scroll from 320 px; chips and circles scroll inside their own row. | SYS-DESIGN-05 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No moment (replay without a completed set, no match) | The « Synthèse » tab is hidden; if the view is reached anyway it shows « Aucun set terminé ». |
| No match loaded | The tab is hidden; the Coach View shows its empty state (UI-COACH-15). |
| Receiver not recorded on a rally served by A | The rally counts for the score and side-out, not for the receptions; « Qui est ciblé » counts recorded receptions only. |
| Fewer than 5 recorded receptions | « Qui est ciblé » shows NA; lead (3) does not fire. |
| Sample under 5 for a KPI | NA in grey, raw fraction in the sub-line. |
| Point of A recorded without its action | Counted in « Non détaillés » (x). |
| Set of fewer than 10 rallies | The momentum row shows every rally. |
| No weakest or best rotation | The card shows « NA ». |
| Inconsistent events | « Données incohérentes » at the foot; values stay visible. |
| Card opened from a replay or the library | Read only: « Fermer » only, or « Rapport de match ▶ » after the last set. |
| Timeout card between two sets | The card shows the set just ended; the timeout buttons are disabled. |
| Timeout card before the first rally | The card shows 0–0 and NA; the timeouts can be recorded. |

## 6. Data

Reads the Coach View data (UI-COACH-05; the live match when opened by the capture) and its rally model
(`buildRallies`, DOM-ROTATION). Writes the session key `volleyLive.setSummaryShown.v1` (`<match id>:<set>` of the last
card opened by the capture) and, from the timeout card, `volleyCapture.timeouts.v1`
(`{ matchId, timeouts: [{ set, team: "US" | "OPP", afterRally, scoreA, scoreB, at }] }`, SYS-DATA). Computation is local and synchronous.

## 7. Interface

- Capture: `autoOpenSetSummary` in `renderSets` (`js/index-capture-tools.js`) calls
  `window.VolleyCoach.openSetSummary(set, 'capture')`.
- Coach View: tab `[data-coach-tab="set-summary"]` (`.set-summary-tab`); view `C.view = 'set-summary'`, screen class
  `.coach-summary-mode` (hides the Coach View header and tabs); state `C.summarySet`, `C.summaryCursor`,
  `C.summaryOrigin`, `C.forceLive`. Timeout card: tab `[data-coach-tab="timeout"]` (`.timeout-tab`), view
  `C.view = 'timeout'`, buttons `[data-timeout-record="US"]`, `[data-timeout-record="OPP"]`, `[data-timeout-undo]`
  (`.ss-timeouts`).
- Storage: `VolleyDomain.timeouts.read(matchId)`, `.add(matchId, entry)`, `.removeLast(matchId, set)`.
- Card: `.ss-view`; set chips `[data-summary-set]`; close `[data-summary-close]`; next set `[data-summary-next]`;
  report `[data-summary-report]` (`VolleyMatchHub.openReports`); scrubber `[data-summary-scrub]`; detail
  `[data-ss-detail]`; sections `.ss-banner`, `.ss-kpis`, `.ss-gap`, `.ss-causes`, `.ss-findings`, `.ss-rotations`,
  `.ss-awards`, `.ss-players`, `.ss-leads`, `.ss-actions`, `.ss-footer`.
- Model: `VolleySetSummary.build({ setNo, rallies, players, timeouts, timeoutsPerSet, setsScore, config })` returns
  every value of the card, the leads, the integrity checks and the default cursor; `gapRange`, `ratioText`,
  `kpiStatus`, `CONFIG`.

## 8. Accessibility and language

Colour is never the only signal: circles carry N / A, run marks carry text, qualities carry ✓ / O / ✕, nets carry a
sign. Touch targets are at least 44 px (actions 70 px). Every control has a 3 px white focus ring at a 3 px offset.
The detail line is `aria-live="polite"`; the chart has `role="img"` and the label « Écart de score rally par rally »;
the scrubber has an `aria-label`; set chips carry `aria-pressed`; the title takes the focus after opening. Nothing
moves; reduced motion is honoured. Texts: `summary.*` keys, plus `coach.momentum10`, `coach.rotationCompare`,
`coach.bestRotation`, `coach.watch`, `coach.players`, `coach.opponent`, `capture.colPlayer`, `common.close`.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-SET-SUMMARY-01`, `-04` to `-06` | `tests/coach/test_set_summary.py::test_card_opens_once_at_the_end_of_a_set_on_the_live_match`; `-05` « Rapport de match ▶ »: manual, finish the last set of a match in the capture and check that the report dialog opens over the card |
| `UI-COACH-SET-SUMMARY-02`, `-03` | `tests/coach/test_set_summary.py::test_card_content_colours_scrubber_set_switch_and_integrity`, `::test_set_summary_tab_is_hidden_without_a_completed_set` |
| `UI-COACH-SET-SUMMARY-07`, `-09`, `-11`, `-12` | `tests/coach/test_set_summary.py::test_timeout_card_is_the_set_card_on_the_current_set_and_records_timeouts`; `tests/coach/test_set_summary.py::test_card_content_colours_scrubber_set_switch_and_integrity` |
| `UI-COACH-SET-SUMMARY-08`, `-17` to `-20` | `tests/unit/set-summary.test.js` « score, side-out, break point and direct errors match the fixtures », « points by cause, rotations, targeted receiver and best scorer match the fixtures », « players table, suggestions and integrity match the fixtures » |
| `UI-COACH-SET-SUMMARY-10`, `-13`, `-14` | `tests/unit/set-summary.test.js` « KPI status boundaries, sample rule, chart range and default cursor »; `-14` rendering: manual, open a set with a run of 3 for A and check the band, cap and label above the red area |
| `UI-COACH-SET-SUMMARY-15`, `-16` | `tests/coach/test_set_summary.py::test_card_content_colours_scrubber_set_switch_and_integrity` |
| `UI-COACH-SET-SUMMARY-21`, `-22` | `tests/unit/set-summary.test.js` « players table, suggestions and integrity match the fixtures »; `tests/coach/test_set_summary.py::test_card_content_colours_scrubber_set_switch_and_integrity` |
| `UI-COACH-SET-SUMMARY-23` | `tests/coach/test_set_summary.py::test_card_content_colours_scrubber_set_switch_and_integrity`; themes: manual, open the card in Carbone and Clair |
| `UI-COACH-SET-SUMMARY-24` | `tests/coach/test_set_summary.py::test_card_has_no_horizontal_scroll_from_320_px_to_ipad` |
| `UI-COACH-SET-SUMMARY-25` to `-28` | `tests/coach/test_set_summary.py::test_timeout_card_is_the_set_card_on_the_current_set_and_records_timeouts`, `::test_one_synthese_tab_and_the_former_timeout_link_opens_it`; `-28` reading a file back: manual, save the match JSON after a timeout, load it with « Charger JSON » and check « TM : … » on the end-of-set card |

The fixtures of `tests/unit/set-summary.test.js` are the two demonstration sets of the original working spec
(21–25 and 25–21, 46 rallies each, invented players): every expected value of that spec is reproduced.

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-29 | First version; replaces the working spec `docs/archive/superseded-specs/VolleyLive_End_of_Set_Summary_Spec.md` (archived in `docs/archive/superseded-specs/`). Decisions: D1 automatic opening; D2 rotations kept on the card; D3 columns hidden on phones; D4 a block of A is not our error; D5 thresholds in `CONFIG`. Differences from the working spec: errors other than attack, serve and reception count as « Autres » direct errors and points of A without action as « Non détaillés »; timeouts are shown as not recorded; role bubbles use the shared role palette. |
| 1.1 | 2026-11-29 | Adds the timeout card (`-25` to `-28`): the same card on the set being played, with timeout recording; replaces the working spec `docs/archive/superseded-specs/Timeout_Card.md` (archived in `docs/archive/superseded-specs/`). `-09`: timeouts are recorded now. Not taken from the working spec: countdown, run alert and suggestion banner, one lead per block, window of the last N rallies, gamepad command. |
| 1.2 | 2026-12-01 | « Temps mort » and « Fin de set » merged into one page « Synthèse » with a drop-down list of moments: past timeouts (the set up to that rally), ends of set, the set in progress (`-02`, `-03`, `-11`, `-25`). Change request REQ4 (`docs/archive/change-requests/VolleyLive_Change_Requests_REQ3-REQ6.md`). |
| 1.3 | 2026-12-05 | « Joueurs »: a row opens the player sheet (`-20`, UI-PLAYER-CARD-73). The gap chart is drawn by `VolleyScoreGap` (`-14`, UI-PLAYER-CARD-149); its range rule moved there (`VolleyScoreGap.range`). |
| 1.4 | 2026-12-06 | Heading layout of the other Coach View pages: no brand in the top bar, the title and the « Moment » list on one line (`-11`). |
| 1.5 | 2026-12-07 | The tab bar of the Coach View is shown above the page, like the other pages (`-11`). |
| 1.6 | 2026-12-07 | No « ‹ Retour » and no status pill: the tab bar and « Fermer » are enough (`-11`). |
| 1.7 | 2026-12-10 | HOME / AWAY (`-03`, `-12`, `-13`, `-16`, `-17`); rotation bars of « Rotations » (`-19`); title of the leads after the last set (`-21`); no check line when the data adds up (`-22`); « NA »; shortcuts to the sections (`-11`). |
| 1.8 | 2026-12-11 | « Qui est ciblé »: the share is of the recorded receptions and the line says so (`-18`, `-21`). |
| 1.9 | 2026-12-22 | Last set opened by the capture: « MVP du match ▶ » before the match report (`-05`, UI-COACH-MVP-01). |
| 1.10 | 2026-12-24 | Intense theme removed (`-23`). |
