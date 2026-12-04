# UI-PLAYER-CARD — Player card optimisation: shared components and the unified player sheet

| Field | Value |
|---|---|
| Spec ID | `UI-PLAYER-CARD` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 0.1 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-12-04 |
| Source of truth | None yet. Baseline measured on VolleyLive v1.28.0 build 226 (inventory `VolleyLive_Interfaces_Joueur_Inventaire.docx`). Target code: `js/shared-player-model.js`, `js/shared-player-ui.js`, `css/player-card.css`. |
| Related specs | UI-COACH-LIVE, UI-COACH-PLAYERS, UI-COACH-MATRIX, UI-COACH-SET-SUMMARY, UI-COACH-OPP, UI-COACH-HOME, UI-CAPTURE, UI-SUBS, UI-SETLINEUP, UI-TEAMS, UI-REPORTS-GENERATION, UI-SPECTATOR-RANKING, UI-SPECTATOR-TIMELINE, DOM-STATS, DOM-THRESHOLDS, SYS-ARCH, SYS-DESIGN, SYS-I18N, SYS-PWA, SYS-QA; drafts UI-COACH-ROSTER, UI-COACH-DUEL, UI-COACH-COMPARE, UI-COACH-ANALYSIS, UI-SPECTATOR-FOLLOW |

## 1. Purpose

VolleyLive shows a player in 27 places (Coach View 12, capture 8, Teams 1, reports 4, Spectator View 2). Each place was built
with its own markup, its own CSS class and, for statistics, its own calculation. The result is eight role-chip classes, four
parallel calculations of the same figures, four rankings, and only two ways to reach a player's detail (and one of them opens
the wrong player for a substitute).

This spec replaces that with **five shared building blocks** (chip, card, KPI strip, skill panel, table), **one player model**
that computes every figure once, and **one player sheet**, the existing PLAYER FOCUS, opened by a tap on any player. It is
written for the coach, who reads a player in seconds at the bench, and for the developer, who must change a figure or a look
in one place.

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
| UI-COACH-OPP | The page becomes the tab « Attaque » of the sheet (decision D2). |
| DOM-STATS, DOM-THRESHOLDS | Unchanged and normative; the model implements them once. |
| SYS-DESIGN | `SYS-DESIGN-02` (role palette) is implemented once; `-04` (44 px) and `-08` (never colour alone) are tested on the family. |

### 2.2 Impact on official specs

These specs change in the same commit as the code that implements this spec (README convention).

| Spec | Change |
|---|---|
| UI-COACH-LIVE | `-03`, `-09`: the card and the sheet header use the shared card; `-07`: the tap opens the sheet at the tab « Compétences »; `-08`: ‹ › follow the list of origin; `-10`: panels extended with SERVICE; new period selector. |
| UI-COACH-PLAYERS | Retire `-03`, `-04`, `-06` and the « Known gap » note; `-01`, `-02`, `-05` kept; a row opens the sheet. |
| UI-COACH-MATRIX | `-02`: player label opens the sheet; `-11`: pop-up without totals, with « Ouvrir la fiche ». |
| UI-COACH-SET-SUMMARY | The « Joueurs » table uses the `summary` preset; rows open the sheet. |
| UI-COACH-OPP | Page content moved to the tab « Attaque »; entry from the home card opens the sheet. |
| UI-COACH-HOME | `-05`: the « Part & efficacité » card opens the sheet at « Attaque ». |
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
| UI-COACH-COMPARE | Owns the indicator catalogue per position; the skill panels of the sheet follow it. |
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
| `UI-PLAYER-CARD-01` | The Coach View, the Spectator View and the reports show a player only through the five shared blocks (chip, card, KPI strip, skill panel, table) and, in the Coach View, the player sheet; the capture and Teams screens reuse the chip tokens. | Inventory: 27 places, 8 chip classes |
| `UI-PLAYER-CARD-02` | A tap on a player's chip, card or row opens the sheet of that player at every entry point of 4.10; the capture screens, which choose the author of an action, are excepted. | Inventory: 2 entries today |
| `UI-PLAYER-CARD-03` | The sheet has fixed content and layout; period and tab are the only choices and are not a configuration. | REQ1, REQ2 |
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
| `UI-PLAYER-CARD-14` | The trend of each skill (last 5 contacts against the 5 before, ±10 points) is computed once and is the only trend of the application; any other measure (momentum of UI-COACH-ROSTER) is derived from it or is a distinct named measure. | DOM-STATS-13; UI-COACH-LIVE-14 |
| `UI-PLAYER-CARD-15` | `lastFive[skill]` returns the five latest results, oldest to newest (point, neutral, error). | UI-COACH-LIVE-10, -15 |
| `UI-PLAYER-CARD-16` | `curve[skill]` returns the series of the chart, or `null` with a reason when the contacts are not in the document. | UI-COACH-LIVE-11, -13 |
| `UI-PLAYER-CARD-17` | The model also returns `perRotation` (UI-COACH-OPP), `perSet` (actions, points, errors), `rallies` (state per rally as UI-COACH-MATRIX-04) and `substitutions` (in, out, set, score). | UI-COACH-OPP; UI-COACH-MATRIX |
| `UI-PLAYER-CARD-18` | The results are plain frozen data, deterministic for the same input, and memoised per source, number and scope until the events change. | SYS-ARCH-08 |
| `UI-PLAYER-CARD-19` | A figure that is not available is `null` with a `reason` code, never `NaN`, `0` or an empty string; the screens show « NA » with the reason. | UI-COACH-LIVE-11 |

