# UI-SPECTATOR-TIMELINE — Spectator View: timeline

| Field | Value |
|---|---|
| Spec ID | `UI-SPECTATOR-TIMELINE` |
| Status | Current |
| Version | 1.9 |
| Applies to | Volley Horizon v1.28.0 (timeline geometry last changed in v1.26.1) |
| Last review | 2026-12-28 |
| Source of truth | `js/spectator-timeline.js` (`visibleRows`, `renderRow`, `eventCard`), `js/spectator-core.js` (`modelV2`, `modelV1`, `terminalV2`), `spectator.js` (`render`), `spectator.html` (`[data-panel="live-timeline"]`, `#soundToggle`), `spectator.css`, `js/spectator-effects.js`, `css/spectator-effects.css`, `sounds/` |
| Related specs | UI-SPECTATOR (shell, set selector), DOM-STATS-15 (SO / BP), SYS-JSON, SYS-DESIGN-02 (role colours) |

## 1. Purpose

TIMELINE is the narrative view: one row per completed rally of the selected set, with the score after the rally, who
scored, whether it was a side-out or a break point, the deciding HOME player and action or the AWAY outcome, and the
lead. It holds no statistics, no score card and no momentum card.

## 2. Scope

- In scope: filters, title, rally rows, derivation, states, responsive behaviour.
- Out of scope: the shell and set selector (UI-SPECTATOR).

## 3. Definitions

- Terminal event: the action that decided the rally.
- Window: the number of most recent rallies shown.

## 4. Requirements

### 4.1 Filters and title

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-TIMELINE-01` | « En haut » orders the rows: « Plus anciennes » (default, oldest → newest, « Ancien → récent ») or « Plus récentes » (« Récent → ancien »); only the direction changes. | Product |
| `UI-SPECTATOR-TIMELINE-02` | « Nombre d’actions » keeps the N most recent rallies of the set: 5 (default), 10, 11, 20 or « Tout le set »; with fewer rallies all are shown, never placeholders. | Product |
| `UI-SPECTATOR-TIMELINE-03` | Order and window are stored on the device, restored on reload and shared with the GRAPH tab. | Product |
| `UI-SPECTATOR-TIMELINE-04` | The title shows HOME (left) and AWAY (right) in equal boxes, « SET n · Fil du match » and « Score : HOME — AWAY »; the footer shows « REPLAY D’ARCHIVE ». | Product |

### 4.2 Rally row

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-TIMELINE-05` | A row reads, left to right: HOME event card, connector, HOME delta, score pill (HOME : AWAY, score after the rally, « Rallye N » tab above), AWAY delta, connector, AWAY marker; adjacent parts touch (1 px tolerance) and share the pill's vertical centre. | Product (v1.26.1) |
| `UI-SPECTATOR-TIMELINE-06` | Exactly one half of the score pill is coloured, the half of the rally winner: yellow for a side-out, green for a HOME break point, red for an AWAY break point; the other half stays black. SO / BP is judged for the winning team (DOM-STATS-15) and exposed as `data-code`, with no chip or legend. | DOM-STATS-15 |
| `UI-SPECTATOR-TIMELINE-07` | The leading team gets a fixed-size bar « +N » next to the score on its side (green HOME, red AWAY), none on a tie; the largest gap among the visible rows is outlined and announced « , écart maximum du set ». | Product |
| `UI-SPECTATOR-TIMELINE-08` | A HOME card shows the player's number and role in a role-coloured circle, the full name on one line (never truncated) and the skill label coloured by outcome (point green, error red, neutral blue); a missing player shows « Joueur HOME ». | SYS-DESIGN-02 |
| `UI-SPECTATOR-TIMELINE-09` | AWAY shows only a circle « A »: green when its action won the rally, red when its fault gave the point to HOME. | Product |
| `UI-SPECTATOR-TIMELINE-10` | The last rally of the set is outlined and labelled « DERNIER POINT ». | Product |
| `UI-SPECTATOR-TIMELINE-11` | Basic or score-only data (detail level basic, generic or team action) shows no card or marker, only the score, accent and lead. | UI-SPECTATOR-05 |

