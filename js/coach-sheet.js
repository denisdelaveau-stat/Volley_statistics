/* Volley Live Coach UI — the player sheet (PLAYER FOCUS): header card, zone, period, and the indicator sections
   the indicators of the position in one list.
   Spec: docs/specs/UI-PLAYER-CARD.md, UI-COACH-LIVE.
   Every figure comes from VolleyPlayer.stats (js/shared-player-model.js); the indicators from VolleyPlayer.indicators;
   the tiles from VolleyPlayerUI.indicatorTile (js/shared-player-ui.js). */
(function () {
  'use strict';
  var P = window.VolleyCoachParts,
    V = window.VolleyPlayer,
    U = window.VolleyPlayerUI;
  if (!P || !V || !U) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content;
  // Period of the sheet (-60): « SET n » (default, the set in progress), « MATCH », « 10 DERNIERS ».
  C.sheetScope = 'set';
  C.sheetMetric = null;
  C.sheetPlayer = null;
  var SKILL_METRICS = ['attackEfficiency', 'receptionQuality', 'defenceQuality', 'serveEffectiveness', 'blockImpact'];
  var MAIN_METRIC = {
    attack: 'attackEfficiency',
    reception: 'receptionQuality',
    defense: 'defenceQuality',
    set: 'setQuality',
    service: 'serveEffectiveness',
  };

  function render() {
    return P.render.apply(this, arguments);
  }
  function scope() {
    var setNo = +((C.data && C.data.match && C.data.match.currentSet) || 1) || 1;
    if (C.sheetScope === 'match') return { kind: 'match' };
    if (C.sheetScope === 'last10') return { kind: 'last10' };
    return { kind: 'set', set: setNo };
  }
  // The indicator an alert is about, highlighted in the list.
  function alertMetric(s) {
    var a = s.alert;
    if (!a) return null;
    if (a.code === 'attackEff') return 'attackEfficiency';
    if (a.code === 'receptionUnstable') return 'receptionQuality';
    if (a.code === 'settingErrors') return 'setQuality';
    if (a.code === 'serveErrors2') return 'serveEffectiveness';
    return MAIN_METRIC[s.mainSkill] || null;
  }

  // ------------------------------------------------------------------ head: navigation and period (-59, -60)
  function periodButtons() {
    var setNo = +C.data.match.currentSet || 1;
    return (
      '<div class="coach-period sheet-period" role="group" aria-label="' +
      esc(t('player.period.label')) +
      '">' +
      [
        ['set', t('player.period.set', { set: setNo })],
        ['match', t('player.period.match')],
        ['last10', t('player.period.last10')],
      ]
        .map(function (x) {
          var on = C.sheetScope === x[0];
          return (
            '<button type="button" data-sheet-scope="' +
            x[0] +
            '" aria-pressed="' +
            (on ? 'true' : 'false') +
            '"' +
            (on ? ' class="active"' : '') +
            '>' +
            esc(x[1]) +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  // The head of the sheet is the one of the other pages (« Analyse », « Équipe »): a title and, on the right, buttons of
  // the same kind; the return button is the one of « Analyse » (UI-PLAYER-CARD-61). The player's name is not repeated
  // here: it is on the card under it.
  function navigation(p, empty) {
    var tools =
      '<div class="duel-tools sheet-tools"><button type="button" class="rs-back" data-focus-court>' +
      esc(C.focusOrigin === 'live-court' || empty ? t('coach.live.backToCourt') : t('player.back')) +
      '</button><button type="button" class="rs-back sheet-step" data-focus-prev aria-label="' +
      esc(t('coach.live.prevPlayer')) +
      '"' +
      (empty ? ' disabled' : '') +
      '>‹</button><button type="button" class="rs-back sheet-step" data-focus-next aria-label="' +
      esc(t('coach.live.nextPlayer')) +
      '"' +
      (empty ? ' disabled' : '') +
      '>›</button>' +
      (empty
        ? ''
        : '<div class="sheet-actions">' +
          periodButtons() +
          '<button type="button" class="rs-back sheet-compare" data-sheet-compare title="' +
          esc(t('player.compare')) +
          '">⇄ ' +
          esc(t('player.compareShort')) +
          '</button><button type="button" class="rs-back sheet-export" data-sheet-export>⇩ ' +
          esc(t('player.export')) +
          '</button></div>') +
      '</div>';
    return P.sharedHeading(t('player.title'), '', tools, 'rotations-head sheet-navigation');
  }

  // ------------------------------------------------------------------ header card (-35, -60, -102)
  // The shared card, variant « header » (UI-PLAYER-CARD-33, -35).
  function headerCard(p, s, zone, empty) {
    return U.card(p, s, { variant: 'header', zone: zone, alert: empty ? '' : P.alertText(s.alert), empty: empty });
  }

  // ------------------------------------------------------------------ the indicators of the position, in one list
  // The indicators of the position, the main one first, then those the player has actions of without the position
  // being measured on them (shown under « N/A »). Every indicator of the position carries its curve (the involvement is the
  // share of the team attacks), the ones not offered are compact. The indicator an alert is about is highlighted.
  function sections(s, ids, focus) {
    var metrics = s.metrics,
      extra = SKILL_METRICS.filter(function (id) {
        return !metrics[id].offered && ids.indexOf(id) < 0 && ((metrics[id].counts || {}).n || metrics[id].blocks);
      }),
      all = ids.concat(extra);
    // A tap on a tile opens the large card of its evolution since the start of the match (UI-PLAYER-CARD-165).
    if (C.sheetMetric && EVOLUTION.indexOf(C.sheetMetric) >= 0 && ids.indexOf(C.sheetMetric) >= 0)
      return evolutionCard(C.sheetMetric, metrics[C.sheetMetric]);
    return (
      '<section class="pc-tier pc-indicators" aria-label="' +
      esc(t('player.indicators')) +
      '"><div class="pc-tier-grid pc-ind-grid">' +
      all
        .map(function (id) {
          var tile = U.indicatorTile(metrics[id], {
            tier: extra.indexOf(id) >= 0 ? 'K2' : 'K1',
            role: s.roleKey,
            highlight: id === focus,
          });
          return EVOLUTION.indexOf(id) >= 0 && extra.indexOf(id) < 0
            ? tile.replace(
                '<article ',
                '<article role="button" tabindex="0" data-evo="' +
                  id +
                  '" aria-label="' +
                  esc(t('player.evo.open', { name: t('player.metric.' + id) })) +
                  '" '
              )
            : tile;
        })
        .join('') +
      '</div></section>'
    );
  }

  // The indicators that open their evolution: attack, reception, defence, serve, block and involvement.
  var EVOLUTION = [
    'attackEfficiency',
    'receptionQuality',
    'defenceQuality',
    'serveEffectiveness',
    'blockImpact',
    'attackInvolvement',
  ];
  function pathOf(points, total) {
    return points
      .map(function (p, i) {
        return (
          (i ? 'L' : 'M') +
          (((p.i - 0.5) / total) * 1000).toFixed(1) +
          ',' +
          (300 - (Math.max(0, Math.min(100, p.v)) * 300) / 100).toFixed(1)
        );
      })
      .join(' ');
  }
  // The large card: the whole evolution of one indicator since the first rally of the match, one vertical bar at the
  // start of each set with « Set n » above it.
  function evolutionCard(id, m) {
    var ev = V.evolution(C.data, C.player, id),
      body;
    if (!ev || !ev.series.length) {
      var why = ev && ev.reason === 'NO_INTERMEDIATE_CONTACTS' ? 'coach.live.noIntermediate' : 'coach.live.noContact';
      body = '<p class="pc-evo-empty">' + esc(t(why)) + '</p>';
    } else {
      var total = ev.total,
        starts = [],
        seenSet = {};
      ev.marks.forEach(function (x) {
        if (!seenSet[x.set]) {
          seenSet[x.set] = true;
          starts.push({ set: x.set, at: ((x.i - 1) / total) * 100 });
        }
      });
      body =
        '<div class="pc-evo-plot"><svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label="' +
        esc(t('player.evo.chart', { name: t('player.metric.' + id) })) +
        '"><line x1="0" x2="1000" y1="0" y2="0"/><line class="mid" x1="0" x2="1000" y1="150" y2="150"/><line x1="0" x2="1000" y1="300" y2="300"/>' +
        (ev.second ? '<path class="line second" d="' + pathOf(ev.second, total) + '"/>' : '') +
        '<path class="line" d="' +
        pathOf(ev.series, total) +
        '"/></svg><span class="pc-evo-y" style="top:0">100 %</span><span class="pc-evo-y" style="top:50%">50 %</span><span class="pc-evo-y" style="top:100%">0 %</span>' +
        starts
          .map(function (x) {
            return (
              '<i class="pc-evo-set" data-evo-set="' +
              x.set +
              '" style="left:' +
              x.at.toFixed(2) +
              '%"><b>' +
              esc(t('player.evo.set', { set: x.set })) +
              '</b></i>'
            );
          })
          .join('') +
        '</div>' +
        (ev.second
          ? '<p class="focus-curve-legend"><span class="first">' +
            esc(t('player.involvement.first')) +
            '</span><span class="all">' +
            esc(t('player.involvement.all')) +
            '</span></p>'
          : '');
    }
    return (
      '<section class="pc-tier pc-indicators pc-evo-open" aria-label="' +
      esc(t('player.metric.' + id)) +
      '"><article class="pc-evo" data-metric="' +
      id +
      '"><header class="pc-evo-head"><h3>' +
      esc(t('player.metric.' + id)) +
      '</h3><span class="pc-evo-sub">' +
      esc(t('player.evo.title')) +
      '</span><button type="button" class="rs-back" data-evo-close>✕ ' +
      esc(t('player.evo.close')) +
      '</button></header>' +
      body +
      '</article></section>'
    );
  }

  function legend() {
    return (
      '<div class="focus-legend"><span class="good">' +
      esc(t('coach.live.legendGood')) +
      '</span><span class="neutral">' +
      esc(t('coach.live.legendNeutral')) +
      '</span><span class="error">' +
      esc(t('coach.live.legendError')) +
      '</span></div>'
    );
  }
  // Momentum band under the header card (variant C, same look as the band of the cards of « Équipe »): the state and
  // « ⇅ » when the signals are contrasted. Not shown for an unavailable player or without a match.
  var MOMENTUM_BAND = {
    RISING: ['↗', 'coach.roster.momentRising', 'rising'],
    STABLE: ['→', 'coach.roster.momentStable', 'stable'],
    FALLING: ['↘', 'coach.roster.momentFalling', 'falling'],
    INSUFFICIENT: ['–', 'coach.roster.momentNone', 'none'],
  };
  // Same momentum as the card: the match played so far, with the indicators chosen on « Équipe ».
  function momentumBand(s, id) {
    if (!id || id.presence === 'out' || !window.VolleyRoster) return '';
    var whole = window.VolleyPlayer.stats(C.data, id.number, { kind: 'match' }),
      m = window.VolleyRoster.momentum(whole, id.role, C.rosterIndicators),
      b = MOMENTUM_BAND[m.state];
    if (!b) return '';
    return (
      '<p class="sheet-momentum rs-m-' +
      b[2] +
      '"><span>' +
      b[0] +
      ' ' +
      esc(t('coach.roster.momentumLabel', { word: t(b[1]) })) +
      '</span>' +
      (m.mixedSignals
        ? '<b title="' + esc(t('coach.roster.mixed')) + '">⇅ ' + esc(t('coach.roster.mixed')) + '</b>'
        : '') +
      '</p>'
    );
  }
  function page(p, s, zone, ids, empty, id) {
    return (
      '<div class="player-focus-view sheet-view">' +
      navigation(p, empty) +
      '<div class="focus-body"><aside>' +
      headerCard(p, s, zone, empty) +
      (empty ? '' : momentumBand(s, id)) +
      P.miniCourt(zone || 0, empty ? 'neutral' : s.status) +
      '</aside><div class="sheet-sections">' +
      sections(s, ids, empty ? null : alertMetric(s)) +
      (!empty && P.sheetTabs ? P.sheetTabs(p, s) : '') +
      '</div></div>' +
      legend() +
      '</div>'
    );
  }

  // Without a match: the same sheet with « NA » and zero counts (-67), on the tiers of an outside hitter.
  function renderEmptyPlayerFocus() {
    if (P.needsLandscape()) {
      P.renderLiveCourt();
      return;
    }
    var fake = { number: 'NA', name: 'NA', position: 'oh' },
      source = { match: { currentSet: 1, team: { roster: [fake] } }, events: [], rallies: [] },
      s = V.stats(source, 'NA', { kind: 'match' });
    content.innerHTML = page(fake, s, 0, V.indicators('OH'), true);
  }
  // ------------------------------------------------------------------ opening, list of origin and back (-57 to -59, -68)
  // The players ‹ › move through: the list given by the screen the sheet was opened from (the six on court from
  // LIVE COURT, the filtered rows of « Joueurs », the rows of the Rallye Matrix…), else the roster by jersey number.
  function sheetList() {
    var roster = P.teamPlayers(C.data.match);
    if (C.sheetList && C.sheetList.length)
      return C.sheetList
        .map(function (n) {
          return P.playerInfo(C.data.match, n);
        })
        .filter(function (p) {
          return p && p.number != null;
        });
    return roster.slice().sort(function (a, b) {
      return (+a.number || 0) - (+b.number || 0);
    });
  }
  function focusNavigate(step) {
    var list = sheetList(),
      idx = list.findIndex(function (p) {
        return String(p.number) === String(C.player);
      });
    if (!list.length) return;
    idx = idx < 0 ? (step > 0 ? 0 : list.length - 1) : (idx + step + list.length) % list.length;
    C.player = list[idx].number;
    render();
  }
  // Opens the sheet of one player (-57): origin = the screen « ← Retour » goes back to, list = the order of ‹ ›,
  // scope = the period. The sheet opens on that player and never on another one, a substitute included (-58).
  function openPlayer(number, options) {
    options = options || {};
    if (number == null || number === '') return;
    C.originScroll = P.screen ? P.screen.scrollTop : 0;
    C.focusOrigin = options.origin || (C.view !== 'player-focus' ? C.view : C.focusOrigin) || 'roster';
    C.sheetList = options.list || null;
    if (options.scope) C.sheetScope = options.scope;
    C.sheetMetric = null;
    C.sheetTab = options.tab || null; // the tab asked by the entry point (-72, -73, -75), else the first one
    C.sheetCursor = null;
    C.sheetRotation = null;
    C.player = String(number);
    C.view = 'player-focus';
    history.pushState({ volleyCoachFocus: true }, '', location.href.split('#')[0] + '#player-focus');
    C.detailHistory = true;
    render();
    if (P.screen) P.screen.scrollTop = 0;
    var heading = content.querySelector('.focus-navigation strong');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }
  }
  // Back to the screen of origin, its scroll restored (-68, D7).
  function back() {
    var scroll = C.originScroll || 0;
    if (C.detailHistory) {
      history.back();
      C.restoreScroll = scroll;
      return;
    }
    C.view = C.focusOrigin || 'live-court';
    render();
    if (P.screen) P.screen.scrollTop = scroll;
  }
  window.addEventListener('popstate', function () {
    if (C.restoreScroll == null) return;
    var scroll = C.restoreScroll;
    C.restoreScroll = null;
    setTimeout(function () {
      if (P.screen) P.screen.scrollTop = scroll;
    }, 0);
  });

  function renderPlayerFocus() {
    if (C.data.empty) {
      renderEmptyPlayerFocus();
      return;
    }
    if (P.needsLandscape()) {
      P.renderLiveCourt();
      return;
    }
    if (!C.player) C.player = (sheetList()[0] || {}).number;
    if (String(C.sheetPlayer) !== String(C.player)) {
      C.sheetCursor = null;
      C.sheetRotation = null;
      C.sheetPlayer = C.player;
    }
    var p = P.playerInfo(C.data.match, C.player),
      s = V.stats(C.data, p.number, scope()),
      id = V.identity(C.data, p.number),
      // Unknown position: the sheet keeps its layout with the outside hitter indicators, every one « N/A ».
      ids = V.indicators(p.position);
    if (!ids.length) ids = V.indicators('OH');
    content.innerHTML = page(p, s, id.zone, ids, false, id);
    if (P.sheetTabsAfter) P.sheetTabsAfter();
  }

  // Every entry point (-70 to -75) is an element with data-open-player="<number>", optional data-open-origin,
  // data-open-tab, and a list of origin in the closest data-open-list="n,n,n". Registered before coach.js, so the
  // event stops here.
  function openFrom(el) {
    var holder = el.closest('[data-open-list]'),
      list = holder && holder.dataset.openList ? holder.dataset.openList.split(',') : null;
    openPlayer(el.dataset.openPlayer, { origin: el.dataset.openOrigin || C.view, tab: el.dataset.openTab, list: list });
  }
  // « Exporter la fiche » (-66, -80, -81, -117): the player page of the match report (UI-REPORTS-GENERATION-21), built
  // from the same match, with this player's data only.
  function exportSheet(button) {
    var B = window.VolleyReportBuild,
      raw = (!C.forceLive && P.replayRaw()) || P.liveRaw(),
      label = document.getElementById('appVersion'),
      result =
        B && raw ? B.build(raw, { appVersion: (label && label.textContent.trim()) || '' }) : { error: 'unavailable' },
      model = result.model,
      p = P.playerInfo(C.data.match, C.player),
      entry =
        model &&
        model.players.filter(function (x) {
          return String(x.number) === String(p.number);
        })[0];
    if (!entry) {
      button.textContent = '⚠ ' + t('player.exportFailed');
      return false;
    }
    var html = B.html(model, entry.id),
      url = URL.createObjectURL(new Blob([html], { type: 'text/html' })),
      a = document.createElement('a');
    a.href = url;
    a.download = window.VolleyReportHtml.fileName(model, entry, 'html');
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
    P.lastSheetExport = { name: a.download, html: html };
    return true;
  }

  // Enter or Space on a tile opens its evolution like a tap.
  content.addEventListener('keydown', function (event) {
    var tile = event.target.closest && event.target.closest('[data-evo]');
    if (C.view !== 'player-focus' || !tile || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    tile.click();
  });
  content.addEventListener('click', function (event) {
    var exportButton = event.target.closest('[data-sheet-export]');
    if (exportButton && C.view === 'player-focus') {
      exportSheet(exportButton);
      return;
    }
    var opener = event.target.closest('[data-open-player]');
    if (opener) {
      event.stopImmediatePropagation();
      if (P.closeMatrixPopup) P.closeMatrixPopup();
      openFrom(opener);
      return;
    }
    if (C.view !== 'player-focus') return;
    if (event.target.closest('[data-focus-court]')) {
      event.stopImmediatePropagation();
      back();
      return;
    }
    var evo = event.target.closest('[data-evo]'),
      evoClose = event.target.closest('[data-evo-close]');
    if (evo || evoClose) {
      C.sheetMetric = evo ? evo.dataset.evo : null;
      render();
      var focusAt = content.querySelector(evo ? '[data-evo-close]' : '[data-evo="' + (evoClose && C.lastEvo) + '"]');
      C.lastEvo = evo ? C.sheetMetric : C.lastEvo;
      if (focusAt) focusAt.focus();
      return;
    }
    // « Comparer avec un autre joueur » (UI-COACH-ROSTER-19): back to « Équipe » with this player selected and
    // the tab of his position; the coach then taps the second player.
    if (event.target.closest('[data-sheet-compare]')) {
      event.stopImmediatePropagation();
      var who = V.identity(C.data, C.player);
      C.rosterSelected = [String(C.player)];
      C.rosterTab = who.role || 'all';
      C.rosterMomentum = [];
      C.rosterNotice = null;
      C.focusOrigin = 'roster';
      back();
      return;
    }
    var periodButton = event.target.closest('[data-sheet-scope]');
    if (periodButton) {
      C.sheetScope = periodButton.dataset.sheetScope;
      render();
      var again = content.querySelector('[data-sheet-scope="' + C.sheetScope + '"]');
      if (again) again.focus();
      return;
    }
  });
  // A row that opens the sheet (a table row, not a button) opens with Enter and Space too (-39).
  content.addEventListener('keydown', function (event) {
    var row = event.target.closest && event.target.closest('tr[data-open-player]');
    if (row && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      openFrom(row);
    }
  });

  P.renderPlayerFocus = renderPlayerFocus;
  P.renderEmptyPlayerFocus = renderEmptyPlayerFocus;
  P.focusPlayers = sheetList;
  P.focusNavigate = focusNavigate;
  P.openPlayer = openPlayer;
})();