### 4.3 Identity and vocabulary

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-20` | One role vocabulary in every screen: the codes S, OH, MB, OPP, L and the keys `player.role.<code>` (short label and long label: « Passeur », « Réceptionneur-attaquant », « Central », « Pointu », « Libéro »); `SET`, `SETTER` and `LIB` are retired from the interface. | Inventory M7; decision D6 |
| `UI-PLAYER-CARD-21` | The long role label is in the neutral masculine form in French (no « Réceptionneuse-attaquante »). | Decision D6 |
| `UI-PLAYER-CARD-22` | « Poste » always means the role; the court position is « Zone n » (today « Poste n » on LIVE COURT, PLAYER FOCUS, the court cards, and « Pn » in the capture sheets). | Inventory M7; decision D6 |
| `UI-PLAYER-CARD-23` | The role palette `--role-<code>` and `--role-<code>-text` is declared once in `css/index-theme.css` and overridden per theme in `css/themes.css`; `spectator.css` no longer declares it. | SYS-DESIGN-02, -09 |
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
| `UI-PLAYER-CARD-34` | The `compact` card is 230 × 158.5 px from 1133 px of width and at least 183 × 158 px in iPad portrait; it shows number, name, role chip, status border, trend arrow (42 × 42 px), zone badge (32 × 32 px), KPI strip and alert strip. | UI-COACH-LIVE-03, -04 |
| `UI-PLAYER-CARD-35` | The `header` card is 279 × 294 px (at least 250 × 294 px in portrait); it shows identity, status pill, an alert zone of 48 px always reserved, and the KPI strip. | UI-COACH-LIVE-09, -16 |
| `UI-PLAYER-CARD-36` | The `tile` is at least 83 × 78 px on a 390 px wide phone, with number at least 29 px, role at least 12 px and name at least 11 px (9 px today). | Inventory K1 |
| `UI-PLAYER-CARD-37` | A card never overflows: it drops the zone label, the role label and the alert text before it reduces the number and the name; all cards of one family have the same size. | UI-COACH-LIVE-16 |
| `UI-PLAYER-CARD-38` | The border, the status pill and the alert take the status colour; « Bon » is green only with 5 or more actions of the main skill. | UI-COACH-LIVE-16 |
| `UI-PLAYER-CARD-39` | A card that opens the sheet is one button labelled « Ouvrir Player Focus pour {name} », opened by Enter and Space, with a visible focus ring. | UI-COACH-LIVE-12; SYS-DESIGN-04 |

### 4.6 KPI strip

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-40` | `VolleyPlayerUI.kpiStrip(stats, {size})` shows PTS, ERR and EFF in three cells; the label is at least 11 px and the value 20 px (`compact`) or 26 px (`header`). | Inventory: labels 10 px today |
| `UI-PLAYER-CARD-41` | EFF is a signed whole percent (« +21% »), prefixed « ≈ » when derived and « NA » below the sample. | UI-COACH-LIVE-03 |
| `UI-PLAYER-CARD-42` | The strip is 41 px high in `compact` and 59 px in `header`; its width follows the card. | Inventory C3, C4 |

