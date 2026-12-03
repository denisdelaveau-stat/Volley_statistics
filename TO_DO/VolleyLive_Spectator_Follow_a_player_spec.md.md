# VolleyLive Spectator View
## "Follow a Player" — Followed Players, Player Detail Page, Highlights and Alerts — Detailed Specification

**Version:** 1.0
**Status:** Implementation-ready baseline, derived from the validated spectator mock-up
**Target device family:** iPad (portrait and landscape) on the square-module grid; phone layout is outlined in §4.7 and specified separately
**Document language:** English — UI strings quoted in French are exact
**Related specifications:**
- *Square-Module Grid and Reusable Cards v1.0* (grid, modules, reserved zones, system strips)
- *Roster Screen and Player Cards with Momentum v1.0* (the coach-side card this feature adapts)
- *Position Quick Comparison — Position-Specific Indicators v1.1* (momentum source data)

> **One-line summary.** A spectator marks up to **three players** with a star. Followed players are pinned in a **"Mes joueurs"** strip. Tapping any player card opens a **simplified detail page** (counting stats, points over the set, a feed of positive highlights). Optional **alerts** notify the spectator when a followed player has a highlight. The club controls everything that is public.

---

## 1. Purpose and principles

### 1.1 Purpose

Let a parent, a friend or a fan **follow "their" player** in detail during a live match, with a friendly and readable presentation, built on the same player card and grid as the Coach View.

### 1.2 Design principles

1. **Public-facing, positive and neutral.** No coach tools, no negative wording, no error counts, no comparisons between players.
2. **Same building blocks as the Coach View.** Square 1 × 1 module player card, same grid, same dark visual identity.
3. **Two gestures on a card, two hit zones:** the card body opens the player detail; the star follows or unfollows.
4. **The club controls what is public** (players, statistics, form label, highlight types, delay).
5. **Nothing is invented.** If data is missing, the interface says so; it never shows zero or a made-up value.
6. **Colour is never the only signal.** Words and shapes accompany every colour.
7. **No account required in v1.** Followed players are stored on the device.

### 1.3 What the spectator never sees

| Hidden from the Spectator View | Reason |
|---|---|
| Staff reference lines, targets, thresholds | Coach decision tools |
| Duel de poste, bench comparisons, substitution hints | Coach decision tools |
| Trend arrows and the green / blue / red trend colours | Reserved for the Coach View |
| Errors, blocked attacks, efficiency percentages, sample-size warnings | Negative or technical information |
| Raw momentum or indicator-level data | Only the derived, neutral **form** label is published (§8) |
| Any ranking or comparison between players | Not a spectator need; avoids pressure on student-athletes |

### 1.4 Non-goals (v1)

- No user accounts, no cross-device synchronisation of followed players.
- No push notifications to people who have not installed the app (alerts are in-app and, where permitted, system notifications).
- No video, photos or player biographies.
- No chat, comments or reactions.
- No following of a whole team (players only).

---

## 2. User journeys

### 2.1 Follow a player

```text
Spectator View ──tap star on a player card──▶ player pinned in "Mes joueurs" (slot colour assigned),
                                              detail page of that player opens
```

### 2.2 Look at a player without following

```text
Tap the card body (not the star) ──▶ detail page opens; a "Suivre" button is offered in its banner
```

### 2.3 Follow from an empty slot

```text
Tap "+ Suivre un joueur" ──▶ add mode (§5.4): roster stars are highlighted and the caption invites the spectator to tap a star
```

### 2.4 Unfollow

```text
Tap the filled star (on the followed slot or on the roster card) ──▶ player removed, toast "Joueur retiré · Annuler" for 5 seconds
```

### 2.5 Alerts

```text
Toggle "Alertes moments forts" ──▶ a highlight of a followed player raises an in-app banner (and a system notification when allowed)
```

### 2.6 Navigation state

Switching team, scope or set never loses the selected player or the followed list. Returning to the app restores the last selected player.

---

## 3. Data model

### 3.1 Public player record (published by the club)

```json
{
  "playerId": "p9",
  "teamId": "lyon",
  "jerseyNumber": 9,
  "displayName": "MOREAU",
  "positionLabel": "OPPOSITE",
  "status": "ON_COURT",
  "visibility": "PUBLISHED",
  "form": { "state": "IN_FORM", "period": "CURRENT_SET", "lastUpdatedAt": "2026-12-02T20:15:00Z" },
  "tiles": [
    { "id": "points",         "labelFr": "Points",              "match": 14, "set": 6 },
    { "id": "attackKills",    "labelFr": "Attaques réussies",   "match": 9,  "set": 4 },
    { "id": "blocks",         "labelFr": "Blocs",               "match": 3,  "set": 1 },
    { "id": "aces",           "labelFr": "Aces",                "match": 2,  "set": 1 }
  ],
  "setSeries": [
    { "set": 3, "points": [ { "rally": 2, "cumulative": 1 }, { "rally": 7, "cumulative": 2 } ] }
  ]
}
```

### 3.2 Highlight event

```json
{
  "eventId": "e-3-27",
  "playerId": "p9",
  "type": "ACE",
  "set": 3,
  "scoreAfter": { "home": 12, "away": 11 },
  "committedAt": "2026-12-02T20:12:41Z",
  "publishedAt": "2026-12-02T20:12:41Z"
}
```

### 3.3 Enumerations

