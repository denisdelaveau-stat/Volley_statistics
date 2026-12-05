/* Volley Live Coach UI — tabs of the player sheet: « Impact », « Attaque » (OPP, OH, MB) and « Match »
   (spec docs/specs/UI-PLAYER-CARD.md 4.16, -61, -63 to -65, -139 to -158; step 5).
   « Impact »: the score-gap chart of VolleyScoreGap with the player's rallies overlaid, his Rallye Matrix row under it,
   a cursor and a detail line. « Attaque »: the rows of the former « Part & efficacité » page (VolleyAttackShare), the
   panels « Où il marque » and « Attaque sous pression » (not available with the current capture, decision D11) and
   the 5 last attacks. « Match »: per set, substitutions, actions. A tab never repeats a figure of the tiers (-139).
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
  C.sheetZoneMode = 'points'; // view of « Où il marque »: points, errors or in play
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
  function tabsFor(p) {
    var list = ['impact'];
    if (ATTACKERS.indexOf(P.normalizedRole(p.position)) >= 0) list.push('attack');
    list.push('match');
    return list;
  }
  function currentTab(p) {
    var list = tabsFor(p);
    if (list.indexOf(C.sheetTab) < 0) C.sheetTab = list[0];
    return C.sheetTab;
  }
  function scopeLabel() {
    if (C.sheetScope === 'match') return t('player.period.match');
    if (C.sheetScope === 'last10') return t('player.period.last10');
    return t('player.period.set', { set: +C.data.match.currentSet || 1 });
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
      cur = +C.data.match.currentSet || 1;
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
  function liveRotation() {
    var cur = P.currentState(C.data.match, C.data.rallies, +C.data.match.currentSet || 1);
    return +String(cur.rotation || '').replace(/\D/g, '') || null;
  }
  // « Impact par rotation » (UI-COACH-OPP-08, -09, -23): P1–P6, a tap shows the detail of the rotation.
  function rotationTable(m) {
    var A = window.VolleyAttackShare,
      curNo = liveRotation(),
      h =
        '<section class="coach-card at-rotations"><h3>' +
        esc(t('attackShare.byRotation')) +
        '</h3><div class="at-rot-head" aria-hidden="true"><span>' +
        esc(t('attackShare.colRotation')) +
        '</span><span>' +
        esc(t('attackShare.colCounts')) +
        '</span><span>' +
        esc(t('attackShare.share')) +
        '</span><span></span><span title="' +
        esc(t('player.attack.netEfficiency')) +
        '">' +
        esc(t('player.attack.netEffShort')) +
        '</span><span></span><span></span></div>';
    h += m.byRotation
      .map(function (x) {
        var live = x.rotation === curNo,
          open = C.sheetRotation === x.rotation;
        return (
          '<button type="button" class="at-rot' +
          (live ? ' live' : '') +
          (x.small ? ' small' : '') +
          (open ? ' open' : '') +
          '" data-sheet-rot="' +
          x.rotation +
          '" aria-expanded="' +
          open +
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
      return x.rotation === C.sheetRotation;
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
    return h + '<p class="at-small-note">' + esc(t('attackShare.tapRotation')) + '</p></section>';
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
  var TOKEN = { KILL: 'kill', ERROR: 'error', BLOCKED: 'blocked', IN_PLAY: 'inplay' };
  function lastAttacks(m) {
    return (
      '<section class="coach-card at-last"><h3>' +
      esc(t('attackShare.lastTitle', { n: window.VolleyAttackShare.CONFIG.lastAttacks })) +
      '</h3><ol class="at-tokens">' +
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
        rotationTable(m) +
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
        U.attackZones([{ player: p, zones: s.zones, reason: s.reasons.zones }], {
          select: true,
          mode: C.sheetZoneMode,
        }) +
        U.attackPressure([{ player: p, pressure: s.pressure }]) +
        '</div>' +
        lastAttacks(m);
    return h;
  }

  // ------------------------------------------------------------------ « Match » (-65)
  function matchTab(p, s) {
    var perSet = s.perSet.filter(function (x) {
        return x.actions;
      }),
      events = (C.data.events || []).filter(function (e) {
        return P.ownEvent(e) && String(e.player) === String(p.number) && e.action !== 'substitution';
      }),
      h =
        '<section class="coach-card sheet-match-sets"><h3>' +
        esc(t('player.match.perSet')) +
        '</h3><table><thead><tr><th scope="col">' +
        esc(t('player.match.colSet')) +
        '</th><th scope="col" class="num">' +
        esc(t('player.match.colActions')) +
        '</th><th scope="col" class="num">PTS</th><th scope="col" class="num">ERR</th></tr></thead><tbody>' +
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
                  '</td><td class="num">' +
                  x.errors +
                  '</td></tr>'
                );
              })
              .join('')
          : '<tr><td colspan="4">–</td></tr>') +
        '</tbody></table></section><section class="coach-card sheet-match-subs"><h3>' +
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
        '</section><section class="coach-card sheet-match-actions"><h3>' +
        esc(t('player.match.actions', { n: events.length })) +
        '</h3>' +
        (events.length
          ? '<ol>' +
            events
              .map(function (e) {
                return (
                  '<li><span>' +
                  esc(
                    t('player.period.set', { set: +e.set || 1 }) + ' · ' + (+e.scoreA || 0) + '–' + (+e.scoreB || 0)
                  ) +
                  '</span><b>' +
                  esc(P.actionLabel ? P.actionLabel(e) : e.action) +
                  '</b></li>'
                );
              })
              .join('') +
            '</ol>'
          : '<p class="coach-muted">' + esc(t('coach.live.noAction')) + '</p>') +
        '</section>';
    return h;
  }

  // ------------------------------------------------------------------ tab bar and panel
  function sheetTabs(p, s) {
    var tab = currentTab(p),
      list = tabsFor(p),
      body = tab === 'attack' ? attackTab(p, s) : tab === 'match' ? matchTab(p, s) : impactTab(p);
    return (
      '<section class="sheet-tabs"><div class="sheet-tab-bar" role="tablist" aria-label="' +
      esc(t('player.tab.label')) +
      '">' +
      list
        .map(function (x) {
          var on = x === tab;
          return (
            '<button type="button" role="tab" id="sheetTab-' +
            x +
            '" aria-controls="sheetTabPanel" aria-selected="' +
            on +
            '" tabindex="' +
            (on ? '0' : '-1') +
            '" data-sheet-tab="' +
            x +
            '"' +
            (on ? ' class="active"' : '') +
            '>' +
            esc(t('player.tab.' + x)) +
            '</button>'
          );
        })
        .join('') +
      '</div><div class="sheet-tab-panel sheet-tab-' +
      tab +
      '" id="sheetTabPanel" role="tabpanel" aria-labelledby="sheetTab-' +
      tab +
      '">' +
      body +
      '</div></section>'
    );
  }
  function afterRender() {
    if (C.sheetTab === 'impact') placeCursor();
  }

  content.addEventListener('click', function (event) {
    if (C.view !== 'player-focus') return;
    var tab = event.target.closest('[data-sheet-tab]');
    if (tab) {
      C.sheetTab = tab.dataset.sheetTab;
      C.sheetCursor = null;
      render();
      var again = content.querySelector('[data-sheet-tab="' + C.sheetTab + '"]');
      if (again) again.focus();
      return;
    }
    var step = event.target.closest('[data-sheet-cursor]');
    if (step) {
      moveCursor(C.sheetCursor + +step.dataset.sheetCursor);
      return;
    }
    var rot = event.target.closest('[data-sheet-rot]');
    if (rot) {
      var n = +rot.dataset.sheetRot;
      C.sheetRotation = C.sheetRotation === n ? null : n;
      render();
      var row = content.querySelector('[data-sheet-rot="' + n + '"]');
      if (row) row.focus();
    }
  });
  content.addEventListener('change', function (event) {
    if (C.view !== 'player-focus' || !event.target.matches || !event.target.matches('[data-zones-mode]')) return;
    C.sheetZoneMode = event.target.value;
    render();
    var list = content.querySelector('[data-zones-mode]');
    if (list) list.focus();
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
  // Arrow keys move between the tabs (WAI-ARIA tabs pattern).
  content.addEventListener('keydown', function (event) {
    var tab = event.target.closest && event.target.closest('[data-sheet-tab]');
    if (!tab || (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft')) return;
    var tabs = [].slice.call(content.querySelectorAll('[data-sheet-tab]')),
      i = tabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1);
    tabs[(i + tabs.length) % tabs.length].click();
  });

  P.sheetTabs = sheetTabs;
  P.sheetTabsAfter = afterRender;
})();
