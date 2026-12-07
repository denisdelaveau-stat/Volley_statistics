# UI-COACH-ANALYSIS — Coach View: « Analyse · Joueurs × Actions » (players × actions)

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-ANALYSIS` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft — partly built (2026-12-08: bars, radar and trend from « Équipe »; the saved views wait for a decision on REQ1 and REQ2, see section 5) |
| Version | 1.0 (validated baseline REF1 and extension v2, see §3 and `UI-COACH-ANALYSIS-97`) |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-12-04 |
| Source of truth | None yet. Reference prototypes (not part of the application): `volleylive_analyse_joueurs_actions_REF1.html` (frozen, validated baseline, SHA-256 `7a409eac…081b10`) and `volleylive_analyse_joueurs_actions_v2.html` (REF1 + `AFFICHAGE` dropdown, candidate for REF2). |
| Related specs | [UI-COACH](../docs/specs/UI-COACH.md) (shell, tabs, data source), [UI-COACH-HOME](../docs/specs/UI-COACH-HOME.md) (card, order, grid), [UI-COACH-LIVE](../docs/specs/UI-COACH-LIVE.md) (overlap), [UI-COACH-MATRIX](../docs/specs/UI-COACH-MATRIX.md) (neighbour page, baseline pattern), [UI-COACH-OPP](../docs/specs/UI-COACH-OPP.md) (rolling windows), [DOM-STATS](../docs/specs/DOM-STATS.md), [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md), [SYS-DESIGN](../docs/specs/SYS-DESIGN.md), [SYS-I18N](../docs/specs/SYS-I18N.md), [SYS-DATA](../docs/specs/SYS-DATA.md), [SYS-JSON](../docs/specs/SYS-JSON.md); drafts in `TO_DO/`: [UI-COACH-ROSTER](../docs/specs/UI-COACH-ROSTER.md) (momentum, player card), [UI-COACH-COMPARE](UI-COACH-COMPARE.md) (indicators, reference hierarchy), [UI-COACH-DUEL](UI-COACH-DUEL.md) (destination of the Duel button), [UI-COACH-GRID](UI-COACH-GRID.md) (square-module grid and reusable cards, §4.2) |

> **Implementation status (2026-12-08, builds 296 to 308): partly built, no longer on hold.** The page opens from
> « Équipe » with « Analyser » (two to four selected players, `UI-COACH-ROSTER-15`) and shows the three displays — bars,
> radar and trend — with the action pills (including « all »), the best level per action, no verdict and no ranking, and a
> shortcut to the Duel when the players share a position (`js/coach-analysis-model.js`, `js/coach-analysis.js`,
> `css/coach-analysis.css`; tests `tests/coach/test_analysis_page.py`, `tests/unit/analysis-model.test.js`). As built: the
> bars are normalised on the reference of the green limit (60), the floor (orange limit minus the band) and the ceiling
> (green limit plus twice the band); « Équipe » stays the highlighted tab. Open: the team value in the headers, the saved
> views and the options pane (`AFFICHAGE` and the rest of the prototype REF1 v2), and the decision on REQ1 and REQ2 for any
> user configuration.

## 1. Purpose

The coach picks 1 to 4 players and one or more actions (fundamentals); the screen updates live with one row per player
and one column per action, shown as bars, a radar or trend curves. It lets a coach build in a few taps, on one screen,
the comparison that answers a specific question ("how do my opposites compare on attack and block this set?", "how is
my setter doing on all his fundamentals?") instead of navigating to a fixed page per case. The best level of each
action is framed; views (players + actions + period + display) can be saved and reloaded.

Design principles (kept as the reference for every requirement of §4):

1. Who × what: players are chosen once, actions are chosen once; the result is always their product.
2. Live, no "Generate" button: every selection change updates the result immediately.
3. One line per player: whatever the actions selected (1 to 6) and the display type, the results of a player are on one
   row (bars and trend), the action cells attached to the player's name on the left.
4. Compact controls: actions fit on one line; period, display type and saved views are dropdowns.
5. Level is read against the staff reference (white tick, dashed ring, dashed line), always at 60 % of the normalised
   scale.
6. Direction is read from the trend: always an arrow and a word, coloured green / blue / red; these colours are
   reserved for trend and momentum.
7. Honest data: missing data is never shown as zero; low samples are always visibly marked.
8. The best level is framed, not scored: no overall score, no ranking across actions.
9. Same building blocks everywhere: momentum band, normalisation, confidence states and trend rule are those of the
   other Coach View specifications.

Product rule: choose who, choose what, read the result on one line per player. Bars show the level against the staff
reference, the radar shows the profile of each player, the curve shows the direction, and the frame tells which player
leads each action, without ever hiding the sample size behind it.

Reference renderings of the prototype (illustrative data, French texts): [Bars](UI-COACH-ANALYSIS_bars.png),
[Radar](UI-COACH-ANALYSIS_radar.png), [Trend](UI-COACH-ANALYSIS_trend.png).

## 2. Scope

- In scope: the page « Analyse · Joueurs × Actions » of the Coach View: screen anatomy and responsive behaviour,
  design tokens, view-model, indicator display rules (normalisation, confidence, trend, momentum, best level,
  period), the ÉQUIPE pane (player selection and picker), the actions bar, the OPTIONS pane (period, display, saved
  views), the result area and its three displays (Bars, Radar, Trend), single- and multi-player behaviour, the entry
  point to the Duel, live behaviour, accessibility, interface texts, baseline and versioning, placement on the module
  grid, and the impact on the official specifications (§5).
- Out of scope (v1): an overall player score, a ranking across actions, an automatic recommendation, editing of roster
  data (names, numbers, positions), historical data (previous match, season) in live values, drag-and-drop layout
  editing; the Duel de poste itself (UI-COACH-DUEL: this page only offers the entry point); the definition of the
  indicators, their windows, their thresholds and the reference hierarchy (DOM-STATS, DOM-THRESHOLDS, UI-COACH-COMPARE);
  the player card and the momentum rule (UI-COACH-ROSTER); the module grid and the reusable cards (UI-COACH-GRID).

## 3. Definitions

Terms shared by the whole application (rally, side-out, zones…) are in the [glossary](../docs/specs/README.md).

- Action: one of the six fundamentals selectable on this page, with an internal ID: `a` ATTAQUE (capture `attack`),
  `b` BLOC (`block`), `d` DÉFENSE (`defense`), `s` SERVICE (`service`), `p` PASSE (`set`), `r` RÉCEPTION
  (`reception`) (SYS-DATA 6.3). Free balls are not an action of this page.
- Slot: one of the four player colours (cyan, lavender, amber, off-white) given to a selected player.
- Chip: the square card of a selected player in ÉQUIPE.
- Pill: the toggle of one action in the actions bar.
- `Hors poste`: state of a pill when none of the selected players takes part in that action.
- Normalised value `nv`: an indicator value mapped on a fixed scale from 0 to 100 on which the staff reference is
  always 60 (§6.3).
- Staff reference: the benchmark of the indicator for the position of the player (DOM-THRESHOLDS, UI-COACH-COMPARE).
- Sample size `n`: the number of actions behind a value (for the block, the sample unit of DOM-THRESHOLDS-10).
- Confidence: `INSUFFICIENT`, `LOW_SAMPLE` or `NORMAL`, from the sample size (§6.4).
- Best level: the highest level of an action among the selected players, marked by a frame (`-30`).
- Comparable action: a selected action with data for at least one selected player.
- Hero: the summary card shown instead of the comparison title when one player is selected.
- View: a saved configuration (players, actions, period, display, mixed flag).
- REF1: the validated baseline of the prototype (Bars display only, no `AFFICHAGE` dropdown); v2 adds `AFFICHAGE`
  and becomes REF2 once validated.
- Momentum: the player-level direction band of UI-COACH-ROSTER. It is not the team momentum of DOM-STATS-18.

## 4. Requirements

### 4.1 Page, shell and relation to the existing pages

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-01` | The Coach View has a page titled « Analyse · Joueurs × Actions », reached from a card of the home screen and from a tab of the fixed tab bar. This is a new page: it is not part of the as-built Coach View and needs a decision against REQ2 (§5, Impact on official specs). | Product decision (proposed); REQ2; UI-COACH-02, UI-COACH-HOME-03 |
| `UI-COACH-ANALYSIS-02` | The page reads the Coach View data (UI-COACH-05) and the roster of our team only; it writes nothing in the active match; the only data it writes is its saved views (`-58`). | UI-COACH-04, SYS-ARCH-07 |
| `UI-COACH-ANALYSIS-03` | Without a match the page shows the Coach View empty variant (UI-COACH-15); no demonstration data is ever loaded and no player or view can be chosen. | UI-COACH-15 |
| `UI-COACH-ANALYSIS-04` | The page header is the Coach View header (source of the data, score, set: UI-COACH-03, UI-COACH-HOME-02); the page adds no wordmark and no demonstration label of its own. The label `DONNÉES DE DÉMONSTRATION` of the prototype is not part of the application. | UI-COACH-03, UI-COACH-15 |
| `UI-COACH-ANALYSIS-05` | The page extends « Joueurs » (UI-COACH-PLAYERS) and PLAYER FOCUS (UI-COACH-LIVE) without replacing them: it compares 1 to 4 chosen players on chosen actions and never ranks the players; « Joueurs » keeps its ranking by delta and PLAYER FOCUS its panels, thresholds colours and last actions. « Rallye Matrix » (UI-COACH-MATRIX), which shows players against rallies, is unchanged. | Product decision (proposed) |

