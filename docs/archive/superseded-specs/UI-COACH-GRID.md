# UI-COACH-GRID — Coach View: square-module grid and reusable cards (iPad)

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-GRID` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Superseded (2026-12-08): never built; the Duel became the player sheet in two columns (UI-PLAYER-CARD 4.15) and the Coach View stays fixed (REQ1, REQ2), so there is no module grid and no recomposition. Kept for history. |
| Version | 1.0 (spec version) |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-12-04 |
| Source of truth | None yet. The Coach View as built lays its pages out with responsive CSS (`coach.css`, `css/coach-home.css`), not on a module grid. Planned modules: section 7.4. |
| Related specs | UI-COACH-DUEL (reference screen, all examples; card content), UI-COACH-COMPARE (card content), [UI-COACH](../docs/specs/UI-COACH.md), [UI-COACH-HOME](../docs/specs/UI-COACH-HOME.md), [UI-COACH-LIVE](../docs/specs/UI-COACH-LIVE.md), [UI-COACH-PLAYERS](../docs/specs/UI-COACH-PLAYERS.md), [DOM-STATS](../docs/specs/DOM-STATS.md), [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md), [SYS-DESIGN](../docs/specs/SYS-DESIGN.md), [SYS-I18N](../docs/specs/SYS-I18N.md), [SYS-DATA](../docs/specs/SYS-DATA.md), [SYS-ARCH](../docs/specs/SYS-ARCH.md), SYS-SYNC (target, cross-device layouts) |

## 1. Purpose

A layout system for the Coach View screens designed for the iPad (mini, standard / Air 11″, Pro 11″, Air 13″,
Pro 13″), portrait and landscape: **square cells** grouped into **square 2 × 2 modules**, with a **minimum touch
size of 44 pt**, one matrix per orientation and a **limited set of card variants** instead of free resizing. It
replaces an earlier 12 × 12 proposal whose cells were rectangles of varying proportions and had to be redefined for
every orientation. The first screen built on it is « Duel de poste » (UI-COACH-DUEL).

Goals:

1. Give the screens built on the grid a **uniform, predictable layout** on all iPads, in portrait and landscape.
2. Let a coach receive **default screens** and, later, **recompose** them from reusable cards (a proposal that needs
   a decision, section 5.3).
3. Guarantee that every card stays **readable and touchable** at every size it can be given.
4. Keep the layout definition **independent of the physical device** (stored in grid units, never in pixels).

## 2. Scope

- In scope: the geometry of the grid (cell, module, matrix classes, available area), the card model (contract,
  variants, drop rules), the card catalogue and templates of « Duel de poste », presets, layout editing (proposal),
  layout record and validation, window changes (rotation, Split View, Slide Over, Stage Manager), narrow windows
  (carousel), readability and accessibility rules of the cards.
- Out of scope: the content of the cards, their indicators, colours and interactions (UI-COACH-DUEL,
  UI-COACH-COMPARE; indicator formulas DOM-STATS; thresholds DOM-THRESHOLDS); the existing pages of the Coach View,
  which keep their responsive layout (UI-COACH-HOME-04, UI-COACH-LIVE-01, UI-COACH-PLAYERS); the Spectator View;
  small cards and presets beyond the four Duel cards (they come with later screens); cross-device
  synchronisation itself (SYS-SYNC).

## 3. Definitions

Unit: **pt** is the CSS pixel of the web application (the official specs say « px »: SYS-DESIGN-04); the iPad window
sizes below are Apple's published point resolutions, which Safari reports as CSS pixels.

| Term | Definition |
|---|---|
| **Safe area** | The window rectangle available to the app after system insets (status bar, home indicator, multitasking chrome) |
| **Reserved zones** | Status bar, screen header and footer: fixed-height zones **outside** the grid |
| **Cell** | The smallest square of the grid; side `c`, never below 44 pt |
| **Gap** | Constant spacing `G = 8 pt` between cells (and therefore between modules) |
| **Module** | A 2 × 2-cell block; side `m = 2c + G`; the **snap unit** for cards |
| **Matrix** | The grid size, expressed in modules (for example 9 × 6) |
| **Card** | A self-contained, reusable panel occupying a rectangle of modules |
| **Variant** | A pre-designed size of a card (width × height in modules) with its content rules |
| **Template** | A named, pre-composed arrangement of cards on a matrix |
| **Slot** | A rectangle of modules in a template or a preset where a card may be placed |
| **Size class** | The size of a card in modules (width × height), given to the card with its size in points |
| **Position** | `S`, `OH`, `MB`, `OPP`, `L`, as in DOM-THRESHOLDS (the match document `role` is `SET`, `OH`, `MB`, `OPP`, `LIB`, SYS-JSON-07) |

## 4. Requirements

### 4.1 Principles

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-GRID-01` | A Coach View screen built on the grid (the first one is « Duel de poste », UI-COACH-DUEL) places its content as cards on the module grid; the existing pages keep their responsive layout. | Goal 1; scope decision to confirm (section 5.3) |
| `UI-COACH-GRID-02` | The grid cells are squares of side `c ≥ 44 pt`, separated by a gap of 8 pt. | Decision D1: uniform in both orientations; 44 pt is the usual minimum touch target on iPad (Apple HIG) |
| `UI-COACH-GRID-03` | A card is placed on **2 × 2-cell modules** (a module is also a square, side `m = 2c + G`); there is no 1-cell step. | Decision D2: a 1-cell step is too fine to hit reliably and multiplies untested combinations |
| `UI-COACH-GRID-04` | There is **one matrix per orientation class** (L and P, `UI-COACH-GRID-11`, `-12`), identical for every iPad model; only the cell size changes. | Decision D3: layouts are portable |
| `UI-COACH-GRID-05` | A layout is expressed in grid units (modules), never in pixels or points, and does not depend on the device. | Goal 4; decision D7 |
| `UI-COACH-GRID-06` | A card offers a small set of pre-designed size variants; it cannot be resized freely in v1. | Decision D4: each variant is designed and tested; avoids half-broken cards |
| `UI-COACH-GRID-07` | The content of a card depends on the card's actual size class, never on the device model. | Decision D5: works with Split View, Slide Over, Stage Manager and future devices |
| `UI-COACH-GRID-08` | The status bar, the screen header and the footer are outside the grid; their height is constant and independent of the layout. | Decision D8 |

### 4.2 Geometry

