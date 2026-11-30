/* VolleyLive voice capture, mode SPEECH (UI-CAPTURE-VOICE): press and hold, say « number · action · result »,
   release. The browser's speech recognition (Web Speech API: on the iPad, Apple's dictation service) turns the words
   into text only while the button is held; js/voice-command.js parses them; runtime-input.js records the same event
   as a tap (input source « voice ») and shows the 2-second result card shared with the controller.
   No audio is kept; a short local log of recognitions (text, decision, timing) helps tuning. */
(function () {
  'use strict';
  var V = window.VolleyVoiceCommand;
  if (!V) return;
  var t = function (k, p) {
      return window.VolleyI18n.t(k, p);
    },
    esc = window.VolleyDom.esc,
    STORAGE = window.VolleyDomain.STORAGE;
  var CONFIG = {
    // After the release, the words heard are processed as soon as the recogniser ends, or after settleMs when it
    // does not say so (Safari on iOS); with nothing heard after timeoutMs → service unavailable.
    settleMs: 900,
    timeoutMs: 4000,
    maxRestarts: 20, // runs restarted during one press
    holdMicrophone: true, // also open the microphone directly during the press (iOS, see holdMicrophone)
    logSize: 200,
  };
  var view = {
    state: 'IDLE', // IDLE, LISTENING, PROCESSING, CONFIRMED, AMBIGUOUS, ERROR
    live: '',
    message: '',
    tokens: null,
    pending: null, // command waiting for CONFIRMER
  };
  var rec = null,
    session = null,
    timeoutTimer = null;

  function Recognition() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }
  function supported() {
    return !!Recognition();
  }
  function runtime() {
    return window.VLRuntimeInput;
  }
  function roster() {
    var m = window.VolleyCapture && window.VolleyCapture.match;
    return ((m && m.team && m.team.roster) || []).map(function (p) {
      return String(p.number);
    });
  }
  function lang() {
    return window.VolleyI18n.lang() === 'en' ? 'en-US' : 'fr-FR';
  }
  function prefs() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE.runtimeInputPreferences) || '{}') || {};
    } catch (error) {
      return {};
    }
  }
  function vibrate(pattern) {
    if (!prefs().runtimeHaptics || !navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch (error) {
      // Optional feedback (unsupported or blocked).
    }
  }
  // « #12 · ATTAQUE · POINT » from parsed tokens; « ? » for a missing part.
  function tokenText(tokens) {
    if (view.pending && view.pending.undo) return t('voice.undoQuestion');
    if (!tokens || !tokens.player) return '';
    var action = tokens.action ? t('action.' + tokens.action) : tokens.result && tokens.player === 'A' ? '' : '?',
      result = tokens.result ? t('voice.' + 'result_' + tokens.result) : '?';
    return [tokens.player === 'A' ? 'A' : '#' + tokens.player, action, result]
      .filter(function (x) {
        return x !== '';
      })
      .join(' · ');
  }

  // ------------------------------------------------------------------ view
  // While listening: « PATIENTEZ… » until the browser really hears (audio start), then « PARLEZ » — the first word
  // said before that would be lost (UI-CAPTURE-VOICE-02).
  function buttonLabel() {
    return view.state === 'LISTENING'
      ? view.ready
        ? t('voice.speak')
        : t('voice.wait')
      : view.state === 'PROCESSING'
        ? t('voice.processing')
        : t('voice.hold');
  }
  function renderInline() {
    var host = document.getElementById('voiceCaptureView');
    if (!host) return;
    if (!supported()) {
      host.innerHTML =
        '<div class="voice-panel voice-unsupported"><p class="voice-message error" role="alert">' +
        esc(t('voice.err_unsupported')) +
        '</p></div>';
      return;
    }
    host.innerHTML =
      '<div class="voice-panel"><p class="voice-help">' +
      esc(t('voice.help')) +
      '<br><span>' +
      esc(t('voice.examples')) +
      '<br>' +
      esc(t('voice.undoHelp')) +
      '</span></p><button type="button" class="voice-ptt" data-voice-ptt aria-pressed="false"><b aria-hidden="true">🎙</b><span class="voice-ptt-label"></span></button>' +
      '<p class="voice-live" aria-live="polite"></p><div class="voice-feedback" role="alert"></div></div>';
    update();
  }
  // Updates the panel in place (the held button is never replaced, so its release is not lost).
  function update() {
    var host = document.getElementById('voiceCaptureView'),
      panel = host && host.querySelector('.voice-panel');
    if (!panel || !panel.querySelector('[data-voice-ptt]')) return;
    var button = panel.querySelector('[data-voice-ptt]');
    panel.setAttribute('data-voice-state', view.state);
    button.classList.toggle('listening', view.state === 'LISTENING');
    button.classList.toggle('ready', view.state === 'LISTENING' && !!view.ready);
    button.classList.toggle('processing', view.state === 'PROCESSING');
    button.setAttribute('aria-pressed', String(view.state === 'LISTENING'));
    button.querySelector('.voice-ptt-label').textContent = buttonLabel();
    panel.querySelector('.voice-live').textContent = view.live;
    var feedback = panel.querySelector('.voice-feedback');
    if (view.state === 'AMBIGUOUS' && view.pending)
      feedback.innerHTML =
        '<p class="voice-question">' +
        esc(t('voice.confirmQuestion', { text: tokenText(view.tokens) })) +
        '</p><div class="voice-confirm"><button type="button" data-voice-confirm>' +
        esc(t('voice.confirm')) +
        '</button><button type="button" data-voice-retry>' +
        esc(t('voice.retry')) +
        '</button></div>';
    else if (view.state === 'ERROR')
      feedback.innerHTML =
        (view.tokens && view.tokens.player ? '<p class="voice-tokens">' + esc(tokenText(view.tokens)) + '</p>' : '') +
        '<p class="voice-message error">' +
        esc(view.message) +
        '</p>' +
        (view.detail ? '<p class="voice-detail">' + esc(t('voice.detail', { code: view.detail })) + '</p>' : '');
    else feedback.innerHTML = '';
  }
  function setState(next, fields) {
    view.state = next;
    Object.keys(fields || {}).forEach(function (k) {
      view[k] = fields[k];
    });
    update();
  }

  // ------------------------------------------------------------------ recognition (only while the button is held)
  function errorMessage(code, playerNumber) {
    if (code === 'playerNotFound') return t('voice.err_playerNotFound', { n: playerNumber });
    return t('voice.' + 'err_' + code);
  }
  function fail(code, extra) {
    vibrate([30, 60, 30]);
    setState(
      'ERROR',
      Object.assign({ message: errorMessage(code, extra && extra.playerNumber), pending: null, detail: '' }, extra)
    );
  }
  // Timeline of a press for the diagnostic: « start 0 · audiostart 310 · result 900 · end 1400 » (ms from the press).
  function trace(s, what) {
    if (s.trace.length < 30) s.trace.push(what + ' ' + (Date.now() - s.started));
  }
  // One recognition run of a press, short (continuous off): Safari on iOS hears nothing after a first continuous run,
  // so each run ends with its phrase and, while the button is still held, a new one starts; the words of the previous
  // runs are kept (UI-CAPTURE-VOICE-11). `current` is the recogniser running, if any.
  var current = null;
  function startRun(s, R) {
    // iOS lets the microphone start only during the press itself: a run still going is aborted and the new one
    // starts at once, never later (UI-CAPTURE-VOICE-11).
    if (current) {
      try {
        current.abort();
      } catch (error) {
        // Already ended.
      }
      current = null;
      s.previousAborted = true;
    }
    var run = new R();
    rec = run;
    current = run;
    trace(s, 'new');
    if (run.addEventListener)
      ['start', 'audiostart', 'soundstart', 'speechstart', 'speechend', 'soundend', 'audioend', 'nomatch'].forEach(
        function (name) {
          run.addEventListener(name, function () {
            if (session === s) trace(s, name);
          });
        }
      );
    run.lang = lang();
    run.continuous = false;
    run.interimResults = true;
    run.maxAlternatives = 5;
    var mine = function () {
      return session === s && rec === run;
    };
    run.onresult = function (event) {
      if (!mine()) return;
      s.results++;
      trace(s, 'result');
      var interim = '';
      s.finals = [];
      for (var i = 0; i < event.results.length; i++) {
        var r = event.results[i];
        if (r.isFinal) {
          var alts = [];
          for (var j = 0; j < r.length; j++) alts.push({ transcript: r[j].transcript, confidence: r[j].confidence });
          s.finals.push(alts);
        } else interim += r[0].transcript + ' ';
      }
      s.interim = interim.trim();
      var shown = spoken(s),
        parsed = V.parse(shown, { roster: roster() });
      view.live = tokenText(parsed.tokens) || shown;
      update();
    };
    // The microphone really listens: tell the operator to speak (once per press).
    run.onaudiostart = function () {
      if (!mine() || view.ready) return;
      view.ready = true;
      vibrate(12);
      update();
    };
    run.onerror = function (event) {
      if (session === s) trace(s, 'error:' + (event.error || '?'));
      if (!mine()) return;
      s.error = event.error || 'service';
    };
    run.onend = function () {
      if (current === run) current = null;
      if (session === s) trace(s, 'end');
      if (!mine()) return;
      // Keep what this run heard (its last interim text counts as final).
      s.prior = s.prior.concat(s.finals);
      if (s.interim) s.prior.push([{ transcript: s.interim, confidence: 0 }]);
      s.finals = [];
      s.interim = '';
      if (s.released) {
        s.ended = true;
        process(s);
        return;
      }
      var fatal = s.error === 'not-allowed' || s.error === 'service-not-allowed' || s.error === 'audio-capture';
      if (!fatal && s.restarts < CONFIG.maxRestarts) {
        s.restarts++;
        s.error = '';
        try {
          startRun(s, R);
          return;
        } catch (error) {
          s.error = 'restart';
        }
      }
      s.ended = true;
    };
    run.start();
  }
  function press() {
    var R = Recognition(),
      rt = runtime();
    if (!R || !rt || view.state === 'LISTENING' || view.state === 'PROCESSING') return;
    if (rt.isLocked && rt.isLocked()) {
      fail('locked', { tokens: null });
      return;
    }
    var s = {
      prior: [],
      finals: [],
      interim: '',
      released: 0,
      started: Date.now(),
      done: false,
      ended: false,
      error: '',
      results: 0,
      restarts: 0,
      previousAborted: false,
      trace: [],
    };
    session = s;
    holdMicrophone(s);
    try {
      startRun(s, R);
    } catch (error) {
      session = null;
      fail('service', { tokens: null, detail: 'start: ' + ((error && (error.name || error.message)) || 'error') });
      return;
    }
    rt.hideResultCard();
    setState('LISTENING', { live: '', message: '', detail: '', tokens: null, pending: null, ready: false });
  }
  function release() {
    if (view.state !== 'LISTENING' || !session) return;
    var s = session;
    s.released = Date.now();
    trace(s, 'release');
    setState('PROCESSING');
    if (s.ended) {
      process(s);
      return;
    }
    try {
      rec.stop();
    } catch (error) {
      s.ended = true;
      process(s);
      return;
    }
    // Some recognisers never end after stop(): process what was heard after a short delay, else give up.
    clearTimeout(timeoutTimer);
    timeoutTimer = setTimeout(function wait() {
      if (session !== s || s.done) return;
      if (heard(s)) {
        abort();
        process(s);
      } else if (Date.now() - s.released >= CONFIG.timeoutMs) {
        s.done = true;
        session = null;
        abort();
        releaseMicrophone(s);
        fail('service', { tokens: null, detail: (s.error || 'timeout') + ' · ' + diagnostic(s) });
        log(s, null, s.error || 'timeout');
      } else timeoutTimer = setTimeout(wait, 250);
    }, CONFIG.settleMs);
  }
  function heard(s) {
    return s.prior.length > 0 || s.finals.length > 0 || !!s.interim;
  }
  // Everything heard during the press, in order: previous runs, then the current one.
  function spoken(s) {
    return joinBest(
      s.prior.concat(s.finals).concat(s.interim ? [[{ transcript: s.interim, confidence: 0 }]] : [])
    ).trim();
  }
  // Diagnostic shown with « AUCUNE COMMANDE ENTENDUE »: results received, restarts, last error of the browser.
  function diagnostic(s) {
    return (
      t('voice.diagnostic', {
        results: s.results,
        restarts: s.restarts,
        error: s.error || '—',
        previous: s.previousAborted ? t('voice.yes') : t('voice.no'),
      }) +
      (spoken(s) ? ' · « ' + spoken(s) + ' »' : '') +
      ' · ' +
      s.trace.join(' · ')
    );
  }
  // Pointer cancelled (another gesture took over): no event, back to idle (UI-CAPTURE-VOICE-02).
  // iOS: after a first recognition, Safari's next ones hear only silence (« audiostart », then nothing). The press
  // also opens the microphone directly (getUserMedia), which makes iOS route its input again; the stream is closed
  // at the end of the press. Nothing is recorded from it.
  function holdMicrophone(s) {
    if (!CONFIG.holdMicrophone || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(
      function (stream) {
        if (session === s && !s.done) {
          s.stream = stream;
          trace(s, 'mic');
        } else releaseMicrophone({ stream: stream });
      },
      function (error) {
        trace(s, 'mic:' + ((error && error.name) || 'error'));
      }
    );
  }
  function releaseMicrophone(s) {
    if (!s || !s.stream) return;
    s.stream.getTracks().forEach(function (track) {
      track.stop();
    });
    s.stream = null;
  }
  function cancel() {
    if (view.state !== 'LISTENING') return;
    abort();
    releaseMicrophone(session);
    session = null;
    setState('IDLE', { live: '' });
  }
  function abort() {
    try {
      if (rec) rec.abort();
    } catch (error) {
      // Already stopped.
    }
  }
  function joinBest(finals) {
    return finals
      .map(function (alts) {
        return alts[0].transcript;
      })
      .join(' ');
  }
  function alternatives(s) {
    var all = s.prior.concat(s.finals);
    if (s.interim) all.push([{ transcript: s.interim, confidence: 0 }]);
    // One result: its alternatives; several (a run per phrase, or restarts): the best of each, joined.
    if (all.length === 1) return all[0];
    if (!all.length) return [];
    var c = Math.min.apply(
      null,
      all.map(function (alts) {
        return alts[0].confidence || 1;
      })
    );
    return [{ transcript: joinBest(all), confidence: c === 1 ? 0 : c }];
  }
  function process(s) {
    if (s.done || session !== s) return;
    s.done = true;
    clearTimeout(timeoutTimer);
    session = null;
    releaseMicrophone(s);
    if (s.error === 'not-allowed' || s.error === 'service-not-allowed') {
      fail('permission', { tokens: null, detail: s.error });
      log(s, null, 'permission');
      return;
    }
    if (s.error && s.error !== 'no-speech' && s.error !== 'aborted' && !heard(s)) {
      fail('service', { tokens: null, detail: s.error + ' · ' + diagnostic(s) });
      log(s, null, s.error);
      return;
    }
    var d = V.decide(alternatives(s), { roster: roster() }),
      parsed = d.parsed;
    if (d.decision === 'accept' && parsed.command.undo) {
      undoLast();
    } else if (d.decision === 'accept') {
      if (runtime().recordVoice(parsed.command)) {
        vibrate(20);
        setState('IDLE', { live: '', tokens: parsed.tokens, pending: null, message: '' });
      } else fail('notRecorded', { tokens: parsed.tokens });
    } else if (d.decision === 'confirm') {
      setState('AMBIGUOUS', { live: '', tokens: parsed.tokens, pending: parsed.command });
    } else {
      fail(d.error, {
        tokens: parsed ? parsed.tokens : null,
        playerNumber: parsed && parsed.playerNumber,
        live: '',
        detail: diagnostic(s),
      });
    }
    log(s, d, null);
  }
  // « Annule »: the last record is removed through the usual Undo (UI-CAPTURE-VOICE-14).
  function undoLast() {
    var rt = runtime();
    rt.hideResultCard();
    if (rt.undoVoice()) {
      vibrate(20);
      setState('IDLE', { live: t('voice.undone'), tokens: null, pending: null, message: '' });
    } else fail('nothingToUndo', { tokens: null });
  }
  function confirmPending() {
    var c = view.pending;
    if (!c) return;
    if (c.undo) {
      undoLast();
      return;
    }
    if (runtime().recordVoice(c)) {
      vibrate(20);
      setState('IDLE', { pending: null, tokens: null });
    } else fail('notRecorded', { tokens: view.tokens });
  }

  // Local log of recognitions, never the audio (UI-CAPTURE-VOICE-12).
  function log(s, d, error) {
    try {
      var key = STORAGE.voiceLog,
        list = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(list)) list = [];
      var cmd = d && d.parsed && d.parsed.command;
      list.push({
        at: new Date().toISOString(),
        inputMode: 'VOICE',
        language: lang(),
        transcript: (alternatives(s)[0] || {}).transcript || '',
        player: cmd ? cmd.author : null,
        action: cmd ? cmd.action : null,
        result: cmd ? cmd.result : null,
        confidence: d ? d.confidence : null,
        decision: d ? d.decision : 'reject',
        error: error || (d && d.error) || null,
        processingTimeMs: s.released ? Date.now() - s.released : null,
      });
      localStorage.setItem(key, JSON.stringify(list.slice(-CONFIG.logSize)));
    } catch (e) {
      // The log is optional (private browsing or full storage).
    }
  }

  // ------------------------------------------------------------------ events
  document.addEventListener('pointerdown', function (event) {
    var button = event.target.closest && event.target.closest('[data-voice-ptt]');
    if (!button) return;
    event.preventDefault();
    press();
  });
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', cancel);
  // Keyboard: Space or Enter held on the button.
  document.addEventListener('keydown', function (event) {
    if ((event.key === ' ' || event.key === 'Enter') && !event.repeat && event.target.closest('[data-voice-ptt]')) {
      event.preventDefault();
      press();
    }
  });
  document.addEventListener('keyup', function (event) {
    if ((event.key === ' ' || event.key === 'Enter') && event.target.closest('[data-voice-ptt]')) release();
  });
  document.addEventListener('click', function (event) {
    var b = event.target.closest && event.target.closest('[data-voice-confirm], [data-voice-retry]');
    if (!b) return;
    if (b.hasAttribute('data-voice-confirm')) confirmPending();
    else setState('IDLE', { pending: null, tokens: null, live: '' });
  });
  // Leaving the page or the app stops the microphone at once.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) cancel();
  });

  window.VolleyVoiceCapture = {
    CONFIG: CONFIG,
    supported: supported,
    renderInline: renderInline,
    getState: function () {
      return view.state;
    },
  };
  // The capture screen may have been drawn in SPEECH before this file was loaded.
  renderInline();
})();