### 4.2 Screen anatomy and responsive behaviour

Regions, desktop and tablet landscape:

```text
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ A  HEADER  Coach View header (UI-COACH-03)                                           │
├──────────────────────────────────────────────────────────────────────────────────────┤
│ B  TITLE   Analyse · Joueurs × Actions                                                │
├─────────────────────────────┬────────────────────────────────────────────────────────┤
│ C  LEFT COLUMN (≈ 30 %)     │ D  ACTIONS BAR  ACTIONS [ATTAQUE][BLOC]…[RÉCEPTION] Tout…│
│  ┌ ÉQUIPE ───────────────┐  │ E  RESULT                                               │
│  │ 1–4 player chips      │  │   COMPARAISON · 2 joueurs · 3 actions · set en cours    │
│  │ + Ajouter             │  │   legend (depends on display type)                      │
│  │ tag · mixed-post box  │  │   ┌ Joueur │ ATTAQUE │ BLOC │ DÉFENSE ┐               │
│  └───────────────────────┘  │   │ #9 …   │  cell   │ cell │  cell   │               │
│  ┌ OPTIONS ──────────────┐  │   │ #14 …  │  cell   │ cell │  cell   │               │
│  │ PÉRIODE  │ AFFICHAGE  │  │   └────────┴─────────┴──────┴─────────┘               │
│  │ VUES (full width)     │  │ F  ACTION BAR  message · [Ouvrir en Duel] [Effacer]     │
│  └───────────────────────┘  │                                                         │
└─────────────────────────────┴────────────────────────────────────────────────────────┘
```

| Region | Content |
|---|---|
| A Header | The Coach View header (`-04`) |
| B Title | `Analyse · Joueurs × Actions` |
| C Left column | `ÉQUIPE` pane (selected players) and `OPTIONS` pane (period, display, saved views) |
| D Actions bar | Six action pills on one line and a select-all link, at the top of the result area |
| E Result | Title or hero, legend, note, then the table, radar or trend view |
| F Action bar | Live status message and the buttons `Ouvrir en Duel de poste →` and `Effacer la sélection` |

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-06` | Above 1000 px the page has two columns, the left column `minmax(300px, 30%)` and the result `1fr`; the left column is sticky (top 8 px). | Product decision (REF1) |
| `UI-COACH-ANALYSIS-07` | At 1000 px and below the page has one column in this order: `ÉQUIPE`, options, actions bar, result, action bar; in the actions bar the title and the select-all link share the first row and the six pills occupy the second row (still one line). | Product decision (REF1) |
| `UI-COACH-ANALYSIS-08` | At 700 px and below the pills use a smaller font and the pill row scrolls horizontally inside its own row instead of wrapping; at 560 px and below the options switch to one column (period, display, views stacked). | Product decision (REF1) |
| `UI-COACH-ANALYSIS-09` | The page never scrolls horizontally, on iPad portrait and landscape and down to 360 px; wide content (table, radar value table) scrolls inside its own card with the player-name column kept visible (sticky). | SYS-DESIGN-05; UI-COACH-MATRIX-08 |
| `UI-COACH-ANALYSIS-10` | The six pills are on one line at every supported width from 480 px. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-11` | Once the Coach View uses the module grid (UI-COACH-GRID), the regions are cards of the landscape grid of 9 × 6 modules: `ÉQUIPE` + options as `analysisSelector` (3 × 6), the actions bar as a system strip (6 × 1 cells, top of the result area), the result as `analysisResult` (6 × 4 modules: table, radar or trend), the action bar as a system strip (6 × 1 cells). The 158 px action column and the 128 px chips are minimum sizes; on the iPad mini (module 98.7 pt) the result card of 6 modules is 632 pt wide, which fits the name column plus about three action columns before scrolling inside the card. | UI-COACH-GRID; validation on device pending (O11) |

### 4.3 Design tokens and visual language

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-12` | The page takes its colours from the Coach View theme tokens (`--cv-*`) and follows the four themes Nuit, Carbone, Clair and Intense, with every text / background pair at the contrast of SYS-DESIGN-03 (and SYS-DESIGN-10 in Intense). The values of §7.1 are the prototype values, a Nuit proposal: they are not a parallel palette to implement. | SYS-DESIGN-09, -10 |
| `UI-COACH-ANALYSIS-13` | The four slot colours identify players and never encode quality; they are a palette of this page, distinct from the role palette (SYS-DESIGN-02), and need a SYS-DESIGN update (§5, Impact). A player is also identified by number and surname, never by colour alone. | Proposal; SYS-DESIGN-08 |
| `UI-COACH-ANALYSIS-14` | Green, blue and red encode trend and momentum only on this page, never the level of a value; a trend is always an arrow and a word. | Product decision (REF1); SYS-DESIGN-08 |
| `UI-COACH-ANALYSIS-15` | The staff reference is white and dashed (ring, line) or a solid tick (bar); "not computable" and "unavailable" use the secondary text colour. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-16` | Cards and chips have a 12 px radius and the best-level frame 14 px; values use tabular numerals; the page has no gradient, glow, drop shadow or emoji. | Product decision (REF1); SYS-DESIGN-10 |

### 4.4 Data, indicators and period

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-17` | The selectable players are the players of the roster of our team of the loaded match; each has the view-model of §6.1, with its position among S, OH, MB, OPP, L and its status `ON_COURT`, `BENCH` or `UNAVAILABLE` (not present in the match; on court as in `VolleyRotation.onCourt`, UI-COACH-MATRIX §3). | UI-COACH-05; SYS-JSON-07; proposal for the status mapping |
| `UI-COACH-ANALYSIS-18` | Six actions are selectable; the display order is always ATTAQUE, BLOC, DÉFENSE, SERVICE, PASSE, RÉCEPTION, whatever the selection order. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-19` | The value shown for an action is the indicator defined by DOM-THRESHOLDS (attack efficiency, blocks per set, perfect reception %, controlled defence %) for the player and the period, as in PLAYER FOCUS; serve and set values have no as-built definition and follow UI-COACH-COMPARE (§6.2). This page defines no formula of its own. | DOM-THRESHOLDS-01 to -04; DOM-STATS (screens never compute an indicator of their own) |
| `UI-COACH-ANALYSIS-20` | An action in which a player does not take part (§6.2, participation) is absent from his indicators and shown as `Ne participe pas`; an indicator present with no data yet means the player takes part and is shown as insufficient. | DOM-THRESHOLDS-11 |
| `UI-COACH-ANALYSIS-21` | Each value is normalised (`nv`, 0 to 100, clamped) from the floor, the reference and the ceiling of the indicator for the position of the player (§6.3); the staff reference is always at 60 on the bars, the trend curves and the radar; the scale is fixed and never based on the minimum and maximum of the displayed players. | Product decision (REF1); UI-COACH-COMPARE |
| `UI-COACH-ANALYSIS-22` | The thresholds come from the threshold preset of the application (« NAIA MEN — DEFAULT », DOM-THRESHOLDS-12) and, in production, through the reference hierarchy of UI-COACH-COMPARE (individual target, team target for the position, competition default, system fallback); the illustrative thresholds of the prototype (§7.2) are never used. | DOM-THRESHOLDS-12; UI-COACH-COMPARE |
| `UI-COACH-ANALYSIS-23` | The confidence of a value follows the sample rules of DOM-THRESHOLDS-10 for attack, block, reception and defence, and §6.4 for serve and set: `INSUFFICIENT` (no value or too small a sample), `LOW_SAMPLE` or `NORMAL`. | DOM-THRESHOLDS-10; UI-COACH-COMPARE |
| `UI-COACH-ANALYSIS-24` | The trend of a value is up, stable or down, or not computable, by the rule of DOM-STATS-13 and UI-COACH-LIVE-14 (last contacts against the contacts before); this page states no threshold of its own (decision O12 on the rule proposed by UI-COACH-COMPARE). A player who is `UNAVAILABLE`, or whose indicator has no data, is not computable. | DOM-STATS-13; UI-COACH-LIVE-14 |
| `UI-COACH-ANALYSIS-25` | A trend is shown as an arrow, a French word and a colour: `↗` `En hausse` green, `→` `Stable` blue, `↘` `En baisse` red, `–` `Insuffisant` in the secondary colour (§7.1). | Product decision (REF1); UI-COACH-LIVE-15 (blue for neutral) |
| `UI-COACH-ANALYSIS-26` | The player momentum band shown on the chips and in the hero is computed as in UI-COACH-ROSTER from the trends of the player's performance indicators (rule recalled in §6.5); it describes direction, never level. | UI-COACH-ROSTER |
| `UI-COACH-ANALYSIS-27` | The period is `Set en cours` (default), `Match` or `Récent` (the last 10 eligible actions per player and indicator, never the last rallies); it applies to values, sample sizes, trends, best levels and displays, and its label appears in the result title (`set en cours`, `match`, `récent`). | Product decision (REF1); UI-COACH-OPP-07; DOM-STATS-08 (O15) |
| `UI-COACH-ANALYSIS-28` | The team value shown in an action header (`équipe {valeur}`) is the same indicator computed over the players of our team for the active period. | Product decision (REF1); DOM-STATS-03 to -05 |
| `UI-COACH-ANALYSIS-29` | When a capture does not hold the contacts an indicator needs (Capture v1 without intermediate contacts), its value, curve and trend are not available with the reason of UI-COACH-LIVE-11, never zero. | UI-COACH-LIVE-11; DOM-STATS-06 |
| `UI-COACH-ANALYSIS-30` | The best level of an action among the selected players follows §6.6: eligible players only, at least two of them, normalised value without the 100 cap, pool of `NORMAL` samples first, ties within 3 points, never a player with an `INSUFFICIENT` value. | Product decision (REF1); O1, O3 |