Constants and formulas are in section 6.1 to 6.3; reference results in section 6.4.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-GRID-09` | The available area is `UW = windowWidth − 2 × M` by `UH = windowHeight − R_status − R_header − R_footer` (section 6.1). | Product decision |
| `UI-COACH-GRID-10` | The window size and the status-bar reserve come from the actual safe area, not from the device model, so that Split View, Slide Over and Stage Manager windows are handled by the same algorithm. | Decision D5 |
| `UI-COACH-GRID-11` | Class **L** applies to a window in landscape (width ≥ height) at least 960 pt wide: 18 × 12 cells, matrix **9 × 6** modules. | Product decision; 18 columns need 960 pt (section 6.2) |
| `UI-COACH-GRID-12` | Class **P** applies to a window in portrait (height > width), and to a landscape-ratio window narrower than 960 pt (a Split View half, for example), at least 648 pt wide: 12 × 16 cells, matrix **6 × 8** modules. | Product decision; 12 columns need 648 pt (section 6.2) |
| `UI-COACH-GRID-13` | When the computed cell side is below 44 pt, the class is not usable in that window and the next one applies (L → P → carousel, `UI-COACH-GRID-51`). | `UI-COACH-GRID-02` |
| `UI-COACH-GRID-14` | The cell side is `c = min(cw, ch)` with `cw` and `ch` computed from the available area (section 6.2), so that cells are square. | Product decision |
| `UI-COACH-GRID-15` | The grid is centred in the available area: the unused margin on the long side is split evenly. | Product decision |
| `UI-COACH-GRID-16` | The cell side is rounded down to the nearest 0.5 pt. | Avoids blurry edges on non-integer scales |
| `UI-COACH-GRID-17` | A card of `n × k` modules measures `n × 2c + (2n − 1) × G` by `k × 2c + (2k − 1) × G`. | Geometry |
| `UI-COACH-GRID-18` | The inner padding of a card is 16 pt, and 24 pt when the card is at least 6 modules wide. | Product decision |
| `UI-COACH-GRID-19` | Every card has the same corner radius, 12 pt. | Visual consistency |
| `UI-COACH-GRID-20` | Until measured on devices, the reserves are `R_status` = 24 pt, `R_header` = 56 pt and `R_footer` = 32 pt (proposals, open point O1). | Assumptions from the reference mock-up |

### 4.3 Card model

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-GRID-21` | A card receives its size class (width × height in modules) and its actual size in points, and renders the variant that matches; it never reads the device model or the orientation. | Decision D5 |
| `UI-COACH-GRID-22` | A card never overflows: when its content does not fit, it drops lower-priority elements in the order of its `dropPriority`. | Card contract |
| `UI-COACH-GRID-23` | Every card type declares a contract: `cardType`, `title`, `sizes` (min, preferred, max), `variants`, `inputs`, `positions`, `dropPriority`, `minTextPt` (section 6.5). | Card contract |
| `UI-COACH-GRID-24` | `duelHero` (« Duel de poste », both players) is one card of minimum 6 × 1 modules, preferred 9 × 1 in landscape and 6 × 1 in portrait, with variants S 6 × 1 and L 9 × 1; it replaces the two earlier hero cards. | Product decision: with 9 columns, two equal hero cards cannot be symmetric (4.5 modules each) |
| `UI-COACH-GRID-25` | `faceToFace` (« Face à face », butterfly bars, mirrored staff guides, 8 trend sparklines) is a card of minimum 5 × 3 modules, preferred 6 × 3, with variants S 5 × 3, M 6 × 3 and L 9 × 3. | Catalogue (UI-COACH-DUEL); minimum is a proposal (O2) |
| `UI-COACH-GRID-26` | `zoneEfficiency` (« Où ils marquent », two top-view half-courts) is a card of minimum 3 × 3 modules, preferred 3 × 3 in landscape and 6 × 2 in portrait, with variants Tall 3 × 3 (courts stacked) and Wide 6 × 2 (courts side by side). | Catalogue (UI-COACH-DUEL) |
| `UI-COACH-GRID-27` | `attackUnderPressure` (« Attaque sous pression », two groups × two stacked bars + efficiency chips) is a card of minimum 6 × 2 modules, preferred 9 × 2 in landscape and 6 × 2 in portrait, with variants S 6 × 2 and L 9 × 2. | Catalogue (UI-COACH-DUEL); minimum is a proposal (O5) |
| `UI-COACH-GRID-28` | `duelHero` variant L (8 modules wide or more) shows the ghost jersey numbers, the position chips, the caption « DUEL DE POSTE » and the « VS » emblem. | Content adaptation |
| `UI-COACH-GRID-29` | `duelHero` variant S (6 to 7 modules wide) hides the ghost numbers and keeps the names, the badges and the « VS » emblem. | Content adaptation |
| `UI-COACH-GRID-30` | `faceToFace` variants M and L show the full butterfly, the « REPÈRE STAFF » labels, the ownership markers and the 8 sparklines with arrow and word. | Content adaptation |
| `UI-COACH-GRID-31` | `faceToFace` variant S (5 modules wide) narrows the central gutter and the row titles; the guide labels may be replaced by a single « REPÈRE STAFF » legend; the trend arrow and word are kept. | Content adaptation |
| `UI-COACH-GRID-32` | `zoneEfficiency` variant Tall stacks the two courts with the labels left of each court. | Content adaptation |
| `UI-COACH-GRID-33` | `zoneEfficiency` variant Wide puts the two courts side by side with the labels above each court. | Content adaptation |
| `UI-COACH-GRID-34` | `attackUnderPressure` variant L (9 modules wide) shows both groups side by side, with the caption and the neutral legend in the header row. | Content adaptation |
| `UI-COACH-GRID-35` | `attackUnderPressure` variant S (6 modules wide) shows both groups side by side with narrower bars, without the caption (title and legend only), and « n = … » below each badge. | Content adaptation |
| `UI-COACH-GRID-36` | Player identity colours, trend colours and the solid / hatched / dashed conventions are the same in every variant (UI-COACH-DUEL); a player's role colour is the SYS-DESIGN-02 colour. | Consistency |
| `UI-COACH-GRID-37` | The meaning of every indicator and the reference scale are the same in every variant; the indicators are those of DOM-STATS and the performance thresholds those of DOM-THRESHOLDS, referenced, not redefined. | DOM-STATS, DOM-THRESHOLDS |
| `UI-COACH-GRID-38` | A trend is always shown with an arrow **and** a word, in every variant. | SYS-DESIGN-08 (never colour alone) |
| `UI-COACH-GRID-39` | A low sample is always marked by the tag « Échantillon faible » in every variant; the sample thresholds are those of UI-COACH-DUEL, which keep to DOM-THRESHOLDS-10. | DOM-THRESHOLDS-10 (« échantillon faible ») |
| `UI-COACH-GRID-40` | The cards take their colours from the Coach View tokens (`--cv-*`) and the role palette (`--role-*`) and render in the four themes Nuit, Carbone, Clair and Intense; a colour that has no token is a proposal that needs a SYS-DESIGN update. | SYS-DESIGN-02, -09; added when aligning this draft |

