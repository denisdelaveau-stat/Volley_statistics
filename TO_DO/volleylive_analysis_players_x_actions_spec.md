# VolleyLive Coach View
## "Analyse · Joueurs × Actions" — Player × Action Analysis Screen — Detailed Specification

**Version:** 1.0
**Status:** Implementation-ready. Describes the validated baseline **REF1** and the **v2** extension (display-type dropdown: Bars / Radar / Trend).
**Reference prototypes:**
- `volleylive_analyse_joueurs_actions_REF1.html` — frozen, validated baseline (SHA-256 `7a409eac…081b10`)
- `volleylive_analyse_joueurs_actions_v2.html` — REF1 + `AFFICHAGE` dropdown (candidate for REF2)

**Document language:** English — UI strings quoted in French are exact.
**Related specifications:**
- *Roster Screen and Player Cards with Momentum* (momentum rule, player card)
- *Position Quick Comparison — Position-Specific Indicators* (indicators, rolling windows, trend rule, sample thresholds, reference hierarchy)
- *Duel de poste — Two-Player Head-to-Head Screen* (destination of the Duel button)
- *Square-Module Grid and Reusable Cards* (see §20: this screen is not yet placed on the grid)

> **One-line summary.** The coach picks **1 to 4 players**, picks **one or more actions** (fundamentals), and the screen updates live with **one row per player and one column per action**, shown as **bars**, a **radar** or **trend curves**. The best level of each action is **framed**. Views (players + actions + period + display) can be saved and reloaded from a dropdown.

---

## 1. Purpose and principles

### 1.1 Purpose

Let a coach build, in a few taps and without leaving one screen, the comparison that answers a specific question — "how do my three opposites compare on attack and block this set?", "how is my setter doing across all his fundamentals?" — instead of navigating to a fixed page per case.

### 1.2 Design principles

1. **Who × what.** Players are chosen once; actions are chosen once; the result is always their product.
2. **Live, no "Generate" button.** Every selection change updates the result immediately.
3. **One line per player.** Whatever the actions selected (1 to 6) and whatever the display type, a player's results are always on **one row** (bars and trend), with the action cells **attached to the player's name on the left**.
4. **Compact controls.** Actions fit on **one line**. Period, display type and saved views are **dropdowns**.
5. **Level is read against the staff reference.** Every level is shown with the staff reference (white tick / dashed ring / dashed line, always at **60 %** of the normalised scale).
6. **Direction is read from the trend.** Trend is always an arrow **and** a word, coloured green / blue / red. These colours are reserved for trend and momentum.
7. **Honest data.** Missing data is never shown as zero. Low samples are always visibly marked.
8. **Best level is framed, not scored.** The best level of each action is outlined in the player's colour. There is no overall score and no ranking across actions.
9. **Same building blocks everywhere.** Player colours, momentum band, normalisation, confidence states and trend rule are those of the other VolleyLive specifications.

### 1.3 Non-goals (v1)

- No overall player score, no cross-action ranking, no automatic recommendation.
- No editing of roster data (names, numbers, positions).
- The **Duel de poste** is a separate screen (specified elsewhere); this screen only offers the entry point.
- No historical (previous match / season) data in live values.
- No drag-and-drop layout editing (see §20).

---

## 2. Screen anatomy

### 2.1 Regions (desktop / tablet landscape)

```text
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ A  HEADER  VolleyLive | COACH VIEW        LYON 18 – 16 NANTES [SET 3]        DEMO     │
├──────────────────────────────────────────────────────────────────────────────────────┤
│ B  TITLE   Analyse · Joueurs × Actions                                                │
├─────────────────────────────┬────────────────────────────────────────────────────────┤
│ C  LEFT COLUMN (≈ 30 %)     │ D  ACTIONS BAR  ACTIONS [ATTAQUE][BLOC]…[RÉCEPTION] Tout…│
│  ┌ ÉQUIPE ───────────────┐  │ E  RESULT                                               │
│  │ 1–4 player chips      │  │   COMPARAISON · 2 joueurs · 3 actions · set en cours    │
│  │ + Ajouter             │  │   legend (depends on display type)                      │
│  │ tag · mixed-post box  │  │   ┌ Joueur │ ATTAQUE │ BLOC │ DÉFENSE ┐               │
│  └───────────────────────┘  │   │ #9 …   │  cell   │ cell │  cell   │               │
│  ┌ OPTIONS ──────────────┐  │   │ #14 …  │  cell   │ cell │  cell   │               │
│  │ PÉRIODE  │ AFFICHAGE  │  │   └────────┴─────────┴──────┴─────────┘               │
│  │ VUES (full width)     │  │ F  ACTION BAR  message · [Ouvrir en Duel] [Effacer]     │
│  └───────────────────────┘  │                                                         │
└─────────────────────────────┴────────────────────────────────────────────────────────┘
```

| ID | Region | Content |
|---|---|---|
| A | Header | Wordmark, `COACH VIEW`, score and set pill, demo label (only when data is flagged demo) |
| B | Title | `Analyse · Joueurs × Actions` |
| C | Left column | `ÉQUIPE` pane (selected players) and `OPTIONS` pane (period, display, saved views). Sticky (top 8 px) when the viewport is wider than 1000 px |
| D | Actions bar | Six action pills on one line and a select-all link, at the top of the result area |
| E | Result | Title/hero, legend, note, then the table / radar / trend view |
| F | Action bar | Live status message and the buttons `Ouvrir en Duel de poste →` and `Effacer la sélection` |

### 2.2 Responsive behaviour

