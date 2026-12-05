# UI-COACH-OPP — Coach View: attack share and efficiency by rotation (« Part & efficacité »)

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-OPP` |
| Status | Superseded |
| Version | 1.12 |
| Applies to | VolleyLive v1.28.0 |
| Last review | 2026-12-05 |
| Source of truth | `js/coach-attack-model.js` (`window.VolleyAttackShare`: formulas, windows, series), `js/coach-attack.js` (data mapping, rendering), `css/coach-attack.css`, `js/coach-players.js` (entry), `coach.js` (navigation) |
| Related specs | UI-COACH (shell), UI-COACH-PLAYERS (entry), UI-COACH-ROTATIONS (P1–P6), DOM-STATS, DOM-ROTATION, DOM-SUBS (on-court intervals), SYS-DESIGN |

## 1. Purpose

A view of how much an attacker, the opposite (OPP) first, is used and how well the attacks are converted: overall,
recently, by rotation and rally by rally. It answers in a few seconds what share of our attacks goes to the player,
with what efficiency, how this differs by rotation, and how it moved during the set or the match. It is an observation
view: no tactical instruction, no fatigue diagnosis, no « good » or « bad » label on a small sample.

Layout reference (phone, light theme, layout only): [mockup](../img/coach/opp_rotation_mockup.png).

## 2. Scope

- In scope: entry from « Joueurs », position and player selection, Set / Match period, Share and Efficiency cards,
  recent window, table by rotation with details, one combined cumulative chart with the rotation band and a rally
  scrubber, last five attacks, neutral observation, formulas, empty and small-sample states. iPad, portrait and
  landscape (the Coach View is iPad only).
- Out of scope: indicators of the setter and the libero (their buttons are disabled, « Indicateurs de ce poste à
  venir »); tactical recommendations; fatigue, setter or block analysis; video; forecasts.

## 3. Definitions

- Team attack: an attack action of our team. Outcome: Point = `KILL`, Error = `ERROR`, Continue = `IN_PLAY`; an attack
  of ours directly followed in the rally by a block point of A is `BLOCKED`.
- Attempt: an attack of the selected player.
- Share = attempts ÷ team attacks, both counted only in the rallies where the player is on court at the start.
- Efficiency = (kills − errors − blocked) ÷ attempts.
- Rotation P1–P6: the setter's rotation at the start of the rally (DOM-ROTATION), not the zone of the player.
- Recent and rolling windows: the latest 10 team attacks while the player is on court (Share) and the player's latest 10 attempts (Efficiency), never the latest rallies.
- Period: « Set » = the current set; « Match » = every set, rallies numbered continuously.

## 4. Requirements

### 4.1 Entry and selection

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-OPP-01` | In « Joueurs », the summary of an OPP, OH or MB shows « Part & efficacité › »; it opens the view (« Joueurs » stays the selected tab) on that player. A compact head holds « ‹ Joueurs » (back) and the title on one line, without subtitle. Two levels: first, for the match, the identity card, the three cards, the table by rotation and « Après réception / transition »; then, under « ANALYSE », the rolling chart, « Par set » (Match period), the last five attacks and the formulas. | Product: first screen for the match |
| `UI-COACH-OPP-02` | The position selector OPP, OH, MB, SET, LIB sits in the identity card, next to the period; shared role colours (SYS-DESIGN-02) identify positions only, never performance; SET and LIB are disabled for now. The view opens on the position of the player chosen in « Joueurs », OPP otherwise. | SYS-DESIGN-02 |
| `UI-COACH-OPP-03` | One identity card holds the score line (« team score – score opponent · SET n · Sets a–b · service team », the sets counting every completed set, the current one included once it is over), the number, name and position badge, « Sur le terrain » or « Sur le banc », the current rotation, the rallies analysed, the number buttons when several players hold the position, and on the right the position selector and the Set / Match period, separated by a line. | Product, DOM-MATCH |
| `UI-COACH-OPP-04` | « Set » / « Match » keeps the player and applies to cards, recent strip, table, chart, last attacks and observation; the number of rallies analysed is shown. | UI-COACH period |

