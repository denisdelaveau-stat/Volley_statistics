# UI-COACH-DUEL — Coach View: « Duel de poste », two-player head-to-head screen

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-DUEL` (proposed; the spec moves to `docs/specs/` when it is implemented) |
| Status | Draft |
| Version | 1.2 |
| Applies to | Target, after VolleyLive v1.28.0 |
| Last review | 2026-12-04 |
| Source of truth | None yet. Validated visual reference: [`UI-COACH-DUEL.png`](UI-COACH-DUEL.png) (Opposite hitters, #9 MOREAU on court against #14 ROBERT on the bench). |
| Related specs | UI-PLAYER-CARD (player sheet, K1 / K2 / K3 tiers, shared components: the Duel is its two-player variant), UI-COACH-COMPARE (position comparison: indicator catalogue, normalisation, radar / bullet / trend views), UI-COACH-GRID (square-module grid and reusable cards), UI-COACH-ROSTER (roster and player cards), UI-COACH-ANALYSIS (players × actions); [UI-COACH](../docs/specs/UI-COACH.md) (shell, data source, periods), [UI-COACH-PLAYERS](../docs/specs/UI-COACH-PLAYERS.md) (entry), [UI-COACH-LIVE](../docs/specs/UI-COACH-LIVE.md) (PLAYER FOCUS), [UI-COACH-OPP](../docs/specs/UI-COACH-OPP.md) (« Part & efficacité »), [DOM-STATS](../docs/specs/DOM-STATS.md), [DOM-THRESHOLDS](../docs/specs/DOM-THRESHOLDS.md), [DOM-SUBS](../docs/specs/DOM-SUBS.md), [SYS-DESIGN](../docs/specs/SYS-DESIGN.md), [SYS-I18N](../docs/specs/SYS-I18N.md), [SYS-DATA](../docs/specs/SYS-DATA.md), [SYS-JSON](../docs/specs/SYS-JSON.md), [SYS-ARCH](../docs/specs/SYS-ARCH.md) |

## 1. Purpose

The « Duel de poste » is the substitution-oriented companion of the position views. It compares two players of the
same position, usually the one on court and one from the bench, and answers in a few seconds, for the coach during a
timeout: « If I bring the other player in, what do I gain and what do I lose? ». It answers five questions at a glance:

1. On each dimension, who is stronger, and relative to the staff reference?
2. Is each player improving, stable or declining on each dimension?
3. Where on the court does each player score?
4. How does each player attack under pressure (after a good reception versus a difficult one), and with what outcome
   profile?
5. Can I trust what I see (sample size)?

The screen is descriptive only: it never recommends a decision. Design principles, all stated as requirements in
section 4: comparison first, explanation second, raw numbers on demand; the Duel is the player sheet in two columns (same
K1 / K2 / K3 tiers, same components, same model, `UI-PLAYER-CARD` 4.15); players are told apart by letter and side,
never by a colour; the values carry the status colours of DOM-THRESHOLDS; one piece of information per line; low samples
are flagged by a red « ! » and no value is invented or shown as zero when data is missing; no overall score, no ranking,
no automatic substitution advice.

Product rule: the coach compares two players without reading a number. Chevrons point to the higher value of each
indicator and a small number gives the gap, the status colours show how each stands against the level expected, the
curves show who is moving, the zones show where they score, and the stacked bars show how they attack under pressure.
Every value stays honest about its sample size, and the screen never decides for the coach.

## 2. Scope

- In scope: entry from « Joueurs », player selection and slots, period, the six fixed regions (header, hero banner,
  « Face à face » butterfly chart, « Où ils marquent » court panel, « Attaque sous pression », footer), design tokens
  of the screen, metrics and sample thresholds used by the screen, detail panels and interactions, live updates, data
  contract, other positions (proposed), accessibility, responsive behaviour, UI strings, implementation sequence.
- Out of scope: the indicator catalogue, the normalisation floors / ceilings and the radar, bullet and trend views of
  the position comparison (UI-COACH-COMPARE); the square-module grid and reusable cards (UI-COACH-GRID); the roster
  screen (UI-COACH-ROSTER); players × actions (UI-COACH-ANALYSIS); the Spectator View (UI-SPECTATOR-FOLLOW,
  UI-SPECTATOR-VIDEO, UI-SPECTATOR-NOW); any tactical or substitution recommendation; any user configuration of the
  screen (REQ1, REQ2).

### 2.1 Relationship with the official specs

| Official spec | Relationship |
|---|---|
| UI-COACH-PLAYERS | Extends it: `UI-COACH-DUEL-01` adds the entry « Duel de poste › » in the player summary, next to « Part & efficacité › (`UI-COACH-PLAYERS-06`). |
| UI-COACH-LIVE (PLAYER FOCUS) | Does not replace it. The Duel shows, for two players, the same skills as PLAYER FOCUS (ATTAQUE, BLOC, DÉFENSE; RÉCEPTION for outside hitters, setters and liberos) with the same formulas and the same DOM-THRESHOLDS limits (`UI-COACH-DUEL-76` to `-80`), plus SERVICE. It shows its own trend (`UI-COACH-DUEL-50`), see open point O9. |
| UI-COACH-OPP (« Part & efficacité ») | Extends it with a comparison of two players and with the split of attacks by reception quality. The outcomes (Point = `KILL`, Error, Continue = `IN_PLAY`, `BLOCKED`) and the side-out / transition split are those of UI-COACH-OPP §3 and `UI-COACH-OPP-24`. |
| UI-COACH (shell) | The Duel lives inside the Coach View shell: same data source, source badge, periods and read-only rule (`UI-COACH-DUEL-02`, `-19`, `-21`). It adds no tab (`UI-COACH-02`, `UI-COACH-HOME-18`). |
| UI-COACH-HOME | No home card in this version (open point O8); the home grid is unchanged. |
| UI-PLAYER-CARD | Version 1.1: the Duel is the two-player variant of the player sheet (`UI-PLAYER-CARD` 4.15, mock-up `docs/img/player-card/UI-PLAYER-CARD_mockup_duel_v2.png`). Its « Face à face », sparklines and slot colours are replaced by the K1 / K2 / K3 tiers and the difference chevrons; regions D and E and the entry remain specific to the Duel (section 4.13). |

### 2.2 Impact on official specs

The Duel is a draft; nothing below changes the as-built behaviour until it is implemented. On implementation, these
official requirements are to be updated or added in the same commit.

| Official spec | Requirement / section | Change |
|---|---|---|
| UI-COACH-PLAYERS | `UI-COACH-PLAYERS-06` (and new `-07`) | New requirement for the entry « Duel de poste › » in the summary of a player (`UI-COACH-DUEL-01`); `UI-COACH-PLAYERS` header lists UI-COACH-DUEL as related. |
| UI-COACH | `UI-COACH-02` and `UI-COACH-09` (related specs, period buttons) | The tab bar stays fixed (the Duel opens in « Joueurs » like « Part & efficacité »); related specs list UI-COACH-DUEL. Decision to confirm against REQ1 and REQ2 (open point O1). |
| DOM-STATS | New `DOM-STATS-21` and following | Serve effectiveness = (aces − serve errors) / serves (`UI-COACH-DUEL-79`); block impact per opportunity (`UI-COACH-DUEL-77`) if block opportunities become derivable; rolling 10-action series and normalised trend (`UI-COACH-DUEL-49`, `-50`); attack outcomes after good / difficult reception (`UI-COACH-DUEL-61` to `-64`, `-70`). |
| DOM-THRESHOLDS | `DOM-THRESHOLDS-10` (sample), new rules | Sample rules for serve, for the attack split by reception quality and for the attack by zone (`UI-COACH-DUEL-82`, `-83`); mapping of the « green from » limit to the staff reference at 60 (`UI-COACH-DUEL-35`); thresholds for serve if the Duel is to compare it with a reference. |
| SYS-DESIGN | `SYS-DESIGN-09`, `-10`, section 7 | Version 1.1: the slot colours and the palette of the butterfly are removed (`-14`, `-27`); the Duel uses the tokens of UI-PLAYER-CARD. Only regions D and E may still need tokens for their tones (open point O20); in « Intense », softened opacities and the translucent shading must become solid (`SYS-DESIGN-10`). |
| SYS-DATA, SYS-JSON, UI-CAPTURE | `SYS-DATA` 6.3 (event), `SYS-JSON-11` (`ACTION`), `UI-CAPTURE-02` | Region D and the reception split need fields the current capture does not record: attack origin zone, attack target zone or direction, reception grade link, block opportunities (`UI-COACH-DUEL-58`, `-59`, `-62`, `-63`, `-77`). Until then the Duel shows its « not available » states. |
| SYS-I18N | New key prefix | Keys `duel.*` in `js/i18n/fr.js` and `js/i18n/en.js` (`UI-COACH-DUEL-111`); « DUEL DE POSTE » needs an English text (to decide). |
| SYS-ARCH | Load order and module list | New modules `js/coach-duel-model.js` and `js/coach-duel.js`; each carries `Spec: docs/specs/UI-COACH-DUEL.md` in its header comment. |
| README (`docs/specs/README.md`) | Catalogue 2.4 | Add UI-COACH-DUEL to the drafts, then to 2.3 on implementation. |

## 3. Definitions

Shared terms (rally, side-out, zones P1…P6, glossary) are in [`README.md`](../docs/specs/README.md).

- Duel: the comparison of exactly two players of the same position. Slot: left or right place of a player.
- Position codes: S (setter), OH (outside hitter), MB (middle blocker), OPP (opposite, « Pointu »), L (libero),
  from the roster (DOM-THRESHOLDS).
- Court zone: one of the six court positions 1 to 6 of the README glossary (front row 4 – 3 – 2, back row 5 – 6 – 1).
  Not to be confused with the rotation P1–P6 of UI-COACH-OPP (setter rotation at the start of the rally).
- ✓ / O / ✕: the three capture results (`point` / `continue` / `error`) of DOM-THRESHOLDS §3.
- Attack outcome: `KILL` (Point), `IN_PLAY` (Balle jouée), `ERROR`, `BLOCKED` (UI-COACH-OPP §3).
- Butterfly chart: the « Face à face » chart where the two players' bars start at a central gutter and grow outward.
- Staff reference (« REPÈRE STAFF »): the expected level of the position for the metric; in this version the
  « green from » limit of DOM-THRESHOLDS (`UI-COACH-DUEL-35`).
- Normalised value: the metric mapped on a fixed 0–100 scale: floor → 0, reference → 60, ceiling → 100
  (UI-COACH-COMPARE).
- Eligible action: an action of the player that counts for the metric (attack attempts, block opportunities, coded
  defensive actions, serves).
- Confidence state: `INSUFFICIENT`, `LOW_SAMPLE` or `NORMAL`, from the sample rules of `UI-COACH-DUEL-81` to `-83`.
- Solid / hatched: the two fills of a butterfly bar (`UI-COACH-DUEL-40`); the hatch is defined in `UI-COACH-DUEL-29`.
- Region A to F: the six regions of the frozen arrangement (section 7.1).
- Product decision: a decision of the staff recorded in the draft « Duel de poste » v1.0; « validated visual
  reference »: the image `UI-COACH-DUEL.png`.

## 4. Requirements

Source column: `VVR` = validated visual reference (`UI-COACH-DUEL.png`); `PD` = product decision of the draft v1.0;
other entries name the official spec the rule comes from.

### 4.1 Entry, scope and principles

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-01` | In « Joueurs », the summary of a player whose position (S, OH, MB, OPP, L) has at least two players in the roster offers « Duel de poste › », which opens the Duel with this player (« Joueurs » stays the selected tab); a head with « ‹ Joueurs » returns to the summary. The button is absent when the position has a single player. | PD (proposal); UI-COACH-PLAYERS-06 |
| `UI-COACH-DUEL-02` | The Duel writes nothing: the choice of players and period lives in the Coach View state for the session and no storage key is created. | UI-COACH-04, SYS-ARCH-07 |
| `UI-COACH-DUEL-03` | The Duel is a fixed page: its regions, their order and their content cannot be recomposed or configured by the user; the only choices are the two players and the period. | REQ1, REQ2, UI-COACH-HOME-18 |
| `UI-COACH-DUEL-04` | A Duel compares exactly two players of the same position, never more. | PD |
| `UI-COACH-DUEL-05` | The screen is descriptive only: no text says « avantage », « meilleur », « recommandé » or « remplacer », and no automatic recommendation is made about who should play. The only directional element is the chevrons of `-115`, which point to the higher value of one indicator and carry no verdict. | PD; reworded in 1.1 |
| `UI-COACH-DUEL-06` | The screen shows no synthetic player score, no ranking, no count of « indicators won » and no automatic substitution advice. | PD; reworded in 1.1 |
| `UI-COACH-DUEL-07` | Only the events of the open match in the selected period are used; previous matches and season data are never mixed into the values. | PD |
| `UI-COACH-DUEL-08` | When the source lacks a field that an element needs (attack zone, target, preceding reception quality, block opportunities), the element shows its explicit « not available » state; no value is estimated and a missing value is never shown as zero. | PD; DOM-STATS-06, UI-COACH-08 |
| `UI-COACH-DUEL-09` | Manual capture, DVW import and live provider adapters feed the view through the same Coach View data (`VolleyStatsAdapter.toCoachData`, UI-COACH-05); the Duel reads no other source. | PD; UI-COACH-05, SYS-JSON |
| `UI-COACH-DUEL-10` | Every value of the Duel comes from the Coach View rally model and DOM-STATS functions through one model function, recomputed on each render; no region keeps a total of its own. | UI-COACH-OPP-17, DOM-STATS intro |