| Viewport | Behaviour |
|---|---|
| > 1000 px | Two columns: left column `minmax(300px, 30%)`, result `1fr` |
| ≤ 1000 px | Single column in this order: `ÉQUIPE`, options, actions bar, result, action bar. In the actions bar the title and the select-all link share the first row, the six pills occupy the second row (still one line) |
| ≤ 700 px | Pills use a smaller font; the pill row scrolls horizontally rather than wrapping |
| ≤ 560 px | Options switch to one column (period, display, views stacked) |

The page itself must **never** scroll horizontally. Wide content (table, radar value table) scrolls **inside its own card**, with the player-name column kept visible (sticky).

### 2.3 Header

- Left: **Volley** (white) + **Live** (cyan `#21e4df`), divider, `COACH VIEW`.
- Centre: `{HOME} {score} – {score} {AWAY}` and a `SET {n}` pill.
- Right: `DONNÉES DE DÉMONSTRATION` **only** when the data source is flagged demo; it MUST NOT appear for real data.

---

## 3. Design tokens

| Token | Value |
|---|---|
| Background | `#0a1220` |
| Card | `#111f31` (inner cards `#0f2234`) |
| Border | `#2a3a52` |
| Primary / secondary text | `#ffffff` / `#9fb0c8` |
| Accent (selected controls) | teal `#0e5f66`, cyan `#21e4df` |
| Player slot 1 / 2 / 3 / 4 | cyan `#21e4df` / lavender `#b497f5` / amber `#ffd15b` / off-white `#e8eef7` |
| Trend rising / stable / falling | `#3ddc84` / `#4aa3ff` / `#ff5c5c` |
| Not computable / unavailable | `#9fb0c8` |
| Staff reference | white, dashed (ring, line) or solid tick (bar) |
| Card radius / chip radius | 12 px / 12 px; best frame radius 14 px |
| Font | Inter / Segoe UI / system sans; tabular numbers for values |

Rules: **player colours identify players** and never encode quality. **Green / blue / red encode trend and momentum only.** No gradients, glow, drop shadows or emoji.

---

## 4. Data model

### 4.1 Player

```json
{
  "playerId": "p9",
  "jerseyNumber": 9,
  "displayName": "MOREAU",
  "position": "OPPOSITE",
  "status": "ON_COURT",
  "indicators": {
    "attackEfficiency":   { "raw": 0.333, "sampleSize": 24, "trend": "RISING" },
    "blockImpact":        { "raw": 0.38,  "sampleSize": 18, "trend": "STABLE" },
    "defenceQuality":     { "raw": 0.57,  "sampleSize": 21, "trend": "FALLING" },
    "serveEffectiveness": { "raw": 0.112, "sampleSize": 16, "trend": "STABLE" }
  }
}
```

- `status`: `ON_COURT | BENCH | UNAVAILABLE`.
- `position`: `SETTER | OUTSIDE_HITTER | OPPOSITE | MIDDLE_BLOCKER | LIBERO`.
- An indicator **absent** from `indicators` means the player **does not take part** in that action (shown as `Ne participe pas`). An indicator **present with `raw = null`** means the player takes part but has **no data yet** (shown as insufficient).
- `trend`: `RISING | STABLE | FALLING | NOT_COMPUTABLE`.

### 4.2 Actions and indicators

| Action ID | UI label | Indicator | Formula (default) |
|---|---|---|---|
| `a` | `ATTAQUE` | `attackEfficiency` | `(Kills − Errors − Blocked) / Attempts` |
| `b` | `BLOC` | `blockImpact` | `(BlockPoints + 0.5·ControlledTouches − 1.0·BlockErrors) / BlockOpportunities` |
| `d` | `DÉFENSE` | `defenceQuality` | `(✓ + 0.5·O) / (✓ + O + ✕)` |
| `s` | `SERVICE` | `serveEffectiveness` | `(Aces − ServiceErrors) / ServesAttempted` |
| `p` | `PASSE` | `setQuality` | `(✓ + 0.5·O) / EligibleSets` |
| `r` | `RÉCEPTION` | `receptionQuality` | `(✓ + 0.5·O) / Receptions` (or normalised provider rating) |

Display order is **always** `ATTAQUE, BLOC, DÉFENSE, SERVICE, PASSE, RÉCEPTION`, independent of selection order. Formulas and windows are those of the *Position-Specific Indicators* specification; this document does not redefine them.

### 4.3 Participation by position (which actions exist for a player)

| Position | Actions with data |
|---|---|
| Outside Hitter | `a`, `r`, `d`, `s` |
| Opposite | `a`, `b`, `d`, `s` |
| Middle Blocker | `a`, `b`, `s` |
| Setter | `p`, `d`, `s` |
| Libero | `r`, `d` |

(Defaults; staff swaps defined in the indicators specification may change them.)

### 4.4 Normalisation and reference

Each indicator has a configured **floor**, **reference**, **ceiling** (from the NAIA Position Threshold Specification; **not** redefined here). Normalised value `nv` (0–100), clamped:

```text
raw ≤ floor                  → nv = 0
floor < raw ≤ reference      → nv = 60 · (raw − floor) / (reference − floor)
reference < raw < ceiling    → nv = 60 + 40 · (raw − reference) / (ceiling − reference)
raw ≥ ceiling                → nv = 100
```

The staff reference is therefore **always at 60** on bars, trend curves and the radar. The scale is fixed, never based on the min/max of the displayed players.

