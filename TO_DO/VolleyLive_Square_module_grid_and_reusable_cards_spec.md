# VolleyLive Coach View
## Square-Module Grid and Reusable Cards — Detailed Specification

**Version:** 1.0
**Status:** Implementation-ready baseline (v1 = templates and card variants; v2 = free editing)
**Target device family:** iPad (mini, standard / Air 11″, Pro 11″, Air 13″, Pro 13″), portrait and landscape
**Document language:** English — UI strings quoted in French are exact
**Related specifications:**
- *Duel de poste — Two-Player Head-to-Head Screen v1.0* (the reference screen used for all examples)
- *Position Quick Comparison* and *Position-Specific Indicators v1.1* (card content)

> **Why this document exists.** An earlier proposal used a 12 × 12 grid. Its cells were rectangles of varying proportions, and it had to be redefined for every orientation. This version replaces it with **square cells**, grouped into **square 2 × 2 modules**, with a **minimum touch size of 44 pt**, one matrix per orientation, and a **limited set of card variants** instead of free resizing.

---

## 1. Goals and decisions

### 1.1 Goals

1. Give every Coach View screen a **uniform, predictable layout** on all iPads, in portrait and landscape.
2. Let a coach receive **default screens** and, later, **recompose** them from reusable cards.
3. Guarantee that every card stays **readable and touchable** at every size it can be given.
4. Keep the layout definition **independent of the physical device** (stored in grid units, never in pixels).

### 1.2 Decisions (and the reasons)

| # | Decision | Reason |
|---|---|---|
| D1 | **Square cells**, side ≥ **44 pt**, gap 8 pt | Uniform in both orientations; 44 pt is the usual minimum touch target on iPad |
| D2 | Cards snap to **2 × 2-cell modules** (a module is also a square) | A 1-cell step is too fine to hit reliably and multiplies untested combinations |
| D3 | **One matrix per orientation**, identical for all iPad models | Layouts are portable; only the cell size changes |
| D4 | Cards expose a **small set of size variants**, not free resizing (v1) | Each variant is designed and tested; avoids half-broken cards |
| D5 | Content adapts to the **card's actual size class**, never to the device model | Works with Split View, Slide Over, Stage Manager and future devices |
| D6 | **Layout locked during a live match**; editing only in preparation mode | Prevents accidental moves during play |
| D7 | Layouts are stored **per matrix class**, in modules, **per screen and per position** | Portable across devices, synchronisable |
| D8 | Header and footer are **outside the grid** | Their height is constant and independent of the layout |

---

## 2. Terminology

| Term | Definition |
|---|---|
| **Safe area** | The window rectangle available to the app after system insets (status bar, home indicator, multitasking chrome) |
| **Reserved zones** | Status bar, screen header and footer: fixed-height zones **outside** the grid |
| **Cell** | The smallest square of the grid; side `c`, never below 44 pt |
| **Gap** | Constant spacing `G = 8 pt` between cells (and therefore between modules) |
| **Module** | A 2 × 2-cell block; side `m = 2c + G`; the **snap unit** for cards |
| **Matrix** | The grid size, expressed in modules (e.g. 9 × 6) |
| **Card** | A self-contained, reusable panel occupying a rectangle of modules |
| **Variant** | A pre-designed size of a card (width × height in modules) with its content rules |
| **Template** | A named, pre-composed arrangement of cards on a matrix |
| **Slot** | A rectangle of modules in a template or a preset where a card may be placed |

---

## 3. Constants

| Constant | Value | Note |
|---|---:|---|
| Minimum cell side `c_min` | **44 pt** | Hard limit |
| Gap `G` | **8 pt** | Between all cells and modules |
| Outer margin `M` | **16 pt** | Left, right (and implied top/bottom of the grid by reserved zones) |
| Status-bar reserve `R_status` | **24 pt** | Assumption — read from the real safe area in production |
| Header reserve `R_header` | **56 pt** | Assumption — screen header, outside the grid |
| Footer reserve `R_footer` | **32 pt** | Assumption — footer, outside the grid |
| Card padding | **16 pt** (24 pt when the card is ≥ 6 modules wide) | Inside each card |
| Card corner radius | **12 pt** | Same for all cards |
| Minimum text size | **11 pt** | See §8.4 |