### 4.3 Derivation

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-TIMELINE-12` | Unified v2.1: rows are the non-voided rallies of the set with a winner, by set then rally number; Capture v1: the events of the set grouped into rallies closed by a winning event. The terminal event is the rally's `terminalEventId`, else its last decisive action (v2.1), or the closing event (v1). | SYS-JSON |
| `UI-SPECTATOR-TIMELINE-13` | The serving team is the recorded `servingTeamId` (v2.1) or derived from the first rally and the previous winner (v1). | DOM-ROTATION-02 |
| `UI-SPECTATOR-TIMELINE-14` | A terminal serve by the team not serving marks the row « DONNÉE À VÉRIFIER » and adds « Rallye N : action de service rejetée pour l’équipe non au service. » to the warning area. | Data quality |

### 4.4 States and layout

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-TIMELINE-15` | Without archive the empty text is « Aucun match chargé »; a set without completed rally shows « Le set n’a pas encore commencé ». | Product |
| `UI-SPECTATOR-TIMELINE-16` | Above 600 px the board scrolls horizontally (the page never does); on a narrow screen it starts with the first HOME card visible. On a phone (600 px and less) it fits the screen with no sideways scroll, in three columns « HOME card | score | AWAY marker »: a HOME card shows the number, the player's first name only (SYS-SHARE-26) and the action; no connectors or lead bars; filter controls 96 px wide and at least 44 px high, « Nombre d’actions » as high as the « Plus anciennes | Plus récentes » box (46 px) so its label sits on the line of « En haut »; the rally caption shows the number alone (« 12 », not « Rallye 12 », which wrapped) (user decisions 2026-12-28, variant A). New rows fade in, except with reduced motion. | SYS-DESIGN-05, -06 |

### 4.5 Live effects (Activity Focus players)

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-TIMELINE-17` | A live event gets an effect only when it is first seen on a timeline update (never when it is already in the archive when the view loads or when an archive is opened), is by our team (HOME) and names a known player: a point of any player of our team (ATTACK → KILL, SERVE → ACE, BLOCK → BLOCK) shows the action overlay of UI-SPECTATOR-CELEBRATIONS; a fault (any action → FAULT) of a player whose Activity Focus is on (`team.roster[].focus` in Capture v1, `players[].activityFocus` in v2) animates its card. Continue, opponent, unknown-player and team-only events stay silent and static. | `docs/archive/superseded-specs/VOLLEYLIVE_SPECTATOR_EFFECTS_SPEC.md` §2–3; UI-SPECTATOR-CELEBRATIONS-10 (2026-12-21) |
| `UI-SPECTATOR-TIMELINE-18` | The FAULT effect runs on the existing timeline card for 1.2 s: red `#FF3E4D` short horizontal shake and a badge « ✕ FAUTE ». Only transform, opacity, shadow, border and background change: surrounding cards, the score and the scroll position never move, and no modal opens. KILL, ACE and BLOCK no longer animate the card: they show the overlay (UI-SPECTATOR-CELEBRATIONS-13). | Effects spec §4, §11; UI-SPECTATOR-CELEBRATIONS (2026-12-21) |
| `UI-SPECTATOR-TIMELINE-19` | Each action has its own sound (`sounds/kill.wav`, `ace.wav`, `block.wav`, `fault.wav`: original synthetic cues, 44.1 kHz, 16-bit, mono, peak about −6 dBFS, generated by `tools/generate_effect_sounds.py`), played at gain 0.40 from its start; the four cues are preloaded. A refused playback (autoplay policy) never blocks the visual cue nor shows an error; the first user gesture primes the cues silently (iOS). | Effects spec §5–6 |
| `UI-SPECTATOR-TIMELINE-20` | The header check box « Son » (44 × 36 px, the box over the word, checked by default, named « Son », title « Son activé » / « Son coupé », « Sound » in English) is a master audio switch; visual effects stay on when sound is off. The choice is stored on the device (`volleylive.spectator.soundEnabled`, default ON). | Effects spec §2.8–2.9, §6; UI-SPECTATOR-CELEBRATIONS-40 |
| `UI-SPECTATOR-TIMELINE-21` | Events are deduplicated by event id: every id of the archive is marked processed before the next update is compared, so a repeated event, a reconnect or a correction never replays an effect. Several new faults in one update play in timeline order, 250 ms apart; several actions in one update show only the last overlay (UI-SPECTATOR-CELEBRATIONS-30). | Effects spec §7 |
| `UI-SPECTATOR-TIMELINE-22` | With reduced motion, the FAULT card does not move; the colour ring and the labelled badge still show it. | Effects spec §2.10, SYS-DESIGN-06 |
| `UI-SPECTATOR-TIMELINE-23` | **Money time** on the TIMELINE (variant B of 2026-12-28, as UI-SPECTATOR-GRAPH-09 and UI-PLAYER-CARD-164): the rows from the rally where a team reaches 20 points (10 in the deciding set) are hatched gold; the row that opens it carries a gold bar and the label « MONEY TIME » (under it when the newest rally is first). A set that stays under the limit has none. | User request 2026-12-28 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Correction stored in the archive | Rows, accents, leads, cards and DERNIER POINT are recomputed. |
| Match finished | Filters stay available; badge « TERMINÉ ». |
| Long player name | Shown in full; the board scrolls. |

