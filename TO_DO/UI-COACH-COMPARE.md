# UI-COACH-COMPARE — Coach View: position comparison with position-specific indicators

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-COMPARE` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 1.2 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-12-07 |
| Source of truth | The indicators are implemented by the player model (`VolleyPlayer.metrics`, `tiers`, `defaultTiers`, UI-PLAYER-CARD 4.14); this page, not built yet, adds the comparison of two to four players on top of it. |
| Related specs | [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md) (references by position, normative), [DOM-STATS](../docs/specs/DOM-STATS.md), [UI-COACH](../docs/specs/UI-COACH.md), [UI-COACH-HOME](../docs/specs/UI-COACH-HOME.md), [UI-COACH-PLAYERS](../docs/specs/UI-COACH-PLAYERS.md) (entry), [UI-COACH-LIVE](../docs/specs/UI-COACH-LIVE.md) (PLAYER FOCUS), [UI-COACH-OPP](../docs/specs/UI-COACH-OPP.md) (« Part & efficacité »), [SYS-DESIGN](../docs/specs/SYS-DESIGN.md), [SYS-I18N](../docs/specs/SYS-I18N.md), [SYS-DATA](../docs/specs/SYS-DATA.md), [SYS-JSON](../docs/specs/SYS-JSON.md), [DOM-ROTATION](../docs/specs/DOM-ROTATION.md), [DOM-SUBS](../docs/specs/DOM-SUBS.md); drafts: [UI-COACH-DUEL](UI-COACH-DUEL.md), [UI-COACH-ROSTER](../docs/specs/UI-COACH-ROSTER.md), [UI-COACH-ANALYSIS](UI-COACH-ANALYSIS.md), [UI-COACH-GRID](UI-COACH-GRID.md), [UI-SPECTATOR-FOLLOW](UI-SPECTATOR-FOLLOW.md) |

## 1. Purpose

A Coach View page that compares, for one position, the players holding it (two to four) on four indicators chosen
for that position: one bar per player and indicator against a reference, an evolution sparkline with a trend arrow
and word, a « Lecture rapide » summary and the raw numbers one tap away. The coach, during a timeout, sees in
about 2–3 seconds who leads each performance indicator, who is under the reference, who is moving, and whether a
high-looking value rests on enough volume.

This spec also defines the **indicator catalogue** of the position views: which indicators each position shows, how
they are computed, which of them are not pure performance measures (involvement, distribution) and therefore are
described, not ranked. The drafts [UI-COACH-DUEL](UI-COACH-DUEL.md), [UI-COACH-ROSTER](../docs/specs/UI-COACH-ROSTER.md),
[UI-COACH-ANALYSIS](UI-COACH-ANALYSIS.md) and [UI-SPECTATOR-FOLLOW](UI-SPECTATOR-FOLLOW.md) refer to it for
indicators, rolling windows, trend classification and sample thresholds.

Product rule: **compare what is comparable.** Quality indicators are ranked against the reference. Usage and
distribution indicators are described, not ranked. Every value stays honest about its sample size.

## 2. Scope

**Reconciliation of 2026-12-07 (product owner).** Two parts of this spec were written before the player model and the
player sheet (UI-PLAYER-CARD) existed. They are aligned, not duplicated:

- **One catalogue, one implementation.** The indicator catalogue (4.3) stays the reference for what each position
  shows; it is implemented once, by `VolleyPlayer` (`metrics`, `tiers`, `defaultTiers`) and drawn by `VolleyPlayerUI`.
  This page computes no formula of its own: it reads `VolleyPlayer.stats(...).metrics[metricId]`. A difference between
  a formula written here and the model is resolved in favour of the model and recorded in the open points.
- **One trend.** The only trend of the application is the one of UI-PLAYER-CARD-14 and DOM-STATS-13 (last 5 actions
  against the 5 before, ±10 points). The normalised-variation rule of version 1.1 (`-55`) is retired; the other
  parts of 4.10 (windows of the sparklines, sample thresholds) are kept.

- In scope: the page (entry, position and period selection, player chips, four columns, evolution sparklines,
  « Lecture rapide »), the three column types (`PERFORMANCE`, `WORKLOAD`, `PROFILE`), the indicator catalogue, the
  fixed column set of the five positions (OH, OPP, MB, S, L), the Setter « DISTRIBUTION » strip, single-player
  positions, rolling windows, sample thresholds, trend rule, reference resolution and normalisation, the « Lecture
  rapide » rules, interactions and detail panels, the data contract, the visual rules of the column types, the
  acceptance fixtures and the implementation sequence.
- Out of scope: the head-to-head screen of two players ([UI-COACH-DUEL](UI-COACH-DUEL.md)); the roster screen
  and player cards ([UI-COACH-ROSTER](../docs/specs/UI-COACH-ROSTER.md)); the player × action analysis
  ([UI-COACH-ANALYSIS](UI-COACH-ANALYSIS.md)); the square-module grid and reusable cards
  ([UI-COACH-GRID](UI-COACH-GRID.md)); the Spectator View ([UI-SPECTATOR-FOLLOW](UI-SPECTATOR-FOLLOW.md),
  [UI-SPECTATOR-VIDEO](UI-SPECTATOR-VIDEO.md), [UI-SPECTATOR-NOW](UI-SPECTATOR-NOW.md)); numeric thresholds
  ([DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md)); any user configuration of the Coach View (removed, REQ1).

### 2.1 Earlier documents (not in the repository)

This spec extends two earlier documents that are **not in the repository**: *Position Quick Comparison (Opposite
reference implementation) v1.0* and *Position Comparison — Functional and UX Specification v1.0* (radar, bullet and
trend views). What is carried over, as stated by this document (the originals could not be checked):

| Carried over from v1.0 | Where in this spec |
|---|---|
| The validated visual: four columns, one bar per player, dashed reference line, « MEILLEUR » badge, evolution sparklines, trend arrow and word, « Lecture rapide » (image in section 7) | 4.1, 4.2, 7.1 |
| The Opposite configuration (Attack, Block, Defence, Serve) | `-29` |
| Interactions: tap a bar, a sparkline, a column header, a player chip, a « Lecture rapide » line | `-66` |
| Design tokens of v1.0 (background, card, text, player colours, bar radius, sparkline stroke, padding) | not available; the Coach View themes and `--cv-*` tokens apply (`-72`, `-73`) |

What v1.1 adds: a dedicated set of indicators for each of the five positions; three column types; « MEILLEUR » on
`PERFORMANCE` columns only; the neutral Setter distribution strip; single-player positions; a shared indicator
catalogue (the swap option of the catalogue is on hold, 4.12).

| Topic | v1.0 | v1.1 (this spec) |
|---|---|---|
| Indicators | Opposite only (Attack, Block, Defence, Serve) | A dedicated set for each of the 5 positions |
| Column types | One type (performance) | Three types: `PERFORMANCE`, `WORKLOAD`, `PROFILE` |
| « MEILLEUR » badge | Every column | `PERFORMANCE` columns only |
| Setter distribution | Not specified in the view | Neutral `PROFILE` strip under the card |
| Single-player positions | Not specified | Setter / Libero in a 5-1 or one-libero system |
| Indicator catalogue | — | Shared catalogue (swap option on hold) |

Why: a coach cannot read « who is best » on involvement, distribution or workload the same way as on efficiency.
Mixing them would create misleading rankings. Each position uses indicators relevant to its role, and each
indicator declares how it is rendered.

### 2.2 Relationship with the official specs

| Official spec | Relationship |
|---|---|
| [UI-COACH-PLAYERS](../docs/specs/UI-COACH-PLAYERS.md) | Extends: a new control « Comparer le poste › » in the player summary, next to « Part & efficacité › » (`-06`); the ranking by delta, the summary cards and « Voir le détail joueur » are unchanged. |
| [UI-COACH-LIVE](../docs/specs/UI-COACH-LIVE.md) | Extends, supersedes nothing: PLAYER FOCUS (`-10`) details one player; this page compares several players with the same attack, block, reception and defence values and the same references (`-16`, `-17`, `-18`, `-20`). |
| [UI-COACH-OPP](../docs/specs/UI-COACH-OPP.md) | Extends, supersedes nothing: « Part & efficacité » stays the deep view of one attacker. `attackInvolvement` is its Share (`-24`); its position selector keeps SET and LIB disabled. |
| [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md), [DOM-STATS](../docs/specs/DOM-STATS.md) | Normative for formulas and references; this spec adds indicators and references them cannot supply (`-19`, `-21` to `-23`, `-25`, `-26`). |

### 2.3 Impact on official specs

Nothing is implemented, so no official spec changes now. On implementation, these official specs change (or are
checked), unless the decision in brackets goes the other way:

| Official spec | Requirement to add or update |
|---|---|
| UI-COACH-PLAYERS | New requirement after `UI-COACH-PLAYERS-06`: control « Comparer le poste › » opening this page (`-01`). Section 7 gets the new selector. |
| UI-COACH, UI-COACH-HOME | Only if the page gets its own tab or home card (decision D1): `UI-COACH-02` (fixed tab bar), `UI-COACH-HOME-03` (fixed card order), `UI-COACH-HOME-12` (attention rules). With the entry from « Joueurs » (`-01`) they are unchanged. |
| DOM-STATS | New requirements after `DOM-STATS-20` for `serveEffectiveness`, `setQuality`, `attackOnSets`, `receptionStability`, `defensiveInvolvement`, `setDistribution` (`-19`, `-21` to `-23`, `-25`, `-26`) and for the series and trend of this page (`-53`, `-55`), which differ from `DOM-STATS-13` and `UI-COACH-LIVE-14` (decision D4). |
| DOM-THRESHOLDS | Floor and ceiling of each normalised indicator (`-59`, open point 1); rules for serve, set quality, attack on sets and stability if the coach wants a reference (`-58`, decision D3); the block per set over the whole match (`-20`) is already `DOM-THRESHOLDS-02`. |
| SYS-DESIGN | Player identity colours (`-06`) next to the role palette `SYS-DESIGN-02` (unchanged); `--cv-*` tokens of this page in `SYS-DESIGN-09` (themes) and `SYS-DESIGN-10` (Intense contrast) (`-73`); the rule « no green, orange or red on this page » (`-09`, decision D2). |
| SYS-I18N | New keys `coachCompare.*` in both dictionaries (`-76`). |
| UI-COACH-OPP | If the Share window moves from 10 to 20 team attacks (open point 6): `UI-COACH-OPP-07`. |

## 3. Definitions

- Shared terms (rally, side-out, break point, zones P1…P6): glossary of [README](../docs/specs/README.md).
- Position codes: S (setter), OH (outside hitter), MB (middle blocker), OPP (opposite), L (libero), as in
  [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md). Roster values `setter`, `oh`, `mb`, `opp`, `libero`
  ([SYS-DATA](../docs/specs/SYS-DATA.md)); unified JSON roles `SET`, `OH`, `MB`, `OPP`, `LIB`
  ([SYS-JSON](../docs/specs/SYS-JSON.md)). The French position names of this page are: « Réceptionneurs » (OH),
  « Pointus » (OPP), « Centraux » (MB), « Passeurs » (S), « Libéros » (L).
- ✓ / O / ✕: the three results of an action (`point` / `neutral` / `error`, [DOM-STATS](../docs/specs/DOM-STATS.md)).
  Reception grade: [DOM-THRESHOLDS-03](../docs/specs/DOM-THRESHOLDS.md) (recorded 0–3 grade, else ✓ = 3, O = 2, ✕ = 0).
- Indicator: one measure of the catalogue (4.3), identified by `metricId`. Column: an indicator shown in the main card.
  Strip: a `PROFILE` indicator shown under the main card.
- `kind`: `PERFORMANCE` (higher is better, against a reference), `WORKLOAD` (how much a player is used; more is not
  automatically better) or `PROFILE` (a behaviour or a split, not a quality). Rules: 4.2.
- Reference: the value an indicator is read against (the dashed line); the draft family calls it « repère »
  (« REPÈRE STAFF » in the validated visual). Resolution: `-58`.
- Normalised value: the value rescaled to 0–100 with floor → 0, reference → 60, ceiling → 100 (`-59`).
- Position class: `ABOVE`, `IN_RANGE` or `BELOW` the reference.
- Confidence state: `NORMAL`, `LOW_SAMPLE` or `INSUFFICIENT`, from the sample of the indicator (`-54`).
- Window: the last n actions of the player for the indicator, never the last rallies of the team (`-53`).
- Eligible setting action: a set by the player followed, in the same rally, by an attack of our team (dumps and
  overpasses excluded).
- Team coded contacts: all coded receptions and coded defensive actions of our team in the period.
- Block opportunity: an opponent attack while the player is front row and eligible to block. The capture does not
  record it (6.4), so no indicator rests on it.
- Share, rally eligibility, rotation P1–P6: as in [UI-COACH-OPP](../docs/specs/UI-COACH-OPP.md) section 3.
- Fixtures: reference scenarios of section 9.1.

## 4. Requirements

Words in « » are French interface texts, exact. Detail-panel fields marked † need data the capture does not record
(6.4): they are shown only when the document carries them, else omitted or NA, never estimated.

### 4.1 Page, entry and general rules

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-01` | In « Joueurs », the summary of a player holding one of the five positions offers « Comparer le poste › », which opens this page on that player's position; « Joueurs » stays the selected tab. The page adds no tab and no home card. | Pattern of UI-COACH-OPP-01 and UI-COACH-PLAYERS-06; decision D1 |
| `UI-COACH-COMPARE-02` | The page keeps the Coach View shell: a compact head with « ‹ Joueurs » and the title « {position} · Comparaison » (for example « Pointus · Comparaison ») with the period under it, the Coach View header and the source banner (UI-COACH-03, -06). The title takes the focus after each render. No demonstration data is ever loaded: the header, the score line and the « DONNÉES DE DÉMONSTRATION » banner of the image are those of a mockup, not requirements. | UI-COACH-15, UI-COACH-08 (a11y) |
| `UI-COACH-COMPARE-03` | A position selector OH, OPP, MB, S, L sits in the head, in the role colour of the position (SYS-DESIGN-02, identifying the position only). The page compares the players whose roster position is the selected one, two to four of them, and opens on the position of the player chosen in « Joueurs ». A player whose position is unknown is not listed. | UI-COACH-OPP-02; DOM-THRESHOLDS §5 |
| `UI-COACH-COMPARE-04` | The period selector offers « SET n », « MATCH » and « 10 DERNIERS » (current set, whole match, last 10 rallies); it applies to the bars, the sparklines, the trend, « Lecture rapide » and the detail panels, and shows the rallies analysed. | UI-COACH-09, DOM-STATS-08, UI-COACH-OPP-04 |
| `UI-COACH-COMPARE-05` | One chip per player, in a row above the columns, shows number and name, « Sur le terrain » or « Sur le banc » (line-up replayed for each rally, substitutions included) and the player's identity colour as an accent. | DOM-SUBS, UI-COACH-OPP-03, -18 |
| `UI-COACH-COMPARE-06` | The colour of a player is an identity colour: cyan `#21e4df`, lavender `#b497f5`, amber `#ffd15b`, optional fourth neutral `#e8eef7` (theme Nuit). A player keeps the same colour in the chip, every bar, every sparkline and « Lecture rapide ». The colour never encodes performance. | Product decision; SYS-DESIGN-08; decision D2 |
| `UI-COACH-COMPARE-07` | The player order is fixed: ascending jersey number, identical in every column and chip, unchanged by live updates. | Product decision |
| `UI-COACH-COMPARE-08` | The page compares first, explains second, gives raw numbers on tap. The main card has at most four columns; the Setter strip comes under the card. | Product decision |
| `UI-COACH-COMPARE-09` | The page shows no overall player score, no automatic substitution advice and no emoji, and uses no green, orange or red: the position against the reference is carried by the dashed line and a text (« au-dessus du repère »), never by colour alone. | Product decision; SYS-DESIGN-08; decision D2 |
| `UI-COACH-COMPARE-10` | The page has no user configuration: the four columns of each position are fixed, the order is not pinnable, no indicator is swapped, no target is entered. | REQ1, UI-COACH-02, UI-COACH-HOME-18; decision D5 |
| `UI-COACH-COMPARE-11` | A metric with no eligible events is NA and is never shown as zero: its bar is a dotted placeholder at the baseline; a bench player with no event has the placeholder in every column. | DOM-STATS-06, DOM-THRESHOLDS-11 |