### 4.2 Indicators

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-OPP-05` | Three cards side by side, PART, EFFICACITÉ and % POINTS. Each shows the value of the whole period in large (NA when not computable), its counts, a « Récent » line with the recent value and its trend (`-27`), and a reference line. PART: « n / d attaques de l'équipe », reference « Joueur sur le terrain ». | Formula §3 |
| `UI-COACH-OPP-06` | EFFICACITÉ: signed whole percent and « k points · e fautes · b bloqués sur n tentatives »; `IN_PLAY` counts in attempts only. Reference « Autres att. x (n att.) · équipe y »: the efficiency of the team without the player and of the whole team on the same attacks. | Formula §3 |
| `UI-COACH-OPP-07` | The « Récent » line of each card: Share over the latest 10 team attacks (« 4 / 10 dern. attaques », or « n attaques sur 10 » and « — » until 10 exist); Efficiency and % points over the player's latest 10 attempts (« sur k dern. tentatives »), with « Petit échantillon » under 5 attempts. They equal the last point of the rolling curves. | Sample rule |
| `UI-COACH-OPP-08` | « Impact par rotation » lists P1 to P6 in fixed order: attempts / team attacks, a Share bar (0 → 100 %, OPP blue, hatched when NA) followed by its value, an Efficiency bar diverging from a centre tick (−100 % ← 0 → +100 %, green) followed by its signed value (« – » when NA). | Readability |
| `UI-COACH-OPP-09` | The row of the rotation on court has a blue left border, a pale highlight and a « LIVE » badge, without reordering. Tapping a row shows below the table its attempts, team attacks, kills, errors, blocked, in play, Share and Efficiency; tapping again hides it. Attacks without a known rotation are counted apart, never assigned a guessed P1–P6. | Product |
| `UI-COACH-OPP-10` | One chart, « Part & efficacité », of rolling values: Share over the latest 10 team attacks (solid blue) and Efficiency over the player's latest 10 attempts (dashed green), each computed up to every rally, faded while its window is not full yet; the cumulative values from the start of the period are drawn behind in thin grey. Straight segments; one common axis with an emphasised 0: 0 to +100 while every efficiency stays positive, otherwise down to the lowest efficiency rounded down to a step of 25 (−100 at most), ticks every 25 (every 50 beyond a span of 125); x axis = rally number (continuous for the match, with set separators S2, S3…), never clock time. | Product decision: rolling over attacks |
| `UI-COACH-OPP-11` | A rally without an eligible attack carries the previous values forward (no point before the first). The chart header shows the rolling values at the last rally (« Part 40 % · Efficacité +20 % ») and the cumulative ones (« Cumul : part 52 % · efficacité +25 % · rally 93 »); the subtitle states both windows. | Rolling ≠ cumulative |
| `UI-COACH-OPP-12` | A rotation band under the plot uses the same rally scale: one block per rotation span with its label when it fits and a tooltip « Pn · rallys a à b »; the last block is blue when it is the rotation on court now, the others grey. Caption « Chaque point inclut les attaques jusqu'à ce rally. ». | Alignment |
| `UI-COACH-OPP-13` | A « Rally » range input moves a cursor rally by rally and shows « Rally n · set s · us–them · Pk · part x · efficacité y (cumul x′ · y′) » in a polite live region. | Product |
| `UI-COACH-OPP-14` | Under « ANALYSE », « 5 dernières attaques »: the player's last five attacks, oldest to newest, as labelled tokens POINT (green), FAUTE (red), BLOQUÉ (yellow), EN JEU (grey). | SYS-DESIGN-08 |
| `UI-COACH-OPP-15` | Retired in 1.7: the observation sentence is replaced by the trend arrows of `-27`. | Retired |
| `UI-COACH-OPP-16` | The formulas (Share, Efficiency, % points, « Bloqué = attaque suivie d'un point de bloc de A saisi dans le même rally », recent windows and trend thresholds) sit behind « ⓘ Formules », closed by default. | Transparency |

### 4.3 Data integrity and design

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-OPP-17` | Every value comes from the match events through one function (`VolleyAttackShare.build`), recomputed on each render: an undo, a correction, a substitution, a set, period, position or player change updates every section at once; no section keeps a total of its own. | Single source |
| `UI-COACH-OPP-18` | On-court eligibility follows the line-up replayed for each rally, substitutions included (DOM-SUBS): a substituted player's later rallies are not counted. | DOM-SUBS |
| `UI-COACH-OPP-19` | Rates are kept unrounded and displayed to the whole percent with « + » for positive efficiency; NA is never shown as 0; bars and lines use the unrounded values. | DOM-STATS |
| `UI-COACH-OPP-20` | The view uses the Coach View variables and themes (SYS-DESIGN-09): role OPP blue for Share, green for Efficiency, yellow for sample cautions, red for errors only; no animation. | SYS-DESIGN |
| `UI-COACH-OPP-21` | iPad portrait and landscape, and down to 390 px: no horizontal scroll, buttons at least 44 px high, text at least 13 px, chart at least 220 px high, first and last rally labels kept, tabular numerals; on the iPad the identity card and the three cards fit the first screen. | SYS-DESIGN-04, -05 |
| `UI-COACH-OPP-22` | Under the efficiency, a reference on the same attacks: « Autres attaquants : x (n att.) · équipe : y », the efficiency of the team without the player and of the whole team, so the value can be judged. | Reference |
| `UI-COACH-OPP-23` | A rotation row with fewer than 3 attempts is a small sample: its bars are faded and its count carries « ⚠ » (« Petit échantillon »), explained under the table. | Sample rule |
| `UI-COACH-OPP-24` | « Après réception / transition » splits the attacks: after reception = our first attack in a rally served by A (side-out); transition = every other attack. Each row gives attempts / team attacks, Share, Efficiency, % points and the efficiency of the other attackers. | SYS-SUMMARY (side-out / transition) |
| `UI-COACH-OPP-25` | With the « Match » period and at least two sets, « Par set » gives the same row for each set, under « ANALYSE ». | Product |
| `UI-COACH-OPP-26` | « % POINTS » = points ÷ attempts (« kill % »), with « k points sur n tentatives » and the reference of the other attackers and of the team. | Usual coaching indicator |
| `UI-COACH-OPP-27` | The « Récent » line carries a trend arrow, recent against the whole period: ↑ (green, « en hausse ») or ↓ (red, « en baisse ») when the share differs by more than 5 points, or the efficiency or % points by more than 10 points; → (« stable ») otherwise; no arrow until the window holds 10 team attacks (share) or 5 attempts (efficiency, % points). | No interpretation |
| `UI-COACH-OPP-28` | Under the identity card, when the period holds at least 10 team attacks and fewer than 10 % of them are « en jeu », a yellow note says « Saisie partielle : n attaques « en jeu » sur d (p %). Seules les attaques décisives semblent saisies : efficacité et % points surestimés. »; it disappears when the capture records the attacks kept in play. | Data honesty |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No player at the position | « Aucun joueur à ce poste. » |
| No rally in the period | Cards NA, chart « Aucun rally sur la période. » |
| No team attack / no attempt | Share NA / Efficiency NA, hatched NA bars. |
| Fewer than 10 recent team attacks | « n attaques sur 10 en cours »; overall values stay. |
| Player substituted out | « Sur le banc »; later rallies not counted. |
| Point of A without its action | Not detected as a block: the attack stays `IN_PLAY` or is absent. |

