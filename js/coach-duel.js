/* VolleyLive Coach View — « Duel de poste »: two players of the same position on the same charts (UI-PLAYER-CARD 4.15;
   docs/specs/UI-COACH-DUEL.md; product owner, 2026-12-10). It follows the player sheet part by part: « Indicateurs »,
   « Attaque » and « Zones » (attackers), « Distribution » (setters), « Réception » (libero, outside hitter),
   « Service » (all but the libero), « Moments » and « Match ». A is on the left, B on the right; each has its letter and
   its colour, and the colour of a figure always tells its level. No verdict is given (-137). Entered from the roster
   (UI-COACH-ROSTER-57); the period is the one of the Coach View.
   Spec: docs/specs/UI-COACH-DUEL.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    U = window.VolleyPlayerUI,
    V = window.VolleyPlayer,
    D = window.VolleyDuel,
    esc = P.esc,
    footer = P.footer,
    sharedHeading = P.sharedHeading,
    content = P.content;

  function scope() {
    if (C.period === 'match') return { kind: 'match' };
    if (C.period === 'last10') return { kind: 'last10' };
    return { kind: 'set', set: +C.data.match.currentSet || 1 };
  }
  function toneOf(m) {
    return m && m.evaluated && m.value != null && m.status !== 'neutral'
      ? 'tone-' + m.status
      : m && m.value == null
        ? 'metric-na'
        : 'tone-neutral';
  }

  // ------------------------------------------------------------------ difference indicator (-129 to -133)
  function gapText(d) {
    return d.unit === '/set'
      ? '+' +
          d.gap.toLocaleString(document.documentElement.lang || undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })
      : '+' + Math.round(d.gap) + ' ' + t('coach.duel.pts');
  }
  function diffHTML(a, b) {
    var d = D.difference(a, b),
      cls = 'duel-diff diff-' + d.kind + ' diff-' + d.status;
    if (d.kind === 'none') return '<div class="' + cls + '"><span class="gap" aria-hidden="true">NA</span></div>';
    if (d.kind === 'workload') return '<div class="' + cls + '"><span class="gap">' + esc(gapText(d)) + '</span></div>';
    if (d.kind === 'equal')
      return (
        '<div class="' +
        cls +
        '"><span class="eq">=</span><small>&lt; ' +
        esc(d.unit === '/set' ? d.limit : d.limit + ' ' + t('coach.duel.pts')) +
        '</small></div>'
      );
    return (
      '<div class="' +
      cls +
      '" title="' +
      esc(t(d.higher === 'A' ? 'coach.duel.higherA' : 'coach.duel.higherB', { gap: gapText(d) })) +
      '"><b class="duel-letter-s duel-' +
      d.higher.toLowerCase() +
      '-key">' +
      d.higher +
      '</b><span class="gap">' +
      esc(gapText(d)) +
      '</span></div>'
    );
  }

  // ------------------------------------------------------------------ indicators: one card with the two halves and one chart
  function thresholds() {
    return (window.VolleyCoachConfig || {}).performanceThresholds || {};
  }
  function roleLimits(skill, p) {
    return (thresholds()[skill] || {})[P.normalizedRole(p.position)] || null;
  }
  function number(v) {
    return v.toLocaleString(document.documentElement.lang || undefined).replace('-', '−');
  }
  function curvePoints(m) {
    return ((m && m.curve && m.curve.points) || []).filter(function (p) {
      return p.v != null;
    });
  }
  // Both curves on the same axes over the red, orange and green zones: A solid, B dashed. The curve of the block is its
  // efficiency, with its own limits.
  function duelCurve(a, b) {
    var pa = curvePoints(a),
      pb = curvePoints(b);
    if (!pa.length && !pb.length)
      return '<div class="duel-curve duel-curve-na"><span class="metric-na">NA</span></div>';
    var block = a.metricId === 'blockImpact',
      rule = block ? thresholds().blockEfficiencyCurve || [20, 10] : a.rule || b.rule,
      values = pa
        .concat(pb)
        .map(function (p) {
          return p.v;
        })
        .concat(rule || [0, 100]),
      lo = Math.min.apply(null, values) - 5,
      hi = Math.max.apply(null, values) + 5,
      W = 520,
      H = 150,
      left = 36,
      y = function (v) {
        return 8 + ((hi - v) / (hi - lo)) * (H - 16);
      },
      line = function (m, points, cls) {
        if (!points.length) return '';
        var maxX = Math.max(1, ((m.curve && m.curve.points) || []).length - 1),
          at = points.map(function (p) {
            return { x: left + ((p.x - 1) / maxX) * (W - left - 8), y: y(p.v) };
          }),
          last = at[at.length - 1];
        return (
          '<path class="line line-' +
          cls +
          '" d="' +
          at
            .map(function (p, i) {
              return (i ? 'L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1);
            })
            .join(' ') +
          '"/><circle class="dot-' +
          cls +
          '" cx="' +
          last.x.toFixed(1) +
          '" cy="' +
          last.y.toFixed(1) +
          '" r="5"/>'
        );
      },
      zones = rule
        ? [
            ['bad', lo, rule[1]],
            ['fair', rule[1], rule[0]],
            ['good', rule[0], hi],
          ]
            .map(function (z) {
              return (
                '<rect class="zone band-' +
                z[0] +
                '" x="' +
                left +
                '" width="' +
                (W - left) +
                '" y="' +
                y(z[2]).toFixed(1) +
                '" height="' +
                (y(z[1]) - y(z[2])).toFixed(1) +
                '"/>'
              );
            })
            .join('') +
          rule
            .map(function (v) {
              return '<text x="' + (left - 4) + '" y="' + (y(v) + 4).toFixed(1) + '">' + number(v) + '</text>';
            })
            .join('')
        : '';
    return (
      '<svg class="duel-curve" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="' +
      esc(t('coach.duel.curveLabel', { skill: U.metricLabel(a.metricId) })) +
      '">' +
      zones +
      line(a, pa, 'a') +
      line(b, pb, 'b') +
      '</svg><p class="duel-legend"><span class="solid">' +
      esc(t('coach.duel.legendA')) +
      '</span><span class="dashed">' +
      esc(t('coach.duel.legendB')) +
      '</span>' +
      (block ? '<span>' + esc(t('coach.duel.blockCurve')) + '</span>' : '') +
      '</p>'
    );
  }
  function half(letter, p, m, side) {
    if (!m || m.value == null)
      return (
        '<div class="duel-half duel-' +
        side +
        '"><span class="duel-name"><b class="duel-letter-s duel-' +
        side +
        '-key">' +
        letter +
        '</b> ' +
        esc(p.name || '') +
        '</span><strong class="pc-value metric-na">NA</strong><b class="pc-status" aria-hidden="true"></b><p class="pc-counts"><span>' +
        esc(m ? U.countsText(m) : '') +
        '</span>' +
        (m ? U.sampleMark(m) : '') +
        '</p></div>'
      );
    return (
      '<div class="duel-half duel-' +
      side +
      '"><span class="duel-name"><b class="duel-letter-s duel-' +
      side +
      '-key">' +
      letter +
      '</b> ' +
      esc(p.name || '') +
      '</span><strong class="pc-value ' +
      toneOf(m) +
      '">' +
      esc(U.valueText(m)) +
      '</strong><b class="pc-status">' +
      esc(U.statusWord(m)) +
      '</b><p class="pc-counts" title="' +
      esc(U.countsText(m)) +
      '"><span>' +
      esc(U.countsText(m)) +
      '</span>' +
      U.sampleMark(m) +
      '</p>' +
      (m.kind !== 'WORKLOAD' ? U.lastFive(m.lastFive) : '') +
      '</div>'
    );
  }
  // ------------------------------------------------------------------ detail panel (UI-COACH-DUEL-87 to -92)
  // A tap on a tile or a row opens the raw figures of that indicator for both players, in a sheet from the bottom
  // (variant A, 2026-12-08). The state is C.duelDetail (a metric id), in memory only; it survives a live re-render.
  function detailAttrs(id) {
    return (
      ' data-duel-detail="' +
      id +
      '" role="button" tabindex="0" aria-haspopup="dialog" aria-label="' +
      esc(t('coach.duel.detail.open', { metric: U.metricLabel(id) })) +
      '"'
    );
  }
  function periodWord() {
    if (C.period === 'match') return t('player.period.match');
    if (C.period === 'last10') return t('player.period.last10');
    return t('player.period.set', { set: +C.data.match.currentSet || 1 });
  }
  function sampleSize(m) {
    return m.metricId === 'blockImpact' ? m.sets || 0 : (m.counts && m.counts.n) || 0;
  }
  // Share of a count, « NA » without any.
  function rate(a, n) {
    return n ? Math.round((100 * a) / n) + ' %' : 'NA';
  }
  // The reference gap in the unit of the indicator: points of percentage, or blocks per set.
  function gapToRule(m) {
    if (m.value == null || !m.rule) return 'NA';
    var g = m.value - m.rule[0];
    return m.metricId === 'blockImpact'
      ? (g > 0 ? '+' : '') +
          g.toLocaleString(document.documentElement.lang || undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }) +
          t('player.unit.perSet')
      : (g > 0 ? '+' : '') + Math.round(g) + ' ' + t('coach.duel.detail.pts');
  }
  function trendWord(m) {
    if (!m.trendKnown || !m.trend) return 'NA';
    return m.trend === 'up'
      ? '↗ ' + t('coach.roster.momentRising')
      : m.trend === 'down'
        ? '↘ ' + t('coach.roster.momentFalling')
        : '→ ' + t('coach.roster.momentStable');
  }
  function sampleWord(m) {
    return t('coach.duel.detail.sample.' + (m.sample === 'low' || m.sample === 'insufficient' ? m.sample : 'standard'));
  }
  function phaseText(x) {
    var AS = window.VolleyAttackShare;
    return x.attempts + ' · ' + (x.attempts ? AS.pctText(x.efficiency, true) : 'NA');
  }
  // Rows of the panel: [label, A, B] or [label, both] when the reference is the same for the two players.
  function detailRows(id, a, b, sa, sb) {
    var rows = [[t('coach.duel.detail.value'), U.valueText(a), U.valueText(b)]];
    if (a.kind !== 'WORKLOAD' || a.counts)
      rows.push([t('coach.duel.detail.figures'), U.countsText(a), U.countsText(b)]);
    if (id === 'attackEfficiency' || id === 'attackOnSets') {
      var ca = a.counts || {},
        cb = b.counts || {};
      rows.push([
        t('coach.duel.detail.rates'),
        rate(ca.ok, ca.n) + ' / ' + rate(ca.x, ca.n),
        rate(cb.ok, cb.n) + ' / ' + rate(cb.x, cb.n),
      ]);
    }
    if (id === 'attackEfficiency') {
      // Position fields (-90): after reception / transition, from the attack model of the player.
      var phases = [
        ['sideOut', 'attackShare.phaseSideOut'],
        ['transition', 'attackShare.phaseTransition'],
      ];
      phases.forEach(function (ph) {
        var xa = sa.attackShare && sa.attackShare.byPhase[ph[0]],
          xb = sb.attackShare && sb.attackShare.byPhase[ph[0]];
        if (xa && xb) rows.push([t(ph[1]), phaseText(xa), phaseText(xb)]);
      });
    }
    if (a.kind === 'WORKLOAD' || b.kind === 'WORKLOAD') {
      rows.push([
        t('coach.duel.detail.sample'),
        sampleSize(a) + ' · ' + sampleWord(a),
        sampleSize(b) + ' · ' + sampleWord(b),
      ]);
      return rows;
    }
    var rule = a.rule || b.rule;
    rows.push([
      t('coach.duel.detail.reference'),
      rule
        ? t('coach.duel.detail.ruleText', { green: rule[0], red: rule[1] }) + ' · ' + t('coach.duel.detail.source')
        : 'NA',
    ]);
    rows.push([t('coach.duel.detail.gap'), gapToRule(a), gapToRule(b)]);
    rows.push([
      t('coach.duel.detail.sample'),
      sampleSize(a) + ' · ' + sampleWord(a),
      sampleSize(b) + ' · ' + sampleWord(b),
    ]);
    rows.push([t('coach.duel.detail.trend'), trendWord(a), trendWord(b)]);
    return rows;
  }
  function detailHTML(pa, pb, sa, sb) {
    var id = C.duelDetail,
      a = id && sa.metrics[id],
      b = id && sb.metrics[id];
    if (!a || !b) return '';
    return (
      '<div class="duel-scrim" data-duel-detail-close></div><section class="duel-detail" role="dialog" aria-modal="true" aria-labelledby="duelDetailTitle"><div class="duel-grab" aria-hidden="true"></div><header><h2 id="duelDetailTitle">' +
      esc(U.metricLabel(id).toUpperCase() + ' · ' + periodWord()) +
      '</h2><button type="button" class="duel-detail-x" data-duel-detail-close aria-label="' +
      esc(t('coach.duel.detail.close')) +
      '">✕</button></header><table><thead><tr><th></th><th class="duel-ha">A · ' +
      esc(String(pa.name || '').toUpperCase()) +
      '</th><th class="duel-hb">B · ' +
      esc(String(pb.name || '').toUpperCase()) +
      '</th></tr></thead><tbody>' +
      detailRows(id, a, b, sa, sb)
        .map(function (r) {
          return (
            '<tr><th scope="row">' +
            esc(r[0]) +
            '</th>' +
            (r.length === 2
              ? '<td colspan="2">' + esc(r[1]) + '</td>'
              : '<td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td>') +
            '</tr>'
          );
        })
        .join('') +
      '</tbody></table></section>'
    );
  }
  function tile(id, pa, pb, sa, sb) {
    var a = sa.metrics[id],
      b = sb.metrics[id];
    return (
      '<article class="duel-tile' +
      (C.duelDetail === id ? ' duel-open' : '') +
      '" data-metric="' +
      id +
      '"' +
      detailAttrs(id) +
      '><header><h3>' +
      esc(U.metricLabel(id)) +
      '</h3></header><div class="duel-halves">' +
      half('A', pa, a, 'a') +
      diffHTML(a, b) +
      half('B', pb, b, 'b') +
      '</div>' +
      (a.kind !== 'WORKLOAD' ? duelCurve(a, b) : '') +
      '</article>'
    );
  }

  // ------------------------------------------------------------------ header (variant A): two compact cards
  // Presence of the player: on court, on the bench, or unable to enter (UI-COACH-DUEL-13).
  function presence(p) {
    var id = V.identity(C.data, p.number),
      key = id.presence === 'court' ? 'court' : id.presence === 'out' ? 'out' : 'bench',
      word = { court: 'coach.roster.statusCourt', bench: 'coach.roster.statusBench', out: 'coach.roster.statusOut' };
    return (
      '<span class="duel-presence duel-presence-' +
      key +
      '" data-duel-presence="' +
      key +
      '">' +
      esc(t(word[key])) +
      (key === 'court' && id.zone ? ' · ' + esc(t('coach.duel.zone', { z: id.zone })) : '') +
      '</span>'
    );
  }
  function letter(l) {
    return '<b class="duel-letter-s duel-' + l.toLowerCase() + '-key">' + l + '</b>';
  }
  function fullName(p) {
    return '#' + esc(String(p.number).padStart(2, '0')) + ' ' + esc(String(p.name || '').toUpperCase());
  }
  function side(l, slot, p, s) {
    var main = s.mainSkill !== 'attack' && s.metrics[s.mainMetric],
      eff = main ? U.valueText(main) : s.eff == null ? 'NA' : (s.eff > 0 ? '+' : '') + s.eff + '%',
      figure = function (label, value, cls) {
        return '<span>' + esc(label) + '<b' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(value) + '</b></span>';
      };
    return (
      '<div class="duel-side duel-' +
      slot +
      '"><div class="duel-id"><span class="duel-letter" aria-label="' +
      esc(t('coach.duel.player', { letter: l })) +
      '">' +
      l +
      '</span><div><strong>' +
      fullName(p) +
      '</strong><small>' +
      esc(U.roleShort(p.position)) +
      ' · ' +
      presence(p) +
      '</small></div></div><div class="duel-figures">' +
      figure('PTS', s.points) +
      figure('ERR', s.errors) +
      figure(main ? t('player.metricShort.' + s.mainMetric) : 'EFF', eff, toneOf(s.metrics[s.mainMetric])) +
      '</div></div>'
    );
  }
  function picker(pa, pb, attr) {
    var same = P.teamPlayers(C.data.match).filter(function (p) {
      return p.position === pa.position && String(p.number) !== String(pa.number);
    });
    return (
      '<select ' +
      attr +
      ' aria-label="' +
      esc(t('coach.duel.change')) +
      '">' +
      same
        .map(function (p) {
          return (
            '<option value="' +
            esc(p.number) +
            '"' +
            (String(p.number) === String(pb.number) ? ' selected' : '') +
            '>#' +
            esc(p.number) +
            ' ' +
            esc(p.name || '') +
            '</option>'
          );
        })
        .join('') +
      '</select>'
    );
  }
  // The names that stay with the section shortcuts once the cards are scrolled away.
  function stuckBar(pa, pb) {
    var who = function (l, p) {
      return (
        '<span class="duel-who duel-who-' + l.toLowerCase() + '">' + letter(l) + '<b>' + fullName(p) + '</b></span>'
      );
    };
    return (
      who('A', pa) +
      '<label class="duel-stuck-change"><span>⇄ B</span>' +
      picker(pa, pb, 'data-duel-change-bar') +
      '</label>' +
      who('B', pb)
    );
  }
  function stuckNames() {
    if (C.view !== 'duel') return;
    var bar = content.querySelector('.coach-jumps'),
      pair = content.querySelector('.duel-pair');
    if (!bar || !pair) return;
    var top = parseFloat(getComputedStyle(bar).top) || 0;
    bar.classList.toggle('stuck', pair.getBoundingClientRect().bottom <= top);
  }

  // ------------------------------------------------------------------ shared pieces of the sections
  function section(id, title, sub, body) {
    return (
      '<section class="coach-card duel-sec" id="duel-' +
      id +
      '" data-duel-sec="' +
      id +
      '"><header class="duel-sec-head"><h2>' +
      esc(title) +
      '</h2>' +
      (sub ? '<span>' + esc(sub) + '</span>' : '') +
      '</header>' +
      body +
      '</section>'
    );
  }
  function none(text) {
    return '<p class="sheet-unavailable">' + esc(text) + '</p>';
  }
  function pct(v, signed) {
    if (v == null) return 'NA';
    var n = Math.round(v);
    return (signed && n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' %';
  }
  // good / fair / bad on the two limits of a rule; none under 3 actions or without a rule.
  function grade(value, limits, n) {
    if (value == null || !limits || n < 3) return 'none';
    return value >= limits[0] ? 'good' : value >= limits[1] ? 'fair' : 'bad';
  }
  function legend(items, note) {
    return (
      '<p class="duel-key">' +
      items
        .map(function (x) {
          return '<span><i class="' + x[0] + '"></i>' + esc(x[1]) + '</span>';
        })
        .join('') +
      (note ? '<span>' + esc(note) + '</span>' : '') +
      '</p>'
    );
  }

  // ------------------------------------------------------------------ columns: two bars per group, A then B
  // groups = [{ id, a, b }], a and b = { value (percent or null), text, band, pale }. The values share one scale from
  // the lowest (0 or under) to the highest; `limits` draws the level zones behind them.
  function plot(groups, limits) {
    var all = [];
    groups.forEach(function (g) {
      [g.a, g.b].forEach(function (x) {
        if (x.value != null && !x.pale) all.push(x.value);
      });
    });
    var lo = Math.min.apply(null, [0].concat(all)),
      hi = Math.max.apply(null, [limits ? limits[0] + 10 : 1].concat(all)),
      at = function (v) {
        return ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * 100;
      },
      zone = function (cls, from, to) {
        return (
          '<i class="duel-zone band-' +
          cls +
          '" style="bottom:' +
          at(from).toFixed(1) +
          '%;height:' +
          (at(to) - at(from)).toFixed(1) +
          '%"></i>'
        );
      },
      column = function (x, key) {
        var zero = at(0),
          end = x.value == null ? zero : at(x.value);
        return (
          '<span class="duel-col"><i class="duel-bar ' +
          key +
          (x.pale ? ' pale' : '') +
          '" style="bottom:' +
          Math.min(zero, end).toFixed(1) +
          '%;height:' +
          Math.abs(end - zero).toFixed(1) +
          '%"></i><b class="duel-num band-' +
          x.band +
          (x.value < 0 ? ' down' : '') +
          '" style="bottom:' +
          end.toFixed(1) +
          '%">' +
          esc(x.text) +
          '</b></span>'
        );
      };
    return (
      '<div class="duel-plot">' +
      (limits ? zone('bad', lo, limits[1]) + zone('fair', limits[1], limits[0]) + zone('good', limits[0], hi) : '') +
      '<div class="duel-groups" style="--duel-n:' +
      groups.length +
      '">' +
      groups
        .map(function (g) {
          return '<div data-duel-group="' + g.id + '">' + column(g.a, 'a') + column(g.b, 'b') + '</div>';
        })
        .join('') +
      '</div></div>'
    );
  }
  function row(count, cells) {
    return '<div class="duel-groups-row" style="--duel-n:' + count + '">' + cells.join('') + '</div>';
  }
  // The attack of the two players over the same situations: net efficiency, share of the team attacks, counts, and the
  // figures of the situation picked. rows = [{ id, label, a, b }], a and b rows of the attack model.
  function attackChart(key, pa, rows) {
    var limits = roleLimits('attack', pa),
      sample = window.VolleyAttackShare.CONFIG.rotationSample,
      picked =
        rows.filter(function (r) {
          return String(r.id) === String((C.duelPick || {})[key]);
        })[0] || rows[0],
      small = function (x) {
        return x.attempts < sample;
      },
      band = function (x) {
        return x.efficiency == null || small(x) ? 'none' : V.efficiencyBand(pa.position, x.efficiency * 100) || 'none';
      },
      percent = function (v) {
        return v == null ? null : v * 100;
      },
      eff = function (x) {
        var v = percent(x.efficiency);
        return { value: v, text: pct(v, true), band: band(x), pale: small(x) };
      },
      share = function (x) {
        var v = (x.share || 0) * 100;
        return { value: v, text: pct(v), band: 'plain' };
      },
      make = function (f) {
        return rows.map(function (r) {
          return { id: r.id, a: f(r.a), b: f(r.b) };
        });
      },
      detail = function (l, x) {
        var gap =
          x.efficiency == null || x.othersEfficiency == null
            ? null
            : Math.round(x.efficiency * 100) - Math.round(x.othersEfficiency * 100);
        return (
          '<div>' +
          letter(l) +
          '<b class="duel-num band-' +
          band(x) +
          '">' +
          pct(percent(x.efficiency), true) +
          '</b><p><span>' +
          esc(
            [
              t(x.kills === 1 ? 'attackShare.mixPoint' : 'attackShare.mixPoints', { n: x.kills }),
              t('attackShare.mixErrors', { n: x.errors }),
              t('attackShare.mixBlocked', { n: x.blocked }),
              t('attackShare.mixInPlay', { n: x.inPlay }),
            ].join(' · ')
          ) +
          '</span><span>' +
          esc(t('attackShare.legendOthers')) +
          ' ' +
          pct(percent(x.othersEfficiency), true) +
          ' · ' +
          esc(t('attackShare.keyGap')) +
          ' ' +
          (gap == null ? 'NA' : (gap > 0 ? '+' : gap < 0 ? '−' : '') + Math.abs(gap)) +
          '</span></p></div>'
        );
      };
    return (
      '<div class="duel-chart" data-duel-chart="' +
      key +
      '">' +
      row(
        rows.length,
        rows.map(function (r) {
          return (
            '<button type="button" data-duel-pick="' +
            key +
            ':' +
            r.id +
            '" aria-pressed="' +
            (r === picked) +
            '">' +
            esc(r.label) +
            '</button>'
          );
        })
      ) +
      '<h4>' +
      esc(t('player.attack.netEfficiency')) +
      '</h4>' +
      plot(make(eff), limits) +
      '<h4>' +
      esc(t('attackShare.titleShare')) +
      '</h4>' +
      plot(make(share), null) +
      row(
        rows.length,
        rows.map(function (r) {
          return (
            '<small><b class="duel-a-text">' +
            r.a.attempts +
            ' / ' +
            r.a.team +
            '</b> · <b class="duel-b-text">' +
            r.b.attempts +
            ' / ' +
            r.b.team +
            '</b></small>'
          );
        })
      ) +
      '<div class="duel-picked" aria-live="polite"><strong>' +
      esc(picked.label) +
      '</strong>' +
      detail('A', picked.a) +
      detail('B', picked.b) +
      '</div></div>'
    );
  }
  function subTitle(key) {
    return '<h3 class="duel-sub">' + esc(t(key)) + '</h3>';
  }
  function attackSection(pa, sa, sb) {
    var a = sa.attackShare,
      b = sb.attackShare;
    if (!a || !b) return section('attack', t('coach.duel.sec.attack'), '', none(t('player.attack.unavailable')));
    var rotations = a.byRotation.map(function (x, i) {
        return { id: x.rotation, label: 'P' + x.rotation, a: x, b: b.byRotation[i] };
      }),
      situations = [
        ['sideOut', 'attackShare.phaseSideOut'],
        ['transition', 'attackShare.phaseTransition'],
      ].map(function (x) {
        return { id: x[0], label: t(x[1]), a: a.byPhase[x[0]], b: b.byPhase[x[0]] };
      });
    // The sets follow the two phases, on the whole match only (as on the player sheet).
    if (C.period === 'match' && a.bySet.length > 1)
      a.bySet.forEach(function (x, i) {
        situations.push({ id: 'set' + x.set, label: t('attackShare.setRow', { set: x.set }), a: x, b: b.bySet[i] });
      });
    return section(
      'attack',
      t('coach.duel.sec.attack'),
      '',
      subTitle('attackShare.byRotation') +
        attackChart('rotation', pa, rotations) +
        subTitle('attackShare.phaseTitle') +
        attackChart('phase', pa, situations)
    );
  }

  // ------------------------------------------------------------------ zones and pressure: one court, two bars per zone
  // parts = [[class, count]]: one segment per result, as wide as its count.
  function pieces(parts) {
    return parts
      .map(function (x) {
        return x[1] ? '<i class="' + x[0] + '" style="flex:' + x[1] + ' 1 0">' + x[1] + '</i>' : '';
      })
      .join('');
  }
  function resultLine(l, pa, x) {
    var band = x.n < 3 || x.eff == null ? 'none' : V.efficiencyBand(pa.position, x.eff) || 'none';
    return (
      '<div class="duel-line" data-duel-line="' +
      l +
      '">' +
      letter(l) +
      (x.n
        ? '<span class="duel-seg' +
          (x.n < 3 ? ' pale' : '') +
          '">' +
          pieces([
            ['seg-good', x.points],
            ['seg-play', x.inPlay],
            ['seg-bad', x.faults],
          ]) +
          '</span>'
        : '<span class="duel-seg empty"></span>') +
      '<b class="duel-num band-' +
      band +
      '">' +
      pct(x.n ? x.eff : null, true) +
      '</b></div>'
    );
  }
  function resultCell(attrs, title, pa, a, b) {
    return (
      '<div class="duel-cell" ' +
      attrs +
      '><h4>' +
      esc(title) +
      '<small>' +
      esc(t('coach.duel.attempts', { a: a.n, b: b.n })) +
      '</small></h4>' +
      resultLine('A', pa, a) +
      resultLine('B', pa, b) +
      '</div>'
    );
  }
  function ofZone(x) {
    return { n: x.attempts, points: x.kills, inPlay: x.inPlay, faults: x.errors + x.blocked, eff: x.netEfficiency };
  }
  function ofPressure(x) {
    return { n: x.n, points: x.point, inPlay: x.inPlay, faults: x.faultOrBlocked, eff: x.netEfficiency };
  }
  function zonesSection(pa, sa, sb) {
    var za = sa.zones,
      zb = sb.zones,
      court =
        za && zb
          ? '<div class="duel-court"><span class="duel-net" aria-hidden="true"></span>' +
            [4, 3, 2, 5, 6, 1]
              .map(function (z) {
                if (za.allowed.indexOf(z) < 0) return '<div class="duel-cell off" aria-hidden="true"></div>';
                return resultCell(
                  'data-zone="' + z + '"',
                  t('coach.duel.zone', { z: z }),
                  pa,
                  ofZone(za['z' + z]),
                  ofZone(zb['z' + z])
                );
              })
              .join('') +
            '</div>'
          : none(
              t(
                sa.reasons.zones === 'NOT_FOR_POSITION'
                  ? 'player.attack.zonesNotForPosition'
                  : 'player.attack.zonesUnavailable'
              )
            ),
      pressure =
        sa.pressure && sb.pressure
          ? ['good', 'difficult']
              .map(function (k) {
                return resultCell(
                  'data-pressure="' + k + '"',
                  t('player.attack.pressure.' + k),
                  pa,
                  ofPressure(sa.pressure[k]),
                  ofPressure(sb.pressure[k])
                );
              })
              .join('')
          : none(t('player.attack.pressureUnavailable'));
    return section(
      'zones',
      t('coach.duel.sec.zones'),
      t('player.attack.zonesInferred'),
      '<div class="duel-zones"><div>' +
        subTitle('player.attack.zonesPanel') +
        court +
        '</div><div>' +
        subTitle('player.attack.pressureTitle') +
        '<div class="duel-pressure">' +
        pressure +
        '</div></div></div>' +
        legend(
          [
            ['seg-good', t('player.attack.outcomePoint')],
            ['seg-play', t('player.attack.outcomeInPlay')],
            ['seg-bad', t('player.attack.outcomeFault')],
          ],
          t('coach.duel.effNote')
        )
    );
  }

  // ------------------------------------------------------------------ distribution (setters): who gets the ball
  function distributionSection(sa, sb) {
    var title = t('coach.duel.distribution'),
      roleOf = function (n) {
        return V.identity(C.data, n).roleKey;
      },
      groups = ['good', 'hard', 'transition'].map(function (id, i) {
        return { id: id, a: sa.setFlow.groups[i], b: sb.setFlow.groups[i] };
      }),
      others = groups.some(function (g) {
        return D.setting(g.a, roleOf).other || D.setting(g.b, roleOf).other;
      }),
      roles = [
        ['oh', U.roleShort('OH')],
        ['mb', U.roleShort('MB')],
        ['opp', U.roleShort('OPP')],
      ].concat(others ? [['other', t('player.distribution.others')]] : []),
      after = function (l, g) {
        return (
          '<span>' +
          letter(l) +
          esc(t('coach.duel.passes', { n: g.total, p: pct(g.total ? (g.kills * 100) / g.total : null) })) +
          '</span>'
        );
      };
    if (!sa.setFlow.players.length && !sb.setFlow.players.length)
      return section('setting', title, '', none(t('coach.duel.distribution.none')));
    var cards = groups.map(function (g) {
      var ra = D.setting(g.a, roleOf),
        rb = D.setting(g.b, roleOf),
        share = function (r, group, k) {
          var v = group.total ? (r[k] * 100) / group.total : null;
          return { value: v, text: pct(v), band: 'plain', pale: group.total < 3 };
        };
      return (
        '<article data-duel-situation="' +
        g.id +
        '"><h4>' +
        esc(t('player.distribution.' + g.id)) +
        '</h4>' +
        plot(
          roles.map(function (r) {
            return { id: r[0], a: share(ra, g.a, r[0]), b: share(rb, g.b, r[0]) };
          }),
          null
        ) +
        row(
          roles.length,
          roles.map(function (r) {
            return '<small>' + esc(r[1]) + '</small>';
          })
        ) +
        '<p class="duel-after">' +
        after('A', g.a) +
        after('B', g.b) +
        '</p></article>'
      );
    });
    return section('setting', title, '', '<div class="duel-setting">' + cards.join('') + '</div>');
  }

  // ------------------------------------------------------------------ reception and service: three levels, stacked
  // x = { n, ok, x }: good, then in play, then lost; or `parts` = [[class, count]] from the bottom up. `value` is the
  // figure written above the pile.
  function stack(l, x, value, band, count, parts) {
    return (
      '<div class="duel-stack" data-duel-stack="' +
      l +
      '"><b class="duel-num band-' +
      band +
      '">' +
      esc(value) +
      '</b>' +
      (x.n
        ? '<span class="duel-pile' +
          (x.n < 3 ? ' pale' : '') +
          '">' +
          pieces(
            parts || [
              ['seg-bad', x.x],
              ['seg-play', x.n - x.ok - x.x],
              ['seg-good', x.ok],
            ]
          ) +
          '</span>'
        : '<span class="duel-pile empty"></span>') +
      letter(l) +
      '<small>' +
      esc(count) +
      '</small></div>'
    );
  }
  function boxes(list) {
    return (
      '<div class="duel-boxes">' +
      list
        .map(function (b) {
          return (
            '<article' +
            (b.total ? ' class="total"' : '') +
            ' data-duel-box="' +
            b.id +
            '"><h4>' +
            esc(b.label) +
            '</h4><div>' +
            b.body +
            '</div></article>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function receptionSection(pa, sa, sb) {
    var limits = roleLimits('reception', pa),
      one = function (l, x) {
        var v = x.n ? (x.ok * 100) / x.n : null;
        return stack(l, x, pct(v), grade(v, limits, x.n), t('coach.duel.receptions', { n: x.n }));
      };
    return section(
      'reception',
      t('player.reception.title'),
      '',
      boxes(
        sa.receptionRotation.map(function (x, i) {
          return { id: x.key, label: 'P' + x.key, body: one('A', x) + one('B', sb.receptionRotation[i]) };
        })
      ) +
        legend(
          [
            ['seg-good', t('coach.duel.rec.good')],
            ['seg-play', t('coach.duel.rec.playable')],
            ['seg-bad', t('coach.duel.rec.lost')],
          ],
          t('coach.duel.rec.note')
        )
    );
  }
  function serviceSection(pa, sa, sb) {
    var title = t('player.service.title'),
      limits = roleLimits('service', pa),
      one = function (l, x) {
        return stack(l, x, pct(x.value), grade(x.value, limits, x.graded), t('coach.duel.serves', { n: x.n }), [
          ['seg-bad', x.x],
          ['seg-none', x.ungraded],
          ['seg-average', x.average],
          ['seg-mid', x.good],
          ['seg-good', x.aces],
        ]);
      },
      sets = sa.serviceSets
        .map(function (x, i) {
          return { key: x.key, a: x, b: sb.serviceSets[i] };
        })
        .filter(function (x) {
          return x.a.n || x.b.n;
        }),
      // The match total: the counts added up, the rate weighted by the judged serves of each set.
      sum = function (k) {
        var all = { n: 0, aces: 0, good: 0, average: 0, x: 0, ungraded: 0, graded: 0 },
          weighted = 0;
        sets.forEach(function (x) {
          Object.keys(all).forEach(function (field) {
            all[field] += x[k][field];
          });
          weighted += (x[k].value || 0) * x[k].graded;
        });
        all.value = all.graded ? weighted / all.graded : null;
        return all;
      };
    if (!sets.length) return section('service', title, '', none(t('player.service.none')));
    var list = sets.map(function (x) {
      return { id: x.key, label: t('player.period.set', { set: x.key }), body: one('A', x.a) + one('B', x.b) };
    });
    if (sets.length > 1)
      list.push({
        id: 'total',
        label: t('coach.duel.total'),
        total: true,
        body: one('A', sum('a')) + one('B', sum('b')),
      });
    return section(
      'service',
      title,
      '',
      boxes(list) +
        legend(
          [
            ['seg-good', t('grade.service.ace')],
            ['seg-mid', t('grade.service.good')],
            ['seg-average', t('grade.service.average')],
            ['seg-bad', t('grade.service.fault')],
          ],
          t('coach.duel.serve.note')
        )
    );
  }

  // ------------------------------------------------------------------ « Quand il fait la différence » and « Match »
  // Points minus direct faults, large; both counts as bars; then how much was played.
  var COUNTED = {
    points: ['coach.duel.points', 'coach.duel.pointsOne'],
    faults: ['coach.duel.faults', 'coach.duel.faultsOne'],
    played: ['coach.duel.played', 'coach.duel.playedOne'],
    actions: ['coach.duel.actions', 'coach.duel.actionsOne'],
  };
  function counted(key, n) {
    return t(COUNTED[key][n === 1 ? 1 : 0], { n: n });
  }
  var MOMENTS = [
    ['behind', 'coach.duel.moment.behind', 'coach.duel.moment.behindSub'],
    ['close', 'coach.duel.moment.close', 'coach.duel.moment.closeSub'],
    ['ahead', 'coach.duel.moment.ahead', 'coach.duel.moment.aheadSub'],
    ['money', 'coach.duel.moment.money', 'coach.duel.moment.moneySub'],
  ];
  function balance(l, points, faults, max, foot) {
    var d = points - faults,
      bar = function (cls, n, key) {
        return (
          '<span class="duel-count"><i class="' +
          cls +
          '" style="width:' +
          ((n * 45) / max).toFixed(0) +
          '%"></i><em>' +
          esc(counted(key, n)) +
          '</em></span>'
        );
      };
    return (
      '<div class="duel-balance" data-duel-balance="' +
      l +
      '">' +
      letter(l) +
      '<b class="duel-num band-' +
      (d > 0 ? 'good' : d < 0 ? 'bad' : 'none') +
      '">' +
      (d > 0 ? '+' : d < 0 ? '−' : '') +
      Math.abs(d) +
      '</b>' +
      bar('seg-good', points, 'points') +
      bar('seg-bad', faults, 'faults') +
      '<small>' +
      esc(foot) +
      '</small></div>'
    );
  }
  // The states of a player in every rally of the match, filed by the score; the period says which rallies count.
  function momentsOf(p) {
    var states = V.stats(C.data, p.number, { kind: 'match' }).rallies.map(function (r) {
        return r.state;
      }),
      rallies = C.data.rallies || [],
      current = +C.data.match.currentSet || 1,
      format = C.data.match.format || {};
    return D.moments(
      rallies,
      states,
      function (r, i) {
        if (C.period === 'match') return true;
        return C.period === 'last10' ? i >= rallies.length - 10 : +r.set === current;
      },
      format.setsToWin === 2 ? 3 : 5
    );
  }
  function momentsSection(pa, pb) {
    var a = momentsOf(pa),
      b = momentsOf(pb),
      keys = MOMENTS.map(function (m) {
        return m[0];
      }),
      max = Math.max.apply(
        null,
        [1].concat(
          keys.reduce(function (all, k) {
            return all.concat(a[k].points, a[k].faults, b[k].points, b[k].faults);
          }, [])
        )
      ),
      one = function (l, x) {
        return balance(l, x.points, x.faults, max, counted('played', x.played));
      },
      cards = MOMENTS.map(function (m) {
        var k = m[0];
        return (
          '<article data-duel-moment="' +
          k +
          '"' +
          (k === 'money' ? ' class="money"' : '') +
          '><h4>' +
          esc(t(m[1])) +
          '</h4><p>' +
          esc(t(m[2])) +
          '</p><div>' +
          one('A', a[k]) +
          one('B', b[k]) +
          '</div></article>'
        );
      });
    return section(
      'moments',
      t('player.impact.title'),
      '',
      '<div class="duel-moments">' +
        cards.join('') +
        '</div><p class="duel-note">' +
        esc(t('coach.duel.moment.note')) +
        '</p>'
    );
  }
  function matchSection(sa, sb) {
    var title = t('coach.duel.sec.match'),
      bySet = function (s) {
        var by = {};
        s.perSet.forEach(function (x) {
          by[x.set] = x;
        });
        return by;
      },
      a = bySet(sa),
      b = bySet(sb),
      empty = { actions: 0, points: 0, errors: 0 },
      sets = Object.keys(Object.assign({}, a, b))
        .map(Number)
        .sort(function (x, y) {
          return x - y;
        })
        .filter(function (n) {
          return (a[n] || empty).actions || (b[n] || empty).actions;
        }),
      sum = function (by) {
        return sets.reduce(function (all, n) {
          var x = by[n] || empty;
          return { actions: all.actions + x.actions, points: all.points + x.points, errors: all.errors + x.errors };
        }, empty);
      },
      box = function (id, label, xa, xb, total) {
        var max = Math.max(1, xa.points, xa.errors, xb.points, xb.errors),
          one = function (l, x) {
            return balance(l, x.points, x.errors, max, counted('actions', x.actions));
          };
        return { id: id, label: label, total: total, body: one('A', xa) + one('B', xb) };
      };
    if (!sets.length) return section('match', title, '', none('NA'));
    var list = sets.map(function (n) {
      return box(n, t('player.period.set', { set: n }), a[n] || empty, b[n] || empty);
    });
    if (sets.length > 1) list.push(box('total', t('coach.duel.total'), sum(a), sum(b), true));
    var changes = [
      ['A', sa],
      ['B', sb],
    ]
      .filter(function (x) {
        return x[1].substitutions && x[1].substitutions.length;
      })
      .map(function (x) {
        return x[0] + ' : ' + t('coach.duel.changes', { n: x[1].substitutions.length });
      });
    return section(
      'match',
      title,
      '',
      boxes(list) + '<p class="duel-note">' + esc([t('coach.duel.matchNote')].concat(changes).join(' · ')) + '</p>'
    );
  }

  // ------------------------------------------------------------------ the page
  function renderDuel() {
    var d = C.duel;
    if (!d) {
      C.view = 'roster';
      P.renderRoster();
      return;
    }
    var pa = P.playerInfo(C.data.match, d.left.playerId),
      pb = P.playerInfo(C.data.match, d.right.playerId),
      sa = V.stats(C.data, pa.number, scope()),
      sb = V.stats(C.data, pb.number, scope()),
      role = P.normalizedRole(pa.position),
      tiers = V.tiers(pa.position) || V.tiers('OH'),
      ids = tiers.K1.concat(tiers.K2, tiers.K3),
      jumps = [['#duel-indicators', t('player.indicators')]],
      back = '<button type="button" class="rs-back" data-duel-back>' + esc(t('coach.duel.back')) + '</button>',
      h = sharedHeading(
        t('coach.duel.title'),
        '',
        '<div class="duel-tools">' + back + P.periodButtons() + '</div>',
        'rotations-head'
      ),
      add = function (id, label, html) {
        jumps.push(['#duel-' + id, label]);
        h += html;
      };
    h +=
      '<section class="duel-view"><div class="duel-pair">' +
      side('A', 'left', pa, sa) +
      '<div class="duel-vs"><b aria-hidden="true">VS</b><label class="duel-change"><span>' +
      esc(t('coach.duel.change')) +
      '</span>' +
      picker(pa, pb, 'data-duel-change') +
      '</label></div>' +
      side('B', 'right', pb, sb) +
      '</div>' +
      section(
        'indicators',
        t('player.indicators'),
        U.roleShort(pa.position),
        '<div class="duel-tiles">' +
          ids
            .map(function (id) {
              return tile(id, pa, pb, sa, sb);
            })
            .join('') +
          '</div>'
      );
    if (['opp', 'oh', 'mb'].indexOf(role) >= 0) {
      add('attack', t('coach.duel.sec.attack'), attackSection(pa, sa, sb));
      add('zones', t('coach.duel.sec.zones'), zonesSection(pa, sa, sb));
    }
    if (role === 'setter') add('setting', t('coach.duel.sec.setting'), distributionSection(sa, sb));
    if (role === 'libero' || role === 'oh')
      add('reception', t('coach.duel.sec.reception'), receptionSection(pa, sa, sb));
    if (role !== 'libero') add('service', t('coach.duel.sec.service'), serviceSection(pa, sa, sb));
    add('moments', t('coach.duel.sec.moments'), momentsSection(pa, pb));
    add('match', t('coach.duel.sec.match'), matchSection(sa, sb));
    content.innerHTML = h + '</section>' + footer() + detailHTML(pa, pb, sa, sb);
    // The shortcuts go under the two cards; the names join them once the cards are scrolled away.
    P.jumpBar(
      jumps.map(function (x) {
        return [x[0], esc(x[1])];
      })
    );
    var bar = content.querySelector('.coach-jumps'),
      view = content.querySelector('.duel-view');
    if (bar) {
      view.insertBefore(bar, view.querySelector('.duel-sec'));
      var names = document.createElement('div');
      names.className = 'duel-stuck';
      names.innerHTML = stuckBar(pa, pb);
      bar.insertBefore(names, bar.firstChild);
      stuckNames();
    }
  }
  // Opens the panel of an indicator and puts the focus in it; closing returns the focus to the indicator (-87, §8).
  function openDetail(id) {
    C.duelDetail = id;
    renderDuel();
    var x = content.querySelector('.duel-detail-x');
    if (x) x.focus();
  }
  function closeDetail() {
    var id = C.duelDetail;
    C.duelDetail = null;
    renderDuel();
    var again = id && content.querySelector('[data-duel-detail="' + id + '"]');
    if (again) again.focus({ preventScroll: true });
  }
  document.addEventListener('keydown', function (event) {
    if (C.view !== 'duel' || !event.target.closest) return;
    if (event.key === 'Escape' && C.duelDetail) {
      closeDetail();
      return;
    }
    var tile = event.target.closest('[data-duel-detail]');
    if (tile && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      openDetail(tile.dataset.duelDetail);
    }
  });
  document.addEventListener('click', function (event) {
    if (C.view !== 'duel' || !event.target.closest) return;
    var el;
    if (event.target.closest('[data-duel-detail-close]')) {
      closeDetail();
      return;
    }
    if ((el = event.target.closest('[data-duel-detail]'))) {
      openDetail(el.dataset.duelDetail);
      return;
    }
    if (event.target.closest('[data-duel-back]')) {
      C.duelDetail = null;
      C.view = 'roster';
      P.render();
    } else if ((el = event.target.closest('[data-duel-pick]'))) {
      var id = el.dataset.duelPick,
        pick = id.split(':');
      C.duelPick = C.duelPick || {};
      C.duelPick[pick[0]] = pick[1];
      renderDuel();
      var again = content.querySelector('[data-duel-pick="' + id + '"]');
      if (again) again.focus({ preventScroll: true });
    }
  });
  document.addEventListener('change', function (event) {
    if (C.view !== 'duel' || !event.target.matches) return;
    if (!event.target.matches('[data-duel-change], [data-duel-change-bar]')) return;
    C.duel.right = { playerId: event.target.value, slot: 'RIGHT' };
    renderDuel();
  });
  document.addEventListener('scroll', stuckNames, true);
  P.renderDuel = renderDuel;
})();