### 4.2 Column types

Every indicator of the catalogue declares a `kind`.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-12` | A `PERFORMANCE` column (higher is better against a reference) shows: a bar per player; the dashed reference at 60 % of the bar height; the badge « MEILLEUR » with the jersey number above the tallest bar among the players with confidence `NORMAL` (no badge when none); a sparkline of the rolling series with a grey tolerance band; the trend `↗ En hausse` / `→ Stable` / `↘ En baisse`; « Lecture rapide » predicates `au-dessus du repère`, `dans le repère`, `sous le repère`, `en hausse`, `en baisse`. | Product decision; open point 4 |
| `UI-COACH-COMPARE-13` | A `WORKLOAD` column (how much a player is used) shows: a bar per player in the same colours; a grey band behind the bars for the expected range, not a target to beat, and no dashed reference line; the small neutral outlined tag « VOLUME » under the title; no badge; a sparkline with the expected-range band; the trend words `↗ Plus sollicité` / `→ Stable` / `↘ Moins sollicité`; « Lecture rapide » predicates `plus sollicité que prévu`, `sollicitation conforme`, `moins sollicité que prévu`. | Product decision |
| `UI-COACH-COMPARE-14` | A `PROFILE` indicator (a behaviour or a split, not a quality; only the Setter distribution) is drawn as a neutral horizontal stacked bar per player in a strip below the main card, with the outlined neutral tag « RÉPARTITION », no badge, no trend arrow, no performance reference and a descriptive-only statement (`-41`, `-64`). | Product decision |

### 4.3 Indicator catalogue

| `metricId` | Label | Kind | Value | Series unit |
|---|---|---|---|---|
| `attackEfficiency` | ATTAQUE | PERFORMANCE | (✓ − ✕) / (✓ + O + ✕) × 100 | Attack attempt |
| `receptionQuality` | RÉCEPTION | PERFORMANCE | Perfect reception %: receptions graded 3 / receptions × 100 | Reception |
| `defenceQuality` | DÉFENSE | PERFORMANCE | Controlled defence %: ✓ / (✓ + O + ✕) × 100 | Coded defensive action |
| `serveEffectiveness` | SERVICE | PERFORMANCE | (aces − serve errors) / serves × 100 | Serve |
| `blockImpact` | BLOC | PERFORMANCE | Blocks per set (block points / sets played), whole match | Block action (series: secondary block efficiency) |
| `setQuality` | PASSE | PERFORMANCE | (✓ + 0.5 × O) / eligible setting actions × 100 | Eligible setting action |
| `attackOnSets` | ATTAQUE SUR PASSES | PERFORMANCE | Attack efficiency of the attacks that follow this setter's sets | Attack on the setter's sets |
| `receptionStability` | RÉGULARITÉ | PERFORMANCE | 1 − SD of the window reception grades / SDmax | Reception |
| `attackInvolvement` | IMPLICATION | WORKLOAD | Share: player attempts / team attacks, while on court | Team attack while on court |
| `defensiveInvolvement` | SOLLICITATION | WORKLOAD | Player coded contacts / team coded contacts (receptions + defensive actions), while on court | Coded team contact while on court |
| `setDistribution` | DISTRIBUTION | PROFILE | Share of eligible sets by target role and player | Eligible setting action |

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-15` | Each indicator returns, per player: `rawValue`, `normalizedValue`, `sampleSize`, `confidenceState`, `position` (`ABOVE`, `IN_RANGE`, `BELOW`), `trend`, `series[]` and `reference`. | Data contract (6.2) |
| `UI-COACH-COMPARE-16` | `attackEfficiency` = (✓ − ✕) / (✓ + O + ✕) × 100 over the period, so that it is comparable with the references of DOM-THRESHOLDS-05. « Bloqué » (an attack followed by a block point of A) is shown in the detail panel; the formula of UI-COACH-OPP-06 (kills − errors − blocked) / attempts, which the earlier draft used, counts blocked attacks as negative. | DOM-THRESHOLDS-01; UI-COACH-OPP-03; open point 5 |
| `UI-COACH-COMPARE-17` | `receptionQuality` = perfect reception %, with the grade rules of DOM-THRESHOLDS-03; the earlier draft formula (✓ + 0.5 × O) / receptions is not used. | DOM-THRESHOLDS-03 |
| `UI-COACH-COMPARE-18` | `defenceQuality` = controlled defence % = ✓ / (✓ + O + ✕) × 100; a « continue » (O) is not controlled. The earlier draft formula (✓ + 0.5 × O) is not used. | DOM-THRESHOLDS-04 |
| `UI-COACH-COMPARE-19` | `serveEffectiveness` = (aces − serve errors) / serves × 100; it has no rule in DOM-THRESHOLDS (reference: `-58`). | DOM-STATS-05 (counts); product decision; decision D3 |
| `UI-COACH-COMPARE-20` | `blockImpact` = blocks per set over the whole match, whatever the period (the column title carries « Sur le match » when the period is not « MATCH »); each block point counts 1. Its sparkline and trend are the secondary block efficiency (✓ − ✕) / block actions over the latest 10 block actions, as the block curve of PLAYER FOCUS. The block opportunities of the earlier draft are not recorded by the capture, so no value rests on them. | DOM-THRESHOLDS-02, -13; UI-COACH-LIVE-13 |
| `UI-COACH-COMPARE-21` | `setQuality` = (✓ + 0.5 × O) / eligible setting actions × 100; the weight 0.5 is a constant of the configuration file, not editable by the user. | Product decision; decision D3 |
| `UI-COACH-COMPARE-22` | `attackOnSets` = the `attackEfficiency` formula over the attacks of our team that follow this setter's set in the same rally. The value is the result of the set, the hitter and the block together. | Product decision |
| `UI-COACH-COMPARE-23` | `receptionStability` = 1 − SD / SDmax, where SD is the standard deviation of the reception grades of the window (grades of DOM-THRESHOLDS-03, 0–3) and SDmax = 1.5, the largest deviation on that scale; the earlier draft scale ✓ = 2, O = 1, ✕ = 0 with SDmax = 1.0 gives the same value. | DOM-THRESHOLDS-03; product decision |
| `UI-COACH-COMPARE-24` | `attackInvolvement` is the Share of UI-COACH-OPP: attempts of the player ÷ team attacks, both counted only in the rallies where the player is on court at the start; its window is the latest 10 team attacks. | UI-COACH-OPP §3, -07 |
| `UI-COACH-COMPARE-25` | `defensiveInvolvement` = player coded contacts ÷ team coded contacts (coded receptions and coded defensive actions) in the rallies where the player is on court; its window is the latest 20 coded team contacts. | Product decision |
| `UI-COACH-COMPARE-26` | `setDistribution` is the share of the player's eligible setting actions by target (role of the hitter who attacks next in the rally, and the player), with the sample of each segment. | Product decision |
| `UI-COACH-COMPARE-27` | The opponent-targeting context of reception and serve stays in the detail panel, not in the bar. | Product decision |

