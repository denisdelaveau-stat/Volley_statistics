/* VolleyLive role: window.VolleyRole. Who is using the app: SCORER (prepares and captures matches), COACH (analyses and
   consults them), SPECTATOR (watches matches) or ADMIN (all the roles at once: every card of the home). The role chooses the cards of the home screen (css/index-theme.css, keyed
   on html[data-role]); it grants nothing by itself: every screen is still reachable from a link, the home only offers what
   the role needs. Loaded in <head> right after js/shared-domain.js, like the theme, so the home never flashes.
     VolleyRole.ROLES -> ['scorer', 'coach', 'spectator', 'admin']   VolleyRole.DEFAULT -> 'coach'
     VolleyRole.current() -> the stored role (the default when none or unknown)   VolleyRole.set(id) -> false for an unknown id
     VolleyRole.register(id) -> adds a role of an optional module (the TEST mode, removable); « volleylive:role » is sent on document when the role changes
   Spec: docs/specs/UI-HOME.md (Settings, role). */
(function () {
  'use strict';
  var ROLES = ['scorer', 'coach', 'spectator', 'admin'],
    DEFAULT = 'coach',
    KEY = window.VolleyDomain.STORAGE.role;

  function current() {
    var stored = window.VolleyDomain.readStored(KEY, null);
    return ROLES.indexOf(stored) > -1 ? stored : DEFAULT;
  }

  function apply(id) {
    document.documentElement.setAttribute('data-role', id);
  }

  // A role added by an optional module (TEST mode, js/shared-testmode.js): known from now on, applied if it is the stored one.
  function register(id) {
    if (ROLES.indexOf(id) < 0) ROLES.push(id);
    apply(current());
    if (typeof CustomEvent === 'function' && document.dispatchEvent)
      document.dispatchEvent(new CustomEvent('volleylive:role', { detail: current() }));
  }

  function set(id) {
    if (ROLES.indexOf(id) < 0) return false;
    try {
      localStorage.setItem(KEY, JSON.stringify(id));
    } catch (error) {
      // Private browsing or full storage: the role still applies until the page is reloaded.
      console.warn('VolleyLive: role not stored', error);
    }
    apply(id);
    if (typeof CustomEvent === 'function' && document.dispatchEvent)
      document.dispatchEvent(new CustomEvent('volleylive:role', { detail: id }));
    return true;
  }

  apply(current());
  window.VolleyRole = Object.freeze({ ROLES: ROLES, DEFAULT: DEFAULT, current: current, set: set, register: register });
})();
