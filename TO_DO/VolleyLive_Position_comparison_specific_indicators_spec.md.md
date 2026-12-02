# VolleyLive Coach View
## Position Quick Comparison — Position-Specific Indicators Specification

**Version:** 1.1
**Status:** Implementation-ready
**Covers:** Outside Hitter (OH), Opposite (OPP), Middle Blocker (MB), Setter (S), Libero (L)
**UI language:** French (exact UI strings are quoted) — **Document language:** English
**Extends:** *Position Quick Comparison (Opposite reference implementation) v1.0*

> The validated visual (four columns, one bar per player, dashed staff reference, "MEILLEUR" badge, evolution sparklines, trend arrow + word, "Lecture rapide") is **unchanged**. This document defines **which indicators each position shows, how they are computed, and where the layout must adapt** because an indicator is not a pure performance measure.

---

## 1. What changes versus v1.0

| Topic | v1.0 | v1.1 |
|---|---|---|
| Indicators | Opposite only (Attack, Block, Defence, Serve) | A dedicated set for each of the 5 positions |
| Column types | One type (performance) | Three types: `PERFORMANCE`, `WORKLOAD`, `PROFILE` (§3) |
| "MEILLEUR" badge | Every column | `PERFORMANCE` columns only |
| Setter distribution | Not specified in the view | Neutral `PROFILE` strip under the card (§7.3) |
| Single-player positions | Not specified | Setter / Libero in a 5-1 or one-libero system (§9) |
| Indicator catalogue | — | Shared catalogue with swap option (§4) |

**Why:** a coach cannot read "who is best" on *involvement*, *distribution* or *workload* the same way as on *efficiency*. Mixing them would create misleading rankings. Each position therefore uses indicators that are **relevant to its role**, and each indicator declares how it must be rendered.

---

## 2. Global rules (unchanged)