The three reserve values are **proposals** taken from the reference mock-up and must be validated on real devices.

---

## 4. Available area and matrix selection

### 4.1 Available area

```text
UW = windowWidth  − 2 × M
UH = windowHeight − R_status − R_header − R_footer
```

In production, `windowWidth/Height` and the status reserve come from the **actual safe area** (not from the device model), so Split View, Slide Over and Stage Manager windows are handled by the same algorithm.

### 4.2 Matrix classes

| Class | Orientation (window) | Cells | **Matrix (modules)** | Typical use |
|---|---|---|---|---|
| **L** | Landscape (width ≥ height) and `windowWidth ≥ 960 pt` | 18 × 12 | **9 × 6** | Full-screen iPad landscape |
| **P** | Portrait (height > width) and `windowWidth ≥ 648 pt` | 12 × 16 | **6 × 8** | Full-screen iPad portrait |
| **—** | `windowWidth < 648 pt` | — | **Not supported by the grid** | Carousel mode, see §11.4 |

The thresholds follow from the 44 pt minimum:

```text
18 columns need  18×44 + 17×8 + 2×16 = 960 pt of width
12 columns need  12×44 + 11×8 + 2×16 = 648 pt of width
```

A window in landscape ratio but narrower than 960 pt (for example a Split View half) uses class **P**, as long as it is at least 648 pt wide.

### 4.3 Cell size

```text
cw   = (UW − (cols − 1) × G) / cols
ch   = (UH − (rows − 1) × G) / rows
c    = min(cw, ch)                              // square cells
gridW = cols × c + (cols − 1) × G
gridH = rows × c + (rows − 1) × G
originX = M + (UW − gridW) / 2                  // grid is centred in the available area
originY = R_status + R_header + (UH − gridH) / 2
m    = 2c + G                                    // module side
```

- If `c < 44 pt`, the matrix class is **not usable** in that window: fall back to the next class (L → P → carousel).
- The unused margin on the long side is distributed evenly (grid centred).
- The cell size is **rounded down to the nearest 0.5 pt** to avoid blurry edges on non-integer scales.

### 4.4 Result on the iPad family

Window sizes (points) taken from Apple's published resolutions: iPad mini 744 × 1133, iPad / Air 11″ 820 × 1180, Pro 11″ 834 × 1210, Air 13″ 1024 × 1366, Pro 13″ 1032 × 1376.

| Device | Landscape: cell → module | Unused | Portrait: cell → module | Unused |
|---|---|---:|---|---:|
| iPad mini | 45.3 pt → 98.7 pt | 13.5 % | 52.0 pt → 112.0 pt | 6.8 % |
| iPad / Air 11″ | 51.7 pt → 111.3 pt | 7.1 % | 58.3 pt → 124.7 pt | 1.4 % |
| iPad Pro 11″ | 52.8 pt → 113.7 pt | 7.7 % | 59.5 pt → 127.0 pt | 2.4 % |
| iPad Air 13″ | 66.6 pt → 141.1 pt | 2.8 % | 70.9 pt → 149.8 pt | 5.4 % |
| iPad Pro 13″ | 67.1 pt → 142.2 pt | 2.9 % | 71.5 pt → 151.0 pt | 5.4 % |

Observations:

- The **smallest cell is 45.3 pt** (iPad mini, landscape): the 44 pt minimum holds on every device.
- The **iPad mini in landscape is the binding constraint**. Every card variant must be validated at its sizes first.
- "Unused" is the share of the available area left outside the centred grid on the long axis. It stays under 8 % except on iPad mini landscape (13.5 %).

### 4.5 Size of a card in points