### 4.4 Templates and presets

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-GRID-41` | Cards are placed with 1-based module coordinates: `col`, `row` (top-left) and `w`, `h` (span in modules). | Product decision |
| `UI-COACH-GRID-42` | The « Duel de poste » template for class L (9 × 6) places `duelHero` 9 × 1 at (1, 1), `faceToFace` 6 × 3 at (1, 2), `zoneEfficiency` 3 × 3 at (7, 2) and `attackUnderPressure` 9 × 2 at (1, 5) (section 7.2). | Product decision |
| `UI-COACH-GRID-43` | The « Duel de poste » template for class P (6 × 8) places `duelHero` 6 × 1 at (1, 1), `faceToFace` 6 × 3 at (1, 2), `zoneEfficiency` Wide 6 × 2 at (1, 5) and `attackUnderPressure` S 6 × 2 at (1, 7) (section 7.3). | Product decision |
| `UI-COACH-GRID-44` | Each template fills its matrix with no overlap and no gap. | Product decision |
| `UI-COACH-GRID-45` | A preset divides the matrix into equal slots (section 6.7); a slot only offers the cards whose minimum size fits it. Presets serve the free composition of `UI-COACH-GRID-65`. | Product decision (v2) |

### 4.5 Window changes

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-GRID-46` | A rotation switches the matrix class (L ↔ P), loads the layout for the new class and animates for at most 250 ms. | Product decision |
| `UI-COACH-GRID-47` | A resize (Split View, Slide Over, Stage Manager) recomputes the available area and the class; a width change that crosses 960 pt or 648 pt switches class. | `UI-COACH-GRID-10` |
| `UI-COACH-GRID-48` | A class change happens only when the width crosses the threshold by at least 16 pt (hysteresis), to avoid flicker during an interactive resize. | Product decision |
| `UI-COACH-GRID-49` | Switching class never alters the saved layouts; when no layout exists for the new class, the template is used, also during a live match. | Product decision |
| `UI-COACH-GRID-50` | No data or selection (players, period, open panels) is lost during a class change. | Product decision |
| `UI-COACH-GRID-51` | In a window narrower than 648 pt the grid is not used: the screen shows one card at a time, full width, in template order, with a page indicator; the cards use their S variant (or their narrowest) and may scroll vertically. | SYS-DESIGN-05 (no horizontal scroll down to 360 px); open point O7 |
| `UI-COACH-GRID-52` | The carousel is available for live use, not for editing. | Product decision |
| `UI-COACH-GRID-53` | Position and size animations are disabled when the system asks for reduced motion (`prefers-reduced-motion: reduce`). | SYS-DESIGN-06 |

### 4.6 Readability, touch targets and accessibility

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-GRID-54` | A card is valid at a size only if all its mandatory elements are legible and touchable at that size on the iPad mini in landscape, the binding case. | Product decision |
| `UI-COACH-GRID-55` | Numeric values and primary labels are at least 14 pt; secondary labels, trend words, tags and legend text are at least 11 pt. | Product decision (proposal: differs from the 13 px of UI-COACH-HOME-17, which applies to the home screen, section 5.2) |
| `UI-COACH-GRID-56` | An element that cannot reach 11 pt at the card's size is dropped following the card's `dropPriority`; text is never shrunk below 11 pt. | `UI-COACH-GRID-22` |
| `UI-COACH-GRID-57` | Every interactive element of a card (bars, sparklines, zones, chips, tags, handles) has a hit area of at least 44 × 44 pt, extended with transparent padding when the visual is smaller. | SYS-DESIGN-04; Apple HIG 44 pt |
| `UI-COACH-GRID-58` | The screen-reader order follows the template order (`duelHero`, `faceToFace`, `zoneEfficiency`, `attackUnderPressure`); within a card it follows the card's own specification. | Accessibility |

### 4.7 Layout editing (proposal, to confirm against REQ1 and REQ2)

Every requirement of this sub-section is a **proposal that re-introduces user configuration of the Coach View**,
removed by REQ1 and REQ2 (UI-COACH-02, UI-COACH-HOME-18). It applies only when the decision of section 5.3 (D-REQ) is
confirmed; otherwise the screens use their shipped templates and the layout is never written.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-GRID-59` | Layout editing is allowed in mode « Préparation »: before or between matches, on a replay or a loaded JSON, or on a live match that is `paused` (UI-LIBRARY) after an explicit action; the data may be simulated or the last values. | Decision D6; open point O9 for the mode name |
| `UI-COACH-GRID-60` | In mode « Match en direct » the layout is locked: no drag, no resize, no card change. | Decision D6: prevents accidental moves during play |
| `UI-COACH-GRID-61` | The lock is the default whenever a match is live; unlocking requires an explicit action and a confirmation. | Decision D6 |
| `UI-COACH-GRID-62` | A visible lock indicator is shown in the screen header during a live match. | Decision D6 |
| `UI-COACH-GRID-63` | In v1 the coach picks a template (for example « Duel de poste — Pointus ») and, per card, a variant (S / M / L) among those that fit the template; there is no drag-and-drop. | Product decision (v1) |
| `UI-COACH-GRID-64` | The coach may hide an optional card (not `duelHero`); the freed modules stay empty, with no auto-expansion. | Product decision (v1) |
| `UI-COACH-GRID-65` | In v2 the grid with numbered module coordinates is displayed in edit mode and a card moves and resizes by modules. | Product decision (v2) |
| `UI-COACH-GRID-66` | A move or resize that takes the card out of the matrix is refused with the message « La carte sortirait de la grille. »; nothing is applied silently. | Product decision (v2) |
| `UI-COACH-GRID-67` | A move or resize that overlaps another card is refused with « La carte chevaucherait une autre carte. ». | Product decision (v2) |
| `UI-COACH-GRID-68` | A width or height below the card minimum is refused with « Taille minimale : {w} × {h} modules. ». | Product decision (v2) |
| `UI-COACH-GRID-69` | A size that is not one of the card's variants (when variants are enforced) is refused with « Cette taille n’est pas disponible pour cette carte. ». | Product decision (v2) |
| `UI-COACH-GRID-70` | Empty rectangles are shown with a dashed outline; tapping one lists the compatible cards (those whose minimum fits) and the incompatible ones with the reason. | Product decision (v2) |
| `UI-COACH-GRID-71` | Undo and redo cover the last 20 actions. | Product decision (v2) |
| `UI-COACH-GRID-72` | A « reset to template » button restores the shipped template. | Product decision (v2) |
| `UI-COACH-GRID-73` | With a hardware keyboard, the arrow keys move the selected card by one module and Shift + arrows resize it by one module. | Product decision (v2) |
| `UI-COACH-GRID-74` | By touch, a drag handle on the card header moves the card and a resize handle at its bottom-right corner resizes it. | Product decision (v2) |
| `UI-COACH-GRID-75` | Handles and buttons in edit mode are at least 44 × 44 pt, extending beyond the visible icon if needed; the module borders (gap = 8 pt) are never the only affordance for resizing. | SYS-DESIGN-04; Apple HIG 44 pt |
| `UI-COACH-GRID-76` | Editing is possible without precise dragging: move and resize arrow buttons are available in edit mode, with spoken feedback such as « Face à face, colonne 1, ligne 2, 6 par 3 modules ». | Accessibility |

