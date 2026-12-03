# VolleyLive Coach View
## Roster Screen and Player Cards with Momentum — Detailed Specification

**Version:** 1.0
**Status:** Implementation-ready baseline, derived from the validated interactive prototype
**Target device family:** iPad (portrait and landscape), on the square-module grid
**Document language:** English — UI strings quoted in French are exact
**Related specifications:**
- *Square-Module Grid and Reusable Cards v1.0* (grid, modules, reserved zones)
- *Duel de poste — Two-Player Head-to-Head Screen v1.0* (destination of the duel launch)
- *Position Quick Comparison — Position-Specific Indicators v1.1* (indicators, rolling windows, trend classification, sample thresholds)

> **One-line summary.** The Roster screen shows every player as a minimal square card with a **momentum band** (rising / stable / falling). Tapping a card opens the **player page**. Tapping its **selection circle** picks it as an input of the **Duel de poste**; two players of the same position launch the duel.

---

## 1. Purpose and principles

### 1.1 Purpose

Give the coach, at any moment of a match or during preparation:

1. a **complete overview of the squad** on one screen, readable in about 2–3 seconds;
2. a **minimum amount of information per player** — who is on court, and **who is moving up or down**;
3. a **one-tap entry** to each player's dedicated page;
4. a **two-tap path** to the Duel de poste: select two players, launch.

### 1.2 Design principles

1. **Minimal card.** Number, name, status, momentum. Nothing else.
2. **Two gestures, two distinct hit zones:** the card body opens the player page; the selection circle selects for the duel.
3. **Momentum describes direction, not level.** It never says a player is good or bad, only whether the player is rising, stable or falling. No overall score is introduced (consistent with all earlier specifications).
4. **Colour is never the only signal.** Every colour is paired with an arrow and a word.
5. **Descriptive only.** The screen never recommends a player, a duel or a substitution.
6. **Stable layout.** Cards never reorder or jump when data changes.
7. **Honest about data.** Insufficient data is shown as insufficient, never as stable or zero.

### 1.3 Non-goals (v1)

- No overall player rating, ranking or sorting by performance.
- No automatic duel suggestion or "recommended replacement".
- No editing of the roster itself (names, numbers, positions) on this screen.
- No more than two players per duel.
- No free layout editing of this screen (it uses a fixed template, see §4).

---

## 2. User journeys

### 2.1 Open a player page

```text
Roster ──tap card──▶ Player page ──"← Retour à l’effectif"──▶ Roster (tab and selection preserved)
```

### 2.2 Launch a duel from the roster

```text
Roster ──tap circle (player A)──▶ same-position filter active
       ──tap circle (player B)──▶ action bar ready
       ──tap "Lancer le Duel de poste"──▶ Duel de poste (A and B)
```

### 2.3 Compare from a player page

```text
Player page ──"Comparer avec un autre joueur"──▶ Roster with this player pre-selected
             and the tab set to his position ──tap circle (player B)──▶ launch
```

### 2.4 Back navigation

Returning from the player page or from the duel always restores the **same tab, the same selection and the same scroll position** of the roster.

---

## 3. Data model

### 3.1 Roster entry

```json
{
  "playerId": "p9",
  "jerseyNumber": 9,
  "displayName": "MOREAU",
  "position": "OPPOSITE",
  "status": "ON_COURT",
  "momentum": {
    "state": "STABLE",
    "period": "CURRENT_SET",
    "rising": 1,
    "stable": 2,
    "falling": 1,
    "computable": 4,
    "mixedSignals": true,
    "lastUpdatedAt": "2026-12-02T20:15:00Z"
  },
  "indicators": [
    { "metricId": "attackEfficiency",   "kind": "PERFORMANCE", "trend": { "state": "RISING",  "delta": 8  }, "confidenceState": "NORMAL" },
    { "metricId": "blockImpact",        "kind": "PERFORMANCE", "trend": { "state": "STABLE",  "delta": 1  }, "confidenceState": "NORMAL" },
    { "metricId": "defenceQuality",     "kind": "PERFORMANCE", "trend": { "state": "FALLING", "delta": -7 }, "confidenceState": "NORMAL" },
    { "metricId": "serveEffectiveness", "kind": "PERFORMANCE", "trend": { "state": "STABLE",  "delta": 0  }, "confidenceState": "LOW_SAMPLE" }
  ]
}
```

### 3.2 Enumerations

