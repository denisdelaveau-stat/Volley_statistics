/* VolleyLive visual theme: window.VolleyTheme. Loaded in <head> right after js/shared-domain.js, so the stored theme
   is applied before the page is painted (no flash of the default theme).
   - THEMES: 'night' (« NUIT », default, no attribute), 'carbon' (« CARBONE », dark: black, graphite, champagne),
     'light' (« CLAIR », light: grey, cobalt; formerly « CIMENT ») and 'intense' (« INTENSE », high contrast: white,
     black). Styles: css/themes.css, keyed on html[data-theme]; the light themes also carry html[data-tone="light"].
   - A stored legacy id ('cement', 'ciment') becomes 'light' and is saved back; an unknown id falls back to 'night'.
   - current(): the stored theme; set(id): applies and stores it (returns false for an unknown id).
   Spec: docs/specs/SYS-DESIGN.md (themes), docs/specs/UI-HOME.md (Settings). */
(function () {
  'use strict';
  var THEMES = ['night', 'carbon', 'light', 'intense'],
    LEGACY = { cement: 'light', ciment: 'light' },
    LIGHT = ['light', 'intense'],
    DEFAULT = 'night',
    KEY = window.VolleyDomain.STORAGE.theme,
    // Browser UI color (status bar) per theme; Nuit keeps the colour each page declares.
    BAR_COLORS = { carbon: '#0a0b0d', light: '#dde1e6', intense: '#ffffff' },
    barMeta = document.querySelector('meta[name="theme-color"]'),
    NIGHT_BAR = barMeta ? barMeta.getAttribute('content') : null;

  function store(id) {
    try {
      localStorage.setItem(KEY, JSON.stringify(id));
      return true;
    } catch (error) {
      // Private browsing or full storage: the theme still applies until the page is reloaded.
      console.warn('VolleyLive: theme not stored', error);
      return false;
    }
  }

  function current() {
    var stored = window.VolleyDomain.readStored(KEY, null);
    if (LEGACY[stored]) {
      stored = LEGACY[stored];
      store(stored);
    }
    return THEMES.indexOf(stored) > -1 ? stored : DEFAULT;
  }

  function apply(id) {
    var root = document.documentElement;
    if (id === DEFAULT) root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', id);
    if (LIGHT.indexOf(id) > -1) root.setAttribute('data-tone', 'light');
    else root.removeAttribute('data-tone');
    if (barMeta) barMeta.setAttribute('content', id === DEFAULT ? NIGHT_BAR : BAR_COLORS[id]);
  }

  function set(id) {
    if (THEMES.indexOf(id) < 0) return false;
    store(id);
    apply(id);
    return true;
  }

  apply(current());
  window.VolleyTheme = Object.freeze({ THEMES: THEMES, DEFAULT: DEFAULT, current: current, set: set });
})();
