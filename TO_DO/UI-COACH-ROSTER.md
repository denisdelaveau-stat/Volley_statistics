# UI-COACH-ROSTER — Coach View: roster screen and player cards with momentum

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-ROSTER` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 1.4 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-12-07 |
| Source of truth | None yet. Planned modules (names indicative): `js/coach-roster.js` (page, selection), `js/coach-roster-model.js` (roster entries, momentum), `css/coach-roster.css`, `js/coach-nav.js` (tab), `js/coach-home.js` (card). The application as built has « Joueurs » (UI-COACH-PLAYERS) and PLAYER FOCUS (UI-COACH-LIVE) but no roster of cards, no player momentum and no duel selection. |
| Related specs | [UI-COACH-GRID](UI-COACH-GRID.md) (on hold since 2026-12-07: the Roster uses a simple CSS grid of square cards, section 4.2), [UI-COACH-DUEL](UI-COACH-DUEL.md) (destination of the duel launch), [UI-COACH-COMPARE](UI-COACH-COMPARE.md) (position-specific indicators, rolling windows, trend classification, sample thresholds); as built: [UI-COACH](../docs/specs/UI-COACH.md), [UI-COACH-HOME](../docs/specs/UI-COACH-HOME.md), [UI-COACH-PLAYERS](../docs/specs/UI-COACH-PLAYERS.md), [UI-COACH-LIVE](../docs/specs/UI-COACH-LIVE.md) (PLAYER FOCUS), [UI-COACH-OPP](../docs/specs/UI-COACH-OPP.md), [DOM-STATS](../docs/specs/DOM-STATS.md), [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md), [DOM-LINEUP](../docs/specs/DOM-LINEUP.md), [DOM-SUBS](../docs/specs/DOM-SUBS.md), [DOM-LIBERO](../docs/specs/DOM-LIBERO.md), [SYS-DESIGN](../docs/specs/SYS-DESIGN.md), [SYS-I18N](../docs/specs/SYS-I18N.md), [SYS-DATA](../docs/specs/SYS-DATA.md), [SYS-JSON](../docs/specs/SYS-JSON.md); drafts: [UI-SPECTATOR-FOLLOW](UI-SPECTATOR-FOLLOW.md), [UI-COACH-ANALYSIS](UI-COACH-ANALYSIS.md) (siblings that also show players), [SYS-SYNC](SYS-SYNC.md) (provider sources) |

## 1. Purpose

The Roster screen « Effectif » shows every player of our team as a minimal square card with a **momentum band**
(rising / stable / falling). Tapping a card opens the **player page** (PLAYER FOCUS, [UI-COACH-LIVE](../docs/specs/UI-COACH-LIVE.md)).
Tapping its **selection circle** picks it as an input of the **Duel de poste** ([UI-COACH-DUEL](UI-COACH-DUEL.md)); two
players of the same position launch the duel. It is for the coach, at any moment of a match or during preparation, on
an iPad (portrait and landscape), on a simple CSS grid of square cards (4.2). It gives:

1. a complete overview of the squad on one screen, readable in about 2–3 seconds;
2. a minimum of information per player: who is on court, and who is moving up or down;
3. a one-tap entry to each player's dedicated page;
4. a two-tap path to the Duel de poste: select two players, launch.

The prototype validated by the coach (interactive, illustrative data) is the visual and behavioural reference; its
differences with this spec are listed in the last table of section 5.

![Prototype of the Roster screen (illustrative data)](UI-COACH-ROSTER.png)

### 1.1 User journeys

Open a player page:

```text
Effectif ──tap card──▶ Player page ──"← Retour à l’effectif"──▶ Effectif (tab and selection preserved)
```

Launch a duel from the roster:

```text
Effectif ──tap circle (player A)──▶ same-position filter active
         ──tap circle (player B)──▶ action bar ready
         ──tap "Lancer le Duel de poste"──▶ Duel de poste (A and B)
```

Compare from a player page:

```text
Player page ──"Comparer avec un autre joueur"──▶ Effectif with this player pre-selected
             and the tab set to his position ──tap circle (player B)──▶ launch