```text
position:               SETTER | OUTSIDE_HITTER | OPPOSITE | MIDDLE_BLOCKER | LIBERO
status:                 ON_COURT | BENCH | UNAVAILABLE
momentum.state:         RISING | STABLE | FALLING | INSUFFICIENT | UNAVAILABLE
trend.state:            RISING | STABLE | FALLING | NOT_COMPUTABLE      (from the indicator specification)
period:                 MATCH | CURRENT_SET | RECENT
```

### 3.3 Selection state (screen state, not persisted across sessions)

```json
{
  "filter": "ALL",
  "selectedPlayerIds": ["p14", "p9"],
  "positionLock": "OPPOSITE"
}
```

### 3.4 Launch payload (roster → Duel de poste)

```json
{
  "screen": "DUEL",
  "position": "OPPOSITE",
  "left":  { "playerId": "p9",  "slot": "LEFT"  },
  "right": { "playerId": "p14", "slot": "RIGHT" },
  "period": "CURRENT_SET"
}
```

### 3.5 Source independence

Manual capture, DVW import and live provider adapters feed the same canonical VolleyLive event model. Momentum is computed from indicator trends only. When a source cannot supply an event type, the dependent indicator is `NOT_COMPUTABLE`; nothing is estimated.

---

## 4. Screen layout on the grid

### 4.1 Principle

The Roster screen is a **fixed template** on the square-module grid. It introduces one new layout element, the **system strip**: a full-width band exactly **one cell high** (≥ 44 pt), used for controls. Cards remain 1 × 1 module.

### 4.2 Template

```text
Landscape (18 × 12 cells = 9 × 6 modules)         Portrait (12 × 16 cells = 6 × 8 modules)

┌────────────── header (outside the grid) ───┐    ┌──── header (outside the grid) ──────┐
│ [Tous][Récept.][Pointus][Centraux]...       │    │ [Tous][Récept.]...                  │   ← tab strip, 1 cell high
├─────────────────────────────────────────────┤    ├─────────────────────────────────────┤
│  9 columns × 5 module rows of player cards  │    │  6 columns × 7 module rows           │   ← card area
│  (45 cards)                                 │    │  (42 cards)                          │
├─────────────────────────────────────────────┤    ├─────────────────────────────────────┤
│ action bar (message · Effacer · Lancer)     │    │ action bar                           │   ← action strip, 1 cell high
├────────────── footer (outside the grid) ───┤    ├────────── footer (outside the grid) ┤
```

| Element | Landscape (cells) | Portrait (cells) |
|---|---|---|
| Tab strip | row 1, 18 wide | row 1, 12 wide |
| Card area | rows 2–11 (= 5 module rows), 9 module columns | rows 2–15 (= 7 module rows), 6 module columns |
| Action strip | row 12, 18 wide | row 16, 12 wide |
| Card capacity | **45** | **42** |

The vertical arithmetic is exact: 10 cell rows with gaps equal 5 modules with gaps (`10c + 9G`).

### 4.3 Card and strip sizes

Cell `c` and module `m = 2c + G` (G = 8 pt) as defined in the grid specification:

| Device | Landscape: strip height `c` / card side `m` | Portrait: strip height `c` / card side `m` |
|---|---|---|
| iPad mini | 45.3 / **98.7 pt** | 52.0 / 112.0 pt |
| iPad / Air 11″ | 51.7 / 111.3 pt | 58.3 / 124.7 pt |
| iPad Pro 11″ | 52.8 / 113.7 pt | 59.5 / 127.0 pt |
| iPad Air 13″ | 66.6 / 141.1 pt | 70.9 / 149.8 pt |
| iPad Pro 13″ | 67.1 / 142.2 pt | 71.5 / 151.0 pt |

The **iPad mini in landscape is the binding case**: cards are 98.7 pt square and the strips 45.3 pt high. Everything in this document must be valid there first.

### 4.4 Card order and flow

- Cards flow **left to right, top to bottom** from module (1, 1).
- Order in **`Tous`**: grouped by position in the fixed order `Réceptionneurs, Pointus, Centraux, Passeurs, Libéros`, then **ascending jersey number** inside each group.
- Order in a **position tab**: ascending jersey number.
- **The order never depends on momentum, status or selection.** Cards do not move when data changes (§11).
- A position tab typically shows 2–6 cards; the unused area stays empty (see §14 for a larger variant considered for v2).

### 4.5 Overflow

