/* VolleyLive voice capture, mode SPEECH (UI-CAPTURE-VOICE): press and hold, say « number · action · result »,
   release. The speech engine (js/voice-engine.js: Vosk in the page, French model, offline once downloaded) hears only
   while the button is held; js/voice-command.js parses the words; runtime-input.js records the same event as a tap
   (input source « voice ») and shows the 2-second result card shared with the controller.
   No audio is kept; a short local log of recognitions (text, decision, timing) helps tuning.
   Spec: docs/specs/UI-CAPTURE-VOICE.md. */
(function () {
  'use strict';
  var V = window.VolleyVoiceCommand,
    E = window.VolleyVoiceEngine;
  if (!V || !E) return;
  var t = function (k, p) {
      return window.VolleyI18n.t(k, p);
    },
    esc = window.VolleyDom.esc,
    STORAGE = window.VolleyDomain.STORAGE;
  var CONFIG = {
    timeoutMs: 4000, // after the release: no final text from the engine → service unavailable
    logSize: 200,
  };
  var view = {
    state: 'IDLE', // IDLE, LISTENING, PROCESSING, CONFIRMED, AMBIGUOUS, ERROR
    live: '',
    message: '',
    detail: '',
    tokens: null,
    pending: null, // command waiting for CONFIRMER
    ready: false, // the microphone hears (« PARLEZ »)
  };
  var session = null,
    timeoutTimer = null,
    cacheChecked = false;

  function supported() {
    return E.supported();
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
  // PLAYER entry mode: the followed player is the default author (js/entry-mode.js).
  function voiceOptions() {
    var m = window.VolleyCapture && window.VolleyCapture.match,
      focus = window.VolleyEntryMode && window.VolleyEntryMode.focusPlayer(m);
    return focus ? { roster: roster(), defaultAuthor: focus } : { roster: roster() };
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
      graded = window.VolleyDomain.grading.find(tokens.action, tokens.result, tokens.quality),
      result = graded
        ? t('grade.' + tokens.action + '.' + graded.id).toUpperCase()
        : tokens.result
          ? t('voice.' + 'result_' + tokens.result)
          : '?';
    return [tokens.player === 'A' ? 'A' : '#' + tokens.player, action, result]
      .filter(function (x) {
        return x !== '';
      })
      .join(' · ');
  }

  // ------------------------------------------------------------------ view
  // While listening: « PATIENTEZ… » until the microphone really hears, then « PARLEZ » — a word said before that would
  // be lost (UI-CAPTURE-VOICE-02).
  function buttonLabel() {
    return view.state === 'LISTENING'
      ? view.ready
        ? t('voice.speak')
        : t('voice.wait')
      : view.state === 'PROCESSING'
        ? t('voice.processing')
        : t('voice.hold');
  }
  // The model panel until the engine is ready: download (once, 42 MB), progress, failure (UI-CAPTURE-VOICE-15).
  function modelPanel() {
    var st = E.state,
      pct = Math.round(st.progress * 100);
    if (st.status === 'loading')
      return (
        '<div class="voice-model"><p>' +
        esc(t('voice.modelLoading', { pct: pct })) +
        '</p><div class="voice-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
        pct +
        '"><i style="width:' +
        pct +
        '%"></i></div></div>'
      );
    return (
      '<div class="voice-model"><p>' +
      esc(st.status === 'failed' ? t('voice.modelFailed') : t('voice.modelIntro')) +
      '</p><button type="button" class="voice-download" data-voice-download>' +
      esc(st.status === 'failed' ? t('voice.modelRetry') : t('voice.modelDownload')) +
      '</button></div>'
    );
  }
  function loadModel() {
    E.load(renderInline).catch(function () {
      renderInline();
    });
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
    var help =
      '<p class="voice-help">' +
      esc(t('voice.help')) +
      '<br><span>' +
      esc(t('voice.examples')) +
      '<br>' +
      esc(t('voice.undoHelp')) +
      '</span></p>';
    if (E.state.status !== 'ready') {
      host.innerHTML = '<div class="voice-panel">' + help + modelPanel() + '</div>';
      // Already downloaded on this device: loaded at once, without asking.
      if (!cacheChecked && E.state.status === 'absent') {
        cacheChecked = true;
        E.cached().then(function (yes) {
          if (yes && E.state.status === 'absent') loadModel();
        });
      }
      return;
    }
    host.innerHTML =
      '<div class="voice-panel">' +
      help +
      '<button type="button" class="voice-ptt" data-voice-ptt aria-pressed="false"><b aria-hidden="true">🎙</b><span class="voice-ptt-label"></span></button>' +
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

  // ------------------------------------------------------------------ errors and diagnostic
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
  // Timeline of a press: « ready 220 · release 1800 · final 1950 » (ms from the press), with the words heard.
  function trace(s, what) {
    if (s.trace.length < 30) s.trace.push(what + ' ' + (Date.now() - s.started));
  }
  function diagnostic(s) {
    return (s.text ? '« ' + s.text + ' » · ' : '') + s.trace.join(' · ');
  }

  // ------------------------------------------------------------------ one press: the microphone only while held
  function press() {
    var rt = runtime();
    if (!rt || E.state.status !== 'ready' || view.state === 'LISTENING' || view.state === 'PROCESSING') return;
    if (rt.isLocked && rt.isLocked()) {
      fail('locked', { tokens: null });
      return;
    }
    var s = { started: Date.now(), released: 0, done: false, text: '', partial: '', trace: [], handle: null };
    session = s;
    rt.hideResultCard();
    setState('LISTENING', { live: '', message: '', detail: '', tokens: null, pending: null, ready: false });
    try {
      s.handle = E.listen({
        onReady: function () {
          if (session !== s) return;
          trace(s, 'ready');
          view.ready = true;
          vibrate(12);
          update();
        },
        onPartial: function (text) {
          if (session !== s) return;
          s.partial = text;
          var parsed = V.parse(text, voiceOptions());
          view.live = tokenText(parsed.tokens) || text;
          update();
        },
        onError: function (code) {
          if (session !== s) return;
          s.done = true;
          session = null;
          trace(s, 'error:' + code);
          fail(code === 'permission' ? 'permission' : 'service', { tokens: null, detail: diagnostic(s) });
          log(s, null, code);
        },
      });
    } catch (error) {
      session = null;
      fail('service', { tokens: null, detail: 'listen: ' + ((error && (error.name || error.message)) || 'error') });
    }
  }
  function release() {
    if (view.state !== 'LISTENING' || !session) return;
    var s = session;
    s.released = Date.now();
    trace(s, 'release');
    setState('PROCESSING');
    clearTimeout(timeoutTimer);
    timeoutTimer = setTimeout(function () {
      if (session !== s || s.done) return;
      s.done = true;
      session = null;
      s.handle.cancel();
      trace(s, 'timeout');
      fail('service', { tokens: null, detail: diagnostic(s) });
      log(s, null, 'timeout');
    }, CONFIG.timeoutMs);
    s.handle.finish().then(function (result) {
      if (session !== s || s.done) return;
      trace(s, 'final');
      // The last partial text counts when the engine gives no final one (its confidence is then unknown).
      if (result && result.text) process(s, result.text, result.confidence);
      else process(s, s.partial, null);
    });
  }
  // Pointer cancelled (another gesture took over), or the page hidden: no event, back to idle (-02).
  function cancel() {
    if (view.state !== 'LISTENING' || !session) return;
    if (session.handle) session.handle.cancel();
    session = null;
    setState('IDLE', { live: '' });
  }
  function process(s, text, confidence) {
    s.done = true;
    s.text = text || '';
    clearTimeout(timeoutTimer);
    session = null;
    var d = V.decide([{ transcript: s.text, confidence: confidence }], voiceOptions()),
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
        engine: 'vosk-model-small-fr-0.22',
        transcript: s.text || s.partial || '',
        player: cmd ? cmd.author || null : null,
        action: cmd ? cmd.action || null : null,
        result: cmd ? cmd.result || null : null,
        undo: !!(cmd && cmd.undo),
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
    // Any touch while SPEECH is shown starts the audio for a later controller press.
    if (E.prime && document.getElementById('voiceCaptureView') && E.state.status === 'ready') E.prime();
    var button = event.target.closest && event.target.closest('[data-voice-ptt]');
    if (!button) return;
    event.preventDefault();
    press();
  });
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', cancel);
  // Keyboard: Space or Enter held on the button.
  document.addEventListener('keydown', function (event) {
    if (
      (event.key === ' ' || event.key === 'Enter') &&
      !event.repeat &&
      event.target.closest &&
      event.target.closest('[data-voice-ptt]')
    ) {
      event.preventDefault();
      press();
    }
  });
  document.addEventListener('keyup', function (event) {
    if (
      (event.key === ' ' || event.key === 'Enter') &&
      event.target.closest &&
      event.target.closest('[data-voice-ptt]')
    )
      release();
  });
  document.addEventListener('click', function (event) {
    if (!event.target.closest) return;
    if (event.target.closest('[data-voice-download]')) {
      loadModel();
      return;
    }
    var b = event.target.closest('[data-voice-confirm], [data-voice-retry]');
    if (!b) return;
    if (b.hasAttribute('data-voice-confirm')) confirmPending();
    else setState('IDLE', { pending: null, tokens: null, live: '' });
  });
  // Leaving the page or the app stops the microphone at once.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) cancel();
  });

  // Controller (js/gamepad-input.js, UI-CAPTURE-VOICE-16): R2 held = push-to-talk, L2 = cancel the listening in
  // progress, else undo the last record (like « annule »).
  function padTalk(down) {
    if (down) press();
    else release();
  }
  function padUndo() {
    if (view.state === 'LISTENING') {
      cancel();
      return;
    }
    if (view.state === 'PROCESSING') return;
    undoLast();
  }

  window.VolleyVoiceCapture = {
    CONFIG: CONFIG,
    supported: supported,
    renderInline: renderInline,
    padTalk: padTalk,
    padUndo: padUndo,
    getState: function () {
      return view.state;
    },
  };
  // The capture screen may have been drawn in SPEECH before this file was loaded.
  renderInline();
})();