The prototypes use **illustrative** thresholds (attack `0 / .245 / .375`, block `.10 / .38 / .65`, defence `.20 / .56 / .80`, serve `−.05 / .105 / .20`, set `.40 / .66 / .85`, reception `1.2 / 2.1 / 2.7`). Production must load the NAIA thresholds through the reference hierarchy: individual target → team target for the position → competition default → system fallback.

### 4.5 Confidence (sample size)

| State | Rule (defaults, configurable) |
|---|---|
| `INSUFFICIENT` | `raw = null` or `n ≤ 2` |
| `LOW_SAMPLE` | `n` below the indicator's normal size |
| `NORMAL` | `n` at or above the normal size |

Normal sample sizes: attack 10, block 8, defence 8, serve 10, set 20, reception 10 (as in the indicators specification; set quality uses 20).

### 4.6 Trend

Rule (from the indicators specification):

```text
Δ = normalised(now) − normalised(5 eligible actions earlier)
Δ ≥ +5 → RISING      Δ ≤ −5 → FALLING      otherwise → STABLE
minimum history: 15 eligible actions, otherwise NOT_COMPUTABLE
```

A player who is `UNAVAILABLE`, or whose indicator has no data, is `NOT_COMPUTABLE`. Display:

| State | Arrow | Word (French) | Colour |
|---|---|---|---|
| RISING | `↗` | `En hausse` | `#3ddc84` |
| STABLE | `→` | `Stable` | `#4aa3ff` |
| FALLING | `↘` | `En baisse` | `#ff5c5c` |
| NOT_COMPUTABLE | `–` | `Insuffisant` | `#9fb0c8` |

### 4.7 Momentum (player-level band)

Computed as in the Roster specification, from the trends of the player's **PERFORMANCE** indicators:

```text
computable = number of indicators with trend ≠ NOT_COMPUTABLE
net = rising − falling
UNAVAILABLE status → "Indisponible"      computable < 2 → "Insuffisant"
net ≥ +1 → "En hausse"    net ≤ −1 → "En baisse"    otherwise → "Stable"
```

Momentum is shown on the player chips and in the single-player hero. It describes direction, never level.

### 4.7.1 Best level of an action (for the frame)

For each selected action, among the selected players:

1. Eligible = players with a value and `confidence ≠ INSUFFICIENT`.
2. If fewer than **2** eligible players: **no best** for that action.
3. **Ranking score** = normalised value computed **without the 100 cap** (so two players above the ceiling are still separated).
4. The pool is the eligible players with `NORMAL` confidence. If none, the pool is all eligible players and the best is flagged **low** (dashed).
5. The best is the pool maximum. Every pool player within **3 points** of the maximum is also best (ties).
6. A player whose own confidence is `INSUFFICIENT` is never framed.

### 4.8 Period

| Value | Label | Meaning |
|---|---|---|
| `set` (default) | `Set en cours` | Current set |
| `match` | `Match` | Whole match to date |
| `recent` | `Récent` | Last 10 eligible actions per player and indicator |

The period applies to values, sample sizes, trends, best levels and displays. The label of the active period appears in the result title (`set en cours`, `match`, `récent`).

### 4.9 View (saved configuration)

```json
{
  "id": "u1733241600000",
  "name": "Mes pointus · attaque + bloc + défense",
  "subtitle": "attaque + bloc + défense",
  "playerIds": [9, 14],
  "actions": ["a", "b", "d"],
  "period": "set",
  "mixedPositions": false,
  "display": "bar",
  "fixed": false
}
```

`display` ∈ `bar | radar | trend`. A view saved before the display option existed is read as `bar`.

---

## 5. ÉQUIPE pane (player selection)

### 5.1 Content

- Title `ÉQUIPE`, caption `1 à 4 joueurs · même poste par défaut` (or `postes mélangés autorisés` when mixed is on).
- Up to four **player chips** followed by a dashed `+ Ajouter` square when fewer than four are chosen.
- A tag: `{Postes} · même poste` (for example `Pointus · même poste`), `Postes mixtes`, or `Aucun joueur`.
- A checkbox `Comparer plusieurs postes`.

### 5.2 Player chip

| Element | Rule |
|---|---|
| Shape | **Square**, side between 96 and 128 px, border 2 px in the slot colour |
| Number | Italic heavy, in the slot colour |
| Surname | Uppercase, bold, one line, truncated with an ellipsis |
| Momentum band | Bottom strip, 26 px, 3 px top border, arrow + word in the momentum colour |
| Check circle | 22 px visual in a **44 × 44 px hit zone** at the top-right; tapping it **removes** the player; accessible name `Retirer {NOM}` |

### 5.3 Slots and colours

- Each player receives the **lowest free slot** (cyan, lavender, amber, off-white) at the moment he is added.
- A slot colour is kept while the player stays selected and is **reused** when freed.
- Players are always **displayed in slot order**, never re-sorted by value.

### 5.4 Rules

| Rule | Behaviour |
|---|---|
| Maximum | Four players. A fifth is refused with the toast `Quatre joueurs au maximum.` |
| Unavailable players | Cannot be added |
| Same position by default | Adding another position is refused with `Autre poste : activez « Comparer plusieurs postes » pour les mélanger.` |
| `Comparer plusieurs postes` on | Mixed positions allowed; a note appears in the result (§10.5) |
| `Comparer plusieurs postes` turned **off** with several positions selected | Players whose position differs from the **first selected** are removed, with the toast `{n} joueur(s) retiré(s) : autre poste.` |
| First player added while no action is selected | His available actions are **pre-selected** |
| `Effacer la sélection` | Empties players **and** actions and clears the active view |

