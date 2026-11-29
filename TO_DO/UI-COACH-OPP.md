# UI-COACH-OPP — Coach View: OPP attack share and efficiency by rotation

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-OPP` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 1.1 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-11-29 |
| Source of truth | None yet. Mockup: `TO_DO/UI-COACH-OPP.png` (phone, light theme: layout reference only). |
| Related specs | UI-COACH (shell, period), UI-COACH-PLAYERS (player selection), UI-COACH-ROTATIONS (P1–P6), DOM-STATS, DOM-ROTATION, DOM-SUBS (on-court intervals), SYS-DESIGN |

## 1. Purpose

A live view of how much the selected opposite hitter (OPP) is used and how well the attacks are converted, overall,
recently and by rotation, and how both evolve rally by rally. It answers in a few seconds: what share of our attacks
goes to the OPP, with what efficiency, how this differs by rotation, and how it moved during the set or the match. It
is an observation view: no tactical instruction, no fatigue diagnosis, no « good » or « bad » label on a small sample.

## 2. Scope

- In scope: player and position selection, Set / Match period, overall Share and Efficiency, recent window, table by
  rotation, one combined cumulative chart on the rally number with the rotation band, last five OPP attacks, neutral
  observation, small-sample warnings, empty, correction, undo and substitution states. Layout for the iPad (the
  Coach View is iPad only), portrait and landscape.
- Out of scope: KPI sets of the other positions (same layout, later specs); tactical recommendations; fatigue,
  setter or block analysis; video; forecasts; arbitrary thresholds.

## 3. Definitions

- Team attack attempt: an attack of our team, outcome `KILL` (Point), `ERROR` (Error), `BLOCKED` or `IN_PLAY`
  (Continue). `BLOCKED` needs the capture to link a block point of A to our attack (see `-18`).
- OPP attempt: an attack attempt of the selected OPP.
- Share = OPP attempts ÷ team attempts, both counted while the selected player is on court.
- Efficiency = (kills − errors − blocked) ÷ OPP attempts.
- Rotation P1–P6: the setter's rotation at the start of the rally, as everywhere in the Coach View (DOM-ROTATION);
  not the zone of the OPP after transition.
- Recent window: the latest 10 team attack attempts while the player is on court (not the latest 10 rallies).
- Cumulative value at rally r: computed on every eligible event from the start of the period to rally r.

## 4. Requirements

### 4.1 Layout and selection

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-OPP-01` | Sections, in this order: score line (« ANTIBES 18 – 16 NICE », « SET 3 · Sets 1–1 · service Antibes »), position selector, player and period, two KPI cards, recent strip, impact by rotation, combined chart, last five attacks, neutral observation, formula footer. Values never move controls or resize cards when they change. | Product |
| `UI-COACH-OPP-02` | Position selector OPP, OH, MB, SET, LIB in this order, in the shared role colours (SYS-DESIGN-02); role colours identify positions only, never performance. This spec defines OPP; the others keep the layout. | SYS-DESIGN-02 |
| `UI-COACH-OPP-03` | Player identity: number, name, position badge, court status and current rotation (« #12 MARTIN · OPP », « Sur le terrain · P4 »); a tap opens a player selector when several players hold the position. | Product |
| `UI-COACH-OPP-04` | Period « Set » (current set) or « Match » (every set); changing it keeps the player and applies to cards, table, chart, last attacks and observation. | UI-COACH period |

### 4.2 Indicators

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-OPP-05` | « PART » shows Share as a percentage and « n / d attaques de l'équipe »; NA when the team has no attempt. | Formula §3 |
| `UI-COACH-OPP-06` | « EFFICACITÉ » shows a signed percentage and « k kills · e fautes · b bloqués »; `IN_PLAY` counts in attempts only; NA when the OPP has no attempt. Both cards say « Sur le terrain. ». | Formula §3 |
| `UI-COACH-OPP-07` | The recent strip (« Récent · 10 dernières attaques de l'équipe ») shows recent Share, recent Efficiency and the OPP attempts in the window, with « Petit échantillon » under 5 OPP attempts (value still shown) and « 10 attaques en cours » until 10 team attacks exist. | Sample rule |
| `UI-COACH-OPP-08` | « Impact par rotation » lists P1 to P6 in fixed order: OPP / team attempts, a Share bar (0 → 100 %, OPP blue, empty track at 0, neutral NA track) and an Efficiency bar diverging from a centre tick (−100 % ← 0 → +100 %, green; 0 shows the tick only; negative extends left); no percentage text in the table; legend « Part : faible → forte · Eff. : négative ← 0 → positive ». | Readability |
| `UI-COACH-OPP-09` | The current rotation row has a pale highlight, a left marker and a « LIVE » badge, without reordering. A tap on a row opens the exact counts (OPP and team attempts, kills, errors, blocked, in play) and the Share and Efficiency values. | Product |
| `UI-COACH-OPP-10` | One chart only, « Part & efficacité » (« Cumulé dans le set » or « dans le match »): Share as a solid blue line, Efficiency as a dashed green line, straight segments, one common axis −100 % to +100 % with an emphasised 0; x axis « Rally » (rally number in the set; for the match, a continuous index with set separators S1, S2…), never clock time. | Product |
| `UI-COACH-OPP-11` | The chart is recalculated after every rally; a rally without an eligible attack carries the previous value forward (none before the first); no point when the denominator is 0. The end shows the overall cumulative values (« Part 40 % · Efficacité +40 % », « Rally 34 »), never the recent ones. | Overall ≠ recent |
| `UI-COACH-OPP-12` | A « Rotation » band under the plot spans exactly the plot width on the same rally scale: one block per rotation span, label centred, current block blue, earlier ones grey; a tap shows its first and last rally. Caption « Chaque point inclut les attaques jusqu'à ce rally. ». | Alignment |
| `UI-COACH-OPP-13` | Tap or drag on the chart snaps to a rally and shows rally number, cumulative Share and Efficiency, rotation and score, with a text equivalent; the crosshair never hides a curve for good. | Product |
| `UI-COACH-OPP-14` | « 5 dernières attaques OPP »: five tokens oldest to newest, KILL green, ERROR red, BLOCKED amber, IN PLAY grey, with their text; a new attack enters on the right. | SYS-DESIGN-08 |
| `UI-COACH-OPP-15` | The neutral observation states measured differences only (« Part stable · efficacité récente plus basse », « Part récente plus haute »…; share within ±5 points = stable, efficiency difference > 10 points), never a directive or an interpretation; hidden when a value is NA; « Pas assez d'attaques récentes » otherwise. | No interpretation |
| `UI-COACH-OPP-16` | The footer gives the formulas: « Part = tentatives OPP / tentatives de l'équipe », « Efficacité = (kills − fautes − bloqués) / tentatives OPP ». | Transparency |

### 4.3 Data integrity

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-OPP-17` | Every value comes from the match events through one statistics function, committed to the screen at once: events of the period, the player's on-court intervals (substitutions), team attacks in them, player attacks and outcomes, overall values, recent window, rotation groups, cumulative arrays by rally, rotation spans, last five, observation. No component keeps a total of its own. | Single source |
| `UI-COACH-OPP-18` | The capture records today the attack outcomes Point, Continue and Error; « bloqué » needs an attack of ours followed by a block point of A in the same rally, or a new outcome. Until then « bloqués » is NA and Efficiency is (kills − errors) ÷ attempts, said in the footer. | Data dependency |
| `UI-COACH-OPP-19` | An undo, a correction, a substitution, a set, period, player or position change recalculates every value (score, cards, recent strip, bars, chart, band, last five, observation); a substitution changes eligibility from that point only. A rally without rotation is grouped under « ? », never assigned a guessed P1–P6. | Correctness |
| `UI-COACH-OPP-20` | Rates are stored unrounded, displayed to the whole percent with a « + » for positive efficiency; NA is never shown as 0; bars and chart use unrounded values. | DOM-STATS |

### 4.4 Design and performance

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-OPP-21` | The screen uses the Coach View visual language and themes (SYS-DESIGN-09), OPP blue for Share, green for Efficiency, amber for sample cautions, red for errors only; no 3D, no quadrant backgrounds, no animation competing with live reading. | SYS-DESIGN |
| `UI-COACH-OPP-22` | On the iPad, portrait and landscape: no horizontal scroll, targets ≥ 44 × 44 px, chart at least 220 px high with fewer ticks before smaller text, first and last rally labels kept, KPI cards side by side. | SYS-DESIGN-04, -05 |
| `UI-COACH-OPP-23` | Recalculation under 100 ms and screen update under 250 ms after a confirmed action; smooth chart interaction. | Performance |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | Counts 0, rates NA, chart empty message. |
| No team attempt / no OPP attempt | Share NA / Efficiency NA. |
| Fewer than 10 recent team attacks | « 10 attaques en cours »; overall values stay. |
| Fewer than 5 recent OPP attempts | Value plus « Petit échantillon ». |
| Player off court | Display frozen with « Sur le banc »; history still viewable. |
| Conflicting rally numbers | Chart update refused and data warning shown; never silently reordered. |

## 6. Data

Reads the Coach View rally model (set, rally number, serving team, rotation, actions with player and outcome) and
the substitutions (on-court intervals). For a match period, a continuous rally index is derived from set and rally
number. Reference state for the layout (illustrative only): #12 OPP, rally 34, Share 10 / 25 = 40 %, Efficiency
(6 − 1 − 1) / 10 = +40 %, recent 4 OPP attempts at +25 %, by rotation 2/5, 2/4, 1/4, 3/5, 1/4, 1/3, last five KILL,
KILL, BLOCKED, IN PLAY, KILL.

## 7. Interface

A Coach View page reached from « Joueurs » (UI-COACH-PLAYERS) for a player of the selected position; one statistics
function returns the whole derived model (`-17`).

## 8. Accessibility and language

WCAG 2.2 AA contrast; never colour alone; the two series are labelled (solid Share, dashed Efficiency); each bar has
a text value (« Rotation P4, efficacité plus 33 pour cent, 3 tentatives OPP »); the chart has a summary and a data
table for assistive technology; score and KPI updates in a polite live region, not every redraw; focus and scroll
kept on updates; tabular numerals; reduced motion. Texts in French by default (SYS-I18N).

## 9. Acceptance and traceability

To be written as unit tests (statistics function) and Playwright tests (`tests/coach/`) when implemented.

| Requirement | Verified by |
|---|---|
| `UI-COACH-OPP-05`, `-06`, `-20` | 10 OPP of 25 team attempts → « 40 % » and « 10 / 25 »; 6 kills, 1 error, 1 blocked, 10 attempts → « +40 % »; zero denominators → NA. |
| `UI-COACH-OPP-07` | The window is the latest 10 team attacks, not rallies; 4 OPP attempts at +25 % → « Petit échantillon »; the recent value is not the chart end. |
| `UI-COACH-OPP-08`, `-09` | P1–P6 order, bars without percentages, 0 shows the tick, negative extends left, +100 % fills the half track, current row « LIVE », row details. |
| `UI-COACH-OPP-10` to `-13` | One chart, rally axis, solid blue and dashed green on one −100/+100 scale, end at the overall values, band aligned with the plot, carry-forward without misalignment, snapping. |
| `UI-COACH-OPP-14`, `-15` | Last five order and colours with text; observation wording and suppression on NA. |
| `UI-COACH-OPP-17`, `-19` | Undo of an attack updates every value; a substitution changes eligibility forward only; a rotation correction rebuilds groups and band. |
| `UI-COACH-OPP-18` | Without blocked outcome, « bloqués » NA and the footer formula says so. |
| `UI-COACH-OPP-22` | No horizontal scroll at 820 × 1180 and 1180 × 820; targets ≥ 44 px. |
| `UI-COACH-OPP-01` to `-04`, `-16`, `-21`, `-23` | Manual review on iPad, in the three themes; timing in the browser profiler. |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | — | Implementation spec `TO_DO/VolleyLive_Mobile_Coach_View_OPP_Rotation_Spec_EN.md` (mobile, light theme). |
| 1.1 | 2026-11-29 | Rewritten on the spec template as `UI-COACH-OPP`; acceptance criteria 1–35 become requirements `-01` to `-23`. Aligned with the app: iPad only (no phone layout), Coach View themes instead of a light theme, rotations P1–P6, French interface texts, no DEMO data or bottom navigation (the Coach View never loads demonstration data, UI-COACH-15), data dependency on the « bloqué » outcome (`-18`). |
