/* VolleyLive gamepad support (Browser Gamepad API): the physical controller.
   - Physical controller in SPEECH (UI-CAPTURE-VOICE-16): R2 held = push-to-talk, L2 = undo (or cancel the listening).
   - Physical controller: the FOCUS capture mode (UI-CAPTURE-21). Every step (players, actions,
     statuses) works the same way: the D-pad or either stick moves the cursor, VALIDATE (○) or L1/R1/L2/R2 picks the
     pointed button, BACK (✕) or □ cancels and goes one step back, UNDO undoes. In the other modes the controller does
     nothing (runtime-input.js offers to switch to FOCUS).
   - Setup dialog (opened from Settings): bindings, haptics.
   Spec: docs/specs/UI-CAPTURE.md. */
(function () {
  'use strict';

  var STORAGE_KEY = window.VolleyDomain.STORAGE.gamepadConfig;
  var MAPPING_NAMES = [
    '✕',
    '○',
    '□',
    '△',
    'L1',
    'R1',
    'L2',
    'R2',
    'Create',
    'Options',
    'L3',
    'R3',
    'D-pad Up',
    'D-pad Down',
    'D-pad Left',
    'D-pad Right',
    'PS',
    'Touchpad',
  ];
  // Standard mapping: D-pad buttons, a fixed secondary "back" (□) and the left-stick axes.
  var DPAD = { 12: [0, -1], 13: [0, 1], 14: [-1, 0], 15: [1, 0] };
  var SECONDARY_BACK = 2;
  // L1, R1, L2, R2 validate the pointed button (unless bound to something else in the setup).
  var SHOULDERS = [4, 5, 6, 7];
  var STICK_THRESHOLD = 0.6;
  var STICK_REPEAT_MS = 260;

  function readObject(key, fallback) {
    var value = window.VolleyDomain.readStored(key, null);
    return value && typeof value === 'object' ? value : fallback;
  }
  function writeObject(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
  // Version of the default bindings: a stored configuration of an older version gets the current defaults.
  // 3: every step (players, actions, statuses) is driven the same way: cursor moves, ○ (VALIDATE) and the L/R
  //    shoulder buttons validate, ✕ (BACK) cancels and goes back. No direct status buttons any more.
  var BINDINGS_VERSION = 3;
  function defaults() {
    return {
      version: BINDINGS_VERSION,
      controllerId: '',
      mapping: 'standard',
      haptics: true,
      bindings: [
        { group: 'control', target: 'VALIDATE', input: { type: 'button', index: 1 } },
        { group: 'control', target: 'BACK', input: { type: 'button', index: 0 } },
        { group: 'control', target: 'UNDO', input: { type: 'button', index: 8 } },
      ],
    };
  }
  function readConfig() {
    var raw = readObject(STORAGE_KEY, null),
      base = defaults();
    if (!raw) return base;
    base.haptics = typeof raw.haptics === 'boolean' ? raw.haptics : true;
    base.controllerId = raw.controllerId || '';
    base.mapping = raw.mapping || 'standard';
    if (raw.version === BINDINGS_VERSION && Array.isArray(raw.bindings)) base.bindings = raw.bindings;
    return base;
  }
  var config = readConfig();
  var activeIndex = null;
  var activeGamepad = null;
  var previousButtons = [];
  var lastPressTime = {};
  var stickDirection = null;
  var stickMovedAt = 0;
  var rafId = 0;
  var disconnected = false;

  function runtime() {
    return window.VLRuntimeInput || null;
  }

  var escapeMarkup = window.VolleyDom.esc;

  function binding(group, target) {
    for (var i = 0; i < config.bindings.length; i++) {
      if (config.bindings[i].group === group && config.bindings[i].target === target) return config.bindings[i].input;
    }
    return null;
  }
  // Every binding of a pressed input (one button may be both VALIDATE and NEGATIVE, for example).
  function bindingsOf(input) {
    return config.bindings.filter(function (item) {
      var candidate = item.input;
      return candidate && candidate.type === input.type && candidate.index === input.index;
    });
  }
  function t(key, params) {
    return window.VolleyI18n.t(key, params);
  }
  function friendlyName(input) {
    if (!input) return t('gamepad.unassigned');
    if (input.type === 'button') {
      if (!activeGamepad || activeGamepad.mapping === 'standard')
        return MAPPING_NAMES[input.index] || t('gamepad.button', { n: input.index });
      return t('gamepad.button', { n: input.index });
    }
    if (input.type === 'axis') return t('gamepad.axis', { n: input.index, dir: input.direction < 0 ? '−' : '+' });
    return t('gamepad.unassigned');
  }

  function haptic(preset) {
    if (!config.haptics || !activeGamepad || !activeGamepad.vibrationActuator) return;
    var patterns = {
      step: { duration: 40, weakMagnitude: 0.3, strongMagnitude: 0.0 },
      record: { duration: 80, weakMagnitude: 0.4, strongMagnitude: 0.2 },
      negative: { duration: 120, weakMagnitude: 0.2, strongMagnitude: 0.5 },
      invalid: { duration: 100, weakMagnitude: 0.5, strongMagnitude: 0.2 },
      connected: { duration: 150, weakMagnitude: 0.3, strongMagnitude: 0.2 },
    };
    var pattern = patterns[preset] || patterns.step;
    try {
      if (typeof activeGamepad.vibrationActuator.playEffect === 'function') {
        activeGamepad.vibrationActuator.playEffect('dual-rumble', Object.assign({ startDelay: 0 }, pattern));
      } else if (typeof activeGamepad.vibrationActuator.pulse === 'function') {
        activeGamepad.vibrationActuator.pulse(pattern.weakMagnitude, pattern.duration);
      }
    } catch (error) {
      // Vibration is optional (unsupported or refused by the browser).
    }
  }

  function ensureSettings() {
    var existing = document.getElementById('gamepadSettings');
    if (existing) return existing;
    var overlay = document.createElement('div');
    overlay.id = 'gamepadSettings';
    overlay.className = 'gamepad-settings';
    overlay.hidden = true;
    document.body.appendChild(overlay);
    return overlay;
  }

  // ---------------------------------------------------------------- physical controller (FOCUS, and SPEECH: R2 / L2)
  // Voice buttons (Settings, UI-CAPTURE-VOICE-16): « parler » and « annuler », R2 and L2 unless changed.
  function voiceButtons() {
    return window.VolleyVoicePad ? window.VolleyVoicePad.get() : { talk: 7, undo: 6 };
  }
  function voiceTest() {
    return !!(window.VolleyVoiceTest && window.VolleyVoiceTest.isOpen());
  }
  function speechMode() {
    var rt = runtime();
    if (window.VolleyVoicePad && window.VolleyVoicePad.learning()) return false;
    return voiceTest() || !!(rt && rt.getState().mode === 'SPEECH' && window.VolleyVoiceCapture);
  }
  // SPEECH (or the recognition test of Settings): the talk button pressed / released starts / ends the push-to-talk;
  // the undo button undoes.
  function handleSpeechButton(index, down) {
    var b = voiceButtons();
    if (index === b.talk) {
      if (voiceTest()) window.VolleyVoiceTest.padTalk(down);
      else window.VolleyVoiceCapture.padTalk(down);
      if (down) haptic('step');
    } else if (index === b.undo && down && !voiceTest()) {
      window.VolleyVoiceCapture.padUndo();
      haptic('negative');
    }
  }
  function handleButton(index) {
    var rt = runtime();
    if (speechMode()) {
      handleSpeechButton(index, true);
      return;
    }
    if (!rt || rt.getState().mode !== 'FOCUS') return;
    if (DPAD[index]) {
      if (rt.padMove(DPAD[index][0], DPAD[index][1])) haptic('step');
      return;
    }
    var found = bindingsOf({ type: 'button', index: index }).filter(function (item) {
      return item.group === 'control';
    });
    var target = found.length ? found[0].target : null;
    if (!target && SHOULDERS.indexOf(index) >= 0) target = 'VALIDATE';
    if (!target && index === SECONDARY_BACK) target = 'BACK';
    if (target === 'VALIDATE') {
      var recording = rt.getState().stage === 'result';
      if (rt.padActivate()) haptic(recording ? 'record' : 'step');
    } else if (target === 'BACK') rt.padBack();
    else if (target === 'UNDO') rt.undo();
  }
  function processButtons(gamepad) {
    var now = Date.now();
    if (!previousButtons[activeIndex]) previousButtons[activeIndex] = [];
    var previous = previousButtons[activeIndex];
    for (var i = 0; i < gamepad.buttons.length; i++) {
      var pressed = !!(gamepad.buttons[i] && (gamepad.buttons[i].pressed || gamepad.buttons[i].value > 0.5));
      if (pressed && !previous[i]) {
        var last = lastPressTime[activeIndex + ':' + i] || 0;
        if (now - last >= 40) {
          lastPressTime[activeIndex + ':' + i] = now;
          handleButton(i);
        }
      } else if (!pressed && previous[i] && speechMode()) handleSpeechButton(i, false);
      previous[i] = pressed;
    }
  }
  // The left stick moves the cursor like the D-pad: one step when pushed, then repeats while held.
  // Both sticks move the cursor; when both are pushed, the one pushed further wins.
  function processStick(gamepad) {
    var rt = runtime();
    if (!rt || rt.getState().mode !== 'FOCUS') return;
    var axes = gamepad.axes || [],
      lx = axes[0] || 0,
      ly = axes[1] || 0,
      rx = axes[2] || 0,
      ry = axes[3] || 0,
      useRight = Math.max(Math.abs(rx), Math.abs(ry)) > Math.max(Math.abs(lx), Math.abs(ly)),
      x = useRight ? rx : lx,
      y = useRight ? ry : ly,
      direction = null;
    if (Math.max(Math.abs(x), Math.abs(y)) >= STICK_THRESHOLD) {
      direction = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
    }
    var now = Date.now();
    if (direction && (direction !== stickDirection || now - stickMovedAt >= STICK_REPEAT_MS)) {
      var step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[direction];
      if (rt.padMove(step[0], step[1])) haptic('step');
      stickMovedAt = now;
    }
    stickDirection = direction;
  }
  function poll() {
    var gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    var gp = activeIndex != null ? gamepads[activeIndex] : null;
    if (gp) {
      activeGamepad = gp;
      if (!handleLearnPress(gp)) {
        processButtons(gp);
        processStick(gp);
      }
    }
    rafId = requestAnimationFrame(poll);
  }
  function onConnected(gamepad) {
    activeIndex = gamepad.index;
    activeGamepad = gamepad;
    disconnected = false;
    previousButtons[activeIndex] = [];
    config.controllerId = gamepad.id;
    config.mapping = gamepad.mapping || 'standard';
    writeObject(STORAGE_KEY, config);
    haptic('connected');
    if (runtime()) runtime().refresh();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(poll);
  }
  function onDisconnected(event) {
    if (activeIndex !== event.gamepad.index) return;
    activeIndex = null;
    activeGamepad = null;
    disconnected = true;
    cancelAnimationFrame(rafId);
    if (runtime()) runtime().refresh();
  }

  // ---------------------------------------------------------------- setup dialog (Settings)
  function openSetup() {
    var overlay = ensureSettings();
    overlay.hidden = false;
    var bindingRows = [
      { group: 'control', target: 'VALIDATE', label: t('gamepad.validate') },
      { group: 'control', target: 'BACK', label: t('gamepad.back') },
      { group: 'control', target: 'UNDO', label: t('gamepad.undo') },
    ];
    overlay.innerHTML =
      '<div class="gamepad-settings-card" role="dialog" aria-modal="true" aria-label="' +
      escapeMarkup(t('gamepad.title')) +
      '"><header><b>' +
      escapeMarkup(t('gamepad.controller', { name: activeGamepad ? activeGamepad.id : t('gamepad.notConnected') })) +
      '</b><button type="button" data-gamepad-close aria-label="' +
      escapeMarkup(t('common.close')) +
      '">✕</button></header><p>' +
      escapeMarkup(
        t('gamepad.status', {
          state: t(activeGamepad ? 'gamepad.connected' : 'gamepad.disconnected'),
          mapping: activeGamepad ? activeGamepad.mapping : config.mapping,
        })
      ) +
      '</p><p>' +
      escapeMarkup(t('gamepad.help')) +
      '</p><div class="gamepad-settings-grid">' +
      bindingRows
        .map(function (row) {
          var input = binding(row.group, row.target);
          return (
            '<div class="gamepad-binding-row"><b>' +
            escapeMarkup(row.label) +
            '</b><span>' +
            escapeMarkup(friendlyName(input)) +
            '</span><button type="button" data-gamepad-change="' +
            row.group +
            ':' +
            row.target +
            '">' +
            escapeMarkup(t('gamepad.change')) +
            '</button><button type="button" data-gamepad-clear="' +
            row.group +
            ':' +
            row.target +
            '" class="clear">' +
            escapeMarkup(t('gamepad.clear')) +
            '</button></div>'
          );
        })
        .join('') +
      '</div><div class="gamepad-settings-options"><label>' +
      escapeMarkup(t('gamepad.haptics')) +
      ' <input type="checkbox" data-gamepad-haptics' +
      (config.haptics ? ' checked' : '') +
      '></label></div><button type="button" data-gamepad-reset class="gamepad-reset">' +
      escapeMarkup(t('gamepad.reset')) +
      '</button></div>';
    if (setupHold) setupHold.refocus();
    else
      setupHold = window.VolleyDom.holdFocus(function () {
        var el = document.getElementById('gamepadSettings');
        return el && !el.hidden ? el : null;
      }, closeSetup);
  }
  // The setup dialog keeps the keyboard while it is open; Escape closes it and gives the focus back.
  var setupHold = null;
  function closeSetup() {
    ensureSettings().hidden = true;
    if (setupHold) setupHold.release();
    setupHold = null;
  }
  function learnBinding(group, target) {
    var overlay = ensureSettings();
    overlay
      .querySelector('.gamepad-settings-card')
      .insertAdjacentHTML(
        'beforeend',
        '<div class="gamepad-learn" role="status">' +
          escapeMarkup(t('gamepad.learn')) +
          '<button type="button" data-gamepad-learn-cancel>' +
          escapeMarkup(t('common.cancel')) +
          '</button></div>'
      );
    var timeout = setTimeout(function () {
      var learn = overlay.querySelector('.gamepad-learn');
      if (learn) learn.remove();
      overlay._learnBinding = null;
      openSetup();
    }, 10000);
    overlay._learnTimeout = timeout;
    overlay._learnBinding = { group: group, target: target };
  }
  function handleSettingClick(event) {
    var target = event.target.closest('button');
    if (!target) return;
    var overlay = ensureSettings();
    if (target.hasAttribute('data-gamepad-close')) closeSetup();
    if (target.hasAttribute('data-gamepad-learn-cancel')) {
      clearTimeout(overlay._learnTimeout);
      overlay._learnBinding = null;
      openSetup();
    }
    if (target.dataset.gamepadChange) {
      var parts = target.dataset.gamepadChange.split(':');
      learnBinding(parts[0], parts[1]);
    }
    if (target.dataset.gamepadClear) {
      var clearParts = target.dataset.gamepadClear.split(':');
      config.bindings = config.bindings.filter(function (item) {
        return !(item.group === clearParts[0] && item.target === clearParts[1]);
      });
      writeObject(STORAGE_KEY, config);
      openSetup();
    }
    if (target.hasAttribute('data-gamepad-reset')) {
      config = defaults();
      writeObject(STORAGE_KEY, config);
      openSetup();
    }
  }
  function handleSettingsChange(event) {
    if (event.target.hasAttribute('data-gamepad-haptics')) config.haptics = event.target.checked;
    writeObject(STORAGE_KEY, config);
  }
  function handleLearnPress(gamepad) {
    var overlay = ensureSettings();
    if (!overlay._learnBinding) return false;
    for (var i = 0; i < gamepad.buttons.length; i++) {
      if (gamepad.buttons[i] && (gamepad.buttons[i].pressed || gamepad.buttons[i].value > 0.5)) {
        var previous = previousButtons[activeIndex] && previousButtons[activeIndex][i];
        if (!previous) {
          var row = overlay._learnBinding;
          // One input per group: the button leaves any other binding of the same group.
          config.bindings = config.bindings.filter(function (item) {
            var sameButton = item.input && item.input.type === 'button' && item.input.index === i;
            return !(item.group === row.group && (sameButton || item.target === row.target));
          });
          config.bindings.push({ group: row.group, target: row.target, input: { type: 'button', index: i } });
          clearTimeout(overlay._learnTimeout);
          overlay._learnBinding = null;
          writeObject(STORAGE_KEY, config);
          openSetup();
          return true;
        }
      }
    }
    return false;
  }

  // ---------------------------------------------------------------- wiring
  window.addEventListener('gamepadconnected', function (event) {
    onConnected(event.gamepad);
  });
  window.addEventListener('gamepaddisconnected', function (event) {
    onDisconnected(event);
  });
  window.addEventListener('blur', function () {
    previousButtons = [];
  });
  var settingsOverlay = ensureSettings();
  settingsOverlay.addEventListener('click', handleSettingClick);
  settingsOverlay.addEventListener('change', handleSettingsChange);
  document.addEventListener('volleylive:open-gamepad', openSetup);

  window.VolleyGamepad = {
    buttonName: function (index) {
      return MAPPING_NAMES[index] || 'B' + index;
    },
    GamepadManager: {
      getActive: function () {
        return activeGamepad;
      },
      getState: function () {
        return { connected: !!activeGamepad, activeIndex: activeIndex, disconnected: disconnected };
      },
    },
    GamepadBindings: {
      getConfig: function () {
        return config;
      },
      save: function (next) {
        config = Object.assign(config, next);
        writeObject(STORAGE_KEY, config);
      },
      friendlyName: friendlyName,
    },
    openSetup: openSetup,
    closeSetup: closeSetup,
    // Test and diagnostics hook: handles one controller button press as if it came from the Gamepad API.
    pressButton: handleButton,
  };
  window.VLGamepad = window.VolleyGamepad;

  var initial = navigator.getGamepads ? navigator.getGamepads() : [];
  for (var i = 0; i < initial.length; i++) {
    if (initial[i]) {
      onConnected(initial[i]);
      break;
    }
  }
})();
