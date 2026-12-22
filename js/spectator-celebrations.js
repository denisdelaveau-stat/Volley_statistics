/* Volley Horizon Spectator View: broadcast-style overlays for the actions of our team (KILL, BLOCK, ACE) and for the
   results (SET POINT, SET GAGNÉ, SET PERDU, VICTOIRE, MATCH PERDU).
   Spec: docs/specs/UI-SPECTATOR-CELEBRATIONS.md, slices C1 and C2.
   - One layer under the score header, over the content, centred, never takes a click (pointer-events: none) and is
     hidden from assistive technology; one polite live-region message says the action instead.
   - At most one overlay at a time: a new one replaces the running one at once, unless the running one ranks higher
     (match end > set end > set point > action); leaving or switching match cancels it.
   - Results (variant A, 2026-12-22): the same band with a symbol (🏆, ◈, 👑) and the team in the caption; the defeats
     are red, the victories green.
   - « Anim. » check box (after the « Son » check box), stored on the device, checked by default; unchecked, no overlay (the
     sounds follow their own switch, js/spectator-effects.js).
   - Look: variant B « case de manga » (2026-12-21): a screen-toned band crosses the view diagonally, the title slides
     across it with speed streaks, the player in a caption box; no onomatopoeia.
   - Reduced motion: the band, the title and the badge are shown still for about 1 s, without movement or streaks.
   The eligibility, the deduplication and the sound stay in js/spectator-effects.js, which calls show(). */
