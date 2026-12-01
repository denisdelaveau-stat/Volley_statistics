/* VolleyLive Coach View controller: render, open/close, event wiring and the public window.VolleyCoach API. Views live in js/coach-*.js.
   Spec: docs/specs/UI-COACH.md, UI-COACH-ROTATIONS.md, UI-COACH-PLAYERS.md, UI-COACH-LIVE.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var screen = P.screen,
    C = P.C,
    num = P.num,
    load = P.load,
    buildRallies = P.buildRallies,
    metrics = P.metrics,
    renderEmpty = P.renderEmpty,
    renderLiveCourt = P.renderLiveCourt,
    focusNavigate = P.focusNavigate,
    renderEmptyPlayerFocus = P.renderEmptyPlayerFocus,
    renderPlayerFocus = P.renderPlayerFocus,
    renderOverview = P.renderOverview,
    renderRotations = P.renderRotations,
    renderPlayers = P.renderPlayers,
    currentPlayerStats = P.currentPlayerStats,
    actionLabel = P.actionLabel,
    renderDetail = P.renderDetail,
    KR = P.KR,
    KRS = P.KRS,
    KU = P.KU,
    content = P.content;
  function updateShell() {
    var immersive = C.view === 'live-court' || C.view === 'player-focus';
    screen.classList.toggle('coach-empty-state', !!C.data.empty);
    screen.classList.toggle('coach-live-mode', immersive);
    screen.classList.toggle('coach-summary-mode', C.view === 'set-summary');
    // Fixed tab bar (js/coach-nav.js): « ⌂ », then the default tabs that can show something for the loaded data
    // (« Temps mort » on the live match, « Fin de set » once a set is completed).
    P.renderNav();
    var lb = document.getElementById('coachLiveLabel');
    if (lb)
      lb.textContent = C.data.empty
        ? t('coach.labelNone')
        : C.data.replay
          ? 'REPLAY · MATCH'
          : C.data.explicitContext
            ? 'V2.1 · MATCH'
            : 'LIVE · MATCH';
  }
  function render() {
    C.data = load();
    var token = C.data.empty ? 'empty' : C.data.replay ? 'replay' : C.data.sourceFormat;
    if (C.sourceToken !== token) {
      C.sourceToken = token;
      C.period = 'set';
      C.phase = 'all';
      C.rotation = null;
      C.playerScope = 'court';
      C.role = 'all';
      C.player = null;
      C.skill = 'summary';
      C.attackPosition = null;
      C.attackPlayer = null;
      C.attackPeriod = 'set';
      C.attackCursor = null;
      C.attackRotation = null;
    }
    if (!C.data.rallies) C.data.rallies = buildRallies(C.data.match, C.data.events);
    // Pages removed by REQ1 / REQ2 (configurator, profiles, « Analyse »): a link to them opens the home screen.
    if (C.view === 'config' || C.view === 'profiles' || C.view === 'analysis') C.view = 'home';
    // « Temps mort » and « Fin de set » are one page, « Synthèse » (REQ4): a link to « timeout » opens it on the set
    // in progress.
    if (C.view === 'timeout') {
      C.view = 'set-summary';
      C.summaryMoment = null;
      C.summarySet = null;
    }
    updateShell();
    if (C.data.empty && C.view === 'set-summary') C.view = 'overview';
    if (C.view === 'home') {
      P.renderHome();
      return;
    }
    if (C.view === 'insights') {
      P.renderInsights();
      return;
    }
    if (C.data.empty) {
      if (C.view === 'live-court') renderLiveCourt();
      else if (C.view === 'player-focus') renderEmptyPlayerFocus();
      else renderEmpty();
      return;
    }
    if (C.view === 'overview') renderOverview();
    else if (C.view === 'live-court') renderLiveCourt();
    else if (C.view === 'rotations') renderRotations();
    else if (C.view === 'players') renderPlayers();
    else if (C.view === 'matrix') P.renderMatrix();
    else if (C.view === 'player-focus') renderPlayerFocus();
    else if (C.view === 'set-summary') P.renderSetSummary();
    else if (C.view === 'attack') P.renderAttack();
    else renderDetail();
  }
  function focusHeading() {
    setTimeout(function () {
      var h = content.querySelector('.coach-title');
      if (h) h.focus({ preventScroll: true });
    }, 0);
  }
  function openCoach(view) {
    if (view !== 'set-summary') C.forceLive = false;
    C.data = load();
    if (!C.data.rallies) C.data.rallies = buildRallies(C.data.match, C.data.events);
    [
      'homeScreen',
      'setupCaptureScreen',
      'insightsScreen',
      'matchHubScreen',
      'matchLibraryScreen',
      'setupScreen',
      'teamsScreen',
      'settingsScreen',
    ].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.hidden = true;
    });
    screen.hidden = false;
    // The Coach View opens on its visual home screen (UI-COACH-HOME).
    C.view = view || 'home';
    render();
    screen.scrollTop = 0;
    focusHeading();
  }
  // End-of-set summary opened by the capture when a set ends (UI-COACH-SET-SUMMARY-01): the live match, the set
  // that just ended; « Fermer » goes back to the capture screen.
  function openSetSummary(setNo, origin) {
    C.forceLive = origin === 'capture';
    C.sourceToken = null;
    C.summaryOrigin = origin || 'overview';
    C.summarySet = setNo || null;
    C.summaryMoment = null;
    C.summaryCursor = null;
    openCoach('set-summary');
  }
  function closeSummary() {
    if (C.summaryOrigin === 'capture') {
      C.forceLive = false;
      C.sourceToken = null;
      screen.hidden = true;
      var nb = document.getElementById('nextSetBtn');
      if (nb && !nb.hidden) nb.focus();
      return;
    }
    C.view = C.summaryOrigin || 'overview';
    render();
    screen.scrollTop = 0;
    focusHeading();
  }
  function closeCoach() {
    C.forceLive = false;
    screen.hidden = true;
    var target =
      document.getElementById(screen.dataset.returnScreen || 'insightsScreen') || document.getElementById('homeScreen');
    target.hidden = false;
    var focus = document.getElementById(
      target.id === 'matchLibraryScreen'
        ? 'matchLibraryBack'
        : target.id === 'insightsScreen'
          ? 'insightsCoach'
          : 'homeInsights'
    );
    if (focus) focus.focus();
  }
  var coachFileInput = document.createElement('input');
  coachFileInput.type = 'file';
  coachFileInput.accept = '.json,application/json';
  coachFileInput.hidden = true;
  coachFileInput.id = 'coachFileInput';
  document.body.appendChild(coachFileInput);
  coachFileInput.addEventListener('change', function () {
    var file = this.files && this.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var raw = JSON.parse(reader.result),
          check = window.VolleyStatsAdapter.validate(raw);
        if (!check.valid) throw new Error(check.errors.join(' '));
        sessionStorage.setItem(KR, JSON.stringify(raw));
        sessionStorage.setItem(KRS, file.name);
        sessionStorage.removeItem(KU);
        C.view = 'overview';
        C.sourceToken = null;
        render();
      } catch (error) {
        alert(t('coach.invalidFile', { error: error.message }));
      }
    };
    reader.readAsText(file);
  });
  var legacyCoach = document.getElementById('homeCoach');
  if (legacyCoach)
    legacyCoach.addEventListener('click', function () {
      openCoach();
    });
  document.getElementById('coachHome').addEventListener('click', closeCoach);
  window.VolleyCoach = { open: openCoach, close: closeCoach, render: render };
  screen.querySelector('.coach-nav').addEventListener('click', function (e) {
    var b = e.target.closest('[data-coach-tab]');
    if (!b) return;
    if (b.dataset.coachTab === 'set-summary' && C.view !== 'set-summary') {
      C.summaryOrigin = C.view === 'detail' ? 'players' : C.view;
      C.summarySet = null;
      C.summaryMoment = null;
      C.summaryCursor = null;
    }
    if (C.view === 'home') C.homeScroll = screen.scrollTop;
    C.view = b.dataset.coachTab;
    render();
    // Back on the home screen, its previous scroll position is restored (UI-COACH-HOME-05).
    screen.scrollTop = C.view === 'home' ? C.homeScroll || 0 : 0;
    focusHeading();
  });
  // « Rallye Matrix » pop-up: closing gives the focus back to the cell that opened it.
  var matrixOpener = null;
  function closeMatrixPopup() {
    var open = content.querySelectorAll('.mx-pop, .mx-pop-backdrop');
    if (!open.length) return false;
    open.forEach(function (x) {
      x.remove();
    });
    if (matrixOpener && matrixOpener.isConnected) matrixOpener.focus();
    matrixOpener = null;
    return true;
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMatrixPopup();
  });
  content.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-matrix-close]')) {
      closeMatrixPopup();
      return;
    }
    var b = e.target.closest('button,[data-player]');
    if (!b) return;
    // « Rallye Matrix »: set and order buttons (UI-COACH-MATRIX).
    if (b.dataset.matrixSet || b.dataset.matrixOrder || b.dataset.matrixRole) {
      if (b.dataset.matrixSet) C.matrixSet = +b.dataset.matrixSet;
      if (b.dataset.matrixOrder) C.matrixOrder = b.dataset.matrixOrder;
      if (b.dataset.matrixRole) {
        // A new position resets the player filter to « Tous les joueurs ».
        C.matrixRole = b.dataset.matrixRole;
        C.matrixPlayer = '';
      }
      render();
      var again = content.querySelector(
        b.dataset.matrixSet
          ? '[data-matrix-set="' + C.matrixSet + '"]'
          : b.dataset.matrixRole
            ? '[data-matrix-role="' + C.matrixRole + '"]'
            : '[data-matrix-order="' + C.matrixOrder + '"]'
      );
      if (again) again.focus();
      return;
    }
    // « Rallye Matrix »: a cell opens its pop-up; « Fermer » or the backdrop closes it (REQ5).
    if (b.dataset.matrixCell) {
      closeMatrixPopup();
      content.insertAdjacentHTML('beforeend', P.matrixPopup(b.dataset.matrixCell));
      matrixOpener = b;
      var closeButton = content.querySelector('.mx-pop-close');
      if (closeButton) closeButton.focus();
      return;
    }
    // « Rallye Matrix »: a state of the legend toggles its highlight (REQ5).
    if (b.dataset.matrixStatus) {
      var st = b.dataset.matrixStatus,
        list = (C.matrixStatus || []).slice(),
        at = list.indexOf(st);
      if (at >= 0) list.splice(at, 1);
      else list.push(st);
      C.matrixStatus = list;
      render();
      var toggle = content.querySelector('[data-matrix-status="' + st + '"]');
      if (toggle) toggle.focus();
      return;
    }
    if (b.dataset.summarySet) {
      C.summarySet = +b.dataset.summarySet;
      C.summaryCursor = null;
      render();
      var chipFocus = content.querySelector('[data-summary-set="' + C.summarySet + '"]');
      if (chipFocus) chipFocus.focus();
      return;
    }
    // « Ouvrir la vue » of an insight (UI-COACH-INSIGHTS): the page, on the rotation concerned for a rotation alert.
    if (b.dataset.insightOpen) {
      if (b.dataset.insightRotation) C.rotation = b.dataset.insightRotation;
      if (b.dataset.insightOpen === 'timeout') {
        C.summaryOrigin = 'insights';
        C.summarySet = null;
        C.summaryMoment = null;
        C.summaryCursor = null;
      }
      C.view = b.dataset.insightOpen;
      render();
      screen.scrollTop = 0;
      focusHeading();
      return;
    }
    if (b.dataset.homeOpen) {
      var target = b.dataset.homeOpen;
      C.homeScroll = screen.scrollTop;
      if (target === 'attack') {
        // Opens on the player of the card (first OPP, UI-COACH-HOME-05), not on the one last chosen in « Joueurs ».
        var shown = P.attackHomeModel ? P.attackHomeModel() : null;
        C.attackPosition = shown ? 'opp' : null;
        C.attackPlayer = shown ? String(shown.player.number) : null;
        C.attackCursor = null;
        C.attackRotation = null;
      }
      if (target === 'set-summary') {
        C.summaryOrigin = 'home';
        C.summarySet = null;
        C.summaryMoment = null;
        C.summaryCursor = null;
      }
      C.view = target;
      render();
      screen.scrollTop = 0;
      focusHeading();
      return;
    }
    if (b.dataset.attackOpen !== undefined) {
      C.attackPosition = null;
      C.attackPlayer = null;
      C.attackCursor = null;
      C.attackRotation = null;
      C.view = 'attack';
      render();
      screen.scrollTop = 0;
      focusHeading();
      return;
    }
    if (b.dataset.attackBack !== undefined) {
      C.view = 'players';
      render();
      focusHeading();
      return;
    }
    if (b.dataset.attackPos && !b.disabled) {
      C.attackPosition = b.dataset.attackPos;
      C.attackPlayer = null;
      C.attackCursor = null;
      C.attackRotation = null;
      render();
      return;
    }
    if (b.dataset.attackPlayer) {
      C.attackPlayer = b.dataset.attackPlayer;
      C.attackCursor = null;
      C.attackRotation = null;
      render();
      return;
    }
    if (b.dataset.attackPeriod) {
      C.attackPeriod = b.dataset.attackPeriod;
      C.attackCursor = null;
      render();
      return;
    }
    if (b.dataset.attackRot) {
      C.attackRotation = C.attackRotation === +b.dataset.attackRot ? null : +b.dataset.attackRot;
      render();
      var row = content.querySelector('[data-attack-rot="' + b.dataset.attackRot + '"]');
      if (row) row.focus();
      return;
    }
    if (b.dataset.timeoutRecord) {
      if (P.recordTimeout(b.dataset.timeoutRecord)) {
        C.summaryCursor = null;
        render();
        var undo = content.querySelector('[data-timeout-undo]');
        if (undo) undo.focus();
      }
      return;
    }
    if (b.dataset.timeoutUndo !== undefined) {
      if (P.undoTimeout()) {
        C.summaryCursor = null;
        render();
      }
      return;
    }
    if (b.dataset.summaryClose !== undefined) {
      closeSummary();
      return;
    }
    if (b.dataset.summaryNext !== undefined) {
      closeSummary();
      var nextBtn = document.getElementById('nextSetBtn');
      if (nextBtn && !nextBtn.disabled) nextBtn.click();
      return;
    }
    if (b.dataset.summaryReport !== undefined) {
      var hub = window.VolleyMatchHub,
        raw = (!C.forceLive && P.replayRaw()) || P.liveRaw();
      if (hub && raw) hub.openReports(hub.summaryFrom(raw, 'live'));
      return;
    }
    if (b.dataset.livePlayer !== undefined) {
      C.player = b.dataset.livePlayer;
      C.focusOrigin = 'live-court';
      C.view = 'player-focus';
      history.pushState({ volleyCoachFocus: true }, '', location.href.split('#')[0] + '#player-focus');
      C.detailHistory = true;
      render();
      screen.scrollTop = 0;
      return;
    }
    if (b.dataset.focusCourt !== undefined) {
      C.view = 'live-court';
      render();
      screen.scrollTop = 0;
      return;
    }
    if (b.dataset.focusPrev !== undefined) {
      focusNavigate(-1);
      return;
    }
    if (b.dataset.focusNext !== undefined) {
      focusNavigate(1);
      return;
    }
    if (b.dataset.coachLoadFile !== undefined) {
      coachFileInput.value = '';
      coachFileInput.click();
      return;
    }
    if (b.dataset.coachLive !== undefined && !b.disabled) {
      sessionStorage.removeItem(KR);
      sessionStorage.removeItem(KRS);
      sessionStorage.removeItem(KU);
      C.view = 'overview';
      C.sourceToken = null;
      render();
      return;
    }
    if (b.dataset.coachUnload !== undefined) {
      sessionStorage.removeItem(KR);
      sessionStorage.removeItem(KRS);
      sessionStorage.setItem(KU, '1');
      C.view = 'overview';
      C.sourceToken = null;
      render();
      return;
    }
    if (b.dataset.emptyDetail !== undefined) {
      C.focusOrigin = 'players';
      C.view = 'player-focus';
      render();
      return;
    }
    if (b.dataset.emptyPlayers !== undefined) {
      C.view = 'players';
      render();
      return;
    }
    if (b.dataset.period) {
      C.period = b.dataset.period;
      render();
      return;
    }
    if (b.dataset.coachGo) {
      C.view = b.dataset.coachGo;
      render();
      screen.scrollTop = 0;
      focusHeading();
      return;
    }
    if (b.dataset.phase) {
      C.phase = b.dataset.phase;
      render();
      return;
    }
    if (b.dataset.rotation) {
      C.rotation = b.dataset.rotation;
      render();
      return;
    }
    if (b.dataset.playerScope) {
      C.playerScope = b.dataset.playerScope;
      render();
      return;
    }
    if (b.dataset.role) {
      C.role = b.dataset.role;
      render();
      return;
    }
    if (b.matches('tr[data-player]')) {
      C.player = +b.dataset.player;
      render();
      return;
    }
    if (b.id === 'playerDetailCta') {
      if (!C.player) {
        b.disabled = true;
        b.title = t('coach.selectPlayer');
        return;
      }
      b.classList.add('loading');
      b.disabled = true;
      b.setAttribute('aria-busy', 'true');
      var old = b.querySelector('span:nth-child(2)').textContent;
      b.querySelector('span:nth-child(2)').textContent = t('coach.openingDetail');
      setTimeout(function () {
        try {
          C.focusOrigin = 'players';
          C.view = 'player-focus';
          history.pushState({ volleyCoachFocus: true }, '', location.href.split('#')[0] + '#player-focus');
          C.detailHistory = true;
          render();
          screen.scrollTop = 0;
        } catch (err) {
          b.disabled = false;
          b.classList.remove('loading');
          b.removeAttribute('aria-busy');
          b.querySelector('span:nth-child(2)').textContent = old;
          b.title = t('coach.focusFailed');
        }
      }, 90);
      return;
    }
    if (b.hasAttribute('data-detail-back')) {
      if (C.detailHistory) {
        C.detailHistory = false;
        history.back();
      } else {
        C.view = 'players';
        render();
        focusHeading();
      }
      return;
    }
    if (b.dataset.skill) {
      C.skill = b.dataset.skill;
      render();
      return;
    }
    if (b.hasAttribute('data-all-actions')) {
      var p = currentPlayerStats(),
        msg = p.events.length
          ? p.events
              .map(function (x) {
                return (
                  t('common.setLower', { set: x.set || 1 }) +
                  ' · ' +
                  num(x.scoreA) +
                  '–' +
                  num(x.scoreB) +
                  ' · ' +
                  actionLabel(x)
                );
              })
              .join('\n')
          : t('capture.noAction');
      alert(msg);
    }
  });
  // « Synthèse »: the drop-down list of moments (past timeouts, ends of set, set in progress), REQ4.
  content.addEventListener('change', function (e) {
    if (e.target.matches && e.target.matches('[data-matrix-window], [data-matrix-player]')) {
      var which = e.target.matches('[data-matrix-window]') ? '[data-matrix-window]' : '[data-matrix-player]';
      if (which === '[data-matrix-window]') C.matrixWindow = e.target.value;
      else C.matrixPlayer = e.target.value;
      render();
      var windowSelect = content.querySelector(which);
      if (windowSelect) windowSelect.focus();
      return;
    }
    if (!e.target.matches || !e.target.matches('[data-summary-moment]')) return;
    C.summaryMoment = e.target.value;
    C.summaryCursor = null;
    render();
    var select = content.querySelector('[data-summary-moment]');
    if (select) select.focus();
  });
  content.addEventListener('input', function (e) {
    if (e.target.matches && e.target.matches('[data-summary-scrub]')) P.summaryScrub(e.target.value);
    if (e.target.matches && e.target.matches('[data-attack-scrub]')) P.attackScrub(e.target.value);
  });
  content.addEventListener('keydown', function (e) {
    var r = e.target.closest && e.target.closest('tr[data-player]');
    if (r && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      C.player = +r.dataset.player;
      render();
    }
  });
  // Rotating the device re-renders LIVE COURT and PLAYER FOCUS: the "rotate the device" screen gives way to the
  // court once the phone is in landscape, and the layout follows the new size.
  var lastLandscapeGate = null,
    resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!screen.hidden && C.data) P.renderNav();
      if (screen.hidden || (C.view !== 'live-court' && C.view !== 'player-focus')) return;
      var gate = P.needsLandscape();
      if (gate === lastLandscapeGate) return;
      lastLandscapeGate = gate;
      render();
    }, 120);
  });
  window.addEventListener('popstate', function () {
    if (!screen.hidden && (C.view === 'detail' || C.view === 'player-focus')) {
      C.detailHistory = false;
      C.view = C.focusOrigin || 'players';
      render();
      focusHeading();
    }
  });
  P.render = render;
  window.VolleyCoach = {
    open: openCoach,
    close: closeCoach,
    render: render,
    buildRallies: buildRallies,
    metrics: metrics,
    openSetSummary: openSetSummary,
  };
})();