### 4.5 ÉQUIPE pane (player selection)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-31` | The pane shows the title `ÉQUIPE`, the caption `1 à 4 joueurs · même poste par défaut` (or `postes mélangés autorisés` when mixed is on), up to four player chips followed by a dashed `+ Ajouter` square while fewer than four are chosen, a tag (`{Postes} · même poste`, for example `Pointus · même poste`, or `Postes mixtes` or `Aucun joueur`) and the checkbox `Comparer plusieurs postes`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-32` | A chip is a square (side 96 to 128 px, 2 px border in the slot colour) with the number (italic heavy, slot colour), the surname (uppercase, bold, one line, ellipsis), a bottom momentum strip (26 px, 3 px top border, arrow and word in the momentum colour) and a check circle of 22 px in a 44 × 44 px hit zone at the top-right that removes the player (accessible name `Retirer {NOM}`). | Product decision (REF1); SYS-DESIGN-04 |
| `UI-COACH-ANALYSIS-33` | A player receives the lowest free slot (cyan, lavender, amber, off-white) when he is added; the slot is kept while he stays selected and is reused when freed; players are always displayed in slot order, never re-sorted by value. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-34` | A fifth player is refused with the toast `Quatre joueurs au maximum.`; a player with the status `UNAVAILABLE` cannot be added. | Product decision (REF1); O8 |
| `UI-COACH-ANALYSIS-35` | By default only players of the same position can be selected: adding another position is refused with `Autre poste : activez « Comparer plusieurs postes » pour les mélanger.`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-36` | With `Comparer plusieurs postes` on, positions can be mixed and the note of `-65` is shown in the result; turning it off with several positions selected removes the players whose position differs from the first selected, with the toast `{n} joueur(s) retiré(s) : autre poste.`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-37` | When the first player is added while no action is selected, his available actions are pre-selected. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-38` | `+ Ajouter` opens the modal dialog `Choisir un joueur`: a header with the title and `Fermer`, the caption `{n}/4 choisis` (plus ` · {Postes} uniquement` when positions are locked), position tabs, and a grid of square player cards sorted by position group then jersey number, each with number, surname, position and a momentum band. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-39` | The picker tabs are `Tous` and one tab per position, S, OH, MB, OPP, L, as the position filters of « Joueurs » and « Rallye Matrix » (the prototype used the French names `Réceptionneurs`, `Pointus`, `Centraux`, `Passeurs`, `Libéros`, which stay as the accessible names of the tabs). | Product decision (REF1); UI-COACH-PLAYERS-01, UI-COACH-MATRIX-09 (O13) |
| `UI-COACH-ANALYSIS-40` | A picker card that cannot be chosen is disabled and states its reason: `Indisponible`, `Maximum atteint` or `Autre poste`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-41` | In the picker, tapping a chosen card removes it and the dialog stays open so that several players can be added; `Escape`, `Fermer` or a tap on the backdrop closes it; focus is trapped inside while it is open and returned to the opener on close. | Product decision (REF1); WCAG 2.1.2 |
| `UI-COACH-ANALYSIS-42` | `Effacer la sélection` empties the players and the actions and clears the active view. | Product decision (REF1) |

### 4.6 Actions bar

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-43` | The actions bar is one card at the top of the result area: the title `ACTIONS`, six pills on one line sharing the width equally (height at least 48 px) and, at the right, a select-all link. | Product decision (REF1); SYS-DESIGN-04 |
| `UI-COACH-ANALYSIS-44` | A pill is selected (teal fill, cyan border and text, `✓` under the label, `aria-pressed="true"`) or not (outlined, white text); tapping toggles it. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-45` | A pill is `Hors poste` (dimmed, outlined, caption `Hors poste`, disabled) when none of the selected players takes part in that action; the caption does not change the pill height; with no player selected every pill is enabled. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-46` | The select-all link acts on the allowed actions (those not `Hors poste`): when all of them are selected it reads `Tout désélectionner` and clears them, otherwise `Tout sélectionner` and selects them all (two opposites allow four actions; when those four are on, the link offers to deselect). | Product decision (REF1) |
| `UI-COACH-ANALYSIS-47` | Empty states: with no player the result reads `Aucun joueur choisi — Ajoutez 1 à 4 joueurs dans ÉQUIPE : le résultat se met à jour en direct.`; with no action it reads `Aucune action choisie — Choisissez au moins une action pour afficher les indicateurs.`. | Product decision (REF1) |

### 4.7 OPTIONS pane

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-48` | The pane holds three native dropdowns (dark colour scheme, minimum height 46 px): `PÉRIODE` and `AFFICHAGE` side by side, `VUES` over the full width below. | Product decision (REF1, v2); SYS-DESIGN-04 |
| `UI-COACH-ANALYSIS-49` | `PÉRIODE` offers `Set en cours` (default), `Match` and `Récent`; changing it recomputes everything and keeps the focus on the dropdown. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-50` | `AFFICHAGE` offers `Barres` (default, value `bar`: table with a level bar per cell), `Radar` (`radar`: radar chart and value table) and `Tendance` (`trend`: table with an evolution curve per cell). | Product decision (v2) |
| `UI-COACH-ANALYSIS-51` | The display is part of the view signature: changing it on a loaded view marks the view `(modifiée)`; changing it keeps players, actions and period; switching away from the radar clears any radar detail selection. | Product decision (v2) |
| `UI-COACH-ANALYSIS-52` | `VUES` lists, in this order: the placeholder `Vues enregistrées…` (selected when no view is active), the starter views `Mes pointus`, `Réceptionneurs`, `Passeurs` (table in §6.7), the user views, and `+ Enregistrer la sélection…` (disabled when no player or no action is selected). `Mes pointus` is loaded when the page opens. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-53` | Choosing a view replaces the players, the actions, the period, the mixed flag and the display, and keeps the focus on the dropdown. | Product decision (REF1, v2) |
| `UI-COACH-ANALYSIS-54` | `+ Enregistrer la sélection…` opens an inline form: a field `Nom de la vue` (pre-filled, for example `Mes pointus · attaque + bloc + défense`, 40 characters at most), `Enregistrer` and `Annuler`; `Enter` in the field saves. A saved view becomes the active view and the toast `Vue enregistrée.` is shown. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-55` | At most 8 user views are kept; beyond that the toast `Huit vues enregistrées au maximum.` is shown and nothing is saved. | Product decision (REF1); O8 |
| `UI-COACH-ANALYSIS-56` | A `×` button next to the dropdown appears when a user view is active; it deletes the view (toast `Vue supprimée.`); starter views cannot be deleted. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-57` | When the current configuration differs from the active view, its entry reads `{nom} (modifiée)`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-58` | User views are stored on the device and survive a reload; the key is defined once in `VolleyDomain.STORAGE`, versioned and listed in SYS-DATA 6.1 (proposed `volleyLive.analysisViews.v1`; the prototype key is `vl-views`); a stored value that cannot be read gives no user view and no error. Synchronisation between devices is out of scope (O6). | SYS-DATA-02, -06; Product decision (REF1) |
| `UI-COACH-ANALYSIS-59` | A view saved before the display option existed is read with the display `bar`. | Compatibility (v2) |

### 4.8 Result area, common elements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-60` | With two or more players the title is `COMPARAISON · {n} joueurs · {m} actions · {période}`. With one player a hero card shows the jersey number (large, slot colour), the surname, `{poste} · {statut} · {k} indicateur(s) · {période}` and at the right `Momentum : {flèche} {mot}`; an unavailable player shows `Joueur indisponible : pas d’indicateurs.`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-61` | The legend depends on the display: Bars `Barre = niveau · trait blanc = repère staff · flèche = tendance · n = actions comptées`; Radar `Surface = profil par action · anneau pointillé blanc = repère staff · point = niveau · flèche = tendance`; Trend `Courbe = évolution (fenêtre glissante de 10 actions, pointillé = moins de 10 actions) · trait blanc pointillé = repère staff · flèche = tendance · n = actions comptées`. For two or more players each legend ends with a frame or ring sample and `meilleur niveau de la catégorie`. | Product decision (REF1, v2) |
| `UI-COACH-ANALYSIS-62` | The best level is marked in Bars and Trend by a rounded frame (2 px, radius 14 px) in the player's colour around the whole cell, and in Radar by a ring (radius 11) around the point; the frame or ring is dashed when the best was chosen among low-sample players only. | Product decision (REF1, v2) |
| `UI-COACH-ANALYSIS-63` | The best-level marker has no badge or number and comes with the visually hidden text `Meilleur niveau sur {ACTION}` (plus ` (échantillon faible)` when dashed); there is none for a single player, for `INSUFFICIENT` players, or when fewer than two players are comparable. | Product decision (REF1); SYS-DESIGN-08 |
| `UI-COACH-ANALYSIS-64` | No layout shift when a frame appears or moves: the frame is a transparent border of the same width, so row heights never change. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-65` | When the selected players do not share a position, the note `Postes différents : les repères staff sont propres à chaque poste, la lecture d’une même barre n’est pas équivalente entre joueurs.` is shown above the result. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-66` | Frames, trend words and tables carry visually hidden text so that no information is colour-only (§8). | SYS-DESIGN-08 |

### 4.9 Display: Bars (REF1)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-67` | The table is one card that fits its content (never stretched across the full width): the first column is the player (outlined jersey badge in the slot colour and surname) and is sticky at the left with a width fitting its content; one column per selected action, fixed width 158 px, attached directly to the name column (no gap); one row per player in slot order, all cells of a row vertically centred on the same line; the header cell holds the action label and `équipe {valeur}`; the card scrolls inside itself when wider than the viewport. | Product decision (REF1); `-09` |
| `UI-COACH-ANALYSIS-68` | A bar cell shows, top to bottom: a bar (10 px; track `#1b2c43`; fill in the player colour, width `nv %`; white tick at 60 % of the track, not of the fill), the value (bold, 16 px), the trend arrow and word, and `n = {n}`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-69` | Values are formatted as in PLAYER FOCUS (UI-COACH-LIVE-10): attack efficiency signed whole percent, blocks per set with two decimals, perfect reception and controlled defence in percent; serve and set as in UI-COACH-COMPARE. | UI-COACH-LIVE-10 (the prototype formats are in §7.2) |
| `UI-COACH-ANALYSIS-70` | A low-sample cell has the bar fill at reduced opacity with a dashed outline and the line `n = {n} · échantillon faible`; an insufficient cell has a dotted empty track, the value `–`, the text `Données insuffisantes · n = {n}` and no trend colour; a cell of a player who does not take part reads `Ne participe pas` in plain muted text. | Product decision (REF1); DOM-THRESHOLDS-11 |
| `UI-COACH-ANALYSIS-71` | The textual level (`Au-dessus du repère`, `Dans le repère`, `Sous le repère`) is not shown in bar cells (REF1 decision): the level is read from the bar against the tick; it is shown in the radar detail (`-79`). | Product decision (REF1); O5 |

### 4.10 Single-player and multi-player specifics

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-72` | With one player the hero of `-60` is followed by the same one-row table (or radar, or trend) for that player, with no best-level frame. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-73` | With several players there is one row per player and one best-level frame per action column; at most four rows and six columns; the card width is the name column plus `n × 158 px` and scrolls inside the card beyond the viewport. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-74` | Players who do not take part in an action show `Ne participe pas`; they are ignored for the best level of that action and for the radar axes. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-75` | With mixed positions (only when `Comparer plusieurs postes` is on) the best-level frame still applies and the note of `-65` is shown. | Product decision (REF1) |

### 4.11 Display: Radar (v2)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-76` | The radar has one axis per comparable action, in the standard action order, evenly spread, the first at the top, clockwise; at least three comparable actions are required, otherwise the radar is replaced by the message `Le radar demande au moins 3 actions comparables` — `{n} action(s) comparable(s) actuellement (les actions sans donnée ne sont pas affichées).` with a button `Revenir aux barres` that sets the display to Bars. Actions with no data for any selected player are listed in the note under the table: `Sans donnée pour ces joueurs (non affichées) : …`. | Product decision (v2); O2 |
| `UI-COACH-ANALYSIS-77` | The radar is drawn as in §7.3 (point for value `v` on axis `i` at `centre + R · (v / 100) · (cos θi, sin θi)`): grid rings 20, 40, 80, 100, the staff reference ring at 60, one spoke per axis, axis labels (action name and `équipe {valeur}`), a polygon per player, points that are hollow when the sample is low, the best ring (`-62`) and a transparent hit circle of radius 22; the scale is that of the bars, so a point on the dashed ring is exactly at the staff reference. | Product decision (v2) |
| `UI-COACH-ANALYSIS-78` | A player with no usable value on some axes is never drawn with those axes at zero: his filled polygon is not drawn, consecutive axes that have values are joined by dashed open segments, points are drawn only where a value exists, and a line under the value table reads `{NOM} : pas de donnée sur {ACTIONS}`. | Product decision (v2); DOM-STATS-06 |
| `UI-COACH-ANALYSIS-79` | Tapping a point, or focusing it and pressing `Enter` or `Space`, shows under the chart `#{n} {NOM} · {ACTION} · {valeur} · {niveau} · {flèche mot} · n = {n}` (plus ` · échantillon faible`) and gives the point a white outline; the level reads `Au-dessus du repère` when `nv > 66`, `Sous le repère` when `nv < 54`, otherwise `Dans le repère`; the default text is `Touchez un point pour afficher la valeur, la tendance et l’échantillon.`; the detail line is a polite live region; the selection is cleared when its player or action leaves the view or the display changes. | Product decision (v2) |
| `UI-COACH-ANALYSIS-80` | The radar always comes with a compact value table: one row per player (badge and surname), one column per axis, each cell with the value and the trend arrow (the word for screen readers), the best value outlined, a missing value shown as `–`; the chart and the table stack vertically on narrow screens, the chart width capped at 600 px. | Product decision (v2) |

