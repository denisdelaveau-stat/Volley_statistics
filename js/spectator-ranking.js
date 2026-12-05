/* VolleyLive spectator view — RANKING: per category, the HOME players ranked by Delta, Highlight or Lowlight, from
   the player model (UI-SPECTATOR-RANKING, UI-PLAYER-CARD-54, -78). */
(function () {
  'use strict';
  var t = window.VolleyI18n.t;
  var P = window.VolleySpectatorParts,
    st = P.state;
  var $ = P.$,
    esc = P.esc,
    role = P.role;

  var RANKING_CATEGORIES = [
    { key: 'attack', title: 'Attack' },
    { key: 'block', title: 'Block' },
    { key: 'defence', title: 'Defence' },
    { key: 'reception', title: 'Reception' },
    { key: 'service', title: 'Service' },
  ];
  // Figures of the ranking: the player model (js/shared-player-model.js, UI-PLAYER-CARD-04, -54, -89), the counts of
  // each skill for the period (set shown or match): ✓ = points, ✕ = errors, n = actions. Only HOME players are ranked.
  var METRIC = {
    attack: 'attackEfficiency',
    block: 'blockImpact',
    defence: 'defenceQuality',
    reception: 'receptionQuality',
    service: 'serveEffectiveness',
  };
  function rankingSource(d, setNumber) {
    var out = { rows: {}, players: 0, actions: {} };
    RANKING_CATEGORIES.forEach(function (c) {
      out.rows[c.key] = [];
      out.actions[c.key] = 0;
    });
    var coach;
    try {
      coach = window.VolleyStatsAdapter.toCoachData(d);
    } catch (error) {
      return out;
    }
    coach.rallies = coach.rallies || [];
    var scope = setNumber != null ? { kind: 'set', set: setNumber } : { kind: 'match' },
      roster = ((coach.match && coach.match.team && coach.match.team.roster) || []).filter(function (p) {
        return p.number != null && p.number !== '';
      });
    roster.forEach(function (p, first) {
      var s = window.VolleyPlayer.stats(coach, p.number, scope),
        player = {
          id: String(p.number),
          number: p.number,
          name: p.name || t('spectator.playerN', { n: p.number }),
          role: role(p.position || p.role),
          position: p.position,
        };
      RANKING_CATEGORIES.forEach(function (c) {
        var n = s.metrics[METRIC[c.key]].counts;
        if (!n.n) return;
        out.actions[c.key] += n.n;
        out.rows[c.key].push({ player: player, points: n.ok, errors: n.x, total: n.n, first: first });
      });
    });
    return out;
  }
  function rankingRows(source, category, mode) {
    return (source.rows[category] || [])
      .map(function (row) {
        row.delta = row.points - row.errors;
        return row;
      })
      .sort(function (a, b) {
        if (mode === 'highlight')
          return b.points - a.points || a.errors - b.errors || b.total - a.total || a.first - b.first;
        if (mode === 'lowlight')
          return b.errors - a.errors || b.points - a.points || b.total - a.total || a.first - b.first;
        return (
          b.delta - a.delta || b.points - a.points || a.errors - b.errors || b.total - a.total || a.first - b.first
        );
      });
  }
  function rankingCard(category, source, mode) {
    var rows = rankingRows(source, category.key, mode);
    if (!rows.length)
      return (
        '<article class="ranking-card empty-ranking"><h3>' +
        category.title +
        '</h3><div class="ranking-empty"><span>0</span><strong>NA</strong><small>' +
        esc(t('spectator.zeroAction')) +
        '</small></div></article>'
      );
    var body = rows
      .map(function (row, index) {
        var main = mode === 'highlight' ? row.points : mode === 'lowlight' ? row.errors : row.delta;
        var detail =
          mode === 'highlight'
            ? row.points + ' pts · ' + row.errors + ' err'
            : mode === 'lowlight'
              ? t('spectator.errorsPts', { e: row.errors, p: row.points })
              : row.points + ' pts − ' + row.errors + ' err';
        return (
          '<div class="ranking-row"><span class="ranking-rank">#' +
          (index + 1) +
          '</span>' +
          '<span class="ranking-player">' +
          window.VolleyPlayerUI.chip(row.player, { size: 'xs' }) +
          '<span class="ranking-player-text"><b>' +
          esc(row.player.name) +
          '</b><small>#' +
          esc(row.player.number) +
          ' · ' +
          esc(window.VolleyPlayerUI.roleShort(row.player.role)) +
          '</small></span></span>' +
          '<span class="ranking-value"><b>' +
          main +
          '</b><small>' +
          detail +
          '</small></span></div>'
        );
      })
      .join('');
    return (
      '<article class="ranking-card"><h3>' +
      category.title +
      '</h3><div class="ranking-list">' +
      body +
      '</div></article>'
    );
  }
  function renderRanking() {
    var mode = $('rankingView').value,
      categoryValue = $('rankingCategory').value;
    var source = st.raw ? rankingSource(st.raw, st.model && st.model.currentSet) : rankingSource({}, null);
    var categories =
      categoryValue === 'all'
        ? RANKING_CATEGORIES
        : RANKING_CATEGORIES.filter(function (category) {
            return category.key === categoryValue;
          });
    var playerCount = {},
      relevantActions = 0;
    categories.forEach(function (category) {
      relevantActions += source.actions[category.key] || 0;
      (source.rows[category.key] || []).forEach(function (row) {
        playerCount[row.player.id] = true;
      });
    });
    $('rankingModeTitle').textContent = mode === 'highlight' ? 'Highlight' : mode === 'lowlight' ? 'Lowlight' : 'Delta';
    $('rankingSummary').textContent =
      t(Object.keys(playerCount).length > 1 ? 'spectator.playersMany' : 'spectator.playersOne', {
        n: Object.keys(playerCount).length,
      }) +
      ' · ' +
      t(relevantActions > 1 ? 'spectator.actionsMany' : 'spectator.actionsOne', { n: relevantActions });
    $('rankingSection').className = 'ranking-section mode-' + mode + (relevantActions ? '' : ' is-empty');
    $('rankingCards').classList.toggle('single-category', categoryValue !== 'all');
    $('rankingCards').innerHTML = categories
      .map(function (category) {
        return rankingCard(category, source, mode);
      })
      .join('');
  }

  P.RANKING_CATEGORIES = RANKING_CATEGORIES;
  P.rankingSource = rankingSource;
  P.rankingRows = rankingRows;
  P.rankingCard = rankingCard;
  P.renderRanking = renderRanking;
})();