```text
visibility:   HIDDEN | PUBLISHED
status:       ON_COURT | BENCH | UNAVAILABLE
form.state:   IN_FORM | IN_RHYTHM | IN_THE_MATCH | FINDING_PACE | UNAVAILABLE | NONE
event.type:   ACE | BLOCK | KILL | SET_WINNING_POINT | MATCH_WINNING_POINT | SERVICE_RUN
period:       MATCH | CURRENT_SET | SET_n
```

### 3.4 Device-local state (not sent to any server)

```json
{
  "scope": { "teamId": "lyon", "seasonId": "2026-27" },
  "followed": [ { "playerId": "p9", "slot": 1 }, { "playerId": "p7", "slot": 2 }, { "playerId": "p4", "slot": 3 } ],
  "selectedPlayerId": "p9",
  "viewedTeamId": "lyon",
  "statsScope": "MATCH",
  "alerts": { "enabled": true }
}
```

### 3.5 Source independence

The public payload is produced from the canonical VolleyLive event model whichever source feeds it (manual capture, DVW import, live provider adapter). If a source cannot supply an event type, the dependent tile or highlight is omitted or shown as unavailable (§13); nothing is estimated.

---

## 4. Screen layout on the grid

### 4.1 Principle

The Spectator View is a **fixed template** on the square-module grid, built from the same primitives as the Roster screen: **system strips** (exactly one cell high, ≥ 44 pt) and **module cards**. Header and footer are outside the grid.

### 4.2 Landscape template (matrix 9 × 6 modules = 18 × 12 cells)

```text
┌──────────────── header (outside the grid): VolleyLive | VUE SPECTATEUR · score · EN DIRECT ──────────────┐
│ TOP STRIP (1 cell)   MES JOUEURS · caption                                   [ Alertes moments forts ◉ ] │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ FOLLOWED ROW (1 module row)   [ slot 1  3×1 ] [ slot 2  3×1 ] [ slot 3  3×1 ]                            │
├───────────────────────────┬──────────────────────────────────────────────────────────────────────────────┤
│ ROSTER (3 × 4 modules)    │ PLAYER DETAIL CARD (6 × 4 modules)                                           │
│  12 square player cards   │  banner · stat tiles · "Points au fil du set" + "Moments forts"              │
├───────────────────────────┴──────────────────────────────────────────────────────────────────────────────┤
│ BOTTOM STRIP (1 cell)   [ LYON | NANTES ]                                              [ ⓘ La forme ]     │
├──────────────── footer (outside the grid): Statistiques publiées par le club · Mises à jour en direct ───┤
└──────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

| Element | Landscape placement | Size |
|---|---|---|
| Top strip | cell row 1, full width | 18 × 1 cells |
| Followed row | module row 1 (cell rows 2–3) | 3 slots of **3 × 1** modules |
| Roster | module rows 2–5, columns 1–3 | **3 × 4** modules (12 cards) |
| Player detail card | module rows 2–5, columns 4–9 | **6 × 4** modules |
| Bottom strip | cell row 12, full width | 18 × 1 cells |

Vertical arithmetic is exact: 1 + 2 + 8 + 1 = 12 cell rows.

### 4.3 Portrait template (matrix 6 × 8 modules = 12 × 16 cells)

| Element | Portrait placement | Size |
|---|---|---|
| Top strip | cell row 1 | 12 × 1 cells |
| Followed row | module row 1 | 3 slots of **2 × 1** modules |
| Roster | module rows 2–3 | **6 × 2** modules (12 cards, 6 per row) |
| Player detail card | module rows 4–7 | **6 × 4** modules |
| Bottom strip | cell row 16 | 12 × 1 cells |

Vertical arithmetic: 1 + 2 + 4 + 8 + 1 = 16 cell rows.

### 4.4 Sizes in points (module side `m`, gap 8 pt)

| Device | Landscape: followed slot 3×1 · roster card · detail 6×4 | Portrait: followed slot 2×1 · roster card · detail 6×4 |
|---|---|---|
| iPad mini | 312×99 · 98.7 pt · 632×419 | 232×112 · 112.0 pt · 712×472 |
| iPad / Air 11″ | 350×111 · 111.3 pt · 708×469 | 257×125 · 124.7 pt · 788×523 |
| iPad Pro 11″ | 357×114 · 113.7 pt · 722×479 | 262×127 · 127.0 pt · 802×532 |
| iPad Air 13″ | 439×141 · 141.1 pt · 887×588 | 308×150 · 149.8 pt · 939×623 |
| iPad Pro 13″ | 443×142 · 142.2 pt · 893×593 | 310×151 · 151.0 pt · 946×628 |

The **iPad mini in landscape is the binding case**: strips are 45.3 pt high, cards 98.7 pt square, the detail card 632 × 419 pt. Everything below must be valid there first.

### 4.5 Card order and overflow

- Roster order: **ascending jersey number** within the selected team. The order never depends on form, status, or following.
- Capacity is **12 cards** (landscape 3 × 4, portrait 6 × 2). A larger squad **scrolls vertically inside the roster area**; strips, followed row and detail card stay fixed.
- The detail card's feed scrolls inside the card.

### 4.6 Team selector

The bottom strip contains a segmented control with the two teams of the match (`LYON`, `NANTES`), **3 modules wide**, aligned under the roster. Default: the club that publishes the view. Switching teams replaces the roster only. Followed players of the other team remain pinned and keep their slot colours.

### 4.7 Narrow windows and phones (< 648 pt wide)

The grid is not used. A **single-column flow** applies, in this order: top strip, followed row (chips, up to three), detail card (full width), roster (two-column list of 1 × 1 cards), bottom strip. The detail card sections stack vertically (banner, tiles, chart, feed). The full phone specification is out of scope here (open point O6).

---

## 5. Followed players ("Mes joueurs")

### 5.1 Rules

1. Maximum **three** followed players at the same time.
2. Followed players may belong to **either team** of the match.
3. Each followed player receives a **slot colour** in order of following: slot 1 **cyan `#21e4df`**, slot 2 **lavender `#b497f5`**, slot 3 **amber `#ffd15b`**. Colours are fixed per slot and **are reused when a slot is freed**; they identify the player and never encode performance.
4. Followed players are kept **in the order of their slots**; the order never changes with data.
5. The selection (the player shown in the detail card) is independent of following (§6.3).

