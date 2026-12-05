/* Volley Live Coach UI — « Part & efficacité »: attack share, efficiency and % points of one attacker (OPP first).
   First screen for the match: three cards (whole period, recent with a trend arrow, reference of the other
   attackers), the table by rotation with its numbers and the after-reception / transition split. Below, for analysis:
   rolling chart, last attacks, per set, formulas. Opened from « Joueurs ». Model: js/coach-attack-model.js.
   Spec: docs/specs/UI-COACH-OPP.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts,
    A = window.VolleyAttackShare;
  if (!P || !A) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content;
  // Positions offered; attack share applies to the attackers, the setter and the libero get their own indicators later.
  var POSITIONS = [
    ['opp', P.ROLE_SHORT.opp, true],
    ['oh', P.ROLE_SHORT.oh, true],
    ['mb', P.ROLE_SHORT.mb, true],
    ['setter', P.ROLE_SHORT.setter, false],
    ['libero', P.ROLE_SHORT.libero, false],
  ];

  function roster() {
    return P.teamPlayers(C.data.match);
  }
  function playersOf(pos) {
    return roster().filter(function (p) {
      return P.normalizedRole(p.position) === pos;
    });
  }
  function currentSet() {
    return +C.data.match.currentSet || 1;
  }
  function liveRotation() {
    return +P.currentState(C.data.match, C.data.rallies, currentSet()).rotation.replace(/\D/g, '');
  }
  function modelRallies(period) {
    var setNo = currentSet(),
      count = {};
    period = period || C.attackPeriod;
    return C.data.rallies
      .filter(function (r) {
        return period === 'match' || r.set === setNo;
      })
      .map(function (r) {
        count[r.set] = (count[r.set] || 0) + 1;
        return {
          set: r.set,
          number: count[r.set],
          rotation: +(String(r.rotation || '').replace(/\D/g, '') || 0) || null,
          onCourt: (r.onCourt || []).map(String),
          scoreUs: r.scoreA,
          scoreOpp: r.scoreB,
          attacks: A.attacksOf(r.actions, r.serving === 'B'),
        };
      });
  }
  // Selected position and player: the player chosen in « Joueurs » when they hold an attacking position.
  function resolveSelection() {
    if (!C.attackPosition) {
      var chosen = P.playerInfo(C.data.match, C.player),
        role = P.normalizedRole(chosen && chosen.position);
      C.attackPosition = ['opp', 'oh', 'mb'].indexOf(role) >= 0 ? role : 'opp';
      if (role === C.attackPosition) C.attackPlayer = String(chosen.number);
    }
    var list = playersOf(C.attackPosition);
    if (
      !list.some(function (p) {
        return String(p.number) === String(C.attackPlayer);
      })
    )
      C.attackPlayer = list.length ? String(list[0].number) : null;
    return list;
  }

  // ------------------------------------------------------------------ first screen
  function positionRow() {
    return (
      '<div class="coach-filter-row at-positions" role="group" aria-label="' +
      esc(t('coach.position')) +
      '">' +
      POSITIONS.map(function (p) {
        return (
          '<button type="button" data-attack-pos="' +
          p[0] +
          '" class="at-pos role-' +
          p[0] +
          (C.attackPosition === p[0] ? ' active' : '') +
          '" aria-pressed="' +
          (C.attackPosition === p[0]) +
          '"' +
          (p[2] ? '' : ' disabled title="' + esc(t('attackShare.positionLater')) + '"') +
          '>' +
          p[1] +
          '</button>'
        );
      }).join('') +
      '</div>'
    );
  }
  // Player, score line and period in one card (spec -01, -03).
  function identity(list, player, m) {
    var match = C.data.match,
      sc = P.scoreNow(),
      ss = P.setSummary(match, C.data.rallies),
      cur = P.currentState(match, C.data.rallies, currentSet()),
      onCourt =
        cur.court &&
        Object.keys(cur.court).some(function (k) {
          return String(cur.court[k]) === String(player.number);
        });
    return (
      '<section class="coach-card at-identity"><p class="at-score">' +
      esc(match.team.name || t('coach.us')) +
      ' <strong>' +
      sc.a +
      ' – ' +
      sc.b +
      '</strong> ' +
      esc(match.opponent.name || t('coach.opponent')) +
      ' · ' +
      esc(
        t('attackShare.scoreSub', {
          set: currentSet(),
          a: ss.a,
          b: ss.b,
          team: cur.serving === 'A' ? match.team.name || t('coach.us') : match.opponent.name || t('coach.opponent'),
        })
      ) +
      '</p><div class="at-who"><strong class="at-name">#' +
      esc(player.number) +
      ' ' +
      esc(String(player.name || '').toUpperCase()) +
      ' <span class="at-badge role-' +
      esc(C.attackPosition) +
      '">' +
      esc(
        POSITIONS.filter(function (p) {
          return p[0] === C.attackPosition;
        })[0][1]
      ) +
      '</span></strong><span class="at-status">' +
      esc(
        (onCourt ? t('attackShare.onCourt') : t('attackShare.onBench')) +
          ' · ' +
          t('attackShare.rotationNow', { rotation: cur.rotation.toUpperCase() }) +
          ' · ' +
          t('attackShare.sample', { n: m.rallyCount })
      ) +
      '</span>' +
      (list.length > 1
        ? '<div class="at-players" role="group" aria-label="' +
          esc(t('coach.players')) +
          '">' +
          list
            .map(function (p) {
              return (
                '<button type="button" data-attack-player="' +
                esc(p.number) +
                '" class="' +
                (String(p.number) === String(C.attackPlayer) ? 'active' : '') +
                '">#' +
                esc(p.number) +
                '</button>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '</div><div class="at-controls">' +
      positionRow() +
      '<div class="coach-period at-period" role="group" aria-label="' +
      esc(t('coach.period')) +
      '"><button type="button" data-attack-period="set" class="' +
      (C.attackPeriod === 'set' ? 'active' : '') +
      '">' +
      esc(t('attackShare.periodSet')) +
      '</button><button type="button" data-attack-period="match" class="' +
      (C.attackPeriod === 'match' ? 'active' : '') +
      '">' +
      esc(t('attackShare.periodMatch')) +
      '</button></div></div></section>'
    );
  }
  // Capture coverage warning (spec -28), shown only when the capture seems limited to decisive attacks.
  function coverageNote(m) {
    var c = m.coverage;
    if (!c.partial) return '';
    return (
      '<p class="at-coverage" role="note"><b aria-hidden="true">⚠</b> ' +
      esc(t('attackShare.coveragePartial', { n: c.inPlay, d: c.team, p: Math.round(c.ratio * 100) })) +
      '</p>'
    );
  }
  function arrow(trend) {
    if (!trend) return '';
    var label = {
      up: t('attackShare.trendUp'),
      down: t('attackShare.trendDown'),
      stable: t('attackShare.trendStable'),
    }[trend];
    return (
      ' <span class="at-trend ' +
      trend +
      '" role="img" aria-label="' +
      esc(label) +
      '">' +
      { up: '↑', down: '↓', stable: '→' }[trend] +
      '</span>'
    );
  }
  // One card: whole-period value in large, recent value with its trend, reference line (spec -05 to -07, -22, -26).
  function card(cls, title, value, count, recentValue, recentSub, trend, small, reference) {
    return (
      '<article class="coach-card at-kpi ' +
      cls +
      '"><h3>' +
      esc(title) +
      '</h3><div class="at-value' +
      (value === 'NA' ? ' na' : '') +
      '">' +
      value +
      '</div><p class="at-count">' +
      esc(count) +
      '</p><p class="at-recent-line">' +
      esc(t('attackShare.recentLabel')) +
      ' <strong>' +
      recentValue +
      '</strong>' +
      arrow(trend) +
      ' <span>' +
      esc(recentSub) +
      '</span>' +
      (small ? ' <b class="at-caution">' + esc(t('attackShare.smallSample')) + '</b>' : '') +
      '</p><p class="at-reference">' +
      esc(reference) +
      '</p></article>'
    );
  }
  function kpis(m) {
    var o = m.overall,
      r = m.recent,
      tr = m.trends,
      shareRecent = r.collecting ? '—' : A.pctText(r.share),
      shareSub = r.collecting
        ? t('attackShare.collecting', { n: r.team, d: A.CONFIG.recentAttacks })
        : t('attackShare.recentShareSub', { n: r.attempts, d: A.CONFIG.recentAttacks }),
      attemptsSub = t('attackShare.recentAttemptsSub', { k: r.effAttempts }),
      small = r.effAttempts > 0 && r.small;
    return (
      '<section class="at-kpis">' +
      card(
        'share',
        t('attackShare.share'),
        A.pctText(o.share),
        t('attackShare.shareSub', { n: o.attempts, d: o.team }),
        shareRecent,
        shareSub,
        tr.share,
        false,
        t('attackShare.whileOnCourt')
      ) +
      card(
        'eff',
        t('attackShare.efficiency'),
        A.pctText(o.efficiency, true),
        t('attackShare.effSub', { k: o.kills, e: o.errors, b: o.blocked, n: o.attempts }),
        A.pctText(r.efficiency, true),
        attemptsSub,
        tr.efficiency,
        small,
        t('attackShare.reference', {
          others: A.pctText(o.othersEfficiency, true),
          n: o.others,
          team: A.pctText(o.teamEfficiency, true),
        })
      ) +
      card(
        'kill',
        t('attackShare.killPct'),
        A.pctText(o.killPct),
        t('attackShare.killSub', { k: o.kills, n: o.attempts }),
        A.pctText(r.killPct),
        attemptsSub,
        tr.killPct,
        small,
        t('attackShare.reference', {
          others: A.pctText(o.othersKillPct),
          n: o.others,
          team: A.pctText(o.teamKillPct),
        })
      ) +
      '</section>'
    );
  }
  function shareBar(x) {
    var w = x.share == null ? 0 : x.share * 100;
    return (
      '<div class="at-track share' +
      (x.share == null ? ' na' : '') +
      '" aria-hidden="true"><i style="width:' +
      w.toFixed(1) +
      '%"></i></div>'
    );
  }
  function effBar(x) {
    var v = x.efficiency,
      w = v == null ? 0 : Math.min(1, Math.abs(v)) * 50;
    return (
      '<div class="at-track eff' +
      (v == null ? ' na' : '') +
      '" aria-hidden="true"><b class="at-zero"></b><i style="' +
      (v != null && v < 0 ? 'right:50%' : 'left:50%') +
      ';width:' +
      w.toFixed(1) +
      '%"></i></div>'
    );
  }
  // P1–P6 with numbers next to the bars (spec -08, -09, -23).
  function rotationTable(m) {
    var curNo = liveRotation();
    var h =
      '<section class="coach-card at-rotations"><h2>' +
      esc(t('attackShare.byRotation')) +
      '</h2><div class="at-rot-head" aria-hidden="true"><span>' +
      esc(t('attackShare.colRotation')) +
      '</span><span>' +
      esc(t('attackShare.colCounts')) +
      '</span><span>' +
      esc(t('attackShare.share')) +
      '</span><span></span><span>' +
      esc(t('attackShare.effShort')) +
      '</span><span></span><span></span></div>' +
      m.byRotation
        .map(function (x) {
          var live = x.rotation === curNo;
          return (
            '<button type="button" class="at-rot' +
            (live ? ' live' : '') +
            (x.small ? ' small' : '') +
            (C.attackRotation === x.rotation ? ' open' : '') +
            '" data-attack-rot="' +
            x.rotation +
            '" aria-expanded="' +
            (C.attackRotation === x.rotation) +
            '" aria-label="' +
            esc(
              t('attackShare.rowLabel', {
                rotation: x.rotation,
                n: x.attempts,
                d: x.team,
                share: A.pctText(x.share),
                eff: A.pctText(x.efficiency, true),
              }) + (x.small ? ' · ' + t('attackShare.smallSample') : '')
            ) +
            '"><span class="at-rot-name">P' +
            x.rotation +
            '</span><span class="at-rot-counts">' +
            x.attempts +
            ' / ' +
            x.team +
            (x.small ? ' <abbr title="' + esc(t('attackShare.smallSample')) + '">⚠</abbr>' : '') +
            '</span>' +
            shareBar(x) +
            '<span class="at-rot-value share">' +
            (x.share == null ? '–' : A.pctText(x.share)) +
            '</span>' +
            effBar(x) +
            '<span class="at-rot-value eff">' +
            (x.efficiency == null ? '–' : A.pctText(x.efficiency, true)) +
            '</span>' +
            (live ? '<span class="at-live">LIVE</span>' : '<span></span>') +
            '</button>'
          );
        })
        .join('');
    var open = m.byRotation.filter(function (x) {
      return x.rotation === C.attackRotation;
    })[0];
    if (open)
      h +=
        '<div class="at-rot-detail" aria-live="polite"><strong>P' +
        open.rotation +
        '</strong> · ' +
        esc(
          t('attackShare.rotationDetail', {
            n: open.attempts,
            d: open.team,
            k: open.kills,
            e: open.errors,
            b: open.blocked,
            p: open.inPlay,
            share: A.pctText(open.share),
            eff: A.pctText(open.efficiency, true),
          })
        ) +
        '</div>';
    if (m.unknownRotation)
      h += '<p class="at-small-note">' + esc(t('attackShare.unknownRotation', { n: m.unknownRotation.team })) + '</p>';
    h += '<p class="at-small-note">' + esc(t('attackShare.tapRotation')) + '</p></section>';
    return h;
  }
  function splitRow(label, x) {
    return (
      '<tr><th scope="row">' +
      esc(label) +
      '</th><td>' +
      x.attempts +
      ' / ' +
      x.team +
      '</td><td class="share">' +
      A.pctText(x.share) +
      '</td><td class="eff">' +
      A.pctText(x.efficiency, true) +
      '</td><td class="kill">' +
      A.pctText(x.killPct) +
      '</td><td class="ref">' +
      A.pctText(x.othersEfficiency, true) +
      '</td></tr>'
    );
  }
  function splitTable(title, rows) {
    return (
      '<section class="coach-card at-split"><h2>' +
      esc(title) +
      '</h2><table><thead><tr><th></th><th scope="col">' +
      esc(t('attackShare.colCounts')) +
      '</th><th scope="col">' +
      esc(t('attackShare.share')) +
      '</th><th scope="col">' +
      esc(t('attackShare.effShort')) +
      '</th><th scope="col">' +
      esc(t('attackShare.killPct')) +
      '</th><th scope="col">' +
      esc(t('attackShare.colOthers')) +
      '</th></tr></thead><tbody>' +
      rows.join('') +
      '</tbody></table></section>'
    );
  }
  function phaseTable(m) {
    return splitTable(t('attackShare.phaseTitle'), [
      splitRow(t('attackShare.phaseSideOut'), m.byPhase.sideOut),
      splitRow(t('attackShare.phaseTransition'), m.byPhase.transition),
    ]);
  }
  function setTable(m) {
    if (C.attackPeriod !== 'match' || m.bySet.length < 2) return '';
    return splitTable(
      t('attackShare.setsTitle'),
      m.bySet.map(function (x) {
        return splitRow(t('attackShare.setRow', { set: x.set }), x);
      })
    );
  }

  // ------------------------------------------------------------------ analysis: rolling chart
  var W = 640,
    H = 240,
    L = 40,
    R = 12,
    T = 14,
    B = 26,
    BAND = 22;
  function geo(m) {
    var n = Math.max(1, m.rallyCount),
      w = W - L - R,
      h = H - T - B - BAND,
      ax = A.axis(m.series);
    return {
      axis: ax,
      x: function (i) {
        return +(L + ((i - 1) * w) / Math.max(1, n - 1)).toFixed(2);
      },
      y: function (v) {
        return +(T + ((ax.max - v) * h) / (ax.max - ax.min)).toFixed(2);
      },
      bandY: T + h + 6,
      w: w,
      n: n,
    };
  }
  function polyline(m, g, key, fullKey) {
    var parts = [],
      cur = null,
      prev = null;
    m.series.forEach(function (p) {
      if (p[key] == null) return;
      var pt = g.x(p.index) + ',' + g.y(p[key]),
        partial = fullKey ? !p[fullKey] : false;
      if (!cur || cur.partial !== partial) {
        cur = { partial: partial, pts: prev ? [prev] : [] };
        parts.push(cur);
      }
      cur.pts.push(pt);
      prev = pt;
    });
    return parts.map(function (x) {
      return { partial: x.partial, pts: x.pts.join(' ') };
    });
  }
  function chart(m) {
    var g = geo(m),
      h =
        '<svg class="at-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(chartSummary(m)) + '">';
    g.axis.ticks.forEach(function (v) {
      h +=
        '<line class="at-grid' +
        (v === 0 ? ' zero' : '') +
        '" x1="' +
        L +
        '" x2="' +
        (W - R) +
        '" y1="' +
        g.y(v) +
        '" y2="' +
        g.y(v) +
        '"/><text class="at-axis" x="' +
        (L - 6) +
        '" y="' +
        (g.y(v) + 4) +
        '" text-anchor="end">' +
        (v > 0 ? '+' : '') +
        Math.round(v * 100) +
        '</text>';
    });
    // Set separators (match period).
    m.sets.slice(1).forEach(function (s) {
      var x = g.x(s.start) - g.w / g.n / 2;
      h +=
        '<line class="at-set-sep" x1="' +
        x +
        '" x2="' +
        x +
        '" y1="' +
        T +
        '" y2="' +
        (g.bandY + BAND - 6) +
        '"/><text class="at-axis" x="' +
        (x + 3) +
        '" y="' +
        (T + 10) +
        '">S' +
        s.set +
        '</text>';
    });
    // Cumulative values in thin grey, rolling values on top (faded while the window is not full), spec -10.
    polyline(m, g, 'share').forEach(function (x) {
      h += '<polyline class="at-line cum share" points="' + x.pts + '"/>';
    });
    polyline(m, g, 'efficiency').forEach(function (x) {
      h += '<polyline class="at-line cum eff" points="' + x.pts + '"/>';
    });
    polyline(m, g, 'rollShare', 'rollShareFull').forEach(function (x) {
      h += '<polyline class="at-line share' + (x.partial ? ' partial' : '') + '" points="' + x.pts + '"/>';
    });
    polyline(m, g, 'rollEfficiency', 'rollEfficiencyFull').forEach(function (x) {
      h += '<polyline class="at-line eff' + (x.partial ? ' partial' : '') + '" points="' + x.pts + '"/>';
    });
    // Rotation band, on the same rally scale as the plot; the last block is blue only when it is the rotation on
    // court now (after a side-out the team has rotated).
    var lastSpan = m.spans.length ? m.spans[m.spans.length - 1] : null,
      curRot = lastSpan && lastSpan.rotation === liveRotation() ? lastSpan : null;
    m.spans.forEach(function (s) {
      var x1 = g.x(s.start) - (s.start === 1 ? 0 : g.w / g.n / 2),
        x2 = g.x(s.end) + (s.end === m.rallyCount ? 0 : g.w / g.n / 2);
      if (m.rallyCount === 1) {
        x1 = L;
        x2 = W - R;
      }
      h +=
        '<g class="at-span' +
        (s === curRot ? ' current' : '') +
        '"><rect x="' +
        x1 +
        '" y="' +
        g.bandY +
        '" width="' +
        Math.max(1, x2 - x1) +
        '" height="' +
        (BAND - 8) +
        '"><title>' +
        esc(t('attackShare.spanTitle', { rotation: s.rotation || '?', start: s.start, end: s.end })) +
        '</title></rect>' +
        (x2 - x1 > 18
          ? '<text x="' +
            (x1 + x2) / 2 +
            '" y="' +
            (g.bandY + 11) +
            '" text-anchor="middle">P' +
            (s.rotation || '?') +
            '</text>'
          : '') +
        '</g>';
    });
    var ticks = [1],
      step = m.rallyCount > 40 ? 10 : 5;
    for (var i = step; i < m.rallyCount; i += step) if (m.rallyCount - i >= step / 2) ticks.push(i);
    if (m.rallyCount > 1) ticks.push(m.rallyCount);
    ticks.forEach(function (i) {
      h += '<text class="at-axis" x="' + g.x(i) + '" y="' + (H - 4) + '" text-anchor="middle">' + i + '</text>';
    });
    h += '<line class="at-cursor" data-at-cursor x1="0" x2="0" y1="' + T + '" y2="' + (g.bandY - 4) + '"/></svg>';
    return h;
  }
  function chartSummary(m) {
    var end = m.series[m.series.length - 1];
    if (!end) return t('attackShare.chartEmpty');
    return t('attackShare.chartSummary', {
      n: end.index,
      share: A.pctText(end.rollShare),
      eff: A.pctText(end.rollEfficiency, true),
      cumShare: A.pctText(end.share),
      cumEff: A.pctText(end.efficiency, true),
    });
  }
  function pointText(m, i) {
    var p = m.series[i - 1];
    if (!p) return '';
    return t('attackShare.point', {
      n: p.index,
      share: A.pctText(p.rollShare),
      eff: A.pctText(p.rollEfficiency, true),
      cumShare: A.pctText(p.share),
      cumEff: A.pctText(p.efficiency, true),
      rotation: p.rotation ? 'P' + p.rotation : 'P?',
      us: p.scoreUs,
      opp: p.scoreOpp,
      set: p.set,
    });
  }
  function placeCursor(m, i) {
    var g = geo(m),
      line = content.querySelector('[data-at-cursor]'),
      out = content.querySelector('[data-at-point]');
    if (line) {
      line.setAttribute('x1', g.x(i));
      line.setAttribute('x2', g.x(i));
    }
    if (out) out.textContent = pointText(m, i);
  }
  function chartCard(m) {
    var end = m.series[m.series.length - 1];
    if (!m.rallyCount)
      return (
        '<section class="coach-card at-chart-card"><h2>' +
        esc(t('attackShare.chartTitle')) +
        '</h2><p class="coach-empty">' +
        esc(t('attackShare.chartEmpty')) +
        '</p></section>'
      );
    return (
      '<section class="coach-card at-chart-card"><div class="at-chart-head"><div><h2>' +
      esc(t('attackShare.chartTitle')) +
      '</h2><p class="at-small-note">' +
      esc(t('attackShare.rollingSub', { n: A.CONFIG.recentAttacks, k: A.CONFIG.recentAttempts })) +
      '</p></div><p class="at-end">' +
      esc(t('attackShare.endRolling', { share: A.pctText(end.rollShare), eff: A.pctText(end.rollEfficiency, true) })) +
      '<small>' +
      esc(
        t('attackShare.endCumulative', {
          share: A.pctText(end.share),
          eff: A.pctText(end.efficiency, true),
          n: end.index,
        })
      ) +
      '</small></p></div><p class="at-series"><span class="share">' +
      esc(t('attackShare.legendShare', { n: A.CONFIG.recentAttacks })) +
      '</span><span class="eff">' +
      esc(t('attackShare.legendEff', { n: A.CONFIG.recentAttempts })) +
      '</span><span class="cum">' +
      esc(t('attackShare.legendCum')) +
      '</span></p>' +
      chart(m) +
      '<label class="at-scrub"><span>Rally</span><input type="range" min="1" max="' +
      m.rallyCount +
      '" step="1" value="' +
      C.attackCursor +
      '" data-attack-scrub aria-label="' +
      esc(t('attackShare.scrubLabel')) +
      '"></label><p class="at-point" data-at-point aria-live="polite"></p><p class="at-small-note">' +
      esc(t('attackShare.chartCaption')) +
      '</p></section>'
    );
  }
  var TOKEN = { KILL: 'kill', ERROR: 'error', BLOCKED: 'blocked', IN_PLAY: 'inplay' };
  function lastAttacks(m) {
    return (
      '<section class="coach-card at-last"><h2>' +
      esc(t('attackShare.lastTitle', { n: A.CONFIG.lastAttacks })) +
      '</h2><ol class="at-tokens">' +
      (m.lastAttacks.length
        ? m.lastAttacks
            .map(function (o) {
              var label = {
                KILL: t('attackShare.kill'),
                ERROR: t('attackShare.error'),
                BLOCKED: t('attackShare.blocked'),
                IN_PLAY: t('attackShare.inPlay'),
              }[o];
              return '<li class="' + TOKEN[o] + '">' + esc(label) + '</li>';
            })
            .join('')
        : '<li class="none">' + esc(t('attackShare.noAttack')) + '</li>') +
      '</ol></section>'
    );
  }
  // Formulas behind an « ⓘ » (spec -16).
  function formulas() {
    return (
      '<details class="at-info"><summary>ⓘ ' +
      esc(t('attackShare.formulasTitle')) +
      '</summary><p>' +
      esc(t('attackShare.formulaShare')) +
      '</p><p>' +
      esc(t('attackShare.formulaEff')) +
      '</p><p>' +
      esc(t('attackShare.formulaKill')) +
      '</p><p>' +
      esc(t('attackShare.formulaBlocked')) +
      '</p><p>' +
      esc(t('attackShare.formulaRecent', { n: A.CONFIG.recentAttacks, k: A.CONFIG.recentAttempts })) +
      '</p></details>'
    );
  }

  // ------------------------------------------------------------------ view
  function renderAttack() {
    if (!C.attackPeriod) C.attackPeriod = 'set';
    var list = resolveSelection();
    var h =
      '<div class="at-head"><button type="button" class="at-back" data-attack-back aria-label="' +
      esc(t('coach.backToPlayers').replace('‹ ', '')) +
      '">‹ ' +
      esc(t('coach.players')) +
      '</button><h1 class="coach-title at-title" tabindex="-1">' +
      esc(t('attackShare.title')) +
      '<span class="dot">.</span></h1></div>';
    if (!C.attackPlayer) {
      content.innerHTML =
        h +
        positionRow() +
        '<div class="coach-empty">' +
        esc(t('attackShare.noPlayer')) +
        '</div>' +
        P.footer(t('coach.reference', { n: '05' }));
      return;
    }
    var player = P.playerInfo(C.data.match, C.attackPlayer),
      m = A.build({ rallies: modelRallies(), playerId: String(C.attackPlayer) });
    if (C.attackCursor == null || C.attackCursor > m.rallyCount || C.attackCursor < 1) C.attackCursor = m.rallyCount;
    P.attackModel = m;
    h +=
      identity(list, player, m) +
      coverageNote(m) +
      kpis(m) +
      '<div class="at-main">' +
      rotationTable(m) +
      phaseTable(m) +
      '</div><h2 class="at-section-title">' +
      esc(t('attackShare.analysisTitle')) +
      '</h2>' +
      chartCard(m) +
      setTable(m) +
      lastAttacks(m) +
      formulas() +
      P.footer(t('coach.reference', { n: '05' }));
    content.innerHTML = h;
    if (m.rallyCount) placeCursor(m, C.attackCursor);
  }
  function scrub(value) {
    var m = P.attackModel;
    if (!m || !m.rallyCount) return;
    C.attackCursor = Math.max(1, Math.min(m.rallyCount, +value || 1));
    placeCursor(m, C.attackCursor);
  }

  P.renderAttack = renderAttack;
  // For the visual home screen (UI-COACH-HOME): the first OPP of the roster on the current set.
  P.attackHomeModel = function () {
    var list = playersOf('opp');
    if (!list.length) return null;
    return {
      player: list[0],
      model: A.build({ rallies: modelRallies('set'), playerId: String(list[0].number) }),
    };
  };
  P.attackScrub = scrub;
})();