```text
width(nModulesWide)  = nModulesWide  × 2c + (2 × nModulesWide  − 1) × G
height(nModulesHigh) = nModulesHigh × 2c + (2 × nModulesHigh − 1) × G
```

Examples on the iPad mini (the tightest case):

| Card size (modules) | Landscape | Portrait |
|---|---|---|
| 9 × 1 | 952 × 99 pt | 1 072 × 112 pt (not used; portrait is 6 wide) |
| 6 × 3 | 632 × 312 pt | 712 × 352 pt |
| 3 × 3 | 312 × 312 pt | 352 × 352 pt |
| 9 × 2 | 952 × 205 pt | — |
| 6 × 2 | 632 × 205 pt | 712 × 232 pt |
| 6 × 1 | 632 × 99 pt | 712 × 112 pt |

---

## 5. Card model

### 5.1 Principle

A card is a **self-contained component**:

- it receives its **size class** (width × height in modules) and its **actual size in points**;
- it renders the **variant** matching that size;
- it never reads the device model or the orientation;
- it **never overflows**: if its content does not fit, it drops lower-priority elements in the order defined in its contract.

### 5.2 Card contract

Every card type declares:

```json
{
  "cardType": "faceToFace",
  "title": "Face à face",
  "sizes": {
    "min":       { "w": 5, "h": 3 },
    "preferred": { "w": 6, "h": 3 },
    "max":       { "w": 9, "h": 4 }
  },
  "variants": [
    { "id": "S", "w": 5, "h": 3 },
    { "id": "M", "w": 6, "h": 3 },
    { "id": "L", "w": 9, "h": 3 }
  ],
  "inputs": ["position", "playerLeft", "playerRight", "period"],
  "positions": ["OPPOSITE", "OUTSIDE_HITTER", "MIDDLE_BLOCKER", "SETTER", "LIBERO"],
  "dropPriority": ["guideLabels", "rowSubtitles", "sparklineMarkers"],
  "minTextPt": 11
}
```

### 5.3 Catalogue for the Duel de poste (v1)

Sizes are in modules (width × height). **Minimum sizes are proposals** based on the reference mock-up and must be confirmed on the iPad mini (§8.4).

| Card ID | Title | Min | Preferred | Variants | Notes |
|---|---|---:|---:|---|---|
| `duelHero` | Duel de poste (both players) | 6 × 1 | 9 × 1 (landscape), 6 × 1 (portrait) | S 6 × 1, L 9 × 1 | One card holding both players; replaces the two earlier hero cards |
| `faceToFace` | Face à face | 5 × 3 | 6 × 3 | S 5 × 3, M 6 × 3, L 9 × 3 | Butterfly bars, mirrored staff guides, 8 trend sparklines |
| `zoneEfficiency` | Où ils marquent | 3 × 3 | 3 × 3 (landscape), 6 × 2 (portrait) | Tall 3 × 3 (courts stacked), Wide 6 × 2 (courts side by side) | Two top-view half-courts |
| `attackUnderPressure` | Attaque sous pression | 6 × 2 | 9 × 2 (landscape), 6 × 2 (portrait) | S 6 × 2, L 9 × 2 | Two groups × two stacked bars + efficiency chips |

Why the hero cards are merged: with 9 columns in landscape, two equal hero cards cannot be symmetric (4.5 modules each). A single `duelHero` card of 9 × 1 modules holds both players symmetrically inside its own layout.

### 5.4 Content adaptation rules (reference)

| Card | Variant | Content rules |
|---|---|---|
| `duelHero` | L (≥ 8 wide) | Ghost jersey numbers, position chips, `DUEL DE POSTE` caption and `VS` emblem |
| | S (6–7 wide) | Ghost numbers hidden; names and badges kept; `VS` emblem kept |
| `faceToFace` | M / L | Full butterfly, `REPÈRE STAFF` labels, ownership markers, 8 sparklines with arrow + word |
| | S (5 wide) | Narrower central gutter and smaller row titles; guide labels may be replaced by a single `REPÈRE STAFF` legend; trend arrow **and** word are always kept |
| `zoneEfficiency` | Tall 3 × 3 | Two courts stacked; labels left of each court |
| | Wide 6 × 2 | Two courts side by side; labels above each court |
| `attackUnderPressure` | L (9 wide) | Both groups side by side; caption and neutral legend in the header row |
| | S (6 wide) | Both groups side by side with narrower bars; caption removed (title and legend only); `n = …` below each badge |

