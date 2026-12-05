/* Volley Live Coach UI — « Joueurs »: the ranking; a row opens the player sheet (UI-PLAYER-CARD-71). */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    POS = P.POS,
    ROLE_SHORT = P.ROLE_SHORT,
    esc = P.esc,
    teamPlayers = P.teamPlayers,
    currentState = P.currentState,
    periodButtons = P.periodButtons,
    footer = P.footer,
    auditBadge = P.auditBadge,
    demoOnly = P.demoOnly,
    provenanceBanner = P.provenanceBanner,
    sharedHeading = P.sharedHeading,
    content = P.content;
  function currentCourtNumbers() {
    var m = C.data.match,
      st = currentState(m, C.data.rallies, +m.currentSet || 1);
    return POS.map(function (z) {
      return st.court[z];
    }).filter(function (x) {
      return x != null;
    });
  }
  // Figures of a player for the period of the page (set in progress, match, last 10 rallies): the player model, the
  // same as LIVE COURT and the player sheet (UI-PLAYER-CARD-04, -89). Delta = points − errors (DOM-STATS-11).
  function scope() {
    if (C.period === 'match') return { kind: 'match' };
    if (C.period === 'last10') return { kind: 'last10' };
    return { kind: 'set', set: +C.data.match.currentSet || 1 };
  }
  function playerStats(p) {
    var s = window.VolleyPlayer.stats(C.data, p.number, scope());
    return { player: p, stats: s, points: s.points, errors: s.errors, delta: s.delta, attempts: s.actions };
  }
  function filteredPlayers() {
    var m = C.data.match,
      on = currentCourtNumbers().map(String),
      r = teamPlayers(m);
    if (C.playerScope === 'court')
      r = r.filter(function (p) {
        return on.indexOf(String(p.number)) > -1;
      });
    if (C.role !== 'all')
      r = r.filter(function (p) {
        return p.position === C.role;
      });
    return r;
  }
  // Ranked by delta, then points, then jersey number (UI-PLAYER-CARD-52).
  function allPlayerStats() {
    return filteredPlayers()
      .map(playerStats)
      .sort(function (a, b) {
        return b.delta - a.delta || b.points - a.points || +a.player.number - +b.player.number;
      });
  }
  function renderPlayers() {
    var list = allPlayerStats();
    var h =
      sharedHeading(
        t('coach.playersTitle'),
        t('coach.playersSub'),
        '<select class="coach-select" aria-label="' +
          esc(t('coach.compareMode')) +
          '"><option>Contributions</option></select>'
      ) +
      provenanceBanner() +
      periodButtons();
    h +=
      '<div class="coach-filter-row" aria-label="' +
      esc(t('coach.presence')) +
      '"><button data-player-scope="court" class="' +
      (C.playerScope === 'court' ? 'active' : '') +
      '">' +
      esc(t('coach.onCourtUpper')) +
      '</button><button data-player-scope="all" class="' +
      (C.playerScope === 'all' ? 'active' : '') +
      '">' +
      esc(t('coach.allUpper')) +
      '</button></div><div class="coach-filter-row" aria-label="' +
      esc(t('coach.position')) +
      '">' +
      [
        ['all', t('coach.allUpper')],
        ['oh', ROLE_SHORT.oh],
        ['mb', ROLE_SHORT.mb],
        ['opp', ROLE_SHORT.opp],
        ['setter', ROLE_SHORT.setter],
        ['libero', ROLE_SHORT.libero],
      ]
        .map(function (x) {
          return (
            '<button data-role="' + x[0] + '" class="' + (C.role === x[0] ? 'active' : '') + '">' + x[1] + '</button>'
          );
        })
        .join('') +
      '</div>';
    if (!list.length) {
      content.innerHTML =
        h +
        '<div class="coach-empty">' +
        esc(t('coach.noPlayerMatch')) +
        '</div>' +
        footer(t('coach.reference', { n: '03' }));
      return;
    }
    h +=
      '<div class="players-layout"><section class="coach-card"><div class="coach-card-head"><h2>' +
      esc(t('coach.players')) +
      '</h2><span class="coach-chip">' +
      esc(t(list.length > 1 ? 'coach.shownMany' : 'coach.shownOne', { n: list.length })) +
      '</span></div>' +
      (demoOnly() && C.playerScope === 'court' ? auditBadge('FILTRE DE DÉMONSTRATION') : '') +
      window.VolleyPlayerUI.table({
        preset: 'ranking',
        className: 'players-table',
        label: t('coach.rankingCaption'),
        columns: [
          { label: '#', cls: 'rank' },
          { label: t('coach.player') },
          { label: t('coach.position') },
          { label: 'Delta', cls: 'metric' },
        ],
        rows: list.map(function (x, i) {
          return {
            player: x.player,
            open: { origin: 'players' },
            cells: [
              String(i + 1),
              window.VolleyPlayerUI.chip(x.player, { size: 'xs' }) +
                ' <span class="player-name">' +
                esc(x.player.name || t('coach.player')) +
                ' <span class="coach-muted">#' +
                esc(x.player.number) +
                '</span></span>',
              esc(ROLE_SHORT[x.player.position] || '—'),
              (x.delta > 0 ? '+' : '') + x.delta,
            ],
          };
        }),
      }) +
      '<p class="coach-note">' +
      esc(t('coach.rankingNote')) +
      '</p></section>';
    h += '</div>';
    content.innerHTML = h;
  }

  function actionLabel(e) {
    var A = {
      attack: t('coach.kpiAttack'),
      reception: t('coach.kpiReception'),
      service: t('coach.kpiServe'),
      block: t('coach.kpiBlock'),
      defense: t('coach.actDefense'),
      set: t('coach.actSet'),
      generic: t('coach.actGeneric'),
      team: t('coach.team'),
      adverse: t('coach.opponent'),
    };
    var R = { point: t('coach.resPoint'), error: t('coach.resError'), neutral: t('coach.resNeutral') };
    return (A[e.action] || e.action) + ' ' + (R[e.result] || e.result);
  }
  P.currentCourtNumbers = currentCourtNumbers;
  P.playerStats = playerStats;
  P.filteredPlayers = filteredPlayers;
  P.allPlayerStats = allPlayerStats;
  P.renderPlayers = renderPlayers;
  P.actionLabel = actionLabel;
})();