```

Back navigation: returning from the player page or from the duel always restores the same tab, the same selection and
the same scroll position of the roster (`-78`).

## 2. Scope

- In scope: the Roster page (placement, layout, tab strip, player card, duel selection, action bar, legend),
  the player momentum (inputs, rule, display), the minimal contract the player page must honour, live behaviour,
  accessibility and interface texts.
- Out of scope: a reusable grid system and card catalogue (UI-COACH-GRID, on hold); the Duel de
  poste screen ([UI-COACH-DUEL](UI-COACH-DUEL.md)); the indicator catalogue, rolling windows and trend classification
  ([UI-COACH-COMPARE](UI-COACH-COMPARE.md)); the content of the player page beyond the contract of section 4.8
  (PLAYER FOCUS, [UI-COACH-LIVE](../docs/specs/UI-COACH-LIVE.md)); the opponent roster (needs opponent data).
- Relationship with the existing pages (details in section 5, « Impact on official specs »): the Roster is a new page
  next to « Joueurs » ([UI-COACH-PLAYERS](../docs/specs/UI-COACH-PLAYERS.md)); it extends the opening of PLAYER FOCUS
  ([UI-COACH-LIVE-07](../docs/specs/UI-COACH-LIVE.md), [UI-COACH-PLAYERS-04](../docs/specs/UI-COACH-PLAYERS.md)) and
  supersedes none of their requirements in v1. Whether it later replaces the ranking table of « Joueurs » is an open
  decision (`O10`).
- Not in v1 (non-goals): no overall player rating, ranking or sorting by performance; no automatic duel suggestion or
  « recommended replacement »; no editing of the roster itself; no more than two players per duel; no free layout
  editing of this screen (fixed template).
- Possible evolutions (not in v1, no requirement yet):

| Idea | Note |
|---|---|
| Larger card variant (2 × 2 cards) shown in position tabs | Adds one arrow and word per indicator on the card itself and uses the empty area when a tab shows only 2–6 players; needs its own variant in [UI-COACH-GRID](UI-COACH-GRID.md) (`O9`). |
| Marker for `mixedSignals` on the card | See `O3`. |
| Replace the second selected player in one tap | Today the coach must deselect first (`-44`, `O5`). |
| Sort options (jersey, position, status) | The default order stays stable; any sort is an explicit coach choice, never based on performance by default. |
| Opponent scouting roster | Out of scope: requires opponent data. |

## 3. Definitions

Shared terms (rally, line-up, libero, zones) are in the [glossary](../docs/specs/README.md).

- Roster page, « Effectif »: the page of this spec. Player page: PLAYER FOCUS ([UI-COACH-LIVE-08](../docs/specs/UI-COACH-LIVE.md) to `-17`).
- « Poste »: in the strings of this spec (« Duel de poste », « Autre poste », « poste : {poste} ») the playing position of
  a player (role). It is not the « Poste n » (court zone) shown by PLAYER FOCUS ([UI-COACH-LIVE-09](../docs/specs/UI-COACH-LIVE.md)); see `O15`.
- Position code: `S` (setter), `OH` (outside hitter), `MB` (middle blocker), `OPP` (opposite), `L` (libero), as in
  [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md) and the « Joueurs » role filter ([UI-COACH-PLAYERS-01](../docs/specs/UI-COACH-PLAYERS.md)).
- Status of a player: on court, on the bench, unavailable (`-10`, `-11`).
- Momentum (of a player): the direction, over the period, of the trends of the PERFORMANCE indicators of his position:
  rising, stable, falling, insufficient or unavailable. It is not a level, not the team momentum of the Spectator View
  ([DOM-STATS-18](../docs/specs/DOM-STATS.md), « MOMENTUM ACTUEL ») and not the « Dynamique collective » of the Coach View.
- Indicator kind: PERFORMANCE (counted in momentum), WORKLOAD (how much the player is used: more usage is not a better
  trend) or PROFILE (descriptive, never evaluative). Trend state: `RISING`, `STABLE`, `FALLING`, `NOT_COMPUTABLE`
  (from [UI-COACH-COMPARE](UI-COACH-COMPARE.md)).
- Card side `s`: the side of a square player card (at least 150 px, 4.2); gap `G` = 10 px. Strip: a full-width band at
  least 44 px high, used for controls (tab strip, action bar). Sizes are in CSS px (the source draft said pt; on the
  iPad 1 pt = 1 CSS px, as in [SYS-DESIGN-04](../docs/specs/SYS-DESIGN.md)).
- Selection circle: the 22 px circle at the top right of a card, inside a 44 × 44 px hit zone. Position lock: once a first
  player is selected, only players of his position stay eligible. Slot: left (cyan) or right (lavender) side of the duel.
- Period: the Coach View period « SET n », « MATCH » or « 10 DERNIERS » ([UI-COACH-09](../docs/specs/UI-COACH.md),
  [DOM-STATS-08](../docs/specs/DOM-STATS.md)).

## 4. Requirements

The visual values (colours, sizes) are the Nuit values of the validated prototype; every colour is a theme token
(`-93`). Interface texts are quoted in French and listed in section 8.

### 4.1 Page, principles and data

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROSTER-01` | The Coach View has a page « Effectif » reached from a tab « Effectif » placed after « Joueurs » and from a Home card, both fixed in place and content (no user configuration). | Product decision (proposed); [UI-COACH-02](../docs/specs/UI-COACH.md), [UI-COACH-HOME-03](../docs/specs/UI-COACH-HOME.md), `-18` (REQ1, REQ2) |
| `UI-COACH-ROSTER-02` | The page reads the Coach View data source and writes nothing to the match or to storage; its screen state (tab, selection, position lock, scroll) lives in memory only and is reset when the source changes. | [UI-COACH-04](../docs/specs/UI-COACH.md), `-05`, `-07`; SYS-ARCH-07 |
| `UI-COACH-ROSTER-03` | Every player of our roster is shown as one minimal square card: jersey number, status, surname, position (in « Tous » only) and momentum, nothing else. | Principle 1 (validated prototype) |
| `UI-COACH-ROSTER-04` | The page is descriptive only: it never recommends a player, a duel or a substitution, never gives an overall player rating, and never ranks or sorts players by performance. | Principles 3 and 5; non-goals |
| `UI-COACH-ROSTER-05` | The page does not edit the roster (names, numbers, positions) and has no layout editing: it is a fixed template. | Non-goals; [UI-COACH-HOME-18](../docs/specs/UI-COACH-HOME.md) |
| `UI-COACH-ROSTER-06` | Insufficient data is shown as insufficient (« Insuffisant »), never as stable and never as zero. | Principle 7 |
| `UI-COACH-ROSTER-07` | Every colour that carries a meaning is paired with an arrow and a word. | Principle 4; [SYS-DESIGN-08](../docs/specs/SYS-DESIGN.md) |
| `UI-COACH-ROSTER-08` | Manual capture, imported documents and any future provider adapter feed the same canonical event model; momentum is computed from indicator trends only, and when a source cannot supply an event type the dependent indicator is `NOT_COMPUTABLE`, nothing is estimated. | [SYS-JSON-01](../docs/specs/SYS-JSON.md); [SYS-SYNC](SYS-SYNC.md) for provider adapters |
| `UI-COACH-ROSTER-09` | A roster entry (section 6) is built for each player of our team from the Coach View data: identifier, jersey number, display name, position code, status, momentum and counted indicators. | [SYS-DATA](../docs/specs/SYS-DATA.md) 6.2, [SYS-JSON-07](../docs/specs/SYS-JSON.md) |
| `UI-COACH-ROSTER-10` | A player is on court when he is among the six players of LIVE COURT, libero included (court of the last rally of the source, from the line-up snapshot of that rally); a present, available player not on court is on the bench. | [UI-COACH-LIVE-03](../docs/specs/UI-COACH-LIVE.md), [SYS-JSON-09](../docs/specs/SYS-JSON.md), [DOM-LIBERO](../docs/specs/DOM-LIBERO.md) |
| `UI-COACH-ROSTER-11` | A player is unavailable when he is not present in the match (`present` / `active` false), is a libero declared unable to play, or was replaced by an exceptional substitution (he cannot come back). | Product decision (proposed, `O14`); [DOM-LIBERO-14](../docs/specs/DOM-LIBERO.md), [DOM-SUBS-08](../docs/specs/DOM-SUBS.md) |
| `UI-COACH-ROSTER-12` | When the court rests on an inferred context (Capture v1 rebuilt in memory), the status marks carry `data-json-backed="false"` and are never presented as measured. | [UI-COACH-08](../docs/specs/UI-COACH.md), [SYS-JSON-16](../docs/specs/SYS-JSON.md) |
| `UI-COACH-ROSTER-13` | Without a match the page shows the empty variant of the Coach View (« Aucun match chargé », « MATCH LIVE », « CHARGER JSON ») and no card; no demonstration data is ever loaded (the prototype dataset is a test fixture only). | [UI-COACH-15](../docs/specs/UI-COACH.md) |
| `UI-COACH-ROSTER-14` | The position of a player is one of `S`, `OH`, `MB`, `OPP`, `L`, taken from the roster position (Capture v1 `setter`, `oh`, `mb`, `opp`, `libero`; unified v2.1 `SET`, `OH`, `MB`, `OPP`, `LIB`) and used for the whole match. | [SYS-DATA](../docs/specs/SYS-DATA.md) 6.2, [SYS-JSON-07](../docs/specs/SYS-JSON.md), [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md) |

### 4.2 Layout

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROSTER-15` | The page is a fixed layout of three bands: a tab strip on top, the card area, and an action strip at the bottom, the two strips being full-width and at least 44 px high (the tab strip 48 px), outside the header and footer. The card area is a CSS grid of square cards (`aspect-ratio: 1 / 1`), gap 10 px, with a fixed number of columns by width: 5 from 1000 px, 4 from 700 px, 3 from 648 px, 2 below (`-20`); there is no grid system, no template per device and no user recomposition (REQ1, REQ2). | [SYS-DESIGN-04](../docs/specs/SYS-DESIGN.md); decisions of 2026-12-07 |
| `UI-COACH-ROSTER-16` | Few, big cards: a card is about 208 px wide in landscape (5 per row on an iPad 11″) and about 190 px in portrait (4 per row); it never goes under 150 px. Nine cards on one line (106 px each) was judged unreadable at the first iPad test. The card area shows as many rows as the height allows before it scrolls. | Decision of the product owner, 2026-12-07 |
| `UI-COACH-ROSTER-17` | The text sizes of the card grow with the width of the window (`clamp`): number 36 to 52 px, surname 16 to 22 px, position 13 to 17 px, band 14 to 19 px (34 to 46 px high); the minimum values are those of `-26` to `-35`. | Decision of 2026-12-07 |
| `UI-COACH-ROSTER-18` | Cards flow left to right, top to bottom from the top left. In « Tous » they are grouped by position in the fixed order Réceptionneurs, Pointus, Centraux, Passeurs, Libéros, then by ascending jersey number; in a position tab by ascending jersey number; the order never depends on momentum, status or selection. | Principle 6; [UI-COACH-HOME-04](../docs/specs/UI-COACH-HOME.md) (positions never change) |
| `UI-COACH-ROSTER-19` | When the roster has more cards than the capacity, the card area scrolls vertically; the strips and the header stay fixed; position tabs do not need scrolling in normal use; the unused area of a tab (typically 2–6 cards) stays empty. | Layout rule |
| `UI-COACH-ROSTER-20` | In a window narrower than 648 px the cards are shown in a 2-column list, with the tab strip fixed at the top and the action bar fixed at the bottom. | [SYS-DESIGN-05](../docs/specs/SYS-DESIGN.md) |

### 4.3 Tab strip

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROSTER-21` | The tab strip has six equal-width segments, as high as the strip (at least 44 px): « Tous », « Réceptionneurs », « Pointus », « Centraux », « Passeurs », « Libéros ». | Product decision |
| `UI-COACH-ROSTER-22` | The selected tab is filled with the accent colour and has a 1 px border in the selection colour (Nuit: teal `#0e5f66`, cyan `#21e4df`). | Prototype; theme tokens (`-93`), `O13` |
| `UI-COACH-ROSTER-23` | The default tab is « Tous », except when the page is entered from a player page (`-77`): then it is the tab of the player's position. | Journey of section 1.1 |
| `UI-COACH-ROSTER-24` | When a segment is narrower than about 110 px, the labels switch to the short codes « Tous », OH, OPP, MB, S, L; the accessible name always stays the full French label. | Prototype; position codes of [UI-COACH-PLAYERS-01](../docs/specs/UI-COACH-PLAYERS.md) |
| `UI-COACH-ROSTER-25` | Changing the tab never clears the selection: the selection is global, the selected players of another position stay selected although their cards are not visible, and the action bar always names them; the position lock does not depend on the visible tab. | Product decision |