### 4.2 Players and identity

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-11` | The default pair is the player of the position on court (left, the opened player when several are on court) against the first bench player of the position in ascending jersey number whom DOM-SUBS lets enter (right); a bench player opened from « Joueurs » takes the right slot. | PD; DOM-SUBS |
| `UI-COACH-DUEL-12` | Tapping a hero card opens a picker listing the players of the same position for that slot; the coach can change either player. No suggestion is made. | PD |
| `UI-COACH-DUEL-13` | The status of a hero card reads « Sur le terrain » (on court), « Sur le banc » (bench) or « Indisponible » (a player who cannot enter: DOM-SUBS-04, -05, -08, -09, or a libero out under DOM-LIBERO). | PD; DOM-SUBS; `coach.onCourt`, `coach.onBench` |
| `UI-COACH-DUEL-14` | Retired in 1.1. The slot colours (cyan, lavender) no longer exist: the two players are told apart by their letter « A » / « B » and by their side, and in the curves by the line style (solid, dashed) (`-113`, `-114`). Regions D and E: open point O20. | 1.1 |
| `UI-COACH-DUEL-15` | Retired in 1.1 with `-14`. Left / right order stays fixed during the session unless the coach explicitly swaps the players (« ⇄ Changer B » changes B only). | 1.1 |
| `UI-COACH-DUEL-16` | The identity colours of the two slots are distinct from the role colours of SYS-DESIGN-02; the position chip of the hero card is neutral (outlined, no role colour). | SYS-DESIGN-02 |
| `UI-COACH-DUEL-17` | Retired in 1.1. The identity card of each player is the `header` card of UI-PLAYER-CARD (`UI-PLAYER-CARD-35`, `-126`), A on the left and B on the right, with the letter in a square instead of the ghost number and the slot colour. | 1.1 |
| `UI-COACH-DUEL-18` | The centre of region B shows the caption « DUEL DE POSTE » above a circular thin-ring « VS » emblem flanked by short horizontal lines. | VVR |

### 4.3 Header, period and source

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-19` | Region A (header) shows the score line « HOME score – score AWAY » with the « SET n » pill, and the source badge of the Coach View (UI-COACH-03: « AUCUN MATCH », « REPLAY · MATCH », « V2.1 · MATCH », « LIVE · MATCH »), which replaces the optional « EN DIRECT » of the draft. | VVR; UI-COACH-03, UI-COACH-10 |
| `UI-COACH-DUEL-20` | « DONNÉES DE DÉMONSTRATION » is shown only when the source is a test fixture (`match.status: "TEST_FIXTURE"`, `dataQuality.fixture: true`, SYS-JSON-12); it is never shown for real data. | VVR; SYS-JSON-12, UI-COACH-15 |
| `UI-COACH-DUEL-21` | The period buttons are those of the Coach View: « SET n » (current set), « MATCH » (every set) and « 10 DERNIERS » (the last 10 rallies, DOM-STATS-08); the Duel opens on « SET n ». The validated visual contains no selector; its place is open point O2. | UI-COACH-09, DOM-STATS-08; VVR |
| `UI-COACH-DUEL-22` | The period applies to every region: « SET n » uses the actions of the current set only, « MATCH » all the eligible actions, « 10 DERNIERS » the actions of the last 10 rallies, whatever the set boundaries. | PD (replaces « Récent » = last 30 rolling points) |
| `UI-COACH-DUEL-23` | Changing the period or a player never changes the layout; closing any panel or overlay restores the exact previous state (players, period, highlights). | PD |