### 5.5 What never changes between variants

- Player identity colours, trend colours, the solid / hatched / dashed conventions (see the Duel spec).
- The meaning of every indicator and the reference scale.
- Mandatory elements: arrow **and** word for trends; `Échantillon faible` tag for low samples.

---

## 6. Templates

### 6.1 Coordinates

Cards are placed with **1-based module coordinates**: `col`, `row` (top-left) and `w`, `h` (span in modules).

### 6.2 Duel de poste — landscape (matrix L, 9 × 6)

```text
        col 1   2   3   4   5   6   7   8   9
row 1  ┌──────────────── duelHero (9×1) ───────────────┐
row 2  ┌─────────── faceToFace (6×3) ──────────┐┌ zoneEfficiency ┐
row 3  │                                       ││      (3×3)     │
row 4  └───────────────────────────────────────┘└────────────────┘
row 5  ┌──────────────── attackUnderPressure (9×2) ────────────────┐
row 6  └───────────────────────────────────────────────────────────┘
```

| Card | col | row | w | h |
|---|---:|---:|---:|---:|
| `duelHero` | 1 | 1 | 9 | 1 |
| `faceToFace` | 1 | 2 | 6 | 3 |
| `zoneEfficiency` | 7 | 2 | 3 | 3 |
| `attackUnderPressure` | 1 | 5 | 9 | 2 |

Proportions: 1 / 3 / 2 rows ≈ 17 % / 50 % / 33 % of the grid height, against 16 % / 49 % / 30 % in the validated visual. Columns 6 / 3 ≈ 67 % / 33 %, against ≈ 63 % / 37 % in the visual (see open point O3).

### 6.3 Duel de poste — portrait (matrix P, 6 × 8)

```text
        col 1   2   3   4   5   6
row 1  ┌────────── duelHero (6×1) ───────────┐
row 2  ┌────────── faceToFace (6×3) ─────────┐
row 3  │                                     │
row 4  └─────────────────────────────────────┘
row 5  ┌──── zoneEfficiency Wide (6×2) ──────┐
row 6  └─────────────────────────────────────┘
row 7  ┌── attackUnderPressure S (6×2) ──────┐
row 8  └─────────────────────────────────────┘
```

| Card | col | row | w | h |
|---|---:|---:|---:|---:|
| `duelHero` | 1 | 1 | 6 | 1 |
| `faceToFace` | 1 | 2 | 6 | 3 |
| `zoneEfficiency` (Wide) | 1 | 5 | 6 | 2 |
| `attackUnderPressure` (S) | 1 | 7 | 6 | 2 |

### 6.4 Presets (slot patterns, for v2 free composition)

Presets divide the matrix into equal slots. A slot only offers the cards whose **minimum size fits** the slot.

| Matrix | Preset | Slot size (modules) | Slots |
|---|---|---|---:|
| L (9 × 6) | **3 × 2** | 3 × 3 | 6 |
| L (9 × 6) | **3 × 3** | 3 × 2 | 9 |
| L (9 × 6) | **1 × 2** | 9 × 3 | 2 |
| P (6 × 8) | **2 × 2** | 3 × 4 | 4 |
| P (6 × 8) | **2 × 4** | 3 × 2 | 8 |
| P (6 × 8) | **1 × 4** | 6 × 2 | 4 |

A **4 × 2** pattern (earlier idea) is **not available** with a 9-module-wide landscape matrix. The closest patterns are 3 × 2 (six slots) and 3 × 3 (nine slots). See open point O4.

