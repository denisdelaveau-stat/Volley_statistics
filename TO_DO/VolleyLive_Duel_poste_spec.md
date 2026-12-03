# VolleyLive Coach View
## "Duel de poste" — Two-Player Head-to-Head Screen — Detailed Specification

**Version:** 1.0
**Status:** Implementation-ready, based on the validated visual reference
**Reference configuration:** Opposite hitters (OPP / "Pointu"), comparing **#9 MOREAU** (on court) and **#14 ROBERT** (bench)
**UI language:** French (all UI strings are quoted exactly and listed in §15)
**Document language:** English
**Related specifications:**
- *Position Comparison — Functional and UX Specification v1.0* (radar, bullet and trend views)
- *Position Quick Comparison — Opposite reference implementation v1.0*
- *Position Quick Comparison — Position-Specific Indicators v1.1* (indicator catalogue, windows, sample thresholds, reference hierarchy)

The Duel de poste is the **substitution-oriented** companion of the position views: it answers, in a few seconds, *"If I bring the other player in, what do I gain and what do I lose?"* — without ever recommending a decision.

---

## 1. Purpose and principles

### 1.1 Questions the screen must answer at a glance

1. On each dimension, **who is stronger**, and relative to the **staff reference**?
2. Is each player **improving, stable or declining** on each dimension?
3. **Where on the court** does each player score?
4. **How does each player attack under pressure** (after a good reception versus a difficult one), and with what outcome profile?
5. Can I **trust** what I see (sample size)?

### 1.2 Design principles

1. **Comparison first, explanation second, raw numbers on demand.**
2. The validated **layout arrangement is frozen** (§2). Only the contents defined here may change.
3. **Player identity colour** (cyan / lavender) never encodes quality. Quality is encoded by **fill treatment** (solid vs hatched) and by position relative to the staff reference.
4. **Green / blue / red are reserved for trend** (sparklines only). They are never used for performance level or attack outcomes.
5. The screen is **descriptive only**. No text such as "advantage", "best", "recommended", "replace".
6. Low samples are always visibly flagged. No value is ever invented or shown as zero when data is missing.
7. No overall score, no ranking, no automatic substitution advice.

### 1.3 Non-goals

- No synthetic "player score".
- No automatic recommendation or "advantage" statement (the former "Avantage #N" cells are **removed**, see §5.7).
- No mixing of historical (previous matches / season) data into live values by default.
- No more than two players per duel.

---

## 2. Screen anatomy (frozen arrangement)

Reference canvas: **1536 × 1024 px**, landscape (tablet / desktop). All pixel values below refer to this canvas and scale proportionally.

```text
┌──────────────────────────────────────────────────────────────────────────────────┐
│ A  HEADER  VolleyLive | COACH VIEW     LYON 18 – 16 NANTES [SET 3]    DEMO LABEL  │
├──────────────────────────────────────────────────────────────────────────────────┤
│ B  HERO BANNER                                                                   │
│  [ghost 9] #9 MOREAU  Sur le terrain [Pointu]   DUEL DE POSTE (VS)   [ghost 14]  │
│                                                  #14 ROBERT  Banc  [Pointu]      │
├───────────────────────────────────────────────┬──────────────────────────────────┤
│ C  FACE À FACE  (~58 %)                       │ D  OÙ ILS MARQUENT  (~42 %)      │
│                                               │  Efficacité en attaque par zone  │
│     REPÈRE STAFF            REPÈRE STAFF      │  ┌ court #9 (cyan zones) ┐       │
│  ████████┆            ATTAQUE   ┆▨▨▨▨▨       │  └───────────────────────┘       │
│    ▨▨▨▨▨▨┆            BLOC      ┆████████      │  ┌ court #14 (lavender) ─┐       │
│   ███████┆            DÉFENSE   ┆▨▨▨▨         │  └───────────────────────┘       │
│    ▨▨▨▨▨▨┆            SERVICE   ┆███(dashed)   │  Moins efficace ▭▭▭▭ Plus efficace│
│  ── #9 ── 4 sparklines │ ── #14 ── 4 sparklines│                                  │
├───────────────────────────────────────────────┴──────────────────────────────────┤
│ E  ATTAQUE SOUS PRESSION                                                         │
│   APRÈS BONNE RÉCEPTION        │      APRÈS RÉCEPTION DIFFICILE                  │
│   #9  [64% | 29% | 7%] [Eff.]  │      #9  [22% | 45% | 33%] [Eff.]               │
│   #14 [55% | 36% | 9%] [Eff.]  │      #14 [50% | 33% | 17%] [Eff.]              │
├──────────────────────────────────────────────────────────────────────────────────┤
│ F  FOOTER (italic)                                                               │
└──────────────────────────────────────────────────────────────────────────────────┘
```

### 2.1 Region inventory

| ID | Region | Approx. bounds (px) | Content |
|---|---|---|---|
| A | Header | y 0–40 | Wordmark, divider, `COACH VIEW`, score + set pill, demo label |
| B | Hero banner | y 55–205, full width | Two player hero cards, centre `DUEL DE POSTE` + `VS` emblem |
| C | Face à face | x 17–968, y 218–672 | Butterfly chart (4 rows) + 8 trend sparklines |
| D | Où ils marquent | x 982–1519, y 218–672 | Two top-view half-courts + legend |
| E | Attaque sous pression | y 683–965, full width | Two groups × two stacked bars + efficiency chips |
| F | Footer | y ≈ 985 | Descriptive-only statement |

### 2.2 Region rules

