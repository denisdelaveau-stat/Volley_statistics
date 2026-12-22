# UI-SPECTATOR-CELEBRATIONS — Spectator View: broadcast-style action and result overlays

| Field | Value |
|---|---|
| Spec ID | `UI-SPECTATOR-CELEBRATIONS` |
| Status | Draft (slice C2 to build; slice C1 built) |
| Version | 1.1 |
| Applies to | Slice C2 (result overlays); C1 is specified in `docs/specs/UI-SPECTATOR-CELEBRATIONS.md` |
| Last review | 2026-12-21 |
| Source of truth | C1 built: `docs/specs/UI-SPECTATOR-CELEBRATIONS.md` (`js/spectator-celebrations.js`, `css/spectator-celebrations.css`). C2: none yet. |
| Related specs | UI-SPECTATOR (shell), UI-SPECTATOR-TIMELINE (card cues, sound, deduplication), UI-SPECTATOR-SCORE, UI-SPECTATOR-VIDEO (layout E), SYS-SHARE-26 (first name and number only in public views), SYS-I18N, SYS-DESIGN |

Aligned on 2026-12-21 from the external document « Volley Horizon — Spectator Action Animations, functional & technical
specification v1.1 » (seven overlays: KILL, BLOCK, ACE, SET POINT, SET WON, SET LOST, MATCH WON). The external text is
the creative brief: colours, storyboards and CSS motion milestones below come from it. This draft says how they fit the
application as built and records the product owner's decisions.

## 1. Decisions of the product owner (2026-12-21)

| # | Decision |
|---|---|
| D1 | Changed on 2026-12-21: built **now**. Slice C1 (KILL, BLOCK, ACE) is built and specified in `docs/specs/UI-SPECTATOR-CELEBRATIONS.md`; this draft keeps slice C2. |
| D5 | Titles T3: the actions stay in English (« KILL! », « BLOCK! », « ACE! », « SET POINT »), the results in French (« SET GAGNÉ ! », « SET PERDU », « VICTOIRE ! »; English « SET WON! », « SET LOST », « MATCH WON! »). |
| D6 | Look variant B « case de manga » (diagonal screen-toned band, speed streaks, caption box), no onomatopoeia: C2 uses the same look in its own colours (symbols 🏆, ◈, 👑 to be reviewed on mock-ups). |
| D7 | « Anim. » check box in the header, checked by default, after the « Son » speaker icon; it also governs C2. |
| D2 | The overlay **replaces** the card animation for KILL, BLOCK and ACE; FAULT keeps its card cue (UI-SPECTATOR-TIMELINE-18). The existing sounds stay, under the « SON ON / OFF » switch (the external « no sound » is not taken). |
| D3 | KILL, BLOCK and ACE for **every player of our team (HOME)** with a recorded winning action, no longer only the Activity Focus players; never for the opponent. |
| D4 | The **followed team is HOME** for every viewer (match link, club link, supporter): HOME loses a set → SET LOST; otherwise SET WON with the winner. MATCH WON always names the winner. |

## 2. What exists and what changes

- The Spectator View reads the match every second (`shared_match`, `js/sync-share-view.js`) and rebuilds the rally
  model (`js/spectator-core.js`): each rally has its terminal event with `side` (HOME / AWAY), `player` (number and
  first name, SYS-SHARE-26), `skill` and `outcome`.
- `js/spectator-effects.js` already gives: eligibility of a live event, deduplication by event id with every id of the
  archive marked processed before the next update (no replay on load, reconnect, correction), one sound per action,
  reduced motion. The overlay keeps this pipeline and changes the rendering and the eligibility (D2, D3).
- Set and match results are computed on the spectator side from the rally list with the rules of `VolleySets`
  (`js/index-match-rules.js`: 25 points, 15 in the deciding set, a 2-point lead; best of 3 or 5). Those rules are moved
  to a shared module loaded by both pages, never copied.

