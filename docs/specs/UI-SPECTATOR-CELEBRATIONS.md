# UI-SPECTATOR-CELEBRATIONS — Spectator View: action overlays

| Field | Value |
|---|---|
| Spec ID | `UI-SPECTATOR-CELEBRATIONS` |
| Status | Current |
| Version | 1.0 |
| Applies to | Volley Horizon v1.29.0 and later (slice C1) |
| Last review | 2026-12-21 |
| Source of truth | `js/spectator-celebrations.js` (`show`, `cancel`, `badgeText`, the « Animations » check box), `css/spectator-celebrations.css`, `js/spectator-effects.js` (`qualify`, `handleUpdate`, `playEffect`), `spectator.html` (`#soundToggle`, `#animCheck`), `js/spectator-core.js` (`player.firstName`) |
| Related specs | UI-SPECTATOR (shell, header), UI-SPECTATOR-TIMELINE (FAULT card cue, sounds, deduplication), UI-SPECTATOR-VIDEO (layout E), SYS-SHARE (first name and number only in public views), SYS-DATA (device keys), SYS-I18N, SYS-DESIGN |

## 1. Purpose

When our team wins a point with a recorded KILL, BLOCK or ACE, the Spectator View shows a large broadcast-style overlay
in the manner of a Japanese sports manga, so that a parent or a supporter following the match sees the action at a
glance. Aligned on 2026-12-21 from the external brief « Volley Horizon — Spectator Action Animations v1.1 »; the look is
an original manga panel (no copy of an existing series: no drawing, character or logo taken from one).

## 2. Scope

In: the overlay layer, the three action overlays (slice C1), their arbitration, the « Anim. » check box, the sound icon,
reduced motion and screen-reader messages. Out (draft `TO_DO/UI-SPECTATOR-CELEBRATIONS.md`, slice C2): SET POINT,
SET WON, SET LOST, MATCH WON. Out entirely: illustrated assets, onomatopoeia, effects inside the Twitch picture, the
coach and capture screens.

## 3. Definitions

- **Action overlay**: the panel shown over the view for one live point of our team (KILL, BLOCK, ACE).
- **Our team**: HOME, for every viewer (decision D4 of 2026-12-21).
- **Live event**: a terminal event of a rally first seen on an update of the view (UI-SPECTATOR-TIMELINE-17 rule).

Decisions of the product owner (2026-12-21): D1 built now (not after 1.0); D2 the overlay replaces the card animation for
KILL, BLOCK and ACE, FAULT keeps its card cue, the sounds stay; D3 every player of our team, never the opponent; D4 our
team is HOME; titles T3 (the actions stay in English: « KILL! », « BLOCK! », « ACE! »; the results of C2 will be in
French); look variant B « case de manga » without onomatopoeia; the « Animations » setting is a check box in the header,
checked by default; « SON ON / OFF » becomes a speaker icon (variant C).

## 4. Requirements

| ID | Requirement | Source |
|---|---|---|
| `UI-SPECTATOR-CELEBRATIONS-01` | One overlay layer, fixed, starting under the score header while the header is on the screen (at the top of the screen otherwise), over the content (timeline, court, statistics or video), `pointer-events: none`, clipping its own effects, `aria-hidden="true"`. The score header stays visible and current; the Twitch player keeps playing and its controls stay usable. | External brief §3; decision D2 |
| `UI-SPECTATOR-CELEBRATIONS-02` | Look, variant B « case de manga »: a band of the action colour with a dot screen tone and black and white borders crosses the view at −9°, white speed streaks run along it, the title (Impact, white, black outline and offset shadow, slanted) slides across it, the player sits in a white caption box with a black border, and the band gives one short jolt (about 5 px, 260 ms, from 16 % of the duration). No onomatopoeia, no full-screen flash. The band is at most 46 % of the layer and 360 px high. | Mock-ups of 2026-12-21, variant B |
| `UI-SPECTATOR-CELEBRATIONS-03` | The title starts at `clamp(64px, 22vw, 150px)` and is reduced so that it takes at most 82 % of the layer width: no horizontal scroll at 320 px. Checked on iPhone 13, iPad portrait and landscape, computer. | External brief §8 |
| `UI-SPECTATOR-CELEBRATIONS-04` | At most one overlay at a time: a new one replaces the running one at once. Opening another archive or match, a reload and leaving the page cancel the overlay and its timer. | External brief §6 |
| `UI-SPECTATOR-CELEBRATIONS-10` | Eligible: a live event by HOME with a known player and the outcome point: ATTACK → KILL, SERVE → ACE, BLOCK → BLOCK, whatever the Activity Focus of the player (D3). The opponent, an unknown player and a team-only point never show an overlay. | Decision D3 |
| `UI-SPECTATOR-CELEBRATIONS-11` | Caption: « #12 SAM » (number and first name in capitals, SYS-SHARE-26); the number alone without a first name. Never a family name, never an invented identity. | SYS-SHARE-26 |
| `UI-SPECTATOR-CELEBRATIONS-12` | KILL: 1,500 ms, `#FF542D`, « KILL! ». BLOCK: 1,500 ms, `#00CFFF`, « BLOCK! ». ACE: 2,000 ms, `#FFE033`, « ACE! ». Every keyframe scales with the duration. | External brief §5; titles T3 |
| `UI-SPECTATOR-CELEBRATIONS-13` | The timeline card of a KILL, BLOCK or ACE no longer animates (D2); a FAULT of an Activity Focus player keeps its card cue (UI-SPECTATOR-TIMELINE-18). The sound of the action plays with the overlay, under its own switch. | Decision D2 |
| `UI-SPECTATOR-CELEBRATIONS-30` | One overlay per read: when one update brings several actions of our team, only the last one is shown, with its sound; the faults of the same read keep their card cues 250 ms apart. The score is never delayed. | External brief §6 |
| `UI-SPECTATOR-CELEBRATIONS-31` | Deduplication by event id (UI-SPECTATOR-TIMELINE-21): every id of the archive is marked processed before the next update, so nothing plays on first load, reload, reconnect, history or correction. | External brief §7 |
| `UI-SPECTATOR-CELEBRATIONS-32` | Nothing waits: an overlay starts when its update is read, or not at all. | External brief §6 (freshness) |
| `UI-SPECTATOR-CELEBRATIONS-33` | Only on live updates of the view; never on an ended match opened later, a report or an archive. | External brief §2 |
| `UI-SPECTATOR-CELEBRATIONS-40` | « Anim. » check box in the header after the sound icon (44 × 36 px: the box over the word « Anim. »), checked by default, named « Animations » for screen readers, title « Animations activées » / « Animations coupées », stored on the device (`volleySpectator.animations.enabled`, `true` / `false`). Unchecked, no overlay; the sounds follow their own switch. The sound switch is a 44 px speaker icon (crossed out when off) with `aria-pressed`, named « Son », title « Son activé » / « Son coupé ». On a phone the brand, « REPÈRES ON », the icon and the check box hold on one line (390 and 360 px). | Decisions of 2026-12-21 |
| `UI-SPECTATOR-CELEBRATIONS-41` | `prefers-reduced-motion: reduce`: the band, the title and the caption are shown still for 1 s, without slide, streaks or jolt. | SYS-DESIGN-06 |
| `UI-SPECTATOR-CELEBRATIONS-42` | One polite live-region message per overlay (`#celebrationLive`): « Kill de Sam, numéro 12 », « Block du numéro 5 » without a first name; the decorative layer is hidden from assistive technology and takes no focus. | External brief §9 |
| `UI-SPECTATOR-CELEBRATIONS-43` | Titles, messages and labels come from SYS-I18N (`spectator.celebration.*`, `spectator.anim*`, `spectator.sound*`) in French and English. | SYS-I18N |

