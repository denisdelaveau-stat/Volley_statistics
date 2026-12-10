/* VolleyLive Coach View — Analysis « Joueurs × Actions »: two to four players of the roster compared on chosen actions,
   as bars, a radar, trend curves or columns by action (« Comparaison »). Reached from the roster (« Analyser »); the selection comes from there.
   Spec: docs/specs/UI-COACH-ANALYSIS.md (4.1 to 4.10). Model: js/coach-analysis-model.js. Not built in this version: the saved
   views and the OPTIONS pane (no user configuration, REQ1), the team value of an action header. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    A = window.VolleyAnalysis,
    U = window.VolleyPlayerUI,
    esc = P.esc,
    footer = P.footer,
    sharedHeading = P.sharedHeading,
    content = P.content;
  var SLOTS = ['#21e4df', '#b497f5', '#f5b04c', '#ff8fb1'];
  var ACTION_KEY = { a: 'actionA', b: 'actionB', d: 'actionD', s: 'actionS', p: 'actionP', r: 'actionR' };
  var ARROW = { RISING: '↗', STABLE: '→', FALLING: '↘', NOT_COMPUTABLE: 'NA' };
  var WORD = {
    RISING: 'coach.roster.momentRising',
    STABLE: 'coach.roster.momentStable',
    FALLING: 'coach.roster.momentFalling',
    NOT_COMPUTABLE: 'coach.roster.momentNone',
  };
  var TREND_CLS = { RISING: 'rising', STABLE: 'stable', FALLING: 'falling', NOT_COMPUTABLE: 'none' };
  var PERIOD_KEY = {
    set: 'coach.analysis.periodSet',
    match: 'coach.analysis.periodMatch',
    last10: 'coach.analysis.periodRecent',
  };

  function scope() {
    if (C.period === 'match') return { kind: 'match' };
    if (C.period === 'last10') return { kind: 'last10' };
    return { kind: 'set', set: +C.data.match.currentSet || 1 };
  }
  function teamNumbers() {
    return P.teamPlayers(C.data.match).map(function (p) {
      return p.number;
    });
  }
  function actionLabel(id) {
    return t('coach.analysis.' + ACTION_KEY[id]);
  }
  // An action is « Hors poste » when none of the selected players takes part in it (-45).
  function allowed(model) {
    return A.ACTIONS.filter(function (a) {
      return model.players.some(function (p) {
        return p.cells[a.id].participates;
      });
    }).map(function (a) {
      return a.id;
    });
  }
  function chosen(model) {
    var ok = allowed(model);
    var sel = C.analysisActions == null ? ok : C.analysisActions;
    return A.ACTIONS.map(function (a) {
      return a.id;
    }).filter(function (id) {
      return sel.indexOf(id) >= 0 && ok.indexOf(id) >= 0;
    });
  }
  function trendHTML(c) {
    var k = c.trend;
    return (
      '<span class="an-trend an-' +
      TREND_CLS[k] +
      '">' +
      (ARROW[k] === t(WORD[k]) ? '' : '<i aria-hidden="true">' + ARROW[k] + '</i> ') +
      '<span class="an-word">' +
      esc(t(WORD[k])) +
      '</span></span>'
    );
  }
  function valueOf(c) {
    // An insufficient sample shows « – », never a figure that would look measured (-70).
    return c.value == null || c.confidence === 'INSUFFICIENT' ? 'NA' : U.valueText(c);
  }
  function nText(c) {
    if (c.confidence === 'INSUFFICIENT') return t('coach.analysis.insufficient', { n: c.n });
    return c.confidence === 'LOW_SAMPLE' ? t('coach.analysis.nLow', { n: c.n }) : t('coach.analysis.n', { n: c.n });
  }
  function isBest(model, id, c) {
    var b = model.best[id];
    return !!(
      b &&
      b.numbers.some(function (n) {
        return String(n) === String(c.number);
      })
    );
  }
  function bestText(model, id, c) {
    var b = model.best[id];
    return isBest(model, id, c)
      ? '<span class="sr-only">' +
          esc(
            t('coach.analysis.bestLevel', { action: actionLabel(id) }) + (b.low ? t('coach.analysis.lowSuffix') : '')
          ) +
          '</span>'
      : '';
  }
  function playerHead(p, i) {
    return (
      '<span class="an-badge" style="--slot:' +
      SLOTS[i] +
      '">#' +
      esc(p.number) +
      '</span> <b>' +
      esc(String(p.name || '').toUpperCase()) +
      '</b>'
    );
  }

  // ------------------------------------------------------------------ bars and trend: the table (-67 to -73, -81 to -85)
  function curveSVG(c, color) {
    var W = 134,
      H = 54,
      pts = c.curve.slice(-30);
    if (!pts.length) return '<span class="an-curve an-curve-na"></span>';
    var coords = pts.map(function (p, i) {
        return [W - 6 - (pts.length - 1 - i) * ((W - 12) / 29), 4 + ((100 - p.nv) / 100) * (H - 8)];
      }),
      ref = 4 + (40 / 100) * (H - 8),
      last = coords[coords.length - 1];
    return (
      '<svg class="an-curve" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" role="img" aria-label="' +
      esc(t('coach.analysis.curveLabel', { action: actionLabel(c.actionId), word: t(WORD[c.trend]) })) +
      '"><line class="ref" x1="0" x2="' +
      W +
      '" y1="' +
      ref +
      '" y2="' +
      ref +
      '"/><polyline fill="none" stroke="' +
      color +
      '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"' +
      (c.confidence === 'LOW_SAMPLE' ? ' opacity="0.6"' : '') +
      ' points="' +
      coords
        .map(function (p) {
          return p[0].toFixed(1) + ',' + p[1].toFixed(1);
        })
        .join(' ') +
      '"/><circle cx="' +
      last[0].toFixed(1) +
      '" cy="' +
      last[1].toFixed(1) +
      '" r="3.2" fill="' +
      color +
      '"/></svg>'
    );
  }
  function tableCell(model, id, p, i, display) {
    var c = p.cells[id],
      frame = isBest(model, id, c) ? ' an-best' + (model.best[id].low ? ' an-best-low' : '') : '';
    if (!c.participates)
      return (
        '<td class="an-cell an-na" data-action="' +
        id +
        '"><span class="an-muted">' +
        esc(t('coach.analysis.noPart')) +
        '</span></td>'
      );
    var color = SLOTS[i],
      low = c.confidence === 'LOW_SAMPLE',
      insuf = c.confidence === 'INSUFFICIENT',
      visual =
        display === 'trend'
          ? curveSVG(c, color)
          : '<span class="an-track' +
            (insuf ? ' an-track-na' : '') +
            '"><i style="width:' +
            (insuf || c.nv == null ? 0 : c.nv.toFixed(0)) +
            '%;background:' +
            color +
            '"' +
            (low ? ' class="an-low"' : '') +
            '></i><b class="an-tick" aria-hidden="true"></b></span>';
    return (
      '<td class="an-cell' +
      frame +
      '" data-action="' +
      id +
      '">' +
      bestText(model, id, c) +
      visual +
      '<strong class="an-value">' +
      esc(valueOf(c)) +
      '</strong>' +
      (insuf ? '' : trendHTML(c)) +
      '<small class="an-n">' +
      esc(nText(c)) +
      '</small></td>'
    );
  }
  function tableHTML(model, ids, display) {
    return (
      '<div class="an-tablewrap"><table class="an-table"><thead><tr><th scope="col">' +
      esc(t('coach.analysis.player')) +
      '</th>' +
      ids
        .map(function (id) {
          return '<th scope="col">' + esc(actionLabel(id)) + '</th>';
        })
        .join('') +
      '</tr></thead><tbody>' +
      model.players
        .map(function (p, i) {
          return (
            '<tr><th scope="row">' +
            playerHead(p, i) +
            '</th>' +
            ids
              .map(function (id) {
                return tableCell(model, id, p, i, display);
              })
              .join('') +
            '</tr>'
          );
        })
        .join('') +
      '</tbody></table></div>'
    );
  }

  // ------------------------------------------------------------------ radar (-76 to -80)
  function comparable(model, id) {
    return model.players.some(function (p) {
      return p.cells[id].participates && p.cells[id].value != null && p.cells[id].confidence !== 'INSUFFICIENT';
    });
  }
  function radarHTML(model, ids) {
    var axes = ids.filter(function (id) {
      return comparable(model, id);
    });
    if (axes.length < 3)
      return (
        '<div class="an-message"><b>' +
        esc(t('coach.analysis.radarNeed')) +
        '</b><p>' +
        esc(t('coach.analysis.radarCount', { n: axes.length })) +
        '</p><button type="button" data-analysis-display="bars">' +
        esc(t('coach.analysis.backToBars')) +
        '</button></div>'
      );
    var R = 120,
      cx = 160,
      cy = 150,
      n = axes.length;
    function point(i, v) {
      var th = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return [cx + R * (v / 100) * Math.cos(th), cy + R * (v / 100) * Math.sin(th)];
    }
    function ring(v, cls) {
      return (
        '<polygon class="' +
        cls +
        '" points="' +
        axes
          .map(function (id, i) {
            return point(i, v)
              .map(function (x) {
                return x.toFixed(1);
              })
              .join(',');
          })
          .join(' ') +
        '"/>'
      );
    }
    var svg =
      '<svg class="an-radar" viewBox="0 0 320 300" role="group" aria-label="' +
      esc(t('coach.analysis.display.radar')) +
      '">' +
      [20, 40, 80, 100]
        .map(function (v) {
          return ring(v, 'grid');
        })
        .join('') +
      ring(60, 'ref') +
      axes
        .map(function (id, i) {
          var e = point(i, 100),
            l = point(i, 118);
          return (
            '<line class="spoke" x1="' +
            cx +
            '" y1="' +
            cy +
            '" x2="' +
            e[0].toFixed(1) +
            '" y2="' +
            e[1].toFixed(1) +
            '"/><text class="axis" x="' +
            l[0].toFixed(1) +
            '" y="' +
            l[1].toFixed(1) +
            '" text-anchor="middle">' +
            esc(actionLabel(id)) +
            '</text>'
          );
        })
        .join('') +
      model.players
        .map(function (p, i) {
          var vals = axes.map(function (id) {
              var c = p.cells[id];
              return c.participates && c.confidence !== 'INSUFFICIENT' ? c.nv : null;
            }),
            full = vals.every(function (v) {
              return v != null;
            }),
            poly = vals.map(function (v, k) {
              return v == null ? null : point(k, v);
            });
          return (
            (full
              ? '<polygon class="poly" fill="' +
                SLOTS[i] +
                '" stroke="' +
                SLOTS[i] +
                '" points="' +
                poly
                  .map(function (q) {
                    return q[0].toFixed(1) + ',' + q[1].toFixed(1);
                  })
                  .join(' ') +
                '"/>'
              : '') +
            poly
              .map(function (q, k) {
                if (!q) return '';
                var c = p.cells[axes[k]],
                  best = isBest(model, axes[k], c);
                return (
                  (best
                    ? '<circle class="best" cx="' +
                      q[0].toFixed(1) +
                      '" cy="' +
                      q[1].toFixed(1) +
                      '" r="11" stroke="' +
                      SLOTS[i] +
                      '"' +
                      (model.best[axes[k]].low ? ' stroke-dasharray="3 3"' : '') +
                      '/>'
                    : '') +
                  '<circle class="pt' +
                  (c.confidence === 'LOW_SAMPLE' ? ' hollow' : '') +
                  '" tabindex="0" role="button" data-radar-point="' +
                  i +
                  ':' +
                  axes[k] +
                  '" cx="' +
                  q[0].toFixed(1) +
                  '" cy="' +
                  q[1].toFixed(1) +
                  '" r="5" fill="' +
                  (c.confidence === 'LOW_SAMPLE' ? 'none' : SLOTS[i]) +
                  '" stroke="' +
                  SLOTS[i] +
                  '"/>'
                );
              })
              .join('')
          );
        })
        .join('') +
      '</svg>';
    return (
      '<div class="an-radarwrap">' +
      svg +
      '<p class="an-radar-detail" role="status" aria-live="polite" id="anRadarDetail">' +
      esc(t('coach.analysis.radarHint')) +
      '</p></div>' +
      tableHTML(model, axes, 'bars')
    );
  }

  // ------------------------------------------------------------------ comparison: columns by action (4th display)
  // One column per chosen action: a vertical bar per player (height = normalised value, the dashed line is the staff
  // reference at 60), « MEILLEUR » above the best level, the evolution curve and the trend under the bars, then a
  // « Lecture rapide » of one descriptive line per player. No verdict, no ranking across actions (-20).
  function laneHTML(model, id, p, i) {
    var c = p.cells[id],
      color = SLOTS[i],
      best = c.participates && isBest(model, id, c),
      head =
        '<div class="an-cmp-best">' +
        (best
          ? '<small>' +
            esc(t('coach.analysis.cmp.best')) +
            '</small><span class="an-badge" style="--slot:' +
            color +
            '">#' +
            esc(p.number) +
            '</span>' +
            bestText(model, id, c)
          : '') +
        '</div>',
      badge = '<span class="an-badge an-cmp-badge" style="--slot:' + color + '">#' + esc(p.number) + '</span>';
    if (!c.participates)
      return (
        '<div class="an-cmp-lane">' +
        head +
        '<div class="an-cmp-bars"><span class="an-muted an-cmp-na">' +
        esc(t('coach.analysis.noPart')) +
        '</span></div>' +
        badge +
        '<span class="an-curve an-curve-na"></span></div>'
      );
    var insuf = c.confidence === 'INSUFFICIENT',
      low = c.confidence === 'LOW_SAMPLE';
    return (
      '<div class="an-cmp-lane">' +
      head +
      '<div class="an-cmp-bars"><i class="an-cmp-bar' +
      (low ? ' an-cmp-low' : '') +
      (insuf ? ' an-cmp-insuf' : '') +
      '" style="height:' +
      (insuf || c.nv == null ? 0 : c.nv.toFixed(0)) +
      '%;--slot:' +
      color +
      '"></i></div><strong class="an-value">' +
      esc(valueOf(c)) +
      '</strong>' +
      badge +
      curveSVG(c, color) +
      (insuf ? '' : trendHTML(c)) +
      '<small class="an-n">' +
      esc(nText(c)) +
      '</small></div>'
    );
  }
  // One descriptive line per player: for each chosen action, the level against the staff reference and, when the trend
  // is known and not stable, the trend. Insufficient data is said as such, never guessed.
  function quickLine(p, ids) {
    var parts = [];
    ids.forEach(function (id) {
      var c = p.cells[id];
      if (!c.participates) return;
      var name = actionLabel(id).toLowerCase();
      if (c.value == null || c.confidence === 'INSUFFICIENT' || c.nv == null) {
        parts.push(name + ' ' + t('coach.analysis.cmp.noData'));
        return;
      }
      var level = c.nv > 66 ? 'levelAbove' : c.nv < 54 ? 'levelBelow' : 'levelIn',
        txt = name + ' ' + t('coach.analysis.cmp.' + level);
      if (c.trend === 'RISING' || c.trend === 'FALLING')
        txt += ' · ' + ARROW[c.trend] + ' ' + t(WORD[c.trend]).toLowerCase();
      parts.push(txt);
    });
    return parts.join(', ');
  }
  function compareHTML(model, ids) {
    return (
      '<div class="an-cmp"><div class="an-cmp-grid">' +
      ids
        .map(function (id) {
          return (
            '<section class="an-cmp-col" data-action="' +
            id +
            '" aria-label="' +
            esc(actionLabel(id)) +
            '"><h3>' +
            esc(actionLabel(id)) +
            '</h3>' +
            (model.team && model.team[id]
              ? '<span class="an-team" data-analysis-team="' +
                id +
                '">' +
                esc(t('coach.analysis.team', { value: U.valueText(model.team[id]) })) +
                '</span>'
              : '') +
            '<div class="an-cmp-lanes">' +
            model.players
              .map(function (p, i) {
                return laneHTML(model, id, p, i);
              })
              .join('') +
            '</div></section>'
          );
        })
        .join('') +
      '</div><section class="an-quick" aria-label="' +
      esc(t('coach.analysis.cmp.quick')) +
      '"><h3>' +
      esc(t('coach.analysis.cmp.quick')) +
      '</h3><ul>' +
      model.players
        .map(function (p, i) {
          return (
            '<li><span class="an-badge" style="--slot:' +
            SLOTS[i] +
            '">#' +
            esc(p.number) +
            '</span> <b>' +
            esc(p.name || '') +
            '</b> : ' +
            esc(quickLine(p, ids)) +
            '</li>'
          );
        })
        .join('') +
      '</ul></section></div>'
    );
  }

  // ------------------------------------------------------------------ page
  function pillsHTML(model, ok, sel) {
    var allOn =
      ok.length &&
      ok.every(function (id) {
        return sel.indexOf(id) >= 0;
      });
    return (
      '<div class="an-actions"><b>' +
      esc(t('coach.analysis.actions')) +
      '</b><div class="an-pills" role="group" aria-label="' +
      esc(t('coach.analysis.actions')) +
      '">' +
      A.ACTIONS.map(function (a) {
        var off = ok.indexOf(a.id) < 0,
          on = sel.indexOf(a.id) >= 0 && !off;
        return (
          '<button type="button" class="an-pill' +
          (on ? ' on' : '') +
          (off ? ' off' : '') +
          '" data-analysis-action="' +
          a.id +
          '" aria-pressed="' +
          on +
          '"' +
          (off ? ' disabled' : '') +
          '>' +
          esc(actionLabel(a.id)) +
          '<small>' +
          (off ? esc(t('coach.analysis.offPost')) : on ? '✓' : '') +
          '</small></button>'
        );
      }).join('') +
      '</div><button type="button" class="an-all" data-analysis-all>' +
      esc(t(allOn ? 'coach.analysis.none' : 'coach.analysis.all')) +
      '</button></div>'
    );
  }
  function renderAnalysis() {
    var an = C.analysis;
    if (!an || !an.players || an.players.length < 2) {
      C.view = 'roster';
      P.renderRoster();
      return;
    }
    var model = A.analyse(C.data, scope(), an.players, teamNumbers()),
      ok = allowed(model),
      sel = chosen(model),
      display = C.analysisDisplay || 'bars',
      positions = {};
    model.players.forEach(function (p) {
      positions[p.role] = true;
    });
    var back =
        '<button type="button" class="rs-back" data-analysis-back>' + esc(t('coach.analysis.back')) + '</button>',
      same = model.players.length === 2 && Object.keys(positions).length === 1,
      duel = same
        ? '<button type="button" class="rs-back" data-analysis-duel>' + esc(t('coach.analysis.openDuel')) + '</button>'
        : '',
      h = sharedHeading(
        t('coach.analysis.title'),
        '',
        '<div class="duel-tools">' + back + duel + P.periodButtons() + '</div>',
        'rotations-head'
      );
    h +=
      '<section class="an-view"><div class="an-bar"><div class="coach-period" role="group" aria-label="' +
      esc(t('coach.analysis.display.label')) +
      '">' +
      ['bars', 'radar', 'trend', 'compare']
        .map(function (d) {
          return (
            '<button type="button" data-analysis-display="' +
            d +
            '"' +
            (d === display ? ' class="active" aria-pressed="true"' : ' aria-pressed="false"') +
            '>' +
            esc(t('coach.analysis.display.' + d)) +
            '</button>'
          );
        })
        .join('') +
      '</div></div>' +
      pillsHTML(model, ok, sel);
    h +=
      '<section class="coach-card an-result"><h2 class="an-title">' +
      esc(
        t('coach.analysis.resultTitle', {
          n: model.players.length,
          m: sel.length,
          period: t(PERIOD_KEY[C.period] || PERIOD_KEY.set),
        })
      ) +
      '</h2>' +
      (Object.keys(positions).length > 1
        ? '<p class="an-note" role="note">' + esc(t('coach.analysis.mixedPositions')) + '</p>'
        : '') +
      '<p class="an-legend">' +
      esc(t('coach.analysis.legend.' + display)) +
      '</p>' +
      (sel.length
        ? display === 'radar'
          ? radarHTML(model, sel)
          : display === 'compare'
            ? compareHTML(model, sel)
            : tableHTML(model, sel, display)
        : '<div class="an-message"><b>' + esc(t('coach.analysis.noAction')) + '</b></div>') +
      '</section></section>';
    content.innerHTML = h + footer();
    C.analysisModel = model;
  }
  document.addEventListener('click', function (event) {
    if (C.view !== 'analysis' || !event.target.closest) return;
    var el;
    if (event.target.closest('[data-analysis-back]')) {
      C.view = 'roster';
      P.render();
    } else if (event.target.closest('[data-analysis-duel]')) {
      var ids = C.analysis.players;
      C.duel = {
        screen: 'DUEL',
        position: null,
        left: { playerId: ids[0], slot: 'LEFT' },
        right: { playerId: ids[1], slot: 'RIGHT' },
        period: C.analysis.period,
      };
      C.view = 'duel';
      P.render();
    } else if ((el = event.target.closest('[data-analysis-display]'))) {
      C.analysisDisplay = el.dataset.analysisDisplay;
      renderAnalysis();
    } else if ((el = event.target.closest('[data-analysis-action]'))) {
      var model = C.analysisModel || A.analyse(C.data, scope(), C.analysis.players, teamNumbers()),
        cur = chosen(model),
        i = cur.indexOf(el.dataset.analysisAction);
      if (i >= 0) cur.splice(i, 1);
      else cur.push(el.dataset.analysisAction);
      C.analysisActions = cur;
      renderAnalysis();
    } else if (event.target.closest('[data-analysis-all]')) {
      var m2 = C.analysisModel || A.analyse(C.data, scope(), C.analysis.players, teamNumbers()),
        ok = allowed(m2);
      C.analysisActions = chosen(m2).length === ok.length ? [] : ok.slice();
      renderAnalysis();
    } else if ((el = event.target.closest('[data-radar-point]'))) {
      var parts = el.dataset.radarPoint.split(':'),
        p = C.analysisModel.players[+parts[0]],
        c = p.cells[parts[1]],
        nv = c.nv == null ? 0 : c.nv,
        level = nv > 66 ? 'levelAbove' : nv < 54 ? 'levelBelow' : 'levelIn',
        out = document.getElementById('anRadarDetail');
      if (out)
        out.textContent =
          '#' +
          p.number +
          ' ' +
          String(p.name || '').toUpperCase() +
          ' · ' +
          actionLabel(parts[1]) +
          ' · ' +
          valueOf(c) +
          ' · ' +
          t('coach.analysis.' + level) +
          ' · ' +
          ARROW[c.trend] +
          ' ' +
          t(WORD[c.trend]) +
          ' · ' +
          nText(c);
    }
  });
  P.renderAnalysis = renderAnalysis;
})();