- Panel proportions: C ≈ **58 %**, D ≈ **42 %** of the content width, 10–12 px gutter.
- Card padding: **24 px** (reduce to 16 px on narrow viewports).
- Card corner radius: **12 px**; border: 1 px slate.
- Nothing in regions A, B, D, E, F changes position when data changes (no reflow). Tags and chips have reserved space.

### 2.3 Header (A)

- Left: **Volley** (white) + **Live** (cyan `#21e4df`), vertical divider, `COACH VIEW`.
- Centre: `{HOME} {homeScore} – {awayScore} {AWAY}` and a `SET {n}` pill (e.g. `LYON 18 – 16 NANTES`, `SET 3`).
- Right: `DONNÉES DE DÉMONSTRATION` **only** when the data source is flagged `demo`. It MUST NOT appear for real data. When the feed is live, an `EN DIRECT` indicator may precede it (optional, not part of the validated image).

### 2.3.1 Period context

The validated visual contains **no period control**. The Duel inherits the period selected in the parent Coach View context (`Match | Set en cours | Récent`); **default: `Set en cours`**. See open point O1 (§17) for where the selector lives.

---

## 3. Design tokens

### 3.1 Colours

| Token | Value |
|---|---|
| Background | `#0a1220` |
| Card | `#111f31` |
| Card border | `#2a3a52` |
| Primary text | `#ffffff` |
| Secondary text | `#9fb0c8` |
| Player slot 1 (left) — cyan | `#21e4df` |
| Player slot 2 (right) — lavender | `#b497f5` |
| Trend rising | `#3ddc84` |
| Trend stable | `#4aa3ff` |
| Trend falling | `#ff5c5c` |
| Text on bright player colour | `#0a1220` (bold) |
| Staff reference line | white, 85 % opacity, 2 px dashed (6 / 6) |

### 3.2 Three-tone player scales (used in region E)

Each player colour has exactly three tones. For new colours, derive them with the rule below; the listed values are the validated design values.

| Tone | Role in region E | Rule | Cyan (slot 1) | Lavender (slot 2) | Text colour |
|---|---|---|---|---|---|
| Tone 1 | `Point` | base colour | `#21e4df` | `#b497f5` | `#0a1220` bold |
| Tone 2 | `Balle jouée` | ≈ 62 % base + 38 % card | `#1a9ea0` | `#8b72c4` | `#ffffff` bold |
| Tone 3 | `Faute ou contre` | ≈ 25 % base + 75 % card, **hatched** | dark teal (≈ `#15505d`) | dark purple (≈ `#3a2f63`) | `#ffffff` bold |

### 3.3 Hatch pattern (single definition used everywhere)

The hatch is used in two places with **different meanings by region** (see §5.5 and §8.4): *less good level* in the butterfly, *fault or block* in the stacked bars.

```text
Fill:        tone 3 of the player's colour (dark)
Stripes:     the player's base colour at ~55 % opacity
Angle:       45° (diagonal, bottom-left to top-right)
Stripe:      3 px stripe, 3 px gap (scale with canvas)
Outline:     1 px in the player's base colour
```

### 3.4 Typography

- Family: clean geometric sans-serif (Inter / Segoe UI), tabular figures for numbers.
- Panel titles: 36–40 px bold (`Face à face`, `Où ils marquent`); `ATTAQUE SOUS PRESSION`: 28–32 px bold uppercase.
- Row titles in the butterfly gutter: 22–26 px bold uppercase, white.
- Labels: 14–18 px; trend words: 14–16 px; percentages inside bars: 16–22 px bold (smaller for narrow segments, §8.5).
- No gradients (other than the neutral legend ramp of region D), no glow, no 3D, no emoji.

---

## 4. Players and identity

### 4.1 Selection

- A duel compares **exactly two players of the same position**.
- Default pair: the **player currently on court** (left) versus the **first available bench player** of that position in ascending jersey order (right). The coach can change either player by tapping its hero card.
- No automatic suggestion is made about who *should* play.

### 4.2 Colours by slot

- **Left slot = cyan `#21e4df`, right slot = lavender `#b497f5`.** The same colour is used for hero card accent, ghost number, badge outlines, butterfly bar, sparkline ownership marker, court shading and region-E bars.
- Colours are assigned **by slot** and never change when values change.
- Left/right order stays fixed during a session unless the coach explicitly swaps players (then the colours follow the slots, not the players).

### 4.3 Hero cards (B)

Each hero card contains, left to right (mirrored on the right card):

| Element | Rule |
|---|---|
| Accent bar | 6 px vertical bar in the slot colour at the outer edge |
| Ghost number | Jersey number, very low opacity (≈ 20 %), oversized (≈ 112 px at reference), cropped by the card edge, italic heavy weight |
| Jersey badge | `#9` / `#14`, outlined in the slot colour |
| Surname | Uppercase, large bold (≈ 30 px) |
| Status | `Sur le terrain`, `Banc`, or `Indisponible` |
| Position chip | Neutral outlined chip with the position label (`Pointu`) |

Centre: small caption `DUEL DE POSTE` above a circular thin-ring `VS` emblem flanked by short horizontal lines.

---

## 5. "Face à face" — butterfly chart (region C)

### 5.1 Rows

Four rows for the Opposite reference configuration, always in this order:

| Row | UI title | Metric ID | Kind |
|---|---|---|---|
| 1 | `ATTAQUE` | `attackEfficiency` | PERFORMANCE |
| 2 | `BLOC` | `blockImpact` | PERFORMANCE |
| 3 | `DÉFENSE` | `defenceQuality` | PERFORMANCE |
| 4 | `SERVICE` | `serveEffectiveness` | PERFORMANCE |

