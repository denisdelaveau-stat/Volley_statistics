# UI-COACH-DUEL — Coach View: « Duel de poste », complement of the two-column player sheet

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-DUEL` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 2.0 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-12-07 |
| Source of truth | None yet. The two-column layout, its indicators, charts, tabs and rules are those of `docs/specs/UI-PLAYER-CARD.md` 4.15 (implemented as the player model `VolleyPlayer` and the components `VolleyPlayerUI`). Planned modules (names indicative) for what this spec adds: `js/coach-duel.js` (entry, pair, detail panel), `js/shared-player-model.js` (setter distribution). |
| Related specs | [UI-PLAYER-CARD](../docs/specs/UI-PLAYER-CARD.md) (4.15: the Duel layout, `-125` to `-138`), [UI-COACH-ROSTER](../docs/specs/UI-COACH-ROSTER.md) (launch from the roster), [UI-COACH-COMPARE](UI-COACH-COMPARE.md) (position comparison page, one trend), [DOM-STATS](../docs/specs/DOM-STATS.md), [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md), [DOM-SUBS](../docs/specs/DOM-SUBS.md), [UI-COACH](../docs/specs/UI-COACH.md), [UI-COACH-LIVE](../docs/specs/UI-COACH-LIVE.md) |

> **Implementation status (2026-12-08, builds 294 to 308).** Built: the entry from « Équipe » (« Lancer le Duel de poste »,
> two players of the same position, `UI-COACH-ROSTER-14`), the two identity cards, the period choice and the picker of the
> second player, the two-column sheet (K1 tiles with the two halves, the difference chevrons and the two curves; K2 rows
> mirrored; K3 folded; the two attack panels), no verdict, « ← Retour » to « Équipe » (`js/coach-duel.js`,
> `js/coach-duel-model.js`, `css/coach-duel.css`; tests `tests/coach/test_duel_page.py`, `tests/unit/duel-model.test.js`).
> Open: the tap detail panel, the setter distribution « Où ils distribuent », the « Match » tab, live behaviour. The
> difference rule as built: equality under 2 points (0.1 per set), chevrons at 2, 5 and 10 points (0.1, 0.25, 0.5 per set),
> colour of the status of the higher value, workload indicators grey with no chevron, a missing side shown « – ».

## 1. Purpose

The « Duel de poste » is the substitution-oriented companion of the position views. It compares two players of the
same position, usually the one on court and one from the bench, and answers, for the coach during a timeout: « If I
bring the other player in, what do I gain and what do I lose? ».

Since version 2.0 the Duel is **the player sheet in two columns** (`UI-PLAYER-CARD` 4.15): the butterfly chart, the
superimposed curves, « Où ils marquent », « Attaque sous pression », the header with A and B, the chevrons and the
rule of « no verdict » are already specified and built there, from the same model. The earlier version of this spec
described its own regions A to E; they are retired (section 4.4) and not drawn a second time.

This spec keeps only what the sheet does not have:

1. how the Duel is entered, which pair it opens with, and how the pair is changed (`-01` to `-13`);
2. the **detail panel** opened by a tap on an indicator, with the raw values, the reference and the fields specific to
   the position (`-87` to `-92`);
3. the **live behaviour**: what is recomputed, how it moves, what never moves (`-93` to `-97`);
4. the **setter distribution** « Où ils distribuent », which the sheet has not (`-98` to `-102`, `-159`);
5. the **usability target** of the screen (`-160`).

## 2. Scope

- In scope: entry points, default pair and picker, the detail panel, live updates, the setter distribution, the other
  positions' rules, the usability target.
- Out of scope: the layout of the two columns, the indicators, the charts, the tabs and the colours (UI-PLAYER-CARD);
  the roster screen and its selection (UI-COACH-ROSTER); the position comparison page (UI-COACH-COMPARE); the grid
  (UI-COACH-GRID, on hold).

## 3. Definitions

- Pair: the two players A (left) and B (right) of the same position.
- Detail panel: the small panel opened by a tap on an indicator tile or row of the Duel, holding the figures behind it.
- Setter distribution: the share of a setter's eligible sets by target (role of the hitter who attacks next in the
  rally, and the player), described, never evaluated.
- Other terms (K1 / K2 / K3, tiers, low sample, status colours): UI-PLAYER-CARD.

## 4. Requirements

### 4.1 Entry, scope and principles

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-01` | The Duel opens from the player sheet (« Comparer », UI-PLAYER-CARD-66) and from the roster (UI-COACH-ROSTER launch); the button is absent when the position has fewer than two players in the roster. « ← Retour » returns to the origin (sheet or roster), with its tab and selection. | UI-PLAYER-CARD-66; UI-COACH-ROSTER-77 |
| `UI-COACH-DUEL-02` | The Duel writes nothing: the choice of players and period lives in the Coach View state for the session and no storage key is created. | UI-COACH-04, SYS-ARCH-07 |
| `UI-COACH-DUEL-03` | The Duel is a fixed page: its content cannot be recomposed or configured by the user; the only choices are the two players and the period. | REQ1, REQ2, UI-COACH-HOME-18 |
| `UI-COACH-DUEL-04` | A Duel compares exactly two players of the same position, never more. | UI-PLAYER-CARD-125 |
| `UI-COACH-DUEL-05` | The screen is descriptive only: no text says « avantage », « meilleur », « recommandé » or « remplacer », no synthetic score, no ranking, no count of « indicators won ». | UI-PLAYER-CARD-137 |
| `UI-COACH-DUEL-07` | Only the events of the open match in the selected period are used; previous matches and season data are never mixed in. | PD |
| `UI-COACH-DUEL-08` | When the source lacks a field an element needs, the element shows its explicit « not available » state; no value is estimated and a missing value is never shown as zero. | DOM-STATS-06, UI-PLAYER-CARD-133 |
| `UI-COACH-DUEL-10` | Every value comes from the player model (`VolleyPlayer.stats`) recomputed on each render; no region keeps a total of its own. | UI-PLAYER-CARD-04 |

