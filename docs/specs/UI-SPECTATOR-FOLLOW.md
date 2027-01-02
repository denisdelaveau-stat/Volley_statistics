# UI-SPECTATOR-FOLLOW — Spectator View: follow a player (followed players, player detail, highlights and alerts)

| Field | Value |
|---|---|
| Spec ID | `UI-SPECTATOR-FOLLOW` |
| Status | Current |
| Version | 2.12 |
| Applies to | VollEYes v1.28.0 and later (branch `spectator-view`) |
| Last review | 2027-01-02 |
| Source of truth | `js/spectator-follow.js` (tab, chips, team list, card of the player, alerts), `js/spectator-follow-model.js` (followed players, stored value), `js/spectator-follow-stats.js` (tiles, points of the set, highlights), `js/spectator-follow-alerts.js` (alert rules), `css/spectator-follow.css`; official wording in UI-SPECTATOR-14 |
| Related specs | Current: [UI-SPECTATOR](UI-SPECTATOR.md) (shell, set selection), [UI-SPECTATOR-SCORE](UI-SPECTATOR-SCORE.md), [UI-SPECTATOR-TIMELINE](UI-SPECTATOR-TIMELINE.md) (effects, event identity), [UI-SPECTATOR-GRAPH](UI-SPECTATOR-GRAPH.md), [UI-SPECTATOR-RANKING](UI-SPECTATOR-RANKING.md), [DOM-STATS](DOM-STATS.md), [DOM-THRESHOLDS](DOM-THRESHOLDS.md), [SYS-DESIGN](SYS-DESIGN.md), [SYS-I18N](SYS-I18N.md), [SYS-DATA](SYS-DATA.md), [SYS-JSON](SYS-JSON.md), [SYS-SEC](SYS-SEC.md). Also: [SYS-SHARE](SYS-SHARE.md) (server, share links), [UI-COACH-ROSTER](UI-COACH-ROSTER.md) (roster screen and player cards with momentum), [UI-SPECTATOR](UI-SPECTATOR.md) `-16` (« Ce qui compte maintenant »). Archived: [UI-COACH-COMPARE](../archive/superseded-specs/UI-COACH-COMPARE.md) (position-specific indicators, momentum source data), [UI-SPECTATOR-VIDEO](../../Backlog/future-specs/UI-SPECTATOR-VIDEO.md) (full video, after 1.0); UI-COACH-GRID (abandoned, `docs/archive/superseded-specs/`); the target synchronization SYS-SYNC was deleted on 2026-12-20 |

> **Build status (2026-12-15).** Seven slices built; what is not built needs the club publication or data the document does not carry (listed at the end of this note and in section 9). First slice built (2026-12-14, variant A of the mock-ups, phone first). Built, with the official wording in `UI-SPECTATOR-14` (docs/specs): `-01`, `-02`, `-03`, `-05`, `-07`, `-08`, `-17` to `-21`, `-23` to `-28`, `-34`. Partly built: `-06` (no `UNAVAILABLE`), `-14` (order, no 12-card capacity), `-15` and `-16` (one column and a team selector, outside the grid), `-22` (slot card without the statistics line), `-29` and `-30` (followed players, selected player and team are stored; scope and alert switch are not), `-31`, `-32` and `-35` (roster card without the form band). Second slice built the same day: the detail card with the scope toggle, tiles, points-of-the-set chart and highlights (`-36` to `-50`, wording in `UI-SPECTATOR-14`); not built inside it: the series of serve points (SERVICE_RUN, built in the sixth slice), the « NOUVEAU » tag (`-51`) and « passes décisives » (built in the sixth slice, O14). Third slice built the same day: the form label (`-59` to `-68`, wording in `UI-SPECTATOR-14`); not built inside it: the « Indisponible » form (`-60`) and the club switch that disables it. Fourth slice built on 2026-12-15: the highlight alerts (`-69` to `-79`, `-81`, `-82`, wording in `UI-SPECTATOR-14`); not built inside it: `SERVICE_RUN` (sixth slice), the hidden-player and stale-feed rules (`-79` partly), the publication delay (`-80`), the club list of events (`-72`). Fifth slice built on 2026-12-15 (variant A of the strips): the « NOUVEAU » tag (`-51`), the states before the match, finished and not played (`-55` partly, `-56`, `-58`), the demonstration label (`-84`), the caption, the bottom strip and the footer (`-85` to `-88`, without the stale-feed part of `-88`); not built inside it: the kick-off time (`-55`, no time in the document), the unavailable player (`-57`), the alert switch in the top strip (`-85`: the switch stays in the fixed bottom bar, variant C of the alerts). Sixth slice built on 2026-12-15: the series of serve points `SERVICE_RUN` (`-52`, `-53`, `-72`: feed, banner and alert, with its length `{k}`) and the « Passes décisives » tile of the setter (`-41`, `-42`; O14 stays open until DOM-STATS takes the definitions). Seventh slice built on 2026-12-15, the board on a tablet: `-11` to `-14`, `-16` (selector under the roster in both orientations), `-32` (status dot), `-83` and `-85` on a landscape tablet with the compact top of variant B (`UI-SPECTATOR-15`: one thin line with brand, score, set, live status and sound; the alert switch on the top strip; the fixed bottom bar stays on a phone and in portrait). Deviations decided with the build: the card size comes from the height left (about 100 pt on an iPad mini in landscape) and the side of the roster from it, rather than from a fixed 9 × 6 matrix; a narrow tablet window (roster under 700 px) shows 4 × 3 cards; a landscape window under 1100 px keeps the portrait board; on a card of about 100 pt the decorative form icon is hidden so that the word stays whole, and with a wider font the longest word wraps on two lines instead of being cut; with no player selected the place of the card reads « Touchez un joueur pour voir sa fiche. » (not in this draft before); the footer line sits under the grid (reached by scrolling). Not built: the rest of `-52` to `-57`, the club publication (`-89` to `-96`). Deviations decided with the build: on a phone the three followed players are stacked (names were cut when side by side); the status « Sur le terrain » / « Banc » is shown only when the document carries the line-up of the last rally.

## 1. Purpose

Let a parent, a friend or a fan **follow "their" player** in detail during a live match, with a friendly and readable
presentation, built on the same player card and grid as the Coach View. A spectator marks up to **three players** with
a star. Followed players are pinned in a « Mes joueurs » strip. Tapping any player card opens a **simplified detail
page** (counting statistics, points over the set, a feed of positive highlights). Optional **alerts** notify the
spectator when a followed player has a highlight. When the data is published, the club controls everything that is
public.

Design principles:

1. Public-facing, positive and neutral: no coach tools, no negative wording, no error counts, no comparison between players.
2. Same building blocks as the Coach View: a square 1 × 1 module player card, the same grid.
3. Two gestures on a card, two hit zones: the card body opens the player detail; the star follows or unfollows.
4. The club controls what is public (players, statistics, form label, highlight types, delay) once data is published.
5. Nothing is invented: if data is missing, the interface says so; it never shows zero or a made-up value.
6. Colour is never the only signal: words and shapes accompany every colour.
7. No account is required in v1: followed players are stored on the device.

Product rule: **one star to follow a player; one screen to understand how the match is going for them.** Positive and
neutral words, success counts, a points curve and highlights keep families and fans close to the game, while the club
decides what is public and the coach's tools stay in the Coach View.

This spec replaces the working document `VolleyLive_Spectator_Follow_a_player_spec.md.md` (v1.0, former product name).

## 2. Scope

- In scope: the follow tab of the Spectator View (layout on the square-module grid, narrow-window flow), followed
  players and their slots, the Spectator variant of the roster card, the player detail card (banner, statistic tiles,
  points over the set, highlights), the public « form » label, in-app and system alerts for followed players, strips
  and footer of the tab, club publication controls (target, needs [SYS-SHARE](SYS-SHARE.md)), live behaviour, empty,
  partial and error states, accessibility, UI strings.
- Out of scope: the shell, navigation and set selection (UI-SPECTATOR); the SCORES, TIMELINE, GRAPH and RANKING tabs
  (their own specs); the momentum algorithm of players (UI-COACH-ROSTER) and its indicators (UI-COACH-COMPARE (archived)); the grid
  and reusable cards (UI-COACH-GRID); optional video (UI-SPECTATOR-VIDEO); « What Matters Now » (UI-SPECTATOR-16);
  accounts, share links and the server (SYS-SHARE, SYS-SYNC); the full phone specification (open point O6).
- Non-goals (v1): no user accounts and no cross-device synchronisation of followed players; the alerts of a followed
  player are not pushed (they are in-app and, where permitted, system notifications raised by the running page; the
  Web Push of SYS-SHARE-42 and -49 only announces the start and the result of a match of a followed team); no video, photos or player biographies; no chat, comments or reactions; no following of a whole team
  (players only).

## 3. Definitions

Shared terms (HOME / AWAY, rally, side-out) are in the [glossary](README.md).

- Follow (verb), followed player: a player the spectator marked with the star; at most three, each in a slot.
- Slot: one of the three places of the « Mes joueurs » row; it carries a fixed colour.
- Selected player: the player shown in the detail card; independent of following.
- Form: the neutral, public wording of a player's momentum over the current set. Not to be confused with the team
  « MOMENTUM ACTUEL » of the SCORES tab ([UI-SPECTATOR-SCORE](UI-SPECTATOR-SCORE.md)), which is the
  share of the last points won by each team (DOM-STATS-18).
- Highlight: a positive event of a player (`ACE`, `BLOCK`, `KILL`, `SET_WINNING_POINT`, `MATCH_WINNING_POINT`,
  `SERVICE_RUN`) shown in the « Moments forts » feed.
- Module `m`: the side of one square module of the grid (gap 8 pt), see UI-COACH-GRID.
- Public projection: the player record and highlight events built for spectators from the canonical match data
  (section 6); it never carries errors, momentum or indicator trends.
- Published / hidden: the club's visibility choice for a player (section 4.9).
- Position wording: the public French name of a role code: `OPP` « Pointu », `OH` « Réceptionneur », `MB` « Central »,
  `S` « Passeur », `L` « Libéro » (role codes of SYS-JSON-07 and DOM-THRESHOLDS).
- Stale feed: a feed that is not updated any more (SYS-SHARE-17).

## 4. Requirements

Requirements of 4.9 (club publication) and the sharing parts of 4.7 and 4.10 depend on drafts not built yet
([SYS-SHARE](SYS-SHARE.md)); everything else works on the document the Spectator View loads
today (UI-SPECTATOR-03).