Other positions use the rows defined in §13.

### 5.2 Geometry

```text
|<----- L ----->|<-- gutter -->|<----- L ----->|
   cyan bars ◄──   ROW TITLES   ──► lavender bars
```

- Central **gutter** (≈ 170 px at reference, x 422–593) holds only the four **white row titles**, centred horizontally and vertically in their row.
- **Half-plot width `L`** is identical on both sides: the distance from the gutter edge to the panel's inner padding (≈ **365 px** at reference).
- Row height ≈ **60–62 px**, thin 1 px horizontal separators between rows.
- Bar thickness ≈ **24 px**, fully rounded ends.
- Cyan bars extend **left** from the left gutter edge; lavender bars extend **right** from the right gutter edge. **Both start at the gutter and grow outward.**

### 5.3 Scale and bar length

Bars use the fixed, reference-anchored normalised scale of the indicator specification:

```text
floor     → normalizedValue 0
reference → normalizedValue 60   (staff reference)
ceiling   → normalizedValue 100
```

```text
barLength(player, row) = (normalizedValue / 100) × L
```

- The scale is **identical on both sides and in every row**.
- Dynamic min/max scaling based on the two displayed players is **prohibited** (it would exaggerate small differences).
- **No numbers** on or beside the bars. Values are available on tap (§11).

### 5.4 Staff reference guides (symmetry rule)

- Two dashed vertical guides run through all four rows, labelled `REPÈRE STAFF` once above each guide, centred on the guide.
- They are **exact mirror images** across the gutter centre line, each at **60 % of `L`** from its gutter edge:

```text
leftGuideX  = leftOrigin  − 0.60 × L
rightGuideX = rightOrigin + 0.60 × L
```

- A bar ending exactly on the guide is at the staff reference; ending short of it is below; beyond it, above.
- The guide is the **team/position reference** unless a player has an **individual target**; in that case that player's guide marker is distinguished in the detail panel (§11.2), and the staff may choose to draw a small tick on that side.

### 5.5 Best / less good treatment (replaces the former "Avantage" cells)

Per row, compare the two players' `normalizedValue`:

| Situation | Treatment |
|---|---|
| One player is higher by **≥ 3 normalised points** | Higher bar: **solid** in the player colour. Lower bar: **hatched** (§3.3) |
| Difference **< 3 points** (tie) | **Both bars solid**; neither hatched |
| Only one player has eligible data | That bar is solid; the other is a **dotted placeholder** at the baseline (no hatch) |
| Both players `INSUFFICIENT` | Two dotted placeholders |

Rules:

- The solid/hatched decision depends **only on the value comparison**, not on the sample flag (see O2 in §17).
- Hatch flips use the 3-point band as **hysteresis**: a bar changes state only when the difference crosses ±3 and the opposite state was previously stable for the current update, to avoid flicker during live play.
- No text is added to say who is best. The hatched bar *is* the signal.
- The hatch in this region means **"lower level on this row"**. It does not mean "fault" (that meaning belongs to region E).

### 5.6 Low-sample marking in the butterfly

A bar with `confidenceState = LOW_SAMPLE`:

- keeps its solid/hatched state from §5.5;
- is drawn with **softened fill (≈ 70 % opacity)** and a **dashed outline in the player's colour**;
- shows a small outlined tag `Échantillon faible` **inside** the bar (never clipped). If the bar is too short for the tag, the tag is placed immediately above the bar's end.

In the validated visual this appears on `SERVICE` for #14 (lavender, best on that row, low sample). A dashed outline signals **reliability**; a hatch signals **level**. They are independent and can combine.

### 5.7 Removed element

The central neutral chips `Avantage #9 / #14` (including their colour-filled variant) are **removed**. The gutter contains only the four white row titles. No text or arrow is added beside the bar ends either (§6.1).

### 5.8 WORKLOAD rows

If a position uses a `WORKLOAD` indicator in the butterfly (e.g. Middle `IMPLICATION`, Libero `SOLLICITATION`, see §13):

- both bars are drawn **solid** (never hatched), no best/less-good logic;
- a neutral grey **expected-range band** replaces the staff reference guide on that row;
- a small neutral outlined tag `VOLUME` is placed under the row title.

### 5.9 Interaction

Tap a bar → detail panel (§11.2). Tap a row title → metric comparison sheet (§11.4).

---

## 6. Trend sparklines (region C, bottom)

### 6.1 No trend text beside the bars

Trend information is **only** shown by the eight sparklines below the butterfly. The previous arrows and words at the far left/right of each butterfly row are **removed** and must not reappear.

### 6.2 Layout

- A row of **eight** sparklines: four for the left player, then a thin vertical divider, then four for the right player.
- Each group is introduced by an ownership marker: a **thin rounded horizontal bar in the slot colour** with the small outlined jersey badge (`#9` / `#14`) centred on it.
- Under each sparkline: the **metric label** (`ATTAQUE`, `BLOC`, `DÉFENSE`, `SERVICE`, white, small bold uppercase) and below it **arrow + word** in the trend colour.
- Sparkline cell: about the width of one metric slot (≈ 90 px) × **≈ 40 px** tall, no axes, no numbers, a filled dot at the current endpoint, a subtle fill under the curve in the same hue (≈ 15 % opacity), 2 px stroke.

### 6.3 Colour = trend (not identity)