### 4.4 Columns of each position

| Position (selector label) | Col 1 | Col 2 | Col 3 | Col 4 | Strip |
|---|---|---|---|---|---|
| OH (« Réceptionneurs ») | `ATTAQUE` | `RÉCEPTION` | `DÉFENSE` | `SERVICE` | — |
| OPP (« Pointus ») | `ATTAQUE` | `BLOC` | `DÉFENSE` | `SERVICE` | — |
| MB (« Centraux ») | `ATTAQUE` | `IMPLICATION` (volume) | `BLOC` | `SERVICE` | — |
| S (« Passeurs ») | `PASSE` | `ATTAQUE SUR PASSES` | `DÉFENSE` | `SERVICE` | `DISTRIBUTION` (profile) |
| L (« Libéros ») | `RÉCEPTION` | `DÉFENSE` | `RÉGULARITÉ` | `SOLLICITATION` (volume) | — |

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-28` | OH: the columns are `ATTAQUE`, `RÉCEPTION`, `DÉFENSE`, `SERVICE`, all `PERFORMANCE`, all with « MEILLEUR ». Coaching question: which outside hitter gives the best balance between terminal attack, first-contact reliability, floor defence and serve pressure. Why: main scoring responsibility, often out of system; the largest share of the reception system; back-row coverage; pressure on the opponent's first contact. | Product decision |
| `UI-COACH-COMPARE-29` | OPP: the columns are `ATTAQUE`, `BLOC`, `DÉFENSE`, `SERVICE`, all `PERFORMANCE`; reception is not a column. This is the configuration of the validated visual (v1.0). | Product decision; DOM-THRESHOLDS-07 |
| `UI-COACH-COMPARE-30` | MB: the columns are `ATTAQUE` (`PERFORMANCE`), `IMPLICATION` (`WORKLOAD`), `BLOC` (`PERFORMANCE`), `SERVICE` (`PERFORMANCE`); `ATTAQUE` and `IMPLICATION` are adjacent because they are read together. Coaching question: which middle is both effective and sufficiently involved in the offence, and who gives the best block presence. | Product decision |
| `UI-COACH-COMPARE-31` | S: the columns are `PASSE`, `ATTAQUE SUR PASSES`, `DÉFENSE`, `SERVICE`, all `PERFORMANCE`, and the `DISTRIBUTION` strip (`PROFILE`). Assists are not an indicator; block stays in the detail panel. Coaching question: which setter produces the best offensive organisation and how each distributes the ball. | Product decision |
| `UI-COACH-COMPARE-32` | L: the columns are `RÉCEPTION`, `DÉFENSE`, `RÉGULARITÉ` (`PERFORMANCE`) and `SOLLICITATION` (`WORKLOAD`); attack and block are never shown for a libero (not evaluated, DOM-THRESHOLDS-05, -06). The players compared are those at position L, at most two. Coaching question: which libero gives the most reliable first contact and floor defence, and how much of the team's defensive work each carries. | DOM-THRESHOLDS-11; DOM-LIBERO |

### 4.5 Detail panels

A tap on a bar opens a detail panel (`-66`). The fields per position:

| Position | Indicator | Fields |
|---|---|---|
| OH | Attack | Efficiency, kill %, failure %, attempts, kills / errors / blocked, front row vs back row, by rotation, in system vs out of system †, by court zone † |
| OH | Reception | ✓ / O / ✕ distribution, perfect %, error %, receptions taken, share of team receptions, serve type and zone received † |
| OH | Defence | ✓ / O / ✕ distribution, coded actions, errors |
| OH | Serve | Aces, errors, serves in, opponent reception impact † |
| OPP | Attack | The OH fields, and after reception vs transition (UI-COACH-OPP-24), attempts always next to efficiency |
| OPP | Block, Defence, Serve | As OH (block: 4.3) |
| MB | Attack | **Attempts first** (above the efficiency), efficiency, kill %, failure %, after reception vs transition, first tempo †, by court zone † |
| MB | Involvement | Share of team attacks, attempts, by rotation, by reception quality (✓ / O / ✕) |
| MB | Block | Block points, sets played, blocks per set, controlled touches and errors (intermediate contacts), solo / assist †, by opponent attack zone † |
| MB | Serve | Aces, errors, serves, break-point contribution when derivable |
| S | Set quality | ✓ / O / ✕ distribution, eligible sets, setting errors, in system vs out of system †, tempo and zone † |
| S | Attack on sets | Team efficiency, kill %, failure %, attempts, by hitter role, side-out efficiency when the setter is in rotation, break-point efficiency, in system vs out of system † |
| S | Defence, Serve | As OH; serve: break-point contribution when derivable |
| S | Distribution | Shares by role and player, by rotation, by reception quality, by set number |
| L | Reception | ✓ / O / ✕ distribution, perfect %, error %, receptions taken, share of team receptions, opponent targeting pattern † |
| L | Defence | ✓ / O / ✕ distribution, actions, errors, court-zone context † |
| L | Stability | Window distribution, mean, SD, longest streak of ✕, error count |
| L | Solicitation | Receptions, defensive actions, share of team coded contacts, by rotation |

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-33` | The OH detail panel shows the OH fields above, with the reception count and the share of team receptions next to the quality value. | Product decision |
| `UI-COACH-COMPARE-34` | The OPP detail panel shows the OPP fields above; the attack volume is always next to the efficiency. | Product decision |
| `UI-COACH-COMPARE-35` | The MB detail panel shows the MB fields above; in the `ATTAQUE` panel the attempts are on the first line, above the efficiency, so the coach reads volume before value. | Product decision |
| `UI-COACH-COMPARE-36` | The S detail panel shows the S fields above, with the reception-quality context of the sets. | Product decision |
| `UI-COACH-COMPARE-37` | The L detail panel shows the L fields above. | Product decision |