### 4.7 Skill panel

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-43` | `VolleyPlayerUI.skillPanel(stats, skill)` draws ATTAQUE, BLOC, RÉCEPTION, DÉFENSE and SERVICE (added); the panels offered follow the position (DOM-THRESHOLDS), and a skill not evaluated for the position shows « N/A ». | Inventory M3 |
| `UI-PLAYER-CARD-44` | A panel shows the value coloured by status, the raw counts, the sample state, the trend, the counters, the 5 latest results and the curve as UI-COACH-LIVE-10, -13, -14 and -15 state. | UI-COACH-LIVE |
| `UI-PLAYER-CARD-45` | The SERVICE panel shows services, aces and errors with a neutral value until DOM-THRESHOLDS defines a serve rule. | Open point O4 |
| `UI-PLAYER-CARD-46` | A panel is 431 × 316 px in the 2 × 2 grid of 873 × 642 px at 1180 × 820, at least 266 × 280 px, with a curve at least 84 px high (120 px at the baseline), a header of 39 px and a summary of 48 px. | Inventory C5 |
| `UI-PLAYER-CARD-47` | Panels are in two columns from 540 px of content width and one column below. | SYS-DESIGN-05 |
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
| `UI-PLAYER-CARD-60` | The header holds the `header` card, the zone mini-court and the period selector « SET n », « MATCH », « 10 DERNIERS » (default: the set in progress), with buttons of at least 44 px. | Inventory M4 |
| `UI-PLAYER-CARD-61` | Under the header, four tabs of at least 44 px: « Compétences » (default), « Rallyes », « Attaque » (only OPP, OH, MB) and « Match »; each tab fits the screen height without vertical scroll on an iPad in landscape and portrait. | UI-COACH-LIVE-01 |
| `UI-PLAYER-CARD-62` | « Compétences » shows the skill panels of 4.7. | 4.7 |
| `UI-PLAYER-CARD-63` | « Rallyes » shows the player's row of the Rallye Matrix (same cells and colours) and the state strip of the latest rallies; the per-skill « 5 DERNIERS » stay in the panels because they measure contacts, not rallies. | UI-COACH-MATRIX-04 |
| `UI-PLAYER-CARD-64` | « Attaque » shows Part, Efficacité, % points, impact per rotation and after reception / transition of UI-COACH-OPP for the player. | UI-COACH-OPP; decision D2 |
| `UI-PLAYER-CARD-65` | « Match » shows the table per set (actions, points, errors), the substitutions (in, out, set, score) and the player's action list. | Inventory M5 |
| `UI-PLAYER-CARD-66` | The header actions are « Exporter la fiche » (4.11), « Comparer » (when UI-COACH-DUEL is implemented) and « ← Retour » to the origin. | Inventory M6 |
| `UI-PLAYER-CARD-67` | Without a match the sheet shows the empty variant (« NA » card and panels) as today. | UI-COACH-LIVE |
| `UI-PLAYER-CARD-68` | Opening pushes the `#player-focus` history state; going back restores the origin with its scroll and selection. | UI-COACH-HOME-05 |
| `UI-PLAYER-CARD-69` | A phone held in portrait shows the rotate message (SYS-DESIGN-05); on an iPad in portrait the header sits above the tabs. | SYS-DESIGN-05 |

