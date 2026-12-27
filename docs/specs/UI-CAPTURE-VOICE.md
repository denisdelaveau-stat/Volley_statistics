# UI-CAPTURE-VOICE — Capture screen: voice capture SPEECH (push-to-talk)

| Field | Value |
|---|---|
| Spec ID | `UI-CAPTURE-VOICE` |
| Status | Current |
| Version | 1.14 |
| Applies to | Volley Horizon v1.28.0+ |
| Last review | 2026-12-27 |
| Source of truth | `js/voice-command.js` (`window.VolleyVoiceCommand`: grammar, word list, normalisation, confidence decision), `js/voice-engine.js` (`window.VolleyVoiceEngine`: Vosk engine, model download and cache, microphone per press), `vendor/vosk/vosk.js` (vosk-browser 0.0.8), `models/vosk-model-small-fr-0.22.tar.gz` (Vosk French small model, fetched from the release `voice-model-fr-0.22` by `tools/fetch_voice_model.py`), `js/voice-capture.js`, `js/voice-test.js` (Settings: recognition test, controller buttons) (`window.VolleyVoiceCapture`: push-to-talk, recognition, states, messages, local log), `runtime-input.js` (mode SPEECH, `VLRuntimeInput.recordVoice`, shared result card), `runtime-input.css` (`.voice-*`) |
| Related specs | UI-CAPTURE (input modes, event, Undo), UI-CAPTURE-21 (controller and its result card), DOM-MATCH, SYS-DATA, SYS-I18N, SYS-SEC |

## 1. Purpose

A fast, hands-light way to record an action: the operator presses and holds the button, says one structured
command — player, action, result — and releases it; Volley Horizon recognises, checks and records the same event as a
tap. It is not conversational: a fixed, short grammar that holds up courtside.

## 2. Scope

- In scope: the SPEECH mode (last capture tab), push-to-talk, the grammar and its French / English vocabulary, roster
  and action / result checks, confidence handling, the shared 2-second result card, errors, Undo, privacy, the local
  recognition log.
- Out of scope: conversational or free speech, several actions in one command, dictation of a whole rally, guessing a
  player, an audio confirmation sound, a remote recognition service, recognition telemetry sent anywhere, English
  speech (the model is French; English words are understood in the grammar only).

## 3. Definitions

- Command: « PLAYER ACTION RESULT », in this order, said while the button is held; or the single word « annulez ».
- Player: a shirt number of the roster (0–99, digits or words: « 12 », « douze », « twelve »), or the opponent « A »
  (« A », « adversaire », « opponent »).
- Action: service (« service », « serve »), réception (« réception », « reception », « receive »), passe (« passez »,
  « set »), attaque (« attaque », « attack », « smash », « spike », « hit », « frappe »), block (« bloc », « block »,
  « contre »), défense (« défense », « defence », « defense », « dig »), relance (« relance », « free ball »).
- Result: the capture's three results — point (« point », « gagnant », « winner », « ace » for a serve only, « kill »
  for an attack or a block only), continue (« continuez », « neutre », « en jeu », « positive », « parfaite »,
  « perfect », « bon », « good »), faute (« faute », « erreur », « error », « fault », « dehors », « out », « filet »).
- Grades (UI-CAPTURE-23): serve « ace », « bon », « moyen » (« average »), « faute »; reception « bonne » (« bon »),
  « moyenne » or « mauvaise » (« poor »), « perdu » (« lost ») or « faute ». « continuez » is refused for a serve or a
  reception, and a grade word is refused for another action.
- Confidence: the lowest word confidence the engine gives for the command (0 to 1).
- Engine: Vosk, a speech recogniser running in the page (WebAssembly), with the French small model of Alpha Cephei (Apache 2.0), limited to the command words; no network once the model is downloaded.

## 4. Requirements