If the roster has more cards than the capacity (§4.2), the **card area scrolls vertically**; strips and header stay fixed. Position tabs never need scrolling in normal use.

### 4.6 Windows narrower than 648 pt

The grid is not used. Cards are displayed in a **2-column list** at the narrowest allowed card width, with the tab strip and action bar fixed at the top and bottom. This follows the carousel rule of the grid specification for narrow windows.

---

## 5. Tab strip

### 5.1 Tabs

`Tous` · `Réceptionneurs` · `Pointus` · `Centraux` · `Passeurs` · `Libéros`

- One segment per tab, equal width, height = strip height (≥ 44 pt).
- **Selected tab:** filled with the teal accent (`#0e5f66`) and a 1 px border in the cyan accent (`#21e4df`).
- **Default tab:** `Tous`, except when entering from a player page (§2.3), where the tab is the player's position.
- When a segment is narrower than about 110 pt, labels switch to short codes (`Tous`, `OH`, `OPP`, `MB`, `S`, `L`). The accessible name always remains the full French label.

### 5.2 Behaviour

- Changing the tab **does not clear the selection** if the selected players belong to the visible position; if the tab shows another position, the selected players are still selected (the selection is global), but their cards are not visible. The action bar always names the selected players, so nothing is hidden from the coach.
- The position lock (§6.3) is independent of the visible tab.

---

## 6. Player card

### 6.1 Anatomy

```text
┌───────────────────────────────┐
│ 9 ●                      (   ) │   top row: jersey number, status dot · selection circle (44 × 44 zone)
│                                │
│ MOREAU                         │   surname
│ Pointu                         │   position label (only in "Tous")
├────────────────────────────────┤
│        → Stable                │   momentum band: arrow + word, coloured
└───────────────────────────────┘
```

| Element | Rule |
|---|---|
| **Jersey number** | Italic, heavy weight, 28 pt (24 pt when the card side is under 105 pt) |
| **Status dot** | Decorative, after the number: `●` on court, `○` bench, `⊘` unavailable. The accessible label carries the status in words |
| **Surname** | Uppercase, bold 12.5 pt, **one line**. If too long, shrink to 11 pt, then truncate with an ellipsis; the accessible label carries the full name |
| **Position label** | 11 pt secondary text. **Shown only in the `Tous` tab**; hidden in a position tab (redundant) |
| **Momentum band** | Full-width strip at the bottom, 26 pt high, 3 pt top border in the momentum colour, arrow + word 11.5 pt bold in the momentum colour |
| **Selection circle** | 22 pt visual circle at the top-right, centred in a **44 × 44 pt hit zone** anchored to the card's top-right corner |

### 6.2 Geometry rules

- The card is a **square of one module** (side `m`), corner radius 12 pt, 1 px slate border, card background `#111f31`.
- Padding 8 pt top, 10 pt left and right.
- **Clearance rule:** no visible content of the top row (number, status dot) may extend beyond `m − 44 pt` from the left edge, so that it never sits under the selection zone. On the iPad mini landscape (`m = 98.7 pt`) this is 54.7 pt, which is why the number drops to 24 pt below 105 pt.
- Vertical budget on the smallest card: 8 (padding) + 28 (number) + 15 (surname) + 13 (position) + 26 (band) = **90 pt ≤ 98.7 pt**. If the position label is hidden, the free space is left empty (no reflow of other elements).
- Text never goes below 11 pt.

### 6.3 Hit zones

| Zone | Size | Action |
|---|---|---|
| Card body (everything except the selection zone) | the rest of the card | Open the player page |
| Selection zone | 44 × 44 pt, top-right | Toggle selection for the duel |

The two zones never overlap. Tapping the status dot or the number opens the player page, unless it lies in the selection zone (prevented by §6.2).

### 6.4 Card states

| State | Visual | Behaviour |
|---|---|---|
| **Default** | Card background, white/neutral border | Both zones active |
| **Selected (slot 1)** | 2 px border in **cyan `#21e4df`**, slightly lighter background, filled circle with `✓` in cyan | Tapping the circle deselects |
| **Selected (slot 2)** | Same with **lavender `#b497f5`** | Same |
| **Ineligible** (other position, §7.2) | Card background and band **dimmed**; **text keeps ≥ 4.5 : 1 contrast** | Body still opens the player page; circle disabled |
| **Unavailable** | Neutral grey band `– Indisponible`; circle disabled | Body opens the player page |
| **Focused** (keyboard / switch control) | 2 px white focus ring, 2 px offset | — |