### 4.12 Display: Trend (v2)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-81` | A trend cell is the Bars cell with the bar replaced by an evolution curve: a 134 × 54 px dark panel, one 2 px polyline in the player colour with round joins and a dot (radius 3.2) on the current value, a white dashed horizontal line at 60 of the normalised scale (same scale as bars and radar), up to the last 30 rolling points right-aligned (a shorter series starts further right); below it the value, the trend arrow and word, and `n = {n}` (and `échantillon faible`), identical to Bars. | Product decision (v2) |
| `UI-COACH-ANALYSIS-82` | The curve is the rolling value of the indicator over the last 10 eligible actions of the player, one point per eligible action; points computed from fewer than 10 actions are dashed (the oldest part of the curve), the whole curve is dashed when the series is not computable, the curve is solid in `Récent`, and a low-sample curve is drawn at reduced opacity. | Product decision (v2); UI-COACH-OPP-10 (rolling over attempts); O10 |
| `UI-COACH-ANALYSIS-83` | The curve, the arrow and the word of a cell are computed from the same series and never disagree (a rising curve with `Stable` is a defect). | Product decision (v2); UI-COACH-OPP-07 |
| `UI-COACH-ANALYSIS-84` | A trend curve has the role `img` and the accessible name `Évolution {action} : {mot de tendance}`. | Product decision (v2) |
| `UI-COACH-ANALYSIS-85` | The curves are the real per-action rolling series of the match, `series` array of `{n, normalizedValue, windowSize, complete}` per player and action (§6.1); no curve is synthesised. | UI-COACH-COMPARE |

### 4.13 Duel entry point and action bar

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-86` | The status message left of the buttons is: no player `Choisissez 1 à 4 joueurs pour démarrer.`; exactly 2 players of the same position `Mise à jour en direct · 2 joueurs du même poste : le Duel est disponible.`; exactly 2 players of different positions `Mise à jour en direct · le Duel demande 2 joueurs du même poste.`; otherwise `Mise à jour en direct · {n} joueur(s) · {m} action(s).`. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-87` | `Ouvrir en Duel de poste →` is enabled only with two selected players of the same position and opens UI-COACH-DUEL with those two players and the active period (payload of §6.8); if exactly one of the two is on court he is the left (cyan) player, otherwise the first selected is on the left. | Product decision (REF1); UI-COACH-DUEL |
| `UI-COACH-ANALYSIS-88` | `Effacer la sélection` is enabled when something is selected and behaves as `-42`. | Product decision (REF1) |

### 4.14 Live behaviour

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-89` | A validated capture event recomputes the affected player and indicator (values, sample sizes, trends, momentum bands, best frames, curves, radar points) while the page is open; every value is recomputed from the match events through the functions of DOM-STATS and DOM-THRESHOLDS, and no section keeps a total of its own. | UI-COACH-OPP-17; DOM-STATS; live refresh hook: O14 |
| `UI-COACH-ANALYSIS-90` | Bar fills and curve endpoints may animate for at most 150 ms and frame changes cross-fade; rows, columns, chips and controls keep their positions; with `prefers-reduced-motion` the transitions are disabled. | SYS-DESIGN-06 |
| `UI-COACH-ANALYSIS-91` | Player order never changes with the data and slot colours never change while the player stays selected; the selection, the active view, the period, the display and the radar detail selection survive updates. | Product decision (REF1) |
| `UI-COACH-ANALYSIS-92` | A selected player who becomes unavailable stays selected, his cells read as unavailable and he can no longer be added again (automatic removal: O7). | Product decision (REF1) |
| `UI-COACH-ANALYSIS-93` | When the data are stale (`live.state` `STALE` or `OFFLINE`, SYS-JSON-13) a non-blocking header indicator shows the time of the last update and the data stay visible. | SYS-JSON-13 (target: not produced by the capture yet) |

### 4.15 Accessibility and language

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-94` | Touch targets are at least 44 × 44 px (remove circles, pills, dropdowns, buttons, radar hit circles); text contrast is at least 4.5 : 1; trend is always arrow and word, best level is frame and hidden text, low sample is dashed and text. | SYS-DESIGN-03, -04, -08 |
| `UI-COACH-ANALYSIS-95` | Controls, tables, curves and the radar carry the accessible names, captions and live regions of §8; dialogs trap the focus, close with `Escape` and restore the focus; radar points are focusable (`Tab`) and selected with `Enter` or `Space`; toasts are a polite live region. | WCAG 2.2; SYS-DESIGN-08 |
| `UI-COACH-ANALYSIS-96` | Every interface text comes from the dictionaries (`analysis.*` keys, French by default, English translation required) except product names, statistic codes and position codes; French texts are those of §8. | SYS-I18N-01, -03, -04, -08 |