### 4.8 Persistence and validation (applies when `UI-COACH-GRID-59` to `-76` are confirmed)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-GRID-77` | A layout is stored as a record in modules (section 6.8), one per matrix class (`L`, `P`), per screen and per position. | Decision D7 |
| `UI-COACH-GRID-78` | Layout records are stored on the device in one new versioned key, `volleyLive.coachLayouts.v1`, defined in `VolleyDomain.STORAGE` and added to SYS-DATA 6.1. | SYS-DATA-02, SYS-ARCH-11 |
| `UI-COACH-GRID-79` | Layout records are synchronised across the devices of the same team: a layout defined on an iPad Pro 13″ is valid on an iPad mini. | Decision D7; depends on SYS-SYNC, contradicts SYS-DATA-01 until then (section 5.2) |
| `UI-COACH-GRID-80` | `schemaVersion` allows migrations; a card type unknown to the catalogue is replaced by an empty slot with a notice. | Product decision |
| `UI-COACH-GRID-81` | The default layouts (templates) are shipped with the app and cannot be deleted; the coach edits a copy. | Product decision |
| `UI-COACH-GRID-82` | On load, a layout is validated against the current catalogue: each card fits inside the matrix, no overlap, each size is at least the card minimum, each variant exists. | Product decision |
| `UI-COACH-GRID-83` | When validation fails, the template of the same scope is used and the coach is informed in mode « Préparation » only, never during a live match. | Product decision |

## 5. States, errors and edge cases

### 5.1 Situations

| Situation | Behaviour |
|---|---|
| Window narrower than 648 pt | Carousel (`UI-COACH-GRID-51`), not editable (`UI-COACH-GRID-52`). |
| Cell would be below 44 pt in class L, then in class P | Falls back L → P → carousel (`UI-COACH-GRID-13`). |
| Content does not fit a card | The card drops elements by `dropPriority`, never below 11 pt (`UI-COACH-GRID-22`, `-56`). |
| Rotation or resize while a live match is shown | New class, layout or template of that class, selections kept (`UI-COACH-GRID-49`, `-50`). |
| No layout stored for the class | The shipped template is used (`UI-COACH-GRID-49`). |
| Stored layout invalid or outdated | The template of the same scope is used, without a crash (`UI-COACH-GRID-82`, `-83`). |
| Unknown card type in a stored layout | Empty slot with a notice in « Préparation » (`UI-COACH-GRID-80`). |
| Invalid edit | Refused with its message, nothing applied (`UI-COACH-GRID-66` to `-69`). |
| Edit attempted during a live match | Impossible: layout locked (`UI-COACH-GRID-60`). |
| No match loaded | The screen shows its empty variant (UI-COACH-15) inside the grid; no demonstration data. |

### 5.2 Impact on official specs

To apply to the official specs when this draft is implemented. Everything not listed below is consistent with them.

| Official spec | Requirement | Change |
|---|---|---|
| UI-COACH | UI-COACH-02, UI-COACH-04, section 6 | A new page (« Duel de poste ») adds a tab (the bar is fixed: UI-COACH-DUEL decides). If section 4.7 is confirmed, the Coach View also writes layouts (`volleyLive.coachLayouts.v1`): UI-COACH §6 « writes only `volleyAnalysis.*` session keys » and UI-COACH-04 are updated (the active match is still never written, SYS-ARCH-07). |
| UI-COACH-HOME | UI-COACH-HOME-03, -04, -17, -18 | A card for the new page is added in the fixed order (-03). The grid does not apply to the home screen, which keeps its 4 / 2 / 1 columns above 1000 px and 560 px (-04). Text minimum: 13 px on the home screen, 11 pt for the secondary labels of the cards (-17, `UI-COACH-GRID-55`). **Editing (section 4.7) contradicts -18** (no configurator, no profile, no recomposable screen) unless REQ1 is reopened. |
| SYS-DATA | SYS-DATA-01, -02, 6.1 | New key `volleyLive.coachLayouts.v1`. Synchronisation across devices (`UI-COACH-GRID-79`) is a network exchange: it needs SYS-SYNC, as SYS-DATA-01 says nothing leaves the device. The key must not reuse the removed keys `coachViewProfile`, `coachProfiles`, `coachSession`, `coachInsightsLog` (deleted on load, UI-COACH-HOME-18). |
| SYS-ARCH | SYS-ARCH-05, -09, -11, 7.1, 7.2 | Two new Coach modules (section 7.4) in the load order, in `VolleyCoachParts`; the pure geometry module is unit-tested in Node (SYS-ARCH-09); the storage key is defined in `VolleyDomain`. |
| SYS-DESIGN | SYS-DESIGN-04, -05, known gap | The grid adds two breakpoints to the list of the known gap, 648 pt and 960 pt; the 44 pt target is SYS-DESIGN-04 (CSS px). Any colour or spacing token that has no `--cv-*` equivalent needs a SYS-DESIGN update. |
| SYS-I18N | SYS-I18N-04 | New keys `coachGrid.*` in `fr.js` and `en.js` (section 8). |
| UI-COACH-LIVE, UI-COACH-PLAYERS | UI-COACH-LIVE-01, UI-COACH-PLAYERS-01 to -06 | Not changed and not superseded: LIVE COURT, PLAYER FOCUS and « Joueurs » keep their layout; the grid only serves the new screens. |