### 4.4 Player card

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROSTER-26` | The jersey number is in italic, heavy weight, 36 px. | Prototype; decision of 2026-12-07 |
| `UI-COACH-ROSTER-27` | The status dot follows the number: `●` on court, `○` on the bench, `⊘` unavailable; it is decorative and the accessible label carries the status in words. | Principle 4; [SYS-DESIGN-08](../docs/specs/SYS-DESIGN.md) |
| `UI-COACH-ROSTER-28` | The surname is uppercase, bold 16 px, on one line: if too long it is truncated with an ellipsis; the accessible label carries the full name. | Prototype |
| `UI-COACH-ROSTER-29` | The position label (13 px) is shown only in « Tous » and hidden in a position tab (redundant); the free space is left empty, no other element reflows. | Prototype |
| `UI-COACH-ROSTER-30` | The position label is the role chip of its position with the shared role colours (OPP, SET, OH, MB, LIB); role colours identify the position only, never performance. | Product decision (proposed, `O16`); [SYS-DESIGN-02](../docs/specs/SYS-DESIGN.md), [UI-COACH-OPP-02](../docs/specs/UI-COACH-OPP.md) |
| `UI-COACH-ROSTER-31` | The momentum band is a full-width strip at the bottom of the card, 34 px high, with a 3 px top border in the momentum colour and the arrow and word in 14 px bold in the same colour. | Prototype |
| `UI-COACH-ROSTER-32` | The selection circle is 22 px, at the top right, centred in a 44 × 44 px hit zone anchored to the top-right corner of the card. | [SYS-DESIGN-04](../docs/specs/SYS-DESIGN.md) |
| `UI-COACH-ROSTER-33` | The card is a square (side `s`), corner radius 12 px, 1 px slate border, card background token (Nuit `#111f31`), padding 10 px top and 12 px left and right. | Prototype; theme tokens (`-93`) |
| `UI-COACH-ROSTER-34` | Clearance: no visible content of the top row (number, status dot) extends beyond `m − 44 px` from the left edge, so that it is never under the selection zone (54.7 px on the iPad mini in landscape, hence the 24 px number below 105 px). | Hit-zone rule |
| `UI-COACH-ROSTER-35` | The content of the smallest card fits without overlap: 10 (padding) + 40 (number) + 22 (surname) + 24 (position) + 34 (band) = 130 px within 150 px; text never goes below 13 px, except the legend (13 px). | Vertical budget; `O6` |
| `UI-COACH-ROSTER-36` | The card body (everything except the selection zone) opens the player page and the selection zone toggles the selection; the two zones never overlap, so a tap on the number or on the status dot opens the player page. | Principle 2 |
| `UI-COACH-ROSTER-37` | Default state: card background, neutral border; both zones active. | Prototype |
| `UI-COACH-ROSTER-38` | A player selected in the first slot has a 2 px border in the selection colour (Nuit cyan `#21e4df`), a slightly lighter background and a filled circle with `✓` in that colour; tapping the circle deselects. | Prototype; theme tokens (`-93`) |
| `UI-COACH-ROSTER-39` | A player selected in the second slot has the same marks in the second slot colour (Nuit lavender `#b497f5`); tapping the circle deselects. | Prototype; theme tokens (`-93`), `O13` |
| `UI-COACH-ROSTER-40` | An ineligible card (other position, `-47`, or two players already selected, `-48`) has its background, border and band dimmed, never its text, which keeps at least 4.5 : 1; the body still opens the player page and the circle is disabled. | Specification override of the prototype (35 % opacity); [SYS-DESIGN-03](../docs/specs/SYS-DESIGN.md) |
| `UI-COACH-ROSTER-41` | An unavailable player has a neutral grey band « – Indisponible » and a disabled circle; the body opens the player page. | Prototype |
| `UI-COACH-ROSTER-42` | A focused card (keyboard or switch control) shows the focus ring of the Coach View: 3 px white, and orange 4 px in « Intense ». | [UI-COACH-HOME-06](../docs/specs/UI-COACH-HOME.md), [SYS-DESIGN-10](../docs/specs/SYS-DESIGN.md) |
| `UI-COACH-ROSTER-43` | Slot colours follow the final duel slots, not the order of the taps: the left slot is cyan and the right slot lavender, as in the Duel de poste; they never encode performance. | [UI-COACH-DUEL](UI-COACH-DUEL.md) |

