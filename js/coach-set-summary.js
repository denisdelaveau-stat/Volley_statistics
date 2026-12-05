/* Volley Live Coach UI — END-OF-SET SUMMARY view (« Fin de set »): one scrollable card per completed set, built from
   the rallies of the Coach View data by js/coach-set-summary-model.js. Spec: docs/specs/UI-COACH-SET-SUMMARY.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts,
    S = window.VolleySetSummary;
  if (!P || !S) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content;

  // ------------------------------------------------------------------ data: coach rallies -> model rallies
  function ownEvent(e) {
    return e && e.player !== 'A' && e.player !== 'T' && e.action !== 'adverse';
  }
  function terminal(r) {
    var acts = r.actions || [];
    for (var i = acts.length - 1; i >= 0; i--) if (acts[i].winningTeam || acts[i].result !== 'neutral') return acts[i];
    return acts[acts.length - 1] || null;
  }
  // Cause of a rally from its last action (UI-COACH-SET-SUMMARY-04).
  function causeOf(r, e) {
    var usWon = r.winner === 'team1';
    if (!e) return { cause: usWon ? 'W' : 'x' };
    if (usWon) {
      if (ownEvent(e) && e.result === 'point')
        return { cause: { attack: 'K', service: 'S', block: 'B' }[e.action] || 'W', playerId: String(e.player) };
      if (e.player === 'A' || e.action === 'adverse') return { cause: 'E' };
      return { cause: 'W' };
    }
    if (ownEvent(e) && e.result === 'error')
      return { cause: { attack: 'a', service: 's', reception: 'r' }[e.action] || 'o', playerId: String(e.player) };
    if (e.player === 'T') return { cause: 'o' };
    if (e.player === 'A' || e.action === 'adverse')
      return { cause: { attack: 'k', service: 'c', block: 'b' }[e.action] || 'x' };
    return { cause: 'x' };
  }
  function receiverOf(r) {
    if (r.serving === 'A') return null;
    var rec = (r.actions || []).filter(function (e) {
      return ownEvent(e) && e.action === 'reception';
    })[0];
    if (!rec) return null;
    return {
      playerId: String(rec.player),
      quality: rec.result === 'error' ? '✕' : rec.result === 'point' ? '✓' : 'O',
    };
  }
  function toModelRallies(rallies) {
    return rallies.map(function (r) {
      var c = causeOf(r, terminal(r)),
        out = {
          winner: r.winner === 'team1' ? 'US' : 'OPP',
          server: r.serving === 'A' ? 'US' : 'OPP',
          rotation: +(String(r.rotation || '').replace(/\D/g, '') || 0) || null,
          cause: c.cause,
          scoreUs: r.scoreA,
          scoreOpp: r.scoreB,
        },
        rec = receiverOf(r);
      if (c.playerId != null) out.playerId = c.playerId;
      if (rec) out.receiver = rec;
      return out;
    });
  }
  function setRallies(setNo) {
    return C.data.rallies.filter(function (r) {
      return r.set === setNo;
    });
  }
  // Completed sets only: a set with a winner under the match rules (VolleySets); the set in progress never.
  function completedSets() {
    var m = C.data.match,
      events = C.data.events || [],
      sets = {},
      out = [];
    C.data.rallies.forEach(function (r) {
      sets[r.set] = true;
    });
    Object.keys(sets)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      })
      .forEach(function (n) {
        var done = window.VolleySets ? !!window.VolleySets.winner(m, events, n) : n < (+m.currentSet || 1);
        if (done) out.push(n);
      });
    return out;
  }
  function setsScoreAfter(setNo, done) {
    var us = 0,
      opp = 0;
    done.forEach(function (n) {
      if (n > setNo) return;
      var rr = setRallies(n),
        last = rr[rr.length - 1];
      if (!last) return;
      if (last.scoreA > last.scoreB) us++;
      else if (last.scoreB > last.scoreA) opp++;
    });
    return { us: us, opp: opp };
  }
  function setsToWin() {
    return window.VolleySets ? window.VolleySets.setsToWin(C.data.match) : 3;
  }
  function players() {
    return ((C.data.match.team && C.data.match.team.roster) || []).map(function (p) {
      return {
        id: String(p.number),
        number: p.number,
        role: P.normalizedRole(p.position),
        name: p.name,
      };
    });
  }
  // Timeouts per set allowed by the match format (2 by default, FIVB 15.4).
  function maxTimeouts() {
    var f = (C.data.match && C.data.match.format) || {};
    return +f.timeoutsPerSet > 0 ? +f.timeoutsPerSet : 2;
  }
  // Timeouts of a set; null when the match has none recorded at all, so the card says « non saisis » rather than an
  // invented 0/2 (UI-COACH-SET-SUMMARY-09).
  function timeoutsFor(setNo) {
    var all = C.data.timeouts;
    if (!Array.isArray(all) || !all.length) return null;
    return all
      .filter(function (x) {
        return +x.set === +setNo;
      })
      .map(function (x) {
        return { team: x.team === 'OPP' ? 'OPP' : 'US', afterRally: +x.afterRally || 0 };
      });
  }
  // Timeouts of a set in the order they were taken (by rally, then recording order).
  function sortedTimeouts(setNo) {
    var list = timeoutsFor(setNo);
    return list
      ? list
          .map(function (x, i) {
            return { x: x, i: i };
          })
          .sort(function (a, b) {
            return a.x.afterRally - b.x.afterRally || a.i - b.i;
          })
          .map(function (o) {
            return o.x;
          })
      : null;
  }
  // The model of a set, on its whole or at its `nth` timeout (0-based, REQ4): only the rallies, the timeouts and the
  // sets score known at that moment.
  function modelFor(setNo, done, nth) {
    var rr = setRallies(setNo),
      to = sortedTimeouts(setNo);
    if (nth != null && to && to[nth]) {
      rr = rr.slice(0, to[nth].afterRally);
      to = to.slice(0, nth + 1);
      done = done.filter(function (n) {
        return n < setNo;
      });
    }
    return S.build({
      setNo: setNo,
      rallies: toModelRallies(rr),
      players: players(),
      timeouts: to,
      timeoutsPerSet: maxTimeouts(),
      setsScore: setsScoreAfter(setNo, done),
    });
  }
  function currentSet() {
    return +C.data.match.currentSet || 1;
  }
  // Timeout recording is offered on the live match only, while the current set is being played.
  function canRecordTimeout() {
    var done = completedSets();
    return !C.data.replay && !C.data.empty && done.indexOf(currentSet()) < 0;
  }
  function recordTimeout(team) {
    var setNo = currentSet(),
      count = (timeoutsFor(setNo) || []).filter(function (x) {
        return x.team === team;
      }).length,
      rr = setRallies(setNo),
      last = rr[rr.length - 1];
    if (!canRecordTimeout() || count >= maxTimeouts()) return false;
    window.VolleyDomain.timeouts.add(C.data.match.id, {
      set: setNo,
      team: team,
      afterRally: rr.length,
      scoreA: last ? last.scoreA : 0,
      scoreB: last ? last.scoreB : 0,
      at: new Date().toISOString(),
    });
    return true;
  }
  function undoTimeout() {
    if (!canRecordTimeout()) return false;
    window.VolleyDomain.timeouts.removeLast(C.data.match.id, currentSet());
    return true;
  }
  function timeoutBar(m) {
    var live = canRecordTimeout(),
      list = m.timeouts || [],
      used = function (team) {
        return list.filter(function (x) {
          return x.team === team;
        }).length;
      },
      button = function (team, label) {
        var n = used(team),
          off = !live || n >= m.timeoutsPerSet;
        return (
          '<button type="button" class="ss-to ' +
          (team === 'US' ? 'us' : 'opp') +
          '" data-timeout-record="' +
          team +
          '"' +
          (off ? ' disabled' : '') +
          '><strong>' +
          esc(label) +
          '</strong><span>' +
          n +
          '/' +
          m.timeoutsPerSet +
          '</span></button>'
        );
      };
    return (
      '<section class="ss-timeouts" aria-label="' +
      esc(t('summary.timeoutRecord')) +
      '">' +
      button('US', t('summary.timeoutUsButton')) +
      button('OPP', t('summary.timeoutOppButton')) +
      '<button type="button" class="ss-to-undo" data-timeout-undo' +
      (live && list.length ? '' : ' disabled') +
      '>' +
      esc(t('summary.timeoutUndo')) +
      '</button>' +
      (live ? '' : '<p>' + esc(t('summary.timeoutReadOnly')) + '</p>') +
      '</section>'
    );
  }

  // ------------------------------------------------------------------ rendering helpers
  var CAUSE = {
    K: function () {
      return t('summary.causeK');
    },
    S: function () {
      return t('summary.causeS');
    },
    B: function () {
      return t('summary.causeB');
    },
    E: function () {
      return t('summary.causeE');
    },
    W: function () {
      return t('summary.causeW');
    },
    a: function () {
      return t('summary.causeA');
    },
    s: function () {
      return t('summary.causeSv');
    },
    r: function () {
      return t('summary.causeR');
    },
    o: function () {
      return t('summary.causeO');
    },
    k: function () {
      return t('summary.causeOppK');
    },
    c: function () {
      return t('summary.causeOppS');
    },
    b: function () {
      return t('summary.causeOppB');
    },
    x: function () {
      return t('summary.causeOppX');
    },
  };
  var ROLE_SHORT = P.ROLE_SHORT;
  function badgeA() {
    return '<span class="ss-badge-a" aria-label="' + esc(t('coach.opponent')) + '">A</span>';
  }
  function chip(text, cls) {
    return '<span class="ss-chip ' + (cls || '') + '">' + text + '</span>';
  }
  function signed(n) {
    return (n > 0 ? '+' : '') + n;
  }
  function kpiCard(title, value, sub, state, extra) {
    return (
      '<article class="ss-card ss-kpi" data-status="' +
      state +
      '"><span class="ss-dot" aria-hidden="true"></span><h3>' +
      esc(title) +
      '</h3><div class="ss-kpi-value' +
      (state === 'neutral' ? ' neutral' : '') +
      '">' +
      value +
      (extra || '') +
      '</div><p>' +
      sub +
      '</p></article>'
    );
  }
  function detailLine(m, i) {
    if (!i) return t('summary.detailStart');
    var r = m.rallies[i - 1],
      sc = m.scores[i],
      who = r.cause === 'c' || r.cause === 'r' ? (r.receiver ? r.receiver.playerId : r.playerId) : r.playerId,
      cause =
        CAUSE[r.cause]() +
        (who == null
          ? ''
          : r.cause === 'c' || r.cause === 'r'
            ? ' ' + t('summary.receptionBy', { player: who })
            : ' #' + who);
    return (
      t('summary.detailRally', { n: i, us: sc.us, opp: sc.opp }) +
      ' · ' +
      (r.server === 'US' ? t('summary.serveUs') : t('summary.serveOpp')) +
      ' · ' +
      (r.rotation ? 'P' + r.rotation : 'P?') +
      ' · <strong>' +
      (r.winner === 'US' ? t('summary.pointUs') : t('summary.pointOpp')) +
      '</strong> · ' +
      esc(cause)
    );
  }

  // Score-gap chart (UI-COACH-SET-SUMMARY-12): viewBox 640 × 214, margins 30 / 10 / 22 / 22.
  var GW = 640,
    GH = 214,
    ML = 30,
    MR = 10,
    MT = 22,
    MB = 22;
  function geometry(m) {
    var M = S.gapRange(m.gap),
      n = Math.max(1, m.rallyCount),
      w = GW - ML - MR,
      h = GH - MT - MB;
    return {
      M: M,
      x: function (i) {
        return +(ML + (i * w) / n).toFixed(2);
      },
      y: function (g) {
        return +(MT + ((M - g) * h) / (2 * M)).toFixed(2);
      },
    };
  }
  function chartSVG(m) {
    var g = geometry(m),
      zero = g.y(0),
      pts = m.gap.map(function (v, i) {
        return g.x(i) + ',' + g.y(v);
      }),
      area = 'M' + pts.join(' L') + ' L' + g.x(m.rallyCount) + ',' + zero + ' L' + g.x(0) + ',' + zero + ' Z',
      h = '';
    h +=
      '<svg class="ss-chart" viewBox="0 0 ' +
      GW +
      ' ' +
      GH +
      '" role="img" aria-label="' +
      esc(t('summary.chartLabel')) +
      '" preserveAspectRatio="none"><defs>' +
      '<linearGradient id="ssGapUp" gradientUnits="userSpaceOnUse" x1="0" y1="' +
      zero +
      '" x2="0" y2="' +
      MT +
      '"><stop offset="0" style="stop-color:var(--coach-green,#19edba);stop-opacity:.30"/><stop offset="1" style="stop-color:var(--coach-green,#19edba);stop-opacity:.80"/></linearGradient>' +
      '<linearGradient id="ssGapDown" gradientUnits="userSpaceOnUse" x1="0" y1="' +
      zero +
      '" x2="0" y2="' +
      (GH - MB) +
      '"><stop offset="0" style="stop-color:var(--ss-loss-area,#ff5a5a);stop-opacity:.35"/><stop offset="1" style="stop-color:var(--ss-loss-area,#ff5a5a);stop-opacity:.90"/></linearGradient>' +
      '<clipPath id="ssClipUp"><rect x="0" y="0" width="' +
      GW +
      '" height="' +
      zero +
      '"/></clipPath><clipPath id="ssClipDown"><rect x="0" y="' +
      zero +
      '" width="' +
      GW +
      '" height="' +
      (GH - zero) +
      '"/></clipPath></defs>';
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
    h +=
      '<path class="ss-area-up" d="' +
      area +
      '" fill="url(#ssGapUp)" clip-path="url(#ssClipUp)"/><path class="ss-area-down" d="' +
      area +
      '" fill="url(#ssGapDown)" clip-path="url(#ssClipDown)"/>';
    // Run bands: a 5 % white overlay with a cap and a label; they never tint the green and red areas.
    m.bands.forEach(function (b) {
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
        (GH - MT - MB) +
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
        (us ? b.length + '–0' : 'A ' + b.length + '–0') +
        '</text></g>';
    });
    (m.timeouts || []).forEach(function (to) {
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
        (GH - MB) +
        '"/><rect x="' +
        (lx - 26) +
        '" y="2" width="52" height="16" rx="8"/><text x="' +
        lx +
        '" y="14" text-anchor="middle">' +
        esc(us ? t('summary.timeoutUs') : t('summary.timeoutOpp')) +
        '</text></g>';
    });
    h += '<polyline class="ss-curve" points="' + pts.join(' ') + '"/>';
    for (var i = 10; i <= m.rallyCount; i += 10)
      h +=
        '<text class="ss-axis ss-x" x="' +
        g.x(i) +
        '" y="' +
        (GH - 6) +
        '" text-anchor="middle">' +
        m.scores[i].us +
        '–' +
        m.scores[i].opp +
        '</text>';
    h +=
      '<line class="ss-cursor" data-ss-cursor-line x1="0" x2="0" y1="' +
      MT +
      '" y2="' +
      (GH - MB) +
      '"/><circle class="ss-cursor-dot" data-ss-cursor-dot r="5" cx="0" cy="' +
      zero +
      '"/></svg>';
    return h;
  }
  function placeCursor(m, i) {
    var g = geometry(m),
      line = content.querySelector('[data-ss-cursor-line]'),
      dot = content.querySelector('[data-ss-cursor-dot]'),
      detail = content.querySelector('[data-ss-detail]');
    if (line) {
      line.setAttribute('x1', g.x(i));
      line.setAttribute('x2', g.x(i));
    }
    if (dot) {
      dot.setAttribute('cx', g.x(i));
      dot.setAttribute('cy', g.y(m.gap[i]));
    }
    if (detail) detail.innerHTML = detailLine(m, i);
  }
  function bars(rows, cls) {
    var max = Math.max.apply(
      null,
      rows
        .map(function (r) {
          return r[1];
        })
        .concat([0])
    );
    return rows
      .map(function (r) {
        return (
          '<div class="ss-bar-row"><span class="' +
          (r[2] || '') +
          '">' +
          esc(r[0]) +
          '</span><div class="ss-track"><i class="' +
          cls +
          '" style="width:' +
          (max ? Math.max(0, (r[1] * 100) / max) : 0).toFixed(1) +
          '%"></i></div><strong>' +
          r[1] +
          '</strong></div>'
        );
      })
      .join('');
  }
  function quality(rec) {
    if (!rec.n) return '–';
    return (
      rec.n +
      ' · <b class="q-good">✓' +
      rec.good +
      '</b> <b class="q-neutral">O' +
      rec.neutral +
      '</b> <b class="q-bad">✕' +
      rec.bad +
      '</b>'
    );
  }
  function suggestionText(s, nextSet) {
    if (s.rule === 'errors')
      return t(
        s.type === 'attack'
          ? 'summary.sugErrorsAttack'
          : s.type === 'serve'
            ? 'summary.sugErrorsServe'
            : 'summary.sugErrorsReception',
        { n: s.n, d: s.d, pct: s.pct }
      );
    if (s.rule === 'rotation') return t('summary.sugRotation', { rotation: s.rotation, won: s.won, lost: s.lost });
    if (s.rule === 'targeted') return t('summary.sugTargeted', { player: s.number, pct: s.pct });
    if (s.rule === 'run') return t('summary.sugRun', { n: s.n, set: nextSet });
    if (s.rule === 'scorer') return t('summary.sugScorer', { player: s.number, pct: s.pct });
    return t('summary.sugFallback', { player: s.number, n: s.n });
  }

  // ------------------------------------------------------------------ view
  // « Synthèse » (C.view 'set-summary', REQ4): one page for the moments of the match, chosen in a drop-down list in
  // chronological order — each recorded timeout (the set up to that rally), each end of set, and on the live match
  // the set in progress (« En cours », with the timeout buttons, UI-COACH-SET-SUMMARY-25). It opens on the set in
  // progress when there is one, else on the last end of set; C.summarySet (capture, end of set) opens that set.
  function liveSet(done) {
    var cur = currentSet();
    return !C.data.replay && !C.data.empty && done.indexOf(cur) < 0 ? cur : null;
  }
  function moments() {
    var done = completedSets(),
      live = liveSet(done),
      sets = live ? done.concat([live]) : done,
      list = [];
    sets.forEach(function (n) {
      var rr = setRallies(n),
        last = rr[rr.length - 1];
      (sortedTimeouts(n) || []).forEach(function (x, i) {
        if (x.afterRally > rr.length) return;
        var r = rr[x.afterRally - 1];
        list.push({
          key: n + ':t' + i,
          set: n,
          nth: i,
          kind: 'timeout',
          team: x.team,
          a: r ? r.scoreA : 0,
          b: r ? r.scoreB : 0,
        });
      });
      list.push({
        key: n + (n === live ? ':now' : ':end'),
        set: n,
        nth: null,
        kind: n === live ? 'now' : 'end',
        a: last ? last.scoreA : 0,
        b: last ? last.scoreB : 0,
      });
    });
    return list;
  }
  function momentLabel(x) {
    var p = { set: x.set, score: x.a + '–' + x.b };
    if (x.kind === 'timeout') return t(x.team === 'OPP' ? 'summary.momentTimeoutOpp' : 'summary.momentTimeoutUs', p);
    return t(x.kind === 'now' ? 'summary.momentNow' : 'summary.momentEnd', p);
  }
  function currentMoment(list) {
    var found = list.filter(function (x) {
      return x.key === C.summaryMoment;
    })[0];
    if (!found && C.summarySet != null)
      found = list.filter(function (x) {
        return x.set === +C.summarySet && x.kind !== 'timeout';
      })[0];
    found = found || list[list.length - 1];
    C.summaryMoment = found.key;
    C.summarySet = found.set;
    return found;
  }
  function renderSetSummary() {
    var done = completedSets(),
      list = moments();
    if (!list.length) {
      content.innerHTML =
        '<section class="ss-view"><div class="ss-top"><button type="button" class="ss-back" data-summary-close aria-label="' +
        esc(t('summary.back')) +
        '">‹ <span>' +
        esc(t('summary.back')) +
        '</span></button></div><h1 class="coach-title" tabindex="-1">' +
        esc(t('summary.noneTitle')) +
        '</h1><p class="coach-subtitle">' +
        esc(t('summary.noneHint')) +
        '</p></section>';
      return;
    }
    var moment = currentMoment(list),
      timeout = moment.kind === 'now',
      atTimeout = moment.kind === 'timeout',
      m = modelFor(moment.set, done, moment.nth),
      next = C.summarySet + 1,
      setOver = moment.kind === 'end',
      lastOfMatch = setOver && (m.setsScore.us >= setsToWin() || m.setsScore.opp >= setsToWin());
    if (C.summaryCursor == null || C.summaryCursor > m.rallyCount)
      C.summaryCursor = setOver ? m.defaultCursor : m.rallyCount;
    P.summaryModel = m;
    var h = '<section class="ss-view" data-set="' + m.setNo + '">';
    // 1. Top bar
    h +=
      '<div class="ss-top"><button type="button" class="ss-back" data-summary-close aria-label="' +
      esc(t('summary.back')) +
      '">‹ <span>' +
      esc(t('summary.back')) +
      '</span></button><div class="coach-brand"><span class="coach-ball" aria-hidden="true">◉</span><b>VOLLEY <span>LIVE</span></b></div><span class="ss-pill ' +
      (setOver ? (m.won ? 'won' : 'lost') : 'timeout') +
      '"><i aria-hidden="true"></i>' +
      esc(setOver ? t('summary.pill') : atTimeout ? t('summary.atTimeoutPill') : t('summary.timeoutPill')) +
      '</span></div>';
    // 2. Title
    h +=
      '<h1 class="coach-title" tabindex="-1">' +
      esc(t('summary.title')) +
      '<span class="dot">.</span></h1><p class="coach-subtitle">' +
      esc(
        timeout
          ? t('summary.timeoutSubtitle', { set: m.setNo, n: m.rallyCount })
          : atTimeout
            ? t('summary.atTimeoutSubtitle', { set: m.setNo, n: m.rallyCount, score: moment.a + '–' + moment.b })
            : t(lastOfMatch ? 'summary.subtitleLast' : 'summary.subtitle', { n: m.rallyCount, next: next })
      ) +
      '</p>';
    // 3. Moment selector (drop-down, chronological); on the set in progress, the timeout buttons
    h +=
      '<label class="ss-moment"><span>' +
      esc(t('summary.momentLabel')) +
      '</span><select data-summary-moment>' +
      list
        .map(function (x) {
          return (
            '<option value="' +
            x.key +
            '"' +
            (x.key === moment.key ? ' selected' : '') +
            '>' +
            esc(momentLabel(x)) +
            '</option>'
          );
        })
        .join('') +
      '</select></label>';
    if (timeout) h += timeoutBar(m);
    // 4. Score banner
    var to = m.timeouts
      ? t('summary.timeouts', {
          us: m.timeouts.filter(function (x) {
            return x.team === 'US';
          }).length,
          opp: m.timeouts.filter(function (x) {
            return x.team === 'OPP';
          }).length,
          max: m.timeoutsPerSet,
        })
      : t('summary.timeoutsNone');
    h +=
      '<section class="ss-card ss-banner"><div class="ss-team us"><span>' +
      esc(t('summary.us')) +
      '</span><strong>' +
      m.score.us +
      '</strong></div><div class="ss-dash" aria-hidden="true">–</div><div class="ss-team opp">' +
      badgeA() +
      '<strong>' +
      m.score.opp +
      '</strong></div><div class="ss-meta"><span>SET ' +
      m.setNo +
      ' · SETS ' +
      m.setsScore.us +
      '–' +
      m.setsScore.opp +
      '</span><span>' +
      esc(to) +
      '</span></div><div class="ss-result ' +
      (!setOver ? 'live' : m.won ? 'won' : 'lost') +
      '"><i aria-hidden="true">◉</i> ' +
      esc(!setOver ? t('summary.setLive') : m.won ? t('summary.setWon') : t('summary.setLost')) +
      '</div></section>';
    // 5. KPIs (UI-COACH-SET-SUMMARY-10)
    var na = '<span class="ss-na">NA</span>';
    h +=
      '<section class="ss-kpis">' +
      kpiCard(
        'Side-out',
        m.so.d >= S.CONFIG.minSample ? m.so.pct + '%' : na,
        esc(t('summary.kpiSo', { n: m.so.n, d: m.so.d })),
        m.status.so
      ) +
      kpiCard(
        'Break point',
        m.bp.d >= S.CONFIG.minSample ? m.bp.pct + '%' : na,
        esc(t('summary.kpiBp', { n: m.bp.n, d: m.bp.d })),
        m.status.bp
      ) +
      kpiCard(
        t('summary.kpiErrors'),
        m.errors.d >= S.CONFIG.minSample ? String(m.errors.n) : na,
        m.errors.d >= S.CONFIG.minSample
          ? esc(t('summary.kpiErrorsSub', { pct: m.errors.pct }))
          : esc(m.errors.n + '/' + m.errors.d),
        m.status.errors,
        m.errors.d >= S.CONFIG.minSample ? ' <small>/ ' + m.errors.d + '</small>' : ''
      ) +
      kpiCard(
        t('summary.kpiRun'),
        '+' + m.maxRun.us,
        esc(t('summary.kpiRunSub')),
        m.status.run,
        ' <small>/ –' + m.maxRun.opp + '</small>'
      ) +
      '</section>';
    // 6. Score-gap chart, scrubber, momentum
    h +=
      '<section class="ss-card ss-gap"><div class="ss-card-head"><h2>' +
      esc(t('summary.chartTitle')) +
      '</h2>' +
      chip(esc(t('summary.chartChip'))) +
      '</div>' +
      chartSVG(m) +
      '<label class="ss-scrub"><span>Rally</span><input type="range" min="0" max="' +
      m.rallyCount +
      '" step="1" value="' +
      C.summaryCursor +
      '" data-summary-scrub aria-label="' +
      esc(t('summary.scrubLabel')) +
      '"></label><p class="ss-detail" data-ss-detail aria-live="polite"></p><p class="ss-legend">' +
      esc(t('summary.legend')) +
      '</p><div class="ss-momentum"><div><h3>' +
      esc(t('coach.momentum10')) +
      '</h3><div class="ss-dots">' +
      m.momentum.rallies
        .map(function (w) {
          return (
            '<span class="ss-mdot ' +
            (w === 'US' ? 'us' : 'opp') +
            '" aria-label="' +
            esc(w === 'US' ? t('summary.pointUs') : t('summary.pointOpp')) +
            '">' +
            (w === 'US' ? 'N' : 'A') +
            '</span>'
          );
        })
        .join('') +
      '</div></div><div class="ss-mcount"><span class="us">' +
      esc(t('summary.us')) +
      '<strong>' +
      m.momentum.us +
      '</strong></span><b aria-hidden="true">·</b><span class="opp">A<strong>' +
      m.momentum.opp +
      '</strong></span></div></div></section>';
    // 7. Points by cause: every bar of ours green, every bar of A red (UI-COACH-SET-SUMMARY-13)
    var wonRows = [
        [t('summary.barKills'), m.wonBy.K],
        [t('summary.barAces'), m.wonBy.S],
        [t('summary.barBlocks'), m.wonBy.B],
        [t('summary.barOppErrors'), m.wonBy.E],
      ],
      lostRows = [
        [t('summary.barOwnErrors'), m.errors.n, 'own-errors'],
        [t('summary.barOppKills'), m.lostBy.k],
        [t('summary.barOppAces'), m.lostBy.c],
        [t('summary.barOppBlocks'), m.lostBy.b],
      ];
    if (m.wonBy.W) wonRows.push([t('summary.barOther'), m.wonBy.W]);
    if (m.lostBy.x) lostRows.push([t('summary.barOppUnknown'), m.lostBy.x]);
    h +=
      '<section class="ss-causes"><article class="ss-card"><div class="ss-card-head"><h2>' +
      esc(t('summary.weScore')) +
      '</h2>' +
      chip(m.score.us + ' pts') +
      '</div>' +
      bars(wonRows, 'us') +
      '</article><article class="ss-card"><div class="ss-card-head"><h2>' +
      esc(t('summary.theyScore')) +
      '</h2>' +
      chip(m.score.opp + ' pts') +
      '</div>' +
      bars(lostRows, 'opp') +
      '</article></section>';
    // 8. Three findings
    var e = m.errors,
      tg = m.targeted,
      sc = m.scorer;
    h +=
      '<h2 class="ss-section-title">' +
      esc(t('summary.findings')) +
      '</h2><section class="ss-findings"><article class="ss-card ss-finding bad"><span class="ss-icon" aria-hidden="true">△</span><div><h3>' +
      esc(t('summary.whereLose')) +
      '</h3><strong>' +
      e.n +
      ' / ' +
      e.d +
      '</strong><p>' +
      esc(t('summary.whereLoseSub', { pct: e.pct == null ? 'NA' : e.pct })) +
      '</p><p>' +
      esc(
        t('summary.whereLoseDetail', { a: e.attack, s: e.serve, r: e.reception }) +
          (e.other ? ' · ' + t('summary.otherErrors', { n: e.other }) : '')
      ) +
      '</p></div></article><article class="ss-card ss-finding neutral"><span class="ss-icon" aria-hidden="true">◎</span><div><h3>' +
      esc(t('summary.targeted')) +
      '</h3>' +
      (tg
        ? '<strong>#' +
          esc(tg.number) +
          ' · ' +
          tg.share +
          ' %</strong><p>' +
          esc(t('summary.targetedSub', { n: tg.receptions.n, d: m.so.d })) +
          '</p><p class="ss-qchips"><span class="q-good">✓ ' +
          tg.receptions.good +
          '</span><span class="q-neutral">O ' +
          tg.receptions.neutral +
          '</span><span class="q-bad">✕ ' +
          tg.receptions.bad +
          '</span></p>'
        : '<strong class="ss-na">NA</strong><p>' +
          esc(t('summary.targetedNone', { n: m.recordedReceptions })) +
          '</p>') +
      '</div></article><article class="ss-card ss-finding good"><span class="ss-icon" aria-hidden="true">▥</span><div><h3>' +
      esc(t('summary.works')) +
      '</h3>' +
      (sc
        ? '<strong>#' +
          esc(sc.number) +
          ' · ' +
          sc.points +
          ' pts</strong><p>' +
          esc(t('summary.worksSub', { pct: sc.share == null ? 'NA' : sc.share })) +
          '</p>'
        : '<strong class="ss-na">NA</strong>') +
      '<p>' +
      esc(t('summary.worksGift', { n: m.wonBy.E })) +
      '</p></div></article></section>';
    // 9. Rotations (UI-COACH-SET-SUMMARY-15)
    h +=
      '<section class="ss-card ss-rotations"><h2>' +
      esc(t('coach.rotationCompare')) +
      '</h2><p class="coach-subtitle">' +
      esc(t('summary.rotationsSub')) +
      '</p>' +
      m.rotations
        .map(function (x) {
          var cls =
            m.weakest && m.weakest.rotation === x.rotation
              ? 'weak'
              : m.best && m.best.rotation === x.rotation
                ? 'best'
                : '';
          return (
            '<div class="ss-rot ' +
            cls +
            '"><span>P' +
            x.rotation +
            '</span><div class="ss-track"><i style="width:' +
            (x.total ? Math.max(8, Math.min(100, 50 + x.net * 10)) : 0) +
            '%"></i></div><strong>' +
            signed(x.net) +
            '</strong><small>SO ' +
            S.ratioText(x.so) +
            ' · BP ' +
            S.ratioText(x.bp) +
            '</small></div>'
          );
        })
        .join('') +
      '<p class="coach-note">' +
      esc(t('summary.rotationsNote')) +
      '</p></section><section class="ss-awards"><article class="ss-card ss-award best"><span class="ss-icon" aria-hidden="true">♛</span><div><h3>' +
      esc(t('coach.bestRotation')) +
      '</h3><strong>' +
      (m.best ? 'P' + m.best.rotation : '—') +
      '</strong><p>' +
      (m.best ? esc(t('summary.awardRallies', { won: m.best.won, lost: m.best.lost })) : '') +
      '</p></div></article><article class="ss-card ss-award weak"><span class="ss-icon" aria-hidden="true">△</span><div><h3>' +
      esc(t('coach.watch')) +
      '</h3><strong>' +
      (m.weakest ? 'P' + m.weakest.rotation : '—') +
      '</strong><p>' +
      (m.weakest ? esc(t('summary.awardRallies', { won: m.weakest.won, lost: m.weakest.lost })) : '') +
      '</p></div></article></section>';
    // 10. Players
    h +=
      '<section class="ss-card ss-players"><div class="ss-card-head"><h2>' +
      esc(t('coach.players')) +
      '</h2>' +
      chip(esc(t('summary.shown', { n: m.players.length }))) +
      '</div><table><thead><tr><th scope="col">' +
      esc(t('capture.colPlayer')) +
      '</th><th scope="col" class="num">' +
      esc(t('summary.colPoints')) +
      '</th><th scope="col" class="num ss-wide">' +
      esc(t('summary.colErrors')) +
      '</th><th scope="col" class="ss-wide">' +
      esc(t('summary.colReceptions')) +
      '</th></tr></thead><tbody data-open-list="' +
      esc(
        m.players
          .map(function (p) {
            return p.number;
          })
          .join(',')
      ) +
      '">' +
      (m.players.length
        ? m.players
            .map(function (p) {
              // A row opens the player sheet (UI-PLAYER-CARD-73), on its tab « Match » once the tabs exist.
              return (
                '<tr data-open-player="' +
                esc(p.number) +
                '" data-open-origin="set-summary" data-open-tab="match" tabindex="0" aria-label="' +
                esc(t('player.openSheetOf', { name: '#' + p.number })) +
                '"><td><span class="ss-bubble role-' +
                esc(p.role || 'libero') +
                '">' +
                esc(p.number) +
                '</span><span class="ss-role">' +
                esc(ROLE_SHORT[p.role] || '') +
                '</span></td><td class="num ss-points">' +
                p.points +
                '</td><td class="num ss-wide' +
                (p.errors >= 3 ? ' ss-many' : '') +
                '">' +
                p.errors +
                '</td><td class="ss-wide">' +
                quality(p.receptions) +
                '</td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="4">–</td></tr>') +
      '</tbody></table><p class="coach-note">' +
      esc(t('summary.playersNote')) +
      '</p></section>';
    // 11. Leads for the next set
    if (m.suggestions.length)
      h +=
        '<h2 class="ss-section-title">' +
        esc(setOver ? t('summary.leadsTitle', { set: next }) : t('summary.timeoutLeadsTitle')) +
        '</h2><ol class="ss-leads">' +
        m.suggestions
          .map(function (s, i) {
            return (
              '<li><span aria-hidden="true">' + (i + 1) + '</span><p>' + esc(suggestionText(s, next)) + '</p></li>'
            );
          })
          .join('') +
        '</ol>';
    // 12. Actions
    var primary = '';
    if (!setOver) primary = '';
    else if (lastOfMatch && window.VolleyMatchHub && window.VolleyMatchHub.openReports)
      primary =
        '<button type="button" class="ss-primary" data-summary-report>' + esc(t('summary.matchReport')) + ' ▶</button>';
    else if (!lastOfMatch && C.summaryOrigin === 'capture' && m.setNo === done[done.length - 1])
      primary =
        '<button type="button" class="ss-primary" data-summary-next>' +
        esc(t('summary.nextSet', { set: next })) +
        ' ▶</button>';
    h +=
      '<div class="ss-actions' +
      (primary ? '' : ' single') +
      '"><button type="button" class="ss-secondary" data-summary-close>' +
      esc(t('common.close')) +
      '</button>' +
      primary +
      '</div>';
    // 13. Footer: integrity check
    h +=
      '<footer class="coach-footer ss-footer"><span>' +
      esc(
        t('summary.integrity', {
          us: m.score.us,
          opp: m.score.opp,
          n: m.rallyCount,
          mark: m.integrity.ok ? '✓' : '✕',
        })
      ) +
      (m.integrity.ok ? '' : ' <b class="ss-warning">' + esc(t('summary.inconsistent')) + '</b>') +
      '</span><span>' +
      esc(t('summary.footer')) +
      ' · VOLLEY LIVE</span></footer></section>';
    content.innerHTML = h;
    placeCursor(m, C.summaryCursor);
  }
  function scrub(value) {
    if (!P.summaryModel) return;
    C.summaryCursor = Math.max(0, Math.min(P.summaryModel.rallyCount, +value || 0));
    placeCursor(P.summaryModel, C.summaryCursor);
  }

  P.completedSets = completedSets;
  P.summaryMoments = moments;
  // For the visual home screen (UI-COACH-HOME): the same model as the cards.
  P.summaryModelFor = function (setNo) {
    return modelFor(setNo, completedSets());
  };
  P.recordTimeout = recordTimeout;
  P.undoTimeout = undoTimeout;
  P.renderSetSummary = renderSetSummary;
  P.summaryScrub = scrub;
  P.summaryRallies = toModelRallies;
})();
