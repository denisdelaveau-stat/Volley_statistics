# UI-CAPTURE-VOICE — Capture screen: voice capture SPEECH (push-to-talk)

| Field | Value |
|---|---|
| Spec ID | `UI-CAPTURE-VOICE` |
| Status | Current |
| Version | 1.8 |
| Applies to | VolleyLive v1.28.0+ |
| Last review | 2026-11-30 |
| Source of truth | `js/voice-command.js` (`window.VolleyVoiceCommand`: grammar, normalisation, confidence decision), `js/voice-capture.js` (`window.VolleyVoiceCapture`: push-to-talk, recognition, states, messages, local log), `runtime-input.js` (mode SPEECH, `VLRuntimeInput.recordVoice`, shared result card), `runtime-input.css` (`.voice-*`) |
| Related specs | UI-CAPTURE (input modes, event, Undo), UI-CAPTURE-21 (controller and its result card), DOM-MATCH, SYS-DATA, SYS-I18N, SYS-SEC |

## 1. Purpose

A fast, hands-light way to record an action: the operator presses and holds the button, says one structured
command — player, action, result — and releases it; VolleyLive recognises, checks and records the same event as a
tap. It is not conversational: a fixed, short grammar that holds up courtside.

## 2. Scope

- In scope: the SPEECH mode (last capture tab), push-to-talk, the grammar and its French / English vocabulary, roster
  and action / result checks, confidence handling, the shared 2-second result card, errors, Undo, privacy, the local
  recognition log.
- Out of scope: conversational or free speech, several actions in one command, dictation of a whole rally, guessing a
  player, an audio confirmation sound, a remote recognition service of our own, recognition telemetry sent anywhere.

## 3. Definitions

- Command: « PLAYER ACTION RESULT », in this order, said while the button is held; or the single word « annule ».
- Player: a shirt number of the roster (0–99, digits or words: « 12 », « douze », « twelve »), or the opponent « A »
  (« A », « adversaire », « opponent »).
- Action: service (« service », « serve »), réception (« réception », « reception », « receive »), passe (« passe »,
  « set »), attaque (« attaque », « attack », « smash », « spike », « hit », « frappe »), block (« bloc », « block »,
  « contre »), défense (« défense », « defence », « defense », « dig »), relance (« relance », « free ball »).
- Result: the capture's three results — point (« point », « gagnant », « winner », « ace » for a serve only, « kill »
  for an attack or a block only), continue (« continue », « neutre », « en jeu », « positive », « parfaite »,
  « perfect », « bon », « good »), faute (« faute », « erreur », « error », « fault », « dehors », « out », « filet »).