| ID | Requirement | Rule / source |
|---|---|---|
| `UI-CAPTURE-VOICE-01` | SPEECH is the third capture mode and the last tab (FOCUS · POKER · SPEECH), replacing BOARD; it shows « Dites : numéro · action · résultat » with examples, a large « 🎙 MAINTENIR POUR PARLER » surface that can be pressed without looking, the live words, the messages, and the usual footer (last event, « Remplacement », « Annuler »). | Product (replaces UI-CAPTURE-20) |
| `UI-CAPTURE-VOICE-02` | Recording starts on press (pointer down, or Space / Enter held): the surface shows « PATIENTEZ… » (amber) until the microphone really hears, then « PARLEZ » (red), with a short vibration when haptics are on — a word said before is lost; it stops on release and the command is processed at once (« TRAITEMENT… »), without waiting for silence. A cancelled press (pointer cancel, the page hidden) stops the microphone and records nothing. | Push-to-talk |
| `UI-CAPTURE-VOICE-03` | Grammar: player, action, result in this order, all three required for a player; the serve and the reception take their grades instead of « continuez »; the opponent may say only a result that ends the rally (« A point », « A faute »), as in POKER. The engine hears French words only, among the command words (`VolleyVoiceCommand.GRAMMAR`: numbers 0–99 in words, actions, results, « A » / « adversaire », « annulez »); the parser also accepts the English words of the vocabulary. | Strict order |
| `UI-CAPTURE-VOICE-04` | Nothing is guessed: a number not in the roster gives « JOUEUR n ABSENT DE L'EFFECTIF »; a missing or unknown part gives « JOUEUR NON RECONNU », « ACTION NON RECONNUE » or « RÉSULTAT NON RECONNU » with the parts understood (« #12 · ATTAQUE · ? »); extra words give « COMMANDE TROP LONGUE »; nothing heard gives « AUCUNE COMMANDE ENTENDUE » with what the browser returned (« 0 résultat(s) · 2 relance(s) · erreur : no-speech · précédente interrompue : non »). No event is created. | No guess |
| `UI-CAPTURE-VOICE-05` | Action / result compatibility is the capture's: « point » only for service, attaque and block (« RÉSULTAT IMPOSSIBLE POUR CETTE ACTION » otherwise); « ace » only for a serve, « kill » only for an attack or a block; « continuez » not for a serve or a reception, whose grade is recorded as the quality of the event (UI-CAPTURE-23). | UI-CAPTURE-02 |
| `UI-CAPTURE-VOICE-06` | Confidence (thresholds in `VolleyVoiceCommand.CONFIG`): the confidence of a command is its lowest word confidence; a valid command with confidence ≥ 0.85, or without any confidence given, is recorded at once; 0.65–0.84 shows « #12 · ATTAQUE · POINT ? » with « CONFIRMER » / « RÉESSAYER » and records nothing until confirmed; < 0.65 gives « NON RECONNU ». | To be calibrated in real gyms |
| `UI-CAPTURE-VOICE-07` | A recorded command goes through the same commit as a tap (`VLRuntimeInput.recordVoice`): same canonical event, score, rotation, statistics, Coach and Spectator views, with `inputSource: "voice"` and `inputMode: "SPEECH"` as diagnostic fields only. | One event model |
| `UI-CAPTURE-VOICE-08` | After recording, the controller's result card (UI-CAPTURE-21) shows player, action and result for 2 000 ms — same component, layout, colours and progress bar. For a voice record it takes no tap: the next press starts at once, a newer record replaces the card and restarts its timer, and an outdated timer never hides a newer card. Its hint reads « ↶ Annuler en bas pour corriger ». | Shared component |
| `UI-CAPTURE-VOICE-09` | « Annuler » stays available during the card and removes the last event and its score through the usual path (UI-CAPTURE-10); the voice capture has no deletion of its own. | UI-CAPTURE-10 |
| `UI-CAPTURE-VOICE-10` | Privacy: the microphone is opened at each press and closed at its release — no background listening; the audio is recognised in the page and never kept or sent; a refused microphone gives « MICRO REFUSÉ : autorisez le micro pour Volley Horizon… »; a browser without WebAssembly, microphone access or the Cache API shows « Saisie vocale indisponible sur ce navigateur : utilisez FOCUS, POKER ou GAMEPAD. » and the other modes stay available. | SYS-SEC |
| `UI-CAPTURE-VOICE-11` | Recognition runs in the page with Vosk (1.9: the browser's Web Speech recognition heard only the first command per page on iOS). At each press the microphone is opened (getUserMedia) and its sound fed to a recogniser limited to the command words; partial words are shown while speaking; at the release the final text comes in about 0.1 s. Without it 4 s after the release, « SERVICE VOCAL INDISPONIBLE — réessayez ou utilisez un autre mode »; no partial event, never stuck in « TRAITEMENT… ». The diagnostic under an error gives the words heard and the timeline of the press (« ready 22 · release 2300 · final 2410 »). | Every press works, offline |
| `UI-CAPTURE-VOICE-12` | A local log of recognitions (`volleyCapture.voiceLog.v1`, the 200 latest): time, mode « VOICE », language, transcript, parsed player / action / result, confidence, decision, error, time from release to decision — never audio, never sent anywhere. | Tuning, no telemetry |
| `UI-CAPTURE-VOICE-13` | With haptics on (capture options), a short vibration on a record and a distinct pattern on a rejection. | Feedback |
| `UI-CAPTURE-VOICE-14` | The one-word command « annulez » (« annuler », « undo », « cancel ») removes the last record through the usual Undo (UI-CAPTURE-10), hides the result card and shows « Dernière saisie annulée »; with nothing to undo, « RIEN À ANNULER ». Said with other words, it is not a command. The help line recalls it. | UI-CAPTURE-10 |
| `UI-CAPTURE-VOICE-15` | Model: at the first use of SPEECH, « La saisie vocale fonctionne sans réseau, avec un modèle de reconnaissance français à télécharger une seule fois (42 Mo). Rien ne quitte l'appareil. » and « TÉLÉCHARGER LE MODÈLE VOCAL »; nothing is downloaded without this tap. Progress « Chargement du modèle vocal… n % »; the engine and the model are kept in their own browser cache (`volleylive-voice-model-v1`, kept by the service worker across versions), so later openings load them at once, offline; a failure shows « RÉESSAYER LE TÉLÉCHARGEMENT ». The push-to-talk button appears once the model is ready. | Offline, consent to a 42 MB download |
| `UI-CAPTURE-VOICE-16` | Controller (Gamepad API) in SPEECH: the talk button (R2 unless changed in Settings) held = push-to-talk (press starts the listening, release sends the command), the undo button (L2 unless changed) = undo the last record like « annulez », or cancel the listening when pressed while R2 is held; the controller line reads « 🎮 Manette connectée · R2 maintenu : parler · L2 : annuler la dernière saisie » (no « Passer en FOCUS » notice). Any touch on the screen in SPEECH starts the audio, so a controller press works even where the browser does not count it as a gesture. | UI-CAPTURE-21 |
| `UI-CAPTURE-VOICE-17` | Settings, card « Reconnaissance vocale (SPEECH) »: « TESTER LA RECONNAISSANCE VOCALE » opens a test of 35 words — the numbers 1 to 25, then SERVICE, RÉCEPTION, PASSE, ATTAQUE, BLOC, DÉFENSE, RELANCE, then POINT, CONTINUE, FAUTE. Each step shows what to say (« 12 », « douze »); hold the button (or the talk button of the controller) and say it: right (exactly that number, action or result, a synonym counts) → « ✓ Bon : « … » » and the next step 0.7 s later; wrong → « ✕ Entendu « … » — redites « … » », same step; « Passer » skips it. The summary gives the words recognised at the first try and, for the others, the tries and the words heard; « RECOMMENCER », « Fermer ». Uses the same engine and model as SPEECH (download proposed when absent); nothing is recorded in a match. The card also chooses the two controller buttons: « Manette — parler (maintenir) » and « Manette — annuler la dernière saisie », each with « CHANGER » then the button pressed on the controller within 10 s (stored in `volleyCapture.voicePad.v1`; choosing the other one's button swaps them). | Tuning, per user |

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
| `UI-CAPTURE-VOICE-02`, `-10`, `-12` | `tests/capture/test_voice_capture.py::test_doubtful_command_waits_for_confirmation_and_cancel_records_nothing`, `::test_errors_create_no_event_and_say_why`, `::test_without_voice_support_the_other_modes_stay_available` |
| `UI-CAPTURE-VOICE-14` | `tests/unit/voice-command.test.js` « one-word command « annule » undoes the last record; only alone »; `tests/capture/test_voice_capture.py::test_saying_annule_undoes_the_last_record` |
| `UI-CAPTURE-VOICE-16` | `tests/capture/test_voice_capture.py::test_controller_r2_talks_while_held_and_l2_undoes`, `::test_chosen_controller_button_talks_in_speech`; manual on the iPad with the controller |
| `UI-CAPTURE-VOICE-17` | `tests/capture/test_voice_capture.py::test_settings_recognition_test_asks_each_word_and_moves_on_when_right`, `::test_settings_choose_the_controller_buttons_for_talk_and_undo` |
| `UI-CAPTURE-VOICE-11`, `-15` | `tests/capture/test_voice_capture.py::test_speech_is_the_last_tab_and_records_the_same_event_as_a_tap`, `::test_slow_engine_gives_service_unavailable_with_the_timeline`, `::test_the_model_is_downloaded_once_then_loaded_by_itself`; manual on the iPad (end to end with the real engine checked in Chromium with a synthetic voice: three commands in a row recorded) |
| `UI-CAPTURE-VOICE-13` | Manual: on the iPad, courtside, network off, haptics on; latency from release to card (target ≤ 500 ms, acceptable ≤ 1 s) |

## 10. History

| Version | Date | Change |
|---|---|---|
| 1.0 | 2026-11-30 | Working spec « Volley Horizon Voice Sequence Capture Specification » (`docs/archive/superseded-specs/VolleyLive_Voice_Sequence_Capture_Spec.md`). |
| 1.1 | 2026-11-30 | Implemented and written on the spec template. Decisions: SPEECH replaces BOARD as the last tab; the capture's three results (point, continue, faute) with French / English words, spec words (KILL, ACE, PERFECT, FAULT…) mapped onto them; the opponent « A » included; one-word « annulez » (`-14`); recognition by the browser (no service of our own); the controller's card shared and made non-blocking; recognition data kept only in a local log. |
| 1.2 | 2026-11-30 | `-11`: words heard are processed even when Safari (iOS) gives no end after the release; the error code is shown. |
| 1.3 | 2026-11-30 | `-11`: a run ended by Safari while the button is held restarts; `-04`: « AUCUNE COMMANDE ENTENDUE » shows what the browser returned. |
| 1.4 | 2026-11-30 | `-11`: one recogniser for the page (on iOS a second one heard nothing after the first command). |
| 1.5 | 2026-11-30 | `-11`: short runs that never overlap, a new recogniser per run (the shared recogniser of 1.4 still heard nothing on iOS after the first command). |
| 1.6 | 2026-11-30 | `-02`: « PATIENTEZ… » until the microphone hears, then « PARLEZ » (the first word was often lost). |
| 1.7 | 2026-11-30 | `-11`: a run starts only during the press, the previous one aborted at once. |
| 1.8 | 2026-11-30 | `-11`: the microphone is also opened during the press (iOS heard silence after the first recognition); the diagnostic shows the words heard and the timeline of the browser events. |
| 1.9 | 2026-11-30 | Engine changed to Vosk in the page (`-11`, `-15`): the Web Speech recognition of Safari on iOS heard only the first command of a page (diagnostic of 1.5 to 1.8: audio started, then silence). French model downloaded once, offline, grammar limited to the command words, word confidences. |
| 1.10 | 2026-11-30 | Controller: R2 held to talk, L2 to undo (`-16`). |
| 1.11 | 2026-11-30 | Settings: recognition test of 35 words and choice of the two controller buttons (`-17`). |
| 1.12 | 2026-12-11 | Words of the serve and reception grades (section 3, `-03`, `-05`). |
| 1.13 | 2026-12-23 | Passe 1.0 saisie (S07): SPEECH is the third tab, GAMEPAD removed (`-01`). |
| 1.14 | 2026-12-27 | The model file is fetched from the release voice-model-fr-0.22 (tools/fetch_voice_model.py), same path models/ for the app: no change of behaviour. |