### 5.5 Player picker (dialog)

Opened by `+ Ajouter`. A modal dialog `Choisir un joueur`:

- Header with title and `Fermer`; caption `{n}/4 choisis` (plus ` · {Postes} uniquement` when positions are locked).
- Tabs: `Tous`, `Réceptionneurs`, `Pointus`, `Centraux`, `Passeurs`, `Libéros`.
- Grid of square player cards sorted by position group then jersey number. A card shows number, surname, position and a momentum band.
- A card that cannot be chosen is disabled and states its reason: `Indisponible`, `Maximum atteint` or `Autre poste`.
- Tapping a chosen card removes it; the dialog stays open so several players can be added.
- `Escape`, the `Fermer` button or a tap on the backdrop closes it. Focus is trapped inside while open and returned to the opener on close.

---

## 6. Actions bar

### 6.1 Layout

A single card at the top of the result area: title `ACTIONS`, **six pills on one line**, and a link at the right (`Tout sélectionner` / `Tout désélectionner`). The pills share the width equally; a pill height is at least 48 px.

### 6.2 Pills

| State | Visual | Behaviour |
|---|---|---|
| Selected | Teal fill, cyan border and text, `✓` under the label | Tapping deselects (`aria-pressed="true"`) |
| Not selected | Outlined, white text | Tapping selects |
| **Hors poste** | Dimmed, outlined, small caption `Hors poste` | Disabled. Applies when **none** of the selected players takes part in that action. Does not change the pill height |

When no player is selected, every pill is enabled.

### 6.3 Select-all link

The link acts on the **allowed** actions (those not `Hors poste`). If every allowed action is already selected it reads `Tout désélectionner` and clears them; otherwise it reads `Tout sélectionner` and selects all allowed actions. (Example: two opposites allow four actions; when those four are on, the link offers to deselect.)

### 6.4 Empty states

- No player: `Aucun joueur choisi — Ajoutez 1 à 4 joueurs dans ÉQUIPE : le résultat se met à jour en direct.`
- No action: `Aucune action choisie — Choisissez au moins une action pour afficher les indicateurs.`

---

## 7. OPTIONS pane

Three dropdowns (native `select`, dark colour scheme, minimum height 46 px). `PÉRIODE` and `AFFICHAGE` are side by side; `VUES` spans the full width below.

### 7.1 `PÉRIODE`

Options: `Set en cours` (default), `Match`, `Récent`. Changing it recomputes everything and keeps the focus on the dropdown.

### 7.2 `AFFICHAGE` (new in v2)

| Option | Value | Display |
|---|---|---|
| `Barres` (default) | `bar` | Table with a level bar per cell (REF1 behaviour) |
| `Radar` | `radar` | Radar chart + value table (§11) |
| `Tendance` | `trend` | Table with an evolution curve per cell (§12) |

The display is part of the view signature: changing it on a loaded view marks the view `(modifiée)`. Changing the display keeps players, actions and period unchanged. Switching away from radar clears any radar detail selection.

### 7.3 `VUES`

A dropdown listing:

1. `Vues enregistrées…` (placeholder, selected when no view is active),
2. the **starter views** (`Mes pointus`, `Réceptionneurs`, `Passeurs`),
3. the **user views**,
4. `+ Enregistrer la sélection…` (disabled when no player or no action is selected).

| Starter view | Players | Actions | Period | Display |
|---|---|---|---|---|
| `Mes pointus` (loaded at start) | #9, #14 | attack, block, defence | set | bars |
| `Réceptionneurs` | #7, #12 | reception | set | bars |
| `Passeurs` | #4, #11 | set, defence | set | bars |

Behaviour:

- Choosing a view replaces players, actions, period, mixed flag and display, and keeps the focus on the dropdown.
- Choosing `+ Enregistrer la sélection…` opens an inline form: a name field (pre-filled, for example `Mes pointus · attaque + bloc + défense`, 40 characters maximum), `Enregistrer` and `Annuler`. `Enter` in the field saves.
- **Maximum 8 user views.** Beyond that: toast `Huit vues enregistrées au maximum.`
- A saved view becomes the active view and a toast `Vue enregistrée.` is shown.
- A **×** button appears next to the dropdown when a **user** view is active; it deletes it (`Vue supprimée.`). Starter views cannot be deleted.
- When the current configuration differs from the active view, its entry reads `{nom} (modifiée)`.
- User views are stored **on the device** (`localStorage`, key `vl-views`) and survive a reload. Cross-device synchronisation is out of scope (open point O6).

---

## 8. Result area — common elements

### 8.1 Title and hero

- **Two or more players:** `COMPARAISON · {n} joueurs · {m} actions · {période}`.
- **One player:** a hero card with the jersey number (large, slot colour), the surname, `{poste} · {statut} · {k} indicateur(s) · {période}`, and at the right `Momentum : {flèche} {mot}`. An unavailable player shows `Joueur indisponible : pas d’indicateurs.`

### 8.2 Legend (depends on the display)

| Display | Legend (French) |
|---|---|
| Bars | `Barre = niveau · trait blanc = repère staff · flèche = tendance · n = actions comptées` |
| Radar | `Surface = profil par action · anneau pointillé blanc = repère staff · point = niveau · flèche = tendance` |
| Trend | `Courbe = évolution (fenêtre glissante de 10 actions, pointillé = moins de 10 actions) · trait blanc pointillé = repère staff · flèche = tendance · n = actions comptées` |

For two or more players each legend ends with a frame / ring sample and `meilleur niveau de la catégorie`.

### 8.3 Best-level marker

