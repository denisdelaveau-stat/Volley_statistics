/* Volley Horizon Spectator View — the MVP of the match (UI-COACH-MVP M3, variant C of 2026-12-22).
   When the coach's decision (match.mvp, a player or the whole team) is in the shared match:
   - once per device and per decision, the « MVP DU MATCH » overlay (gold manga band of js/spectator-celebrations.js,
     its sound when « Son » is checked; nothing when « Anim. » is unchecked);
   - then a permanent gold strip under the tabs, on every tab, while the match is open.
   Nothing for « Pas de MVP » or an undecided match. Number and the name given to the team, as in the rest of the view.
   spectator.js calls update(raw) after each render.
   Spec: docs/specs/UI-COACH-MVP.md (UI-COACH-MVP-50 to -52), docs/specs/UI-SPECTATOR-CELEBRATIONS.md. */
(function () {
  'use strict';
  var t = window.VolleyI18n.t;
  var KEY = window.VolleyDomain.STORAGE.spectatorMvpShown;
  var KEEP = 50; // matches remembered on the device

  function decisionOf(raw) {
    var m = raw && raw.match && typeof raw.match === 'object' ? raw.match : raw,
      mvp = m && m.mvp;
    if (!mvp || (mvp.type !== 'PLAYER' && mvp.type !== 'TEAM')) return null;
    if (mvp.type === 'PLAYER' && (mvp.number == null || mvp.number === '')) return null;
    return {
      matchId: String((m && (m.id || m.matchId)) || ''),
      type: mvp.type,
      number: mvp.type === 'PLAYER' ? mvp.number : null,
      name: mvp.type === 'PLAYER' ? String(mvp.name || '').trim() : '',
    };
  }
  function who(d) {
    return d.type === 'TEAM' ? t('mvp.team') : '#' + d.number + (d.name ? ' ' + d.name : '');
  }
  function signature(d) {
    return d.type + ':' + (d.number == null ? '' : d.number);
  }
  function shownMap() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || '{}');
      return v && typeof v === 'object' ? v : {};
    } catch (error) {
      return {};
    }
  }
  function remember(d) {
    var map = shownMap(),
      keys;
    map[d.matchId] = { s: signature(d), at: Date.now() };
    keys = Object.keys(map).sort(function (a, b) {
      return (map[b].at || 0) - (map[a].at || 0);
    });
    keys.slice(KEEP).forEach(function (k) {
      delete map[k];
    });
    try {
      localStorage.setItem(KEY, JSON.stringify(map));
    } catch (error) {
      // Storage refused (private browsing): the overlay may come again after a reload.
    }
  }
  function announced(d) {
    var seen = shownMap()[d.matchId];
    return !!seen && seen.s === signature(d);
  }

  function strip() {
    var el = document.getElementById('spectatorMvp');
    if (el) return el;
    var nav = document.querySelector('.spectator-nav');
    if (!nav) return null;
    el = document.createElement('div');
    el.id = 'spectatorMvp';
    el.className = 'spectator-mvp';
    el.hidden = true;
    // Under the frozen top block (UI-SPECTATOR-27): the strip scrolls with the page.
    (nav.closest('.spectator-top') || nav).insertAdjacentElement('afterend', el);
    return el;
  }
  function renderStrip(d) {
    var el = strip();
    if (!el) return;
    if (!d) {
      el.hidden = true;
      el.textContent = '';
      return;
    }
    el.hidden = false;
    el.innerHTML =
      '<span class="spectator-mvp-medal" aria-hidden="true">MVP</span><span class="spectator-mvp-text"><small>' +
      window.VolleyDom.esc(t('spectator.mvp.label')) +
      '</small><b data-spectator-mvp>' +
      window.VolleyDom.esc(who(d)) +
      '</b></span>';
  }

  // After each render: the strip follows the match; a new decision is announced once.
  function update(raw) {
    var d = decisionOf(raw);
    renderStrip(d);
    if (!d || !d.matchId || announced(d)) return false;
    remember(d);
    var C = window.VolleySpectatorCelebrations,
      E = window.VolleySpectatorEffects,
      shown = C ? C.show('MVP', { team: who(d) }) : false;
    if (shown && E && E.playSound) E.playSound('MVP');
    return shown;
  }

  window.VolleySpectatorMvp = { update: update, decisionOf: decisionOf };
})();
