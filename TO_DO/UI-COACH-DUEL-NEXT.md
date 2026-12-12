# UI-COACH-DUEL-NEXT — Coach View: « Duel de poste » and indicators, what is not built yet

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-DUEL` (the built part is in [`docs/specs/UI-COACH-DUEL.md`](../docs/specs/UI-COACH-DUEL.md)) |
| Status | Draft |
| Version | 2.2 (the requirements below keep their numbers; they move to the spec when built) |
| Applies to | Target, after Volley Foresight v1.28.0 |
| Last review | 2026-12-08 |
| Related specs | [UI-COACH-DUEL](../docs/specs/UI-COACH-DUEL.md), [UI-PLAYER-CARD](../docs/specs/UI-PLAYER-CARD.md), [UI-COACH-ROSTER](../docs/specs/UI-COACH-ROSTER.md), UI-COACH-COMPARE (abandoned, archived), [DOM-SUBS](../docs/specs/DOM-SUBS.md) |

The entry, the pair, the picker of B, the launch payload and the detail panel are built and specified in
`docs/specs/UI-COACH-DUEL.md` (2026-12-08, builds 294 to 312). This file keeps what is not built.

## 1. Requirements not built

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-90` | Remaining of the position fields of the detail panel: the attack split by rotation and by zone, and the block, defence and serve fields (points, controlled touches, errors, opportunities per set; ✓ / O / ✕ distribution; aces, errors, serves in) that the raw-figures row does not already give. The attack split after reception / transition is built (UI-COACH-DUEL-90b). | PD |
| `UI-COACH-DUEL-94` | Bar lengths change with a transition of at most 250 ms, solid / hatched changes cross-fade in at most 150 ms, no full-screen animation; with reduced motion there is no transition. | SYS-DESIGN-06 |
| `UI-COACH-DUEL-97` | When the source is a live feed that is stale, a non-blocking indicator in the header gives the time of the last update. | SYS-SHARE / SYS-SYNC feeds |
| `UI-COACH-DUEL-160` | The reception and attack variants proposed in version 1.x for the middle blockers and the libero (« Attaque selon la qualité de passe », « Où ils reçoivent », « Réception selon le service ») are not required; they stay open points (O3). | Product decision of 2026-12-07 |
| `UI-COACH-DUEL-161` | During a timeout, the coach identifies in about 2–3 seconds who leads each dimension, who is above or below the staff reference, who is rising or declining, where each scores and how each attacks under pressure, with the raw numbers one tap away. Manual timed trial with the staff on the iPad, with the reference match. | PD |

## 1b. Indicators and rules kept from the abandoned page « Comparaison de poste »

The page « Comparaison de poste » (UI-COACH-COMPARE (archived)) is not built and will not be: the Duel and the Analysis cover its use
(`docs/archive/superseded-specs/UI-COACH-COMPARE.md`). Three ideas are kept here, with their original numbers, to be
built in the Duel, the sheet and the player model.

### Setter distribution (with `-100`)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-26` | `setDistribution` is the share of the player's eligible setting actions by target (role of the hitter who attacks next in the rally, and the player), with the sample of each segment. | Product decision |
| `UI-COACH-COMPARE-41` | The strip is below the main card, one row per setter aligned with the player chips; each row starts with the setter's identity colour accent and jersey badge; the segments are neutral slate tones, not player colours (colour identifies the setter, segments identify targets). No « MEILLEUR », no performance reference, no trend arrow. The distribution is descriptive, never evaluative: a balanced distribution is not drawn as better, feeding the strongest hitter can be the right decision. | Product decision; SYS-DESIGN-08 |
| `UI-COACH-COMPARE-42` | Segments are labelled by role (`OH1`, `OH2`, `MB`, `OPP`, `ARR.` for back-row options) and, on tap, by player; OH1 and OH2 are the two outside hitters in ascending jersey number. Each segment shows its share in percent. | Product decision; open point 8 |
| `UI-COACH-COMPARE-43` | The strip is drawn at full opacity from 20 eligible sets; from 10 to 19 sets it is drawn at reduced opacity with « Échantillon faible »; below 10 sets it is a placeholder. | Product decision |
| `UI-COACH-COMPARE-44` | The detail panel of the strip offers the context toggles by rotation, by reception quality (✓ / O / ✕) and by set number. | Product decision |

### Libero stability (a new indicator of the player model, K2 of the libero)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-23` | `receptionStability` = 1 − SD / SDmax, where SD is the standard deviation of the reception grades of the window (grades of DOM-THRESHOLDS-03, 0–3) and SDmax = 1.5, the largest deviation on that scale; the earlier draft scale ✓ = 2, O = 1, ✕ = 0 with SDmax = 1.0 gives the same value. | DOM-THRESHOLDS-03; product decision |
| `UI-COACH-COMPARE-46` | Stability alone can mislead (a libero consistently poor looks stable): when the `receptionQuality` of the same window is `BELOW` the reference, the `RÉGULARITÉ` bar is drawn at reduced opacity and the detail panel states « Régulier mais sous le repère ». | Product decision |
| `UI-COACH-COMPARE-47` | `RÉGULARITÉ` uses a window of 10 receptions and its sample states are those of reception (`-54`); the detail panel shows the window distribution (✓ / O / ✕), the mean, the SD, the longest streak of ✕ and the error count. | Product decision; DOM-THRESHOLDS-10 |
| `UI-COACH-COMPARE-49` | Targeting bias: the detail panel always shows the receptions taken next to the quality, so a low-volume value is not read as equal to a high-volume one. | Product decision |

