/* VolleyLive capture input: FOCUS / POKER (FLOW) / GAMEPAD / SPEECH modes, undo and substitutions.
   Spec: docs/specs/UI-CAPTURE.md, docs/specs/UI-SUBS.md. */
(function () {
  'use strict';
  var VC = window.VolleyCapture,
    M = VC && VC.match,
    panel = document.getElementById('capturePanel');
  if (!M || !VC.commit || !panel) return;
  var t = window.VolleyI18n.t;
  // Entry mode of the match (js/entry-mode.js, docs/specs/UI-WIZARD.md): FULL keeps everything below as it was;
  // PLAYER offers the followed player (selected by default), T (another player of our team) and A; SCORE replaces the
  // input with two buttons.
  var EM = window.VolleyEntryMode,
    ENTRY = EM ? EM.of(M) : 'FULL',
    FOCUS_N = EM ? EM.focusPlayer(M) : null;
  var SETTINGS_KEY = window.VolleyDomain.STORAGE.runtimeInputPreferences,
    EVENTS_KEY = window.VolleyDomain.STORAGE.captureEvents;
  // SPEECH (voice, js/voice-capture.js) is the last tab (UI-CAPTURE-VOICE). BOARD (id SPEED) was removed: a stored
  // SPEED preference falls back to the default mode.
  var MODES = ['FOCUS', 'FLOW', 'GAMEPAD', 'SPEECH'];
  var FIT_MODES = ['FOCUS', 'FLOW', 'GAMEPAD', 'SPEECH'];
  // FOCUS player layout: by rotation zone (p4 p3 p2 / p5 p6 p1, A below) or fixed by role (A above, UI-CAPTURE-22).
  var FOCUS_LAYOUTS = ['rotation', 'fixed'];
  var ACTIONS = [
    { id: 'service', code: 'SERVE', label: t('action.service'), family: 'serve' },
    { id: 'reception', code: 'RECEPTION', label: t('action.reception'), family: 'build' },
    { id: 'set', code: 'SET', label: t('action.set'), family: 'build' },
    { id: 'attack', code: 'ATTACK', label: t('action.attack'), family: 'offence' },
    { id: 'block', code: 'BLOCK', label: t('action.block'), family: 'offence' },
    { id: 'defense', code: 'DEFENCE', label: t('action.defense'), family: 'defence' },
    { id: 'freeball', code: 'RELANCE', label: t('action.freeball'), family: 'defence', full: true },
  ];
  var FOCUS_ACTION_ORDER = ['service', 'block', 'set', 'reception', 'attack', 'defense', 'freeball'];
  var RESULTS = [
    { id: 'point', code: 'POSITIVE', label: t('result.point'), css: 'positive', symbol: '+' },
    { id: 'neutral', code: 'NEUTRAL', label: t('result.neutral'), css: 'neutral', symbol: '−' },
    { id: 'error', code: 'ERROR', label: t('result.error'), css: 'error', symbol: '×' },
  ];
  var PREFERRED = {
    opp: ['service', 'attack', 'block'],
    mb: ['service', 'attack', 'block'],
    oh: ['service', 'reception', 'attack'],
    libero: ['reception', 'defense', 'freeball'],
    setter: ['service', 'set', 'defense'],
  };
  // Displayed role codes (UI-PLAYER-CARD-20); events keep the data codes of VolleyDomain.ROLE_CODES.
  var ROLE_LABEL = {
    setter: window.VolleyPlayerUI.roleShort('setter'),
    oh: window.VolleyPlayerUI.roleShort('oh'),
    mb: window.VolleyPlayerUI.roleShort('mb'),
    opp: window.VolleyPlayerUI.roleShort('opp'),
    libero: window.VolleyPlayerUI.roleShort('libero'),
  };
  var state = {
    mode: 'FOCUS',
    stage: 'player',
    author: null,
    action: null,
    pending: false,
    lockedUntil: 0,
    error: '',
    feedback: '',
  };
  // Substitution sheet (FIVB Rule 15, js/index-substitution-rules.js): out = player chosen to leave, error = refusal.
  var Subs = window.VolleySubstitutions;
  var subState = { out: null, error: '', unable: false };
  var prefs = readPrefs();
  state.mode = prefs.runtimeMode;
  toFocusPlayer();
  document.documentElement.classList.add('runtime-capture-active');
  document.documentElement.setAttribute('data-entry-mode', ENTRY);
  document.documentElement.setAttribute('data-runtime-mode', state.mode);

  var esc = window.VolleyDom.esc;
  function readObject(key, fallback) {
    var value = window.VolleyDomain.readStored(key, null);
    return value && typeof value === 'object' ? value : fallback;
  }
  // Parsed journal of the match (events(), below).
  var cachedEvents = { raw: null, list: [] };
  function writeObject(key, value) {
    if (key === EVENTS_KEY) cachedEvents.raw = null;
    localStorage.setItem(key, JSON.stringify(value));
  }
  function saveReason(error) {
    if (window.VolleyLibraryStorage && window.VolleyLibraryStorage.isQuota(error)) return t('runtime.storageFull');
    return (error && error.message) || t('runtime.unknownError');
  }
  // Records a substitution in the match and the journal, or nothing: on a failure (full storage) the sheet stays open
  // with the reason, the match keeps its previous substitutions.
  function recordSubstitution(built, list) {
    M.subs = M.subs || [];
    M.subs.push(built.sub);
    try {
      writeObject(window.VolleyDomain.STORAGE.captureMatch, M);
      if (typeof VC.logSubstitution === 'function') VC.logSubstitution(built.event);
      else {
        list.push(built.event);
        writeObject(EVENTS_KEY, list);
      }
      return true;
    } catch (error) {
      M.subs.pop();
      try {
        writeObject(window.VolleyDomain.STORAGE.captureMatch, M);
      } catch (ignored) {
        // Writing back the previous match does not grow the storage.
      }
      subState.error = t('runtime.errorSave', { reason: saveReason(error) });
      renderSubs();
      return false;
    }
  }
  function defaultMode() {
    return window.matchMedia && window.matchMedia('(max-width:620px)').matches ? 'FOCUS' : 'FLOW';
  }
  function readPrefs() {
    var raw = readObject(SETTINGS_KEY, {}),
      changed = false;
    if (MODES.indexOf(raw.runtimeMode) < 0) {
      raw.runtimeMode = defaultMode();
      changed = true;
    }
    if (typeof raw.runtimeHighlights !== 'boolean') {
      raw.runtimeHighlights = true;
      changed = true;
    }
    if (typeof raw.runtimeHaptics !== 'boolean') {
      raw.runtimeHaptics = false;
      changed = true;
    }
    if (FOCUS_LAYOUTS.indexOf(raw.runtimeFocusLayout) < 0) {
      raw.runtimeFocusLayout = 'rotation';
      changed = true;
    }
    if (changed) writeObject(SETTINGS_KEY, raw);
    return raw;
  }
  function savePrefs(next) {
    var raw = readObject(SETTINGS_KEY, {});
    Object.keys(next).forEach(function (k) {
      raw[k] = next[k];
    });
    writeObject(SETTINGS_KEY, raw);
    prefs = readPrefs();
  }
  // The journal of the match, parsed once per stored text (audit lot F): a tap reads it up to 19 times. The stored text
  // is compared on each read, so a write by another module (js/index-capture-tools.js) is seen at once; a write of this
  // module clears the copy first, so a list changed here and not saved (full storage) is never served again.
  function events() {
    var raw;
    try {
      raw = localStorage.getItem(EVENTS_KEY);
    } catch (error) {
      return [];
    }
    if (raw !== null && raw === cachedEvents.raw) return cachedEvents.list;
    var list = readObject(EVENTS_KEY, []);
    cachedEvents = { raw: raw, list: Array.isArray(list) ? list : [] };
    return cachedEvents.list;
  }
  function currentSetEvents() {
    return events().filter(function (e) {
      return Number(e.set || e.setNumber || 1) === Number(M.currentSet || 1);
    });
  }
  function player(number) {
    var list = (M.team && M.team.roster) || [];
    for (var i = 0; i < list.length; i++) if (String(list[i].number) === String(number)) return list[i];
    return null;
  }
  function role(playerInfo) {
    var value = String((playerInfo && playerInfo.position) || '').toLowerCase();
    return (
      {
        set: 'setter',
        setter: 'setter',
        lib: 'libero',
        libero: 'libero',
        opposite: 'opp',
        opp: 'opp',
        outside: 'oh',
        oh: 'oh',
        middle: 'mb',
        mb: 'mb',
      }[value] || value
    );
  }
  function authorRole() {
    return state.author === 'A' ? 'opponent' : role(player(state.author));
  }
  function isPreferred(actionId) {
    return !!(
      state.author &&
      state.author !== 'A' &&
      prefs.runtimeHighlights &&
      (PREFERRED[authorRole()] || []).indexOf(actionId) > -1
    );
  }
  function isPortraitOrientation() {
    return !!(window.matchMedia && window.matchMedia('(orientation: portrait)').matches);
  }
  function setFocusLayout(value) {
    if (FOCUS_LAYOUTS.indexOf(value) < 0) return;
    savePrefs({ runtimeFocusLayout: value });
    render();
    refreshPrefs();
  }
  function focusLayoutOptions() {
    return (
      '<fieldset class="runtime-layout-options runtime-focus-layout-options"><legend>' +
      esc(t('runtime.focusLayoutTitle')) +
      '</legend><div>' +
      FOCUS_LAYOUTS.map(function (value) {
        var active = prefs.runtimeFocusLayout === value;
        return (
          '<button type="button" data-focus-layout="' +
          value +
          '" class="' +
          (active ? 'active' : '') +
          '" aria-pressed="' +
          (active ? 'true' : 'false') +
          '">' +
          esc(t(value === 'fixed' ? 'runtime.focusLayoutFixed' : 'runtime.focusLayoutRotation')) +
          '</button>'
        );
      }).join('') +
      '</div></fieldset>'
    );
  }
  function modeLabel(mode) {
    return mode === 'FLOW' ? 'POKER' : mode;
  }
  function actionMeta(id) {
    for (var i = 0; i < ACTIONS.length; i++) if (ACTIONS[i].id === id) return ACTIONS[i];
    return null;
  }
  function resultMeta(id) {
    for (var i = 0; i < RESULTS.length; i++) if (RESULTS[i].id === id) return RESULTS[i];
    return null;
  }
  var Grading = window.VolleyDomain.grading;
  function gradeLabel(action, id) {
    return t('grade.' + action + '.' + id);
  }
  // The choices offered for an action: the grades of a serve or a reception, else Point, Neutral and Error.
  function choicesFor(action) {
    var graded = Grading.choices[action];
    if (graded)
      return graded.map(function (c) {
        return {
          result: c.result,
          quality: c.quality,
          css: c.tone,
          id: c.id,
          graded: true,
          label: gradeLabel(action, c.id),
        };
      });
    return RESULTS.map(function (r) {
      return { result: r.id, quality: null, css: r.css, id: r.id, graded: false, label: r.label };
    });
  }
  // The choice of a record; a ball in play without its quality (older match, « continue » said) stays neutral.
  function choiceMeta(action, result, quality) {
    var found = choicesFor(action).filter(function (c) {
      return c.result === result && (c.quality || null) === (quality || null);
    })[0];
    if (found) return found;
    var r = resultMeta(result);
    return r ? { result: r.id, quality: null, css: r.css, id: r.id, graded: false, label: r.label } : null;
  }
  function resultAttributes(c) {
    return ' data-runtime-result="' + c.result + '"' + (c.quality ? ' data-runtime-quality="' + c.quality + '"' : '');
  }
  // PLAYER: after each recording (and at the start) the followed player is selected again: only the action and the status
  // are left to enter.
  function toFocusPlayer() {
    if (!FOCUS_N) return;
    state.author = FOCUS_N;
    state.action = null;
    state.stage = 'action';
  }
  function authorText() {
    if (state.author === 'A') return t('runtime.opponentAuthor');
    if (state.author === 'T') return t('runtime.team');
    var p = player(state.author),
      text = p
        ? '#' + p.number + ' · ' + (ROLE_LABEL[role(p)] || String(role(p) || '').toUpperCase())
        : '#' + state.author;
    // PLAYER: the followed player's rotation zone, followed rally by rally; unknown when not given at the set start.
    if (FOCUS_N && String(state.author) === FOCUS_N) {
      var zone = window.VolleyRotation
        ? EM.focusZone(M, window.VolleyRotation.replay(M, currentSetEvents()).rot)
        : null;
      text += ' · ' + (zone ? zone.toUpperCase() : t('runtime.focusZoneUnknown'));
    }
    return text;
  }
  function scoreNow() {
    return window.VolleySets ? window.VolleySets.score(events(), M.currentSet || 1) : { a: 0, b: 0 };
  }
  function courtPlayers() {
    if (FOCUS_N) return EM.authors(M);
    var out = [],
      setEvents = currentSetEvents();
    if (window.VolleyRotation && M.startingRotation) {
      var replay = window.VolleyRotation.replay(M, setEvents),
        court = window.VolleyRotation.court(M, replay.rot, replay),
        positions = ['p4', 'p3', 'p2', 'p5', 'p6', 'p1'];
      positions.forEach(function (pos) {
        var n = court[pos] && court[pos].num;
        if (n != null && out.indexOf(String(n)) < 0) out.push(String(n));
      });
    }
    if (out.length < 6) {
      var fallback = (M.team && M.team.roster) || [];
      fallback
        .filter(function (p) {
          return p.present !== false;
        })
        .forEach(function (p) {
          if (out.length < 6 && out.indexOf(String(p.number)) < 0) out.push(String(p.number));
        });
    }
    return out.slice(0, 6);
  }
  function teamButton() {
    var selected = state.author === 'T';
    return (
      '<button type="button" class="runtime-player runtime-team-tile' +
      (selected ? ' selected' : '') +
      '" data-runtime-author="T" aria-pressed="' +
      (selected ? 'true' : 'false') +
      '" aria-label="' +
      esc(t('runtime.team')) +
      '"><span class="number">T</span><span class="role">' +
      esc(t('runtime.team')) +
      '</span><span class="name">' +
      esc(t('runtime.teamDetail')) +
      '</span></button>'
    );
  }
  function playerButton(number, court) {
    if (number === 'T') return teamButton();
    var p = player(number) || { number: number, name: '', position: '' },
      r = role(p),
      selected = String(state.author) === String(number);
    return (
      '<button type="button" class="runtime-player runtime-role-' +
      esc(r) +
      (selected ? ' selected' : '') +
      '" data-runtime-author="' +
      esc(number) +
      '" aria-pressed="' +
      (selected ? 'true' : 'false') +
      '" aria-label="' +
      esc(t('runtime.playerLabel')) +
      ' ' +
      esc(number) +
      ' ' +
      esc(ROLE_LABEL[r] || r) +
      '"><span class="number">' +
      esc(number) +
      '</span><span class="role">' +
      esc(ROLE_LABEL[r] || String(r || '').toUpperCase()) +
      '</span>' +
      (court ? '' : '<span class="name">' + esc(p.name || '') + '</span>') +
      '</button>'
    );
  }
  function opponentButton() {
    var selected = state.author === 'A';
    return (
      '<button type="button" class="runtime-player runtime-opponent-tile' +
      (selected ? ' selected' : '') +
      '" data-runtime-author="A" aria-pressed="' +
      (selected ? 'true' : 'false') +
      '" aria-label="' +
      esc(t('runtime.opponent')) +
      '"><span class="number">A</span><span class="role">' +
      esc(t('runtime.opponent')) +
      '</span></button>'
    );
  }
  // Fixed FOCUS layout (UI-CAPTURE-22): six slots in reading order, whatever the rotation.
  //   row 1: front-row outside hitter (attacks from zone 4) · middle blocker · opposite
  //   row 2: libero (or the second middle) · setter · back-row outside hitter (pipe)
  // courtPlayers() lists p4 p3 p2 (front row) then p5 p6 p1. Players matching no slot fill the empty ones.
  function fixedFocusSlots(list) {
    var slots = [null, null, null, null, null, null],
      used = {},
      info = list.map(function (number, index) {
        return { number: number, role: role(player(number)), front: index < 3 };
      });
    function take(slot, test) {
      if (slots[slot] != null) return;
      for (var i = 0; i < info.length; i++) {
        if (!used[info[i].number] && test(info[i])) {
          slots[slot] = info[i].number;
          used[info[i].number] = true;
          return;
        }
      }
    }
    take(1, function (p) {
      return p.role === 'mb' && p.front;
    });
    take(1, function (p) {
      return p.role === 'mb';
    });
    take(2, function (p) {
      return p.role === 'opp';
    });
    take(0, function (p) {
      return p.role === 'oh' && p.front;
    });
    take(5, function (p) {
      return p.role === 'oh';
    });
    take(0, function (p) {
      return p.role === 'oh';
    });
    take(4, function (p) {
      return p.role === 'setter';
    });
    take(3, function (p) {
      return p.role === 'libero';
    });
    take(3, function (p) {
      return p.role === 'mb';
    });
    for (var s = 0; s < slots.length; s++) {
      take(s, function () {
        return true;
      });
    }
    return slots;
  }
  function plainPlayers() {
    var players = courtPlayers(),
      tiles;
    if (prefs.runtimeFocusLayout === 'fixed' && !FOCUS_N) {
      // A on top in the middle, then the two rows of fixed slots; the controller cursor starts on the middle blocker.
      tiles =
        opponentButton().replace('<button ', '<button style="grid-row:1;grid-column:2" ') +
        fixedFocusSlots(players)
          .map(function (number, slot) {
            if (number == null) return '';
            return playerButton(number, false).replace(
              '<button ',
              '<button style="grid-row:' +
                (2 + Math.floor(slot / 3)) +
                ';grid-column:' +
                (1 + (slot % 3)) +
                '" data-focus-slot="' +
                slot +
                '"' +
                (slot === 1 ? ' data-pad-default' : '') +
                ' '
            );
          })
          .join('');
    } else {
      tiles =
        players
          .map(function (n) {
            return playerButton(n, false);
          })
          .join('') + opponentButton();
    }
    return (
      '<div class="runtime-panel is-focus"><div class="runtime-player-grid runtime-focus-' +
      (prefs.runtimeFocusLayout === 'fixed' ? 'fixed' : 'rotation') +
      '">' +
      tiles +
      '</div>' +
      '</div>'
    );
  }
  function authorChip(withAction) {
    var text = state.author ? authorText() : t('runtime.noAuthor');
    if (withAction && state.action) {
      var a = actionMeta(state.action);
      text += ' · ' + (a ? a.label : state.action);
    }
    return '<div class="runtime-author-chip"><span>' + esc(text) + '</span></div>';
  }
  function inlineTools(canBack) {
    return (
      '<div class="runtime-inline-tools">' +
      (canBack ? '<button type="button" data-runtime-back>' + esc(t('runtime.back')) + '</button>' : '') +
      '<button type="button" data-runtime-change>' +
      esc(t('runtime.changeAuthor')) +
      '</button></div>'
    );
  }
  function actionGrid(flow, order) {
    var actions = order
      ? order.map(function (id) {
          return ACTIONS.filter(function (action) {
            return action.id === id;
          })[0];
        })
      : ACTIONS;
    return (
      '<div class="runtime-action-grid">' +
      actions
        .map(function (a) {
          var pref = isPreferred(a.id),
            secondary = state.author && state.author !== 'A' && prefs.runtimeHighlights && !pref,
            disabled = flow && !state.author,
            selected = state.action === a.id;
          return (
            '<button type="button" class="runtime-action family-' +
            a.family +
            (a.full ? ' full' : '') +
            (pref ? ' preferred' : '') +
            (secondary ? ' secondary' : '') +
            (selected ? ' selected' : '') +
            '" data-runtime-action="' +
            a.id +
            '"' +
            (disabled ? ' disabled' : '') +
            ' aria-pressed="' +
            (selected ? 'true' : 'false') +
            '">' +
            esc(a.label) +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  // FOCUS status buttons. With the fixed player layout and a controller connected, Point moves to the center and
  // gets the controller cursor by default; Continue moves to the left (UI-CAPTURE-22).
  function focusStatusSwapped() {
    return prefs.runtimeFocusLayout === 'fixed' && padConnected();
  }
  function resultGrid() {
    var enabled = !!(state.author && state.action) && !state.pending && Date.now() >= state.lockedUntil,
      swapped = focusStatusSwapped(),
      choices = choicesFor(state.action),
      // Under the controller cursor by default: Point, or the good grade of a serve or a reception.
      preferred = Grading.choices[state.action] ? 'good' : 'point';
    // With the swap the default button of a row of three is in the middle (UI-CAPTURE-22).
    if (swapped && choices.length === 3) {
      var middle = choices.filter(function (c) {
        return c.id === preferred;
      })[0];
      if (choices.indexOf(middle) === 0) choices = [choices[1], middle, choices[2]];
    }
    return (
      '<div class="runtime-result-grid' +
      (choices.length === 4 ? ' four' : '') +
      '">' +
      choices
        .map(function (c) {
          return (
            '<button type="button" class="runtime-result ' +
            c.css +
            (c.graded ? ' graded' : '') +
            '"' +
            resultAttributes(c) +
            (swapped && c.id === preferred ? ' data-pad-default' : '') +
            (enabled ? '' : ' disabled') +
            '>' +
            esc(c.label) +
            (c.graded && state.action === 'service' && c.quality
              ? '<small>' + esc(t('grade.service.' + c.id + 'Hint')) + '</small>'
              : '') +
            '</button>'
          );
        })
        .join('') +
      '</div><p class="runtime-immediate">' +
      esc(t('runtime.immediate')) +
      '</p>'
    );
  }
  function focusLayout() {
    var playerStep = state.stage === 'player',
      resultStep = state.stage === 'result',
      step = playerStep ? t('runtime.step1') : resultStep ? t('runtime.step3') : t('runtime.step2'),
      question = playerStep ? '' : resultStep ? t('runtime.whichResult') : t('runtime.whichAction'),
      context = playerStep
        ? '<div class="runtime-focus-context" aria-hidden="true"></div>'
        : '<div class="runtime-focus-context">' + authorChip(resultStep) + inlineTools(resultStep) + '</div>',
      content = playerStep
        ? plainPlayers()
        : '<div class="runtime-panel">' +
          (resultStep ? resultGrid() : actionGrid(false, FOCUS_ACTION_ORDER)) +
          '</div>';
    return (
      '<section class="runtime-stage runtime-focus-stage' +
      (resultStep ? ' runtime-focus-status' : '') +
      '">' +
      context +
      '<h2 class="runtime-question"><span class="runtime-kicker">' +
      esc(step) +
      '</span>' +
      esc(question) +
      '</h2>' +
      content +
      '</section>'
    );
  }
  function flowLayout() {
    var players = courtPlayers();
    return (
      '<section class="runtime-stage runtime-flow-screen" aria-label="Manual action capture">' +
      '<div class="runtime-flow-last">' +
      esc(flowLastEvent()) +
      '</div><div class="runtime-flow-actions">' +
      '<div class="runtime-flow-action-grid">' +
      ACTIONS.map(function (action) {
        var selected = state.action === action.id;
        return (
          '<button type="button" class="runtime-flow-action' +
          (selected ? ' selected' : '') +
          (isPreferred(action.id) ? ' preferred' : '') +
          '" data-runtime-action="' +
          action.id +
          '" aria-pressed="' +
          (selected ? 'true' : 'false') +
          '">' +
          esc(action.label) +
          '</button>'
        );
      }).join('') +
      '<div class="runtime-flow-status-grid">' +
      choicesFor(state.action)
        .map(function (c) {
          var allowed = flowStatusAllowed(c.result),
            label = c.graded ? c.label : flowStatusLabel(c.result);
          return (
            '<button type="button" class="runtime-flow-status ' +
            c.css +
            (c.graded ? ' graded graded-' + state.action + ' grade-' + c.id : '') +
            '"' +
            resultAttributes(c) +
            (allowed && !state.pending && Date.now() >= state.lockedUntil ? '' : ' disabled') +
            ' aria-label="' +
            esc(label) +
            '">' +
            (c.graded
              ? '<em>' + esc(label) + '</em>'
              : '<b>' +
                (c.result === 'point' ? '✓' : c.result === 'neutral' ? 'O' : '✕') +
                '</b><span>' +
                esc(label) +
                '</span>') +
            '</button>'
          );
        })
        .join('') +
      '</div></div><div class="runtime-flow-players">' +
      '<div class="runtime-flow-player-grid">' +
      players
        .map(function (number) {
          if (number === 'T')
            return (
              '<button type="button" class="runtime-flow-player runtime-flow-team' +
              (state.author === 'T' ? ' selected' : '') +
              '" data-runtime-author="T" aria-pressed="' +
              (state.author === 'T' ? 'true' : 'false') +
              '" aria-label="' +
              esc(t('runtime.team')) +
              '"><b>T</b></button>'
            );
          var p = player(number) || { number: number, position: '' };
          var selected = String(state.author) === String(number);
          var playerRole = role(p);
          return (
            '<button type="button" class="runtime-flow-player runtime-role-' +
            esc(playerRole) +
            (selected ? ' selected' : '') +
            '" data-runtime-author="' +
            esc(number) +
            '" aria-pressed="' +
            (selected ? 'true' : 'false') +
            '"><b>' +
            esc(number) +
            '</b></button>'
          );
        })
        .join('') +
      '<button type="button" class="runtime-flow-player runtime-flow-opponent' +
      (state.author === 'A' ? ' selected' : '') +
      '" data-runtime-author="A" aria-pressed="' +
      (state.author === 'A' ? 'true' : 'false') +
      '"><b>A</b></button>' +
      '</div></div></section>'
    );
  }
  function flowStatusAllowed(resultId) {
    if (!state.author) return false;
    if (state.author === 'A' && !state.action) return resultId !== 'neutral';
    if (!state.action) return false;
    if (resultId !== 'point') return true;
    return ['service', 'attack', 'block'].indexOf(state.action) >= 0;
  }
  function flowLastEvent() {
    var list = events(),
      event = list[list.length - 1];
    if (!event) return t('runtime.noEvent');
    if (event.type === 'SUBSTITUTION')
      return t('runtime.lastSubstitution', { in: event.playerIn, out: event.playerOut });
    var who =
        event.authorSide === 'AWAY' || event.player === 'A'
          ? 'A'
          : '#' + (event.playerNumber != null ? event.playerNumber : event.player),
      actionLabel = (actionMeta(event.action) || {}).label || '',
      action = actionLabel ? actionLabel.charAt(0).toUpperCase() + actionLabel.slice(1).toLowerCase() : '',
      actionText = action ? ' · ' + action : '';
    var graded = Grading.find(event.action, event.result, event.quality);
    return t('runtime.flowLastEvent', {
      who: who,
      action: actionText,
      status: graded ? gradeLabel(event.action, graded.id) : flowStatusLabel(event.result),
    });
  }
  function flowStatusLabel(resultId) {
    return resultId === 'point'
      ? t('runtime.flowStatusPoint')
      : resultId === 'neutral'
        ? t('runtime.flowStatusContinue')
        : t('runtime.flowStatusError');
  }
  // SPEECH: the push-to-talk surface and its messages are drawn by js/voice-capture.js (UI-CAPTURE-VOICE).
  function speechLayout() {
    return (
      '<section class="runtime-stage runtime-speech-layout" aria-label="' +
      esc(t('voice.modeLabel')) +
      '"><div id="voiceCaptureView"></div></section>'
    );
  }
  function gamepadLayout() {
    return (
      '<section class="runtime-stage runtime-gamepad-layout" aria-label="Saisie type manette">' +
      '<p class="gamepad-inline-last-action" role="status">' +
      esc(lastEvent()) +
      '</p><div class="gamepad-inline-toolbar"><button type="button" class="gamepad-inline-tool" data-runtime-undo' +
      (undoDisabled() ? ' disabled' : '') +
      '>↶ ' +
      esc(t('runtime.undo')) +
      '</button>' +
      (Subs
        ? '<button type="button" class="gamepad-inline-tool" data-runtime-sub-open aria-haspopup="dialog">⇄ ' +
          esc(t('subs.title')) +
          '</button>'
        : '') +
      '</div>' +
      '<div id="gamepadInlineView"></div>' +
      '</section>'
    );
  }
  function lastEvent() {
    var list = events(),
      e = list[list.length - 1];
    if (!e) return t('runtime.noEvent');
    if (e.type === 'SUBSTITUTION') return t('runtime.lastSubstitution', { in: e.playerIn, out: e.playerOut });
    var who =
        e.authorSide === 'AWAY' || e.player === 'A'
          ? ENTRY === 'SCORE'
            ? (M.opponent && M.opponent.name) || 'A'
            : 'A'
          : e.player === 'T'
            ? ENTRY === 'SCORE'
              ? (M.team && M.team.name) || t('runtime.team')
              : t('runtime.team')
            : '#' + (e.playerNumber != null ? e.playerNumber : e.player),
      a = (actionMeta(e.action) || {}).label || e.actionCode || String(e.action || '').toUpperCase(),
      graded = Grading.find(e.action, e.result, e.quality),
      s = graded
        ? gradeLabel(e.action, graded.id)
        : e.status === 'POSITIVE' || e.result === 'point'
          ? '+'
          : e.status === 'ERROR' || e.result === 'error'
            ? '×'
            : '−';
    return t('runtime.lastEvent', { who: who, action: a, result: s });
  }
  // FLOW: an author other than the one selected by default counts as a selection in progress.
  function flowSelection() {
    return !!state.author && state.author !== FOCUS_N;
  }
  function undoDisabled() {
    // In FLOW, Undo first clears an in-progress selection (undo()), so it stays available.
    if (state.mode === 'FLOW' && (flowSelection() || state.action)) return false;
    return !events().length;
  }
  function modes() {
    return (
      '<nav class="runtime-mode-tabs" aria-label="' +
      esc(t('runtime.modeLabel')) +
      '">' +
      MODES.map(function (m) {
        return (
          '<button type="button" data-runtime-mode="' +
          m +
          '" class="' +
          (state.mode === m ? 'active' : '') +
          '" aria-pressed="' +
          (state.mode === m ? 'true' : 'false') +
          '">' +
          modeLabel(m) +
          '</button>'
        );
      }).join('') +
      '</nav>'
    );
  }
  // Controller status, shown only while a controller is connected: in FOCUS, a line under the mode tabs with the
  // controls of the current step; in the other modes, a notice offering to switch to FOCUS (UI-CAPTURE-21).
  function voicePadHint() {
    var b = window.VolleyVoicePad ? window.VolleyVoicePad.get() : { talk: 7, undo: 6 },
      name = function (i) {
        return window.VolleyGamepad && window.VolleyGamepad.buttonName ? window.VolleyGamepad.buttonName(i) : 'B' + i;
      };
    return t('voice.padHint', { talk: name(b.talk), undo: name(b.undo) });
  }
  function padHtml() {
    if (!padConnected()) return '';
    if (state.mode === 'FOCUS' || state.mode === 'SPEECH')
      return (
        '<p class="runtime-pad-status" role="status"><b>🎮 ' +
        esc(t('runtime.padConnected')) +
        '</b><span>' +
        esc(state.mode === 'SPEECH' ? voicePadHint() : t('runtime.padHint')) +
        '</span></p>'
      );
    return (
      '<div class="runtime-pad-notice" role="status"><span>🎮 ' +
      esc(t('runtime.padOnlyFocus')) +
      '</span><button type="button" data-runtime-pad-focus>' +
      esc(t('runtime.padSwitchFocus')) +
      '</button></div>'
    );
  }
  // SCORE (mock-up 2): two large buttons; one tap is one point for that team (author T or A, no action).
  function scoreLayout() {
    var serving = window.VolleyRotation ? window.VolleyRotation.replay(M, currentSetEvents()).serving : null;
    function button(side, name) {
      return (
        '<button type="button" class="runtime-score-team runtime-score-' +
        (side === 'T' ? 'us' : 'them') +
        '" data-runtime-score="' +
        side +
        '"><span class="runtime-score-plus">' +
        esc(t('runtime.scorePoint')) +
        '</span><b>' +
        esc(name) +
        '</b>' +
        (serving === (side === 'T' ? 'A' : 'B') ? '<small>' + esc(t('runtime.scoreServes')) + '</small>' : '') +
        '</button>'
      );
    }
    return (
      '<section class="runtime-stage runtime-score-stage">' +
      button('T', (M.team && M.team.name) || t('runtime.team')) +
      button('A', (M.opponent && M.opponent.name) || t('runtime.opponent')) +
      '</section>'
    );
  }
  function scorePoint(side) {
    if (captureLocked() || state.pending || Date.now() < state.lockedUntil) return;
    state.author = side;
    state.action = null;
    commit('point', 'touch');
  }
  function rootHtml() {
    if (ENTRY === 'SCORE')
      return (
        '<div class="runtime-shell" data-runtime-layout="SCORE">' +
        scoreLayout() +
        '<p class="runtime-error" role="alert">' +
        esc(state.error) +
        '</p><div class="runtime-footer"><div class="runtime-last"><b>' +
        esc(lastEvent()) +
        '</b></div><button type="button" class="runtime-undo" data-runtime-undo' +
        (undoDisabled() ? ' disabled' : '') +
        '>↶ ' +
        esc(t('runtime.undo')) +
        '</button></div><div class="runtime-feedback" id="runtimeFeedback" role="status" aria-live="polite">' +
        esc(state.feedback) +
        '</div></div>'
      );
    var body =
      state.mode === 'FOCUS'
        ? focusLayout()
        : state.mode === 'GAMEPAD'
          ? gamepadLayout()
          : state.mode === 'SPEECH'
            ? speechLayout()
            : flowLayout();
    var lastAction = lastEvent();
    return (
      '<div class="runtime-shell" data-runtime-layout="' +
      state.mode +
      '">' +
      modes() +
      padHtml() +
      body +
      '<p class="runtime-error" role="alert">' +
      esc(state.error) +
      '</p><div class="runtime-footer"><div class="runtime-last"><b>' +
      esc(lastAction) +
      '</b></div>' +
      (Subs
        ? '<button type="button" class="runtime-sub-open" data-runtime-sub-open aria-haspopup="dialog">⇄ ' +
          esc(t('subs.title')) +
          '</button>'
        : '') +
      '<button type="button" class="runtime-undo" data-runtime-undo' +
      (undoDisabled() ? ' disabled' : '') +
      '>↶ ' +
      esc(t('runtime.undo')) +
      '</button></div><div class="runtime-feedback" id="runtimeFeedback" role="status" aria-live="polite">' +
      esc(state.feedback) +
      '</div></div>'
    );
  }
  function prefsHtml() {
    return (
      '<div class="runtime-prefs-card"><h2>' +
      esc(t('runtime.optionsTitle')) +
      '</h2><p>' +
      esc(t('runtime.optionsHint')) +
      '</p><div class="runtime-pref-modes">' +
      MODES.map(function (m) {
        return (
          '<button type="button" data-runtime-pref-mode="' +
          m +
          '" class="' +
          (state.mode === m ? 'active' : '') +
          '">' +
          modeLabel(m) +
          '</button>'
        );
      }).join('') +
      '</div>' +
      (state.mode === 'FOCUS' ? focusLayoutOptions() : '') +
      '<label class="runtime-switch"><span>' +
      esc(t('runtime.highlight')) +
      '</span><input type="checkbox" data-runtime-highlight' +
      (prefs.runtimeHighlights ? ' checked' : '') +
      '></label><label class="runtime-switch"><span>' +
      esc(t('runtime.haptics')) +
      '</span><input type="checkbox" data-runtime-haptic' +
      (prefs.runtimeHaptics ? ' checked' : '') +
      '></label><button type="button" class="runtime-share" data-runtime-share' +
      (window.VolleySyncStatus && window.VolleySyncStatus.active ? '' : ' hidden') +
      '>🔗 ' +
      esc(t('share.captureButton')) +
      '</button><button type="button" class="runtime-prefs-close" data-runtime-close-options>' +
      esc(t('runtime.done')) +
      '</button></div>'
    );
  }
  function ensureStructure() {
    var steps = panel.querySelector('.steps');
    steps.innerHTML = '<div id="runtimeInputRoot"></div>';
    var head = panel.querySelector('.capture-head');
    if (!head.querySelector('.runtime-brand'))
      head.insertAdjacentHTML(
        'afterbegin',
        '<div class="runtime-brand"><span class="runtime-brand-ball">◉</span><span>Volley Horizon</span></div>'
      );
    if (!head.querySelector('.runtime-head-meta'))
      head.insertAdjacentHTML(
        'beforeend',
        '<div class="runtime-head-meta"><span class="runtime-set">S' +
          esc(M.currentSet || 1) +
          '</span><button type="button" class="runtime-options-button" data-runtime-options aria-label="' +
          esc(t('runtime.optionsLabel')) +
          '">☰</button></div>'
      );
    var overlay = document.createElement('div');
    overlay.className = 'runtime-prefs';
    overlay.id = 'runtimePrefs';
    overlay.hidden = true;
    overlay.innerHTML = prefsHtml();
    document.body.appendChild(overlay);
    var subs = document.createElement('div');
    subs.className = 'runtime-prefs runtime-subs';
    subs.id = 'runtimeSubs';
    subs.hidden = true;
    document.body.appendChild(subs);
  }
  function render() {
    var root = document.getElementById('runtimeInputRoot');
    if (!root) return;
    document.documentElement.setAttribute('data-runtime-mode', state.mode);
    // Modes whose layout is fitted to the screen height (runtime-input.css, "Fit-to-screen capture layout").
    document.documentElement.classList.toggle('runtime-fit', FIT_MODES.indexOf(state.mode) >= 0);
    root.innerHTML = rootHtml();
    var setLabel = panel.querySelector('.runtime-set');
    if (setLabel) setLabel.textContent = 'S' + (M.currentSet || 1);
    if (state.mode === 'GAMEPAD' && window.VolleyGamepad) {
      window.VolleyGamepad.renderInlineCapture();
    }
    if (state.mode === 'SPEECH' && window.VolleyVoiceCapture) window.VolleyVoiceCapture.renderInline();
    if (state.feedback) {
      var f = document.getElementById('runtimeFeedback');
      if (f) {
        f.classList.remove('show');
        void f.offsetWidth;
        f.classList.add('show');
      }
      state.feedback = '';
    }
    // Status buttons are disabled while the double-tap guard runs; render again when it ends so a selection made
    // during the guard does not leave them disabled until the next tap.
    clearTimeout(lockRenderTimer);
    var lockLeft = state.lockedUntil - Date.now();
    if (lockLeft > 0) lockRenderTimer = setTimeout(render, lockLeft + 10);
    markPad();
  }
  var lockRenderTimer = null;
  function clear(toPlayer) {
    state.author = null;
    state.action = null;
    state.stage = toPlayer === false ? 'action' : 'player';
    state.error = '';
  }
  function setMode(mode, persist) {
    if (MODES.indexOf(mode) < 0 || state.pending) return;
    state.mode = mode;
    state.stage = !state.author ? 'player' : state.action ? 'result' : 'action';
    state.error = '';
    if (persist !== false) savePrefs({ runtimeMode: mode });
    render();
    refreshPrefs();
  }
  function refreshPrefs() {
    var overlay = document.getElementById('runtimePrefs');
    if (overlay) overlay.innerHTML = prefsHtml();
  }
  // A won set locks the capture (#capturePanel.locked, js/index-capture-tools.js). CSS blocks taps on it; this also
  // refuses keyboard or scripted selections, so no stale selection remains when the set is reopened.
  function captureLocked() {
    return panel.classList.contains('locked');
  }
  function chooseAuthor(value) {
    if (captureLocked()) return;
    if (state.pending || (state.mode !== 'FLOW' && Date.now() < state.lockedUntil)) return;
    if (state.mode === 'FLOW') {
      state.author = String(state.author) === String(value) ? null : String(value);
      state.error = '';
      state.stage = state.action ? 'result' : 'action';
      render();
      return;
    }
    state.author = String(value);
    state.action = null;
    state.error = '';
    state.stage = 'action';
    render();
  }
  function chooseAction(value) {
    if (captureLocked()) return;
    if (state.mode === 'FLOW') {
      state.action = state.action === value ? null : value;
      state.error = '';
      state.stage = state.author && state.action ? 'result' : state.author ? 'action' : 'player';
      render();
      return;
    }
    if (!state.author) {
      state.error = t('runtime.errorNoAuthorFirst');
      render();
      return;
    }
    state.action = value;
    state.stage = 'result';
    state.error = '';
    render();
  }
  function goBack() {
    if (state.mode === 'FOCUS') {
      state.action = null;
      state.stage = 'action';
      state.error = '';
      render();
    }
  }
  function changePlayer() {
    clear(true);
    render();
  }
  function uniqueEventId() {
    return 'evt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
  }
  function patchCanonicalEvent(beforeScore, eventId, inputSource) {
    var list = events(),
      e = list[list.length - 1];
    if (!e) return null;
    var p = state.author === 'A' ? null : player(state.author),
      a = actionMeta(state.action),
      r = resultMeta(e.result),
      after = { home: Number(e.scoreA || 0), away: Number(e.scoreB || 0) };
    e.eventId = e.eventId || eventId;
    e.setNumber = Number(e.set || M.currentSet || 1);
    e.authorSide = state.author === 'A' ? 'AWAY' : 'HOME';
    e.playerId = p ? 'player_' + p.number : null;
    e.playerNumber = p ? Number(p.number) : null;
    e.playerRole = p
      ? window.VolleyDomain.ROLE_CODES[role(p)] || String(role(p) || '').toUpperCase()
      : state.author === 'T'
        ? 'TEAM'
        : 'OPPONENT';
    e.actionCode = a ? a.code : state.action == null ? null : String(e.action || '').toUpperCase();
    e.status = r ? r.code : String(e.result || '').toUpperCase();
    e.inputSource = inputSource || 'touch';
    e.scoreBefore = { home: beforeScore.a, away: beforeScore.b };
    e.scoreAfter = after;
    e.inputMode = state.mode;
    e.schemaVersion = 'runtime-input-v1';
    try {
      writeObject(EVENTS_KEY, list);
    } catch (error) {
      // The event is already recorded with the same fields by the capture; only this rewrite failed (full storage):
      // the capture goes on, the next point shows the error.
    }
    return e;
  }
  function haptic() {
    if (prefs.runtimeHaptics && navigator.vibrate)
      try {
        navigator.vibrate(18);
      } catch (error) {
        // Haptic feedback is optional (unsupported or blocked by the browser).
      }
  }
  function commit(result, inputSource, quality) {
    if (state.pending || Date.now() < state.lockedUntil) return;
    if (!state.author) {
      state.error = t('runtime.errorNoAuthor');
      render();
      return;
    }
    // POKER and voice: the opponent may score or concede without an action (UI-CAPTURE, UI-CAPTURE-VOICE).
    var quickModes = state.mode === 'FLOW' || inputSource === 'voice',
      opponentQuickResult =
        (quickModes && state.author === 'A' && (result === 'point' || result === 'error')) ||
        (ENTRY === 'SCORE' && result === 'point');
    if (!state.action && !opponentQuickResult) {
      state.error = t('runtime.errorNoAction');
      render();
      return;
    }
    if (quickModes && !flowStatusAllowed(result)) return;
    if (!resultMeta(result)) {
      state.error = t('runtime.errorBadResult');
      render();
      return;
    }
    state.pending = true;
    state.error = '';
    var beforeCount = events().length,
      beforeScore = scoreNow(),
      eventId = uniqueEventId();
    VC.runtimeContext = { eventId: eventId, inputMode: state.mode, inputSource: inputSource || 'touch' };
    try {
      VC.commit(state.author, state.action, result, quality);
    } catch (error) {
      state.pending = false;
      state.error = t('runtime.errorSave', { reason: saveReason(error) });
      render();
      return;
    } finally {
      VC.runtimeContext = null;
    }
    if (events().length !== beforeCount + 1) {
      state.pending = false;
      state.error = t('runtime.errorNotRecorded');
      render();
      return;
    }
    var committed = patchCanonicalEvent(beforeScore, eventId, inputSource || 'touch'),
      a = actionMeta(state.action),
      r = resultMeta(result);
    var graded = Grading.find(state.action, result, quality);
    state.feedback =
      '✓ ' +
      authorText() +
      ' · ' +
      (a ? a.label : state.action) +
      ' ' +
      (graded ? gradeLabel(state.action, graded.id) : r ? r.symbol : '');
    haptic();
    state.lockedUntil = Date.now() + (state.mode === 'FLOW' || inputSource === 'voice' ? 300 : 500);
    state.pending = false;
    clear(true);
    toFocusPlayer();
    render();
    setTimeout(render, 520);
    document.dispatchEvent(new CustomEvent('volleylive:runtime-event', { detail: { event: committed } }));
  }
  function undo() {
    if (state.pending) return;
    if (state.mode === 'FLOW' && (flowSelection() || state.action)) {
      state.author = null;
      state.action = null;
      state.stage = 'player';
      state.error = '';
      toFocusPlayer();
      render();
      return;
    }
    if (state.mode !== 'FLOW' && Date.now() < state.lockedUntil) return;
    if (typeof VC.deleteLastAction !== 'function') {
      state.error = t('runtime.errorUndoUnavailable');
      render();
      return;
    }
    var ok = VC.deleteLastAction();
    if (ok) {
      clear(true);
      toFocusPlayer();
      state.feedback = t('runtime.undone');
      state.lockedUntil = Date.now() + 460;
      render();
      setTimeout(render, 480);
    } else {
      state.error = t('runtime.errorNothingToUndo');
      render();
    }
  }
  function openOptions() {
    var overlay = document.getElementById('runtimePrefs');
    refreshPrefs();
    overlay.hidden = false;
    var first = overlay.querySelector('button');
    if (first) first.focus();
  }
  function closeOptions() {
    var overlay = document.getElementById('runtimePrefs');
    overlay.hidden = true;
    var button = panel.querySelector('[data-runtime-options]');
    if (button) button.focus();
  }

  // ---- substitutions (FIVB Rule 15) ----
  function rotationState() {
    return window.VolleyRotation.replay(M, currentSetEvents());
  }
  // Keeps the stored type of a player number (numbers in the roster, strings in data attributes).
  function rosterValue(value) {
    var p = player(value);
    return p ? p.number : value;
  }
  function playerLabel(number) {
    var p = player(number) || { number: number, name: '', position: '' },
      r = role(p);
    return (
      '<span class="number">#' +
      esc(number) +
      '</span><span class="role">' +
      esc(ROLE_LABEL[r] || String(r || '').toUpperCase()) +
      '</span><span class="name">' +
      esc(p.name || '') +
      '</span>'
    );
  }
  function subsBlocked() {
    var su = window.VolleySets ? window.VolleySets.summary(M, events()) : null;
    if (su && (su.matchWinner || (su.current && su.current.winner))) return t('subs.blockedSetOver');
    if (Subs.rallyInProgress(currentSetEvents())) return t('subs.blockedRally');
    return '';
  }
  // Liberos (FIVB Rule 19): the acting libero may be replaced by the other libero between two rallies (19.3.2), or
  // declared unable to play (19.4: injury, illness, expulsion). Shown whenever a libero is acting.
  function liberoSwapBlock(setNo) {
    var sw = Subs.liberoSwap(M, setNo, currentSetEvents());
    if (sw.current == null) return '';
    return (
      '<div class="runtime-libero-swap"><p class="runtime-subs-step">' +
      esc(t('subs.liberoTitle', { libero: sw.current })) +
      '</p>' +
      (sw.candidates.length && sw.refusal ? '<p class="runtime-subs-warning">' + esc(t(sw.refusal)) + '</p>' : '') +
      (sw.candidates.length
        ? '<div class="runtime-sub-grid">' +
          sw.candidates
            .map(function (n) {
              return (
                '<button type="button" class="runtime-sub-player" data-libero-swap="' +
                esc(n) +
                '"' +
                (sw.refusal ? ' disabled' : '') +
                '>' +
                playerLabel(n) +
                '<small>' +
                esc(t('subs.liberoSwapFor', { out: sw.current })) +
                '</small></button>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '<button type="button" class="runtime-subs-back runtime-libero-unable-open" data-libero-unable-open>' +
      esc(t('subs.unableOpen', { libero: sw.current })) +
      '</button></div>'
    );
  }
  // Step shown after « Libéro indisponible »: the other libero takes over, or a player is re-designated (19.4).
  function liberoUnableStep(setNo) {
    var u = Subs.liberoUnable(M, setNo, currentSetEvents()),
      list = u.liberos.length ? u.liberos : u.players,
      attr = u.liberos.length ? 'data-libero-unable' : 'data-libero-redesignate',
      hint = u.liberos.length ? 'subs.unableTakeOver' : 'subs.redesignateHint';
    return (
      '<p class="runtime-subs-step">' +
      esc(t('subs.unableTitle', { libero: u.current })) +
      '</p><p class="runtime-subs-warning">' +
      esc(t('subs.unableWarning', { libero: u.current })) +
      '</p>' +
      (u.refusal
        ? '<p class="runtime-subs-warning">' + esc(t(u.refusal)) + '</p>'
        : '<div class="runtime-sub-grid">' +
          list
            .map(function (n) {
              return (
                '<button type="button" class="runtime-sub-player" ' +
                attr +
                '="' +
                esc(n) +
                '">' +
                playerLabel(n) +
                '<small>' +
                esc(t(hint)) +
                '</small></button>'
              );
            })
            .join('') +
          '</div>') +
      '<button type="button" class="runtime-subs-back" data-sub-back>' +
      esc(t('subs.unableBack')) +
      '</button>'
    );
  }
  function subsOutStep(st, setNo) {
    var zones = ['p4', 'p3', 'p2', 'p5', 'p6', 'p1'];
    return (
      liberoSwapBlock(setNo) +
      '<p class="runtime-subs-step">' +
      esc(t('subs.playerOut')) +
      '</p><div class="runtime-sub-grid">' +
      zones
        .map(function (z) {
          var n = st.rot[z];
          if (n == null) return '';
          var o = Subs.options(M, Number(M.currentSet || 1), st.rot, n),
            possible = o.regular.length > 0 || o.exceptional.length > 0,
            withLibero = st.liberoFor != null && String(st.liberoFor) === String(n);
          return (
            '<button type="button" class="runtime-sub-player" data-sub-out="' +
            esc(n) +
            '"' +
            (possible ? '' : ' disabled') +
            '>' +
            playerLabel(n) +
            '<small>' +
            esc(window.VolleyPlayerUI.zone(z)) +
            (withLibero ? ' · ' + esc(t('subs.replacedByLibero')) : '') +
            (possible ? '' : ' · ' + esc(t('subs.noAllowedSubstitute'))) +
            '</small></button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function subsInStep(st, setNo) {
    var out = subState.out,
      o = Subs.options(M, setNo, st.rot, out),
      exceptional = !o.regular.length && o.exceptional.length > 0,
      list = exceptional ? o.exceptional : o.regular;
    return (
      '<p class="runtime-subs-step">' +
      esc(t('subs.playerIn', { out: out })) +
      '</p>' +
      (exceptional
        ? '<p class="runtime-subs-warning">' + esc(t('subs.exceptionalWarning', { out: out })) + '</p>'
        : '') +
      (list.length
        ? '<div class="runtime-sub-grid">' +
          list
            .map(function (n) {
              return (
                '<button type="button" class="runtime-sub-player" data-sub-in="' +
                esc(n) +
                '"' +
                (exceptional ? ' data-sub-exceptional' : '') +
                '>' +
                playerLabel(n) +
                '</button>'
              );
            })
            .join('') +
          '</div>'
        : '<p class="runtime-subs-warning">' + esc(t('subs.noneAllowed', { out: out })) + '</p>') +
      (o.refused.length
        ? '<details class="runtime-subs-refused"><summary>' +
          esc(t('subs.refusedTitle', { count: o.refused.length })) +
          '</summary><ul>' +
          o.refused
            .map(function (r) {
              return '<li><b>#' + esc(r.number) + '</b> ' + esc(t(r.reason)) + '</li>';
            })
            .join('') +
          '</ul></details>'
        : '') +
      '<button type="button" class="runtime-subs-back" data-sub-back>' +
      esc(t('subs.changeOut')) +
      '</button>'
    );
  }
  function subsHtml() {
    var setNo = Number(M.currentSet || 1),
      h = Subs.history(M, setNo),
      blocked = subsBlocked(),
      st = rotationState(),
      body = blocked
        ? '<p class="runtime-subs-warning">' + esc(blocked) + '</p>'
        : subState.unable
          ? liberoUnableStep(setNo)
          : subState.out == null
            ? subsOutStep(st, setNo)
            : subsInStep(st, setNo);
    return (
      '<div class="runtime-prefs-card runtime-subs-card" role="dialog" aria-modal="true" aria-labelledby="runtimeSubsTitle"><h2 id="runtimeSubsTitle">' +
      esc(t('subs.title')) +
      '</h2><p>' +
      esc(t('subs.counter', { set: setNo, count: h.regular, limit: Subs.REGULAR_LIMIT })) +
      (h.exceptional
        ? ' · ' + esc(t(h.exceptional > 1 ? 'subs.exceptionalMany' : 'subs.exceptionalOne', { count: h.exceptional }))
        : '') +
      ' · ' +
      esc(t('subs.rule')) +
      '</p>' +
      (subState.error ? '<p class="runtime-subs-error" role="alert">' + esc(subState.error) + '</p>' : '') +
      body +
      '<button type="button" class="runtime-prefs-close" data-sub-close>' +
      esc(t('subs.close')) +
      '</button></div>'
    );
  }
  function renderSubs() {
    var sheet = document.getElementById('runtimeSubs');
    if (!sheet || sheet.hidden) return;
    sheet.innerHTML = subsHtml();
  }
  function openSubs() {
    if (!Subs || state.pending) return;
    subState.out = null;
    subState.unable = false;
    subState.error = '';
    var sheet = document.getElementById('runtimeSubs');
    sheet.hidden = false;
    renderSubs();
    var first = sheet.querySelector('button:not([disabled])');
    if (first) first.focus();
  }
  function closeSubs() {
    var sheet = document.getElementById('runtimeSubs');
    if (sheet) sheet.hidden = true;
    var button = panel.querySelector('[data-runtime-sub-open]');
    if (button) button.focus();
  }
  // Checks a libero change again and records it (a match.subs entry with libero: true and its event). mode: 'swap'
  // (the other libero, 19.3.2), 'unable' (the acting libero cannot play, the other libero takes over, 19.4) or
  // 'redesignate' (the acting libero cannot play, a player becomes libero for the rest of the match, 19.4).
  function changeLibero(inValue, mode) {
    var setNo = Number(M.currentSet || 1),
      incoming = rosterValue(inValue),
      list = currentSetEvents(),
      rule = mode === 'swap' ? Subs.liberoSwap(M, setNo, list) : Subs.liberoUnable(M, setNo, list),
      allowed = mode === 'swap' ? rule.candidates : mode === 'unable' ? rule.liberos : rule.players,
      key =
        rule.refusal ||
        (allowed.some(function (n) {
          return String(n) === String(incoming);
        })
          ? ''
          : 'subs.notAllowed'),
      reason = subsBlocked() || (key ? t(key) : '');
    if (reason) {
      subState.error = reason;
      renderSubs();
      return false;
    }
    var built = Subs.build(M, setNo, list, scoreNow(), rule.current, incoming, {
      eventId: uniqueEventId(),
      libero: true,
      unable: mode !== 'swap',
      redesignated: mode === 'redesignate',
    });
    if (!recordSubstitution(built, events())) return false;
    state.feedback = t(
      mode === 'swap' ? 'subs.liberoSwapDone' : mode === 'unable' ? 'subs.unableDone' : 'subs.redesignateDone',
      { in: incoming, out: rule.current }
    );
    subState.unable = false;
    closeSubs();
    clear(true);
    render();
    return true;
  }
  // Checks the substitution again (rules can change between rendering and tapping) and records it.
  function substitute(outValue, inValue, exceptional) {
    var setNo = Number(M.currentSet || 1),
      out = rosterValue(outValue),
      incoming = rosterValue(inValue),
      st = rotationState(),
      o = Subs.options(M, setNo, st.rot, out),
      allowed = exceptional ? o.exceptional : o.regular,
      reason =
        subsBlocked() ||
        (allowed.some(function (n) {
          return String(n) === String(incoming);
        })
          ? ''
          : t((exceptional ? '' : Subs.regularRefusal(M, setNo, st.rot, out, incoming)) || 'subs.notAllowed'));
    if (reason) {
      subState.error = reason;
      renderSubs();
      return false;
    }
    var built = Subs.build(M, setNo, currentSetEvents(), scoreNow(), out, incoming, {
      eventId: uniqueEventId(),
      exceptional: !!exceptional,
    });
    if (!recordSubstitution(built, events())) return false;
    state.feedback = t(exceptional ? 'subs.doneExceptional' : 'subs.done', { in: incoming, out: out });
    closeSubs();
    clear(true);
    render();
    return true;
  }

  /* Called by js/index-capture-tools.js after each change (VolleyCapture.refreshCourt): shows the serving team on the score
     board. The court itself is part of the runtime shell (render()). Errors are swallowed so that a commit can never
     fail after its event has been saved. */
  VC.refreshCourt = function (list) {
    if (!window.VolleyRotation || !M.startingRotation) return;
    try {
      var set = (list || events()).filter(function (e) {
          return Number(e.set || 1) === Number(M.currentSet || 1);
        }),
        replay = window.VolleyRotation.replay(M, set);
      VC.updateScoreService(replay.serving);
    } catch (error) {
      console.warn('VolleyLive: serving team not updated', error);
    }
  };
  ensureStructure();
  render();
  VC.refreshCourt();
  panel.addEventListener('click', function (event) {
    var target = event.target.closest('button');
    if (!target) return;
    if (target.hasAttribute('data-runtime-pad-focus')) {
      setMode('FOCUS', true);
      return;
    }
    if (target.hasAttribute('data-runtime-options')) {
      openOptions();
      return;
    }
    if (target.dataset.runtimeMode) {
      setMode(target.dataset.runtimeMode, true);
      return;
    }
    if (target.dataset.runtimeScore) {
      scorePoint(target.dataset.runtimeScore);
      return;
    }
    if (target.dataset.runtimeAuthor) {
      chooseAuthor(target.dataset.runtimeAuthor);
      return;
    }
    if (target.dataset.runtimeAction) {
      chooseAction(target.dataset.runtimeAction);
      return;
    }
    if (target.dataset.runtimeResult) {
      commit(target.dataset.runtimeResult, undefined, target.dataset.runtimeQuality);
      return;
    }
    if (target.hasAttribute('data-runtime-back')) {
      goBack();
      return;
    }
    if (target.hasAttribute('data-runtime-change')) {
      changePlayer();
      return;
    }
    if (target.hasAttribute('data-runtime-sub-open')) {
      openSubs();
      return;
    }
    if (target.hasAttribute('data-runtime-undo')) undo();
  });
  document.getElementById('runtimeSubs').addEventListener('click', function (event) {
    var target = event.target.closest('button');
    if (!target || target.disabled) return;
    if (target.hasAttribute('data-sub-close')) {
      closeSubs();
      return;
    }
    if (target.hasAttribute('data-sub-back')) {
      subState.out = null;
      subState.unable = false;
      subState.error = '';
      renderSubs();
      return;
    }
    if (target.dataset.subOut != null) {
      subState.out = rosterValue(target.dataset.subOut);
      subState.error = '';
      renderSubs();
      return;
    }
    if (target.hasAttribute('data-libero-unable-open')) {
      subState.unable = true;
      subState.error = '';
      renderSubs();
      return;
    }
    if (target.dataset.liberoSwap != null) {
      changeLibero(target.dataset.liberoSwap, 'swap');
      return;
    }
    if (target.dataset.liberoUnable != null) {
      changeLibero(target.dataset.liberoUnable, 'unable');
      return;
    }
    if (target.dataset.liberoRedesignate != null) {
      changeLibero(target.dataset.liberoRedesignate, 'redesignate');
      return;
    }
    if (target.dataset.subIn != null)
      substitute(subState.out, target.dataset.subIn, target.hasAttribute('data-sub-exceptional'));
  });
  document.getElementById('runtimePrefs').addEventListener('click', function (event) {
    var target = event.target.closest('button');
    if (!target) return;
    if (target.dataset.focusLayout) {
      setFocusLayout(target.dataset.focusLayout);
      return;
    }
    if (target.dataset.runtimePrefMode) {
      setMode(target.dataset.runtimePrefMode, true);
      return;
    }
    if (target.hasAttribute('data-runtime-close-options')) closeOptions();
  });
  document.getElementById('runtimePrefs').addEventListener('change', function (event) {
    if (event.target.hasAttribute('data-runtime-highlight')) {
      savePrefs({ runtimeHighlights: event.target.checked });
      render();
      refreshPrefs();
    } else if (event.target.hasAttribute('data-runtime-haptic')) {
      savePrefs({ runtimeHaptics: event.target.checked });
      refreshPrefs();
    }
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      var overlay = document.getElementById('runtimePrefs'),
        sheet = document.getElementById('runtimeSubs');
      if (sheet && !sheet.hidden) {
        event.preventDefault();
        closeSubs();
      } else if (!overlay.hidden) {
        event.preventDefault();
        closeOptions();
      } else if (state.author) {
        event.preventDefault();
        changePlayer();
      }
    }
  });
  document.addEventListener('volleylive:runtime-settings-changed', function () {
    prefs = readPrefs();
    setMode(prefs.runtimeMode, false);
  });
  var score = document.getElementById('liveScore');
  if (score)
    new MutationObserver(function () {
      render();
    }).observe(score, { childList: true, subtree: true });
  var lastPortrait = isPortraitOrientation();
  window.addEventListener('resize', function () {
    var portrait = isPortraitOrientation();
    if (portrait === lastPortrait) return;
    lastPortrait = portrait;
    render();
    refreshPrefs();
  });
  // ---- Physical gamepad (js/gamepad-input.js): only FOCUS supports it (UI-CAPTURE-21).
  // A cursor (.runtime-pad-target) marks the player, action or status the controller points at, at every step;
  // moves follow the on-screen layout (nearest button in the pressed direction), so they work in portrait and
  // landscape.
  var padTarget = null,
    padStage = null;
  function padConnected() {
    return !!(window.VolleyGamepad && window.VolleyGamepad.GamepadManager.getState().connected);
  }
  // The enabled buttons of the current FOCUS step: players, actions or statuses.
  function padCandidates() {
    if (state.mode !== 'FOCUS') return [];
    var stage = document.querySelector('#runtimeInputRoot .runtime-focus-stage');
    if (!stage) return [];
    return Array.prototype.slice
      .call(stage.querySelectorAll('[data-runtime-author], [data-runtime-action], [data-runtime-result]'))
      .filter(function (button) {
        return !button.disabled;
      });
  }
  function padKey(button) {
    if (button.hasAttribute('data-runtime-author')) return 'author:' + button.dataset.runtimeAuthor;
    if (button.hasAttribute('data-runtime-action')) return 'action:' + button.dataset.runtimeAction;
    return 'result:' + button.dataset.runtimeResult + ':' + (button.dataset.runtimeQuality || '');
  }
  function padCurrent(candidates) {
    for (var i = 0; i < candidates.length; i++) if (padKey(candidates[i]) === padTarget) return candidates[i];
    // Default: a button marked data-pad-default (the middle blocker, and Point at the status step, in the fixed
    // layout); else Attack (the center button) at the action step and Continue at the status step (an unintended
    // validation never changes the score); else the first button.
    for (var j = 0; j < candidates.length; j++)
      if (candidates[j].hasAttribute('data-pad-default')) return candidates[j];
    for (var k = 0; k < candidates.length; k++)
      if (candidates[k].dataset.runtimeAction === 'attack' || candidates[k].dataset.runtimeResult === 'neutral')
        return candidates[k];
    return candidates[0] || null;
  }
  function markPad() {
    var marked = document.querySelectorAll('#runtimeInputRoot .runtime-pad-target');
    for (var i = 0; i < marked.length; i++) marked[i].classList.remove('runtime-pad-target');
    if (!padConnected()) return;
    // A new step starts with the cursor on its first button.
    if (state.stage !== padStage) {
      padStage = state.stage;
      padTarget = null;
    }
    var current = padCurrent(padCandidates());
    if (!current) return;
    padTarget = padKey(current);
    current.classList.add('runtime-pad-target');
  }
  function padMove(dx, dy) {
    if (padCard) return false;
    var candidates = padCandidates(),
      current = padCurrent(candidates);
    if (!current) return false;
    var from = current.getBoundingClientRect(),
      fx = from.left + from.width / 2,
      fy = from.top + from.height / 2,
      best = null,
      bestScore = Infinity;
    candidates.forEach(function (button) {
      if (button === current) return;
      var r = button.getBoundingClientRect(),
        vx = r.left + r.width / 2 - fx,
        vy = r.top + r.height / 2 - fy,
        along = vx * dx + vy * dy,
        across = Math.abs(vx * dy - vy * dx);
      if (along <= 1) return;
      // Prefer buttons straight ahead: the sideways offset weighs twice the distance along the direction.
      var score = along + 2 * across;
      if (score < bestScore) {
        best = button;
        bestScore = score;
      }
    });
    if (!best) return false;
    padTarget = padKey(best);
    markPad();
    return true;
  }
  // Picks the pointed button; a status is recorded with the controller as input source and confirmed by a
  // full-screen check card (player, action, status) for PAD_CARD_MS. While the card is shown, BACK (✕) cancels the
  // record and returns to the status step with the same player and action; VALIDATE closes the card at once.
  var PAD_CARD_MS = 2000,
    padCard = null,
    padCardTimer = null;
  function padActivate() {
    if (padCard) {
      hidePadCard();
      return true;
    }
    var current = padCurrent(padCandidates());
    if (!current) return false;
    if (!current.hasAttribute('data-runtime-result')) {
      current.click();
      return true;
    }
    var record = {
        author: state.author,
        action: state.action,
        result: current.dataset.runtimeResult,
        quality: current.dataset.runtimeQuality || null,
      },
      before = events().length;
    commit(record.result, 'gamepad', record.quality);
    if (events().length > before) showPadCard(record, 'gamepad');
    return true;
  }
  function padCardElement() {
    var card = document.getElementById('runtimePadCard');
    if (!card) {
      card = document.createElement('div');
      card.id = 'runtimePadCard';
      card.className = 'runtime-pad-card';
      card.hidden = true;
      card.setAttribute('role', 'status');
      card.setAttribute('aria-live', 'assertive');
      card.addEventListener('click', hidePadCard);
      document.body.appendChild(card);
    }
    return card;
  }
  // Shared validated-result card of the controller and of the voice capture (UI-CAPTURE-VOICE-08): same layout,
  // colours and 2-second display. For a voice record it does not take taps (pointer-events: none), so the next
  // push-to-talk starts at once; Undo stays in the footer.
  function showPadCard(record, source) {
    var p = record.author === 'A' ? null : player(record.author),
      a = actionMeta(record.action),
      r = choiceMeta(record.action, record.result, record.quality),
      card = padCardElement(),
      voice = source === 'voice';
    padCard = voice ? null : record;
    card.className = 'runtime-pad-card ' + r.css + (voice ? ' runtime-pad-card-voice' : '');
    card.style.setProperty('--pad-card-ms', PAD_CARD_MS + 'ms');
    // Same colored rectangles as the capture keys: role colors for the player (black for the opponent), the action
    // colors, and the status color.
    card.innerHTML =
      '<div class="runtime-pad-card-body"><small>' +
      esc(t('runtime.padCardTitle')) +
      '</small><div class="runtime-pad-card-player ' +
      (p ? 'runtime-role-' + esc(role(p)) : 'runtime-pad-card-opponent') +
      '"><b>' +
      esc(record.author === 'A' ? 'A' : record.author) +
      '</b><span>' +
      esc(p ? ROLE_LABEL[role(p)] || String(role(p) || '').toUpperCase() : t('runtime.opponent')) +
      '</span></div><div class="runtime-pad-card-action" data-card-action="' +
      esc(record.action || '') +
      '">' +
      esc(a ? a.label : '—') +
      '</div><div class="runtime-pad-card-status">' +
      esc(r.label) +
      '</div><span class="runtime-pad-card-hint">' +
      esc(voice ? t('voice.cardUndo') : t('runtime.padCardCancel')) +
      '</span><i class="runtime-pad-card-progress" aria-hidden="true"></i></div>';
    card.hidden = false;
    clearTimeout(padCardTimer);
    padCardTimer = setTimeout(hidePadCard, PAD_CARD_MS);
  }
  function hidePadCard() {
    clearTimeout(padCardTimer);
    padCard = null;
    var card = document.getElementById('runtimePadCard');
    // An outdated timer never hides a newer card: showPadCard clears it before setting a new one.
    if (card) {
      card.hidden = true;
      card.innerHTML = '';
    }
  }
  // ✕ on the check card: the record is deleted and the status step comes back with the same player and action.
  function cancelPadCard() {
    var record = padCard;
    hidePadCard();
    if (!record || typeof VC.deleteLastAction !== 'function' || !VC.deleteLastAction()) return;
    state.author = record.author;
    state.action = record.action;
    state.stage = 'result';
    state.error = '';
    state.lockedUntil = 0;
    state.feedback = t('runtime.undone');
    render();
  }
  function padBack() {
    if (padCard) {
      cancelPadCard();
      return true;
    }
    if (state.mode !== 'FOCUS') return false;
    if (state.stage === 'result') goBack();
    else if (state.stage === 'action') changePlayer();
    else return false;
    return true;
  }

  window.VLRuntimeInput = {
    setMode: setMode,
    getState: function () {
      return {
        mode: state.mode,
        stage: state.stage,
        author: state.author,
        action: state.action,
        pending: state.pending,
      };
    },
    actions: ACTIONS.slice(),
    results: RESULTS.slice(),
    commit: commit,
    undo: undo,
    selectPlayer: chooseAuthor,
    selectAction: chooseAction,
    goBack: goBack,
    changePlayer: changePlayer,
    openSubstitution: openSubs,
    // Records a substitution after checking FIVB Rule 15; returns false (with the reason in the sheet) when refused.
    substitute: substitute,
    // Physical gamepad, FOCUS only: each returns false when nothing was done.
    padMove: padMove,
    padActivate: padActivate,
    padBack: padBack,
    // Renders again (gamepad connected or disconnected).
    refresh: render,
    // Voice capture (js/voice-capture.js): records one parsed command { author: '12' | 'A', action, result } through
    // the same commit as a tap, with « voice » as input source, and shows the shared 2-second card. Returns true
    // when the event was recorded.
    recordVoice: function (command) {
      if (state.mode !== 'SPEECH' || captureLocked()) return false;
      var before = events().length;
      state.author = String(command.author);
      state.action = command.action || null;
      state.lockedUntil = 0;
      commit(command.result, 'voice', command.quality);
      if (events().length <= before) {
        clear(true);
        render();
        return false;
      }
      showPadCard(
        {
          author: command.author,
          action: command.action || null,
          result: command.result,
          quality: command.quality || null,
        },
        'voice'
      );
      return true;
    },
    // « Annule » said in SPEECH: the usual Undo of the last record; true when an event was removed.
    undoVoice: function () {
      if (state.mode !== 'SPEECH') return false;
      var before = events().length;
      state.lockedUntil = 0;
      undo();
      return events().length < before;
    },
    // Hides the shared card (a newer voice command, or leaving the mode).
    hideResultCard: hidePadCard,
    isLocked: captureLocked,
  };
})();