| Trend | Arrow | Word | Colour |
|---|---|---|---|
| Rising | `↗` | `En hausse` | `#3ddc84` (green) |
| Stable | `→` | `Stable` | `#4aa3ff` (blue) |
| Falling | `↘` | `En baisse` | `#ff5c5c` (red) |
| Not computable | `–` | `Insuffisant` | neutral grey `#9fb0c8` |

Stroke, endpoint dot, fill, arrow and word all use the trend colour. Ownership is shown by the marker above the group, not by the curve colour. **The arrow and word are mandatory** (colour is never the only signal).

### 6.4 Series definition

- **Rolling value of the metric over the last 10 eligible actions of that player** (attack attempts, block opportunities, coded defensive actions, serves).
- A point is appended after each eligible action of that player.
- Up to the last **30** rolling points are drawn. Points built from fewer than 10 actions are drawn as a **dashed** segment.
- No interpolation across periods without eligible actions; absence of action is not zero.
- The vertical scale of a sparkline uses the same normalised mapping as the butterfly (§5.3) so the shape is comparable across cells.

### 6.5 Trend classification

```text
Δ = normalized(now) − normalized(5 eligible actions earlier)
Δ ≥ +5  → Rising
Δ ≤ −5  → Falling
otherwise → Stable
```

- Minimum history: **15 eligible actions** (10 for the first window + 5 look-back). Below that: `–` / `Insuffisant`, neutral grey, no coloured line.
- Threshold (5), look-back (5) and window (10) are configurable.
- The arrow, word, colour and drawn curve are computed from the **same series** and can never disagree.
- **Period behaviour:** `Set en cours` uses actions of the current set only; `Match` uses all eligible actions; `Récent` uses the last 30 rolling points regardless of set boundaries.

### 6.6 Interaction

Tap a sparkline → expanded overlay showing **both players superimposed for that metric** (player colours for identity, staff reference band, dashed incomplete segments, endpoint labels). In the overlay only, lines use **player colours** because both players share one plot.

---

## 7. "Où ils marquent" — attack efficiency by zone (region D)

### 7.1 Purpose

Show where each player's attacks are effective, and the dominant attack direction.

### 7.2 Layout

- Title `Où ils marquent`, subtitle `Efficacité en attaque par zone`.
- Two stacked **flat top-view half-courts** (net at the top, attack line, **no perspective distortion**), each with a left label block: jersey badge in slot colour + surname (`#9 MOREAU`, `#14 ROBERT`).
- Six zones per court: front row **4 – 3 – 2**, back row **5 – 6 – 1**. **No numbers inside zones.**
- Legend below: `Moins efficace` — neutral grey ramp — `Plus efficace`. The ramp is **neutral grey** (no player colour, no stray characters before the label).

### 7.3 Zone shading

```text
zoneIntensity = clamp( (zoneEfficiency − floor) / (ceiling − floor), 0, 1 )
fillOpacity   = 0.12 + 0.80 × zoneIntensity       (player's own base colour)
```

- `floor` and `ceiling` are those of the `attackEfficiency` indicator and are **shared by both courts**, so a darker zone means the same efficiency for both players.
- Zone efficiency = `(kills − errors − blocked) / attempts` from that player's attacks **from that zone** in the selected period.
- A zone with fewer than **3 attempts** is drawn at minimum intensity with a **dotted outline** (no inference) and reads `Échantillon faible` on tap.
- Zone borders: 1.5 px in the card colour for separation; outer court lines in light slate.

### 7.4 Dominant direction arrow

- A short arrow in a light tint of the player's colour, drawn from the **origin zone** to the **target direction** of the player's **highest-efficiency attack combination** (minimum 3 attempts).
- Only drawn when attack target data exists; otherwise omitted.
- One arrow per court. It is descriptive (where the player is most efficient), not a tactical instruction.

### 7.5 Data dependency

This panel requires **attack origin zone** (and, for the arrow, target zone/direction) on each attack event. If the active source (manual capture mode, DVW import, provider feed) does not carry these fields, the panel displays `Zones non disponibles avec la source de données actuelle` and nothing is estimated.

### 7.6 Interaction

Tap a zone → popover: attempts, kills, errors, blocked, efficiency, sample state for that player and zone.

---

## 8. "Attaque sous pression" — consolidated outcome bars (region E)

### 8.1 Definition

Compares how each player's attacks end after a **good** versus a **difficult** reception.

- **Scope (default): side-out attacks** — the first attack after the team's own reception. Transition attacks are excluded.
- **Reception quality mapping** (staff-configurable):
  - `APRÈS BONNE RÉCEPTION` = receptions coded `✓` (perfect / positive);
  - `APRÈS RÉCEPTION DIFFICILE` = receptions coded `O` or poor-but-playable (out-of-system); reception errors (`✕`) produce no attack and are excluded.
- If the data source cannot link each attack to the preceding reception, the card displays `Qualité de réception non disponible avec la source de données actuelle`. Nothing is estimated.

### 8.2 Outcome categories

| UI label | Meaning | Tone |
|---|---|---|
| `Point` | Kill | Tone 1 |
| `Balle jouée` | Attack that keeps the ball in play (continuation) | Tone 2 |
| `Faute ou contre` | Attack error **or** blocked attack | Tone 3, hatched |

### 8.3 Card header

- Left: `ATTAQUE SOUS PRESSION`, a thin vertical divider, then the caption `Répartition des issues d’attaque selon la qualité de réception`.
- Right: a **neutral grey legend** with three swatches — `Point` (bright, solid), `Balle jouée` (medium), `Faute ou contre` (dark, hatched). The legend is neutral because tones belong to each player's colour family.