### 4.4 Frozen layout

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-24` | The regions keep the arrangement of the validated visual reference (section 7.1), whose canvas is 1536 × 1024 px in landscape; pixel values scale proportionally. Only the contents defined here may change. | VVR; PD |
| `UI-COACH-DUEL-25` | Region C takes about 58 % and region D about 42 % of the content width, with a gutter of 10–12 px; cards have a padding of 24 px (16 px on narrow viewports), a corner radius of 12 px and a 1 px slate border. | VVR |
| `UI-COACH-DUEL-26` | Nothing in regions A, B, D, E and F changes position when data changes; tags, chips and legends have reserved space, so no layout shift occurs when they appear or disappear. | PD; UI-COACH-HOME-04 |
| `UI-COACH-DUEL-27` | Retired in 1.1. The parallel palette `--cv-duel-*` of the Duel is removed; the Duel uses the tokens of UI-PLAYER-CARD (`--pc-*`, `--role-*`, status tokens), so SYS-DESIGN needs no palette addition for the butterfly (regions D and E: open point O20). | 1.1 |
| `UI-COACH-DUEL-28` | In « Intense », the Duel uses no translucent fill (the softened opacities and the zone shading become solid tints), no gradient (the legend ramp becomes steps) and keeps the hatch; the text pairs reach 7:1. | SYS-DESIGN-10 |
| `UI-COACH-DUEL-29` | The hatch is one pattern used in two places: fill = tone 3 of the player colour (dark), stripes = the base colour at about 55 % opacity, angle 45° (bottom-left to top-right), stripe 3 px and gap 3 px (scaled with the canvas), outline 1 px in the base colour. | VVR |
| `UI-COACH-DUEL-30` | The player colour scales have exactly three tones: tone 1 the base colour; tone 2 about 62 % base + 38 % card; tone 3 about 25 % base + 75 % card, hatched; values in section 7.2. | VVR |
| `UI-COACH-DUEL-31` | Retired in 1.1. The Duel now uses the status colours of DOM-THRESHOLDS (green « Bon », orange « À surveiller », red « Difficulté », grey « Pas de seuil ») for the values, as the player sheet does, and the trend colours of the model (`UI-PLAYER-CARD-14`). | 1.1 |
| `UI-COACH-DUEL-32` | Typography: a clean sans-serif with tabular figures; panel titles 36–40 px bold, « ATTAQUE SOUS PRESSION » 28–32 px bold uppercase, row titles 22–26 px bold uppercase white, labels 14–18 px, percentages in bars 16–22 px bold; no gradient (but the neutral legend ramp), no glow, no 3D, no emoji. | VVR; UI-COACH-OPP-21 (13 px minimum) |
| `UI-COACH-DUEL-33` | Region F shows, in italics, « Comparaison descriptive · Aucune recommandation automatique · Valeurs et volume d’actions au toucher ». | VVR |

### 4.5 « Face à face » — butterfly chart (region C)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-34` | Retired in 1.1, replaced by the K1 / K2 / K3 sections of the position (`-113`): the rows are the indicators of the tiers of `VolleyPlayer.tiers(position)`, not a fixed list of four. | 1.1 |
| `UI-COACH-DUEL-35` | Kept, reworded in 1.1: the reference of an indicator is the « green from » limit of DOM-THRESHOLDS for the position; it colours the status of each value and is no longer drawn as a guide. Open point O10. | 1.1 |
| `UI-COACH-DUEL-36` | Retired in 1.1 (butterfly geometry: gutter, half-plots, rows of 60–62 px). The K2 rows of `UI-PLAYER-CARD-136` apply. | 1.1 |
| `UI-COACH-DUEL-37` | Reworded in 1.1: the length of a K2 bar is `normalizedValue / 100` of the half-track, on a fixed scale (floor → 0, reference → 60, ceiling → 100) identical on both sides and in every row; dynamic min / max scaling on the two players is prohibited. K1 tiles draw no bar. | 1.1 |
| `UI-COACH-DUEL-38` | Retired in 1.1 (the two « REPÈRE STAFF » guides no longer exist). | 1.1 |
| `UI-COACH-DUEL-39` | Retired in 1.1. The centre of a K1 tile carries the difference indicator (`-115` to `-118`); there is no « Avantage #N » chip and no word, only chevrons and a number. | 1.1 |
| `UI-COACH-DUEL-40` | Retired in 1.1. Solid / hatched bars no longer exist; the leader of a row is shown by the chevrons (`-115`) and the status colour of each value. | 1.1 |
| `UI-COACH-DUEL-41` | Reworded in 1.1: when only one player has eligible data, his side shows its value and the other side shows « – » with no chevron; when neither has, both show « – » (`-119`). | 1.1 |
| `UI-COACH-DUEL-42` | Retired in 1.1 (no hatch in the comparison of indicators; the hatch stays only in region E, `-67`). | 1.1 |
| `UI-COACH-DUEL-43` | Retired in 1.1, replaced by the red « ! » on the line of the raw counts (`-120`, `UI-PLAYER-CARD-122`). | 1.1 |
| `UI-COACH-DUEL-44` | Reworded in 1.1: for a `WORKLOAD` indicator (middle blocker « IMPLICATION », libero « SOLLICITATION ») the centre shows the gap as a number and no chevron (nothing is better or worse), and the values stay grey. | 1.1 |
| `UI-COACH-DUEL-45` | Reworded in 1.1: tapping a tile opens its detail panel (`-88`); tapping the title of an indicator opens the metric comparison sheet (`-92`). | 1.1 |

### 4.6 Trend sparklines (region C, bottom)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-46` | Retired in 1.1 (eight sparklines). Each K1 tile draws one chart superimposing the two players' curves, A in a solid line and B in a dashed line (`-121`). | 1.1 |
| `UI-COACH-DUEL-47` | Retired in 1.1 with `-46`. | 1.1 |
| `UI-COACH-DUEL-48` | Retired in 1.1. The trend arrow of each value is the one of the model (`UI-PLAYER-CARD-14`), drawn as on the sheet; no separate trend vocabulary. | 1.1 |
| `UI-COACH-DUEL-49` | Retired in 1.1. The series of the curves is the one of `VolleyPlayer.stats(...).curve` (`UI-PLAYER-CARD-16`). | 1.1 |
| `UI-COACH-DUEL-50` | Retired in 1.1. The trend rule of the Duel (±5 normalised points over 5 actions) is removed: DOM-STATS-13 applies, so the same player never shows two different arrows (open point O9 resolved). | 1.1 |
| `UI-COACH-DUEL-51` | Reworded in 1.1: arrow, curve and status of a value come from the same model result and never disagree. | 1.1 |
| `UI-COACH-DUEL-52` | Reworded in 1.1: tapping the chart of a K1 tile opens an expanded overlay with both curves (staff reference band, dashed incomplete segments, endpoint labels); A stays solid and B dashed. | 1.1 |

### 4.7 « Où ils marquent » — attack efficiency by zone (region D)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-53` | Region D shows the title « Où ils marquent », the subtitle « Efficacité en attaque par zone » and two stacked flat top-view half-courts (net at the top, attack line, no perspective), each with a left label block (jersey badge in the slot colour and surname, « #9 MOREAU », « #14 ROBERT »); six zones per court, front row 4 – 3 – 2, back row 5 – 6 – 1, with no number inside a zone. | VVR |
| `UI-COACH-DUEL-54` | The legend under the courts reads « Moins efficace », a neutral grey ramp (no player colour, no stray character) and « Plus efficace ». | VVR; PD |
| `UI-COACH-DUEL-55` | Zone shading: `zoneIntensity = clamp((zoneEfficiency − floor) / (ceiling − floor), 0, 1)` and `fillOpacity = 0.12 + 0.80 × zoneIntensity` in the player's base colour; floor and ceiling are those of `attackEfficiency` and shared by both courts, so a darker zone means the same efficiency for both players. | PD |
| `UI-COACH-DUEL-56` | Zone efficiency is `(kills − errors − blocked) / attempts` over the player's attacks from that zone in the period; zone borders are 1.5 px in the card colour, outer court lines light slate. | PD; UI-COACH-OPP §3 |
| `UI-COACH-DUEL-57` | A zone with fewer than 3 attempts is drawn at minimum intensity with a dotted outline, shows « – » and the red « ! » (`UI-PLAYER-CARD-122`), infers nothing, and reads « Échantillon faible » on tap (reworded in 1.2). | PD |
| `UI-COACH-DUEL-58` | A short arrow, in a light tint of the player colour, goes from the origin zone to the target direction of the player's highest-efficiency attack combination (at least 3 attempts); one arrow per court, descriptive and not a tactical instruction; omitted when no target data exists. | PD |
| `UI-COACH-DUEL-59` | The panel needs the attack origin zone (and the target for the arrow) on each attack event; when the source does not carry them, region D shows « Zones non disponibles avec la source de données actuelle » and nothing is estimated. | PD; UI-COACH-DUEL-08 |
| `UI-COACH-DUEL-60` | Tapping a zone opens a popover with the attempts, kills, errors, blocked, efficiency and sample state of that player and zone. | PD |