### 4.10 Entry points

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-70` | A LIVE COURT card opens the sheet at « Compétences ». | UI-COACH-LIVE-07 |
| `UI-PLAYER-CARD-71` | A row of « Joueurs » opens the sheet at « Compétences »; the summary panel is retired (4.12). | UI-COACH-PLAYERS; decision D3 |
| `UI-PLAYER-CARD-72` | The player label of a Rallye Matrix row opens the sheet at « Rallyes »; the cell pop-up offers « Ouvrir la fiche ». | UI-COACH-MATRIX-02, -11 |
| `UI-PLAYER-CARD-73` | A row of the Synthèse « Joueurs » table opens the sheet at « Match ». | Inventory M1 |
| `UI-PLAYER-CARD-74` | A chip of « Organisation actuelle » (Vue coach, Équipe) opens the sheet at « Compétences ». | Inventory M1 |
| `UI-PLAYER-CARD-75` | A player named in Alertes (« #6 pour #11 ») is a link that opens the sheet at « Match ». | UI-COACH-INSIGHTS |
| `UI-PLAYER-CARD-76` | The home card « Part & efficacité » opens the sheet at « Attaque » for the first OPP. | UI-COACH-HOME-05 |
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
| `UI-PLAYER-CARD-85` | The « Part & efficacité » page is kept as a full-page zoom reached from the tab « Attaque » until decision D2 is taken. | Decision D2 |
| `UI-PLAYER-CARD-86` | Each retired class or function is listed in `tests/shared/test_architecture_rules.py`, which fails when it comes back. | Maintainability |

### 4.13 Quality

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-PLAYER-CARD-87` | A test scans `js/` and the CSS and fails when a role chip class or a role colour appears outside the shared files. | `UI-PLAYER-CARD-05` |
| `UI-PLAYER-CARD-88` | The model has Node unit tests on the test match: counts per scope, a substitute, the libero, missing contacts, determinism. | SYS-QA |
| `UI-PLAYER-CARD-89` | A consistency test checks that, for every player of the test match, LIVE COURT, the sheet, « Joueurs », the Synthèse table, the report table, the exported sheet and the Spectator ranking show the model's values. | Inventory: 4 calculations |
| `UI-PLAYER-CARD-90` | A size test measures every interactive element of the family: at least 44 × 44 px, text at least 11 px for labels and 13 px for names and values, on iPad landscape, iPad portrait, iPad mini landscape and iPhone. | SYS-DESIGN-04; UI-COACH-OPP-21 |
| `UI-PLAYER-CARD-91` | Visual baselines freeze each variant in the four themes (Nuit, Carbone, Clair, Intense), after `tests/coach/test_matrix_baseline.py`. | SYS-DESIGN-09 |
| `UI-PLAYER-CARD-92` | The family is keyboard-operable in reading order and honours `prefers-reduced-motion`. | SYS-DESIGN-06 |
| `UI-PLAYER-CARD-93` | Opening the sheet and switching a tab render within 100 ms on the test match in the browser tests (threshold to confirm). | Performance budget |
| `UI-PLAYER-CARD-94` | The new files are in the `sw.js` precache and in `SOURCE_MANIFEST_v1.28.0.txt`, and the build counter is bumped. | SYS-PWA |
| `UI-PLAYER-CARD-95` | Every text comes from `player.*` keys with the same key set in French and English. | SYS-I18N |
| `UI-PLAYER-CARD-96` | Each new module names its spec in its header (`Spec: docs/specs/UI-PLAYER-CARD.md`) and its globals are declared in `eslint.config.js`. | README; SYS-ARCH-04, -05 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match loaded | Cards and sheet in the empty variant (« NA », zero counts). |
| Substitute (never on court) | Sheet opens on him; status `neutral`; zone empty; tabs « Compétences » and « Match » filled from the scope. |
| Libero | Role `L`; attack, block and serve panels « N/A » by position; reception and defence evaluated. |
| Player without action in the scope | Zero counts, « Échantillon limité », no alert. |
| Capture v1 without intermediate contacts | Curves `null` with the reason; counts still shown. |
| Position not evaluated for a skill | Panel « N/A », tooltip with the preset and the position. |
| Opened from a list, player removed by a filter | ‹ › keep the list of origin; the sheet stays on its player. |
| Spectator document without opponent players | Only HOME players have chips (UI-SPECTATOR). |
| Narrow content (< 540 px) | Panels in one column; the chip keeps number and role. |

### 5.1 Decisions to take

| # | Decision | Recommendation |
|---|---|---|
| D1 | The sheet is the full-screen PLAYER FOCUS (not a side panel on « Joueurs »). | Full screen, as today. |
| D2 | « Part & efficacité » becomes the tab « Attaque » and the page disappears. | Yes, keep the page as a zoom for one release. |
| D3 | A row of « Joueurs » opens the sheet directly (summary retired). | Yes. |
| D4 | One default ranking (delta) with the criterion written, or several criteria to choose. | One, plus the criteria of the spectator ranking. |
| D5 | A spectator detail in this version. | No: UI-SPECTATOR-FOLLOW. |
| D6 | Vocabulary: S, OH, MB, OPP, L codes; « Zone n » for the court position; neutral masculine labels. | Yes. |
| D7 | Back from the sheet goes to the origin screen, scroll kept. | Yes. |
| D8 | The `netEfficiency` label « Efficacité nette » for the figure of UI-COACH-OPP. | Yes, to confirm with the coach. |