The v1 catalogue only contains four card types; presets become useful once smaller cards exist (single-metric trend, single-player summary, zone map for one player). These small cards are out of scope here.

---

## 7. Editing

### 7.1 Modes

| Mode | When | Layout editing | Data |
|---|---|---|---|
| **Préparation** | Before or between matches, or live match **paused** by explicit action | Allowed | Live data may be simulated or last values |
| **Match en direct** | Live match | **Locked** (no drag, no resize, no card change) | Live |

- The **lock is the default** whenever a match is live. Unlocking requires an explicit action and a confirmation.
- A visible lock indicator is shown in the header during a live match.

### 7.2 Version 1 — templates and variants

- The coach **picks a template** (e.g. `Duel de poste — Pointus`) and, per card, **picks a variant** (S / M / L) among those that fit the template.
- No drag-and-drop.
- The coach may hide an optional card (not `duelHero`); the freed modules are left empty (no auto-expansion).

### 7.3 Version 2 — free composition on the module grid

- The grid with **numbered module coordinates** is displayed in edit mode.
- A card moves and resizes **by modules**.
- Rules (each violation is **refused with a short message**, nothing is applied silently):

| Rule | Message (French) |
|---|---|
| The card must stay inside the matrix | `La carte sortirait de la grille.` |
| The card must not overlap another card | `La carte chevaucherait une autre carte.` |
| Width and height ≥ the card minimum | `Taille minimale : {w} × {h} modules.` |
| Size must match one of the card's variants (if variants are enforced) | `Cette taille n’est pas disponible pour cette carte.` |

- Empty rectangles are shown with a **dashed outline**; tapping one lists compatible cards (those whose minimum fits) and the incompatible ones with the reason.
- **Undo / redo** for the last 20 actions. **Reset to template** button.
- Keyboard (hardware keyboard): arrow keys move by one module; Shift + arrows resize by one module.
- Touch: drag handle on the card header; resize handle at the bottom-right corner. Hit targets ≥ 44 × 44 pt.

### 7.4 Hit targets in edit mode

Handles and buttons are at least **44 × 44 pt**, extending beyond the visible icon if needed. Module borders (gap = 8 pt) must not be the only affordance for resizing.

---

## 8. Readability and testing

### 8.1 Rule

A card is valid at a size only if **all its mandatory elements** are legible and touchable at that size on the **iPad mini in landscape**, which is the binding case.

### 8.2 Text sizes

| Use | Minimum |
|---|---:|
| Numeric values and primary labels | 14 pt |
| Secondary labels, trend words, tags | **11 pt** |
| Legend text | 11 pt |

If an element cannot reach 11 pt at the card's size, the card **drops** it following its `dropPriority`; it never shrinks text below 11 pt.

### 8.3 Touch targets

Every interactive element (bars, sparklines, zones, chips, tags, handles) has a hit area ≥ 44 × 44 pt, extended with transparent padding when the visual is smaller.

### 8.4 Risk to verify first: Face à face at 6 × 3 on iPad mini

The reference mock-up fits its content in about 330 pt of height. On the iPad mini in landscape, a 6 × 3 card is **632 × 312 pt**, i.e. roughly 5 % less. The content must therefore be scaled by about 0.95 or lose its lowest-priority elements. This must be checked on a real device before the minimum sizes are frozen. If it does not fit while keeping 11 pt text, the options are: raise the minimum to 6 × 4 (and re-balance the template), or reduce the row height inside the card.

---

## 9. Persistence

### 9.1 Layout record

Layouts are stored in **modules** and are **independent of the device**.