- **Bars and Trend:** a **rounded frame** (2 px, radius 14 px) in the player's colour around the whole cell. **Dashed** when the best was chosen among low-sample players only.
- **Radar:** a **ring** (radius 11) around the point, solid or dashed likewise.
- There is **no** badge or number; the marker is purely visual and is complemented by visually hidden text `Meilleur niveau sur {ACTION}` (with ` (échantillon faible)` when dashed) for assistive technologies.
- No marker for a single player, for `INSUFFICIENT` players, or when fewer than two players are comparable.
- Layout never shifts when a frame appears or moves (frame uses a transparent border of the same width).

### 8.4 Mixed-positions note

When the selected players do not share a position, a note is shown above the result:

> `Postes différents : les repères staff sont propres à chaque poste, la lecture d’une même barre n’est pas équivalente entre joueurs.`

### 8.5 Visually hidden text

Frames, trend words and tables carry screen-reader text so that no information is colour-only (§15).

---

## 9. Display: Bars (REF1)

### 9.1 Table

A single table inside a card that **fits its content** (never stretched across the full width):

- First column: the player (outlined jersey badge in the slot colour + surname). **Sticky** at the left; its width fits the content.
- One column per selected action, **fixed width 158 px**, attached directly to the name column (no gap).
- Header cell: action label and `équipe {valeur}` (team value for the active period).
- One row per player, rows in slot order. **All cells of a row are vertically centred on the same line.**
- The card scrolls horizontally inside itself if it is wider than the viewport.

### 9.2 Cell

```text
┌────────────────────────┐   ← 2 px frame if best (transparent otherwise)
│ ▬▬▬▬▬▬▬▬▬▬▬|▬▬▬▬▬       │   bar (10 px) + white tick at 60 %
│ .333                   │   value (bold, 16 px)
│ ↗ En hausse            │   trend arrow + word (colour = trend)
│ n = 24                 │   sample size (muted)
└────────────────────────┘
```

| Element | Rule |
|---|---|
| Bar | Track `#1b2c43`; fill in the player colour, width = `nv %`; **white tick at 60 %** of the track (not of the fill) |
| Value | Formatted per indicator: attack/serve three decimals with no leading zero (`.333`, `−.05`), block/reception two decimals (`0.38`, `2.31`), defence/set percentage (`57 %`) |
| Trend | Arrow + word, trend colour |
| Sample | `n = {n}` |
| Low sample | Bar fill at reduced opacity with a dashed outline; line `n = {n} · échantillon faible` |
| Insufficient | Dotted empty track, value `–`, text `Données insuffisantes · n = {n}`, **no trend colour** |
| Not participating | Plain muted text `Ne participe pas` |

The textual level (`Au-dessus / Dans / Sous le repère`) is **not** shown in bar cells (REF1 decision); the level is read from the bar against the tick. It is shown in the radar detail (§11.4).

---

## 10. Single-player and multi-player specifics

### 10.1 One player

The hero (§8.1) is followed by the same one-row table (or radar / trend) for that player. **No best frame** is shown.

### 10.2 Several players

One row per player. Best frames per action column.

### 10.3 Up to four players

Four rows maximum, six columns maximum. The card width = name column + `n × 158 px`; beyond the viewport it scrolls inside the card.

### 10.4 Players who do not take part in an action

Their cell reads `Ne participe pas`. They are ignored for the best level of that action and for the radar axes (see §11.3).

### 10.5 Mixed positions

Allowed only when `Comparer plusieurs postes` is on. Best-level framing still applies but the note of §8.4 is displayed.

---

## 11. Display: Radar (v2)

### 11.1 Axes

- One axis per **selected action** that has data for **at least one** selected player ("comparable action"). Axes keep the standard action order and are spread evenly, the first at the top, clockwise.
- **At least three** comparable actions are required. Otherwise the radar is replaced by a message:
  `Le radar demande au moins 3 actions comparables` — `{n} action(s) comparable(s) actuellement (les actions sans donnée ne sont pas affichées).` with a button `Revenir aux barres` (sets the display to Bars).
- Actions with no data for any selected player are listed in the note under the table: `Sans donnée pour ces joueurs (non affichées) : …`.

### 11.2 Geometry

Reference drawing space: width 560, centre (280, 235), radius R = 160 (the viewBox height adapts to the number of axes so there is no empty space below a triangle).

```text
point for value v on axis i:  centre + R · (v / 100) · (cos θi, sin θi),   θi = −90° + i · 360° / n
```

| Element | Rule |
|---|---|
| Grid rings | 20, 40, 80, 100 — thin slate |
| **Staff reference ring** | **60** — white, dashed (5 4), 1.6 px, 90 % opacity |
| Spokes | One per axis, thin slate |
| Axis label | Action name (bold white 15) and `équipe {valeur}` (muted 12.5), outside the ring; label anchor follows the side of the chart |
| Player polygon | Slot colour, fill opacity 0.14, stroke 2.5 px, joined vertices |
| Point | Radius 5.5; filled in the slot colour; **hollow** (dark fill) when the sample is low |
| Best ring | Radius 11 around the point, solid or dashed (§8.3) |
| Hit target | Transparent circle of radius 22 (≥ 44 px at the reference scale) |

The radar scale is the same normalised scale as the bars: a point on the dashed ring is exactly at the staff reference.

### 11.3 Missing data

A player with no usable value on some axes is **never** drawn with those axes at zero:

- the **filled polygon is not drawn**;
- consecutive axes that do have values are joined by **dashed open segments** (6 4);
- points are drawn only where a value exists;
- a line under the value table states `{NOM} : pas de donnée sur {ACTIONS}`.