Differences with the position names of the working document: the card contract lists the positions as `OPP`, `OH`,
`MB`, `S`, `L` (DOM-THRESHOLDS); the former names `OPPOSITE`, `OUTSIDE_HITTER`, `MIDDLE_BLOCKER`, `SETTER`, `LIBERO`
are not used.

### 5.3 Decisions to confirm

| # | Decision | Why it needs confirming |
|---|---|---|
| D-REQ | Keep layout editing (v1 template and variant chooser, v2 free composition, `UI-COACH-GRID-59` to `-83`) | REQ1 removed all Coach advanced configuration and user-recomposable screens, REQ2 the « Analyse » page (UI-COACH-02, UI-COACH-HOME-18: fixed tab bar, fixed content and layout, no user configuration). Without confirmation, only 4.1 to 4.6 apply and nothing is stored. |
| D-SCOPE | The grid serves only the new screens; the existing pages keep their layout | Goal 1 of the working document (« every Coach View screen ») would otherwise need LIVE COURT, PLAYER FOCUS, « Joueurs » and the home screen to be rebuilt on the grid. |
| D-SYNC | Cross-device layouts (`UI-COACH-GRID-79`) | Needs SYS-SYNC; until then layouts stay on the device (SYS-DATA-01). |
| D-TEXT | 11 pt minimum for secondary labels (`UI-COACH-GRID-55`) | UI-COACH-HOME-17 requires 13 px outside the snapshots on the home screen. |

### 5.4 Open points

| # | Topic | Baseline | To decide |
|---|---|---|---|
| O1 | Reserve heights (status, header, footer) | 24 / 56 / 32 pt (assumptions) | Measure on real devices and from the actual safe area |
| O2 | `faceToFace` at 6 × 3 on iPad mini landscape | 312 pt high, about 5 % less than the reference content | Test on device; otherwise raise the minimum to 6 × 4 |
| O3 | Column split of the Duel template | 6 / 3 modules (≈ 67 / 33 %); reference visual ≈ 63 / 37 % | Accept, or use 5 / 4 modules (≈ 56 / 44 %) |
| O4 | 4 × 2 pattern (earlier idea) | Not possible with 9 modules wide; closest are 3 × 2 (six slots) and 3 × 3 (nine slots) | Accept 3 × 2 / 3 × 3, or use a different landscape width |
| O5 | `attackUnderPressure` S in portrait | 712 × 232 pt on iPad mini, caption dropped | Validate the legibility of side-by-side groups at 6 × 2 |
| O6 | iPad mini landscape unused margin | 13.5 % on the long axis | Accept, or enlarge the landscape matrix for this device |
| O7 | Carousel mode | Below 648 pt | Confirm whether this mode is needed for v1 |
| O8 | Real window height | The iPad mini browser test viewport is 1133 × 724 (`tests/coach/test_coach_consistency.py`): with the reserves of `UI-COACH-GRID-20`, `ch` = 43.7 pt < 44 and class P gives 30.8 pt, so the carousel would apply; the table of section 6.4 assumes a 744 pt high window. | Set the reserves from the real header and tab bar of the Coach View, or relax the grid, before freezing the matrices |
| O9 | Mode names | « Préparation » is also the name of the write workspace « PRÉPARATION & SAISIE » (UI-HOME-02), where the official data is written; the Coach View is a read workspace (« ANALYSE & CONSULTATION ») | Keep « Préparation » / « Match en direct » or choose names that do not collide |

Proportions of the Duel landscape template: 1 / 3 / 2 rows ≈ 17 % / 50 % / 33 % of the grid height, against
16 % / 49 % / 30 % in the validated visual; columns 6 / 3 ≈ 67 % / 33 % against ≈ 63 % / 37 % (O3).

### 5.5 Changes to apply to UI-COACH-DUEL

The Duel specification described its screen on a 1536 × 1024 reference canvas (v1.0). To align it with the grid
(v1.1):

| Section of UI-COACH-DUEL | Change |
|---|---|
| Screen anatomy | Add: regions B–E are cards placed on the module grid (sections 7.2 and 7.3 of this spec). Pixel values remain illustrative. |
| Region inventory | Region B (two hero cards) becomes **one** card `duelHero`; C = `faceToFace`; D = `zoneEfficiency`; E = `attackUnderPressure`. |
| Region rules | Replace « C ≈ 58 % / D ≈ 42 % » with the 6 / 3 module split (≈ 67 / 33 %) and the 1 / 3 / 2 row split. |
| Hero cards | Both players are rendered inside `duelHero`, symmetric, with the ghost numbers shown only from 8 modules of width. |
| Responsive | Replace the viewport table by the matrix classes L, P and the carousel mode (`UI-COACH-GRID-11`, `-12`, `-51`). |
| Implementation | Add: build the grid and the card container first. |
| New | Add a section « Placement »: the layout record of section 6.8. |

## 6. Data

### 6.1 Constants

| Constant | Value | Note |
|---|---:|---|
| Minimum cell side `c_min` | **44 pt** | Hard limit |
| Gap `G` | **8 pt** | Between all cells and modules |
| Outer margin `M` | **16 pt** | Left and right (top and bottom are given by the reserved zones) |
| Status-bar reserve `R_status` | **24 pt** | Assumption: read from the real safe area in production |
| Header reserve `R_header` | **56 pt** | Assumption: screen header, outside the grid |
| Footer reserve `R_footer` | **32 pt** | Assumption: footer, outside the grid |
| Card padding | **16 pt** (24 pt when the card is ≥ 6 modules wide) | Inside each card |
| Card corner radius | **12 pt** | Same for all cards |
| Minimum text size | **11 pt** | `UI-COACH-GRID-55` |

The three reserve values are **proposals** taken from the reference mock-up and must be validated on real devices (O1).

### 6.2 Formulas

Available area (`UI-COACH-GRID-09`):

```text
UW = windowWidth  − 2 × M
UH = windowHeight − R_status − R_header − R_footer
```

Matrix classes (`UI-COACH-GRID-11`, `-12`):

| Class | Orientation (window) | Cells | **Matrix (modules)** | Typical use |
|---|---|---|---|---|
| **L** | Landscape (width ≥ height) and `windowWidth ≥ 960 pt` | 18 × 12 | **9 × 6** | Full-screen iPad landscape |
| **P** | Portrait (height > width) and `windowWidth ≥ 648 pt` | 12 × 16 | **6 × 8** | Full-screen iPad portrait |
| **—** | `windowWidth < 648 pt` | — | **Not supported by the grid** | Carousel (`UI-COACH-GRID-51`) |