## 6. Data

Reads the archive (UI-SPECTATOR); stores `volleySpectator.timeline.order`, `volleySpectator.timeline.window` and
`volleylive.spectator.soundEnabled` (`true` / `false`).

## 7. Interface

Elements: `[data-order]`, `#windowSize`, `#homeName`, `#awayName`, `#timelineSet`, `#timelineOrder`, `#timelineList`
(`.tl-row` with `data-rally`, `data-code`, `data-winner`, `data-score-accent`, `data-valid`), `#timelineEmpty`,
`#timelineWarning`, `.replay-status`. Event cards and A markers carry `data-event-id`. Effects: `#soundToggle` (« Son » check box),
`.vl-effect` with `.vl-effect-fault` and `.vl-effect-badge` on the card (the overlays: UI-SPECTATOR-CELEBRATIONS); API
`window.VolleySpectatorEffects` (`qualify`, `markHistory`, `handleUpdate`, `playEffect`, `soundEnabled`,
`setSoundEnabled`).

Geometry (v1.26.1): row grid 460 / 156 / 460 px, row height ≤ 105 px, spine at 49–51 % of the board at 1536 × 1024;
connectors 40 px; delta bars 38 × 28 px; score pill 50 px high, at least 148 px wide; HOME avatar 62 px (52 px at
≤ 1100 px); list 1100 px wide at ≤ 900 px; title and footer at least 690 px at ≤ 780 px; at ≤ 600 px the phone layout of UI-SPECTATOR-TIMELINE-16 instead. In the video view the
timeline has its own narrow layout instead (number above the action, no name, no lead bars): UI-SPECTATOR-VIDEO-16.

Tokens: cyan `#22d3ee`, score background `#05070b`, side-out `#ffd43b`, HOME green `#18b85a`, AWAY red `#d90429`.

## 8. Accessibility and language