### 11.4 Interaction and detail

- Tap a point (or focus it and press `Enter` / `Space`) to show a detail line under the chart:
  `#{n} {NOM} · {ACTION} · {valeur} · {Au-dessus / Dans / Sous le repère} · {flèche mot} · n = {n}` (plus ` · échantillon faible`). The selected point gets a white outline.
- Level text rule: `nv > 66` → `Au-dessus du repère`; `nv < 54` → `Sous le repère`; otherwise `Dans le repère`.
- Default text: `Touchez un point pour afficher la valeur, la tendance et l’échantillon.` The detail line is a polite live region.
- The selection is cleared if its player or action leaves the view or when the display changes.

### 11.5 Value table (right of the chart)

For readability the radar always comes with a compact table: one row per player (badge + surname), one column per axis, each cell showing the value and the trend **arrow**, with the **word** available to screen readers. The best value is outlined. A missing value is `–`. The chart and the table stack vertically on narrow screens (the chart width is capped at 600 px).

---

## 12. Display: Trend (v2)

### 12.1 Cell

Same table as Bars (§9.1), but the bar is replaced by an **evolution curve**:

| Element | Rule |
|---|---|
| Size | 134 × 54 px, dark panel |
| Curve | One polyline in the **player colour**, 2 px, round joins; a dot (radius 3.2) marks the current value |
| Staff reference | White dashed horizontal line at **60** of the normalised scale |
| Scale | Same normalised scale as bars and radar (0–100) so the curve sits above the dashed line when the player is above the reference |
| Horizontal extent | Up to the last **30** rolling points, right-aligned; a shorter series starts further right |
| Series | Rolling value of the indicator over the last **10 eligible actions of that player**, one point per eligible action |
| Incomplete windows | Points computed from fewer than 10 actions are **dashed** (the oldest portion of the curve). When the whole series is `NOT_COMPUTABLE`, the entire curve is dashed. In `Récent` the curve is solid |
| Low sample | Curve at reduced opacity |
| Below the curve | Value, trend arrow + word, `n = {n}` (and `échantillon faible`), identical to Bars |

The best-level frame is unchanged. The curve, the arrow and the word are computed from the **same series** and must never disagree (a rising curve with `Stable` is a defect).

### 12.2 Accessible name

`Évolution {action} : {mot de tendance}` (role `img`).

### 12.3 Data

Production uses the real per-action rolling series (§4.1 extended with a `series` array of `{n, normalizedValue, windowSize, complete}` as in the indicators specification). **The prototype synthesises these curves for demonstration only**; they are built to be consistent with the trend arrow but are not measurements.

---

## 13. Duel entry point and action bar

### 13.1 Message (left of the buttons)

| Situation | Message (French) |
|---|---|
| No player | `Choisissez 1 à 4 joueurs pour démarrer.` |
| Exactly 2 players of the same position | `Mise à jour en direct · 2 joueurs du même poste : le Duel est disponible.` |
| Exactly 2 players of different positions | `Mise à jour en direct · le Duel demande 2 joueurs du même poste.` |
| Otherwise | `Mise à jour en direct · {n} joueur(s) · {m} action(s).` |

### 13.2 Buttons

- `Ouvrir en Duel de poste →`: enabled **only** with two selected players of the same position. It opens the Duel de poste with those two players and the active period. **Slot assignment:** if exactly one of the two is on court, he is the **left** (cyan) player; otherwise the first selected is on the left. The prototype shows an **opening preview** (dialog `DUEL DE POSTE · {POSTES}`); the real Duel is a separate screen.
- `Effacer la sélection`: enabled when something is selected; clears players, actions and the active view.

### 13.3 Launch payload

```json
{
  "screen": "DUEL",
  "position": "OPPOSITE",
  "left":  { "playerId": "p9",  "slot": "LEFT" },
  "right": { "playerId": "p14", "slot": "RIGHT" },
  "period": "CURRENT_SET"
}
```

---

## 14. Live behaviour

- A validated capture or provider event recomputes only the affected player and indicator: values, sample sizes, trends, momentum bands, best frames, curves, radar points.
- Bar fills and curve endpoints may animate for at most 150 ms; cross-fade for frame changes. No layout shift: rows, columns, chips and controls keep their positions.
- Player order never changes with data. Slot colours never change while the player stays selected.
- The selection, the active view, the period, the display and the radar detail selection **survive** updates.
- If a selected player becomes unavailable, he stays selected but his cells read as unavailable; he can no longer be added again. (Behaviour for automatic removal is open point O7.)
- Stale feed: a non-blocking header indicator with the time of the last update; data stays visible.

---

## 15. Accessibility

| Control | Accessible name (French) |
|---|---|
| Player chip remove | `Retirer {NOM}` |
| Action pill | action label with `aria-pressed`; disabled pills `{ACTION}, hors poste` |
| Dropdowns | `Période`, `Type de vue`, `Vues enregistrées` |
| Delete view | `Supprimer la vue {nom}` |
| Radar point | `{NOM}, {action}, {valeur}, {niveau}, {tendance}[, meilleur niveau]` (button) |
| Trend curve | `Évolution {action} : {mot}` |
| Bar | role `img`, `Niveau {n} sur 100, repère à 60` |
| Tables | captions (`Une ligne par joueur, une colonne par action` / `Valeurs par joueur et par action`), `scope` on headers |
| Best level | hidden text `Meilleur niveau sur {ACTION}` |
| Toasts | polite live region |

