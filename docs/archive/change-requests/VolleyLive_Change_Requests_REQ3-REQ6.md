# VolleyLive – Change Requests

**Document owner:** Denis Delaveau
**Created:** 2026-12-01
**Last updated:** 2026-12-01

This file tracks interface change requests for VolleyLive. New requests are appended with the next REQ number.
REQ1 and REQ2 are archived in `docs/archive/change-requests/VolleyLive_Change_Requests.md`.

---

## Summary

| ID | Title | Area | Type | Priority | Status | Date |
|---|---|---|---|---|---|---|
| REQ3 | Coach home thumbnails: page snapshots, 4 per row | Coach View – Accueil | Redesign | High | Done | 2026-12-01 |
| REQ4 | « Synthèse »: « Temps mort » and « Fin de set » merged | Coach View | Merge / simplification | High | Done | 2026-12-01 |
| REQ5 | New view « Rallye Matrix »: players × rallies | Coach View | New view | High | Validated | 2026-12-01 |
| REQ6 | PLAYER FOCUS: NAIA thresholds by position, curves, trends, « continue » | Coach View – Live court | Rules / fix | High | Done | 2026-12-01 |

**Status values:** Open · In progress · Done · Validated · Rejected

---

## REQ3 – Coach home thumbnails: page snapshots, 4 per row

| Field | Value |
|---|---|
| Area | Coach View – Accueil (UI-COACH-HOME) |
| Type | Redesign |
| Priority | High |
| Status | Done |
| Requested by | Denis Delaveau |

### Description
The home thumbnails do not represent their pages and are too basic for the app. A first version redrew each page in
small with live values; the user then decided (2026-12-01) that the thumbnail only has to show what the page looks
like — its data does not matter — and wanted smaller thumbnails, 4 per row on the iPad in landscape.

### Expected behaviour
- Each thumbnail is a snapshot of the top of its page in the current theme (`images/coach-home/<theme>/<page>.jpg`, one set per theme), taken on the test match by
  `tools/coach_home_snapshots.py`, regenerated when a page changes its look.
- 4 cards per row in iPad landscape: the 8 cards are visible without scroll; 2 per row in portrait.
- The attention state (border, marker, status line) stays live.
- « LIVE COURT » is written « Live court » (card, tab, rotate message), like the other page names.

Also fixed: the « Part & efficacité » card opened on the player last chosen in « Joueurs » instead of the first OPP;
« 1 alerte(s) active(s) » becomes « 1 alerte active » / « n alertes actives ».

### Acceptance
- Each thumbnail is the snapshot of its page and is available offline.
- Tests: `tests/coach/test_coach_home.py::test_thumbnails_are_snapshots_of_their_page_in_the_current_theme`,
  `::test_attack_card_opens_on_the_first_opp`, 4 columns in `::test_home_opens_first_with_one_card_per_page_and_attention_states`.