(function () {
  'use strict';
  var t = window.VolleyI18n.t;
  var KEY = window.VolleyDomain.STORAGE.spectatorAnimations;
  var STILL_MS = 1000;
  // Title width: at most this share of the layer, so a long translated title never overflows (320 px wide included).
  var TITLE_FILL = 0.82;
  var EFFECTS = {
    KILL: {
      ms: 1500,
      color: '#FF542D',
      title: 'spectator.celebration.kill',
      word: 'spectator.celebration.wordKill',
    },
    BLOCK: {
      ms: 1500,
      color: '#00CFFF',
      title: 'spectator.celebration.block',
      word: 'spectator.celebration.wordBlock',
    },
    ACE: {
      ms: 2000,
      color: '#FFE033',
      title: 'spectator.celebration.ace',
      word: 'spectator.celebration.wordAce',
    },
    SETPOINT: {
      ms: 2000,
      color: '#F7CB52',
      title: 'spectator.celebration.setPoint',
      say: 'spectator.celebration.saySetPoint',
      rank: 1,
    },
    SETWON: {
      ms: 3000,
      color: '#35E5A2',
      symbol: '🏆',
      title: 'spectator.celebration.setWon',
      say: 'spectator.celebration.saySetWon',
      rank: 2,
    },
    SETLOST: {
      ms: 2000,
      color: '#E5383B',
      symbol: '◈',
      title: 'spectator.celebration.setLost',
      say: 'spectator.celebration.saySetLost',
      rank: 2,
    },
    MATCHWON: {
      ms: 5000,
      color: '#22C55E',
      symbol: '👑',
      title: 'spectator.celebration.matchWon',
      say: 'spectator.celebration.sayMatchWon',
      rank: 3,
    },
    // The coach's MVP, once the match is over (UI-COACH-MVP M3, js/spectator-mvp.js): gold, the name in the caption.
    MVP: {
      ms: 5000,
      color: '#FFC31A',
      symbol: '🏅',
      title: 'spectator.celebration.mvp',
      say: 'spectator.celebration.sayMvp',
      rank: 3,
    },
    MATCHLOST: {
      ms: 3000,
      color: '#E5383B',
      symbol: '◈',
      title: 'spectator.celebration.matchLost',
      say: 'spectator.celebration.sayMatchLost',
      rank: 3,
    },
  };
  var layer = null,
    live = null,
    timer = null,
    running = -1; // rank of the overlay on screen, -1 when none

  function enabled() {
    try {
      return localStorage.getItem(KEY) !== 'false';
    } catch (error) {
      return true;
    }
  }
  function setEnabled(on) {
    try {
      localStorage.setItem(KEY, on ? 'true' : 'false');
    } catch (error) {
      // Storage refused (private browsing): the choice lasts until the page is reloaded.
    }
    if (!on) cancel();
    renderToggle();
  }
  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // « #12 SAM »: number and first name only (SYS-SHARE-26); the number alone without a first name; nothing without a number.
  function badgeText(player) {
    if (!player || player.number == null || player.number === '') return '';
    var name = String(player.firstName || '').trim();
    return '#' + player.number + (name ? ' ' + name.toUpperCase() : '');
  }
  function message(action, info) {
    var fx = EFFECTS[action],
      player = info.player;
    if (fx.say) return t(fx.say, { team: info.team || '' });
    var word = t(fx.word);
    if (!player || player.number == null) return word;
    var name = String(player.firstName || '').trim();
    return name
      ? t('spectator.celebration.say', { action: word, name: name, n: player.number })
      : t('spectator.celebration.sayNumber', { action: word, n: player.number });
  }

  function element(tag, className, text) {
    var node = document.createElement(tag);
    node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function ensureLayer() {
    if (!layer) {
      layer = element('div', 'vl-cel-layer');
      layer.setAttribute('aria-hidden', 'true');
      layer.hidden = true;
      document.body.appendChild(layer);
    }
    if (!live) {
      live = element('div', 'visually-hidden');
      live.id = 'celebrationLive';
      live.setAttribute('role', 'status');
      live.setAttribute('aria-live', 'polite');
      document.body.appendChild(live);
    }
  }
  // The layer starts under the score header while the header is on the screen, at the top of the screen otherwise.
  function placeLayer() {
    var header = document.querySelector('.spectator-header');
    var bottom = header ? header.getBoundingClientRect().bottom : 0;
    layer.style.top = Math.max(0, Math.round(bottom)) + 'px';
  }
  function fitTitle(title) {
    var room = layer.clientWidth * TITLE_FILL;
    var width = title.scrollWidth;
    if (room > 0 && width > room) {
      var size = parseFloat(window.getComputedStyle(title).fontSize) || 0;
      if (size) title.style.fontSize = Math.floor((size * room) / width) + 'px';
    }
  }

  function cancel() {
    if (timer) clearTimeout(timer);
    timer = null;
    running = -1;
    if (layer) {
      layer.textContent = '';
      layer.hidden = true;
    }
  }
  // Shows the overlay of an action ({ player }) or a result ({ team }); false when it is not one, when the check box is
  // unchecked or when a higher-ranked overlay is on screen.
  function show(action, info) {
    var fx = EFFECTS[action],
      rank = (fx && fx.rank) || 0;
    info = info || {};
    if (!fx || !enabled() || rank < running) return false;
    ensureLayer();
    cancel();
    running = rank;
    var still = reducedMotion(),
      ms = still ? STILL_MS : fx.ms;
    var box = element('div', 'vl-cel vl-cel-' + action.toLowerCase() + (still ? ' vl-cel-still' : ''));
    box.style.setProperty('--vl-cel-color', fx.color);
    box.style.setProperty('--vl-cel-ms', ms + 'ms');
    // Variant B « case de manga »: a toned band, speed streaks, the title, the caption badge (no onomatopoeia).
    box.appendChild(element('div', 'vl-cel-band'));
    if (!still) box.appendChild(element('div', 'vl-cel-speed'));
    if (fx.symbol) box.appendChild(element('div', 'vl-cel-symbol', fx.symbol));
    var title = element('div', 'vl-cel-title', t(fx.title));
    box.appendChild(title);
    var badge = info.team ? String(info.team).toUpperCase() : badgeText(info.player);
    if (badge) box.appendChild(element('div', 'vl-cel-badge', badge));
    layer.hidden = false;
    placeLayer();
    layer.appendChild(box);
    fitTitle(title);
    live.textContent = message(action, info);
    timer = setTimeout(cancel, ms);
    return true;
  }

  // ---------------------------------------------------------------- « Animations » check box (checked by default)
  function renderToggle() {
    var box = document.getElementById('animToggle'),
      label = document.getElementById('animCheck');
    if (!box) return;
    var on = enabled();
    box.checked = on;
    if (label) label.title = t(on ? 'spectator.animOnTitle' : 'spectator.animOffTitle');
  }
  function init() {
    renderToggle();
    var box = document.getElementById('animToggle');
    if (box)
      box.addEventListener('change', function () {
        setEnabled(box.checked);
      });
    window.addEventListener('pagehide', cancel);
  }

  window.VolleySpectatorCelebrations = {
    ACTIONS: Object.keys(EFFECTS),
    DURATIONS: Object.keys(EFFECTS).reduce(
      function (all, key) {
        all[key] = EFFECTS[key].ms;
        return all;
      },
      { STILL: STILL_MS }
    ),
    show: show,
    cancel: cancel,
    enabled: enabled,
    setEnabled: setEnabled,
    badgeText: badgeText,
  };
  init();
})();