### 5.2 Followed slot card

**Variants:** `L` = 3 × 1 modules (landscape), `S` = 2 × 1 modules (portrait). Content is the same; `L` simply has more room.

```text
┌▌ [ #9 ]  MOREAU                       ★ ┐   ▌ = 6 pt accent bar in the slot colour
│          Sur le terrain                  │   ★ = filled star in the slot colour (44 × 44 pt zone)
└──────────────────────────────────────────┘
```

| Element | Rule |
|---|---|
| Accent bar | 6 pt on the left edge, slot colour |
| Jersey badge | Outlined in the slot colour, bold number (`#9`) |
| Surname | Uppercase, bold 15–17 pt, one line, shrink to 12 pt then truncate |
| Status line | `Sur le terrain`, `Banc`, or `Indisponible`, 12 pt secondary text |
| Star | **Filled** in the slot colour; the **44 × 44 pt zone** at the right edge unfollows |
| Selected state | 2 px **white** outline around the whole card |

Hit zones: **body** selects the player (shows the detail); **star zone** unfollows. They never overlap.

### 5.3 Empty slot

A dashed outline card with a `+` and `Suivre un joueur`. When three players are followed, **no empty slot is displayed** (the row simply shows three cards). The mock-up shows a fourth dashed slot; the limit of three removes it (§17).

### 5.4 Add mode

Tapping an empty slot enters **add mode** for 8 seconds or until the next tap:

- the stars of unfollowed roster cards pulse subtly (no pulse when reduced motion is on);
- the top strip caption reads `Touchez l’étoile d’un joueur`;
- tapping a star follows that player and ends add mode.

### 5.5 Follow limit and feedback

| Action | Result |
|---|---|
| Follow a fourth player | Refused with `Vous suivez déjà 3 joueurs. Retirez-en un pour en ajouter.` (non-blocking message, about 3 seconds, announced to assistive technology) |
| Unfollow | Player removed, slot freed, toast `Joueur retiré · Annuler` for 5 seconds; undo restores the player **in the same slot** |
| Followed player hidden by the club | Removed automatically; message `Ce joueur n’est plus disponible au suivi.` |

### 5.6 Persistence

Followed players are stored **on the device only**, scoped to team and season (§3.4). They survive app restarts and match changes within the season. Nothing is sent to a server in v1.

---

## 6. Roster card (Spectator variant)

### 6.1 Anatomy

```text
┌───────────────────────────────┐
│ 9 ●                       ☆  │   jersey number · status dot      star (44 × 44 zone)
│ MOREAU                        │   surname
│ Pointu                        │   position label (always shown)
├───────────────────────────────┤
│       ↗ En forme              │   form band (§8)
└───────────────────────────────┘
```

The card is the **Roster card of the Coach View with three differences**: a star replaces the duel-selection circle, the position label is always shown, and the band shows **form** instead of momentum.

| Element | Rule |
|---|---|
| Card | Square of one module (side `m`), corner radius 12 pt, border 1 px slate, background `#111f31` |
| Jersey number | Italic heavy, 28 pt (24 pt when `m` < 105 pt); **tinted in the slot colour when the player is followed**, white otherwise |
| Status dot | `●` on court, `○` bench, `⊘` unavailable; decorative, the accessible label carries the status |
| Surname | Uppercase, bold 12.5 pt, one line, shrink to 11 pt then truncate with an ellipsis |
| Position label | 11 pt secondary text: `Pointu`, `Réceptionneur`, `Central`, `Passeur`, `Libéro` |
| Form band | Full width, 26 pt high, arrow icon + word (§8.3) |
| Star | 22 pt visual in a **44 × 44 pt hit zone** at the top-right corner; outline when not followed, **filled in the slot colour** when followed |

### 6.2 Geometry

- Padding 8 pt top, 10 pt left and right.
- **Clearance rule:** no visible content of the top row extends beyond `m − 44 pt` from the left edge, so it never sits under the star zone (54.7 pt on the iPad mini landscape).
- Vertical budget on the smallest card: 8 + 28 + 15 + 13 + 26 = **90 pt ≤ 98.7 pt**.
- Text never goes below 11 pt.

### 6.3 Hit zones and states

| Zone | Action |
|---|---|
| Card body | Select the player (open the detail card) |
| Star zone (44 × 44) | Follow / unfollow |

| State | Visual |
|---|---|
| Default | Standard card |
| Selected (detail shown) | 2 px white outline |
| Followed | Filled star in the slot colour, number tinted in the slot colour |
| Add mode | Star of unfollowed cards pulses |
| Focused | 2 px white focus ring, 2 px offset |
| Unavailable | Neutral grey band `Indisponible`; the card remains selectable and followable |

