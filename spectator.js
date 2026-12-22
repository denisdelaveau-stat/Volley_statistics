/* VolleyLive Spectator View controller: render, tabs, storage sync and the public window.VolleySpectator API. Views live in js/spectator-*.js.
   Spec: docs/specs/UI-SPECTATOR.md and UI-SPECTATOR-SCORE, -TIMELINE, -GRAPH, -RANKING. */
(function () {
  'use strict';
  var t = window.VolleyI18n.t;

  var P = window.VolleySpectatorParts,
    st = P.state;
  var ARCHIVE_KEY = P.ARCHIVE_KEY,
    ORDER_KEY = P.ORDER_KEY,
    WINDOW_KEY = P.WINDOW_KEY,
    $ = P.$,
    num = P.num,
    monogram = P.monogram,
    build = P.build,
    emptyModel = P.emptyModel,
    momentumCfg = P.momentumCfg,
    computeMomentum = P.computeMomentum,
    momentumView = P.momentumView,
    renderScoreboard = P.renderScoreboard,
    renderMomentum = P.renderMomentum,
    renderRanking = P.renderRanking,
    prefs = P.prefs,
    visibleRows = P.visibleRows,
    renderRow = P.renderRow,
    renderGraphs = P.renderGraphs;
  var selectedSetNumber = null,
    SHARE = !!(window.VolleySpectatorShare && window.VolleySpectatorShare.active);
  // Timeline effects (js/spectator-effects.js): what is loaded is history; only later updates can trigger effects.
  var effects = window.VolleySpectatorEffects || null;

  function render() {
    if (!st.model) return;
    var last = st.model.rallies[st.model.rallies.length - 1],
      v = visibleRows();
    renderScoreboard(st.model);
    renderMomentum(st.model);
    // The MVP of the match: strip under the tabs, overlay once (UI-COACH-MVP M3).
    if (window.VolleySpectatorMvp) window.VolleySpectatorMvp.update(st.raw);
    renderRanking();
    if (P.renderFollow) P.renderFollow();
    if (P.renderWmn) P.renderWmn();
    $('archiveBadge').textContent = st.model.finished ? t('spectator.finished') : 'LIVE';
    $('awayName').textContent = 'AWAY';
    $('homeName').textContent = 'HOME';
    $('timelineSet').textContent =
      st.model.currentSet == null
        ? t('spectator.noMatchThread')
        : t('spectator.setThread', { set: st.model.currentSet });
    $('timelineOrder').textContent =
      v.p.order === 'oldestFirst' ? t('spectator.orderOldNew') : t('spectator.orderNewOld');
    document.querySelectorAll('[data-order],[data-graph-order]').forEach(function (b) {
      var choice = b.dataset.order || b.dataset.graphOrder;
      b.classList.toggle('active', choice === v.p.order);
      b.setAttribute('aria-pressed', choice === v.p.order ? 'true' : 'false');
    });
    document.querySelectorAll('[data-window-size]').forEach(function (select) {
      select.value = v.p.size;
    });
    $('timelineList').innerHTML = v.rows
      .map(function (r) {
        return renderRow(r, last && r.id === last.id, v.scale, v.maxGap, v.p.order);
      })
      .join('');
    requestAnimationFrame(function () {
      var board = document.querySelector('.timeline-board'),
        card = board && board.querySelector('.event-card.home');
      if (!board || !card || board.scrollWidth <= board.clientWidth || board.scrollLeft > 1) return;
      var boardBox = board.getBoundingClientRect(),
        cardBox = card.getBoundingClientRect();
      board.scrollLeft = Math.max(0, cardBox.left - boardBox.left + board.scrollLeft - 20);
    });
    $('timelineEmpty').hidden = st.model.rallies.length !== 0;
    $('timelineEmpty').textContent = st.model.noMatch ? t('spectator.noMatchLoaded') : t('spectator.setNotStarted');
    $('timelineWarning').hidden = !st.model.warnings.length;
    $('timelineWarning').textContent = st.model.warnings.join(' ');
    renderGraphs(v);
  }
  function activate(name) {
    document.querySelectorAll('[data-tab]').forEach(function (b) {
      var on = b.dataset.tab === name;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('[data-panel]').forEach(function (p) {
      p.hidden = p.dataset.panel !== name;
    });
    location.hash = name;
    if (name === 'live-graph' && st.model)
      requestAnimationFrame(function () {
        renderGraphs(visibleRows());
      });
    if (name === 'ranking') renderRanking();
    if (name === 'follow' && P.renderFollow) P.renderFollow();
  }
  function setArchive(d) {
    var v = VolleyStatsAdapter.validate(d);
    if (!v.valid) throw new Error(v.errors.join(' '));
    st.raw = d;
    if (effects) effects.markHistory(d);
    localStorage.setItem(ARCHIVE_KEY, JSON.stringify(d));
    sessionStorage.setItem(window.VolleyDomain.STORAGE.analysisReplay, JSON.stringify(d));
    st.model = build(d, null);
    selectedSetNumber = st.model.currentSet;
    render();
    return st.model;
  }
  // Followed by a share link (js/spectator-share.js): the document comes from the server, is never stored as the device's
  // own archive, and later documents trigger the timeline effects like a live update.
  function setLive(d) {
    var v = VolleyStatsAdapter.validate(d);
    if (!v.valid) throw new Error(v.errors.join(' '));
    var first = !st.raw;
    st.raw = d;
    if (first) {
      if (effects) effects.markHistory(d);
      st.model = build(d, null);
      selectedSetNumber = st.model.currentSet;
      render();
      return st.model;
    }
    st.model = build(d, selectedSetNumber);
    render();
    if (effects) effects.handleUpdate(d, st.model);
    return st.model;
  }
  function fatal(message) {
    $('spectatorApp').hidden = true;
    $('fatal').hidden = false;
    $('fatalText').textContent = message;
  }
  // TEST MODE (removable) — start: in the role TEST the match played by the bar (js/shared-testmode.js) is the source.
  function testRaw() {
    var test = window.VolleyTestMode;
    return test && test.active() ? test.doc() : undefined;
  }
  // TEST MODE (removable) — end
  function init() {
    try {
      var tested = testRaw(); // TEST MODE (removable)
      st.raw = SHARE ? null : tested !== undefined ? tested : window.VolleyDomain.readStored(ARCHIVE_KEY, null);
      if (effects) effects.markHistory(st.raw);
      selectedSetNumber = null;
      st.model = st.raw ? build(st.raw, null) : emptyModel();
      selectedSetNumber = st.model.currentSet;
      render();
    } catch (e) {
      fatal(e.message);
      return;
    }
    document.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () {
        activate(b.dataset.tab);
      });
    });
    document.querySelectorAll('[data-order],[data-graph-order]').forEach(function (b) {
      b.addEventListener('click', function () {
        localStorage.setItem(ORDER_KEY, b.dataset.order || b.dataset.graphOrder);
        render();
      });
    });
    document.querySelectorAll('[data-window-size]').forEach(function (select) {
      select.addEventListener('change', function () {
        localStorage.setItem(WINDOW_KEY, this.value);
        render();
      });
    });
    $('rankingView').addEventListener('change', renderRanking);
    $('rankingCategory').addEventListener('change', renderRanking);
    $('evolutionSet').addEventListener('change', function () {
      if (!st.raw) return;
      selectedSetNumber = num(this.value, st.model.liveSet);
      st.evolutionBrowsing = false;
      st.model = build(st.raw, selectedSetNumber);
      render();
    });
    $('returnToLive').addEventListener('click', function () {
      if (!st.raw) return;
      selectedSetNumber = st.model.liveSet;
      st.evolutionBrowsing = false;
      st.model = build(st.raw, selectedSetNumber);
      render();
      var activePanel = document.querySelector('[data-panel]:not([hidden])');
      if (activePanel)
        activePanel.scrollIntoView({
          block: 'start',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        });
    });
    $('graphContent').addEventListener(
      'scroll',
      function () {
        if (st.model.finished || st.model.currentSet !== st.model.liveSet) return;
        var p = prefs(),
          latestEdge = p.order === 'oldestFirst' ? this.scrollWidth - this.clientWidth : 0;
        st.evolutionBrowsing = Math.abs(this.scrollLeft - latestEdge) > 8;
        $('returnLive').hidden = !st.evolutionBrowsing;
      },
      { passive: true }
    );
    $('returnLive').addEventListener('click', function () {
      st.evolutionBrowsing = false;
      var p = prefs(),
        scroll = $('graphContent');
      scroll.scrollTo({
        left: p.order === 'oldestFirst' ? scroll.scrollWidth : 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
      this.hidden = true;
    });
    // TEST MODE (removable) — start: a step of the bar rebuilds every view (timeline, scores, graphs, ranking).
    document.addEventListener('volleylive:testmode', function (e) {
      var raw = testRaw();
      if (raw === undefined) return;
      try {
        st.raw = raw;
        if (effects && raw && e.detail.reason !== 'step') effects.markHistory(raw);
        st.model = raw ? build(raw, null) : emptyModel();
        selectedSetNumber = st.model.currentSet;
        render();
        if (effects && raw && e.detail.reason === 'step') effects.handleUpdate(raw, st.model);
      } catch (x) {
        fatal(x.message);
      }
    });
    // TEST MODE (removable) — end
    window.addEventListener('storage', function (e) {
      if (e.key === ARCHIVE_KEY && !SHARE) {
        try {
          st.raw = e.newValue ? JSON.parse(e.newValue) : null;
          st.model = st.raw ? build(st.raw, selectedSetNumber) : emptyModel();
          render();
          // Live update: effects for the events seen for the first time (after render, so the cards exist).
          if (effects && st.raw) effects.handleUpdate(st.raw, st.model);
        } catch (x) {
          fatal(x.message);
        }
      }
    });
    activate(
      location.hash === '#live-score'
        ? 'live-score'
        : location.hash === '#live-graph'
          ? 'live-graph'
          : location.hash === '#ranking'
            ? 'ranking'
            : location.hash === '#follow'
              ? 'follow'
              : 'live-timeline'
    );
  }

  window.VolleySpectator = {
    buildViewModel: build,
    setArchive: setArchive,
    setLive: setLive,
    // Back to the empty state (the club link: from a match to the list of the club).
    clear: function () {
      st.raw = null;
      st.model = emptyModel();
      selectedSetNumber = null;
      render();
    },
    refresh: function () {
      st.model = st.raw ? build(st.raw, selectedSetNumber) : emptyModel();
      render();
    },
    getModel: function () {
      return st.model;
    },
    visibleRows: visibleRows,
    computeMomentum: computeMomentum,
    momentumView: momentumView,
    monogram: monogram,
    config: momentumCfg,
  };
  init();
  if (SHARE) window.VolleySpectatorShare.start(window.VolleySpectator);
})();
