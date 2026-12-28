# UI-SPECTATOR-CELEBRATIONS — Spectator View: action and result overlays

| Field | Value |
|---|---|
| Spec ID | `UI-SPECTATOR-CELEBRATIONS` |
| Status | Current |
| Version | 1.5 |
| Applies to | Volley Horizon v1.30.0 and later (slices C1 and C2) |
| Last review | 2026-12-28 |
| Source of truth | `js/spectator-celebrations.js` (`show`, `cancel`, `badgeText`, the « Animations » check box), `css/spectator-celebrations.css`, `js/spectator-effects.js` (`qualify`, `resultOf`, `handleUpdate`, `playEffect`, the « Son » check box), `sounds/*.wav`, `tools/generate_effect_sounds.py`, `spectator.html` (`#soundCheck`, `#animCheck`), `js/spectator-core.js` (`player.firstName`) |
| Related specs | UI-SPECTATOR (shell, header), UI-SPECTATOR-TIMELINE (FAULT card cue, sounds, deduplication), UI-SPECTATOR-VIDEO (layout E), SYS-SHARE (first name and number only in public views), SYS-DATA (device keys), SYS-I18N, SYS-DESIGN |

## 1. Purpose

When our team wins a point with a recorded KILL, BLOCK or ACE, the Spectator View shows a large broadcast-style overlay
in the manner of a Japanese sports manga, so that a parent or a supporter following the match sees the action at a
glance. Aligned on 2026-12-21 from the external brief « Volley Horizon — Spectator Action Animations v1.1 »; the look is
an original manga panel (no copy of an existing series: no drawing, character or logo taken from one).

## 2. Scope

In: the overlay layer, the three action overlays (slice C1), the five result overlays SET POINT, SET GAGNÉ, SET PERDU,
VICTOIRE, MATCH PERDU and their sounds (slice C2), their arbitration, the « Son » and « Anim. » check boxes, reduced
motion and screen-reader messages. Out: illustrated assets, onomatopoeia, MATCH POINT, effects inside the Twitch picture,
the coach and capture screens.

## 3. Definitions

- **Action overlay**: the panel shown over the view for one live point of our team (KILL, BLOCK, ACE).
- **Result overlay**: the panel shown when a team enters set point, or when a set or the match ends.
- **Our team**: HOME, for every viewer (decision D4 of 2026-12-21).
- **Live event**: a terminal event of a rally first seen on an update of the view (UI-SPECTATOR-TIMELINE-17 rule).

Decisions of the product owner (2026-12-21): D1 built now (not after 1.0); D2 the overlay replaces the card animation for
KILL, BLOCK and ACE, FAULT keeps its card cue, the sounds stay; D3 every player of our team, never the opponent; D4 our
team is HOME; titles T3 (the actions stay in English: « KILL! », « BLOCK! », « ACE! »; the results of C2 will be in
French); look variant B « case de manga » without onomatopoeia; the « Animations » setting is a check box in the header,
checked by default. Decisions of 2026-12-22 (slice C2): look variant A for the results (the same band, a symbol, the
team in the caption); SET PERDU and the new MATCH PERDU on a red band, VICTOIRE on a green band (this replaces « never
red » and « no match lost » of the external brief); a short sound per result (S2); « Son » becomes a check box like
« Anim. », checked by default.

## 4. Requirements

