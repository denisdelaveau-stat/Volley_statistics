/* VolleyLive shared DOM helpers. Loaded first by index.html and spectator.html.
   Every value inserted with innerHTML / insertAdjacentHTML that does not come from a constant must go through esc().
   Spec: docs/specs/SYS-SEC.md. */
(function () {
  'use strict';
  var HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  // Escapes a value for use in HTML text and in quoted attribute values.
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return HTML_ESCAPES[c];
    });
  }

  var FOCUSABLE =
    'button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  // Keeps the keyboard inside a dialog built of plain elements (SYS-DESIGN, audit lot G): the focus goes to its first
  // control, Tab and Shift+Tab cycle inside it, Escape calls onClose (when given), and release() gives the focus back.
  // find() returns the dialog element as it is now (screens rebuild their markup); options.back() returns the element
  // to focus on release (default: the element that had the focus when the dialog opened); refocus() puts the focus
  // back into the dialog after a rebuild.
  function holdFocus(find, onClose, options) {
    options = options || {};
    var opener = document.activeElement;
    function controls() {
      var el = find();
      return el
        ? Array.prototype.filter.call(el.querySelectorAll(FOCUSABLE), function (x) {
            return !x.hidden && x.getClientRects().length > 0;
          })
        : [];
    }
    function key(e) {
      if (!find()) return;
      if (e.key === 'Escape') {
        if (!onClose) return;
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      var list = controls();
      if (!list.length) return;
      var i = list.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        list[list.length - 1].focus();
      } else if (!e.shiftKey && (i < 0 || i === list.length - 1)) {
        e.preventDefault();
        list[0].focus();
      }
    }
    function refocus() {
      var el = find();
      if (!el || el.contains(document.activeElement)) return;
      var first = controls()[0];
      if (first) first.focus();
    }
    document.addEventListener('keydown', key, true);
    refocus();
    return {
      refocus: refocus,
      release: function () {
        document.removeEventListener('keydown', key, true);
        var back = options.back ? options.back() : opener;
        if (back && back.isConnected && back.focus) back.focus();
      },
    };
  }

  window.VolleyDom = { esc: esc, holdFocus: holdFocus };
})();