## 5. States, errors and edge cases

- Two actions in one read: the last one only (`-30`). A new action during an overlay: it replaces it (`-04`).
- A refused sound (autoplay policy): the overlay still shows (UI-SPECTATOR-TIMELINE-19).
- Storage refused (private browsing): the check box choice lasts until the page is reloaded.
- A long translated title is reduced to fit (`-03`).

## 6. Data

Device key `spectatorAnimations` = `volleySpectator.animations.enabled` (SYS-DATA). The caption reads
`player.number` and `player.firstName` of the rally model (`js/spectator-core.js`; empty when the archive has no name).

## 7. Interface

`window.VolleySpectatorCelebrations`: `show(action, player)` (false when not an action or unchecked), `cancel()`,
`enabled()`, `setEnabled(on)`, `badgeText(player)`, `ACTIONS`, `DURATIONS`. `js/spectator-effects.js` calls `show` from
`playEffect` and `cancel` from `markHistory`.

## 8. Accessibility and language

The layer is decorative (`aria-hidden`); the live region says the action once (`-42`). The check box is a native
input with its own name; the speaker icon keeps `aria-pressed`. Touch targets are 44 px wide. Reduced motion: `-41`.

## 9. Acceptance and traceability

| Requirement | Verification |
|---|---|
| `UI-SPECTATOR-CELEBRATIONS-01`, `-04`, `-30`, `-32`, `-42` | `tests/spectator/test_effects.py::test_one_overlay_at_a_time_and_a_screen_reader_message` |
| `UI-SPECTATOR-CELEBRATIONS-02`, `-12` | `tests/spectator/test_effects.py::test_live_points_show_the_overlay_and_faults_their_card_cue`; Manual: before/after page of 2026-12-21 (variant B on iPhone 13, iPad, computer) |
| `UI-SPECTATOR-CELEBRATIONS-03` | `tests/spectator/test_effects.py::test_the_title_fits_a_320_px_screen` |
| `UI-SPECTATOR-CELEBRATIONS-10` | `tests/spectator/test_effects.py::test_every_player_of_our_team_gets_the_overlay_never_the_opponent` |
| `UI-SPECTATOR-CELEBRATIONS-11` | `tests/spectator/test_effects.py::test_badge_without_first_name_shows_the_number_only` |
| `UI-SPECTATOR-CELEBRATIONS-13`, `-33` | `tests/spectator/test_effects.py::test_live_points_show_the_overlay_and_faults_their_card_cue` |
| `UI-SPECTATOR-CELEBRATIONS-31` | `tests/spectator/test_effects.py::test_duplicates_and_reconnects_never_replay` |
| `UI-SPECTATOR-CELEBRATIONS-40` | `tests/spectator/test_effects.py::test_animations_off_keeps_the_sound_and_is_remembered`, `::test_sound_off_keeps_the_visual_and_is_remembered`; `tests/spectator/test_wmn.py::test_the_brand_and_the_switches_hold_on_one_line_on_a_phone` |
| `UI-SPECTATOR-CELEBRATIONS-41` | `tests/spectator/test_effects.py::test_reduced_motion_shows_the_title_still` |
| `UI-SPECTATOR-CELEBRATIONS-43` | `tests/unit/i18n.test.js` (French and English keys) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-21 | Slice C1 built: overlay layer, KILL / BLOCK / ACE in the manga panel look (variant B, no onomatopoeia) for every player of our team, « Anim. » check box and sound icon; from the draft aligned the same day (now `TO_DO/UI-SPECTATOR-CELEBRATIONS.md` for slice C2). |