### Findings for the next pages of the review
- « Équipe »: the court shows the theoretical line-up of the rotation (#11, #4) while LIVE COURT shows the players
  really on court (#6 for #11, libero #8). To decide during the « Équipe » review.
- « Temps mort » and « Fin de set » have the same layout (duplicate candidate).
- LIVE COURT uses its own header (« VolleyLive Insight », HOME / AWAY) unlike the other pages.

---

## REQ4 – « Synthèse »: « Temps mort » and « Fin de set » merged

| Field | Value |
|---|---|
| Area | Coach View – Temps mort, Fin de set (UI-COACH-SET-SUMMARY) |
| Type | Merge / simplification |
| Priority | High |
| Status | Done |
| Requested by | Denis Delaveau |

### Description
« Temps mort » and « Fin de set » show the same page (duplicate found during the Accueil review). They become one
page, « Synthèse », with one tab and one home card. A drop-down list goes back to the timeouts and ends of set
already reached (decided 2026-12-01).

### Expected behaviour
- « Moment » drop-down list, chronological: for each set its recorded timeouts (« Set 2 · TM nous à 12–16 »), then
  its end (« Set 1 · Fin de set 25–22 ») or, on the live match, « Set 2 · En cours 19–21 ».
- A timeout moment shows the set as it was at that rally (rallies, score, indicators, chart, timeouts taken up to it).
- « En cours » keeps the timeout buttons (TM nous, TM A, Annuler le dernier TM).
- Opens on « En cours » when a set is being played, else on the last end of set; the end of a set in the capture
  still opens it on that set; former « timeout » links open it on the set in progress.

### Acceptance
- `tests/coach/test_set_summary.py` (list of moments, past timeout read-only, single tab, former link),
  `tests/coach/test_coach_home.py` (one « Synthèse » card), `tests/capture/test_capture_regressions.py`.

---

## REQ5 – New view « Rallye Matrix »: players × rallies

| Field | Value |
|---|---|
| Area | Coach View (UI-COACH-MATRIX) |
| Type | New view |
| Priority | High |
| Status | Validated |
| Requested by | Denis Delaveau |

### Description
A view where all the players and all the rallies are seen together.

### Expected behaviour
- One player per row: number and position (role bubble in the role colour, with the position).
- One cell per rally: blue the player touched the ball; red the player made a fault; green the player scored; grey
  the player is not on court; yellow the player is on court but did not touch the ball.
- As on the spectator GRAPH view: « Ancien → récent » / « Récent → ancien » and « Rallyes visibles » 5, 10, tout le set.
- Players sorted by the number of balls touched on the visible rallies, most at the top, down to the fewest.

### Decisions taken in the implementation (to validate)
- A cell with several actions shows the strongest: point, then fault, then touch.
- The current set by default, with « SET n » buttons to see another set; a « Touches » column at the end of each row.
- After the first test on the iPad (2026-12-01): plain colour squares without symbol, pastel colours, no player
  name; finally « on court, no touch » light grey and « not on court » without colour (outline only), colours one
  shade above pastel; touches count next to the player; the rotation (P1–P6) above each rally; a vivid band of
  the cell colour at the top (front row) or bottom (back row) of the cell; the order 1, 2, 3 of the first three
  touches of the team when it touched the ball more than once in the rally.
- Filters: one position (Tous, S, OH, MB, OPP, L) and / or one player.
- Status highlight: the states of the legend are toggles; only the chosen states keep their colour.
- No rally number above the columns (rotation and score only).
- A tap on a cell opens a pop-up: player, rally, what the player did, and his points scored, faults and balls
  touched on the visible rallies.
- Final colours: the cells take the vivid colour (green, red, blue, grey) and the row band is a darker shade of it.
- The legend fits one line in iPad landscape (short labels).
- Row band white on Nuit and Carbone, black on Clair and Intense; « Tout le set » by default.
- « Ballon touché » → « Touché », « Sur le terrain, pas touché » → « Pas touché »; grey two shades lighter.
- Touch order: if the same player has two touches in a row, no order is shown for that rally (impossible sequence).
- Row band: finally a darker shade of the cell colour, in every theme (no white / black band).
- Colour review (2026-12-01, proposal accepted): « Pas touché » discreet dark grey on the dark themes, brighter
  events; deeper events and very light grey on the light themes (point green reached only 2.3:1); « Hors terrain »
  drawn with a border so it shows on Intense.

### Acceptance
- `tests/coach/test_matrix.py`; card and tab: `tests/coach/test_coach_home.py`.
- Validated on the iPad on 2026-12-01 and frozen: `tests/coach/test_matrix_baseline.py` against
  `tests/visual_baselines/rallye_matrix_v1.json`; reference images `docs/img/coach/rallye_matrix_<theme>.png`.

---

## REQ6 – PLAYER FOCUS: NAIA thresholds by position, curves, trends, « continue »

| Field | Value |
|---|---|
| Area | Coach View – Live court › joueur (UI-COACH-LIVE, DOM-THRESHOLDS) |
| Type | Rules / fix |
| Priority | High |
| Status | Done |
| Requested by | Denis Delaveau |

### Description (iPad review, 2026-12-01)
- Colour the attack, block, reception and defence values with the coach's NAIA men's rules, by position (documents
  « NAIA Men — Attack, Block, Defence and Reception », « Reception thresholds », « Block thresholds »): preset
  « NAIA MEN — DEFAULT », spec DOM-THRESHOLDS.
- Block at 0 % had a green curve, reception at 91 % a yellow curve: the curve takes the colour of the value.
- Reception and defence showed a red down arrow: each panel shows the trend of its own skill.
- « 5 derniers »: « neutre » (continue) blue and point green for every skill, in every theme.
- Nuit: the area under the curve showed black on the iPad.
- Player card: the alert zone of an orange value is orange, « Difficulté » is red, « Bon » is green only with
  enough sample; the attack status follows the NAIA limits of the position.

### Decisions taken in the implementation (to validate)
- Capture results map to grades: ✓ = 3, O = 2 (« réception moyenne »), ✕ = 0; a recorded 0–3 grade wins.
- Blocks per set over the whole match; every block point counts 1 (no solo / assist in the capture).
- The other values of the panel (attack, reception, defence) stay on the current set.
- Confirmed by the coach (2026-12-01): a « continue » dig is a dig of poor quality, a point a good defence;
  « neutre » is blue and the point green for every skill (defence harmonised); the legend keeps « ● Neutre » (blue);
  ✓ = 3, O = 2, ✕ = 0 for the reception grade.

### Acceptance
- `tests/coach/test_live_court.py::test_naia_men_thresholds_by_position` (worked examples of the documents),
  `::test_player_focus_panels_show_value_colour_counts_curve_and_trend`, `::test_player_focus_continue_colour_by_skill`;
  black area: manual on the iPad.

---

## Change log

| Date | Change |
|---|---|
| 2026-12-01 | File created with REQ3 (Accueil review, page 1) |
| 2026-12-01 | REQ3 done (branch `coach-review`); spec UI-COACH-HOME 1.8 |
| 2026-12-01 | REQ3 revised: snapshots instead of live mini-pages, 4 cards per row in landscape |
| 2026-12-01 | REQ3: one set of snapshots per theme (Nuit, Carbone, Clair, Intense) |
| 2026-12-01 | REQ3: « LIVE COURT » renamed « Live court » |
| 2026-12-01 | REQ4 added and done: « Synthèse » with a drop-down list of moments |
| 2026-12-01 | REQ5 added and done: « Rallye Matrix » |
| 2026-12-01 | REQ5 validated on the iPad; rendering frozen in a baseline |
| 2026-12-01 | REQ6 added and done: PLAYER FOCUS NAIA thresholds by position (DOM-THRESHOLDS) |
