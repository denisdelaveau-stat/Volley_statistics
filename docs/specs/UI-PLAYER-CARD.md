# UI-PLAYER-CARD — Player card optimisation: shared components and the unified player sheet

| Field | Value |
|---|---|
| Spec ID | `UI-PLAYER-CARD` |
| Status | Current |
| Version | 1.33 |
| Applies to | VolleyLive v1.28.0, build 246 and later |
| Last review | 2026-12-10 |
| Source of truth | `js/shared-player-model.js` (`VolleyPlayer`: model, catalogue, tiers), `js/shared-player-ui.js` (`VolleyPlayerUI`: role vocabulary, chip, card, counter strip, indicator tile, table, attack panels), `js/shared-score-gap.js` (`VolleyScoreGap`), `css/player-card.css` (role palette, blocks), `js/coach-sheet.js`, `js/coach-sheet-tabs.js` and `css/coach-sheet.css` (the player sheet), `settings.js` (tiers setting). Baseline measured on v1.28.0 build 226 (inventory `docs/VolleyLive_Interfaces_Joueur_Inventaire_v3.docx`). |
| Related specs | UI-COACH-LIVE, UI-COACH-ROSTER, UI-COACH-MATRIX, UI-COACH-SET-SUMMARY, UI-COACH-OPP, UI-COACH-HOME, UI-HOME, SYS-DATA, UI-CAPTURE, UI-SUBS, UI-SETLINEUP, UI-TEAMS, UI-REPORTS-GENERATION, UI-SPECTATOR-RANKING, UI-SPECTATOR-TIMELINE, DOM-STATS, DOM-THRESHOLDS, SYS-ARCH, SYS-DESIGN, SYS-I18N, SYS-PWA, SYS-QA; drafts UI-COACH-DUEL-NEXT, UI-COACH-ANALYSIS-NEXT, UI-SPECTATOR-FOLLOW |

## 1. Purpose

VolleyLive shows a player in 27 places (Coach View 12, capture 8, Teams 1, reports 4, Spectator View 2). Each place was built
with its own markup, its own CSS class and, for statistics, its own calculation. The result is eight role-chip classes, four
parallel calculations of the same figures, four rankings, and only two ways to reach a player's detail (and one of them opens
the wrong player for a substitute).

This spec replaces that with **five shared building blocks** (chip, card, counter strip, indicator tile, table), **one player
model** that computes every figure once, and **one player sheet**, the existing PLAYER FOCUS, opened by a tap on any player.
On the sheet the indicators of the player's position come in **one list**, with no tier, no fold and no setting: the position
decides which indicators are offered and in which order. (Until 1.17 they were ranked K1 / K2 / K3 and the coach could move
them in Réglages; that notion was removed on 2026-12-09. The Duel and LIVE COURT still use the default tiers of the model, 4.14.)
The spec is written for the coach, who reads a player in seconds at the bench, and for the developer, who must change a
figure or a look in one place.

## 2. Scope

- In scope: the player model; the shared UI building blocks and their size contracts; the player sheet (content, tabs,
  entry points, navigation); the vocabulary of roles and zones; the role palette; the export of the sheet; the retirement of
  the redundant elements; the tests that keep the duplicates from coming back.
- Out of scope: the volleyball rules and formulas themselves (DOM-STATS, DOM-THRESHOLDS stay normative); the capture input
  logic (UI-CAPTURE, UI-SUBS, UI-SETLINEUP: they only reuse the chip); the new player surfaces of the drafts (roster, duel,
  comparison, analysis, follow), which must reuse these blocks (2.3); accounts and sharing (SYS-SHARE).

### 2.1 Relationship with the official specs

| Official spec | Relationship |
|---|---|
| UI-COACH-LIVE | PLAYER FOCUS becomes the player sheet; the LIVE COURT card becomes the `compact` card; `-03`, `-09`, `-10`, `-13` to `-17` are kept and moved to the shared blocks. |
| UI-COACH-PLAYERS | The ranking stays as the `ranking` table; the player summary and « Voir le détail joueur » (`-03`, `-04`) are retired. |
| UI-COACH-MATRIX | Rows and cells are unchanged; the pop-up totals (`-11`) are replaced by a link to the sheet. |
| UI-COACH-OPP | The page disappears: its content that is not already in a tile of « Indicateurs » becomes the tab « Attaque » of the sheet (4.16, decision D2). |
| DOM-STATS, DOM-THRESHOLDS | Unchanged and normative; the model implements them once. |
| SYS-DESIGN | `SYS-DESIGN-02` (role palette) is implemented once; `-04` (44 px) and `-08` (never colour alone) are tested on the family. |

### 2.2 Impact on official specs

These specs change in the same commit as the code that implements this spec (README convention).

| Spec | Change |
|---|---|
| UI-COACH-LIVE | `-03`, `-09`: the card and the sheet header use the shared card; `-07`: the tap opens the sheet on its « Indicateurs » section; `-08`: ‹ › follow the list of origin; `-10`: the four panels become the indicator tiles of tiers K1 to K3, SERVICE added; new period selector. |
| UI-HOME | New card « Indicateurs de la fiche joueur » in Settings (`UI-HOME-10` to `-15` family); a limited exception to REQ1, see 4.14. |
| SYS-DATA | New key `volleyLive.playerTiers.v1` (4.14). |
| UI-COACH-PLAYERS | Retire `-03`, `-04`, `-06` and the « Known gap » note; `-01`, `-02`, `-05` kept; a row opens the sheet. |
| UI-COACH-MATRIX | `-02`: player label opens the sheet; `-11`: pop-up without totals, with « Ouvrir la fiche ». |
| UI-COACH-SET-SUMMARY | The « Joueurs » table uses the `summary` preset; rows open the sheet. `-14`: the score-gap chart is drawn by the shared component `VolleyScoreGap` (`-149`), which the tab « Impact » also calls. |
| UI-COACH-OPP | Retired when the sheet ships (`-158`): the page, `js/coach-attack.js` and `css/coach-attack.css` go; `-08`, `-09`, `-14`, `-23` to `-25`, `-28` move to the tab « Attaque »; `-05` to `-07`, `-10` to `-13`, `-27` are not carried over (`-152`); `VolleyAttackShare` stays as the source of the rows. |
| UI-COACH-HOME | The « Part & efficacité » card is removed (`-03`, `-05`, `-12`, the snapshots and the « No OPP in the roster » state): the grid has at most seven cards. |
| UI-REPORTS-GENERATION | `-21`: the exported sheet uses the model; button « Exporter la fiche » in the sheet. |
| UI-SPECTATOR-RANKING, UI-SPECTATOR-TIMELINE | Rows and avatars use the `spectator` preset and the chip. |
| SYS-DESIGN | `-02` states that `spectator.css` no longer declares the role palette; new section for the size classes of the family. |
| SYS-I18N | New `player.*` keys (roles, zone, tabs, periods, actions). |
| SYS-ARCH | New namespaces `VolleyPlayer`, `VolleyPlayerUI` (`SYS-ARCH-05`) and load order of section 7.1. |
| SYS-PWA, SYS-QA | New files in the precache and the source manifest; new test families (section 9). |
| DOM-STATS | One definition of each player figure, named as in 4.2. |

### 2.3 Relationship with the drafts in `TO_DO/`

| Draft | Rule |
|---|---|
| UI-COACH-ROSTER | Its « player page » (`-73`, `-74`) is this sheet; its cards and list use the chip, the `compact` card and the `ranking` table. No second player page. |
| UI-COACH-DUEL | Two sheets side by side with the same blocks and indicators; the « Comparer » action of the sheet leads to it. |
| UI-COACH-COMPARE (archived) | Held the indicator catalogue per position; the catalogue is now owned by 4.14 of this spec (`VolleyPlayer.metrics`, `tiers`, `defaultTiers`). Its « swap » of metrics was dropped: the tier setting of 4.14 replaces it. |
| UI-COACH-ANALYSIS | A multi-player view; every player is a chip that opens the sheet. Needs a decision against REQ2. |
| UI-SPECTATOR-FOLLOW | The spectator detail card is a reduced variant of the sheet using the same model and chip. |

## 3. Definitions

- **Player sheet** (« fiche joueur »): the single full-screen view of one player; today PLAYER FOCUS (`UI-COACH-LIVE`).
- **Chip**: the role-coloured mark of a player (number, optionally name, role, zone).
- **Card**: a chip plus status and figures in a bounded box.
- **Player model**: the pure module that returns every player figure for a scope.
- **Scope**: the period of the figures: « SET n », « MATCH », « 10 DERNIERS ».
- **Zone**: the court position 1 to 6 (today « Poste n » or « Pn »). **Role**: S, OH, MB, OPP, L.
- Shared terms (rally, side-out, line-up) are in the glossary of `docs/specs/README.md`.

## 4. Requirements

### 4.1 Principles

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-01` | The Coach View, the Spectator View and the reports show a player only through the five shared blocks (chip, card, counter strip, indicator tile, table) and, in the Coach View, the player sheet; the capture and Teams screens reuse the chip tokens. | Inventory: 27 places, 8 chip classes |
| `UI-PLAYER-CARD-02` | A tap on a player's chip, card or row opens the sheet of that player at every entry point of 4.10; the capture screens, which choose the author of an action, are excepted. | Inventory: 2 entries today |
| `UI-PLAYER-CARD-03` | The sheet has a fixed content and layout; the period and the tab are the only choices at the bench and are not a configuration; there is no setting of the indicators anywhere (REQ1). | REQ1, REQ2 |
| `UI-PLAYER-CARD-04` | No module outside the player model computes a player's points, errors, efficiencies, status, trend or last results; screens display the model's values. | SYS-ARCH-08, -09 |
| `UI-PLAYER-CARD-05` | No module defines a role colour, a role label or a role-chip style other than the shared ones of 4.3 and 4.4. | SYS-DESIGN-02 |
| `UI-PLAYER-CARD-06` | A change to the definition of a player figure is made once, in the model, and its spec (DOM-STATS, DOM-THRESHOLDS) is updated in the same commit. | README: as built |

### 4.2 Player model

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-07` | `js/shared-player-model.js` exposes `window.VolleyPlayer`, a pure module (no DOM, no storage) loaded after `js/shared-domain.js` on `index.html` and `spectator.html` and unit-tested in Node. | SYS-ARCH-03, -09 |
| `UI-PLAYER-CARD-08` | `VolleyPlayer.identity(source, number)` returns the number, the name, the role code (S, OH, MB, OPP, L), the role colour key, the zone (1 to 6 or null) and the presence (`court`, `bench`, `libero`, `out`) at the current rally. | DOM-ROTATION, DOM-LIBERO |
| `UI-PLAYER-CARD-09` | `VolleyPlayer.stats(source, number, scope)` returns the figures of the scope `{kind:'set', set:n}`, `{kind:'match'}` or `{kind:'last10'}` (« SET n », « MATCH », « 10 DERNIERS »); `source` is the Coach or Spectator data built by `statistics/adapter.js`. | SYS-ARCH-10 |
| `UI-PLAYER-CARD-10` | It works for every roster number, including a substitute and the libero; a player without action has zero counts and sample states, never an error. | Inventory M2 |
| `UI-PLAYER-CARD-11` | The figures are: points, errors, delta, attack (attempts, kills, errors, blocked, `efficiency`, `netEfficiency`), block (blocks, sets, blocks per set), reception, serve and defence, each with its `sample` state. | DOM-STATS-11; DOM-THRESHOLDS-01 to -04, -10 |
| `UI-PLAYER-CARD-12` | The attack efficiency of DOM-THRESHOLDS-01 is exposed as `efficiency` and the efficiency that also counts blocked attacks (UI-COACH-OPP) as `netEfficiency`; screens label them « Efficacité » and « Efficacité nette ». | Inventory: same word, two definitions |
| `UI-PLAYER-CARD-13` | The status `good`, `watch` or `difficulty` is computed once and exposed as `status`; grey (`neutral`) below the sample. | DOM-STATS-12; UI-COACH-LIVE-16, -17 |
| `UI-PLAYER-CARD-14` | The trend of each skill (last 5 contacts against the mean of the ones before, beyond the noise: DOM-STATS-13) is computed once and is the only trend of the application; any other measure (momentum of UI-COACH-ROSTER) is derived from it or is a distinct named measure. | DOM-STATS-13; UI-COACH-LIVE-14 |
| `UI-PLAYER-CARD-15` | `lastFive[skill]` returns the five latest results, oldest to newest (point, neutral, error). | UI-COACH-LIVE-10, -15 |
| `UI-PLAYER-CARD-16` | `curve[skill]` returns the series of the chart, or `null` with a reason when the contacts are not in the document. | UI-COACH-LIVE-11, -13 |
| `UI-PLAYER-CARD-17` | The model also returns `perRotation` and `perPhase` (UI-COACH-OPP), `perSet` (actions, points, errors), `rallies` (state per rally as UI-COACH-MATRIX-04), `lastAttacks`, `substitutions` (in, out, set, score) and, when the source carries the data, `zones` and `pressure` (4.16). | UI-COACH-OPP; UI-COACH-MATRIX |
| `UI-PLAYER-CARD-18` | The results are plain frozen data, deterministic for the same input, and memoised per source, number and scope until the events change. | SYS-ARCH-08 |
| `UI-PLAYER-CARD-19` | A figure that is not available is `null` with a `reason` code, never `NaN`, `0` or an empty string; the screens show « NA » with the reason. | UI-COACH-LIVE-11 |