### 4.8 « Attaque sous pression » — consolidated outcome bars (region E)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-61` | Region E compares how each player's attacks end after a good and after a difficult reception; its scope is the side-out attacks, that is the first attack after the team's own reception (`UI-COACH-OPP-24`); transition attacks are excluded. | PD; UI-COACH-OPP-24 |
| `UI-COACH-DUEL-62` | « APRÈS BONNE RÉCEPTION » takes the receptions graded ✓ (grade 3); « APRÈS RÉCEPTION DIFFICILE » takes the receptions graded O (grades 1 and 2, playable but out of system); reception errors (✕) produce no attack and are excluded. The mapping is a parameter of `coach-live-config.js`. | PD; DOM-THRESHOLDS-03; open point O7 |
| `UI-COACH-DUEL-63` | When the source cannot link each attack to the preceding reception, region E shows « Qualité de réception non disponible avec la source de données actuelle » and nothing is estimated. | PD; UI-COACH-DUEL-08 |
| `UI-COACH-DUEL-64` | The outcome categories are « Point » (kill, `KILL`, tone 1), « Balle jouée » (the attack keeps the ball in play, `IN_PLAY`, tone 2) and « Faute ou contre » (attack error `ERROR` or blocked attack `BLOCKED`, tone 3, hatched). | PD; UI-COACH-OPP §3 |
| `UI-COACH-DUEL-65` | The header shows « ATTAQUE SOUS PRESSION », a thin vertical divider and the caption « Répartition des issues d’attaque selon la qualité de réception », and on the right a neutral grey legend of three swatches « Point » (bright, solid), « Balle jouée » (medium) and « Faute ou contre » (dark, hatched). | VVR |
| `UI-COACH-DUEL-66` | Two groups side by side, separated by a thin vertical divider: « APRÈS BONNE RÉCEPTION » (left) and « APRÈS RÉCEPTION DIFFICILE » (right); in each, two 100 % stacked horizontal bars of the same width on a shared left baseline, the left player on top, the right player below. | VVR |
| `UI-COACH-DUEL-67` | Each bar has exactly three adjacent segments in the order Point → Balle jouée → Faute ou contre, in the player's three tones, with widths exactly proportional to the percentages, 1–2 px separators in the card colour and rounded outer ends; the third segment uses the hatch of `-29`, which here means « fault or block ». | VVR |
| `UI-COACH-DUEL-68` | Left of each bar: the outlined jersey badge in the slot colour, and below it the sample size in muted italics, « n = 14 »; right of each bar: an « Efficacité » chip (`-71`). | VVR |
| `UI-COACH-DUEL-69` | Percentage labels are bold integers with « % », white on tones 2–3 and dark navy on tone 1, rounded with the largest-remainder method so each bar sums to exactly 100 %; narrow segments (about 7–9 %) use a smaller font instead of widening; below about 5 % of the bar width the label is hidden and given on tap. | VVR; PD |
| `UI-COACH-DUEL-70` | `Efficacité = Point % − (Faute ou contre) %`, that is `(kills − errors − blocked) / attempts` (UI-COACH-OPP-06). | PD; UI-COACH-OPP §3 |
| `UI-COACH-DUEL-71` | The chip is a rounded rectangle with the small label « Efficacité » above a bold value, the value being a signed whole percent with a true minus sign (U+2212): « +57 % », « +46 % », « −11 % », « +33 % » for the reference visual. | UI-COACH-OPP-19 (`signedPct`); VVR shows `+.57`, `+.46`, `−.11`, `+.33`; open point O11 |
| `UI-COACH-DUEL-72` | The better chip of each group is filled solid in its player's colour, with bold dark navy text for label and value; the other stays neutral (card background, thin light outline, white text); on a tie at the displayed precision both chips are filled; a player with `INSUFFICIENT` data shows « – » in a neutral chip and cannot be the better chip; a `LOW_SAMPLE` player can be (as #14 « +33 % », n = 6, in the reference). | VVR; PD |
| `UI-COACH-DUEL-73` | Reworded in 1.2: a `LOW_SAMPLE` bar has softened segment colours (about 70 % opacity) and a dashed white outer outline around the whole bar; the low sample is told by the red « ! » before « n = » (`UI-PLAYER-CARD-122`), not by a tag with text. | VVR; UI-PLAYER-CARD-154 |
| `UI-COACH-DUEL-74` | Region E carries no staff reference line, no best badge and no verdict chip; the only emphasis is the coloured efficiency chip; no green, blue or red appears in the card. | PD |
| `UI-COACH-DUEL-75` | Tapping a segment opens a popover with the raw counts of that outcome; tapping a chip opens a popover with the formula and the counts. | PD |

### 4.9 Metrics, windows and sample thresholds

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-76` | `attackEfficiency` = `(✓ − ✕) / (✓ + O + ✕)` on the player's attacks in the period (window unit: attack attempt); it is the value compared with the DOM-THRESHOLDS limits. The efficiency of region E and of the zones counts the blocked attacks too (`-56`, `-70`); the two formulas differ only by the blocked attacks (open point O12). | DOM-THRESHOLDS-01; UI-COACH-OPP §3 |
| `UI-COACH-DUEL-77` | `blockImpact` = `(BlockPoints + 0.5 × ControlledTouches − 1.0 × BlockErrors) / BlockOpportunities` (window unit: block opportunity, an opponent attack while the player is front row and eligible to block). When opportunities cannot be derived, the row falls back to blocks per set (DOM-THRESHOLDS-02) and the detail panel says « Opportunités indisponibles — points et touches uniquement ». | PD; DOM-THRESHOLDS-02, DOM-STATS-05 |
| `UI-COACH-DUEL-78` | `defenceQuality` = controlled defence `✓ / (✓ + O + ✕)` (window unit: coded defensive action). | DOM-THRESHOLDS-04 (the draft weighting `✓ + 0.5 × O` is dropped) |
| `UI-COACH-DUEL-79` | `serveEffectiveness` = `(Aces − ServiceErrors) / ServesAttempted` (window unit: serve). | PD; DOM-STATS-05 |
| `UI-COACH-DUEL-80` | The reception row of the other positions uses the perfect reception % of DOM-THRESHOLDS-03. | DOM-THRESHOLDS-03 |
| `UI-COACH-DUEL-81` | The confidence of attack, defence and reception follows DOM-THRESHOLDS-10: 0–4 actions `INSUFFICIENT`, 5–9 `LOW_SAMPLE`, 10 or more `NORMAL`; the block uses sets played: 0–1 set `INSUFFICIENT`, 2 `LOW_SAMPLE`, 3 or more `NORMAL`. | DOM-THRESHOLDS-10 |
| `UI-COACH-DUEL-82` | The confidence of the serve is 0–2 serves `INSUFFICIENT`, 3–9 `LOW_SAMPLE`, 10 or more `NORMAL` (no official rule exists). | PD (proposal); DOM-THRESHOLDS update |
| `UI-COACH-DUEL-83` | The attack split by reception quality (region E) is 0–2 attacks `INSUFFICIENT`, 3–7 `LOW_SAMPLE`, 8 or more `NORMAL`, lower than the global attack limits because the split divides the sample; with these defaults the reference visual is reproduced (n = 14, 11, 9 normal; n = 6 low). The attack by zone (region D) is 0–2 attempts `INSUFFICIENT`, 3 or more drawn normally (`-57`). The limits are parameters of `coach-live-config.js`. | PD; open point O5 |
| `UI-COACH-DUEL-84` | Confidence visuals: `NORMAL` = solid / hatched bar (`-40`), solid sparkline, solid tones; `LOW_SAMPLE` = softened bar with dashed outline and tag (`-43`), dashed early sparkline segment, softened bar with dashed outer outline and tag (`-73`); `INSUFFICIENT` = dotted placeholder (`-41`), no line and « – » / « Insuffisant », dotted placeholder and chip « – ». | VVR; PD |
| `UI-COACH-DUEL-85` | A skill not evaluated for the position of the duel (DOM-THRESHOLDS-11) is not a row of the butterfly; a metric with no data is not computable, never zero. | DOM-THRESHOLDS-11, DOM-STATS-06 |
| `UI-COACH-DUEL-86` | The numeric limits (floor, reference, ceiling and sample limits) are read from `coach-live-config.js`; the Duel defines no limit of its own that contradicts DOM-THRESHOLDS. | DOM-THRESHOLDS-12 |

### 4.10 Interactions, detail panels and live behaviour

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-87` | Every function works by tap (hover is only an enhancement): hero card → player picker; butterfly bar → detail panel; row title → metric comparison sheet; sparkline → expanded overlay; court zone → zone popover; stacked-bar segment → popover of raw counts; efficiency chip → popover with formula and counts; « Échantillon faible » → explanation of the sample rule and the current `n`. | PD |
| `UI-COACH-DUEL-88` | The detail panel of a butterfly bar is the only place where raw values appear by default; its layout is in section 7.3. | PD |
| `UI-COACH-DUEL-89` | The detail panel shows the source of the reference: « Individuel », « Équipe », « Défaut compétition » or « Défaut système »; in this version only « Défaut compétition » (the DOM-THRESHOLDS preset) occurs (open point O13). | PD; DOM-THRESHOLDS-12 |
| `UI-COACH-DUEL-90` | The detail panel adds position-specific fields (section 7.4): attack — kill %, failure %, front-row / back-row / transition split, by rotation and zone when available; block — points, controlled touches, errors, opportunities, opportunities per set; defence — ✓ / O / ✕ distribution, number of actions, errors; serve — aces, errors, serves in, opponent reception impact when available. | PD |
| `UI-COACH-DUEL-91` | The detail panel title reads « NAME · METRIC · period », for example « MOREAU · ATTAQUE · SET 3 ». | PD |
| `UI-COACH-DUEL-92` | The metric comparison sheet is a small table for the tapped row (both players: raw value, sample size, reference delta, confidence, trend); it is the only tabular element and appears on demand. | PD |
| `UI-COACH-DUEL-93` | A validated capture or provider event recomputes only the affected player and metric: butterfly bar length and hatch, sparkline endpoint and trend, zone shading, region-E segments and chips. | PD |
| `UI-COACH-DUEL-94` | Bar lengths change with a transition of at most 250 ms, solid / hatched changes cross-fade in at most 150 ms, no full-screen animation; with reduced motion there is no transition. | PD; SYS-DESIGN-06 |
| `UI-COACH-DUEL-95` | A correction, a deletion (undo) or a substitution recomputes the affected windows, percentages, trends, hatch states and chips. | UI-COACH-OPP-17, -18 |
| `UI-COACH-DUEL-96` | Left / right order, colours, row order and region positions never change during live updates. | PD |
| `UI-COACH-DUEL-97` | When the source is a live feed that is stale, a non-blocking indicator in the header gives the time of the last update. | PD (applies to the feeds of SYS-SHARE / SYS-SYNC) |

### 4.11 Other positions (proposed, not visually validated)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-98` | The arrangement (regions A–F) is invariant; only the four butterfly rows, the contents of regions D and E and the row kinds change with the position (table in section 7.5). Opposite is the validated reference; the other rows are proposed defaults to validate visually with the staff. | PD |
| `UI-COACH-DUEL-99` | `WORKLOAD` rows follow `-44`. | PD |
| `UI-COACH-DUEL-100` | The setter distribution (« Où ils distribuent ») is descriptive: neutral segments, a balanced distribution is never shown as better. | PD |
| `UI-COACH-DUEL-101` | The libero duel has no attack and no block row by default. | PD; DOM-THRESHOLDS-05, -06 (L not applicable) |
| `UI-COACH-DUEL-102` | A single-player position (a 5-1 setter, a single libero) cannot use the duel (`-01`); it uses the single-player mode of the position view (UI-COACH-COMPARE). | PD |