### 4.1 Tab, data source and rosters

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-FOLLOW-01` | The follow screen is a tab of the Spectator View shell (proposed name `FOLLOW`, address hash `#follow`); the shell header, navigation, address handling and set bar are those of UI-SPECTATOR, and the screen is not a separate page. | UI-SPECTATOR-02, product decision (O11) |
| `UI-SPECTATOR-FOLLOW-02` | The tab reads the same archive as the other tabs (unified v2.1 or Capture v1, after validation); everything shown is derived from that document, nothing is typed, hard-coded or invented, and the HOME team (ours) comes first. | UI-SPECTATOR-03, -05, -08 |
| `UI-SPECTATOR-FOLLOW-03` | Following a player needs no account and no network: followed players are stored on the device only. | SYS-DATA-01, SYS-SHARE-09 |
| `UI-SPECTATOR-FOLLOW-04` | The set shown is the set chosen in the shared set bar (the live set by default, « REPLAY · SET n » otherwise); the chart set and the `Set n` scope of the tiles follow it, and « Retour au direct » returns them to the live set. | UI-SPECTATOR-06, -07 |
| `UI-SPECTATOR-FOLLOW-05` | The roster lists the players of the document for the selected team; with the document as built only HOME players have player-level actions, so the AWAY roster is offered only when it is published (section 4.9, O9). | UI-SPECTATOR-RANKING-03, SYS-JSON-07 |
| `UI-SPECTATOR-FOLLOW-06` | A player's status is derived from the document: `ON_COURT` (in the line-up of the last closed rally, libero replacement applied), `BENCH` (present or active, not on court), `UNAVAILABLE` (not present or not active); the public words are « Sur le terrain », « Banc » and « Indisponible ». | SYS-JSON-07, -09, DOM-LIBERO, O12 |
| `UI-SPECTATOR-FOLLOW-07` | The position label comes from the role code of the player through the public wording of section 3 (`OPP` « Pointu », `OH` « Réceptionneur », `MB` « Central », `S` « Passeur », `L` « Libéro »); the role codes themselves are not shown in this tab. | SYS-JSON-07, product decision |
| `UI-SPECTATOR-FOLLOW-08` | Player names and every other value from the document are escaped before display. | SYS-SEC-01, SYS-I18N-09 |
| `UI-SPECTATOR-FOLLOW-09` | The same derivation serves Capture v1 and unified v2.1 documents and any later source; when a source cannot supply an event type, the dependent tile or highlight type is omitted or shown as unavailable, never estimated. | UI-SPECTATOR-05, SYS-SYNC (canonical model) |

### 4.2 Layout on the grid

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-FOLLOW-10` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The screen is a fixed template on the square-module grid, built from system strips (exactly one cell high, at least 44 pt) and module cards; the shell header, the set bar and the footer are outside the grid. | UI-COACH-GRID, SYS-DESIGN-04 |
| `UI-SPECTATOR-FOLLOW-11` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Landscape template, matrix 9 × 6 modules (18 × 12 cells): top strip on cell row 1 (18 × 1 cells); followed row on module row 1 (cell rows 2–3), three slots of 3 × 1 modules; roster on module rows 2–5, columns 1–3 (3 × 4 modules, 12 cards); player detail card on module rows 2–5, columns 4–9 (6 × 4 modules); bottom strip on cell row 12 (18 × 1 cells); 1 + 2 + 8 + 1 = 12 cell rows. | Product decision (validated mock-up) |
| `UI-SPECTATOR-FOLLOW-12` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Portrait template, matrix 6 × 8 modules (12 × 16 cells): top strip on cell row 1 (12 × 1 cells); followed row on module row 1, three slots of 2 × 1 modules; roster on module rows 2–3 (6 × 2 modules, 12 cards, 6 per row); detail card on module rows 4–7 (6 × 4 modules); bottom strip on cell row 16 (12 × 1 cells); 1 + 2 + 4 + 8 + 1 = 16 cell rows. | Product decision |
| `UI-SPECTATOR-FOLLOW-13` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Roster cards are squares of one module (± 0.5 pt of the sizes of section 7); the iPad mini in landscape is the binding case: strips 45.3 pt high, cards 98.7 pt square, detail card 632 × 419 pt, and all content fits without overlap and without text under 11 pt. | Product decision (O7) |
| `UI-SPECTATOR-FOLLOW-14` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The roster is ordered by ascending jersey number within the selected team, never by form, status or following; its capacity is 12 cards, a larger squad scrolls vertically inside the roster area while the strips, the followed row and the detail card stay fixed. | Product decision |
| `UI-SPECTATOR-FOLLOW-15` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Below 648 pt of width the grid is not used: a single-column flow shows, in this order, the top strip, the followed row (chips, up to three), the detail card (full width, banner, tiles, chart and feed stacked), the roster (two-column list of 1 × 1 cards) and the bottom strip, without horizontal scrolling from 360 px wide. | SYS-DESIGN-05, O6 |
| `UI-SPECTATOR-FOLLOW-16` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The bottom strip holds a segmented team selector with the two teams of the match, 3 modules wide, aligned under the roster; the default is HOME (the team of the loaded match, ours); switching teams replaces the roster only, and followed players of the other team stay pinned and keep their slot colours. | UI-SPECTATOR-08, product decision |

### 4.3 Followed players (« Mes joueurs »)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-FOLLOW-17` | **Retired 2026-12-28 (`-124`):** At most three players are followed at the same time. | Product decision (O4) |
| `UI-SPECTATOR-FOLLOW-18` | Followed players may belong to either team of the match, as far as the roster of that team is available (`-05`). | Product decision |
| `UI-SPECTATOR-FOLLOW-19` | Slot colours follow the order of following: slot 1 cyan `#21e4df`, slot 2 lavender `#b497f5`, slot 3 amber `#ffd15b` (Nuit values, `-103`); a colour belongs to its slot and is reused when the slot is freed; it identifies the player and never encodes performance. | Product decision |
| `UI-SPECTATOR-FOLLOW-20` | Followed players are kept in the order of their slots; the order never changes with data. | Product decision |
| `UI-SPECTATOR-FOLLOW-21` | The selected player (shown in the detail card) is independent of following: a followed card that is also selected shows both states. | Product decision |
| `UI-SPECTATOR-FOLLOW-22` | A followed slot card (variant `L` 3 × 1 modules in landscape, `S` 2 × 1 in portrait, same content) shows: a 6 pt accent bar on the left edge in the slot colour; the jersey badge (`#9`) outlined in the slot colour with a bold number; the surname in uppercase, bold 15–17 pt, one line, shrunk to 12 pt then truncated; the status line (« Sur le terrain », « Banc » or « Indisponible », 12 pt secondary text); a filled star in the slot colour; and, when selected, a 2 px white outline around the whole card. | Product decision |
| `UI-SPECTATOR-FOLLOW-23` | On a followed slot card the body selects the player (detail card shown) and the 44 × 44 pt star zone at the right edge unfollows; the two zones never overlap. | Product decision (principle 3) |
| `UI-SPECTATOR-FOLLOW-24` | **Retired 2026-12-28 (drop box, `-118`):** An empty slot is a dashed outline card with a `+` and « + Suivre un joueur »; when three players are followed no empty slot is displayed (the row shows three cards). | Product decision (mock-up difference 2) |
| `UI-SPECTATOR-FOLLOW-25` | **Retired 2026-12-28 (drop box, `-118`):** Tapping an empty slot starts add mode for 8 seconds or until the next tap: the stars of unfollowed roster cards pulse subtly (no pulse with reduced motion), the top strip caption reads « Touchez l’étoile d’un joueur », and tapping a star follows that player and ends add mode. | Product decision |
| `UI-SPECTATOR-FOLLOW-26` | **Retired 2026-12-28 (drop box, `-118`):** Following a fourth player is refused with the non-blocking message « Vous suivez déjà 3 joueurs. Retirez-en un pour en ajouter. » (about 3 seconds, announced to assistive technology). | Product decision |
| `UI-SPECTATOR-FOLLOW-27` | Unfollowing (filled star on the slot or on the roster card) removes the player, frees the slot and shows the toast « Joueur retiré · Annuler » for 5 seconds; undo restores the player in the same slot. | Product decision |
| `UI-SPECTATOR-FOLLOW-28` | A followed player that the club hides is removed from the followed row automatically with the message « Ce joueur n’est plus disponible au suivi. ». | Product decision, `-96` |
| `UI-SPECTATOR-FOLLOW-29` | Followed players, their slots, the selected player, the viewed team, the statistics scope and the alert switch are stored on the device only (one versioned key, section 6), survive restarts and match changes, and nothing is sent to a server; an unreadable value gives the empty default. | SYS-DATA-01, -02, -06, O13 |
| `UI-SPECTATOR-FOLLOW-30` | Switching team, scope or set never loses the selected player or the followed list; returning to the app restores the last selected player. | Product decision |

### 4.4 Roster card (Spectator variant)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-FOLLOW-31` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The card is the roster card of the Coach View (UI-COACH-ROSTER) with three differences: a star replaces the duel-selection circle, the position label is always shown, and the band shows form instead of momentum. | UI-COACH-ROSTER |
| `UI-SPECTATOR-FOLLOW-32` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The card is a square of one module (radius 12 pt, 1 px border, card background token) showing: the jersey number (italic heavy, 28 pt, 24 pt when `m` is under 105 pt; tinted in the slot colour when followed, white otherwise); the status dot (`●` on court, `○` bench, `⊘` unavailable, decorative, the accessible label carries the status); the surname (uppercase, bold 12.5 pt, one line, shrunk to 11 pt then ellipsis); the position label (11 pt secondary text); the form band (full width, 26 pt high, arrow icon and word); the star (22 pt visual, outline when not followed, filled in the slot colour when followed). | Product decision |
| `UI-SPECTATOR-FOLLOW-33` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Padding is 8 pt top and 10 pt left and right; no visible content of the top row extends beyond `m − 44 pt` from the left edge (54.7 pt on the iPad mini in landscape); the vertical budget on the smallest card is 8 + 28 + 15 + 13 + 26 = 90 pt, within 98.7 pt; text never goes below 11 pt. | Product decision |
| `UI-SPECTATOR-FOLLOW-34` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The card body selects the player (opens the detail card) and the star zone (44 × 44 pt, top-right corner) follows or unfollows; the zones never overlap. | SYS-DESIGN-04 |
| `UI-SPECTATOR-FOLLOW-35` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Card states: default (standard card); selected (2 px white outline); followed (filled star in the slot colour, number tinted in the slot colour); add mode (star of unfollowed cards pulses); focused (2 px white focus ring, 2 px offset); unavailable (neutral grey band « Indisponible », the card stays selectable and followable). | Product decision |

