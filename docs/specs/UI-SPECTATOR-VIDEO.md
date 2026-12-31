# UI-SPECTATOR-VIDEO — Spectator View: Twitch live video (short version)

| Field | Value |
|---|---|
| Spec ID | `UI-SPECTATOR-VIDEO` |
| Status | Current |
| Version | 1.7 |
| Applies to | VollEYes v1.28.0, branch `spectator_v2` |
| Last review | 2026-12-31 |
| Source of truth | `js/shared-video.js` (`normalizeChannel`, `channelOf`, `createDelay`, `playerUrl`), `js/spectator-video.js`, `css/spectator-video.css`, `js/spectator-wmn-view.js` (`playerName`, `refreshWmnText`), `js/sync-share.js` (section « VIDÉO EN DIRECT », `sendVideo`), `js/spectator-video-share.js`, `js/sync-share-view.js` (`video` of the answer), `supabase/migrations/009_match_video.sql` |
| Related specs | UI-SPECTATOR (shell), UI-SPECTATOR-SCORE, UI-SPECTATOR-TIMELINE, UI-SPECTATOR-GRAPH, UI-SPECTATOR-16 (What Matters Now), UI-LIBRARY (share sheet, `-21`), SYS-SEC, SYS-I18N. Full target with later phases: `Backlog/future-specs/UI-SPECTATOR-VIDEO.md` (draft) |

## 1. Purpose

A club films a match on its Twitch channel. The spectators watch the video inside the Spectator View, where it is the
main element of the page, and open the match data on demand. Twitch only delivers the video; the score, the events
and the statistics always come from the VollEYes match data, and the Spectator View works fully without video.

## 2. Scope

- In scope: the channel set by the scorer, the Twitch notice, the player, layout E « vidéo d'abord, données sur
  demande » (phone portrait and landscape, tablet, computer), the switch of the video, the delay of the score chosen
  on each device, the state when the page cannot embed Twitch.
- Out of scope (later phases, `Backlog/future-specs/UI-SPECTATOR-VIDEO.md`): the video HTTP API and central calibration
  (« POINT MAINTENANT »), online / offline detection of the channel (Twitch embed script), the Companion View,
  telemetry, other providers, Twitch chat.

## 3. Definitions

- Channel: the Twitch login of the channel (4 to 25 letters, digits or `_`, lower case), for example `club_44`.
- Video mode: the Spectator View with the player (layout E). Data-only mode: the Spectator View of UI-SPECTATOR, unchanged.
- Delay: the number of seconds each new match document waits on the device before it is shown, so that the score
  never shows a point before it is seen in the Twitch video (a Twitch live stream is a few seconds late).