The thresholds follow from the 44 pt minimum:

```text
18 columns need  18×44 + 17×8 + 2×16 = 960 pt of width
12 columns need  12×44 + 11×8 + 2×16 = 648 pt of width
```

A window in landscape ratio but narrower than 960 pt (for example a Split View half) uses class P, as long as it is
at least 648 pt wide.

Cell size, grid position and module (`UI-COACH-GRID-14`, `-15`, `-16`):

```text
cw   = (UW − (cols − 1) × G) / cols
ch   = (UH − (rows − 1) × G) / rows
c    = min(cw, ch)                              // square cells, then rounded down to 0.5 pt
gridW = cols × c + (cols − 1) × G
gridH = rows × c + (rows − 1) × G
originX = M + (UW − gridW) / 2                  // grid is centred in the available area
originY = R_status + R_header + (UH − gridH) / 2
m    = 2c + G                                    // module side
```

If `c < 44 pt`, the class is not usable in that window: fall back to the next class (L → P → carousel).

Size of a card in points (`UI-COACH-GRID-17`):

```text
width(nModulesWide)  = nModulesWide  × 2c + (2 × nModulesWide  − 1) × G
height(nModulesHigh) = nModulesHigh × 2c + (2 × nModulesHigh − 1) × G
```

### 6.3 Window sizes

Window sizes (points) taken from Apple's published resolutions: iPad mini 744 × 1133, iPad / Air 11″ 820 × 1180,
Pro 11″ 834 × 1210, Air 13″ 1024 × 1366, Pro 13″ 1032 × 1376 (full screen, no browser chrome).

### 6.4 Reference results on the iPad family

Computed with the reserves of `UI-COACH-GRID-20` and before the 0.5 pt rounding; on the five devices both
orientations match this table within ±0.5 pt.

| Device | Landscape: cell → module | Unused | Portrait: cell → module | Unused |
|---|---|---:|---|---:|
| iPad mini | 45.3 pt → 98.7 pt | 13.5 % | 52.0 pt → 112.0 pt | 6.8 % |
| iPad / Air 11″ | 51.7 pt → 111.3 pt | 7.1 % | 58.3 pt → 124.7 pt | 1.4 % |
| iPad Pro 11″ | 52.8 pt → 113.7 pt | 7.7 % | 59.5 pt → 127.0 pt | 2.4 % |
| iPad Air 13″ | 66.6 pt → 141.1 pt | 2.8 % | 70.9 pt → 149.8 pt | 5.4 % |
| iPad Pro 13″ | 67.1 pt → 142.2 pt | 2.9 % | 71.5 pt → 151.0 pt | 5.4 % |

- The **smallest cell is 45.3 pt** (iPad mini, landscape): the 44 pt minimum holds on every device (see O8 for the
  browser window height).
- The **iPad mini in landscape is the binding constraint**: every card variant is validated at its sizes first.
- « Unused » is the share of the available area left outside the centred grid on the long axis; it stays under 8 %
  except on iPad mini landscape (13.5 %, O6).

Card sizes on the iPad mini (the tightest case):

| Card size (modules) | Landscape | Portrait |
|---|---|---|
| 9 × 1 | 952 × 99 pt | 1 072 × 112 pt (not used: portrait is 6 wide) |
| 6 × 3 | 632 × 312 pt | 712 × 352 pt |
| 3 × 3 | 312 × 312 pt | 352 × 352 pt |
| 9 × 2 | 952 × 205 pt | — |
| 6 × 2 | 632 × 205 pt | 712 × 232 pt |
| 6 × 1 | 632 × 99 pt | 712 × 112 pt |

Risk to verify first (O2): the reference mock-up fits the content of `faceToFace` in about 330 pt of height; on the
iPad mini in landscape a 6 × 3 card is 632 × 312 pt, roughly 5 % less. The content must be scaled by about 0.95 or
lose its lowest-priority elements. If it does not fit while keeping 11 pt text, the options are: raise the minimum to
6 × 4 (and re-balance the template), or reduce the row height inside the card.

### 6.5 Card contract