### 4.5 Player detail card

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-FOLLOW-36` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The detail card has a banner, a row of statistic tiles, and below them the chart « Points au fil du set » beside the feed « Moments forts »; on the iPad mini in landscape (632 × 419 pt, padding 16) the banner is about 88 pt high, the tile row about 76 pt, the lower area about 207 pt (chart about 340 pt wide, feed about 252 pt wide), gaps 8 pt; three feed items are visible, the rest scroll inside the card. | Product decision |
| `UI-SPECTATOR-FOLLOW-37` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The banner shows: the jersey number as a ghost number (about 20 % opacity, oversized, in the slot colour, white-grey for a player not followed, cropped by the card edge); the outlined jersey badge; the name in uppercase, large bold (26–30 pt); the subtitle `{poste} · {équipe}` (for example « Pointu · LYON »); and the form badge as an outlined pill at the right (icon and word; cyan outline for `IN_FORM`, slate outline otherwise). | Product decision |
| `UI-SPECTATOR-FOLLOW-38` | The banner offers « Suivre » (outlined star, 44 pt high) only when the player is not followed; when followed there is no button (the star unfollows). | Product decision |
| `UI-SPECTATOR-FOLLOW-39` | A scope toggle at the left of the tile row offers `Match` and `Set n` (the set of `-04`); the default is `Match` and the tiles show the value of the chosen scope without changing the chart. | Product decision |
| `UI-SPECTATOR-FOLLOW-40` | Tiles are counting statistics, successes only (a large italic number and an 11–12 pt label, four tiles on iPad, labels may wrap to two lines): no percentage, no error, no attempt (unless the club adds attempts, `-92`). | Product decision (principle 1) |
| `UI-SPECTATOR-FOLLOW-41` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The tile set depends on the position: `OPP`, `OH` and `MB` show « Points », « Attaques réussies », « Blocs », « Aces »; `S` shows « Points », « Passes décisives », « Blocs », « Aces »; `L` shows « Défenses réussies », « Réceptions », « Réceptions positives ». | Product decision |
| `UI-SPECTATOR-FOLLOW-42` | Tile definitions: « Points » = points of the player (attack points, block points and serve points, DOM-STATS-11); « Attaques réussies » = attacks ending in a point; « Blocs » = block points (direct points, DOM-STATS-05); « Aces » = serves ending directly in a point; « Passes décisives » = sets of the player followed, in the same rally, by an attack that scores for his team and is made by another player (counted in the scope shown); « Défenses réussies » = defence actions coded ✓ (DOM-THRESHOLDS-04); « Réceptions » = receptions taken; « Réceptions positives » = positive receptions of DOM-STATS-04. | DOM-STATS-04, -05, -11, DOM-THRESHOLDS-04, O14 |
| `UI-SPECTATOR-FOLLOW-43` | A tile that cannot be computed from the active data source is omitted and the remaining tiles share the width. | UI-SPECTATOR-05, `-09` |
| `UI-SPECTATOR-FOLLOW-44` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** « Points au fil du set » is a cumulative step line of the player's points in the chosen set: X axis = rally number of the set (all team rallies), Y axis = cumulative points (integers); the line never decreases and steps up only when the player scores; a dot marks the current point (live set) or the last point (finished set). | Product decision |
| `UI-SPECTATOR-FOLLOW-45` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The chart title carries the set caption (`Set n`, the set of `-04`); the Y axis maximum is max(5, current value + 1); axis labels 11 pt; subtle grid; a single line in the slot colour (cyan for a player not followed). | Product decision |
| `UI-SPECTATOR-FOLLOW-46` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The tiles (match scope by default) and the chart (one set) are never confused: the scope toggle and the set caption make the scope explicit in the same view. | Product decision (mock-up difference 8) |
| `UI-SPECTATOR-FOLLOW-47` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The chart has the text alternative « Set 3 : 6 points, dernier point à l’échange 25. » (set, number of points, rally of the last point). | WCAG 2.2 1.1.1 |
| `UI-SPECTATOR-FOLLOW-48` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** When the player has not scored in the set, the chart shows a flat line at 0 and « Pas encore de point dans ce set. ». | UI-SPECTATOR-05 |
| `UI-SPECTATOR-FOLLOW-49` | « Moments forts » is a vertical, newest-first feed of the selected player's positive events only (no error, blocked attack or fault); an empty feed says « Aucun moment fort pour l’instant. »; the feed is a polite live region and a new item is announced once. | Product decision (principle 1) |
| `UI-SPECTATOR-FOLLOW-50` | A feed item shows a chip `Set {n} · {home}-{away}` (the score after the point, HOME first) and one sentence that wraps rather than clips. | UI-SPECTATOR-08 |
| `UI-SPECTATOR-FOLLOW-51` | The « NOUVEAU » tag (small cyan tag) is on an item published within the last 60 seconds and not yet seen, and disappears when seen or after 60 seconds. | Product decision |
| `UI-SPECTATOR-FOLLOW-52` | The sentences are: `KILL` « Attaque gagnante de #{n} {NOM} »; `BLOCK` « Bloc de #{n} {NOM} »; `ACE` « Ace de #{n} {NOM} »; `SET_WINNING_POINT` « Point de set de #{n} {NOM} »; `MATCH_WINNING_POINT` « Point de match de #{n} {NOM} »; `SERVICE_RUN` « Série au service de #{n} {NOM} ({k} points) ». | Product decision (O3) |
| `UI-SPECTATOR-FOLLOW-53` | Highlight events are derived from the closed rallies: `KILL`, `BLOCK`, `ACE` from an attack, block or serve with the result point (the classification of UI-SPECTATOR-TIMELINE-17); `SET_WINNING_POINT` the point that wins the set (the « DERNIER POINT » of UI-SPECTATOR-TIMELINE-10); `MATCH_WINNING_POINT` the point that wins the match; `SERVICE_RUN` three or more consecutive points won on the player's serve, in the same set: one item per series, with its length `{k}` so far, placed at the last point of the series; its id is that of the series, so an alert is raised once and the feed item grows. The club chooses the types shown (`-92`), all six by default. | UI-SPECTATOR-TIMELINE-10, -17, DOM-MATCH, O3 |
| `UI-SPECTATOR-FOLLOW-54` | The detail card works identically for a player not followed; the differences are the neutral cyan accent (no slot colour) and the « Suivre » button. | Product decision |
| `UI-SPECTATOR-FOLLOW-55` | Before the match starts: tiles show `–`, the chart is empty, the feed says « Aucun moment fort pour l’instant. » and the banner subtitle adds « Match à 19:30 » (kick-off time). | UI-SPECTATOR-SCORE-02 (« SET n · À VENIR ») |
| `UI-SPECTATOR-FOLLOW-56` | When the match is finished the shell shows « MATCH TERMINÉ » / « TERMINÉ »; tiles, chart and feed show the final data and no « NOUVEAU » tag. | UI-SPECTATOR-SCORE-02, UI-SPECTATOR-09 |
| `UI-SPECTATOR-FOLLOW-57` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** For an unavailable player the banner shows « Indisponible »; tiles and feed keep the data of the match so far. | Product decision |
| `UI-SPECTATOR-FOLLOW-58` | For a player who has not played, tiles show `0` only if the player is known to have been in the match, otherwise `–`. | UI-SPECTATOR-05, DOM-STATS-06 |

### 4.6 Form label

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-FOLLOW-59` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Form is the neutral public wording of the player's momentum (UI-COACH-ROSTER, direction of recent performance) over the current set; only the label is exposed, it is not a rating and never says that a player is good or bad. | UI-COACH-ROSTER, O15 |
| `UI-SPECTATOR-FOLLOW-60` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Mapping: `RISING` → `IN_FORM` « En forme »; `STABLE` → `IN_RHYTHM` « Dans son rythme »; `FALLING` → `IN_THE_MATCH` « Dans le match »; `INSUFFICIENT` → `FINDING_PACE` « Prend ses marques »; `UNAVAILABLE` → `UNAVAILABLE` « Indisponible »; form disabled by the club → `NONE` (no band, no badge). | Product decision |
| `UI-SPECTATOR-FOLLOW-61` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** A falling momentum never produces « Dans son rythme »; it receives the neutral label « Dans le match ». | Product decision (O1) |
| `UI-SPECTATOR-FOLLOW-62` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Display: `IN_FORM` `↗`, filled cyan `#21e4df` band, dark navy bold text; `IN_RHYTHM` `→`, soft slate fill `#2a3a52`, light text `#e6edf7`; `IN_THE_MATCH` `●` and `FINDING_PACE` `◔`, soft slate fill, light text; `UNAVAILABLE` `–`, neutral grey, `#9fb0c8` text (Nuit values, `-103`); on the banner the same states use an outlined pill. | Product decision (mock-up difference 3) |
| `UI-SPECTATOR-FOLLOW-63` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The word always carries the meaning: the icon is decorative (`aria-hidden`) and the four icons differ so that states are distinguishable without colour. | SYS-DESIGN-08 |
| `UI-SPECTATOR-FOLLOW-64` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** In the follow tab, form bands, badges and cards use no red, green or blue (reserved for trend and momentum in the Coach View); cyan, lavender and amber identify slots and never express level. | Product decision, O16 |
| `UI-SPECTATOR-FOLLOW-65` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The period is the current set: the label returns to « Prend ses marques » for every player early in each set, until enough actions exist. | Product decision (O2) |
| `UI-SPECTATOR-FOLLOW-66` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** A label changes at most once every 30 seconds per player (damping). | Product decision (O2) |
| `UI-SPECTATOR-FOLLOW-67` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The button « ⓘ La forme » in the bottom strip opens the explanation « La forme décrit l’allure du set en cours pour chaque joueur. « En forme » : le jeu progresse. « Dans son rythme » : le jeu est régulier. « Dans le match » : le joueur est engagé. « Prend ses marques » : pas encore assez d’actions pour juger. ». | Transparency |
| `UI-SPECTATOR-FOLLOW-68` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The mapping is one-way and lossy: the public data carries only the form state, never the indicator trends, momentum values or the mixed-signals flag. | Product decision, `-95` |