- Confidence: the score the browser's recogniser gives to a transcript (0 to 1; some browsers give none).

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-CAPTURE-VOICE-01` | SPEECH is the fourth capture mode and the last tab (FOCUS · POKER · GAMEPAD · SPEECH), replacing BOARD; it shows « Dites : numéro · action · résultat » with examples, a large « 🎙 MAINTENIR POUR PARLER » surface that can be pressed without looking, the live words, the messages, and the usual footer (last event, « Remplacement », « Annuler »). | Product (replaces UI-CAPTURE-20) |
| `UI-CAPTURE-VOICE-02` | Recording starts on press (pointer down, or Space / Enter held): the surface shows « PATIENTEZ… » (amber) until the browser really hears, then « PARLEZ » (red), with a short vibration when haptics are on — a word said before is lost; it stops on release and the command is processed at once (« TRAITEMENT… »), without waiting for silence. A cancelled press (pointer cancel, the page hidden) stops the microphone and records nothing. | Push-to-talk |
| `UI-CAPTURE-VOICE-03` | Grammar: player, action, result in this order, all three required for a player; the opponent may say only a result that ends the rally (« A point », « A faute »), as in POKER. French and English words are both accepted whatever the interface language; the recognition language follows it (fr-FR / en-US). | Strict order |
| `UI-CAPTURE-VOICE-04` | Nothing is guessed: a number not in the roster gives « JOUEUR n ABSENT DE L'EFFECTIF »; a missing or unknown part gives « JOUEUR NON RECONNU », « ACTION NON RECONNUE » or « RÉSULTAT NON RECONNU » with the parts understood (« #12 · ATTAQUE · ? »); extra words give « COMMANDE TROP LONGUE »; nothing heard gives « AUCUNE COMMANDE ENTENDUE » with what the browser returned (« 0 résultat(s) · 2 relance(s) · erreur : no-speech · précédente interrompue : non »). No event is created. | No guess |
| `UI-CAPTURE-VOICE-05` | Action / result compatibility is the capture's: « point » only for service, attaque and block (« RÉSULTAT IMPOSSIBLE POUR CETTE ACTION » otherwise); « ace » only for a serve, « kill » only for an attack or a block. | UI-CAPTURE-02 |
| `UI-CAPTURE-VOICE-06` | Confidence (thresholds in `VolleyVoiceCommand.CONFIG`): a valid command with confidence ≥ 0.85, or without any confidence given, is recorded at once; 0.65–0.84, or valid only in a lower alternative of the recogniser, shows « #12 · ATTAQUE · POINT ? » with « CONFIRMER » / « RÉESSAYER » and records nothing until confirmed; < 0.65 gives « NON RECONNU ». | To be calibrated in real gyms |
| `UI-CAPTURE-VOICE-07` | A recorded command goes through the same commit as a tap (`VLRuntimeInput.recordVoice`): same canonical event, score, rotation, statistics, Coach and Spectator views, with `inputSource: "voice"` and `inputMode: "SPEECH"` as diagnostic fields only. | One event model |
| `UI-CAPTURE-VOICE-08` | After recording, the controller's result card (UI-CAPTURE-21) shows player, action and result for 2 000 ms — same component, layout, colours and progress bar. For a voice record it takes no tap: the next press starts at once, a newer record replaces the card and restarts its timer, and an outdated timer never hides a newer card. Its hint reads « ↶ Annuler en bas pour corriger ». | Shared component |
| `UI-CAPTURE-VOICE-09` | « Annuler » stays available during the card and removes the last event and its score through the usual path (UI-CAPTURE-10); the voice capture has no deletion of its own. | UI-CAPTURE-10 |
| `UI-CAPTURE-VOICE-10` | Privacy: the microphone is used only while the button is held — no background listening; no audio is kept; a refused microphone gives « MICRO REFUSÉ : autorisez le micro pour VolleyLive… »; a browser without speech recognition shows « Reconnaissance vocale indisponible sur ce navigateur : utilisez FOCUS, POKER ou GAMEPAD. » and the other modes stay available. | SYS-SEC |
| `UI-CAPTURE-VOICE-11` | Recognition is done by the browser (Web Speech API; on the iPad, Apple's dictation, which may need the network). Recognition runs are short (one phrase, continuous off: on iOS, after a continuous run Safari heard nothing) and start only during the press (iOS refuses a start outside the gesture): a run still going is aborted and the new one starts at once. During the press the microphone is also opened directly (`getUserMedia`, closed at the end of the press, nothing recorded from it): on iOS, after a first recognition, Safari's next runs otherwise heard only silence. A run that ends while the button is still held (Safari on iOS, sometimes at once) is restarted, up to 20 times, keeping the words already heard. The words heard are processed when the recogniser ends, or 0.9 s after the release when it never says so (Safari on iOS). With nothing heard 4 s after the release, or on an error with nothing heard, « SERVICE VOCAL INDISPONIBLE — réessayez ou utilisez un autre mode » with the browser's error code (« Code : network »); no partial event, never stuck in « TRAITEMENT… ». | Connectivity |
| `UI-CAPTURE-VOICE-12` | A local log of recognitions (`volleyCapture.voiceLog.v1`, the 200 latest): time, mode « VOICE », language, transcript, parsed player / action / result, confidence, decision, error, time from release to decision — never audio, never sent anywhere. | Tuning, no telemetry |
| `UI-CAPTURE-VOICE-13` | With haptics on (capture options), a short vibration on a record and a distinct pattern on a rejection. | Feedback |
| `UI-CAPTURE-VOICE-14` | The one-word command « annule » (« annuler », « undo », « cancel ») removes the last record through the usual Undo (UI-CAPTURE-10), hides the result card and shows « Dernière saisie annulée »; with nothing to undo, « RIEN À ANNULER ». Said with other words, it is not a command. The help line recalls it. | UI-CAPTURE-10 |

## 5. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| IDLE | « MAINTENIR POUR PARLER ». |
| LISTENING | « PATIENTEZ… » (amber) until the microphone hears, then « PARLEZ » (red); live words (« #12 · ATTAQUE · POINT »). |
| PROCESSING | « TRAITEMENT… », dashed surface; at most 4 s. |
| CONFIRMED | Event recorded, shared 2-second card. |
| AMBIGUOUS | « … ? » with « CONFIRMER » / « RÉESSAYER »; nothing recorded until confirmed. |
| ERROR | Short message in red, the parts understood; the next press retries. |
| Set over | « Set terminé : passez au set suivant. »; nothing recorded. |

## 6. Data

Writes capture events through `VolleyCapture.commit` (SYS-DATA 6.3) with `inputSource: "voice"`, `inputMode:
"SPEECH"`; the capture option `runtimeMode` may be `SPEECH`; the log `volleyCapture.voiceLog.v1` (SYS-DATA). No audio.

## 7. Interface

`#voiceCaptureView` inside `.runtime-speech-layout`: `[data-voice-ptt]` (`.listening`, `.processing`,
`aria-pressed`), `.voice-live`, `.voice-feedback` (`.voice-tokens`, `.voice-message.error`, `.voice-question`,
`[data-voice-confirm]`, `[data-voice-retry]`); result card `#runtimePadCard.runtime-pad-card-voice`.
`VolleyVoiceCommand.parse(text, { roster })`, `.decide(alternatives, { roster })`; `VolleyVoiceCapture.renderInline()`,
`.supported()`, `.getState()`; `VLRuntimeInput.recordVoice({ author, action, result })`, `.hideResultCard()`.

