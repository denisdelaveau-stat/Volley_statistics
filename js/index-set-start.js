/* Volley Horizon start of a set in the SCORE and PLAYER entry modes: window.VolleySetStart.
   Working note: docs/specs/UI-WIZARD.md. These modes have no line-up, so « Start set N » opens this small sheet
   instead of the line-up sheet (js/index-set-lineup.js): serve or reception, filled with the FIVB alternation
   (VolleyEntryMode.proposedFirst) and changeable; in PLAYER, the optional starting zone of the followed player.
   open(match, setNo, onConfirm): onConfirm({ first: 'service' | 'reception', zone: 'p1'…'p6' | null }).
   Spec: docs/specs/UI-CAPTURE.md (UI-CAPTURE-28). */
(function () {
  'use strict';
  var esc = window.VolleyDom.esc,
    t = window.VolleyI18n.t,
    EM = window.VolleyEntryMode;
  var state = null;

  function sheet() {
    var el = document.getElementById('setStartSheet');
    if (!el) {
      el = document.createElement('div');
      el.id = 'setStartSheet';
      el.className = 'runtime-prefs set-lineup';
      el.hidden = true;
      document.body.appendChild(el);
      el.addEventListener('click', onClick);
    }
    return el;
  }
  function focusName(match) {
    var n = EM.focusPlayer(match),
      p = ((match.team && match.team.roster) || []).filter(function (r) {
        return String(r.number) === String(n);
      })[0];
    return '#' + n + (p && p.name ? ' ' + p.name : '');
  }
  function html() {
    var match = state.match,
      team = (match.team && match.team.name) || '',
      h =
        '<div class="runtime-prefs-card set-lineup-card" role="dialog" aria-modal="true" aria-labelledby="setStartTitle">' +
        '<h2 id="setStartTitle">' +
        esc(t('setStart.title', { set: state.setNo })) +
        '</h2><p>' +
        esc(
          t('setStart.hint', {
            team: team,
            first: t(state.proposed === 'reception' ? 'wizard.reception' : 'wizard.service'),
          })
        ) +
        '</p><div class="set-lineup-zones set-start-first" role="group">';
    ['service', 'reception'].forEach(function (f) {
      var on = state.first === f;
      h +=
        '<button type="button" data-start-first="' +
        f +
        '" aria-pressed="' +
        (on ? 'true' : 'false') +
        '"' +
        (on ? ' class="on"' : '') +
        '>' +
        esc(t('wizard.' + f)) +
        '</button>';
    });
    h += '</div>';
    if (EM.of(match) === 'PLAYER') {
      h +=
        '<p>' +
        esc(t('setStart.position', { player: focusName(match) })) +
        '</p><div class="set-lineup-zones" role="group">';
      ['p4', 'p3', 'p2', 'p5', 'p6', 'p1'].forEach(function (z) {
        var on = state.zone === z;
        h +=
          '<button type="button" data-start-zone="' +
          z +
          '" aria-pressed="' +
          (on ? 'true' : 'false') +
          '"' +
          (on ? ' class="on"' : '') +
          '>' +
          z.toUpperCase() +
          '</button>';
      });
      h += '</div><p class="su-hint">' + esc(t('wizard.focusZoneHint')) + '</p>';
    }
    return (
      h +
      '<div class="set-lineup-actions"><button type="button" class="set-lineup-cancel" data-start-cancel>' +
      esc(t('common.cancel')) +
      '</button><button type="button" class="runtime-prefs-close" data-start-confirm>' +
      esc(t('capture.startSet', { set: state.setNo })) +
      '</button></div></div>'
    );
  }
  function render(focusSelector) {
    var el = sheet();
    el.innerHTML = html();
    var target = focusSelector && el.querySelector(focusSelector);
    if (target) target.focus();
  }
  function close() {
    var el = document.getElementById('setStartSheet');
    if (el) el.hidden = true;
    var trigger = state && state.trigger;
    state = null;
    if (trigger && trigger.focus) trigger.focus();
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b || !state) return;
    if (b.dataset.startFirst) {
      state.first = b.dataset.startFirst;
      render('[data-start-first="' + state.first + '"]');
    } else if (b.dataset.startZone) {
      state.zone = state.zone === b.dataset.startZone ? null : b.dataset.startZone;
      render('[data-start-zone="' + b.dataset.startZone + '"]');
    } else if (b.hasAttribute('data-start-cancel')) {
      close();
    } else if (b.hasAttribute('data-start-confirm')) {
      var done = state.onConfirm,
        choice = { first: state.first, zone: state.zone };
      close();
      done(choice);
    }
  }
  function open(match, setNo, onConfirm) {
    var proposed = EM.proposedFirst(match, setNo);
    state = {
      match: match,
      setNo: setNo,
      proposed: proposed,
      first: proposed,
      zone: null,
      onConfirm: onConfirm,
      trigger: document.activeElement,
    };
    sheet().hidden = false;
    render('[data-start-first="' + proposed + '"]');
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state) close();
  });

  window.VolleySetStart = { open: open };
})();