| ID | Requirement | Source |
|---|---|---|
| `UI-SPECTATOR-CELEBRATIONS-01` | One overlay layer, fixed, starting under the score header while the header is on the screen (at the top of the screen otherwise), over the content (timeline, court, statistics or video), `pointer-events: none`, clipping its own effects, `aria-hidden="true"`. The score header stays visible and current; the Twitch player keeps playing and its controls stay usable. | External brief §3; decision D2 |
| `UI-SPECTATOR-CELEBRATIONS-02` | Look, variant B « case de manga »: a band of the action colour with a dot screen tone and black and white borders crosses the view at −9°, white speed streaks run along it, the title (Impact, white, black outline and offset shadow, slanted) slides across it, the player sits in a white caption box with a black border, and the band gives one short jolt (about 5 px, 260 ms, from 16 % of the duration). No onomatopoeia, no full-screen flash. The band is at most 46 % of the layer and 360 px high. | Mock-ups of 2026-12-21, variant B |
| `UI-SPECTATOR-CELEBRATIONS-03` | The title starts at `clamp(64px, 22vw, 150px)` and is reduced so that it takes at most 82 % of the layer width: no horizontal scroll at 320 px. Checked on iPhone 13, iPad portrait and landscape, computer. | External brief §8 |
| `UI-SPECTATOR-CELEBRATIONS-04` | At most one overlay at a time: a new one replaces the running one at once, unless the running one ranks higher (match end > set end > set point > action: the lower one is dropped, its sound still plays). Opening another archive or match, a reload and leaving the page cancel the overlay and its timer. | External brief §6 |
| `UI-SPECTATOR-CELEBRATIONS-10` | Eligible: a live event by HOME with a known player and the outcome point: ATTACK → KILL, SERVE → ACE, BLOCK → BLOCK, whatever the Activity Focus of the player (D3). The opponent, an unknown player and a team-only point never show an overlay. | Decision D3 |
| `UI-SPECTATOR-CELEBRATIONS-11` | Caption: « #12 SAM » (number and first name in capitals, SYS-SHARE-26); the number alone without a first name. Never a family name, never an invented identity. | SYS-SHARE-26 |
| `UI-SPECTATOR-CELEBRATIONS-12` | KILL: 1,500 ms, `#FF542D`, « KILL! ». BLOCK: 1,500 ms, `#00CFFF`, « BLOCK! ». ACE: 2,000 ms, `#FFE033`, « ACE! ». Every keyframe scales with the duration. | External brief §5; titles T3 |
| `UI-SPECTATOR-CELEBRATIONS-13` | The timeline card of a KILL, BLOCK or ACE no longer animates (D2); a FAULT of an Activity Focus player keeps its card cue (UI-SPECTATOR-TIMELINE-18). The sound of the action plays with the overlay, under its own switch. | Decision D2 |
| `UI-SPECTATOR-CELEBRATIONS-20` | SET POINT, 2,000 ms, gold `#F7CB52`, « SET POINT », caption: the team on set point (HOME or AWAY), no symbol: when a team **enters** set point, i.e. it leads and needs one more point under the match rules of the spectator model (`model.rules`: 25 points, the deciding set to 15, a 2-point lead, best of 3 or 5): 24–23, 25–24 after 24–24, 14–13 in the deciding set; never 24–24. Shown again only when the team on set point changes or set point comes back after a tie. | External brief §4; decisions of 2026-12-22 |
| `UI-SPECTATOR-CELEBRATIONS-21` | SET GAGNÉ ! (English « SET WON! »), 3,000 ms, light green `#35E5A2`, 🏆, caption HOME: HOME wins a set (a 2-point lead at the target or beyond), the match going on. | External brief §4 |
| `UI-SPECTATOR-CELEBRATIONS-22` | SET PERDU (« SET LOST »), 2,000 ms, red `#E5383B`, ◈, caption HOME: HOME loses a set, the match going on. | Decision of 2026-12-22 (red) |
| `UI-SPECTATOR-CELEBRATIONS-23` | VICTOIRE ! (« MATCH WON! »), 5,000 ms, green `#22C55E`, 👑, caption HOME: HOME wins the set that gives it the match (the sets won before the live set are counted from the last rally of each earlier set). | External brief §4; decision of 2026-12-22 (green) |
| `UI-SPECTATOR-CELEBRATIONS-24` | MATCH PERDU (« MATCH LOST »), 3,000 ms, red `#E5383B`, ◈, caption HOME: the opponent wins the set that gives it the match. | Decision of 2026-12-22 |
| `UI-SPECTATOR-CELEBRATIONS-25` | Each result has its own short original sound under the « Son » check box: `sounds/setpoint.wav` (two whistle pips, 0.45 s), `setwon.wav` (a bell chord, 0.9 s), `setlost.wav` (two soft falling tones, 0.7 s), `matchwon.wav` (three rising bells, 1.2 s), `matchlost.wav` (three soft falling tones, 1.0 s); generated by `tools/generate_effect_sounds.py` (the action cues unchanged), cached offline. | Decision S2 of 2026-12-22 |
| `UI-SPECTATOR-CELEBRATIONS-30` | One rally, one effect: the match-ending rally shows VICTOIRE or MATCH PERDU only, a set-ending rally the set result only, a rally that enters set point SET POINT only (no action overlay, the result sound only). One overlay per read: when one update brings several actions of our team, only the last one is shown, with its sound; the faults of the same read keep their card cues 250 ms apart. A point without a recorded action (team only) counts for the results. The score is never delayed. | External brief §6 |
| `UI-SPECTATOR-CELEBRATIONS-31` | Deduplication by event id (UI-SPECTATOR-TIMELINE-21): every id of the archive is marked processed before the next update, so nothing plays on first load, reload, reconnect, history or correction. Results are also keyed (`set:<n>:end`, `match:end`, `set:<n>:point:<side>:<score>`) and play once per key; they are computed on the live set even while the viewer replays an earlier set. | External brief §7 |
| `UI-SPECTATOR-CELEBRATIONS-32` | Nothing waits: an overlay starts when its update is read, or not at all. | External brief §6 (freshness) |
| `UI-SPECTATOR-CELEBRATIONS-33` | Only on live updates of the view; never on an ended match opened later, a report or an archive. | External brief §2 |
| `UI-SPECTATOR-CELEBRATIONS-40` | Two check boxes in the header after the « Info » check box (UI-SPECTATOR-16), each 44 × 36 px (the box over its word), checked by default: « Son » (named « Son », title « Son activé » / « Son coupé », `volleylive.spectator.soundEnabled`) and « Anim. » (named « Animations », title « Animations activées » / « Animations coupées », `volleySpectator.animations.enabled`), both stored on the device (`true` / `false`). « Anim. » unchecked: no overlay, the sounds follow « Son ». On a phone the three check boxes hold on one line under the tabs (390 and 360 px, with the wider Linux fonts too); on an iPhone 13 they share the line of the set list (UI-SPECTATOR-28). | Decisions of 2026-12-21 and 2026-12-22 |
| `UI-SPECTATOR-CELEBRATIONS-41` | `prefers-reduced-motion: reduce`: the band, the title and the caption are shown still for 1 s, without slide, streaks or jolt. | SYS-DESIGN-06 |
| `UI-SPECTATOR-CELEBRATIONS-42` | One polite live-region message per overlay (`#celebrationLive`): « Kill de Sam, numéro 12 », « Block du numéro 5 » without a first name, « Balle de set pour HOME », « Set gagné par HOME », « Set perdu par HOME », « Victoire de HOME », « Match perdu par HOME »; the decorative layer is hidden from assistive technology and takes no focus. | External brief §9 |
| `UI-SPECTATOR-CELEBRATIONS-43` | Titles, messages and labels come from SYS-I18N (`spectator.celebration.*`, `spectator.anim*`, `spectator.sound*`) in French and English. | SYS-I18N |