### 4.3 Identity and vocabulary

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-20` | One role vocabulary in every screen, from `js/shared-player-ui.js` (`roleShort`, `roleLong`) and the keys `player.roleShort.<code>` and `player.roleLong.<code>` (codes S, OH, MB, OPP, L). Chip code: French « Pa », « R4 », « C », « Po », « L », English « S », « OH », « MB », « OPP », « L ». Long label: French « Passeur », « R4 », « Central », « Pointu », « Libero », English « Setter », « OH », « MB », « OPP », « Libero ». `SET`, `SETTER` and `LIB` are retired from the interface; the data keeps its codes (`VolleyDomain.ROLE_CODES`, the `playerRole` of the events). | Inventory M7; decision D6 |
| `UI-PLAYER-CARD-21` | The long role label is in the neutral masculine form in French (no « Centrale », « Pointue »); two positions never share a chip code (« P » for both Passeur and Pointu was refused: colour alone would tell them apart). | Decision D6; SYS-DESIGN-08 |
| `UI-PLAYER-CARD-22` | « Poste » always means the role; the court position is « Zone n » (`player.zone`): PLAYER FOCUS, the court cards, the substitution sheet and the set line-up sheet. « P1 » to « P6 » keep their meaning of setter rotation. | Inventory M7; decision D6 |
| `UI-PLAYER-CARD-23` | The role palette `--role-<name>`, `--role-<name>-surface` and `--role-<name>-text` (opp, setter, oh, mb, libero) is declared once in `css/player-card.css`, loaded by `index.html` and `spectator.html`, and overridden per theme in `css/themes.css`; `css/index-theme.css` and `spectator.css` no longer declare it (`index-theme.css` holds the capture layout, which the Spectator View cannot load). | SYS-DESIGN-02, -09 |
| `UI-PLAYER-CARD-24` | Status colours (good, watch, difficulty, neutral) come from the existing status tokens; no hexadecimal colour is written in the shared blocks. | SYS-DESIGN-09 |
| `UI-PLAYER-CARD-25` | A role or a status is never given by colour alone: the chip shows the role code, the card shows the status word. | SYS-DESIGN-08 |

### 4.4 Chip

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-26` | `VolleyPlayerUI.chip(player, options)` returns the chip; the variants are `xs` (30 px circle), `sm` (40 px), `md` (48 px) and `lg` (64 px); the options are `name`, `role`, `zone`, `status`. | Inventory: 30, 34, 40, 45, 52, 62 px today |
| `UI-PLAYER-CARD-27` | The chip always shows the jersey number in the role colour with the `--role-<code>-text` colour; the number is at least 12 px in `xs`, 16 px in `sm`, 18 px in `md`, 24 px in `lg`. | SYS-DESIGN-03 |
| `UI-PLAYER-CARD-28` | When space is short the optional parts leave in this order: zone, role label, name; the number never leaves. | Content adaptation |
| `UI-PLAYER-CARD-29` | Numbers use tabular numerals and two-digit numbers never truncate. | Readability |
| `UI-PLAYER-CARD-30` | The eight former classes (`.coach-player-dot`, `.live-role`, `.mx-bubble`, `.ss-bubble`, `.at-badge`, `.avatar`, `.runtime-role-*`, `.tm-role-pill`) are aliases of the chip for one release, then removed. | Migration |
| `UI-PLAYER-CARD-31` | The libero uses `--role-L`; the opponent tile « A » stays black. | SYS-DESIGN-09 |
| `UI-PLAYER-CARD-32` | When a chip opens the sheet, its hit area is at least 44 × 44 px, padding included. | SYS-DESIGN-04 |

### 4.5 Card

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-33` | `VolleyPlayerUI.card(player, stats, {variant})` has three variants: `tile` (capture), `compact` (LIVE COURT) and `header` (player sheet). | Inventory C3, C4, K1 |
| `UI-PLAYER-CARD-34` | The `compact` card is 230 × 169 px from 1133 px of width and 183 × 169 px below (a fixed width and a reserved height, so that the six cards are identical); it shows the role chip before the number, the name in small (12 px, up to two lines in a reserved height, never cut), the status border, the trend arrow (42 × 42 px), the counter strip and, on one line in small, the other K1 indicators of the position (`VolleyPlayer.tiers`, without the indicator already in the third cell of the strip). Changed in 1.6 and 1.7 (product owner): no alert strip, no zone badge (the zone stays in `data-position`). | UI-COACH-LIVE-03, -04; product decisions of 2026-12-06 |
| `UI-PLAYER-CARD-35` | The `header` card is 279 × 272 px (at least 250 × 272 px in portrait); it shows the role chip before the number, the name (18 px), an alert zone of 48 px always reserved (the indicator name, without its value), and the counter strip; no zone, no status pill (product decision of 2026-12-06), no trend arrow: the trend of the player on the sheet is the momentum band under the card (`-163`). | UI-COACH-LIVE-09, -16 |
| `UI-PLAYER-CARD-36` | The `tile` is at least 83 × 78 px on a 390 px wide phone, with number at least 29 px, role at least 12 px and name at least 11 px (9 px today). | Inventory K1 |
| `UI-PLAYER-CARD-37` | A card never overflows: it drops the zone label, the role label and the alert text before it reduces the number and the name; all cards of one family have the same size. | UI-COACH-LIVE-16 |
| `UI-PLAYER-CARD-38` | The border (and the alert zone of the `header` card) take the status colour; « Bon » is green only with 5 or more actions of the main skill. On the `compact` card, a problem is shown without text: the indicator it is about (`causeMetric` of the model: the indicator of the alert, else the main indicator) is written in the status colour (orange, red), in the third cell of the counter strip or in the line of indicators; the `header` card keeps its alert zone. | UI-COACH-LIVE-16; product decision of 2026-12-06 |
| `UI-PLAYER-CARD-39` | A card that opens the sheet is one button labelled « Ouvrir Player Focus pour {name} », opened by Enter and Space, with a visible focus ring. | UI-COACH-LIVE-12; SYS-DESIGN-04 |

### 4.6 Counter strip

The counter strip is the band of three figures of the cards (PTS, ERR and the main indicator); it is not the set of indicators, which are the tiles of 4.7 and 4.14.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-40` | `VolleyPlayerUI.counterStrip(stats, {size})` shows PTS, ERR and the main indicator of the position in three cells: EFF when the main skill is the attack, else the short name and the value of that indicator (libero « REC », setter « PAS », or « DEF »); the label is at least 11 px and the value 20 px (`compact`) or 26 px (`header`). | Inventory: labels 10 px today; product owner, 2026-12-10 |
| `UI-PLAYER-CARD-41` | EFF is a signed whole percent (« +21% ») and « NA » below the sample; no « ≈ ». The third figure of a non-attacker is the same value as its tile. | UI-COACH-LIVE-03 |
| `UI-PLAYER-CARD-42` | The strip is 41 px high in `compact` and 59 px in `header`; its width follows the card. | Inventory C3, C4 |

### 4.7 Indicator tile

An indicator is one figure of the catalogue of 4.14 (attack efficiency, reception quality, …). The tile is the single component that shows it, in two sizes: the full tile (with the curve) for the performance indicators and the compact tile for the workload indicators.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-43` | `VolleyPlayerUI.indicatorTile(stats, metricId, {tier})` draws one indicator of the catalogue of 4.14, SERVICE included; the indicators offered follow the position (DOM-THRESHOLDS, UI-COACH-COMPARE (archived)), and a skill not evaluated for the position is not offered. | Inventory M3 |
| `UI-PLAYER-CARD-44` | A full tile shows the value coloured by status, the raw counts (with the low-sample « ! » of `-122`), the trend, the counters, the 5 latest results and the curve as UI-COACH-LIVE-10, -13, -14 and -15 state; a compact tile shows the value, the status, the raw counts and the trend. The Duel keeps its own K1 / K2 / K3 tiles and rows (4.15). | UI-COACH-LIVE |
| `UI-PLAYER-CARD-45` | The SERVICE tile shows services, aces and errors; its value is (aces − errors) / services, coloured by the serve rule of the position (DOM-THRESHOLDS-14), neutral for the libero. | DOM-THRESHOLDS-14 |
| `UI-PLAYER-CARD-173` | No text of a tile is cut: the headline, the status, the raw counts and the title wrap on a second line. | Readability; product owner, 2026-12-10 |
| `UI-PLAYER-CARD-174` | Every tile, the block included, follows the period: blocks per set are the blocks of the period over the sets of the period, written « 1 bloc · 1 set » in the singular. | DOM-THRESHOLDS-02 |
| `UI-PLAYER-CARD-176` | **Set quality** (« PASSE ») = sets recorded perfect or positive / sets followed by an attack × 100; a fault is a ✕, any other quality is in play. When no set of the period says its quality (no grade and no ✓), the indicator is « NA », never 0 %. Its five latest results and its trend read the same grading. | Product owner, 2026-12-10 |
| `UI-PLAYER-CARD-177` | Wording and numbers of the sheet: actions are named in the language (« Passe », « Réception »…), never by their identifier; decimals take the separator of the language (« 0,40/set »); aces and errors agree in number (« 1 ace · 0 erreur », « 3 aces · 2 erreurs »); the texts use the generic masculine (« joueur », « attaquants »). | Product owner, 2026-12-10 |
| `UI-PLAYER-CARD-46` | In the right column of the sheet (873 px wide at 1180 × 820) the indicators are one grid of three columns; a full tile is at least 200 px high with a curve at least 56 px high, a compact tile is lower. Minimum tile width 200 px. | Inventory C5; mock-up |
| `UI-PLAYER-CARD-47` | Below 700 px of content width the grid has two columns; below 540 px one column. | SYS-DESIGN-05 |
| `UI-PLAYER-CARD-48` | Counter labels and notes are at least 11 px (9 to 10 px today). | Inventory C5 |

### 4.8 Table

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-49` | `VolleyPlayerUI.table(rows, {preset})` has the presets `ranking` (rank, chip, role, delta), `summary` (chip, role, points, errors, receptions), `report` (full columns, standalone export) and `spectator` (rank, name, category value). | Inventory: 4 tables |
| `UI-PLAYER-CARD-50` | A row that opens the sheet is at least 44 px high (43 px today in « Joueurs »); a non-interactive row is at least 36 px high. | SYS-DESIGN-04 |
| `UI-PLAYER-CARD-51` | The sort criterion is written in the header (for example « Classement par delta ») and the rule note « Classement explicable… » is kept. | UI-COACH-PLAYERS-02 |
| `UI-PLAYER-CARD-52` | Ties are broken by points, then by jersey number. | UI-COACH-MATRIX-06 |
| `UI-PLAYER-CARD-53` | The « Joueurs » table of the Synthèse and the « Joueurs » table of the report use the `summary` and `report` presets; no table keeps its own markup. | Inventory S5 |
| `UI-PLAYER-CARD-54` | The Spectator ranking keeps its categories (Highlight, Lowlight, Delta) through the `spectator` preset. | UI-SPECTATOR-RANKING |
| `UI-PLAYER-CARD-55` | The `report` preset works without the application CSS: the exported report keeps its own print style. | UI-REPORTS-GENERATION |

### 4.9 Player sheet

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-56` | The sheet is the PLAYER FOCUS view; the product name stays in English in both languages. | UI-COACH-LIVE-12 |
| `UI-PLAYER-CARD-57` | `VolleyCoach.openPlayer(number, {origin, scope, tab})` opens the sheet; `origin` is the screen to return to. | `coach.js` `focusOrigin` |
| `UI-PLAYER-CARD-58` | The sheet opens on the requested player and never on another one; it works for a substitute and the libero. | Inventory M2 (verified: #1 opens #02) |
| `UI-PLAYER-CARD-59` | ‹ and › move through the list the sheet was opened from: the six players on court from LIVE COURT, the filtered list from « Joueurs », the roster by jersey number otherwise. | Inventory M2 |
| `UI-PLAYER-CARD-60` | The header holds the `header` card, the zone mini-court and the period selector « SET n », « MATCH », « 10 DERNIERS » (default: the set in progress); a second tap on « SET n » opens the list of the sets (« SET 1 », « SET 2 »…) and the chosen set becomes the period of the whole sheet: the indicators, the header card, « Attaque » (rotations, phases, zones, pressure) and « Impact » all read it; only « Match », the summary of every set, ignores it; the choice is forgotten when another player is opened from outside the sheet. | Inventory M4 |
| `UI-PLAYER-CARD-61` | The sheet works like the other pages of the Coach View: it opens with the **tab bar of the Coach View** on top (home, the pages, and « PLAYER FOCUS » active) and the same gradient background; the brand header, the « Vue coach > Joueur » button, the score, the rotation and the phase are not shown. Under the tab bar: « ← Terrain », ‹ ›, the period and « Comparer » / « Exporter », as thin rounded buttons (28 px, as in « Équipe »). Under the indicators come the sections of the position, **always open**, one above the other, with no tab buttons, in this order: « Attaque » (OPP, OH, MB), « Distribution » (setter), « Réception » (libero, OH), « Service » (all but the libero), « Impact » and « Match » (4.16). An entry point that asks for a part (`-72`, `-73`, `-75`) scrolls to it. The tab bar and the line of the title are frozen at the top (UI-COACH-16) and the left column (header card, momentum band and mini-court) stays fixed under them while the rest scrolls. | UI-COACH-LIVE-01 (changed: the sheet may scroll below the indicators) |
| `UI-PLAYER-CARD-62` | The section « Indicateurs » replaces the tab « Compétences », the four fixed panels and, until 1.17, the sections K1, K2 and K3: it shows the indicator tiles of 4.7 for the indicators of 4.14. | 4.7, 4.14 |
| `UI-PLAYER-CARD-63` | Reworded in 0.5: « Impact » (former « Rallyes ») shows the score-gap curve with the player's rallies and his row of the Rallye Matrix (`-140` to `-150`); the per-indicator « 5 DERNIERS » stay in the tiles because they measure contacts, not rallies. | UI-COACH-MATRIX-04; 4.16 |
| `UI-PLAYER-CARD-64` | Reworded in 0.5: « Attaque » shows the sections of `-151` to `-157` and repeats no figure of the tiles of « Indicateurs ». | UI-COACH-OPP; decision D2; 4.16 |
| `UI-PLAYER-CARD-65` | « Match » shows the table per set (actions, points, errors) and the substitutions (in, out, set, score). Changed in 1.3 (product owner): no list of the player's actions. | Inventory M5; product decision of 2026-12-06 |
| `UI-PLAYER-CARD-66` | The header actions are « Exporter la fiche » (4.11), « Comparer » (when UI-COACH-DUEL is implemented) and « ← Retour » to the origin. | Inventory M6 |
| `UI-PLAYER-CARD-67` | Without a match the sheet shows the empty variant (« NA » card and panels) as today. | UI-COACH-LIVE |
| `UI-PLAYER-CARD-68` | Opening pushes the `#player-focus` history state; going back restores the origin with its scroll and selection. | UI-COACH-HOME-05 |
| `UI-PLAYER-CARD-69` | A phone held in portrait shows the rotate message (SYS-DESIGN-05); on an iPad in portrait the header sits above the tabs. | SYS-DESIGN-05 |

