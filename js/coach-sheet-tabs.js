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
  // The parts of the sheet below the indicators, always open, in this order (product owner, 2026-12-09 and -10):
  // « Attaque » (attackers), « Distribution » (setter), « Réception » (libero, outside hitter), « Service » (all but
  // the libero), « Impact », « Match ». There are no tab buttons.
  function sectionsFor(p) {
    var role = P.normalizedRole(p.position),
      list = [];
    if (ATTACKERS.indexOf(role) >= 0) list.push('attack');
    if (role === 'setter') list.push('setting');
    if (role === 'libero' || role === 'oh') list.push('reception');
    if (role !== 'libero') list.push('service');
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
  // deciding set: set 5, or set 3 in a best-of-3 match) to the end of the set.
  function moneyTime(m) {
    var from = 0,
      format = (C.data.match && C.data.match.format) || {},
      start = (m.set === (format.setsToWin === 2 ? 3 : 5) ? 15 : 25) - 5;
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
    if (P.matchOver()) return null;
    // The rotation in progress is marked only when the period contains the set in progress.
    if (C.sheetScope === 'set' && P.sheetSetNumber() !== (+C.data.match.currentSet || 1)) return null;
    var cur = P.currentState(C.data.match, C.data.rallies, +C.data.match.currentSet || 1);
    return +String(cur.rotation || '').replace(/\D/g, '') || null;
  }
  // « Impact par rotation » (-161, -168; product owner, 2026-12-10): six aligned columns P1 to P6, the net efficiency
  // of the player above (from 0, up or down, colour of the limits of the position) and the share of the attacks below.
  // The scales follow the values of the period. A tap on a column fills the band below.
  function bandOf(p, x) {
    if (x.small || x.efficiency == null) return 'none';
    return V.efficiencyBand(p.position, x.efficiency * 100) || 'none';
  }
  function pct(v, signed) {
    return v == null ? 'NA' : window.VolleyAttackShare.pctText(v, signed).replace('-', '−');
  }
  function signedPoints(n) {
    return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
  }
  // Scales without empty room (product owner, 2026-12-10): they stop at the values themselves. Efficiency: from the
  // lowest to the highest value of the rotations of 3 attempts and more (all values when there is none), 0 included; a
  // rotation under 3 attempts does not stretch it, its column stops at the edge. Share: up to the highest share.
  function scales(rows) {
    var played = rows.filter(function (x) {
        return x.efficiency != null;
      }),
      solid = played.filter(function (x) {
        return !x.small;
      }),
      values = (solid.length ? solid : played).map(function (x) {
        return Math.round(x.efficiency * 100);
      }),
      lo = Math.min.apply(null, [0].concat(values)),
      hi = Math.max.apply(null, [0].concat(values)),
      negative = played.some(function (x) {
        return x.efficiency < 0;
      }),
      share = rows.map(function (x) {
        return Math.round((x.share || 0) * 100);
      });
    // A negative value outside the scale still needs room under 0 to be seen.
    if (!lo && negative) lo = -Math.round((hi || 50) * 0.4);
    if (hi === lo) hi = lo + 10;
    return { lo: lo, hi: hi, share: Math.max.apply(null, [1].concat(share)) };
  }
  function percent(v) {
    return v.toFixed(1) + '%';
  }
  // The efficiency column: from the 0 line to the value, the value written beyond its end.
  function effPlot(p, x, sc) {
    var at = function (v) {
        return ((sc.hi - v) / (sc.hi - sc.lo)) * 100;
      },
      zero = at(0),
      h = '<span class="at-plot eff"><span class="at-zero-line" style="top:' + percent(zero) + '"></span>';
    if (x.efficiency == null)
      return h + '<b class="at-eff-value band-none up" style="top:' + percent(zero) + '">NA</b></span>';
    var v = Math.max(sc.lo, Math.min(sc.hi, x.efficiency * 100)),
      end = at(v),
      band = bandOf(p, x);
    return (
      h +
      '<i class="at-eff-bar band-' +
      band +
      '" style="top:' +
      percent(Math.min(zero, end)) +
      ';height:' +
      percent(Math.abs(end - zero)) +
      '"></i><b class="at-eff-value band-' +
      band +
      (x.efficiency < 0 ? ' down' : ' up') +
      '" style="top:' +
      percent(end) +
      '">' +
      pct(x.efficiency, true) +
      '</b></span>'
    );
  }
  function sharePlot(x, sc) {
    var height = ((x.share || 0) * 10000) / sc.share;
    return (
      '<span class="at-plot share"><i class="at-share-bar" style="height:' +
      percent(height) +
      '"></i><b class="at-share-value" style="bottom:' +
      percent(height) +
      '">' +
      pct(x.share) +
      '</b></span>'
    );
  }
  function column(p, x, sc, selected, live) {
    return (
      '<button type="button" class="at-axis' +
      (selected ? ' sel' : '') +
      (live ? ' live' : '') +
      (x.small ? ' small' : '') +
      '" data-sheet-rot="' +
      x.rotation +
      '" aria-pressed="' +
      selected +
      '" aria-label="' +
      esc(
        t('attackShare.rowLabel', {
          rotation: x.rotation,
          n: x.attempts,
          d: x.team,
          share: pct(x.share),
          eff: pct(x.efficiency, true),
        }) + (x.small ? ' · ' + t('attackShare.smallSample') : '')
      ) +
      '"><span class="at-axis-name">P' +
      x.rotation +
      (live ? ' · LIVE' : '') +
      '</span>' +
      effPlot(p, x, sc) +
      sharePlot(x, sc) +
      '<span class="at-axis-count">' +
      esc(t('attackShare.axisCounts', { n: x.attempts, d: x.team })) +
      '</span></button>'
    );
  }
  function chart(p, rows, selected, live) {
    var sc = scales(rows);
    return (
      '<div class="at-cols" role="group" aria-label="' +
      esc(t('attackShare.byRotation')) +
      '" data-eff-min="' +
      sc.lo +
      '" data-eff-max="' +
      sc.hi +
      '" data-share-max="' +
      sc.share +
      '"><span class="at-cols-title eff">' +
      esc(t('player.attack.netEfficiency')) +
      '</span><span class="at-cols-title share">' +
      esc(t('attackShare.titleShare')) +
      '</span>' +
      rows
        .map(function (x) {
          return column(p, x, sc, x.rotation === selected, x.rotation === live);
        })
        .join('') +
      '</div>'
    );
  }
  function chartLegend(p) {
    var rules = ((window.VolleyCoachConfig || {}).performanceThresholds || {}).attack || {},
      r = rules[P.normalizedRole(p.position)],
      // « 17,5 » in French, « 17.5 » in English.
      limits = (r || []).map(function (v) {
        return v.toLocaleString(document.documentElement.lang || undefined);
      });
    return (
      '<p class="at-radar-legend"><span>' +
      esc(t('attackShare.legendEff')) +
      '</span>' +
      (r
        ? '<span><i class="band-good"></i>≥ ' +
          limits[0] +
          ' %</span><span><i class="band-fair"></i>' +
          limits[1] +
          '–' +
          limits[0] +
          ' %</span><span><i class="band-bad"></i>&lt; ' +
          limits[1] +
          ' %</span>'
        : '') +
      '<span>' +
      esc(t('attackShare.legendLow')) +
      '</span></p>'
    );
  }
  function figure(cls, value, label) {
    return '<div class="at-key"><b class="' + cls + '">' + value + '</b><small>' + esc(label) + '</small></div>';
  }
  // One factual sentence: the gap to the other attackers, or why there is nothing to conclude.
  function reading(x, gap) {
    var r = x.rotation;
    if (!x.attempts) return t('attackShare.readNone', { r: r });
    if (x.small) return t('attackShare.readFew', { r: r, n: x.attempts });
    if (gap == null) return '';
    var v = { r: r, g: Math.abs(gap), n: x.attempts };
    if (gap < 0) return t('attackShare.readBelow', v);
    return gap > 0 ? t('attackShare.readAbove', v) : t('attackShare.readEqual', v);
  }
  // « 2 pts · 1 err. · 0 contr. · 4 en jeu »; a count of 0 is not coloured.
  function mix(x) {
    return (
      '<div class="at-mix"><span class="plus">' +
      esc(t(x.kills === 1 ? 'attackShare.mixPoint' : 'attackShare.mixPoints', { n: x.kills })) +
      '</span><span class="' +
      (x.errors ? 'minus' : 'zero') +
      '">' +
      esc(t('attackShare.mixErrors', { n: x.errors })) +
      '</span><span class="' +
      (x.blocked ? 'minus' : 'zero') +
      '">' +
      esc(t('attackShare.mixBlocked', { n: x.blocked })) +
      '</span><span>' +
      esc(t('attackShare.mixInPlay', { n: x.inPlay })) +
      '</span></div>'
    );
  }
  function rotationDetail(p, x, live) {
    var gap =
      x.efficiency == null || x.othersEfficiency == null
        ? null
        : Math.round(x.efficiency * 100) - Math.round(x.othersEfficiency * 100);
    return (
      '<div class="at-rot-detail" aria-live="polite"><div class="at-detail-head"><strong>P' +
      x.rotation +
      (x.rotation === live ? ' · LIVE' : '') +
      '</strong><span>' +
      esc(t('attackShare.teamLine', { n: x.attempts, d: x.team, p: pct(x.share) })) +
      '</span></div><div class="at-keys">' +
      figure('mine band-' + bandOf(p, x), pct(x.efficiency, true), t('attackShare.keyMine')) +
      figure('others', pct(x.othersEfficiency, true), t('attackShare.legendOthers')) +
      figure('gap', gap == null ? 'NA' : signedPoints(gap), t('attackShare.keyGap')) +
      '<div class="at-key">' +
      mix(x) +
      '<small>' +
      esc(t('attackShare.pointsRate', { p: pct(x.killPct) })) +
      '</small></div></div><p class="at-reading">' +
      esc(reading(x, gap)) +
      '</p></div>'
    );
  }
  function rotationChart(m, p) {
    var live = liveRotation(),
      selected = C.sheetRotation || live || 1,
      h =
        '<section class="coach-card at-rotations"><h3>' +
        esc(t('attackShare.byRotation')) +
        '</h3>' +
        chartLegend(p) +
        chart(p, m.byRotation, selected, live) +
        rotationDetail(p, m.byRotation[selected - 1], live);
    if (m.unknownRotation)
      h += '<p class="at-small-note">' + esc(t('attackShare.unknownRotation', { n: m.unknownRotation.team })) + '</p>';
    return h + '</section>';
  }
  function splitRow(p, label, x) {
    var A = window.VolleyAttackShare,
      graded = Object.assign({}, x, { small: x.attempts < A.CONFIG.rotationSample });
    return (
      '<tr><th scope="row">' +
      esc(label) +
      '</th><td>' +
      x.attempts +
      ' / ' +
      x.team +
      '</td><td class="share">' +
      A.pctText(x.share) +
      '</td><td class="eff band-' +
      bandOf(p, graded) +
      '">' +
      pct(x.efficiency, true) +
      '</td><td class="kill">' +
      A.pctText(x.killPct) +
      '</td><td class="ref">' +
      pct(x.othersEfficiency, true) +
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
  // « Après réception / transition » (-169; product owner, 2026-12-10): one card per situation, side by side, the net
  // efficiency in large figures (colour of the limits of the position), the share, then the other attackers and the gap.
  function phaseCard(p, label, raw) {
    var x = Object.assign({}, raw, { small: raw.attempts < window.VolleyAttackShare.CONFIG.rotationSample }),
      gap =
        x.efficiency == null || x.othersEfficiency == null
          ? null
          : Math.round(x.efficiency * 100) - Math.round(x.othersEfficiency * 100);
    return (
      '<article class="at-phase band-' +
      bandOf(p, x) +
      '"><h4>' +
      esc(label) +
      '<span>' +
      esc(t('attackShare.axisCounts', { n: x.attempts, d: x.team })) +
      '</span></h4><p class="at-phase-eff"><b>' +
      pct(x.efficiency, true) +
      '</b><small>' +
      esc(t('player.attack.netEfficiency')) +
      '</small></p><p class="at-phase-share"><span>' +
      esc(t('attackShare.titleShare')) +
      '</span><span>' +
      pct(x.share) +
      '</span></p><span class="at-phase-meter"><i style="width:' +
      ((x.share || 0) * 100).toFixed(1) +
      '%"></i></span><div class="at-phase-keys">' +
      figure('points', pct(x.killPct), t('attackShare.keyPoints')) +
      figure('others', pct(x.othersEfficiency, true), t('attackShare.legendOthers')) +
      figure(
        'gap' + (gap < 0 ? ' minus' : gap > 0 ? ' plus' : ''),
        gap == null ? 'NA' : signedPoints(gap),
        t('attackShare.keyGap')
      ) +
      '</div>' +
      mix(x) +
      '</article>'
    );
  }
  function phaseCards(m, p) {
    return (
      '<section class="coach-card at-phases"><h3>' +
      esc(t('attackShare.phaseTitle')) +
      '</h3><div>' +
      phaseCard(p, t('attackShare.phaseSideOut'), m.byPhase.sideOut) +
      phaseCard(p, t('attackShare.phaseTransition'), m.byPhase.transition) +
      '</div></section>'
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
        rotationChart(m, p) +
        phaseCards(m, p) +
        (C.sheetScope === 'match' && m.bySet.length > 1
          ? splitTable(
              t('attackShare.setsTitle'),
              m.bySet.map(function (x) {
                return splitRow(p, t('attackShare.setRow', { set: x.set }), x);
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

  // ------------------------------------------------------------------ « Distribution », « Réception », « Service »
  // (-170 to -172; product owner, 2026-12-10).
  function rule(skill, p) {
    var rules = ((window.VolleyCoachConfig || {}).performanceThresholds || {})[skill] || {};
    return rules[P.normalizedRole(p.position)] || null;
  }
  // green / yellow / red on the two limits of a rule; grey under 3 actions or without a rule.
  function gradeBand(value, limits, n) {
    if (value == null || !limits || n < 3) return 'none';
    return value >= limits[0] ? 'good' : value >= limits[1] ? 'fair' : 'bad';
  }
  function ruleLegend(label, limits) {
    if (!limits) return '';
    var n = function (v) {
      return v.toLocaleString(document.documentElement.lang || undefined).replace('-', '−');
    };
    return (
      '<p class="at-radar-legend"><span>' +
      esc(label) +
      '</span><span><i class="band-good"></i>≥ ' +
      n(limits[0]) +
      ' %</span><span><i class="band-fair"></i>' +
      n(limits[1]) +
      ' → ' +
      n(limits[0]) +
      ' %</span><span><i class="band-bad"></i>&lt; ' +
      n(limits[1]) +
      ' %</span></p>'
    );
  }
  function mateName(number) {
    var found = ((C.data.match.team || {}).roster || []).filter(function (x) {
        return String(x.number) === String(number);
      })[0],
      first = String((found && found.name) || '').split(' ')[0];
    return (first ? first.charAt(0) + first.slice(1).toLowerCase() + ' ' : '') + '#' + number;
  }
  // Who gets the ball after each kind of first ball; the five most served by name, the others together.
  function distributionTab(p, s) {
    var d = s.setFlow,
      named = d.players.slice(0, 5),
      others = d.players.slice(5),
      keys = others.length ? named.concat('others') : named,
      of = function (g, key) {
        return key === 'others'
          ? others.reduce(function (sum, k) {
              return sum + (g.byPlayer[k] || 0);
            }, 0)
          : g.byPlayer[key] || 0;
      },
      label = {
        good: t('player.distribution.good'),
        hard: t('player.distribution.hard'),
        transition: t('player.distribution.transition'),
      };
    if (!named.length) return '<p class="sheet-unavailable">' + esc(t('player.distribution.none')) + '</p>';
    return (
      '<section class="coach-card sx-distribution"><h3>' +
      esc(t('player.distribution.title')) +
      '</h3><p class="at-radar-legend">' +
      keys
        .map(function (k, i) {
          return (
            '<span><i class="sx-c' +
            i +
            '"></i>' +
            esc(k === 'others' ? t('player.distribution.others') : mateName(k)) +
            '</span>'
          );
        })
        .join('') +
      '</p>' +
      d.groups
        .map(function (g) {
          var net = g.total ? (g.kills - g.errors) / g.total : null,
            band = g.total < 3 ? 'none' : V.efficiencyBand('oh', net * 100) || 'none';
          return (
            '<div class="sx-group" data-group="' +
            g.id +
            '"><p><b>' +
            esc(label[g.id]) +
            '</b><span>' +
            esc(t('player.distribution.balls', { n: g.total })) +
            ' <b class="sx-value band-' +
            band +
            '">' +
            pct(net, true) +
            '</b></span></p><div class="sx-stack">' +
            keys
              .map(function (k, i) {
                var n = of(g, k);
                if (!n) return '';
                var share = pct(n / g.total),
                  who = k === 'others' ? t('player.distribution.others') : mateName(k);
                return (
                  '<span class="sx-c' +
                  i +
                  '" style="flex:' +
                  n +
                  '" title="' +
                  esc(who + ' · ' + n + ' · ' + share) +
                  '">' +
                  (n / g.total >= 0.08 ? share : '') +
                  '</span>'
                );
              })
              .join('') +
            '</div></div>'
          );
        })
        .join('') +
      '<p class="at-small-note">' +
      esc(t('player.distribution.note')) +
      '</p></section>'
    );
  }
  // Perfect reception by rotation, columns up to the highest value; errors under each.
  function receptionTab(p, s) {
    var rows = s.receptionRotation,
      limits = rule('reception', p),
      max = Math.max.apply(
        null,
        [1].concat(
          rows.map(function (x) {
            return x.n ? (x.ok * 100) / x.n : 0;
          })
        )
      );
    return (
      '<section class="coach-card sx-reception"><h3>' +
      esc(t('player.reception.title')) +
      '</h3>' +
      ruleLegend(t('player.reception.legend'), limits) +
      '<div class="sx-cols" style="--sx-cols:6">' +
      rows
        .map(function (x) {
          var value = x.n ? (x.ok * 100) / x.n : null,
            band = gradeBand(value, limits, x.n),
            height = ((value || 0) * 100) / max;
          return (
            '<div class="sx-col" data-rotation="' +
            x.key +
            '"><b class="sx-name">P' +
            x.key +
            '</b><div class="sx-plot"><i class="sx-bar band-' +
            band +
            '" style="height:' +
            percent(height) +
            '"></i><b class="sx-value band-' +
            band +
            '" style="bottom:' +
            percent(height) +
            '">' +
            pct(value == null ? null : value / 100) +
            '</b></div><small>' +
            esc(t('player.reception.counts', { ok: x.ok, n: x.n })) +
            '</small><span class="' +
            (x.x ? 'sx-minus' : 'sx-zero') +
            '">' +
            esc(t('attackShare.mixErrors', { n: x.x })) +
            '</span></div>'
          );
        })
        .join('') +
      '</div></section>'
    );
  }
  // Serves of each set of the period, stacked by grade (ace on top, fault at the bottom), and (aces + good) / serves.
  function serviceTab(p, s) {
    var rows = s.serviceSets.filter(function (x) {
        return x.n;
      }),
      limits = rule('service', p),
      max = Math.max.apply(
        null,
        [1].concat(
          rows.map(function (x) {
            return x.n;
          })
        )
      ),
      grades = [
        ['aces', 'ace', t('grade.service.ace')],
        ['good', 'good', t('grade.service.good')],
        ['average', 'average', t('grade.service.average')],
        ['x', 'fault', t('grade.service.fault')],
      ];
    if (!rows.length) return '<p class="sheet-unavailable">' + esc(t('player.service.none')) + '</p>';
    if (
      rows.some(function (x) {
        return x.ungraded;
      })
    )
      grades.splice(3, 0, ['ungraded', 'ungraded', t('player.service.ungraded')]);
    return (
      '<section class="coach-card sx-service"><h3>' +
      esc(t('player.service.title')) +
      '</h3>' +
      ruleLegend(t('player.service.legend'), limits) +
      '<div class="sx-cols" style="--sx-cols:' +
      Math.max(3, rows.length) +
      '">' +
      rows
        .map(function (x) {
          return (
            '<div class="sx-col" data-set="' +
            x.key +
            '"><b class="sx-name">' +
            esc(t('player.period.set', { set: x.key })) +
            '</b><div class="sx-serve"><div class="sx-pile" style="height:' +
            percent((x.n * 100) / max) +
            '">' +
            grades
              .map(function (g) {
                var n = x[g[0]];
                return n
                  ? '<i class="serve-' +
                      g[1] +
                      '" style="flex:' +
                      n +
                      ' 1 0" title="' +
                      esc(g[2] + ' · ' + n) +
                      '">' +
                      n +
                      '</i>'
                  : '';
              })
              .join('') +
            '</div></div><b class="sx-net band-' +
            gradeBand(x.value, limits, x.graded) +
            '">' +
            pct(x.value == null ? null : x.value / 100) +
            '</b><small>' +
            esc(t('player.service.serves', { n: x.n })) +
            '</small></div>'
          );
        })
        .join('') +
      '</div><p class="sx-key">' +
      grades
        .map(function (g) {
          return '<span><i class="serve-' + g[1] + '"></i>' + esc(g[2]) + '</span>';
        })
        .join('') +
      '</p></section>'
    );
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
          : '<tr><td colspan="5">NA</td></tr>') +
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
          var body =
            x === 'attack'
              ? attackTab(p, s)
              : x === 'setting'
                ? distributionTab(p, s)
                : x === 'reception'
                  ? receptionTab(p, s)
                  : x === 'service'
                    ? serviceTab(p, s)
                    : x === 'match'
                      ? matchTab(p, s)
                      : impactTab(p);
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
