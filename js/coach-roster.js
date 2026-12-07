/* VolleyLive Coach View — « Effectif »: every player of our team as a minimal square card with a momentum band
   (rising / stable / falling); the body of a card opens the player sheet (UI-COACH-ROSTER-36).
   Spec: TO_DO/UI-COACH-ROSTER.md (4.1 to 4.4, 4.6, 4.7). Model: js/coach-roster-model.js.
   Not built yet in this version: the selection circle, the action bar and the duel launch (4.5). */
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
  var TABS = [
    ['all', 'coach.roster.tabAll'],
    ['OH', 'coach.roster.tabOh'],
    ['OPP', 'coach.roster.tabOpp'],
    ['MB', 'coach.roster.tabMb'],
    ['S', 'coach.roster.tabS'],
    ['L', 'coach.roster.tabL'],
  ];
  var MOMENTUM = {
    RISING: { arrow: '↗', word: 'coach.roster.momentRising', cls: 'rising' },
    STABLE: { arrow: '→', word: 'coach.roster.momentStable', cls: 'stable' },
    FALLING: { arrow: '↘', word: 'coach.roster.momentFalling', cls: 'falling' },
    INSUFFICIENT: { arrow: '–', word: 'coach.roster.momentNone', cls: 'none' },
    UNAVAILABLE: { arrow: '–', word: 'coach.roster.momentOut', cls: 'out' },
  };
  var STATUS = {
    ON_COURT: { dot: '●', word: 'coach.roster.statusCourt', cls: 'court' },
    BENCH: { dot: '○', word: 'coach.roster.statusBench', cls: 'bench' },
    UNAVAILABLE: { dot: '⊘', word: 'coach.roster.statusOut', cls: 'out' },
  };
  var ROLE_LABEL = {
    OH: 'coach.roster.posOh',
    OPP: 'coach.roster.posOpp',
    MB: 'coach.roster.posMb',
    S: 'coach.roster.posS',
    L: 'coach.roster.posL',
  };
  var PERIOD_LEGEND = {
    set: 'coach.roster.legendSet',
    match: 'coach.roster.legendMatch',
    last10: 'coach.roster.legendRecent',
  };

  // The period is the one of the Coach View; the Roster has no period control of its own (-69).
  function scope() {
    if (C.period === 'match') return { kind: 'match' };
    if (C.period === 'last10') return { kind: 'last10' };
    return { kind: 'set', set: +C.data.match.currentSet || 1 };
  }
  function roleKey(code) {
    return { OH: 'oh', OPP: 'opp', MB: 'mb', S: 'setter', L: 'libero' }[code] || 'libero';
  }
  function cardHTML(e, showPosition) {
    var m = MOMENTUM[e.momentum.state],
      s = STATUS[e.status],
      full = e.displayName || t('coach.player'),
      label = [
        '#' + e.jerseyNumber,
        full,
        t(ROLE_LABEL[e.position]),
        t(s.word),
        t('coach.roster.momentumLabel', { word: t(m.word) }),
      ].join(', ');
    return (
      '<button type="button" class="rs-card rs-' +
      s.cls +
      ' rs-m-' +
      m.cls +
      '" data-open-player="' +
      esc(e.playerId) +
      '" data-open-origin="roster" data-roster-player="' +
      esc(e.playerId) +
      '" aria-label="' +
      esc(label) +
      '"><span class="rs-top"><b class="rs-num">' +
      esc(e.jerseyNumber) +
      '</b><i class="rs-dot" aria-hidden="true">' +
      s.dot +
      '</i></span><span class="rs-name">' +
      esc(String(full).toUpperCase()) +
      '</span>' +
      (showPosition
        ? '<span class="rs-pos"><span class="live-role role-' +
          roleKey(e.position) +
          '" data-player-role="' +
          roleKey(e.position) +
          '">' +
          esc(window.VolleyPlayerUI.roleShort(e.position)) +
          '</span></span>'
        : '') +
      '<span class="rs-band"><i aria-hidden="true">' +
      m.arrow +
      '</i> ' +
      esc(t(m.word)) +
      '</span></button>'
    );
  }
  function renderRoster() {
    var tab = C.rosterTab || 'all',
      all = window.VolleyRoster.entries(C.data, scope()),
      shown =
        tab === 'all'
          ? all
          : all.filter(function (e) {
              return e.position === tab;
            });
    var h = sharedHeading(t('coach.roster.title'), '', '', 'rotations-head');
    h +=
      '<div class="rs-tabs" role="tablist" aria-label="' +
      esc(t('coach.roster.tabsLabel')) +
      '">' +
      TABS.map(function (x) {
        var on = x[0] === tab;
        return (
          '<button type="button" role="tab" data-roster-tab="' +
          x[0] +
          '" aria-selected="' +
          on +
          '" class="' +
          (on ? 'active' : '') +
          '">' +
          esc(t(x[1])) +
          '</button>'
        );
      }).join('') +
      '</div>';
    h +=
      '<div class="rs-grid" data-open-list="' +
      esc(
        shown
          .map(function (e) {
            return e.playerId;
          })
          .join(',')
      ) +
      '">' +
      shown
        .map(function (e) {
          return cardHTML(e, tab === 'all');
        })
        .join('') +
      '</div>';
    // Legend (-71): the period and the symbols; the three momentum words in their colours.
    h +=
      '<p class="rs-legend"><span>' +
      esc(t(PERIOD_LEGEND[C.period === 'match' ? 'match' : C.period === 'last10' ? 'last10' : 'set'])) +
      '</span> <b class="rising">↗ ' +
      esc(t('coach.roster.momentRising')) +
      '</b> <b class="stable">→ ' +
      esc(t('coach.roster.momentStable')) +
      '</b> <b class="falling">↘ ' +
      esc(t('coach.roster.momentFalling')) +
      '</b> <b class="none">– ' +
      esc(t('coach.roster.momentNone')) +
      '</b><br><span>' +
      esc(t('coach.roster.legendStatus')) +
      '</span></p>';
    content.innerHTML = '<section class="rs-view">' + h + '</section>' + footer(t('coach.reference', { n: '08' }));
  }
  // The tab is part of the screen state, kept in memory only (-02); changing it does not reload anything else.
  document.addEventListener('click', function (event) {
    var b = event.target.closest && event.target.closest('[data-roster-tab]');
    if (!b || C.view !== 'roster') return;
    C.rosterTab = b.dataset.rosterTab;
    renderRoster();
  });

  P.renderRoster = renderRoster;
})();