## 6. Data

Reads the Coach View rally model (UI-COACH-05: set, actions, rotation, on-court line-up, score). Each rally becomes
`{ set, number, rotation, onCourt, scoreUs, scoreOpp, attacks: [{ playerId, outcome }] }` (`VolleyAttackShare.attacksOf`).
Thresholds in `VolleyAttackShare.CONFIG`: recent window 10, small sample 5, stable share ±5 points, efficiency gap 10
points, last attacks 5. Writes nothing.

## 7. Interface

View `C.view = 'attack'` (state `C.attackPosition`, `C.attackPlayer`, `C.attackPeriod`, `C.attackCursor`,
`C.attackRotation`); entry `[data-attack-open]` in « Joueurs »; back `[data-attack-back]`; `[data-attack-pos]`,
`[data-attack-player]`, `[data-attack-period]`, rotation rows `[data-attack-rot]` (`.at-rot`, `.live`), detail
`.at-rot-detail`, chart `.at-chart` (`.at-line.share`, `.at-line.eff`, `.at-span`), scrubber `[data-attack-scrub]`,
point `[data-at-point]`, tokens `.at-tokens`. Model: `VolleyAttackShare.build({ rallies, playerId, config })` returns
`overall`, `recent`, `byRotation`, `unknownRotation`, `series`, `spans`, `sets`, `lastAttacks`, `observation`.

## 8. Accessibility and language