### 4.16 Baseline, versioning and code

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ANALYSIS-97` | REF1 (Bars display only) is the validated baseline and is never modified; v2 adds `AFFICHAGE` (`Barres`, `Radar`, `Tendance`), the legend variants, the radar and trend renderers and the `display` field of the views, and becomes REF2 once validated; everything else is unchanged between REF1 and v2. | Product decision |
| `UI-COACH-ANALYSIS-98` | The validated rendering is frozen as a font-independent baseline (selection, cells, frames, geometry of the radar and the curves, computed colours, sizes, legends) compared by an automated test, in the four themes; a wanted visual change regenerates it with `UPDATE_BASELINES=1`. | UI-COACH-MATRIX (`rallye_matrix_v1.json`) |
| `UI-COACH-ANALYSIS-99` | A module that implements this spec names it in its header comment: `Spec: docs/specs/UI-COACH-ANALYSIS.md`. | README (code headers) |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | Coach View empty variant (`-03`). |
| No player selected | Result `Aucun joueur choisi …`; every pill enabled; message `Choisissez 1 à 4 joueurs pour démarrer.` (`-47`, `-45`, `-86`). |
| Players selected, no action | Result `Aucune action choisie …` (`-47`). |
| Fifth player, other position, unavailable player | Refused with the toast or the disabled reason of `-34`, `-35`, `-40`. |
| Player not taking part in any selected action | His cells read `Ne participe pas` (`-74`). |
| Indicator with no data | Insufficient cell: `–`, `Données insuffisantes · n = {n}`, no trend colour, never framed (`-70`, `-63`). |
| Low sample | Reduced opacity, dashed outline, `échantillon faible`; a best chosen among low samples only is dashed (`-62`, `-70`). |
| Fewer than two comparable players on an action | No best-level marker for that action (`-63`). |
| Tie within 3 points | Every tied player in the pool is framed (`-30`). |
| Radar with fewer than three comparable actions | Message and `Revenir aux barres` (`-76`). |
| Radar player with missing axes | No filled polygon, dashed open segments, explanatory line (`-78`). |
| Capture v1 without intermediate contacts | Block value, curves and trend not available with the reason (`-29`). |
| Ninth user view | Toast `Huit vues enregistrées au maximum.`, nothing saved (`-55`). |
| Stored views unreadable | No user view, starter views only, no error (`-58`). |
| Selected player becomes unavailable | Stays selected, cells unavailable (`-92`). |
| Stale data | Header indicator with the time of the last update, data stay visible (`-93`). |
| Very long cell texts (5 actions × 4 players) | Texts wrap inside the 158 px cell (O9). |

### Impact on official specs

This page re-introduces a screen named « Analyse » in a Coach View that, by change request REQ2, no longer has one. It
is a new page: it needs a decision against REQ1 and REQ2 and, if accepted, the updates below. Until then the official
specs in `docs/specs/` describe the as-built application and are not changed by this draft.

| Official spec or document | Requirements concerned | Effect and update needed |
|---|---|---|
| REQ2 (`docs/archive/change-requests/VolleyLive_Change_Requests.md`) | REQ2 criteria 1 and 5 | REQ2 removed the former « Analyse » page ("may be redesigned later in a separate request"). A new change request must accept this page (different content: players × actions) before implementation; criterion 1 "Analysis is not visible or reachable from any screen" no longer holds for it. |
| REQ1 (same file) | UI-COACH-02 (fixed bar, no user configuration), UI-COACH-HOME-18 | The OPTIONS pane is user configuration: display-type dropdown (`AFFICHAGE`), saved views with a stored key and delete button, `Comparer plusieurs postes`; REQ1 asks for fixed content and no stored settings fields. To be accepted explicitly, or reduced (no saved views, O6; fixed display). |
| UI-COACH | `UI-COACH-02` | New tab in the fixed bar (`js/coach-nav.js`); the list of tabs, the visibility rule (always, or only with a match like « Rallye Matrix », O18) and the "Related specs" row change. |
| UI-COACH-HOME | `UI-COACH-HOME-03`, `-04`, `-05`, `-08`, `-15`, `-18` | `-03`: one more card (order to decide; proposal: after « Joueurs »); `-04`: the 4-column grid with all cards visible without scroll in iPad landscape holds for the 8 cards of today, a ninth makes a third row; `-05`: one tap opens the page; `-08`: a snapshot `images/coach-home/<theme>/<page>.jpg` per theme (Nuit, Carbone, Clair, Intense) made by `tools/coach_home_snapshots.py` and listed in `sw.js`; `-15`: whether the empty home shows the card; `-18`: the text "no « Analyse » page" and "a link to a removed page (`config`, `profiles`, `analysis`) opens the home screen" must be reworded, and the new page needs a route id other than the removed `analysis` (proposal `players-actions`, §7.4); the interface section (`[data-home-open]` values) and `tests/coach/test_coach_home.py` follow. |
| SYS-I18N | `SYS-I18N-03`, `-04` | New keys `analysis.*` in `fr.js` and `en.js` with the same placeholders; no key removed by REQ2 is revived under its old name. |
| SYS-DATA | `SYS-DATA-02`, section 6.1 | New versioned key for the saved views (proposed `volleyLive.analysisViews.v1`, local) in `VolleyDomain.STORAGE` and in the table of storage keys. |
| SYS-DESIGN | `SYS-DESIGN-01`, `-02`, `-03`, `-08`, `-09`, `-10` | The four slot colours (cyan `#21e4df`, lavender `#b497f5`, amber `#ffd15b`, off-white `#e8eef7`) form a palette parallel to the role palette (`SYS-DESIGN-02`): proposal needing a SYS-DESIGN update (a palette in the four themes, contrast of `SYS-DESIGN-03`, Intense at 7:1). The prototype page tokens (§7.1) are not the Nuit tokens (page `#071a34`, `SYS-DESIGN-01`): the page must use `--cv-*`. |
| DOM-STATS | `DOM-STATS-03` to `-05`, `-08`, `-13` | Defines no player serve or set indicator, no per-player rolling series and no normalised scale; `-08`: « 10 DERNIERS » is the last 10 rallies, whereas `Récent` is the last 10 eligible actions per player (O15); `-13`: the trend (efficiency of the last 5 actions against the 5 before, threshold in points) differs from the normalised Δ proposed by UI-COACH-COMPARE (O12). |
| DOM-THRESHOLDS | `DOM-THRESHOLDS-01`, `-02`, `-05` to `-08`, `-10` to `-12` | The formulas fix one period per skill (attack: current set; block: whole match): they must be parametrised by the period of this page. Only « green from / orange from » limits exist: floor and ceiling of the normalised scale and the choice of the reference (green limit?) are new (O19). Sample rules differ from the prototype (§7.2). `-11` shows « N/A » where this page says `Ne participe pas`. |
| UI-COACH-LIVE | `UI-COACH-LIVE-10`, `-15` | PLAYER FOCUS colours the level of a value green / orange / red by position rule; this page never colours the level (player colour, reference tick) and reserves green / blue / red for trend: two reading rules for the same data (O17). The blue « neutre » of `-15` is consistent with the blue « Stable ». |
| UI-COACH-PLAYERS | `UI-COACH-PLAYERS-02`, `-03` | « Joueurs » ranks all players by delta; this page compares 1 to 4 players without ranking. It extends « Joueurs » and PLAYER FOCUS, supersedes neither (`-05`). Whether « Joueurs » should link to this page is open. |
| UI-COACH-MATRIX | none | Neighbour page (players × rallies); the baseline approach of `-98` copies its test pattern. |
| README (`docs/specs/README.md`) | Section 2.4 | Catalogue of drafts: the lead adds `UI-COACH-ANALYSIS`. |
| SYS-ARCH | module load order | New modules (proposed `js/coach-analysis-model.js`, `js/coach-analysis.js`, `css/coach-analysis.css`) to be placed in the load order. |

Alignments with the official specs already made in this draft (the prototype said otherwise): values and formats as in
PLAYER FOCUS (`-19`, `-69`); participation by position as in DOM-THRESHOLDS (§6.2); sample rules of DOM-THRESHOLDS-10
(`-23`); trend rule of DOM-STATS-13 (`-24`); position codes S, OH, MB, OPP, L and the picker tabs of « Joueurs » and
« Rallye Matrix » (`-17`, `-39`); Coach View header and no demonstration label (`-04`); theme tokens `--cv-*` instead of
a fixed palette (`-12`); storage key rules of SYS-DATA (`-58`); no horizontal page scroll down to 360 px (`-09`).

### Differences between the prototypes and production