Dimming applies to the **background, border and band saturation**, not to the text. The prototype dims the whole card to 35 % opacity, which fails the 4.5 : 1 text contrast rule; the specification overrides it (see §16).

### 6.5 Selection colours

- Colours follow the **final duel slots**, not the order of the taps (§7.4): the left slot is cyan, the right slot is lavender, exactly as in the Duel de poste.
- Slot colours never encode performance. Momentum colours are used **only** inside the momentum band and on the player page rows.

---

## 7. Duel selection

### 7.1 Rules

1. A duel has **exactly two players**.
2. Both players must have the **same position** (§7.3).
3. **Unavailable** players cannot be selected.
4. Selection is toggled with the selection circle only.
5. Selecting a first player activates the **position lock**: all players of other positions become ineligible (§6.4).
6. When two players are selected, **every other card becomes ineligible** (same position or not), until one is deselected.

### 7.2 Ineligibility reasons

A disabled selection circle explains itself. **Tapping a disabled circle shows a short, non-blocking message** (about 3 seconds, also announced to screen readers); it never fails silently.

| Case | Message (French) |
|---|---|
| Player unavailable | `Joueur indisponible` |
| Different position from the first selected player | `Autre poste : un duel compare deux joueurs du même poste` |
| Two players already selected | `Deux joueurs sont déjà choisis. Retirez-en un pour en changer.` |

### 7.3 Position of a player

- A player has one **primary position** shown in `Tous`.
- A player eligible for several positions (see the Position Comparison specification, §12.1) appears in each corresponding tab, with the momentum **computed from that position's indicators**.
- A selection made in a position tab uses that tab's position. A selection made in `Tous` uses the player's primary position.
- The **position lock** is stored in the selection state (§3.3) and is released when the selection becomes empty.

### 7.4 Slot assignment (which player is left or right)

```text
if both players are selected:
    if the second-selected player is ON_COURT and the first is not → swap
    otherwise → keep selection order
left  = first slot  → cyan
right = second slot → lavender
```

Consequences:

- The player **currently on court is placed on the left** when only one of the two is on court, regardless of tap order, consistent with the Duel specification (§4.1).
- If both are on court or both on the bench, **the first selected player is on the left**.
- Card border colours update immediately when the second player is selected, so the coach sees the final assignment before launching.

### 7.5 Action bar (action strip)

| Selection | Message (French) | `Effacer` | `Lancer le Duel de poste` |
|---|---|---|---|
| 0 players | `Touchez la carte pour ouvrir la page du joueur. Touchez le cercle pour le choisir : 2 joueurs du même poste.` | hidden | disabled |
| 1 player | `#{n} {NOM} choisi · sélectionnez un 2ᵉ joueur (poste : {poste}).` | visible | disabled |
| 2 players | `#{n} {NOM} contre #{n} {NOM} · prêt.` | visible | **enabled** |

- Buttons are at least 44 pt high; message text 13 pt (11 pt minimum on the narrowest layouts, wrapped on two lines at most).
- `Effacer` empties the selection and releases the position lock.
- The message region is announced to assistive technologies when it changes.
- `Lancer le Duel de poste` sends the payload of §3.4. Disabled buttons use 40 % opacity with a `not-allowed` affordance and an accessible disabled state.

---

## 8. Momentum

### 8.1 Definition

**Momentum** summarises, for one player, whether the **performance indicators of his position** are trending upward, are stable, or are trending downward over the selected period.

It is **not a level**. A player can be excellent with a falling momentum, or weak with a rising momentum.

### 8.2 Inputs

The input is the **trend state of each PERFORMANCE indicator** of the player's position, as defined in the indicator specification (rolling window of 10 eligible actions; trend from the change over 5 actions; thresholds ±5 normalised points; minimum history 15 actions).

| Position | Indicators counted | Excluded (and why) |
|---|---|---|
| Outside Hitter | Attack · Reception · Defence · Serve | — |
| Opposite | Attack · Block · Defence · Serve | — |
| Middle Blocker | Attack · Block · Serve | `Implication` (WORKLOAD: more usage is not a better trend) |
| Setter | Set quality · Attack on sets · Defence · Serve | `Distribution` (PROFILE: descriptive, never evaluative) |
| Libero | Reception · Defence · Stability | `Sollicitation` (WORKLOAD) |