### 8.4 Stacked bars

- Two groups side by side separated by a thin vertical divider: `APRÈS BONNE RÉCEPTION` (left) and `APRÈS RÉCEPTION DIFFICILE` (right).
- In each group: **two 100 % stacked horizontal bars**, same total width, shared left baseline, one per player (left player on top, right player below).
- Each bar has exactly **three adjacent segments** in the order **Point → Balle jouée → Faute ou contre**, using the player's three tones (§3.2). Segment widths are **exactly proportional** to the percentages.
- Thin 1–2 px separators in the card colour between segments, rounded outer ends.
- The third segment uses the hatch of §3.3. In this region the hatch means **"fault or block"**.
- Left of each bar: outlined jersey badge in the slot colour, with the sample size below in muted italic text: `n = 14`.
- Right of each bar: an **Efficacité chip** (§8.6).

### 8.5 Percentage labels

- White (tones 2–3) or dark navy (tone 1) **bold** percentage centred in each segment, integer values, `%` suffix.
- Rounded with the **largest-remainder method** so each bar sums to **exactly 100 %**.
- Narrow segments (≈ 7–9 %) use a **smaller font** rather than widening the segment. If a segment is below ≈ 5 % of the bar width, its label is hidden and shown on tap.

### 8.6 Efficiency chips

```text
Efficacité = Point % − (Faute ou contre) %          // = (kills − errors − blocked) / attempts
```