| # | Prototype | Production |
|---|---|---|
| 1 | Hard-coded players, values and the demo label | View-model of §6.1 from the Coach View data (UI-COACH-05); no demo data, no demo label (`-03`, `-04`) |
| 2 | Illustrative thresholds (§7.2) | Threshold preset of DOM-THRESHOLDS through the reference hierarchy (`-22`) |
| 3 | `Match` and `Récent` values derived from the `Set` values for demonstration | Real period queries (`-27`) |
| 4 | Synthetic evolution curves consistent with the arrow | Real rolling series of the last 10 eligible actions (`-82`, `-85`) |
| 5 | Views in `localStorage` key `vl-views`; starter views with fixed players | Versioned key, per device (`-58`), synchronisation O6; starter views resolved on the loaded roster (§6.7, O16) |
| 6 | The Duel is an opening preview dialog `DUEL DE POSTE · {POSTES}` | Navigation to UI-COACH-DUEL with the payload of §6.8 (`-87`) |
| 7 | A player who becomes unavailable is not removed automatically | See O7 |
| 8 | Standalone page layout and own header | Coach View page with the shell header (`-04`), placement on the module grid (`-11`) |
| 9 | Fixed dark palette and a 4-colour player palette | `--cv-*` tokens in four themes; slot palette needs a SYS-DESIGN update (`-12`, `-13`) |
| 10 | Prototype value formats (§7.2) and normalised provider rating for the reception | Formats and indicators of PLAYER FOCUS (`-19`, `-69`) |

### Implementation sequence

1. Data layer: indicators, participation, normalisation, confidence, trend, momentum, best level (§6; unit tests).
2. Selection: chips, slots, picker dialog, same-position rule, mixed option (§4.5).
3. Actions bar and select-all (§4.6) and OPTIONS dropdowns (§4.7).
4. Bars table with sticky name column, fixed action columns and best frames (§4.8 to §4.10).
5. Views: save, load, delete, `(modifiée)`, persistence (§4.7).
6. Radar renderer with missing-data handling and detail line (§4.11).
7. Trend renderer with the real rolling series (§4.12).
8. Duel entry point and payload (§4.13).
9. Live updates, accessibility, responsive checks (§4.14, §4.15, §4.2).
10. Home card, tab, thumbnails, i18n keys and baseline (§5, Impact on official specs; `-98`); validate against the
    fixtures of §9 on the iPad mini first; decide the open points.

### Open points

