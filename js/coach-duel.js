/* VolleyLive Coach View — « Duel de poste »: the destination of the roster's launch (UI-COACH-ROSTER-57).
   Spec: TO_DO/UI-COACH-DUEL.md (2.0): the Duel is the player sheet in two columns (UI-PLAYER-CARD 4.15).
   First slice: the two identity cards A and B of the launch payload; the two-column sheet comes next. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    footer = P.footer,
    sharedHeading = P.sharedHeading,
    content = P.content;
  // The period is the one of the Coach View (UI-COACH-09).
  function scope() {
    if (C.period === 'match') return { kind: 'match' };
    if (C.period === 'last10') return { kind: 'last10' };
    return { kind: 'set', set: +C.data.match.currentSet || 1 };
  }
  function side(letter, slot, number) {
    var p = P.playerInfo(C.data.match, number),
      s = window.VolleyPlayer.stats(C.data, number, scope());
    return (
      '<div class="duel-side duel-' +
      slot +
      '"><span class="duel-letter" aria-label="' +
      esc(t('coach.duel.player', { letter: letter })) +
      '">' +
      letter +
      '</span>' +
      window.VolleyPlayerUI.card(p, s, { variant: 'header', zone: null, alert: '' }) +
      '</div>'
    );
  }
  function renderDuel() {
    var d = C.duel;
    if (!d) {
      C.view = 'roster';
      P.renderRoster();
      return;
    }
    var back = '<button type="button" class="rs-back" data-duel-back>' + esc(t('coach.duel.back')) + '</button>',
      h = sharedHeading(t('coach.duel.title'), '', back, 'rotations-head');
    h +=
      '<section class="duel-view"><div class="duel-pair">' +
      side('A', 'left', d.left.playerId) +
      '<div class="duel-vs" aria-hidden="true">VS</div>' +
      side('B', 'right', d.right.playerId) +
      '</div><p class="duel-soon">' +
      esc(t('coach.duel.soon')) +
      '</p></section>';
    content.innerHTML = h + footer(t('coach.reference', { n: '09' }));
  }
  document.addEventListener('click', function (event) {
    if (C.view !== 'duel' || !event.target.closest || !event.target.closest('[data-duel-back]')) return;
    C.view = 'roster';
    P.render();
  });
  P.renderDuel = renderDuel;
})();
