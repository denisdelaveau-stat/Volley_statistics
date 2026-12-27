# DOM-ROTATION — Rotation and service

| Field | Value |
|---|---|
| Spec ID | `DOM-ROTATION` |
| Status | Current |
| Version | 1.3 |
| Applies to | Volley Horizon v1.30.0 |
| Last review | 2026-12-27 |
| Source of truth | `js/index-rotation.js` (`window.VolleyRotation`), `js/shared-domain.js` (`court`), `statistics/adapter.js` (Spectator matrix), `js/entry-mode.js` (`firstServer`, `focusZone`) |
| Related specs | DOM-LINEUP (start of each set), DOM-LIBERO (libero on court), DOM-SUBS (substitutions), DOM-MATCH (first serve), UI-CAPTURE (set start sheet, `UI-CAPTURE-28`), UI-WIZARD (entry modes) |

## 1. Purpose

Defines where each of our players stands, rally after rally, and which team serves. The capture court, the Coach View
(rotations, LIVE COURT) and the Spectator matrix all use this single replay.

## 2. Scope

- In scope: rotation order, when the team rotates, serving team, replay of a set, the displayed court.
- Out of scope: who replaces whom (DOM-LIBERO, DOM-SUBS); the opponent's rotation (not recorded).

## 3. Definitions

- Rotation (clockwise): the player in P2 moves to P1, P1 to P6, P6 to P5, P5 to P4, P4 to P3, P3 to P2.
- Replay (`trace`): the state of the set before each event, rebuilt from the set line-up and the events.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `DOM-ROTATION-01` | Our team rotates one position clockwise only when it wins a rally served by the opponent (side-out). | FIVB 7.6.2 |
| `DOM-ROTATION-02` | After a rally, the team that won it serves the next rally. | FIVB 12.1 |
| `DOM-ROTATION-03` | Each set is replayed from its own starting line-up (DOM-LINEUP) and its first serving team (DOM-MATCH-11, -12). | FIVB 7.3.2 |
| `DOM-ROTATION-04` | The replay applies the substitutions and libero changes of the set at their recorded position (`at` = number of events of the set before them), before the next event. | DOM-SUBS, DOM-LIBERO |
| `DOM-ROTATION-05` | The replay gives, for every event, the rotation, the serving team, the acting libero and the player the libero replaces, as they were when the event was recorded. | Single source of truth |
| `DOM-ROTATION-06` | The displayed court is the rotation with the libero in place of the player it replaces (DOM-LIBERO); without rally history (a theoretical rotation), the libero takes the first middle blocker in an allowed zone. | Product rule |
| `DOM-ROTATION-07` | Player numbers stored as text (imported files) and as numbers are the same player. | Robustness |
| `DOM-ROTATION-08` | The capture/Coach engine and the Spectator matrix give the same players on court at every event of a match, for every starting rotation, per-set line-up and libero change. | Consistency |
| `DOM-ROTATION-09` | **Set start in SCORE and JOUEUR.** A set started with an explicit choice (`match.setStarts[n].first`, « service » or « reception », UI-CAPTURE-28) is served first as chosen; any other set alternates from the closest earlier set whose start is known; set 1 without a choice follows `match.firstRally` (« service » unless « reception »). The capture, the Coach View and the reports read it through `VolleyEntryMode.firstServer`; `statistics/adapter.js` (Spectator View) keeps its own copy of the rule (SYS-ARCH-10). | FIVB 7.1, DOM-MATCH-12 |
| `DOM-ROTATION-10` | **Followed player in JOUEUR.** Without a full line-up, only the zone of the followed player is replayed: from the zone given at the set start (`match.setLineups[n]`), it moves one zone at each side-out of our team; without a starting zone it stays unknown. | DOM-ROTATION-01 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| No event in the set | The court is the set line-up; the serving team is the first serving team of the set. |
| Neutral action | No rotation, no change of service (the rally goes on). |
| Substitution of a player not on court | Ignored by the replay (the substitution rules refuse it, DOM-SUBS). |

## 6. Data

Reads the set line-up (DOM-LINEUP), `match.subs`, `match.firstRally`, `match.setStarts` and the events of the set (`winningTeam`).
Nothing is stored: the court is always recomputed from the events.

## 7. Interface

`window.VolleyRotation`:

| Function | Returns |
|---|---|
| `trace(match, setEvents, set)` | `{steps: [{rot, serving, lib, liberoFor}], rot, serving, rotations, mbs, lib, liberoFor, subs}` (state before each event, and after the last one) |
| `replay(match, setEvents)` | State after the events of `match.currentSet` |
| `onCourt(match, rot, state)` | Player number by zone, libero included |
| `court(match, rot, state)` | Same, with `{num, libero, forNum}` per zone and the bench player |
| `initialServing(match, set)` | `'A'` (our team) or `'B'` |
| `middleBlockers(match, set)` | Middle blockers followed by the libero (DOM-LIBERO-03) |
| `liberoZones(serving)` | Zones where the libero may replace a player (DOM-LIBERO-04) |

`window.VolleyDomain.court`: `POS`, `NEXT`, `LIBERO_ZONES`, `rotate(rotation)`, `zoneOf(rotation, player)`.

## 8. Accessibility and language

Not applicable (rules only).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `DOM-ROTATION-01` | `tests/unit/rotation.test.js` « rotate moves every player one zone clockwise… », « the team rotates only on a side-out »; `tests/capture/test_history_delete.py::test_delete_rolls_back_sideout_rotation` |
| `DOM-ROTATION-02`, `-03` | `tests/unit/rotation.test.js` « the first serve alternates from set to set »; `tests/unit/set-lineup.test.js` « the engine replays each set from its own line-up… » |
| `DOM-ROTATION-04`, `-05` | `tests/unit/rotation.test.js` « trace gives the state before each event, after the substitutions made before it » |
| `DOM-ROTATION-06` | `tests/unit/rotation.test.js` « onCourt returns the displayed line-up by zone » |
| `DOM-ROTATION-07` | `tests/unit/rotation.test.js` « substitutions match player numbers stored as text… » |
| `DOM-ROTATION-08` | `tests/unit/court-consistency.test.js` (all five tests) |
| `DOM-ROTATION-09` | `tests/unit/entry-mode.test.js` « the first serve alternates unless a set was started with an explicit choice », « the rotation replay serves first as the set start says »; `tests/unit/court-consistency.test.js` « the adapter serves first in each set as the entry mode rule says, set starts and missing first rally included »; `tests/setup/test_entry_modes.py::test_a_new_set_asks_serve_or_reception_with_the_alternation_and_the_zone` |
| `DOM-ROTATION-10` | `tests/unit/entry-mode.test.js` « the followed player moves one zone at each side-out; without a starting zone it stays unknown » |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-27 | First version; replaces the rotation part of "Rotation and libero rules" in `docs/ARCHITECTURE.md`. |
| 1.1 | 2026-12-21 | Audit lot D: `-09` set start chosen in SCORE and JOUEUR (`match.setStarts`), `-10` zone of the followed player in JOUEUR; the adapter gap noted in §5. |
| 1.2 | 2026-12-21 | Audit lot F: `statistics/adapter.js` follows `-09` (set start in SCORE and JOUEUR, service when the first rally is unknown); the known gap of §5 is closed. |
| 1.3 | 2026-12-27 | Lot C review (audit 2026-12-27): the only change since the last review is storage keys in shared-domain.js (SYS-DATA). No requirement changes. |
