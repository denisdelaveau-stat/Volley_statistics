/* Volley Live Coach UI — the player sheet (PLAYER FOCUS): header card, zone, period, and the indicator sections
   K1 · Indicateurs clés, K2 · Indicateurs complémentaires and K3 · Détail (folded).
   Spec: docs/specs/UI-PLAYER-CARD.md (draft in TO_DO/, step 3), UI-COACH-LIVE.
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
  function trendSymbol(trend) {
    return trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→';
  }
  function effText(s) {
    if (s.eff == null) return '<span class="metric-na">NA</span>';
    return (s.effDerived ? '≈' : '') + (s.eff > 0 ? '+' : '') + s.eff + '%';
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
      esc(t('coach.live.backToCourt')) +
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
      (empty ? '' : periodButtons()) +
      '</div>'
    );
  }

  // ------------------------------------------------------------------ header card (-35, -60, -102)
  function headerCard(p, s, zone, empty) {
    if (empty)
      return (
        '<article class="focus-player-card status-neutral"><strong class="metric-na">NA</strong><b class="metric-na">NA</b>' +
        '<span class="live-role empty-role">NA</span><div class="focus-status metric-na">NA</div>' +
        '<div class="focus-alert focus-alert-empty" aria-hidden="true"></div>' +
        '<div class="focus-player-mini"><span>PTS<b class="metric-na">0</b></span><span>ERR<b class="metric-na">0</b></span><span>EFF<b class="metric-na">NA</b></span></div></article>'
      );
    var alert = P.alertText(s.alert);
    return (
      '<article class="focus-player-card status-' +
      s.shownStatus +
      '"><span class="focus-trend">' +
      trendSymbol(s.trend) +
      '</span><strong>#' +
      esc(String(p.number).padStart(2, '0')) +
      '</strong><b>' +
      esc(String(p.name || t('coach.player')).toUpperCase()) +
      '</b><div>' +
      P.roleChip(p) +
      ' <span>' +
      esc(U.zone(zone || 'NA')) +
      '</span></div><div class="focus-status"' +
      (s.shownStatus !== s.status ? ' title="' + esc(t('coach.live.sampleInsufficient')) + '"' : '') +
      '>' +
      P.liveStatusLabel(s.status) +
      '</div>' +
      // The alert zone keeps its place even without an alert: every player card has the same size (REQ6).
      (alert
        ? '<div class="focus-alert">⚠ <span>' + esc(alert) + '</span></div>'
        : '<div class="focus-alert focus-alert-empty" aria-hidden="true"></div>') +
      '<div class="focus-player-mini"><span>PTS<b>' +
      s.points +
      '</b></span><span>ERR<b>' +
      s.errors +
      '</b></span><span>EFF<b title="' +
      (s.effDerived ? esc(t('coach.live.derived')) : '') +
      '">' +
      effText(s) +
      '</b></span></div></article>'
    );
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
  function page(p, s, zone, tiers, empty) {
    return (
      '<div class="player-focus-view sheet-view">' +
      P.liveHeader(false) +
      navigation(p, empty) +
      '<div class="focus-body"><aside>' +
      headerCard(p, s, zone, empty) +
      P.miniCourt(zone || 0, empty ? 'neutral' : s.status) +
      '</aside><div class="sheet-sections">' +
      sections(s, tiers, empty ? null : alertMetric(s)) +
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
  function renderPlayerFocus() {
    if (C.data.empty) {
      renderEmptyPlayerFocus();
      return;
    }
    if (P.needsLandscape()) {
      P.renderLiveCourt();
      return;
    }
    var list = P.focusPlayers();
    if (
      !C.player ||
      !list.some(function (p) {
        return String(p.number) === String(C.player);
      })
    )
      C.player = (list[0] || {}).number;
    if (String(C.sheetK3Player) !== String(C.player)) {
      C.sheetK3 = null;
      C.sheetK3Player = C.player;
    }
    var p = P.playerInfo(C.data.match, C.player),
      s = V.stats(C.data, p.number, scope()),
      id = V.identity(C.data, p.number),
      // Unknown position: the sheet keeps its layout with the outside hitter tiers, every indicator « N/A ».
      tiers = V.tiers(p.position) || V.tiers('OH');
    content.innerHTML = page(p, s, id.zone, tiers, false);
  }

  // Period and K3 fold: handled here, the rest of the sheet (‹ ›, « ← Terrain ») by coach.js.
  content.addEventListener('click', function (event) {
    if (C.view !== 'player-focus') return;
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

  P.renderPlayerFocus = renderPlayerFocus;
  P.renderEmptyPlayerFocus = renderEmptyPlayerFocus;
})();
