/* VolleyLive voice capture — speech engine (UI-CAPTURE-VOICE): Vosk, a speech recogniser running in the page
   (vendor/vosk/vosk.js, WebAssembly) with the French small model (models/vosk-model-small-fr-0.22.tar.gz, 42 MB),
   limited to the words of the command grammar (VolleyVoiceCommand.GRAMMAR). Works offline once the model is in the
   browser cache; nothing leaves the device. The microphone is opened at each press and closed at its end.
   window.VolleyVoiceEngine:
     supported() · state { status: absent | loading | ready | failed, progress 0..1, error } · cached() → Promise<bool>
     load(onChange) → Promise · listen({ onReady, onPartial, onError }) → { finish() → Promise<{ text, confidence }>, cancel() }
   A test may define window.VolleyVoiceEngine before this file: it is then kept.
   Spec: docs/specs/UI-CAPTURE-VOICE.md. */
(function () {
  'use strict';
  if (window.VolleyVoiceEngine) return;
  var CONFIG = {
    scriptUrl: 'vendor/vosk/vosk.js',
    modelUrl: 'models/vosk-model-small-fr-0.22.tar.gz',
    modelBytes: 42155591, // progress when the server gives no length
    cacheName: 'volleylive-voice-model-v1', // kept by sw.js across versions
  };
  var state = { status: 'absent', progress: 0, error: '' },
    model = null,
    loading = null,
    audio = null;

  function AudioCtx() {
    return window.AudioContext || window.webkitAudioContext || null;
  }
  function supported() {
    return !!(
      window.WebAssembly &&
      window.Worker &&
      AudioCtx() &&
      navigator.mediaDevices &&
      navigator.mediaDevices.getUserMedia &&
      window.caches
    );
  }
  function cache() {
    return window.caches.open(CONFIG.cacheName);
  }
  function cached() {
    if (!window.caches) return Promise.resolve(false);
    return cache()
      .then(function (c) {
        return c.match(CONFIG.modelUrl);
      })
      .then(function (r) {
        return !!r;
      })
      .catch(function () {
        return false;
      });
  }
  // A file from the voice cache, else from the network (then kept in the cache), with download progress.
  function fetchCached(url, onProgress) {
    return cache().then(function (c) {
      return c.match(url).then(function (hit) {
        if (hit) return hit.blob();
        return fetch(url).then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          var total = Number(response.headers.get('Content-Length')) || CONFIG.modelBytes,
            got = 0,
            chunks = [];
          if (!response.body || !response.body.getReader)
            return response.blob().then(function (blob) {
              return c.put(url, new Response(blob)).then(function () {
                return blob;
              });
            });
          var reader = response.body.getReader();
          return (function pump() {
            return reader.read().then(function (part) {
              if (part.done) {
                var blob = new Blob(chunks);
                return c.put(url, new Response(blob)).then(function () {
                  return blob;
                });
              }
              chunks.push(part.value);
              got += part.value.length;
              if (onProgress) onProgress(Math.min(1, got / total));
              return pump();
            });
          })();
        });
      });
    });
  }
  function loadScript() {
    if (window.Vosk) return Promise.resolve();
    return fetchCached(CONFIG.scriptUrl).then(function (blob) {
      return new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = URL.createObjectURL(blob);
        s.onload = function () {
          resolve();
        };
        s.onerror = function () {
          reject(new Error('vosk.js'));
        };
        document.head.appendChild(s);
      });
    });
  }
  // Script and model once per page; later calls share the same promise.
  function load(onChange) {
    if (model) return Promise.resolve();
    if (loading) return loading;
    state.status = 'loading';
    state.progress = 0;
    state.error = '';
    if (onChange) onChange();
    loading = loadScript()
      .then(function () {
        return fetchCached(CONFIG.modelUrl, function (p) {
          state.progress = p * 0.9;
          if (onChange) onChange();
        });
      })
      .then(function (blob) {
        state.progress = 0.92;
        if (onChange) onChange();
        return window.Vosk.createModel(URL.createObjectURL(blob), -1);
      })
      .then(function (m) {
        model = m;
        state.status = 'ready';
        state.progress = 1;
        if (onChange) onChange();
      })
      .catch(function (error) {
        loading = null;
        state.status = 'failed';
        state.error = (error && error.message) || 'error';
        if (onChange) onChange();
        throw error;
      });
    return loading;
  }

  // Creates / resumes the audio context during a touch (iOS starts audio only from a gesture), so that a press made
  // later with the controller, which iOS may not count as a gesture, finds it running (UI-CAPTURE-VOICE-16).
  function prime() {
    var Ctx = AudioCtx();
    if (!Ctx) return;
    if (!audio) audio = new Ctx();
    if (audio.state === 'suspended') audio.resume();
  }
  // One press: microphone → recogniser, partial words while speaking, the final text at finish().
  function listen(h) {
    var Ctx = AudioCtx();
    if (!audio) audio = new Ctx();
    // Resumed during the press (iOS starts an audio context only from a gesture).
    if (audio.state === 'suspended') audio.resume();
    var grammar = JSON.stringify(window.VolleyVoiceCommand.GRAMMAR.concat(['[unk]'])),
      rec = new model.KaldiRecognizer(audio.sampleRate, grammar),
      texts = [],
      confidence = null,
      stream = null,
      source = null,
      node = null,
      live = true,
      waiting = null;
    rec.on('partialresult', function (m) {
      var p = m && m.result && m.result.partial;
      if (p && h.onPartial) h.onPartial(texts.concat([p]).join(' '));
    });
    // Word confidences: the lowest one is the confidence of the command (UI-CAPTURE-VOICE-06).
    rec.setWords(true);
    rec.on('result', function (m) {
      var text = m && m.result && m.result.text;
      if (text) texts.push(text);
      ((m && m.result && m.result.result) || []).forEach(function (w) {
        if (typeof w.conf === 'number') confidence = confidence == null ? w.conf : Math.min(confidence, w.conf);
      });
      if (waiting) {
        var done = waiting;
        waiting = null;
        done({ text: texts.join(' ').trim(), confidence: confidence });
      }
    });
    function closeAudio() {
      live = false;
      if (node) node.disconnect();
      if (source) source.disconnect();
      if (stream)
        stream.getTracks().forEach(function (track) {
          track.stop();
        });
      node = source = stream = null;
    }
    navigator.mediaDevices
      .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } })
      .then(function (s) {
        if (!live) {
          s.getTracks().forEach(function (track) {
            track.stop();
          });
          return;
        }
        stream = s;
        source = audio.createMediaStreamSource(s);
        node = audio.createScriptProcessor(4096, 1, 1);
        node.onaudioprocess = function (event) {
          if (!live) return;
          try {
            rec.acceptWaveform(event.inputBuffer);
          } catch (error) {
            // A dropped buffer only loses a fraction of a second.
          }
        };
        source.connect(node);
        node.connect(audio.destination);
        if (h.onReady) h.onReady();
      })
      .catch(function (error) {
        closeAudio();
        if (h.onError) h.onError(error && error.name === 'NotAllowedError' ? 'permission' : 'microphone');
      });
    return {
      finish: function () {
        closeAudio();
        return new Promise(function (resolve) {
          waiting = function (result) {
            rec.remove();
            resolve(result);
          };
          rec.retrieveFinalResult();
        });
      },
      cancel: function () {
        closeAudio();
        waiting = null;
        try {
          rec.remove();
        } catch (error) {
          // Already removed.
        }
      },
    };
  }

  window.VolleyVoiceEngine = {
    CONFIG: CONFIG,
    state: state,
    supported: supported,
    cached: cached,
    load: load,
    listen: listen,
    prime: prime,
  };
})();