### 4.10 Entry points

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-70` | A LIVE COURT card opens the sheet on its « Indicateurs » section. | UI-COACH-LIVE-07 |
| `UI-PLAYER-CARD-71` | A card of « Équipe » (formerly a row of « Joueurs ») selects the player; « Fiche joueur » of the action panel opens the sheet on its « Indicateurs » section (UI-COACH-ROSTER-12, `-13`); the summary panel is retired (4.12). | UI-COACH-ROSTER; decision D3 |
| `UI-PLAYER-CARD-72` | The player label of a Rallye Matrix row opens the sheet at « Impact »; the cell pop-up offers « Ouvrir la fiche ». | UI-COACH-MATRIX-02, -11 |
| `UI-PLAYER-CARD-73` | A row of the Synthèse « Joueurs » table opens the sheet at « Match ». | Inventory M1 |
| `UI-PLAYER-CARD-74` | A chip of « Organisation actuelle » (Vue coach, Rotations) opens the sheet on its « Indicateurs » section. | Inventory M1 |
| `UI-PLAYER-CARD-75` | A player named in Alertes (« #6 pour #11 ») is a link that opens the sheet at « Match ». | UI-COACH-INSIGHTS |
| `UI-PLAYER-CARD-175` | A row of « Classement » opens the sheet on its « Indicateurs » section (UI-COACH-RANKING-07). | UI-COACH-RANKING |
| `UI-PLAYER-CARD-76` | Retired in 0.5: the home card « Part & efficacité » is removed (2.2); the tab « Attaque » is reached from the sheet only. | UI-COACH-HOME-05; decision D2 |
| `UI-PLAYER-CARD-77` | The reports dialog chooses a player and exports; it does not navigate. | UI-REPORTS-GENERATION-23 |
| `UI-PLAYER-CARD-78` | The Spectator View keeps its own surfaces: the timeline avatar and the ranking rows use the chip and the `spectator` preset; a spectator detail belongs to UI-SPECTATOR-FOLLOW. | 2.3 |
| `UI-PLAYER-CARD-79` | The capture screens and Teams use the chip tokens only and never open the sheet. | 4.1 |

### 4.11 Export

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-80` | « Exporter la fiche » exports the sheet's player for the active scope; the exported figures equal the on-screen ones. | UI-REPORTS-GENERATION-21 |
| `UI-PLAYER-CARD-81` | The exported file contains only that player's data and keeps its own print style. | UI-REPORTS-GENERATION-21 |

### 4.12 Retirements and migration

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-82` | The summary of « Joueurs » (three skill cards, participation, contribution and the two buttons) is retired when the sheet ships. | Inventory S2, S3 |
| `UI-PLAYER-CARD-83` | The Rallye Matrix pop-up keeps the state of the cell and the player's actions in the rally and drops the three totals. | Inventory S4 |
| `UI-PLAYER-CARD-84` | `renderDetail` in `js/coach-players.js` is removed. | UI-COACH-PLAYERS known gap |
| `UI-PLAYER-CARD-85` | Reworded in 0.5: the « Part & efficacité » page does not survive as a zoom; it is removed with its home card when the sheet ships (`-158`). | Decision D2 (accepted) |
| `UI-PLAYER-CARD-86` | Each retired class or function is listed in `tests/unit/player-ui.test.js` (« retired player surfaces do not come back »), which fails when it comes back. | Maintainability |

### 4.13 Quality

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-87` | A test scans `js/` and the CSS and fails when a role chip class or a role colour appears outside the shared files. | `UI-PLAYER-CARD-05` |
| `UI-PLAYER-CARD-88` | The model has Node unit tests on the test match: counts per scope, a substitute, the libero, missing contacts, determinism. | SYS-QA |
| `UI-PLAYER-CARD-89` | A consistency test checks that, for every player of the test match, LIVE COURT, the sheet, « Joueurs », the Synthèse table, the report table, the exported sheet and the Spectator ranking show the model's values. | Inventory: 4 calculations |
| `UI-PLAYER-CARD-90` | A size test measures every interactive element of the family: at least 44 × 44 px, text at least 11 px for labels and 13 px for names and values, on iPad landscape, iPad portrait, iPad mini landscape and iPhone. | SYS-DESIGN-04; UI-COACH-OPP-21 |
| `UI-PLAYER-CARD-91` | Visual baselines freeze each variant in the four themes (Nuit, Carbone, Clair, Intense), after `tests/coach/test_matrix_baseline.py`; colours and sizes are compared exactly, except the height of a tile whose text wraps with the fonts of the machine (a tolerance of 3 px). | SYS-DESIGN-09 |
| `UI-PLAYER-CARD-92` | The family is keyboard-operable in reading order and honours `prefers-reduced-motion`. | SYS-DESIGN-06 |
| `UI-PLAYER-CARD-93` | Opening the sheet and switching a tab render within 100 ms on the test match in the browser tests (threshold to confirm). | Performance budget |
| `UI-PLAYER-CARD-94` | The new files are in the `sw.js` precache and in `SOURCE_MANIFEST_v1.28.0.txt`, and the build counter is bumped. | SYS-PWA |
| `UI-PLAYER-CARD-95` | Every text comes from `player.*` keys with the same key set in French and English. | SYS-I18N |
| `UI-PLAYER-CARD-96` | Each new module names its spec in its header (`Spec: docs/specs/UI-PLAYER-CARD.md`) and its globals are declared in `eslint.config.js`. | README; SYS-ARCH-04, -05 |

### 4.14 Indicators of the sheet (formerly tiers K1, K2, K3)

The sheet shows the indicators of the player's position in **one section « Indicateurs »**: one title, the position (« poste C »),
the number of indicators, and one grid of tiles. There is no tier, no fold and no setting. The catalogue is the one of
UI-COACH-COMPARE (archived) (4.3 there): `attackEfficiency`, `receptionQuality`, `defenceQuality`, `serveEffectiveness`, `blockImpact`,
`setQuality`, `attackOnSets`, `attackInvolvement` (`receptionStability`, « RÉGULARITÉ », is not an indicator of the sheet: retired on 2026-12-06 by the product owner).

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-97` | Every indicator offered for the player's position is in the section « Indicateurs »; none can be hidden, moved or folded, in the sheet or in Réglages (which has no card for it). | Decision of 2026-12-09 (replaces D9) |
| `UI-PLAYER-CARD-98` | The section « Indicateurs » is always shown, is never folded and is the first section under the header; its title does not contain « K1 », « K2 » or « K3 ». | Decision of 2026-12-09 |
| `UI-PLAYER-CARD-99` | Every indicator offered is a full tile with its curve: for the involvement (« Implication », the share of the team attacks that the player takes) the tile has **two curves** accumulated rally after rally over the latest 12 rallies where his team attacked while he was on court: a solid one for the first intention (the first attack of the rally, after the reception and the set) and a dashed one for all the attacks (long rallies, later balls), with the legend « 1re intention » / « Total des attaques », in two colours that stand out (cyan and magenta) on the tile and on the evolution card; the figure of the tile is the share of all the attacks; the indicators not offered for the position but with actions (`-103`) are compact tiles. The indicator « Sollicitation » (`defensiveInvolvement`) was removed on 2026-12-09 (product owner). | Product decision of 2026-12-09 |
| `UI-PLAYER-CARD-100` | The section has no title bar: the grid of tiles starts at the top of the right column, aligned with the header card (no « Indicateurs », no position, no count). | Decision of 2026-12-09 |
| `UI-PLAYER-CARD-101` | The alert zone and the counter strip of the header stay outside the section and always visible. | UI-COACH-LIVE-16 |
| `UI-PLAYER-CARD-102` | The order of the indicators is the order of `VolleyPlayer.indicators(position)`: the order of the default table below, the main indicator of the position first. | Predictability |
| `UI-PLAYER-CARD-103` | An indicator not offered for the position (for example attack for a libero) is not in the list; when the player has recorded actions of that skill, it is added at the end as a compact tile: « N/A » in grey with its raw counts when DOM-THRESHOLDS has no rule for the position, coloured by its rule when it has one (a middle blocker who receives, `mbWhenReceiving`). The model exposes `offered` and `evaluated` (offered or ruled). | DOM-THRESHOLDS-11, DOM-THRESHOLDS reception rule |
| `UI-PLAYER-CARD-104` | When an alert of the header concerns an indicator, its tile is highlighted (border in the status colour). | UI-COACH-LIVE-04 |
| `UI-PLAYER-CARD-105` | `VolleyPlayer.indicators(position)` is the only place that gives the list of the sheet; no indicator list is written in a screen module. | Single source |
| `UI-PLAYER-CARD-106` | The table below is the default order per position, kept in one place in the model and validated with the coach (decision D9, kept as the base of the list). The columns are the former tiers: the Duel and LIVE COURT still read them through `VolleyPlayer.tiers(position)` (`-107`). The libero, who does not serve, has no serve indicator. | UI-COACH-COMPARE (archived) position matrix; FIVB 19.3 |

| Position | First group (former K1) | Second group (former K2) | Third group (former K3) | Main indicator |
|---|---|---|---|---|
| OH (réceptionneur-attaquant) | `attackEfficiency`, `receptionQuality`, `defenceQuality` | `serveEffectiveness`, `blockImpact`, `attackInvolvement` | — | `attackEfficiency` |
| OPP (pointu) | `attackEfficiency`, `blockImpact`, `serveEffectiveness` | `defenceQuality`, `attackInvolvement` | `receptionQuality` | `attackEfficiency` |
| MB (central) | `attackEfficiency`, `blockImpact` | `serveEffectiveness`, `attackInvolvement` | `defenceQuality` | `attackEfficiency` |
| S (passeur) | `setQuality`, `attackOnSets`, `defenceQuality` | `serveEffectiveness`, `blockImpact` | `attackEfficiency`, `receptionQuality` | `setQuality` |
| L (libéro) | `receptionQuality`, `defenceQuality` | — | — | `receptionQuality` |

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-107` | `VolleyPlayer.tiers(position)` returns the three ordered lists of the table above, with no coach assignment; only the Duel (4.15) and LIVE COURT read it. | Single source |
| `UI-PLAYER-CARD-108` to `-116`, `-118`, `-119` | Retired on 2026-12-09 (product owner): the setting of the tiers in Réglages, its validation, its reset buttons, its preview and its texts are gone. | Decision of 2026-12-09 |
| `UI-PLAYER-CARD-114` | The key `volleyLive.playerTiers.v1` is no longer written; a copy left on a device is deleted when the Coach View loads (`js/coach-nav.js`). | SYS-DATA |
| `UI-PLAYER-CARD-117` | `tests/coach/test_player_sheet.py::test_export_the_sheet_holds_this_player_only` |
| `UI-PLAYER-CARD-120` | The sheet is rendered from `VolleyPlayer.indicators` only. | UI-PLAYER-CARD-04 |
| `UI-PLAYER-CARD-121` | Every indicator tile shows each piece of information on a single line, always in the same order (label, value, status, raw counts, 5 latest results); nothing is cut: an overlong headline, status, counts line or title wraps (`-173`). | Decision of 2026-12-04, changed on 2026-12-10 |
| `UI-PLAYER-CARD-122` | A low sample (DOM-THRESHOLDS-10) is shown only by a red circled « ! » placed on the line of the raw counts, against its inner edge; a standard sample shows nothing, and no sentence such as « Échantillon standard » or « Échantillon faible » is written on the tile. | Decision of 2026-12-04 |
| `UI-PLAYER-CARD-123` | The « ! » carries the accessible name « Échantillon faible » (`aria-label`, tooltip on touch and hover); it is at least 13 px wide and its presence never changes the height of the line, so both sides of a comparison stay aligned. | SYS-DESIGN-08 |
| `UI-PLAYER-CARD-124` | The legend « 5 DERNIERS (ancien → récent) » is not written on the tile: the five marks are read oldest to newest, and the legend is in the tooltip of the row of marks. | Decision of 2026-12-04 |

### 4.15 Duel variant (two players)