### 4.2 Players and identity

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-11` | The default pair is the player of the position on court (left, the opened player when several are on court) against the first bench player of the position in ascending jersey number whom DOM-SUBS lets enter (right); a bench player opened from the roster or the sheet takes the right slot. | DOM-SUBS |
| `UI-COACH-DUEL-12` | « ⇄ Changer B » (UI-PLAYER-CARD-126) opens a picker listing the players of the same position; the coach can change either player. No suggestion is made. | UI-PLAYER-CARD-126 |
| `UI-COACH-DUEL-13` | The presence of an identity card reads « Sur le terrain », « Sur le banc » or « Indisponible » (a player who cannot enter: DOM-SUBS-04, -05, -08, -09, or a libero out under DOM-LIBERO). | DOM-SUBS; `coach.onCourt`, `coach.onBench` |

### 4.3 Launch payload (from the roster)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-159` | The launch carries `{ screen: "DUEL", position, left: { playerId }, right: { playerId }, period }` (section 6); the Duel opens with exactly these two players and the period of the Coach View, and rejects a payload whose players do not share the position. | UI-COACH-ROSTER 6.4 |

### 4.4 Retired in 2.0

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-06`, `-09`, `-14` to `-86` | Retired in 2.0 (product owner, 2026-12-07): regions A to E, the frozen layout, the butterfly chart, the sparklines, « Où ils marquent », « Attaque sous pression », the metrics windows and sample thresholds, the alignment with the sheet and their tokens are those of UI-PLAYER-CARD 4.15 and 4.16 (`-125` to `-138`, `-153`, `-154`, `-155`) and of DOM-STATS / DOM-THRESHOLDS; the zone and pressure rules of version 1.x are replaced by the rules decided on 2026-12-05 and 2026-12-06 (UI-PLAYER-CARD `-153`, `-154`). | Product decision of 2026-12-07 |

### 4.5 Detail panel

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-87` | Every function works by tap (hover is only an enhancement): an indicator tile or row opens its detail panel; the identity card opens the picker (`-12`); a court zone and a segment of the pressure bar open a popover with their raw counts. | PD |
| `UI-COACH-DUEL-88` | The detail panel of an indicator is the place where the raw figures appear in full; its layout is in section 7. | PD |
| `UI-COACH-DUEL-89` | The panel shows the source of the reference: « Individuel », « Équipe », « Défaut compétition » or « Défaut système »; in this version only « Défaut compétition » (the DOM-THRESHOLDS preset) occurs. | DOM-THRESHOLDS-12 |
| `UI-COACH-DUEL-90` | The panel adds fields specific to the position (section 7): attack, kill %, failure %, front-row / back-row / transition split, by rotation and zone when available; block, points, controlled touches, errors, opportunities, opportunities per set; defence, ✓ / O / ✕ distribution, number of actions, errors; serve, aces, errors, serves in. | PD |
| `UI-COACH-DUEL-91` | The panel title reads « NAME · INDICATOR · period », for example « MOREAU · ATTAQUE · SET 3 ». | PD |
| `UI-COACH-DUEL-92` | A small comparison table for the tapped indicator (both players: raw value, sample, delta to the reference, confidence, trend) appears on demand in the panel; it is the only tabular element. | PD |