## 3. Requirements

### 3.1 Overlay layer

| ID | Requirement |
|---|---|
| `UI-SPECTATOR-CELEBRATIONS-01` | One overlay layer under the score header, over the content (timeline, court, statistics or video), centred, `pointer-events: none`, `overflow: hidden`, `aria-hidden="true"` for its decorative parts. The score header stays visible and current during every effect; the Twitch player keeps playing, its audio untouched, its controls usable. |
| `-02` | Composition per effect: a symbol (prototype: emoji 🏐, 🏆, ◈, 👑; illustrated assets later, after visual review), a luminous ring, radial particles, a brief flash limited to the layer (peak opacity about 0.5, never a full-screen strobe), the title, a badge. |
| `-03` | Fits 320 px wide without horizontal scroll: title `clamp(55px, 14vw, 94px)`, smaller when a translated title is longer. Checked on iPhone 13, iPad portrait and landscape, computer, with and without video (layout E). |
| `-04` | At most one effect at a time; a higher-priority effect cancels a lower one immediately (§3.4). Leaving the match, switching match or closing the view cancels the timers and removes the layer. |

### 3.2 Action overlays (KILL, BLOCK, ACE)

| ID | Requirement |
|---|---|
| `-10` | Eligible: a new live terminal event of a rally (first seen on an update, UI-SPECTATOR-TIMELINE-17 rule), by HOME, with outcome point: skill ATTACK → KILL, SERVE → ACE, BLOCK → BLOCK (D3). The opponent never. A team-only point (mode SCORE) never makes an action overlay; in mode PLAYER only the recorded winning actions of the followed player do. |
| `-11` | Badge: « #12 LÉA » (number and first name, SYS-SHARE-26); only the number when no first name; no badge when no player. Never a family name, never an invented identity. |
| `-12` | KILL: 1,500 ms, `#FF542D`, « KILL! », ball from upper right, round ring, 16 particles. BLOCK: 1,500 ms, `#00CFFF`, « BLOCK! », ring as a rounded square turned 45°. ACE: 2,000 ms, `#FFE033`, « ACE! », longer hold, no repeated flash. Motion milestones: §5. |
| `-13` | The card of the event no longer animates for KILL, BLOCK and ACE (D2); FAULT keeps its card cue. The sound of the action plays with the overlay when « SON ON ». |

### 3.3 Result overlays (SET POINT, SET WON, SET LOST, MATCH WON)

| ID | Requirement |
|---|---|
| `-20` | SET POINT, 2,000 ms, `#F7CB52`, « SET POINT », badge of the team: when a team **enters** set point (one more point wins the set under §2 rules: 24–23 in a 25-point set, 14–13 in the deciding set, 25–24 after 24–24; never 24–24). Once per entry: a long deuce shows it again only when the team on set point changes or the state goes from false to true. Two halo pulses, no particles. |
| `-21` | SET WON, 3,000 ms, `#35E5A2`, 🏆, « SET WON! », badge of the winner, 24 particles: once per finished set, when the rules (or a received set end) confirm it, never from a score of 25 alone. |
| `-22` | SET LOST, 2,000 ms, `#4B91DF`, ◈, « SET LOST », badge of HOME, no particles, no impact, never red: in place of SET WON when HOME lost the set (D4). |
| `-23` | MATCH WON, 5,000 ms, `#FFD64D`, 👑, « MATCH WON! », badge of the winner, 24 particles: once per finished match, for every viewer (no « match lost »). |

### 3.4 Arbitration and delivery