### 5.2 Open points

| # | Point |
|---|---|
| O1 | Exact minimum text sizes: 11 px for labels and 13 px for names and values are proposals; UI-COACH-HOME-17 and UI-COACH-OPP-21 already require 13 px. |
| O2 | The 100 ms render budget (`-93`) must be measured on a real iPad mini before it is frozen. |
| O3 | The trend rule of UI-COACH-ROSTER and UI-COACH-COMPARE (normalised variation) differs from DOM-STATS-13: one rule is to be chosen. |
| O4 | A serve rule in DOM-THRESHOLDS (the SERVICE panel is neutral until then). |
| O5 | Whether the tab « Rallyes » also lets the coach pick a window (5, 10, all) as the matrix does. |
| O6 | Whether the opponent players ever get a chip (only « A » exists today). |

## 6. Data

The model reads the Coach or Spectator data built by `statistics/adapter.js` (SYS-JSON) and writes nothing; storage keys are
unchanged (SYS-DATA).

```text
VolleyPlayer.identity(source, number) -> { number, name, role, roleKey, zone, presence }
VolleyPlayer.stats(source, number, scope) -> {
  points, errors, delta,
  attack:    { attempts, kills, errors, blocked, efficiency, netEfficiency, sample, status, trend, lastFive, curve },
  block:     { blocks, sets, perSet, sample, status, trend, lastFive, curve },
  reception: { total, positive, errors, sample, status, trend, lastFive, curve },
  serve:     { total, aces, errors, sample, trend, lastFive },
  defence:   { total, good, errors, sample, status, trend, lastFive, curve },
  status, perRotation, perSet, rallies, substitutions,
  reasons: { <figure>: 'NO_INTERMEDIATE_CONTACTS' | 'SAMPLE' | 'NOT_EVALUATED' | ... }
}
scope = { kind: 'set', set: n } | { kind: 'match' } | { kind: 'last10' }
```

A figure that is not available is `null` and has an entry in `reasons`.

## 7. Interface

### 7.1 Files, namespaces and load order

| File | Namespace | Role | Loaded |
|---|---|---|---|
| `js/shared-player-model.js` | `VolleyPlayer` | Pure model (4.2) | `index.html` and `spectator.html`, after `js/shared-domain.js` and `statistics/adapter.js` |
| `js/shared-player-ui.js` | `VolleyPlayerUI` | Markup of chip, card, KPI strip, skill panel, table (4.4 to 4.8) | After `js/shared-i18n.js` |
| `css/player-card.css` | — | `--pc-*` tokens derived from `--role-*` and the status tokens, size classes | After `css/index-theme.css`, before `css/themes.css` |
| `js/coach-sheet.js` | `VolleyCoachParts` | The sheet (header, tabs, navigation), replaces the PLAYER FOCUS part of `js/coach-live.js` | After `js/coach-live.js` |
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
| KPI strip | label 10 px, value 20 / 26 px | label ≥ 11 px |
| Skill panel | 431.3 × 316 (landscape), 413.5 × 280.7 (mini), 266 × 316 (portrait) | ≥ 266 × 280 |
| Curve | 413 × 120 (84 high on mini) | ≥ 84 high |
| Ranking row | 43 high (Joueurs) | ≥ 44 high |
| Synthèse row | 51 high | 44 to 51 |
| Matrix cell | 22 × 22 | unchanged (read-only, see O5), hit area of the row label ≥ 44 |
| Delete / sort buttons (capture history, Teams) | 28 / 36 / 34 | ≥ 44 (outside this spec: SYS-DESIGN-04) |

### 7.3 Entry points

| Screen | Element | Opens | Tab |
|---|---|---|---|
| LIVE COURT | card | sheet | Compétences |
| « Joueurs » | row | sheet | Compétences |
| Rallye Matrix | row label; pop-up link | sheet | Rallyes |
| Synthèse | « Joueurs » row | sheet | Match |
| Vue coach, Équipe | court chip | sheet | Compétences |
| Alertes | player link | sheet | Match |
| Accueil Coach | « Part & efficacité » | sheet | Attaque |

### 7.4 Migration map