## 5. States, errors and edge cases

- Two actions in one read: the last one only (`-30`). A new action during an action overlay: it replaces it; during a
  result overlay: it is dropped (`-04`).
- The scorer moves to the next set in the same read as the set-ending point: the set result is not shown (the rally is
  no longer in the live set).
- A refused sound (autoplay policy): the overlay still shows (UI-SPECTATOR-TIMELINE-19).
- Storage refused (private browsing): the check box choice lasts until the page is reloaded.
- A long translated title is reduced to fit (`-03`).

## 6. Data

Device keys `spectatorAnimations` = `volleySpectator.animations.enabled` and `spectatorSound` (SYS-DATA). Results read
`model.rules`, `model.liveSet`, `model.availableSets` and the rally scores of the spectator model. The caption reads
`player.number` and `player.firstName` of the rally model (`js/spectator-core.js`; empty when the archive has no name).

## 7. Interface

`window.VolleySpectatorCelebrations`: `show(effect, { player } | { team })` (false when not an effect, unchecked or
outranked), `cancel()`,
`enabled()`, `setEnabled(on)`, `badgeText(player)`, `ACTIONS`, `DURATIONS`. `js/spectator-effects.js` calls `show` from
`playEffect` (actions) and `playResult` (results, from `resultOf(raw, liveModel, index)`), and `cancel` from
`markHistory`.

## 8. Accessibility and language

