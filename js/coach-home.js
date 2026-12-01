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

  function signed(v) {
    return v == null ? 'NA' : (v > 0 ? '+' : '') + v;
  }
  function rate(v) {
    return v == null ? 'NA' : v + '%';
  }
  function plural(n, one) {
    return n + ' ' + one + (n > 1 ? 's' : '');
  }
  // A page indicator in small: label, value and the status dot of the page (UI-COACH-HOME-08).
  function tile(label, value, state) {
    return (
      '<span class="ch-tile ' +
      (state || 'neutral') +
      '"><i class="ch-st" aria-hidden="true"></i><small>' +
      esc(label) +
      '</small><b>' +
      value +
      '</b></span>'
    );
  }
  // A scoreboard line; `serving` ('A' us, 'B' them) puts the ball next to the serving team, as on the page.
  function scoreboard(left, a, right, b, meta, serving) {
    var ball = '<i class="ch-ball" aria-hidden="true">◉</i>';
    return (
      '<div class="ch-sb"><span>' +
      (serving === 'A' ? ball : '') +
      esc(left) +
      '</span><b>' +
      a +
      '</b><em>–</em><b class="away">' +
      b +
      '</b><span>' +
      esc(right) +
      (serving === 'B' ? ' ' + ball : '') +
      '</span>' +
      (meta ? '<small>' + meta + '</small>' : '') +
      '</div>'
    );
  }

  // Score-gap chart of a set, as on « Temps mort » and « Fin de set »: green above 0, red below, the runs as bands.
  var gapId = 0;
  function gapChart(m) {
    var gap = m.gap,
      W = 200,
      H = 80,
      n = Math.max(1, gap.length - 1),
      top = 6;
    gap.forEach(function (g) {
      top = Math.max(top, Math.abs(g));
    });
    var x = function (i) {
        return +((i * W) / n).toFixed(1);
      },
      y = function (g) {
        return +(H / 2 - (g * (H / 2 - 3)) / top).toFixed(1);
      },
      pts = gap.map(function (g, i) {
        return x(i) + ',' + y(g);
      }),
      area = 'M' + pts.join(' L') + ' L' + x(n) + ',' + H / 2 + ' L0,' + H / 2 + ' Z',
      id = 'chGap' + ++gapId,
      bands = (m.bands || [])
        .map(function (r) {
          return (
            '<span class="ch-band ' +
            (r.team === 'US' ? 'us' : 'opp') +
            '" style="left:' +
            (((r.start - 1) * 100) / n).toFixed(1) +
            '%;width:' +
            ((r.length * 100) / n).toFixed(1) +
            '%"><small>' +
            (r.team === 'US' ? '' : 'A ') +
            r.length +
            '–0</small></span>'
          );
        })
        .join('');
    return (
      '<div class="ch-chart">' +
      bands +
      '<div class="ch-plot"><svg class="ch-gap" viewBox="0 0 ' +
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
      '"/></svg><i class="ch-now" style="top:' +
      ((y(gap[gap.length - 1]) * 100) / H).toFixed(1) +
      '%"></i></div></div>'
    );
  }
  // « Temps mort » and « Fin de set » share their layout: score, four indicators, score-gap chart.
  function summaryPreview(m, meta) {
    return (
      '<div class="ch-ss">' +
      scoreboard(t('summary.us'), m.score.us, 'A', m.score.opp, meta) +
      '<div class="ch-tiles four">' +
      tile('Side-out', rate(m.so.pct), m.status.so) +
      tile('Break point', rate(m.bp.pct), m.status.bp) +
      tile(t('summary.kpiErrors'), m.errors.n + '<em>/' + m.errors.d + '</em>', m.status.errors) +
      tile(t('summary.kpiRun'), '+' + m.maxRun.us + '<em>/−' + m.maxRun.opp + '</em>', m.status.run) +
      '</div>' +
      gapChart(m) +
      '</div>'
    );
  }

  // ------------------------------------------------------------------ cards (fixed order, spec -03)
  // « Vue coach »: the score with the serve, then the six indicators of the page with their status dot.
  function overviewCard() {
    var m = C.data.match,
      rr = setRallies(),
      mt = P.metrics(rr, eventsOf(rr)),
      sc = P.scoreNow(),
      cur = P.currentState(m, C.data.rallies, currentSet()),
      so = pct(mt.so.n, mt.so.d),
      bp = pct(mt.bp.n, mt.bp.d),
      att = mt.att.d ? Math.round((mt.att.n * 100) / mt.att.d) : null,
      rec = pct(mt.rec.n, mt.rec.d),
      soStatus = P.status('so', so, mt.so.d);
    return {
      id: 'overview',
      title: t('coach.overviewTitle'),
      attention: soStatus === 'critical' ? 'warning' : 'neutral',
      status: soStatus === 'critical' ? t('coachHome.statusSideOut', { value: pctText(so) }) : '',
      preview:
        '<div class="ch-ov">' +
        scoreboard(m.team.name || t('coach.us'), sc.a, m.opponent.name || t('coach.opponent'), sc.b, '', cur.serving) +
        '<div class="ch-tiles">' +
        tile('Side-out', rate(so), soStatus) +
        tile('Break point', rate(bp), P.status('bp', bp, mt.bp.d)) +
        tile(t('coach.kpiAttackEff'), att == null ? 'NA' : signed(att) + '%', P.status('att', att, mt.att.d)) +
        tile(t('coach.kpiReceptionPlus'), rate(rec), P.status('rec', rec, mt.rec.d)) +
        tile(t('coach.kpiServe'), mt.serve.d ? plural(mt.serve.aces, 'ace') : '—', 'neutral') +
        tile(t('coach.kpiBlock'), mt.block.d ? plural(mt.block.points, 'pt') : '—', 'neutral') +
        '</div></div>',
    };
  }
  // « Alertes » (UI-COACH-INSIGHTS): the alert cards of « Maintenant » in small (badge, title, evidence); the card
  // takes the most severe one as its attention.
  function insightsCard() {
    var m = P.insightsModel ? P.insightsModel() : null;
    if (!m) return null;
    var top = m.visible[0],
      state = top ? { CRITICAL: 'critical', WATCH: 'warning', OPPORTUNITY: 'positive' }[top.severity] : 'neutral',
      SEV = P.INSIGHT_SEVERITY,
      label = {
        CRITICAL: t('coachInsights.critical'),
        WATCH: t('coachInsights.watch'),
        OPPORTUNITY: t('coachInsights.opportunity'),
      },
      active = m.visible.length + m.waiting.length,
      more = m.visible.length - 2;
    return {
      id: 'insights',
      title: t('coachInsights.title'),
      attention: state,
      status: active
        ? active > 1
          ? t('coachHome.statusInsightsMany', { n: active })
          : t('coachHome.statusInsightsOne')
        : '',
      preview:
        m.visible.length || m.resolved.length
          ? insightsPreview(m, SEV, label, more)
          : '<span class="ch-calm"><b aria-hidden="true">✓</b>' + esc(t('coachInsights.nothingShort')) + '</span>',
    };
  }
  // The « Maintenant » cards (two at most), then the latest lines of « Historique du set » to fill the frame.
  function insightsPreview(m, SEV, label, more) {
    var room = m.visible.length >= 2 ? 1 : m.visible.length ? 3 : 5;
    return (
      '<div class="ch-insights">' +
      (m.visible.length
        ? m.visible
            .slice(0, 2)
            .map(function (x) {
              var sev = SEV[x.severity];
              return (
                '<div class="ch-alert ' +
                sev.cls +
                '"><span class="ch-badge">' +
                sev.mark +
                ' ' +
                esc(label[x.severity]) +
                '</span><b>' +
                esc(P.insightText(x.title)) +
                '</b><ul>' +
                x.evidence
                  .slice(0, 2)
                  .map(function (e) {
                    return '<li>' + esc(P.insightText(e)) + '</li>';
                  })
                  .join('') +
                '</ul></div>'
              );
            })
            .join('') + (more > 0 ? '<span class="ch-more">+' + more + '</span>' : '')
        : '<span class="ch-calm-line">✓ ' + esc(t('coachInsights.nothingShort')) + '</span>') +
      (m.resolved.length
        ? '<p class="ch-hist-h">' +
          esc(t('coachInsights.history')) +
          '</p><ol class="ch-hist">' +
          m.resolved
            .slice(0, room)
            .map(function (x) {
              var sev = SEV[x.severity];
              return (
                '<li><i class="ch-badge ' +
                sev.cls +
                '">' +
                sev.mark +
                '</i>' +
                esc(P.insightText(x.title)) +
                '<small>' +
                esc(t('coachInsights.historyRange', { from: x.createdAt, to: x.resolvedAt })) +
                '</small></li>'
              );
            })
            .join('') +
          '</ol>'
        : '') +
      '</div>'
    );
  }
  // LIVE COURT: rotation and phase, the six player cards with their status (good / watch / difficulty), number,
  // name, role and efficiency, then the last rallies won / lost — the page in small.
  function courtCard() {
    var m = C.data.match,
      setNo = currentSet(),
      st = P.currentState(m, C.data.rallies, setNo),
      court = st.court || {},
      rr = setRallies(),
      setEvents = C.data.events.filter(function (e) {
        return (+e.set || 1) === setNo;
      }),
      last = rr.slice(-((P.cfg && P.cfg().timelineLength) || 12));
    return {
      id: 'live-court',
      title: 'LIVE COURT',
      attention: 'neutral',
      status: '',
      preview:
        '<div class="ch-lc"><div class="ch-lc-head"><b>' +
        esc(String(st.rotation || '').toUpperCase()) +
        '</b><span class="' +
        (st.serving === 'B' ? 'receive' : 'serve') +
        '">' +
        esc(st.serving === 'B' ? t('coach.phaseReceive') : t('coach.phaseServe')) +
        '</span></div><div class="ch-lc-court">' +
        [4, 3, 2, 5, 6, 1]
          .map(function (pos) {
            var n = court['p' + pos];
            if (n == null) return '<span class="ch-lp status-neutral"><b>–</b></span>';
            var p = P.playerInfo(m, n),
              s = P.livePlayerStats(p, setEvents, rr),
              role = P.normalizedRole(p.position);
            return (
              '<span class="ch-lp status-' +
              s.status +
              '"><b>#' +
              esc(String(p.number).padStart(2, '0')) +
              '</b><small>' +
              esc(String(p.name || '').toUpperCase()) +
              '</small><span class="ch-lp-foot"><i class="ch-role role-' +
              role +
              '">' +
              esc(ROLE_SHORT[role] || '') +
              '</i><em>' +
              (s.eff == null ? 'NA' : signed(s.eff) + '%') +
              '</em></span></span>'
            );
          })
          .join('') +
        '</div><div class="ch-rallies">' +
        last
          .map(function (r) {
            var win = r.winner === 'team1';
            return '<i class="' + (win ? 'win' : 'loss') + '">' + (win ? 'W' : 'L') + '</i>';
          })
          .join('') +
        '</div></div>',
    };
  }
  // « Équipe »: the P1–P6 tabs with each differential (current in the accent colour, weak one in yellow) and the
  // line-up of the rotation the page opens on, on the orange court.
  function rotationsCard() {
    var m = C.data.match,
      setNo = currentSet(),
      saved = C.phase;
    C.phase = 'all';
    var rows = P.rotationMetrics(setRallies());
    C.phase = saved;
    var cur = P.currentState(m, C.data.rallies, setNo).rotation,
      shown = C.rotation || cur,
      weakest = rows.slice().sort(function (a, b) {
        return a.diff - b.diff;
      })[0],
      watch = weakest && weakest.total && weakest.diff <= -2,
      rot = window.VolleyRotation.onCourt(m, P.rotationTo(m, shown, setNo), {
        serving: C.phase === 'receive' ? 'B' : 'A',
      });
    return {
      id: 'rotations',
      title: t('coach.team'),
      attention: watch ? 'warning' : 'neutral',
      status: watch ? t('coachHome.statusRotation', { rotation: weakest.label, diff: weakest.diff }) : '',
      preview:
        '<div class="ch-team"><div class="ch-rtabs">' +
        rows
          .map(function (x) {
            return (
              '<span class="ch-rtab' +
              (x.key === shown ? ' live' : '') +
              (watch && x.key === weakest.key ? ' weak' : '') +
              '"><b>' +
              x.label +
              '</b><small>' +
              (x.total ? signed(x.diff) : '—') +
              '</small></span>'
            );
          })
          .join('') +
        '</div><div class="ch-pc"><i class="ch-pc-net"></i>' +
        P.POS.map(function (z) {
          var p = P.playerInfo(m, rot[z]);
          return (
            '<span class="ch-pd"><b class="ch-bubble ' +
            P.roleClass(p) +
            '">' +
            esc(rot[z] == null ? '–' : p.number) +
            '</b><small>' +
            esc(p.name || '') +
            '</small></span>'
          );
        }).join('') +
        '</div></div>',
    };
  }
  // « Joueurs »: the top of the ranking of the page (same scope and position filters, current set): rank, name,
  // number, position, delta; the first row is the one the page selects.
  function playersCard() {
    var saved = C.period;
    C.period = 'set';
    var list = P.allPlayerStats().slice(0, 5);
    C.period = saved;
    return {
      id: 'players',
      title: t('coach.players'),
      attention: 'neutral',
      status: '',
      preview: list.length
        ? '<div class="ch-players">' +
          list
            .map(function (x, i) {
              return (
                '<span class="ch-player' +
                (i === 0 ? ' sel' : '') +
                '"><small>' +
                (i + 1) +
                '</small><b class="ch-bubble ' +
                P.roleClass(x.player) +
                '">' +
                esc(x.player.number) +
                '</b><span class="name">' +
                esc(x.player.name || t('coach.player')) +
                '</span><small>' +
                esc(ROLE_SHORT[P.normalizedRole(x.player.position)] || '') +
                '</small><em class="' +
                (x.delta < 0 ? 'neg' : x.delta > 0 ? 'pos' : '') +
                '">' +
                signed(x.delta) +
                '</em></span>'
              );
            })
            .join('') +
          '</div>'
        : '<p class="ch-none">' + esc(t('coachHome.notEnough')) + '</p>',
    };
  }
  // « Part & efficacité »: the player the page opens on (first OPP), the three headline figures of the page, and the
  // share by rotation (small samples faded).
  function attackCard() {
    var hm = P.attackHomeModel ? P.attackHomeModel() : null;
    if (!hm) return null;
    var m = hm.model,
      o = m.overall,
      A = window.VolleyAttackShare,
      partial = m.coverage.partial,
      big = function (cls, label, value) {
        return '<span class="ch-big ' + cls + '"><small>' + esc(label) + '</small><b>' + value + '</b></span>';
      };
    return {
      id: 'attack',
      title: t('attackShare.title'),
      attention: partial ? 'unavailable' : 'neutral',
      status: partial ? t('coachHome.statusCoverage') : '',
      preview:
        '<div class="ch-attack"><p class="ch-at-id"><b>#' +
        esc(hm.player.number) +
        ' ' +
        esc(String(hm.player.name || '').toUpperCase()) +
        '</b><i class="ch-role role-opp">OPP</i></p><div class="ch-bigs">' +
        big('share', t('attackShare.share'), A.pctText(o.share)) +
        big('eff', t('attackShare.efficiency'), A.pctText(o.efficiency, true)) +
        big('kill', t('attackShare.killPct'), A.pctText(o.killPct)) +
        '</div><div class="ch-rot-bars">' +
        m.byRotation
          .map(function (x, i) {
            return (
              '<span><i style="height:' +
              Math.max(4, Math.round((x.share || 0) * 100)) +
              '%" class="' +
              (x.small ? 'small' : '') +
              '"></i><small>P' +
              (i + 1) +
              '</small></span>'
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
      preview: summaryPreview(
        m,
        esc(
          m.timeouts
            ? t('coachHome.timeoutsShort', { us: us, opp: opp, max: m.timeoutsPerSet })
            : t('summary.timeoutsNone')
        )
      ),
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
      preview: summaryPreview(
        m,
        'SET ' +
          m.setNo +
          ' · <span class="' +
          (m.won ? 'won' : 'lost') +
          '">' +
          esc(m.won ? t('summary.setWon') : t('summary.setLost')) +
          '</span>'
      ),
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
    h += '</div>';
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