### 4.5 Duel selection

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROSTER-44` | A duel has exactly two players, who must have the same position. | Product decision |
| `UI-COACH-ROSTER-45` | An unavailable player cannot be selected. | Product decision |
| `UI-COACH-ROSTER-46` | The selection is toggled with the selection circle only. | Principle 2 |
| `UI-COACH-ROSTER-47` | Selecting a first player activates the position lock: all players of other positions become ineligible. | Product decision |
| `UI-COACH-ROSTER-48` | When two players are selected, every other card becomes ineligible, same position or not, until one is deselected. | Product decision (`O5`) |
| `UI-COACH-ROSTER-49` | Tapping a disabled selection circle shows a short non-blocking message (about 3 seconds, also announced to screen readers), never nothing: « Joueur indisponible » (unavailable player), « Autre poste : un duel compare deux joueurs du même poste » (position other than the first selected player), « Deux joueurs sont déjà choisis. Retirez-en un pour en changer. » (two already selected). | Specification override of the prototype (P2, P3) |
| `UI-COACH-ROSTER-50` | A player has one primary position, shown in « Tous »; a selection made in a position tab uses that tab's position and one made in « Tous » the primary position; the position lock is stored in the selection state and released when the selection is empty. A player eligible for several positions appears in each corresponding tab, with the momentum computed from that position's indicators, when [UI-COACH-COMPARE](UI-COACH-COMPARE.md) defines it (as built, one roster position per player, `-14`). | Product decision; `O8` |
| `UI-COACH-ROSTER-51` | Slot assignment when two players are selected: if the second-selected is on court and the first is not, they swap; otherwise the selection order is kept; the first slot is left (cyan) and the second right (lavender). The player on court is therefore on the left when only one is, whatever the tap order; with two on court or two on the bench the first selected is on the left. | [UI-COACH-DUEL](UI-COACH-DUEL.md) (left = on court) |
| `UI-COACH-ROSTER-52` | The card border colours update immediately when the second player is selected, so that the coach sees the final assignment before launching. | Product decision |
| `UI-COACH-ROSTER-53` | The action bar message depends on the selection: 0 player « Touchez la carte pour ouvrir la page du joueur. Touchez le cercle pour le choisir : 2 joueurs du même poste. »; 1 player « #{n} {NOM} choisi · sélectionnez un 2ᵉ joueur (poste : {poste}). »; 2 players « #{n} {NOM} contre #{n} {NOM} · prêt. ». | Product decision |
| `UI-COACH-ROSTER-54` | Action bar buttons are at least 44 px high; the message is 13 px (11 px minimum on the narrowest layouts, on two lines at most). | [SYS-DESIGN-04](../docs/specs/SYS-DESIGN.md) |
| `UI-COACH-ROSTER-55` | « Effacer » is hidden with no selection, visible with one or two players, empties the selection and releases the position lock. | Product decision |
| `UI-COACH-ROSTER-56` | The action bar message is a polite live region: it is announced when it changes. | WCAG 2.2 4.1.3 |
| `UI-COACH-ROSTER-57` | « Lancer le Duel de poste » is disabled unless two players are selected and then sends the launch payload of section 6 (position, left and right players with slot, period) to the Duel de poste, which opens with the left player in cyan and the right in lavender; disabled buttons are shown at 40 % opacity with a `not-allowed` affordance and an accessible disabled state (in « Intense », a flat grey surface with a dashed edge, no transparency). | [UI-COACH-DUEL](UI-COACH-DUEL.md); [SYS-DESIGN-10](../docs/specs/SYS-DESIGN.md) |

### 4.6 Momentum

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROSTER-58` | Momentum tells, for one player, whether the PERFORMANCE indicators of his position trend upward, are stable or trend downward over the period; it is a direction, never a level (an excellent player can fall, a weak one can rise), and is independent of the threshold colours and the status Bon / À surveiller / Difficulté. | Principle 3; [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md), [UI-COACH-LIVE-04](../docs/specs/UI-COACH-LIVE.md) |
| `UI-COACH-ROSTER-59` | The indicators counted by position are: OH Attack, Reception, Defence, Serve; OPP Attack, Block, Defence, Serve; MB Attack, Block, Serve; S Set quality, Attack on sets, Defence, Serve; L Reception, Defence, Stability (this order is the order of the player page rows, `-74`). The catalogue is implemented by the player model (`VolleyPlayer.tiers`, UI-PLAYER-CARD 4.14, owned by [UI-COACH-COMPARE](UI-COACH-COMPARE.md)); this table follows it. | Position-specific indicators ([UI-COACH-COMPARE](UI-COACH-COMPARE.md)) |
| `UI-COACH-ROSTER-60` | WORKLOAD and PROFILE indicators are never counted in momentum (MB « Implication », S « Distribution », L « Sollicitation »); if the staff can swap one indicator of a position, the swapped-in indicator counts only if it is a PERFORMANCE indicator. | Principle 3; `O18` (configuration removed by REQ1) |
| `UI-COACH-ROSTER-61` | The trend state of each counted indicator is the `trend` of the player model (UI-PLAYER-CARD-14, DOM-STATS-13: last 5 actions against the 5 before, ±10 points), the only trend of the application; the Roster computes no trend of its own, and an indicator without trend (not built, or insufficient history) is `NOT_COMPUTABLE`. | Single source of truth; `O11` resolved on 2026-12-07 |
| `UI-COACH-ROSTER-62` | `computable` is the number of counted indicators whose trend is not `NOT_COMPUTABLE`; `rising` and `falling` count those trends; `stable = computable − rising − falling`. | Momentum algorithm |
| `UI-COACH-ROSTER-63` | State: `UNAVAILABLE` when the player is unavailable; else `INSUFFICIENT` when `computable < 2`; else with `net = rising − falling`: `RISING` when `net ≥ +1`, `FALLING` when `net ≤ −1`, otherwise `STABLE`. | Momentum algorithm; `O1` |
| `UI-COACH-ROSTER-64` | `mixedSignals` is true when at least one indicator rises and at least one falls; it is exposed in the data and shown on the player page, not on the card. | Momentum algorithm; `O3` |
| `UI-COACH-ROSTER-65` | Every counted indicator has the same weight (v1). | Product decision; `O4` |
| `UI-COACH-ROSTER-66` | An indicator with insufficient history counts neither as stable nor as zero; a bench player without actions in the period is `INSUFFICIENT`, not `STABLE` (many bench players therefore show « Insuffisant » early in a set; this is intended). | Principle 7; `O2` |
| `UI-COACH-ROSTER-67` | A momentum state is displayed with its arrow, word and colour: RISING `↗` « En hausse » green `#3ddc84`; STABLE `→` « Stable » blue `#4aa3ff`; FALLING `↘` « En baisse » red `#ff5c5c`; INSUFFICIENT `–` « Insuffisant » neutral grey `#9fb0c8`; UNAVAILABLE `–` « Indisponible » neutral grey `#9fb0c8` (Nuit values, theme tokens). Colour, arrow and word always agree. | Prototype; theme tokens (`-93`), `O13` |
| `UI-COACH-ROSTER-68` | In the Roster, the momentum colours are used only in the momentum band and on the player page rows, and never express level, quality, status or selection; they are the colours of the superimposed trend curves of the Duel de poste (the two-column player sheet, UI-COACH-DUEL 2.0). | [UI-COACH-DUEL](UI-COACH-DUEL.md); `O13` (not extended to the whole application) |
| `UI-COACH-ROSTER-69` | The momentum uses the Coach View period (UI-COACH-09), « SET n » by default, and the Roster has no period control of its own; the legend names the period (`-71`). | [UI-COACH-09](../docs/specs/UI-COACH.md), [DOM-STATS-08](../docs/specs/DOM-STATS.md); `O2` |
| `UI-COACH-ROSTER-70` | The card does not show which indicator moves, nor `mixedSignals` (example: #9 MOREAU is « Stable » with one indicator rising and one falling; his player page says « signaux contrastés »). | Minimal card; `O3` |

### 4.7 Legend

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROSTER-71` | A legend below the card area, inside its bottom padding, always visible, names the period and the symbols (texts in section 8); the three momentum words use their momentum colours and the other items the secondary text; it wraps on two lines on narrow widths (11 px minimum) and scrolls with the cards when the area scrolls. | Product decision |

### 4.8 Player page (minimal contract)

The full player page is PLAYER FOCUS ([UI-COACH-LIVE-08](../docs/specs/UI-COACH-LIVE.md) to `-17`); this screen requires only the following from it.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROSTER-72` | The card body opens PLAYER FOCUS for that player (on court, bench or unavailable), as « Voir le détail joueur » and the cards of LIVE COURT already do. | [UI-COACH-PLAYERS-04](../docs/specs/UI-COACH-PLAYERS.md), [UI-COACH-LIVE-07](../docs/specs/UI-COACH-LIVE.md) |
| `UI-COACH-ROSTER-73` | The header block of the player page shows « ← Retour à l’effectif », the number and the surname large, « {poste} · {statut} » (for example « Pointu · Sur le terrain »), « Momentum : {flèche} {mot} » and the counts line (`-75`). | Product decision |
| `UI-COACH-ROSTER-74` | The player page has one row per counted indicator, in the order of `-59`, with the momentum colour and wording of `-67` for that indicator's trend (« Attaque ↗ En hausse », « Bloc → Stable », « Défense ↘ En baisse », « Service → Stable »); the trend of a skill is the one of its PLAYER FOCUS panel; WORKLOAD and PROFILE indicators appear in the rest of the page. | [UI-COACH-LIVE-14](../docs/specs/UI-COACH-LIVE.md); [UI-COACH-HOME-10](../docs/specs/UI-COACH-HOME.md) (nothing computed twice) |
| `UI-COACH-ROSTER-75` | Messages of the momentum block: unavailable player « Joueur indisponible : pas de momentum. »; `computable < 2` « Moins de 2 indicateurs calculables : momentum non affiché. »; otherwise « {rising} en hausse · {stable} stable · {falling} en baisse » followed by « · signaux contrastés » when `mixedSignals` is true. | Product decision |
| `UI-COACH-ROSTER-76` | « ← Retour à l’effectif » returns to the Roster with its state preserved; from LIVE COURT, « ← Terrain » keeps its behaviour. | [UI-COACH-LIVE-08](../docs/specs/UI-COACH-LIVE.md) |
| `UI-COACH-ROSTER-77` | « Comparer avec un autre joueur » (hidden for an unavailable player) opens the Roster with this player already selected and the tab set to his position; it is a comparison entry point, not the suggestion of an opponent. | Journey of section 1.1; `-04` |
| `UI-COACH-ROSTER-78` | Returning from the player page or from the duel restores the same tab, the same selection and the same scroll position of the Roster. | [UI-COACH-HOME-05](../docs/specs/UI-COACH-HOME.md) (scroll kept) |

### 4.9 Live behaviour

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROSTER-79` | A validated capture event recomputes only the indicator trends and the momentum of the affected player; the card updates within 250 ms, the band colour and wording changing with a cross-fade of at most 150 ms and no other animation. | Product decision |
| `UI-COACH-ROSTER-80` | Cards never reorder, resize or move during updates, and the selection state is preserved across updates. | Principle 6 |
| `UI-COACH-ROSTER-81` | If an update makes a selected player unavailable, he is deselected automatically and the action bar shows « Joueur indisponible : sélection retirée » for about 3 seconds. | Product decision |
| `UI-COACH-ROSTER-82` | An event correction or deletion (undo) recomputes the affected trends and momentum. | [SYS-DATA-05](../docs/specs/SYS-DATA.md) |
| `UI-COACH-ROSTER-83` | A non-blocking indicator in the header shows the time of the last update when the source reports a stale feed (`live.state` `STALE`), as on the other screens that read such a source. | [SYS-JSON-13](../docs/specs/SYS-JSON.md); `O20` |
| `UI-COACH-ROSTER-84` | The Roster and the duel launch remain available during a live match. | Product decision |

### 4.10 Accessibility, themes and language

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-ROSTER-85` | Accessible names: card body « Ouvrir la page de {NOM}, numéro {n}, {poste}, {statut}, momentum : {mot} »; selection circle « Choisir {NOM} pour le duel » / « Retirer {NOM} pour le duel » with `aria-pressed`; a disabled circle keeps its label and adds an accessible description with the reason (`-49`); a tab its full position label with its selected state. | WCAG 2.2 4.1.2 |
| `UI-COACH-ROSTER-86` | The status dot and the arrow glyph are `aria-hidden`; the words carry the meaning. | [SYS-DESIGN-08](../docs/specs/SYS-DESIGN.md) |
| `UI-COACH-ROSTER-87` | Reading order: tab strip, cards in flow order (each card: body, then selection circle), legend, action bar. | Accessibility |
| `UI-COACH-ROSTER-88` | Touch targets are at least 44 × 44 px: cards, selection zone, tabs, buttons. | [SYS-DESIGN-04](../docs/specs/SYS-DESIGN.md) |
| `UI-COACH-ROSTER-89` | Text contrast is at least 4.5 : 1 in every state and theme, dimmed cards included, and at least 7 : 1 in « Intense ». | [SYS-DESIGN-03](../docs/specs/SYS-DESIGN.md), `-10` |
| `UI-COACH-ROSTER-90` | Momentum stays readable in colour-blind simulation (deuteranopia, protanopia, tritanopia) thanks to arrows and words. | WCAG 2.2 1.4.1 |
| `UI-COACH-ROSTER-91` | The reduced-motion setting disables the cross-fade. | [SYS-DESIGN-06](../docs/specs/SYS-DESIGN.md) |
| `UI-COACH-ROSTER-92` | Keyboard and switch control: arrow keys move the focus between cards; Space or Enter opens the card; `S` toggles the selection on the focused card. | [UI-COACH-PLAYERS](../docs/specs/UI-COACH-PLAYERS.md) 8 (Enter / Space) |
| `UI-COACH-ROSTER-93` | Colours (accent, slot colours, momentum colours, card surfaces) are theme tokens of the Coach View (`--cv-*`) defined for Nuit, Carbone, Clair and Intense; the values of this spec are the Nuit values, each theme meets `-89`, and « Intense » uses no transparency, shadow or gradient. | [SYS-DESIGN-09](../docs/specs/SYS-DESIGN.md), `-10`; `O13` |
| `UI-COACH-ROSTER-94` | Every text comes from the dictionaries (`coach.roster.*`), in French by default and in English, with the same keys and placeholders; the French strings of section 8 are exact; product names and statistic codes stay in English. | [SYS-I18N-01](../docs/specs/SYS-I18N.md), `-03`, `-04`, `-08`; `O19` |
| `UI-COACH-ROSTER-95` | Usability target: in under 3 seconds the coach sees who is on court and who is rising or falling; two taps (two circles) plus one (launch) open a duel. | Product decision |
| `UI-COACH-ROSTER-96` | Every module that implements this spec names it in its header comment: `Spec: docs/specs/UI-COACH-ROSTER.md`. | [README](../docs/specs/README.md) (code headers) |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match | Empty variant, no card (`-13`). |
| Roster smaller than the capacity | Remaining area empty. |
| Roster larger than the capacity | The card area scrolls (`-19`). |
| Position tab with a single player | One card; the rest of the area stays empty. |
| Unavailable player | Not selectable, page opens (`-41`, `-45`); the page says « Joueur indisponible : pas de momentum. ». |
| Player with unknown position | Shown in « Tous » without position label, in no position tab; cannot be selected (no position to lock); to confirm at implementation. |
| Bench player without actions in the period | « Insuffisant », never « Stable » (`-66`). |
| Long surname, two-digit number on the smallest card | Surname shrinks then truncates, number drops to 24 px, no overlap (`-28`, `-34`). |
| Selected players hidden by the visible tab | Still selected; named in the action bar (`-25`). |
| Rotation of the device with a selection | Template changes, selection, tab and scroll are kept. |
| Capture v1 with inferred court | Status marks flagged as not backed (`-12`). |
| Source changes | Tab, selection and lock reset (`-02`). |
| Selected player becomes unavailable | Deselected with a message (`-81`). |
| Stale feed | Header indicator with the time of the last update (`-83`). |

### Impact on official specs

The Roster overlaps « Joueurs » and PLAYER FOCUS. The tables below say what it extends, what it supersedes, the migration, the changes to apply when it is implemented, and the contradictions found while aligning this draft with the as-built specs of `docs/specs/`.

**Relationship with the as-built pages**

| Official spec / requirement | Relationship | Migration |
|---|---|---|
| UI-COACH-02 (fixed tab bar) | Extended: new tab « Effectif » after « Joueurs ». | New version of UI-COACH-02 (`js/coach-nav.js`); `-01`. |
| UI-COACH-HOME-03, -04, -08, -15 | Extended: new Home card « Effectif » after « Joueurs » (nine cards: re-check that in iPad landscape all cards stay visible without scroll, `-04`); one snapshot per theme (`images/coach-home/<theme>/`, `tools/coach_home_snapshots.py`); empty variant of the card (`-15`). | Same commit as the page. |
| UI-COACH-PLAYERS-01 to -03, -05 | Overlap (role filter, player selection, summary). Not superseded in v1: « Joueurs » stays as built, the Roster is added beside it. | Decision `O10`: keep both, or retire `-01` to `-03` and `-05` once the Roster is validated, moving the player summary and « Part & efficacité › » (`-06`) behind the cards. |
| UI-COACH-PLAYERS-04, UI-COACH-LIVE-07 | Extended: a third entry to PLAYER FOCUS (card body, `-72`). | None. |
| UI-COACH-LIVE-08 | Extended: « ← Retour à l’effectif » when opened from the Roster (`-76`); « ← Terrain » unchanged from LIVE COURT; ‹ › keep their behaviour. | PLAYER FOCUS remembers where it was opened from. |
| UI-COACH-LIVE-09, -16 | Extended: momentum block and « Comparer avec un autre joueur » (`-73` to `-77`); the status pill (level) stays and momentum (direction) is a separate signal. | Header of the player card. |
| UI-COACH-LIVE-10, -14 | Source of the indicator rows (`-74`): same trend, nothing computed twice. | None. |
| UI-COACH-07 | Extended: the source change also resets Roster tab, selection and lock (`-02`). | None. |
| DOM-STATS (intro: screens never compute an indicator) | Player momentum (`-58` to `-66`) is a new indicator: when implemented, its rule moves to new DOM-STATS requirements (next free IDs after `DOM-STATS-20`) and this spec keeps the display. DOM-STATS-13 (trend of the last 5 actions against the 5 before, ±10 points) differs from the trend classification of [UI-COACH-COMPARE](UI-COACH-COMPARE.md) (`O11`). | Unify before implementation. |
| DOM-THRESHOLDS-10 (sample rules) | Not changed; the minimum history of the trend (`O11`) must be consistent with it. | See `O11`. |
| SYS-DESIGN-02, -09, -10 | Role chip on the card (`-30`); new `--cv-*` tokens for slots, momentum and card states in the four themes (`-93`). | Update SYS-DESIGN with the token table (`O13`). |
| SYS-I18N-03, -04 | New keys `coach.roster.*` in `js/i18n/fr.js` and `js/i18n/en.js` (`-94`). | English wording to write (`O19`). |
| SYS-DATA, SYS-JSON | No new key, no new field: the roster entry is derived at display time (`-09`). | None. |

**Changes to apply to the other specifications (from the draft annex)**

| Spec | Section | Change |
|---|---|---|
| [UI-COACH-GRID](UI-COACH-GRID.md) | None | On hold (2026-12-07): the Roster needs no change in it; the Roster template of version 1.0 is replaced by the simple layout of 4.2. |
| [UI-COACH-DUEL](UI-COACH-DUEL.md) (v1.0 → v1.1) | Selection | Add: the duel can be launched from the Roster with an explicit left / right assignment (launch payload of section 6). |
| UI-COACH-DUEL | Interaction | Add: the colours in the Duel follow the slot assignment rules of `-51`. |
| Trend colour rule | All specs | The draft proposed « green, blue and red are reserved for trend and momentum everywhere and never express level, quality, status or selection ». This is not applied to the whole application: it contradicts the as-built UI-COACH-LIVE-10, -15, -16 (green / orange / red status, blue « neutre » action), UI-COACH-SET-SUMMARY-23 (green for our points, red for A's) and [SYS-DESIGN-01](../docs/specs/SYS-DESIGN.md). Kept as a rule for the Roster and the Duel only (`-68`); extending it is decision `O13`. |

**Contradictions with the as-built specs found, and how they were resolved**

| Draft claim | As built | Resolution |
|---|---|---|
| Position enumerations `SETTER`, `OUTSIDE_HITTER`, … | Codes `S`, `OH`, `MB`, `OPP`, `L` (DOM-THRESHOLDS, UI-COACH-PLAYERS-01); Capture v1 `setter`, `oh`, … (SYS-DATA); v2.1 `SET`, `OH`, … `LIB` (SYS-JSON-07) | Aligned to the Coach View codes with the mapping (`-14`). |
| Periods `MATCH`, `CURRENT_SET`, `RECENT`; momentum « uses the period of the application context » | Coach View period « SET n », « MATCH », « 10 DERNIERS » (UI-COACH-09, DOM-STATS-08), kept in `C.period` | Aligned: the Roster follows the Coach View period (`-69`); « 10 DERNIERS » is the last 10 rallies, which cannot reach a minimum history of 15 actions (`O2`). |
| Status « Banc » | « Sur le banc » (UI-COACH-OPP-03) | Strings aligned: « Sur le terrain », « Sur le banc », « Indisponible »; the short legend keeps « banc ». |
| « Unavailable » status without data source | No injury flag: roster `present` / `active`, libero declared unable (DOM-LIBERO-14), exceptional substitution (DOM-SUBS-08) | Derived from those facts (`-11`), to confirm (`O14`). |
| Focus ring 2 px white, 2 px offset | 3 px white (UI-COACH-HOME-06), orange 4 px in Intense (SYS-DESIGN-10) | Aligned (`-42`). |
| Disabled buttons at 40 % opacity | Intense has no transparency (SYS-DESIGN-10) | Aligned for Intense (`-57`). |
| Parallel palette (teal, cyan, lavender, `#111f31`, green, blue, red) | Themes Nuit, Carbone, Clair, Intense through `--cv-*` tokens (SYS-DESIGN-09, -10) | Kept as the Nuit values and flagged as a proposal needing a SYS-DESIGN update (`-93`, `O13`). Cyan next to the OPP role blue `#4FA8E8` of SYS-DESIGN-02 is a legibility risk to check. |
| Stable trend in blue, same as the curves of the Duel | PLAYER FOCUS trend circle: green rising, red falling, neutral when stable (UI-COACH-LIVE-10) | Kept for the Roster (`-67`); the difference with PLAYER FOCUS is decision `O13`. |
| Trend from a rolling window of 10 actions, change over 5, ±5 normalised points, minimum history 15 | DOM-STATS-13: last 5 actions against the 5 before, ±10 points; DOM-THRESHOLDS-10: samples 5 and 10 | Numbers not copied: they belong to [UI-COACH-COMPARE](UI-COACH-COMPARE.md) (`-61`); the two definitions must be reconciled (`O11`). |
| Indicators Serve, Set quality, Stability, Implication, Sollicitation, Distribution | As built, trends exist for attack, block, reception and defence only (UI-COACH-LIVE-14) | Those indicators are `NOT_COMPUTABLE` until built (`-61`, `O17`). |
| Multi-position players appear in several tabs | One roster position per player for the whole match (DOM-THRESHOLDS 5) | Conditional on [UI-COACH-COMPARE](UI-COACH-COMPARE.md) (`-50`, `O8`). |
| Staff can swap an indicator; layout editing locked during a live match (grid) | No user configuration in the Coach View (UI-COACH-HOME-18, REQ1, REQ2) | Layout-editing lock dropped (`-84`); indicator swap kept as a conditional (`-60`), decision `O18`. |
| DVW import and live provider adapters feed the same model | Only Capture v1 and unified v2.1 are read (SYS-JSON-01); providers are a target (SYS-SYNC) | Kept as a source-independence rule (`-08`). |
| « Stale feed » indicator « as on other screens » | Not produced by the capture yet (SYS-JSON-13) | Applies when the source reports `live.state` (`-83`, `O20`). |
| Position names « Réceptionneur-attaquant », « Pointu », « Central » (masculine) | Coach View keys `coach.roleOh` « Réceptionneuse-attaquante », `coach.roleMb` « Centrale », `coach.roleOpp` « Pointue »; line-up sheet masculine (UI-SETLINEUP-02) | Draft strings kept, difference flagged (`O15`). |
| « Momentum » for a player | « MOMENTUM ACTUEL » is team momentum (UI-SPECTATOR-SCORE, DOM-STATS-18); Coach View says « Dynamique collective » | Term kept, defined as player momentum (section 3); `O15`. |
| « Poste » = role | « Poste n » = court zone in PLAYER FOCUS (UI-COACH-LIVE-09) | Kept, defined in section 3; `O15`. |

### Open points

**Open decisions**

| # | Topic | Baseline | Decision needed |
|---|---|---|---|
| O1 | **Momentum sensitivity** | One non-stable indicator among otherwise stable ones moves the state (three stable and one falling gives « En baisse »); deliberate, so that the coach sees an early change | Keep, or require a stronger signal (for example `net ≥ 2` when 4 indicators are computable, or a majority rule). |
| O2 | **Period and sample** | Momentum follows the Coach View period (set in progress by default); the minimum history is needed per indicator | Many « Insuffisant » early in a set. Alternative: a rolling window over the match as the default for the Roster (not what « 10 DERNIERS » means as built). |
| O3 | **Mixed signals on the card** | Not shown on the card | Add a small marker (for example `≈`) when `mixedSignals` is true. |
| O4 | **Indicator weights** | All equal | Weight by importance per position (for example Attack higher for Opposite). |
| O5 | **Selecting a third player** | Disabled until one is deselected | Allow replacing the second selection. |
| O6 | **Card fit on iPad mini** | Content budget 90 px in 98.7 px | Verify on device with long surnames, two-digit numbers and the long label « Réceptionneur-attaquant » (two lines in the prototype screenshot); adjust fonts if needed. |
| O7 | **Strips 44 px high** | At least 44 px | Verify on the iPad mini that 44 px buttons fit with enough breathing room; otherwise raise the strip height. |
| O8 | **Multi-position players in « Tous »** | Shown once, primary position | Confirm the display rule with the staff; depends on [UI-COACH-COMPARE](UI-COACH-COMPARE.md). |
| O9 | **Empty area in position tabs** | Left empty | Use the 2 × 2 variant (section 2). |
| O10 | **Placement and migration** | New tab « Effectif » and Home card beside « Joueurs », which stays as built | Keep both, or let the Roster replace the ranking table of « Joueurs » (UI-COACH-PLAYERS-01 to -03, -05) once validated. Adding a tab changes UI-COACH-02 and UI-COACH-HOME-03 (fixed bar and order). |
| O11 | **One trend definition** (resolved 2026-12-07: the model's, UI-PLAYER-CARD-14) | The Roster takes trends from [UI-COACH-COMPARE](UI-COACH-COMPARE.md); DOM-STATS-13 and DOM-THRESHOLDS-10 define other windows and samples | Choose one definition and state it once (DOM-STATS), then the others link to it. |
| O12 | **Where the momentum rule lives** | In this spec (section 4.6) while Draft | At implementation, move it to DOM-STATS as new requirements. |
| O13 | **Colours** | Parallel Nuit palette (teal, cyan, lavender, green / blue / red momentum) | Add Roster tokens to SYS-DESIGN for the four themes; decide « stable » blue (draft, Duel) or neutral (PLAYER FOCUS); keep the green / blue / red rule limited to the Roster and the Duel or extend it (contradicts the as-built status colours); check cyan against the OPP role blue. |
| O14 | **« Indisponible » derivation** | Not present, libero unable, exceptional substitution | Confirm, or add an explicit availability flag to the match data (SYS-DATA, SYS-JSON). |
| O15 | **Names** | « Poste » = role; masculine position names; « Momentum » for a player | Confirm with the staff; align `coach.role*` (feminine) or this spec; consider « Dynamique » for the player momentum. |
| O16 | **Role chip on the card** | Position label with the shared role colours | Confirm, or keep the plain secondary text of the prototype. |
| O17 | **Indicator availability** | Only attack, block, reception, defence have a trend as built | Roster momentum is richer once [UI-COACH-COMPARE](UI-COACH-COMPARE.md) indicators exist; until then few players reach 2 computable indicators. |
| O18 | **User configuration** | Staff swap of an indicator (`-60`) comes from the grid and indicator drafts | REQ1 and REQ2 removed Coach View configuration: confirm that no swap exists, or drop `-60`'s condition. |
| O19 | **English texts** | Only French strings are specified | Write the English values of `coach.roster.*` at implementation. |
| O20 | **Stale feed and provider sources** | Needs `live.state` (SYS-JSON-13) and adapters (SYS-SYNC) | Applies when those exist. |

**Differences between the validated prototype and this specification**

The interactive prototype validated by the coach is the visual and behavioural reference. The specification intentionally tightens the following points; they are gaps of the prototype, not defects of the concept.

| # | Prototype | Specification |
|---|---|---|
| P1 | Ineligible cards dimmed to 35 % opacity | Dim background and band only; text keeps at least 4.5 : 1 (`-40`) |
| P2 | Disabled circle gives no feedback (hover title only) | Tapping it shows a non-blocking message and exposes the reason to assistive technology (`-49`) |
| P3 | The « other position » text was used for a same-position card when two are selected | A dedicated message « Deux joueurs sont déjà choisis… » (`-49`) |
| P4 | Responsive grid of `auto-fill` columns | Kept (simple CSS grid of square cards with a minimum side, `-15`); no module template |
| P5 | Status dot placed after the number without a clearance rule | Clearance rule against the 44 × 44 selection zone (`-34`) |
| P6 | Roster data in arbitrary order | Fixed order: position group, then ascending jersey number (`-18`) |
| P7 | Demonstration data only | Data derived from the Coach View source (`-09`) |
| P8 | Player page and duel are placeholders | Contract of section 4.8 and launch payload of section 6 |

## 6. Data

Nothing new is stored (SYS-DATA, SYS-JSON unchanged): the roster entries are derived at display time from the Coach View
data ([UI-COACH-05](../docs/specs/UI-COACH.md)).

| Roster field | Read from |
|---|---|
| `playerId`, `jerseyNumber`, `displayName` | `players[]` `playerId`, `number`, `name` (unified v2.1, SYS-JSON-07); roster `number`, `name` (Capture v1, SYS-DATA 6.2) |
| `position` | `role` (`SET`, `OPP`, `OH`, `MB`, `LIB`) or roster `position`, mapped to `S`, `OPP`, `OH`, `MB`, `L` (`-14`) |
| `status` | Court of the last rally: `onCourtPlayerIds` of the lineup snapshot (SYS-JSON-09), libero applied (DOM-LIBERO); `present` / `active`; libero unable and exceptional substitutions in `match.subs` (SYS-DATA 6.4) |
| `momentum`, `indicators` | Trends of the counted indicators for the Coach View period ([UI-COACH-COMPARE](UI-COACH-COMPARE.md)); counts and `mixedSignals` by `-62` to `-64` |

### 6.1 Roster entry

```json
{
  "playerId": "p9",
  "jerseyNumber": 9,
  "displayName": "MOREAU",
  "position": "OPP",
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

### 6.2 Enumerations

```text
position:               S | OH | OPP | MB | L
status:                 ON_COURT | BENCH | UNAVAILABLE
momentum.state:         RISING | STABLE | FALLING | INSUFFICIENT | UNAVAILABLE
trend.state:            RISING | STABLE | FALLING | NOT_COMPUTABLE      (from UI-COACH-COMPARE)
period:                 MATCH | CURRENT_SET | RECENT                    (= « MATCH », « SET n », « 10 DERNIERS », UI-COACH-09)
confidenceState:        NORMAL | LOW_SAMPLE                             (= sample « standard » / « low », DOM-THRESHOLDS-10)
```

### 6.3 Selection state (screen state, in memory, not persisted)

```json
{
  "filter": "ALL",
  "selectedPlayerIds": ["p14", "p9"],
  "positionLock": "OPP"
}
```

### 6.4 Launch payload (Roster → Duel de poste)

```json
{
  "screen": "DUEL",
  "position": "OPP",
  "left":  { "playerId": "p9",  "slot": "LEFT"  },
  "right": { "playerId": "p14", "slot": "RIGHT" },
  "period": "CURRENT_SET"
}
```

### 6.5 Source independence

Manual capture, imported documents and future provider adapters feed the same canonical VolleyLive event model
(`-08`). Momentum is computed from indicator trends only. When a source cannot supply an event type, the dependent
indicator is `NOT_COMPUTABLE`; nothing is estimated.

## 7. Interface

Planned identifiers (indicative): `#coachRoster`, tab `[data-coach-tab="roster"]`, tab strip `[data-roster-tab]`, card
`[data-roster-card]` with `data-player`, `data-status`, `data-momentum`, selection zone `[data-roster-select]`, action
bar `#rosterActionBar`, legend `#rosterLegend`. Planned function: `rosterMomentum(indicators, status)` returning
`{state, rising, stable, falling, computable, mixedSignals}` (`-62` to `-64`).

### 7.1 Template

```text
┌──────────────── header (outside the page layout) ──────────┐
│ [Tous][Récept.][Pointus][Centraux][Passeurs][Libéros]       │   ← tab strip, at least 44 px
├─────────────────────────────────────────────────────────────┤
│  square player cards, flowing left to right, top to bottom  │   ← card area (CSS grid, scrolls)
│  (about 7 per row in landscape, 5 in portrait, iPad 11″)   │
├─────────────────────────────────────────────────────────────┤
│ action bar (message · Effacer · Lancer)                     │   ← action strip, at least 44 px
├──────────────── footer (outside the page layout) ──────────┤
```

### 7.2 Card and strip sizes

| Element | Size |
|---|---|
| Card | Square, 5 columns from 1000 px (about 208 px), 4 from 700 px (about 190 px), 3 from 648 px; never under 150 px |
| Gap | 10 px |
| Strips | Tab strip 48 px, action strip at least 44 px, full width |
| Narrow window (under 648 px) | 2-column list, fixed strips |

### 7.3 Card anatomy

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

| Element | Requirement |
|---|---|
| Jersey number, status dot, surname, position label, momentum band, selection circle | `-26` to `-32` |
| Geometry, clearance, vertical budget | `-33` to `-35` |
| Hit zones | `-36` (card body: rest of the card, opens the player page; selection zone: 44 × 44 px top right, toggles the selection) |
| States: default, selected (slot 1, slot 2), ineligible, unavailable, focused | `-37` to `-42` |

### 7.4 Legend

```text
Momentum · set en cours   ↗ En hausse   → Stable   ↘ En baisse   – Insuffisant
● sur le terrain · ○ banc · ⊘ indisponible
```

### 7.5 Player page header block

```text
← Retour à l’effectif
#9                         (large italic number)
MOREAU                     (large bold surname)
Pointu · Sur le terrain

Momentum : → Stable
1 en hausse · 2 stable · 1 en baisse · signaux contrastés
```

Indicator rows, in the order of `-59`:

```text
Attaque        ↗ En hausse
Bloc           → Stable
Défense        ↘ En baisse
Service        → Stable
```

## 8. Accessibility and language

Accessible names, reading order, touch targets, contrast, colour-blind readability, reduced motion and keyboard
shortcuts: `-85` to `-92`. Texts come from the dictionaries, prefix `coach.roster.*` (`-94`); the French strings below
are exact.

| Group | French string |
|---|---|
| Screen | « Effectif » |
| Tabs | « Tous », « Réceptionneurs », « Pointus », « Centraux », « Passeurs », « Libéros » |
| Positions | « Réceptionneur-attaquant », « Pointu », « Central », « Passeur », « Libéro » |
| Status | « Sur le terrain », « Sur le banc », « Indisponible » |
| Momentum | « En hausse », « Stable », « En baisse », « Insuffisant », « Indisponible » |
| Legend | « Momentum · set en cours », « Momentum · match », « Momentum · récent », « ● sur le terrain · ○ banc · ⊘ indisponible » |
| Action bar | « Effacer », « Lancer le Duel de poste », messages of `-53` |
| Ineligible | « Joueur indisponible », « Autre poste : un duel compare deux joueurs du même poste », « Deux joueurs sont déjà choisis. Retirez-en un pour en changer. » |
| Live | « Joueur indisponible : sélection retirée » |
| Player page | « ← Retour à l’effectif », « Momentum : {flèche} {mot} », « Comparer avec un autre joueur », messages of `-75`, « signaux contrastés » |
| Accessible names | Labels of `-85` |

« Momentum · match » and « Momentum · récent » are the legends of the periods « MATCH » and « 10 DERNIERS ».

## 9. Acceptance and traceability

Nothing is implemented: every test below is planned (`tests/coach/test_roster.py`, `tests/unit/roster-momentum.test.js`,
`tests/unit/roster-selection.test.js`), to be written with the page. Layout and geometry are checked on the iPad sizes
of section 7.2, the iPad mini in landscape first.

| Requirement | Verified by |
|---|---|
| `UI-COACH-ROSTER-01`, `-02` | Planned: `tests/coach/test_roster.py::test_roster_tab_home_card_and_state_reset_on_source_change`; `tests/coach/test_coach_home.py` (card, to extend) |
| `UI-COACH-ROSTER-03` to `-05` | Planned: `tests/coach/test_roster.py::test_cards_show_only_the_minimal_content_and_no_ranking_or_suggestion` |
| `UI-COACH-ROSTER-06`, `-07`, `-66` | Planned: `tests/unit/roster-momentum.test.js::test_insufficient_never_stable_and_nc_not_counted`; `tests/coach/test_roster.py::test_colour_always_paired_with_arrow_and_word` |
| `UI-COACH-ROSTER-08` | Planned: `tests/unit/roster-momentum.test.js::test_not_computable_when_the_source_lacks_events` |
| `UI-COACH-ROSTER-09`, `-14` | Planned: `tests/unit/roster-model.test.js::test_entries_from_capture_v1_and_unified_v2` |
| `UI-COACH-ROSTER-10`, `-11` | Planned: `tests/unit/roster-model.test.js::test_status_on_court_bench_and_unavailable` |
| `UI-COACH-ROSTER-12`, `-13` | Planned: `tests/coach/test_roster.py::test_inferred_court_is_flagged_and_empty_state_has_no_demo_data` |
| `UI-COACH-ROSTER-15` to `-17` | Planned: `tests/coach/test_roster.py::test_template_capacity_and_card_side_on_every_ipad_size` |
| `UI-COACH-ROSTER-18`, `-19` | Planned: `tests/coach/test_roster.py::test_order_is_stable_and_overflow_scrolls_only_the_card_area` |
| `UI-COACH-ROSTER-20` | Planned: `tests/coach/test_roster.py::test_two_column_list_below_648_px` |
| `UI-COACH-ROSTER-21` to `-25` | Planned: `tests/coach/test_roster.py::test_tabs_default_short_codes_and_selection_kept_across_tabs` |
| `UI-COACH-ROSTER-26` to `-35` | Planned: `tests/coach/test_roster.py::test_card_anatomy_geometry_and_clearance_on_ipad_mini_landscape`; long surname and two-digit number on the smallest card: same test; the 90 px budget (`-35`): manual on the iPad mini (`O6`) |
| `UI-COACH-ROSTER-30` | Planned: `tests/coach/test_roster.py::test_position_label_uses_the_role_colours` |
| `UI-COACH-ROSTER-36` to `-43` | Planned: `tests/coach/test_roster.py::test_hit_zones_and_card_states`, `::test_slot_colours_follow_the_final_slots` |
| `UI-COACH-ROSTER-44` to `-49` | Planned: `tests/unit/roster-selection.test.js::test_position_lock_ineligibility_and_messages`; `tests/coach/test_roster.py::test_disabled_circle_explains_itself` |
| `UI-COACH-ROSTER-50` to `-52` | Planned: `tests/unit/roster-selection.test.js::test_slot_assignment_on_court_player_goes_left` |
| `UI-COACH-ROSTER-53` to `-57` | Planned: `tests/unit/roster-selection.test.js::test_launch_payload_and_action_bar_messages`; `tests/coach/test_roster.py::test_action_bar_buttons_and_duel_launch` |
| `UI-COACH-ROSTER-58` to `-65` | Planned: `tests/unit/roster-momentum.test.js::test_algorithm_on_the_prototype_fixtures`, `::test_workload_and_profile_are_never_counted`, `::test_mixed_signals` |
| `UI-COACH-ROSTER-67`, `-68` | Planned: `tests/coach/test_roster.py::test_momentum_display_words_arrows_and_colours` |
| `UI-COACH-ROSTER-69`, `-70` | Planned: `tests/coach/test_roster.py::test_momentum_follows_the_coach_view_period_and_legend_names_it` |
| `UI-COACH-ROSTER-71` | Planned: `tests/coach/test_roster.py::test_legend_names_the_period_and_wraps` |
| `UI-COACH-ROSTER-72` to `-78` | Planned: `tests/coach/test_roster.py::test_player_page_contract_back_and_compare_restore_state` |
| `UI-COACH-ROSTER-79` to `-82` | Planned: `tests/coach/test_roster.py::test_live_event_updates_only_the_affected_card`, `::test_selected_player_made_unavailable_is_deselected` |
| `UI-COACH-ROSTER-83` | Planned: `tests/coach/test_roster.py::test_stale_feed_indicator` (when a source with `live.state` exists) |
| `UI-COACH-ROSTER-84` | Planned: `tests/coach/test_roster.py::test_roster_and_duel_launch_available_during_a_live_match` |
| `UI-COACH-ROSTER-85` to `-88`, `-92` | Planned: `tests/coach/test_roster.py::test_labels_reading_order_targets_and_keyboard` |
| `UI-COACH-ROSTER-89`, `-93` | Planned: `tests/unit/themes.test.js` (contrast pairs of the Roster tokens in the four themes, to extend); `tests/coach/test_roster.py::test_ineligible_cards_keep_text_contrast` |
| `UI-COACH-ROSTER-90` | Manual: view the page in deuteranopia, protanopia and tritanopia simulation and read every state |
| `UI-COACH-ROSTER-91` | Planned: `tests/coach/test_roster.py::test_reduced_motion_disables_the_cross_fade` |
| `UI-COACH-ROSTER-94` | `tests/unit/i18n.test.js` (existing, same keys and placeholders, every key used); French strings: planned `tests/coach/test_roster.py::test_french_strings_are_exact` |
| `UI-COACH-ROSTER-95` | Manual: with the coach, time the reading of who is on court and who is rising or falling (under 3 s) and count the taps of a duel (two circles, one launch) |
| `UI-COACH-ROSTER-96` | Manual: search the modules of the Roster for `Spec: docs/specs/UI-COACH-ROSTER.md` |

### Test fixtures

The prototype dataset below is test data only, never loaded in the application (`-13`); the expected momentum is the
result of the rule of `-62` and `-63`. `R` rising, `S` stable, `F` falling, `NC` not computable.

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

Additional cases to test (each in the planned `tests/coach/test_roster.py` unless stated):

1. One selected player: position lock, other positions ineligible, reasons shown on tap (`-47`, `-49`).
2. Two selected players: all other cards ineligible; deselecting one restores them (`-48`).
3. Slot assignment: select a bench player first, then an on-court player: the on-court player becomes the left (cyan) slot (`-51`).
4. Two on-court players (for example #10 and #5): the first selected is on the left (`-51`).
5. An unavailable player: not selectable; the page opens; « Joueur indisponible : pas de momentum. » (`-45`, `-75`).
6. Long surname and two-digit number on the smallest card (`-28`, `-34`).
7. Roster larger than the capacity (scroll) and a position tab with a single player (`-19`).
8. Live event that flips a momentum state; live event that makes a selected player unavailable (`-79`, `-81`).
9. Stale feed indicator (`-83`).
10. Rotation (landscape ↔ portrait) with an active selection (section 5).

### Implementation sequence

*Progress (2026-12-07, branch `roster-interface`): steps 1 to 6 are built — page « Équipe » and Home card (`-01`), momentum model (`-58` to `-66`), card with its selection circle and the volleyball of the players on court (`-26` to `-43`), tabs, momentum filters on the line of the title, legend (`-18`, `-21`, `-24`, `-71`), selection with position lock, slots and the action bar with its messages, « Effacer » and « Lancer le Duel de poste » (`-44` to `-57`); the launch opens a first Duel screen with the two identity cards A and B (UI-COACH-DUEL 2.0, the two-column sheet comes next). Steps 7 to 10 remain.*

1. Build the page layout: tab strip, CSS grid of square cards, action strip (`-15` to `-20`).
2. Implement the momentum calculator from indicator trends, with unit tests on the fixtures above (`-58` to `-66`).
3. Build the player card (anatomy, geometry, hit zones, states) and validate it on the iPad mini in landscape first (`-26` to `-43`).
4. Implement the tab strip, the card flow and the legend (`-18`, `-21` to `-25`, `-71`).
5. Implement the selection logic (position lock, ineligibility messages, slot assignment) and the action bar (`-44` to `-57`).
6. Implement the launch payload and the hand-off to the Duel de poste (`-57`).
7. Implement the player-page contract (momentum block, indicator rows, back and compare actions) and the navigation state preservation (`-72` to `-78`).
8. Add live updates, the automatic deselection and the stale-feed indicator (`-79` to `-84`).
9. Add accessibility labels, focus handling and the keyboard shortcuts (`-85` to `-92`).
10. Run the full fixture and device matrix; tune the open points `O1` to `O9` with the staff, settle `O10` to `O20`, then move the spec to `docs/specs/` as Current and apply the changes listed in « Impact on official specs ».

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-04 | First version on the spec template, from `VolleyLive_Roster_player_cards_momentum_spec.md` (version 1.0, « implementation-ready baseline, derived from the validated interactive prototype »). Requirements `-01` to `-96`; aligned with the as-built Coach View specs (« Joueurs », PLAYER FOCUS, periods, position codes, themes, i18n); overlaps and impacts listed in section 5. |
| 1.1 | 2026-12-07 | Reworked with the product owner: no grid system (UI-COACH-GRID on hold); simple CSS grid of square cards (`-15` to `-20`, `-33`, 7.1, 7.2); the trend is the model's (`-61`, `O11` resolved); catalogue implemented by `VolleyPlayer` (`-59`); the Duel is the player sheet in two columns (UI-COACH-DUEL 2.0). |
| 1.2 | 2026-12-07 | First iPad test: cards of 106 px were unreadable; card side from 150 px, number 36 px, surname 16 px, position 13 px, band 34 px / 14 px, tab strip 48 px (`-15` to `-17`, `-26`, `-28`, `-29`, `-31`, `-33`, `-35`, 7.1, 7.2). |
| 1.3 | 2026-12-07 | Second iPad test: 9 cards on a line were too many; fixed column counts (5 / 4 / 3 / 2) and text sizes that grow with the width (`-15` to `-17`, 7.2). |
| 1.4 | 2026-12-07 | Built with the product owner: page renamed « Équipe »; position chip kept; names small and complete; selection circle 34 px; volleyball (orange, bottom right, `-27` extended) for the players on court; filters of position and momentum on the line of the title; the Joueurs page is retired. |
