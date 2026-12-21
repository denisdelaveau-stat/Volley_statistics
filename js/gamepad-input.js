/* VolleyLive gamepad support (Browser Gamepad API) and the touch GAMEPAD capture mode.
   - Physical controller in SPEECH (UI-CAPTURE-VOICE-16): R2 held = push-to-talk, L2 = undo (or cancel the listening).
   - Physical controller: the FOCUS capture mode (UI-CAPTURE-21). Every step (players, actions,
     statuses) works the same way: the D-pad or either stick moves the cursor, VALIDATE (○) or L1/R1/L2/R2 picks the
     pointed button, BACK (✕) or □ cancels and goes one step back, UNDO undoes. In the other modes the controller does
     nothing (runtime-input.js offers to switch to FOCUS).
   - Touch GAMEPAD mode: two wheels (players, actions) and three status buttons, drawn by renderInlineCapture().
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
  var ACTIONS = [
    { id: 'service', color: 'var(--rt-action-service-surface)', textColor: 'var(--role-opp-text)' },
    { id: 'reception', color: 'var(--rt-action-reception-surface)', textColor: 'var(--role-opp-text)' },
    { id: 'set', color: 'var(--rt-action-set-surface)', textColor: 'var(--role-mb-text)' },
    { id: 'attack', color: 'var(--rt-action-attack-surface)', textColor: 'var(--role-oh-text)' },
    { id: 'block', color: 'var(--rt-action-block-surface)', textColor: 'var(--role-oh-text)' },
    { id: 'defense', color: 'var(--rt-action-defense-surface)', textColor: 'var(--role-mb-text)' },
    { id: 'freeball', color: 'var(--rt-action-freeball-surface)', textColor: 'var(--role-setter-text)' },
  ];
  var INLINE_ACTIONS = ['reception', 'set', 'attack', 'block', 'defense', 'service'];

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
  var panel = document.getElementById('capturePanel');
  var activeIndex = null;
  var activeGamepad = null;
  var previousButtons = [];
  var lastPressTime = {};
  var stickDirection = null;
  var stickMovedAt = 0;
  var rafId = 0;
  var playerIndex = 0;
  var disconnected = false;

  function runtime() {
    return window.VLRuntimeInput || null;
  }
  function actionLabel(id) {
    var rt = runtime(),
      list = (rt && rt.actions) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label;
    return id;
  }
  function readStoredCapture() {
    return readObject(window.VolleyDomain.STORAGE.captureMatch, null);
  }
  function courtPlayers() {
    var match = readStoredCapture();
    if (!match) return [];
    // PLAYER entry mode: the followed player and T (another player of our team) only (js/entry-mode.js).
    var authors = window.VolleyEntryMode && window.VolleyEntryMode.authors(match);
    if (authors) return authors;
    var out = [];
    if (window.VolleyRotation && match.startingRotation) {
      var events = readObject(window.VolleyDomain.STORAGE.captureEvents, []);
      var replay = window.VolleyRotation.replay(match, events);
      var court = window.VolleyRotation.court(match, replay.rot, replay);
      ['p4', 'p3', 'p2', 'p5', 'p6', 'p1'].forEach(function (position) {
        var number = court[position] && court[position].num;
        if (number != null && out.indexOf(String(number)) < 0) out.push(String(number));
      });
    }
    if (!out.length) {
      ((match.team && match.team.roster) || []).forEach(function (player) {
        if (out.length < 6 && player.present !== false) out.push(String(player.number));
      });
    }
    return out.slice(0, 6);
  }
  function playerMeta(number) {
    var match = readStoredCapture();
    var roster = (match && match.team && match.team.roster) || [];
    for (var i = 0; i < roster.length; i++) {
      if (String(roster[i].number) === String(number)) return roster[i];
    }
    return { number: number, position: '' };
  }
  function roleToken(position) {
    var role = String(position || '').toLowerCase();
    if (role === 'setter' || role === 'set') return 'setter';
    if (role === 'libero' || role === 'lib') return 'libero';
    if (role === 'opposite' || role === 'opp') return 'opp';
    if (role === 'middle' || role === 'mb') return 'mb';
    if (role === 'outside' || role === 'oh') return 'oh';
    return 'libero';
  }
  function roleSurface(position) {
    return 'var(--role-' + roleToken(position) + '-surface)';
  }
  function roleTextColor(position) {
    return 'var(--role-' + roleToken(position) + '-text)';
  }
  var escapeMarkup = window.VolleyDom.esc;
  function polarPoint(radius, angle) {
    var radians = (angle * Math.PI) / 180;
    return { x: 180 + Math.cos(radians) * radius, y: 180 + Math.sin(radians) * radius };
  }
  function sectorPath(index, count) {
    if (count === 1) {
      return (
        'M180 0 A180 180 0 1 1 180 360 A180 180 0 1 1 180 0 Z' + ' M180 125 A55 55 0 1 0 180 235 A55 55 0 1 0 180 125 Z'
      );
    }
    var width = 360 / count;
    var center = -90 + index * width;
    var start = polarPoint(180, center - width / 2);
    var end = polarPoint(180, center + width / 2);
    var innerEnd = polarPoint(55, center + width / 2);
    var innerStart = polarPoint(55, center - width / 2);
    return (
      'M' +
      start.x.toFixed(2) +
      ' ' +
      start.y.toFixed(2) +
      ' A180 180 0 0 1 ' +
      end.x.toFixed(2) +
      ' ' +
      end.y.toFixed(2) +
      ' L' +
      innerEnd.x.toFixed(2) +
      ' ' +
      innerEnd.y.toFixed(2) +
      ' A55 55 0 0 0 ' +
      innerStart.x.toFixed(2) +
      ' ' +
      innerStart.y.toFixed(2) +
      ' Z'
    );
  }
  function sectorLabelPoint(index, count) {
    return polarPoint(119, -90 + index * (360 / count));
  }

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

  // ---------------------------------------------------------------- touch GAMEPAD mode (wheels)
  function renderInlinePlayerWheel() {
    var players = courtPlayers();
    if (!players.length) players = ['#0'];
    var state = runtime() ? runtime().getState() : {};
    var opponentSelected = state.author === 'A';
    return (
      '<div class="gamepad-touch-wheel gamepad-player-circle"><svg viewBox="0 0 360 360" role="group" aria-label="' +
      escapeMarkup(t('gamepad.playerWheel')) +
      '">' +
      '<circle class="gamepad-wheel-disc" cx="180" cy="180" r="178"></circle>' +
      players
        .map(function (number, index) {
          var point = sectorLabelPoint(index, players.length);
          var selected = state.author != null && String(state.author) === String(number);
          var color = roleSurface(playerMeta(number).position);
          var labelColor = roleTextColor(playerMeta(number).position);
          return (
            '<g class="gamepad-touch-sector' +
            (selected ? ' selected' : '') +
            '" data-gamepad-player="' +
            index +
            '" role="button" tabindex="0" aria-label="Joueur numéro ' +
            escapeMarkup(number) +
            '" aria-pressed="' +
            selected +
            '">' +
            '<path d="' +
            sectorPath(index, players.length) +
            '" fill="' +
            color +
            '"></path>' +
            '<text x="' +
            point.x.toFixed(2) +
            '" y="' +
            point.y.toFixed(2) +
            '" fill="' +
            labelColor +
            '">' +
            escapeMarkup(number) +
            '</text></g>'
          );
        })
        .join('') +
      '<g class="gamepad-touch-center gamepad-player-center' +
      (opponentSelected ? ' selected' : '') +
      '" data-gamepad-player="A" role="button" tabindex="0" aria-label="' +
      escapeMarkup(t('runtime.opponent')) +
      '" aria-pressed="' +
      opponentSelected +
      '">' +
      '<circle cx="180" cy="180" r="52"></circle><text x="180" y="180">A</text></g></svg></div>'
    );
  }
  function renderInlineActionWheel() {
    var state = runtime() ? runtime().getState() : {};
    var selectedId = state.action;
    var freeballSelected = selectedId === 'freeball';
    return (
      '<div class="gamepad-touch-wheel gamepad-action-circle"><svg viewBox="0 0 360 360" role="group" aria-label="' +
      escapeMarkup(t('gamepad.actionWheel')) +
      '">' +
      '<circle class="gamepad-wheel-disc" cx="180" cy="180" r="178"></circle>' +
      INLINE_ACTIONS.map(function (actionId, index) {
        var action = ACTIONS.filter(function (item) {
          return item.id === actionId;
        })[0];
        var label = actionLabel(actionId);
        var point = sectorLabelPoint(index, INLINE_ACTIONS.length);
        var selected = selectedId === actionId;
        return (
          '<g class="gamepad-touch-sector' +
          (selected ? ' selected' : '') +
          '" data-gamepad-action="' +
          action.id +
          '" role="button" tabindex="0" aria-label="' +
          escapeMarkup(label) +
          '" aria-pressed="' +
          selected +
          '">' +
          '<path d="' +
          sectorPath(index, INLINE_ACTIONS.length) +
          '" fill="' +
          action.color +
          '"></path>' +
          '<text x="' +
          point.x.toFixed(2) +
          '" y="' +
          point.y.toFixed(2) +
          '" fill="' +
          action.textColor +
          '">' +
          escapeMarkup(label) +
          '</text></g>'
        );
      }).join('') +
      '<g class="gamepad-touch-center gamepad-action-center' +
      (freeballSelected ? ' selected' : '') +
      '" data-gamepad-action="freeball" role="button" tabindex="0" aria-label="' +
      escapeMarkup(t('stats.freeball')) +
      '" aria-pressed="' +
      freeballSelected +
      '">' +
      '<circle cx="180" cy="180" r="52"></circle><text x="180" y="180">R</text></g></svg></div>'
    );
  }
  // The three results, or the grades of the selected action (serve, reception).
  function statusColumn() {
    var state = runtime() ? runtime().getState() : {},
      graded = window.VolleyDomain.grading.choices[state.action],
      html = graded
        ? graded
            .map(function (c) {
              var label = window.VolleyI18n.t('grade.' + state.action + '.' + c.id);
              return (
                '<button type="button" class="gamepad-inline-status graded ' +
                c.tone +
                '" data-gamepad-status="' +
                c.result +
                '"' +
                (c.quality ? ' data-gamepad-quality="' + c.quality + '"' : '') +
                '>' +
                escapeMarkup(label) +
                '</button>'
              );
            })
            .join('')
        : '<button type="button" class="gamepad-inline-status positive" data-gamepad-status="positive" aria-label="' +
          escapeMarkup(t('gamepad.positive')) +
          '">✓</button>' +
          '<button type="button" class="gamepad-inline-status neutral" data-gamepad-status="neutral" aria-label="' +
          escapeMarkup(t('gamepad.neutral')) +
          '">O</button>' +
          '<button type="button" class="gamepad-inline-status negative" data-gamepad-status="error" aria-label="' +
          escapeMarkup(t('gamepad.negative')) +
          '">✕</button>';
    return (
      '<div class="gamepad-inline-status' +
      (graded && graded.length === 4 ? ' four' : '') +
      '" aria-label="' +
      escapeMarkup(t('gamepad.statusGroup')) +
      '">' +
      html +
      '</div>'
    );
  }
  function renderInlineCapture() {
    var host = document.getElementById('gamepadInlineView');
    if (!host) return;
    host.innerHTML =
      '<div class="gamepad-inline-layout">' +
      renderInlinePlayerWheel() +
      statusColumn() +
      renderInlineActionWheel() +
      '</div>';
  }
  function touchStatus(result, quality) {
    var rt = runtime();
    if (!rt) return;
    var state = rt.getState();
    if (!state.author || !state.action) return;
    rt.commit(result === 'positive' ? 'point' : result, 'touch', quality);
  }
  function touchPlayer(index) {
    var players = courtPlayers();
    if (!players.length || !runtime()) return;
    playerIndex = ((index % players.length) + players.length) % players.length;
    runtime().selectPlayer(players[playerIndex]);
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
  if (panel) {
    panel.addEventListener('click', function (event) {
      var status = event.target.closest('[data-gamepad-status]');
      var player = event.target.closest('[data-gamepad-player]');
      var action = event.target.closest('[data-gamepad-action]');
      if (status) touchStatus(status.dataset.gamepadStatus, status.dataset.gamepadQuality);
      if (player) {
        if (player.dataset.gamepadPlayer === 'A') {
          if (runtime()) runtime().selectPlayer('A');
        } else touchPlayer(Number(player.dataset.gamepadPlayer));
      }
      if (action && runtime()) runtime().selectAction(action.dataset.gamepadAction);
    });
    panel.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      var target = event.target.closest('[data-gamepad-player], [data-gamepad-action]');
      if (!target) return;
      event.preventDefault();
      event.stopPropagation();
      target.click();
    });
  }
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
    renderInlineCapture: renderInlineCapture,
    // Test and diagnostics hook: handles one controller button press as if it came from the Gamepad API.
    pressButton: handleButton,
  };
  window.VLGamepad = window.VolleyGamepad;
  if (runtime() && runtime().getState().mode === 'GAMEPAD') renderInlineCapture();

  var initial = navigator.getGamepads ? navigator.getGamepads() : [];
  for (var i = 0; i < initial.length; i++) {
    if (initial[i]) {
      onConnected(initial[i]);
      break;
    }
  }
})();