### 4.7 Alerts

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-FOLLOW-69` | A global switch « Alertes moments forts » is off by default; the spectator opts in. Since 2026-12-28 (`-126`) it is the check box « Alertes » of the header, after « Info »; no bar at the bottom of the tab. | Product decision |
| `UI-SPECTATOR-FOLLOW-70` | Alerts concern followed players only. | Product decision |
| `UI-SPECTATOR-FOLLOW-71` | On the first activation the app explains what is sent and asks for notification permission if system notifications are wanted; if refused, in-app banners still work. | Product decision |
| `UI-SPECTATOR-FOLLOW-72` | Default alert events: `ACE`, `BLOCK`, `SET_WINNING_POINT`, `MATCH_WINNING_POINT`, `SERVICE_RUN`; `KILL` appears in the feed but raises no alert by default (too frequent); the club can change the list (`-92`). | Product decision (O5) |
| `UI-SPECTATOR-FOLLOW-73` | An in-app banner at the top of the screen for 4 seconds shows `{icône} {phrase}` and `Set {n} · {home}-{away}` (for example « Ace de #9 Moreau · Set 3 · 12-11 »); tapping it selects that player and opens the feed. | Product decision |
| `UI-SPECTATOR-FOLLOW-74` | A system notification with the same text is raised when permission is granted and the app is in the background but still running; it has no sound by default (the timeline SOUND switch does not apply); these alerts use no push service (the Web Push of SYS-SHARE-42 and -49 announces only the start and the result of a match of a followed team). | SYS-SEC-03, SYS-DATA-01, O17 |
| `UI-SPECTATOR-FOLLOW-75` | Banners never cover the touch targets of the strips for longer than their display time. | Product decision |
| `UI-SPECTATOR-FOLLOW-76` | An alert is sent 10 seconds after the event is committed (hold window, so that alerts later corrected are not sent). | Product decision |
| `UI-SPECTATOR-FOLLOW-77` | At most one alert is sent per 20 seconds; events in that window are grouped (« 2 moments forts de #9 Moreau », `{k} moments forts de #{n} {NOM}`). | Product decision |
| `UI-SPECTATOR-FOLLOW-78` | An event corrected or deleted inside the hold window raises no alert; after the alert was sent it cannot be recalled and the feed item is removed or corrected. | Product decision |
| `UI-SPECTATOR-FOLLOW-79` | No alert is sent for an unavailable or hidden player, nor while the feed is stale. These three states come with `-57`, `-96` and `-101`, retired from release 1.0: until they are built, none of them can occur. | Product decision |
| `UI-SPECTATOR-FOLLOW-80` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** Alerts use the same published time as the feed, so that a delay (`-94`) never spoils a spectator watching a delayed stream. | Product decision |
| `UI-SPECTATOR-FOLLOW-81` | After a reconnection the missed events are loaded and the feed is rebuilt; no alert is raised for events older than 2 minutes. | Product decision |
| `UI-SPECTATOR-FOLLOW-82` | Events are deduplicated by event id (an event already processed never alerts again, also after a reload or a reconnect); these alerts are separate from the timeline effects of UI-SPECTATOR-TIMELINE-17 to -22. | UI-SPECTATOR-TIMELINE-21 |

### 4.8 Header, strips and footer

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-FOLLOW-83` | The header outside the grid is the shell header of UI-SPECTATOR (no logo nor name since 2026-12-28, « VUE SPECTATEUR », `{HOME} {score} – {score} {AWAY}`, the set and live status of UI-SPECTATOR-06 and UI-SPECTATOR-SCORE-02); the tab defines no header text of its own. | UI-SPECTATOR, UI-SPECTATOR-SCORE-02, O18 |
| `UI-SPECTATOR-FOLLOW-84` | « DONNÉES DE DÉMONSTRATION » appears only when the document is a fixture (`match.status: "TEST_FIXTURE"`), never for real data. | SYS-JSON-12, UI-SPECTATOR-RANKING-08 |
| `UI-SPECTATOR-FOLLOW-85` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The top strip shows « MES JOUEURS » (title, bold) and the caption « Touchez l’étoile d’une carte pour suivre un joueur » (secondary, 12 pt) on the left, and the alert switch « Alertes moments forts » (44 pt high) on the right. | Product decision |
| `UI-SPECTATOR-FOLLOW-86` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The caption changes in add mode (« Touchez l’étoile d’un joueur », `-25`) and, once three players are followed, reads « Vous suivez 3 joueurs. ». | Product decision |
| `UI-SPECTATOR-FOLLOW-87` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The bottom strip holds the team selector (`-16`) on the left and the button « ⓘ La forme » (44 pt high) on the right. | Product decision (mock-up difference 4) |
| `UI-SPECTATOR-FOLLOW-88` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** The footer (italic, secondary text) reads « Statistiques publiées par le club · Mises à jour en direct » and, when the feed is stale, adds « · dernière mise à jour {hh:mm} ». | Product decision |

### 4.9 Club publication controls (target, needs SYS-SHARE)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-FOLLOW-89` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** The follow screen shows only what has been published for spectators: a player with `visibility = PUBLISHED` appears; a `HIDDEN` player is absent from the roster, from search, from highlights and from alerts. | Product decision, SYS-SHARE |
| `UI-SPECTATOR-FOLLOW-90` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** A new player is `HIDDEN` until the club explicitly publishes the player (so that no player is shown before the consent is recorded); the club remains responsible for the consent or approval its rules require. | Product decision, O10, O19 |
| `UI-SPECTATOR-FOLLOW-91` | A document opened locally from the Match Library carries no publication state: its HOME players are all shown, as in the RANKING and TIMELINE tabs; the default of `-90` applies to published or shared data. | UI-SPECTATOR-RANKING-03, O19 |
| `UI-SPECTATOR-FOLLOW-92` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** Publication settings apply per team, with optional per-player overrides: statistic tiles public (default all of `-41`); show attempts (adds `sur {n}` to « Attaques réussies », default off); form label on or off (team or player, default on); highlight event types (any of the six, default all); alert event types (subset of the feed types, default those of `-72`); publication delay 0–120 seconds (default 0); opponent team visible (default off unless the opponent club also published it). | Product decision |
| `UI-SPECTATOR-FOLLOW-93` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** The AWAY roster is shown only if its owner club published it; otherwise the team selector offers only the publishing club; opponent statistics are never inferred or built from the club's own capture. | Product decision, O9 |
| `UI-SPECTATOR-FOLLOW-94` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** The publication delay applies to everything: tiles, chart, feed, form label, alerts and the score of the header; it is a club-level setting and the spectator cannot change it. | Product decision |
| `UI-SPECTATOR-FOLLOW-95` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** The data published for spectators is a projection (section 6) with no error, blocked attack, efficiency, sample warning, trend, momentum value or indicator-level data, whatever the full document contains. | Product decision, SYS-SHARE-04, -12 |
| `UI-SPECTATOR-FOLLOW-96` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** A followed player hidden by the club is removed from the followers' devices at the next refresh (`-28`). | Product decision |