### 4.6 Position specificities: OH, OPP

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-38` | Reception volume bias: an OH targeted more often has more opportunities to fail, so the reception bar carries the sample state of `-54` and the detail panel always shows the reception count and the share of team receptions next to the quality. | Product decision |
| `UI-COACH-COMPARE-39` | Reception is excluded for an OPP (an opposite rarely takes part in the reception system), without option. | Product decision; REQ1 (the earlier option « Inclure la réception pour les pointus » is on hold, 4.12) |
| `UI-COACH-COMPARE-40` | A player is compared at his roster position for the whole match (event-level position is not recorded); « Données agrégées sur plusieurs postes » is not shown as built and stays reserved for a document that records a role per event. | DOM-THRESHOLDS §5 |

### 4.7 Setter: « DISTRIBUTION » strip and context

```text
DISTRIBUTION                                   OH1      OH2      MB       OPP     ARR.
#4 DURAND   [ ██████ ██████ ████ ████████ ███ ]  22 %     19 %     14 %     38 %     7 %
```

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-41` | The strip is below the main card, one row per setter aligned with the player chips; each row starts with the setter's identity colour accent and jersey badge; the segments are neutral slate tones, not player colours (colour identifies the setter, segments identify targets). No « MEILLEUR », no performance reference, no trend arrow. The distribution is descriptive, never evaluative: a balanced distribution is not drawn as better, feeding the strongest hitter can be the right decision. | Product decision; SYS-DESIGN-08 |
| `UI-COACH-COMPARE-42` | Segments are labelled by role (`OH1`, `OH2`, `MB`, `OPP`, `ARR.` for back-row options) and, on tap, by player; OH1 and OH2 are the two outside hitters in ascending jersey number. Each segment shows its share in percent. | Product decision; open point 8 |
| `UI-COACH-COMPARE-43` | The strip is drawn at full opacity from 20 eligible sets; from 10 to 19 sets it is drawn at reduced opacity with « Échantillon faible »; below 10 sets it is a placeholder. | Product decision |
| `UI-COACH-COMPARE-44` | The detail panel of the strip offers the context toggles by rotation, by reception quality (✓ / O / ✕) and by set number. | Product decision |
| `UI-COACH-COMPARE-45` | `ATTAQUE SUR PASSES` depends on reception quality, hitter quality, rotation and opponent block: its detail panel always shows the reception-quality context, and « Lecture rapide » never attributes the result to the setter alone (`attaque sur passes au-dessus du repère`, never « excellent passeur »). | Product decision |

### 4.8 Libero: stability and solicitation

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-46` | Stability alone can mislead (a libero consistently poor looks stable): when the `receptionQuality` of the same window is `BELOW` the reference, the `RÉGULARITÉ` bar is drawn at reduced opacity and the detail panel states « Régulier mais sous le repère ». | Product decision |
| `UI-COACH-COMPARE-47` | `RÉGULARITÉ` uses a window of 10 receptions and its sample states are those of reception (`-54`); the detail panel shows the window distribution (✓ / O / ✕), the mean, the SD, the longest streak of ✕ and the error count. | Product decision; DOM-THRESHOLDS-10 |
| `UI-COACH-COMPARE-48` | `SOLLICITATION` is `WORKLOAD` (`-13`): the expected range is the band of `-60`; the detail panel splits receptions and defensive actions and shows the share by rotation. | Product decision |
| `UI-COACH-COMPARE-49` | Targeting bias: the detail panel always shows the receptions taken next to the quality, so a low-volume value is not read as equal to a high-volume one. | Product decision |

### 4.9 Middle blocker: volume guard

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-50` | A middle with a very high efficiency on very few attempts must not look better than one with a lower efficiency on many: the `ATTAQUE` bar inherits the confidence of its attempts (`-54`) and only `NORMAL` bars can carry « MEILLEUR » (`-12`). | Product decision; fixture 3 |
| `UI-COACH-COMPARE-51` | When `attackInvolvement` is `moins sollicité que prévu` and `attackEfficiency` is `ABOVE`, « Lecture rapide » emits the combined predicate `attaque au-dessus du repère, peu sollicité`; when both are above (`ABOVE` and `plus sollicité`) no combined predicate is emitted and the two statements stay independent. | Product decision |
| `UI-COACH-COMPARE-52` | The `BLOC` detail panel shows the sets played and the blocks per set to normalise exposure (a middle in the front row for fewer rotations has fewer chances). | DOM-THRESHOLDS-02 |

### 4.10 Rolling windows, sample thresholds and trend

| Indicator | Window unit | Window | Min history for trend (window + look-back 5) | Source |
|---|---|---:|---:|---|
| `attackEfficiency` | Attack attempt | 10 | 15 | UI-COACH-OPP-07 |
| `receptionQuality` | Reception | 10 | 15 | Product decision |
| `defenceQuality` | Coded defensive action | 10 | 15 | Product decision |
| `serveEffectiveness` | Serve | 10 | 15 | Product decision |
| `blockImpact` | Block action (secondary block efficiency) | 10 | 15 | UI-COACH-LIVE-13 |
| `setQuality` | Eligible setting action | 10 | 15 | Product decision |
| `attackOnSets` | Attack on the setter's sets | 10 | 15 | Product decision |
| `receptionStability` | Reception | 10 | 15 | Product decision |
| `attackInvolvement` | Team attack while the player is on court | 10 | 15 | UI-COACH-OPP-07 (earlier draft: 20 and 25, open point 6) |
| `defensiveInvolvement` | Coded team contact while the player is on court | 20 | 25 | Product decision |

| Indicator family | INSUFFICIENT | LOW_SAMPLE | NORMAL | Source |
|---|---:|---:|---:|---|
| Attack, Attack on sets | 0–4 attempts | 5–9 | 10+ | DOM-THRESHOLDS-10 |
| Reception, Stability | 0–4 receptions | 5–9 | 10+ | DOM-THRESHOLDS-10 |
| Defence | 0–4 coded actions | 5–9 | 10+ | DOM-THRESHOLDS-10 |
| Block | 0–1 set | 2 sets | 3+ sets | DOM-THRESHOLDS-10 |
| Serve | 0–2 serves | 3–9 | 10+ | Product decision (open point 9) |
| Set quality | 0–4 sets | 5–19 | 20+ | Product decision |
| Involvement, Solicitation | 0–9 contacts | 10–19 | 20+ | Product decision |
| Distribution strip | 0–9 sets | 10–19 | 20+ | Product decision |

