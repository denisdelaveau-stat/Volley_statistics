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
  // A volleyball: a circle and curved seams, drawn in the current colour.
  var BALL =
    '<svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true" focusable="false"><circle cx="17" cy="17" r="15" fill="none" stroke="currentColor" stroke-width="2"/>' +
    '<path d="M17 2c-4 5-5 11-2 15M5 9c6 0 11 3 12 8M29 9c-6 1-10 5-12 8M17 32c-4-5-4-10 0-15M3 20c6 0 11-1 14-3M31 20c-5 0-10-1-14-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var STATUS = {
    ON_COURT: { dot: '●', word: 'coach.roster.statusCourt', cls: 'court' },
    BENCH: { dot: '○', word: 'coach.roster.statusBench', cls: 'bench' },
    UNAVAILABLE: { dot: '⊘', word: 'coach.roster.statusOut', cls: 'out' },
  };
  // Momentum filters, in the order of the legend (never a sort: the order of the cards stays fixed, -18).
  var MOMENTUM_FILTERS = ['RISING', 'STABLE', 'FALLING', 'INSUFFICIENT'];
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
  // Selection for the duel (4.5): up to two players of the same position, in memory only (-02). The first selected
  // is the left slot (cyan), the second the right slot (lavender) (-43).
  function selected() {
    return C.rosterSelected || [];
  }
  function lockedPosition(all) {
    var first = all.filter(function (e) {
      return e.playerId === selected()[0];
    })[0];
    return first ? first.position : null;
  }
  // A card is ineligible when another position is locked, or when two players are already selected (-47, -48).
  function eligibility(e, all) {
    var sel = selected(),
      lock = lockedPosition(all);
    if (sel.indexOf(e.playerId) >= 0) return 'selected';
    if (e.status === 'UNAVAILABLE') return 'unavailable';
    if (lock && e.position !== lock) return 'otherPosition';
    if (sel.length >= 2) return 'full';
    return 'ok';
  }
  // Role colour of the chip (the shared role palette identifies the position only, never performance, -30).
  function roleKey(code) {
    return { OH: 'oh', OPP: 'opp', MB: 'mb', S: 'setter', L: 'libero' }[code] || 'libero';
  }
  function isOnCourt(e) {
    return e.status === 'ON_COURT';
  }
  function cardHTML(e, showPosition, all) {
    var m = MOMENTUM[e.momentum.state],
      s = STATUS[e.status],
      full = e.displayName || t('coach.player'),
      el = eligibility(e, all),
      slot = selected().indexOf(e.playerId),
      label = [
        '#' + e.jerseyNumber,
        full,
        t(ROLE_LABEL[e.position]),
        t(s.word),
        t('coach.roster.momentumLabel', { word: t(m.word) }),
      ].join(', ');
    return (
      '<article class="rs-card rs-' +
      s.cls +
      ' rs-m-' +
      m.cls +
      (slot >= 0 ? ' rs-slot' + (slot + 1) : '') +
      (el === 'otherPosition' || el === 'full' ? ' rs-dim' : '') +
      '"><button type="button" class="rs-body" data-open-player="' +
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
      '</span></button>' +
      // A small volleyball under the selection circle, the same size, marks the six players on court now (decision of
      // 2026-12-07); it carries the status in words for assistive technology.
      (e.status === 'ON_COURT'
        ? '<span class="rs-ball" role="img" aria-label="' +
          esc(t('coach.roster.statusCourt')) +
          '" title="' +
          esc(t('coach.roster.statusCourt')) +
          '">' +
          BALL +
          '</span>'
        : '') +
      '<button type="button" class="rs-select" data-roster-select="' +
      esc(e.playerId) +
      '" aria-pressed="' +
      (slot >= 0) +
      '"' +
      (el === 'ok' || el === 'selected' ? '' : ' disabled') +
      ' aria-label="' +
      esc(t('coach.roster.selectLabel', { name: full })) +
      '"><i aria-hidden="true">' +
      (slot >= 0 ? '✓' : '') +
      '</i></button></article>'
    );
  }
  function renderRoster() {
    var tab = C.rosterTab || 'all',
      moves = C.rosterMomentum || [],
      all = window.VolleyRoster.entries(C.data, scope()),
      shown = all.filter(function (e) {
        // The position tab and the momentum filters combine; no momentum pressed means every player.
        return (tab === 'all' || e.position === tab) && (!moves.length || moves.indexOf(e.momentum.state) >= 0);
      });
    // One line holds the title and all the filters: the position tabs, then the momentum toggles (« ↗ En hausse »,
    // « → Stable », « ↘ En baisse », « – Insuffisant »); they combine, and the selection is never cleared by a filter
    // (-25). On a narrow window the toggles show their arrow only (the word stays in the accessible name).
    var filters =
        '<div class="rs-filters"><div class="rs-tabs" role="tablist" aria-label="' +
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
        '</div><div class="rs-status" role="group" aria-label="' +
        esc(t('coach.roster.momentumFilterLabel')) +
        '">' +
        MOMENTUM_FILTERS.map(function (state) {
          var on = moves.indexOf(state) >= 0,
            m = MOMENTUM[state];
          return (
            '<button type="button" data-roster-momentum="' +
            state +
            '" aria-pressed="' +
            on +
            '" aria-label="' +
            esc(t(m.word)) +
            '" title="' +
            esc(t(m.word)) +
            '" class="rs-m-' +
            m.cls +
            (on ? ' active' : '') +
            '"><i aria-hidden="true">' +
            m.arrow +
            '</i><span class="rs-fword"> ' +
            esc(t(m.word)) +
            '</span></button>'
          );
        }).join('') +
        '</div></div>',
      h = sharedHeading(t('coach.roster.title'), '', filters, 'rotations-head');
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
          return cardHTML(e, tab === 'all', all);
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
      esc(t('coach.roster.onCourtCount', { n: all.filter(isOnCourt).length })) +
      ' · ' +
      esc(t('coach.roster.legendStatus')) +
      '</span></p>';
    content.innerHTML = '<section class="rs-view">' + h + '</section>' + footer(t('coach.reference', { n: '08' }));
  }
  // The tab is part of the screen state, kept in memory only (-02); changing it does not reload anything else.
  document.addEventListener('click', function (event) {
    if (C.view !== 'roster' || !event.target.closest) return;
    var b = event.target.closest('[data-roster-tab]');
    if (b) {
      C.rosterTab = b.dataset.rosterTab;
      renderRoster();
      return;
    }
    var f = event.target.closest('[data-roster-momentum]');
    if (f) {
      var list = (C.rosterMomentum || []).slice(),
        k = list.indexOf(f.dataset.rosterMomentum);
      if (k >= 0) list.splice(k, 1);
      else list.push(f.dataset.rosterMomentum);
      C.rosterMomentum = list;
      renderRoster();
      return;
    }
    var s = event.target.closest('[data-roster-select]');
    if (!s || s.disabled) return;
    var id = s.dataset.rosterSelect,
      sel = selected().slice(),
      at = sel.indexOf(id);
    if (at >= 0) sel.splice(at, 1);
    else if (sel.length < 2) sel.push(id);
    C.rosterSelected = sel;
    renderRoster();
  });

  P.renderRoster = renderRoster;
})();