| Today | Becomes |
|---|---|
| `.coach-player-dot`, `.live-role`, `.mx-bubble`, `.ss-bubble`, `.at-badge`, `.avatar`, `.runtime-role-*`, `.tm-role-pill` | `chip` (aliases for one release) |
| `livePlayerStats`, `skillEfficiency` (`coach-live.js`), `playerStats` (`coach-players.js`), matrix and Synthèse totals, `report-model.js` player part, `rankingRows` | `VolleyPlayer.stats` |
| LIVE COURT card, PLAYER FOCUS identity card | `card` `compact`, `header` |
| « Joueurs » summary, matrix pop-up totals, `renderDetail` | retired |
| Joueurs, Synthèse, report and spectator tables | `table` presets |
| `spectator.css` `--role-*` | removed |

## 8. Accessibility and language

- A card, a chip that opens the sheet and a row are buttons or have `role="button"` with a label « Ouvrir Player Focus pour {name} »; ‹ › and the tabs have labels; tabs use `role="tablist"`, `role="tab"`, `aria-selected`.
- Status is text (« Bon », « À surveiller », « Difficulté ») next to the colour; the role is the code in the chip.
- Targets at least 44 × 44 px; focus ring visible in all four themes; reduced motion honoured.
- Texts come from `player.*` keys (roles, zone, tabs, periods, actions, reasons) in French and English; product names PLAYER FOCUS, LIVE COURT and statistic codes stay in English (UI-COACH-LIVE-12).

## 9. Acceptance and traceability

Every test below is **planned**; none exists yet.

| Requirement | Verified by |
|---|---|
| `UI-PLAYER-CARD-01`, `-05`, `-30`, `-86`, `-87` | `tests/shared/test_architecture_rules.py` (planned) |
| `UI-PLAYER-CARD-02`, `-57`, `-58`, `-59`, `-70` to `-79` | `tests/coach/test_player_sheet.py::test_every_entry_point_opens_the_right_player` (planned) |
| `UI-PLAYER-CARD-03`, `-61`, `-62`, `-63`, `-64`, `-65` | `tests/coach/test_player_sheet.py` (planned) |
| `UI-PLAYER-CARD-04`, `-06`, `-89` | `tests/unit/player-consistency.test.js`, `tests/coach/test_player_consistency.py` (planned) |
| `UI-PLAYER-CARD-07` to `-19`, `-88` | `tests/unit/player-model.test.js` (planned) |
| `UI-PLAYER-CARD-20` to `-22`, `-95` | `tests/unit/i18n-player.test.js`; manual review in French (planned) |
| `UI-PLAYER-CARD-23`, `-24`, `-25`, `-31` | `tests/unit/themes.test.js` extended; `tests/shared/test_player_components.py` (planned) |
| `UI-PLAYER-CARD-26` to `-29`, `-32` | `tests/shared/test_player_components.py::test_chip_variants_and_sizes` (planned) |
| `UI-PLAYER-CARD-33` to `-42` | `tests/shared/test_player_components.py::test_card_and_kpi_contracts` (planned) |
| `UI-PLAYER-CARD-43` to `-48` | `tests/coach/test_player_sheet.py::test_skill_panels` (planned) |
| `UI-PLAYER-CARD-49` to `-55` | `tests/shared/test_player_components.py::test_table_presets` (planned) |
| `UI-PLAYER-CARD-56`, `-60`, `-66` to `-69` | `tests/coach/test_player_sheet.py` (planned) |
| `UI-PLAYER-CARD-80`, `-81` | `tests/library/test_match_report.py` extended (planned) |
| `UI-PLAYER-CARD-82` to `-85` | `tests/coach/test_coach_views.py` updated (planned) |
| `UI-PLAYER-CARD-90`, `-92` | `tests/shared/test_player_sizes.py` (planned) |
| `UI-PLAYER-CARD-91` | `tests/coach/test_player_card_baseline.py` against `tests/visual_baselines/player_card_v1.json` (planned) |
| `UI-PLAYER-CARD-93` | `tests/coach/test_player_sheet.py::test_open_and_tab_switch_budget` (planned; threshold O2) |
| `UI-PLAYER-CARD-94` | `tests/capture/test_capture_regressions.py::test_pwa_cache_version_and_shell_assets` extended (planned) |
| `UI-PLAYER-CARD-96` | ESLint globals; manual review of headers |

## 10. History

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-04 | First version, from the inventory of the player interfaces (27 places, 8 chip classes, 4 calculations, 4 rankings) and the sizes measured on v1.28.0 build 226. |