| State | Bar | Sparkline | Tag |
|---|---|---|---|
| `NORMAL` | Solid | Solid | — |
| `LOW_SAMPLE` | Reduced opacity and dashed outline | Dashed early segment | « Échantillon faible » |
| `INSUFFICIENT` | Dotted placeholder at the baseline | No line | « Données insuffisantes » (tooltip) |

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-53` | Windows are per player and per indicator, in actions of that indicator (table above), never the last rallies of the team, which would compare players with unequal opportunities. | UI-COACH-OPP §3; product decision |
| `UI-COACH-COMPARE-54` | The confidence state of a value follows the sample table above (DOM-THRESHOLDS-10 for attack, reception, defence and block; the product values for the others); the thresholds are constants of the configuration file. | DOM-THRESHOLDS-10, -12 |
| `UI-COACH-COMPARE-55` | The trend is the model's: last 5 actions against the 5 before, ±10 points (UI-PLAYER-CARD-14, DOM-STATS-13); this page computes no other. Version 1.1 compared normalised values with ±5; retired in 1.2 (product owner, 2026-12-07). For `WORKLOAD` the words are « Plus sollicité », « Stable », « Moins sollicité ». Below the minimum history the trend is « – » with « Insuffisant ». | Product decision of 2026-12-07; decision D4 reworded |
| `UI-COACH-COMPARE-56` | The visual treatment of the confidence states is the table above; a `LOW_SAMPLE` or `INSUFFICIENT` state is always visible on the bar. | Product decision; DOM-THRESHOLDS-10 |
| `UI-COACH-COMPARE-57` | The arrow always agrees with the drawn sparkline. | Product decision |

### 4.11 Reference and normalisation

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-58` | The reference of a `PERFORMANCE` indicator is resolved in this order: (1) the rule of the player's position in the preset « NAIA MEN — DEFAULT »: the green-from limit is the reference (drawn at 60), the orange-from limit the lower bound of the tolerance band; (2) for an indicator with no rule in the preset (`serveEffectiveness`, `setQuality`, `attackOnSets`, `receptionStability`), the team reference « Moyenne équipe »: the mean of the players of the position over the period, when at least two players have a sample; (3) otherwise no reference: no dashed line, the caption « Repère indisponible » and no position predicate. The numbers of the preset are not copied here. | DOM-THRESHOLDS-05 to -08, -12; decisions D3, D5 |
| `UI-COACH-COMPARE-59` | The bar height is the normalised value: floor → 0, reference → 60, ceiling → 100, linear between, clamped to 0–100, never from the minimum and maximum of the players on screen. The floor and ceiling of each indicator are constants of the configuration file next to the preset. The position class is `ABOVE` from the reference, `BELOW` under the lower bound of the band, `IN_RANGE` between; the reception error override of DOM-THRESHOLDS-09 lowers the class of `receptionQuality` one step and its warning shows in the detail panel. | DOM-THRESHOLDS-09, -12; open points 1, 2 |
| `UI-COACH-COMPARE-60` | The band of a `WORKLOAD` column is derived from the team's own average share for the position over the period and labelled « Moyenne équipe » in the detail panel; its half-width is a constant of the configuration file. | Product decision; REQ1; open point 2 |
| `UI-COACH-COMPARE-61` | The detail panel of a value shows the raw value, the sample, the reference, the reference source (preset or « Moyenne équipe »), the delta to the reference, the confidence and the trend. | Product decision |

### 4.12 Options on hold (decision D5)

These options of the earlier draft let the staff choose or enter content. They contradict the removal of the Coach
advanced configuration (REQ1) and are **not requirements**; they come back only if REQ1 is reopened.

| Option | Earlier behaviour | Replaced by |
|---|---|---|
| Catalogue swap | The staff swaps one column per position among the allowed indicators (matrix below), stored per team; the swapped column keeps its kind, reference and window, a swap keeps exactly four columns and keeps the primary indicator (Attack for OH, OPP, MB; Set quality for S; Reception for L); the layout does not change and the UI shows it by the column title only. | Fixed columns (`-28` to `-32`) |
| Reception for an OPP | « Inclure la réception pour les pointus » swaps `receptionQuality` in. | `-39` |
| Individual and team targets | Levels 1 and 2 of the reference hierarchy: individual target, team target for the position. | `-58` |
| Pinned player order | Ascending jersey number unless pinned by the staff. | `-07` |
| Staff workload ranges | Expected range of involvement and solicitation entered by the staff. | `-60` |
| Distribution plan | Planned shares per rotation or reception quality draw tick marks; the detail panel shows « Écart au plan »; without a plan, no tick. | None |
| Expected-hitter control | « Écart à l'attendu » = observed team efficiency minus the expected efficiency of the hitters actually set, detail panel only, off by default. | None |
| Comparison series | A second series: same position in a previous match, or the season average, drawn neutral, dashed, labelled « Saison », never mixed into live values. | None |
| Libero sets | `setQuality` swapped in for a libero that sets, on its second contacts. | None |

Swap matrix of the earlier draft (● default column, ○ allowed swap, — not offered):

| Indicator | OH | OPP | MB | S | L |
|---|:-:|:-:|:-:|:-:|:-:|
| `attackEfficiency` | ● | ● | ● | ○ | — |
| `receptionQuality` | ● | ○ | — | ○ | ● |
| `defenceQuality` | ● | ● | ○ | ● | ● |
| `serveEffectiveness` | ● | ● | ● | ● | ○ |
| `blockImpact` | ○ | ● | ● | ○ | — |
| `setQuality` | — | — | — | ● | ○ |
| `attackOnSets` | — | — | — | ● | — |
| `receptionStability` | ○ | — | — | — | ● |
| `attackInvolvement` | ○ | ○ | ● | — | — |
| `defensiveInvolvement` | — | — | — | — | ● |
| `setDistribution` (strip) | — | — | — | ● | — |

### 4.13 Single-player positions

In a 5-1 system there is one setter, and many teams use one libero. With one player there is nothing to compare
between players, so the page compares the player to the reference and to his own history.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-62` | With one player: one bar per column, one dashed reference line, one sparkline, one arrow and word, no « MEILLEUR » (replaced by the caption « Référence : repère staff »), and a single « Lecture rapide » line. In the periods « SET n » and « 10 DERNIERS », a thin tick on the bar marks the value of the previous set (caption « Set précédent ») and a lighter ghost segment in the sparkline shows the earlier set series. | Product decision |
| `UI-COACH-COMPARE-63` | With two players (6-2 setters, two liberos) the standard comparison applies, with the badges of `PERFORMANCE` columns; for setters the `DISTRIBUTION` strip shows both. | Product decision |

### 4.14 « Lecture rapide »

| Kind | Applies to | French template |
|---|---|---|
| `POSITION_ABOVE` | PERFORMANCE | `{métrique} au-dessus du repère` |
| `POSITION_IN_RANGE` | PERFORMANCE | `{métrique} dans le repère` |
| `POSITION_BELOW` | PERFORMANCE | `{métrique} sous le repère` |
| `TREND_RISING` | PERFORMANCE | `{métrique} en hausse` |
| `TREND_FALLING` | PERFORMANCE | `{métrique} en baisse` |
| `WORKLOAD_HIGH` | WORKLOAD | `plus sollicité que prévu` |
| `WORKLOAD_IN_RANGE` | WORKLOAD | `sollicitation conforme` |
| `WORKLOAD_LOW` | WORKLOAD | `moins sollicité que prévu` (`peu sollicité` in the combined statement) |
| `COMBINED_HIGH_EFF_LOW_USE` | MB | `attaque au-dessus du repère, peu sollicité` |
| `NO_DATA` | any | `pas assez de données` |

Nouns per position: OH `attaque`, `réception`, `défense`, `service` (example `#7 Martin : attaque en hausse,
réception au-dessus du repère, service sous le repère`); S `passe`, `attaque sur passes`, `défense`, `service` and a
descriptive sentence for the distribution on tap (`distribue surtout vers #9 (38 %)`); L `réception`, `défense`,
`régularité`, `sollicitation` (example `#2 Petit : réception au-dessus du repère, régularité en baisse, plus
sollicité que prévu`); MB `attaque`, `implication`, `bloc`, `service` (example `#10 Lambert : bloc au-dessus du
repère, attaque au-dessus du repère, peu sollicité`); OPP `attaque`, `bloc`, `défense`, `service`.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-64` | « LECTURE RAPIDE » gives one line per player, built from the statement kinds above, deterministic and rule-based; a `PROFILE` indicator generates no statement in the main strip (a distribution statement appears only on tap on the strip). | Product decision |
| `UI-COACH-COMPARE-65` | Selection per player: `INSUFFICIENT` indicators are dropped and `LOW_SAMPLE` ones suffixed `(échantillon faible)`; salience = abs(normalizedValue − 60) + 10 × (trend ≠ stable); the top 3 statements are kept (2 if a line would overflow); identical predicates are grouped (`bloc et service au-dessus du repère`); the order is the strongest positive first, then concerns. No language-model generation, no advice or recommendation (« à remplacer », « à lancer »), no evaluative adjective, no reference to an indicator that is not displayed. | Product decision |

### 4.15 Interactions

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-66` | A tap on a bar opens its detail panel (4.5); a tap on a sparkline opens an expanded overlay with all the players superimposed for the indicator; a tap on a column header opens the indicator comparison sheet; a tap on a player chip highlights the player; a tap on a « Lecture rapide » line highlights the player. Closing any panel restores the previous state. | v1.0 (not in the repo) |
| `UI-COACH-COMPARE-67` | Setter: a tap on the `DISTRIBUTION` strip opens the breakdown by rotation, reception quality and set number; a tap on a segment shows the targets and the results of those sets. | Product decision |