The layer is decorative (`aria-hidden`); the live region says the action once (`-42`). The check box is a native
input with its own name (« Son », « Animations »). Touch targets are 44 px wide. Reduced motion: `-41`.

## 9. Acceptance and traceability

| Requirement | Verification |
|---|---|
| `UI-SPECTATOR-CELEBRATIONS-01`, `-04`, `-30`, `-32`, `-42` | `tests/spectator/test_effects.py::test_one_overlay_at_a_time_and_a_screen_reader_message` |
| `UI-SPECTATOR-CELEBRATIONS-02`, `-12` | `tests/spectator/test_effects.py::test_live_points_show_the_overlay_and_faults_their_card_cue`; Manual: before/after page of 2026-12-21 (variant B on iPhone 13, iPad, computer) |
| `UI-SPECTATOR-CELEBRATIONS-03` | `tests/spectator/test_effects.py::test_the_title_fits_a_320_px_screen` |
| `UI-SPECTATOR-CELEBRATIONS-10` | `tests/spectator/test_effects.py::test_every_player_of_our_team_gets_the_overlay_never_the_opponent` |
| `UI-SPECTATOR-CELEBRATIONS-11` | `tests/spectator/test_effects.py::test_badge_without_first_name_shows_the_number_only` |
| `UI-SPECTATOR-CELEBRATIONS-13`, `-33` | `tests/spectator/test_effects.py::test_live_points_show_the_overlay_and_faults_their_card_cue` |
| `UI-SPECTATOR-CELEBRATIONS-31` | `tests/spectator/test_effects.py::test_duplicates_and_reconnects_never_replay`, `::test_a_team_only_point_counts_and_history_plays_nothing` |
| `UI-SPECTATOR-CELEBRATIONS-40` | `tests/spectator/test_effects.py::test_results_respect_the_animations_check_box_and_rank_above_actions`, `::test_animations_off_keeps_the_sound_and_is_remembered`, `::test_sound_off_keeps_the_visual_and_is_remembered`; `tests/spectator/test_wmn.py::test_the_tabs_come_first_and_the_switches_hold_on_one_line_on_a_phone` |
| `UI-SPECTATOR-CELEBRATIONS-41` | `tests/spectator/test_effects.py::test_reduced_motion_shows_the_title_still` |
| `UI-SPECTATOR-CELEBRATIONS-43` | `tests/unit/i18n.test.js` (French and English keys) |
| `UI-SPECTATOR-CELEBRATIONS-20` | `tests/spectator/test_effects.py::test_set_point_shows_once_per_entry_never_at_deuce`, `::test_deciding_set_point_is_at_14` |
| `UI-SPECTATOR-CELEBRATIONS-21`, `-22` | `tests/spectator/test_effects.py::test_set_won_and_set_lost_replace_the_action` |
| `UI-SPECTATOR-CELEBRATIONS-23`, `-24` | `tests/spectator/test_effects.py::test_the_match_ending_point_shows_the_match_result_only` |
| `UI-SPECTATOR-CELEBRATIONS-25` | `tests/spectator/test_effects.py::test_set_point_shows_once_per_entry_never_at_deuce` (the sound played); Manual: listening on 2026-12-22 |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-21 | Slice C1 built: overlay layer, KILL / BLOCK / ACE in the manga panel look (variant B, no onomatopoeia) for every player of our team, « Anim. » check box and sound icon; from the draft aligned the same day (now `Backlog/UI-SPECTATOR-CELEBRATIONS.md` for slice C2). |
| 1.1 | 2026-12-22 | Slice C2 built: SET POINT, SET GAGNÉ, SET PERDU, VICTOIRE and the new MATCH PERDU (look A, red defeats, green victories, `-20` to `-25`), one sound per result, ranks between overlays; « Son » becomes a check box (`-40`); the draft in `Backlog/` is removed. |
| 1.2 | 2026-12-27 | Lot C review (audit 2026-12-27): spectator.html lost the TEST mode files. No requirement changes. |
| 1.3 | 2026-12-28 | -40: the check boxes follow the « Info » check box (was REPÈRES ON). |
| 1.4 | 2026-12-28 | -40: the check boxes under the tabs, no brand before them. |
| 1.5 | 2026-12-28 | Header check boxes: « Alertes » added after « Info » (see UI-SPECTATOR-FOLLOW-126) |
