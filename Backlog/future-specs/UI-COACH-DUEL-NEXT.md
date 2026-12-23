# UI-COACH-DUEL-NEXT — Coach View: « Duel de poste » and indicators, what is not built yet

| Field | Value |
|---|---|
| Spec ID | `UI-COACH-DUEL` (the built part is in [`docs/specs/UI-COACH-DUEL.md`](../../docs/specs/UI-COACH-DUEL.md)) |
| Status | Draft |
| Version | 2.2 (the requirements below keep their numbers; they move to the spec when built) |
| Applies to | Target, after Volley Horizon v1.28.0 |
| Last review | 2026-12-08 |
| Related specs | [UI-COACH-DUEL](../../docs/specs/UI-COACH-DUEL.md), [UI-PLAYER-CARD](../../docs/specs/UI-PLAYER-CARD.md), [UI-COACH-ROSTER](../../docs/specs/UI-COACH-ROSTER.md), UI-COACH-COMPARE (abandoned, archived), [DOM-SUBS](../../docs/specs/DOM-SUBS.md) |

The entry, the pair, the picker of B, the launch payload and the detail panel are built and specified in
`docs/specs/UI-COACH-DUEL.md` (2026-12-08, builds 294 to 312). This file keeps what is not built.

## 1. Requirements not built

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-COACH-DUEL-90` | Remaining of the position fields of the detail panel: the attack split by rotation and by zone, and the block, defence and serve fields (points, controlled touches, errors, opportunities per set; ✓ / O / ✕ distribution; aces, errors, serves in) that the raw-figures row does not already give. The attack split after reception / transition is built (UI-COACH-DUEL-90b). | PD |
| `UI-COACH-DUEL-160` | The reception and attack variants proposed in version 1.x for the middle blockers and the libero (« Attaque selon la qualité de passe », « Où ils reçoivent », « Réception selon le service ») are not required; they stay open points (O3). | Product decision of 2026-12-07 |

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
| O2 | Reference source | Only « Défaut compétition » occurs | When « Individuel » or « Équipe » references exist. |
| O3 | Other positions | Variants of version 1.x not required | Whether the middle blockers and the libero need their own region (`-160`). |

## 4. Implementation sequence

1. The position fields of the detail panel (`-90`).
2. The setter distribution (`-100`), then the indicators of section 1b.

## 5. History

| Version | Date | Change |
|---|---|---|
| 1.0 – 3.0 | 2026-12-04 – 08 | Drafts from `VolleyLive_Duel_poste_spec.md`; the built part promoted to `docs/specs/UI-COACH-DUEL.md` (full history in git). |
| 3.1 | 2026-12-20 | Kept only what adds analysis to the built Duel: transitions and reduced motion (`-94`), stale-feed indicator (`-97`) and the timed trial (`-161`) removed. |
