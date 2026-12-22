/* VolleyLive Coach View controller: render, open/close, event wiring and the public window.VolleyCoach API. Views live in js/coach-*.js.
   Spec: docs/specs/UI-COACH.md, UI-COACH-ROTATIONS.md, UI-COACH-PLAYERS.md, UI-COACH-LIVE.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var screen = P.screen,
    C = P.C,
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
    KR = P.KR,
    KRS = P.KRS,
    KU = P.KU,
    content = P.content;
  function updateShell() {
    var immersive = C.view === 'live-court';
    screen.classList.toggle('coach-empty-state', !!C.data.empty);
    screen.classList.toggle('coach-live-mode', immersive);
    // LIVE COURT keeps the tab bar of the other pages and is full screen.
    screen.classList.toggle('coach-live-court', C.view === 'live-court');
    // PLAYER FOCUS works like the other pages: the tab bar on top and the same background (2026-12-09).
    screen.classList.toggle('coach-player-mode', C.view === 'player-focus');
    screen.classList.toggle('coach-summary-mode', C.view === 'set-summary');
    // Fixed tab bar (js/coach-nav.js): « ⌂ », then the default tabs that can show something for the loaded data
    // (« Temps mort » on the live match, « Fin de set » once a set is completed).
    P.renderNav();
    var lb = document.getElementById('coachLiveLabel');
    if (lb)
      lb.textContent = C.data.empty
        ? t('coach.labelNone')
        : C.data.test // TEST MODE (removable)
          ? 'TEST · MATCH' // TEST MODE (removable)
          : C.data.replay
            ? 'REPLAY · MATCH'
            : C.data.explicitContext
              ? 'V2.1 · MATCH'
              : 'LIVE · MATCH';
  }
  function render() {
    renderPage();
    P.showAlert();
  }
  function renderPage() {
    C.data = load();
    var token = C.data.empty ? 'empty' : C.data.replay ? 'replay' : C.data.sourceFormat;
    if (C.sourceToken !== token) {
      C.sourceToken = token;
      C.period = 'set';
      C.phase = 'all';
      C.rotation = null;
      C.role = 'all';
      // « Équipe » screen state (UI-COACH-ROSTER-02): in memory only, reset when the source changes.
      C.rosterTab = 'all';
      C.rosterMomentum = [];
      C.rosterIndicators = [];
      C.rosterSelected = [];
      C.rosterNotice = null;
      C.duel = null;
      C.rankingSet = null;
      C.teamSet = null;
      C.teamPosition = null;
      C.player = null;
      C.skill = 'summary';
    }
    if (!C.data.rallies) C.data.rallies = buildRallies(C.data.match, C.data.events);
    // Pages removed by REQ1 / REQ2 (configurator, profiles) and by UI-PLAYER-CARD (« Part & efficacité », now the tab
    // « Attaque » of the player sheet): a link to them opens the home screen. « Analyse · Joueurs × Actions » is back, as
    // a page reached from « Équipe » (decision of 2026-12-07).
    if (C.view === 'config' || C.view === 'profiles' || C.view === 'attack') C.view = 'home';
    // « Temps mort » and « Fin de set » are one page, « Synthèse » (REQ4): a link to « timeout » opens it on the set
    // in progress.
    if (C.view === 'timeout') {
      C.view = 'set-summary';
      C.summaryMoment = null;
      C.summarySet = null;
    }
    updateShell();
    // The Coach View needs the whole team: a match entered in SCORE or PLAYER mode shows a notice instead
    // (decision of 2026-12-18, docs/specs/UI-WIZARD.md).
    var entry = window.VolleyEntryMode && !C.data.empty ? window.VolleyEntryMode.of(C.data.match) : 'FULL';
    if (entry !== 'FULL') {
      content.innerHTML =
        '<section class="coach-card coach-entry-notice"><h2 class="coach-title" tabindex="-1">' +
        P.esc(t('coach.fullOnlyTitle')) +
        '</h2><p>' +
        P.esc(t('coach.fullOnly', { mode: t(entry === 'SCORE' ? 'wizard.entrySCORE' : 'wizard.entryPLAYER') })) +
        '</p></section>';
      return;
    }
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
    else if (C.view === 'roster') P.renderRoster();
    else if (C.view === 'duel') P.renderDuel();
    else if (C.view === 'ranking') P.renderRanking();
    else if (C.view === 'team-sheet') P.renderTeamSheet();
    else if (C.view === 'matrix') P.renderMatrix();
    else if (C.view === 'player-focus') renderPlayerFocus();
    else if (C.view === 'set-summary') P.renderSetSummary();
    else renderOverview();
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
  document.getElementById('coachHome').addEventListener('click', closeCoach);
  screen.querySelector('.coach-nav').addEventListener('click', function (e) {
    var b = e.target.closest('[data-coach-tab]');
    if (!b) return;
    // On the Coach View home, « ⌂ » goes up to where the Coach View was opened (the match library).
    if (b.dataset.coachTab === 'home' && C.view === 'home') {
      closeCoach();
      return;
    }
    if (b.dataset.coachTab === 'set-summary' && C.view !== 'set-summary') {
      C.summaryOrigin = C.view;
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
  // Pop-up of the alerts (UI-COACH-INSIGHTS): close it, or go to the page « Alertes ».
  document.getElementById('coachAlert').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-alert-close')) {
      P.acknowledgeAlerts();
      P.showAlert();
      focusHeading();
      return;
    }
    if (C.view === 'home') C.homeScroll = screen.scrollTop;
    C.view = 'insights';
    render();
    screen.scrollTop = 0;
    focusHeading();
  });
  // « Rallye Matrix » pop-up: closing gives the focus back to the cell that opened it.
  var matrixOpener = null,
    matrixHold = null;
  function closeMatrixPopup() {
    var open = content.querySelectorAll('.mx-pop, .mx-pop-backdrop');
    if (matrixHold) matrixHold.release();
    matrixHold = null;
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
    var b = e.target.closest('button');
    if (!b) return;
    // « Rallye Matrix »: set and order buttons (UI-COACH-MATRIX).
    if (b.dataset.matrixSet || b.dataset.matrixOrder || b.dataset.matrixRole) {
      if (b.dataset.matrixSet) C.matrixSet = +b.dataset.matrixSet;
      if (b.dataset.matrixOrder) C.matrixOrder = b.dataset.matrixOrder;
      if (b.dataset.matrixRole) {
        C.matrixRole = b.dataset.matrixRole;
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
      // Tab stays inside the pop-up (Escape and the way back to the cell are handled by closeMatrixPopup).
      matrixHold = window.VolleyDom.holdFocus(
        function () {
          return content.querySelector('.mx-pop');
        },
        null,
        { back: function () {} }
      );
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
    // Last set of the match, opened by the capture: the coach chooses the MVP, then the match report opens
    // (UI-COACH-MVP). « Retour » in the dialog comes back to this card.
    if (b.dataset.summaryMvp !== undefined) {
      window.VolleyMvp.open({
        after: function () {
          var hub = window.VolleyMatchHub,
            live = P.liveRaw();
          if (hub && hub.openReports && live) hub.openReports(hub.summaryFrom(live, 'live'));
        },
      });
      return;
    }
    if (b.dataset.summaryReport !== undefined) {
      var hub = window.VolleyMatchHub,
        raw = (!C.forceLive && P.replayRaw()) || P.liveRaw();
      if (hub && raw) hub.openReports(hub.summaryFrom(raw, 'live'));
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
      C.focusOrigin = 'roster';
      C.view = 'player-focus';
      render();
      return;
    }
    if (b.dataset.emptyPlayers !== undefined) {
      C.view = 'roster';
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
    if (b.dataset.matrixView) {
      C.matrixView = b.dataset.matrixView;
      render();
      return;
    }
    if (b.dataset.rotationView) {
      C.rotationView = b.dataset.rotationView;
      render();
      return;
    }
    if (b.dataset.rotation) {
      C.rotation = b.dataset.rotation;
      render();
      return;
    }
    if (b.dataset.role) {
      C.role = b.dataset.role;
      render();
      return;
    }

    if (b.hasAttribute('data-detail-back')) {
      if (C.detailHistory) {
        C.detailHistory = false;
        history.back();
      } else {
        C.view = 'roster';
        render();
        focusHeading();
      }
      return;
    }
  });
  // « Synthèse »: the drop-down list of moments (past timeouts, ends of set, set in progress), REQ4.
  content.addEventListener('change', function (e) {
    if (e.target.matches && e.target.matches('[data-matrix-window]')) {
      C.matrixWindow = e.target.value;
      render();
      var windowSelect = content.querySelector('[data-matrix-window]');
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
    if (!screen.hidden && C.view === 'player-focus') {
      C.detailHistory = false;
      C.view = C.focusOrigin || 'roster';
      render();
      focusHeading();
    }
  });
  // Live update of the Duel (UI-COACH-DUEL-93, decision D4): when the live
  // match changes (a capture in another tab, or the event « volleylive:data-changed »), the open page is computed again from
  // the match events. The state (selection, period, display, detail panel) lives in `C`, so it survives; the scroll is kept.
  var liveTimer = null;
  function liveUpdate() {
    if (screen.hidden || !C.data || C.data.replay) return;
    clearTimeout(liveTimer);
    liveTimer = setTimeout(function () {
      // The other pages are not computed again, only the alerts pop-up is.
      if (C.view !== 'duel' || C.data.empty) {
        C.data = load();
        if (!C.data.rallies) C.data.rallies = buildRallies(C.data.match, C.data.events);
        P.showAlert();
        return;
      }
      var top = screen.scrollTop;
      render();
      screen.scrollTop = top;
    }, 150);
  }
  document.addEventListener('volleylive:data-changed', liveUpdate);
  window.addEventListener('storage', function (e) {
    var key = window.VolleyDomain.STORAGE;
    if (!e.key || e.key === key.captureMatch || e.key === key.captureEvents) liveUpdate();
  });
  // TEST MODE (removable) — start: a step of the bar (js/shared-testmode.js) computes the open page again, whatever it is.
  document.addEventListener('volleylive:testmode', function () {
    if (screen.hidden) return;
    var top = screen.scrollTop;
    render();
    screen.scrollTop = top;
  });
  // TEST MODE (removable) — end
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
