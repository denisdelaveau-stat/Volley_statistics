/* VolleyLive Coach View — « Roster Ranking »: the ranking of the Spectator View for the bench, on one set or on the whole
   match (« ALL »). A row opens the player sheet; the attack card also gives the attempts and the efficiency, and can be
   ranked by efficiency. Spec: docs/specs/UI-COACH-RANKING.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content,
    R = window.VolleyRanking;
  var MODES = [
    ['highlight', 'Highlight'],
    ['lowlight', 'Lowlight'],
    ['delta', 'Delta'],
  ];
  // The Coach View names the categories in its language; the Spectator View keeps them in English (SYS-I18N-08).
  var NAMES = {
    attack: 'ranking.attack',
    block: 'ranking.block',
    defence: 'ranking.defence',
    reception: 'ranking.reception',
    service: 'ranking.service',
  };
  function named(category) {
    return { key: category.key, title: t(NAMES[category.key]) };
  }

  function select(id, label, value, options) {
    return (
      '<label>' +
      esc(label) +
      '<select data-ranking="' +
      id +
      '">' +
      options
        .map(function (o) {
          return '<option value="' + o[0] + '"' + (o[0] === value ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
        })
        .join('') +
      '</select></label>'
    );
  }
  // One button per set of the match, then « ALL » for everything since the first rally.
  function setButtons(sets, shown) {
    return (
      '<div class="coach-period ranking-sets" role="group" aria-label="' +
      esc(t('coach.period')) +
      '">' +
      sets
        .map(function (n) {
          return [n, t('common.setN', { set: n })];
        })
        .concat([['all', 'ALL']])
        .map(function (x) {
          var on = x[0] === shown;
          return (
            '<button type="button" data-ranking-set="' +
            x[0] +
            '" aria-pressed="' +
            on +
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
  function renderRanking() {
    var current = +C.data.match.currentSet || 1,
      sets = [current],
      shown = C.rankingSet || current;
    (C.data.rallies || []).forEach(function (r) {
      if (sets.indexOf(r.set) < 0) sets.push(r.set);
    });
    sets.sort(function (a, b) {
      return a - b;
    });
    if (shown !== 'all' && sets.indexOf(shown) < 0) shown = current;
    var mode = C.rankingMode || 'highlight',
      chosen = C.rankingCategory || 'all',
      byEfficiency = !!C.rankingByEfficiency,
      scope = shown === 'all' ? { kind: 'match' } : { kind: 'set', set: shown },
      source = R.source(C.data, scope),
      categories = R.CATEGORIES.map(named).filter(function (c) {
        return chosen === 'all' || c.key === chosen;
      }),
      summary = R.summary(source, categories),
      tools =
        setButtons(sets, shown) +
        '<div class="ranking-filters">' +
        select('mode', t('spectator.view'), mode, MODES) +
        select(
          'category',
          t('spectator.category'),
          chosen,
          [['all', t('ranking.all')]].concat(
            R.CATEGORIES.map(named).map(function (c) {
              return [c.key, c.title];
            })
          )
        ) +
        '</div>';
    content.innerHTML =
      '<div class="coach-ranking">' +
      P.sharedHeading(t('ranking.title'), '', tools, 'rotations-head ranking-head') +
      '<section class="ranking-section mode-' +
      mode +
      (summary.actions ? '' : ' is-empty') +
      '"><div class="ranking-section-title"><h2>' +
      MODES.filter(function (m) {
        return m[0] === mode;
      })[0][1] +
      '</h2><p>' +
      esc(summary.text) +
      '</p></div><div class="ranking-cards' +
      (chosen === 'all' ? '' : ' single-category') +
      '">' +
      categories
        .map(function (c) {
          var attack = c.key === 'attack';
          return R.card(c, source, attack && byEfficiency ? 'efficiency' : mode, {
            button: function (player) {
              return ' data-open-player="' + esc(player.number) + '"';
            },
            attempts: attack,
            tool: attack
              ? '<button type="button" class="ranking-by-eff" data-ranking-eff aria-pressed="' +
                byEfficiency +
                '">' +
                esc(t('ranking.byEfficiency')) +
                '</button>'
              : '',
          });
        })
        .join('') +
      '</div></section><p class="ranking-note">' +
      esc(t('ranking.note')) +
      '</p></div>';
  }

  content.addEventListener('click', function (event) {
    if (C.view !== 'ranking') return;
    var setButton = event.target.closest('[data-ranking-set]');
    if (setButton) {
      event.stopImmediatePropagation();
      var value = setButton.dataset.rankingSet;
      C.rankingSet = value === 'all' ? 'all' : +value;
      renderRanking();
      content.querySelector('[data-ranking-set="' + value + '"]').focus();
      return;
    }
    if (!event.target.closest('[data-ranking-eff]')) return;
    event.stopImmediatePropagation();
    C.rankingByEfficiency = !C.rankingByEfficiency;
    renderRanking();
    content.querySelector('[data-ranking-eff]').focus();
  });
  content.addEventListener('change', function (event) {
    var field = event.target.dataset && event.target.dataset.ranking;
    if (C.view !== 'ranking' || !field) return;
    C[field === 'mode' ? 'rankingMode' : 'rankingCategory'] = event.target.value;
    renderRanking();
    content.querySelector('[data-ranking="' + field + '"]').focus();
  });

  P.renderRanking = renderRanking;
})();