`WORKLOAD` and `PROFILE` indicators are **never** included in momentum. If a staff swaps one indicator of a position (grid and indicator specifications), the swapped-in indicator is counted only if it is a PERFORMANCE indicator.

### 8.3 Algorithm

```text
computable = number of indicators whose trend.state ≠ NOT_COMPUTABLE
rising     = number of indicators with trend.state = RISING
falling    = number of indicators with trend.state = FALLING
stable     = computable − rising − falling

if status = UNAVAILABLE                 → state = UNAVAILABLE
else if computable < 2                  → state = INSUFFICIENT
else:
    net = rising − falling
    net ≥ +1                            → RISING
    net ≤ −1                            → FALLING
    otherwise                           → STABLE

mixedSignals = (rising ≥ 1 AND falling ≥ 1)
```

Properties:

- Every indicator has the **same weight** (v1).
- Indicators with insufficient history (`NOT_COMPUTABLE`) do not count, neither as stable nor as zero.
- A player on the bench with no actions in the period is `INSUFFICIENT`, **not** `STABLE`.
- `mixedSignals` is exposed in the data and shown on the player page; the card stays minimal (§8.6).

### 8.4 Display

| State | Arrow | Word (French) | Colour |
|---|---|---|---|
| RISING | `↗` | `En hausse` | `#3ddc84` (green) |
| STABLE | `→` | `Stable` | `#4aa3ff` (blue) |
| FALLING | `↘` | `En baisse` | `#ff5c5c` (red) |
| INSUFFICIENT | `–` | `Insuffisant` | `#9fb0c8` (neutral grey) |
| UNAVAILABLE | `–` | `Indisponible` | `#9fb0c8` (neutral grey) |

These are the **same colours as the trend sparklines of the Duel de poste**. Green, blue and red are reserved for **trend and momentum** everywhere in VolleyLive; they never express level, quality or selection.

### 8.5 Period

- The momentum uses the period of the application context. Default: **`Set en cours`** (`CURRENT_SET`).
- The roster legend always **names the period** (`Momentum · set en cours`, `Momentum · match`, `Momentum · récent`).
- Because the minimum history is 15 eligible actions per indicator, many bench players will show `Insuffisant` early in a set. This is intended and honest; see open point O2.

### 8.6 What the card does not show

- It does not show which indicator moves (this is on the player page).
- It does not show `mixedSignals` in v1. Example from the prototype: **#9 MOREAU is `Stable`** with one indicator rising and one falling; the player page says `signaux contrastés`. A discreet marker on the card is a possible evolution (open point O3).

### 8.7 Known sensitivity

With the baseline rule, **a single non-stable indicator is enough to move the momentum** when the others are stable (for example three stable and one falling gives `En baisse`). This is deliberate (the coach should see an early change) but may be too sensitive. It is an open decision (O1).

---

## 9. Legend

Placed **below the card area**, inside the card area's bottom padding (not in the strips), always visible. Content (French):

```text
Momentum · set en cours   ↗ En hausse   → Stable   ↘ En baisse   – Insuffisant
● sur le terrain · ○ banc · ⊘ indisponible
```

- The three momentum words use their momentum colours; the other items use secondary text.
- On narrow widths, the legend wraps onto two lines (11 pt minimum).
- When the card area scrolls (§4.5), the legend scrolls with the cards.

---

## 10. Player page (minimal contract)

The full player page is specified separately. This screen only requires the following from it.

### 10.1 Header block

```text
← Retour à l’effectif
#9                         (large italic number)
MOREAU                     (large bold surname)
Pointu · Sur le terrain

Momentum : → Stable
1 en hausse · 2 stable · 1 en baisse · signaux contrastés
```

### 10.2 Indicator rows (the "why" behind the colour)

One row per **counted** indicator, in the order of §8.2:

```text
Attaque        ↗ En hausse
Bloc           → Stable
Défense        ↘ En baisse
Service        → Stable
```

Each row uses the momentum colour and wording of §8.4 for that indicator's trend. `WORKLOAD` and `PROFILE` indicators appear in the rest of the player page, not in this block.

### 10.3 Messages

| Case | Message (French) |
|---|---|
| Unavailable player | `Joueur indisponible : pas de momentum.` |
| `computable < 2` | `Moins de 2 indicateurs calculables : momentum non affiché.` |
| Otherwise | `{rising} en hausse · {stable} stable · {falling} en baisse` followed by ` · signaux contrastés` when `mixedSignals` is true |

### 10.4 Actions

