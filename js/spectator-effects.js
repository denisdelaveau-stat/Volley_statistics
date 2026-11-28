/* VolleyLive Spectator timeline effects: KILL, ACE, BLOCK and FAULT cues (sound + card animation) for live points of
   Activity Focus players. Spec: docs/specs/UI-SPECTATOR-TIMELINE.md (effects).
   - Eligible: a live event first seen on a timeline update (never one present when the view loads or when an archive
     is opened), by our team (HOME), with a known player whose Activity Focus is on, and a point (ATTACK -> KILL,
     SERVE -> ACE, BLOCK -> BLOCK) or a fault (any action -> FAULT). Continue, opponent and team-only events stay
     silent and static.
   - Deduplication by event id: every id of the archive is marked processed before the next update is compared.
   - Sound: one WAV per action (sounds/), master switch SOUND ON/OFF stored on the device (default ON); a refused
     playback never blocks the visual cue. Reduced motion keeps a short colour/status indication without movement. */
(function () {
  'use strict';
  var t = window.VolleyI18n.t;
  var SOUND_KEY = window.VolleyDomain.STORAGE.spectatorSound;
  var EFFECT_MS = 1200;
  var STAGGER_MS = 250;
  var GAIN = 0.4;
  var ACTIONS = {
    KILL: { icon: '💥', sound: 'sounds/kill.wav', label: 'spectator.effectKill' },
    ACE: { icon: '⚡', sound: 'sounds/ace.wav', label: 'spectator.effectAce' },
    BLOCK: { icon: '🧱', sound: 'sounds/block.wav', label: 'spectator.effectBlock' },
    FAULT: { icon: '✕', sound: 'sounds/fault.wav', label: 'spectator.effectFault' },
  };
  var processed = {};
  var audio = {};
  var unlocked = false;

  function upper(value) {
    return String(value == null ? '' : value).toUpperCase();
  }
  function eventIds(raw) {
    return ((raw && raw.events) || [])
      .map(function (e) {
        return e && (e.eventId != null ? e.eventId : e.id);
      })
      .filter(function (id) {
        return id != null && id !== '';
      })
      .map(String);
  }

  // The effect of one timeline event (js/spectator-core.js rally.event), or null.
  function qualify(event) {
    if (!event || event.side !== 'HOME') return null;
    if (!event.player || event.player.focus !== true) return null;
    if (event.outcome === 'error') return 'FAULT';
    if (event.outcome !== 'point') return null;
    var skill = upper(event.skill);
    if (skill === 'ATTACK') return 'KILL';
    if (skill === 'SERVE' || skill === 'SERVICE') return 'ACE';
    if (skill === 'BLOCK') return 'BLOCK';
    return null;
  }

  // ---------------------------------------------------------------- sound
  function soundEnabled() {
    try {
      return localStorage.getItem(SOUND_KEY) !== 'false';
    } catch (error) {
      return true;
    }
  }
  function setSoundEnabled(on) {
    try {
      localStorage.setItem(SOUND_KEY, on ? 'true' : 'false');
    } catch (error) {
      // Storage refused (private browsing): the choice lasts until the page is reloaded.
    }
    renderToggle();
  }
  function preload() {
    if (typeof Audio !== 'function') return;
    Object.keys(ACTIONS).forEach(function (action) {
      if (audio[action]) return;
      var a = new Audio(ACTIONS[action].sound);
      a.preload = 'auto';
      a.volume = GAIN;
      audio[action] = a;
    });
  }
  // iOS and most browsers play sound only after a user gesture: the first one primes the four cues silently.
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    Object.keys(audio).forEach(function (action) {
      var a = audio[action];
      try {
        a.muted = true;
        var p = a.play();
        var restore = function () {
          a.pause();
          a.currentTime = 0;
          a.muted = false;
        };
        if (p && typeof p.then === 'function')
          p.then(restore, function () {
            a.muted = false;
          });
        else restore();
      } catch (error) {
        a.muted = false;
      }
    });
  }
  function playSound(action) {
    if (!soundEnabled()) return;
    var a = audio[action];
    if (!a) return;
    try {
      a.currentTime = 0;
      var p = a.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (error) {
      // Playback refused: the visual cue still runs.
    }
  }

  // ---------------------------------------------------------------- visual
  function animateCard(eventId, action) {
    var list = document.getElementById('timelineList'),
      card = list && list.querySelector('[data-event-id="' + String(eventId).replace(/"/g, '\\"') + '"]');
    if (!card) return false;
    var classes = ['vl-effect', 'vl-effect-' + action.toLowerCase()];
    var old = card.querySelector('.vl-effect-badge');
    if (old) old.remove();
    card.classList.remove.apply(card.classList, [
      'vl-effect-kill',
      'vl-effect-ace',
      'vl-effect-block',
      'vl-effect-fault',
    ]);
    void card.offsetWidth; // restart the animation for a rapid repeat
    card.classList.add.apply(card.classList, classes);
    var badge = document.createElement('span');
    badge.className = 'vl-effect-badge';
    badge.textContent = ACTIONS[action].icon + ' ' + t(ACTIONS[action].label);
    card.appendChild(badge);
    setTimeout(function () {
      card.classList.remove.apply(card.classList, classes);
      if (badge.parentNode) badge.parentNode.removeChild(badge);
    }, EFFECT_MS);
    return true;
  }
  function playEffect(eventId, action) {
    animateCard(eventId, action);
    playSound(action);
  }

  // ---------------------------------------------------------------- timeline hooks (spectator.js)
  // Everything already in the archive is history: no effect, now or later.
  function markHistory(raw) {
    eventIds(raw).forEach(function (id) {
      processed[id] = true;
    });
  }
  // A live update: effects for the eligible events seen for the first time, in timeline order.
  function handleUpdate(raw, model) {
    var fresh = {};
    eventIds(raw).forEach(function (id) {
      if (!processed[id]) fresh[id] = true;
      processed[id] = true;
    });
    var queue = ((model && model.rallies) || [])
      .filter(function (r) {
        return r.event && r.event.eventId != null && fresh[String(r.event.eventId)];
      })
      .map(function (r) {
        return { id: r.event.eventId, action: qualify(r.event) };
      })
      .filter(function (item) {
        return item.action;
      });
    queue.forEach(function (item, index) {
      if (index === 0) playEffect(item.id, item.action);
      else
        setTimeout(function () {
          playEffect(item.id, item.action);
        }, index * STAGGER_MS);
    });
    return queue.map(function (item) {
      return item.action;
    });
  }

  // ---------------------------------------------------------------- SOUND ON/OFF control
  function renderToggle() {
    var button = document.getElementById('soundToggle');
    if (!button) return;
    var on = soundEnabled();
    button.textContent = t(on ? 'spectator.soundOn' : 'spectator.soundOff');
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
    button.classList.toggle('off', !on);
  }
  function init() {
    preload();
    renderToggle();
    var button = document.getElementById('soundToggle');
    if (button)
      button.addEventListener('click', function () {
        unlock();
        setSoundEnabled(!soundEnabled());
      });
    document.addEventListener('pointerdown', unlock, { once: true, capture: true });
    document.addEventListener('keydown', unlock, { once: true, capture: true });
  }

  window.VolleySpectatorEffects = {
    ACTIONS: Object.keys(ACTIONS),
    EFFECT_MS: EFFECT_MS,
    qualify: qualify,
    markHistory: markHistory,
    handleUpdate: handleUpdate,
    playEffect: playEffect,
    soundEnabled: soundEnabled,
    setSoundEnabled: setSoundEnabled,
  };
  init();
})();
