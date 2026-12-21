/* VolleyLive — speech recognition test (Settings, UI-CAPTURE-VOICE-17): the numbers 1 to 25, every action and every
   result, one after the other. The screen shows what to say; hold the button (or R2 on a controller) and say it; a
   right answer moves to the next one, a wrong one is asked again. A summary ends the test. Uses the speech engine of
   the SPEECH capture (js/voice-engine.js) and the vocabulary of js/voice-command.js. Nothing is recorded in a match.
   Spec: docs/specs/UI-CAPTURE-VOICE.md. */
(function () {
  'use strict';
  var V = window.VolleyVoiceCommand,
    E = window.VolleyVoiceEngine;
  if (!V || !E) return;
  var t = function (k, p) {
      return window.VolleyI18n.t(k, p);
    },
    esc = window.VolleyDom.esc;
  var NUMBER_WORDS = [
    '',
    'un',
    'deux',
    'trois',
    'quatre',
    'cinq',
    'six',
    'sept',
    'huit',
    'neuf',
    'dix',
    'onze',
    'douze',
    'treize',
    'quatorze',
    'quinze',
    'seize',
    'dix-sept',
    'dix-huit',
    'dix-neuf',
    'vingt',
    'vingt et un',
    'vingt-deux',
    'vingt-trois',
    'vingt-quatre',
    'vingt-cinq',
  ];
  var ACTIONS = [
    ['service', 'service'],
    ['reception', 'réception'],
    ['set', 'passe'],
    ['attack', 'attaque'],
    ['block', 'bloc'],
    ['defense', 'défense'],
    ['freeball', 'relance'],
  ];
  var RESULTS = [
    ['point', 'point'],
    ['neutral', 'continue'],
    ['error', 'faute'],
  ];
  var CONFIG = { nextDelayMs: 700, timeoutMs: 4000 };

  // The 35 steps: kind (number, action, result), expected id, the word to say.
  function steps() {
    var out = [];
    for (var n = 1; n <= 25; n++) out.push({ kind: 'number', id: n, say: NUMBER_WORDS[n], shown: String(n) });
    ACTIONS.forEach(function (a) {
      out.push({ kind: 'action', id: a[0], say: a[1], shown: a[1].toUpperCase() });
    });
    RESULTS.forEach(function (r) {
      out.push({ kind: 'result', id: r[0], say: r[1], shown: r[1].toUpperCase() });
    });
    return out;
  }
  // The words heard are right when they are exactly the expected number, action or result (a synonym counts).
  function matches(step, text) {
    var list = V.tokens(text);
    if (!list.length) return false;
    var r =
      step.kind === 'number' ? V.readNumber(list) : step.kind === 'action' ? V.readAction(list) : V.readResult(list);
    if (!r || r.used !== list.length) return false;
    return step.kind === 'number' ? r.value === step.id : r.id === step.id;
  }

  var test = null, // { steps, index, attempts[], heard[], state, message, handle, timer }
    overlay = null;
  function host() {
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'voiceTest';
      overlay.className = 'voice-test';
      overlay.hidden = true;
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', t('voiceTest.title'));
      document.body.appendChild(overlay);
    }
    return overlay;
  }
  function open() {
    var list = steps();
    test = {
      steps: list,
      index: 0,
      attempts: list.map(function () {
        return 0;
      }),
      heard: list.map(function () {
        return [];
      }),
      skipped: [],
      state: 'IDLE', // IDLE, LISTENING, PROCESSING, OK, WRONG, DONE
      ready: false,
      message: '',
    };
    host().hidden = false;
    render();
    if (E.state.status === 'absent')
      E.cached().then(function (yes) {
        if (yes) load();
      });
  }
  function close() {
    if (test && test.handle) test.handle.cancel();
    test = null;
    if (overlay) {
      overlay.hidden = true;
      overlay.innerHTML = '';
    }
  }
  function load() {
    E.load(render).then(render, render);
  }

  // ------------------------------------------------------------------ view
  function modelHtml() {
    var st = E.state,
      pct = Math.round(st.progress * 100);
    if (st.status === 'loading')
      return (
        '<div class="voice-model"><p>' +
        esc(t('voice.modelLoading', { pct: pct })) +
        '</p><div class="voice-progress"><i style="width:' +
        pct +
        '%"></i></div></div>'
      );
    return (
      '<div class="voice-model"><p>' +
      esc(st.status === 'failed' ? t('voice.modelFailed') : t('voice.modelIntro')) +
      '</p><button type="button" class="voice-download" data-voice-test-download>' +
      esc(st.status === 'failed' ? t('voice.modelRetry') : t('voice.modelDownload')) +
      '</button></div>'
    );
  }
  function summaryHtml() {
    var total = test.steps.length,
      first = 0,
      hard = [];
    test.steps.forEach(function (step, i) {
      var skipped = test.skipped.indexOf(i) > -1;
      if (test.attempts[i] === 1 && !skipped) first++;
      else
        hard.push(
          '<li><b>' +
            esc(step.shown) +
            '</b> · ' +
            esc(
              skipped
                ? t('voiceTest.skipped', { n: test.attempts[i] })
                : t('voiceTest.attempts', { n: test.attempts[i] })
            ) +
            (test.heard[i].length
              ? ' · ' +
                esc(
                  t('voiceTest.heardList', {
                    list: test.heard[i]
                      .filter(Boolean)
                      .map(function (h) {
                        return '« ' + h + ' »';
                      })
                      .join(', '),
                  })
                )
              : '') +
            '</li>'
        );
    });
    return (
      '<div class="voice-test-summary"><p class="voice-test-score">' +
      esc(t('voiceTest.score', { n: first, total: total })) +
      '</p>' +
      (hard.length
        ? '<p>' + esc(t('voiceTest.hardTitle')) + '</p><ul>' + hard.join('') + '</ul>'
        : '<p>' + esc(t('voiceTest.allFirst')) + '</p>') +
      '<div class="voice-test-tools"><button type="button" data-voice-test-restart>' +
      esc(t('voiceTest.restart')) +
      '</button><button type="button" data-voice-test-close>' +
      esc(t('voiceTest.close')) +
      '</button></div></div>'
    );
  }
  function label() {
    return test.state === 'LISTENING'
      ? test.ready
        ? t('voice.speak')
        : t('voice.wait')
      : test.state === 'PROCESSING'
        ? t('voice.processing')
        : t('voice.hold');
  }
  function render() {
    if (!test) return;
    var o = host(),
      head =
        '<header><b>' +
        esc(t('voiceTest.title')) +
        '</b><button type="button" class="voice-test-x" data-voice-test-close aria-label="' +
        esc(t('voiceTest.close')) +
        '">✕</button></header>';
    if (!E.supported()) {
      o.innerHTML =
        '<div class="voice-test-card">' +
        head +
        '<p class="voice-message error">' +
        esc(t('voice.err_unsupported')) +
        '</p></div>';
      return;
    }
    if (E.state.status !== 'ready') {
      o.innerHTML = '<div class="voice-test-card">' + head + modelHtml() + '</div>';
      return;
    }
    if (test.state === 'DONE') {
      o.innerHTML = '<div class="voice-test-card">' + head + summaryHtml() + '</div>';
      return;
    }
    var step = test.steps[test.index],
      group = t('voiceTest.' + 'group_' + step.kind);
    o.innerHTML =
      '<div class="voice-test-card">' +
      head +
      '<p class="voice-test-progress">' +
      esc(t('voiceTest.progress', { n: test.index + 1, total: test.steps.length, group: group })) +
      '</p><div class="voice-test-progressbar"><i style="width:' +
      Math.round((test.index * 100) / test.steps.length) +
      '%"></i></div><p class="voice-test-say">' +
      esc(t('voiceTest.say')) +
      '</p><p class="voice-test-target" data-voice-test-target>' +
      esc(step.shown) +
      '</p><p class="voice-test-word">« ' +
      esc(step.say) +
      ' »</p><button type="button" class="voice-ptt voice-test-ptt' +
      (test.state === 'LISTENING' ? ' listening' + (test.ready ? ' ready' : '') : '') +
      (test.state === 'PROCESSING' ? ' processing' : '') +
      '" data-voice-test-ptt aria-pressed="' +
      (test.state === 'LISTENING') +
      '"><b aria-hidden="true">🎙</b><span>' +
      esc(label()) +
      '</span></button><p class="voice-test-feedback ' +
      (test.state === 'OK' ? 'ok' : test.state === 'WRONG' ? 'wrong' : '') +
      '" role="status" aria-live="polite">' +
      esc(test.message) +
      '</p><div class="voice-test-tools"><button type="button" data-voice-test-skip>' +
      esc(t('voiceTest.skip')) +
      '</button></div></div>';
  }
  // The held button is never replaced while listening (its release must not be lost): only its classes and label.
  function updateButton() {
    var b = overlay && overlay.querySelector('[data-voice-test-ptt]');
    if (!b) return render();
    b.classList.toggle('listening', test.state === 'LISTENING');
    b.classList.toggle('ready', test.state === 'LISTENING' && test.ready);
    b.classList.toggle('processing', test.state === 'PROCESSING');
    b.setAttribute('aria-pressed', String(test.state === 'LISTENING'));
    b.querySelector('span').textContent = label();
    var f = overlay.querySelector('.voice-test-feedback');
    if (f) {
      f.textContent = test.message;
      f.className = 'voice-test-feedback ' + (test.state === 'OK' ? 'ok' : test.state === 'WRONG' ? 'wrong' : '');
    }
  }

  // ------------------------------------------------------------------ one try
  function press() {
    if (!test || E.state.status !== 'ready' || test.state === 'LISTENING' || test.state === 'PROCESSING') return;
    if (test.state === 'DONE') return;
    clearTimeout(test.timer);
    test.state = 'LISTENING';
    test.ready = false;
    test.message = '';
    var current = test;
    updateButton();
    try {
      test.handle = E.listen({
        onReady: function () {
          if (test !== current) return;
          test.ready = true;
          updateButton();
        },
        onPartial: function (text) {
          if (test !== current) return;
          test.message = t('voiceTest.hearing', { text: text });
          updateButton();
        },
        onError: function (code) {
          if (test !== current) return;
          test.state = 'WRONG';
          test.handle = null;
          test.message = code === 'permission' ? t('voice.err_permission') : t('voice.err_service');
          render();
        },
      });
    } catch (error) {
      test.state = 'WRONG';
      test.message = t('voice.err_service');
      render();
    }
  }
  function release() {
    if (!test || test.state !== 'LISTENING' || !test.handle) return;
    var current = test,
      handle = test.handle;
    test.state = 'PROCESSING';
    test.message = '';
    updateButton();
    var timer = setTimeout(function () {
      if (test !== current || test.state !== 'PROCESSING') return;
      handle.cancel();
      judge('');
    }, CONFIG.timeoutMs);
    handle.finish().then(function (result) {
      clearTimeout(timer);
      if (test !== current || test.state !== 'PROCESSING') return;
      judge((result && result.text) || '');
    });
  }
  function cancelTry() {
    if (!test || test.state !== 'LISTENING' || !test.handle) return;
    test.handle.cancel();
    test.handle = null;
    test.state = 'IDLE';
    test.message = '';
    updateButton();
  }
  function judge(text) {
    var i = test.index,
      step = test.steps[i];
    test.handle = null;
    test.attempts[i]++;
    test.heard[i].push(text);
    if (matches(step, text)) {
      test.state = 'OK';
      test.message = t('voiceTest.ok', { text: text });
      render();
      var current = test;
      test.timer = setTimeout(function () {
        if (test === current) next();
      }, CONFIG.nextDelayMs);
    } else {
      test.state = 'WRONG';
      test.message = text
        ? t('voiceTest.wrong', { text: text, say: step.say })
        : t('voiceTest.nothing', { say: step.say });
      render();
    }
  }
  function next() {
    test.index++;
    test.state = test.index >= test.steps.length ? 'DONE' : 'IDLE';
    test.message = '';
    render();
  }
  function skip() {
    if (!test || test.state === 'LISTENING' || test.state === 'PROCESSING' || test.state === 'DONE') return;
    clearTimeout(test.timer);
    test.skipped.push(test.index);
    next();
  }

  // ------------------------------------------------------------------ events
  document.addEventListener('pointerdown', function (event) {
    if (!test || !event.target.closest) return;
    if (E.prime && E.state.status === 'ready') E.prime();
    if (event.target.closest('[data-voice-test-ptt]')) {
      event.preventDefault();
      press();
    }
  });
  document.addEventListener('pointerup', function () {
    if (test) release();
  });
  document.addEventListener('pointercancel', function () {
    if (test) cancelTry();
  });
  document.addEventListener('click', function (event) {
    if (!test || !event.target.closest) return;
    if (event.target.closest('[data-voice-test-close]')) close();
    else if (event.target.closest('[data-voice-test-download]')) load();
    else if (event.target.closest('[data-voice-test-skip]')) skip();
    else if (event.target.closest('[data-voice-test-restart]')) open();
  });
  document.addEventListener('keydown', function (event) {
    if (test && event.key === 'Escape') close();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && test) cancelTry();
  });

  // ------------------------------------------------------------------ Settings card and controller buttons
  // The two controller buttons of the voice capture (UI-CAPTURE-VOICE-16): « parler » (held) and « annuler ».
  var PAD_KEY = window.VolleyDomain.STORAGE.voicePad,
    PAD_DEFAULT = { talk: 7, undo: 6 },
    learning = null; // { which, baseline, timer, raf }
  function padGet() {
    try {
      var v = JSON.parse(localStorage.getItem(PAD_KEY) || 'null');
      if (v && typeof v.talk === 'number' && typeof v.undo === 'number' && v.talk !== v.undo) return v;
    } catch (error) {
      // Unreadable: defaults.
    }
    return { talk: PAD_DEFAULT.talk, undo: PAD_DEFAULT.undo };
  }
  function padSet(next) {
    try {
      localStorage.setItem(PAD_KEY, JSON.stringify(next));
    } catch (error) {
      // Not stored: the buttons apply until the page is reloaded.
    }
  }
  function buttonName(index) {
    return window.VolleyGamepad && window.VolleyGamepad.buttonName
      ? window.VolleyGamepad.buttonName(index)
      : 'B' + index;
  }
  function pressedButtons() {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [],
      out = [];
    for (var p = 0; p < pads.length; p++) {
      var gp = pads[p];
      if (!gp) continue;
      for (var i = 0; i < gp.buttons.length; i++)
        if (gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5)) out.push(i);
    }
    return out;
  }
  // « CHANGER »: the next button pressed on the controller becomes this one (the other one is swapped if equal).
  function learn(which) {
    stopLearning();
    learning = { which: which, baseline: pressedButtons() };
    learning.timer = setTimeout(function () {
      stopLearning();
      refreshCard();
    }, 10000);
    (function watch() {
      if (!learning) return;
      var now = pressedButtons().filter(function (i) {
        return learning.baseline.indexOf(i) < 0;
      });
      learning.baseline = pressedButtons();
      if (now.length) {
        var v = padGet(),
          other = which === 'talk' ? 'undo' : 'talk';
        if (v[other] === now[0]) v[other] = v[which];
        v[which] = now[0];
        padSet(v);
        stopLearning();
        refreshCard();
        return;
      }
      learning.raf = requestAnimationFrame(watch);
    })();
    refreshCard();
  }
  function stopLearning() {
    if (!learning) return;
    clearTimeout(learning.timer);
    cancelAnimationFrame(learning.raf);
    learning = null;
  }
  function padRow(which) {
    var v = padGet(),
      waiting = learning && learning.which === which;
    return (
      '<div class="su-voice-pad"><span>' +
      esc(t(which === 'talk' ? 'voiceTest.padTalk' : 'voiceTest.padUndo')) +
      '</span><b data-voice-pad-button="' +
      which +
      '">' +
      esc(waiting ? t('voiceTest.padPress') : buttonName(v[which])) +
      '</b><button type="button" class="su-btn" data-voice-pad-change="' +
      which +
      '">' +
      esc(waiting ? t('voiceTest.padCancel') : t('voiceTest.padChange')) +
      '</button></div>'
    );
  }
  function cardHtml() {
    return (
      '<div class="su-card su-voice"><label class="field-label">' +
      esc(t('voiceTest.settingsTitle')) +
      '</label><div class="su-format"><button type="button" class="su-btn" data-voice-test-open>' +
      esc(t('voiceTest.open')) +
      '<small>' +
      esc(t('voiceTest.openDetail')) +
      '</small></button></div>' +
      padRow('talk') +
      padRow('undo') +
      '<p class="su-hint">' +
      esc(t('voiceTest.padHint')) +
      '</p></div>'
    );
  }
  function refreshCard() {
    var card = document.querySelector('.su-voice');
    if (card) card.outerHTML = cardHtml();
  }
  document.addEventListener('click', function (event) {
    if (!event.target.closest) return;
    if (event.target.closest('[data-voice-test-open]')) {
      stopLearning();
      open();
      return;
    }
    var change = event.target.closest('[data-voice-pad-change]');
    if (change) {
      var which = change.getAttribute('data-voice-pad-change');
      if (learning && learning.which === which) {
        stopLearning();
        refreshCard();
      } else learn(which);
    }
  });

  window.VolleyVoicePad = {
    DEFAULT: PAD_DEFAULT,
    get: padGet,
    learning: function () {
      return !!learning;
    },
    cardHtml: cardHtml,
  };

  window.VolleyVoiceTest = {
    open: open,
    close: close,
    isOpen: function () {
      return !!test;
    },
    // Controller: R2 held to talk (js/gamepad-input.js).
    padTalk: function (down) {
      if (down) press();
      else release();
    },
    steps: steps,
    matches: matches,
  };
})();