1. Comparison first, explanation second, raw numbers on tap.
2. Maximum **four** columns per position on the main card.
3. Colour = player identity (cyan `#21e4df`, lavender `#b497f5`, amber `#ffd15b`, optional 4th neutral `#e8eef7`). Never performance.
4. Player order is fixed (ascending jersey number unless pinned by staff) and identical in every column.
5. Fixed, reference-anchored normalisation (floor → 0, **reference → 60**, ceiling → 100). No dynamic min/max.
6. No overall player score, no automatic substitution advice, no traffic-light colours, no emoji.
7. A metric with no eligible events is never shown as zero.
8. Low sample is always visible (dashed outline + `Échantillon faible`).
9. Reference hierarchy: individual target → team target for the position → competition default (NAIA men's profile) → system fallback.
10. **Numeric NAIA thresholds are not redefined here.** They come from the existing Position Threshold Specification (Attack, Block, Defence, Reception). Any number in this document is a structural default or an illustration.

---

## 3. Column types

Every indicator in the catalogue declares a `kind`.

### 3.1 `PERFORMANCE`

*Higher is better, relative to a staff reference.*

| Aspect | Rule |
|---|---|
| Bars | Bar per player, normalised, dashed staff reference at 60 % |
| Badge | `MEILLEUR` + jersey badge above the tallest eligible bar |
| Sparkline | Rolling series + grey tolerance band |
| Trend | `↗ En hausse` / `→ Stable` / `↘ En baisse` |
| Lecture rapide predicates | `au-dessus du repère`, `dans le repère`, `sous le repère`, `en hausse`, `en baisse` |

### 3.2 `WORKLOAD`

*Describes how much a player is used. More is not automatically better.*

| Aspect | Rule |
|---|---|
| Bars | Bar per player, same colours; band shows the **expected range** (not a target to beat) |
| Header tag | Small neutral outlined tag `VOLUME` under the column title |
| Badge | **None** (no `MEILLEUR`) |
| Sparkline | Rolling series + expected-range band |
| Trend words | Same arrow, wording adapted: `↗ Plus sollicité`, `→ Stable`, `↘ Moins sollicité` |
| Lecture rapide predicates | `plus sollicité que prévu`, `sollicitation conforme`, `moins sollicité que prévu` |

### 3.3 `PROFILE`

*Describes a behaviour or split, not a quality.* Used only for Setter distribution.

| Aspect | Rule |
|---|---|
| Rendering | Neutral horizontal stacked bar per player (§7.3) in a strip **below** the main card |
| Badge | None |
| Reference | Optional "distribution plan" ticks, only if the staff defines one |
| Lecture rapide | Descriptive only (e.g. `distribue surtout vers #9`), never evaluative |

### 3.4 Combined statements

When a `PERFORMANCE` and a `WORKLOAD` indicator are linked (e.g. MB attack + involvement), Lecture rapide may emit a combined predicate: `attaque au-dessus du repère, peu sollicité` (§6.4).

---

## 4. Indicator catalogue

Each indicator returns `rawValue`, `normalizedValue`, `sampleSize`, `confidenceState`, `position` (`ABOVE | IN_RANGE | BELOW`), `trend`, `series[]`, `reference`.

Quality code semantics follow the existing VolleyLive capture: `✓` (good), `O` (neutral / playable), `✕` (poor or error). Weights are configurable.

| ID | UI label | Kind | Formula (default) | Rolling window unit |
|---|---|---|---|---|
| `attackEfficiency` | `ATTAQUE` | PERFORMANCE | `(Kills − Errors − Blocked) / Attempts` | Attack attempt |
| `receptionQuality` | `RÉCEPTION` | PERFORMANCE | `(✓ + wO·O) / Receptions`, `wO = 0.5` (or provider 0–3 rating, normalised) | Reception |
| `defenceQuality` | `DÉFENSE` | PERFORMANCE | `(✓ + wO·O) / (✓ + O + ✕)`, `wO = 0.5` | Coded defensive action |
| `serveEffectiveness` | `SERVICE` | PERFORMANCE | `(Aces − ServiceErrors) / ServesAttempted` | Serve |
| `blockImpact` | `BLOC` | PERFORMANCE | `(BlockPoints + wT·ControlledTouches − wE·BlockErrors) / BlockOpportunities`, `wT = 0.5`, `wE = 1.0` | Block opportunity |
| `setQuality` | `PASSE` | PERFORMANCE | `(✓ + wO·O) / EligibleSets`, `wO = 0.5` | Eligible setting action |
| `attackOnSets` | `ATTAQUE SUR PASSES` | PERFORMANCE | `(Kills − Errors − Blocked) / Attempts` on attacks following this setter's set | Attack attempt on the setter's sets |
| `receptionStability` | `RÉGULARITÉ` | PERFORMANCE | `1 − SD(window reception score) / SDmax` (§8.3) | Reception |
| `attackInvolvement` | `IMPLICATION` | WORKLOAD | `PlayerAttackAttempts / TeamAttackAttempts` while the player is on court and eligible | Team attack opportunity (window 20) |
| `defensiveInvolvement` | `SOLLICITATION` | WORKLOAD | `PlayerCodedContacts / TeamCodedContacts` (receptions + defensive actions) while on court | Coded team contact (window 20) |
| `setDistribution` | `DISTRIBUTION` | PROFILE | Share of sets by target role/player (§7.3) | Eligible setting action |

### 4.1 Definitions

- **Block opportunity**: an opponent attack while the player is front row and eligible to block.
  *Fallback* when opportunities cannot be derived (incomplete opponent-attack capture or provider data): show `BlockPoints per set`, cap confidence at `LOW_SAMPLE`, and show `Opportunités indisponibles — points et touches uniquement` in the detail panel.
- **Eligible setting action**: a set by the player that is followed by an attack (excludes dumps and overpasses unless the staff includes them).
- **Team coded contacts**: all coded receptions and coded defensive actions of the team in the selected period.
- **Opponent-targeting context** (reception, serve) is always kept in the detail panel, not in the bar.

### 4.2 Catalogue swap (staff option)

Each position has four default columns (§5–§8). The staff may swap **one column** per position from the catalogue entries valid for that position (§10), e.g. replace `DÉFENSE` by `BLOC` for an Outside Hitter. The swap is stored per team and applies to every match.

Rules for a swap:

- The new column keeps its own `kind`, reference and window.
- The layout is unchanged (still four columns).
- The change is shown in the UI by the column title only; no extra notice in live mode.

---

## 5. Position configuration overview

| Position (tab label) | Col 1 | Col 2 | Col 3 | Col 4 | Extra strip |
|---|---|---|---|---|---|
| **Outside Hitter** (`Réceptionneurs`) | `ATTAQUE` | `RÉCEPTION` | `DÉFENSE` | `SERVICE` | — |
| **Opposite** (`Pointus`) | `ATTAQUE` | `BLOC` | `DÉFENSE` | `SERVICE` | — |
| **Middle Blocker** (`Centraux`) | `ATTAQUE` | `IMPLICATION` *(volume)* | `BLOC` | `SERVICE` | — |
| **Setter** (`Passeurs`) | `PASSE` | `ATTAQUE SUR PASSES` | `DÉFENSE` | `SERVICE` | `DISTRIBUTION` *(profile)* |
| **Libero** (`Libéros`) | `RÉCEPTION` | `DÉFENSE` | `RÉGULARITÉ` | `SOLLICITATION` *(volume)* | — |

Configuration schema (one object per position):

```json
{
  "position": "MIDDLE_BLOCKER",
  "tabLabel": "Centraux",
  "columns": [
    { "metricId": "attackEfficiency",  "kind": "PERFORMANCE" },
    { "metricId": "attackInvolvement", "kind": "WORKLOAD" },
    { "metricId": "blockImpact",       "kind": "PERFORMANCE" },
    { "metricId": "serveEffectiveness","kind": "PERFORMANCE" }
  ],
  "strips": [],
  "swappableMetrics": ["defenceQuality"],
  "minPlayers": 2,
  "maxPlayers": 4
}
```

---

## 6. Outside Hitter (OH) — `Réceptionneurs`

### 6.1 Coaching question
Which outside hitter gives the best balance between terminal attack, first-contact reliability, floor defence and serve pressure?

### 6.2 Columns

| Column | Indicator | Kind | Why it matters for OH |
|---|---|---|---|
| `ATTAQUE` | `attackEfficiency` | PERFORMANCE | Main scoring responsibility, often under out-of-system conditions |
| `RÉCEPTION` | `receptionQuality` | PERFORMANCE | OH carries the largest share of the reception system |
| `DÉFENSE` | `defenceQuality` | PERFORMANCE | Back-row defensive coverage |
| `SERVICE` | `serveEffectiveness` | PERFORMANCE | Pressure on the opponent's first contact |

All four columns carry a `MEILLEUR` badge.

### 6.3 Detail panel (on tap)

| Indicator | Fields |
|---|---|
| Attack | Efficiency, kill %, failure %, attempts, kills / errors / blocked, in-system vs out-of-system efficiency, front-row vs back-row split, by rotation / zone when available |
| Reception | `✓ / O / ✕` distribution, perfect %, error %, receptions taken, share of team receptions, serve type/zone received when available |
| Defence | `✓ / O / ✕` distribution, coded actions, errors |
| Serve | Aces, errors, serves in, opponent reception impact when available |
| Optional | Block (points, touches, opportunities) — available via swap (§4.2) |

### 6.4 Specificities

- **Reception volume bias.** An OH targeted more often has more opportunities to fail. The detail panel always shows reception count and share of team receptions next to the quality value, and the Reception bar uses `LOW_SAMPLE` below the threshold of §11.
- **Attack under pressure.** In-system vs out-of-system attack efficiency is exposed in the detail panel because a poor reception directly lowers the OH's expected efficiency.
- **Two-way players.** If the OH has played another position in the period, compute from events assigned to the OH role when role context exists; otherwise show `Données agrégées sur plusieurs postes`.

### 6.5 Lecture rapide nouns
`attaque`, `réception`, `défense`, `service`.
Example: `#7 Martin : attaque en hausse, réception au-dessus du repère, service sous le repère`.

---

## 7. Setter (S) — `Passeurs`

### 7.1 Coaching question
Which setter produces the best offensive organisation, and how is each setter distributing the ball?

### 7.2 Columns

| Column | Indicator | Kind | Why it matters for Setter |
|---|---|---|---|
| `PASSE` | `setQuality` | PERFORMANCE | Quality of the set itself (`✓ / O / ✕`), independent of the hitter's finish |
| `ATTAQUE SUR PASSES` | `attackOnSets` | PERFORMANCE | Team hitting efficiency on this setter's sets (result of the set + hitter + block) |
| `DÉFENSE` | `defenceQuality` | PERFORMANCE | Setters play back-row defence |
| `SERVICE` | `serveEffectiveness` | PERFORMANCE | Serve pressure |

Assists are **not** a primary indicator. Block remains available in the detail panel and via swap.

### 7.3 `DISTRIBUTION` strip (`PROFILE`)

A neutral strip below the main card, one row per setter, aligned with the player chips.

```text
DISTRIBUTION                                   OH1      OH2      MB       OPP     ARR.
#4 DURAND   [ ██████ ██████ ████ ████████ ███ ]  22 %     19 %     14 %     38 %     7 %
```

Rules:

- Segments use **neutral slate tones**, not player colours (colour identifies the *setter*; segments identify *targets*). Each row is introduced by the setter's colour accent and jersey badge.
- No `MEILLEUR` badge, no performance reference, no trend arrow.
- **Distribution is descriptive, never evaluative.** Balanced distribution must **not** be rendered as better. Feeding the strongest hitter can be the correct decision.
- Segments are labelled by role (`OH1`, `OH2`, `MB`, `OPP`, `ARR.` for back-row options) and, on tap, by player.
- Optional **distribution plan**: if the staff defines planned shares per rotation or per reception quality, small tick marks show the plan; the row then displays `Écart au plan` in the detail panel. Without a plan, no tick marks are drawn.
- Context toggles in the detail panel: by rotation, by reception quality (`✓ / O / ✕`), by set number.
- Minimum sample: 20 eligible sets for the strip to be drawn at full opacity; below that, reduced opacity and `Échantillon faible`.

### 7.4 Detail panel

| Indicator | Fields |
|---|---|
| Set quality | `✓ / O / ✕` distribution, eligible sets, setting errors, in-system vs out-of-system sets, tempo/zone when available |
| Attack on sets | Team efficiency, kill %, failure %, attempts, in-system vs out-of-system efficiency, by hitter role, side-out efficiency when the setter is in rotation, break-point efficiency |
| Defence | `✓ / O / ✕`, coded actions, errors |
| Serve | Aces, errors, serves, break-point contribution when derivable |
| Distribution | Shares by role / player, by rotation, by reception quality |

### 7.5 Specificities

- **Context caution.** `attackOnSets` depends on reception quality, hitter quality, rotation and opponent block. The detail panel always shows the in-system / out-of-system split and the reception-quality context. Lecture rapide never attributes the result to the setter alone: `attaque sur passes au-dessus du repère`, not "excellent passeur".
- **Hitter-quality control (optional).** The staff may enable `Écart à l'attendu` (observed team efficiency minus the expected efficiency of the hitters who were actually set). Off by default; shown only in the detail panel.
- **5-1 system.** Usually a single setter: see §9.

### 7.6 Lecture rapide nouns
`passe`, `attaque sur passes`, `défense`, `service`, plus a descriptive sentence for distribution, e.g. `distribue surtout vers #9 (38 %)`. Distribution statements are included only on explicit request (tap on the strip), never in the main summary.

---

## 8. Libero (L) — `Libéros`

### 8.1 Coaching question
Which libero provides the most reliable first contact and floor defence, and how much of the team's defensive work does each carry?

### 8.2 Columns

| Column | Indicator | Kind | Why it matters for Libero |
|---|---|---|---|
| `RÉCEPTION` | `receptionQuality` | PERFORMANCE | Primary role |
| `DÉFENSE` | `defenceQuality` | PERFORMANCE | Primary role |
| `RÉGULARITÉ` | `receptionStability` | PERFORMANCE | Consistency of the first contact |
| `SOLLICITATION` | `defensiveInvolvement` | WORKLOAD | Share of team coded contacts; context for the other three |

Attack and block are never displayed for a libero by default.

### 8.3 Reception stability (`RÉGULARITÉ`)

```text
score per reception:   ✓ = 2   O = 1   ✕ = 0        (or provider 0–3 rating, rescaled to 0–2)
SD_window             = standard deviation of the score over the last 10 receptions
receptionStability    = 1 − SD_window / SD_max         (SD_max = 1.0 on the 0–2 scale)
```

Rules:

- Stability alone can be misleading: a libero who is consistently poor looks stable. The bar therefore uses the **quality-adjusted rule**: if the mean reception score of the window is below the lower bound of the `receptionQuality` tolerance band, the stability bar is drawn with reduced opacity and the detail panel states `Régulier mais sous le repère`.
- The detail panel shows the window distribution (`✓ / O / ✕`), the mean, the SD, the longest streak of `✕` and the error count.
- Minimum window: 10 receptions for `NORMAL`; below that `LOW_SAMPLE`.

### 8.4 Workload column (`SOLLICITATION`)

- `kind = WORKLOAD` → no `MEILLEUR` badge, tag `VOLUME`, trend words `Plus sollicité / Stable / Moins sollicité`.
- Expected range comes from the staff configuration (e.g. libero share of team coded contacts) and is drawn as the neutral band.
- The detail panel splits receptions and defensive actions, and shows the share by rotation.

### 8.5 Detail panel

| Indicator | Fields |
|---|---|
| Reception | `✓ / O / ✕`, perfect %, error %, receptions taken, share of team receptions, opponent targeting pattern when available |
| Defence | `✓ / O / ✕`, actions, errors, court-zone context when available |
| Stability | Window distribution, mean, SD, `✕` streak, errors |
| Solicitation | Receptions, defensive actions, share of team coded contacts, by rotation |

### 8.6 Specificities

- **Libero + defensive specialist (DS).** The page compares all players assigned to the libero/DS role in the match (up to 4).
- **No second-contact quality by default.** If the staff captures libero sets, the catalogue entry `setQuality` can be swapped in (§10) and is computed on the libero's second contacts.
- **Targeting bias.** Opponents may target one passer. Always show receptions taken next to quality to avoid interpreting a low-volume value as equal to a high-volume one.

### 8.7 Lecture rapide nouns
`réception`, `défense`, `régularité`, `sollicitation`.
Example: `#2 Petit : réception au-dessus du repère, régularité en baisse, plus sollicité que prévu`.

---

## 9. Single-player positions (Setter and Libero)

In a 5-1 system there is typically one setter; many teams use one libero. With N = 1 there is nothing to compare *between players*, so the view compares the player **to the staff reference and to their own history**.

### 9.1 Rendering with N = 1

- One bar per column, one dashed reference line, one sparkline, one arrow + word.
- A thin **tick on the bar** marks the player's value for the **previous set** (`Set précédent`), and a lighter ghost segment in the sparkline shows the earlier set series. Both are available only in `Set en cours` and `Récent` modes.
- No `MEILLEUR` badge (nobody to compare). Replaced by a small caption `Référence : repère staff`.
- Lecture rapide has a single line.

### 9.2 Optional comparison sources

The staff may enable a second series in the chart: the same position in **a previous match** (opponent-agnostic) or the **season average**. It is drawn in a neutral tone with a distinct dashed pattern, labelled `Saison`. It is never mixed into live values.

### 9.3 With N = 2 (6-2 setters or two liberos)

Standard comparison with bars and badges applies. For setters the `DISTRIBUTION` strip shows both setters.

---

## 10. Indicators allowed per position (swap catalogue)

`●` = default column, `○` = allowed swap, `—` = not offered.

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

The staff may change **one** column per position. A swap must keep exactly four columns and cannot remove the position's primary indicators (Attack for OH/OPP/MB, Set quality for S, Reception for L).

---

## 11. Middle Blocker (MB) — `Centraux`

### 11.1 Coaching question
Which middle is both effective and sufficiently involved in the offence, and who gives the best block presence?

### 11.2 Columns

| Column | Indicator | Kind | Why it matters for MB |
|---|---|---|---|
| `ATTAQUE` | `attackEfficiency` | PERFORMANCE | Efficiency on first-tempo and transition attacks |
| `IMPLICATION` | `attackInvolvement` | WORKLOAD | Share of team attacks taken while available |
| `BLOC` | `blockImpact` | PERFORMANCE | Defining role at the net |
| `SERVICE` | `serveEffectiveness` | PERFORMANCE | Serve pressure from the middle rotation |

`ATTAQUE` and `IMPLICATION` are **adjacent** because they must be read together.

### 11.3 Involvement (`attackInvolvement`)

```text
attackInvolvement = PlayerAttackAttempts / TeamAttackAttempts
                    (while the player is on court, front row and eligible to attack)
```

- Rolling window: last **20** team attack opportunities while the player is eligible.
- `kind = WORKLOAD`: no `MEILLEUR` badge; band = expected range configured by the staff.
- Detail panel: attempts, share of team attacks, first-tempo attempts, transition attempts, share by rotation, share by reception quality (`✓ / O / ✕`) — this is the key data for "is the middle being used when the pass is good?".

### 11.4 Combined reading (volume guard)

A middle with a very high efficiency on very few attempts must not look better than one with a lower efficiency on many attempts. Rules:

1. The `ATTAQUE` bar inherits the confidence of its sample (`attempts`).
2. If `attackInvolvement` is `moins sollicité que prévu` **and** `attackEfficiency` is `ABOVE`, Lecture rapide emits the combined predicate:
   `attaque au-dessus du repère, peu sollicité`.
3. If both are `ABOVE` / `plus sollicité`, no combined predicate is emitted; the two statements remain independent.
4. In the detail panel for `ATTAQUE`, attempts are shown on the first line (above efficiency) so the coach reads volume before value.

### 11.5 Block specificity

- `blockImpact` is computed per block opportunity (§4.1). Without opportunities, it falls back to block points per set with a visible low-confidence marker.
- Detail panel: block points (solo / assist when captured), controlled touches, block errors, opportunities, performance by opponent attack zone when available.
- **Front-row exposure.** A middle in the front row for fewer rotations has fewer opportunities; the detail panel shows opportunities per set to normalise exposure.

### 11.6 Detail panel

| Indicator | Fields |
|---|---|
| Attack | **Attempts**, efficiency, kill %, failure %, first-tempo vs transition split |
| Involvement | Share of team attacks, attempts, by rotation, by reception quality |
| Block | Points, touches, errors, opportunities, opportunities per set, by zone |
| Serve | Aces, errors, serves, break-point contribution when derivable |
| Optional | Defence — via swap (§4.2) |

### 11.7 Lecture rapide nouns
`attaque`, `implication`, `bloc`, `service`.
Example: `#10 Lambert : bloc au-dessus du repère, attaque au-dessus du repère, peu sollicité`.

---

## 12. Opposite (OPP) — `Pointus`

Unchanged from v1.0, restated for completeness.

### 12.1 Columns

| Column | Indicator | Kind |
|---|---|---|
| `ATTAQUE` | `attackEfficiency` | PERFORMANCE |
| `BLOC` | `blockImpact` | PERFORMANCE |
| `DÉFENSE` | `defenceQuality` | PERFORMANCE |
| `SERVICE` | `serveEffectiveness` | PERFORMANCE |

### 12.2 Specificities

- Reception is excluded by default because an opposite rarely takes part in the reception system. Staff option: `Inclure la réception pour les pointus` (swap in `receptionQuality`).
- Detail panel for Attack adds front-row, back-row and transition splits, and attack by rotation/zone when available.
- Attack volume is always shown next to efficiency in the detail panel.

---

## 13. Rolling windows, sample thresholds and trends

### 13.1 Windows per indicator

| Indicator | Window unit | Window size | Min history for trend (window + look-back 5) |
|---|---|---:|---:|
| `attackEfficiency` | Attack attempt | 10 | 15 |
| `receptionQuality` | Reception | 10 | 15 |
| `defenceQuality` | Coded defensive action | 10 | 15 |
| `serveEffectiveness` | Serve | 10 | 15 |
| `blockImpact` | Block opportunity | 10 | 15 |
| `setQuality` | Eligible setting action | 10 | 15 |
| `attackOnSets` | Attack attempt on the setter's sets | 10 | 15 |
| `receptionStability` | Reception | 10 | 15 |
| `attackInvolvement` | Team attack opportunity (player eligible) | 20 | 25 |
| `defensiveInvolvement` | Coded team contact (player on court) | 20 | 25 |

Windows are **per player and per indicator** — never "last 10 team rallies", which would compare players with unequal opportunities.

### 13.2 Confidence thresholds (defaults, configurable)

| Indicator family | INSUFFICIENT | LOW_SAMPLE | NORMAL |
|---|---:|---:|---:|
| Attack, Attack on sets | 0–2 attempts | 3–9 | 10+ |
| Reception, Stability | 0–2 receptions | 3–9 | 10+ |
| Defence | 0–2 coded actions | 3–7 | 8+ |
| Serve | 0–2 serves | 3–9 | 10+ |
| Block | 0–2 opportunities | 3–7 | 8+ |
| Set quality | 0–4 sets | 5–19 | 20+ |
| Involvement / Solicitation | 0–9 contacts | 10–19 | 20+ |
| Distribution strip | 0–9 sets | 10–19 | 20+ |

### 13.3 Trend classification (all indicators)

```text
Δ = normalized(now) − normalized(5 actions earlier)
Δ ≥ +5 → Rising     |Δ| < 5 → Stable     Δ ≤ −5 → Falling
```

For `WORKLOAD`, the same Δ applies but the words are `Plus sollicité`, `Stable`, `Moins sollicité`.
Below the minimum history: `–` and `Insuffisant`. The arrow must always agree with the drawn sparkline.

### 13.4 Visual treatment of confidence (unchanged)

| State | Bar | Sparkline | Tag |
|---|---|---|---|
| `NORMAL` | Solid | Solid | — |
| `LOW_SAMPLE` | Reduced opacity + dashed outline | Dashed early segment | `Échantillon faible` |
| `INSUFFICIENT` | Dotted placeholder at baseline | No line | `Données insuffisantes` (tooltip) |

---

## 14. Reference configuration per indicator

The reference record has the same structure for all indicators.

```json
{
  "scope": "TEAM_POSITION",
  "position": "MIDDLE_BLOCKER",
  "metricId": "attackInvolvement",
  "kind": "WORKLOAD",
  "period": "CURRENT_SET",
  "floor": 0.10,
  "target": 0.22,
  "ceiling": 0.35,
  "lowerBound": 0.18,
  "upperBound": 0.26,
  "minimumSample": 20,
  "source": "COMPETITION_DEFAULT",
  "version": "1.1"
}
```

All values above are **illustrative**. Performance thresholds must be loaded from the NAIA Position Threshold Specification. Workload ranges (involvement, solicitation) are staff-defined; if absent, the band is derived from the team's own average share for that position in the same period, and the detail panel labels it `Moyenne équipe`.

---

## 15. Lecture rapide — rules for all positions

### 15.1 Statement kinds

| Kind | Applies to | French template |
|---|---|---|
| `POSITION_ABOVE` | PERFORMANCE | `{métrique} au-dessus du repère` |
| `POSITION_IN_RANGE` | PERFORMANCE | `{métrique} dans le repère` |
| `POSITION_BELOW` | PERFORMANCE | `{métrique} sous le repère` |
| `TREND_RISING` | PERFORMANCE | `{métrique} en hausse` |
| `TREND_FALLING` | PERFORMANCE | `{métrique} en baisse` |
| `WORKLOAD_HIGH` | WORKLOAD | `plus sollicité que prévu` |
| `WORKLOAD_IN_RANGE` | WORKLOAD | `sollicitation conforme` |
| `WORKLOAD_LOW` | WORKLOAD | `peu sollicité` |
| `COMBINED_HIGH_EFF_LOW_USE` | MB | `attaque au-dessus du repère, peu sollicité` |
| `NO_DATA` | any | `pas assez de données` |

### 15.2 Selection

1. Drop `INSUFFICIENT` indicators; suffix `LOW_SAMPLE` ones with `(échantillon faible)`.
2. `salience = |normalizedValue − 60| + 10 × (trend ≠ stable)`.
3. Keep the top 3 statements per player (2 if one line would overflow).
4. Group identical predicates (`bloc et service au-dessus du repère`).
5. Order: strongest positive first, then concerns.
6. For `PROFILE` indicators, no statement is generated in the main strip.

### 15.3 Language constraints

Deterministic, rule-based, no language-model generation. No advice, no recommendations ("à remplacer", "à lancer"), no evaluative adjectives, no reference to indicators that are not displayed.

---

## 16. Interactions and detail panels

Interactions from v1.0 apply to all positions: tap a bar → detail panel; tap a sparkline → expanded overlay with all players superimposed for the indicator; tap a column header → indicator comparison sheet; tap a player chip → highlight; tap a Lecture rapide line → highlight the player. Closing any panel restores the previous state.

Position-specific additions:

| Position | Addition |
|---|---|
| OH | Reception panel shows serve target zone/type received (when available) |
| OPP | Attack panel shows front/back-row/transition split |
| MB | `ATTAQUE` panel shows attempts first; `IMPLICATION` panel shows share by reception quality |
| Setter | Tap the `DISTRIBUTION` strip → breakdown by rotation / reception quality / set number; tap a segment → targets and results of those sets |
| Libero | `RÉGULARITÉ` panel shows window distribution, `✕` streak and the quality-adjusted note |

---

## 17. Data contract additions

```json
{
  "position": "SETTER",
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

Additional required fields per metric: `kind`, `windowUnit`, `windowSize`, `minTrendHistory`, `workloadBand` (WORKLOAD only), `contextualSplits` (e.g. `inSystem`, `outOfSystem`).

Source independence: manual capture, DVW import and live provider adapters (DataVolley / Hudl) feed the same view. If a provider cannot supply an event required by an indicator (e.g. block opportunities, second-contact codes), that indicator is shown as `Indisponible avec la source de données actuelle` or falls back as defined in §4.1. **No value is ever estimated.**

---

## 18. Visual rules for the new column types

| Element | `PERFORMANCE` | `WORKLOAD` | `PROFILE` |
|---|---|---|---|
| Bar fill | Player colour, solid | Player colour, solid | Neutral slate segments |
| Dashed reference line | Staff reference | Hidden; expected range shown as grey band behind bars | Optional plan ticks |
| Header tag | — | `VOLUME` (outlined, neutral) | `RÉPARTITION` (outlined, neutral) |
| Best badge | `MEILLEUR` | None | None |
| Trend words | `En hausse / Stable / En baisse` | `Plus sollicité / Stable / Moins sollicité` | None |

Design tokens (background, card, text, player colours, bar radius, sparkline stroke, padding) are those of v1.0. **No red, orange or green anywhere.**

---

## 19. Acceptance criteria

### 19.1 Common
- Layout, colours, region order and strings match the validated reference.
- Four columns aligned; shared baseline; dashed reference at 60 % height in every `PERFORMANCE` column.
- Player order identical in every column and stable during live updates.
- Arrow and sparkline agree in every cell.
- No metric ever displays zero because data is missing.
- Detail panel shows raw value, sample, reference, reference source, delta, confidence, trend.

### 19.2 Per position

| Position | Must be true |
|---|---|
| OH | Columns = Attack / Reception / Defence / Serve; reception shows volume in the detail panel |
| OPP | Columns = Attack / Block / Defence / Serve; no reception unless swapped in |
| MB | `IMPLICATION` is `WORKLOAD` (no badge, `VOLUME` tag); combined predicate emitted when efficiency is above reference and use is low; attempts are first in the attack detail |
| Setter | `DISTRIBUTION` strip uses neutral segments, no badge, no evaluation; assists are not a column; in-system / out-of-system split available |
| Libero | No attack/block by default; `SOLLICITATION` is `WORKLOAD`; stability bar dims when mean is below the reception band |

### 19.3 Single-player mode
- With N = 1, no `MEILLEUR` badge; previous-set tick and caption `Référence : repère staff` shown.
- With N = 2, normal comparison with badges on `PERFORMANCE` columns only.

### 19.4 Live behaviour
- A validated event updates only the affected indicator within 250 ms; bar order and colours never change.
- Corrections and deletions recompute rolling windows, trends, badges and Lecture rapide.
- Stale feed shows a non-blocking header indicator with the last update time.

### 19.5 Fixtures (minimum)

1. **OH:** three OH with one heavily targeted in reception (high volume, medium quality).
2. **OPP:** three OPP as in the validated visual.
3. **MB:** Middle A `.667` on 3 attempts vs Middle B `.480` on 15 attempts; one middle with low involvement but high efficiency.
4. **Setter (6-2):** two setters with different distribution; one with a configured distribution plan.
5. **Setter (5-1):** single setter, previous-set tick and ghost sparkline.
6. **Libero:** consistent-but-poor libero (stability bar dimmed) vs inconsistent-but-good libero.
7. Bench player with zero events; player with 4 serves; player with 0 serves.
8. A tie within 3 normalised points on one `PERFORMANCE` column.
9. Provider feed without block opportunities (fallback).
10. A player who played two positions in the match.
11. Event correction that flips a best badge and a trend arrow.

### 19.6 Usability target
During a timeout the coach identifies, for the selected position, who leads each *performance* indicator, who is under the staff reference, who is moving, and whether a high-looking value is supported by enough volume — in about **2–3 seconds**, with raw numbers one tap away.

---

## 20. Implementation sequence

1. Add the `kind` field and the three renderers (`PERFORMANCE`, `WORKLOAD`, `PROFILE`).
2. Implement the shared indicator catalogue and per-position configuration objects (§4, §5).
3. Implement the common calculators (attack, reception, defence, serve, block).
4. Implement position-specific calculators: set quality, attack on sets, involvement, solicitation, stability.
5. Implement windows, confidence states, trend classification (§13).
6. Implement reference resolution, normalisation and workload bands (§14).
7. Implement Lecture rapide statements, including the MB combined predicate (§15).
8. Build the Setter `DISTRIBUTION` strip and the single-player mode (§7.3, §9).
9. Add detail panels and position-specific additions (§16).
10. Add the staff swap option (§4.2).
11. Validate against §19.5 fixtures, then real match-event data, before live use.

---

## 21. Product rule

**Compare what is comparable.** Quality indicators are ranked against the staff reference. Usage and distribution indicators are described, not ranked. Every value stays honest about its sample size.