```json
{
  "layoutId": "duel-opposite",
  "schemaVersion": 1,
  "scope": { "teamId": "team-1", "screen": "DUEL", "position": "OPPOSITE" },
  "matrixClass": "L",
  "matrix": { "cols": 9, "rows": 6 },
  "templateId": "duel-opposite-landscape",
  "cards": [
    { "cardType": "duelHero",            "variant": "L", "col": 1, "row": 1, "w": 9, "h": 1 },
    { "cardType": "faceToFace",          "variant": "M", "col": 1, "row": 2, "w": 6, "h": 3 },
    { "cardType": "zoneEfficiency",      "variant": "Tall", "col": 7, "row": 2, "w": 3, "h": 3 },
    { "cardType": "attackUnderPressure", "variant": "L", "col": 1, "row": 5, "w": 9, "h": 2 }
  ],
  "locked": true,
  "updatedAt": "2026-12-02T20:15:00Z"
}
```

- One record **per matrix class** (`L`, `P`), per screen and per position.
- Records are **synchronised across devices** of the same team (a layout defined on an iPad Pro 13″ is valid on an iPad mini).
- `schemaVersion` allows migrations; unknown card types are replaced by an empty slot with a notice.
- **Default layouts** (templates) are shipped with the app and cannot be deleted; the coach edits a **copy**.

### 9.2 Validation at load

On load, the layout is validated against the current catalogue:

1. each card fits inside the matrix;
2. no overlap;
3. each size is ≥ the card minimum;
4. each variant exists.

If validation fails, the template of the same scope is used, and the coach is informed in preparation mode only (never during a live match).

---

## 10. Window changes and rotation

| Event | Behaviour |
|---|---|
| Rotation | Switch matrix class (L ↔ P), load the layout for the new class, animate ≤ 250 ms |
| Split View / Slide Over / Stage Manager resize | Recompute the available area and the matrix class (§4.2); a width change that crosses 960 pt or 648 pt switches class |
| Hysteresis | A class change happens only when the width crosses the threshold by ≥ 16 pt, to avoid flicker during interactive resizing |
| Live match | Switching class never alters the saved layouts; a template is used if no layout exists for the new class |

No data or selection (players, period, open panels) is lost during a class change.

---

## 11. Accessibility and unsupported sizes

### 11.1 Reading order

The accessibility (VoiceOver) order follows the **template order**: `duelHero`, `faceToFace`, `zoneEfficiency`, `attackUnderPressure`. Within a card, the order follows the card's own specification.

### 11.2 Non-visual cues

Grid editing must be possible without precise dragging: buttons for move / resize (arrows) are available in edit mode, with spoken feedback such as `Face à face, colonne 1, ligne 2, 6 par 3 modules`.

### 11.3 Reduced motion

`prefers-reduced-motion` disables position and size animations.

### 11.4 Windows narrower than 648 pt

The grid is **not used**. The screen switches to a **carousel**: one card at a time, full width, in template order, with a page indicator. Cards use their S variant (or the narrowest variant) and may scroll vertically. This mode is available in live use but not for editing.

---

## 12. Acceptance criteria

### 12.1 Geometry
- Every cell is a **square ≥ 44 pt**, gaps are exactly 8 pt, the grid is centred in the available area.
- A card of `n × k` modules measures exactly `width(n) × height(k)` of §4.5.
- On the five reference devices, both orientations match the table of §4.4 (±0.5 pt).

### 12.2 Cards
- All variants render without overflow, with text ≥ 11 pt and hit areas ≥ 44 pt, **on the iPad mini in landscape** at the sizes listed in §4.5.
- Content follows §5.4; mandatory elements (trend arrow + word, low-sample tag) are always present.
- `duelHero` is a single card containing both players, symmetric inside its own layout.

### 12.3 Templates
- The Duel de poste templates for L and P match §6.2 and §6.3 and contain no overlap or gap.
- Switching between L and P preserves players, period and selections.

### 12.4 Editing
- During a live match, no move, resize or card change is possible.
- In edit mode (v2), every invalid action is refused with its message; no action is silently corrected.
- Undo / redo restores the exact previous layout.

### 12.5 Persistence
- A layout saved on one device is valid on the others.
- An invalid or outdated layout falls back to the template without a crash.

### 12.6 Windowing
- Entering and leaving Split View switches matrix class at the thresholds with the hysteresis of §10.
- Windows under 648 pt use the carousel mode.

