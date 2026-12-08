/* Volley Live Coach UI — the player sheet (PLAYER FOCUS): header card, zone, period, and the indicator sections
   K1 · Indicateurs clés, K2 · Indicateurs complémentaires and K3 · Détail (folded).
   Spec: docs/specs/UI-PLAYER-CARD.md, UI-COACH-LIVE.
   Every figure comes from VolleyPlayer.stats (js/shared-player-model.js); the tiers from VolleyPlayer.tiers (-120);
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
  // Period of the sheet (-60): « SET n » (default, the set in progress), « MATCH », « 10 DERNIERS ». The fold of K3 is
  // not stored (-100): it closes when another player is shown.
  C.sheetScope = 'set';
  C.sheetK3 = null; // null: folded unless an alert concerns a K3 indicator; true / false: the coach's choice
  C.sheetK3Player = null;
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
  // The indicator an alert is about, so that an alert on a K3 indicator unfolds K3 (-104).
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
      '<div class="sheet-period" role="group" aria-label="' +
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
  function navigation(p, empty) {
    return (
      '<div class="focus-navigation sheet-navigation"><button type="button" data-focus-court>' +
      esc(C.focusOrigin === 'live-court' || empty ? t('coach.live.backToCourt') : t('player.back')) +
      '</button><div><button type="button" data-focus-prev aria-label="' +
      esc(t('coach.live.prevPlayer')) +
      '"' +
      (empty ? ' disabled' : '') +
      '>‹</button><strong' +
      (empty ? ' class="metric-na"' : '') +
      '>' +
      (empty
        ? 'NA'
        : '#' + esc(String(p.number).padStart(2, '0')) + ' ' + esc(String(p.name || t('coach.player')).toUpperCase())) +
      '</strong><button type="button" data-focus-next aria-label="' +
      esc(t('coach.live.nextPlayer')) +
      '"' +
      (empty ? ' disabled' : '') +
      '>›</button></div>' +
      (empty
        ? ''
        : '<div class="sheet-actions">' +
          periodButtons() +
          '<button type="button" class="sheet-compare" data-sheet-compare title="' +
          esc(t('player.compare')) +
          '">⇄ ' +
          esc(t('player.compareShort')) +
          '</button><button type="button" class="sheet-export" data-sheet-export>⇩ ' +
          esc(t('player.export')) +
          '</button></div>') +
      '</div>'
    );
  }

  // ------------------------------------------------------------------ header card (-35, -60, -102)
  // The shared card, variant « header » (UI-PLAYER-CARD-33, -35).
  function headerCard(p, s, zone, empty) {
    return U.card(p, s, { variant: 'header', zone: zone, alert: empty ? '' : P.alertText(s.alert), empty: empty });
  }

  // ------------------------------------------------------------------ sections K1, K2, K3 (-97 to -105)
  function sectionHead(tier, count, extra) {
    return (
      '<header class="pc-tier-head"><span class="pc-tier-badge">' +
      tier +
      '</span><h2>' +
      esc(t('player.tier.' + tier.toLowerCase())) +
      '</h2>' +
      (extra ? '<span class="pc-tier-extra">' + esc(extra) + '</span>' : '') +
      '<span class="pc-tier-count">' +
      esc(count === 1 ? t('player.tier.countOne') : t('player.tier.count', { n: count })) +
      '</span></header>'
    );
  }
  function sections(s, tiers, focus) {
    var metrics = s.metrics,
      // An indicator not offered for the position shows its raw counts in K3 under « N/A » when the player has
      // actions of that skill (-103).
      extra = SKILL_METRICS.filter(function (id) {
        return (
          !metrics[id].offered &&
          tiers.K1.concat(tiers.K2, tiers.K3).indexOf(id) < 0 &&
          ((metrics[id].counts || {}).n || metrics[id].blocks)
        );
      }),
      k3 = tiers.K3.concat(extra),
      open = C.sheetK3 == null ? k3.indexOf(focus) >= 0 : C.sheetK3,
      role = s.role ? U.roleShort(s.roleKey) : '';
    function tiles(ids, tier) {
      return ids
        .map(function (id) {
          return U.indicatorTile(metrics[id], {
            tier: tier,
            role: s.roleKey,
            highlight: id === focus && tier === 'K3',
          });
        })
        .join('');
    }
    var h =
      '<section class="pc-tier pc-tier-k1" aria-label="K1 · ' +
      esc(t('player.tier.k1')) +
      '">' +
      sectionHead('K1', tiers.K1.length, role ? t('player.tier.position', { role: role }) : '') +
      '<div class="pc-tier-grid pc-k1-grid" style="--pc-k1-count:' +
      tiers.K1.length +
      '">' +
      tiles(tiers.K1, 'K1') +
      '</div></section>';
    if (tiers.K2.length)
      h +=
        '<section class="pc-tier pc-tier-k2" aria-label="K2 · ' +
        esc(t('player.tier.k2')) +
        '">' +
        sectionHead('K2', tiers.K2.length) +
        '<div class="pc-tier-grid pc-k2-grid">' +
        tiles(tiers.K2, 'K2') +
        '</div></section>';
    if (k3.length)
      h +=
        '<section class="pc-tier pc-tier-k3' +
        (open ? ' open' : '') +
        '" aria-label="K3 · ' +
        esc(t('player.tier.k3')) +
        '">' +
        sectionHead('K3', k3.length) +
        (open ? '<div class="pc-tier-grid pc-k3-grid" id="sheetK3">' + tiles(k3, 'K3') + '</div>' : '') +
        '<button type="button" class="pc-k3-toggle" data-sheet-k3 aria-expanded="' +
        (open ? 'true' : 'false') +
        '" aria-controls="sheetK3">' +
        (open ? '▲ ' + esc(t('player.tier.hide')) : '▼ ' + esc(t('player.tier.show', { n: k3.length }))) +
        '</button></section>';
    return h;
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
  function page(p, s, zone, tiers, empty, id) {
    return (
      '<div class="player-focus-view sheet-view">' +
      P.liveHeader(false) +
      navigation(p, empty) +
      '<div class="focus-body"><aside>' +
      headerCard(p, s, zone, empty) +
      (empty ? '' : momentumBand(s, id)) +
      P.miniCourt(zone || 0, empty ? 'neutral' : s.status) +
      '</aside><div class="sheet-sections">' +
      sections(s, tiers, empty ? null : alertMetric(s)) +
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
    content.innerHTML = page(fake, s, 0, V.tiers('OH'), true);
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
    if (String(C.sheetK3Player) !== String(C.player)) {
      C.sheetK3 = null;
      C.sheetCursor = null;
      C.sheetRotation = null;
      C.sheetK3Player = C.player;
    }
    var p = P.playerInfo(C.data.match, C.player),
      s = V.stats(C.data, p.number, scope()),
      id = V.identity(C.data, p.number),
      // Unknown position: the sheet keeps its layout with the outside hitter tiers, every indicator « N/A ».
      // The tiers of the position: the default table and the coach's setting of Réglages (-107, -114, -116).
      stored = window.VolleyDomain.readStored(window.VolleyDomain.STORAGE.playerTiers, null),
      tiers = V.tiers(p.position, stored) || V.tiers('OH', stored);
    content.innerHTML = page(p, s, id.zone, tiers, false, id);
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
  // from the same match, with this player's data only; a note when the tiers differ from the default table.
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
    var stored = window.VolleyDomain.readStored(window.VolleyDomain.STORAGE.playerTiers, null),
      custom = V.tiers(p.position, stored) && V.tiers(p.position, stored).custom,
      html = B.html(model, entry.id, { note: custom ? t('player.customTiers') : '' }),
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
    if (event.target.closest('[data-sheet-k3]')) {
      C.sheetK3 = !content.querySelector('.pc-tier-k3.open');
      render();
      var toggle = content.querySelector('[data-sheet-k3]');
      if (toggle) toggle.focus();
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