Never colour alone: tokens carry their word, the live row a « LIVE » badge, NA bars a hatching; each bar has a text
label (« Rotation P4, efficacité +33 %, 3 tentatives »); the chart has a summary label (« Au rally 34, part cumulée
40 % … ») and the scrubber a polite live region; position and period buttons carry their state. Texts: `attackShare.*`
keys (SYS-I18N).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-OPP-01` to `-04`, `-08`, `-09`, `-12` to `-14` | `tests/coach/test_attack_share.py::test_attack_share_view_values_period_rotations_and_chart` |
| `UI-COACH-OPP-05` to `-07`, `-10`, `-11`, `-15`, `-19` | `tests/unit/attack-share.test.js` « overall share and efficiency of the reference state », « recent block: share over the latest 10 team attacks, efficiency over the latest 10 attempts », « rolling curves: partial until the windows are full, the last point equals the recent block », « chart axis: 0 to +100 while efficiency stays positive, down to the lowest efficiency otherwise », « rotation rows, last five attacks and the chart series »; `tests/coach/test_attack_share.py::test_attack_share_view_values_period_rotations_and_chart` |
| `UI-COACH-OPP-16`, `-17` | `tests/unit/attack-share.test.js` « attacks of a rally: point, error, continue, a continue followed by a block point of A, and the phase » |
| `UI-COACH-OPP-18` | `tests/unit/attack-share.test.js` « a rally without attack carries the values forward; off-court rallies are not counted »; `tests/coach/test_attack_share.py::test_attack_share_view_values_period_rotations_and_chart` (#11, substituted in set 2) |
| `UI-COACH-OPP-20` | Manual: open the view in Nuit, Carbone, Clair and Intense on the iPad |
| `UI-COACH-OPP-21` | `tests/coach/test_attack_share.py::test_attack_share_view_has_no_horizontal_scroll_on_ipad` |
| `UI-COACH-OPP-22` to `-28` | `tests/unit/attack-share.test.js` « team reference, small rotation samples, side-out / transition and sets », « capture coverage: a warning when almost no attack is recorded « en jeu » », « rolling curves: partial until the windows are full, the last point equals the recent block »; `tests/coach/test_attack_share.py::test_attack_share_view_values_period_rotations_and_chart` |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | — | Implementation spec `VolleyLive_Mobile_Coach_View_OPP_Rotation_Spec_EN.md` (mobile, light theme), archived. |
| 1.1 | 2026-11-29 | Draft on the spec template in `TO_DO/`. |
| 1.2 | 2026-11-29 | Implemented; moved to `docs/specs/` as Current. OH and MB use the same view; « bloqué » detected from a block point of A following the attack; rotation details below the table; range scrubber; recent window collecting text. |
| 1.3 | 2026-11-29 | The efficiency card gives its number of attempts (`-06`). |
| 1.4 | 2026-11-29 | The chart axis adapts: 0 to +100 while efficiency stays positive, lower only when needed (`-10`). |
| 1.5 | 2026-11-29 | Review: completed sets counted in the score line (`-03`); « points » instead of « kills » (`-06`, `-14`); the observation reports share and efficiency (`-15`); reference of the other attackers (`-22`); small rotation samples (`-23`); after reception / transition (`-24`); per set (`-25`). |
| 1.6 | 2026-11-29 | The chart shows rolling values (share over the last 10 team attacks, efficiency over the last 10 attempts) with the cumulative ones in grey; the « Récent » block uses the same windows (`-07`, `-10`, `-11`, `-13`). |
| 1.7 | 2026-11-29 | Layout for the match: identity card with the score line, three cards (whole period, recent with a trend arrow, reference) adding « % POINTS » (`-26`, `-27`), numbers next to the rotation bars (`-08`), « ANALYSE » below (`-01`, `-14`, `-25`), formulas behind « ⓘ » (`-16`), text at least 13 px (`-21`); the observation is retired (`-15`). |
| 1.8 | 2026-11-29 | Capture coverage note when almost no attack is recorded « en jeu » (`-28`). |
| 1.9 | 2026-11-29 | Compact head: back button and title on one line, no subtitle; position selector moved into the identity card (`-01` to `-03`): the table by rotation fits the first screen in iPad portrait. |
| 1.10 | 2026-11-29 | Related specs: position compare is UI-COACH-INSIGHTS-ADVANCED-03 (built). |
| 1.11 | 2026-11-30 | Related specs: the position compare of « Analyse » is removed (REQ2). |
| 1.12 | 2026-12-05 | Superseded by UI-PLAYER-CARD (step 5, decision D2): the page, its home card, `js/coach-attack.js` and `css/coach-attack.css` are removed; the rotation, phase and set rows and the 5 last attacks are the tab « Attaque » of the player sheet (`js/coach-sheet-tabs.js`), labelled « Efficacité nette »; share, efficiency and trend are the K1 / K2 indicators. `VolleyAttackShare` (`js/coach-attack-model.js`) stays as the source of the rows. Archived in `docs/archive/superseded-specs/`. |
