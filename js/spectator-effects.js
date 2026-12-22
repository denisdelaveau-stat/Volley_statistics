/* VolleyLive Spectator timeline effects: KILL, ACE, BLOCK and FAULT cues for live events of our team.
   Spec: docs/specs/UI-SPECTATOR-TIMELINE.md (effects) and docs/specs/UI-SPECTATOR-CELEBRATIONS.md (overlays).
   - Eligible: a live event first seen on a timeline update (never one present when the view loads or when an archive
     is opened), by our team (HOME), with a known player: a point of any player (ATTACK -> KILL, SERVE -> ACE,
     BLOCK -> BLOCK) shows the large overlay (js/spectator-celebrations.js); a fault (any action -> FAULT) of an
     Activity Focus player keeps its card animation. Continue, opponent and team-only events stay silent and static.
   - One overlay per update: when one read brings several actions, only the last one is shown (never stacked).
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
    if (!event || event.side !== 'HOME' || !event.player) return null;
    if (event.outcome === 'error') return event.player.focus === true ? 'FAULT' : null;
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
  // FAULT animates its card; KILL, ACE and BLOCK show the overlay instead (when « Animations » is on).
  function playEffect(eventId, action, player) {
    if (action === 'FAULT') animateCard(eventId, action);
    else if (celebrations()) celebrations().show(action, player);
    playSound(action);
  }
  function celebrations() {
    return window.VolleySpectatorCelebrations || null;
  }

  // ---------------------------------------------------------------- timeline hooks (spectator.js)
  // Everything already in the archive is history: no effect, now or later.
  function markHistory(raw) {
    if (celebrations()) celebrations().cancel(); // another match or a reload: no overlay carries over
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
        return { id: r.event.eventId, action: qualify(r.event), player: r.event.player };
      })
      .filter(function (item) {
        return item.action;
      });
    var lastOverlay = -1;
    queue.forEach(function (item, index) {
      if (item.action !== 'FAULT') lastOverlay = index;
    });
    queue = queue.filter(function (item, index) {
      return item.action === 'FAULT' || index === lastOverlay;
    });
    queue.forEach(function (item, index) {
      if (index === 0) playEffect(item.id, item.action, item.player);
      else
        setTimeout(function () {
          playEffect(item.id, item.action, item.player);
        }, index * STAGGER_MS);
    });
    return queue.map(function (item) {
      return item.action;
    });
  }

  // ---------------------------------------------------------------- « Son » icon switch
  function renderToggle() {
    var button = document.getElementById('soundToggle');
    if (!button) return;
    var on = soundEnabled();
    button.title = t(on ? 'spectator.soundOn' : 'spectator.soundOff');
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