Selected and followed are independent: a followed card that is also selected shows both.

---

## 7. Player detail card

### 7.1 Structure

```text
┌──────────────────────────────────────────────────────────────────────┐
│ [ghost 9]  [#9]  MOREAU                                  [↗ En forme] │  BANNER
│            Pointu · LYON                                              │
├──────────────────────────────────────────────────────────────────────┤
│ [ Match | Set 3 ]   14 Points │ 9 Attaques réussies │ 3 Blocs │ 2 Aces│  STAT TILES
├───────────────────────────────────────┬──────────────────────────────┤
│ Points au fil du set          [Set 3 ▾]│ Moments forts                │
│  cumulative step line chart            │  [Set 3 · 18-16] NOUVEAU     │  CHART | FEED
│                                        │  Attaque gagnante de #9 …    │
└───────────────────────────────────────┴──────────────────────────────┘
```

**Content budget on the iPad mini landscape** (632 × 419 pt, padding 16): banner ≈ 88 pt, stat row ≈ 76 pt, lower area ≈ 207 pt (chart ≈ 340 pt wide, feed ≈ 252 pt wide), 8 pt gaps. Three feed items are visible; the rest scroll. Nothing goes below 11 pt.

### 7.2 Banner

| Element | Rule |
|---|---|
| Ghost number | Jersey number, very low opacity (≈ 20 %), oversized, in the **slot colour** (white-grey for a player who is not followed), cropped by the card edge |
| Jersey badge | Outlined `#9`, slot colour |
| Name | Uppercase, large bold (26–30 pt) |
| Subtitle | `{poste} · {équipe}`, e.g. `Pointu · LYON` |
| Form badge | Outlined pill at the right with icon + word (§8.3) |
| Follow button | Shown **only when the player is not followed**: `Suivre` with an outlined star, 44 pt high. When followed, the banner shows no button (unfollow is the star) |

### 7.3 Stat tiles

- **Scope chip** at the left of the row: a two-option toggle `Match | Set 3` (set number is the current set, or the set chosen in the chart selector). Default: `Match`. The tiles show the value of the chosen scope.
- **Tiles** show a large italic number and a 11–12 pt label. Four tiles on iPad; labels may wrap to two lines.
- **Counting statistics only, successes only.** No percentages, no errors, no attempts (club option in §11.3).

| Position | Tiles (French labels) |
|---|---|
| Pointu, Réceptionneur, Central | `Points` · `Attaques réussies` · `Blocs` · `Aces` |
| Passeur | `Passes décisives` · `Points` · `Blocs` · `Aces` |
| Libéro | `Défenses réussies` · `Réceptions` · `Réceptions positives` |

Definitions:

| Tile | Definition |
|---|---|
| `Points` | Kills + block points + aces scored by the player in the scope |
| `Attaques réussies` | Kills (attacks ending in a point) |
| `Blocs` | Block points (direct points) |
| `Aces` | Serves ending directly in a point |
| `Passes décisives` | Sets followed by a kill |
| `Défenses réussies` | Defensive actions coded as successful (`✓`) |
| `Réceptions` | Receptions taken |
| `Réceptions positives` | Receptions coded as positive or perfect |

A tile that cannot be computed from the active data source is **omitted**, and the remaining tiles share the width.

### 7.4 "Points au fil du set"

- Title `Points au fil du set` with a set selector `Set 3 ▾` (current set by default; previous sets and `Match`-wide view are listed).
- **Cumulative step line** of the player's points in the chosen set. X axis = **rally number of the set** (all team rallies); Y axis = cumulative points (integers).
- The line is **non-decreasing**; it steps up only when the player scores. A dot marks the current point (live set) or the last point (finished set).
- Y axis maximum = max(5, current value + 1). Axis labels 11 pt; subtle grid; a single line in the player's **slot colour** (cyan for a non-followed player).
- Different scopes must not be confused: the tiles show **match** totals by default, the chart is **per set**. The scope chip and the set caption make this explicit (§17, point 8).
- A **text alternative** is provided: `Set 3 : 6 points, dernier point à l’échange 25.`
- If the player has not scored in the set, the chart shows a flat line at 0 with `Pas encore de point dans ce set.`

### 7.5 "Moments forts"

A vertical, newest-first feed of the selected player's **positive** events.

| Item part | Rule |
|---|---|
| Chip | `Set {n} · {home}-{away}` — the score **after** the point, in the order home-away |
| Sentence | One of the templates below, wrapping rather than clipping |
| `NOUVEAU` tag | Small cyan tag on an item published within the last **60 seconds** and not yet seen; disappears on view or after 60 seconds |

