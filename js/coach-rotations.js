/* Volley Live Coach UI — ROTATIONS view
   Spec: docs/specs/UI-COACH-ROTATIONS.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    pct = P.pct,
    rotationTo = P.rotationTo,
    courtHTML = P.courtHTML,
    currentState = P.currentState,
    selectedRallies = P.selectedRallies,
    metrics = P.metrics,
    status = P.status,
    periodButtons = P.periodButtons,
    footer = P.footer,
    auditBadge = P.auditBadge,
    demoOnly = P.demoOnly,
    auditClass = P.auditClass,
    auditAttr = P.auditAttr,
    kpi = P.kpi,
    sharedHeading = P.sharedHeading,
    content = P.content;
  function rotationMetrics(rallies) {
    var out = [];
    for (var z = 1; z <= 6; z++) {
      var key = 'p' + z,
        rr = rallies.filter(function (r) {
          return r.rotation === key && (C.phase === 'all' || r.phase === C.phase);
        }),
        won = rr.filter(function (r) {
          return r.winner === 'team1';
        }).length,
        ev = [];
      rr.forEach(function (x) {
        ev = ev.concat(x.actions);
      });
      var mt = metrics(rr, ev);
      // Attack split by phase, whatever the phase filter: after a reception (side-out) or after our serve (break point).
      var split = {};
      ['receive', 'serve'].forEach(function (ph) {
        var rp = rallies.filter(function (r) {
            return r.rotation === key && r.phase === ph;
          }),
          evp = [];
        rp.forEach(function (x) {
          evp = evp.concat(x.actions);
        });
        var a = metrics(rp, evp).att;
        split[ph] = { pct: a.d ? Math.round((a.n * 100) / a.d) : null, count: a };
      });
      out.push({
        key: key,
        label: 'P' + z,
        total: rr.length,
        won: won,
        lost: rr.length - won,
        diff: won - (rr.length - won),
        so: pct(mt.so.n, mt.so.d),
        bp: pct(mt.bp.n, mt.bp.d),
        // Counts behind the percentages, shown under them like in the overview (UI-COACH-ROTATIONS).
        soCount: mt.so,
        bpCount: mt.bp,
        att: mt.att.d ? Math.round((mt.att.n * 100) / mt.att.d) : null,
        attCount: mt.att,
        attSO: split.receive.pct,
        attSOCount: split.receive.count,
        attBP: split.serve.pct,
        attBPCount: split.serve.count,
        recCount: mt.rec,
        rec: pct(mt.rec.n, mt.rec.d),
        events: ev,
        rallies: rr,
      });
    }
    return out;
  }
  // A sample is weak under 3 rallies / actions: it is outlined with dots, with no special colour.
  function enough(x) {
    return x.total >= 3;
  }
  function lowSample(d) {
    return !d || d < 3 ? ' low-sample' : '';
  }
  // Overview table: the four indicators of every rotation, each cell coloured like the indicator cards
  // (green strong, yellow to watch, red critical), dotted and grey under 3 samples.
  // Four colours in the overview table: green strong, yellow in the upper half of the « to watch » band, orange in its
  // lower half, red critical (limits of status(): side-out / reception 60 and 45, break point 40 and 25, attack 35
  // and 15). Under 3 samples the cell is neutral.
  var LIMITS = { so: [60, 45], rec: [50, 35], bp: [40, 25], att: [35, 15] };
  function matrixTier(kind, v, d) {
    var s = status(kind, v, d);
    if (s !== 'watch') return s;
    var lim = LIMITS[kind];
    return v >= (lim[0] + lim[1]) / 2 ? 'good' : 'watch';
  }
  function matrixHTML(rows, phaseControl) {
    // « % » (default) or « Nombres »: the figure written big in the cells, the other one stays under it.
    var numbers = C.matrixView === 'numbers',
      viewControl =
        '<div class="coach-period" aria-label="' +
        esc(t('coach.rotationMatrix')) +
        '">' +
        [
          ['percent', t('coach.viewPercent')],
          ['numbers', t('coach.viewNumbers')],
        ]
          .map(function (x) {
            return (
              '<button type="button" data-matrix-view="' +
              x[0] +
              '" class="' +
              ((numbers ? 'numbers' : 'percent') === x[0] ? 'active' : '') +
              '">' +
              esc(x[1]) +
              '</button>'
            );
          })
          .join('') +
        '</div>';
    var cols = [
      ['so', 'Side-out', 'soCount', false],
      ['bp', 'Break point', 'bpCount', false],
      ['attSO', t('coach.attackSO'), 'attSOCount', true],
      ['attBP', t('coach.attackBP'), 'attBPCount', true],
      ['rec', t('coach.kpiReceptionPlus'), 'recCount', false],
    ];
    return (
      '<section class="coach-card rotation-matrix"><div class="rotation-chart-head"><h2>' +
      esc(t('coach.rotationMatrix')) +
      '</h2><div class="rotation-head-controls">' +
      viewControl +
      phaseControl +
      '</div></div><table><thead><tr><th></th>' +
      cols
        .map(function (c) {
          return '<th>' + esc(c[1]) + '</th>';
        })
        .join('') +
      '</tr></thead><tbody>' +
      rows
        .map(function (x) {
          return (
            '<tr' +
            (x.key === C.rotation ? ' class="selected"' : '') +
            '><th><button type="button" data-rotation="' +
            x.key +
            '"' +
            (x.key === C.rotation ? ' class="active"' : '') +
            '>' +
            x.label +
            '</button></th>' +
            cols
              .map(function (c) {
                var v = x[c[0]],
                  n = x[c[2]] || { n: 0, d: 0 },
                  st = matrixTier(c[0].slice(0, 3) === 'att' ? 'att' : c[0], v, n.d),
                  pctText = v == null ? 'NA' : (c[3] && v > 0 ? '+' : '') + v + '%',
                  // Counts: n/d for side-out, break point and reception; for the attack P points / T attempts that went on
                  // (« continue ») / E errors, written « 2P/5T/0E » with no total (net % = (P - E) / (P + T + E)).
                  cntText = c[3]
                    ? n.d
                      ? (n.kills || 0) + '/' + (n.d - (n.kills || 0) - (n.errors || 0)) + '/' + (n.errors || 0)
                      : 'NA'
                    : n.n + '/' + n.d,
                  attacks = n.d + ' att.';
                return (
                  '<td class="rm-cell ' +
                  st +
                  lowSample(n.d) +
                  // « % » shows only percentages, « Nombres » only numbers; the other figure is in the tooltip.
                  '" title="' +
                  esc(pctText + ' · ' + cntText + (c[3] ? ' · ' + attacks : '')) +
                  '"><b>' +
                  (numbers ? cntText : pctText) +
                  '</b></td>'
                );
              })
              .join('') +
            '</tr>'
          );
        })
        .join('') +
      '</tbody></table>' +
      // Legend of the « Nombres » view (a cell shows its figures with no letters).
      (numbers ? '<p class="coach-note">' + esc(t('coach.matrixLegend')) + '</p>' : '') +
      '</section>'
    );
  }
  // « Comparaison des rotations »: two blocks, one when we receive and one when we serve, because a rotation can be
  // strong in one situation and weak in the other. The best rotation of a block is green, the weakest red.
  function phaseList(all, phaseKey) {
    var list = [];
    for (var z = 1; z <= 6; z++) {
      var rr = all.filter(function (r) {
          return r.rotation === 'p' + z && r.phase === phaseKey;
        }),
        won = rr.filter(function (r) {
          return r.winner === 'team1';
        }).length;
      list.push({ key: 'p' + z, label: 'P' + z, total: rr.length, won: won, diff: won - (rr.length - won) });
    }
    return list;
  }
  // Consolidated view: one list over every rally of the rotation (reception and service added up).
  function consolidatedList(a, b) {
    return a.map(function (x, k) {
      var y = b[k],
        won = x.won + y.won,
        total = x.total + y.total;
      return {
        key: x.key,
        label: x.label,
        total: total,
        won: won,
        diff: won - (total - won),
        rn: x.total,
        sn: y.total,
      };
    });
  }
  // Colour code = the general criteria of the page (status()): reception rallies follow the side-out limits (60 / 45),
  // service rallies the break point limits (40 / 25), the consolidated view the limits of both weighted by the rallies of
  // each phase. A weak sample (under 3 rallies) keeps its colour and is only outlined with dots.
  function rallyStatus(x, phaseKey) {
    var pc = x.total ? (x.won * 100) / x.total : 0,
      low = enough(x) ? '' : ' low',
      n = x.rn + x.sn || 1,
      // Limits « strong » and « to watch » of the phase (consolidated: weighted by the rallies of each phase).
      good = phaseKey === 'receive' ? 60 : phaseKey === 'serve' ? 40 : (x.rn * 60 + x.sn * 40) / n,
      mid = phaseKey === 'receive' ? 45 : phaseKey === 'serve' ? 25 : (x.rn * 45 + x.sn * 25) / n;
    // A negative differential is always red; otherwise green, yellow (upper half of the « to watch » band), orange.
    if (x.diff < 0 || pc < mid) return 'critical' + low;
    return (pc >= good ? 'strong' : pc >= (good + mid) / 2 ? 'good' : 'watch') + low;
  }
  // One row per rotation, shared with « Synthèse »: `selected` is the rotation to highlight, `detail(x)` the text at
  // the right of the differential.
  function barRows(list, phaseKey, max, selected, detail) {
    return list
      .map(function (x) {
        var width = x.diff ? Math.max(2, (Math.abs(x.diff) / max) * 50) : 0,
          left = x.diff < 0 ? 50 - width : 50;
        return (
          '<div class="rotation-bar ' +
          (x.key === selected ? 'active ' : '') +
          rallyStatus(x, phaseKey) +
          '"><span>' +
          x.label +
          '</span><div class="rotation-track"><div class="rotation-fill" style="left:' +
          left +
          '%;width:' +
          width +
          '%"></div></div><strong>' +
          (x.diff > 0 ? '+' : '') +
          x.diff +
          '</strong><small>' +
          detail(x) +
          '</small></div>'
        );
      })
      .join('');
  }
  // The bars start from a centre line (0): to the right when the differential is positive, to the left when it is
  // negative. Every graph shares the same scale (max = the largest absolute differential, 3 at least).
  function chartBlock(list, phaseKey, max, wide) {
    return (
      '<div class="rotation-half">' +
      // Every mode has its heading above the section, so the layout stays the same when the mode changes.
      '<h3 class="rotation-phase">' +
      esc(
        t(
          phaseKey === 'all'
            ? 'coach.viewConsolidated'
            : phaseKey === 'receive'
              ? 'coach.phaseReceive'
              : 'coach.phaseServe'
        )
      ) +
      '</h3>' +
      barRows(list, phaseKey, max, C.rotation, function (x) {
        return x.won + '/' + x.total + (wide ? ' ' + esc(t('coach.ralliesWord')) : '');
      }) +
      '</div>'
    );
  }
  function renderRotations() {
    var m = C.data.match,
      all = selectedRallies(),
      cur = currentState(m, C.data.rallies, +m.currentSet || 1);
    if (!C.rotation) C.rotation = cur.rotation;
    var rows = rotationMetrics(all),
      sel =
        rows.filter(function (x) {
          return x.key === C.rotation;
        })[0] || rows[0],
      // Displayed line-up of the selected rotation, libero included (P1 only when the phase filter is reception).
      rot = window.VolleyRotation.onCourt(m, rotationTo(m, C.rotation, +m.currentSet || 1), {
        serving: C.phase === 'receive' ? 'B' : 'A',
      });
    var receptions = sel.events.filter(function (e) {
      return e.action === 'reception';
    }).length;
    var lists = [phaseList(all, 'receive'), phaseList(all, 'serve')],
      scale = Math.max(
        3,
        Math.max.apply(
          null,
          lists[0].concat(lists[1]).map(function (x) {
            return Math.abs(x.diff);
          })
        )
      );
    var detail = C.rotationView === 'detail';
    // Attack is split: after a reception (side-out) and after our serve (break point).
    var attackKpi = function (title, v, d) {
      return kpi(
        title,
        v == null ? 'NA' : (v > 0 ? '+' : '') + v + '%',
        d + ' att.',
        status('att', v, d) + lowSample(d),
        'actions'
      );
    };
    // Rotation tabs, period and phase are three compact segmented controls on one line under the title.
    var phase = [
      ['all', t('coach.phaseAll')],
      ['receive', t('coach.phaseReceive')],
      ['serve', t('coach.phaseServe')],
    ]
      .map(function (x) {
        return (
          '<button data-phase="' +
          x[0] +
          '" class="' +
          (C.phase === x[0] ? 'active' : '') +
          '">' +
          esc(x[1]) +
          '</button>'
        );
      })
      .join('');
    // The title and the three selectors (P1-P6, period, phase) share one line.
    var bar =
      '<div class="rotations-bar"><div class="rotation-tabs" aria-label="Rotation">' +
      rows
        .map(function (x) {
          return (
            '<button type="button" data-rotation="' +
            x.key +
            '" class="' +
            (x.key === C.rotation ? 'active' : '') +
            '" aria-label="' +
            x.label +
            ', ' +
            esc(t('coach.differential')) +
            ' ' +
            x.diff +
            '">' +
            x.label +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      periodButtons() +
      '<div class="coach-period" aria-label="Phase">' +
      phase +
      '</div></div>';
    var h = sharedHeading(t('coach.rotationsTitle'), '', bar, 'rotations-head');
    // The screen is shared: the court with the players on the left, the four indicators on the right.
    h += '<div class="rotations-split">' + courtHTML(rot, 'Rotation ' + C.rotation.slice(1), true);
    h +=
      '<section class="coach-grid rotation-kpis">' +
      kpi(
        'Side-out',
        sel.so == null ? 'NA' : sel.so + '%',
        sel.soCount.d ? t('coach.nReceptions', { n: sel.soCount.n, d: sel.soCount.d }) : t('coach.smallSample'),
        status('so', sel.so, sel.soCount.d) + lowSample(sel.soCount.d),
        'phase'
      ) +
      kpi(
        'Break point',
        sel.bp == null ? 'NA' : sel.bp + '%',
        sel.bpCount.d ? t('coach.nServes', { n: sel.bpCount.n, d: sel.bpCount.d }) : t('coach.smallSample'),
        status('bp', sel.bp, sel.bpCount.d) + lowSample(sel.bpCount.d),
        'phase'
      ) +
      attackKpi(t('coach.attackSO'), sel.attSO, sel.attSOCount.d) +
      attackKpi(t('coach.attackBP'), sel.attBP, sel.attBPCount.d) +
      kpi(
        t('coach.kpiReceptionPlus'),
        sel.rec == null ? 'NA' : sel.rec + '%',
        t('coach.receptionsCount', { n: receptions }),
        status('rec', sel.rec, receptions) + lowSample(receptions),
        'actions'
      ) +
      '</section></div>';
    h +=
      '<section class="coach-card rotation-chart' +
      auditClass('rotation') +
      '"' +
      auditAttr('rotation') +
      '><div class="rotation-chart-head"><h2>' +
      esc(t('coach.rotationCompare')) +
      '</h2><div class="coach-period" aria-label="' +
      esc(t('coach.rotationCompare')) +
      '">' +
      [
        ['consolidated', t('coach.viewConsolidated')],
        ['detail', t('coach.viewDetail')],
      ]
        .map(function (x) {
          return (
            '<button type="button" data-rotation-view="' +
            x[0] +
            '" class="' +
            ((detail ? 'detail' : 'consolidated') === x[0] ? 'active' : '') +
            '">' +
            esc(x[1]) +
            '</button>'
          );
        })
        .join('') +
      '</div></div>' +
      (demoOnly() ? auditBadge('ROTATIONS DE DÉMONSTRATION') : '') +
      (detail
        ? '<div class="rotation-pair">' +
          chartBlock(lists[0], 'receive', scale) +
          chartBlock(lists[1], 'serve', scale) +
          '</div>'
        : '<div class="rotation-single">' +
          chartBlock(consolidatedList(lists[0], lists[1]), 'all', scale, true) +
          '</div>') +
      '<p class="coach-note">' +
      esc(t('coach.diffNote')) +
      '</p></section>';
    // The comparison charts come first, the overview table of the four indicators after them.
    h += matrixHTML(rows, '<div class="coach-period" aria-label="Phase">' + phase + '</div>');
    h += footer();
    content.innerHTML = h;
  }

  P.rotationMetrics = rotationMetrics;
  P.rotationBars = barRows;
  P.renderRotations = renderRotations;
})();
