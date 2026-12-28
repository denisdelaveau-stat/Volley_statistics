/* VolleyLive — roster ranking: per category, the players of our team ranked by Highlight, Lowlight or Delta, from the
   player model. Shared by the Spectator View (UI-SPECTATOR-RANKING) and the Coach View. Spec: docs/specs/UI-COACH-RANKING.md. */
(function () {
  'use strict';
  var t = window.VolleyI18n.t;

  var CATEGORIES = [
    { key: 'attack', title: 'Attack' },
    { key: 'block', title: 'Block' },
    { key: 'defence', title: 'Defence' },
    { key: 'reception', title: 'Reception' },
    { key: 'service', title: 'Service' },
  ];
  // Figures of the ranking: the player model (js/shared-player-model.js, UI-PLAYER-CARD-04, -54, -89), the counts of
  // each skill for the period: ✓ = points, ✕ = errors, n = actions. Only the players of our team are ranked.
  var METRIC = {
    attack: 'attackEfficiency',
    block: 'blockImpact',
    defence: 'defenceQuality',
    reception: 'receptionQuality',
    service: 'serveEffectiveness',
  };
  var ROLE = { SETTER: 'SET', SET: 'SET', OPPOSITE: 'OPP', OPP: 'OPP', OH: 'OH', MB: 'MB', LIBERO: 'LIB', LIB: 'LIB' };
  // A net efficiency resting on fewer attempts than this does not lead the ranking by efficiency.
  var MIN_ATTEMPTS = 3;
  function role(v) {
    var key = String(v || '').toUpperCase();
    return ROLE[key] || key || 'NA';
  }
  var esc = window.VolleyDom.esc;
  // `coach` is the data of the Coach View (or of the adapter); `scope` a period of the player model.
  function source(coach, scope) {
    var out = { rows: {}, actions: {} };
    CATEGORIES.forEach(function (c) {
      out.rows[c.key] = [];
      out.actions[c.key] = 0;
    });
    if (!coach) return out;
    var roster = ((coach.match && coach.match.team && coach.match.team.roster) || []).filter(function (p) {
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
      CATEGORIES.forEach(function (c) {
        var metric = s.metrics[METRIC[c.key]],
          n = metric.counts;
        if (!n.n) return;
        out.actions[c.key] += n.n;
        var row = { player: player, points: n.ok, errors: n.x, total: n.n, first: first };
        // Serve: the points are the aces, and the efficiency is (aces + good) / serves, as on the player sheet.
        if (c.key === 'service') {
          row.points = n.aces;
          row.rate = metric.value;
        }
        out.rows[c.key].push(row);
      });
    });
    return out;
  }
  // Null when a serve rate cannot be given (no quality recorded).
  function efficiency(row) {
    return row.rate !== undefined ? row.rate : ((row.points - row.errors) * 100) / row.total;
  }
  function efficiencyText(row) {
    var v = efficiency(row);
    if (v == null) return 'NA';
    return row.rate !== undefined ? Math.round(v) + ' %' : signedPercent(v);
  }
  // `publicOnly` (spectator): the order never depends on the errors.
  function rows(data, category, mode, publicOnly) {
    return (data.rows[category] || [])
      .map(function (row) {
        row.delta = row.points - row.errors;
        return row;
      })
      .sort(function (a, b) {
        if (mode === 'efficiency')
          return (
            (a.total < MIN_ATTEMPTS) - (b.total < MIN_ATTEMPTS) ||
            (efficiency(a) == null) - (efficiency(b) == null) ||
            efficiency(b) - efficiency(a) ||
            b.total - a.total ||
            a.first - b.first
          );
        if (mode === 'highlight')
          return (
            b.points - a.points || (publicOnly ? 0 : a.errors - b.errors) || b.total - a.total || a.first - b.first
          );
        if (mode === 'lowlight')
          return b.errors - a.errors || b.points - a.points || b.total - a.total || a.first - b.first;
        return (
          b.delta - a.delta || b.points - a.points || a.errors - b.errors || b.total - a.total || a.first - b.first
        );
      });
  }
  function signedPercent(v) {
    var n = Math.round(v);
    return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' %';
  }
  // What the figure counts, by category: points for the attack and the block, but aces, good receptions and defences
  // kept in play are not points.
  var UNIT = {
    service: ['ranking.aceOne', 'ranking.aceMany'],
    reception: ['ranking.goodOne', 'ranking.goodMany'],
    defence: ['ranking.inPlay', 'ranking.inPlay'],
  };
  function points(n, category) {
    var unit = UNIT[category];
    return unit ? t(unit[n === 1 ? 0 : 1], { n: n }) : n + (n === 1 ? ' pt' : ' pts');
  }
  function rowHTML(row, index, mode, options, category) {
    var main =
        mode === 'efficiency'
          ? efficiencyText(row)
          : mode === 'highlight'
            ? row.points
            : mode === 'lowlight'
              ? row.errors
              : row.delta,
      detail =
        mode === 'lowlight'
          ? t(row.errors === 1 ? 'spectator.errorPts' : 'spectator.errorsPts', {
              e: row.errors,
              p: points(row.points, category),
            })
          : mode === 'delta'
            ? points(row.points, category) + ' − ' + row.errors + ' err'
            : options.publicOnly
              ? points(row.points, category)
              : points(row.points, category) + ' · ' + row.errors + ' err',
      extra = options.attempts
        ? '<small class="ranking-extra">' +
          esc(t('ranking.attempts', { n: row.total })) +
          // The efficiency is already the large figure when the card is ranked by it.
          (mode === 'efficiency' ? '' : ' · ' + esc(t('ranking.efficiency', { v: efficiencyText(row) }))) +
          '</small>'
        : '',
      tag = options.button ? 'button' : 'div',
      // A medal rewards something: none for a first place at 0 or below.
      value = mode === 'efficiency' ? efficiency(row) : main;
    return (
      '<' +
      tag +
      (options.button ? ' type="button"' + options.button(row.player) : '') +
      ' class="ranking-row' +
      (mode === 'efficiency' && row.total < MIN_ATTEMPTS ? ' ranking-low' : '') +
      (value > 0 ? '' : ' ranking-nomedal') +
      '"><span class="ranking-rank">#' +
      (index + 1) +
      '</span><span class="ranking-player">' +
      window.VolleyPlayerUI.chip(row.player, { size: 'xs' }) +
      '<span class="ranking-player-text"><b>' +
      esc(row.player.name) +
      '</b><small>#' +
      esc(row.player.number) +
      ' · ' +
      esc(window.VolleyPlayerUI.roleShort(row.player.role)) +
      '</small></span></span><span class="ranking-value"><b>' +
      main +
      '</b><small>' +
      detail +
      '</small>' +
      extra +
      '</span></' +
      tag +
      '>'
    );
  }
  // options: button (a row is a button with the attributes it returns for its player), attempts (attempts and efficiency under the figures), tool (markup
  // at the right of the title), title (the category name shown, else category.title), empty (the word of an empty card,
  // else « NA »).
  function card(category, data, mode, options) {
    options = options || {};
    var list = rows(data, category.key, mode, options.publicOnly),
      title = '<h3>' + (options.title != null ? esc(options.title) : category.title) + (options.tool || '') + '</h3>';
    if (!list.length)
      return (
        '<article class="ranking-card empty-ranking" data-category="' +
        category.key +
        '">' +
        title +
        '<div class="ranking-empty"><span>0</span><strong>' +
        esc(options.empty || 'NA') +
        '</strong><small>' +
        esc(t('spectator.zeroAction')) +
        '</small></div></article>'
      );
    return (
      '<article class="ranking-card" data-category="' +
      category.key +
      '">' +
      title +
      '<div class="ranking-list">' +
      list
        .map(function (row, index) {
          return rowHTML(row, index, mode, options, category.key);
        })
        .join('') +
      '</div></article>'
    );
  }
  function summary(data, categories) {
    var players = {},
      actions = 0;
    categories.forEach(function (category) {
      actions += data.actions[category.key] || 0;
      (data.rows[category.key] || []).forEach(function (row) {
        players[row.player.id] = true;
      });
    });
    var n = Object.keys(players).length;
    return {
      actions: actions,
      text:
        t(n > 1 ? 'spectator.playersMany' : 'spectator.playersOne', { n: n }) +
        ' · ' +
        t(actions > 1 ? 'spectator.actionsMany' : 'spectator.actionsOne', { n: actions }),
    };
  }

  window.VolleyRanking = { CATEGORIES: CATEGORIES, source: source, rows: rows, card: card, summary: summary };
})();