| Event | Template (French) |
|---|---|
| `KILL` | `Attaque gagnante de #{n} {NOM}` |
| `BLOCK` | `Bloc de #{n} {NOM}` |
| `ACE` | `Ace de #{n} {NOM}` |
| `SET_WINNING_POINT` | `Point de set de #{n} {NOM}` (the point that wins the set; see O3) |
| `MATCH_WINNING_POINT` | `Point de match de #{n} {NOM}` |
| `SERVICE_RUN` | `Série au service de #{n} {NOM} ({k} points)` (three or more consecutive points won on the player's serve) |

Rules:

- **Only positive events** are published: no errors, no blocked attacks, no faults.
- The club chooses which event types appear (§11.3). Default: all six.
- Empty feed: `Aucun moment fort pour l’instant.`
- The feed is a live region (polite); new items are announced once.

### 7.6 Player who is not followed

The detail card works identically for any player. The only differences: no slot colour (the accent is neutral cyan), and the `Suivre` button in the banner.

### 7.7 States

| Situation | Behaviour |
|---|---|
| Match not started | Tiles show `–`, chart empty, feed `Aucun moment fort pour l’instant.`, banner subtitle adds `Match à 19:30` (kick-off time) |
| Match finished | Header shows `TERMINÉ`; tiles, chart and feed show final data; no `NOUVEAU` tags |
| Player unavailable | Banner shows `Indisponible`; tiles and feed remain with the data of the match so far |
| Player has not played | Tiles show `0` only if the player is known to have been in the match; otherwise `–` |

---

## 8. Form label

### 8.1 Definition

**Form** is the Spectator View's neutral, public wording of the Coach View's **momentum** (direction of recent performance). It is **derived on the club's side** from the player's performance-indicator trends over the **current set**, and only the **label** is published.

It is **not a rating**: it does not say that a player is good or bad, only how the current set is going, in positive or neutral terms.

### 8.2 Mapping from momentum

| Momentum (Coach View) | Form state | Public word (French) |
|---|---|---|
| `RISING` | `IN_FORM` | `En forme` |
| `STABLE` | `IN_RHYTHM` | `Dans son rythme` |
| `FALLING` | `IN_THE_MATCH` | `Dans le match` |
| `INSUFFICIENT` | `FINDING_PACE` | `Prend ses marques` |
| `UNAVAILABLE` | `UNAVAILABLE` | `Indisponible` |
| Form disabled by the club | `NONE` | (no band, no badge) |

Design intent:

- A **falling** momentum is **not** shown as `Dans son rythme`, which would be misleading. It receives a **neutral label that makes no claim** (`Dans le match`). This choice is open to validation (O1).
- `Prend ses marques` truthfully describes the **start of each set**, when too few actions exist: every player naturally starts a set in this state.
- The mapping is **one-way and lossy**: the public payload contains only the form state, never the underlying indicator trends.

### 8.3 Display

| State | Icon | Band / badge style |
|---|---|---|
| `IN_FORM` | `↗` | **Filled cyan** `#21e4df`, dark navy bold text |
| `IN_RHYTHM` | `→` | Soft slate fill `#2a3a52`, light text `#e6edf7` |
| `IN_THE_MATCH` | `●` | Soft slate fill, light text |
| `FINDING_PACE` | `◔` | Soft slate fill, light text |
| `UNAVAILABLE` | `–` | Neutral grey, `#9fb0c8` text |

- **Never** red, green or blue. Those colours are reserved for trend and momentum in the Coach View.
- The icon is **decorative** (`aria-hidden`); the word always carries the meaning. The four icons differ so that states are distinguishable without colour.
- On the banner, the same states use an **outlined pill** (cyan outline for `IN_FORM`, slate outline otherwise).

### 8.4 Computation and update

- The club computes momentum as defined in the Roster specification (§8) and maps it as above. Update frequency: after each committed rally, as for momentum.
- Period: **current set**. The label is therefore reset to `Prend ses marques` for everyone early in each set, until enough actions exist.
- The label never changes more often than **once every 30 seconds** per player (damping), to avoid flicker in front of a family audience.

### 8.5 Information popover

The `ⓘ La forme` button in the bottom strip opens a short explanation (French):

> **La forme** décrit l’allure du set en cours pour chaque joueur. « En forme » : le jeu progresse. « Dans son rythme » : le jeu est régulier. « Dans le match » : le joueur est engagé. « Prend ses marques » : pas encore assez d’actions pour juger.

---

## 9. Alerts

### 9.1 Controls

- A global toggle `Alertes moments forts` in the top strip (default **off**; the spectator opts in). The toggle is a switch with an accessible state and a bell icon.
- Alerts concern **followed players only**.
- On the first activation, the app explains what is sent and asks for notification permission if system notifications are wanted. If refused, in-app banners still work.

### 9.2 Which events raise an alert

Default alert events: `ACE`, `BLOCK`, `SET_WINNING_POINT`, `MATCH_WINNING_POINT`, `SERVICE_RUN`. `KILL` appears in the feed but does **not** raise an alert by default (too frequent). The club can change this list (§11.3).

### 9.3 Form of an alert

- **In-app banner** at the top of the screen for 4 seconds: `{icône} {phrase}` and `Set {n} · {home}-{away}`, e.g. `Ace de #9 Moreau · Set 3 · 12-11`. Tapping it selects that player and opens the feed.
- **System notification** (when allowed and the app is in the background) with the same text. No sound by default.
- Banners never cover the touch targets of the strips for more than the display time.

### 9.4 Rules

| Rule | Value |
|---|---|
| Hold window before sending (to avoid alerts later corrected) | 10 seconds after the event is committed |
| Rate limit | At most one alert per **20 seconds**; events in that window are **grouped**: `2 moments forts de #9 Moreau` |
| Corrected or deleted event inside the hold window | **No alert is sent** |
| Corrected or deleted event after the alert was sent | The alert cannot be recalled; the feed item is removed or corrected |
| Alerts for an unavailable or hidden player | Not sent |
| Quiet behaviour | No alerts during `EN DIRECT` interruption states (stale feed) |

### 9.5 Publication delay and alerts

Alerts use the **same published time** as the feed (§11.3 delay), so a spectator who watches a delayed stream is not spoiled before the screen shows the point.

---

## 10. Header, strips and footer

### 10.1 Header (outside the grid)

- Left: **Volley** (white) + **Live** (cyan), divider, `VUE SPECTATEUR`.
- Centre: `{HOME} {score} – {score} {AWAY}` and a `SET {n}` pill, followed by `● EN DIRECT` when live (cyan dot and text).
- Right: `DONNÉES DE DÉMONSTRATION` **only** when the source is flagged demo; it must never appear for real data.
- Match states: `EN DIRECT`, `TERMINÉ`, or `À VENIR · {heure}`.

### 10.2 Top strip

- Left: `MES JOUEURS` (title, bold) and the caption `Touchez l’étoile d’une carte pour suivre un joueur` (secondary, 12 pt). In add mode the caption changes (§5.4). Once three players are followed, the caption changes to `Vous suivez 3 joueurs.`
- Right: the alert switch `Alertes moments forts` (44 pt high).

### 10.3 Bottom strip

- Left: team selector (`LYON | NANTES`, 3 modules wide).
- Right: `ⓘ La forme` button (44 pt high).

### 10.4 Footer (outside the grid)

`Statistiques publiées par le club · Mises à jour en direct`, italic, secondary text. When the feed is stale, it adds `· dernière mise à jour {hh:mm}`.

---

## 11. Club publication controls

### 11.1 Principle

Everything public is **chosen by the club**. These are student-athletes: the club decides who and what is shown. The Spectator View only displays what has been **published**.

### 11.2 Player visibility

| Setting | Behaviour |
|---|---|
| `visibility = PUBLISHED` | Player appears in the Spectator View |
| `visibility = HIDDEN` | Player is absent from the roster, from search, from highlights and from alerts; followed copies are removed from followers' devices at next refresh (§5.5) |
| **Default for a new player** | **HIDDEN** until the club explicitly publishes the player (recommended practice, so that no player is shown before their consent is recorded) |

The club remains responsible for obtaining and recording any consent or institutional approval required by its rules; this specification provides the controls, not legal advice.

### 11.3 Publication settings (per team, with optional per-player overrides)

| Setting | Options | Default |
|---|---|---|
| Statistic tiles | Choose which tiles are public | All tiles of §7.3 |
| Show attempts | Add `sur {n}` to `Attaques réussies` | Off |
| Form label | On / Off (team or per player) | On |
| Highlight event types (feed) | Any of the six types | All six |
| Alert event types | Subset of the feed types | `ACE`, `BLOCK`, `SET_WINNING_POINT`, `MATCH_WINNING_POINT`, `SERVICE_RUN` |
| **Publication delay** | 0–120 seconds | 0 |
| Opponent team visible | On / Off | Off for the opponent, unless the opponent is also a VolleyLive club that has published it |

### 11.4 Opponent players

The opponent roster is shown **only** if its owner club has published it; otherwise the team selector shows only the publishing club. The Spectator View never infers or builds opponent statistics from the club's own capture.

### 11.5 Delay

The delay applies to **everything**: tiles, chart, feed, form label, alerts and the score shown in the header. It is a club-level setting; the spectator cannot change it.

---

## 12. Live behaviour

- A committed rally updates only the affected tiles, chart, feed item and form label. Partially captured rallies are never published.
- Cross-fade of at most 150 ms on a changed value; no other animation. **Cards never move or reorder.**
- Event correction or deletion recomputes the affected tiles and chart, and removes or corrects the feed item.
- Time stamps are in the **device's local time** only where shown (kick-off time, last update).
- **Stale feed:** a non-blocking banner `Connexion perdue · dernière mise à jour {hh:mm}` in the footer; displayed data stays visible and unchanged. Alerts are paused.
- **Reconnection:** missed events are loaded and the feed is rebuilt; no burst of alerts for events older than 2 minutes.

---

## 13. Empty, partial and error states

| Situation | Behaviour |
|---|---|
| No published player | Roster shows `Aucun joueur n’est publié pour cette équipe.` |
| Event type not available in the source | The dependent tile or highlight type is omitted; the detail card says nothing about it |
| No data for the selected set | Chart shows the empty state of §7.4; tiles show `–` for that scope |
| Followed player removed by the club | §5.5 |
| Match has no data yet | §7.7 |
| Network error on load | Last known data from the device (if any) with the stale banner; otherwise `Impossible de charger les données. Réessayer.` |

---

## 14. Accessibility

| Control | Accessible name (French) |
|---|---|
| Roster card body | `Voir les détails de {NOM}, numéro {n}, {poste}, {statut}, forme : {mot}` |
| Star | `Suivre {NOM}` / `Ne plus suivre {NOM}`, with `aria-pressed` |
| Followed slot body | `{NOM}, numéro {n}, joueur suivi, {statut}` |
| Alert switch | `Alertes moments forts` with on/off state |
| Chart | Text alternative `Set {n} : {k} points, dernier point à l’échange {r}.` |
| Feed | List; each item `{chip}, {phrase}`; new items announced politely once |
| Team selector | Segmented control with selected state |

- Touch targets ≥ 44 × 44 pt (stars, strips controls, switch, selector, buttons).
- Text contrast ≥ 4.5 : 1 in every state; amber and lavender text meets it on the dark card.
- Form words and the icons' distinct shapes make states readable without colour.
- Reduced motion disables the pulse, the cross-fade and banner animations.
- Keyboard / switch control: arrow keys move between cards; Space or Enter opens a card; `S` toggles follow on the focused card.
- Reading order: top strip → followed row → roster → detail card (banner, tiles, chart, feed) → bottom strip → footer.

---

## 15. UI strings (French, exact)

| Key | String |
|---|---|
| Header | `VolleyLive`, `VUE SPECTATEUR`, `EN DIRECT`, `TERMINÉ`, `À VENIR · {heure}`, `DONNÉES DE DÉMONSTRATION` |
| Top strip | `MES JOUEURS`, `Touchez l’étoile d’une carte pour suivre un joueur`, `Touchez l’étoile d’un joueur`, `Vous suivez 3 joueurs.`, `Alertes moments forts` |
| Followed row | `+ Suivre un joueur`, `Sur le terrain`, `Banc`, `Indisponible` |
| Follow feedback | `Vous suivez déjà 3 joueurs. Retirez-en un pour en ajouter.`, `Joueur retiré · Annuler`, `Ce joueur n’est plus disponible au suivi.` |
| Positions | `Pointu`, `Réceptionneur`, `Central`, `Passeur`, `Libéro` |
| Form | `En forme`, `Dans son rythme`, `Dans le match`, `Prend ses marques`, `Indisponible` |
| Banner | `Suivre`, `{poste} · {équipe}`, `Match à {heure}` |
| Tiles | `Match`, `Set {n}`, `Points`, `Attaques réussies`, `Blocs`, `Aces`, `Passes décisives`, `Défenses réussies`, `Réceptions`, `Réceptions positives` |
| Chart | `Points au fil du set`, `Set {n}`, `Échange`, `Pas encore de point dans ce set.` |
| Feed | `Moments forts`, `NOUVEAU`, `Aucun moment fort pour l’instant.`, templates of §7.5 |
| Bottom strip | `LYON`, `NANTES` (team names), `ⓘ La forme`, text of §8.5 |
| Alerts | `Ace de #{n} {NOM} · Set {n} · {home}-{away}`, `{k} moments forts de #{n} {NOM}` |
| Footer | `Statistiques publiées par le club · Mises à jour en direct`, `Connexion perdue · dernière mise à jour {hh:mm}` |
| Empty / error | `Aucun joueur n’est publié pour cette équipe.`, `Impossible de charger les données. Réessayer.` |

---

## 16. Acceptance criteria

### 16.1 Layout and geometry
- Landscape and portrait templates match §4.2 and §4.3; roster cards are **squares of one module** (±0.5 pt, §4.4).
- Strips are exactly one cell high (≥ 44 pt); the followed row is one module high.
- Capacity is 12 roster cards; larger squads scroll **only** the roster area.
- On the iPad mini in landscape, all content of §6 and §7 fits without overlap and without text under 11 pt.

### 16.2 Following
- At most three players can be followed; the fourth attempt is refused with the specified message.
- Slot colours are cyan, lavender, amber in order, fixed per slot and reused when freed.
- Unfollow shows the toast and undo restores the player **in the same slot**.
- Followed players persist on the device across restarts and across matches within the season.
- A player hidden by the club disappears from the followed row with the message of §5.5.

### 16.3 Cards and detail
- Body tap selects; star tap follows; the two zones never overlap; the star zone is ≥ 44 × 44 pt.
- Selected and followed states are visible together.
- The detail card follows §7 for each position's tile set; unavailable tiles are omitted.
- The chart is non-decreasing, shows the current-point dot, and has a text alternative.
- Tiles default to `Match`; the scope chip switches them to the chosen set without altering the chart.

### 16.4 Form
- The mapping of §8.2 is implemented exactly; `FALLING` never produces `Dans son rythme`.
- The public payload contains **no** trend states, indicator data or momentum values.
- No red, green or blue appears anywhere in the Spectator View.
- Words are present in every band and badge.

### 16.5 Highlights and alerts
- Only positive events are published; the six templates render exactly as specified.
- `NOUVEAU` appears for at most 60 seconds and disappears on view.
- Alerts follow the hold window, the rate limit and the grouping of §9.4.
- A corrected event inside the hold window never produces an alert.
- With a publication delay, tiles, chart, feed, form, score and alerts all use the delayed time.

### 16.6 Club controls
- A newly created player is hidden until published.
- Tiles, event types, alert types, form label and delay settings change what is displayed accordingly.
- Hidden players do not appear in the roster, feed or alerts.

### 16.7 States and accessibility
- Pre-match, finished, stale-feed, empty and error states follow §7.7, §12 and §13.
- Accessibility checks of §14 pass, including contrast in all states.

### 16.8 Test fixtures (minimum)

1. Followed set of three players on both teams; unfollow the second, then undo.
2. Fourth follow attempt (refused message).
3. A player hidden by the club while followed.
4. Each position's tile set (Pointu, Réceptionneur, Central, Passeur, Libéro).
5. A tile that the active data source cannot provide (omitted).
6. Set series: a player who scores in rallies 2, 7, 11, 19, 24, 25 (chart), and a player with no point (empty state).
7. Form states: `RISING`, `STABLE`, `FALLING`, `INSUFFICIENT`, `UNAVAILABLE`, and form disabled.
8. A set start where every player shows `Prend ses marques`.
9. Highlights: all six event types; a `SERVICE_RUN` of three and of five points; a corrected event.
10. Alerts: two events inside 20 seconds (grouped), one event corrected inside 10 seconds (no alert), alerts off.
11. Publication delay of 30 seconds.
12. Stale feed and reconnection after five minutes.
13. Rotation (landscape ↔ portrait) with a selected player and an active add mode.
14. Match not started, finished.

### 16.9 Usability target
A spectator finds and follows their player in **two taps** (star on the card), and sees the player's points, points over the set and latest highlights on **one screen**, without any explanation.

---

## 17. Differences between the validated mock-up and this specification

The image mock-up is the visual reference. The specification tightens or changes the following points on purpose:

| # | Mock-up | Specification |
|---|---|---|
| 1 | Roster cards slightly wider than tall (generator stretched the grid) | Strict **squares of one module** (§6.1) |
| 2 | Three followed players plus a fourth dashed "add" slot | **Maximum three**; no empty fourth slot when three are followed (§5.3) |
| 3 | Same arrow icon on every form band, including `Prend ses marques` | **Distinct icons** per state (`↗`, `→`, `●`, `◔`, `–`) (§8.3) |
| 4 | No team selector, no explanation of form | **Team selector** and `ⓘ La forme` popover in the bottom strip (§10.3) |
| 5 | No status dot on roster cards | Status dot added (§6.1), because a spectator wants to know who is on court |
| 6 | Stars on followed cards all cyan | Stars **filled in the slot colour** (§5.2, §6.1) |
| 7 | `Match` label in the stat row, chart axis to 25 rallies in a 34-rally set | **Scope toggle** `Match | Set {n}`; chart X axis follows the real rally index of the set (§7.3, §7.4) |
| 8 | Chart total (6) and tile total (14) in the same view | Allowed, but explicitly labelled by scope (§7.4) |
| 9 | Event label `Point de set` | Kept, defined as the point that **wins** the set, wording to be validated (O3) |
| 10 | Roster title `Équipe LYON` above the cards | The grid leaves no row for a title; the team is shown by the **team selector** (§4.6) |

---

## 18. Open points

| # | Topic | Baseline | Decision needed |
|---|---|---|---|
| O1 | **Form label for a falling momentum** | Neutral `Dans le match` | Keep, or show no label for these players (hide the band), or use a softer positive-neutral wording |
| O2 | Form damping and period | Current set, update at most every 30 s | Confirm; consider using the whole match for the public label to avoid `Prend ses marques` at every set start |
| O3 | Wording `Point de set` | Point that wins the set | Prefer `Dernier point du set` to avoid confusion with a set-point opportunity |
| O4 | Maximum followed players | 3 | Allow 4 by using a 2 × 1 slot variant on landscape |
| O5 | Default alert events | `ACE`, `BLOCK`, set / match winning point, `SERVICE_RUN` (≥ 3) | Confirm with real match volumes |
| O6 | Phone layout | Single-column flow outlined in §4.7 | Dedicated specification (most spectators use phones) |
| O7 | Strip height 1 cell on iPad mini landscape | 45.3 pt with 44 pt controls | Verify on device; otherwise use a two-cell top strip and reduce the roster to three module rows |
| O8 | Following across devices | Device-local only | Optional account and synchronisation in a later version |
| O9 | Opponent roster | Hidden unless published by its club | Confirm the cross-club publication rule |
| O10 | Default visibility of new players | Hidden until published | Confirm against the institution's rules on publishing student-athlete information |

---

## 19. Implementation sequence

1. Add the Spectator templates to the grid implementation (§4), reusing the system strips and the 1 × 1 player card of the Roster specification.
2. Implement the **public data contract** (§3) and the club-side publication pipeline (visibility, delay, tile selection).
3. Implement the **form derivation** from momentum with the mapping of §8.2, and the damping of §8.4.
4. Build the **roster card (spectator variant)** and validate it on the iPad mini in landscape.
5. Build the **followed row**, slot colours, add mode, limit and undo, with device-local persistence.
6. Build the **detail card**: banner, stat tiles with scope toggle, chart, feed.
7. Implement **highlights** (event derivation from committed rallies, templates, `NOUVEAU`).
8. Implement **alerts** (hold window, rate limit, grouping, permissions).
9. Add live updates, correction handling, stale-feed behaviour and match states.
10. Add accessibility labels, keyboard shortcuts and reduced-motion handling.
11. Add the club publication console (§11).
12. Validate the full fixture and device matrix (§16.8); decide the open points with the staff.

---

## 20. Annex — Changes to apply to the other specifications

**Grid and cards specification (v1.0 → v1.1)**

| Section | Change |
|---|---|
| §5.3 Catalogue | Add `followedPlayerCard` (variants **2 × 1** and **3 × 1**), `spectatorPlayerCard` (**1 × 1**, fixed) and `spectatorPlayerDetail` (**6 × 4**) |
| §6 Templates | Add the Spectator templates of §4.2 and §4.3 of this document |
| §12.7 Test matrix | Add the Spectator View on all devices and orientations |

**Roster specification (v1.0 → v1.1)**

| Section | Change |
|---|---|
| §6 Player card | Note that the Spectator View reuses the card with a star, an always-visible position label and a form band |
| §8 Momentum | Add that momentum is the **source** of the public form label (mapping of §8.2 of this document); the public payload never exposes momentum itself |

**Colour rule (all specifications)**

- Green, blue and red remain reserved for **trend and momentum** in the Coach View and never appear in the Spectator View.
- Cyan, lavender and amber identify players (slots) and are never used to express level.

---

## 21. Product rule

**One star to follow a player; one screen to understand how the match is going for them.**
Positive and neutral words, success counts, a points curve and highlights keep families and fans close to the game, while the club decides what is public and the coach's tools stay in the Coach View.