## 8. Accessibility and language

The button is a real button (keyboard: Space or Enter held), `aria-pressed` while listening; live words in a polite
region, errors in an alert region; texts `voice.*` (fr / en, SYS-I18N).

## 9. Acceptance and traceability

| Requirement | Verified by |
|---|---|
| `UI-CAPTURE-VOICE-01`, `-02`, `-07` to `-09` | `tests/capture/test_voice_capture.py::test_speech_is_the_last_tab_and_records_the_same_event_as_a_tap`; `tests/capture/test_runtime_input.py::test_runtime_options_are_available_and_persisted` |
| `UI-CAPTURE-VOICE-03` to `-05` | `tests/unit/voice-command.test.js` « numbers: digits and French / English words from 0 to 99 », « valid commands in French and English, opponent included », « errors: nothing is guessed »; `tests/capture/test_voice_capture.py::test_errors_create_no_event_and_say_why` |
| `UI-CAPTURE-VOICE-06` | `tests/unit/voice-command.test.js` « confidence: accept, confirm or reject; a lower alternative only asks for confirmation »; `tests/capture/test_voice_capture.py::test_doubtful_command_waits_for_confirmation_and_cancel_records_nothing` |
| `UI-CAPTURE-VOICE-02`, `-10`, `-12` | `tests/capture/test_voice_capture.py::test_doubtful_command_waits_for_confirmation_and_cancel_records_nothing`, `::test_errors_create_no_event_and_say_why`, `::test_without_speech_recognition_the_other_modes_stay_available` |
| `UI-CAPTURE-VOICE-14` | `tests/unit/voice-command.test.js` « one-word command « annule » undoes the last record; only alone »; `tests/capture/test_voice_capture.py::test_saying_annule_undoes_the_last_record` |
| `UI-CAPTURE-VOICE-11` | `tests/capture/test_voice_capture.py::test_safari_without_end_after_stop_still_records_what_was_heard`, `::test_a_run_ended_by_safari_while_held_is_restarted`, `::test_every_press_hears_with_short_runs_that_never_overlap`; manual on the iPad |
| `UI-CAPTURE-VOICE-13` | Manual: on the iPad, courtside, network off, haptics on; latency from release to card (target ≤ 500 ms, acceptable ≤ 1 s) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-30 | Working spec « VolleyLive Voice Sequence Capture Specification » (`docs/archive/superseded-specs/VolleyLive_Voice_Sequence_Capture_Spec.md`). |
| 1.1 | 2026-11-30 | Implemented and written on the spec template. Decisions: SPEECH replaces BOARD as the last tab; the capture's three results (point, continue, faute) with French / English words, spec words (KILL, ACE, PERFECT, FAULT…) mapped onto them; the opponent « A » included; one-word « annule » (`-14`); recognition by the browser (no service of our own); the controller's card shared and made non-blocking; recognition data kept only in a local log. |
| 1.2 | 2026-11-30 | `-11`: words heard are processed even when Safari (iOS) gives no end after the release; the error code is shown. |
| 1.3 | 2026-11-30 | `-11`: a run ended by Safari while the button is held restarts; `-04`: « AUCUNE COMMANDE ENTENDUE » shows what the browser returned. |
| 1.4 | 2026-11-30 | `-11`: one recogniser for the page (on iOS a second one heard nothing after the first command). |
| 1.5 | 2026-11-30 | `-11`: short runs that never overlap, a new recogniser per run (the shared recogniser of 1.4 still heard nothing on iOS after the first command). |
| 1.6 | 2026-11-30 | `-02`: « PATIENTEZ… » until the microphone hears, then « PARLEZ » (the first word was often lost). |
| 1.7 | 2026-11-30 | `-11`: a run starts only during the press, the previous one aborted at once. |
| 1.8 | 2026-11-30 | `-11`: the microphone is also opened during the press (iOS heard silence after the first recognition); the diagnostic shows the words heard and the timeline of the browser events. |
