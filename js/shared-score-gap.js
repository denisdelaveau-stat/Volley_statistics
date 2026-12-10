/* VolleyLive — score-gap chart, rally by rally (spec docs/specs/UI-PLAYER-CARD.md -149; UI-COACH-SET-SUMMARY-12, -14).
   Spec: docs/specs/UI-PLAYER-CARD.md.

   One drawing of the gap for the whole application: the Synthèse calls it in mode « summary » (green area above 0, red
   below, run bands, timeouts), the tab « Impact » of the player sheet in mode « player » (one neutral area, a white
   curve and the player's rallies overlaid in the colours of the Rallye Matrix, UI-PLAYER-CARD-141 to -143). Markup
   only: no DOM, no state.

     VolleyScoreGap.range(gap)                -> M, the chart runs from −M to +M
     VolleyScoreGap.geometry(model, options)  -> { M, x(i), y(g), height }
     VolleyScoreGap.svg(model, options)       -> SVG text
     VolleyScoreGap.cells(model, states, options) -> SVG text of the player's matrix row, on the same rally columns
   model = { gap: [0, g1 … gn], scores: [{ us, opp }, …], rallyCount: n, bands?, timeouts? } */
(function (root) {
  'use strict';
  var GW = 640,
    GH = 214,
    ML = 30,
    MR = 10,
    MT = 22,
    MB = 22;
  function esc(v) {
    if (root.VolleyDom && root.VolleyDom.esc) return root.VolleyDom.esc(v);
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function signed(n) {
    return (n > 0 ? '+' : '') + n;
  }
  // Y range: ±M, M = max(6, lead, deficit) rounded up to an even number (UI-COACH-SET-SUMMARY §9.1).
  function range(gap) {
    var m = 6;
    (gap || []).forEach(function (g) {
      m = Math.max(m, Math.abs(g));
    });
    return m % 2 ? m + 1 : m;
  }
  function geometry(model, options) {
    options = options || {};
    var H = options.height || GH,
      M = range(model.gap),
      n = Math.max(1, model.rallyCount),
      w = GW - ML - MR,
      h = H - MT - MB;
    return {
      M: M,
      height: H,
      x: function (i) {
        return +(ML + (i * w) / n).toFixed(2);
      },
      y: function (g) {
        return +(MT + ((M - g) * h) / (2 * M)).toFixed(2);
      },
    };
  }
  function grid(g, H) {
    var h = '';
    [g.M, g.M / 2, 0, -g.M / 2, -g.M].forEach(function (v) {
      h +=
        '<line class="ss-grid' +
        (v === 0 ? ' zero' : '') +
        '" x1="' +
        ML +
        '" x2="' +
        (GW - MR) +
        '" y1="' +
        g.y(v) +
        '" y2="' +
        g.y(v) +
        '"/><text class="ss-axis" x="' +
        (ML - 6) +
        '" y="' +
        (g.y(v) + 4) +
        '" text-anchor="end">' +
        signed(v) +
        '</text>';
    });
    return h;
  }
  function xLabels(model, g, H) {
    var h = '';
    for (var i = 10; i <= model.rallyCount; i += 10)
      if (model.scores[i])
        h +=
          '<text class="ss-axis ss-x" x="' +
          g.x(i) +
          '" y="' +
          (H - 6) +
          '" text-anchor="middle">' +
          model.scores[i].us +
          '–' +
          model.scores[i].opp +
          '</text>';
    return h;
  }
  function cursor(options, g, H) {
    var c = options.cursor || {};
    return (
      '<line class="ss-cursor" ' +
      (c.line || 'data-ss-cursor-line') +
      ' x1="0" x2="0" y1="' +
      MT +
      '" y2="' +
      (H - MB) +
      '"/><circle class="ss-cursor-dot" ' +
      (c.dot || 'data-ss-cursor-dot') +
      ' r="5" cx="0" cy="' +
      g.y(0) +
      '"/>'
    );
  }

  // Mode « summary »: the Synthèse chart (UI-COACH-SET-SUMMARY-12 to -14), unchanged.
  function summary(model, options, g, H) {
    var p = options.idPrefix || 'ss',
      zero = g.y(0),
      pts = model.gap.map(function (v, i) {
        return g.x(i) + ',' + g.y(v);
      }),
      area = 'M' + pts.join(' L') + ' L' + g.x(model.rallyCount) + ',' + zero + ' L' + g.x(0) + ',' + zero + ' Z',
      h =
        '<defs>' +
        '<linearGradient id="' +
        p +
        'GapUp" gradientUnits="userSpaceOnUse" x1="0" y1="' +
        zero +
        '" x2="0" y2="' +
        MT +
        '"><stop offset="0" style="stop-color:var(--coach-green,#19edba);stop-opacity:.30"/><stop offset="1" style="stop-color:var(--coach-green,#19edba);stop-opacity:.80"/></linearGradient>' +
        '<linearGradient id="' +
        p +
        'GapDown" gradientUnits="userSpaceOnUse" x1="0" y1="' +
        zero +
        '" x2="0" y2="' +
        (H - MB) +
        '"><stop offset="0" style="stop-color:var(--ss-loss-area,#ff5a5a);stop-opacity:.35"/><stop offset="1" style="stop-color:var(--ss-loss-area,#ff5a5a);stop-opacity:.90"/></linearGradient>' +
        '<clipPath id="' +
        p +
        'ClipUp"><rect x="0" y="0" width="' +
        GW +
        '" height="' +
        zero +
        '"/></clipPath><clipPath id="' +
        p +
        'ClipDown"><rect x="0" y="' +
        zero +
        '" width="' +
        GW +
        '" height="' +
        (H - zero) +
        '"/></clipPath></defs>';
    h += grid(g, H);
    h +=
      '<path class="ss-area-up" d="' +
      area +
      '" fill="url(#' +
      p +
      'GapUp)" clip-path="url(#' +
      p +
      'ClipUp)"/><path class="ss-area-down" d="' +
      area +
      '" fill="url(#' +
      p +
      'GapDown)" clip-path="url(#' +
      p +
      'ClipDown)"/>';
    // Run bands: a 5 % white overlay with a cap and a label; they never tint the green and red areas.
    (model.bands || []).forEach(function (b) {
      var x1 = g.x(b.start - 1),
        x2 = g.x(b.end),
        us = b.team === 'US';
      h +=
        '<g class="ss-band ' +
        (us ? 'us' : 'opp') +
        '"><rect class="ss-band-fill" x="' +
        x1 +
        '" y="' +
        MT +
        '" width="' +
        (x2 - x1) +
        '" height="' +
        (H - MT - MB) +
        '"/><rect class="ss-band-cap" x="' +
        x1 +
        '" y="' +
        MT +
        '" width="' +
        (x2 - x1) +
        '" height="3"/><text x="' +
        (x1 + x2) / 2 +
        '" y="' +
        (MT + 15) +
        '" text-anchor="middle">' +
        (us ? b.length + '–0' : 'AWAY ' + b.length + '–0') +
        '</text></g>';
    });
    (model.timeouts || []).forEach(function (to) {
      var x = g.x(to.afterRally),
        // The label stays inside the chart when the timeout is at the first or the last rally.
        lx = Math.max(ML + 26, Math.min(GW - MR - 26, x)),
        us = to.team === 'US';
      h +=
        '<g class="ss-timeout ' +
        (us ? 'us' : 'opp') +
        '"><line x1="' +
        x +
        '" x2="' +
        x +
        '" y1="' +
        MT +
        '" y2="' +
        (H - MB) +
        '"/><rect x="' +
        (lx - 26) +
        '" y="2" width="52" height="16" rx="8"/><text x="' +
        lx +
        '" y="14" text-anchor="middle">' +
        esc(options.timeoutLabel ? options.timeoutLabel(to.team) : to.team) +
        '</text></g>';
    });
    h += '<polyline class="ss-curve" points="' + pts.join(' ') + '"/>';
    return h;
  }

  // Mode « player »: one neutral area, a white curve, and the player's state over each of his rallies (-141 to -143).
  // states[i] (1 … n) = 'point' | 'fault' | 'touch' | other (nothing drawn); faded[i] = true draws it faded (-145).
  var SHAPE = { point: 'disc', fault: 'cross', touch: 'ring', attack: 'ring' };
  function player(model, options, g, H) {
    var states = options.states || [],
      faded = options.faded || [],
      zero = g.y(0),
      pts = model.gap.map(function (v, i) {
        return g.x(i) + ',' + g.y(v);
      }),
      area = 'M' + pts.join(' L') + ' L' + g.x(model.rallyCount) + ',' + zero + ' L' + g.x(0) + ',' + zero + ' Z',
      h =
        grid(g, H) +
        '<path class="sg-area" d="' +
        area +
        '"/><polyline class="sg-curve" points="' +
        pts.join(' ') +
        '"/>',
      overlays = '',
      labels = '';
    // Runs of the same state: consecutive green or red rallies make one segment; each blue rally is its own segment.
    var runs = [];
    for (var i = 1; i <= model.rallyCount; i++) {
      var s = states[i];
      if (!SHAPE[s]) continue;
      var last = runs[runs.length - 1];
      if (last && last.state === s && SHAPE[s] !== 'ring' && last.end === i - 1 && !!last.faded === !!faded[i])
        last.end = i;
      else runs.push({ state: s, start: i, end: i, faded: !!faded[i] });
    }
    runs.forEach(function (run) {
      var path = [];
      for (var k = run.start - 1; k <= run.end; k++) path.push(g.x(k) + ',' + g.y(model.gap[k]));
      var ex = g.x(run.end),
        ey = g.y(model.gap[run.end]),
        cls = 'sg-run s-' + run.state + (run.faded ? ' faded' : ''),
        shape =
          SHAPE[run.state] === 'cross'
            ? '<path class="sg-end" d="M' +
              (ex - 5) +
              ',' +
              (ey - 5) +
              ' L' +
              (ex + 5) +
              ',' +
              (ey + 5) +
              ' M' +
              (ex + 5) +
              ',' +
              (ey - 5) +
              ' L' +
              (ex - 5) +
              ',' +
              (ey + 5) +
              '"/>'
            : '<circle class="sg-end ' + SHAPE[run.state] + '" cx="' + ex + '" cy="' + ey + '" r="5"/>';
      overlays +=
        '<g class="' +
        cls +
        '" data-run-start="' +
        run.start +
        '" data-run-end="' +
        run.end +
        '"><polyline class="sg-run-outline" points="' +
        path.join(' ') +
        '"/><polyline class="sg-run-line" points="' +
        path.join(' ') +
        '"/>' +
        shape +
        '</g>';
      // Label of a green or red run: the change of the gap over it, above a green run, below a red one (-143).
      if (SHAPE[run.state] !== 'ring') {
        var change = model.gap[run.end] - model.gap[run.start - 1],
          mx = (g.x(run.start - 1) + ex) / 2,
          my = Math.min(g.y(model.gap[run.start - 1]), ey),
          ly = run.state === 'point' ? my - 9 : Math.max(g.y(model.gap[run.start - 1]), ey) + 17;
        labels +=
          '<text class="sg-run-label s-' +
          run.state +
          (run.faded ? ' faded' : '') +
          '" x="' +
          mx.toFixed(1) +
          '" y="' +
          Math.max(MT - 4, Math.min(H - MB + 12, ly)).toFixed(1) +
          '" text-anchor="middle">' +
          (change > 0 ? '+' + change : change < 0 ? '−' + -change : '0') +
          '</text>';
      }
    });
    return h + overlays + labels;
  }

  // « Money time » (product owner, 2026-12-09): a vertical bar at the rally where the set enters its decisive
  // phase and, to its right, a hatched gold zone up to the end of the set. options.money = { from, label }.
  function moneyTime(money, g, H) {
    var x = g.x(Math.max(0, money.from - 1)),
      right = GW - MR;
    if (x >= right) return '';
    return (
      '<defs><pattern id="sgMoneyHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
      '<line class="sg-money-hatch" x1="0" y1="0" x2="0" y2="8"/></pattern></defs>' +
      '<g class="sg-money"><rect class="sg-money-zone" x="' +
      x +
      '" y="' +
      MT +
      '" width="' +
      (right - x).toFixed(2) +
      '" height="' +
      (H - MT - MB) +
      '"/><rect class="sg-money-fill" x="' +
      x +
      '" y="' +
      MT +
      '" width="' +
      (right - x).toFixed(2) +
      '" height="' +
      (H - MT - MB) +
      '" fill="url(#sgMoneyHatch)"/><line class="sg-money-line" x1="' +
      x +
      '" x2="' +
      x +
      '" y1="' +
      MT +
      '" y2="' +
      (H - MB) +
      '"/><text class="sg-money-label" x="' +
      (x + 6) +
      '" y="' +
      (MT + 13) +
      '">' +
      esc(money.label || 'MONEY TIME') +
      '</text></g>'
    );
  }

  function svg(model, options) {
    options = options || {};
    var g = geometry(model, options),
      H = g.height,
      body = options.mode === 'player' ? player(model, options, g, H) : summary(model, options, g, H);
    return (
      '<svg class="' +
      esc(options.className || 'ss-chart') +
      '" viewBox="0 0 ' +
      GW +
      ' ' +
      H +
      '" role="img" aria-label="' +
      esc(options.label || '') +
      '" preserveAspectRatio="none"' +
      (options.attrs || '') +
      '>' +
      (options.money ? moneyTime(options.money, g, H) : '') +
      body +
      xLabels(model, g, H) +
      (options.cursor === false ? '' : cursor(options, g, H)) +
      '</svg>'
    );
  }

  // The player's row of the Rallye Matrix under the chart, one square per rally on the same columns (-144).
  function cells(model, states, options) {
    options = options || {};
    var g = geometry(model, options),
      n = Math.max(1, model.rallyCount),
      step = (GW - ML - MR) / n,
      size = Math.max(2, Math.min(14, step - 2)),
      h = '';
    for (var i = 1; i <= model.rallyCount; i++) {
      var s = (states || [])[i] || 'off';
      h +=
        '<rect class="sg-cell s-' +
        esc(s) +
        ((options.faded || [])[i] ? ' faded' : '') +
        '" x="' +
        (g.x(i - 0.5) - size / 2).toFixed(2) +
        '" y="2" width="' +
        size.toFixed(2) +
        '" height="14" rx="2"/>';
    }
    return (
      '<svg class="sg-cells" viewBox="0 0 ' +
      GW +
      ' 18" preserveAspectRatio="none" role="img" aria-label="' +
      esc(options.label || '') +
      '">' +
      h +
      '</svg>'
    );
  }

  root.VolleyScoreGap = { W: GW, range: range, geometry: geometry, svg: svg, cells: cells };
})(typeof globalThis !== 'undefined' ? globalThis : this);