### 4.6 Live behaviour

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-93` | A validated capture or provider event recomputes only the affected player and indicator: tile values, curve endpoint, trend, zone shading and pressure segments. | PD |
| `UI-COACH-DUEL-94` | Bar lengths change with a transition of at most 250 ms, solid / hatched changes cross-fade in at most 150 ms, no full-screen animation; with reduced motion there is no transition. | SYS-DESIGN-06 |
| `UI-COACH-DUEL-95` | A correction, a deletion (undo) or a substitution recomputes the affected windows, percentages, trends and low-sample marks. | UI-COACH-OPP-17, -18 |
| `UI-COACH-DUEL-96` | Left / right order, row order and the positions of the sections never change during live updates. | PD |
| `UI-COACH-DUEL-97` | When the source is a live feed that is stale, a non-blocking indicator in the header gives the time of the last update. | SYS-SHARE / SYS-SYNC feeds |

### 4.7 Other positions and the setter distribution

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-98` | The arrangement is the one of the sheet for every position; only the indicators of K1, K2 and K3 follow `VolleyPlayer.tiers(position)`. | UI-PLAYER-CARD-125 |
| `UI-COACH-DUEL-100` | For a setter the sheet tab « Attaque » is replaced by « Où ils distribuent »: the share of the eligible sets by target (role of the hitter who attacks next, and the player), as neutral segments with the sample of each; it is descriptive, a balanced distribution is never shown as better. | Product decision of 2026-12-07; UI-COACH-COMPARE-26 |
| `UI-COACH-DUEL-101` | The libero duel has no attack and no block indicator (the position has none in the tiers). | DOM-THRESHOLDS-05, -06 (L not applicable) |
| `UI-COACH-DUEL-102` | A single-player position (a 5-1 setter, a single libero) cannot use the duel (`-01`); it uses the single-player mode of the position view (UI-COACH-COMPARE). | PD |
| `UI-COACH-DUEL-160` | The reception and attack variants proposed in version 1.x for the middle blockers and the libero (« Attaque selon la qualité de passe », « Où ils reçoivent », « Réception selon le service ») are not required; they stay open points (O3). | Product decision of 2026-12-07 |