### 4.12 Accessibility, responsive and language

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-103` | Colour is never the only signal: solid vs hatched (level), dashed outline (sample), arrow + word (trend), badges (identity). | SYS-DESIGN-08 |
| `UI-COACH-DUEL-104` | Text contrast is at least 4.5:1, or 3:1 for bold text of 14 px or more (percentages inside tone-2 and tone-3 segments rely on the large-text rule, to verify with the final tokens). | SYS-DESIGN-03 |
| `UI-COACH-DUEL-105` | Every control and hit area is at least 44 × 44 CSS px (hit areas extend beyond thin visuals such as bars and sparklines). | SYS-DESIGN-04 |
| `UI-COACH-DUEL-106` | Reworded in 1.1: every tile has a screen-reader label giving the position, the indicator, both players with their values and statuses, the gap and its direction, and the low-sample state, for example « Pointu, attaque : A, MOREAU #9, +31 %, bon ; B, ROBERT #14, +18 %, à surveiller, échantillon faible ; A devant de 13 points ». Region E labels are unchanged. | 1.1 |
| `UI-COACH-DUEL-107` | Retired in 1.1 with `-14` (no identity colours); the status colours are always paired with the word and the chevrons with a written gap. | 1.1 |
| `UI-COACH-DUEL-108` | The keyboard order is: hero cards → butterfly rows → sparklines → zones → region-E bars → chips; with reduced motion, transitions are disabled. | PD; SYS-DESIGN-06 |
| `UI-COACH-DUEL-109` | Responsive: tablet landscape as the reference; tablet portrait puts region C full width, region D below (two courts side by side) then region E, the sparkline row staying at 8 cells of 32 px height; below 900 px the hero cards stack, the butterfly keeps its mirrored geometry with a gutter of about 96 px, sparkline groups become two rows of four and the region-E groups stack. | PD |
| `UI-COACH-DUEL-110` | The screen has no horizontal scroll from 360 px to desktop and text never overlaps; narrow percentage labels shrink or move to tap (`-69`). | SYS-DESIGN-05 |
| `UI-COACH-DUEL-111` | All texts come from the translation dictionaries under the prefix `duel.*` (existing keys `coach.onCourt`, `coach.onBench`, `coach.live.sample*`, `attackShare.*` are reused when the text is the same); French is the default language and the French texts are those of section 8. | SYS-I18N-01, -03, -04 |
| `UI-COACH-DUEL-112` | Each module that implements this spec names it in its header comment: `Spec: docs/specs/UI-COACH-DUEL.md`. | README conventions |

### 4.13 Alignment with the player sheet (version 1.1)

From version 1.1 the Duel is the **two-player variant of the player sheet** (`UI-PLAYER-CARD` 4.15). The shared rules live
there; this section lists what the Duel adds or fixes. From version 1.2 the panels of regions D and E (« Où ils marquent »,
« Attaque sous pression ») are the same components as the tab « Attaque » of the sheet, which shows them for one player
(`UI-PLAYER-CARD` 4.16); only the entry (`-01`) and the number of rows stay specific to the Duel.

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-113` | The indicators of the Duel are those of the tiers K1, K2 and K3 of the common position (`VolleyPlayer.tiers(position)`, `UI-PLAYER-CARD-107`), with the same section titles, the same default selection and the same setting in Réglages as the player sheet; K3 is folded by default. | UI-PLAYER-CARD-97 to -107 |
| `UI-COACH-DUEL-114` | The two players are identified by the letters « A » (left) and « B » (right) in a square, by their side, and in the charts by the line style (A solid, B dashed); no player colour is used. | UI-PLAYER-CARD-127 |
| `UI-COACH-DUEL-115` | Between the two values of a K1 tile, the difference indicator shows chevrons pointing toward the higher value (« ◀ » toward A, « ▶ » toward B) and, under them, the gap as a number (« +13 pts », « +0.17 »); a gap below the equality limit shows « = » and the limit (« < 2 pts »). | UI-PLAYER-CARD-129 |
| `UI-COACH-DUEL-116` | The chevrons have one size everywhere (10 px high), identical on both sides, in K1 and in K2; only their number changes, from 1 to 3 with the size of the gap (limits in `coach-live-config.js`, not user settings; proposal: 1 below 5 normalised points, 2 from 5 to 10, 3 from 10). | UI-PLAYER-CARD-130; open point O19 |
| `UI-COACH-DUEL-117` | The chevrons take the status colour of the higher value (green for « Bon », orange, red) and grey when that value has no threshold rule; they are always accompanied by the written gap. | UI-PLAYER-CARD-131; SYS-DESIGN-08 |
| `UI-COACH-DUEL-118` | A `WORKLOAD` indicator shows its gap as a number without chevron (`-44`). | UI-PLAYER-CARD-132 |
| `UI-COACH-DUEL-119` | When a player has no eligible data for an indicator, his side shows « – » and the centre shows neither chevrons nor gap; a missing value is never zero. | UI-PLAYER-CARD-133 |
| `UI-COACH-DUEL-120` | In every tile each side shows, on one line each and in the same order: letter and name, value, status, raw counts, the five latest results; a low sample is the red « ! » on the line of the counts, against its inner edge (left of the counts for B, right for A); no line wraps. | UI-PLAYER-CARD-121, -122, -134 |
| `UI-COACH-DUEL-121` | Each K1 tile draws one chart with the two curves superimposed (A solid, B dashed) and a two-item legend; the chart is optional below 744 px of height. | UI-PLAYER-CARD-135 |
| `UI-COACH-DUEL-122` | The tabs under the sections are « Où ils marquent » (region D), « Attaque sous pression » (region E) and « Match » (per set, substitutions); they keep the content, states and rules of sections 4.7 and 4.8. The sheet has the tabs « Impact », « Attaque » and « Match »: the Duel has no « Impact » (two curves with overlays are not legible). | UI-PLAYER-CARD-136, -139 |
| `UI-COACH-DUEL-123` | The header shows the two identity cards (`UI-PLAYER-CARD` `header` variant: letter, number, name, role, « Sur le terrain » / « Sur le banc », status pill, PTS · ERR · EFF), a « VS » emblem, the period selector (`-21`) and « ⇄ Changer B »; both players are of the same position (`-04`). | UI-PLAYER-CARD-126 |
| `UI-COACH-DUEL-124` | Regions D and E are drawn by `VolleyPlayerUI.attackZones` and `VolleyPlayerUI.attackPressure`, the components the sheet uses for one player: the Duel passes two players and nothing else changes (titles, ramp, bars, chip, thresholds, states); no markup of its own. | UI-PLAYER-CARD-155 |
| `UI-COACH-DUEL-125` | The one-line rule and the red « ! » apply to regions D and E: a zone under 3 attempts and a bar of a low sample carry the « ! » and no text (`-57`, `-73`); the messages of `-59` and `-63` are the only sentences of the two regions. | UI-PLAYER-CARD-122, -156 |

Retired or reworded requirements of version 1.0 are marked « Retired in 1.1 » or « Reworded in 1.1 » in their row
(`-14`, `-15`, `-17`, `-27`, `-31`, `-34` to `-52`, `-106`, `-107`).

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No match (« AUCUN MATCH ») | The Duel is not offered; the Coach View empty variants apply (UI-COACH-15). |
| Position with a single player | « Duel de poste › » is absent (`-01`, `-102`). |
| No bench player available for the position | The right slot shows « Indisponible » or the first player the picker allows; no automatic choice beyond `-11`. |
| Both players `INSUFFICIENT` on a row | Two dotted placeholders (`-41`). |
| One player with zero actions on a row | His bar is a dotted placeholder, the other is solid; his chip in region E is « – » (`-41`, `-72`). |
| Difference below 3 points on a row | Both bars solid (`-40`). |
| Source without attack zone data | « Zones non disponibles avec la source de données actuelle » (`-59`). |
| Source without reception linkage | « Qualité de réception non disponible avec la source de données actuelle » (`-63`). |
| Block opportunities unavailable | Fallback to blocks per set and the note « Opportunités indisponibles — points et touches uniquement » (`-77`). |
| Fewer than 15 eligible actions | Trend « – » / « Insuffisant », grey, no coloured line (`-48`, `-50`). |
| Zone with fewer than 3 attempts | Minimum intensity, dotted outline, « Échantillon faible » on tap (`-57`). |
| Equal efficiency chips | Both chips filled (`-72`). |
| Segment below 5 % of the bar | Label hidden, shown on tap (`-69`). |
| Event correction that flips a hatch state or a trend arrow | Recomputed at once (`-95`). |
| Capture v1 document | Phase, rotation and line-up are reconstructed (UI-COACH-08): the values that rest on them are not presented as measured. |
| Test fixture | « DONNÉES DE DÉMONSTRATION » (`-20`). |

### 5.1 Known defects of the reference mockups (do not reproduce)

The validated image-generator mockups contain rendering defects that the implementation must not copy. Where a mockup
and this spec disagree on geometry, this spec wins; the arrangement of the regions always follows the validated
reference.

1. Asymmetric staff guides: in the mockups the left « REPÈRE STAFF » guide sits closer to the gutter than the right
   one. The implementation follows `UI-COACH-DUEL-38` (exact mirror, 60 % of `L` from each gutter edge), otherwise
   the cyan bars are misread against the reference.
