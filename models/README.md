# Speech model

`vosk-model-small-fr-0.22.tar.gz` is the French small model of Vosk (Alpha Cephei,
<https://alphacephei.com/vosk/models>, file `vosk-model-small-fr-0.22.zip`), repackaged unchanged as a gzipped tar
archive for vosk-browser. Licence: Apache License 2.0 (<https://www.apache.org/licenses/LICENSE-2.0>).

The archive is not kept in the repository (audit lot F, 2026-12-27): it is the asset of the GitHub release
`voice-model-fr-0.22`. `python tools/fetch_voice_model.py` downloads it here and checks its SHA-256; the Pages
deployment does the same, so the site serves it from its own origin.

Downloaded by the app at the first use of the SPEECH capture mode, then kept in the browser cache for offline use
(docs/specs/UI-CAPTURE-VOICE.md).