### 4.16 Live behaviour, data and design

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-68` | On a live match, a validated event updates only the affected indicator within 250 ms; the bar order and the colours never change. A correction or a deletion recomputes the windows, trends, badges and « Lecture rapide ». | Product decision; open point 7 |
| `UI-COACH-COMPARE-69` | When the document says its feed is `STALE` or `OFFLINE` (`live.state`), a non-blocking indicator in the header gives the time of the last update. | SYS-JSON-13 |
| `UI-COACH-COMPARE-70` | The page reads the match through `VolleyStatsAdapter.toCoachData`: Capture v1 and unified v2.1 documents only. An indicator whose required event is absent from the document shows « Indisponible avec la source de données actuelle »; a Capture v1 export without intermediate contacts shows the block sparkline as NA with « Contacts intermédiaires absents de cet export Capture v1 ». No value is ever estimated. | SYS-JSON-01, UI-COACH-LIVE-11 |
| `UI-COACH-COMPARE-71` | Every value comes from the match events through one model function, recomputed on each render. For the same player and period, `attackEfficiency`, `receptionQuality`, `defenceQuality` and `blockImpact` equal the values of PLAYER FOCUS (`VolleyCoachParts.performance`) and `attackInvolvement` equals the Share of « Part & efficacité » (`VolleyAttackShare`). When the capture keeps almost no attack « en jeu », the attack column carries the note of UI-COACH-OPP-28. | UI-COACH-OPP-17, -28; DOM-THRESHOLDS §7 |
| `UI-COACH-COMPARE-72` | The visual rules of the column types are the table of 7.2. | Product decision |
| `UI-COACH-COMPARE-73` | The page uses the Coach View variables and the four themes Nuit, Carbone, Clair and Intense (SYS-DESIGN-09, -10): the identity colours and the neutral slate have a variant per theme that meets WCAG AA (SYS-DESIGN-03). Controls are at least 44 px, text at least 13 px, no horizontal scroll on iPad in portrait and landscape, and reduced motion removes animations. | SYS-DESIGN-03, -04, -05, -06, -09, -10; UI-COACH-OPP-21 |
| `UI-COACH-COMPARE-74` | A module that implements this spec names it in its header comment: `Spec: docs/specs/UI-COACH-COMPARE.md`. | README, code headers |
| `UI-COACH-COMPARE-75` | During a timeout the coach identifies, for the selected position, who leads each performance indicator, who is under the reference, who is moving, and whether a value rests on enough volume, in about 2–3 seconds, with the raw numbers one tap away. | Product decision (usability target) |
| `UI-COACH-COMPARE-76` | Every text of the page comes from the dictionaries under the prefix `coachCompare.*`, French by default with an English translation; product names and statistic codes follow SYS-I18N-08. | SYS-I18N-01, -03, -04, -08 |
| `UI-COACH-COMPARE-77` | Each bar has a text label giving the player, the indicator, the value, the position class and the sample state; each sparkline and each strip segment has a text summary; chips, bars, sparklines and column headers are focusable and react to Enter and Space. | SYS-DESIGN-08, WCAG 2.2 1.4.1; UI-COACH-OPP §8 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | The Coach View empty variant (UI-COACH-15); no demonstration data. |
| No player at the position | « Aucun joueur à ce poste. » (as UI-COACH-OPP). |
| One player at the position | Single-player rendering (`-62`). |
| More than four players at the position | Open point 3. |
| Bench player with no event | Dotted placeholder in every column (`-11`); chip « Sur le banc ». |
| A player substituted out | « Sur le banc »; his later rallies are not counted (DOM-SUBS, UI-COACH-OPP-18). |
| Fewer actions than the sample threshold | `LOW_SAMPLE` or `INSUFFICIENT` treatment (`-54`, `-56`), never a zero. A player with 4 serves is `LOW_SAMPLE`; with 0 serves, NA. |
| No player with `NORMAL` confidence in a column | No « MEILLEUR » in that column. |
| Two players within 3 normalised points on a `PERFORMANCE` column | Open point 4. |
| Indicator with no reference | No dashed line, « Repère indisponible », no position predicate (`-58`). |
| Reception error rate above 10 % | The class of `receptionQuality` goes one step down with its warning in the detail panel (`-59`). |
| Capture v1 without intermediate contacts | Block sparkline NA with its reason (`-70`). |
| Capture keeps almost no attack « en jeu » | Note of UI-COACH-OPP-28 on the attack column (`-71`). |
| Document without the event an indicator requires | « Indisponible avec la source de données actuelle »; nothing is estimated (`-70`). |
| Player who played two positions | Compared at the roster position for the whole match (`-40`). |
| Correction or deletion that flips a badge or an arrow | Windows, trends, badges and « Lecture rapide » are recomputed (`-68`). |
| Stale feed | Header indicator with the last update time (`-69`). |
| No rally in the period | Placeholders in every column; « Lecture rapide » says `pas assez de données`. |

### Open points

| # | Point | Proposal |
|---|---|---|
| 1 | Floor and ceiling of each normalised indicator are not in DOM-THRESHOLDS; the earlier draft gives only illustrative values. | Define them with the preset in the configuration file, one pair per indicator, then freeze; calibrate on real matches. |
| 2 | Half-width of the `IN_RANGE` band for the team-average reference and for the `WORKLOAD` band (illustrative in the earlier draft: ±0.04 around 0.22). | A constant per indicator in the configuration file, calibrated on real matches. |
| 3 | More than four players at a position. | The players on court first, then the most actions in the period, up to four, shown in ascending jersey number. |
| 4 | « MEILLEUR » eligibility and ties: the earlier draft says « eligible bar » and has a fixture for a tie within 3 normalised points, without a rule. | Eligible = confidence `NORMAL` (`-12`, `-50`); every player within 3 normalised points of the top carries the badge. |
| 5 | `attackEfficiency` formula: DOM-THRESHOLDS-01 (✓ − ✕) / (✓ + O + ✕) against UI-COACH-OPP-06 (kills − errors − blocked) / attempts, which the earlier draft used. | Keep DOM-THRESHOLDS-01 (`-16`) so the value is comparable with its reference; confirm that blocked attacks are not counted as negative here. |
| 6 | Window of `attackInvolvement`: 10 team attacks in UI-COACH-OPP-07, 20 in the earlier draft (minimum history 25). | 10 (`-24`); move both views to 20 only if the coach wants it (then update UI-COACH-OPP-07). |
| 7 | UI-COACH does not describe a live refresh of the Coach View pages; the 250 ms target of `-68` needs one. | Specify the refresh in UI-COACH when this page is implemented; the target applies to the recomputation. |
| 8 | OH1 / OH2 of the distribution strip: the earlier draft does not say how the two outside hitters are told apart. | Ascending jersey number among the outside hitters of the line-up (`-42`). |
| 9 | Constants without an official source: serve sample thresholds, the set-quality weight 0.5, the set-quality, involvement and distribution thresholds, the solicitation window 20. | Calibrate on one season of real matches, then move the values into the configuration file and DOM-THRESHOLDS if they become coach benchmarks. |
| 10 | Fields marked † (in system vs out of system, first tempo, court zones, serve type and zone, opponent targeting, block opportunities, solo / assist block) need data the capture does not record (6.4). | Specify the capture additions in UI-CAPTURE and SYS-DATA first; until then they are omitted. |
| 11 | Formulas of 4.3 that differ from the model (for example `receptionQuality`, `blockImpact`, `serveEffectiveness`, `receptionStability`). | Compare line by line at implementation; the model governs, then update 4.3 (reconciliation of 2026-12-07). |

### Decisions to confirm

| # | Decision | Where |
|---|---|---|
| D1 | The entry is a button in « Joueurs » and the page has no tab and no home card. A tab or a card changes the fixed tab bar and card order (UI-COACH-02, UI-COACH-HOME-03). | `-01`, 2.3 |
| D2 | The page uses player identity colours and no green, orange or red, while PLAYER FOCUS and « Part & efficacité » colour values green, orange and red by the preset. The position against the reference is carried by the dashed line and text only. | `-06`, `-09`, `-73` |
| D3 | Serve, set quality, attack on sets and stability have no reference in DOM-THRESHOLDS: until it has one, the reference is « Moyenne équipe », or none for a single player. Adding preset rules would change DOM-THRESHOLDS. | `-19`, `-58` |
| D4 | The trend of this page (normalised value now against 5 actions earlier on the rolling series, ±5) differs from PLAYER FOCUS (last 5 actions against the 5 before, ±10 points, DOM-STATS-13, UI-COACH-LIVE-14) and from « Part & efficacité » (UI-COACH-OPP-27). It is kept because the arrow must agree with the sparkline. Choose one rule for the Coach View, or keep the three. | `-55` |
| D5 | Staff-entered content of the earlier draft (catalogue swap, individual and team targets, pinned order, workload ranges, distribution plan, expected-hitter control, season series) contradicts REQ1 and is on hold (4.12). The label « REPÈRE STAFF » of the validated visual names a staff reference that no longer exists: the reference is the preset; the label may become « REPÈRE ». | 4.12, `-10`, `-58` |
| D6 | The period buttons follow the Coach View (« SET n », « MATCH », « 10 DERNIERS »), and the bench label is « Sur le banc » (UI-COACH-OPP-03); the image shows « Match », « Set en cours », « Récent » and « Remplaçant ». The image is to be redrawn. | `-04`, `-05`, 7.1 |

## 6. Data

The page reads, and writes nothing. It reads the Coach View data of the source (UI-COACH-05): events (`player`,
`action`, `result`, optional `grade` or `quality`), the rally model (set, rally number, phase, rotation P1–P6,
on-court line-up replayed with libero and substitutions), the roster position of each player and the period
([SYS-DATA](../docs/specs/SYS-DATA.md), [SYS-JSON](../docs/specs/SYS-JSON.md), [DOM-ROTATION](../docs/specs/DOM-ROTATION.md)).
Thresholds come from `coach-live-config.js` (`performanceThresholds`, DOM-THRESHOLDS-12);
the floors, ceilings, band half-widths, weights and sample limits of this page are planned in the same file.

### 6.1 Position configuration

One fixed object per position (code constants, not user data):

```json
{
  "position": "MB",
  "tabLabel": "Centraux",
  "columns": [
    { "metricId": "attackEfficiency",   "kind": "PERFORMANCE" },
    { "metricId": "attackInvolvement",  "kind": "WORKLOAD" },
    { "metricId": "blockImpact",        "kind": "PERFORMANCE" },
    { "metricId": "serveEffectiveness", "kind": "PERFORMANCE" }
  ],
  "strips": [],
  "minPlayers": 2,
  "maxPlayers": 4
}
```

`position` is one of `OH`, `OPP`, `MB`, `S`, `L`; the earlier draft wrote `MIDDLE_BLOCKER` and had a
`swappableMetrics` field (on hold, 4.12).

### 6.2 Setter strip and metric fields

```json
{
  "position": "S",
  "columns": [
    { "metricId": "setQuality",         "kind": "PERFORMANCE" },
    { "metricId": "attackOnSets",       "kind": "PERFORMANCE" },
    { "metricId": "defenceQuality",     "kind": "PERFORMANCE" },
    { "metricId": "serveEffectiveness", "kind": "PERFORMANCE" }
  ],
  "strips": [
    {
      "metricId": "setDistribution",
      "kind": "PROFILE",
      "players": [
        {
          "playerId": "p4",
          "segments": [
            { "targetRole": "OH1", "share": 0.22, "sampleSize": 31 },
            { "targetRole": "OH2", "share": 0.19, "sampleSize": 27 },
            { "targetRole": "MB",  "share": 0.14, "sampleSize": 20 },
            { "targetRole": "OPP", "share": 0.38, "sampleSize": 54 },
            { "targetRole": "BACK","share": 0.07, "sampleSize": 10 }
          ],
          "plan": null,
          "confidenceState": "NORMAL"
        }
      ]
    }
  ],
  "singlePlayerMode": false
}
```

(`plan` stays `null`: the distribution plan is on hold, 4.12; `BACK` is displayed « ARR. ».) Each metric also carries
`kind`, `windowUnit`, `windowSize`, `minTrendHistory`, `workloadBand` (`WORKLOAD` only) and `contextualSplits` (the
splits that exist, for example after reception and transition).

### 6.3 Reference record

The reference record has the same structure for every indicator. The values below are illustrative.

```json
{
  "scope": "TEAM_POSITION",
  "position": "MB",
  "metricId": "attackInvolvement",
  "kind": "WORKLOAD",
  "period": "CURRENT_SET",
  "floor": 0.10,
  "target": 0.22,
  "ceiling": 0.35,
  "lowerBound": 0.18,
  "upperBound": 0.26,
  "minimumSample": 20,
  "source": "TEAM_AVERAGE",
  "version": "1.1"
}
```

`source` is `PRESET` (a rule of DOM-THRESHOLDS), `TEAM_AVERAGE` or `NONE` (`-58`); the earlier draft's four sources
(individual target, team target, competition default, system fallback) reduce to these. Performance numbers are
loaded from the preset, never written here; workload ranges come from the team's own average (`-60`).

### 6.4 Data the capture does not record

| Needed by | Not recorded | Behaviour |
|---|---|---|
| Fields marked † (4.5) | In system or out of system, first tempo, court zone of attack, dig and set, serve type and zone, opponent targeting pattern, solo or assist block, opponent attack zone | Omitted or NA, never estimated (`-70`) |
| Block opportunity | Opponent attacks while the player is front row and eligible to block | `blockImpact` uses blocks per set (`-20`); the former fallback text « Opportunités indisponibles — points et touches uniquement » is not used |
| Block touches and errors | Intermediate contacts, absent from Capture v1 exports | NA with « Contacts intermédiaires absents de cet export Capture v1 » |
| Role per event | Only the roster position exists | `-40` |

Source independence: Capture v1 and unified v2.1 documents feed the same page through `VolleyStatsAdapter`
(SYS-JSON-01). The earlier draft also named DVW imports and live provider adapters (DataVolley, Hudl); they are not
in the application and could only enter as unified v2.1 documents.

## 7. Interface

### 7.1 Layout

![Position comparison, Opposite hitters (mockup, demonstration data)](UI-COACH-COMPARE.jpg)

The image is the validated visual of the earlier draft (iPad landscape, theme Nuit, fictional data). From top to
bottom: the head with the title « Pointus · Comparaison » and the period; the player chips (identity colour accent,
number, name, status); the main card with four columns, each with its title, the « MEILLEUR » badge and jersey badge
above the tallest bar, the dashed reference line labelled « REPÈRE STAFF » at 60 %, the bars, the player badges under
the baseline, the « ÉVOLUTION » row of sparklines labelled « fenêtre glissante de 10 actions » with the trend arrow and
word under each, and a « Échantillon faible » tag on a dashed bar; the « LECTURE RAPIDE » card with one line per
player; the footnote « Valeurs et volume d'actions au toucher · Échelles normalisées par indicateur ». The header of
the mockup (score, « DONNÉES DE DÉMONSTRATION »), the period labels « Match / Set en cours / Récent » and the
« Remplaçant » label are not requirements (`-02`, `-04`, `-05`, decision D6). For a Setter the `DISTRIBUTION` strip
comes under the main card (4.7); for a single player see `-62`.

Planned identifiers: `[data-compare-open]` (button in « Joueurs »), `[data-compare-back]`, `[data-compare-position]`,
`[data-compare-period]`, `[data-compare-player]` (chip), `.cmp-col[data-metric]`, `.cmp-bar[data-player]`,
`.cmp-best`, `.cmp-spark`, `.cmp-strip`, `.cmp-quick`; view `C.view = 'compare'`.

### 7.2 Visual rules of the column types

| Element | `PERFORMANCE` | `WORKLOAD` | `PROFILE` |
|---|---|---|---|
| Bar fill | Player colour, solid | Player colour, solid | Neutral slate segments |
| Dashed reference line | Reference | Hidden; expected range as grey band behind the bars | None |
| Header tag | — | « VOLUME » (outlined, neutral) | « RÉPARTITION » (outlined, neutral) |
| Best badge | « MEILLEUR » | None | None |
| Trend words | « En hausse » / « Stable » / « En baisse » | « Plus sollicité » / « Stable » / « Moins sollicité » | None |

No green, orange or red anywhere on the page (`-09`). Design tokens: the Coach View variables (`--cv-*`) of the
current theme (`-73`); the tokens of v1.0 are not available.

### 7.3 Module

Planned: `VolleyPositionCompare.build({ rallies, events, roster, position, period })` returns, for the position, the
players, their order, the four columns and the strip with the values of 6.2 and the « Lecture rapide » lines; the
page renders it and keeps no total of its own (`-71`). Errors: a position with no player returns an empty model.

### 7.4 Annex: implementation sequence (planned)

1. Add the `kind` field and the three renderers (`PERFORMANCE`, `WORKLOAD`, `PROFILE`).
2. Implement the catalogue and the position configuration objects (4.3, 4.4, 6.1).
3. Implement the common calculators: attack, reception, defence, serve, block, from the functions of the Coach View.
4. Implement the position-specific calculators: set quality, attack on sets, involvement, solicitation, stability.
5. Implement windows, confidence states and the trend (4.10).
6. Implement reference resolution, normalisation and workload bands (4.11).
7. Implement « Lecture rapide », including the MB combined predicate (4.14).
8. Build the Setter `DISTRIBUTION` strip and the single-player mode (4.7, 4.13).
9. Add the detail panels and the interactions (4.5, 4.15).
10. Add the entry in « Joueurs » (`-01`) and update the official specs of 2.3.
11. Validate against the fixtures of 9.1, then real match events, before live use.

## 8. Accessibility and language

Chips, bars, sparklines and column headers are focusable and labelled (`-77`); controls are at least 44 px; the
position against the reference is always doubled by text (`-09`, SYS-DESIGN-08); text is at least 13 px; reduced
motion removes animations (`-73`). The page title takes the focus after each render.

Texts come from `coachCompare.*` (`-76`), French by default (SYS-I18N-01); the exact French strings are:

| Area | Strings |
|---|---|
| Entry and head | « Comparer le poste › », « ‹ Joueurs », « {position} · Comparaison » |
| Positions | « Réceptionneurs » (OH), « Pointus » (OPP), « Centraux » (MB), « Passeurs » (S), « Libéros » (L) |
| Period | « SET n », « MATCH », « 10 DERNIERS » |
| Chips | « Sur le terrain », « Sur le banc » |
| Column titles | ATTAQUE, RÉCEPTION, DÉFENSE, SERVICE, BLOC, PASSE, ATTAQUE SUR PASSES, RÉGULARITÉ, IMPLICATION, SOLLICITATION, DISTRIBUTION |
| Tags and badge | « MEILLEUR », « VOLUME », « RÉPARTITION », « Sur le match » |
| Reference | « REPÈRE STAFF », « Moyenne équipe », « Repère indisponible », « Référence : repère staff », « Set précédent » |
| Evolution | « ÉVOLUTION », « fenêtre glissante de 10 actions », « En hausse », « Stable », « En baisse », « Plus sollicité », « Moins sollicité », « – », « Insuffisant » |
| Confidence | « Échantillon faible », « Données insuffisantes » |
| Lecture rapide | « LECTURE RAPIDE », the predicates of 4.14, « (échantillon faible) », « pas assez de données » |
| Strip | « DISTRIBUTION », « OH1 », « OH2 », « MB », « OPP », « ARR. » |
| Detail and notes | « Régulier mais sous le repère », « Indisponible avec la source de données actuelle », « Contacts intermédiaires absents de cet export Capture v1 », « Aucun joueur à ce poste. », « Valeurs et volume d'actions au toucher · Échelles normalisées par indicateur » |
| Reserved | « Données agrégées sur plusieurs postes » (`-40`); on hold (4.12): « Écart au plan », « Écart à l'attendu », « Saison », « Inclure la réception pour les pointus » |

## 9. Acceptance and traceability

Nothing is implemented: every test below is **planned** (`tests/coach/test_position_compare.py`, UI;
`tests/unit/position-compare.test.js`, model), to be written with the code. « manual » says how.

| Requirement | Verified by |
|---|---|
| `UI-COACH-COMPARE-01`, `-03` | Planned: `tests/coach/test_position_compare.py::test_entry_from_players_and_position_selector` |
| `UI-COACH-COMPARE-02`, `-04` | Planned: `tests/coach/test_position_compare.py::test_page_shell_title_period_and_no_demo_data` |
| `UI-COACH-COMPARE-05`, `-06`, `-07` | Planned: `tests/coach/test_position_compare.py::test_chips_identity_colours_and_fixed_order` (fixture 1, order stable after a live event) |
| `UI-COACH-COMPARE-08`, `-12`, `-56`, `-57` | Planned: `tests/coach/test_position_compare.py::test_performance_columns_best_badge_reference_and_sparkline` (four columns aligned, shared baseline, dashed reference at 60 %, arrow agrees with the sparkline); `tests/unit/position-compare.test.js` « trend rule and minimum history » |
| `UI-COACH-COMPARE-09` | Planned: `tests/coach/test_position_compare.py::test_no_status_colours_and_no_overall_score`; manual: review the page in the four themes |
| `UI-COACH-COMPARE-10` | Planned: `tests/coach/test_position_compare.py::test_no_configuration_control_and_removed_options` |
| `UI-COACH-COMPARE-11` | Planned: `tests/unit/position-compare.test.js` « missing data is NA, never zero »; `tests/coach/test_position_compare.py::test_low_sample_and_insufficient_states` (fixture 7) |
| `UI-COACH-COMPARE-13`, `-48` | Planned: `tests/coach/test_position_compare.py::test_workload_column_has_volume_tag_band_and_no_badge` |
| `UI-COACH-COMPARE-14`, `-41` to `-44`, `-67` | Planned: `tests/coach/test_position_compare.py::test_setter_distribution_strip_is_neutral_and_descriptive` (fixture 4) |
| `UI-COACH-COMPARE-15` | Planned: `tests/unit/position-compare.test.js` « every indicator returns its value, normalised value, sample, state, class, trend, series and reference » |
| `UI-COACH-COMPARE-16` to `-18`, `-71` | Planned: `tests/unit/position-compare.test.js` « attack, reception and defence equal the values of PLAYER FOCUS »; `tests/coach/test_position_compare.py::test_values_equal_player_focus_and_attack_share` |
| `UI-COACH-COMPARE-19`, `-21`, `-22`, `-26` | Planned: `tests/unit/position-compare.test.js` « serve, set quality, attack on sets and distribution » (fixtures 4, 5) |
| `UI-COACH-COMPARE-20`, `-52` | Planned: `tests/unit/position-compare.test.js` « block per set over the whole match and block efficiency series » |
| `UI-COACH-COMPARE-23`, `-46`, `-47`, `-49` | Planned: `tests/unit/position-compare.test.js` « stability and the quality-adjusted rule » (fixture 6) |
| `UI-COACH-COMPARE-24`, `-25` | Planned: `tests/unit/position-compare.test.js` « involvement and solicitation shares while on court » |
| `UI-COACH-COMPARE-27`, `-33` to `-39`, `-61` | Planned: `tests/coach/test_position_compare.py::test_position_columns_and_detail_panels` |
| `UI-COACH-COMPARE-28` to `-32` | Planned: `tests/coach/test_position_compare.py::test_position_columns_and_detail_panels` (fixtures 1, 2, 3, 4, 6) |
| `UI-COACH-COMPARE-40` | Planned: `tests/unit/position-compare.test.js` « a player is compared at his roster position » (fixture 10) |
| `UI-COACH-COMPARE-45`, `-50`, `-51`, `-64`, `-65` | Planned: `tests/unit/position-compare.test.js` « Lecture rapide selection, grouping, combined predicate and wording » (fixture 3) |
| `UI-COACH-COMPARE-53` to `-55` | Planned: `tests/unit/position-compare.test.js` « windows per player and indicator, confidence states and trend » (fixture 8) |
| `UI-COACH-COMPARE-58` to `-60` | Planned: `tests/unit/position-compare.test.js` « reference resolution: preset, team average, none » and « normalisation: floor, reference 60, ceiling » |
| `UI-COACH-COMPARE-62`, `-63` | Planned: `tests/coach/test_position_compare.py::test_single_player_and_two_player_modes` (fixture 5) |
| `UI-COACH-COMPARE-66` | Planned: `tests/coach/test_position_compare.py::test_interactions_and_detail_panels` |
| `UI-COACH-COMPARE-68` | Planned: `tests/coach/test_position_compare.py::test_live_update_and_corrections` (fixture 11, update within 250 ms, order and colours unchanged) |
| `UI-COACH-COMPARE-69` | Manual: load a unified document with `live.state` `STALE` and check the header indicator (no capture produces it yet, SYS-JSON-13) |
| `UI-COACH-COMPARE-70` | Planned: `tests/unit/position-compare.test.js` « a document without the required event shows the unavailable text and no estimate » (fixture 9: no block opportunity, Capture v1 without intermediate contacts) |
| `UI-COACH-COMPARE-72` | Planned: `tests/coach/test_position_compare.py::test_visual_rules_per_column_type` |
| `UI-COACH-COMPARE-73` | Planned: `tests/coach/test_position_compare.py::test_no_horizontal_scroll_and_touch_targets_on_ipad`; `tests/unit/themes.test.js` (contrast pairs of the identity colours); manual: review in Nuit, Carbone, Clair and Intense on the iPad |
| `UI-COACH-COMPARE-74` | Manual: the header comment of each module of the page names this spec |
| `UI-COACH-COMPARE-75` | Manual: timed test with a coach at a timeout on a match in progress (target 2–3 seconds to answer the four questions of `-75`) |
| `UI-COACH-COMPARE-76` | `tests/unit/i18n.test.js` « both dictionaries have the same keys, no empty text and the same placeholders » (once the keys exist); manual: compare the French strings of section 8 |
| `UI-COACH-COMPARE-77` | Planned: `tests/coach/test_position_compare.py::test_accessible_names_and_keyboard` |

### 9.1 Fixtures (minimum)

1. OH: three outside hitters, one heavily targeted in reception (high volume, medium quality).
2. OPP: three opposites as in the validated visual.
3. MB: Middle A .667 on 3 attempts against Middle B .480 on 15 attempts; one middle with low involvement but high efficiency.
4. Setter (6-2): two setters with different distributions.
5. Setter (5-1): a single setter, previous-set tick and ghost sparkline.
6. Libero: a consistent-but-poor libero (stability bar dimmed) against an inconsistent-but-good libero.
7. A bench player with no event; a player with 4 serves; a player with 0 serves.
8. A tie within 3 normalised points on one `PERFORMANCE` column.
9. A document without block opportunities; a Capture v1 export without intermediate contacts.
10. A player who played two positions in the match.
11. An event correction that flips a « MEILLEUR » badge and a trend arrow.

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | — | *Position Quick Comparison (Opposite reference implementation) v1.0* and *Position Comparison — Functional and UX Specification v1.0*, not in the repository (2.1). |
| 1.1 | 2026-12-04 | First version on the spec template, from `VolleyLive_Position_comparison_specific_indicators_spec.md.md` (version 1.1, indicators per position): numbered requirements `-01` to `-77`; aligned on DOM-THRESHOLDS (formulas, references, sample thresholds), DOM-STATS and UI-COACH-OPP (involvement); catalogue swap and staff-entered content put on hold (REQ1, 4.12); image `player_comparison.jpg` renamed `UI-COACH-COMPARE.jpg`; contradictions listed in 2.3 and in the decisions of section 5. |
| 1.2 | 2026-12-07 | Reconciled with the implemented player model and sheet: one catalogue implemented by `VolleyPlayer`, one trend (`-55` reworded: DOM-STATS-13 / UI-PLAYER-CARD-14); the Duel is the sheet in two columns (UI-COACH-DUEL 2.0). |