The Duel (`UI-COACH-DUEL`) is the player sheet in two columns: two players of the same position, the same K1 / K2 / K3
tiers, the same model, the same components. Mock-up: `UI-PLAYER-CARD_mockup_duel_v2.png`.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-125` | The duel compares exactly two players of the same position; the sections K1, K2 and K3 and their indicators come from `VolleyPlayer.tiers(position)` (`-107`), the default tiers of the model (the Duel is not changed by the removal of the tiers from the sheet); the period (`-60`) is common to the two players. | UI-COACH-DUEL-04, -113 |
| `UI-PLAYER-CARD-126` | The header shows the two identity cards (`header` card: letter, number, name, role, momentum arrow, PTS · ERR · EFF; the presence « Sur le terrain » / « Sur le banc » is not built yet, `TO_DO/UI-COACH-DUEL-NEXT.md` `-13`), a « VS » emblem between them, the period selector and « ⇄ Changer B »; A is on the left, B on the right, and the order only changes when the coach changes B. | UI-COACH-DUEL-15, -123 |
| `UI-PLAYER-CARD-127` | The players are told apart by the letter « A » / « B » in a square, by their side, and in the charts by the line style (A solid, B dashed); no colour identifies a player, and the colours of the duel are the status colours only. | SYS-DESIGN-08; UI-COACH-DUEL-114 |
| `UI-PLAYER-CARD-128` | A K1 tile of the duel is a card of 375 × 220 px at 1180 × 820 (three per row, minimum 300 × 200) holding the title and the sub-title of the indicator, the two halves of `-134` on both sides of the difference indicator of `-129`, and one chart (`-135`). | Mock-up |
| `UI-PLAYER-CARD-129` | The difference indicator of a K1 tile is placed between the two values and has two parts: chevrons pointing toward the higher value (« ◀ » toward A, « ▶ » toward B) and, under them, the gap written in the unit of the indicator (« +13 pts », « +0.17 »). Equality (gap below the equality limit) shows « = » and the limit (« < 2 pts »). | UI-COACH-DUEL-115 |
| `UI-PLAYER-CARD-130` | The chevrons are filled triangles 10 px high and 7 px wide, with the same size on both sides and in K1 and K2, without glow or outline; only their number changes: 1, 2 or 3 with the gap measured in normalised points of UI-COACH-COMPARE (archived) (proposal: 1 from 2 to less than 5, 2 from 5 to less than 10, 3 from 10; equality below 2); the limits are in `coach-live-config.js`, not user settings (open point O11). | UI-COACH-DUEL-116 |
| `UI-PLAYER-CARD-131` | The chevrons and the gap take the status colour of the higher value (green, orange, red) and are grey when the higher value has no threshold rule; they never replace the written gap. | UI-COACH-DUEL-117; SYS-DESIGN-08 |
| `UI-PLAYER-CARD-132` | A `WORKLOAD` indicator (implication, sollicitation) shows its gap as a grey number without chevron: nothing is better or worse. | UI-COACH-DUEL-118 |
| `UI-PLAYER-CARD-133` | When a player has no eligible data for an indicator, his side shows « NA » and the centre shows neither chevrons nor gap; a missing value is never shown as zero. | UI-COACH-DUEL-119; DOM-STATS-06 |
| `UI-PLAYER-CARD-134` | Each half shows, on one line each and in the same order for both players: letter and name, value, status, raw counts, the five latest results; the low-sample « ! » of `-122` sits against the inner edge of the counts line (right of the counts for A, left of them for B); the halves are mirrored (A left-aligned, B right-aligned) and no line wraps. | UI-COACH-DUEL-120; `-121`, `-122` |
| `UI-PLAYER-CARD-135` | A K1 tile draws one chart superimposing the two curves (A solid, B dashed) with a legend « A (trait plein) » and « B (tirets) »; below 744 px of height the chart is dropped and the five latest results remain. | UI-COACH-DUEL-121 |
| `UI-PLAYER-CARD-136` | K2 indicators are rows of 52 px: value of A, mirrored bars (A grows from the centre to the left, B to the right, length on the fixed normalised scale), the label with the difference indicator in the centre, value of B; K3 is folded by default and its rows keep the same structure. The tabs under the sections are specific to the duel (« Où ils marquent », « Attaque sous pression », « Match ») and use the panels of `-155`; there is no tab « Impact » in the duel (two curves with overlays are not legible). | UI-COACH-DUEL-37, -122 |
| `UI-PLAYER-CARD-137` | The duel states no verdict: no word « avantage », « meilleur », « recommandé » or « remplacer », no score, no count of indicators won; the chevrons carry no more meaning than the direction of the higher value. | UI-COACH-DUEL-05, -06 |
| `UI-PLAYER-CARD-138` | The duel respects the sizes and targets of 4.4 to 4.8 (controls at least 44 px, labels at least 11 px) and its accessible label gives, per tile, the position, the indicator, both values with their status, the gap with its direction and the low-sample state. | SYS-DESIGN-04; UI-COACH-DUEL-106 |

### 4.16 Tabs « Impact » and « Attaque » (version 0.5)

The sheet holds everything about one player. Two surfaces that used to stand alone move into it: the player's row of the
Rallye Matrix and the « Part & efficacité » page (`UI-COACH-OPP`). One rule governs the tabs: a figure that a tile of K1,
K2 or K3 already shows is not repeated in a tab. Mock-ups: `UI-PLAYER-CARD_mockup_tab_impact.png`,
`UI-PLAYER-CARD_mockup_tab_attaque.png`, `UI-PLAYER-CARD_mockup_tab_attaque_nodata.png` (7.5).

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-139` | The sections under the indicators are « Attaque » (OPP, OH, MB), « Distribution » (setter), « Réception » (libero, OH), « Service » (all but the libero), « Impact » and « Match » (`-61`). A section breaks an indicator down (by rotation, set, first ball, zone or time); it does not repeat the figure of the period: the share of team attacks is the indicator « Implication », the efficiency is the indicator « Attaque ». | Inventory: duplicates; decision D2 |
| `UI-PLAYER-CARD-140` | « Impact » is titled « Quand il fait la différence », sub-title « Écart de score rallye par rallye · SET n · #N NOM ». It shows, for the period of the sheet, the score-gap chart of the set (the drawing of `UI-COACH-SET-SUMMARY-14`: same ±M scale rule, same grid, same score labels) and, under it on the same rally columns, the player's row of the Rallye Matrix. | UI-COACH-SET-SUMMARY-14; UI-COACH-MATRIX-03 |
| `UI-PLAYER-CARD-141` | On this chart the area between the curve and 0 is one neutral tone (above and below 0) and the curve is white; the green and red areas of the Synthèse are not used, so that every colour on the chart tells about the player alone. | Readability; SYS-DESIGN-08 |
| `UI-PLAYER-CARD-142` | For each rally in which the player scores, faults or attacks without finishing the point, the part of the curve between the gap before and after the rally is overlaid with his impact state (`impact` of `VolleyPlayer.stats(…).rallies`): green « A marqué » (a point, as `UI-COACH-MATRIX-04`), red « Faute », blue « A attaqué sans conclure » (an attack « continue », blocked included). A rally where he only received, defended, set or did not touch the ball adds nothing to the curve. The overlay is at least 6 px thick, outlined in the card colour, and ends with a shape (filled disc, cross, ring), so the state is never given by the colour alone. Changed in 1.2 (product owner): blue was « A touché la balle ». | Product decision of 2026-12-06; SYS-DESIGN-08 |
| `UI-PLAYER-CARD-164` | **Money time**: on every score-gap chart of « Impact », a vertical gold bar marks the end of the rally where a team reaches 20 points (10 in the deciding set, set 5), so that the money time is the last 5 points of the set, and the zone to its right up to the end of the set is hatched gold (low opacity) and labelled « MONEY TIME »; it is drawn behind the curve, and the zone is not drawn when the set never reaches that score. | Product decision of 2026-12-09 |
| `UI-PLAYER-CARD-165` | **Evolution of an indicator** (the vertical scale follows the data, from the lowest value, 0 at the most, to the highest one rounded to a step of 5, 10, 20 or 50, never a fixed 0–100 %; the first points, resting on fewer than 5 actions, do not set the scale and are clipped at the top): a tap on the tile of « Attaque », « Réception », « Défense », « Service », « Bloc » or « Implication » replaces the grid by one large card, as high as the grid, with the evolution of the indicator over the period chosen at the top of the sheet (« SET n », « MATCH » or « 10 DERNIERS »), accumulated from the first rally of that period (for « MATCH »: all the sets, accumulated value from 0 to 100 %; two curves for « Implication »). A vertical bar marks the start of each set with « Set 1 », « Set 2 »… above it. the curve is white all along (for « Implication » two plain colours, cyan and magenta); light green, orange and red zones with dashed lines at the two limits of the position (DOM-THRESHOLDS) are drawn behind it; the block is read in blocks per set, not in percent; under the chart every action of the period is listed with its result (✓ point, − continued, × error or fault) at the rally where it happened, with the legend of the cards. « Fermer » (44 px) brings the grid back; Enter and Space work like a tap; the tile has `role="button"`. The card stays open when ‹ › moves to another player who has the indicator. | Product decision of 2026-12-09 |
| `UI-PLAYER-CARD-166` | **Match table**: « Set », « Actions », « PTS », « ERR » and, on the right, « Δ » (PTS − ERR, signed, green above 0, red below). After the PTS and ERR figures, a gold « (n) » gives how many of them were in the money time of the set (`-164`), shown for a set that reached it; a note under the table, « (n) : dans le money time du set », explains it. | Product decision of 2026-12-09 |
| `UI-PLAYER-CARD-143` | Consecutive rallies with the same green or red state are one segment, labelled with the change of the gap over the segment (« +1 », « +3 », « −1 »); the label of a green segment is above it and the label of a red segment below it; a blue segment has no label. | Open point O12 |
| `UI-PLAYER-CARD-144` | The row under the chart uses the cells and the colours of `UI-COACH-MATRIX-04` (plain squares) aligned on the rally columns of the chart. Two legends name the states present in the period: « Courbe : » (« A marqué », « Faute », « A attaqué sans conclure ») and « Ligne de la matrice : » (« A marqué », « Faute », « A touché la balle », « Sur le terrain, sans toucher »), so that the two blues are not mixed up. | UI-COACH-MATRIX-04 |
| `UI-PLAYER-CARD-145` | The period of the sheet drives the tab: « SET n » draws that set; « MATCH » draws one chart per set, stacked, 140 px high each, in set order; « 10 DERNIERS » draws the set of the latest action, the rallies of the 10 latest actions at full strength and the others faded. | `-60`; open point O13 |
| `UI-PLAYER-CARD-146` | The chart is read with a cursor: a tap or a drag anywhere on it moves the cursor to the nearest rally; two buttons « ‹ » and « › » of 44 px and a range input 44 px high move it rally by rally. No segment and no cell is a touch target of its own. | SYS-DESIGN-04; UI-COACH-OPP-13 |
| `UI-PLAYER-CARD-147` | A detail line under the chart, `aria-live="polite"`, gives for the rally under the cursor: « Rallye n · Pk · score », the series it belongs to (« série de 3 rallyes gagnés (7 à 9) ») and the player's actions in it (« 3 attaques, 3 points »). | UI-COACH-OPP-13 |
| `UI-PLAYER-CARD-148` | « Impact » says nothing about strong or weak moments: no « temps fort » or « temps faible » marker, no verdict, no advice; the coloured overlay replaces those markers of the Synthèse chart. | Product decision |
| `UI-PLAYER-CARD-149` | The score-gap chart is one shared component, `VolleyScoreGap` (7.1), which draws the series with an optional overlay of the player's states; the Synthèse (`UI-COACH-SET-SUMMARY-14`) and the tab « Impact » call it, and no second drawing of the gap exists. | Single source |
| `UI-PLAYER-CARD-150` | The states per rally come from `rallies` of the model (`-17`); no capture change is needed. Without a rally sequence the tab shows « Rallyes non disponibles avec la source de données actuelle » and the other tabs stay available. | No invented value; DOM-STATS-06 |
| `UI-PLAYER-CARD-151` | « Attaque » shows, in this order: « Impact par rotation », « Après réception / transition » (with « Par set » for the period « MATCH »), « Attaque par zone » and « Attaque sous pression ». « Impact par rotation » follows `-161` and `-168`, which replace the table rules `UI-COACH-OPP-08`, `-09` and `-23`; the rules `UI-COACH-OPP-14`, `-24` and `-25` apply unchanged, and the yellow note of `UI-COACH-OPP-28` (partial capture) stays at the top of the tab. The figure of the rows is labelled « Efficacité nette » (D8). | UI-COACH-OPP; decision D8 |
| `UI-PLAYER-CARD-152` | The three cards PART, EFFICACITÉ and % POINTS with their « Récent » lines, the chart « Part & efficacité » with its rotation band and its « Rally » input, and the trend arrows of the page (`UI-COACH-OPP-05` to `-07`, `-10` to `-13`, `-27`) are not carried over: the value, the trend and the five latest results of the attack are in the K1 tile « Attaque » and the share is the K2 indicator « Implication ». The reference « Autres attaquants », the efficiency of the team and the % of points stay in the rows of `-151`. | Duplicates; decision D2 |
| `UI-PLAYER-CARD-153` | « Attaque par zone » (sub-title « Zone déduite de la rotation (attaques uniquement) ») is a flat half-court with the six zones 4 – 3 – 2 / 5 – 6 – 1 under the net. Each zone with attacks holds all its information: one bar of three segments — green on the left (points), blue in the centre (attacks in play), red on the right (errors and blocked attacks) — each as wide as its count, written inside; the bar fills the whole cell, with no zone number and no line « n att. » or efficiency; a legend names the three colours. A zone under 3 attempts is dotted; its tooltip gives ✓, ✕, blocked, in play and attempts. A zone the rule of `-159` never gives for the position (OPP 3, 5, 6; OH 1, 3, 5; MB all but 3) is greyed and hatched; a zone without attack is empty. | UI-COACH-DUEL-53 to -60; product decisions of 2026-12-05 and 2026-12-06 |
| `UI-PLAYER-CARD-154` | « Attaque sous pression » (sub-title « Attaques de side-out · réception : point perdu 0 · mauvaise 1 · bonne 2 ») takes the side-out attacks of the player (the first attack of the team in a rally where the opponent served) and groups them by the level of the reception before them (DOM-THRESHOLDS-03): « Après bonne réception » (2) and « Après mauvaise réception » (1, 0). Each group is one bar in three segments with their percentage written inside — Point (the accent colour of the theme), Balle jouée (the accent, lighter), Faute ou contre (blocked included, hatched) — with « n = » and the chip « Efficacité » giving the net efficiency in signed percent (« +11 % », « −11 % »); under 3 attacks the red « ! » of `-122` and no efficiency; a group without attack shows nothing; the attacks without a recorded reception before them are counted in a note. | UI-COACH-DUEL-61 to -75; product decision of 2026-12-06 |
| `UI-PLAYER-CARD-155` | « Où il marque » and « Attaque sous pression » are one component each (`VolleyPlayerUI.attackZones`, `VolleyPlayerUI.attackPressure`), used by the sheet with one player and by the Duel with two; the Duel only changes the number of rows. | Single source; UI-COACH-DUEL-122 |
| `UI-PLAYER-CARD-156` | A panel without its data keeps its place and shows, in a dashed frame, « Zones non disponibles pour ce poste » (« Attaque par zone » for a position without the rule of `-159`) or « Qualité de réception non disponible avec la source de données actuelle » (« Attaque sous pression » when the source records no reception at all); nothing is estimated beyond the rules of `-154` and `-159`. | No invented value; UI-COACH-DUEL-08 |
| `UI-PLAYER-CARD-157` | Retired in 1.11 (product owner): no list of the 5 latest attacks in « Attaque »; the latest attack results are the 5 marks of the K1 tile « Attaque ». | Product decision of 2026-12-06 |
| `UI-PLAYER-CARD-158` | The page « Part & efficacité », its home card (`-76`) and the spec `UI-COACH-OPP` are retired when the sheet ships; `VolleyAttackShare.build` (`js/coach-attack-model.js`) stays as the source of the rotation, phase and set rows. | Decision D2 |
| `UI-PLAYER-CARD-159` | The zone of an attack is inferred from the player's zone at the start of the rally (line-up of the rally, libero applied), for the attacks only (never the serves), for an OH, an OPP or an MB (always zone 3): OPP zone 4 → 4, zone 2 or 3 → 2, zone 5, 6 or 1 → 1 (back-row attack); OH zone 3 or 4 → 4, zone 2 → 2, zone 5, 6 or 1 → 6 (pipe). `VolleyPlayer.stats(…).zones` gives, per zone, attempts, kills, errors, blocked, in play, net efficiency and sample, with `inferred: true` and the attacks of unknown zone (`unknown`); null for another position (reason `NOT_FOR_POSITION`). | Product decision of 2026-12-05 |
| `UI-PLAYER-CARD-160` | Retired in 1.10: the views « Marque », « Erreur », « Continue » are replaced by the three-segment bar of each zone (`-153`). | Product decision of 2026-12-06 |
| `UI-PLAYER-CARD-161` | « Impact par rotation » shows six aligned columns P1 to P6 with two measures of the player: above, the net efficiency, a column from the 0 line, up or down, with its value; below, the share of the team attacks, a column with its value, then attempts / team attacks. Efficiency columns and values take the attack limits of the player's position (DOM-THRESHOLDS), written in the legend, the three colours of the tiles: green from the first limit, yellow from the second, red below; grey and dashed under 3 attempts; « NA » and no column without an attempt (it is not 0 %). The scales stop at the values themselves: efficiency from the lowest to the highest value of the rotations of 3 attempts and more (all values when there is none), 0 included; a rotation under 3 attempts does not stretch it and its column stops at the edge; share from 0 to the highest share. | Product owner, 2026-12-10 |
| `UI-PLAYER-CARD-168` | Each column is one button (« LIVE » and an outline on the rotation in progress; a finished match has none). A tap (Enter or Space with the keyboard) selects the rotation; by default the rotation in progress, otherwise (finished match included) P1. Under the chart one band gives for it: attempts / team attacks and share; net efficiency of the player, of the other attackers and the gap in points; kills, errors, blocked, in play and kill %; and one factual sentence (gap to the others, or too few attacks to judge). | Product owner, 2026-12-10 |
| `UI-PLAYER-CARD-169` | « Après réception / transition » is two cards side by side. Each gives: attempts / team attacks; the net efficiency in large figures, in the colour of the attack limits of the position (grey under 3 attempts); the share with a bar from 0 to 100 %; the kill %, the net efficiency of the other attackers and the gap in points (red below them, green above); the points, errors, blocked and in play. « Par set » keeps its table under them, the net efficiency of each line in the colour of the attack limits of the position. | Product owner, 2026-12-10 (variant B) |
| `UI-PLAYER-CARD-170` | « Distribution » (setter), card « Distribution selon le premier ballon »: for the sets of the player followed by an attack of the team, in the period, three bars of 100 %: « Après bonne réception » (level 2), « Après mauvaise réception » (other receptions) and « En transition » (defence, free ball or no first ball recorded). Each bar is cut by attacker: the five most served overall, by first name and number, in one colour each, the others together (« Autres »); a segment of 8 % or more is labelled, every segment has a tooltip (name, number of balls, share). At the right of each bar: the balls and the efficiency of these attacks, (points − errors) / attacks, in the colour of the attack limits of an outside hitter, grey under 3 balls. Without such a set: « Aucune passe suivie d’une attaque sur la période ». | Product owner, 2026-12-10 (variant B) |
| `UI-PLAYER-CARD-171` | « Réception » (libero, OH): six columns P1 to P6, the percentage of good receptions of the player in each rotation, up to the highest value, coloured on the two reception limits of the position (green, yellow, red; grey under 3 receptions), written in the legend; under each column « bonnes ok / n » and the errors (red when there are some). A rotation without a reception shows « NA ». | Product owner, 2026-12-10 (variant A) |
| `UI-PLAYER-CARD-172` | « Service » (all but the libero): one column per set of the period in which the player served: the aces upwards and the errors downwards on one scale, then (aces − errors) / services coloured by the serve rule of the position (DOM-THRESHOLDS-14; grey under 3 services) and the number of services. Without a serve: « Aucun service sur la période ». | Product owner, 2026-12-10 (graph) |
| `UI-PLAYER-CARD-162` | **Comparer avec un autre joueur**: the navigation line of the sheet has a button « ⇄ Comparer » (tooltip « Comparer avec un autre joueur », before « Exporter la fiche »), styled like « Exporter la fiche » and on one line so that the key indicators stay fully visible on an iPad mini; it goes back to « Équipe » with this player selected and the tab of his position (UI-COACH-ROSTER-19). | Product (2026-12-08) |
| `UI-PLAYER-CARD-163` | **Momentum band**: under the `header` card, a band « ↗ Momentum : En hausse » (or « → Stable », « ↘ En baisse », « – Insuffisant ») with the look of the band of the cards of « Équipe » (3 px line and 30 % tint of the momentum colour), followed by « ⇅ Signaux contrastés » in the accent colour when the signals are contrasted. It uses the model of « Équipe » (`VolleyRoster.momentum`) and the period of the sheet; it is not shown for an unavailable player or without a match. | Product (2026-12-08, variant C) |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match loaded | Cards and sheet in the empty variant (« NA », zero counts). |
| Substitute (never on court) | Sheet opens on him; status `neutral`; zone empty; the indicators filled from the scope. |
| Libero | Role `L`; reception and defence; attack, block and serve are not offered (`-103`); reception and defence evaluated. |
| Player without action in the scope | Zero counts, the low-sample « ! » (`-122`), no alert; the indicators keep their tiles. |
| Capture v1 without intermediate contacts | Curves `null` with the reason in the tiles; counts still shown. |
| Position not evaluated for a skill | Not offered; raw counts at the end under « N/A » when actions exist (`-103`). |
| Opened from a list, player removed by a filter | ‹ › keep the list of origin; the sheet stays on its player. |
| Spectator document without opponent players | Only HOME players have chips (UI-SPECTATOR). |
| Narrow content (< 540 px) | the tiles in one column; the chip keeps number and role. |
| Source without rally sequence | Tab « Impact » shows the message of `-150`. |
| Source without attack zones or reception link | The two panels of `-156` show their dashed « non disponible » frame; « Impact par rotation » and the rows keep their values. |
| Player who did not attack in the period | « Attaque » shows its sections with « NA »; the section « Indicateurs » and « Impact » are not affected. |