- Presentation states: `DISABLED`, `CONSENT_REQUIRED`, `LIVE`, `ERROR` (`window.VolleySpectator.video.getState()`).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-SPECTATOR-VIDEO-01` | The channel is stored in the match object as `match.video = { provider: 'TWITCH', channel, consentConfirmedAt, consentTextVersion }` and travels to the spectators with the match (MATCH_CREATED / MATCH_UPDATED), so it works with a match link and a club link, needs no server change, and can be set or changed at any time, even during the match. | Decision 2026-12-16 |
| `UI-SPECTATOR-VIDEO-02` | The share sheet of a match (UI-LIBRARY-21, from the library or from the capture menu) has a section « VIDÉO EN DIRECT (FACULTATIF) » with « La vue Spectateur fonctionne sans vidéo. », the field « Nom ou adresse de la chaîne Twitch », the confirmation « Le club qui reçoit le match et les personnes filmées (les parents pour les mineurs) ont accepté que ce match soit filmé et diffusé. » (text version 2, `-24`), « ENREGISTRER LA VIDÉO » and, once saved, « Retirer la vidéo ». | Decision 2026-12-16 |
| `UI-SPECTATOR-VIDEO-03` | The field accepts a channel name, `twitch.tv/<name>` or `https://(www.|m.)twitch.tv/<name>`, saved as the lower-case channel name; anything else is refused with « Nom ou adresse de chaîne Twitch non valide. Exemple : volleyesclub » and nothing is saved. Without the confirmation ticked, nothing is saved (« Cochez la confirmation pour enregistrer la vidéo. »). | Product decision |
| `UI-SPECTATOR-VIDEO-04` | Only the device that records the match can set its video; on another device the section says « La vidéo se règle sur l’appareil qui enregistre ce match. ». Removing the video deletes `match.video` only; no match data or event changes. Since 1.2 the scorer's change is also written on the server (`-19`), where a trusted spectator may change it (`-18`); the last change wins. | SYS-SEC |
| `UI-SPECTATOR-VIDEO-05` | Without a channel in the match, nothing of this spec shows and the Spectator View is unchanged. | Optionality |
| `UI-SPECTATOR-VIDEO-06` | Nothing is requested from Twitch before the spectator accepts the notice « La vidéo est fournie par Twitch. En l’affichant, votre appareil communique avec Twitch. » with « AFFICHER LA VIDÉO »; the choice is kept on the device (`volleySpectator.video.consent`). « Pas maintenant » switches the video off for the browser session. | SYS-SEC-03 (privacy) |
| `UI-SPECTATOR-VIDEO-07` | The player is the official video-only Twitch embed, an `iframe` on `https://player.twitch.tv/?channel=<name>&parent=<host of the page>&autoplay=false` with a descriptive title and full screen allowed; no sound starts without a user action and nothing of VollEYes is placed over the player. | Twitch embed rules; WCAG 2.2 1.4.2 |
| `UI-SPECTATOR-VIDEO-08` | When the page has no web host (opened from a file), Twitch refuses the embed: the state is `ERROR`, the frame says « La vidéo ne peut pas s’afficher ici » with « Ouvrir sur Twitch ↗ » (`https://www.twitch.tv/<name>`, new tab, `noopener noreferrer`), and the score is shown without delay. | Twitch `parent` rule |
| `UI-SPECTATOR-VIDEO-09` | Layout E, video mode: the tabs bar is hidden; in order come the score line (teams, points, set and sets), the video, a row with the delay pill and the switch « ✕ VIDÉO », the card « DERNIER POINT » (winning team, action and player number for a HOME point, score), then the switches TIMELINE, MOMENTUM and GRAPH. | Mock-ups 2026-12-16, variant E |
| `UI-SPECTATOR-VIDEO-10` | The panels are closed at the start; each switch opens or closes its panel under the video (several may be open): TIMELINE is the timeline, MOMENTUM the « MOMENTUM ACTUEL » card alone, GRAPH the score and fault evolution; the set bar comes with the open panels. The choice lasts for the browser session (`volleySpectator.video.panels`). | Variant E |
| `UI-SPECTATOR-VIDEO-11` | Phone and tablet in portrait: the video goes from one edge of the screen to the other, 16:9. Phone in landscape: the header is hidden, the video is on the left and a column on the right holds the score, the delay pill, the switch, the last point and the three switches. Computer (from 1024 px wide): the video almost full width under the header; with a panel open, the video takes about 65 % and the panels a column on the right that scrolls by itself. Where the header already shows the score (from 1100 px in landscape), the score line is not repeated. No horizontal scroll. | Variant E |
| `UI-SPECTATOR-VIDEO-12` | The switch of the video is never in the header (its room is the brand's on a phone): « ✕ VIDÉO » next to the delay pill while the video is on, « ▶ VIDÉO » at the end of the set bar while it is off. Switching off gives back the usual Spectator View with the tab chosen before, the set bar and the panels in their place. | Decision 2026-12-16 |
| `UI-SPECTATOR-VIDEO-13` | While the player is shown, each new match document waits the delay before it is shown (score, timeline, graph, momentum, What Matters Now and effects alike), in arrival order; the first document is shown at once. The default delay is 6 s, from 0 to 30 s, kept on the device (`volleySpectator.video.delay`). With 0 s, without the player, or when the video is switched off, nothing waits and what waited is shown at once. | Decision 2026-12-16 (6 s) |
| `UI-SPECTATOR-VIDEO-14` | The yellow pill « ⏱ Score −N s » opens the sheet « LE SCORE ATTEND LA VIDÉO » with an explanation, « −1 s » / « +1 s », the value, the hint « Le score arrive avant le point ? Ajoutez du retard. Il arrive après ? Retirez-en. De 0 à 30 s, retenu sur cet appareil. », « OK » and « 0 s (sans attente) ». The sheet sits under the pill, never over the player. | Mock-ups 2026-12-16 |
| `UI-SPECTATOR-VIDEO-16` | In the video view the timeline fits the width it is given (the column on the right on a computer, from about 330 px; the full width under the video in portrait and in phone landscape) instead of its own 1100 px layout (UI-SPECTATOR-TIMELINE geometry): each row is « HOME card | score | AWAY marker » with no sideways scroll and nothing cut at either edge; a HOME card shows the player number (30 px circle) above the action, without the player name and without the position; no lead bars or connectors (the score pill says the lead); the spine stops at the title; the filter bar is compact (96 px controls). Without the video the timeline is unchanged. | Defect « timeline rognée » (Backlog/RELEASE-1.0 §6); user decision 2026-12-17 |
| `UI-SPECTATOR-VIDEO-17` | No player name in the video view: the « DERNIER POINT » card gives the number (`-09`), the timeline the number above the action (`-16`), and the What Matters Now card names a HOME player « #n » only (« #12 : 4 points sur ses 4 dernières attaques saisies. »). Switching the video on or off rebuilds the shown card at once: « #n Nom » comes back without the video (UI-SPECTATOR-NOW-68). | User decision 2026-12-17 |
| `UI-SPECTATOR-VIDEO-15` | `window.VolleySpectator.video` gives `getState()`, `getChannelName()`, `getDelaySeconds()` and `waiting()` (documents waiting). | Testability |
| `UI-SPECTATOR-VIDEO-18` | **Trusted spectator.** Besides the staff of the club (SCORER, COACH, ADMIN), a trusted spectator may set, change or remove the video of a match: an account (not an anonymous session), signed in, subscribed to the club and following the team of the match (a followable team, SYS-SHARE-40). A match without a team can only get its video from the staff. Anybody else, a link holder without an account included, only reads it. The server checks it at every call (`can_set_match_video`): a spectator who stops following loses the right. | User decision 2026-12-17 |
| `UI-SPECTATOR-VIDEO-19` | The channel is kept on the server (`matches.video`, written only by `set_match_video`). Once the server has one, the readers (`shared_match`, `shared_club_match`, `supporter_match`) send `video` (null when removed) and it replaces the channel of the match object; before, the match object decides (`-01`). The last change wins, whoever made it; a change of the video alone shows the match again. The server keeps who made the last change and when; a link holder never receives it. | Decision 2026-12-17 |
| `UI-SPECTATOR-VIDEO-20` | For a trusted spectator, a match without video shows « ＋ VIDÉO » at the end of the set bar (where « ▶ VIDÉO » goes once there is a channel) and, while the match is live, the invitation « 🎥 Vous filmez ce match sur Twitch ? Ajoutez votre vidéo pour tous les spectateurs. » with « AJOUTER LA VIDÉO », under the set bar; ✕ closes the invitation for the browser session (`volleySpectator.video.inviteOff`), the button stays. Nothing of it shows to other spectators (no help line). | Mock-ups 2026-12-17, A + B, X |
| `UI-SPECTATOR-VIDEO-21` | Both open the bottom sheet « AJOUTER LA VIDÉO DU MATCH »: « ● Connecté : <name> · supporter de <team> » (staff: « ● Connecté : <name> · <team> »), « Vous filmez ce match en direct sur Twitch ? Tous les spectateurs de ce match verront votre vidéo. », the field « Nom ou adresse de la chaîne Twitch » (`-03`), the same confirmation as `-02`, « Le club qui reçoit le match et les personnes filmées (les parents pour les mineurs) ont accepté que ce match soit filmé et diffusé. », « Si une vidéo est déjà affichée, la vôtre la remplace. », ENREGISTRER and Annuler. Nothing is sent without a valid channel (« … non valide ») and the confirmation (« Cochez la confirmation … »); the server checks both again (`INVALID_CHANNEL`, `CONSENT_REQUIRED`). | Mock-ups 2026-12-17 |
| `UI-SPECTATOR-VIDEO-22` | With a video, the sheet of the delay pill (`-14`) ends with « Changer la chaîne Twitch › » for a trusted spectator; it opens « CHANGER LA VIDÉO DU MATCH », filled with the channel, with « Ajoutée par <name> à <HH:MM>. » and « Retirer la vidéo ». The new channel reaches every spectator with the next read. | Mock-ups 2026-12-17 |
| `UI-SPECTATOR-VIDEO-24` | **Version of the filming authorization** (decision 2026-12-21, privacy review item 7). The staff (`-02`) and the trusted spectator (`-21`) tick the same text, version 2 (`VolleyVideo.CONSENT_VERSION`; version 1 was « Je confirme que le club a l’autorisation… » / « J’ai l’autorisation… »). The version goes with the channel: in the match object (`consentTextVersion`, `-01`) and to the server (`set_match_video(…, p_consent_version)`, kept in `matches.video_consent_version`, migration 016; null when the video is removed or was set by an application before 016). A new wording bumps the version. | SYS-SHARE-26 |
| `UI-SPECTATOR-VIDEO-23` | Errors stay in the sheet: « Vous ne pouvez plus modifier la vidéo de ce match. » (right lost), « La vidéo n’a pas pu être enregistrée. Vérifiez la connexion et réessayez. » (network). In the share sheet of the scorer, a failure on the server says « Vidéo enregistrée sur cet appareil, mais pas encore sur le serveur : réessayez quand la connexion revient. » | Robustness |

## 5. States, errors and edge cases

| Case | Behaviour |
|---|---|
| No channel | `DISABLED`, Spectator View unchanged (`-05`). |
| Channel, notice not accepted | `CONSENT_REQUIRED`: notice in place of the video, data reachable through the switches (`-06`). |
| « Pas maintenant » or « ✕ VIDÉO » | Video off for the session; « ▶ VIDÉO » in the set bar brings it back (`-12`). |
| Page opened from a file | `ERROR` with a link to Twitch (`-08`). |
| Channel offline | The Twitch player shows its own offline screen; the score keeps its delay (detection: later phase). |
| Channel changed or removed during the match | Read with the next document: the player changes or the video goes. |

## 6. Data

- In the match object: `video` (`-01`), not read by the statistics.
- On the server (migration 009): `matches.video`, `video_set_at`, `video_set_by`; functions `match_video_rights(match)`
  (`canSet`, `me`, `as`, `team`, `video`, `setAt`, `setBy`) and `set_match_video(match, channel, consent)`.
- On the spectator device: `volleySpectator.video.inviteOff` (`sessionStorage`).
- On the spectator device: `volleySpectator.video.consent` (`localStorage`, « 1 »), `volleySpectator.video.delay`
  (`localStorage`, seconds), `volleySpectator.video.off` and `volleySpectator.video.panels` (`sessionStorage`).

## 7. Interface

Elements: `#videoStage` (`data-video-state`, class `panels-open`), `#videoScore`, `#videoFrame`, `#videoConsent`,
`#videoNotNow`, `#videoOpenTwitch`, `.video-tools`, `#videoDelay`, `#videoToggle`, `#videoLast`,
`[data-video-panel="timeline|momentum|graph"]` (`aria-pressed`), `#videoWmn`, `#videoPanels`, `#videoDelaySheet`;
body class `video-on`. Share sheet: `.share-video`, `[data-share-video-input]`, `[data-share-video-consent]`,
`[data-share-video-save]`, `[data-share-video-remove]`, `.share-video-msg`.

Trusted spectator: `#videoAdd`, `#videoInvite` (`#videoInviteGo`, `#videoInviteClose`), `#videoChange`, the dialog
`#videoShareSheet` (`#videoShareInput`, `#videoShareConsent`, `#videoShareSave`, `#videoShareCancel`, `#videoShareRemove`,
`.video-share-msg`); `window.VolleySpectatorVideoShare.setMatch(serverMatchId)`, called by `js/spectator-share.js`.

## 8. Accessibility and language

Every control is a button of at least 44 px high (the pills 32 px, with an `aria-label`); the switches expose
`aria-pressed`; the last point is a polite live region; the iframe has a title naming the channel. Texts come from
`spectator.video.*` and `share.video.*` in French and English; TIMELINE, MOMENTUM and GRAPH stay in English (SYS-I18N-08).

## 9. Acceptance and traceability

| Requirement | Test |
|---|---|
| `UI-SPECTATOR-VIDEO-01`, `-02`, `-03` | `tests/library/test_share_links.py::test_the_share_sheet_sets_and_removes_the_twitch_channel_of_the_recorded_match`; `tests/unit/shared-video.test.js` « a channel name or a twitch.tv address gives the lower-case channel name », « anything else is refused with an empty name », « the channel is read from match.video of the document » |
| `UI-SPECTATOR-VIDEO-04` | `tests/library/test_share_links.py::test_another_device_cannot_set_the_video`, `::test_the_share_sheet_sets_and_removes_the_twitch_channel_of_the_recorded_match` |
| `UI-SPECTATOR-VIDEO-05` | `tests/spectator/test_video.py::test_without_a_channel_the_spectator_view_is_unchanged` |
| `UI-SPECTATOR-VIDEO-06`, `-07` | `tests/spectator/test_video.py::test_nothing_is_asked_from_twitch_before_the_notice_is_accepted`; `tests/unit/shared-video.test.js` « the player address carries the channel, the parent host and no autoplay » |
| `UI-SPECTATOR-VIDEO-08` | `tests/spectator/test_video.py::test_from_a_file_the_video_is_unavailable_with_a_link_to_twitch` |
| `UI-SPECTATOR-VIDEO-09`, `-10` | `tests/spectator/test_video.py::test_iphone_13_portrait_score_video_last_point_and_closed_panels` |
| `UI-SPECTATOR-VIDEO-11` | `tests/spectator/test_video.py::test_iphone_13_portrait_score_video_last_point_and_closed_panels`, `::test_iphone_13_landscape_video_on_the_left_column_on_the_right`, `::test_computer_video_almost_full_width_then_about_65_percent_with_a_panel` |
| `UI-SPECTATOR-VIDEO-12` | `tests/spectator/test_video.py::test_not_now_gives_the_usual_view_and_the_video_switch_brings_it_back` |
| `UI-SPECTATOR-VIDEO-18`, `-19` | `supabase/tests/database/009_match_video.test.sql` (pgTAP, 21 checks, run by the owner or the TEST_SYS database job); `tests/unit/sync-share-view.test.js` « the video of the server replaces the channel of the match object … » |
| `UI-SPECTATOR-VIDEO-20` to `-23` | `tests/spectator/test_video_share.py` (6 tests, iPhone 13, stand-in account and server) |
| `UI-SPECTATOR-VIDEO-24` | pgTAP `016_video_consent_version.test.sql` (8 checks); `tests/spectator/test_video_share.py` (version 2 sent); `tests/library/test_share_links.py` (`consentTextVersion` 2) |
| `UI-SPECTATOR-VIDEO-16`, `-17` | `tests/spectator/test_video.py::test_video_timeline_fits_its_column_with_a_long_set` (computer 1440 and 1024 px, iPhone 13 portrait and landscape), `::test_computer_video_almost_full_width_then_about_65_percent_with_a_panel` |
| `UI-SPECTATOR-VIDEO-13`, `-14`, `-15` | `tests/spectator/test_video.py::test_the_score_waits_the_delay_and_the_pill_changes_it`; `tests/unit/shared-video.test.js` « the first document shows at once, the next ones wait the delay », « documents keep their order and a late check shows only the latest due », « with no delay nothing waits; changing the delay applies to what waits », « the delay stays between 0 and 30 s, 6 s when unreadable » |
| Real Twitch channel on a real match | Manual check on GitHub Pages: player, delay felt right, iPhone 13 portrait and landscape (not automated: Twitch is never called by the tests). |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-12-16 | Short version built: channel in the match object, Twitch notice, layout E, delay per device (6 s by default). |
| 1.1 | 2026-12-17 | The timeline fits its column in the video view (`-16`, the clipped timeline on a computer); no player name in the video view (`-17`). Build 469. |
| 1.2 | 2026-12-17 | Trusted spectator (`-18`): the channel kept on the server, last change wins (`-19`, migration 009); « ＋ VIDÉO » and the invitation (`-20`), the sheet (`-21`), changing or removing from the delay sheet (`-22`), errors (`-23`); `-04` amended. |
| 1.3 | 2026-12-21 | Audit lot D: What Matters Now is specified by UI-SPECTATOR-16 (its draft was removed). |
| 1.4 | 2026-12-21 | One filming authorization text for the staff and the trusted spectator, version 2, kept by the server (`-02`, `-21`, new `-24`, migration 016). |
| 1.5 | 2026-12-27 | Lot C review (audit 2026-12-27): only paths of the backlog in comments. No requirement changes. |
| 1.6 | 2026-12-28 | Video view keeps no name: the new first-name line of the timeline card is hidden there too (VIDEO-16 unchanged). |
| 1.7 | 2026-12-31 | Twitch example channel « volleyesclub » (was volleyliveclub), after the VollEYes rename (UI-SPECTATOR-VIDEO-03) |