- `← Retour à l’effectif` returns to the roster with state preserved (§2.4).
- `Comparer avec un autre joueur` (hidden for unavailable players) opens the roster with this player already selected and the tab set to his position (§2.3). This is a **comparison entry point**, not a suggestion of an opponent.

---

## 11. Live behaviour

- A validated capture or provider event recomputes **only the affected player's** indicator trends and momentum.
- The band colour and wording change with a **cross-fade of at most 150 ms**; no other animation.
- **Cards never reorder, resize or move.** Selection state is preserved across updates.
- If an update makes a selected player unavailable, the player is **automatically deselected** and the action bar shows `Joueur indisponible : sélection retirée` for about 3 seconds.
- Event correction or deletion recomputes the affected trends and momentum.
- **Stale feed:** a non-blocking indicator in the header with the time of the last update (same behaviour as the other screens).
- The roster and the duel launch **remain available during a live match**; only layout editing is locked (grid specification, §7.1).

---

## 12. Accessibility

### 12.1 Labels

| Control | Accessible name (French) |
|---|---|
| Card body | `Ouvrir la page de {NOM}, numéro {n}, {poste}, {statut}, momentum : {mot}` |
| Selection circle | `Choisir {NOM} pour le duel` / `Retirer {NOM} pour le duel`, with `aria-pressed` |
| Disabled selection circle | The same label plus an accessible description carrying the reason (§7.2) |
| Tab | The full position label, with selected state |
| Action bar message | Live region, polite |

The status dot and the arrow glyph are `aria-hidden`; the words carry the meaning.

### 12.2 Reading order

Tab strip → cards in flow order (each card: body, then selection circle) → legend → action bar.

### 12.3 Other requirements

- Touch targets ≥ 44 × 44 pt (cards, circle zone, tabs, buttons).
- Text contrast ≥ 4.5 : 1 in every state, including dimmed cards.
- Momentum colours stay distinguishable by arrow and word in colour-blind simulation (deuteranopia, protanopia, tritanopia).
- Reduced-motion setting disables the cross-fade.
- Keyboard / switch control: arrow keys move focus between cards; Space or Enter opens the card; a dedicated shortcut (`S`) toggles selection on the focused card.

---

## 13. UI strings (French, exact)

| Key | String |
|---|---|
| Screen | `Effectif` |
| Tabs | `Tous`, `Réceptionneurs`, `Pointus`, `Centraux`, `Passeurs`, `Libéros` |
| Positions | `Réceptionneur-attaquant`, `Pointu`, `Central`, `Passeur`, `Libéro` |
| Status | `Sur le terrain`, `Banc`, `Indisponible` |
| Momentum | `En hausse`, `Stable`, `En baisse`, `Insuffisant`, `Indisponible` |
| Legend | `Momentum · set en cours`, `Momentum · match`, `Momentum · récent`, `● sur le terrain · ○ banc · ⊘ indisponible` |
| Action bar | `Effacer`, `Lancer le Duel de poste`, messages of §7.5 |
| Ineligible | `Joueur indisponible`, `Autre poste : un duel compare deux joueurs du même poste`, `Deux joueurs sont déjà choisis. Retirez-en un pour en changer.` |
| Live | `Joueur indisponible : sélection retirée` |
| Player page | `← Retour à l’effectif`, `Momentum : {flèche} {mot}`, `Comparer avec un autre joueur`, messages of §10.3, `signaux contrastés` |

---

## 14. Possible evolutions (not in v1)

| Idea | Note |
|---|---|
| **Larger card variant (2 × 2 modules)** shown in position tabs | Would add one arrow + word per indicator on the card itself. Makes good use of the empty area when a tab shows only 2–6 players. Needs its own variant in the grid specification |
| Marker for `mixedSignals` on the card | See O3 |
| Replace the second selected player in one tap | Today the coach must deselect first (§7.1) |
| Sort options (jersey, position, status) | Default order must stay stable; any sort would be an explicit coach choice, never based on performance by default |
| Opponent scouting roster | Out of scope: requires opponent data |

---

## 15. Open points