`#timelineList` is a polite live region; delta bars and A markers have `role="img"` with French labels
(« HOME mène de N points », « AWAY, action marquant le point », « AWAY, faute donnant le point à HOME »); controls at
least 44 px; contrast at least 4.5:1. Texts: `spectator.*` keys.

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-SPECTATOR-TIMELINE-01` to `-03` | `tests/spectator/test_timeline.py::test_t10_newest_first_and_filter_persistence`, `::test_t5_window_with_only_three_rallies_has_three_rows`; `tests/spectator/test_timeline_update.py::test_basic_does_not_invent_actions_and_filters_keep_latest_window` |
| `UI-SPECTATOR-TIMELINE-04` | `tests/spectator/test_reference_capture.py::test_reference_home_away_header_boxes_are_half_size_and_equal` |
| `UI-SPECTATOR-TIMELINE-05` | `tests/spectator/test_timeline_update.py::test_connector_delta_and_score_are_centred_in_compact_sequence`; `tests/spectator/test_compact_score_delta.py::test_delta_bars_hug_score_and_share_vertical_centre`; `tests/spectator/test_timeline_alignment.py::test_compact_delta_marker_sequence_and_equal_connectors`; `tests/spectator/test_timeline_layout.py::test_desktop_spine_is_home_left_mirrored_and_away_delta_hugs_score` |
| `UI-SPECTATOR-TIMELINE-06` | `tests/spectator/test_timeline.py::test_t6_t7_t8_side_out_and_break_point_are_derived_without_badges`; `tests/spectator/test_timeline_update.py::test_score_colours_only_the_scoring_half_for_home_and_away_so_bp` |
| `UI-SPECTATOR-TIMELINE-07` | `tests/spectator/test_timeline.py::test_t1_t2_t3_t4_delta_lanes_and_common_scale`; `tests/spectator/test_set_navigation.py::test_timeline_full_name_short_connectors_compact_rows_and_max_gap` |
| `UI-SPECTATOR-TIMELINE-08` | `tests/spectator/test_timeline_update.py::test_home_attack_point_error_neutral_shows_only_attaque`, `::test_vivid_shared_role_colours_and_contrast`; `tests/spectator/test_timeline_layout.py::test_home_card_is_content_sized_with_balanced_side_padding` |
| `UI-SPECTATOR-TIMELINE-09` | `tests/spectator/test_timeline_update.py::test_away_point_and_fault_are_only_coloured_a_circles` |
| `UI-SPECTATOR-TIMELINE-10` | `tests/spectator/test_timeline.py::test_t11_archive_correction_recomposes_last_point` |
| `UI-SPECTATOR-TIMELINE-11`, `-12` | `tests/spectator/test_timeline.py::test_capture_v1_and_basic_score_only_are_supported_without_invention` |
| `UI-SPECTATOR-TIMELINE-13`, `-14` | `tests/spectator/test_timeline.py::test_t9_service_fault_by_non_serving_team_is_flagged` |
| `UI-SPECTATOR-TIMELINE-15` | `tests/spectator/test_timeline.py::test_return_home_invalid_archive_tablet_and_accessibility` |
| `UI-SPECTATOR-TIMELINE-16` | `tests/spectator/test_timeline_layout.py::test_phone_portrait_timeline_fits_without_sideways_scroll_and_shows_the_first_name`, `::test_iphone_rally_number_alone_and_filter_boxes_aligned`; `tests/spectator/test_timeline_alignment.py::test_alignment_and_internal_scrolling_hold_at_three_viewports`, `::test_visual_baselines_desktop_tablet_and_mobile` |
| `UI-SPECTATOR-TIMELINE-17` to `-22` | `tests/spectator/test_effects.py::test_live_points_show_the_overlay_and_faults_their_card_cue` (A01–A04, A09), `::test_every_player_of_our_team_gets_the_overlay_never_the_opponent` (A05–A07, A14), `::test_sound_off_keeps_the_visual_and_is_remembered` (A08), `::test_duplicates_and_reconnects_never_replay` (A10–A11), `::test_one_overlay_at_a_time_and_a_screen_reader_message`, `::test_refused_audio_does_not_block_the_visual` (A13) |
| `UI-SPECTATOR-TIMELINE-23` | tests/spectator/test_live_graph.py::test_money_time_hatches_the_timeline_rows_from_the_rally_that_reaches_20_with_a_label |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-28 | First version; replaces `docs/archive/superseded-specs/VolleyLive_Spectator_Timeline_Specification.md` (which had consolidated the v1.0 draft and the v1.16–v1.18 notes; its table of resolved conflicts stays in the archived copy). |
| 1.1 | 2026-11-28 | Live KILL / ACE / BLOCK / FAULT effects (sound and card animation) for Activity Focus players, SOUND ON/OFF switch, deduplication and reduced motion (UI-SPECTATOR-TIMELINE-17 to -22), from `docs/archive/superseded-specs/VOLLEYLIVE_SPECTATOR_EFFECTS_SPEC.md`. |
| 1.2 | 2026-11-29 | References only: the effects working spec moved to `docs/archive/superseded-specs/`. |
| 1.3 | 2026-12-17 | Reference only: the narrow layout of the video view is UI-SPECTATOR-VIDEO-16. |
| 1.4 | 2026-12-21 | KILL, ACE and BLOCK show the action overlay of UI-SPECTATOR-CELEBRATIONS for every player of our team instead of the card cue; FAULT keeps its card cue for Activity Focus players; « SON ON / OFF » becomes a speaker icon (`-17`, `-18`, `-20` to `-22`). |
| 1.5 | 2026-12-22 | The sound switch becomes the « Son » check box (`-20`); the result sounds are UI-SPECTATOR-CELEBRATIONS-25. |
| 1.6 | 2026-12-27 | Lot C review (audit 2026-12-27): the TEST mode files left spectator.html; the app grid is hidden behind the club pages. No requirement changes. |
| 1.7 | 2026-12-28 | Phone (≤ 600 px): the timeline fits the screen in three columns with the first name, no sideways scroll (TIMELINE-16, variant A of 2026-12-28). |
| 1.8 | 2026-12-28 | Phone: rally number alone, « Nombre d'actions » 46 px aligned on « En haut » (TIMELINE-16). |
| 1.9 | 2026-12-28 | Money time on the rows, as on the GRAPH (variant B) |
