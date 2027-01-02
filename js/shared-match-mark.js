/* Who entered a match shown to the followers of a club (SYS-SHARE-56, lot SL3): the rosette « Match certifié par le club »
 * (entered by the staff) or « Partagé par un particulier » (live of a supporter). Both come only from the answer of the
 * server (`certified: true`, `byIndividual: true`, migration 055); without them (official result of the federation, older
 * server, copy kept on the device) nothing is said. The two marks differ by shape and text, not by colour alone.
 *   name(m, t, esc, tap)  the rosette, to put right after the name of the match; tap: a button that explains it (never
 *                         inside another button), else a picture with the same text;
 *   note(m, t, esc)       the dashed pill of a supporter's match, to put under it;
 *   icon(m, t, esc)       one of the two drawings, where there is no room for the pill.
 * Spec: docs/specs/SYS-SHARE.md, UI-SPECTATOR. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyMatchMark = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  // Own drawing of VollEYes: a rosette with eight petals and a check.
  var ROSETTE =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="mm-seal" d="M12 2.8A4 4 0 0 1 18.5 5.5A4 4 0 0 1 21.2 12A4 4 0 0 1 18.5 18.5A4 4 0 0 1 12 21.2A4 4 0 0 1 5.5 18.5A4 4 0 0 1 2.8 12A4 4 0 0 1 5.5 5.5A4 4 0 0 1 12 2.8Z"/><path class="mm-check" d="M7.8 12.4l2.9 2.9 5.6-6"/></svg>',
    PERSON =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.6-4.2 3.6-6.3 7.5-6.3s6.9 2.1 7.5 6.3"/></svg>';
  function certified(m) {
    return !!m && m.certified === true && m.byIndividual !== true;
  }
  function individual(m) {
    return !!m && m.byIndividual === true;
  }
  function picture(cls, text, title, drawing, esc) {
    return (
      '<span class="' +
      cls +
      '" role="img" aria-label="' +
      esc(text) +
      '" title="' +
      esc(title) +
      '">' +
      drawing +
      '</span>'
    );
  }
  function name(m, t, esc, tap) {
    if (!certified(m)) return '';
    // The no-break space keeps the rosette on the line of the last word.
    return (
      '\u00a0' +
      (tap
        ? '<button type="button" class="mm-rosette mm-tap" aria-expanded="false" aria-label="' +
          esc(t('matchMark.certified')) +
          '" title="' +
          esc(t('matchMark.certifiedWhy')) +
          '">' +
          ROSETTE +
          '</button>'
        : picture('mm-rosette', t('matchMark.certified'), t('matchMark.certifiedWhy'), ROSETTE, esc))
    );
  }
  function note(m, t, esc) {
    if (!individual(m)) return '';
    return (
      '<span class="mm-individual" title="' +
      esc(t('matchMark.individualWhy')) +
      '">' +
      PERSON +
      esc(t('matchMark.individual')) +
      '</span>'
    );
  }
  function icon(m, t, esc) {
    return individual(m)
      ? '\u00a0' + picture('mm-person', t('matchMark.individual'), t('matchMark.individualWhy'), PERSON, esc)
      : name(m, t, esc);
  }

  // The explanation at a touch: one bubble, closed by a second touch, a touch elsewhere or Escape.
  function close() {
    var tip = document.getElementById('matchMarkTip'),
      on = document.querySelector('.mm-tap[aria-expanded="true"]');
    if (tip) tip.remove();
    if (on) on.setAttribute('aria-expanded', 'false');
  }
  function open(button) {
    var tip = document.createElement('div'),
      box = button.getBoundingClientRect();
    tip.id = 'matchMarkTip';
    tip.className = 'mm-tip';
    tip.setAttribute('role', 'status');
    document.body.appendChild(tip);
    tip.textContent = root.VolleyI18n.t('matchMark.certifiedWhy');
    button.setAttribute('aria-expanded', 'true');
    var w = tip.offsetWidth,
      h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(box.left + box.width / 2 - w / 2, window.innerWidth - w - 8)) + 'px';
    tip.style.top = (box.top - h - 8 > 0 ? box.top - h - 8 : box.bottom + 8) + 'px';
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('click', function (e) {
      var button = e.target.closest && e.target.closest('.mm-tap'),
        was = button && button.getAttribute('aria-expanded') === 'true';
      close();
      if (button && !was) open(button);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });
    document.addEventListener('scroll', close, true);
  }
  return { name: name, note: note, icon: icon, certified: certified, individual: individual };
});