| # | Topic | Baseline | Decision needed |
|---|---|---|---|
| O1 | **Momentum sensitivity** | One non-stable indicator among otherwise stable ones moves the state | Keep, or require a stronger signal (for example `net ≥ 2` when 4 indicators are computable, or a majority rule) |
| O2 | **Period and sample** | Momentum uses the set in progress; 15 actions are needed per indicator | Many `Insuffisant` early in a set. Alternative: use `RECENT` (rolling over the match) as default for the roster |
| O3 | **Mixed signals on the card** | Not shown on the card | Add a small marker (for example `≈`) when `mixedSignals` is true |
| O4 | **Indicator weights** | All equal | Weight by importance per position (for example Attack higher for Opposite) |
| O5 | **Selecting a third player** | Disabled until one is deselected | Allow replacing the second selection |
| O6 | **Card fit on iPad mini** | Content budget 90 pt in 98.7 pt | Verify on device with long surnames and two-digit numbers; adjust fonts if needed |
| O7 | **Strips 1 cell high** | 45.3 pt on iPad mini landscape | Verify that 44 pt buttons fit with enough breathing room; otherwise move the action bar into a 2-cell strip and reduce the card area to 4 module rows |
| O8 | **Multi-position players in `Tous`** | Shown once, primary position | Confirm the display rule with the staff |
| O9 | **Empty area in position tabs** | Left empty | Use the 2 × 2 variant (§14) |

---

## 16. Differences between the validated prototype and this specification

The interactive prototype validated by the coach is the visual and behavioural reference. The specification **intentionally tightens** the following points; they are not defects of the concept but gaps of the prototype:

| # | Prototype | Specification |
|---|---|---|
| 1 | Ineligible cards dimmed to 35 % opacity | Dim background and band only; text keeps ≥ 4.5 : 1 (§6.4) |
| 2 | Disabled circle gives no feedback (hover title only) | Tapping it shows a non-blocking message and exposes the reason to assistive technology (§7.2) |
| 3 | Reason shown for a same-position card when two are selected was the "other position" text | A dedicated message: `Deux joueurs sont déjà choisis…` (§7.2) |
| 4 | Responsive grid of `auto-fill` columns | Fixed square-module template with strips (§4) |
| 5 | Status dot placed after the number without a clearance rule | Clearance rule against the 44 × 44 selection zone (§6.2) |
| 6 | Roster data in arbitrary order | Fixed order: position group, then ascending jersey number (§4.4) |
| 7 | Demonstration data only | Data contract of §3 |
| 8 | Player page and duel are placeholders | Contract of §10 and launch payload of §3.4 |

---

## 17. Acceptance criteria

### 17.1 Layout and geometry
- The Roster screen uses the template of §4.2 on every iPad size and orientation; card side equals the module side of §4.3 (±0.5 pt).
- Tab strip and action strip are exactly one cell high (≥ 44 pt).
- Capacity is 45 cards in landscape and 42 in portrait; overflow scrolls only the card area.
- On the iPad mini in landscape, the card content of §6.2 fits without overlap and without text under 11 pt.

### 17.2 Card
- Each card shows number, status dot, surname, momentum band, and the position label **only in `Tous`**.
- The body opens the player page; the 44 × 44 zone toggles selection; the two zones never overlap.
- Long surnames shrink, then truncate; the accessible label always carries the full name.

### 17.3 Momentum
- The state follows the algorithm of §8.3 for every position; `WORKLOAD` and `PROFILE` indicators are never counted.
- A bench player without actions displays `Insuffisant`, never `Stable`.
- Colour, arrow and word always agree; the words are present in every state.
- The legend names the active period.

### 17.4 Duel selection
- Selecting one player activates the position lock; other positions become ineligible; unavailable players cannot be selected.
- Two selected players make every other card ineligible; deselecting one restores eligibility.
- Slot colours follow §7.4 (on-court player on the left when only one is on court).
- The launch button is enabled only with two players and sends the payload of §3.4; the Duel opens with the left player in cyan and the right in lavender.
- Every disabled selection explains itself with a message (§7.2).

### 17.5 Navigation
- Returning from the player page or the duel restores tab, selection and scroll position.
- `Comparer avec un autre joueur` opens the roster with the player selected and the tab set to his position.

### 17.6 Live behaviour
- A validated event updates only the affected card within 250 ms, with a cross-fade ≤ 150 ms.
- Cards never move or reorder during updates.
- A selected player becoming unavailable is deselected with the message of §11.

### 17.7 Accessibility
- All labels and reading order follow §12; contrast ≥ 4.5 : 1 in all states, including dimmed cards.
- Colour-blind simulations remain readable thanks to arrows and words.

### 17.8 Test fixtures

Use the prototype dataset below; the **expected momentum** is the result of the baseline rule of §8.3.