### 5.1 Decisions to take

| # | Decision | Recommendation |
|---|---|---|
| D1 | The sheet is the full-screen PLAYER FOCUS (not a side panel on « Joueurs »). | Full screen, as today. |
| D2 | The page « Part & efficacité » does not exist on its own: what is not already in K1 / K2 goes into the tab « Attaque » of the sheet, the page and its home card are removed (4.16). | **Accepted by the product owner on 2026-12-04** (no standalone page, no zoom). |
| D3 | A row of « Joueurs » opens the sheet directly (summary retired). | Yes. |
| D4 | One default ranking (delta) with the criterion written, or several criteria to choose. | One, plus the criteria of the spectator ranking. |
| D5 | A spectator detail in this version. | No: UI-SPECTATOR-FOLLOW. |
| D6 | Vocabulary: S, OH, MB, OPP, L codes; « Zone n » for the court position; neutral masculine labels. | **Decided by the product owner on 2026-12-05:** French Pa / Passeur, R4 / R4, C / Central, Po / Pointu, L / Libero; English S / Setter, OH, MB, OPP, L / Libero; « Zone n ». |
| D7 | Back from the sheet goes to the origin screen, scroll kept. | Yes. |
| D8 | The `netEfficiency` label « Efficacité nette » for the figure of UI-COACH-OPP. | Yes, to confirm with the coach. |
| D9 | Indicator tiers K1 / K2 / K3 with a limited setting in Réglages: an indicator can be moved between tiers, never hidden (no « NA »); the main indicator of the position is locked in K1; default per position fixed by this spec; first version could ship with the defaults only. | **Accepted by the product owner on 2026-12-04** (limited setting, no « NA »); the default table of `-106` is still to validate with the coach. |
| D10 | The tab « Rallyes » is replaced by « Impact » (score-gap curve with the player's rallies above his Rallye Matrix row): one view of the rallies, not two. | **Accepted by the product owner on 2026-12-04.** |
| D11 | Changed on 2026-12-05 and 2026-12-06 (`-154`, `-159`, `-160`): both panels are active, the zone inferred from the rotation and the reception graded by its result (Erreur 0, Continue 1, Point 2) until the capture records them. Former text: « Où il marque » and « Attaque sous pression » are part of the sheet (and of the Duel) from the first version, in their « non disponible » state until the capture records the attack zone and the reception grade linked to the attack (O12). | **Decided by the product owner on 2026-12-05:** ship in the « non disponible » state, no capture change. |

### 5.2 Open points

| # | Point |
|---|---|
| O1 | Exact minimum text sizes: 11 px for labels and 13 px for names and values are proposals; UI-COACH-HOME-17 and UI-COACH-OPP-21 already require 13 px. |
| O2 | The 100 ms render budget (`-93`) must be measured on a real iPad mini before it is frozen. |
| O3 | The trend rule of UI-COACH-ROSTER and UI-COACH-COMPARE (archived) (normalised variation) differs from DOM-STATS-13: one rule is to be chosen. |
| O4 | Closed in 1.30: serve rule DOM-THRESHOLDS-14. Its limits (+5 % / −10 %) were accepted by the product owner on 2026-12-10. |
| O5 | Whether the tab « Impact » also lets the coach pick a window (5, 10, all rallies) as the matrix does (`UI-COACH-MATRIX-05`). |
| O6 | Whether the opponent players ever get a chip (only « A » exists today). |
| O7 | Whether the Duel, the Comparison and the Roster also follow the tiers (recommended: yes, through `VolleyPlayer.tiers`, `-107`) or keep their fixed columns. |
| O8 | The tile sizes of `-46` and the layout of `-61` (K1, K2, K3 button and tabs without scroll at 1180 × 820) must be validated on an iPad mini in landscape (744 px high), where the sheet will scroll; UI-COACH-LIVE-01 required no scroll. See the mock-ups in `docs/img/player-card/UI-PLAYER-CARD_mockup_*.png`. |
| O9 | The default table of `-106` is a proposal derived from the position matrix of UI-COACH-COMPARE (archived) and DOM-THRESHOLDS; the coach validates it. The tier of the indicators without a threshold rule (serve, set quality, involvement) shows a neutral colour until a rule exists. |
| O10 | Whether a future version should let the coach choose K1 per match type; not planned. |
| O11 | The chevron limits of `-130` (equality below 2, 1 chevron from 2, 2 from 5, 3 from 10 normalised points) are proposals to validate on real pairs of players; the same applies to the tile sizes of `-128` and `-136` (O8). |
| O12 | Bridged on 2026-12-05 and 2026-12-06 by the product owner: the zone is inferred from the rotation (`-159`) and the reception is graded by its result (`-154`) until the capture records them. The capture records neither the origin zone of an attack nor the grade of the reception that precedes it (`UI-COACH-DUEL` O18), so « Où il marque » and « Attaque sous pression » stay in their « non disponible » state (`-156`) until a capture change is specified (UI-CAPTURE, SYS-DATA); this is the main dependency of 4.16. |
| O13 | Decided on 2026-12-06 by the product owner: the blue of the chart is « A attaqué sans conclure » (attack « continue »), not « A touché la balle »; the matrix row keeps its colours (`-142`, `-144`). The state colours of the chart « Impact »: the product owner asked for blue « he attacked on the point without scoring »; the matrix (`UI-COACH-MATRIX-04`) gives blue to « touched the ball ». The spec follows the matrix so that the two views agree (`-142`); to confirm. The meaning of a label « +3 » (`-143`: change of the gap over a run of the same state) is also to confirm. |
| O14 | Decided on 2026-12-05: as proposed (to check on the iPad). How « MATCH » and « 10 DERNIERS » are drawn on the chart « Impact » (`-145`): one chart per set, stacked, is a proposal to check on an iPad (height of the tab, 3 to 5 charts). |
| O15 | The layout of the home grid after the removal of the card « Part & efficacité »: with « Classement » it has at most eight cards (UI-COACH-HOME-03). |
| O16 | The card « tile » of the capture (`-36`) is not built: the capture keeps its tile (name at 9 px today); moving it changes the capture layout on the iPhone and is to be decided. |
| O17 | The former chip classes (`-30`) and the timeline avatar (`-78`) are aliases on the single palette in 1.0; their markup moves to `VolleyPlayerUI.chip` in the next release. |
| O18 | The report (`js/report-model.js`, `js/report-html.js`) and the Synthèse (`js/coach-set-summary-model.js`) keep their own calculation of the player totals and the report its own table (`-04`, `-53`, `-55`); the consistency test of `-89` keeps them equal to the model. The export is the whole-match player page: the period of the sheet is not applied to it (`-80`). |
| O19 | The row label of the Rallye Matrix keeps the row height (about 30 px, below the 44 px of 7.2): to decide with the coach (O5). |

## 6. Data

The model reads the Coach or Spectator data built by `statistics/adapter.js` (SYS-JSON) and writes nothing; it creates no storage key (the key `volleyLive.playerTiers.v1` of 1.17 is deleted, 4.14).

```text
VolleyPlayer.identity(source, number) -> { number, name, role, roleKey, zone, presence }
VolleyPlayer.stats(source, number, scope) -> {
  points, errors, delta,
  attack:    { attempts, kills, errors, blocked, efficiency, netEfficiency, sample, status, trend, lastFive, curve },
  block:     { blocks, sets, perSet, sample, status, trend, lastFive, curve },
  reception: { total, positive, errors, sample, status, trend, lastFive, curve },
  serve:     { total, aces, errors, sample, trend, lastFive },
  defence:   { total, good, errors, sample, status, trend, lastFive, curve },
  status, perRotation, perPhase, perSet, rallies, substitutions, lastAttacks,
  zones:    { z1…z6: { attempts, kills, errors, blocked, netEfficiency, sample } } | null,   // null without attack zones (-156)
  pressure: { good, difficult: { n, point, inPlay, faultOrBlocked, netEfficiency, sample } } | null,   // null without reception link
  reasons: { <figure>: 'NO_INTERMEDIATE_CONTACTS' | 'SAMPLE' | 'NOT_EVALUATED' | 'NO_ZONES' | 'NO_RECEPTION_LINK' | ... }
}
scope = { kind: 'set', set: n } | { kind: 'match' } | { kind: 'last10' }
```

A figure that is not available is `null` and has an entry in `reasons`.

```text
VolleyPlayer.indicators(position)   -> [metricId…]                      // the list of the sheet, order of -106
VolleyPlayer.tiers(position)        -> { K1, K2, K3 }                   // table of -106, Duel and LIVE COURT only
```

The model and the UI write nothing.

## 7. Interface

### 7.1 Files, namespaces and load order

| File | Namespace | Role | Loaded |
|---|---|---|---|
| `js/shared-player-model.js` | `VolleyPlayer` | Pure model (4.2) | `index.html` and `spectator.html`, after `js/shared-domain.js` and `statistics/adapter.js` |
| `js/shared-player-ui.js` | `VolleyPlayerUI` | Markup of chip, card, counter strip, indicator tile, table (4.4 to 4.8) and the panels `attackZones`, `attackPressure` (4.16) | After `js/shared-i18n.js` |
| `js/shared-score-gap.js` | `VolleyScoreGap` | Score-gap chart with an optional overlay of a player's states (4.16, `-149`); extracted from the Synthèse | After `js/shared-player-ui.js` |
| `css/player-card.css` | — | `--pc-*` tokens derived from `--role-*` and the status tokens, size classes | After `css/index-theme.css`, before `css/themes.css` |
| `js/coach-sheet.js` | `VolleyCoachParts` | The sheet (header, section « Indicateurs », tabs, navigation), replaces the PLAYER FOCUS part of `js/coach-live.js` | After `js/coach-live.js` |
| `settings.js` | — | Card « Indicateurs de la fiche joueur » (4.14) | existing |
| `tests/unit/player-model.test.js` | — | Model tests | — |

### 7.2 Size contract (CSS px)

Baseline = measured on v1.28.0 build 226 on the test match; target = this spec.

| Block | Baseline measured | Target |
|---|---|---|
| Chip `xs` | 30 (matrix, popup), 34 (Synthèse, ranking) | 30 |
| Chip `sm` | 40 (Teams), 34 | 40 |
| Chip `md` | 45 (court), 52 (timeline, phone) | 48 |
| Chip `lg` | 62 (timeline, iPad) | 64 |
| `compact` card | 230 × 158.5 (landscape), 183.5 × 158.5 (portrait) | unchanged |
| `header` card | 279.4 × 293.9 (landscape), 268.1 (mini), 250 (portrait) | unchanged |
| `tile` | 111.3 × 120 (FOCUS), 83.4 × 77.8 (POKER) | ≥ 83 × 78, name ≥ 11 px |
| Counter strip | label 10 px, value 20 / 26 px | label ≥ 11 px |
| Full tile (former K1) | 431.3 × 316 (landscape), 413.5 × 280.7 (mini), 266 × 316 (portrait) | 3 per row, ≥ 200 high |
| Compact tile (former K2) | — | one cell of the grid, lower than the full tile |
| Curve | 413 × 120 (84 high on mini) | ≥ 84 high |
| Ranking row | 43 high (Joueurs) | ≥ 44 high |
| Synthèse row | 51 high | 44 to 51 |
| Matrix cell | 22 × 22 | unchanged (read-only, see O5), hit area of the row label ≥ 44 |
| Delete / sort buttons (capture history, Teams) | 28 / 36 / 34 | ≥ 44 (outside this spec: SYS-DESIGN-04) |

### 7.3 Entry points

| Screen | Element | Opens | Section / tab |
|---|---|---|---|
| LIVE COURT | card | sheet | Indicateurs |
| « Joueurs » | row | sheet | Indicateurs |
| Rallye Matrix | row label; pop-up link | sheet | Impact |
| Synthèse | « Joueurs » row | sheet | Match |
| Vue coach, Rotations | court chip | sheet | Indicateurs |
| Alertes | player link | sheet | Match |

### 7.4 Migration map

| Today | Becomes |
|---|---|
| `.coach-player-dot`, `.live-role`, `.mx-bubble`, `.ss-bubble`, `.at-badge`, `.avatar`, `.runtime-role-*`, `.tm-role-pill` | `chip` (aliases for one release) |
| `livePlayerStats`, `skillEfficiency` (`coach-live.js`), `playerStats` (`coach-players.js`), matrix and Synthèse totals, `report-model.js` player part, `rankingRows` | `VolleyPlayer.stats` |
| LIVE COURT card, PLAYER FOCUS identity card | `card` `compact`, `header` |
| « Joueurs » summary, matrix pop-up totals, `renderDetail` | retired |
| « Part & efficacité » page (`js/coach-attack.js`, `css/coach-attack.css`), its home card, the three cards and the rolling chart | retired; rows and panels move to the tab « Attaque » (`VolleyAttackShare` kept) |
| Tab « Rallyes » (draft of 0.4), score-gap chart of the Synthèse | tab « Impact »; both drawn by `VolleyScoreGap` |
| Joueurs, Synthèse, report and spectator tables | `table` presets |
| `spectator.css` `--role-*` | removed |

### 7.5 Mock-ups

Illustrative values (they are not the figures of a real match). Player #15 HUGO, position OH, scope « MATCH », iPad landscape 1180 × 820, theme Nuit.

The mock-ups of the sheet with K1 / K2 / K3 and of the card in Réglages (0.10, 0.13) were removed on 2026-12-09 with the tiers; the Duel mock-ups below still apply.

![Duel, K1 / K2 / K3 tiers](../img/player-card/UI-PLAYER-CARD_mockup_duel_v2.png)

*Duel variant (4.15): two OPP, the same tiers as the sheet; chevrons pointing to the higher value (same size, 1 to 3 of them), the gap written under them, one line per piece of information, the red « ! » for a low sample, A solid and B dashed in the charts. Implication (workload) shows its gap without chevron.*

![Duel, K1 zoom](../img/player-card/UI-PLAYER-CARD_mockup_duel_v2_zoom_k1.png)

*Zoom on the K1 section of the Duel: « Attaque », « Bloc » and « Service », the status of each player under the value, the chevrons and the gap in the middle (« = » and « < 2 pts » when the gap is too small), the last five actions and the curves A solid / B dashed.*

![Duel, K2 zoom](../img/player-card/UI-PLAYER-CARD_mockup_duel_v2_zoom_k2.png)

*Zoom on the K2 section: one bar per player, A on the left and B on the right, the indicator and the gap in the middle; « Implication » has no threshold (grey) and no chevron.*

![Duel, attack tile zoom](../img/player-card/UI-PLAYER-CARD_mockup_duel_v2_zoom_attaque.png)

*Zoom on one K1 tile (« Attaque »): value and status per player, the counts on one line, the red « ! » for B's low sample, three chevrons for a gap of 13 points.*

![Tab Impact](../img/player-card/UI-PLAYER-CARD_mockup_tab_impact.png)

*Tab « Impact » (4.16), set 2: score-gap curve with the player's rallies in colour (green « A marqué » with its label « +1 » / « +3 », red « Faute » with « −1 », blue « A touché la balle »), his Rallye Matrix row on the same columns, the cursor, the buttons « ‹ » « › » and the detail line. The whole sheet is shown scrolled to its full height: on an iPad the left column stays fixed and the right column scrolls.*

![Tab Attaque](../img/player-card/UI-PLAYER-CARD_mockup_tab_attaque.png)

*Tab « Attaque » (4.16): « Impact par rotation », « Après réception / transition » with « Par set », « Où il marque », and « Attaque sous pression ». The attack figures of the period are in the indicator tiles above.*

![Tab Attaque without data](../img/player-card/UI-PLAYER-CARD_mockup_tab_attaque_nodata.png)

*Same tab when the capture records neither the attack zone nor the reception grade (`-156`): the two panels keep their place with their « non disponible » message.*

## 8. Accessibility and language

- A card, a chip that opens the sheet and a row are buttons or have `role="button"` with a label « Ouvrir Player Focus pour {name} »; ‹ › and the tabs have labels; tabs use `role="tablist"`, `role="tab"`, `aria-selected`; the sections K1, K2 and K3 are `section` elements labelled by their title, and the K3 button has `aria-expanded` and `aria-controls`.
- Status is text (« Bon », « À surveiller », « Difficulté ») next to the colour; the role is the code in the chip.
- Targets at least 44 × 44 px; focus ring visible in all four themes; reduced motion honoured.
- Texts come from `player.*` keys (roles, zone, tabs, periods, actions, reasons) in French and English; product names PLAYER FOCUS, LIVE COURT and statistic codes stay in English (UI-COACH-LIVE-12).

## 9. Acceptance and traceability

Every requirement is verified by the tests below, by a manual check, or is marked « Not implemented in 1.0 » with its open point.

| Requirement | Verified by |
|---|---|
| `UI-PLAYER-CARD-01`, `-02` | `tests/coach/test_player_sheet.py::test_every_surface_shows_the_model_figures`, `::test_every_entry_point_opens_the_right_player`; `tests/unit/player-ui.test.js` « retired player surfaces do not come back » |
| `UI-PLAYER-CARD-03` | `tests/coach/test_player_sheet.py::test_the_parts_are_open_in_one_page_in_the_order_of_the_position` |
| `UI-PLAYER-CARD-04`, `-89` | `tests/coach/test_player_sheet.py::test_every_surface_shows_the_model_figures`, `::test_live_court_cards_and_the_sheet_show_the_same_model_figures`; `tests/spectator/test_ranking.py::test_ranking_filters_and_values_are_derived_from_official_json` |
| `UI-PLAYER-CARD-05`, `-23`, `-24`, `-87` | `tests/unit/player-ui.test.js` « the role palette is declared once: css/player-card.css, overridden by css/themes.css only »; `tests/coach/test_player_card_baseline.py::test_player_blocks_match_the_baseline_in_every_theme` |
| `UI-PLAYER-CARD-06` | Manual: a change of a player figure is reviewed with DOM-STATS / DOM-THRESHOLDS in the same commit (README « As built ») |
| `UI-PLAYER-CARD-07` to `-19`, `-88` | `tests/unit/player-model.test.js` « points, errors and delta follow DOM-STATS-11 for every player and every scope of the test match », « « 10 DERNIERS » covers the last 10 rallies of the match », « a substitute and the libero have their own figures, never an error », « a player without action has zero counts and null values with a reason », « capture without intermediate contacts: curves are null with their reason, counts stay », « explicit context (unified v2): curves are drawn for a player who attacks », « results are frozen, memoised and deterministic », « NAIA MEN worked examples (DOM-THRESHOLDS) », « a blocked attack counts in the net efficiency only (« Efficacité nette ») », « setter indicators: set quality and attack on sets », « involvement is a share of the team actions while the player is on court » |
| `UI-PLAYER-CARD-20` to `-22`, `-95` | `tests/unit/player-ui.test.js` « French chip codes and labels: Pa, R4, C, Po, L / Passeur, R4, Central, Pointu, Libero », « English chip codes and labels: S, OH, MB, OPP, L / Setter, OH, MB, OPP, Libero », « every data spelling of a role gives the same label; SET, SETTER and LIB never reach the screen »; `tests/unit/i18n.test.js` « both dictionaries have the same keys, no empty text and the same placeholders » |
| `UI-PLAYER-CARD-25`, `-26` to `-29`, `-31`, `-32` | `tests/unit/player-ui.test.js` « chip: number in the role colour class, sizes, optional parts, role never given by colour alone »; `tests/coach/test_player_card_baseline.py::test_player_blocks_match_the_baseline_in_every_theme`; `tests/shared/test_player_sizes.py::test_cards_and_sheet_sizes_on_the_ipads` |
| `UI-PLAYER-CARD-30` | Manual: the former chip classes are aliases in this release, on the single role palette (history 0.15); their removal is open point O17 |
| `UI-PLAYER-CARD-33` to `-35`, `-37`, `-40` to `-42` | `tests/shared/test_player_sizes.py::test_cards_and_sheet_sizes_on_the_ipads`; `tests/coach/test_live_court.py::test_player_card_has_the_same_size_for_every_player`; `tests/coach/test_player_card_baseline.py::test_player_blocks_match_the_baseline_in_every_theme` |
| `UI-PLAYER-CARD-36` | Not implemented in 1.0: the capture keeps its own tile (open point O16); manual check when it moves to the card « tile » |
| `UI-PLAYER-CARD-38` | `tests/coach/test_live_court.py::test_player_card_status_colours_and_sample`, `::test_good_watch_difficulty_and_alert_strips`; `tests/unit/player-model.test.js` « the indicator a problem is about: the one of the alert, else the main indicator; none when good » |
| `UI-PLAYER-CARD-39`, `-92` | `tests/coach/test_player_sheet.py::test_keyboard_and_reduced_motion` |
| `UI-PLAYER-CARD-43` to `-45` | `tests/coach/test_live_court.py::test_player_focus_panels_show_value_colour_counts_curve_and_trend`, `::test_v2_fixture_derived_pos_good_trend_last_five_and_curves`, `::test_naia_men_thresholds_by_position`, `::test_capture_v1_without_intermediate_contacts_uses_na_curves`; `tests/coach/test_coach_consistency.py::test_player_focus_colours_values_by_status_not_by_skill` |
| `UI-PLAYER-CARD-46` to `-48`, `-90` | `tests/shared/test_player_sizes.py::test_cards_and_sheet_sizes_on_the_ipads`, `::test_settings_card_sizes_on_the_iphone`; `tests/coach/test_coach_consistency.py::test_live_court_and_player_focus_fit_an_ipad_mini_with_44_px_targets` |
| `UI-PLAYER-CARD-49` to `-52` | `tests/coach/test_player_sheet.py::test_every_surface_shows_the_model_figures`, `::test_every_entry_point_opens_the_right_player` (presets « ranking » and « summary », rows of 44 px, ties) |
| `UI-PLAYER-CARD-53` | `tests/coach/test_player_sheet.py::test_every_surface_shows_the_model_figures` (the Synthèse table); the report keeps its own table in 1.0 (open point O18) |
| `UI-PLAYER-CARD-54` | `tests/spectator/test_ranking.py::test_ranking_filters_and_values_are_derived_from_official_json`, `::test_ranking_empty_state_is_gray_zero_na_and_has_no_demo_values` |
| `UI-PLAYER-CARD-55` | Not implemented in 1.0: the report keeps its own table and print style (open point O18) |
| `UI-PLAYER-CARD-56` to `-62` | `tests/coach/test_player_sheet.py::test_the_sheet_lists_the_indicators_of_the_position_in_one_list`, `::test_period_selector_changes_the_figures_and_the_header`, `::test_the_parts_are_open_in_one_page_in_the_order_of_the_position`, `::test_every_entry_point_opens_the_right_player` |
| `UI-PLAYER-CARD-63` to `-65` | `tests/coach/test_player_sheet.py::test_impact_tab_chart_overlay_cells_and_cursor`, `::test_attack_tab_values_rotations_and_panels`, `::test_match_tab_sets_substitutions_and_actions` |
| `UI-PLAYER-CARD-161`, `-168`, `-169` | `tests/coach/test_player_sheet.py::test_attack_tab_values_rotations_and_panels`, `::test_a_match_in_progress_marks_its_rotation_and_phase` |
| `UI-PLAYER-CARD-170` to `-172` | `tests/coach/test_player_sheet.py::test_distribution_reception_and_service_are_graphs_of_the_player_model` |
| `UI-PLAYER-CARD-173` | Manual: tiles of the setter and the libero on the iPad mini, no « … » |
| `UI-PLAYER-CARD-174` | `tests/coach/test_live_court.py::test_player_focus_panels_show_value_colour_counts_curve_and_trend` |
| `UI-PLAYER-CARD-176` | `tests/unit/player-model.test.js` « set quality reads the recorded quality; without any it is not available, never 0 % », « setter indicators: set quality and attack on sets » |
| `UI-PLAYER-CARD-177` | Manual: sheet of the setter in French (« Passe » under the « Impact » curve, « 0,00/set », « 3 aces ») |
| `UI-PLAYER-CARD-66` | `tests/coach/test_player_sheet.py::test_export_the_sheet_holds_this_player_only` (« Exporter la fiche », « ← Retour »); « Comparer » comes with UI-COACH-DUEL |
| `UI-PLAYER-CARD-67` | `tests/coach/test_live_court.py::test_empty_landscape_is_neutral_zero_or_na` |
| `UI-PLAYER-CARD-68`, `-70` to `-75` | `tests/coach/test_player_sheet.py::test_every_entry_point_opens_the_right_player`; `tests/coach/test_matrix.py::test_cell_popup_opens_the_player_sheet`; `tests/coach/test_coach_views.py::test_coach_navigation_live_data_and_player_detail` |
| `UI-PLAYER-CARD-69` | `tests/coach/test_live_court.py::test_live_court_requests_rotation_in_portrait`; `tests/coach/test_coach_consistency.py::test_live_court_on_ipad_portrait_and_rotation_from_the_phone_gate` |
| `UI-PLAYER-CARD-76` | Retired |
| `UI-PLAYER-CARD-175` | `tests/coach/test_ranking_page.py::test_sets_and_all_attempts_efficiency_order_and_sheet` |
| `UI-PLAYER-CARD-162`, `-163` | `tests/coach/test_roster_signals.py::test_compare_on_the_sheet_returns_to_the_roster_with_this_player_and_the_momentum_band_is_shown`; the layout of the button on an iPad mini: `tests/coach/test_coach_consistency.py::test_live_court_and_player_focus_fit_an_ipad_mini_with_44_px_targets` |
| `UI-PLAYER-CARD-77`, `-79` | `tests/unit/coach-sources.test.js` « only the Coach View opens a player sheet: no data-open-player in the reports, the capture or Teams (UI-PLAYER-CARD-77, -79) » |
| `UI-PLAYER-CARD-78` | `tests/spectator/test_ranking.py::test_ranking_filters_and_values_are_derived_from_official_json` (chip of the ranking rows); the timeline avatar is an alias in 1.0 (O17) |
| `UI-PLAYER-CARD-80`, `-81`, `-117` | `tests/coach/test_player_sheet.py::test_export_the_sheet_holds_this_player_only` |
| `UI-PLAYER-CARD-82` to `-84`, `-86` | `tests/unit/player-ui.test.js` « retired player surfaces do not come back (UI-PLAYER-CARD-82 to -84, -86) » |
| `UI-PLAYER-CARD-85`, `-158` | `tests/coach/test_coach_home.py::test_home_opens_first_with_one_card_per_page_and_attention_states` |
| `UI-PLAYER-CARD-91` | `tests/coach/test_player_card_baseline.py::test_player_blocks_match_the_baseline_in_every_theme` against `tests/visual_baselines/player_card_v1.json` |
| `UI-PLAYER-CARD-93` | `tests/coach/test_player_sheet.py::test_opening_the_sheet_and_switching_a_tab_render_fast` |
| `UI-PLAYER-CARD-94`, `-96` | `tests/unit/player-ui.test.js` « the player modules name their spec, are precached and declare their globals (-94, -96) » |
| `UI-PLAYER-CARD-97` to `-106`, `-120` | `tests/coach/test_player_sheet.py::test_the_sheet_lists_the_indicators_of_the_position_in_one_list`, `::test_a_skill_not_offered_for_the_position_is_listed_with_its_counts`; `tests/unit/player-model.test.js` « the indicators of a position come in one list, the main one first; the Duel keeps the default tiers (-106) » |
| `UI-PLAYER-CARD-107`, `-114` | `tests/unit/player-model.test.js` « the indicators of a position come in one list, the main one first; the Duel keeps the default tiers (-106) »; the deletion of the key: `tests/coach/test_player_sheet.py::test_the_sheet_lists_the_indicators_of_the_position_in_one_list` |
| `UI-PLAYER-CARD-108` to `-116`, `-118`, `-119` | Retired (no test) |
| `UI-PLAYER-CARD-121` to `-124` | `tests/coach/test_live_court.py::test_player_focus_panels_show_value_colour_counts_curve_and_trend` (« ! » only, no sentence); `tests/shared/test_player_sizes.py::test_cards_and_sheet_sizes_on_the_ipads` |
| `UI-PLAYER-CARD-125`, `-126`, `-127`, `-135` | `tests/coach/test_duel_page.py::test_two_identity_cards_the_period_and_the_picker_of_b`, `::test_k1_tiles_show_the_two_halves_the_difference_and_follow_the_model`, `::test_the_launch_payload_has_two_players_of_one_position_and_nothing_is_stored` |
| `UI-PLAYER-CARD-129` to `-134` | `tests/unit/duel-model.test.js` (chevrons, colour, workload, missing data); `tests/coach/test_duel_page.py::test_k1_tiles_show_the_two_halves_the_difference_and_follow_the_model` |
| `UI-PLAYER-CARD-136` | `tests/coach/test_duel_page.py::test_k2_rows_k3_folded_and_the_attack_panels_of_both_players` |
| `UI-PLAYER-CARD-137` | `tests/coach/test_duel_page.py::test_the_duel_gives_no_verdict_and_back_returns_to_the_roster` |
| `UI-PLAYER-CARD-128`, `-138` | Manual: on an iPad at 1180 × 820, check the size of a K1 tile (375 × 220 px) and the accessible label of a tile; the fit without horizontal scroll is `tests/coach/test_duel_page.py::test_the_duel_fits_an_ipad_in_portrait_without_horizontal_scroll` |
| `UI-PLAYER-CARD-164` | `tests/coach/test_player_sheet.py::test_impact_tab_chart_overlay_cells_and_cursor` |
| `UI-PLAYER-CARD-60` | `tests/coach/test_player_sheet.py::test_a_second_tap_on_the_set_lists_the_sets_and_reads_the_chosen_one`, `::test_every_part_of_the_sheet_follows_the_set_chosen_at_the_top_except_the_match_summary` |
| `UI-PLAYER-CARD-165` | `tests/coach/test_player_sheet.py::test_a_tap_on_an_indicator_opens_its_evolution_since_the_start_of_the_match` |
| `UI-PLAYER-CARD-166` | `tests/coach/test_player_sheet.py::test_match_tab_sets_substitutions_and_actions` |
| `UI-PLAYER-CARD-139` to `-150` | `tests/coach/test_player_sheet.py::test_impact_tab_chart_overlay_cells_and_cursor`, `::test_the_parts_are_open_in_one_page_in_the_order_of_the_position`; `tests/unit/player-model.test.js` « « Impact »: blue only for an attack without finishing the point, nothing for a mere touch (-142) »; `tests/unit/set-summary.test.js` « score, side-out, break point and direct errors match the fixtures » |
| `UI-PLAYER-CARD-151` to `-157`, `-159` to `-161` | `tests/coach/test_player_sheet.py::test_attack_tab_values_rotations_and_panels`; `tests/unit/player-model.test.js` « « Où il marque »: the attack zone inferred from the zone at the start of the rally (OPP, OH; never the serves) », « « Attaque sous pression »: side-out attacks by the result of the reception, Point 2 / Continue 1 / Erreur 0 (-154) »; `tests/unit/attack-share.test.js` « overall share and efficiency of the reference state » |

## 10. History

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-04 | First version, from the inventory of the player interfaces (27 places, 8 chip classes, 4 calculations, 4 rankings) and the sizes measured on v1.28.0 build 226. |
| 0.2 | 2026-12-04 | Indicator tiers K1 / K2 / K3 (4.14, `-97` to `-120`): sections at the top of the sheet, default per position, limited setting in Réglages without « NA », decision D9. « KPI strip » renamed « counter strip » and « skill panel » « indicator tile » (4.6, 4.7, `-40` to `-48` reworded); `-03`, `-61`, `-62`, `-70`, `-71`, `-74` reworded (sections instead of the tab « Compétences »). |
| 0.3 | 2026-12-04 | One piece of information per line and the red « ! » for a low sample instead of a sentence (`-121` to `-124`); `-44` reworded. |
| 0.4 | 2026-12-04 | Duel variant (4.15, `-125` to `-138`): two-player sheet with the same tiers, difference chevrons (10 px, same size on both sides, 1 to 3 by gap), letters A / B and line styles instead of player colours, open point O11; mock-up of the duel added. `UI-COACH-DUEL` 1.1 is aligned on it. |
| 0.5 | 2026-12-04 | Tabs of the sheet (4.16, `-139` to `-158`): « Rallyes » replaced by « Impact » (score-gap curve with the player's rallies, decision D10); « Part & efficacité » integrated in the tab « Attaque » and its page and home card removed (D2 accepted), with « Où il marque » and « Attaque sous pression » (D11, open point O12); `-61`, `-63`, `-64`, `-72` reworded, `-76` retired, `-85` reworded; shared component `VolleyScoreGap`; three mock-ups added. `UI-COACH-DUEL` 1.2 is aligned on it. |
| 0.6 | 2026-12-05 | Source of truth points to the inventory v3; the three zooms of the Duel mock-up v2 added to 7.5. Superseded files removed from `TO_DO/`: inventory v1 and v2, Duel mock-up v1 and its zooms. |
| 0.7 | 2026-12-05 | Step 1 of 7 implemented: player model `js/shared-player-model.js` (`VolleyPlayer`: identity, stats per scope, catalogue, default tiers and the validated coach assignment), loaded on `index.html` and `spectator.html`, unit-tested. « 10 DERNIERS » = the last 10 rallies of the match (DOM-STATS-08). Decision D11 taken: the two panels ship in their « non disponible » state. |
| 0.8 | 2026-12-05 | Step 2a implemented: one role vocabulary and « Zone n » (`-20` to `-22` reworded with the decision D6 of the product owner), `js/shared-player-ui.js`. |
| 0.9 | 2026-12-05 | Step 2b implemented: the role palette is declared once in `css/player-card.css` (`-23` reworded: not `index-theme.css`, which the Spectator View cannot load), so the Spectator View follows the themes; shared chip `VolleyPlayerUI.chip` (sizes xs, sm, md, lg). The former chip classes move to the chip with their screens (steps 3, 4 and 7). |
| 0.10 | 2026-12-05 | Step 3 implemented: the player sheet `js/coach-sheet.js` (header card, zone, period « SET n » / « MATCH » / « 10 DERNIERS », sections K1, K2 and folded K3 from `VolleyPlayer.tiers`, tiles `VolleyPlayerUI.indicatorTile`); LIVE COURT and the sheet read `VolleyPlayer.stats` and `js/coach-live.js` computes nothing. `-103` made precise (`offered` / `evaluated`). Tabs (step 5), « Exporter la fiche » (step 7) and « Comparer » are not there yet. UI-COACH-LIVE-01 and -10 updated. |
| 0.11 | 2026-12-05 | Step 4 implemented: one way to open the sheet (`VolleyCoachParts.openPlayer`, `data-open-player` with origin, tab and list of origin) from LIVE COURT, « Joueurs », the Rallye Matrix (row label and pop-up « Ouvrir la fiche »), the Synthèse, the courts of « Vue coach » and « Équipe » and Alertes; the sheet opens on the requested player, substitute included (`-58`); ‹ › follow the list of origin; « ← Retour » restores the origin and its scroll. Retired: the « Joueurs » summary, « Voir le détail joueur », `renderDetail`, the matrix pop-up totals. The requested tab (`data-open-tab`) waits for step 5. The row label of the matrix keeps the row height (about 30 px, below the 44 px of 7.2): to decide with the coach (O5). |
| 0.12 | 2026-12-05 | Step 5 implemented: tabs « Impact », « Attaque » (OPP, OH, MB) and « Match » (`js/coach-sheet-tabs.js`); the score-gap chart is the shared `VolleyScoreGap`, called by the Synthèse (mode « summary ») and « Impact » (mode « player »: neutral area, white curve, overlay in the matrix colours with end shapes and « +n » / « −n » labels, the matrix row on the same columns, cursor by tap, ‹ ›, range input, detail line); « MATCH » stacks one chart per set (O14 as proposed), blue = « A touché la balle » as the matrix (O13 as proposed). « Attaque »: the rows of UI-COACH-OPP labelled « Efficacité nette », « Par set » with « MATCH », the two panels in their « non disponible » state (D11), the 5 last attacks. The page « Part & efficacité », its home card, `js/coach-attack.js`, `css/coach-attack.css` and the snapshots removed; UI-COACH-OPP archived as Superseded. |
| 0.13 | 2026-12-05 | Step 6 implemented: card « Indicateurs de la fiche joueur » in Réglages (`settings.js`, UI-HOME-16), pure helpers `VolleyPlayer.setTier`, `resetTiers`, `isDefaultTiers`, key `volleyLive.playerTiers.v1` (`VolleyDomain.STORAGE.playerTiers`, SYS-DATA); the sheet reads it. Tabs in the order of `-108`; rows keep the order of the default table so that a moved row stays under the finger; Réglages reopens on the first position. `-117` (export note) comes with the export, step 7. |
| 0.14 | 2026-12-05 | Step 7a implemented: shared table `VolleyPlayerUI.table` (presets « ranking » for « Joueurs », « summary » for the Synthèse); « Joueurs » reads `VolleyPlayer.stats` for its period and breaks ties by points then jersey (`-52`); « Exporter la fiche » in the sheet exports the player page of the report (UI-REPORTS-GENERATION-21) with the custom tiers note (`-117`); a consistency test checks « Joueurs », the sheet, the Synthèse table and the report against the model (`-89`). Deviation, to decide: the report (`js/report-model.js`) and the Synthèse (`js/coach-set-summary-model.js`) keep their own calculation of the player totals, kept equal to the model by that test; the export is the whole-match player page, so the period of the sheet is not applied to it (`-80`). On narrow screens the period and the export go to a second line of the sheet head. |
| 0.15 | 2026-12-05 | Step 7b implemented: the Spectator ranking reads `VolleyPlayer.stats` (counts of each skill for the set shown or the match; `spectator.html` loads `coach-live-config.js` for the rules) and its rows carry the shared chip (`-54`, `-78`). The former chip classes (`.avatar` of the timeline, `.mx-bubble`, `.ss-bubble`, `.coach-player-dot`, `.live-role`, `.at-badge`, `.runtime-role-*`, `.tm-role-pill`) stay as aliases for this release (`-30`): they read the single role palette of `css/player-card.css`, guarded by `tests/unit/player-ui.test.js`; their markup moves to `VolleyPlayerUI.chip` in the next release. |
| 1.0 | 2026-12-05 | Step 7c: implemented and moved from `TO_DO/` to `docs/specs/` as Current (mock-ups in `docs/img/player-card/`, inventory in `docs/`). Shared `VolleyPlayerUI.card` (« compact », « header ») and `counterStrip` used by LIVE COURT and the sheet; counter labels at 11 px; quality tests: sizes (`-90`), baseline in four themes (`-91`, `tests/visual_baselines/player_card_v1.json`), keyboard and reduced motion (`-92`), render time (`-93`), headers, precache and globals (`-94`, `-96`). Not implemented in 1.0, with their open points: the card « tile » of the capture (O16), the removal of the chip aliases (O17), the report table and calculation (O18), the Duel variant (4.15, UI-COACH-DUEL). |
| 1.1 | 2026-12-05 | « Où il marque » activated by the product owner: attack zone inferred from the rotation for OH and OPP, attacks only (`-159`); panel « Attaque par zone » with a drop-down list « Où il marque » / « Où il attaque en erreur » / « Où il attaque sans finir le point » (`-160`); `-153`, `-156` and D11 reworded. |
| 1.2 | 2026-12-06 | Chart « Impact »: the blue overlay is an attack without finishing the point (« A attaqué sans conclure »), a mere touch adds nothing (`-142`); two legends, curve and matrix row (`-144`); O13 decided. |
| 1.3 | 2026-12-06 | « Match »: the list of the player's actions is removed (`-65`). |
| 1.4 | 2026-12-06 | « Attaque sous pression » activated: side-out attacks grouped by the result of the reception before them, graded Erreur 0 / Continue 1 / Point 2 until the capture records a grade (`-154`); « Attaque par zone »: zones never given by the rule greyed, nothing shown for a zone without attack (`-153`); `-156`, D11 and O12 updated. |
| 1.5 | 2026-12-06 | « Attaque par zone »: three buttons « Marque », « Erreur », « Continue » instead of the drop-down list (`-160`); « Impact par rotation » in four colours on the attack limits of the position, red below 0 % (`-161`). |
| 1.6 | 2026-12-06 | LIVE COURT card (`compact`): role chip before the number, the other K1 indicators of the position on one line in small, no alert strip (the border and the indicator in cause take the status colour), the same size for every card (`-34`, `-38`); model `mainMetric` and `causeMetric`. |
| 1.7 | 2026-12-06 | LIVE COURT card: no zone badge above the card; the name in small (12 px), complete on up to two lines; card height 169 px (`-34`). |
| 1.8 | 2026-12-06 | « RÉGULARITÉ » (`receptionStability`) removed from the indicators of the sheet (product owner): default table of `-106` without it (OH K3, L K2); a stored setting that names it falls back to the default table (`-115`). | Tiles: the row of the latest results shows only the results recorded, without grey filler marks (with 3 results, 3 marks; the low sample is the red « ! » above, `-121`, `-122`).
| 1.9 | 2026-12-06 | « Attaque sous pression »: bar in three segments with their percentage inside, in the colours of the theme, and the chip « Efficacité » in the volleyball format (`-154`, product owner). |
| 1.10 | 2026-12-06 | « Attaque par zone »: no view buttons; each zone shows one bar of three segments, green points, blue in play, red faults, as wide as their counts (`-153`); `-160` retired. |
| 1.11 | 2026-12-06 | « Attaque »: the chip « Efficacité » as high as the bar (`-154`); no list of the 5 latest attacks (`-151`, `-157` retired). |
| 1.12 | 2026-12-06 | `header` card: role chip before the number, smaller name, no « Zone n », no status pill, the alert without its percentage (`-35`, `-38`, `-102`). « Attaque par zone »: only the counts in the coloured segments, which fill the cell; no zone numbers (`-153`). |
| 1.13 | 2026-12-06 | The page « Équipe » is « Rotations »: the chips of its court open the sheet (`-74`, UI-COACH-ROTATIONS 2.0). |
| 1.14 | 2026-12-08 | The page « Joueurs » is replaced by « Équipe » (UI-COACH-ROSTER 2.0): a tap on a card selects it, the sheet opens from « Fiche joueur » (`-71`). |
| 1.15 | 2026-12-08 | Sheet: « Comparer avec un autre joueur » (`-162`) and the momentum band under the header card (`-163`). |
| 1.16 | 2026-12-08 | The button of `-162` reads « ⇄ Comparer » (full sentence in the tooltip): the long label wrapped and pushed the key indicators below the fold on an iPad mini. |
| 1.17 | 2026-12-08 | The baseline of the player blocks tolerates 3 px on the height of a tile (fonts of Windows and of the Linux CI, `-91`). |
| 1.18 | 2026-12-09 | The notion of tiers K1 / K2 / K3 is removed from the sheet and from Réglages (product owner): one section « Indicateurs » (`-97` to `-106`), no fold, no setting, the key `playerTiers` deleted on load; `-108` to `-119` retired; the Duel and LIVE COURT keep the default tiers (`-107`, `-125`). Trend rule of `-14` follows DOM-STATS-13. |
| 1.19 | 2026-12-09 | « Implication » has two curves, first intention and all attacks (`-99`). The sheet loses its application header (`-61`); « Attaque », « Impact » and « Match » are three open sections in this order, no tabs (`-61`, `-139`); « Sollicitation » is removed and « Implication » gets a curve (`-99`); money time on the score-gap charts (`-164`). |
| 1.20 | 2026-12-09 | The sheet opens with the tab bar and the background of the other pages, and the title bar of the indicators is removed (`-61`, `-100`); the grid has two columns under 700 px. |
| 1.21 | 2026-12-09 | The head of the sheet is the one of « Analyse » (title, return button, period, « Comparer », « Exporter »; no player name, `-61`); evolution card of an indicator (`-165`, scale following the data); the buttons of the head are the thin ones of the other pages, 28 px (`-61`); delta and money-time figures in the Match table (`-166`). |
| 1.22 | 2026-12-09 | List of the sets under « SET n » (`-60`); money time = the last 5 points of the set (`-164`); evolution scale follows the data (`-165`); the two curves of « Implication » in two colours; the head buttons are the thin ones of the other pages. |
| 1.23 | 2026-12-09 | Evolution card: follows the period of the sheet, coloured by zone with the dashed limits, block in /set, every action listed under the chart; the money-time figures of the Match table are no longer bold (`-165`, `-166`). |
| 1.24 | 2026-12-09 | « Impact » and the whole sheet follow the set chosen at the top; only « Match » keeps every set (`-60`); the rotation in progress is marked only when the period contains the set in progress. |
| 1.25 | 2026-12-09 | Evolution card: the curve stays white, only the background zones carry the green / orange / red (`-165`). |
| 1.26 | 2026-12-09 | The line of the title and its buttons are frozen under the tab bar; the left column stays under them (`-61`). |
| 1.27 | 2026-12-10 | « Impact par rotation » is a radar of the net efficiency by rotation with the share at the end of each axis and a detail table below (`-161` rewritten, `-168`); a rotation under 3 attempts is outside the polygon; passages on the former table updated (`-151`). |
| 1.28 | 2026-12-10 | « Impact par rotation »: the radar is replaced by six columns, net efficiency above and share below, on scales that follow the values; colours on the limits of the position; one band for the selected rotation (`-161`, `-168`). |
| 1.29 | 2026-12-10 | « Après réception / transition » in two cards with the comparison to the other attackers (`-169`). |
| 1.30 | 2026-12-10 | Sections « Distribution », « Réception » and « Service » as graphs (`-170` to `-172`, `-61`, `-139`); serve rule on the SERVICE tile (`-45`, O4 closed); third figure of the counter strip is the main indicator, no « ≈ » (`-40`, `-41`); no trend arrow on the header card (`-35`); no cut text, block follows the period (`-173`, `-174`); a finished match has no rotation in progress (`-168`); « Par set » coloured (`-169`); money-time note (`-166`). |
| 1.31 | 2026-12-10 | A row of « Classement » opens the sheet (`-175`); serve limits accepted (O4). |
| 1.32 | 2026-12-10 | Set quality on the recorded quality (`-176`); no serve indicator for the libero (`-106`); three efficiency colours (`-161`); signed percent under pressure (`-154`); wording and numbers (`-177`); `-121` aligned with `-173`. |
| 1.33 | 2026-12-10 | Reception on three levels (`-154`, `-170`, `-171`); middle blocker attacks from zone 3 (`-153`, `-159`); « NA » (`-133`, `-161`, `-171`); shortcuts to the sections (UI-COACH-21). |
