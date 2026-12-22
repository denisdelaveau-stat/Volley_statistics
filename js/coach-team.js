/* VolleyLive Coach View — « Fiche par poste »: the figures of the player sheet added up for the team or for one
   position, on one set or on the whole match; no figure of one player. Reached from « Équipe ».
   Spec: docs/specs/UI-COACH-TEAM-SHEET.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content,
    V = window.VolleyPlayer,
    UI = window.VolleyPlayerUI;
  // [state, label key]; « all » is the whole team.
  var POSITIONS = [
    ['all', 'teampage.all'],
    ['oh', 'coach.roster.tabOh'],
    ['opp', 'coach.roster.tabOpp'],
    ['mb', 'coach.roster.tabMb'],
    ['setter', 'coach.roster.tabS'],
    ['libero', 'coach.roster.tabL'],
  ];
  var DISTRIBUTED = ['oh', 'opp', 'mb', 'setter', 'libero'];

  function positionName(key) {
    var found = POSITIONS.filter(function (x) {
      return x[0] === key;
    })[0];
    return found ? t(found[1]) : t('player.distribution.others');
  }
  function net(x) {
    return x.attempts ? ((x.kills - x.errors - x.blocked) * 100) / x.attempts : null;
  }
  function ratio(a, b) {
    return b ? (a * 100) / b : null;
  }
  function percent(v) {
    return v == null ? 'NA' : Math.round(v) + ' %';
  }
  function signed(v) {
    if (v == null) return 'NA';
    var n = Math.round(v);
    return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' %';
  }
  // Colour of an efficiency on the attack limits of the position; the whole team has none, nor has a sample under 3.
  function band(value, position, n) {
    return n < 3 || position === 'all' ? 'none' : V.efficiencyBand(position, value) || 'none';
  }
  function kpi(label, value, note, cls) {
    return (
      '<div class="coach-card tm-kpi"><small>' +
      esc(label) +
      '</small><b' +
      (cls ? ' class="tm-value band-' + cls + '"' : '') +
      '>' +
      esc(value) +
      '</b><small>' +
      esc(note) +
      '</small></div>'
    );
  }
  function kpis(g, position) {
    var a = g.attack,
      efficiency = net(a);
    return (
      '<div class="tm-kpis">' +
      kpi(
        t('teampage.attacks'),
        String(a.attempts),
        position === 'all'
          ? t('teampage.period')
          : t('teampage.shareOfTeam', { share: percent(ratio(a.attempts, g.team.attempts)) })
      ) +
      kpi(
        t('player.attack.netEfficiency'),
        signed(efficiency),
        position === 'all' ? t('teampage.noTeamLimit') : t('teampage.positionLimits'),
        position === 'all' ? '' : band(efficiency, position, a.attempts)
      ) +
      kpi(
        t('teampage.killPct'),
        percent(ratio(a.kills, a.attempts)),
        t('teampage.pointsFaults', { points: a.kills, faults: a.errors + a.blocked })
      ) +
      kpi(t('teampage.blocks'), String(g.blocks), t('teampage.period')) +
      '</div>'
    );
  }
  function rotations(g, position) {
    var rows = g.rotations,
      max = Math.max.apply(
        null,
        [1].concat(
          rows.map(function (x) {
            return Math.abs(net(x.mine) || 0);
          })
        )
      ),
      negative = rows.some(function (x) {
        return (net(x.mine) || 0) < 0;
      });
    return (
      '<section class="coach-card tm-rotations"><h3>' +
      esc(t(position === 'all' ? 'teampage.rotationTeam' : 'teampage.rotationPosition')) +
      '</h3><div class="tm-cols">' +
      rows
        .map(function (x, i) {
          var value = net(x.mine),
            cls = band(value, position, x.mine.attempts),
            bar =
              '<i class="band-' + cls + '" style="height:' + Math.round((Math.abs(value || 0) * 70) / max) + '%"></i>';
          return (
            '<div class="tm-col" data-rotation="' +
            (i + 1) +
            '"><b>P' +
            (i + 1) +
            '</b><div class="tm-up"><b class="tm-value band-' +
            cls +
            '">' +
            signed(value) +
            '</b>' +
            (value > 0 ? bar : '') +
            '</div>' +
            (negative ? '<div class="tm-down">' + (value < 0 ? bar : '') + '</div>' : '') +
            (position === 'all'
              ? ''
              : '<small>' +
                esc(t('teampage.share', { share: percent(ratio(x.mine.attempts, x.team.attempts)) })) +
                '</small>') +
            '<small>' +
            esc(
              position === 'all'
                ? t('teampage.attempts', { n: x.mine.attempts })
                : t('teampage.attemptsOf', { n: x.mine.attempts, total: x.team.attempts })
            ) +
            '</small></div>'
          );
        })
        .join('') +
      '</div></section>'
    );
  }
  function phases(g, position) {
    return (
      '<section class="coach-card tm-phases"><h3>' +
      esc(t('teampage.phases')) +
      '</h3><div>' +
      [
        ['sideOut', 'teampage.sideOut'],
        ['transition', 'teampage.transition'],
      ]
        .map(function (x) {
          var phase = g.phases[x[0]],
            a = phase.mine,
            value = net(a);
          return (
            '<div class="tm-phase" data-phase="' +
            x[0] +
            '"><b>' +
            esc(t(x[1])) +
            '</b><strong class="tm-value band-' +
            band(value, position, a.attempts) +
            '">' +
            signed(value) +
            '</strong><small>' +
            esc(t('teampage.attempts', { n: a.attempts })) +
            (position === 'all'
              ? ''
              : ' · ' + esc(t('teampage.share', { share: percent(ratio(a.attempts, phase.team.attempts)) }))) +
            ' · ' +
            esc(t('teampage.kills', { share: percent(ratio(a.kills, a.attempts)) })) +
            '</small></div>'
          );
        })
        .join('') +
      '</div></section>'
    );
  }
  function zones(g, position) {
    var total = [1, 2, 3, 4, 5, 6].reduce(function (sum, z) {
      return sum + (g.zones ? g.zones['z' + z].attempts : 0);
    }, 0);
    return UI.attackZones([
      {
        zones: g.zones,
        footer: function (x) {
          var value = net(x);
          return (
            '<p class="tm-zone"><span>' +
            esc(t('teampage.zone', { n: x.attempts, share: percent(ratio(x.attempts, total)) })) +
            '</span><b class="tm-value band-' +
            band(value, position, x.attempts) +
            '">' +
            signed(value) +
            '</b></p>'
          );
        },
      },
    ]);
  }
  function byPosition(g) {
    return (
      '<section class="coach-card tm-positions"><h3>' +
      esc(t('teampage.byPosition')) +
      '</h3><table><thead><tr><th>' +
      esc(t('teampage.position')) +
      '</th><th>' +
      esc(t('teampage.attacks')) +
      '</th><th>' +
      esc(t('teampage.shareColumn')) +
      '</th><th>' +
      esc(t('player.attack.netEfficiency')) +
      '</th><th>' +
      esc(t('teampage.killPct')) +
      '</th></tr></thead><tbody>' +
      DISTRIBUTED.filter(function (k) {
        return g.byPosition[k] && g.byPosition[k].attempts;
      })
        .map(function (k) {
          var a = g.byPosition[k];
          return (
            '<tr data-position="' +
            k +
            '"><th scope="row">' +
            esc(positionName(k)) +
            '</th><td>' +
            a.attempts +
            '</td><td>' +
            percent(ratio(a.attempts, g.team.attempts)) +
            '</td><td class="tm-value band-' +
            band(net(a), k, a.attempts) +
            '">' +
            signed(net(a)) +
            '</td><td>' +
            percent(ratio(a.kills, a.attempts)) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></section>'
    );
  }
  // Setters: who gets the ball, by position, after each kind of first ball.
  function distribution(g) {
    var label = {
      good: t('player.distribution.good'),
      hard: t('player.distribution.hard'),
      transition: t('player.distribution.transition'),
    };
    return (
      '<section class="coach-card sx-distribution"><h3>' +
      esc(t('teampage.distribution')) +
      '</h3><p class="at-radar-legend">' +
      DISTRIBUTED.map(function (k, i) {
        return '<span><i class="sx-c' + i + '"></i>' + esc(positionName(k)) + '</span>';
      }).join('') +
      '</p>' +
      g.distribution
        .map(function (x) {
          var value = x.total ? ((x.kills - x.errors) * 100) / x.total : null;
          return (
            '<div class="sx-group" data-group="' +
            x.id +
            '"><p><b>' +
            esc(label[x.id]) +
            '</b><span>' +
            esc(t('player.distribution.balls', { n: x.total })) +
            ' <b class="sx-value band-none">' +
            signed(value) +
            '</b></span></p><div class="sx-stack">' +
            DISTRIBUTED.map(function (k, i) {
              var n = x.byPosition[k] || 0;
              if (!n) return '';
              return (
                '<span class="sx-c' +
                i +
                '" style="flex:' +
                n +
                '" title="' +
                esc(positionName(k) + ' · ' + n) +
                '">' +
                (n / x.total >= 0.08 ? percent((n * 100) / x.total) : '') +
                '</span>'
              );
            }).join('') +
            '</div></div>'
          );
        })
        .join('') +
      '</section>'
    );
  }
  // Liberos: reception and defence, reception by rotation on the limits of the libero.
  function libero(g) {
    var rules = ((window.VolleyCoachConfig || {}).performanceThresholds || {}).reception || {},
      limits = rules.libero || [100, 100],
      grade = function (value, n) {
        return value == null || n < 3 ? 'none' : value >= limits[0] ? 'good' : value >= limits[1] ? 'fair' : 'bad';
      },
      perfect = ratio(g.reception.ok, g.reception.n);
    return (
      '<div class="tm-kpis">' +
      kpi(
        t('teampage.perfectReception'),
        percent(perfect),
        g.reception.ok + ' / ' + g.reception.n,
        grade(perfect, g.reception.n)
      ) +
      kpi(
        t('teampage.controlledDefence'),
        percent(ratio(g.defence.ok, g.defence.n)),
        g.defence.ok + ' / ' + g.defence.n
      ) +
      '</div><section class="coach-card tm-rotations"><h3>' +
      esc(t('player.reception.title')) +
      '</h3><div class="tm-cols">' +
      g.receptionRotation
        .map(function (x) {
          var value = ratio(x.ok, x.n),
            cls = grade(value, x.n);
          return (
            '<div class="tm-col" data-rotation="' +
            x.key +
            '"><b>P' +
            x.key +
            '</b><div class="tm-up"><b class="tm-value band-' +
            cls +
            '">' +
            percent(value) +
            '</b><i class="band-' +
            cls +
            '" style="height:' +
            Math.round((value || 0) * 0.7) +
            '%"></i></div><small>' +
            esc(t('player.reception.counts', { ok: x.ok, n: x.n })) +
            '</small></div>'
          );
        })
        .join('') +
      '</div></section>'
    );
  }
  function toggle(attribute, value, text, on) {
    return (
      '<button type="button" ' +
      attribute +
      '="' +
      value +
      '" aria-pressed="' +
      on +
      '"' +
      (on ? ' class="active"' : '') +
      '>' +
      esc(text) +
      '</button>'
    );
  }
  function renderTeamSheet() {
    var position = C.teamPosition || 'all',
      current = +C.data.match.currentSet || 1,
      sets = [current],
      shown = C.teamSet || 'all';
    (C.data.rallies || []).forEach(function (r) {
      if (sets.indexOf(r.set) < 0) sets.push(r.set);
    });
    sets.sort(function (a, b) {
      return a - b;
    });
    if (shown !== 'all' && sets.indexOf(shown) < 0) shown = 'all';
    var g = V.group(
        C.data,
        position === 'all' ? null : position,
        shown === 'all' ? { kind: 'match' } : { kind: 'set', set: shown }
      ),
      tools =
        '<button type="button" class="rs-back" data-team-back>' +
        esc(t('teampage.back')) +
        '</button><div class="coach-period" role="group" aria-label="' +
        esc(t('coach.roster.tabsLabel')) +
        '">' +
        POSITIONS.map(function (x) {
          return toggle('data-team-position', x[0], t(x[1]), x[0] === position);
        }).join('') +
        '</div><div class="coach-period" role="group" aria-label="' +
        esc(t('coach.period')) +
        '">' +
        sets
          .map(function (n) {
            return toggle('data-team-set', n, t('common.setN', { set: n }), n === shown);
          })
          .join('') +
        toggle('data-team-set', 'all', 'ALL', shown === 'all') +
        '</div>',
      body;
    if (position === 'setter') body = distribution(g);
    else if (position === 'libero') body = libero(g);
    else
      body =
        kpis(g, position) +
        rotations(g, position) +
        phases(g, position) +
        zones(g, position) +
        (position === 'all' ? byPosition(g) : '') +
        // The MVP palmarès of the team, on the whole-team page only (UI-COACH-MVP-41).
        (position === 'all' && window.VolleyMvpHistory ? window.VolleyMvpHistory.palmares(C.data.match) : '');
    content.innerHTML =
      '<div class="coach-teampage">' +
      P.sharedHeading(t('teampage.title'), '', tools, 'rotations-head team-head') +
      body +
      '</div>';
  }
  // Shows another view of the Coach View (coach.js renders it).
  function go(view) {
    window.VolleyCoach.open(view);
  }

  content.addEventListener('click', function (event) {
    if (C.view === 'roster' && event.target.closest('[data-team-sheet]')) {
      event.stopImmediatePropagation();
      go('team-sheet');
      return;
    }
    if (C.view !== 'team-sheet') return;
    if (event.target.closest('[data-team-back]')) {
      event.stopImmediatePropagation();
      go('roster');
      return;
    }
    var position = event.target.closest('[data-team-position]'),
      set = event.target.closest('[data-team-set]');
    if (!position && !set) return;
    event.stopImmediatePropagation();
    if (position) C.teamPosition = position.dataset.teamPosition;
    else C.teamSet = set.dataset.teamSet === 'all' ? 'all' : +set.dataset.teamSet;
    renderTeamSheet();
    content
      .querySelector(
        position
          ? '[data-team-position="' + position.dataset.teamPosition + '"]'
          : '[data-team-set="' + set.dataset.teamSet + '"]'
      )
      .focus();
  });

  P.renderTeamSheet = renderTeamSheet;
})();
