/* Volley Live Coach UI — LIVE COURT, the header shared with the player sheet, and the sheet navigation.
   The player sheet (PLAYER FOCUS) itself is js/coach-sheet.js; every player figure comes from js/shared-player-model.js. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    ROLE_SHORT = P.ROLE_SHORT,
    esc = P.esc,
    pct = P.pct,
    playerInfo = P.playerInfo,
    teamPlayers = P.teamPlayers,
    currentState = P.currentState,
    metrics = P.metrics,
    scoreNow = P.scoreNow,
    normalizedRole = P.normalizedRole,
    currentCourtNumbers = P.currentCourtNumbers,
    content = P.content;
  function render() {
    return P.render.apply(this, arguments);
  }
  /* --- LIVE COURT / PLAYER FOCUS --- */
  var LIVE_CFG = window.VolleyCoachConfig || {};
  function cfg() {
    return LIVE_CFG;
  }
  function outcome(e) {
    var key = String((e && e.result) || '').toLowerCase();
    return (cfg().outcome || {})[key] || 'neutral';
  }
  function liveSkillEvents(playerNumber, skill, events) {
    return (events || []).filter(function (e) {
      return String(e.player) === String(playerNumber) && e.action === skill;
    });
  }
  function qualityValue(e) {
    return String((e && e.quality) || (e && e.grade) || '').toLowerCase();
  }
  function positiveQuality(e) {
    return ['positive', 'perfect', 'good', 'excellent', '3', '4'].indexOf(qualityValue(e)) > -1;
  }
  function blockedAttack(e) {
    var v = String((e && e.attackOutcome) || (e && e.detail) || (e && e.quality) || '').toLowerCase();
    return v === 'blocked' || v === 'block' || v === 'stuffed';
  }
  function canGrade(events, skill) {
    return events.some(function (e) {
      if (skill === 'reception')
        return (
          ['positive', 'perfect', 'good', 'excellent', '3', '4', 'poor', 'negative', '0', '1', '2'].indexOf(
            qualityValue(e)
          ) > -1
        );
      if (skill === 'defense') return qualityValue(e) !== '';
      return false;
    });
  }
  function hasIntermediateContacts(events) {
    return (
      C.data.explicitContext ||
      events.some(function (e) {
        return outcome(e) === 'neutral';
      })
    );
  }
  // Figures of a player come from the player model (js/shared-player-model.js, UI-PLAYER-CARD-04): no calculation here.
  // LIVE COURT shows the set in progress; the alert is a code of the model, written here in the interface language.
  function alertText(a) {
    if (!a) return '';
    if (a.code === 'errorStreak') return t('coach.live.errorStreak', { n: a.n });
    if (a.code === 'settingErrors') return t('coach.live.settingErrors', { n: a.n });
    if (a.code === 'receptionUnstable') return t('coach.live.receptionUnstable');
    if (a.code === 'attackEff') return t('coach.live.attackEff', { eff: a.eff });
    if (a.code === 'serveErrors2') return t('coach.live.serveErrors2');
    return '';
  }
  function livePlayerStats(p, scope) {
    var s = window.VolleyPlayer.stats(C.data, p.number, scope || { kind: 'set', set: +C.data.match.currentSet || 1 });
    return {
      player: p,
      stats: s,
      points: s.points,
      errors: s.errors,
      eff: s.eff,
      status: s.status,
      shownStatus: s.shownStatus,
      trend: s.trend,
      alert: alertText(s.alert),
      mainSkill: s.mainSkill,
    };
  }
  function liveStatusLabel(s) {
    return s === 'difficulty'
      ? t('coach.live.statusDifficulty')
      : s === 'watch'
        ? t('coach.live.statusWatch')
        : t('coach.live.statusGood');
  }
  function trendSymbol(trend) {
    return trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→';
  }
  function roleChip(p) {
    var r = normalizedRole(p.position);
    return (
      '<span class="live-role role-' +
      r +
      '" data-player-role="' +
      r +
      '">' +
      esc(ROLE_SHORT[r] || String(r || '—').toUpperCase()) +
      '</span>'
    );
  }
  function formatEff(v) {
    return v == null ? '<span class="metric-na">NA</span>' : (v > 0 ? '+' : '') + v + '%';
  }
  // Side-out and break-point are rates (0-100 %), never signed, as in the overview.
  function formatRate(v) {
    return v == null ? '<span class="metric-na">NA</span>' : v + '%';
  }
  function playerEffText(s) {
    return s.eff == null
      ? formatEff(null)
      : (['reception', 'defense'].indexOf(s.mainSkill) > -1 ? '≈' : '') + formatEff(s.eff);
  }
  function liveSetDots(match) {
    var count = Math.max(3, Math.min(5, +(match.format || {}).setsToWin || 3)),
      current = Math.max(1, Math.min(count, +match.currentSet || 1));
    return (
      '<span class="live-set-dots">' +
      Array.from({ length: count }, function (_, i) {
        return '<i class="' + (i + 1 === current ? 'current' : i + 1 < current ? 'done' : '') + '"></i>';
      }).join('') +
      '</span>'
    );
  }
  function liveHeader(includeMetrics) {
    var m = C.data.match,
      empty = !!C.data.empty,
      rr = C.data.rallies.filter(function (r) {
        return r.set === (+m.currentSet || 1);
      }),
      mt = metrics(
        rr,
        [].concat.apply(
          [],
          rr.map(function (r) {
            return r.actions;
          })
        )
      ),
      sc = empty ? { a: 0, b: 0 } : scoreNow(),
      cur = empty ? { rotation: 'na', serving: null } : currentState(m, C.data.rallies, +m.currentSet || 1),
      so = empty ? null : pct(mt.so.n, mt.so.d),
      bp = empty ? null : pct(mt.bp.n, mt.bp.d),
      phase = empty ? 'NA' : cur.serving === 'B' ? t('coach.phaseReceive') : t('coach.phaseServe');
    return (
      '<header class="live-insight-header ' +
      (empty ? 'live-header-empty' : '') +
      '"><div class="live-insight-brand"><span class="live-logo">◉</span><b>VolleyLive <em>Insight</em></b></div><button type="button" class="live-mode-pill" data-coach-go="overview">' +
      esc(t('coach.live.coachViewUpper')) +
      (C.view === 'player-focus' ? ' &gt; ' + esc(t('coach.live.playerUpper')) : '') +
      '</button><div class="live-scoreboard"><span>HOME</span><strong class="' +
      (empty ? 'metric-na' : '') +
      '">' +
      sc.a +
      '</strong><div class="live-set"><b class="' +
      (empty ? 'metric-na' : '') +
      '">' +
      esc(t('common.setLower', { set: empty ? '0' : +m.currentSet || 1 })) +
      '</b>' +
      (empty ? '<span class="live-set-dots"><i></i><i></i><i></i></span>' : liveSetDots(m)) +
      '</div><strong class="' +
      (empty ? 'metric-na' : '') +
      '">' +
      sc.b +
      '</strong><span>AWAY</span></div><div class="live-header-badge"><strong class="' +
      (empty ? 'metric-na' : '') +
      '">' +
      (empty ? 'NA' : esc(cur.rotation.toUpperCase())) +
      '</strong><small>Rotation</small></div><div class="live-phase ' +
      (empty ? 'empty' : cur.serving === 'B' ? 'receive' : 'serve') +
      '"><strong>' +
      phase +
      '</strong><small>Phase</small></div>' +
      (includeMetrics
        ? '<div class="live-rates"><span>SO<strong>' +
          formatRate(so) +
          '</strong></span><span>BP<strong>' +
          formatRate(bp) +
          '</strong></span></div>'
        : '') +
      '</header>'
    );
  }
  function liveEmptyCard(position) {
    return (
      '<article class="live-player-card status-neutral" data-position="' +
      position +
      '"><span class="live-position">' +
      position +
      '</span><div class="live-card-main"><strong class="live-number metric-na">NA</strong><b class="metric-na">NA</b><span class="live-role empty-role">NA</span><span class="live-trend">→</span><div class="live-mini"><span>PTS<b class="metric-na">0</b></span><span>ERR<b class="metric-na">0</b></span><span>EFF<b class="metric-na">NA</b></span></div></div></article>'
    );
  }
  function livePlayerCard(position, p, s) {
    return (
      '<button type="button" class="live-player-card status-' +
      s.status +
      '" data-live-player="' +
      esc(p.number) +
      '" data-open-player="' +
      esc(p.number) +
      '" data-open-origin="live-court" data-position="' +
      position +
      '" aria-label="' +
      esc(t('coach.live.openFocus', { name: p.name || '' })) +
      '"><span class="live-position">' +
      position +
      '</span><div class="live-card-main"><strong class="live-number">#' +
      esc(String(p.number).padStart(2, '0')) +
      '</strong><b>' +
      esc(String(p.name || t('coach.player')).toUpperCase()) +
      '</b>' +
      roleChip(p) +
      '<span class="live-trend">' +
      trendSymbol(s.trend) +
      '</span><div class="live-mini"><span>PTS<b>' +
      s.points +
      '</b></span><span>ERR<b>' +
      s.errors +
      '</b></span><span>EFF<b title="' +
      (['reception', 'defense'].indexOf(s.mainSkill) > -1 ? t('coach.live.derived') : '') +
      '">' +
      playerEffText(s) +
      '</b></span></div>' +
      (s.status !== 'good'
        ? '<div class="live-alert-strip"><span>⚠</span>' + esc(s.alert || liveStatusLabel(s.status)) + '</div>'
        : '') +
      '</div></button>'
    );
  }
  // LIVE COURT and PLAYER FOCUS ask to rotate only on phones held in portrait; a tablet in portrait has room for
  // the court (UI-COACH-LIVE).
  function needsLandscape() {
    return innerWidth < innerHeight && innerWidth < 700;
  }
  function rallyTimeline(rallies) {
    var last = rallies.slice(-(cfg().timelineLength || 12));
    return (
      '<section class="live-timeline"><h2>' +
      esc(t('coach.live.last12')) +
      '</h2><div class="live-rally-track">' +
      (last.length
        ? last
            .map(function (r, i) {
              var win = r.winner === 'team1',
                now = i === last.length - 1;
              return (
                '<span class="live-rally ' +
                (win ? 'win' : 'loss') +
                ' ' +
                (now ? 'now' : '') +
                '">' +
                (now ? '<em>' + esc(t('coach.live.now')) + '</em>' : '') +
                '<b>' +
                (win ? 'W' : 'L') +
                '</b><small>' +
                esc(r.number || i + 1) +
                '</small></span>'
              );
            })
            .join('')
        : '<span class="live-empty-rallies metric-na">' + esc(t('coach.zeroRally')) + '</span>') +
      '</div></section>'
    );
  }
  function renderLiveCourt() {
    if (needsLandscape()) {
      content.innerHTML =
        '<div class="live-landscape-gate"><span>↻</span><strong>' +
        esc(t('coach.live.rotate')) +
        '</strong><p>' +
        esc(t('coach.live.landscape')) +
        '</p><button type="button" data-coach-go="overview">' +
        esc(t('coach.live.backToCoach')) +
        '</button></div>';
      return;
    }
    var h = '<div class="live-court-view">' + liveHeader(true),
      m = C.data.match;
    h +=
      '<section class="live-court-panel"><div class="live-section-head"><h1>' +
      esc(t('coach.onCourtUpper')) +
      '</h1><div class="live-status-legend"><span class="good">' +
      esc(t('coach.live.legendGood')) +
      '</span><span class="watch">' +
      esc(t('coach.live.legendWatch')) +
      '</span><span class="difficulty">' +
      esc(t('coach.live.legendDifficulty')) +
      '</span></div></div><div class="live-half-court"><div class="live-net"><span>' +
      esc(t('coach.live.net')) +
      '</span></div><div class="live-court-grid"';
    if (C.data.empty) {
      h += '>';
      [4, 3, 2, 5, 6, 1].forEach(function (pos) {
        h += liveEmptyCard(pos);
      });
    } else {
      var setNo = +m.currentSet || 1,
        cur = currentState(m, C.data.rallies, setNo);
      // ‹ › of the sheet move through the six players on court (UI-PLAYER-CARD-59).
      h +=
        ' data-open-list="' +
        esc(
          [4, 3, 2, 5, 6, 1]
            .map(function (pos) {
              return cur.court['p' + pos];
            })
            .filter(function (n) {
              return n != null;
            })
            .join(',')
        ) +
        '">';
      [4, 3, 2, 5, 6, 1].forEach(function (pos) {
        var p = playerInfo(m, cur.court['p' + pos]),
          s = livePlayerStats(p);
        h += livePlayerCard(pos, p, s);
      });
    }
    h +=
      '</div></div></section>' +
      rallyTimeline(
        C.data.empty
          ? []
          : C.data.rallies.filter(function (r) {
              return r.set === (+m.currentSet || 1);
            })
      ) +
      '<p class="live-threshold-note">' +
      esc(t('coach.live.thresholdNote')) +
      '</p></div>';
    content.innerHTML = h;
  }
  function focusPlayers() {
    var court = currentCourtNumbers().map(String),
      all = teamPlayers(C.data.match);
    var list = all.filter(function (p) {
      return court.indexOf(String(p.number)) > -1;
    });
    return list.length ? list : all;
  }
  function focusNavigate(step) {
    var list = focusPlayers(),
      idx = list.findIndex(function (p) {
        return String(p.number) === String(C.player);
      });
    if (idx < 0) idx = 0;
    idx = (idx + step + list.length) % list.length;
    C.player = list[idx].number;
    render();
  }
  function miniCourt(position, status) {
    return (
      '<article class="focus-position-card"><h2>' +
      esc(t('coach.live.courtPosition')) +
      '</h2><div class="focus-mini-court"><div class="focus-mini-net"></div>' +
      [4, 3, 2, 5, 6, 1]
        .map(function (p) {
          return '<span class="' + (p === position ? 'active status-' + status : '') + '">' + p + '</span>';
        })
        .join('') +
      '</div><p>' +
      esc(t('coach.live.frontRow')) +
      '<br>' +
      esc(t('coach.live.backRow')) +
      '</p></article>'
    );
  }
  P.LIVE_CFG = LIVE_CFG;
  P.cfg = cfg;
  P.outcome = outcome;
  P.liveSkillEvents = liveSkillEvents;
  P.qualityValue = qualityValue;
  P.positiveQuality = positiveQuality;
  P.blockedAttack = blockedAttack;
  P.canGrade = canGrade;
  P.hasIntermediateContacts = hasIntermediateContacts;
  P.livePlayerStats = livePlayerStats;
  P.alertText = alertText;
  P.liveStatusLabel = liveStatusLabel;
  P.trendSymbol = trendSymbol;
  P.roleChip = roleChip;
  P.formatEff = formatEff;
  P.playerEffText = playerEffText;
  P.liveSetDots = liveSetDots;
  P.liveHeader = liveHeader;
  P.liveEmptyCard = liveEmptyCard;
  P.livePlayerCard = livePlayerCard;
  P.rallyTimeline = rallyTimeline;
  P.renderLiveCourt = renderLiveCourt;
  P.needsLandscape = needsLandscape;
  P.focusPlayers = focusPlayers;
  P.focusNavigate = focusNavigate;
  P.miniCourt = miniCourt;
})();
