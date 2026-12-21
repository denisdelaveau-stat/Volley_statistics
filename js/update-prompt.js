/* « Nouvelle version prête » (audit D5, mock-up B): window.VolleyUpdate.
 * sw.js takes over at once (skipWaiting, clients.claim), so an open page would keep running the old scripts. When a new
 * service worker takes control of a page that already had one, a small bubble above the bottom buttons offers to
 * reload. Never during a capture: the bubble waits until a menu screen (Home, library, Coach View…) is shown.
 *   VolleyUpdate.notify()  -> a new version is ready (called by the service worker change; tests call it directly)
 *   VolleyUpdate.pending() -> true once a new version is ready
 * Spec: docs/specs/SYS-PWA.md. */
(function () {
  'use strict';
  var MENUS = [
    'homeScreen',
    'setupCaptureScreen',
    'setupScreen',
    'insightsScreen',
    'matchHubScreen',
    'matchLibraryScreen',
    'teamsScreen',
    'settingsScreen',
    'coachScreen',
  ];
  var ready = false,
    bubble = null;

  function t(key) {
    return window.VolleyI18n ? window.VolleyI18n.t(key) : key;
  }
  function onMenu() {
    return MENUS.some(function (id) {
      var el = document.getElementById(id);
      return el && !el.hidden;
    });
  }
  function build() {
    if (bubble) return;
    bubble = document.createElement('button');
    bubble.type = 'button';
    bubble.id = 'updateBubble';
    bubble.className = 'update-bubble';
    bubble.hidden = true;
    bubble.innerHTML = '<span></span><strong></strong>';
    bubble.addEventListener('click', function () {
      window.location.reload();
    });
    document.body.appendChild(bubble);
  }
  function place() {
    if (!bubble) return;
    var hide = !(ready && onMenu());
    // Set only on a change: writing the same value would wake the observer below again, without end.
    if (bubble.hidden !== hide) bubble.hidden = hide;
    if (hide) return;
    if (bubble.firstChild.textContent !== t('update.ready')) {
      bubble.firstChild.textContent = t('update.ready');
      bubble.lastChild.textContent = t('update.reload');
    }
    // Above the bottom bar of the library when it is shown, else near the bottom of the screen.
    var bar = document.querySelector('#matchLibraryScreen:not([hidden]) .library-action-bar'),
      bottom = (bar ? bar.offsetHeight + 12 : 24) + 'px';
    if (bubble.style.bottom !== bottom) bubble.style.bottom = bottom;
  }
  function notify() {
    ready = true;
    build();
    place();
  }
  if ('serviceWorker' in navigator) {
    var had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      // The first install of the app takes control too: only a change of an existing worker is a new version.
      if (had) notify();
      had = true;
    });
  }
  if (window.MutationObserver)
    new MutationObserver(place).observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden'],
    });
  window.VolleyUpdate = {
    notify: notify,
    pending: function () {
      return ready;
    },
  };
})();