| # | Topic | Baseline | Decision needed |
|---|---|---|---|
| O1 | "Best" framing vs earlier neutrality | The best level is framed; no overall score | Earlier drafts stated the comparison was neutral ("no best player"); align them with this validated choice |
| O2 | Radar with exactly 3 axes | Triangle; allowed | Keep, or require at least 4 axes for readability |
| O3 | Ranking score without the 100 cap | Unbounded score used for ties and the best | Confirm; alternative: the capped score with ties above the ceiling |
| O4 | Radar between positions | Allowed with the mixed-positions note | Restrict the radar to a single position |
| O5 | Textual level in bar cells | Not shown (REF1) | Re-add `Au-dessus / Dans / Sous le repère` as small text |
| O6 | Saved views | Device only | Team-level, synchronised, shareable views (SYS-SYNC); or no saved views (REQ1) |
| O7 | Selected player becomes unavailable | Stays selected, cells unavailable | Auto-remove with a message, as in UI-COACH-ROSTER |
| O8 | Maximum players and views | 4 players, 8 views | Confirm with real usage |
| O9 | Long cell texts with 5 actions × 4 players | Texts wrap inside the 158 px cell | Shorten (`Données insuff.`) to keep equal row heights |
| O10 | Trend display window | 30 points, dashed under 10 actions | Confirm with real match volumes |
| O11 | Placement on the grid | Result card of 6 modules is 632 pt wide on the iPad mini: name column plus about three action columns | Validate on device (UI-COACH-GRID) |
| O12 | Trend rule | DOM-STATS-13 (as built, `-24`) | UI-COACH-COMPARE proposes a Δ on the normalised scale between now and 5 eligible actions earlier (rising from +5, falling from −5, minimum history 15 eligible actions): choose one rule for the application, and keep arrow and curve on it |
| O13 | Picker tab labels | Position codes as « Joueurs » (`-39`) | Keep the French names (`Réceptionneurs`, `Pointus`, `Centraux`, `Passeurs`, `Libéros`) as visible labels? They are not the names of the filters of « Joueurs » and « Rallye Matrix » |
| O14 | Live refresh | The official specs recompute a page when it is displayed (UI-COACH-HOME-16, UI-COACH-OPP-17); none specifies a refresh while the page stays open | Define the refresh hook of the Coach View for `-89` |
| O15 | `Récent` | Last 10 eligible actions per player and indicator (like UI-COACH-OPP-07) | The Coach View period buttons are « SET n », « MATCH », « 10 DERNIERS » (last 10 rallies, DOM-STATS-08): rename, or align |
| O16 | Starter views in production | Prototype: fixed players (#9, #14; #7, #12; #4, #11) | Proposal: the first two players of the position of the loaded roster, on court first then by jersey number; or no starter view |
| O17 | Level colour | Level uncoloured; green / blue / red only for trend | PLAYER FOCUS colours the level green / orange / red by the position rule: keep two rules, or colour the level here too |
| O18 | Tab and card name and visibility | Title « Analyse · Joueurs × Actions » (same word as the page removed by REQ2) | Choose the tab / card label, and whether they are shown without a match |
| O19 | Reference, floor and ceiling | Prototype thresholds are illustrative | Map the staff reference (60) to a DOM-THRESHOLDS limit (green from?) and define floor and ceiling per skill and position |

## 6. Data

The page reads the Coach View data (UI-COACH-05; SYS-JSON, SYS-DATA) and writes only its saved views. The structures
below are view-models, not stored formats.

### 6.1 Player view-model

```json
{
  "playerId": "p9",
  "jerseyNumber": 9,
  "displayName": "MOREAU",
  "position": "OPP",
  "status": "ON_COURT",
  "indicators": {
    "attackEfficiency":   { "raw": 0.333, "sampleSize": 24, "trend": "RISING" },
    "blockImpact":        { "raw": 0.38,  "sampleSize": 18, "trend": "STABLE" },
    "defenceQuality":     { "raw": 0.57,  "sampleSize": 21, "trend": "FALLING" },
    "serveEffectiveness": { "raw": 0.112, "sampleSize": 16, "trend": "STABLE" }
  }
}
```

- `position`: `S | OH | MB | OPP | L` (the prototype used `SETTER | OUTSIDE_HITTER | OPPOSITE | MIDDLE_BLOCKER | LIBERO`).
- `status`: `ON_COURT | BENCH | UNAVAILABLE` (`-17`).
- An indicator absent from `indicators` means the player does not take part in that action (`Ne participe pas`); an
  indicator present with `raw = null` means he takes part and has no data yet (insufficient) (`-20`).
- `trend`: `RISING | STABLE | FALLING | NOT_COMPUTABLE`.
- For the trend display each indicator also carries `series`, an array of `{n, normalizedValue, windowSize, complete}`
  (`-85`).

### 6.2 Actions, indicators and participation

| Action ID | UI label | Capture action | View-model indicator | Value shown (official, as built) | Formula of the prototype (proposal, not used where an official one exists) |
|---|---|---|---|---|---|
| `a` | `ATTAQUE` | `attack` | `attackEfficiency` | Attack efficiency (DOM-THRESHOLDS-01) | `(Kills − Errors − Blocked) / Attempts` |
| `b` | `BLOC` | `block` | `blockImpact` | Blocks per set (DOM-THRESHOLDS-02); secondary block efficiency for a curve (DOM-THRESHOLDS-13) | `(BlockPoints + 0.5·ControlledTouches − 1.0·BlockErrors) / BlockOpportunities` |
| `d` | `DÉFENSE` | `defense` | `defenceQuality` | Controlled defence % (DOM-THRESHOLDS-04) | `(✓ + 0.5·O) / (✓ + O + ✕)` |
| `s` | `SERVICE` | `service` | `serveEffectiveness` | None per player as built (team: DOM-STATS-05); UI-COACH-COMPARE | `(Aces − ServiceErrors) / ServesAttempted` |
| `p` | `PASSE` | `set` | `setQuality` | None as built (main skill of the setter: DOM-STATS-09); UI-COACH-COMPARE | `(✓ + 0.5·O) / EligibleSets` |
| `r` | `RÉCEPTION` | `reception` | `receptionQuality` | Perfect reception % (DOM-THRESHOLDS-03) | `(✓ + 0.5·O) / Receptions` (or a normalised provider rating) |

The display order is always `ATTAQUE, BLOC, DÉFENSE, SERVICE, PASSE, RÉCEPTION`. `Blocked`, `BlockOpportunities` and
`ControlledTouches` are not recorded by the capture (UI-COACH-OPP §3 derives `Blocked` for an attacker only). Formulas,
windows and thresholds are those of DOM-STATS, DOM-THRESHOLDS and UI-COACH-COMPARE; this page does not redefine them.

Participation by position (which actions exist for a player):

| Position | Prototype (default) | Aligned on DOM-THRESHOLDS (this spec) |
|---|---|---|
| OH | `a`, `r`, `d`, `s` | `a`, `b`, `r`, `d`, `s` |
| OPP | `a`, `b`, `d`, `s` | `a`, `b`, `r`, `d`, `s` |
| MB | `a`, `b`, `s` | `a`, `b`, `d`, `s`, plus `r` when he records receptions (DOM-THRESHOLDS-07) |
| S | `p`, `d`, `s` | `p`, `a`, `b`, `r`, `d`, `s` |
| L | `r`, `d` | `r`, `d` |

Serve and set (not in DOM-THRESHOLDS) keep the prototype rule: serve for every position but the libero, set for the
setter. Staff swaps defined in UI-COACH-COMPARE may change the table.

### 6.3 Normalisation

Each indicator has a floor, a reference and a ceiling for the position (`-21`, `-22`; O19). Normalised value `nv`
(0 to 100), clamped:

```text
raw ≤ floor                  → nv = 0
floor < raw ≤ reference      → nv = 60 · (raw − floor) / (reference − floor)
reference < raw < ceiling    → nv = 60 + 40 · (raw − reference) / (ceiling − reference)
raw ≥ ceiling                → nv = 100
```

### 6.4 Confidence (sample size)

| State | Rule |
|---|---|
| `INSUFFICIENT` | No value, or a sample below the grey limit of DOM-THRESHOLDS-10 (attack, reception, defence: 0 to 4 actions; block: 0 or 1 set) |
| `LOW_SAMPLE` | Coloured with « échantillon faible » in DOM-THRESHOLDS-10 (attack, reception, defence: 5 to 9; block: 2 sets) |
| `NORMAL` | Standard sample of DOM-THRESHOLDS-10 |

Serve and set follow UI-COACH-COMPARE (prototype: insufficient up to 2 actions, normal sample 10 serves and 20 sets).
The prototype used for every skill: `INSUFFICIENT` when `raw = null` or `n ≤ 2`, `LOW_SAMPLE` below the normal size,
with normal sizes attack 10, block 8, defence 8, serve 10, set 20, reception 10.

### 6.5 Trend display and momentum

Trend states and their display: `-25`. The rule proposed by UI-COACH-COMPARE and kept by the prototype is recalled in
O12. Momentum (rule of UI-COACH-ROSTER), computed from the trends of the player's performance indicators:

```text
computable = number of indicators with trend ≠ NOT_COMPUTABLE
net = rising − falling
UNAVAILABLE status → "Indisponible"      computable < 2 → "Insuffisant"
net ≥ +1 → "En hausse"    net ≤ −1 → "En baisse"    otherwise → "Stable"
```

### 6.6 Best level of an action (for the frame)

For each selected action, among the selected players:

1. Eligible = players with a value and a confidence other than `INSUFFICIENT`.
2. With fewer than 2 eligible players: no best for that action.
3. Ranking score = normalised value computed without the 100 cap (two players above the ceiling are still separated).
4. The pool is the eligible players with `NORMAL` confidence; if there is none, the pool is all eligible players and
   the best is flagged low (dashed).
5. The best is the pool maximum; every pool player within 3 points of the maximum is also best (ties).
6. A player whose own confidence is `INSUFFICIENT` is never framed.

### 6.7 View (saved configuration) and starter views

```json
{
  "id": "u1733241600000",
  "name": "Mes pointus · attaque + bloc + défense",
  "subtitle": "attaque + bloc + défense",
  "playerIds": [9, 14],
  "actions": ["a", "b", "d"],
  "period": "set",
  "mixedPositions": false,
  "display": "bar",
  "fixed": false
}
```

`period` ∈ `set | match | recent`; `display` ∈ `bar | radar | trend` (`-59`); `fixed` is true for a starter view.

| Starter view | Players (prototype) | Actions | Period | Display |
|---|---|---|---|---|
| `Mes pointus` (loaded at start) | #9, #14 | attack, block, defence | set | bars |
| `Réceptionneurs` | #7, #12 | reception | set | bars |
| `Passeurs` | #4, #11 | set, defence | set | bars |

The period applies as follows: `set` the current set, `match` the whole match to date, `recent` the last 10 eligible
actions per player and indicator (`-27`).

### 6.8 Duel launch payload

```json
{
  "screen": "DUEL",
  "position": "OPP",
  "left":  { "playerId": "p9",  "slot": "LEFT" },
  "right": { "playerId": "p14", "slot": "RIGHT" },
  "period": "CURRENT_SET"
}
```

### 6.9 Storage

User views: one versioned key (`-58`), a list of at most 8 views of §6.7 without the starter views. Nothing else is
stored.

## 7. Interface

### 7.1 Design tokens of the prototype (Nuit proposal, to map on `--cv-*`, `-12`)

| Token | Value |
|---|---|
| Background | `#0a1220` |
| Card | `#111f31` (inner cards `#0f2234`) |
| Border | `#2a3a52` |
| Primary / secondary text | `#ffffff` / `#9fb0c8` |
| Accent (selected controls) | teal `#0e5f66`, cyan `#21e4df` |
| Player slot 1 / 2 / 3 / 4 | cyan `#21e4df` / lavender `#b497f5` / amber `#ffd15b` / off-white `#e8eef7` |
| Trend rising / stable / falling | `#3ddc84` / `#4aa3ff` / `#ff5c5c` |
| Not computable / unavailable | `#9fb0c8` |
| Staff reference | white, dashed (ring, line) or solid tick (bar) |
| Bar track | `#1b2c43` |
| Card radius / chip radius / best frame radius | 12 px / 12 px / 14 px |
| Font | Inter / Segoe UI / system sans; tabular numbers for values |

Slot colours identify players and never encode quality; green, blue and red encode trend and momentum only (`-13`,
`-14`).

### 7.2 Prototype values (illustrative, not for production)

- Thresholds `floor / reference / ceiling`: attack `0 / .245 / .375`, block `.10 / .38 / .65`, defence
  `.20 / .56 / .80`, serve `−.05 / .105 / .20`, set `.40 / .66 / .85`, reception `1.2 / 2.1 / 2.7`.
- Formats: attack and serve with three decimals and no leading zero (`.333`, `−.05`), block and reception with two
  decimals (`0.38`, `2.31`), defence and set in percent (`57 %`).

### 7.3 Radar geometry

Reference drawing space: width 560, centre (280, 235), radius R = 160 (the viewBox height adapts to the number of axes
so that no empty space remains below a triangle).

```text
point for value v on axis i:  centre + R · (v / 100) · (cos θi, sin θi),   θi = −90° + i · 360° / n
```

| Element | Rule |
|---|---|
| Grid rings | 20, 40, 80, 100: thin slate |
| Staff reference ring | 60: white, dashed (5 4), 1.6 px, 90 % opacity |
| Spokes | One per axis, thin slate |
| Axis label | Action name (bold white 15) and `équipe {valeur}` (muted 12.5), outside the ring; the label anchor follows the side of the chart |
| Player polygon | Slot colour, fill opacity 0.14, stroke 2.5 px, joined vertices |
| Point | Radius 5.5; filled in the slot colour; hollow (dark fill) when the sample is low |
| Best ring | Radius 11 around the point, solid or dashed |
| Missing axes | Dashed open segments (6 4), no filled polygon |
| Hit target | Transparent circle of radius 22 (at least 44 px at the reference scale) |

### 7.4 Identifiers (proposed)

Route `C.view = 'players-actions'` (not the removed `analysis`, see Impact on official specs); screen `#coachAnalysis`; tab
`[data-coach-tab="players-actions"]`; home card `[data-home-open="players-actions"]`; controls `[data-analysis-player]`,
`[data-analysis-action]`, `[data-analysis-select-all]`, `select[data-analysis-period]`, `select[data-analysis-display]`,
`select[data-analysis-views]`, `[data-analysis-duel]`, `[data-analysis-clear]`; table `.an-table`, cells
`.an-cell` (`.is-best`, `.is-low`, `.is-insufficient`); model `P.analysisModel()`; modules `js/coach-analysis-model.js`,
`js/coach-analysis.js`, `css/coach-analysis.css`.

## 8. Accessibility and language

| Control | Accessible name (French) |
|---|---|
| Player chip remove | `Retirer {NOM}` |
| Action pill | Action label with `aria-pressed`; disabled pills `{ACTION}, hors poste` |
| Dropdowns | `Période`, `Type de vue`, `Vues enregistrées` |
| Delete view | `Supprimer la vue {nom}` |
| Radar point | `{NOM}, {action}, {valeur}, {niveau}, {tendance}[, meilleur niveau]` (button) |
| Trend curve | `Évolution {action} : {mot}` (role `img`) |
| Bar | Role `img`, `Niveau {n} sur 100, repère à 60` |
| Tables | Captions (`Une ligne par joueur, une colonne par action` / `Valeurs par joueur et par action`), `scope` on headers |
| Best level | Hidden text `Meilleur niveau sur {ACTION}` |
| Radar detail, toasts | Polite live regions |

Touch targets at least 44 × 44 px, contrast at least 4.5 : 1 (`-94`); dialogs: focus trap, `Escape`, focus restored;
`prefers-reduced-motion`: transitions disabled (`-90`); radar points focusable with `Tab`, selected with `Enter` or
`Space`. Position codes (S, OH, MB, OPP, L), product names and statistic codes stay as in SYS-I18N-08.

Interface texts (French, exact); they come from the keys `analysis.*` (SYS-I18N-03):

| Group | Strings |
|---|---|
| Title | `Analyse · Joueurs × Actions` |
| Panes | `ÉQUIPE`, `ACTIONS`, `PÉRIODE`, `AFFICHAGE`, `VUES` |
| Team | `1 à 4 joueurs · même poste par défaut`, `postes mélangés autorisés`, `+ Ajouter`, `Comparer plusieurs postes`, `Postes mixtes`, `Aucun joueur`, `Choisir un joueur`, `Fermer`, `Tous`, `Indisponible`, `Maximum atteint`, `Autre poste` |
| Actions | `ATTAQUE`, `BLOC`, `DÉFENSE`, `SERVICE`, `PASSE`, `RÉCEPTION`, `Hors poste`, `Tout sélectionner`, `Tout désélectionner` |
| Period | `Set en cours`, `Match`, `Récent` |
| Display | `Barres`, `Radar`, `Tendance` |
| Views | `Vues enregistrées…`, `+ Enregistrer la sélection…`, `Nom de la vue`, `Enregistrer`, `Annuler`, `(modifiée)`, `Vue enregistrée.`, `Vue supprimée.`, `Huit vues enregistrées au maximum.`, starter views `Mes pointus`, `Réceptionneurs`, `Passeurs` |
| Toasts | `Quatre joueurs au maximum.`, `Autre poste : activez « Comparer plusieurs postes » pour les mélanger.`, `{n} joueur(s) retiré(s) : autre poste.` |
| Result | `COMPARAISON · {n} joueurs · {m} actions · {période}`, `équipe {valeur}`, `Ne participe pas`, `Données insuffisantes`, `n = {n}`, `échantillon faible`, `Meilleur niveau sur {ACTION}`, `Momentum : {flèche} {mot}` |
| Trend | `En hausse`, `Stable`, `En baisse`, `Insuffisant`, `Indisponible` |
| Level | `Au-dessus du repère`, `Dans le repère`, `Sous le repère` |
| Radar | `Le radar demande au moins 3 actions comparables`, `Revenir aux barres`, `Touchez un point pour afficher la valeur, la tendance et l’échantillon.`, `pas de donnée sur`, `Sans donnée pour ces joueurs (non affichées) :` |
| Notes | `Postes différents : les repères staff sont propres à chaque poste, la lecture d’une même barre n’est pas équivalente entre joueurs.` |
| Empty | `Aucun joueur choisi`, `Aucune action choisie`, `Joueur indisponible : pas d’indicateurs.` |
| Action bar | The messages of `-86`, `Ouvrir en Duel de poste →`, `Effacer la sélection` |

## 9. Acceptance and traceability

Nothing is implemented: every test below is planned. Test files follow the layout of the Coach View tests
(`tests/coach/`, `tests/unit/`, `tests/visual_baselines/`). The validated rendering is frozen like « Rallye Matrix »
(`tests/coach/test_matrix_baseline.py`, `tests/visual_baselines/rallye_matrix_v1.json`).

| Requirement | Verified by (planned) |
|---|---|
| `UI-COACH-ANALYSIS-01`, `-03`, `-04` | `tests/coach/test_analysis.py::test_page_tab_card_empty_state_and_shell_header`; `tests/coach/test_coach_home.py` extended for the card |
| `UI-COACH-ANALYSIS-02` | `tests/coach/test_analysis.py::test_page_writes_only_its_views_key` |
| `UI-COACH-ANALYSIS-05` | Manual: « Joueurs », PLAYER FOCUS and « Rallye Matrix » unchanged after the page is added (`tests/coach/test_coach_views.py`, `test_live_court.py`, `test_matrix.py` stay green) |
| `UI-COACH-ANALYSIS-06` to `-11` | `tests/coach/test_analysis.py::test_layout_breakpoints_pills_on_one_line_and_no_horizontal_scroll` (360, 390, 480, 560, 700, 820, 1000, 1180, 1500 px); `-11`: manual on the iPad mini once UI-COACH-GRID exists |
| `UI-COACH-ANALYSIS-12`, `-15`, `-16` | `tests/home/test_themes.py` extended (page in the four themes); `tests/unit/themes.test.js` (contrast of the page pairs) |
| `UI-COACH-ANALYSIS-13`, `-14` | `tests/coach/test_analysis_baseline.py` (computed colours); manual review that colour is never the only channel |
| `UI-COACH-ANALYSIS-17`, `-18`, `-20` | `tests/unit/coach-analysis-model.test.js` « players of the roster, position codes, status, action order, participation by position » |
| `UI-COACH-ANALYSIS-19`, `-28`, `-29` | `tests/unit/coach-analysis-model.test.js` « values equal the DOM-THRESHOLDS indicators, team value, no contacts gives not available » |
| `UI-COACH-ANALYSIS-21`, `-22` | `tests/unit/coach-analysis-model.test.js` « normalisation: reference at 60, clamping, fixed scale, thresholds from the preset » |
| `UI-COACH-ANALYSIS-23`, `-24`, `-25`, `-83` | `tests/unit/coach-analysis-model.test.js` « confidence states, trend rule and arrow / curve agreement from one series » |
| `UI-COACH-ANALYSIS-26` | `tests/unit/coach-analysis-model.test.js` « momentum band » (fixtures of UI-COACH-ROSTER) |
| `UI-COACH-ANALYSIS-27` | `tests/coach/test_analysis.py::test_period_changes_values_sample_header_and_keeps_display` |
| `UI-COACH-ANALYSIS-30`, `-62` to `-64` | `tests/unit/coach-analysis-model.test.js` « best level: ties within 3 points, normal samples first, dashed when low, none for a single player or insufficient data »; `tests/coach/test_analysis.py::test_best_frames_never_change_row_height` |
| `UI-COACH-ANALYSIS-31` to `-37`, `-42` | `tests/coach/test_analysis.py::test_team_selection_slots_same_position_rule_and_mixed_option` |
| `UI-COACH-ANALYSIS-38` to `-41` | `tests/coach/test_analysis.py::test_player_picker_tabs_reasons_focus_trap_and_escape` |
| `UI-COACH-ANALYSIS-43` to `-47` | `tests/coach/test_analysis.py::test_actions_bar_hors_poste_select_all_and_empty_states` |
| `UI-COACH-ANALYSIS-48` to `-51` | `tests/coach/test_analysis.py::test_options_period_and_display_keep_selection` |
| `UI-COACH-ANALYSIS-52` to `-59` | `tests/coach/test_analysis.py::test_views_starter_save_load_modified_delete_limit_and_reload` |
| `UI-COACH-ANALYSIS-60`, `-61`, `-65`, `-66` | `tests/coach/test_analysis.py::test_title_hero_legends_and_mixed_positions_note` |
| `UI-COACH-ANALYSIS-67` to `-71` | `tests/coach/test_analysis.py::test_bars_table_geometry_and_cell_states` (158 px columns, sticky name column, 1 to 4 players × 1 to 6 actions vertically centred) |
| `UI-COACH-ANALYSIS-72` to `-75` | `tests/coach/test_analysis.py::test_single_and_multi_player_rows_frames_and_non_participants` |
| `UI-COACH-ANALYSIS-76` to `-80` | `tests/coach/test_analysis.py::test_radar_axes_geometry_missing_data_detail_and_value_table` (radius of every point `nv / 100 · R`; dashed ring at 60) |
| `UI-COACH-ANALYSIS-81` to `-85` | `tests/coach/test_analysis.py::test_trend_curves_scale_windows_dashes_and_series` |
| `UI-COACH-ANALYSIS-86` to `-88` | `tests/coach/test_analysis.py::test_duel_entry_message_enabled_state_and_payload` |
| `UI-COACH-ANALYSIS-89` to `-93` | `tests/coach/test_analysis.py::test_live_update_keeps_selection_order_colours_and_positions`; `-90` reduced motion: same file; `-93`: manual with a stale live document |
| `UI-COACH-ANALYSIS-94`, `-95` | `tests/coach/test_analysis.py::test_accessible_names_targets_keyboard_and_live_regions` |
| `UI-COACH-ANALYSIS-96` | `tests/unit/i18n.test.js` (both dictionaries and every `analysis.*` key used); `tests/coach/test_analysis.py` in French by default |
| `UI-COACH-ANALYSIS-97`, `-98` | `tests/coach/test_analysis_baseline.py::test_analysis_matches_the_validated_baseline` against `tests/visual_baselines/coach_analysis_v1.json` (REF1 cells, v2 radar and curves, four themes; font-independent); the REF1 file is checked against its SHA-256 |
| `UI-COACH-ANALYSIS-99` | Manual: review of the headers of `js/coach-analysis*.js` and `css/coach-analysis.css` |

Test fixtures (minimum), planned in `tests/coach/test_analysis.py`:

1. Two opposites, attack / block / defence, all three displays; best levels attack → first opposite, block → second,
   defence → first (the demonstration case of REF1, rebuilt from a fixture match).
2. The same pair with `SERVICE` added where one has a low sample (n = 5): dashed hollow point, curve at reduced opacity,
   `échantillon faible`.
3. A single player in each display.
4. Four mixed players, one with no data and one who does not block, with all allowed actions: radar gap handling,
   notes and table scroll.
5. A position with fewer than three comparable actions in the radar: message and back button.
6. Periods `Match` and `Récent`.
7. Saving, reloading and deleting a view; saving the ninth view.
8. A tie within 3 points in a column (both framed) and a column with only low samples (dashed frame).
9. An unavailable player: cannot be added; momentum `Indisponible`.
10. Keyboard-only walk-through of the radar and the dialogs.

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-04 | First version on the spec template, from `volleylive_analysis_players_x_actions_spec.md` (working spec 1.0: validated baseline REF1 and extension v2): principles, criteria and prototype differences become requirements `-01` to `-99`; aligned with the official specs of `docs/specs/` (values, participation, samples, trend, position codes, header, tokens, storage); impact on REQ1, REQ2 and the official specs listed in §5. |