2. A stray dash before « Plus efficace » in the court legend: the text is exactly « Plus efficace » (`-54`).
3. Trend text beside the butterfly bars, which reappeared in some mockup iterations: it is removed (`-39`).
4. Perspective-distorted courts: the courts are flat top-view (`-53`).
5. Over-wide gutter chips touching the lavender bars: moot, the chips are removed (`-39`).

### 5.2 Implementation sequence

1. Build the page shell (regions A–F), tokens, slot colours and hero cards.
2. Implement the four indicator calculators, confidence states and reference resolution (DOM-STATS / DOM-THRESHOLDS
   additions listed in section 2.2).
3. Implement the butterfly renderer: geometry (`L`, mirrored guides), normalised bar lengths, solid / hatched logic
   with hysteresis, low-sample treatment.
4. Implement the rolling-window series, the trend classification and the eight sparklines with ownership markers.
5. Implement the zone model, the shared intensity scale and the dominant-direction arrow (after the capture records
   zones, section 2.2).
6. Implement the reception-quality linkage, the outcome percentages (largest remainder), the three-tone stacked bars
   and the efficiency chips.
7. Add the detail panel, the metric sheet, the expanded trend overlay and the popovers.
8. Add live updates, correction handling and the stale-feed indicator.
9. Add accessibility labels and the responsive layouts.
10. Validate against the fixtures of section 9.2, then against real match-event data before live use.
11. Extend to the other positions through configuration (section 7.5), validating each visually with the staff.

### 5.3 Open points

Decisions to validate with the staff. The baseline is what the requirements above state.