- Format: sign always shown, two decimals, no leading zero, true minus sign U+2212: `+.57`, `+.46`, `−.11`, `+.33`.
- Chip: rounded rectangle, small `Efficacité` label above the value, value bold.
- **The better chip of each group is filled solid with its player's colour**, with bold dark navy text for both label and value. The other chip stays neutral (card background, thin light outline, white text).
- Tie (equal at two decimals): both chips filled.
- A player with `INSUFFICIENT` data shows `–` in a neutral chip and cannot be the better chip. A `LOW_SAMPLE` player **can** be the better chip (as in the validated visual, #14 `+.33`, n = 6).

### 8.7 Low sample in region E

For `LOW_SAMPLE` bars:

- softened segment colours (≈ 70 % opacity);
- a **dashed white outer outline** around the whole bar;
- a small outlined tag `Échantillon faible` centred under the bar. It must never overlap another element.

### 8.8 No comparison semantics

Region E carries **no** staff reference line, **no** best badge and **no** verdict chip. The only emphasis is the coloured efficiency chip.

---

## 9. Metrics, windows and sample thresholds

All thresholds below are **configurable defaults**. The numeric NAIA performance thresholds (floor / reference / ceiling) come from the existing **Position Threshold Specification** (Attack, Block, Defence, Reception) and are **not redefined** here.

### 9.1 Butterfly / sparkline metrics (Opposite)

| Metric ID | Formula (default) | Window unit |
|---|---|---|
| `attackEfficiency` | `(Kills − Errors − Blocked) / Attempts` | Attack attempt |
| `blockImpact` | `(BlockPoints + 0.5 × ControlledTouches − 1.0 × BlockErrors) / BlockOpportunities` | Block opportunity |
| `defenceQuality` | `(✓ + 0.5 × O) / (✓ + O + ✕)` | Coded defensive action |
| `serveEffectiveness` | `(Aces − ServiceErrors) / ServesAttempted` | Serve |

- **Block opportunity** = an opponent attack while the player is front row and eligible to block. If opportunities cannot be derived, fall back to `block points per set`, cap confidence at `LOW_SAMPLE` and note `Opportunités indisponibles — points et touches uniquement` in the detail panel.
- Reference resolution: individual target → team target for the position → competition default (NAIA) → system fallback.

### 9.2 Confidence thresholds

| Context | INSUFFICIENT | LOW_SAMPLE | NORMAL |
|---|---:|---:|---:|
| Attack (rolling / period) | 0–2 attempts | 3–9 | 10+ |
| Block | 0–2 opportunities | 3–7 | 8+ |
| Defence | 0–2 coded actions | 3–7 | 8+ |
| Serve | 0–2 serves | 3–9 | 10+ |
| **Attack split by reception quality (region E)** | 0–2 attacks | 3–7 | 8+ |
| **Attack by zone (region D)** | 0–2 attempts | — | 3+ drawn normally |

The region-E thresholds are lower than the global attack threshold because splitting by reception quality divides the sample; with these defaults the validated example (n = 14, 11, 9 normal; n = 6 low) is reproduced. Staff can override.

### 9.3 Confidence visuals (summary)

| State | Butterfly bar | Sparkline | Region E bar |
|---|---|---|---|
| NORMAL | solid / hatched per §5.5 | solid | solid tones |
| LOW_SAMPLE | softened + dashed outline + `Échantillon faible` | dashed early segment | softened + dashed outer outline + tag |
| INSUFFICIENT | dotted placeholder | no line, `–` / `Insuffisant` | dotted placeholder, chip `–` |

---

## 10. Period, updates and live behaviour

- A validated capture or provider event recomputes only the affected player and metric: butterfly bar length and hatch state, sparkline endpoint and trend, zone shading, region-E segments and chips.
- Transition on length changes ≤ **250 ms**; cross-fade on hatch/solid change ≤ **150 ms**; no full-screen animation.
- Left/right order, colours, row order and panel positions never change during live updates.
- Event correction or deletion recomputes affected windows, percentages, trends, hatch states and chips.
- Stale feed: non-blocking indicator in the header with last update time.
- Tags, chips and legends have **reserved space** so no layout shift occurs when they appear or disappear.

---

## 11. Interactions and detail panels

### 11.1 Interaction table

| Gesture | Result |
|---|---|
| Tap a hero card | Open the player picker for that slot |
| Tap a butterfly bar | Detail panel for that player and metric |
| Tap a row title | Metric comparison sheet (both players) |
| Tap a sparkline | Expanded overlay (both players superimposed) |
| Tap a court zone | Zone popover |
| Tap a stacked-bar segment | Popover with raw counts for that outcome |
| Tap an efficiency chip | Popover with the formula and counts |
| Tap `Échantillon faible` | Explanation of the sample rule and current `n` |

Every function works by tap; hover is only an enhancement. Closing any panel restores the exact previous state (players, period, highlights).

### 11.2 Detail panel (butterfly bar)

```text
MOREAU · ATTAQUE · Set en cours
Efficacité            .342
Kills                 12
Tentatives            29
Fautes                2
Attaques bloquées     1
Repère staff          .300   (Équipe)
Écart au repère       +.042
Échantillon           29 attaques   NORMAL
Tendance              En hausse
Niveau relatif        88 / 100
```

- Source of the reference is shown: `Individuel`, `Équipe`, `Défaut compétition`, `Défaut système`.
- This is the **only** place where raw values appear by default.

### 11.3 Position-specific detail fields (OPP)

| Metric | Additional fields |
|---|---|
| Attack | Kill %, failure %, front-row / back-row / transition split, by rotation and zone when available |
| Block | Points, controlled touches, errors, opportunities, opportunities per set |
| Defence | `✓ / O / ✕` distribution, number of actions, errors |
| Serve | Aces, errors, serves in, opponent reception impact when available |

### 11.4 Metric comparison sheet

A small table for the tapped row: both players, raw value, sample size, reference delta, confidence, trend. It is the only tabular element and appears on demand.

---

## 12. Data contract

```json
{
  "matchId": "match-123",
  "position": "OPPOSITE",
  "period": "CURRENT_SET",
  "setNumber": 3,
  "generatedAt": "2026-12-02T20:15:00Z",
  "demo": true,
  "players": [
    {
      "playerId": "p9", "jerseyNumber": 9, "displayName": "MOREAU",
      "status": "ON_COURT", "slot": "LEFT", "color": "#21e4df",
      "butterfly": {
        "attackEfficiency": {
          "rawValue": 0.342, "normalizedValue": 88, "sampleSize": 29,
          "confidenceState": "NORMAL",
          "reference": { "target": 0.300, "source": "TEAM_POSITION" },
          "trend": { "state": "RISING", "delta": 8, "computable": true },
          "series": [{ "n": 1, "normalizedValue": 54, "windowSize": 1, "complete": false }]
        }
      },
      "zones": [
        { "zone": 4, "attempts": 14, "kills": 8, "errors": 1, "blocked": 1,
          "efficiency": 0.43, "confidenceState": "NORMAL" }
      ],
      "dominantDirection": { "fromZone": 4, "toZone": 5, "attempts": 6 },
      "underPressure": {
        "good":      { "n": 14, "point": 0.64, "continued": 0.29, "fault": 0.07,
                        "efficiency": 0.57, "confidenceState": "NORMAL" },
        "difficult": { "n": 9,  "point": 0.22, "continued": 0.45, "fault": 0.33,
                        "efficiency": -0.11, "confidenceState": "NORMAL" }
      }
    }
  ],
  "rowTreatment": {
    "attackEfficiency":   { "solid": "p9",  "hatched": "p14", "tie": false },
    "blockImpact":        { "solid": "p14", "hatched": "p9",  "tie": false },
    "defenceQuality":     { "solid": "p9",  "hatched": "p14", "tie": false },
    "serveEffectiveness": { "solid": "p14", "hatched": "p9",  "tie": false }
  },
  "efficiencyChipBest": { "good": ["p9"], "difficult": ["p14"] }
}
```

Required per metric: `rawValue`, `normalizedValue`, `sampleSize`, `confidenceState`, `reference {target, source}`, `trend {state, delta, computable}`, `series[]`, `period`, `calculationVersion`, `lastUpdatedAt`.

Enumerations:

```text
status:           ON_COURT | BENCH | UNAVAILABLE
confidenceState:  INSUFFICIENT | LOW_SAMPLE | NORMAL
trend.state:      RISING | STABLE | FALLING | NOT_COMPUTABLE
period:           MATCH | CURRENT_SET | RECENT
slot:             LEFT | RIGHT
```

**Source independence:** manual capture, DVW import and live provider adapters feed the same view through the canonical VolleyLive event model. When a source lacks an event field (attack zone, target, preceding reception quality, block opportunities), the dependent element shows its explicit "not available" state; **no value is estimated**.

---

## 13. Adaptation to other positions

The **arrangement (regions A–F) is invariant**. Only the four butterfly rows, the content of regions D and E, and the row kinds change. The Opposite configuration above is the **validated reference**; the other rows below are **proposed defaults** consistent with the position indicator specification and are **not yet visually validated**.

| Position | Butterfly rows (4) | Region D (right panel) | Region E (bottom card) |
|---|---|---|---|
| **Opposite** (validated) | Attaque · Bloc · Défense · Service | `Où ils marquent` — attack efficiency by zone | `Attaque sous pression` |
| **Outside Hitter** | Attaque · Réception · Défense · Service | `Où ils marquent` — attack efficiency by zone | `Attaque sous pression` (same definition) |
| **Middle Blocker** | Attaque · Implication *(workload)* · Bloc · Service | `Où ils marquent` — first-tempo / transition zones | `Attaque selon la qualité de passe` — attack outcomes by set quality |
| **Setter** | Passe · Attaque sur passes · Défense · Service | `Où ils distribuent` — neutral distribution by target role (descriptive, never evaluative) | `Passe sous pression` — `✓ / O / ✕` set quality after good vs difficult reception |
| **Libero** | Réception · Défense · Régularité · Sollicitation *(workload)* | `Où ils reçoivent` — reception outcome by serve zone | `Réception selon le service` — outcomes by serve type, when captured |

Rules carried over:

- `WORKLOAD` rows follow §5.8 (solid bars, expected-range band, `VOLUME` tag, no hatch).
- Setter distribution is **descriptive**: neutral segments, balanced distribution is never presented as better.
- Libero: no attack or block by default.
- A single-player position (5-1 setter, one libero) cannot use the duel; it uses the single-player mode of the position view.

---

## 14. Accessibility and responsive behaviour

### 14.1 Accessibility

- Colour is never the only signal: **solid vs hatched** (level), **dashed outline** (sample), **arrow + word** (trend), badges (identity).
- Contrast: all text ≥ 4.5 : 1, or ≥ 3 : 1 for bold text ≥ 14 px (percentages inside tone-2 and tone-3 segments rely on this large-text rule; verify with the final tokens).
- Touch targets ≥ **44 × 44 CSS px** (extend hit areas beyond thin visuals such as bars and sparklines).
- Screen-reader labels, for example:
  - bar: `Pointu, attaque, MOREAU #9, niveau supérieur à ROBERT #14, au-dessus du repère staff, échantillon normal`;
  - stacked bar: `#9 : 64 % points, 29 % balle jouée, 7 % fautes ou contres, n = 14, après bonne réception`.
- Colour-blind check: cyan and lavender must stay distinguishable in deuteranopia and protanopia simulations; green / blue / red trend colours are always paired with arrows and words.
- `prefers-reduced-motion` disables transitions.
- Keyboard order: hero cards → butterfly rows → sparklines → zones → region-E bars → chips.

### 14.2 Responsive

| Viewport | Behaviour |
|---|---|
| Tablet landscape (reference) | As in §2 |
| Tablet portrait | Region C full width, region D below it (two courts side by side), region E below; sparkline row stays 8 cells with reduced height (32 px) |
| Narrow (< 900 px) | Hero cards stack; the butterfly keeps its mirrored geometry but the gutter shrinks (≈ 96 px) and row titles reduce; sparkline groups become two rows of four; region E groups stack vertically |

Text never overlaps; narrow percentage labels shrink or move to tap (§8.5).

---

## 15. UI strings (French, exact)

| Key | String |
|---|---|
| Header | `VolleyLive`, `COACH VIEW`, `SET 3`, `DONNÉES DE DÉMONSTRATION`, `EN DIRECT` |
| Hero | `DUEL DE POSTE`, `VS`, `Sur le terrain`, `Banc`, `Indisponible`, `Pointu` |
| Panel titles | `Face à face`, `Où ils marquent`, `ATTAQUE SOUS PRESSION` |
| Row titles | `ATTAQUE`, `BLOC`, `DÉFENSE`, `SERVICE` |
| Guide label | `REPÈRE STAFF` |
| Trend words | `En hausse`, `Stable`, `En baisse`, `Insuffisant` |
| Zone panel | `Efficacité en attaque par zone`, `Moins efficace`, `Plus efficace` |
| Region E caption | `Répartition des issues d’attaque selon la qualité de réception` |
| Region E groups | `APRÈS BONNE RÉCEPTION`, `APRÈS RÉCEPTION DIFFICILE` |
| Legend | `Point`, `Balle jouée`, `Faute ou contre` |
| Chip | `Efficacité` |
| Sample | `n = {n}`, `Échantillon faible`, `Données insuffisantes` |
| Unavailable | `Zones non disponibles avec la source de données actuelle`, `Qualité de réception non disponible avec la source de données actuelle` |
| Workload tag | `VOLUME` |
| Footer | `Comparaison descriptive · Aucune recommandation automatique · Valeurs et volume d’actions au toucher` |

---

## 16. Known defects in the reference mockups (do NOT reproduce)

The validated image-generator mockups contain rendering defects that the implementation must **not** copy:

1. **Asymmetric staff guides.** In the mockups the left `REPÈRE STAFF` guide sits closer to the gutter than the right one. The implementation must follow §5.4 (exact mirror, 60 % of `L` from each gutter edge), otherwise cyan bars are misread against the reference.
2. **Stray dash before `Plus efficace`** in the court legend. The legend text is exactly `Plus efficace` (§7.2).
3. **Trend text beside the butterfly bars** that reappeared in some mockup iterations. It is **removed** (§6.1).
4. **Perspective-distorted courts.** Courts are flat top-view (§7.2).
5. **Over-wide gutter chips** touching the lavender bars (moot: the chips are removed, §5.7).

Where a mockup and this specification disagree on geometry, **this specification wins**; the *arrangement* of the regions always follows the validated reference.

---

## 17. Open decisions to validate with the staff

| # | Topic | Current baseline | Question |
|---|---|---|---|
| O1 | Period selector location | Inherited from the parent Coach View context; none in the validated image | Add a compact selector (e.g. in the hero banner) or keep it in navigation? |
| O2 | Hatch when the "better" player has a low sample | Hatch follows value only (validated visual: #14 service, n low, solid; #9 hatched) | Should the hatch be suppressed on a normal-sample player when the leader is `LOW_SAMPLE`? |
| O3 | Hatch semantics | Hatch = "lower level" in region C, "fault or block" in region E | Add a discreet caption in region C (`Hachuré : niveau inférieur`) or rely on context? |
| O4 | Region-E sample thresholds | `LOW_SAMPLE` 3–7 attacks | Confirm values with real match volumes |
| O5 | Hysteresis band | 3 normalised points | Tune after live testing to avoid flicker versus lag |
| O6 | Reception mapping | `✓` = good, `O` = difficult | Should poor receptions with an attack follow another rule? |
| O7 | Colours when the same player appears in other views | Colours by duel slot (left cyan, right lavender) | Inherit the colours from the position comparison view when available? |

---

## 18. Acceptance criteria

### 18.1 Layout and fidelity
- Regions A–F, their order and proportions match §2; nothing moves when data updates.
- The butterfly gutter holds only the four white row titles; **no "Avantage" cells**; **no text beside the bar ends**.
- Both staff guides are exact mirrors (§5.4) and align across all four rows.
- All bars start at the gutter and grow outward on the same scale.

### 18.2 Butterfly logic
- Per row the higher bar is solid and the lower hatched; differences < 3 points leave both solid.
- A low-sample bar shows a dashed outline and `Échantillon faible` without clipping.
- With the demo data: Attaque → #9 solid, #14 hatched; Bloc → #14 solid, #9 hatched; Défense → #9 solid, #14 hatched; Service → #14 solid (dashed, low sample), #9 hatched.

### 18.3 Trend
- Eight sparklines, four per player, with ownership markers `#9` (cyan) and `#14` (lavender).
- Colour follows the trend (green / blue / red) and always agrees with arrow, word and curve shape.
- Fewer than 15 eligible actions → `–` / `Insuffisant`, grey, no coloured line.

### 18.4 Court panel
- Zone shading uses a scale shared by both courts; zones under 3 attempts are dotted and minimal.
- Missing zone data → explicit unavailable message, no estimation.

### 18.5 Attaque sous pression
- Each bar has three segments in the order Point → Balle jouée → Faute ou contre, in the player's three tones; widths match the percentages; each bar sums to 100 %.
- Legend is neutral grey; no green, blue or red appears in this card.
- Efficiency equals `Point % − Faute ou contre %` and matches the formatted chip (`+.57`, `+.46`, `−.11`, `+.33` for the demo data).
- The better chip of each group is filled with its player colour with dark navy text; a tie fills both; `INSUFFICIENT` shows `–`.
- Low-sample bars show the dashed outer outline and the tag below, not overlapping anything.

### 18.6 Live and quality
- A validated event updates only the affected elements within 250 ms; order and colours never change.
- Corrections and deletions recompute all derived states.
- No red / green / blue is used outside trend sparklines (and the neutral UI palette).
- No sentence or label contains a recommendation or the word "avantage".
- Accessibility checks of §14.1 pass.

### 18.7 Fixtures (minimum)

1. **Validated demo pair** — butterfly normalised values `Attaque 88/62`, `Bloc 60/90`, `Défense 55/40`, `Service 58/82` (left/right); samples `[29,24]`, `[18,15]`, `[21,14]`, `[16,5]`; trends #9 `En hausse / Stable / En baisse / Stable`, #14 `Stable / En hausse / Stable / Stable`; region E `64/29/7`, `55/36/9`, `22/45/33`, `50/33/17` with `n = 14, 11, 9, 6`.
2. Tie within 3 points on one row (both solid).
3. One player with zero actions on a row (dotted placeholder, chip `–`).
4. Both players `INSUFFICIENT` on a row.
5. Source without attack zone data; source without reception linkage.
6. Individual target defined for one player.
7. Block opportunities unavailable (fallback mode).
8. Event correction that flips a hatch state and a trend arrow.
9. Equal efficiency chips (both filled).

### 18.8 Usability target
During a timeout, the coach identifies in about **2–3 seconds** who leads each dimension, who is above or below the staff reference, who is rising or declining, where each scores, and how each attacks under pressure — with raw numbers one tap away.

---

## 19. Implementation sequence

1. Build the page shell (regions A–F), tokens, slot colours and hero cards.
2. Implement the four indicator calculators, confidence states and reference resolution.
3. Implement the butterfly renderer: geometry (`L`, mirrored guides), normalised bar lengths, solid/hatched logic with hysteresis, low-sample treatment.
4. Implement rolling-window series, trend classification and the eight sparklines with ownership markers.
5. Implement the zone model, shared intensity scale and dominant-direction arrow.
6. Implement the reception-quality linkage, outcome percentages (largest-remainder rounding), three-tone stacked bars and efficiency chips.
7. Add detail panel, metric sheet, expanded trend overlay and popovers.
8. Add live updates, correction handling and stale-feed indicator.
9. Add accessibility labels and responsive layouts.
10. Validate against the §18.7 fixtures, then against real match-event data before live use.
11. Extend to the other positions through configuration (§13), validating each visually with the staff.

---

## 20. Product rule

**The coach compares two players without reading a number.**
Solid and hatched bars show *who is stronger on each dimension*, the mirrored staff reference shows *how each stands against the level expected*, the coloured sparklines show *who is moving*, the zones show *where they score*, and the stacked bars show *how they attack under pressure*. Every value stays honest about its sample size, and the screen never decides for the coach.