| ID | Requirement |
|---|---|
| `-30` | Priority: MATCH WON > SET WON / SET LOST > SET POINT > KILL / BLOCK / ACE. One rally gives one effect: the match-ending rally MATCH WON only, a set-ending rally the set result only, a rally that creates set point SET POINT only. The terminal event and the transitions it causes arrive in the same read (one per second), so they are arbitrated together: no waiting window, the score is never delayed. |
| `-31` | Deduplication keys: the event id for actions; `set:<n>:end` and `match:end` for results; `set:<n>:point:<team>:<entry>` for set point. Every key reachable from the archive is marked processed before the next update: nothing plays on first load, reload, reconnect, history or correction; an undo never plays an effect, and a pending effect of an undone event is dropped. |
| `-32` | Freshness: an effect not started within 3 s of its arrival is dropped; at most one effect waiting, the one of highest priority. |
| `-33` | Only on a live match; never on an ended match opened later, a report or an archive. |

### 3.5 Preferences and accessibility

| ID | Requirement |
|---|---|
| `-40` | A device setting « Animations » ON / OFF (default ON), next to « SON ON / OFF », stored in `VolleyDomain.STORAGE`; OFF shows no overlay (sounds follow their own switch). |
| `-41` | `prefers-reduced-motion: reduce`: the title and the badge shown still for about 1 s, no movement, flash or particles. |
| `-42` | One polite live-region message per effect (« As de Léa, numéro 5 », « Set gagné par Antibes »), never the score again; decorative parts hidden from assistive technology; no focus taken. |
| `-43` | Titles and messages through SYS-I18N (French and English); whether the French titles stay in English (« KILL! ») is decided on the mock-ups. |

## 4. Not in this draft

Illustrated assets (3D ball, hands and net, lightning, confetti), MATCH POINT, a « match lost » variant, effects inside the
Twitch picture, effects on the coach or capture screens, sounds for the result overlays (to decide with the mock-ups).

## 5. Motion reference (from the external prototype)

Durations scale every keyframe. Title: hidden to 15 %, from 2.5× and 12 px blur to 1× by 32 %, visible to about 70 %,
gone at 100 %. Badge: hidden to 34 %, rises 20 px into place by 48 %, visible to 78 %. Ring: 0.15× until about 19 %,
visible by 28 %, 2.5× at 65 %, 3.4× and gone at 100 %. Ball: from `(180px, −140px)` at 0.4× to the centre at 25 % (1.2×,
about 230° turned), gone by 35 %. Flash: peak at about 26 %, off by 31 %. Particles: 16 rays every 22.5° (24 every 15°
for SET WON and MATCH WON), up to 155–160 px, gone by about 75–80 %. SET POINT halo: pulses near 25 % and 55 %.
SET LOST title: a 12 px rise, no zoom. Restarting an animation on the same element resets it and starts it on the next
frame.

## 6. Delivery slices (when it is taken up)

1. C1: **built 2026-12-21** (`docs/specs/UI-SPECTATOR-CELEBRATIONS.md`): overlay layer and KILL / BLOCK / ACE, look B,
   « Anim. » check box. Requirements `-01` to `-13`, `-30` to `-33` and `-40` to `-43` of this draft are replaced there.
2. C2 (next): SET POINT, SET WON, SET LOST, MATCH WON (`-20` to `-23`, arbitration with the actions), with the set rules
   moved to a shared module; mock-ups in look B first.

## 7. Acceptance (to become tests)

Each action once for a new eligible event and never for an archive, a duplicate, a reconnect or an undo; durations
±100 ms; colours, titles and badges as above (first name only); SCORE mode never shows an action; 24–23, 24–24,
25–24 and 14–13 in the deciding set; SET LOST only when HOME loses; a match-ending ace shows MATCH WON only; two fast
events never stack; the score stays correct and visible; no horizontal scroll at 320 px; video keeps playing; reduced
motion and « Animations OFF » respected; screen reader message once.

## 8. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-21 | Aligned from the external v1.1 document; decisions D1 to D4 of the product owner. |
| 1.1 | 2026-12-21 | Back in `TO_DO/` (D1 changed); C1 built (D5 titles T3, D6 manga look B, D7 « Anim. » check box); this draft keeps C2. |