| # | Player | Position | Status | Trends (in counted-indicator order) | Expected momentum |
|---|---|---|---|---|---|
| 7 | MARTIN | OH | On court | R, S, R, S | RISING (`+2`) |
| 12 | DAVIS | OH | Bench | S, F, S, S | FALLING (`−1`) |
| 18 | WILSON | OH | Bench | F, S, F, NC | FALLING (`−2`) |
| 9 | MOREAU | OPP | On court | R, S, F, S | STABLE (`0`, mixed signals) |
| 14 | ROBERT | OPP | Bench | S, R, S, S | RISING (`+1`) |
| 21 | GARCIA | OPP | Bench | NC, NC, NC, NC | INSUFFICIENT |
| 10 | LAMBERT | MB | On court | R, R, S | RISING (`+2`) |
| 5 | BERNARD | MB | On court | S, S, S | STABLE (`0`) |
| 17 | ROUX | MB | Bench | F, NC, NC | INSUFFICIENT (one computable) |
| 4 | DURAND | S | On court | S, R, R, S | RISING (`+2`) |
| 11 | LEROY | S | Bench | F, F, S, S | FALLING (`−2`) |
| 2 | PETIT | L | On court | F, S, F | FALLING (`−2`) |
| 16 | DUPUIS | L | Unavailable | NC, NC, NC | UNAVAILABLE |

(`R` rising, `S` stable, `F` falling, `NC` not computable.)

Additional cases to test:

1. One selected player: position lock, other positions ineligible, reasons shown on tap.
2. Two selected players: all other cards ineligible; deselect restores them.
3. Slot assignment: select a bench player first, then an on-court player → on-court player becomes the left (cyan) slot.
4. Two on-court players (for example #10 and #5) → first selected is on the left.
5. An unavailable player: not selectable; page opens; `Joueur indisponible : pas de momentum.`
6. Long surname and two-digit number on the smallest card.
7. Roster larger than capacity (scroll) and a position tab with a single player.
8. Live event that flips a momentum state; live event that makes a selected player unavailable.
9. Stale feed indicator.
10. Rotation (landscape ↔ portrait) with an active selection.

### 17.9 Usability target
In under **3 seconds** the coach can see who is on court and who is rising or falling; in **two taps** (two circles) plus one (launch), a duel is open.

---

## 18. Implementation sequence

1. Add the **system strip** concept and the Roster template to the grid implementation (§4).
2. Implement the **momentum calculator** from indicator trends, with unit tests on the fixtures of §17.8.
3. Build the **player card** (anatomy, geometry, hit zones, states) and validate it on the iPad mini in landscape first.
4. Implement the **tab strip**, the card flow and the legend.
5. Implement the **selection logic** (position lock, ineligibility messages, slot assignment) and the **action bar**.
6. Implement the **launch payload** and the hand-off to the Duel de poste.
7. Implement the **player-page contract** (momentum block, indicator rows, back and compare actions) and the navigation state preservation.
8. Add live updates, the automatic deselection and the stale-feed indicator.
9. Add accessibility labels, focus handling and the keyboard shortcuts.
10. Run the full fixture and device matrix; tune the open points O1–O9 with the staff.

---

## 19. Annex — Changes to apply to the other specifications

**Grid and cards specification (v1.0 → v1.1)**

| Section | Change |
|---|---|
| §2 Terminology | Add **system strip**: a full-width band exactly one cell high used for controls (tabs, action bars) |
| §5.3 Catalogue | Add card `playerCard`: **1 × 1 module, fixed size, no variants in v1**; add the **2 × 2** variant as a future option |
| §6 Templates | Add the Roster template of §4.2 (landscape and portrait) |
| §12.7 Test matrix | Add the Roster screen on all devices and orientations |

**Duel de poste specification (v1.0 → v1.1)**

| Section | Change |
|---|---|
| §4.1 Selection | Add: the duel can be launched from the Roster with an explicit left/right assignment (payload of §3.4 of this document) |
| §5.9 Interaction | Add: the colours in the Duel follow the slot assignment rules of §7.4 of this document |

**Trend colour rule (all specifications)**

Green, blue and red are reserved for **trend and momentum** (sparklines, trend words, momentum bands). They must not express level, quality, status or selection anywhere.

---

## 20. Product rule

**See the squad at a glance, open any player in one tap, compare two in two more.**
Momentum tells the coach who is moving, never who is better; the player's page explains why, and the Duel de poste compares two players on equal terms.