### Volume guard for the middle blockers (in the Analysis « Lecture rapide » and the sheet)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-COMPARE-50` | A middle with a very high efficiency on very few attempts must not look better than one with a lower efficiency on many: the `ATTAQUE` bar inherits the confidence of its attempts (`-54`) and only `NORMAL` bars can carry « MEILLEUR » (`-12`). | Product decision; fixture 3 |
| `UI-COACH-COMPARE-51` | When `attackInvolvement` is `moins sollicité que prévu` and `attackEfficiency` is `ABOVE`, « Lecture rapide » emits the combined predicate `attaque au-dessus du repère, peu sollicité`; when both are above (`ABOVE` and `plus sollicité`) no combined predicate is emitted and the two statements stay independent. | Product decision |
| `UI-COACH-COMPARE-52` | The `BLOC` detail panel shows the sets played and the blocks per set to normalise exposure (a middle in the front row for fewer rotations has fewer chances). | DOM-THRESHOLDS-02 |

Setter distribution `Où ils distribuent` (`-100`): one stacked bar per player, segments by target role (Pa / R4 / C /
Po in the vocabulary of UI-PLAYER-CARD), the share and the count written in each segment, no status colour; the model
gets a member `distribution: { total, byTarget: [{ role, playerId, n, share }] }`.

## 2. Impact on official specs when built

| Spec | Change |
|---|---|
| UI-PLAYER-CARD | The setter tab (`-100`) in its Duel variant. |
| UI-COACH-DUEL | Move each requirement above when it is built, with its test. |
| DOM-STATS | New requirement for the setter distribution (`-100`, from UI-COACH-COMPARE-26). |

## 3. Open points

| # | Topic | Baseline | Decision needed |
|---|---|---|---|
| O1 | Detail panel on a phone | Bottom sheet on iPad | Confirm the shape at narrow widths (the Coach View is iPad only). |
| O2 | Reference source | Only « Défaut compétition » occurs | When « Individuel » or « Équipe » references exist. |
| O3 | Other positions | Variants of version 1.x not required | Whether the middle blockers and the libero need their own region (`-160`). |

## 4. Implementation sequence

1. The position fields of the detail panel (`-90`).
2. Live recomputation rules and the reduced-motion behaviour (`-94`, `-97`; `-93` as built renders the whole page again).
3. The timed trial with the staff.

## 5. History of the drafts

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-04 | First version on the spec template, from `VolleyLive_Duel_poste_spec.md` (v1.0 of the draft: « Duel de poste » detailed specification, validated visual reference renamed `UI-COACH-DUEL.png`); aligned with the official specs: periods « SET n » / « MATCH » / « 10 DERNIERS », statuses « Sur le terrain » / « Sur le banc », DOM-THRESHOLDS formulas and sample rules, Coach View efficiency format, REQ1 / REQ2 flagged. |
| 1.1 | 2026-12-04 | Aligned on the player sheet (`UI-PLAYER-CARD` 0.3): the « Face à face » butterfly, the eight sparklines and the slot colours are replaced by the K1 / K2 / K3 tiers, the difference chevrons, the superimposed curves and the red « ! » for a low sample (`-113` to `-123`); trend rule of the Duel removed (DOM-STATS-13 applies); `-05`, `-06` reworded; open points O19 to O21; retired rows marked in sections 4.2 to 4.6. |
| 1.2 | 2026-12-04 | Regions D and E are the components of the tab « Attaque » of the sheet (`UI-PLAYER-CARD` 0.5, 4.16): `-122` reworded (no tab « Impact » in the Duel), `-124`, `-125` added, `-57` and `-73` reworded (red « ! » instead of text); open point O22. |
| 2.0 | 2026-12-07 | Reworked with the product owner: the Duel is the player sheet in two columns (UI-PLAYER-CARD 4.15). Regions A to E, their layout, charts, windows and tokens retired (`-06`, `-09`, `-14` to `-86`); kept: entry, pair and picker (`-01` to `-13`), detail panel (`-87` to `-92`), live behaviour (`-94`, `-97`; `-93` as built renders the whole page again), setter distribution (`-100`); new `-159` (payload), `-160`, `-161` (usability target). |
| 2.1 | 2026-12-08 | Detail panel built as a sheet from the bottom (`-87b`, build 311); the position fields of `-90` stay open. |
| 3.0 | 2026-12-08 | The built part is promoted to `docs/specs/UI-COACH-DUEL.md`; this file keeps the requirements not built (`-11`, `-13`, `-90`, `-93` to `-97`, `-100`, `-160`, `-161`). |