- Touch targets ≥ 44 × 44 px (remove circles, pills, dropdowns, buttons, radar hit circles).
- Text contrast ≥ 4.5 : 1; trend is always arrow + word; best level is frame + hidden text; low sample is dashed + text.
- Dialogs: focus trap, `Escape`, focus restored.
- `prefers-reduced-motion`: transitions disabled.
- Keyboard: radar points focusable (`Tab`), `Enter` / `Space` select; dialogs closable with `Escape`.

---

## 16. UI strings (French, exact)

| Key | String |
|---|---|
| Title | `Analyse · Joueurs × Actions` |
| Panes | `ÉQUIPE`, `ACTIONS`, `PÉRIODE`, `AFFICHAGE`, `VUES` |
| Team | `1 à 4 joueurs · même poste par défaut`, `postes mélangés autorisés`, `+ Ajouter`, `Comparer plusieurs postes`, `Postes mixtes`, `Aucun joueur`, `Choisir un joueur`, `Fermer` |
| Actions | `ATTAQUE`, `BLOC`, `DÉFENSE`, `SERVICE`, `PASSE`, `RÉCEPTION`, `Hors poste`, `Tout sélectionner`, `Tout désélectionner` |
| Period | `Set en cours`, `Match`, `Récent` |
| Display | `Barres`, `Radar`, `Tendance` |
| Views | `Vues enregistrées…`, `+ Enregistrer la sélection…`, `Nom de la vue`, `Enregistrer`, `Annuler`, `(modifiée)`, `Vue enregistrée.`, `Vue supprimée.`, `Huit vues enregistrées au maximum.` |
| Toasts | `Quatre joueurs au maximum.`, `Autre poste : activez « Comparer plusieurs postes » pour les mélanger.`, `{n} joueur(s) retiré(s) : autre poste.` |
| Result | `COMPARAISON · {n} joueurs · {m} actions · {période}`, `équipe {valeur}`, `Ne participe pas`, `Données insuffisantes`, `n = {n}`, `échantillon faible`, `Meilleur niveau sur {ACTION}` |
| Trend | `En hausse`, `Stable`, `En baisse`, `Insuffisant`, `Indisponible` |
| Level | `Au-dessus du repère`, `Dans le repère`, `Sous le repère` |
| Radar | `Le radar demande au moins 3 actions comparables`, `Revenir aux barres`, `Touchez un point pour afficher la valeur, la tendance et l’échantillon.`, `pas de donnée sur`, `Sans donnée pour ces joueurs (non affichées) :` |
| Notes | `Postes différents : les repères staff sont propres à chaque poste, la lecture d’une même barre n’est pas équivalente entre joueurs.` |
| Empty | `Aucun joueur choisi`, `Aucune action choisie`, `Joueur indisponible : pas d’indicateurs.` |
| Action bar | messages of §13.1, `Ouvrir en Duel de poste →`, `Effacer la sélection` |

---

## 17. Acceptance criteria

### 17.1 Selection
- 1–4 players can be chosen; a fifth is refused with the specified toast.
- Players of different positions are refused unless `Comparer plusieurs postes` is on; turning it off removes players whose position differs from the first selected, with the toast.
- Slot colours follow §5.3 and are reused when freed; chips are squares.
- Adding the first player pre-selects his actions when none is selected.

### 17.2 Actions bar
- The six pills are on **one line** at every supported width from 480 px; no pill height change when `Hors poste` appears.
- `Hors poste` pills are disabled; the select-all link acts on allowed actions only and its label always matches the state.

### 17.3 Result layout
- One row per player; the player name and all of his action cells are vertically centred on the same line, for 1–4 players and 1–6 actions, in Bars and Trend.
- Action columns are 158 px wide and start immediately after the name column (no gap), the card fits its content, and the page never scrolls horizontally.

### 17.4 Bars
- The bar fill is `nv %` of the track; the white tick sits at 60 % of the track; values follow the formats of §9.2.
- Insufficient, low-sample and non-participating cells follow §9.2.

### 17.5 Best level
- Frames follow §4.7.1 (including ties within 3 points, normal samples first, dashed when only low samples, none for a single player / insufficient data / fewer than two comparable players).
- With the demo data: attack → #9, block → #14, defence → #9 for the starter view `Mes pointus`.
- The frame never changes the row height.

### 17.6 Radar
- Radius of every point equals `nv / 100 · R` (checked on all points of the demo view).
- The dashed ring is exactly at 60. Fewer than three comparable actions gives the message and the `Revenir aux barres` button.
- A player with missing axes has no filled polygon, dashed open segments and the explanatory note; no value is ever treated as zero.
- Tapping or keyboard-activating a point updates the detail line.

### 17.7 Trend
- Each curve ends at the current normalised value; the dashed reference line is at 60.
- The curve direction agrees with the trend arrow in every cell (rising → ≥ +5 over the last 5 points, falling → ≤ −5, stable otherwise, not computable → dashed).
- Incomplete windows are dashed.

### 17.8 Options and views
- Period changes update values, sample sizes, header and curves, and keep the display.
- The display is part of the saved view; a loaded view whose display was changed reads `(modifiée)`; a view saved in Radar reopens in Radar, including after a reload.
- User views persist across reloads, can be deleted (×), and are limited to eight; starter views cannot be deleted.

### 17.9 Duel entry
- The Duel button is enabled only for two players of the same position and opens with the on-court player on the left.

### 17.10 Accessibility and responsiveness
- All names, captions and hidden texts of §15 exist; contrast ≥ 4.5 : 1; targets ≥ 44 px.
- At 480, 700, 820, 1180 and 1500 px the page has no horizontal scroll.

