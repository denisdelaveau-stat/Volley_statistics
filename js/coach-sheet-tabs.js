/* Volley Live Coach UI — tabs of the player sheet: « Impact », « Attaque » (OPP, OH, MB) and « Match »
   (spec docs/specs/UI-PLAYER-CARD.md 4.16, -61, -63 to -65, -139 to -158; step 5).
   « Impact »: the score-gap chart of VolleyScoreGap with the player's rallies overlaid, his Rallye Matrix row under it,
   a cursor and a detail line. « Attaque »: the rows of the former « Part & efficacité » page (VolleyAttackShare), the
   panels « Attaque par zone » and « Attaque sous pression ». « Match »: per set, substitutions, actions. A tab never repeats a figure of the tiers (-139).
   Spec: docs/specs/UI-PLAYER-CARD.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts,
    V = window.VolleyPlayer,
    U = window.VolleyPlayerUI,
    G = window.VolleyScoreGap;
  if (!P || !V || !U || !G) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content;
  C.sheetTab = null;
  C.sheetCursor = null;
  C.sheetRotation = null;
  var ATTACKERS = ['opp', 'oh', 'mb'];
  // Legend of the chart (the player's impact, -142) and of the matrix row under it (UI-COACH-MATRIX-04).
  var CURVE_KEY = {
    point: 'player.impact.point',
    fault: 'player.impact.fault',
    attack: 'player.impact.attack',
  };
  var STATE_KEY = {
    point: 'player.impact.point',
    fault: 'player.impact.fault',
    touch: 'player.impact.touch',
    idle: 'player.impact.idle',
  };

  function render() {
    return P.render.apply(this, arguments);
  }
  // The three parts of the sheet below the indicators, always open, in this order (product owner, 2026-12-09):
  // « Attaque » (attackers only), « Impact », « Match ». There are no tab buttons.
  function sectionsFor(p) {
    var list = [];
    if (ATTACKERS.indexOf(P.normalizedRole(p.position)) >= 0) list.push('attack');
    list.push('impact', 'match');
    return list;
  }
  function scopeLabel() {
    if (C.sheetScope === 'match') return t('player.period.match');
    if (C.sheetScope === 'last10') return t('player.period.last10');
    return t('player.period.set', { set: P.sheetSetNumber() });
  }

  // ------------------------------------------------------------------ « Impact » (-140 to -150)
  function setsWithRallies() {
    var sets = {};
    C.data.rallies.forEach(function (r) {
      sets[r.set] = true;
    });
    return Object.keys(sets)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      });
  }
  // The sets drawn by the period (-145): the set in progress, every set (« MATCH »), or the set of the latest rally
  // with the rallies outside the latest 10 faded (« 10 DERNIERS »).
  function impactSets() {
    var all = setsWithRallies(),
      cur = P.sheetSetNumber();
    if (C.sheetScope === 'match') return all;
    if (C.sheetScope === 'last10') {
      var last = C.data.rallies[C.data.rallies.length - 1];
      return last ? [last.set] : [];
    }
    return all.indexOf(cur) >= 0 ? [cur] : all.slice(-1);
  }
  function chartModel(number, setNo) {
    var rr = C.data.rallies.filter(function (r) {
        return r.set === setNo;
      }),
      stats = V.stats(C.data, number, { kind: 'set', set: setNo }),
      last10 = C.data.rallies.slice(-10),
      m = {
        set: setNo,
        rallies: rr,
        gap: [0],
        scores: [{ us: 0, opp: 0 }],
        rallyCount: rr.length,
        states: [null],
        impact: [null],
        faded: [false],
      };
    rr.forEach(function (r, i) {
      m.gap.push((+r.scoreA || 0) - (+r.scoreB || 0));
      m.scores.push({ us: +r.scoreA || 0, opp: +r.scoreB || 0 });
      m.states.push((stats.rallies[i] || {}).state || 'off');
      m.impact.push((stats.rallies[i] || {}).impact || null);
      m.faded.push(C.sheetScope === 'last10' && last10.indexOf(r) < 0);
    });
    return m;
  }
  // One legend line: its title, then the states present in the period (-144).
  function legend(titleKey, order, present, keys, cls) {
    var items = order.filter(function (s) {
      return present[s];
    });
    if (!items.length) return '';
    return (
      '<ul class="sg-legend ' +
      cls +
      '"><li class="sg-legend-title">' +
      esc(t(titleKey)) +
      '</li>' +
      items
        .map(function (s) {
          return '<li><i class="sg-key s-' + s + '" aria-hidden="true"></i>' + esc(t(keys[s])) + '</li>';
        })
        .join('') +
      '</ul>'
    );
  }
  function cursorList(models) {
    var list = [];
    models.forEach(function (m, c) {
      for (var i = 1; i <= m.rallyCount; i++) list.push({ chart: c, i: i });
    });
    return list;
  }
  // « Money time »: the last 5 points of the set, from the end of the rally where a team reaches 20 (10 in the
  // deciding set) to the end of the set.
  function moneyTime(m) {
    var from = 0,
      start = (m.set === 5 ? 15 : 25) - 5;
    m.scores.forEach(function (x, i) {
      if (!from && i > 0 && Math.max(x.us, x.opp) >= start) from = i;
    });
    return from ? { from: from + 1, label: t('player.impact.moneyTime') } : null;
  }
  function impactTab(p) {
    if (!C.data.rallies || !C.data.rallies.length)
      return '<p class="sheet-unavailable">' + esc(t('player.impact.noRallies')) + '</p>';
    var models = impactSets().map(function (n) {
        return chartModel(p.number, n);
      }),
      list = cursorList(models),
      stacked = models.length > 1,
      present = {},
      curve = {};
    P.sheetImpact = { models: models, list: list, number: p.number };
    if (C.sheetCursor == null || C.sheetCursor >= list.length) C.sheetCursor = list.length - 1;
    models.forEach(function (m) {
      m.states.forEach(function (s) {
        if (STATE_KEY[s]) present[s] = true;
      });
      m.impact.forEach(function (s) {
        if (CURVE_KEY[s]) curve[s] = true;
      });
    });
    var h =
      '<header class="sheet-tab-head"><h3>' +
      esc(t('player.impact.title')) +
      '</h3><p>' +
      esc(
        t('player.impact.sub', {
          period: scopeLabel(),
          number: p.number,
          name: String(p.name || '').toUpperCase(),
        })
      ) +
      '</p></header>';
    models.forEach(function (m, c) {
      h +=
        '<div class="sg-block" data-sg-chart="' +
        c +
        '">' +
        (stacked ? '<h4>' + esc(t('player.impact.setTitle', { set: m.set })) + '</h4>' : '') +
        G.svg(m, {
          mode: 'player',
          className: 'ss-chart sg-chart' + (stacked ? ' stacked' : ''),
          height: stacked ? 140 : 214,
          states: m.impact,
          faded: m.faded,
          label: t('player.impact.chartLabel', { set: m.set, number: p.number }),
          cursor: { line: 'data-sg-cursor-line="' + c + '"', dot: 'data-sg-cursor-dot="' + c + '"' },
          money: moneyTime(m),
        }) +
        G.cells(m, m.states, {
          faded: m.faded,
          height: stacked ? 140 : 214,
          label: t('player.impact.cellsLabel', { number: p.number }),
        }) +
        '</div>';
    });
    h +=
      legend('player.impact.legendCurve', ['point', 'fault', 'attack'], curve, CURVE_KEY, 'sg-legend-curve') +
      legend('player.impact.legendRow', ['point', 'fault', 'touch', 'idle'], present, STATE_KEY, 'sg-legend-row') +
      '<div class="sg-controls"><button type="button" data-sheet-cursor="-1" aria-label="' +
      esc(t('player.impact.prev')) +
      '">‹</button><input type="range" min="0" max="' +
      Math.max(0, list.length - 1) +
      '" step="1" value="' +
      C.sheetCursor +
      '" data-sheet-scrub aria-label="' +
      esc(t('player.impact.scrub')) +
      '"><button type="button" data-sheet-cursor="1" aria-label="' +
      esc(t('player.impact.next')) +
      '">›</button></div><p class="sg-detail" data-sheet-detail aria-live="polite"></p>';
    return h;
  }
  // The run of won (or lost) rallies the rally under the cursor belongs to (-147).
  function runOf(m, i) {
    var won = m.rallies[i - 1].winner === 'team1',
      a = i,
      b = i;
    while (a > 1 && (m.rallies[a - 2].winner === 'team1') === won) a--;
    while (b < m.rallyCount && (m.rallies[b].winner === 'team1') === won) b++;
    return { won: won, from: a, to: b, n: b - a + 1 };
  }
  function detailText(m, i, number) {
    var r = m.rallies[i - 1],
      run = runOf(m, i),
      mine = (r.actions || []).filter(function (e) {
        return P.ownEvent(e) && String(e.player) === String(number);
      }),
      parts = [
        t('player.impact.rally', {
          n: i,
          rotation: r.rotationLabel || String(r.rotation || '').toUpperCase(),
          score: (+r.scoreA || 0) + '–' + (+r.scoreB || 0),
        }),
      ];
    if (run.n > 1) parts.push(t(run.won ? 'player.impact.runWon' : 'player.impact.runLost', run));
    parts.push(
      mine.length
        ? '#' +
            number +
            ' : ' +
            mine
              .map(function (e) {
                return P.actionLabel ? P.actionLabel(e) : e.action;
              })
              .join(' · ')
        : t('player.impact.noAction', { number: number })
    );
    return parts.join(' · ');
  }
  function placeCursor() {
    var s = P.sheetImpact;
    if (!s || !s.list.length) return;
    var at = s.list[Math.max(0, Math.min(s.list.length - 1, C.sheetCursor))],
      m = s.models[at.chart];
    s.models.forEach(function (model, c) {
      var g = G.geometry(model, { height: s.models.length > 1 ? 140 : 214 }),
        line = content.querySelector('[data-sg-cursor-line="' + c + '"]'),
        dot = content.querySelector('[data-sg-cursor-dot="' + c + '"]'),
        on = c === at.chart;
      if (line) {
        line.setAttribute('x1', on ? g.x(at.i) : -10);
        line.setAttribute('x2', on ? g.x(at.i) : -10);
        line.style.visibility = on ? 'visible' : 'hidden';
      }
      if (dot) {
        dot.setAttribute('cx', on ? g.x(at.i) : -10);
        dot.setAttribute('cy', g.y(on ? model.gap[at.i] : 0));
        dot.style.visibility = on ? 'visible' : 'hidden';
      }
    });
    var detail = content.querySelector('[data-sheet-detail]'),
      scrub = content.querySelector('[data-sheet-scrub]');
    if (detail) detail.textContent = detailText(m, at.i, s.number);
    if (scrub) scrub.value = C.sheetCursor;
  }
  function moveCursor(index) {
    var s = P.sheetImpact;
    if (!s || !s.list.length) return;
    C.sheetCursor = Math.max(0, Math.min(s.list.length - 1, index));
    placeCursor();
  }
  // A tap or a drag on a chart moves the cursor to the nearest rally (-146).
  function cursorFromPointer(event) {
    var block = event.target.closest && event.target.closest('[data-sg-chart]'),
      s = P.sheetImpact;
    if (!block || !s) return;
    var svg = block.querySelector('svg.sg-chart'),
      c = +block.dataset.sgChart,
      m = s.models[c],
      box = svg.getBoundingClientRect(),
      x = ((event.clientX - box.left) / box.width) * G.W,
      g = G.geometry(m),
      best = 1,
      dist = Infinity;
    for (var i = 1; i <= m.rallyCount; i++) {
      var d = Math.abs(g.x(i) - x);
      if (d < dist) {
        dist = d;
        best = i;
      }
    }
    var index = s.list.findIndex(function (x2) {
      return x2.chart === c && x2.i === best;
    });
    if (index >= 0) moveCursor(index);
  }

  // ------------------------------------------------------------------ « Attaque » (-151 to -158)
  function attackModel(s) {
    return s.attackShare;
  }
  function liveRotation() {
    // The rotation in progress is marked only when the period contains the set in progress.
    if (C.sheetScope === 'set' && P.sheetSetNumber() !== (+C.data.match.currentSet || 1)) return null;
    var cur = P.currentState(C.data.match, C.data.rallies, +C.data.match.currentSet || 1);
    return +String(cur.rotation || '').replace(/\D/g, '') || null;
  }
  // « Impact par rotation » (-161, -168; product owner, 2026-12-10, variant C): a radar of six axes, P1 at the top and
  // clockwise. The polygon is the net efficiency, from −100 % at the centre to +100 %, with the ring 0 dashed; the end
  // of each axis shows its value and the share of the attacks as a bar. A tap on an axis fills the table below.
  var RADAR = { cx: 320, cy: 222, r: 132 };
  function point(i, radius) {
    var a = ((-90 + i * 60) * Math.PI) / 180;
    return [+(RADAR.cx + radius * Math.cos(a)).toFixed(1), +(RADAR.cy + radius * Math.sin(a)).toFixed(1)];
  }
  function ring(radius) {
    return [0, 1, 2, 3, 4, 5]
      .map(function (i) {
        return point(i, radius).join(',');
      })
      .join(' ');
  }
  // Green from 0 %, red below, grey under 3 attempts or without an attempt.
  function toneOf(x) {
    return x.small || x.efficiency == null ? 'muted' : x.efficiency < 0 ? 'neg' : 'pos';
  }
  function effRadius(x) {
    var v = x.efficiency == null ? 0 : Math.max(-1, Math.min(1, x.efficiency));
    return (RADAR.r * (v + 1)) / 2;
  }
  function svgText(x, y, cls, text) {
    return '<text x="' + x + '" y="' + y + '" class="' + cls + '">' + esc(text) + '</text>';
  }
  function radarAxis(x, i, selected, live) {
    var A = window.VolleyAttackShare,
      at = point(i, RADAR.r + 60),
      left = at[0] - 50,
      share = x.share == null ? '–' : A.pctText(x.share),
      eff = x.efficiency == null ? '–' : A.pctText(x.efficiency, true);
    return (
      '<g class="at-axis' +
      (selected ? ' sel' : '') +
      (live ? ' live' : '') +
      (x.small ? ' small' : '') +
      '" data-sheet-rot="' +
      x.rotation +
      '" tabindex="0" role="button" aria-pressed="' +
      selected +
      '" aria-label="' +
      esc(
        t('attackShare.rowLabel', { rotation: x.rotation, n: x.attempts, d: x.team, share: share, eff: eff }) +
          (x.small ? ' · ' + t('attackShare.smallSample') : '')
      ) +
      '"><rect class="at-axis-box" x="' +
      (at[0] - 56) +
      '" y="' +
      (at[1] - 30) +
      '" width="112" height="62" rx="10"/>' +
      svgText(at[0], at[1] - 14, 'at-axis-name', 'P' + x.rotation + (live ? ' · LIVE' : '')) +
      svgText(at[0], at[1] + 7, 'at-axis-eff ' + toneOf(x), eff) +
      '<rect class="at-axis-track" x="' +
      (at[0] - 50) +
      '" y="' +
      (at[1] + 17) +
      '" width="36" height="8" rx="4"/><rect class="at-axis-fill" x="' +
      (at[0] - 50) +
      '" y="' +
      (at[1] + 17) +
      '" width="' +
      (x.share == null ? 0 : (x.share * 36).toFixed(1)) +
      '" height="8" rx="4"/>' +
      svgText(at[0] + 20, at[1] + 26, 'at-axis-share', t('attackShare.axisShare', { p: share })) +
      '</g>'
    );
  }
  function radar(rows, selected, live) {
    var R = RADAR.r,
      h =
        '<svg class="at-radar" viewBox="94 0 452 448" role="group" aria-label="' +
        esc(t('attackShare.byRotation')) +
        '">';
    [
      [0.25, '−50'],
      [0.5, '0'],
      [0.75, '+50'],
      [1, '+100'],
    ].forEach(function (g) {
      h +=
        '<polygon class="at-ring' +
        (g[0] === 0.5 ? ' zero' : '') +
        '" points="' +
        ring(R * g[0]) +
        '"/>' +
        '<text class="at-scale" x="' +
        (RADAR.cx + 5) +
        '" y="' +
        (RADAR.cy - R * g[0] + 14) +
        '">' +
        g[1] +
        '</text>';
    });
    rows.forEach(function (x, i) {
      var end = point(i, R);
      h +=
        '<line class="at-spoke' +
        (x.rotation === selected ? ' sel' : '') +
        '" x1="' +
        RADAR.cx +
        '" y1="' +
        RADAR.cy +
        '" x2="' +
        end[0] +
        '" y2="' +
        end[1] +
        '"/>';
    });
    h +=
      '<polygon class="at-shape" points="' +
      rows
        .map(function (x, i) {
          return x.small || x.efficiency == null ? '' : point(i, effRadius(x)).join(',');
        })
        .filter(Boolean)
        .join(' ') +
      '"/>';
    rows.forEach(function (x, i) {
      if (x.efficiency == null) return;
      var at = point(i, effRadius(x));
      h +=
        '<circle class="at-dot ' +
        toneOf(x) +
        '" cx="' +
        at[0] +
        '" cy="' +
        at[1] +
        '" r="' +
        (x.rotation === selected ? 7 : 5) +
        '"/>';
    });
    // A tap anywhere around an axis selects its rotation.
    rows.forEach(function (x, i) {
      h +=
        '<polygon class="at-sector" data-sheet-rot="' +
        x.rotation +
        '" points="' +
        [
          [RADAR.cx, RADAR.cy].join(','),
          point(i - 0.5, R).join(','),
          point(i, R * 1.1).join(','),
          point(i + 0.5, R).join(','),
        ].join(' ') +
        '"/>';
    });
    rows.forEach(function (x, i) {
      h += radarAxis(x, i, x.rotation === selected, x.rotation === live);
    });
    return h + '</svg>';
  }
  function cells(tag, values, attrs) {
    return values
      .map(function (v, i) {
        return '<' + tag + ((attrs && attrs[i]) || '') + '>' + v + '</' + tag + '>';
      })
      .join('');
  }
  function rotationDetail(x, live) {
    var A = window.VolleyAttackShare,
      pct = function (v, signed) {
        return v == null ? '–' : A.pctText(v, signed);
      },
      gap = x.efficiency == null || x.othersEfficiency == null ? null : x.efficiency - x.othersEfficiency,
      points = gap == null ? 0 : Math.round(gap * 100);
    return (
      '<div class="at-rot-detail" aria-live="polite"><table><thead><tr>' +
      cells('th', [
        esc(t('attackShare.colRotation')),
        esc(t('attackShare.colCounts')),
        esc(t('attackShare.share')),
        esc(t('player.attack.netEffShort')),
        esc(t('attackShare.colPoints')),
        esc(t('attackShare.colErrors')),
        esc(t('attackShare.colBlocked')),
        esc(t('attackShare.colInPlay')),
      ]) +
      '</tr></thead><tbody><tr>' +
      cells(
        'td',
        [
          'P' + x.rotation + (x.rotation === live ? ' · LIVE' : ''),
          x.attempts + ' / ' + x.team,
          pct(x.share),
          pct(x.efficiency, true),
          x.kills,
          x.errors,
          x.blocked,
          x.inPlay,
        ],
        ['', '', ' class="share"', ' class="eff ' + toneOf(x) + '"']
      ) +
      '</tr></tbody></table><table><thead><tr>' +
      cells('th', [esc(t('attackShare.killPct')), esc(t('attackShare.colOthersEff')), esc(t('attackShare.colGap'))]) +
      '</tr></thead><tbody><tr>' +
      cells('td', [
        pct(x.killPct),
        pct(x.othersEfficiency, true),
        gap == null
          ? '–'
          : esc(t('attackShare.gapPoints', { n: (points > 0 ? '+' : points < 0 ? '−' : '') + Math.abs(points) })),
      ]) +
      '</tr></tbody></table>' +
      (x.small
        ? '<p class="at-small-note">' + esc(x.attempts ? t('attackShare.lowNote') : t('attackShare.noAttempt')) + '</p>'
        : '') +
      '</div>'
    );
  }
  function rotationRadar(m) {
    var live = liveRotation(),
      selected = C.sheetRotation || live || 1,
      h =
        '<section class="coach-card at-rotations"><h3>' +
        esc(t('attackShare.byRotation')) +
        '</h3><p class="at-radar-legend"><span><i class="eff"></i>' +
        esc(t('attackShare.legendEff')) +
        '</span><span><i class="share"></i>' +
        esc(t('attackShare.legendShare')) +
        '</span><span>' +
        esc(t('attackShare.tapRotation')) +
        '</span></p>' +
        radar(m.byRotation, selected, live) +
        rotationDetail(m.byRotation[selected - 1], live);
    if (m.unknownRotation)
      h += '<p class="at-small-note">' + esc(t('attackShare.unknownRotation', { n: m.unknownRotation.team })) + '</p>';
    return h + '</section>';
  }
  function splitRow(label, x) {
    var A = window.VolleyAttackShare;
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
      '<section class="coach-card at-split"><h3>' +
      esc(title) +
      '</h3><table><thead><tr><th></th><th scope="col">' +
      esc(t('attackShare.colCounts')) +
      '</th><th scope="col">' +
      esc(t('attackShare.share')) +
      '</th><th scope="col" title="' +
      esc(t('player.attack.netEfficiency')) +
      '">' +
      esc(t('player.attack.netEffShort')) +
      '</th><th scope="col">' +
      esc(t('attackShare.killPct')) +
      '</th><th scope="col">' +
      esc(t('attackShare.colOthers')) +
      '</th></tr></thead><tbody>' +
      rows.join('') +
      '</tbody></table></section>'
    );
  }
  function attackTab(p, s) {
    var m = attackModel(s);
    if (!m) return '<p class="sheet-unavailable">' + esc(t('player.attack.unavailable')) + '</p>';
    var c = m.coverage,
      h =
        // Partial capture (UI-COACH-OPP-28): the yellow note stays at the top of the tab.
        (c && c.partial
          ? '<p class="at-coverage" role="note"><b aria-hidden="true">⚠</b> ' +
            esc(t('attackShare.coveragePartial', { n: c.inPlay, d: c.team, p: Math.round(c.ratio * 100) })) +
            '</p>'
          : '') +
        '<div class="at-main">' +
        rotationRadar(m) +
        splitTable(t('attackShare.phaseTitle'), [
          splitRow(t('attackShare.phaseSideOut'), m.byPhase.sideOut),
          splitRow(t('attackShare.phaseTransition'), m.byPhase.transition),
        ]) +
        (C.sheetScope === 'match' && m.bySet.length > 1
          ? splitTable(
              t('attackShare.setsTitle'),
              m.bySet.map(function (x) {
                return splitRow(t('attackShare.setRow', { set: x.set }), x);
              })
            )
          : '') +
        '</div><div class="sheet-panels">' +
        U.attackZones([{ player: p, zones: s.zones, reason: s.reasons.zones }]) +
        U.attackPressure([{ player: p, pressure: s.pressure }]) +
        // No list of the 5 latest attacks (product owner, 2026-12-06): the latest results are in the K1 tile.
        '</div>';
    return h;
  }

  // ------------------------------------------------------------------ « Match » (-65): per set and substitutions; the
  // list of the player's actions is not shown (product owner, 2026-12-06).
  // « (n) » in gold after a figure: how many of them were in the money time of the set (-164).
  function moneyCount(x, n) {
    return x.moneyTime ? ' <span class="mt" title="' + esc(t('player.impact.moneyTime')) + '">(' + n + ')</span>' : '';
  }
  function matchTab(p, s) {
    var perSet = s.perSet.filter(function (x) {
        return x.actions;
      }),
      h =
        '<section class="coach-card sheet-match-sets"><h3>' +
        esc(t('player.match.perSet')) +
        '</h3><table><thead><tr><th scope="col">' +
        esc(t('player.match.colSet')) +
        '</th><th scope="col" class="num">' +
        esc(t('player.match.colActions')) +
        '</th><th scope="col" class="num">PTS</th><th scope="col" class="num">ERR</th><th scope="col" class="num">' +
        esc(t('player.match.colDelta')) +
        '</th></tr></thead><tbody>' +
        (perSet.length
          ? perSet
              .map(function (x) {
                return (
                  '<tr><th scope="row">' +
                  esc(t('player.period.set', { set: x.set })) +
                  '</th><td class="num">' +
                  x.actions +
                  '</td><td class="num">' +
                  x.points +
                  moneyCount(x, x.moneyPoints) +
                  '</td><td class="num">' +
                  x.errors +
                  moneyCount(x, x.moneyErrors) +
                  '</td><td class="num delta ' +
                  (x.points - x.errors > 0 ? 'plus' : x.points - x.errors < 0 ? 'minus' : '') +
                  '">' +
                  (x.points - x.errors > 0 ? '+' : x.points - x.errors < 0 ? '−' : '') +
                  Math.abs(x.points - x.errors) +
                  '</td></tr>'
                );
              })
              .join('')
          : '<tr><td colspan="5">–</td></tr>') +
        '</tbody></table><p class="sheet-match-note"><span class="mt">(n)</span> ' +
        esc(t('player.match.moneyNote')) +
        '</p></section><section class="coach-card sheet-match-subs"><h3>' +
        esc(t('player.match.substitutions')) +
        '</h3>' +
        (s.substitutions.length
          ? '<ul>' +
            s.substitutions
              .map(function (x) {
                var score = x.scoreA == null ? '' : ' · ' + x.scoreA + '–' + x.scoreB;
                return (
                  '<li>' +
                  esc(
                    t(x.entered ? 'player.match.subIn' : 'player.match.subOut', {
                      other: '#' + (x.entered ? x.out : x.in),
                      set: x.set,
                    }) + score
                  ) +
                  '</li>'
                );
              })
              .join('') +
            '</ul>'
          : '<p class="coach-muted">' + esc(t('player.match.noSubstitution')) + '</p>') +
        '</section>';
    return h;
  }

  // ------------------------------------------------------------------ tab bar and panel
  function sheetTabs(p, s) {
    return (
      '<div class="sheet-tabs">' +
      sectionsFor(p)
        .map(function (x) {
          var body = x === 'attack' ? attackTab(p, s) : x === 'match' ? matchTab(p, s) : impactTab(p);
          return (
            '<section class="sheet-tab-panel sheet-tab-' +
            x +
            '" id="sheetPanel-' +
            x +
            '" aria-labelledby="sheetPanelTitle-' +
            x +
            '"><h2 class="sheet-section-title" id="sheetPanelTitle-' +
            x +
            '">' +
            esc(t('player.tab.' + x)) +
            '</h2>' +
            body +
            '</section>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function afterRender() {
    placeCursor();
    // An entry point that asks for a part (-72, -73, -75) scrolls to it, once.
    if (C.sheetTab) {
      var at = content.querySelector('#sheetPanel-' + C.sheetTab);
      C.sheetTab = null;
      if (at && at.scrollIntoView) at.scrollIntoView({ block: 'start' });
    }
  }

  content.addEventListener('click', function (event) {
    if (C.view !== 'player-focus') return;
    var step = event.target.closest('[data-sheet-cursor]');
    if (step) {
      moveCursor(C.sheetCursor + +step.dataset.sheetCursor);
      return;
    }
    var rot = event.target.closest('[data-sheet-rot]');
    if (rot) {
      selectRotation(+rot.getAttribute('data-sheet-rot'));
    }
  });
  function selectRotation(n) {
    C.sheetRotation = n;
    render();
    var axis = content.querySelector('.at-axis[data-sheet-rot="' + n + '"]');
    if (axis) axis.focus({ preventScroll: true });
  }
  content.addEventListener('keydown', function (event) {
    if (C.view !== 'player-focus' || (event.key !== 'Enter' && event.key !== ' ')) return;
    var axis = event.target.closest && event.target.closest('.at-axis');
    if (!axis) return;
    event.preventDefault();
    selectRotation(+axis.getAttribute('data-sheet-rot'));
  });
  content.addEventListener('input', function (event) {
    if (C.view === 'player-focus' && event.target.matches && event.target.matches('[data-sheet-scrub]'))
      moveCursor(+event.target.value);
  });
  var dragging = false;
  content.addEventListener('pointerdown', function (event) {
    if (C.view !== 'player-focus' || !event.target.closest || !event.target.closest('[data-sg-chart]')) return;
    dragging = true;
    cursorFromPointer(event);
  });
  content.addEventListener('pointermove', function (event) {
    if (dragging) cursorFromPointer(event);
  });
  window.addEventListener('pointerup', function () {
    dragging = false;
  });
  P.sheetTabs = sheetTabs;
  P.sheetTabsAfter = afterRender;
})();
