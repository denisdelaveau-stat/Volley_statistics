/* VolleyLive visual theme: window.VolleyTheme. Loaded in <head> right after js/shared-domain.js, so the stored theme
   is applied before the page is painted (no flash of the default theme).
   - THEMES: 'night' (default, no attribute), 'carbon' (dark: black, graphite, champagne accent) and 'cement' (light:
     cement grey, cobalt accent). Styles: css/themes.css, keyed on html[data-theme].
   - current(): the stored theme; set(id): applies and stores it (returns false for an unknown id).
   Spec: docs/specs/SYS-DESIGN.md (themes), docs/specs/UI-HOME.md (Settings). */
(function () {
  'use strict';
  var THEMES = ['night', 'carbon', 'cement'],
    DEFAULT = 'night',
    KEY = window.VolleyDomain.STORAGE.theme,
    // Browser UI color (status bar) per theme; Nuit keeps the colour each page declares.
    BAR_COLORS = { carbon: '#0a0b0d', cement: '#dde1e6' },
    barMeta = document.querySelector('meta[name="theme-color"]'),
    NIGHT_BAR = barMeta ? barMeta.getAttribute('content') : null;

  function current() {
    var stored = window.VolleyDomain.readStored(KEY, null);
    return THEMES.indexOf(stored) > -1 ? stored : DEFAULT;
  }

  function apply(id) {
    var root = document.documentElement;
    if (id === DEFAULT) root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', id);
    if (barMeta) barMeta.setAttribute('content', id === DEFAULT ? NIGHT_BAR : BAR_COLORS[id]);
  }

  function set(id) {
    if (THEMES.indexOf(id) < 0) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(id));
    } catch (error) {
      // Private browsing or full storage: the theme still applies until the page is reloaded.
      console.warn('VolleyLive: theme not stored', error);
    }
    apply(id);
    return true;
  }

  apply(current());
  window.VolleyTheme = Object.freeze({ THEMES: THEMES, DEFAULT: DEFAULT, current: current, set: set });
})();