### 4.8 Usability target

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-161` | During a timeout, the coach identifies in about 2–3 seconds who leads each dimension, who is above or below the staff reference, who is rising or declining, where each scores and how each attacks under pressure, with the raw numbers one tap away (`-87`). Manual timed trial with the staff on the iPad, with the reference fixture. | PD |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | Entry points absent; no Duel. |
| Position with one player | No Duel button (`-01`); single-player mode of the position view (`-102`). |
| Picked player unavailable | « Indisponible » (`-13`); the coach can still compare, no value is hidden. |
| No data for an indicator | « – » on that side, no chevron, no gap (UI-PLAYER-CARD-133). |
| Stale feed | Indicator of the last update (`-97`). |

### Impact on official specs

| Spec | Change |
|---|---|
| UI-PLAYER-CARD | 4.15 stays the owner of the layout; add the detail panel (`-87` to `-92`) and the setter tab (`-100`) to its Duel variant. |
| UI-COACH-ROSTER | Launch payload (section 6) is the one of `-159`. |
| UI-COACH-COMPARE | The Duel reads the same trend and catalogue as the sheet (no second definition). |
| DOM-STATS | New requirement for the setter distribution (`-100`, from UI-COACH-COMPARE-26). |

### Open points

| # | Topic | Baseline | Decision needed |
|---|---|---|---|
| O1 | Detail panel on a phone | Panel as a bottom sheet on iPad | Confirm the shape at narrow widths (the Coach View is iPad only). |
| O2 | Reference source | Only « Défaut compétition » occurs | When « Individuel » or « Équipe » references exist. |
| O3 | Other positions | Variants of version 1.x not required | Whether the middle blockers and the libero need their own region (`-160`). |
| O4 | Data for the setter distribution | Needs the target role of the next attack in the rally | Check the capture records it (SYS-DATA 6.3, UI-CAPTURE-02). |

## 6. Data

Launch payload (Roster → Duel de poste), produced by UI-COACH-ROSTER:

```json
{
  "screen": "DUEL",
  "position": "OPP",
  "left":  { "playerId": "p9",  "slot": "LEFT"  },
  "right": { "playerId": "p14", "slot": "RIGHT" },
  "period": "CURRENT_SET"
}
```

Values: `VolleyPlayer.stats(source, number, scope)` for each player (UI-PLAYER-CARD 4.14), with the setter distribution as
an added member `distribution: { total, byTarget: [{ role, playerId, n, share }] }` (`-100`).

## 7. Interface

Detail panel of an indicator (same fields for both players, A left and B right):

```text
MOREAU · ATTAQUE · SET 3
Efficacité            +34 %
Kills                 12
Tentatives            29
Fautes                2
Attaques bloquées     1
Repère staff          +30 %   (Défaut compétition)
Écart au repère       +4 pts
Échantillon           29 attaques   NORMAL
Tendance              En hausse
```

| Indicator | Additional fields (`-90`) |
|---|---|
| Attack | Kill %, failure %, front-row / back-row / transition split, by rotation and zone when available |
| Block | Points, controlled touches, errors, opportunities, opportunities per set |
| Defence | ✓ / O / ✕ distribution, number of actions, errors |
| Serve | Aces, errors, serves in |

Setter distribution `Où ils distribuent`: one stacked bar per player, segments by target role (Pa / R4 / C / Po in the
vocabulary of UI-PLAYER-CARD), the share and the count written in each segment, no status colour.

## 8. Accessibility and language

Every element opened by a tap has an accessible name; the detail panel is a dialog that returns the focus to the tile
that opened it; the chevrons and gaps keep their written value (UI-PLAYER-CARD-138); colour is never the only signal.
Texts: `duel.*` keys in French and English (`duel.detail.*`, `duel.distribution.*`).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-COACH-DUEL-01` to `-13`, `-159` | Planned: `tests/coach/test_duel.py` (entry from the sheet and the roster, default pair, picker, payload) |
| `UI-COACH-DUEL-87` to `-92` | Planned: `tests/coach/test_duel.py` (tap opens the panel, fields by position) |
| `UI-COACH-DUEL-93` to `-97` | Planned: `tests/unit/duel-live.test.js` (only the affected player is recomputed) |
| `UI-COACH-DUEL-98` to `-102`, `-160` | Planned: `tests/unit/player-model.test.js` (distribution) and `tests/coach/test_duel.py` |
| `UI-COACH-DUEL-161` | Manual: timed trial on the iPad with the staff, reference fixture, target 2–3 seconds |

### Implementation sequence

1. Entry points, default pair, picker and the launch payload, on the sheet in two columns (UI-PLAYER-CARD 4.15).
2. The detail panel with the fields by position.
3. Live recomputation rules and the reduced-motion behaviour.
4. The setter distribution (model member, then the tab).
5. The timed trial with the staff.

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-04 | First version on the spec template, from `VolleyLive_Duel_poste_spec.md` (v1.0 of the draft: « Duel de poste » detailed specification, validated visual reference renamed `UI-COACH-DUEL.png`); aligned with the official specs: periods « SET n » / « MATCH » / « 10 DERNIERS », statuses « Sur le terrain » / « Sur le banc », DOM-THRESHOLDS formulas and sample rules, Coach View efficiency format, REQ1 / REQ2 flagged. |
| 1.1 | 2026-12-04 | Aligned on the player sheet (`UI-PLAYER-CARD` 0.3): the « Face à face » butterfly, the eight sparklines and the slot colours are replaced by the K1 / K2 / K3 tiers, the difference chevrons, the superimposed curves and the red « ! » for a low sample (`-113` to `-123`); trend rule of the Duel removed (DOM-STATS-13 applies); `-05`, `-06` reworded; open points O19 to O21; retired rows marked in sections 4.2 to 4.6. |
| 1.2 | 2026-12-04 | Regions D and E are the components of the tab « Attaque » of the sheet (`UI-PLAYER-CARD` 0.5, 4.16): `-122` reworded (no tab « Impact » in the Duel), `-124`, `-125` added, `-57` and `-73` reworded (red « ! » instead of text); open point O22. |
| 2.0 | 2026-12-07 | Reworked with the product owner: the Duel is the player sheet in two columns (UI-PLAYER-CARD 4.15). Regions A to E, their layout, charts, windows and tokens retired (`-06`, `-09`, `-14` to `-86`); kept: entry, pair and picker (`-01` to `-13`), detail panel (`-87` to `-92`), live behaviour (`-93` to `-97`), setter distribution (`-100`); new `-159` (payload), `-160`, `-161` (usability target). |
