/* VolleyLive Coach View — fixed tab bar: « ⌂ » then the default tabs that can show something for the loaded data.
   No user configuration (REQ1, UI-COACH-HOME-18): every page is also reached from the Coach View home screen.
   Spec: docs/specs/UI-COACH.md, UI-COACH-HOME.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc;
  // PREVIEW (removable): « Synthèse » is offered as four proposals, « Syn A » to « Syn D » (js/coach-synthese-variants.js).
  var TABS = [
    'overview',
    'live-court',
    'rotations',
    'roster',
    'ranking',
    'matrix',
    'syn-A',
    'syn-B',
    'syn-C',
    'syn-D',
    'insights',
  ];
  var LABELS = {
    overview: 'coach.overviewTitle',
    rotations: 'coach.pageRotations',
    roster: 'coach.roster.title',
    ranking: 'ranking.tab',
    matrix: 'matrix.title',
    'set-summary': 'summary.tab',
    insights: 'coachInsights.title',
  };
  // Keys left by the configurator and profiles removed in REQ1 and by the tiers setting of the player sheet: ignored, then deleted (no effect on start-up).
  var S = window.VolleyDomain.STORAGE;
  [S.coachViewProfile, S.coachProfiles, S.coachInsightsLog, S.playerTiers].forEach(function (k) {
    try {
      localStorage.removeItem(k);
    } catch (e) {
      /* storage unavailable: nothing to clean */
    }
  });
  try {
    sessionStorage.removeItem(S.coachSession);
  } catch (e) {
    /* storage unavailable: nothing to clean */
  }

  function label(id) {
    if (id.indexOf('syn-') === 0) return 'Syn ' + id.slice(4);
    return id === 'live-court' ? 'Live court' : t(LABELS[id]);
  }
  // A tab is offered when it can show something for the loaded data.
  function tabAvailable(id) {
    var d = C.data;
    if (!d || d.empty) return ['overview', 'live-court', 'rotations', 'roster'].indexOf(id) >= 0;
    if (id === 'set-summary' || id.indexOf('syn-') === 0) return !!(P.summaryMoments && P.summaryMoments().length);
    return true;
  }
  function tabs() {
    return TABS.filter(tabAvailable);
  }
  function activeTab() {
    // The Duel and « Fiche par poste » are reached from « Équipe »: its tab stays highlighted.
    if (C.view === 'set-summary') return 'syn-' + (C.synVariant || 'A');
    return C.view === 'duel' || C.view === 'team-sheet' ? 'roster' : C.view;
  }
  function tabButton(id, active) {
    var extra = id.indexOf('syn-') === 0 ? 'set-summary-tab' : '';
    return (
      '<button type="button" data-coach-tab="' +
      id +
      '" role="tab" class="' +
      extra +
      (active ? ' active' : '') +
      '" aria-selected="' +
      active +
      '">' +
      esc(label(id)) +
      '</button>'
    );
  }
  // « Accueil », « Vue coach », « Rotations », « Équipe », « Rallye Matrix » and « Alertes » have no top bar: the tab bar comes first, then the title and its
  // selectors on one line.
  function renderBrand() {
    P.screen.classList.toggle(
      'coach-page-compact',
      ['home', 'overview', 'rotations', 'roster', 'ranking', 'duel', 'team-sheet', 'matrix', 'insights'].indexOf(
        C.view
      ) >= 0
    );
  }
  function renderNav() {
    var nav = P.screen.querySelector('.coach-nav');
    if (!nav) return;
    renderBrand();
    var active = activeTab(),
      h =
        '<button type="button" data-coach-tab="home" role="tab" class="home-tab' +
        (active === 'home' ? ' active' : '') +
        '" aria-selected="' +
        (active === 'home') +
        '" aria-label="' +
        esc(t('coachHome.title')) +
        '"><span aria-hidden="true">⌂</span></button>' +
        tabs()
          .map(function (id) {
            return tabButton(id, id === active);
          })
          .join('');
    if (C.view === 'player-focus')
      h +=
        '<button type="button" data-coach-tab="player-focus" class="player-focus-tab active" role="tab" aria-selected="true">PLAYER FOCUS</button>';
    nav.innerHTML = h;
  }

  P.renderNav = renderNav;
  P.coachTabs = tabs;
})();
