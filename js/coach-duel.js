/* VolleyLive Coach View — « Duel de poste »: the player sheet in two columns (UI-PLAYER-CARD 4.15, -125 to -138;
   docs/specs/UI-COACH-DUEL.md). Two players of the same position, the same K1 / K2 / K3 tiers, the same model and
   components as the sheet; the difference between the two is told by chevrons (js/coach-duel-model.js) and no verdict
   is given (-137). Entered from the roster (UI-COACH-ROSTER-57); the period is the one of the Coach View. */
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
    if (d.kind === 'none') return '<div class="' + cls + '"><span class="gap" aria-hidden="true">–</span></div>';
    if (d.kind === 'workload') return '<div class="' + cls + '"><span class="gap">' + esc(gapText(d)) + '</span></div>';
    if (d.kind === 'equal')
      return (
        '<div class="' +
        cls +
        '"><span class="eq">=</span><small>&lt; ' +
        esc(d.unit === '/set' ? d.limit : d.limit + ' ' + t('coach.duel.pts')) +
        '</small></div>'
      );
    var arrows = new Array(d.chevrons + 1).join(d.higher === 'A' ? '◀' : '▶');
    return (
      '<div class="' +
      cls +
      '" title="' +
      esc(t(d.higher === 'A' ? 'coach.duel.higherA' : 'coach.duel.higherB', { gap: gapText(d) })) +
      '"><span class="chev" aria-hidden="true">' +
      arrows +
      '</span><span class="gap">' +
      esc(gapText(d)) +
      '</span></div>'
    );
  }

  // ------------------------------------------------------------------ K1: one tile with the two halves and one chart
  function curveCoords(m, W, H, pad) {
    var c = m && m.curve;
    if (!c || !c.points) return [];
    var pts = c.points,
      maxX = Math.max(1, pts.length - 1);
    return pts
      .filter(function (p) {
        return p.v != null;
      })
      .map(function (p) {
        return {
          x: pad.l + ((p.x - 1) / maxX) * (W - pad.l - pad.r),
          y: pad.t + ((100 - Math.max(0, Math.min(100, p.v))) / 100) * (H - pad.t - pad.b),
        };
      });
  }
  function path(coords) {
    return coords
      .map(function (p, i) {
        return (i ? 'L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1);
      })
      .join(' ');
  }
  // Both curves on the same axes: A solid, B dashed (no colour identifies a player, -127, -135).
  function duelCurve(a, b) {
    var W = 420,
      H = 118,
      pad = { l: 34, r: 12, t: 10, b: 14 },
      ca = curveCoords(a, W, H, pad),
      cb = curveCoords(b, W, H, pad);
    if (!ca.length && !cb.length)
      return '<div class="duel-curve duel-curve-na"><span class="metric-na">NA</span></div>';
    var baseY = H - pad.b,
      midY = pad.t + (H - pad.t - pad.b) / 2;
    return (
      '<svg class="focus-curve duel-curve" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" preserveAspectRatio="none" role="img" aria-label="' +
      esc(t('coach.duel.curveLabel', { skill: U.metricLabel((a || b).metricId) })) +
      '"><line x1="' +
      pad.l +
      '" x2="' +
      (W - pad.r) +
      '" y1="' +
      pad.t +
      '" y2="' +
      pad.t +
      '"/><line class="mid" x1="' +
      pad.l +
      '" x2="' +
      (W - pad.r) +
      '" y1="' +
      midY +
      '" y2="' +
      midY +
      '"/><line x1="' +
      pad.l +
      '" x2="' +
      (W - pad.r) +
      '" y1="' +
      baseY +
      '" y2="' +
      baseY +
      '"/>' +
      '<text x="2" y="14">100%</text><text x="8" y="' +
      (midY + 4) +
      '">50%</text><text x="17" y="' +
      (baseY + 4) +
      '">0%</text>' +
      (ca.length ? '<path class="line line-a" d="' + path(ca) + '"/>' : '') +
      (cb.length ? '<path class="line line-b" d="' + path(cb) + '"/>' : '') +
      '</svg><p class="duel-legend"><span class="solid">' +
      esc(t('coach.duel.legendA')) +
      '</span><span class="dashed">' +
      esc(t('coach.duel.legendB')) +
      '</span></p>'
    );
  }
  function half(letter, p, m, side) {
    if (!m || m.value == null)
      return (
        '<div class="duel-half duel-' +
        side +
        '"><span class="duel-name"><b class="duel-letter-s">' +
        letter +
        '</b> ' +
        esc(p.name || '') +
        '</span><strong class="pc-value metric-na">–</strong><b class="pc-status" aria-hidden="true"></b><p class="pc-counts"><span>' +
        esc(m ? U.countsText(m) : '') +
        '</span>' +
        (m ? U.sampleMark(m) : '') +
        '</p></div>'
      );
    return (
      '<div class="duel-half duel-' +
      side +
      '"><span class="duel-name"><b class="duel-letter-s">' +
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
  function pct(a, n) {
    return n ? Math.round((100 * a) / n) + ' %' : '–';
  }
  // The reference gap in the unit of the indicator: points of percentage, or blocks per set.
  function gapToRule(m) {
    if (m.value == null || !m.rule) return '–';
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
    if (!m.trendKnown || !m.trend) return '–';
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
        pct(ca.ok, ca.n) + ' / ' + pct(ca.x, ca.n),
        pct(cb.ok, cb.n) + ' / ' + pct(cb.x, cb.n),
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
        : '–',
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
  function k1Tile(id, pa, pb, sa, sb) {
    var a = sa.metrics[id],
      b = sb.metrics[id];
    return (
      '<article class="duel-tile pc-tile pc-tile-k1' +
      (C.duelDetail === id ? ' duel-open' : '') +
      '" data-metric="' +
      id +
      '"' +
      detailAttrs(id) +
      '><header class="pc-label"><h3>' +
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

  // ------------------------------------------------------------------ K2 / K3: rows with mirrored bars (-136)
  function barWidth(m, max) {
    if (!m || m.value == null) return 0;
    if (m.unit === '/set') return Math.max(0, Math.min(100, (m.value / max) * 100));
    var v = m.signed ? (m.value + 100) / 2 : m.value;
    return Math.max(0, Math.min(100, v));
  }
  function row(id, sa, sb) {
    var a = sa.metrics[id],
      b = sb.metrics[id],
      max = Math.max(1.5, a.value || 0, b.value || 0);
    return (
      '<div class="duel-row' +
      (C.duelDetail === id ? ' duel-open' : '') +
      '" data-metric="' +
      id +
      '"' +
      detailAttrs(id) +
      '><strong class="pc-value ' +
      toneOf(a) +
      '">' +
      esc(U.valueText(a)) +
      '</strong><div class="duel-bars"><span class="bar bar-a"><i style="width:' +
      barWidth(a, max).toFixed(0) +
      '%"></i></span>' +
      '<span class="duel-mid"><b>' +
      esc(U.metricLabel(id)) +
      '</b>' +
      diffHTML(a, b) +
      '</span><span class="bar bar-b"><i style="width:' +
      barWidth(b, max).toFixed(0) +
      '%"></i></span></div><strong class="pc-value ' +
      toneOf(b) +
      '">' +
      esc(U.valueText(b)) +
      '</strong></div>'
    );
  }
  function tierHead(tier, count, extra) {
    return (
      '<header class="pc-tier-head"><span class="pc-tier-badge">' +
      tier +
      '</span><h2>' +
      esc(t({ K1: 'player.tier.k1', K2: 'player.tier.k2', K3: 'player.tier.k3' }[tier])) +
      '</h2>' +
      (extra ? '<span class="pc-tier-extra">' + esc(extra) + '</span>' : '') +
      '<span class="pc-tier-count">' +
      esc(count === 1 ? t('player.tier.countOne') : t('player.tier.count', { n: count })) +
      '</span></header>'
    );
  }

  // ------------------------------------------------------------------ identity cards, tabs and page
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
      '</span>'
    );
  }
  function side(letter, slot, p, s) {
    return (
      '<div class="duel-side duel-' +
      slot +
      '"><span class="duel-letter" aria-label="' +
      esc(t('coach.duel.player', { letter: letter })) +
      '">' +
      letter +
      '</span>' +
      U.card(p, s, { variant: 'header', zone: null, alert: '' }) +
      presence(p) +
      '</div>'
    );
  }
  function changeB(pa, pb) {
    var same = P.teamPlayers(C.data.match).filter(function (p) {
      return p.position === pa.position && String(p.number) !== String(pa.number);
    });
    return (
      '<label class="duel-change"><span>' +
      esc(t('coach.duel.change')) +
      '</span><select data-duel-change aria-label="' +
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
      '</select></label>'
    );
  }
  // Whose panel it is: the letter in its square and the name (the letter, not a colour, tells the players apart, -127).
  function owner(letter, p) {
    return '<b class="duel-letter-s">' + letter + '</b> ' + esc(p.name || '');
  }
  // « Où ils distribuent » (-100): neutral segments by role of the next hitter, with the sample; never a verdict.
  function distSide(letter, p) {
    var dist = V.distribution(C.data, p.number, scope());
    return (
      '<div class="duel-dist-side" data-duel-dist="' +
      letter +
      '"><h3>' +
      owner(letter, p) +
      ' <small>' +
      esc(t('coach.duel.distribution.sample', { n: dist.total })) +
      '</small></h3>' +
      (dist.total
        ? '<ul>' +
          dist.byRole
            .map(function (x) {
              return (
                '<li data-role="' +
                esc(x.role || '') +
                '"><span>' +
                esc(U.roleShort(x.role)) +
                '</span><i style="width:' +
                Math.round(x.share) +
                '%"></i><b>' +
                Math.round(x.share) +
                ' % · ' +
                x.n +
                '</b></li>'
              );
            })
            .join('') +
          '</ul><p class="duel-dist-players">' +
          dist.byPlayer
            .map(function (x) {
              return '#' + esc(x.number) + ' ' + esc(x.name || '') + ' ' + x.n;
            })
            .join(' · ') +
          '</p>'
        : '<p>' + esc(t('coach.duel.distribution.none')) + '</p>') +
      '</div>'
    );
  }
  function tabs(pa, pb, sa, sb) {
    var setter = V.identity(C.data, pa.number).roleKey === 'setter';
    if (setter) {
      return (
        '<section class="sheet-tabs duel-tabs"><div class="sheet-tab-bar" role="tablist"><button type="button" role="tab" class="active" aria-selected="true" data-duel-tab="distribution">' +
        esc(t('coach.duel.distribution')) +
        '</button></div><div class="sheet-tab-panel duel-tab-panel" role="tabpanel"><div class="duel-dist">' +
        distSide('A', pa) +
        distSide('B', pb) +
        '</div></div></section>'
      );
    }
    var tab = C.duelTab || 'zones',
      body =
        tab === 'pressure'
          ? U.attackPressure([
              { player: pa, pressure: sa.pressure, label: owner('A', pa) },
              { player: pb, pressure: sb.pressure, label: owner('B', pb) },
            ])
          : U.attackZones([
              { player: pa, zones: sa.zones, reason: sa.reasons.zones, label: owner('A', pa) },
              { player: pb, zones: sb.zones, reason: sb.reasons.zones, label: owner('B', pb) },
            ]);
    return (
      '<section class="sheet-tabs duel-tabs"><div class="sheet-tab-bar" role="tablist" aria-label="' +
      esc(t('player.tab.label')) +
      '">' +
      [
        ['zones', 'player.attack.zonesPanel'],
        ['pressure', 'player.attack.pressureTitle'],
      ]
        .map(function (x) {
          var on = x[0] === tab;
          return (
            '<button type="button" role="tab" data-duel-tab="' +
            x[0] +
            '" aria-selected="' +
            on +
            '"' +
            (on ? ' class="active"' : '') +
            '>' +
            esc(t(x[1])) +
            '</button>'
          );
        })
        .join('') +
      '</div><div class="sheet-tab-panel duel-tab-panel" role="tabpanel"><div class="sheet-panels">' +
      body +
      '</div></div></section>'
    );
  }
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
      tiers = V.tiers(pa.position) || V.tiers('OH'),
      k3 = tiers.K3,
      open = !!C.duelK3,
      back = '<button type="button" class="rs-back" data-duel-back>' + esc(t('coach.duel.back')) + '</button>',
      h = sharedHeading(
        t('coach.duel.title'),
        '',
        '<div class="duel-tools">' + back + P.periodButtons() + '</div>',
        'rotations-head'
      );
    h +=
      '<section class="duel-view"><div class="duel-pair">' +
      side('A', 'left', pa, sa) +
      '<div class="duel-vs"><b aria-hidden="true">VS</b>' +
      changeB(pa, pb) +
      '</div>' +
      side('B', 'right', pb, sb) +
      '</div>' +
      '<section class="pc-tier pc-tier-k1">' +
      tierHead('K1', tiers.K1.length, U.roleShort(pa.position)) +
      '<div class="duel-k1-grid">' +
      tiers.K1.map(function (id) {
        return k1Tile(id, pa, pb, sa, sb);
      }).join('') +
      '</div></section>' +
      (tiers.K2.length
        ? '<section class="pc-tier pc-tier-k2">' +
          tierHead('K2', tiers.K2.length) +
          '<div class="duel-rows">' +
          tiers.K2.map(function (id) {
            return row(id, sa, sb);
          }).join('') +
          '</div></section>'
        : '') +
      (k3.length
        ? '<section class="pc-tier pc-tier-k3' +
          (open ? ' open' : '') +
          '">' +
          tierHead('K3', k3.length) +
          (open
            ? '<div class="duel-rows">' +
              k3
                .map(function (id) {
                  return row(id, sa, sb);
                })
                .join('') +
              '</div>'
            : '') +
          '<button type="button" class="pc-k3-toggle" data-duel-k3 aria-expanded="' +
          open +
          '">' +
          (open ? '▲ ' + esc(t('player.tier.hide')) : '▼ ' + esc(t('player.tier.show', { n: k3.length }))) +
          '</button></section>'
        : '') +
      tabs(pa, pb, sa, sb) +
      '</section>';
    content.innerHTML = h + footer(t('coach.reference', { n: '09' })) + detailHTML(pa, pb, sa, sb);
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
    } else if (event.target.closest('[data-duel-k3]')) {
      C.duelK3 = !C.duelK3;
      renderDuel();
    } else if ((el = event.target.closest('[data-duel-tab]'))) {
      C.duelTab = el.dataset.duelTab;
      renderDuel();
    }
  });
  document.addEventListener('change', function (event) {
    if (C.view !== 'duel' || !event.target.matches || !event.target.matches('[data-duel-change]')) return;
    C.duel.right = { playerId: event.target.value, slot: 'RIGHT' };
    renderDuel();
  });
  P.renderDuel = renderDuel;
})();
