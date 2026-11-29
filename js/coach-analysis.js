/* Volley Live Coach UI — « Analyse » (advanced live analysis): Rally DNA patterns, position compare with trends and
   the history of the insights kept with the match. Model: js/coach-analysis-model.js; insights: js/coach-insights.js.
   Spec: docs/specs/UI-COACH-INSIGHTS-ADVANCED.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts,
    M = window.VolleyCoachAnalysis,
    I = window.VolleyCoachInsights;
  if (!P || !M || !I) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content,
    KEY = window.VolleyDomain.STORAGE.coachInsightsLog,
    KEEP_MATCHES = 20;
  var TABS = ['dna', 'positions', 'history'],
    POSITIONS = ['all', 'oh', 'mb', 'opp', 'setter', 'libero'];

  function currentSet() {
    return +C.data.match.currentSet || 1;
  }
  function own(e) {
    return e && e.player !== 'A' && e.player !== 'T' && e.player != null;
  }
  function setPoints(setNo) {
    var f = C.data.match.format || {},
      deciding = (+f.setsToWin || 3) * 2 - 1;
    return setNo === deciding ? +f.decidingSetPoints || 15 : +f.setPoints || 25;
  }
  // Rallies of the scope for the model: the Alertes rallies plus the set, its points, attacks and digs.
  function rallies(scope) {
    var sets = {},
      out = [],
      A = window.VolleyAttackShare;
    C.data.rallies.forEach(function (r) {
      if (scope === 'set' && r.set !== currentSet()) return;
      (sets[r.set] = sets[r.set] || []).push(r);
    });
    Object.keys(sets)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      })
      .forEach(function (s) {
        var rr = sets[s];
        P.insightEngineRallies(rr).forEach(function (x, i) {
          var r = rr[i];
          out.push(
            Object.assign({}, x, {
              set: s,
              setPoints: setPoints(s),
              actionCount: (r.actions || []).length,
              attacks: A ? A.attacksOf(r.actions, r.serving === 'B') : [],
              digs: (r.actions || [])
                .filter(function (e) {
                  return own(e) && e.action === 'defense' && e.result !== 'error';
                })
                .map(function (e) {
                  return String(e.player);
                }),
            })
          );
        });
      });
    return out;
  }
  function roster() {
    return ((C.data.match.team && C.data.match.team.roster) || []).filter(function (p) {
      return p && p.number != null;
    });
  }
  function playerName(id) {
    var p = roster().filter(function (x) {
      return String(x.number) === String(id);
    })[0];
    return '#' + id + (p && p.name ? ' ' + p.name : '');
  }
  function pct(v) {
    return v == null ? '—' : Math.round(v * 100) + ' %';
  }
  function signed(v) {
    if (v == null) return '—';
    var n = Math.round(v * 100);
    return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' %';
  }

  // ------------------------------------------------------------------ insights kept with the match (spec -03)
  function readLog() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      return s && s.schemaVersion === 1 && s.matches ? s : { schemaVersion: 1, matches: {} };
    } catch (e) {
      return { schemaVersion: 1, matches: {} };
    }
  }
  function compact(x) {
    return {
      id: x.id,
      rule: x.rule,
      subject: x.subject,
      severity: x.severity,
      status: x.status,
      title: x.title,
      createdAt: x.createdAt,
      resolvedAt: x.resolvedAt,
      score: x.score,
    };
  }
  // Only the live match writes (never a replay); nothing is written when nothing changed.
  function keepInsights(setNo, m) {
    var match = C.data && C.data.match;
    if (!match || !match.id || C.data.empty || C.data.replay) return;
    var log = readLog(),
      rec = log.matches[match.id] || { matchId: match.id, sets: {} },
      list = m.insights.map(compact),
      prev = rec.sets[setNo];
    if (
      prev &&
      prev.algorithm === I.ALGORITHM &&
      prev.rallies === m.rallyCount &&
      JSON.stringify(prev.insights) === JSON.stringify(list)
    )
      return;
    rec.name = match.name || '';
    rec.updatedAt = new Date().toISOString();
    rec.sets[setNo] = { algorithm: I.ALGORITHM, computedAt: rec.updatedAt, rallies: m.rallyCount, insights: list };
    log.matches[match.id] = rec;
    var ids = Object.keys(log.matches).sort(function (a, b) {
      return String(log.matches[b].updatedAt).localeCompare(String(log.matches[a].updatedAt));
    });
    ids.slice(KEEP_MATCHES).forEach(function (id) {
      delete log.matches[id];
    });
    try {
      localStorage.setItem(KEY, JSON.stringify(log));
    } catch (e) {
      /* storage full: the insights are recomputed from the events anyway */
    }
  }

  // ------------------------------------------------------------------ Rally DNA (spec -01)
  function patternText(p) {
    var params = {
      k: p.k,
      n: p.n,
      pct: p.family === 'reception-attack' ? signed(p.value) : pct(p.value),
      ref: p.family === 'reception-attack' ? signed(p.ref) : pct(p.ref),
    };
    if (p.family === 'server' || p.family === 'receiver') params.player = playerName(p.subject);
    if (p.family === 'rotation-errors') params.rotation = 'P' + p.subject;
    var key =
      p.family === 'situation'
        ? p.subject === 'clutch-receive'
          ? 'coachAnalysis.dnaClutchReceive'
          : 'coachAnalysis.dnaClutchServe'
        : p.family === 'reception'
          ? p.subject === '✓'
            ? 'coachAnalysis.dnaRecPositive'
            : 'coachAnalysis.dnaRecNeutral'
          : p.family === 'reception-attack'
            ? p.subject === '✓'
              ? 'coachAnalysis.dnaAttPositive'
              : 'coachAnalysis.dnaAttNeutral'
            : p.family === 'server'
              ? 'coachAnalysis.dnaServer'
              : p.family === 'receiver'
                ? 'coachAnalysis.dnaReceiver'
                : 'coachAnalysis.dnaRotationErrors';
    return t(key, params);
  }
  function gapText(p) {
    if (p.gap == null) return '';
    return (p.gap > 0 ? '+' : p.gap < 0 ? '−' : '±') + Math.abs(p.gap) + ' pts';
  }
  function patternCard(p) {
    var cls = p.tone === 'negative' ? 'watch' : p.tone === 'positive' ? 'opportunity' : '';
    return (
      '<article class="coach-card ci-card an-pattern ' +
      cls +
      '"><div class="ci-head"><span class="ci-badge ' +
      cls +
      '"><b aria-hidden="true">' +
      (p.tone === 'negative' ? '▼' : '▲') +
      '</b> ' +
      esc(t('coachAnalysis.levelPattern')) +
      '</span><span class="ci-meta">' +
      esc(t('coachAnalysis.occurrences', { n: p.n })) +
      '</span></div><h3>' +
      esc(patternText(p)) +
      '</h3><p class="an-gap ' +
      p.tone +
      '">' +
      esc(gapText(p)) +
      '</p></article>'
    );
  }
  function renderDna(scope) {
    var m = M.dna({ rallies: rallies(scope) }),
      h = '';
    if (m.terminalOnly) h += '<p class="ci-coverage" role="note">⚠ ' + esc(t('coachAnalysis.terminalOnly')) + '</p>';
    if (m.received >= 5 && !m.receptions)
      h += '<p class="ci-coverage" role="note">⚠ ' + esc(t('coachAnalysis.noReceptions')) + '</p>';
    h += '<h2 class="ci-section">' + esc(t('coachAnalysis.patterns')) + '</h2>';
    h += m.patterns.length
      ? '<div class="ci-cards">' + m.patterns.map(patternCard).join('') + '</div>'
      : '<p class="coach-card ci-none">' + esc(t('coachAnalysis.noPattern')) + '</p>';
    if (m.details.length)
      h +=
        '<h2 class="ci-section">' +
        esc(t('coachAnalysis.details')) +
        '</h2><ul class="an-details">' +
        m.details
          .map(function (p) {
            return (
              '<li><span class="an-level ' +
              p.level +
              '">' +
              esc(p.level === 'weak' ? t('coachAnalysis.levelWeak') : t('coachAnalysis.levelDetail')) +
              '</span> ' +
              esc(patternText(p)) +
              ' <small>' +
              esc(gapText(p)) +
              '</small></li>'
            );
          })
          .join('') +
        '</ul>';
    h +=
      '<h2 class="ci-section">' +
      esc(t('coachAnalysis.unavailableTitle')) +
      '</h2><ul class="an-unavailable">' +
      m.unavailable
        .map(function (code) {
          return '<li>' + esc(t('coachAnalysis.' + 'na_' + code)) + '</li>';
        })
        .join('') +
      '</ul><p class="ci-note">' +
      esc(
        t('coachAnalysis.sampleRule', {
          weak: M.CONFIG.weakMin,
          below: M.CONFIG.eligibleMin - 1,
          eligible: M.CONFIG.eligibleMin,
          gap: M.CONFIG.minGap,
        })
      ) +
      '</p>';
    return h;
  }

  // ------------------------------------------------------------------ position compare (spec -02)
  var COLUMNS = {
    all: ['position', 'attempts', 'eff', 'soPoints', 'bpPoints', 'errors', 'trend'],
    oh: ['attempts', 'eff', 'kills', 'errors', 'reception', 'soPoints', 'trend'],
    mb: ['attempts', 'eff', 'killRate', 'blocks', 'trend'],
    opp: ['attempts', 'eff', 'kills', 'errors', 'bpPoints', 'trend'],
    setter: ['points', 'errors', 'serve', 'blocks'],
    libero: ['recN', 'recPositive', 'recErrors', 'digs', 'trend'],
  };
  function cell(col, r) {
    switch (col) {
      case 'position':
        return r.position ? r.position.toUpperCase() : '—';
      case 'attempts':
        return String(r.attack.n);
      case 'eff':
        return signed(r.attack.eff);
      case 'kills':
        return String(r.attack.kills);
      case 'killRate':
        return pct(r.killRate);
      case 'errors':
        return String(r.errors);
      case 'blocks':
        return String(r.blocks);
      case 'soPoints':
        return String(r.sideOutPoints);
      case 'bpPoints':
        return String(r.breakPoints);
      case 'reception':
        return r.reception.n ? r.reception.n + ' · ' + pct(r.reception.positive) : '—';
      case 'recN':
        return String(r.reception.n);
      case 'recPositive':
        return pct(r.reception.positive);
      case 'recErrors':
        return String(r.reception.errors);
      case 'digs':
        return String(r.digs);
      case 'points':
        return String(r.attack.kills + r.blocks + r.serve.aces);
      case 'serve':
        return r.serve.aces + ' / ' + r.serve.errors;
      case 'trend':
        if (!r.trend) return '<span class="an-trend none" title="' + esc(t('coachAnalysis.trendSmall')) + '">—</span>';
        return (
          '<span class="an-trend ' +
          r.trend.dir +
          '" aria-label="' +
          esc(t('coachAnalysis.' + 'trend_' + r.trend.dir)) +
          '"><b aria-hidden="true">' +
          { up: '↑', flat: '→', down: '↓' }[r.trend.dir] +
          '</b> ' +
          (r.trend.gap > 0 ? '+' : r.trend.gap < 0 ? '−' : '') +
          Math.abs(r.trend.gap) +
          '</span>'
        );
    }
    return '';
  }
  function renderPositions(scope) {
    var pos = C.analysisPosition || 'all',
      m = M.positions({ rallies: rallies(scope), roster: roster(), position: pos }),
      cols = COLUMNS[pos],
      h =
        '<div class="coach-filter-row an-positions" role="group" aria-label="' +
        esc(t('coach.position')) +
        '">' +
        POSITIONS.map(function (p) {
          return (
            '<button type="button" data-analysis-pos="' +
            p +
            '" class="at-pos role-' +
            p +
            (pos === p ? ' active' : '') +
            '" aria-pressed="' +
            (pos === p) +
            '">' +
            esc(p === 'all' ? t('coachAnalysis.posAll') : p.toUpperCase()) +
            '</button>'
          );
        }).join('') +
        '</div>';
    if (!m.rows.length) return h + '<p class="coach-card ci-none">' + esc(t('coachAnalysis.noPlayer')) + '</p>';
    h +=
      '<div class="an-table-wrap"><table class="an-table"><thead><tr><th scope="col">' +
      esc(t('coachAnalysis.colPlayer')) +
      '</th>' +
      cols
        .map(function (c) {
          return '<th scope="col">' + esc(t('coachAnalysis.' + 'col_' + c)) + '</th>';
        })
        .join('') +
      '</tr></thead><tbody>' +
      m.rows
        .map(function (r) {
          return (
            '<tr><th scope="row"><span class="an-role ' +
            P.roleClass({ position: r.position }) +
            '"></span>' +
            esc(playerName(r.id)) +
            (r.small ? ' <small>' + esc(t('coachAnalysis.small')) + '</small>' : '') +
            '</th>' +
            cols
              .map(function (c) {
                return '<td>' + cell(c, r) + '</td>';
              })
              .join('') +
            '</tr>'
          );
        })
        .join('') +
      '</tbody></table></div>';
    var note = { mb: 'noteMb', setter: 'noteSetter', libero: 'noteLibero' }[pos];
    if (note) h += '<p class="ci-note">' + esc(t('coachAnalysis.' + note)) + '</p>';
    h +=
      '<p class="ci-note">' +
      esc(
        t('coachAnalysis.trendRule', { window: M.CONFIG.trendWindow, min: M.CONFIG.trendMin, gap: M.CONFIG.trendGap })
      ) +
      '</p>';
    return h;
  }

  // ------------------------------------------------------------------ history of the insights (spec -03)
  function insightList(list) {
    if (!list.length) return '<p class="an-empty">' + esc(t('coachAnalysis.historyNone')) + '</p>';
    return (
      '<ol class="ci-history">' +
      list
        .map(function (x) {
          var sev = P.INSIGHT_SEVERITY[x.severity];
          return (
            '<li><span class="ci-badge ' +
            sev.cls +
            '"><b aria-hidden="true">' +
            sev.mark +
            '</b></span> ' +
            esc(P.insightText(x.title)) +
            ' <small>' +
            esc(
              x.resolvedAt
                ? t('coachInsights.historyRange', { from: x.createdAt, to: x.resolvedAt })
                : t('coachAnalysis.historyOpen', { from: x.createdAt })
            ) +
            '</small></li>'
          );
        })
        .join('') +
      '</ol>'
    );
  }
  function sameList(a, b) {
    var ids = function (l) {
      return l
        .map(function (x) {
          return x.id + ':' + x.status + ':' + x.severity;
        })
        .join('|');
    };
    return ids(a) === ids(b);
  }
  function renderHistory() {
    var rec = readLog().matches[C.data.match.id],
      sets = [],
      h = '';
    C.data.rallies.forEach(function (r) {
      if (sets.indexOf(r.set) < 0) sets.push(r.set);
    });
    if (!sets.length) return '<p class="coach-card ci-none">' + esc(t('coachAnalysis.historyNoRally')) + '</p>';
    sets.forEach(function (s) {
      var kept = rec && rec.sets[s],
        now = P.insightsModel(s).insights.map(compact);
      h += '<section class="coach-card an-set"><h3>' + esc(t('coachAnalysis.historySet', { n: s })) + '</h3>';
      if (kept) {
        h +=
          '<h4>' +
          esc(t('coachAnalysis.historyLive', { a: kept.algorithm, n: kept.rallies })) +
          '</h4>' +
          insightList(kept.insights);
      } else h += '<p class="an-empty">' + esc(t('coachAnalysis.historyNotKept')) + '</p>';
      if (kept && kept.algorithm === I.ALGORITHM && sameList(kept.insights, now))
        h += '<p class="ci-note">' + esc(t('coachAnalysis.historySame')) + '</p>';
      else h += '<h4>' + esc(t('coachAnalysis.historyRecomputed', { a: I.ALGORITHM })) + '</h4>' + insightList(now);
      h += '</section>';
    });
    return '<div class="an-sets">' + h + '</div><p class="ci-note">' + esc(t('coachAnalysis.historyNote')) + '</p>';
  }

  // ------------------------------------------------------------------ page
  function renderAnalysis() {
    var tab = TABS.indexOf(C.analysisTab) > -1 ? C.analysisTab : 'dna',
      scope = C.analysisPeriod === 'set' ? 'set' : 'match',
      h =
        '<div class="ci-head-row"><h1 class="coach-title ci-title" tabindex="-1">' +
        esc(t('coachAnalysis.title')) +
        '<span class="dot">.</span></h1>';
    if (C.data.empty) {
      content.innerHTML = h + '</div>' + P.emptyActions();
      return;
    }
    var sc = P.scoreNow();
    h +=
      '<p class="ci-score">' +
      esc(
        t('coachAnalysis.scope', {
          set: currentSet(),
          us: sc.a,
          opp: sc.b,
          n: rallies(scope).length,
        })
      ) +
      '</p></div><div class="an-controls"><div class="coach-period an-tabs" role="tablist" aria-label="' +
      esc(t('coachAnalysis.title')) +
      '">' +
      TABS.map(function (x) {
        return (
          '<button type="button" role="tab" data-analysis-tab="' +
          x +
          '" class="' +
          (tab === x ? 'active' : '') +
          '" aria-selected="' +
          (tab === x) +
          '">' +
          esc(t('coachAnalysis.' + 'tab_' + x)) +
          '</button>'
        );
      }).join('') +
      '</div>' +
      (tab === 'history'
        ? ''
        : '<div class="coach-period" role="group" aria-label="' +
          esc(t('coach.period')) +
          '">' +
          ['set', 'match']
            .map(function (x) {
              return (
                '<button type="button" data-analysis-period="' +
                x +
                '" class="' +
                (scope === x ? 'active' : '') +
                '" aria-pressed="' +
                (scope === x) +
                '">' +
                esc(x === 'set' ? t('attackShare.periodSet') : t('attackShare.periodMatch')) +
                '</button>'
              );
            })
            .join('') +
          '</div>') +
      '</div>';
    h += tab === 'dna' ? renderDna(scope) : tab === 'positions' ? renderPositions(scope) : renderHistory();
    content.innerHTML = h + P.footer(t('coach.reference', { n: '07' }));
  }
  function analysisClick(b) {
    if (b.dataset.analysisTab) {
      C.analysisTab = b.dataset.analysisTab;
      return 'render-keep';
    }
    if (b.dataset.analysisPeriod) {
      C.analysisPeriod = b.dataset.analysisPeriod;
      return 'render-keep';
    }
    if (b.dataset.analysisPos) {
      C.analysisPosition = b.dataset.analysisPos;
      return 'render-keep';
    }
    return false;
  }
  // Home screen card (UI-COACH-HOME): the patterns that stand out over the match.
  function analysisCard() {
    if (C.data.empty) return null;
    var m = M.dna({ rallies: rallies('match') }),
      top = m.patterns[0];
    return {
      id: 'analysis',
      title: t('coachAnalysis.title'),
      attention: top && top.tone === 'negative' ? 'warning' : 'neutral',
      status: m.patterns.length ? t('coachAnalysis.homeStatus', { n: m.patterns.length }) : '',
      preview: top
        ? '<p class="an-home">' + esc(patternText(top)) + '</p>'
        : '<span class="ch-none">' + esc(t('coachAnalysis.noPatternShort')) + '</span>',
    };
  }

  P.renderAnalysis = renderAnalysis;
  P.analysisClick = analysisClick;
  P.analysisCard = analysisCard;
  P.keepInsights = keepInsights;
})();
