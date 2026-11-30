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
  var TABS = ['overview', 'live-court', 'rotations', 'players', 'timeout', 'set-summary'];
  var LABELS = {
    overview: 'coach.overviewTitle',
    rotations: 'coach.team',
    players: 'coach.players',
    timeout: 'summary.timeoutTab',
    'set-summary': 'summary.tab',
  };
  // Keys left by the configurator and profiles removed in REQ1: ignored, then deleted (no effect on start-up).
  var S = window.VolleyDomain.STORAGE;
  [S.coachViewProfile, S.coachProfiles, S.coachInsightsLog].forEach(function (k) {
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
    return id === 'live-court' ? 'LIVE COURT' : t(LABELS[id]);
  }
  // A tab is offered when it can show something for the loaded data.
  function tabAvailable(id) {
    var d = C.data;
    if (!d || d.empty) return ['overview', 'live-court', 'rotations', 'players'].indexOf(id) >= 0;
    if (id === 'timeout') return !d.replay;
    if (id === 'set-summary') return !!(P.completedSets && P.completedSets().length);
    return true;
  }
  function tabs() {
    return TABS.filter(tabAvailable);
  }
  function activeTab() {
    if (C.view === 'detail' || C.view === 'attack') return 'players';
    return C.view;
  }
  function tabButton(id, active) {
    var extra = id === 'set-summary' ? 'set-summary-tab' : id === 'timeout' ? 'timeout-tab' : '';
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
  function renderNav() {
    var nav = P.screen.querySelector('.coach-nav');
    if (!nav) return;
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