Every card type declares (`UI-COACH-GRID-23`), for example:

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
  "positions": ["OPP", "OH", "MB", "S", "L"],
  "dropPriority": ["guideLabels", "rowSubtitles", "sparklineMarkers"],
  "minTextPt": 11
}
```

`position` takes the DOM-THRESHOLDS codes; `period` is the Coach View period of DOM-STATS-08.

### 6.6 Catalogue of « Duel de poste » (v1)

Sizes are in modules (width × height). The **minimum sizes are proposals** based on the reference mock-up and must be
confirmed on the iPad mini (`UI-COACH-GRID-54`, O2, O5).

| Card ID | Title | Min | Preferred | Variants | Notes |
|---|---|---:|---:|---|---|
| `duelHero` | Duel de poste (both players) | 6 × 1 | 9 × 1 (landscape), 6 × 1 (portrait) | S 6 × 1, L 9 × 1 | One card holding both players; replaces the two earlier hero cards |
| `faceToFace` | Face à face | 5 × 3 | 6 × 3 | S 5 × 3, M 6 × 3, L 9 × 3 | Butterfly bars, mirrored staff guides, 8 trend sparklines |
| `zoneEfficiency` | Où ils marquent | 3 × 3 | 3 × 3 (landscape), 6 × 2 (portrait) | Tall 3 × 3 (courts stacked), Wide 6 × 2 (courts side by side) | Two top-view half-courts |
| `attackUnderPressure` | Attaque sous pression | 6 × 2 | 9 × 2 (landscape), 6 × 2 (portrait) | S 6 × 2, L 9 × 2 | Two groups × two stacked bars + efficiency chips |

### 6.7 Presets (slot patterns, for v2 free composition)

Presets divide the matrix into equal slots (`UI-COACH-GRID-45`).

| Matrix | Preset | Slot size (modules) | Slots |
|---|---|---|---:|
| L (9 × 6) | **3 × 2** | 3 × 3 | 6 |
| L (9 × 6) | **3 × 3** | 3 × 2 | 9 |
| L (9 × 6) | **1 × 2** | 9 × 3 | 2 |
| P (6 × 8) | **2 × 2** | 3 × 4 | 4 |
| P (6 × 8) | **2 × 4** | 3 × 2 | 8 |
| P (6 × 8) | **1 × 4** | 6 × 2 | 4 |

The v1 catalogue has only four card types; presets become useful once smaller cards exist (single-metric trend,
single-player summary, zone map for one player), which are out of scope here. A 4 × 2 pattern is not available (O4).

### 6.8 Layout record

Layouts are stored in modules, independent of the device (`UI-COACH-GRID-77`, key `volleyLive.coachLayouts.v1`,
`UI-COACH-GRID-78`). Document formats: SYS-DATA and SYS-JSON are not changed; a layout is not match data.

```json
{
  "layoutId": "duel-opposite",
  "schemaVersion": 1,
  "scope": { "teamId": "team-1", "screen": "DUEL", "position": "OPP" },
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

Note: in this example, `zoneEfficiency` at `col` 7 with `w` 3 spans columns 7 to 9 and `attackUnderPressure` at `row` 5
with `h` 2 spans rows 5 to 6, as in section 7.2.

## 7. Interface

### 7.1 Principle

The screen is a header and footer of constant height around a centred grid of cards. The picture below is the
mock-up of the earlier working version (two hero cards of 9 × 2 cells, matrix of 18 × 12 cells on an iPad Air 11″
in landscape: cell 51.7 pt, unused margin 7.1 %, reserves 24 + 56 + 32 pt, margin 16 pt, gap 8 pt); it illustrates
the geometry only: the hero is now one card (`UI-COACH-GRID-24`).

![Square-cell grid mock-up (earlier two-hero version)](UI-COACH-GRID.png)

### 7.2 « Duel de poste » template, landscape (class L, 9 × 6)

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

### 7.3 « Duel de poste » template, portrait (class P, 6 × 8)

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

### 7.4 Planned modules

Names are indicative, to be fixed on implementation:

| Module | Role |
|---|---|
| `js/coach-grid-model.js` | Pure functions without DOM, unit-tested in Node (SYS-ARCH-09): window → class, cell, module, origin (hysteresis included); card size in points; layout validation against the catalogue; undo / redo stack |
| `js/coach-grid.js` | Grid container and card container (size class and points → variant, drop rules), carousel, edit mode (proposal), in the `VolleyCoachParts` namespace (SYS-ARCH-05) |
| `coach.css` or a new `css/coach-grid.css` | Layout with `--cv-*` tokens |

Each module names its spec in its header comment: `Spec: docs/specs/UI-COACH-GRID.md`.

### 7.5 Edit mode (proposal, section 4.7)

| Mode | When | Layout editing | Data |
|---|---|---|---|
| **Préparation** | Before or between matches, or live match **paused** by explicit action | Allowed | Live data may be simulated or last values |
| **Match en direct** | Live match | **Locked** (no drag, no resize, no card change) | Live |

Messages of the refused actions: `UI-COACH-GRID-66` to `-69`.

## 8. Accessibility and language

- Reading order: `UI-COACH-GRID-58`. Hit areas: `UI-COACH-GRID-57`, `-75`. Text sizes: `UI-COACH-GRID-55`, `-56`.
  Reduced motion: `UI-COACH-GRID-53`. Never colour alone: `UI-COACH-GRID-38` (SYS-DESIGN-08).
- Cards and the carousel page indicator have an accessible name (the card title) and are screen-reader friendly; the
  spoken feedback of an edit (`UI-COACH-GRID-76`) is announced through a live region.
- Texts come from the dictionaries (SYS-I18N): French is the default, every key exists in `fr.js` and `en.js`
  (SYS-I18N-04). Key prefix `coachGrid.*` for the grid (messages of `UI-COACH-GRID-66` to `-69`, lock indicator, modes
  « Préparation » and « Match en direct », carousel indicator, spoken feedback, reset); the card texts keep the keys
  of their own spec (UI-COACH-DUEL). The messages above are the exact French strings, with the `{w}` and `{h}`
  placeholders of `VolleyI18n.t`.
- Terms kept in English as in SYS-I18N-08: product names and statistic codes; the Duel card titles are French
  (« Face à face », « Où ils marquent », « Attaque sous pression »).

## 9. Acceptance and traceability

Nothing is implemented: every test below is **planned** (none exists yet), in the existing layout of `tests/`
(`tests/unit/` for pure modules, `tests/coach/` for browser tests, SYS-QA-01, -03).

| Requirement | Verified by |
|---|---|
| `UI-COACH-GRID-02`, `-03`, `-09`, `-10`, `-14` to `-17` | `tests/unit/coach-grid-model.test.js` (cells square and ≥ 44 pt, gap 8 pt, module = 2c + G, area from the window, grid centred, rounding to 0.5 pt, card size formulas, the five device sizes of section 6.4 within ±0.5 pt); `tests/coach/test_coach_grid.py::test_cells_are_square_44pt_with_8pt_gaps_and_the_grid_is_centred` |
| `UI-COACH-GRID-04`, `-11` to `-13` | `tests/unit/coach-grid-model.test.js` (class L at 960 pt, class P at 648 pt, landscape-ratio window narrower than 960 pt, fallback L → P → carousel when c < 44) |
| `UI-COACH-GRID-01`, `-05`, `-06`, `-07`, `-08` | `tests/coach/test_coach_grid.py::test_duel_screen_is_built_on_the_grid_and_existing_pages_are_unchanged`, `::test_header_and_footer_stay_outside_the_grid`; manual: the card content changes with its size class, not with the device (resize a Split View window) |
| `UI-COACH-GRID-18`, `-19` | `tests/coach/test_coach_grid.py::test_card_padding_and_corner_radius` |
| `UI-COACH-GRID-20` | Manual: measure header, footer and safe area on the five devices (O1, O8) |
| `UI-COACH-GRID-21` to `-23` | `tests/coach/test_coach_grid.py::test_card_gets_its_size_class_and_never_overflows`, `::test_dropped_elements_follow_drop_priority`; `tests/unit/coach-grid-model.test.js` (contract fields of every catalogue card) |
| `UI-COACH-GRID-24` to `-27` | `tests/unit/coach-grid-model.test.js` (catalogue: minimum, preferred and variants of the four cards); `tests/coach/test_coach_grid.py::test_duel_hero_is_one_card_with_both_players` |
| `UI-COACH-GRID-28` to `-35` | `tests/coach/test_coach_grid.py::test_card_content_follows_the_variant` (each variant at its size on an iPad mini viewport) |
| `UI-COACH-GRID-36` to `-39` | `tests/coach/test_coach_grid.py::test_mandatory_elements_in_every_variant` (trend arrow and word, « Échantillon faible »); manual: colours and hatching against UI-COACH-DUEL in the four themes |
| `UI-COACH-GRID-40` | `tests/coach/test_coach_grid.py::test_cards_follow_the_four_themes`; `tests/unit/themes.test.js` (tokens used) |
| `UI-COACH-GRID-41` to `-44` | `tests/unit/coach-grid-model.test.js` (both templates tile their matrix with no overlap and no gap); `tests/coach/test_coach_grid.py::test_duel_templates_match_their_coordinates` |
| `UI-COACH-GRID-45` | `tests/unit/coach-grid-model.test.js` (presets of section 6.7 and the cards offered per slot) |
| `UI-COACH-GRID-46`, `-49`, `-50` | `tests/coach/test_coach_grid.py::test_rotation_switches_class_and_keeps_players_period_and_selection` (animation ≤ 250 ms: manual on the iPad) |
| `UI-COACH-GRID-47`, `-48` | `tests/unit/coach-grid-model.test.js` (hysteresis of 16 pt around 960 and 648 pt); manual: Split View and Stage Manager resize on the iPad Air 11″ and iPad Pro 11″ |
| `UI-COACH-GRID-51`, `-52` | `tests/coach/test_coach_grid.py::test_narrow_window_uses_the_carousel_without_editing` |
| `UI-COACH-GRID-53` | `tests/coach/test_coach_grid.py::test_reduced_motion_disables_grid_animations` |
| `UI-COACH-GRID-54` to `-57` | `tests/coach/test_coach_grid.py::test_variants_fit_the_ipad_mini_with_11pt_text_and_44pt_targets` (every variant at the sizes of section 6.4, iPad mini landscape and portrait); manual: the same on a real iPad mini (O2, O5) |
| `UI-COACH-GRID-58` | `tests/coach/test_coach_grid.py::test_reading_order_follows_the_template`; manual: VoiceOver on the iPad |
| `UI-COACH-GRID-59` to `-62` | `tests/coach/test_coach_grid_edit.py::test_layout_is_locked_during_a_live_match_and_unlocked_with_confirmation` |
| `UI-COACH-GRID-63`, `-64` | `tests/coach/test_coach_grid_edit.py::test_template_and_variant_chooser_and_hidden_optional_card` |
| `UI-COACH-GRID-65`, `-70`, `-74` | `tests/coach/test_coach_grid_edit.py::test_cards_move_and_resize_by_modules_and_empty_slots_list_compatible_cards` |
| `UI-COACH-GRID-66` to `-69` | `tests/coach/test_coach_grid_edit.py::test_invalid_actions_are_refused_with_their_message`; `tests/unit/i18n.test.js` (both dictionaries have the keys) |
| `UI-COACH-GRID-71`, `-72` | `tests/unit/coach-grid-model.test.js` (undo / redo of 20 actions restores the exact layout, reset to template) |
| `UI-COACH-GRID-73`, `-75`, `-76` | `tests/coach/test_coach_grid_edit.py::test_keyboard_move_resize_44pt_handles_and_spoken_feedback` |
| `UI-COACH-GRID-77` to `-79`, `-81` | `tests/unit/coach-grid-layout.test.js` (record format, one record per class, screen and position, key `volleyLive.coachLayouts.v1` in `VolleyDomain.STORAGE`, default layouts not deletable); `-79`: manual after SYS-SYNC (layout saved on one device used on another) |
| `UI-COACH-GRID-80`, `-82`, `-83` | `tests/unit/coach-grid-layout.test.js` (validation, migration, unknown card type, fallback to the template); `tests/coach/test_coach_grid_edit.py::test_invalid_stored_layout_falls_back_without_crash_and_notice_only_in_preparation` |
| Device matrix (all) | Manual on real devices: iPad mini landscape and portrait full screen; iPad / Air 11″ landscape and portrait full screen, Split View 50/50; Pro 11″ landscape, Stage Manager resized window; Air 13″ and Pro 13″ landscape and portrait full screen |

Acceptance criteria, as in the working document:

- Geometry: every cell is a square ≥ 44 pt, gaps are exactly 8 pt, the grid is centred; a card of `n × k` modules
  measures exactly `width(n) × height(k)`; both orientations of the five devices match section 6.4 (±0.5 pt).
- Cards: all variants render without overflow, with text ≥ 11 pt and hit areas ≥ 44 pt, on the iPad mini in landscape
  at the sizes of section 6.4; content follows `UI-COACH-GRID-28` to `-35`; the trend arrow and word and the
  low-sample tag are always present; `duelHero` is a single card containing both players, symmetric.
- Templates: L and P match sections 7.2 and 7.3 with no overlap or gap; switching between L and P preserves players,
  period and selections.
- Editing (if confirmed): no move, resize or card change during a live match; every invalid action is refused with its
  message and none is silently corrected; undo / redo restores the exact previous layout.
- Persistence (if confirmed): a layout saved on one device is valid on the others; an invalid or outdated layout falls
  back to the template without a crash.
- Windowing: entering and leaving Split View switches class at the thresholds with the hysteresis of
  `UI-COACH-GRID-48`; windows under 648 pt use the carousel.

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-04 | First version on the spec template, from `VolleyLive_Square_module_grid_and_reusable_cards_spec.md` (working document v1.0, status « implementation-ready baseline », which replaced a 12 × 12 grid proposal). |

### Implementation sequence (planned)

1. Implement the grid geometry (sections 6.1 to 6.2) as a pure function: window → matrix class, cell, module, origin;
   unit-test it against section 6.4.
2. Implement the card container: receives size class and points, selects the variant, applies the drop rules.
3. Build the four Duel cards with their variants and verify `UI-COACH-GRID-54` to `-57` on the iPad mini landscape
   first.
4. Implement the templates (sections 7.2 and 7.3) and the L ↔ P switch.
5. Implement persistence and validation at load (`UI-COACH-GRID-77` to `-83`), if D-REQ is confirmed.
6. Implement the live lock and the mode « Préparation » (`UI-COACH-GRID-59` to `-62`), if confirmed.
7. Implement the v1 template and variant chooser (`UI-COACH-GRID-63`, `-64`), if confirmed.
8. Add window handling, hysteresis and carousel mode (`UI-COACH-GRID-46` to `-52`).
9. Implement v2 free composition with rules, undo / redo and keyboard support (`UI-COACH-GRID-65` to `-76`), if
   confirmed.
10. Validate the full device matrix of section 9 on real devices.
11. Apply the changes of sections 5.2 and 5.5, and move the spec to `docs/specs/`.
| — | 2026-12-08 | Superseded: the square-module grid is abandoned (nothing built; the pages use responsive CSS). The 44 pt touch size is SYS-DESIGN-04 and the square card is UI-COACH-ROSTER; moved to `docs/archive/superseded-specs/`. |