### 4.10 Live behaviour

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-FOLLOW-97` | A committed rally updates only the affected tiles, chart, feed item and form label; a partially captured rally is never published. | UI-SPECTATOR-SCORE-09, SYS-JSON-10 |
| `UI-SPECTATOR-FOLLOW-98` | A changed value cross-fades in at most 150 ms; no other animation; cards never move or reorder. | SYS-DESIGN-06 |
| `UI-SPECTATOR-FOLLOW-99` | The correction or deletion of an event recomputes the affected tiles and chart and removes or corrects the feed item. | UI-SPECTATOR-04 |
| `UI-SPECTATOR-FOLLOW-100` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** Times shown (kick-off time, last update) are in the device's local time, formatted for the chosen language. | SYS-I18N-10 |
| `UI-SPECTATOR-FOLLOW-101` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** When the feed is stale (shared data only, SYS-SHARE-17) a non-blocking banner « Connexion perdue · dernière mise à jour {hh:mm} » is shown in the footer, the displayed data stays visible and unchanged, and alerts are paused. | SYS-SHARE-17, O20 |
| `UI-SPECTATOR-FOLLOW-102` | **Retired from release 1.0 (2026-12-21), kept for later in `Backlog/APRES-1.0.md` §3:** On reconnection the missed events are loaded and the feed is rebuilt (alert rule of `-81`). | SYS-SHARE-04 |

### 4.11 Design, accessibility and language

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-FOLLOW-103` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Every colour of the tab (card background, border, slot colours, form fills, strips) is a `--sp-*` token with a value in each of the themes « Nuit », « Carbone » and « Clair »; the hex values quoted in this spec are the « Nuit » values (card `#111f31`, slate border). | SYS-DESIGN-09, -10, O16 |
| `UI-SPECTATOR-FOLLOW-104` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Text contrast is at least 4.5 : 1 in every state and every theme, including slot-coloured text on the card. | SYS-DESIGN-03 |
| `UI-SPECTATOR-FOLLOW-105` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Colours that carry a meaning (status, slot, form) are always completed by a text, a symbol or a position. | SYS-DESIGN-08 |
| `UI-SPECTATOR-FOLLOW-106` | The follow tab never shows coach decision tools: staff reference lines, targets, thresholds, « Duel de poste », bench comparisons, substitution hints, trend arrows and the green, blue and red trend colours. | Product decision (principle 1) |
| `UI-SPECTATOR-FOLLOW-107` | The follow tab never shows errors, blocked attacks, efficiency percentages, sample-size warnings, raw momentum or indicator-level data, nor any ranking or comparison between players (the RANKING tab keeps its own content). | Product decision, UI-SPECTATOR-RANKING |
| `UI-SPECTATOR-FOLLOW-108` | Every text comes from the dictionaries (`spectator.follow.*` keys, French and English with the same placeholders); the French strings of section 8 are exact and French is the default language; the labels `HOME` and `AWAY` are not translated. | SYS-I18N-01, -03, -04, -08 |
| `UI-SPECTATOR-FOLLOW-109` | **Retired 2026-12-28 (variant A « fiche joueur », see `-116` to `-122`):** Every control is at least 44 × 44 pt (stars, strip controls, switch, selector, buttons). | SYS-DESIGN-04 |
| `UI-SPECTATOR-FOLLOW-110` | Accessible names: roster card body « Voir les détails de {NOM}, numéro {n}, {poste}, {statut}, forme : {mot} »; star « Suivre {NOM} » / « Ne plus suivre {NOM} » with `aria-pressed`; followed slot body « {NOM}, numéro {n}, joueur suivi, {statut} »; alert switch « Alertes moments forts » with its on/off state; team selector as a segmented control with the selected state; feed as a list whose items read `{chip}, {phrase}`. | WCAG 2.2 4.1.2 |
| `UI-SPECTATOR-FOLLOW-111` | Keyboard and switch control: arrow keys move between cards, Space or Enter opens a card, `S` toggles follow on the focused card; focus is visible. | WCAG 2.2 2.1.1 |
| `UI-SPECTATOR-FOLLOW-112` | Reduced motion disables the pulse, the cross-fade and the banner animations. | SYS-DESIGN-06 |
| `UI-SPECTATOR-FOLLOW-113` | The reading order is: top strip, followed row, roster, detail card (banner, tiles, chart, feed), bottom strip, footer. | WCAG 2.2 1.3.2 |
| `UI-SPECTATOR-FOLLOW-114` | Every module that implements this spec names it in its header comment: `Spec: docs/specs/UI-SPECTATOR-FOLLOW.md`. | docs/specs/README.md |
| `UI-SPECTATOR-FOLLOW-115` | A spectator finds and follows their player in two taps (the star on the card) and sees the player's points, the points over the set and the latest highlights on one screen, without any explanation. | Usability target |
| `UI-SPECTATOR-FOLLOW-116` | **Layout.** The tab shows, from the top: the drop box « + Suivre un joueur » (with the « DONNÉES DE DÉMONSTRATION » label at the right for a fixture), the figures and the highlights of the player followed (no card of the player: `-125`), the alert switch and the footer. One card at a time. Below 700 px one column (figures, highlights); from 700 px the figures on the left and « Ses moments forts » on the right. No horizontal scroll from 320 px. | User request 2026-12-28 (variant A of the mock-ups, « fiche joueur ») |
| `UI-SPECTATOR-FOLLOW-117` | **Retired 2026-12-28 (`-124`):** **Chips.** One chip per followed player (up to three, `-17`): the jersey number in a disc of the slot colour (`-19`) and the first name, 44 px high; a tap shows the card of the player (selected chip outlined in its colour). | User request 2026-12-28 (variant A of the mock-ups, « fiche joueur ») |
| `UI-SPECTATOR-FOLLOW-118` | **Choosing a player (FULL entry only).** A drop box « + Suivre un joueur » lists every HOME player by ascending jersey number (« #n Name · position · Sur le terrain / Banc » when known), the followed one chosen. Choosing one follows it and shows its card (`-124`). No button per player is on the page. The drop box is absent in the SCORE and PLAYER entries (`-123`). Only the HOME team is offered: the opponent roster is not published and no AWAY switch is shown. The empty choice at the top of the list stops following. | User request 2026-12-28 (variant A of the mock-ups, « fiche joueur ») |
| `UI-SPECTATOR-FOLLOW-119` | **Retired 2026-12-28 (`-125`):** **Card of the player.** A banner with the ghost jersey number in the slot colour, the name in capitals, the position, the status « Sur le terrain » / « Banc » when known (never a guess), and a 44 px button « ☆ Suivre » / « ★ Suivi » that follows or unfollows. No form label, no chart, no team switch, no percentage, no error, no attempt and no comparison (`-106`, `-107`). | User request 2026-12-28 (variant A of the mock-ups, « fiche joueur ») |
| `UI-SPECTATOR-FOLLOW-120` | **Figures.** A « Match » / « Set n » toggle (`-39`) and counts of successes only: « Points marqués », « Attaques gagnantes », « Contres gagnants », « Aces » (attackers, middle blockers, opposite); the setter has « Passes décisives » instead of « Attaques gagnantes »; the libero has two: « Défenses réussies » and « Bonnes réceptions », and no total of receptions, which with the good ones would give a reception rate an opponent could read. « – » for a player not known to have been in the match (`-55`, `-58`). | User request 2026-12-28 (variant A of the mock-ups, « fiche joueur ») |
| `UI-SPECTATOR-FOLLOW-121` | **« Ses moments forts ».** Newest first: the set (« Set n »), what it is (« Attaque gagnante », « Contre gagnant », « Ace », « Série au service (n points) », « Point du set », « Point du match », and « Belle défense » for a good dig, on the card only: the alerts of `-69` to `-82` keep the points), the score after the point, and the « NOUVEAU » tag of `-51`; five items, then « Voir tout (n) » / « Voir moins »; « Aucun moment fort pour l’instant. » when empty. | User request 2026-12-28 (variant A of the mock-ups, « fiche joueur ») |
| `UI-SPECTATOR-FOLLOW-122` | **Tab name.** The tab is named « SUIVRE » (« FOLLOW » in English), like « CLASSEMENT » / « RANKING ». | User request 2026-12-28 (variant A of the mock-ups, « fiche joueur ») |
| `UI-SPECTATOR-FOLLOW-123` | **Entry modes.** The tab depends on how the match was entered (`match.entryMode`, or `detailLevel` « basic » for the score only): SCORE (the score only): no player data, the tab is absent and the four others share the bar; if it was open, the timeline takes its place. PLAYER (one player followed, `match.focus.player`): that player is followed and shown by default, alone, with no drop box and no « Suivi » button. FULL (the whole team, and any older match): the drop box of `-118`. | User request 2026-12-28 |
| `UI-SPECTATOR-FOLLOW-124` | **One player.** Only one player is followed (product owner 2026-12-28): the drop box keeps every HOME player and shows the followed one; choosing another replaces it, the empty choice  stops following and hides the figures; there are no chips and no limit message. A save with several players keeps the selected one. | User request 2026-12-28 |
| `UI-SPECTATOR-FOLLOW-125` | **No card of the player** (product owner 2026-12-28). The tab shows no banner, ghost number, name or « Suivi » button: the drop box already gives « #n Name · position · status ». Below it come the figures (Match / Set toggle, tiles) and « Ses moments forts ». In the PLAYER entry, where there is no drop box, the same line is shown as a fixed label. « Voir le contexte » of What Matters Now follows that player (replacing the one followed) and opens the tab. | User request 2026-12-28 |
| `UI-SPECTATOR-FOLLOW-126` | **Alerts next to Info** (product owner 2026-12-28). The switch of the alerts is the check box « Alertes » of the header, after « Info » and before « Son » and « Anim. », on every tab (hidden for a score-only match, which has no player data). The first activation shows the explanation sheet of the SUIVRE tab, which is then shown; the box stays unchecked until the choice is made. The bar « Alertes moments forts · désactivées » at the bottom of the tab is removed. | User request 2026-12-28 |
| `UI-SPECTATOR-FOLLOW-127` | **Short chip on a phone** (product owner, variant B, 2026-12-28). Under 480 px the chip « DIRECT · SET 2 » shows only « DIRECT » (« REPLAY »); the set stays in the list. The four header switches then hold on the line of the set list on an iPhone 13. | User choice 2026-12-28 |
| `UI-SPECTATOR-FOLLOW-128` | **Highlights on video** (mock-up A). Under the highlights of the followed player, a card offers « Exporter pour QuintesScene » (SYS-JSON-19) and a link to the site of QuintesScene, opened in a new tab without a referrer. The file holds only the moments the card of the player shows (points by attack, block and serve, good digs), for the whole match whatever the scope of the tiles: never an error, a neutral action or another player. The card is absent when none of these moments has a recorded time. On iPhone and iPad the file goes through the share sheet, elsewhere it is downloaded. | Product owner 2027-01-02 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No archive | The tab shows its empty state like the other tabs (« Aucun match chargé »), the set bar says « AUCUN MATCH », no fatal error (UI-SPECTATOR-03, UI-SPECTATOR-TIMELINE-15). |
| Invalid archive | Fatal screen of UI-SPECTATOR-03; the tab shows nothing. |
| No published player | The roster shows « Aucun joueur n’est publié pour cette équipe. » (published data, section 4.9). |
| Event type not available in the source | The dependent tile or highlight type is omitted; the detail card says nothing about it (`-09`, `-43`). |
| No data for the selected set | The chart shows the empty state of `-48`; the tiles show `–` for that scope. |
| Followed player removed by the club | `-28`, `-96`. |
| Match not started, finished, player unavailable, player has not played | `-55` to `-58`. |
| Feed stale or reconnecting (shared data) | `-101`, `-102`; alerts paused (`-79`). |
| Network error on load (shared data) | Last known data from the device (if any) with the stale banner (`-101`); otherwise « Impossible de charger les données. Réessayer. ». For a local document there is no network load: the cases above apply. |
| Stored follow state unreadable | The empty default (no followed player), console warning naming the key (`-29`, SYS-DATA-06). |
| Offline | Works once loaded, like the shell (SYS-PWA); a local document needs no network. |

### Differences with the validated mock-up

The image mock-up is the visual reference. The specification tightens or changes these points on purpose:

| # | Mock-up | Specification |
|---|---|---|
| 1 | Roster cards slightly wider than tall (generator stretched the grid) | Strict squares of one module (`-13`, `-32`) |
| 2 | Three followed players plus a fourth dashed « add » slot | Maximum three; no empty fourth slot when three are followed (`-24`) |
| 3 | Same arrow icon on every form band, including « Prend ses marques » | Distinct icons per state (`↗`, `→`, `●`, `◔`, `–`) (`-62`) |
| 4 | No team selector, no explanation of form | Team selector and « ⓘ La forme » popover in the bottom strip (`-87`) |
| 5 | No status dot on roster cards | Status dot added (`-32`), because a spectator wants to know who is on court |
| 6 | Stars on followed cards all cyan | Stars filled in the slot colour (`-22`, `-32`) |
| 7 | `Match` label in the stat row, chart axis to 25 rallies in a 34-rally set | Scope toggle `Match` / `Set n`; the chart X axis follows the real rally index of the set (`-39`, `-44`) |
| 8 | Chart total (6) and tile total (14) in the same view | Allowed, but explicitly labelled by scope (`-46`) |
| 9 | Event label « Point de set » | Kept, defined as the point that wins the set, wording to be validated (O3) |
| 10 | Roster title « Équipe LYON » above the cards | The grid leaves no row for a title; the team is shown by the team selector (`-16`) |

### Open points

Points O1 to O10 are those of the working document, kept with their numbers. O11 to O21 come from the alignment with
the official specs and are decisions the owner must confirm.

| # | Topic | Baseline | Decision needed |
|---|---|---|---|
| O1 | Form label for a falling momentum | Neutral « Dans le match » | Keep, or show no label for these players (hide the band), or use a softer positive-neutral wording |
| O2 | Form damping and period | Current set, update at most every 30 s | Confirm; consider using the whole match for the public label to avoid « Prend ses marques » at every set start |
| O3 | Wording « Point de set » | Point that wins the set | Prefer « Dernier point du set » to avoid confusion with a set-point opportunity (the TIMELINE tab already says « DERNIER POINT ») |
| O4 | Maximum followed players | 3 | Allow 4 by using a 2 × 1 slot variant on landscape |
| O5 | Default alert events | `ACE`, `BLOCK`, set / match winning point, `SERVICE_RUN` (3 points or more) | Confirm with real match volumes |
| O6 | Phone layout | Single-column flow of `-15` (no horizontal scroll from 360 px, as SYS-DESIGN-05 requires) | Dedicated specification of the phone layout (most spectators use phones) |
| O7 | Strip height 1 cell on iPad mini landscape | 45.3 pt with 44 pt controls | Verify on device; otherwise use a two-cell top strip and reduce the roster to three module rows |
| O8 | Following across devices | Device-local only | Optional account and synchronisation in a later version (SYS-SHARE) |
| O9 | Opponent roster | Hidden unless published by its club; as built only HOME players have player-level actions | Confirm the cross-club publication rule |
| O10 | Default visibility of new players | Hidden until published | Confirm against the institution's rules on publishing student-athlete information (see O19) |
| O11 | Where the screen lives | A tab `FOLLOW` of the Spectator View shell, sharing header, hash and set bar | Confirm tab versus separate page, and the tab name (the tab names stay in English, SYS-I18N-08) |
| O12 | Meaning of « Indisponible » | Not present (Capture v1) or not active (v2.1) in the document; no injury data exists | Confirm, or add an availability field to the published data |
| O13 | Identity and scope of followed players | The documents carry no season and a `playerId` that may differ from one match to the next; the stored entry keeps the team name, the number and, when present, the `playerId`, and a player is matched by `playerId`, else by number within the team; `seasonId` stays empty until a season exists (UI-REPORTS-SEASON, SYS-SYNC) | Confirm the matching rule across matches |
| O14 | Statistics not defined in DOM-STATS | « Passes décisives » (a set followed by an attack point of the same rally) and `SERVICE_RUN` are new definitions | Confirm; they become DOM-STATS requirements |
| O15 | Source of the form label | Player momentum of UI-COACH-ROSTER, **built** (2026-12-14: match-wide trend beyond chance, UI-COACH-ROSTER 2.9) | Confirm the mapping of `-60` on that momentum; DOM-STATS-13 is no longer needed as an interim source |
| O16 | Colour rule and role colours | The as-built Spectator View uses green and red for HOME and AWAY and for outcomes, and SYS-DESIGN-02 gives each role one colour on every screen; the rule « no red, green or blue » therefore applies to the follow tab only (`-64`), the slot colours replace the role colour on its player badges, and amber is close to the setter yellow `#F2C94C` | Confirm slot colours instead of role colours here, and the amber value |
| O17 | System notifications | The alerts of a followed player are raised by the running page only (`-74`); the Web Push that exists since 2026-12-12 announces only the start and the result of a match of a followed team (SYS-SHARE-42, -49) | Decided: player alerts pushed in the background are not in 1.0 (`Backlog/APRES-1.0.md` §3) |
| O18 | Header texts of the mock-up | « EN DIRECT », « TERMINÉ », « À VENIR · {heure} », « DONNÉES DE DÉMONSTRATION » replaced by the as-built statuses (`-83`, `-84`) | Confirm |
| O19 | Publication model | Section 4.9 needs publication data that SYS-JSON 2.1 does not carry and a server that does not exist; SYS-SHARE-15 says « no minor-specific handling » | Decide where the visibility, tile, form, event and delay settings live (document field, club account) and how they reconcile with SYS-SHARE-15 |
| O20 | Stale feed | The states of SYS-SHARE-17 (`LIVE`, `RECONNECTING`, `STALE since HH:MM`, `OFFLINE COPY`) are mapped to the banner of `-101`; the French wording is not defined by SYS-SHARE | Confirm the wording for each state |
| O21 | User-configurable behaviour | The Spectator View as built has fixed content (REQ1 and REQ2 removed the Coach configuration: UI-COACH-02, UI-COACH-HOME-18). Followed players, the alert switch and the scope toggle are viewer choices stored on the device, and the club publication controls are club settings | Confirm that these are acceptable exceptions to the fixed content |

## 6. Data

The screen reads the archive of UI-SPECTATOR (`volleySpectator.archive.v1`, formats of SYS-JSON and SYS-DATA) and
writes one device-local key. Fields that spectators receive when data is published are described as a public
projection; with a local document the same values are computed in the browser from the events and the rally model
(DOM-STATS, SYS-JSON-09, -10).

### 6.1 Public player record (projection, published by the club)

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

`positionLabel` is the English name of the role code of SYS-JSON-07 (`OPP` here); `displayName` and `jerseyNumber`
come from `players[].name` and `players[].number` (Capture v1: `roster[].name`, `roster[].number`).

### 6.2 Highlight event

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

`eventId` is the event identifier of the document (SYS-JSON-11, UI-SPECTATOR-TIMELINE-21).

### 6.3 Enumerations

```text
visibility:   HIDDEN | PUBLISHED
status:       ON_COURT | BENCH | UNAVAILABLE
form.state:   IN_FORM | IN_RHYTHM | IN_THE_MATCH | FINDING_PACE | UNAVAILABLE | NONE
event.type:   ACE | BLOCK | KILL | SET_WINNING_POINT | MATCH_WINNING_POINT | SERVICE_RUN
period:       MATCH | CURRENT_SET | SET_n
momentum (source, UI-COACH-ROSTER, never published): RISING | STABLE | FALLING | INSUFFICIENT | UNAVAILABLE
```

### 6.4 Device-local state (not sent to any server)

New key, to add to `VolleyDomain.STORAGE` (SYS-DATA-02): `spectatorFollow` = `volleySpectator.follow.v1`, local
storage, written by the Spectator View.

```json
{
  "scope": { "teamKey": "lyon", "seasonId": null },
  "followed": [ { "playerId": "p9", "number": 9, "slot": 1 }, { "playerId": "p7", "number": 7, "slot": 2 }, { "playerId": "p4", "number": 4, "slot": 3 } ],
  "selectedPlayerId": "p9",
  "viewedTeamId": "lyon",
  "statsScope": "MATCH",
  "alerts": { "enabled": true }
}
```

`teamKey` is the team name as in the library (SYS-DATA section 6.6); `seasonId` stays `null` until a season exists (O13).
The selected set is not stored (UI-SPECTATOR-07). The key is read with `VolleyDomain.readStored` (SYS-DATA-06).

### 6.5 Source independence

The public projection is produced from the canonical VollEYes event model whichever source feeds it (manual capture,
DVW import, live provider adapter, SYS-SYNC). If a source cannot supply an event type, the dependent tile or highlight
is omitted or shown as unavailable (`-09`, `-43`); nothing is estimated.

## 7. Interface

The tab is a panel of `spectator.html` next to the existing ones (`[data-panel="follow"]`, `[data-tab="follow"]`,
hash `#follow`); module `js/spectator-follow.js` (planned names, to confirm at implementation) with
`Spec: docs/specs/UI-SPECTATOR-FOLLOW.md` in its header (`-114`).

### 7.1 Landscape template (matrix 9 × 6 modules = 18 × 12 cells)

```text
┌──────────────── header (outside the grid): VollEYes | VUE SPECTATEUR · score · set status ─────────────┐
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

### 7.2 Sizes in points (module side `m`, gap 8 pt)

| Device | Landscape: followed slot 3×1 · roster card · detail 6×4 | Portrait: followed slot 2×1 · roster card · detail 6×4 |
|---|---|---|
| iPad mini | 312×99 · 98.7 pt · 632×419 | 232×112 · 112.0 pt · 712×472 |
| iPad / Air 11″ | 350×111 · 111.3 pt · 708×469 | 257×125 · 124.7 pt · 788×523 |
| iPad Pro 11″ | 357×114 · 113.7 pt · 722×479 | 262×127 · 127.0 pt · 802×532 |
| iPad Air 13″ | 439×141 · 141.1 pt · 887×588 | 308×150 · 149.8 pt · 939×623 |
| iPad Pro 13″ | 443×142 · 142.2 pt · 893×593 | 310×151 · 151.0 pt · 946×628 |

### 7.3 Anatomy of the cards

```text
Followed slot card (L: 3 x 1 modules, S: 2 x 1)         Roster card (1 x 1 module)
┌▌ [ #9 ]  MOREAU                       ★ ┐             ┌───────────────────────────────┐
│          Sur le terrain                  │             │ 9 ●                       ☆  │
└──────────────────────────────────────────┘             │ MOREAU                        │
 ▌ = 6 pt accent bar, slot colour                         │ Pointu                        │
 ★ = filled star, 44 x 44 pt zone                         ├───────────────────────────────┤
                                                          │       ↗ En forme              │
                                                          └───────────────────────────────┘
Player detail card (6 x 4 modules)
┌──────────────────────────────────────────────────────────────────────┐
│ [ghost 9]  [#9]  MOREAU                                  [↗ En forme] │  BANNER
│            Pointu · LYON                                              │
├──────────────────────────────────────────────────────────────────────┤
│ [ Match / Set 3 ]  14 Points │ 9 Attaques réussies │ 3 Blocs │ 2 Aces │  STAT TILES
├───────────────────────────────────────┬──────────────────────────────┤
│ Points au fil du set          [Set 3] │ Moments forts                │
│  cumulative step line chart           │  [Set 3 · 18-16] NOUVEAU     │  CHART | FEED
│                                       │  Attaque gagnante de #9 …    │
└───────────────────────────────────────┴──────────────────────────────┘
```

### 7.4 User journeys

| Journey | Flow |
|---|---|
| Follow a player | Tap the star on a player card: the player is pinned in « Mes joueurs » (slot colour assigned) and the detail page of that player opens. |
| Look at a player without following | Tap the card body (not the star): the detail page opens; « Suivre » is offered in its banner. |
| Follow from an empty slot | Tap « + Suivre un joueur »: add mode (`-25`), the roster stars are highlighted and the caption invites the spectator to tap a star. |
| Unfollow | Tap the filled star (on the slot or on the roster card): the player is removed, toast « Joueur retiré · Annuler » for 5 seconds. |
| Alerts | Toggle « Alertes moments forts »: a highlight of a followed player raises an in-app banner (and a system notification when allowed). |
| Navigation state | Switching team, scope or set never loses the selected player or the followed list (`-30`). |

## 8. Accessibility and language

Roles, names, keyboard, contrast, touch targets and reduced motion are `-103` to `-113`. Texts come from the
dictionaries under the prefix `spectator.follow.*` (SYS-I18N-03, -04); the French strings below are exact, the English
translations are written with the keys at implementation. Time stamps use the chosen language (`-100`).

| Area | French string |
|---|---|
| Header | `VollEYes` (UI-SPECTATOR-13), `VUE SPECTATEUR` (status texts of the shell, `-83`; « DONNÉES DE DÉMONSTRATION » for a fixture, `-84`) |
| Top strip | `MES JOUEURS`, `Touchez l’étoile d’une carte pour suivre un joueur`, `Touchez l’étoile d’un joueur`, `Vous suivez 3 joueurs.`, `Alertes moments forts` |
| Followed row | `+ Suivre un joueur`, `Sur le terrain`, `Banc`, `Indisponible` |
| Follow feedback | `Vous suivez déjà 3 joueurs. Retirez-en un pour en ajouter.`, `Joueur retiré · Annuler`, `Ce joueur n’est plus disponible au suivi.` |
| Positions | `Pointu`, `Réceptionneur`, `Central`, `Passeur`, `Libéro` |
| Form | `En forme`, `Dans son rythme`, `Dans le match`, `Prend ses marques`, `Indisponible` |
| Banner | `Suivre`, `{poste} · {équipe}`, `Match à {heure}` |
| Tiles | `Match`, `Set {n}`, `Points`, `Attaques réussies`, `Blocs`, `Aces`, `Passes décisives`, `Défenses réussies`, `Réceptions`, `Réceptions positives` |
| Chart | `Points au fil du set`, `Set {n}`, `Échange`, `Pas encore de point dans ce set.`, `Set {n} : {k} points, dernier point à l’échange {r}.` |
| Feed | `Moments forts`, `NOUVEAU`, `Aucun moment fort pour l’instant.`, the sentences of `-52` |
| Bottom strip | team names of the match (for example `LYON`, `NANTES`), `ⓘ La forme`, the text of `-67` |
| Alerts | `Ace de #{n} {NOM} · Set {n} · {home}-{away}`, `{k} moments forts de #{n} {NOM}` |
| Footer | `Statistiques publiées par le club · Mises à jour en direct`, `Connexion perdue · dernière mise à jour {hh:mm}` |
| Empty / error | `Aucun joueur n’est publié pour cette équipe.`, `Impossible de charger les données. Réessayer.` |
| Accessible names | the names of `-110` |

## 9. Acceptance and traceability

The built requirements are covered by `tests/spectator/test_follow.py` and the Node tests `tests/unit/spectator-follow-*.test.js`; the rows « Retired from 1.0 » list what waits for the club publication or for data the document does not carry (`Backlog/APRES-1.0.md` §3).

| Requirement | Verified by |
|---|---|
| `UI-SPECTATOR-FOLLOW-01`, `-02`, `-04`, `-05`, `-91` | `tests/spectator/test_follow.py::test_the_players_are_chosen_in_a_drop_box_by_jersey_number`; `tests/spectator/test_ranking.py::test_archive_tabs_are_renamed_and_ranking_is_available` (five tabs) |
| `UI-SPECTATOR-FOLLOW-03` | `tests/spectator/test_follow.py::test_the_choice_stays_on_the_device_and_survives_a_reload`; manual: with the network off and no account, follow a player and reload |
| `UI-SPECTATOR-FOLLOW-06`, `-07`, `-09` | `tests/unit/spectator-follow-model.test.js` « the public position code comes from the role of the player, nothing is invented »; `tests/spectator/test_follow.py::test_the_players_are_chosen_in_a_drop_box_by_jersey_number` |
| `UI-SPECTATOR-FOLLOW-08` | Manual review: every value from the document goes through `VolleyDom.esc` in `js/spectator-follow.js` |
| `UI-SPECTATOR-FOLLOW-10` to `-15` | Retired 2026-12-28 (variant A): the roster grid, the form label, the chart and the team switch are removed (`-116` to `-122`). |
| `UI-SPECTATOR-FOLLOW-16`, `-85` to `-88` | Retired 2026-12-28 (variant A): the roster grid, the form label, the chart and the team switch are removed (`-116` to `-122`). |
| `UI-SPECTATOR-FOLLOW-17` to `-21` | `tests/unit/spectator-follow-model.test.js` « at most three players; the fourth is refused and nothing changes », « slots follow the order of following; a freed slot is reused with its colour », « following twice changes nothing; the same number of the other team is another player », « select and team keep the followed list »; `tests/spectator/test_follow.py::test_only_one_player_is_followed_and_choosing_another_replaces_it` |
| `UI-SPECTATOR-FOLLOW-22` to `-27` | `tests/spectator/test_follow.py::test_the_players_are_chosen_in_a_drop_box_by_jersey_number`, `::test_only_one_player_is_followed_and_choosing_another_replaces_it`; `tests/unit/spectator-follow-model.test.js` « unfollow gives a token and undo restores the player in the same slot » |
| `UI-SPECTATOR-FOLLOW-28` | `tests/unit/spectator-follow-model.test.js` « a player no longer on the roster leaves the row; an unknown roster removes nobody » (hiding by the club: retired from 1.0 with `-96`) |
| `UI-SPECTATOR-FOLLOW-29`, `-30` | `tests/spectator/test_follow.py::test_the_choice_stays_on_the_device_and_survives_a_reload`, `::test_an_unreadable_stored_value_gives_the_empty_default_without_an_error`; `tests/unit/spectator-follow-model.test.js` « empty state, and an unreadable stored value gives the empty default with a warning naming the key », « the stored value is validated: duplicate slots, bad teams and a fourth entry are dropped » |
| `UI-SPECTATOR-FOLLOW-31` to `-35`, `-109` | Retired 2026-12-28 (variant A): the roster grid, the form label, the chart and the team switch are removed (`-116` to `-122`). The touch targets: `tests/spectator/test_follow.py::test_every_touch_target_is_at_least_44_px_on_a_phone` |
| `UI-SPECTATOR-FOLLOW-36` to `-43`, `-54`, `-106`, `-107` | `tests/spectator/test_follow.py::test_the_card_shows_the_successes_the_highlights_and_the_scope_toggle_and_nothing_else`; `tests/unit/spectator-follow-stats.test.js` « tiles are counting figures that agree with the player model, never a percentage », « the scope narrows the figures: the sets add up to the match », « assists: sets followed by a scoring attack of another player in the same rally, in the scope shown » (`-36`, `-37`, `-41` are retired and replaced by `-119`, `-120`) |
| `UI-SPECTATOR-FOLLOW-44` to `-48` | Retired 2026-12-28 (variant A): the roster grid, the form label, the chart and the team switch are removed (`-116` to `-122`). |
| `UI-SPECTATOR-FOLLOW-49` to `-53` | `tests/unit/spectator-follow-stats.test.js` « highlights are positive only, newest first, with the score after the point », « a series of three or more points on the serve is one item with its length, placed at the last point of the series », « the card adds the good digs of the player (DIG), the alerts do not »; `tests/spectator/test_follow.py::test_a_new_highlight_carries_the_tag_for_60_seconds_and_history_never_does`, `::test_the_demo_match_lists_the_highlights_with_good_digs_newest_first_and_see_all` |
| `UI-SPECTATOR-FOLLOW-55`, `-56`, `-58` | `tests/spectator/test_follow.py::test_a_player_not_known_to_have_been_in_the_match_shows_dashes_not_zeros` |
| `UI-SPECTATOR-FOLLOW-57`, `-100` | Retired from 1.0 (`Backlog/APRES-1.0.md` §3): the document carries no availability of a player and no kick-off time |
| `UI-SPECTATOR-FOLLOW-59` to `-61`, `-65`, `-66`, `-68` | Retired 2026-12-28 (variant A): the roster grid, the form label, the chart and the team switch are removed (`-116` to `-122`). |
| `UI-SPECTATOR-FOLLOW-62` to `-64`, `-67`, `-103` to `-105` | Retired 2026-12-28 (variant A): the roster grid, the form label, the chart and the team switch are removed (`-116` to `-122`). `-67` stays: `tests/home/test_themes.py::test_spectator_page_follows_the_stored_theme` |
| `UI-SPECTATOR-FOLLOW-69` to `-75` | `tests/spectator/test_follow.py::test_alerts_are_off_by_default_and_the_first_activation_explains_what_is_sent`, `::test_a_followed_player_ace_raises_one_banner_after_the_hold_and_a_tap_opens_the_player`, `::test_nothing_is_raised_for_a_player_not_followed_or_while_the_switch_is_off`; `tests/unit/spectator-follow-alerts.test.js` « a kill raises no alert by default: it stays in the feed only », « a series of points on the serve raises an alert with its length » |
| `UI-SPECTATOR-FOLLOW-76` to `-79`, `-81`, `-82`, `-99` | `tests/unit/spectator-follow-alerts.test.js` « what is on the page at the opening is history: no alert », « a new ace is held 10 seconds, then sent once with its set and score », « an event corrected or deleted inside the hold window raises no alert », « at most one alert per 20 seconds, the events of one player grouped », « an event older than 2 minutes raises no alert (reconnection) » (the three states of `-79` come with `-57`, `-96` and `-101`, retired from 1.0) |
| `UI-SPECTATOR-FOLLOW-80`, `-89`, `-90`, `-92` to `-96` | Retired from 1.0 (`Backlog/APRES-1.0.md` §3): the club publication (visibility, delay, published tiles, AWAY roster, projection) needs the publication on the server |
| `UI-SPECTATOR-FOLLOW-83`, `-84` | `tests/spectator/test_follow.py::test_ipad_mini_landscape_shows_the_thin_top_line_under_the_tabs`, `::test_the_thin_top_line_is_only_for_a_landscape_tablet`, `::test_the_demonstration_label_appears_only_for_a_fixture` |
| `UI-SPECTATOR-FOLLOW-97`, `-98`, `-112` | Manual: during a live match, a rally changes only the figures and the highlights of the player; with reduced motion nothing pulses |
| `UI-SPECTATOR-FOLLOW-101`, `-102` | Retired from 1.0 (`Backlog/APRES-1.0.md` §3): the stale feed of a shared match (SYS-SHARE-17) |
| `UI-SPECTATOR-FOLLOW-108` | `tests/unit/i18n.test.js` (same keys and placeholders in both dictionaries, every key used) |
| `UI-SPECTATOR-FOLLOW-110`, `-111`, `-113` | Manual: screen reader names of the cards and controls, keyboard order and reading order on an iPad |
| `UI-SPECTATOR-FOLLOW-114` | Manual review: the header comment of each module of the tab names this spec |
| `UI-SPECTATOR-FOLLOW-115` | Manual: usability check with three spectators, two taps and one screen, without explanation |
| `UI-SPECTATOR-FOLLOW-116` | tests/spectator/test_follow.py::test_on_a_tablet_the_figures_are_left_and_the_highlights_right_on_a_phone_one_column |
| `UI-SPECTATOR-FOLLOW-117` | tests/spectator/test_follow.py::test_every_touch_target_is_at_least_44_px_on_a_phone, ::test_the_players_are_chosen_in_a_drop_box_by_jersey_number |
| `UI-SPECTATOR-FOLLOW-118` | tests/spectator/test_follow.py::test_the_players_are_chosen_in_a_drop_box_by_jersey_number, ::test_only_one_player_is_followed_and_choosing_another_replaces_it |
| `UI-SPECTATOR-FOLLOW-119` | tests/spectator/test_follow.py::test_the_card_shows_the_successes_the_highlights_and_the_scope_toggle_and_nothing_else |
| `UI-SPECTATOR-FOLLOW-120` | tests/spectator/test_follow.py::test_the_libero_card_shows_no_total_of_receptions, ::test_a_player_not_known_to_have_been_in_the_match_shows_dashes_not_zeros; tests/unit/spectator-follow-stats.test.js « tiles by position: attackers and the setter get four, the libero two with no total of receptions » |
| `UI-SPECTATOR-FOLLOW-121` | tests/spectator/test_follow.py::test_the_demo_match_lists_the_highlights_with_good_digs_newest_first_and_see_all; tests/unit/spectator-follow-stats.test.js « the card adds the good digs of the player (DIG), the alerts do not » |
| `UI-SPECTATOR-FOLLOW-122` | tests/spectator/test_follow.py::test_the_players_are_chosen_in_a_drop_box_by_jersey_number |
| `UI-SPECTATOR-FOLLOW-123` | tests/spectator/test_follow.py::test_a_match_with_only_the_score_has_no_follow_tab_and_a_focus_match_follows_its_player |
| `UI-SPECTATOR-FOLLOW-124` | tests/spectator/test_follow.py::test_only_one_player_is_followed_and_choosing_another_replaces_it, ::test_an_old_save_with_three_followed_players_keeps_only_the_selected_one |
| `UI-SPECTATOR-FOLLOW-125` | tests/spectator/test_follow.py::test_the_card_shows_the_successes_the_highlights_and_the_scope_toggle_and_nothing_else, ::test_a_match_with_only_the_score_has_no_follow_tab_and_a_focus_match_follows_its_player; tests/spectator/test_wmn.py::test_a_player_to_watch_from_the_reference_match_opens_follow_on_that_player |
| `UI-SPECTATOR-FOLLOW-126` | tests/spectator/test_follow.py::test_alerts_are_off_by_default_and_the_first_activation_explains_what_is_sent, ::test_the_alerts_switch_is_next_to_info_and_opens_the_explanation_from_any_tab |
| `UI-SPECTATOR-FOLLOW-127` | tests/spectator/test_wmn.py::test_a_phone_shows_only_direct_in_the_status_chip_so_the_four_switches_hold_on_the_line |
| `UI-SPECTATOR-FOLLOW-128` | `tests/spectator/test_quintesscene_export.py`, `tests/unit/quintesscene-export.test.js` |

### Acceptance criteria and fixtures

The acceptance criteria are the requirements of section 4, grouped as follows: layout and geometry (`-10` to `-16`,
`-32`, `-33`); following (`-17` to `-30`); cards and detail (`-31` to `-58`); form (`-59` to `-68`); highlights and
alerts (`-49` to `-53`, `-69` to `-82`); club controls (`-89` to `-96`); states and accessibility (`-55` to `-58`,
`-97` to `-113`); usability (`-115`).

Minimum test fixtures:

1. A followed set of three players on both teams; unfollow the second, then undo.
2. A fourth follow attempt (refused message).
3. A player hidden by the club while followed.
4. Each position's tile set (`OPP`, `OH`, `MB`, `S`, `L`).
5. A tile that the active data source cannot provide (omitted).
6. Set series: a player who scores in rallies 2, 7, 11, 19, 24, 25 (chart), and a player with no point (empty state).
7. Form states: `RISING`, `STABLE`, `FALLING`, `INSUFFICIENT`, `UNAVAILABLE`, and form disabled.
8. A set start where every player shows « Prend ses marques ».
9. Highlights: all six event types; a `SERVICE_RUN` of three and of five points; a corrected event.
10. Alerts: two events inside 20 seconds (grouped), one event corrected inside 10 seconds (no alert), alerts off.
11. A publication delay of 30 seconds.
12. A stale feed and a reconnection after five minutes.
13. Rotation (landscape ↔ portrait) with a selected player and an active add mode.
14. Match not started, finished.
15. The three themes (« Nuit », « Carbone », « Clair ») on the iPad mini in landscape.

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-04 | First version on the spec template, from `VolleyLive_Spectator_Follow_a_player_spec.md.md` (v1.0); aligned with the official Spectator, design, data, language, security and sharing specs (section 5, open points O11 to O21; impact below). |
| 1.1 | 2026-12-14 | Housekeeping: nothing of the spec is built; dependencies updated (note at the top: roster momentum built, accounts and push built, server-fed Spectator View, product name); step 1 of the sequence redefined without the abandoned grid; the UI-COACH-GRID impact row removed; O15 answered. |
| 1.2 | 2026-12-14 | First slice built (note at the top): tab, followed players, roster, star, limit, undo; official wording in UI-SPECTATOR-14. |
| 2.0 | 2026-12-15 | Seven slices built: the spec leaves `Backlog/` for `docs/specs/` (status Current); obsolete notes and implementation sequence removed; traceability on the real tests, with the rows not built (club publication, availability, kick-off time, stale feed). |
| 2.1 | 2026-12-21 | Audit lot D: the requirements not built (`-57`, `-80`, `-89`, `-90`, `-92` to `-96`, `-100` to `-102`) are retired from release 1.0 and kept in `Backlog/APRES-1.0.md` §3; their text stays here for the day they are taken up.; the alerts of a followed player use no push service, the Web Push of SYS-SHARE-42 and -49 announces only the start and the result of a match (`-74`, O17, contradiction with SYS-SEC removed) |
| 2.2 | 2026-12-24 | Intense theme removed (`-103`, `-104`). |
| 2.3 | 2026-12-28 | -83: the shell header has no logo nor name. |
| 2.4 | 2026-12-28 | Variant A « fiche joueur » replaces the roster grid: chips, the team list opened by « + Suivre », one card with successes only and « Ses moments forts »; the form label, the chart of the points and the team switch are removed (-10 to -16, -31 to -37, -41, -44 to -48, -59 to -68, -85 to -88, -103 to -105, -109 retired; new -116 to -122); the libero has no total of receptions; tab named SUIVRE. |
| 2.5 | 2026-12-28 | -118: the team list is closed at first; « + Suivre » opens it; a tap on a row or a chip closes it. |
| 2.6 | 2026-12-28 | The team is chosen in a drop box (FULL entry) instead of a list of buttons (-118; -24 to -26 retired); new -123: SCORE entry has no tab, PLAYER entry follows its player by default. |
| 2.7 | 2026-12-28 | One player followed at most, chosen in the drop box (-124); chips and the limit of three retired |
| 2.8 | 2026-12-28 | No card of the player on the tab: the drop box names the player (-125); card -119 retired |
| 2.9 | 2026-12-28 | The alerts switch is the header check box « Alertes » next to Info (-126) |
| 2.10 | 2026-12-28 | On a phone the status chip is cut to DIRECT / REPLAY so the four switches stay on one line (-127) |
| 2.11 | 2027-01-02 | UI-SPECTATOR-FOLLOW-128: export of the highlights of the player for QuintesScene. |
| 2.12 | 2027-01-02 | UI-SPECTATOR-FOLLOW-09 corrected in the code: a match entered in the application (Capture v1, every live) now fills the card of the player; it stayed empty. Who is on court stays unknown for it. |

### Impact on official specs

UI-SPECTATOR (FOLLOW tab, `-14`; compact top, `-15`) is updated. The other rows below remain to align when the club publication is built. The grid spec is abandoned (2026-12-08) and the roster spec is built (UI-COACH-ROSTER).

| Spec | Requirement or section | Change |
|---|---|---|
| UI-SPECTATOR | `-02` (tabs and hash), `-06` / `-07` (set bar), section 6, section 7, header « Related specs » | Add the `FOLLOW` tab and `#follow` (O11); the selected set also drives this tab; add the key of section 6 and the panel to the interface; the shell says « four tabs » in section 1, now five |
| UI-SPECTATOR-SCORE, UI-SPECTATOR-TIMELINE, UI-SPECTATOR-GRAPH, UI-SPECTATOR-RANKING | None | The tabs are unchanged; the follow tab shows no error or ranking (`-107`) while RANKING keeps its content, and the alerts are separate from the timeline effects (`-82`); the « DERNIER POINT » wording is reused (O3) |
| SYS-DATA | Section 6.1 (new key), `-08` | Add `spectatorFollow` = `volleySpectator.follow.v1` (local, Spectator View), format of section 6.4 |
| SYS-DESIGN | `-02`, `-05`, `-09`, new requirement | `-02`: the role colour is replaced by the slot colour on the player badges of the follow tab (O16); `-05`: the grid template and the single-column flow of `-15`; `-09`: follow tokens `--sp-*` in the four themes; new requirement: slot colours cyan, lavender, amber and the form colours, never red, green or blue in the follow tab |
| SYS-I18N | `-08` | Add the tab name `FOLLOW` to the English labels kept in both languages (if O11 confirms it); `spectator.follow.*` keys and the public position wording |
| DOM-STATS | New requirements (after `-20`) | « Passes décisives », `SERVICE_RUN`, highlight events (`-53`) and the player form label (O14, O15); `-11` and `-04` are referenced, not changed |
| SYS-JSON | `-07`, schema 2.1 | If the visibility and publication settings live in the document (O19), the player items need new optional fields; the status `ON_COURT` / `BENCH` is derived and needs no field (`-06`) |
| SYS-SEC | `-03` | Notes that the alerts of a followed player are raised by the running page (`-74`, O17); the Web Push of SYS-SHARE-42 and -49 goes through the push subscription of `js/push.js`, listed by SYS-SEC-03 |
| SYS-SHARE | `-04`, `-12`, `-15`, `-17`, new requirements | `-04` and `-12`: a consumer receives a spectator projection, not the full document, in the follow tab (`-95`); `-15`: reconcile « no minor-specific handling » with the default `HIDDEN` and the consent responsibility of `-90` (O19); `-17`: French wording of the stale states (O20); new requirements for the publication settings and the delay (`-92`, `-94`) |
| SYS-SYNC | §S23 decisions 7 and 14 | Decision 7 « Data allowed in Spectator View »: the projection of section 6; decision 14 « Optional Spectator View publication delay »: 0–120 s, club-level (`-94`) |
| UI-COACH-ROSTER (draft, v1.0 → 1.1) | §6 player card, §8 momentum | The Spectator View reuses the card with a star, an always-visible position label and a form band (`-31`); momentum is the source of the public form label (mapping of `-60`) and is never published (`-68`) |
| Colour rule (all specs) | — | Green, blue and red stay reserved for trend and momentum in the Coach View; they do not appear in the follow tab (`-64`); cyan, lavender and amber identify players (slots) and never express level; the rest of the Spectator View keeps its HOME / AWAY and outcome colours |