### 17.11 Test fixtures (minimum)

1. Two opposites (#9, #14), attack / block / defence, all three displays.
2. Same pair with `SERVICE` added: #14 has a low sample (n = 5) — dashed hollow point, curve at reduced opacity, `échantillon faible`.
3. Single player in each display.
4. Four mixed players (including one with **no data** and one who **does not block**) with all allowed actions: radar gap handling and notes; table scroll.
5. A player whose position has fewer than three comparable actions in radar (message and back button).
6. Period `Match` and `Récent`.
7. Saving, reloading, deleting a view; saving the ninth view.
8. Tie within 3 points in a column (both framed) and a column with only low samples (dashed frame).
9. Unavailable player: cannot be added; momentum `Indisponible`.
10. Keyboard-only walk-through of the radar and the dialogs.

---

## 18. Differences between the prototypes and production

| # | Prototype | Production |
|---|---|---|
| 1 | Hard-coded players, values and demo label | Data contract of §4 from the canonical VolleyLive event model |
| 2 | **Illustrative thresholds** | NAIA Position Threshold Specification through the reference hierarchy |
| 3 | `Match` / `Récent` values are **derived** from `Set` values for demonstration | Real period queries |
| 4 | **Synthetic** evolution curves consistent with the arrow | Real rolling series of the last 10 eligible actions |
| 5 | Views stored in `localStorage` | Stored per team and synchronised (O6) |
| 6 | Duel is an **opening preview** dialog | Navigation to the Duel de poste screen with the payload of §13.3 |
| 7 | Selection of a player who becomes unavailable is not automated | See O7 |
| 8 | Standalone page layout | Placement on the square-module grid (§20) |

---

## 19. Open points

| # | Topic | Baseline | Decision needed |
|---|---|---|---|
| O1 | **"Best" framing vs earlier neutrality** | Best level is framed; no overall score | Earlier specifications stated the comparison was neutral ("no best player"). Align them with this validated choice |
| O2 | Radar with exactly 3 axes | Triangle; allowed | Keep, or require ≥ 4 axes for readability |
| O3 | Ranking score without the 100 cap | Unbounded score used for ties and the best | Confirm; alternative is the capped score with ties above the ceiling |
| O4 | Radar between positions | Allowed with the mixed-positions note | Restrict radar to a single position |
| O5 | Textual level in bar cells | Not shown (REF1) | Re-add `Au-dessus / Dans / Sous le repère` as small text |
| O6 | Saved views | Device only | Team-level, synchronised, shareable views |
| O7 | Selected player becomes unavailable | Stays selected, cells unavailable | Auto-remove with a message, as in the roster specification |
| O8 | Maximum players / views | 4 players, 8 views | Confirm with real usage |
| O9 | Long cell texts with 5 actions × 4 players | Texts wrap inside the 158 px cell | Shorten (`Données insuff.`) to keep equal row heights |
| O10 | Trend display window | 30 points, dashed under 10 actions | Confirm with real match volumes |

---

## 20. Placement on the grid and relation to other screens

This screen was prototyped as a **responsive page**, not on the square-module grid. To integrate it with the grid specification:

| Region | Candidate card | Suggested size (landscape 9 × 6 modules) |
|---|---|---|
| `ÉQUIPE` + options | `analysisSelector` | 3 × 6 |
| Actions bar | system strip (one cell high) | 6 × 1 cells, top of the result area |
| Result | `analysisResult` (table / radar / trend) | 6 × 4 modules |
| Action bar | system strip | 6 × 1 cells |

The 158 px action column and the 128 px chips are the **minimum** sizes; on the iPad mini (module 98.7 pt) the result card of 6 modules is 632 pt wide, which fits the name column plus about three action columns before scrolling. This must be validated on device (open point for the grid specification).

---

## 21. Baseline and versioning

- **REF1** is the validated baseline (Bars display only, no `AFFICHAGE` dropdown). It must not be modified.
- **v2** adds `AFFICHAGE` (`Barres`, `Radar`, `Tendance`), the legend variants, the radar and trend renderers and the `display` field in saved views. It becomes **REF2** once validated.
- Changes REF1 → v2:

| Area | Change |
|---|---|
| OPTIONS | New `AFFICHAGE` dropdown next to `PÉRIODE`; `VUES` full width |
| Views | `display` stored in views and part of the `(modifiée)` signature |
| Result | Radar renderer, trend renderer, legend per display, radar detail line |
| Everything else | Unchanged |

---

## 22. Implementation sequence

1. Data layer: indicators, participation, normalisation, confidence, trend, momentum, best-level (§4).
2. Selection: chips, slots, picker dialog, same-position rule, mixed option (§5).
3. Actions bar and select-all (§6) and OPTIONS dropdowns (§7).
4. Bars table with sticky name column, fixed action columns and best frames (§8–§10).
5. Views: save, load, delete, `(modifiée)`, persistence (§7.3).
6. Radar renderer with missing-data handling and detail line (§11).
7. Trend renderer with real rolling series (§12).
8. Duel entry point and payload (§13).
9. Live updates, accessibility, responsive checks (§14–§15, §2.2).
10. Validate against the fixtures of §17.11 on the iPad mini first; decide the open points of §19.

---

## 23. Product rule

**Choose who, choose what, read the result on one line per player.**
Bars show level against the staff reference, the radar shows each player's profile, the curve shows the direction — and the frame tells which player leads each action, without ever hiding the sample size behind it.