| # | Topic | Current baseline | Question |
|---|---|---|---|
| O1 | Coach configuration (REQ1, REQ2) | The Duel is a fixed page reached from « Joueurs »; only the players and the period are chosen; thresholds are developer configuration (`coach-live-config.js`). REQ2 removed the former « Analyse » page and its position compare. | Confirm that a fixed comparison page, reached from « Joueurs » and not user-composable, is compatible with REQ1 and REQ2, and that no staff-editable thresholds or targets (`-62`, `-83`, `-89`) are expected. |
| O2 | Period selector location | The validated image has no selector; the period buttons of the Coach View (`-21`) are used. | Add a compact selector (for example in the hero banner) or reuse the shared one? |
| O3 | Hatch when the « better » player has a low sample (retired in 1.1) | The hatch follows the value only (reference: #14 service, low sample, solid; #9 hatched). | Suppress the hatch on a normal-sample player when the leader is `LOW_SAMPLE`? |
| O4 | Hatch semantics (retired in 1.1) | Hatch = « lower level » in region C, « fault or block » in region E. | Add a discreet caption in region C (« Hachuré : niveau inférieur ») or rely on context? |
| O5 | Region-E and zone sample limits | `LOW_SAMPLE` 3–7 attacks (region E), 3 attempts (zones), differing from DOM-THRESHOLDS-10 (5–9) because the split divides the sample. | Confirm the values with real match volumes. |
| O6 | Hysteresis band (retired in 1.1) | 3 normalised points. | Tune after live testing to avoid flicker versus lag. |
| O7 | Reception mapping | ✓ (grade 3) = good, O (grades 1–2) = difficult. | Should poor receptions followed by an attack follow another rule? |
| O8 | Entry point | Button in « Joueurs » only (`-01`); no home card, so that the home grid keeps its 8 cards visible without scroll (`UI-COACH-HOME-04`). | Add a card to the home screen (needs UI-COACH-HOME-03 and a snapshot per theme)? |
| O9 | Two trends (retired in 1.1) | The Duel trend is the rolling-10 series, ±5 normalised points over 5 actions (`-50`); PLAYER FOCUS uses the last 5 actions against the 5 before, ±10 points (DOM-STATS-13, `UI-COACH-LIVE-14`); stable is blue here and neutral in PLAYER FOCUS. | Reuse DOM-STATS-13 so that the same player never shows two different arrows? |
| O10 | Normalisation and DOM-THRESHOLDS | The reference (60) is the « green from » limit; floor and ceiling come from UI-COACH-COMPARE and have no counterpart in DOM-THRESHOLDS (which has green / orange limits only). | Derive the floor from the « orange from » limit and fix a ceiling in DOM-THRESHOLDS? |
| O11 | Efficiency format | Signed whole percent (« +57 % »), as in the Coach View; the reference image shows « +.57 ». | Keep the image format or the Coach View format? |
| O12 | Two attack efficiencies | The butterfly uses DOM-THRESHOLDS-01 (✓ − ✕); region E and the zones subtract the blocked attacks too (UI-COACH-OPP). | Use one formula for the whole screen? |
| O13 | Reference sources | Only « Défaut compétition » exists; individual and team targets of the draft (« Individuel », « Équipe », then « Défaut système ») need a configuration screen. | Keep them out (REQ1) or add a later request? |
| O14 | Colours in other themes (retired in 1.1) | The cyan / lavender palette is defined for Nuit only. | Validate the derived values for Carbone, Clair and Intense (`-27`, `-28`). |
| O15 | Colours across views (retired in 1.1) | Colours by duel slot (left cyan, right lavender). | Inherit the colours of the position comparison view (UI-COACH-COMPARE) when available? |
| O16 | Header | The coach shell header replaces the wordmark « VolleyLive \| COACH VIEW » of the image. | Keep the image wordmark? |
| O17 | Position label | « Pointu » in the image (`lineup.roleOpposite`) against « Pointue » in `coach.roleOpp`. | Which label for the chip? |
| O18 | Data capture | Attack origin / target zones and reception grades are not recorded today. | Plan a capture change (UI-CAPTURE, SYS-DATA) or leave regions D and E in their « not available » state? |
| O19 | Chevron limits | 1 chevron below 5 normalised points, 2 from 5 to 10, 3 from 10; equality below 2 (`-116`). | Validate the limits on real pairs of players. |
| O20 | Regions D and E without slot colours | Slot colours are retired (`-14`); the mock-up covers K1 / K2 / K3 only. | Colour the courts and stacked bars with one neutral tone scale and tell the players apart by their letter and position (proposal), then validate with a mock-up. |
| O21 | Chevrons and workload | `WORKLOAD` indicators show the gap as a number without chevron (`-118`). | Confirm with the staff. |
| O22 | Regions D and E in a first version | The capture records neither the attack zone nor the reception grade (O18), and the sheet (`UI-PLAYER-CARD` 4.16, D11, O12) shows the same two panels in their « non disponible » state. | Decide with the product owner whether the capture change comes first (the panels carry the value of the Duel and of the tab « Attaque ») or the screens ship without it. |

## 6. Data

The Duel reads the Coach View data (UI-COACH-05) and the events and rally model of the source; it writes nothing and
creates no storage key (`UI-COACH-DUEL-02`). The model is computed in memory and returned as the structure below
(proposed `VolleyDuel.build({ rallies, players, position, period })`). Formats of events and rallies: SYS-DATA 6.3,
SYS-JSON-10, -11.

Fields needed from the events: `player`, `action`, `result` (SYS-DATA 6.3), the reception grade where present
(DOM-THRESHOLDS-03), and, not recorded today (section 2.2), the attack origin zone, the attack target zone or
direction, and the block opportunities.

```json
{
  "matchId": "match-123",
  "position": "OPP",
  "period": "CURRENT_SET",
  "setNumber": 3,
  "generatedAt": "2026-12-02T20:15:00Z",
  "fixture": true,
  "players": [
    {
      "playerId": "p9", "jerseyNumber": 9, "displayName": "MOREAU",
      "status": "ON_COURT", "slot": "LEFT", "color": "#21e4df",
      "butterfly": {
        "attackEfficiency": {
          "rawValue": 0.342, "normalizedValue": 88, "sampleSize": 29,
          "confidenceState": "NORMAL",
          "reference": { "target": 0.300, "source": "COMPETITION_DEFAULT" },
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

Required per metric: `rawValue`, `normalizedValue`, `sampleSize`, `confidenceState`, `reference {target, source}`,
`trend {state, delta, computable}`, `series[]`, `period`, `calculationVersion`, `lastUpdatedAt`.

Enumerations:

```text
position:         S | OH | MB | OPP | L
status:           ON_COURT | BENCH | UNAVAILABLE
confidenceState:  INSUFFICIENT | LOW_SAMPLE | NORMAL
trend.state:      RISING | STABLE | FALLING | NOT_COMPUTABLE
period:           MATCH | CURRENT_SET | LAST_10_RALLIES
slot:             LEFT | RIGHT
reference.source: COMPETITION_DEFAULT (active) | INDIVIDUAL | TEAM_POSITION | SYSTEM_DEFAULT (reserved, O13)
```

`fixture` replaces the `demo` flag of the draft: it is `dataQuality.fixture` of the match document (SYS-JSON-12).
Source independence is `UI-COACH-DUEL-09`: when a source lacks a field, the dependent element shows its
« not available » state and no value is estimated.

## 7. Interface

Version 1.1: sections 7.1 to 7.3 describe the arrangement of version 1.0 (butterfly, sparklines, slot colours). The layout of the K1 / K2 / K3 variant is in `UI-PLAYER-CARD` 4.15 and in the mock-up `docs/img/player-card/UI-PLAYER-CARD_mockup_duel_v2.png`; regions D and E and sections 7.4 to 7.6 are unchanged.

Reference image (validated visual): ![Duel de poste — validated visual reference](UI-COACH-DUEL.png)

### 7.1 Screen anatomy (frozen arrangement)

Reference canvas 1536 × 1024 px, landscape; pixel values scale proportionally.

```text
┌──────────────────────────────────────────────────────────────────────────────────┐
│ A  HEADER  VolleyLive | COACH VIEW     LYON 18 – 16 NANTES [SET 3]    DEMO LABEL  │
├──────────────────────────────────────────────────────────────────────────────────┤
│ B  HERO BANNER                                                                   │
│  [ghost 9] #9 MOREAU  Sur le terrain [Pointu]   DUEL DE POSTE (VS)   [ghost 14]  │
│                                                  #14 ROBERT  Sur le banc [Pointu]│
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
│   #14 [55% | 36% | 9%] [Eff.]  │      #14 [50% | 33% | 17%] [Eff.]               │
├──────────────────────────────────────────────────────────────────────────────────┤
│ F  FOOTER (italic)                                                               │
└──────────────────────────────────────────────────────────────────────────────────┘
```

Region A of the image shows the wordmark « VolleyLive | COACH VIEW »; in the app, the Coach View shell header and tab
bar play that role (`UI-COACH-DUEL-19`, open point O16).

| ID | Region | Approx. bounds (px) | Content |
|---|---|---|---|
| A | Header | y 0–40 | Score + set pill, source badge, demo label (wordmark of the image: O16) |
| B | Hero banner | y 55–205, full width | Two player hero cards, centre « DUEL DE POSTE » + « VS » emblem |
| C | Face à face | x 17–968, y 218–672 | Butterfly chart (4 rows) + 8 trend sparklines |
| D | Où ils marquent | x 982–1519, y 218–672 | Two top-view half-courts + legend |
| E | Attaque sous pression | y 683–965, full width | Two groups × two stacked bars + efficiency chips |
| F | Footer | y ≈ 985 | Descriptive-only statement |

Butterfly geometry (`UI-COACH-DUEL-36`, `-38`):

```text
|<----- L ----->|<-- gutter -->|<----- L ----->|
   cyan bars ◄──   ROW TITLES   ──► lavender bars
```

Identifiers (proposed): view `C.view = 'duel'` (state `C.duelPlayers`, `C.duelPeriod`); entry `[data-duel-open]` in
« Joueurs »; back `[data-duel-back]`; regions `[data-duel-region="header|hero|face|zones|pressure|footer"]`;
player slots `[data-duel-slot="left|right"]`; butterfly rows `[data-duel-row="attackEfficiency|…"]`; sparklines
`[data-duel-spark]`; zones `[data-duel-zone]`; region-E bars `[data-duel-bar]`; chips `[data-duel-chip]`; panels
`[data-duel-panel]`. Modules: `js/coach-duel-model.js` (`window.VolleyDuel.build`, formulas, series, treatment),
`js/coach-duel.js` (rendering, panels), `css/coach-duel.css`.

### 7.2 Design tokens (proposal, Nuit values)

| Token | Value |
|---|---|
| Background | `#0a1220` |
| Card | `#111f31` |
| Card border | `#2a3a52` |
| Primary text | `#ffffff` |
| Secondary text | `#9fb0c8` |
| Player slot 1 (left): cyan | `#21e4df` |
| Player slot 2 (right): lavender | `#b497f5` |
| Trend rising | `#3ddc84` |
| Trend stable | `#4aa3ff` |
| Trend falling | `#ff5c5c` |
| Text on bright player colour | `#0a1220` (bold) |
| Staff reference line | white, 85 % opacity, 2 px dashed (6 / 6) |
| Header wordmark (image only) | « Volley » white, « Live » cyan `#21e4df` |

Three-tone player scales (region E, `UI-COACH-DUEL-30`); for a new colour derive the tones with the rule, the listed
values are the validated design values.

| Tone | Role in region E | Rule | Cyan (slot 1) | Lavender (slot 2) | Text colour |
|---|---|---|---|---|---|
| Tone 1 | « Point » | base colour | `#21e4df` | `#b497f5` | `#0a1220` bold |
| Tone 2 | « Balle jouée » | about 62 % base + 38 % card | `#1a9ea0` | `#8b72c4` | `#ffffff` bold |
| Tone 3 | « Faute ou contre » | about 25 % base + 75 % card, hatched | dark teal (about `#15505d`) | dark purple (about `#3a2f63`) | `#ffffff` bold |

The hatch (`UI-COACH-DUEL-29`):

```text
Fill:        tone 3 of the player's colour (dark)
Stripes:     the player's base colour at ~55 % opacity
Angle:       45° (diagonal, bottom-left to top-right)
Stripe:      3 px stripe, 3 px gap (scale with canvas)
Outline:     1 px in the player's base colour
```

### 7.3 Detail panel of a butterfly bar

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
Niveau relatif        88 / 100
```

(The image format would read « .342 », « .300 » and « +.042 », open point O11.)

### 7.4 Position-specific detail fields (OPP)

| Metric | Additional fields |
|---|---|
| Attack | Kill %, failure %, front-row / back-row / transition split, by rotation and zone when available |
| Block | Points, controlled touches, errors, opportunities, opportunities per set |
| Defence | ✓ / O / ✕ distribution, number of actions, errors |
| Serve | Aces, errors, serves in, opponent reception impact when available |

### 7.5 Adaptation to other positions

| Position | Butterfly rows (4) | Region D (right panel) | Region E (bottom card) |
|---|---|---|---|
| OPP (validated) | Attaque · Bloc · Défense · Service | « Où ils marquent »: attack efficiency by zone | « Attaque sous pression » |
| OH | Attaque · Réception · Défense · Service | « Où ils marquent »: attack efficiency by zone | « Attaque sous pression » (same definition) |
| MB | Attaque · Implication (workload) · Bloc · Service | « Où ils marquent »: first-tempo / transition zones | « Attaque selon la qualité de passe »: attack outcomes by set quality |
| S | Passe · Attaque sur passes · Défense · Service | « Où ils distribuent »: neutral distribution by target role (descriptive, never evaluative) | « Passe sous pression »: ✓ / O / ✕ set quality after good vs difficult reception |
| L | Réception · Défense · Régularité · Sollicitation (workload) | « Où ils reçoivent »: reception outcome by serve zone | « Réception selon le service »: outcomes by serve type, when captured |

The metric definitions of these rows (Implication, Passe, Régularité, Sollicitation…) belong to UI-COACH-COMPARE and
must follow DOM-STATS and DOM-THRESHOLDS.

### 7.6 Interaction table

| Gesture | Result |
|---|---|
| Tap a hero card | Open the player picker for that slot |
| Tap a butterfly bar | Detail panel for that player and metric |
| Tap a row title | Metric comparison sheet (both players) |
| Tap a sparkline | Expanded overlay (both players superimposed) |
| Tap a court zone | Zone popover |
| Tap a stacked-bar segment | Popover with raw counts for that outcome |
| Tap an efficiency chip | Popover with the formula and counts |
| Tap « Échantillon faible » | Explanation of the sample rule and current `n` |

## 8. Accessibility and language

Accessibility rules are `UI-COACH-DUEL-103` to `-110`: colour never alone; contrast 4.5:1 (3:1 for large bold text);
44 × 44 px hit areas; screen-reader labels; deuteranopia / protanopia check of cyan and lavender; keyboard order and
reduced motion; responsive layouts down to 360 px without horizontal scroll.

French texts, exact; keys under `duel.*` (SYS-I18N), the English dictionary having the same keys (`UI-COACH-DUEL-111`).

| Key group | String |
|---|---|
| Entry and head | `Duel de poste ›`, `‹ Joueurs` |
| Header | `SET 3` (`SET n`), `DONNÉES DE DÉMONSTRATION`; source badges of UI-COACH-03; periods `SET n`, `MATCH`, `10 DERNIERS` |
| Hero | `DUEL DE POSTE`, `VS`, `Sur le terrain` (`coach.onCourt`), `Sur le banc` (`coach.onBench`), `Indisponible`, `Pointu` |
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
| Unavailable | `Zones non disponibles avec la source de données actuelle`, `Qualité de réception non disponible avec la source de données actuelle`, `Opportunités indisponibles — points et touches uniquement` |
| Workload tag | `VOLUME` |
| Reference sources | `Individuel`, `Équipe`, `Défaut compétition`, `Défaut système` |
| Detail panel | `Efficacité`, `Kills`, `Tentatives`, `Fautes`, `Attaques bloquées`, `Repère staff`, `Écart au repère`, `Échantillon`, `Tendance`, `Niveau relatif` |
| Footer | `Comparaison descriptive · Aucune recommandation automatique · Valeurs et volume d’actions au toucher` |
| Screen-reader labels | `Pointu, attaque, MOREAU #9, niveau supérieur à ROBERT #14, au-dessus du repère staff, échantillon normal`; `#9 : 64 % points, 29 % balle jouée, 7 % fautes ou contres, n = 14, après bonne réception` |
| Proposed caption (O4) | `Hachuré : niveau inférieur` |

The string « EN DIRECT » of the draft is not used (`UI-COACH-DUEL-19`). Product names and statistic codes stay in
English as in `SYS-I18N-08`; « DUEL DE POSTE » is a French product name whose English text is to decide.

## 9. Acceptance and traceability

Nothing is implemented: every test below is planned. Test modules follow the layout of `tests/coach/` (browser tests)
and `tests/unit/` (model tests). Version 1.1: the tests of the requirements marked « Retired in 1.1 » (`-14`, `-15`, `-17`,
`-27`, `-31`, `-34` to `-52` except the reworded ones, `-107`) are dropped; the reworded ones keep a test adapted to their
new text.

| Requirement | Verified by (planned) |
|---|---|
| `UI-COACH-DUEL-113` to `-125` | `tests/coach/test_duel.py::test_duel_uses_the_player_sheet_tiers`, `::test_difference_chevrons_same_size_number_colour_and_equality`, `::test_one_line_per_information_and_low_sample_flag`; `tests/unit/duel-model.test.js` « chevron count by gap, workload without chevron, missing data » (planned) |
| `UI-COACH-DUEL-01`, `-04`, `-102` | `tests/coach/test_duel.py::test_entry_from_players_and_single_player_position` |
| `UI-COACH-DUEL-02`, `-03`, `-112` | `tests/coach/test_duel.py::test_duel_is_read_only_and_fixed`; header comments: `tests/unit/spec-headers.test.js` |
| `UI-COACH-DUEL-05`, `-06` | `tests/coach/test_duel.py::test_no_recommendation_wording` |
| `UI-COACH-DUEL-07`, `-09`, `-10` | `tests/unit/duel-model.test.js` « only the period of the open match is used », « one model, recomputed on each render » |
| `UI-COACH-DUEL-08`, `-59`, `-63` | `tests/coach/test_duel.py::test_unavailable_states_without_zones_or_reception_link`; `tests/unit/duel-model.test.js` « missing data is not zero » |
| `UI-COACH-DUEL-11` to `-13` | `tests/unit/duel-model.test.js` « default pair and DOM-SUBS availability »; `tests/coach/test_duel.py::test_player_picker_and_status_labels` |
| `UI-COACH-DUEL-14` to `-16` | `tests/coach/test_duel.py::test_slot_colours_are_stable_and_distinct_from_role_colours` |
| `UI-COACH-DUEL-17`, `-18`, `-33` | `tests/coach/test_duel.py::test_hero_cards_and_footer`; visual fidelity: manual (compare with `UI-COACH-DUEL.png` at 1536 × 1024) |
| `UI-COACH-DUEL-19`, `-20` | `tests/coach/test_duel.py::test_header_source_badge_and_fixture_label` |
| `UI-COACH-DUEL-21`, `-22`, `-23` | `tests/coach/test_duel.py::test_period_buttons_and_state_restore`; `tests/unit/duel-model.test.js` « periods: set, match, last 10 rallies » |
| `UI-COACH-DUEL-24`, `-25`, `-26` | `tests/coach/test_duel_layout.py::test_regions_proportions_and_no_reflow` |
| `UI-COACH-DUEL-27`, `-28`, `-30`, `-31`, `-32` | `tests/unit/themes.test.js` (Duel tokens in the four themes, AA / AAA pairs); `tests/coach/test_duel_layout.py::test_no_green_blue_red_outside_trend`; Intense rendering: manual on the iPad |
| `UI-COACH-DUEL-29` | `tests/coach/test_duel_layout.py::test_hatch_pattern_definition` |
| `UI-COACH-DUEL-34`, `-35`, `-85`, `-86` | `tests/unit/duel-model.test.js` « OPP rows and DOM-THRESHOLDS reference », « not applicable skills » |
| `UI-COACH-DUEL-36`, `-37`, `-38`, `-39` | `tests/coach/test_duel_layout.py::test_butterfly_geometry_mirrored_guides_and_no_extra_text` |
| `UI-COACH-DUEL-40`, `-41`, `-42`, `-43`, `-44` | `tests/unit/duel-model.test.js` « row treatment: solid, hatched, tie, placeholders, workload »; `tests/coach/test_duel.py::test_butterfly_treatment_with_the_reference_fixture` |
| `UI-COACH-DUEL-45`, `-87`, `-88`, `-89`, `-90`, `-91`, `-92` | `tests/coach/test_duel.py::test_taps_open_detail_panels_and_restore_state` |
| `UI-COACH-DUEL-46`, `-47`, `-48`, `-51`, `-52` | `tests/coach/test_duel.py::test_eight_sparklines_with_trend_arrow_word_and_colour` |
| `UI-COACH-DUEL-49`, `-50` | `tests/unit/duel-model.test.js` « rolling series: window 10, 30 points, dashed early segment », « trend: ±5 over 5 actions, 15 actions minimum » |
| `UI-COACH-DUEL-53`, `-54`, `-55`, `-56`, `-57`, `-58`, `-60` | `tests/unit/duel-model.test.js` « zone efficiency, shared scale, minimum intensity, dominant direction »; `tests/coach/test_duel.py::test_court_panel_zones_legend_and_popover` |
| `UI-COACH-DUEL-61`, `-62`, `-64`, `-70` | `tests/unit/duel-model.test.js` « side-out attacks after good / difficult reception, outcome categories, efficiency » |
| `UI-COACH-DUEL-65`, `-66`, `-67`, `-68`, `-73`, `-74`, `-75` | `tests/coach/test_duel.py::test_pressure_card_bars_legend_and_popovers` |
| `UI-COACH-DUEL-69` | `tests/unit/duel-model.test.js` « largest remainder: each bar sums to 100 % » |
| `UI-COACH-DUEL-71`, `-72` | `tests/unit/duel-model.test.js` « efficiency chip format and better chip (tie, insufficient, low sample) » |
| `UI-COACH-DUEL-76` to `-80` | `tests/unit/duel-model.test.js` « metric formulas follow DOM-STATS and DOM-THRESHOLDS » |
| `UI-COACH-DUEL-81`, `-82`, `-83`, `-84` | `tests/unit/duel-model.test.js` « confidence states by metric and context »; `tests/coach/test_duel.py::test_confidence_visuals` |
| `UI-COACH-DUEL-93`, `-94`, `-95`, `-96`, `-97` | `tests/coach/test_duel.py::test_live_update_correction_and_stale_feed`; transition timings: manual |
| `UI-COACH-DUEL-98` to `-101` | `tests/unit/duel-model.test.js` « rows by position »; visual validation of OH / MB / S / L: manual with the staff |
| `UI-COACH-DUEL-103`, `-106`, `-108` | `tests/coach/test_duel_layout.py::test_accessibility_labels_and_keyboard_order` |
| `UI-COACH-DUEL-104`, `-107` | Manual: contrast check with the final tokens; deuteranopia and protanopia simulation |
| `UI-COACH-DUEL-105`, `-109`, `-110` | `tests/coach/test_duel_layout.py::test_touch_targets_and_responsive_layouts_without_horizontal_scroll` (iPad landscape and portrait, 390 px, 360 px) |
| `UI-COACH-DUEL-111` | `tests/unit/i18n.test.js` « both dictionaries have the same keys », « every key used in the code exists »; French strings: `tests/coach/test_duel.py::test_french_strings` |

### 9.1 Usability target (manual)

During a timeout, the coach identifies in about 2–3 seconds who leads each dimension, who is above or below the staff
reference, who is rising or declining, where each scores and how each attacks under pressure, with the raw numbers
one tap away. Procedure: timed trial with the staff on the iPad using the reference fixture.

### 9.2 Fixtures (minimum)

1. Validated demo pair: butterfly normalised values `Attaque 88/62`, `Bloc 60/90`, `Défense 55/40`, `Service 58/82`
   (left / right); samples `[29,24]`, `[18,15]`, `[21,14]`, `[16,5]`; trends #9 « En hausse / Stable / En baisse /
   Stable », #14 « Stable / En hausse / Stable / Stable »; region E `64/29/7`, `55/36/9`, `22/45/33`, `50/33/17` with
   `n = 14, 11, 9, 6`; expected treatment: Attaque → #9 solid, #14 hatched; Bloc → #14 solid, #9 hatched; Défense →
   #9 solid, #14 hatched; Service → #14 solid (dashed, low sample), #9 hatched; chips « +57 % », « +46 % », « −11 % »,
   « +33 % »; better chips #9 (good), #14 (difficult).
2. Tie within 3 points on one row (both solid).
3. One player with zero actions on a row (dotted placeholder, chip « – »).
4. Both players `INSUFFICIENT` on a row.
5. Source without attack zone data; source without reception linkage.
6. Block opportunities unavailable (fallback mode).
7. Event correction that flips a hatch state and a trend arrow.
8. Equal efficiency chips (both filled).
9. A test fixture (« DONNÉES DE DÉMONSTRATION ») and a real match (no label).

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-04 | First version on the spec template, from `VolleyLive_Duel_poste_spec.md` (v1.0 of the draft: « Duel de poste » detailed specification, validated visual reference renamed `UI-COACH-DUEL.png`); aligned with the official specs: periods « SET n » / « MATCH » / « 10 DERNIERS », statuses « Sur le terrain » / « Sur le banc », DOM-THRESHOLDS formulas and sample rules, Coach View efficiency format, REQ1 / REQ2 flagged. |
| 1.1 | 2026-12-04 | Aligned on the player sheet (`UI-PLAYER-CARD` 0.3): the « Face à face » butterfly, the eight sparklines and the slot colours are replaced by the K1 / K2 / K3 tiers, the difference chevrons, the superimposed curves and the red « ! » for a low sample (`-113` to `-123`); trend rule of the Duel removed (DOM-STATS-13 applies); `-05`, `-06` reworded; open points O19 to O21; retired rows marked in sections 4.2 to 4.6. |
| 1.2 | 2026-12-04 | Regions D and E are the components of the tab « Attaque » of the sheet (`UI-PLAYER-CARD` 0.5, 4.16): `-122` reworded (no tab « Impact » in the Duel), `-124`, `-125` added, `-57` and `-73` reworded (red « ! » instead of text); open point O22. |
