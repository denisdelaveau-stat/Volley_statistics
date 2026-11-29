/* Volley Live Coach UI — visual home screen (« Accueil »): one thumbnail card per Coach View page, built from the same
   data and functions as the page, with a discreet attention state. The Coach View opens here.
   Spec: docs/specs/UI-COACH-HOME.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content;
  var ROLE_SHORT = { setter: 'S', oh: 'OH', mb: 'MB', opp: 'OPP', libero: 'L' };

  function currentSet() {
    return +C.data.match.currentSet || 1;
  }
  function setRallies() {
    return C.data.rallies.filter(function (r) {
      return r.set === currentSet();
    });
  }
  function eventsOf(rallies) {
    var out = [];
    rallies.forEach(function (r) {
      out = out.concat(r.actions || []);
    });
    return out;
  }
  function pct(n, d) {
    return d ? Math.round((n * 100) / d) : null;
  }
  function pctText(v, signed) {
    return v == null ? 'NA' : (signed && v > 0 ? '+' : '') + v + ' %';
  }

  // Small score-gap line (green above 0, red below), the same series as the end-of-set and timeout cards.
  var gapId = 0;
  function gapSvg(gap) {
    var W = 200,
      H = 70,
      n = Math.max(1, gap.length - 1),
      m = 6;
    gap.forEach(function (g) {
      m = Math.max(m, Math.abs(g));
    });
    var x = function (i) {
        return +((i * W) / n).toFixed(1);
      },
      y = function (g) {
        return +(H / 2 - (g * (H / 2 - 4)) / m).toFixed(1);
      },
      pts = gap.map(function (g, i) {
        return x(i) + ',' + y(g);
      }),
      area = 'M' + pts.join(' L') + ' L' + x(n) + ',' + H / 2 + ' L0,' + H / 2 + ' Z',
      id = 'chGap' + ++gapId;
    return (
      '<svg class="ch-gap" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="' +
      id +
      'u"><rect width="' +
      W +
      '" height="' +
      H / 2 +
      '"/></clipPath><clipPath id="' +
      id +
      'd"><rect y="' +
      H / 2 +
      '" width="' +
      W +
      '" height="' +
      H / 2 +
      '"/></clipPath></defs><path class="up" d="' +
      area +
      '" clip-path="url(#' +
      id +
      'u)"/><path class="down" d="' +
      area +
      '" clip-path="url(#' +
      id +
      'd)"/><line x1="0" x2="' +
      W +
      '" y1="' +
      H / 2 +
      '" y2="' +
      H / 2 +
      '"/><polyline points="' +
      pts.join(' ') +
      '"/></svg>'
    );
  }

  // ------------------------------------------------------------------ cards (fixed order, spec -04)
  function overviewCard() {
    var rr = setRallies(),
      mt = P.metrics(rr, eventsOf(rr)),
      so = pct(mt.so.n, mt.so.d),
      bp = pct(mt.bp.n, mt.bp.d),
      att = mt.att.d ? Math.round((mt.att.n * 100) / mt.att.d) : null,
      rec = pct(mt.rec.n, mt.rec.d),
      soStatus = P.status('so', so, mt.so.d),
      tile = function (label, value, state) {
        return '<span class="ch-tile ' + state + '"><small>' + esc(label) + '</small><b>' + value + '</b></span>';
      };
    return {
      id: 'overview',
      title: t('coach.overviewTitle'),
      attention: soStatus === 'critical' ? 'warning' : 'neutral',
      status: soStatus === 'critical' ? t('coachHome.statusSideOut', { value: pctText(so) }) : '',
      preview:
        '<div class="ch-tiles">' +
        tile('SO', pctText(so), soStatus) +
        tile('BP', pctText(bp), P.status('bp', bp, mt.bp.d)) +
        tile('ATT', pctText(att, true), P.status('att', att, mt.att.d)) +
        tile('RÉC+', pctText(rec), P.status('rec', rec, mt.rec.d)) +
        '</div>',
    };
  }
  // « Alertes » (UI-COACH-INSIGHTS): the active insights, the card takes the most severe one as its attention.
  function insightsCard() {
    var m = P.insightsModel ? P.insightsModel() : null;
    if (!m) return null;
    var top = m.visible[0],
      state = top ? { CRITICAL: 'critical', WATCH: 'warning', OPPORTUNITY: 'positive' }[top.severity] : 'neutral',
      dot = { CRITICAL: 'critical', WATCH: 'watch', OPPORTUNITY: 'opportunity' },
      title = function (x) {
        var params = Object.assign({}, x.title.params);
        if (params.rotation != null) params.rotation = 'P' + params.rotation;
        return t(x.title.key, params);
      };
    return {
      id: 'insights',
      title: t('coachInsights.title'),
      attention: state,
      status: m.visible.length ? t('coachHome.statusInsights', { n: m.visible.length + m.waiting.length }) : '',
      preview: m.visible.length
        ? '<ul class="ch-insights">' +
          m.visible
            .map(function (x) {
              return '<li><i class="' + dot[x.severity] + '"></i>' + esc(title(x)) + '</li>';
            })
            .join('') +
          '</ul>'
        : '<span class="ch-none">' + esc(t('coachInsights.nothingShort')) + '</span>',
    };
  }
  function courtCard() {
    var st = P.currentState(C.data.match, C.data.rallies, currentSet()),
      court = st.court || {},
      sc = P.scoreNow(),
      order = ['p4', 'p3', 'p2', 'p5', 'p6', 'p1'];
    return {
      id: 'live-court',
      title: 'LIVE COURT',
      attention: 'neutral',
      status: '',
      preview:
        '<div class="ch-court"><div class="ch-net"></div>' +
        order
          .map(function (z) {
            var p = P.playerInfo(C.data.match, court[z]);
            return (
              '<span class="ch-dot ' +
              P.roleClass(p) +
              (z === 'p1' && st.serving === 'A' ? ' serving' : '') +
              '">' +
              esc(court[z] == null ? '–' : court[z]) +
              '</span>'
            );
          })
          .join('') +
        '</div><p class="ch-mini-score">' +
        sc.a +
        ' – ' +
        sc.b +
        '</p>',
    };
  }
  function rotationsCard() {
    var saved = C.phase;
    C.phase = 'all';
    var rows = P.rotationMetrics(setRallies());
    C.phase = saved;
    var cur = P.currentState(C.data.match, C.data.rallies, currentSet()).rotation,
      weakest = rows.slice().sort(function (a, b) {
        return a.diff - b.diff;
      })[0],
      watch = weakest && weakest.total && weakest.diff <= -2;
    return {
      id: 'rotations',
      title: t('coach.team'),
      attention: watch ? 'warning' : 'neutral',
      status: watch ? t('coachHome.statusRotation', { rotation: weakest.label, diff: weakest.diff }) : '',
      preview:
        '<div class="ch-rots">' +
        rows
          .map(function (x) {
            var w = x.total ? Math.max(8, Math.min(100, 50 + x.diff * 10)) : 3;
            return (
              '<span class="ch-rot' +
              (x.key === cur ? ' live' : '') +
              (watch && x.key === weakest.key ? ' weak' : '') +
              '"><b>' +
              x.label +
              '</b><i style="width:' +
              w +
              '%"></i></span>'
            );
          })
          .join('') +
        '</div>',
    };
  }
  function playersCard() {
    var saved = [C.playerScope, C.role, C.period];
    C.playerScope = 'all';
    C.role = 'all';
    C.period = 'set';
    var list = P.allPlayerStats().slice(0, 4);
    C.playerScope = saved[0];
    C.role = saved[1];
    C.period = saved[2];
    var max = Math.max.apply(
      null,
      list
        .map(function (x) {
          return Math.abs(x.delta);
        })
        .concat([1])
    );
    return {
      id: 'players',
      title: t('coach.players'),
      attention: 'neutral',
      status: '',
      preview: list.length
        ? '<div class="ch-players">' +
          list
            .map(function (x) {
              return (
                '<span class="ch-player"><b class="ch-bubble ' +
                P.roleClass(x.player) +
                '">' +
                esc(x.player.number) +
                '</b><small>' +
                esc(ROLE_SHORT[P.normalizedRole(x.player.position)] || '') +
                '</small><i style="width:' +
                Math.round((Math.abs(x.delta) * 100) / max) +
                '%" class="' +
                (x.delta < 0 ? 'neg' : '') +
                '"></i></span>'
              );
            })
            .join('') +
          '</div>'
        : '<p class="ch-none">' + esc(t('coachHome.notEnough')) + '</p>',
    };
  }
  function attackCard() {
    var hm = P.attackHomeModel ? P.attackHomeModel() : null;
    if (!hm) return null;
    var m = hm.model,
      A = window.VolleyAttackShare,
      partial = m.coverage.partial;
    return {
      id: 'attack',
      title: t('attackShare.title'),
      attention: partial ? 'unavailable' : 'neutral',
      status: partial ? t('coachHome.statusCoverage') : '',
      preview:
        '<div class="ch-attack"><p><span>#' +
        esc(hm.player.number) +
        ' OPP</span><b class="share">' +
        A.pctText(m.overall.share) +
        '</b><b class="eff">' +
        A.pctText(m.overall.efficiency, true) +
        '</b></p><div class="ch-rot-bars">' +
        m.byRotation
          .map(function (x) {
            return (
              '<i style="height:' +
              Math.max(4, Math.round((x.share || 0) * 100)) +
              '%" class="' +
              (x.small ? 'small' : '') +
              '"></i>'
            );
          })
          .join('') +
        '</div></div>',
    };
  }
  function timeoutCard() {
    if (C.data.replay || !P.summaryModelFor) return null;
    var m = P.summaryModelFor(currentSet()),
      runs = m.runs,
      last = runs[runs.length - 1],
      oppRun = last && last.team === 'OPP' ? last.length : 0,
      list = m.timeouts || [],
      us = list.filter(function (x) {
        return x.team === 'US';
      }).length,
      opp = list.length - us;
    return {
      id: 'timeout',
      title: t('summary.timeoutTab'),
      attention: oppRun >= 4 ? 'critical' : oppRun >= 3 ? 'warning' : 'neutral',
      status: oppRun >= 3 ? t('coachHome.statusRun', { n: oppRun }) : '',
      preview:
        gapSvg(m.gap) +
        '<p class="ch-mini-score">' +
        m.score.us +
        ' – ' +
        m.score.opp +
        ' · ' +
        esc(
          m.timeouts
            ? t('coachHome.timeoutsShort', { us: us, opp: opp, max: m.timeoutsPerSet })
            : t('summary.timeoutsNone')
        ) +
        '</p>',
    };
  }
  function setSummaryCard() {
    var done = P.completedSets ? P.completedSets() : [];
    if (!done.length) return null;
    var m = P.summaryModelFor(done[done.length - 1]);
    return {
      id: 'set-summary',
      title: t('summary.tab'),
      attention: 'neutral',
      status: '',
      preview:
        gapSvg(m.gap) +
        '<p class="ch-mini-score ' +
        (m.won ? 'won' : 'lost') +
        '">SET ' +
        m.setNo +
        ' · ' +
        m.score.us +
        ' – ' +
        m.score.opp +
        '</p>',
    };
  }

  var MARK = { warning: '⚠', critical: '‼', positive: '▲', unavailable: '?' };
  function cardHTML(c) {
    var stateText = c.status ? ' ' + c.status : '';
    return (
      '<button type="button" class="ch-card' +
      (c.attention !== 'neutral' ? ' att-' + c.attention : '') +
      '" data-home-open="' +
      c.id +
      '" aria-label="' +
      esc(t('coachHome.open', { title: c.title }) + stateText) +
      '">' +
      (MARK[c.attention] ? '<span class="ch-mark" aria-hidden="true">' + MARK[c.attention] + '</span>' : '') +
      '<span class="ch-frame" aria-hidden="true">' +
      c.preview +
      '</span><span class="ch-title">' +
      esc(c.title) +
      '</span>' +
      (c.status ? '<span class="ch-status">' + esc(c.status) + '</span>' : '') +
      '</button>'
    );
  }
  // Card builders guarded: a preview that fails keeps its card with a neutral frame (spec -16).
  function safe(builder, id, title) {
    try {
      return builder();
    } catch (error) {
      console.error('VolleyLive home preview ' + id + ':', error);
      return { id: id, title: title, attention: 'neutral', status: '', preview: '<span class="ch-none">—</span>' };
    }
  }

  function renderHome() {
    var empty = C.data.empty,
      m = C.data.match,
      h =
        '<div class="ch-head"><h1 class="coach-title ch-heading" tabindex="-1">' +
        esc(t('coachHome.title')) +
        '<span class="dot">.</span></h1>';
    if (!empty) {
      var sc = P.scoreNow(),
        ss = P.setSummary(m, C.data.rallies);
      h +=
        '<p class="ch-score">' +
        esc(m.team.name || t('coach.us')) +
        ' <strong>' +
        sc.a +
        ' – ' +
        sc.b +
        '</strong> ' +
        esc(m.opponent.name || t('coach.opponent')) +
        ' · SET ' +
        currentSet() +
        ' · SETS ' +
        ss.a +
        '–' +
        ss.b +
        '</p>';
    }
    // Profile selector and configurator (UI-COACH-PROFILES, UI-COACH-CONFIG).
    h +=
      '<div class="ch-actions">' +
      (P.profiles ? P.profiles.selector() : '') +
      '<button type="button" class="ch-config" data-config-open>⚙ ' +
      esc(t('coachConfig.open')) +
      '</button></div></div>';
    if (empty) {
      h += P.emptyActions();
      var none = '<span class="ch-none">' + esc(t('coachHome.notEnough')) + '</span>';
      h +=
        '<div class="ch-grid">' +
        [
          { id: 'overview', title: t('coach.overviewTitle') },
          { id: 'live-court', title: 'LIVE COURT' },
          { id: 'rotations', title: t('coach.team') },
          { id: 'players', title: t('coach.players') },
        ]
          .map(function (c) {
            return cardHTML({ id: c.id, title: c.title, attention: 'neutral', status: '', preview: none });
          })
          .join('') +
        '</div>';
      content.innerHTML = h;
      return;
    }
    var cards = [
      safe(overviewCard, 'overview', t('coach.overviewTitle')),
      safe(insightsCard, 'insights', t('coachInsights.title')),
      P.analysisCard ? safe(P.analysisCard, 'analysis', t('coachAnalysis.title')) : null,
      safe(courtCard, 'live-court', 'LIVE COURT'),
      safe(rotationsCard, 'rotations', t('coach.team')),
      safe(playersCard, 'players', t('coach.players')),
      safe(attackCard, 'attack', t('attackShare.title')),
      safe(timeoutCard, 'timeout', t('summary.timeoutTab')),
      safe(setSummaryCard, 'set-summary', t('summary.tab')),
    ].filter(Boolean);
    h +=
      '<div class="ch-grid">' + cards.map(cardHTML).join('') + '</div>' + P.footer(t('coach.reference', { n: '00' }));
    content.innerHTML = h;
  }

  P.renderHome = renderHome;
})();