### 12.7 Test matrix

| Device | Orientation | Window |
|---|---|---|
| iPad mini | Landscape, portrait | Full screen |
| iPad / Air 11″ | Landscape, portrait | Full screen, Split View 50/50 |
| Pro 11″ | Landscape | Stage Manager resized window |
| Air 13″, Pro 13″ | Landscape, portrait | Full screen |

---

## 13. Open points

| # | Topic | Baseline | To decide |
|---|---|---|---|
| O1 | Reserve heights (status, header, footer) | 24 / 56 / 32 pt (assumptions) | Measure on real devices and from the actual safe area |
| O2 | `faceToFace` at 6 × 3 on iPad mini landscape | 312 pt high, about 5 % less than the reference content | Test on device; otherwise raise the minimum to 6 × 4 |
| O3 | Column split of the Duel template | 6 / 3 modules (≈ 67 / 33 %); reference visual ≈ 63 / 37 % | Accept, or use 5 / 4 modules (≈ 56 / 44 %) |
| O4 | 4 × 2 pattern | Not possible with 9 modules wide | Accept 3 × 2 / 3 × 3, or use a different landscape width |
| O5 | `attackUnderPressure` S in portrait | 712 × 232 pt on iPad mini, caption dropped | Validate the legibility of side-by-side groups at 6 × 2 |
| O6 | iPad mini landscape unused margin | 13.5 % on the long axis | Accept, or enlarge the landscape matrix for this device |
| O7 | Carousel mode | Below 648 pt | Confirm whether this mode is needed for v1 |

---

## 14. Implementation sequence

1. Implement the grid geometry (§3–§4) as a pure function: window → matrix class, cell, module, origin; unit-test it against §4.4.
2. Implement the card container: receives size class and points, selects the variant, applies the drop rules.
3. Build the four Duel cards with their variants and verify §8 on the iPad mini landscape first.
4. Implement the templates (§6.2, §6.3) and the L ↔ P switch.
5. Implement persistence and validation at load (§9).
6. Implement the live lock and the preparation mode (§7.1).
7. Implement the v1 template/variant chooser (§7.2).
8. Add window handling, hysteresis and carousel mode (§10, §11.4).
9. Implement v2 free composition with rules, undo / redo and keyboard support (§7.3).
10. Validate the full test matrix (§12.7) on real devices.

---

## 15. Annex — Changes to apply to the *Duel de poste* specification (v1.0 → v1.1)

The earlier specification described the screen on a 1536 × 1024 reference canvas. To align it with the grid:

| Section of the Duel spec | Change |
|---|---|
| §2 Screen anatomy | Add: regions B–E are cards placed on the module grid (§6.2 / §6.3 of this document). Pixel values remain illustrative |
| §2.1 Region inventory | Region B (two hero cards) becomes **one** card `duelHero`; C = `faceToFace`; D = `zoneEfficiency`; E = `attackUnderPressure` |
| §2.2 Region rules | Replace "C ≈ 58 % / D ≈ 42 %" with the 6 / 3 module split (≈ 67 / 33 %) and the 1 / 3 / 2 row split |
| §4.3 Hero cards | Both players are rendered inside `duelHero`, symmetric, with the ghost numbers shown only from 8 modules of width |
| §14.2 Responsive | Replace the viewport table by the matrix classes L, P and the carousel mode (§4.2 and §11.4 of this document) |
| §19 Implementation | Add: build the grid and card container first |
| New | Add a section "Placement": the layout JSON of §9.1 |

Nothing else in the Duel specification changes: indicators, solid / hatched / dashed conventions, trend colours, three-tone stacked bars, efficiency chips and UI strings remain as specified there.

---

## 16. Product rule

**One uniform grid, a few well-designed card sizes, and a layout the coach cannot break during a match.**
Square 44-pt cells give every iPad the same structure; modules and variants keep each card readable; the lock protects the live screen.
