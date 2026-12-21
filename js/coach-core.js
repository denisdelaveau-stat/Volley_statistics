/* Volley Live Coach UI — shared core: storage keys, state, data loading, rally model, metrics, shared cards and empty states
   Spec: docs/specs/UI-COACH.md, DOM-STATS. */
(function () {
  'use strict';
  var KM = window.VolleyDomain.STORAGE.captureMatch,
    KE = window.VolleyDomain.STORAGE.captureEvents,
    KR = window.VolleyDomain.STORAGE.analysisReplay,
    KRS = window.VolleyDomain.STORAGE.analysisReplaySource,
    KU = window.VolleyDomain.STORAGE.analysisUnloaded;
  var screen = document.getElementById('coachScreen'),
    content = document.getElementById('coachContent');
  if (!screen || !content) return;
  var C = {
    view: 'overview',
    period: 'set',
    phase: 'all',
    rotation: null,
    matrixView: 'percent', // « Vue globale des rotations »: percent (default) or numbers
    rotationView: 'consolidated', // « Comparaison des rotations »: consolidated (default) or detail
    role: 'all',
    player: null,
    skill: 'summary',
    detailHistory: false,
    focusOrigin: 'live-court',
    data: null,
    sourceToken: null,
    // End-of-set summary: displayed set, scrubber position, where « Fermer » returns ('capture' or a Coach View tab),
    // and whether the live match is forced over a session replay.
    summarySet: null,
    summaryMoment: null,
    summaryCursor: null,
    summaryOrigin: 'overview',
    forceLive: false,

    // « Rallye Matrix » (UI-COACH-MATRIX): set shown, column order and visible rallies, as on the spectator GRAPH.
    matrixSet: null,
    matrixOrder: 'oldestFirst',
    matrixWindow: 'all',
    matrixRole: 'all',
    matrixStatus: [],
    // Visual home screen (UI-COACH-HOME): scroll position kept while a page is open.
    homeScroll: 0,
  };
  // Rotation rules come from the shared engine (js/index-rotation.js), the same as the capture screen.
  var Rotation = window.VolleyRotation;
  var POS = window.VolleyDomain.court.POS,
    rotate = window.VolleyDomain.court.rotate,
    initialServing = Rotation.initialServing;
  var t = window.VolleyI18n.t;
  // Role labels of every screen (UI-PLAYER-CARD-20, decision D6): long label and chip code from js/shared-player-ui.js.
  var PUI = window.VolleyPlayerUI;
  var ROLE = {
    setter: PUI.roleLong('setter'),
    oh: PUI.roleLong('oh'),
    mb: PUI.roleLong('mb'),
    opp: PUI.roleLong('opp'),
    libero: PUI.roleLong('libero'),
  };
  var ROLE_SHORT = {
    setter: PUI.roleShort('setter'),
    oh: PUI.roleShort('oh'),
    mb: PUI.roleShort('mb'),
    opp: PUI.roleShort('opp'),
    libero: PUI.roleShort('libero'),
  };
  var esc = window.VolleyDom.esc;
  function read(k, fallback) {
    try {
      var x = JSON.parse(localStorage.getItem(k) || 'null');
      return x == null ? fallback : x;
    } catch (e) {
      return fallback;
    }
  }
  function clone(x) {
    return JSON.parse(JSON.stringify(x));
  }
  function pct(n, d) {
    return d ? Math.round((n * 100) / d) : null;
  }
  function pctText(n, d, sign) {
    var v = pct(n, d);
    return v == null ? 'NA' : (sign && v > 0 ? '+' : '') + v + '%';
  }
  function num(v) {
    return v == null ? 'NA' : String(v);
  }
  function playerInfo(match, n) {
    var r = (match && match.team && match.team.roster) || [];
    for (var i = 0; i < r.length; i++) if (String(r[i].number) === String(n)) return r[i];
    return { number: n, name: 'Joueur ' + n, position: '' };
  }
  function teamPlayers(match) {
    return ((match && match.team && match.team.roster) || []).filter(function (p) {
      return p.present !== false;
    });
  }
  // Line-up of a set (FIVB 7.3.2: it may change from set to set); the current set by default.
  function setLineup(match, setNo) {
    return window.VolleyDomain.lineup.forSet(match || {}, setNo || (match && match.currentSet) || 1);
  }
  function setterNumber(match, setNo) {
    return (
      (setLineup(match, setNo).startingLineup || {}).setter ||
      (
        teamPlayers(match).filter(function (p) {
          return p.position === 'setter';
        })[0] || {}
      ).number
    );
  }
  function setterZone(match, rot, setNo) {
    var s = setterNumber(match, setNo),
      z = '';
    POS.some(function (k) {
      if (String(rot[k]) === String(s)) {
        z = k;
        return true;
      }
      return false;
    });
    return z || 'p1';
  }
  function rotationTo(match, target, setNo) {
    var r = clone(setLineup(match, setNo).startingRotation || {}),
      guard = 0;
    while (setterZone(match, r, setNo) !== target && guard++ < 6) r = rotate(r);
    return r;
  }

  function emptyData() {
    return {
      empty: true,
      match: {
        id: '',
        name: '',
        status: 'empty',
        currentSet: 1,
        team: { name: t('coach.team'), roster: [] },
        opponent: { name: t('coach.opponent') },
        startingLineup: {},
        startingRotation: {},
        firstRally: {},
      },
      events: [],
      rallies: [],
      demo: false,
      replay: false,
      explicitContext: false,
      sourceFormat: 'empty',
      warnings: [],
      provenance: {
        actions: false,
        scores: false,
        rallies: false,
        phase: false,
        rotation: false,
        lineup: false,
        thresholds: false,
        source: 'empty',
      },
    };
  }
  function replayRaw() {
    try {
      return JSON.parse(sessionStorage.getItem(KR) || 'null');
    } catch (error) {
      return null;
    }
  }
  function liveRaw() {
    try {
      return window.VolleyStatsAdapter && window.VolleyStatsAdapter.fromLocalStorage(localStorage);
    } catch (error) {
      return null;
    }
  }
  function hasLive() {
    return !!liveRaw();
  }
  function load() {
    // TEST mode: the reference match played up to the position of the bar (js/shared-testmode.js, UI-TEST-MODE-04).
    var test = window.VolleyTestMode;
    if (test && test.active()) {
      var played = test.doc();
      if (!played) return emptyData();
      try {
        var tested = window.VolleyStatsAdapter.toCoachData(played);
        tested.empty = false;
        tested.replay = false;
        tested.test = true;
        return tested;
      } catch (error) {
        console.error('Coach data adapter (test mode):', error);
        return emptyData();
      }
    }
    // TEST MODE (removable) — end
    // Opened by the capture at the end of a set: the live match, whatever replay the session holds (UI-COACH-SET-SUMMARY).
    if (!C.forceLive && sessionStorage.getItem(KU) === '1') return emptyData();
    try {
      if (window.VolleyStatsAdapter) {
        var replay = C.forceLive ? null : replayRaw(),
          raw = replay || liveRaw();
        if (raw) {
          var data = window.VolleyStatsAdapter.toCoachData(raw);
          data.empty = false;
          data.replay = !!replay;
          return data;
        }
      }
    } catch (error) {
      console.error('Coach data adapter:', error);
    }
    var m = read(KM, null),
      e = read(KE, []);
    if (!m) return emptyData();
    return {
      empty: false,
      match: m,
      events: Array.isArray(e) ? e : [],
      timeouts: window.VolleyDomain.timeouts.read(m.id),
      demo: false,
      replay: false,
      explicitContext: false,
      sourceFormat: 'volley-live-capture v1',
      warnings: [t('coach.inferredWarning')],
      provenance: {
        actions: true,
        scores: true,
        rallies: true,
        phase: false,
        rotation: false,
        lineup: false,
        thresholds: false,
        source: 'capture-v1-inferred-context',
      },
    };
  }
  function buildRallies(match, events) {
    var sets = {},
      ordered = [];
    events.forEach(function (e) {
      var s = +e.set || 1;
      (sets[s] || (sets[s] = [])).push(e);
    });
    Object.keys(sets)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      })
      .forEach(function (setNo) {
        var steps = Rotation.trace(match, sets[setNo], setNo).steps,
          pending = [],
          rallyLineup = null;
        sets[setNo].forEach(function (e, eventIndex) {
          var rot = steps[eventIndex].rot,
            serving = steps[eventIndex].serving;
          if (!pending.length) rallyLineup = clone(rot);
          pending.push(e);
          if (!e.winningTeam) return;
          var z = setterZone(match, rot, setNo),
            r = {
              set: setNo,
              actions: pending.slice(),
              winner: e.winningTeam,
              scoreA: +e.scoreA || 0,
              scoreB: +e.scoreB || 0,
              serving: serving,
              phase: serving === 'A' ? 'serve' : 'receive',
              rotation: z,
              rotationLabel: z.toUpperCase(),
              lineup: clone(rallyLineup || rot),
              onCourt: POS.map(function (k) {
                return (rallyLineup || rot)[k];
              }),
            };
          ordered.push(r);
          pending = [];
          rallyLineup = null;
        });
      });
    return ordered;
  }
  function currentState(match, rallies, setNo) {
    if (C.data && C.data.explicitContext) {
      var explicit = rallies.filter(function (r) {
          return r.set === setNo;
        }),
        last = explicit[explicit.length - 1],
        rot = last && last.lineup ? clone(last.lineup) : clone(setLineup(match, setNo).startingRotation || {}),
        serving = last ? (last.winner === 'team1' ? 'A' : 'B') : initialServing(match, setNo);
      if (last && last.phase === 'receive' && last.winner === 'team1') rot = rotate(rot);
      return {
        serving: serving,
        rot: rot,
        rotation: setterZone(match, rot, setNo),
        court: Rotation.onCourt(match, rot, { serving: serving }),
      };
    }
    var setEvents = (C.data.events || []).filter(function (e) {
        return (+e.set || 1) === setNo;
      }),
      state = Rotation.trace(match, setEvents, setNo);
    // rot: rotation slots (setter zone, rotation analysis); court: players on court, libero included (display).
    return {
      serving: state.serving,
      rot: state.rot,
      rotation: setterZone(match, state.rot, setNo),
      court: Rotation.onCourt(match, state.rot, state),
    };
  }
  function setSummary(match, rallies) {
    if (match.demoSetWins) return { a: match.demoSetWins.a, b: match.demoSetWins.b };
    var wonA = 0,
      wonB = 0,
      current = +match.currentSet || 1,
      max =
        C.data && C.data.explicitContext
          ? Math.max.apply(
              null,
              rallies
                .map(function (r) {
                  return r.set;
                })
                .concat([current])
            )
          : current - 1;
    // Sets won count completed sets only, the current one included once it is over (DOM-MATCH): a set just ended
    // reads « SETS 1–1 », not « 1–0 », as on the end-of-set card.
    var Sets = window.VolleySets,
      events = (C.data && C.data.events) || [];
    if (Sets && Sets.winner && events.length) {
      var lastSet = Math.max.apply(
        null,
        rallies
          .map(function (r) {
            return r.set;
          })
          .concat([current])
      );
      for (var n = 1; n <= lastSet; n++) {
        var w = Sets.winner(match, events, n);
        if (w === 'team1') wonA++;
        else if (w === 'team2') wonB++;
      }
      return { a: wonA, b: wonB };
    }
    for (var s = 1; s <= max; s++) {
      var rr = rallies.filter(function (r) {
          return r.set === s;
        }),
        last = rr[rr.length - 1];
      if (last) {
        if (last.scoreA > last.scoreB) wonA++;
        else if (last.scoreB > last.scoreA) wonB++;
      }
    }
    return { a: wonA, b: wonB };
  }
  function selectedRallies() {
    var all = C.data.rallies,
      m = C.data.match,
      cur = +m.currentSet || 1;
    if (C.period === 'match') return all;
    if (C.period === 'last10') return all.slice(-10);
    return all.filter(function (r) {
      return r.set === cur;
    });
  }
  function selectedEvents() {
    var a = [];
    selectedRallies().forEach(function (r) {
      a = a.concat(r.actions);
    });
    return a;
  }
  function ownEvent(e) {
    return e.player !== 'A' && e.player !== 'T';
  }
  function metrics(rallies, events) {
    var so = rallies.filter(function (r) {
        return r.phase === 'receive';
      }),
      bp = rallies.filter(function (r) {
        return r.phase === 'serve';
      }),
      soW = so.filter(function (r) {
        return r.winner === 'team1';
      }).length,
      bpW = bp.filter(function (r) {
        return r.winner === 'team1';
      }).length;
    var att = events.filter(function (e) {
        return ownEvent(e) && e.action === 'attack';
      }),
      kills = att.filter(function (e) {
        return e.result === 'point';
      }).length,
      ae = att.filter(function (e) {
        return e.result === 'error';
      }).length;
    var rec = events.filter(function (e) {
        return ownEvent(e) && e.action === 'reception';
      }),
      recP = rec.filter(function (e) {
        return window.VolleyPlayer.receptionGrade(e) === 2;
      }).length;
    var srv = window.VolleyPlayer.serveTally(
      events.filter(function (e) {
        return ownEvent(e) && e.action === 'service';
      })
    );
    var blk = events.filter(function (e) {
        return ownEvent(e) && e.action === 'block';
      }),
      bpnt = blk.filter(function (e) {
        return e.result === 'point';
      }).length,
      btouch = blk.filter(function (e) {
        return e.result !== 'error';
      }).length;
    return {
      so: { n: soW, d: so.length },
      bp: { n: bpW, d: bp.length },
      att: { kills: kills, errors: ae, d: att.length, n: kills - ae },
      rec: { n: recP, d: rec.length },
      serve: { aces: srv.aces, errors: srv.x, d: srv.n, graded: srv.graded, value: srv.value },
      block: { points: bpnt, touches: btouch, d: blk.length },
    };
  }
  // Team figures, [green from, orange from] in percent. rec: good receptions (grade 2), on the limits of an outside
  // hitter (DOM-THRESHOLDS-07); serve: serves that trouble the opponent, (aces + good) / serves.
  var TARGETS = { so: [60, 45], bp: [40, 25], att: [35, 15], rec: [50, 35], serve: [40, 25] };
  function status(kind, v, d) {
    var limits = TARGETS[kind];
    if (!d || d < 3 || !limits) return 'neutral';
    return v >= limits[0] ? 'strong' : v >= limits[1] ? 'watch' : 'critical';
  }
  function periodLabel() {
    return C.period === 'match'
      ? t('coach.periodMatch')
      : C.period === 'last10'
        ? t('coach.periodLast10')
        : t('common.setLower', { set: C.data.match.currentSet || 1 });
  }
  function scoreNow() {
    var rr = C.data.rallies.filter(function (r) {
        return r.set === (+C.data.match.currentSet || 1);
      }),
      last = rr[rr.length - 1];
    return last ? { a: last.scoreA, b: last.scoreB } : { a: 0, b: 0 };
  }
  function periodButtons() {
    return (
      '<div class="coach-period" aria-label="' +
      esc(t('coach.period')) +
      '">' +
      [
        ['set', t('common.setN', { set: C.data.match.currentSet || 1 })],
        ['match', t('coach.periodMatchUpper')],
        ['last10', t('coach.periodLast10Upper')],
      ]
        .map(function (x) {
          return (
            '<button type="button" data-period="' +
            x[0] +
            '" class="' +
            (C.period === x[0] ? 'active' : '') +
            '">' +
            x[1] +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function footer() {
    var source = C.data.empty
      ? t('coach.sourceNone')
      : C.data.test // TEST MODE (removable)
        ? t('coach.sourceTest') // TEST MODE (removable)
        : C.data.replay
          ? t('coach.sourceReplay')
          : C.data.explicitContext
            ? t('coach.sourceV21')
            : t('coach.sourceLive');
    return '<footer class="coach-footer"><span>' + source + '</span></footer>';
  }
  function provenance(kind) {
    return !!(C.data && C.data.provenance && C.data.provenance[kind] === true);
  }
  function auditBadge() {
    return '';
  }
  function demoOnly() {
    return !!(C.data && C.data.demo);
  }
  function auditClass() {
    return '';
  }
  function auditAttr(kind) {
    return (
      ' data-json-backed="' +
      (provenance(kind) ? 'true' : 'false') +
      '" data-demo-only="' +
      (demoOnly() ? 'true' : 'false') +
      '"'
    );
  }
  function kpi(title, value, sample, cls, kind) {
    kind = kind || 'actions';
    return (
      '<article class="coach-card coach-kpi ' +
      cls +
      auditClass() +
      '"' +
      auditAttr(kind) +
      '><span class="status" aria-hidden="true"></span><h3>' +
      title +
      '</h3><div class="value">' +
      value +
      '</div><div class="sample">' +
      sample +
      '</div>' +
      (demoOnly() ? auditBadge('DÉMO') : '') +
      '</article>'
    );
  }
  function normalizedRole(value) {
    var v = String(value || '').toLowerCase();
    return (
      {
        set: 'setter',
        setter: 'setter',
        lib: 'libero',
        libero: 'libero',
        opposite: 'opp',
        opp: 'opp',
        oh: 'oh',
        mb: 'mb',
      }[v] || v
    );
  }
  function roleClass(p) {
    var role = normalizedRole(p && p.position);
    return role ? 'role-' + role : 'role-libero';
  }
  // bare: no card heading (« Organisation actuelle » and the rotation chip), only the court.
  function courtHTML(rot, title, bare) {
    var m = C.data.match,
      kind = 'lineup';
    return (
      '<section class="coach-card coach-court-card' +
      auditClass(kind) +
      '"' +
      auditAttr(kind) +
      '>' +
      (bare
        ? ''
        : '<div class="coach-card-head"><h2>' +
          esc(t('coach.currentSetup')) +
          '</h2><span class="coach-chip">' +
          esc(title) +
          '</span></div>') +
      (demoOnly() ? auditBadge('POSITION DE DÉMONSTRATION') : '') +
      // Each chip opens the player sheet (UI-PLAYER-CARD-74); ‹ › of the sheet move through these six players.
      '<div class="coach-court" role="group" aria-label="' +
      esc(t('coach.courtLabel')) +
      '"><div class="coach-net"></div><div class="coach-court-grid" data-open-list="' +
      esc(
        POS.map(function (z) {
          return rot[z];
        })
          .filter(function (n) {
            return n != null;
          })
          .join(',')
      ) +
      '">' +
      POS.map(function (z) {
        var p = playerInfo(m, rot[z]);
        return (
          '<button type="button" class="coach-player-dot ' +
          roleClass(p) +
          '" data-player-role="' +
          normalizedRole(p.position) +
          '" data-open-player="' +
          esc(p.number) +
          '" aria-label="' +
          esc(t('player.openSheetOf', { name: '#' + p.number + ' ' + (p.name || '') })) +
          '"><span class="number">' +
          esc(p.number) +
          '</span><span class="name">' +
          esc(p.name || t('coach.player')) +
          '</span><small>' +
          esc(PUI.roleShort(p.position)) +
          '</small></button>'
        );
      }).join('') +
      '</div></div></section>'
    );
  }
  function sharedHeading(title, sub, select, rowClass) {
    return (
      '<div class="coach-heading-row' +
      (rowClass ? ' ' + rowClass : '') +
      '"><div><h1 class="coach-title" tabindex="-1">' +
      title +
      '<span class="dot">.</span></h1>' +
      (sub ? '<p class="coach-subtitle">' + sub + '</p>' : '') +
      '</div>' +
      (select || '') +
      '</div>'
    );
  }

  function emptyActions() {
    var live = hasLive();
    return (
      '<section class="analysis-empty-message" role="status"><strong>' +
      esc(t('coach.noMatch')) +
      '</strong><span>' +
      esc(t('coach.noMatchHint')) +
      '</span><div class="analysis-empty-actions"><button type="button" data-coach-live ' +
      (live ? '' : 'disabled') +
      '>' +
      esc(t('coach.liveMatchUpper')) +
      '</button><button type="button" data-coach-load-file>' +
      esc(t('coach.loadJsonUpper')) +
      '</button></div></section>'
    );
  }
  function emptyKpi(title, value, label) {
    return (
      '<article class="coach-card coach-kpi empty-indicator"><h3>' +
      title +
      '</h3><div class="value">' +
      value +
      '</div><div class="sample">' +
      label +
      '</div></article>'
    );
  }
  function emptyCourt() {
    return (
      '<section class="coach-card coach-court-card empty-panel"><div class="coach-card-head"><h2>' +
      esc(t('coach.currentSetup')) +
      '</h2><span class="coach-chip">NA</span></div><div class="coach-court empty-court"><div class="coach-net"></div><div class="coach-court-grid">' +
      POS.map(function (z) {
        return (
          '<div class="coach-player-dot empty-player"><span class="number">NA</span><span class="name">NA</span><small>' +
          z.toUpperCase() +
          '</small></div>'
        );
      }).join('') +
      '</div></div></section>'
    );
  }
  function renderEmptyOverview() {
    var h = sharedHeading(t('coach.overviewTitle'), t('coach.noActive')) + emptyActions();
    h +=
      '<section class="coach-score empty-panel"><div class="coach-team">' +
      'HOME' +
      '<strong class="empty-indicator">0</strong></div><div class="coach-dash">–</div><div class="coach-team away">' +
      'AWAY' +
      '<strong class="empty-indicator">0</strong></div><div class="coach-match-meta">SET 0 · SETS 0–0</div><div class="coach-phase empty-indicator">NA</div></section>';
    h +=
      '<section class="coach-grid coach-kpis">' +
      emptyKpi('Side-out', 'NA', t('coach.zeroReception')) +
      emptyKpi('Break point', 'NA', t('coach.zeroService')) +
      emptyKpi(t('coach.kpiAttackEff'), 'NA', t('coach.zeroAction')) +
      emptyKpi(t('coach.kpiReceptionPlus'), 'NA', t('coach.zeroReception')) +
      emptyKpi(t('coach.kpiServe'), '0', t('coach.zeroService')) +
      emptyKpi(t('coach.kpiBlock'), '0', t('coach.zeroAction')) +
      '</section>' +
      emptyCourt();
    h +=
      '<section class="coach-grid coach-two"><article class="coach-card coach-insight empty-indicator"><span class="icon">△</span><div><h3>' +
      esc(t('coach.watch')) +
      '</h3><strong>NA</strong><span class="coach-muted">' +
      esc(t('coach.zeroRally')) +
      '</span></div></article><article class="coach-card coach-insight empty-indicator"><span class="icon">▥</span><div><h3>' +
      esc(t('coach.strength')) +
      '</h3><strong>NA</strong><span class="coach-muted">' +
      esc(t('coach.zeroAction')) +
      '</span></div></article></section><section class="coach-card coach-momentum empty-panel"><div><h3>' +
      esc(t('coach.momentum10')) +
      '</h3><div class="empty-indicator">NA</div></div><div class="coach-run-score"><span>' +
      'HOME' +
      '<strong class="empty-indicator">0</strong></span><b>·</b><span>' +
      'AWAY' +
      '<strong class="empty-indicator">0</strong></span></div></section>' +
      footer();
    content.innerHTML = h;
  }
  function renderEmptyRotations() {
    var h = sharedHeading(t('coach.rotationsTitle'), t('coach.noActive')) + emptyActions();
    h +=
      '<div class="rotation-tabs">' +
      [1, 2, 3, 4, 5, 6]
        .map(function (n) {
          return '<button type="button" disabled>P' + n + '</button>';
        })
        .join('') +
      '</div>' +
      emptyCourt();
    h +=
      '<section class="coach-grid rotation-kpis">' +
      emptyKpi('Side-out', 'NA', t('coach.zeroRally')) +
      emptyKpi('Break point', 'NA', t('coach.zeroRally')) +
      emptyKpi(t('coach.kpiAttack'), 'NA', t('coach.zeroAction')) +
      emptyKpi(t('coach.kpiReceptionPlus'), 'NA', t('coach.zeroReception')) +
      '</section><section class="coach-card rotation-chart empty-panel"><h2>' +
      esc(t('coach.rotationCompare')) +
      '</h2>' +
      [1, 2, 3, 4, 5, 6]
        .map(function (n) {
          return (
            '<div class="rotation-bar"><span>P' +
            n +
            '</span><div class="rotation-track"><div class="rotation-fill empty-fill" style="width:0%"></div></div><strong class="empty-indicator">0</strong></div>'
          );
        })
        .join('') +
      '</section><section class="coach-grid rotation-summary"><article class="coach-card rotation-award empty-indicator"><span class="big">NA</span><div>' +
      esc(t('coach.bestRotation')) +
      '<small>' +
      esc(t('coach.zeroRally')) +
      '</small></div></article><article class="coach-card rotation-award empty-indicator"><span class="big">NA</span><div>' +
      esc(t('coach.watch')) +
      '<small>' +
      esc(t('coach.zeroRally')) +
      '</small></div></article></section>' +
      footer();
    content.innerHTML = h;
  }
  function renderEmptyRoster() {
    var h = sharedHeading(t('coach.roster.title'), t('coach.noActive')) + emptyActions();
    h +=
      '<div class="players-layout"><section class="coach-card empty-panel"><div class="coach-card-head"><h2>' +
      esc(t('coach.players')) +
      '</h2><span class="coach-chip empty-indicator">0</span></div><div class="coach-empty">' +
      esc(t('coach.zeroPlayers')) +
      '</div></section><section class="coach-card empty-panel"><h2 class="player-summary-title">NA</h2><section class="coach-grid player-summary-kpis">' +
      emptyKpi(t('coach.kpiAttack'), 'NA', t('coach.zeroAction')) +
      emptyKpi(t('coach.kpiReception'), 'NA', t('coach.zeroAction')) +
      emptyKpi(t('coach.kpiServe'), '0', t('coach.zeroService')) +
      '</section><section class="coach-grid player-mini-two"><article class="coach-card"><h3>Participation</h3><div class="coach-grid coach-two"><div class="coach-kpi empty-indicator"><div class="value">0</div><div class="sample">' +
      esc(t('coach.rallies')) +
      '</div></div><div class="coach-kpi empty-indicator"><div class="value">0</div><div class="sample">Actions</div></div></div></article><article class="coach-card empty-indicator"><h3>Contribution</h3><strong>NA</strong></article></section><button type="button" class="player-detail-cta empty-detail-cta" data-empty-detail>' +
      esc(t('coach.emptyDetailCta')) +
      ' <span>›</span></button></section></div>' +
      footer();
    content.innerHTML = h;
  }
  function renderEmptyDetail() {
    var h =
      '<button type="button" class="detail-back" data-empty-players>' +
      esc(t('coach.backToPlayers')) +
      '</button>' +
      sharedHeading(t('coach.detailTitle'), t('coach.noActive')) +
      emptyActions();
    h +=
      '<section class="coach-card detail-hero empty-panel"><div class="detail-number empty-indicator">NA</div><div><div class="detail-name">NA<small>NA</small></div><span class="detail-status empty-indicator">NA</span></div><div class="detail-net">Delta<strong class="empty-indicator">0</strong><small>' +
      esc(t('coach.zeroPointError')) +
      '</small></div></section><section class="coach-grid player-summary-kpis">' +
      emptyKpi(t('coach.kpiAttack'), 'NA', t('coach.zeroAction')) +
      emptyKpi(t('coach.kpiReception'), 'NA', t('coach.zeroAction')) +
      emptyKpi(t('coach.kpiServe'), '0', t('coach.zeroService')) +
      '</section><section class="coach-grid detail-grid"><article class="coach-card empty-indicator"><h2>Participation</h2><strong>0</strong><small> ' +
      esc(t('coach.rallyWord')) +
      '</small></article><article class="coach-card empty-indicator"><h2>' +
      esc(t('coach.directPoints')) +
      '</h2><strong>0</strong></article><article class="coach-card empty-indicator"><h2>' +
      esc(t('coach.perSet')) +
      '</h2><strong>NA</strong></article><article class="coach-card empty-indicator"><h2>' +
      esc(t('coach.lastActions')) +
      '</h2><strong>0</strong></article></section>' +
      footer();
    content.innerHTML = h;
  }
  function renderEmpty() {
    if (C.view === 'overview') renderEmptyOverview();
    else if (C.view === 'rotations') renderEmptyRotations();
    else if (C.view === 'roster') renderEmptyRoster();
    else renderEmptyDetail();
  }
  var P = (window.VolleyCoachParts = {});
  P.KM = KM;
  P.screen = screen;
  P.C = C;
  P.POS = POS;
  P.ROLE = ROLE;
  P.ROLE_SHORT = ROLE_SHORT;
  P.esc = esc;
  P.read = read;
  P.clone = clone;
  P.pct = pct;
  P.pctText = pctText;
  P.num = num;
  P.playerInfo = playerInfo;
  P.teamPlayers = teamPlayers;
  P.rotate = rotate;
  P.setterNumber = setterNumber;
  P.setterZone = setterZone;
  P.rotationTo = rotationTo;
  P.initialServing = initialServing;
  P.emptyData = emptyData;
  P.replayRaw = replayRaw;
  P.liveRaw = liveRaw;
  P.hasLive = hasLive;
  P.load = load;
  P.buildRallies = buildRallies;
  P.currentState = currentState;
  P.setSummary = setSummary;
  P.selectedRallies = selectedRallies;
  P.selectedEvents = selectedEvents;
  P.ownEvent = ownEvent;
  P.metrics = metrics;
  P.status = status;
  P.TARGETS = TARGETS;
  P.periodLabel = periodLabel;
  P.scoreNow = scoreNow;
  P.periodButtons = periodButtons;
  P.footer = footer;
  // Shortcuts to the sections of a long page (player sheet, « Synthèse »): a bar that stays under the title. Only the
  // sections present on the page are listed. The offsets are measured, the title wraps on a narrow screen.
  function jumpBar(items) {
    var head = content.querySelector('.coach-heading-row'),
      here = items.filter(function (x) {
        return content.querySelector(x[0]);
      });
    if (!head || here.length < 2) return;
    var bar = document.createElement('nav');
    bar.className = 'coach-jumps';
    bar.setAttribute('aria-label', t('coach.sections'));
    bar.innerHTML = here
      .map(function (x) {
        return '<button type="button" data-jump="' + x[0] + '">' + x[1] + '</button>';
      })
      .join('');
    head.parentNode.insertBefore(bar, head.nextSibling);
    here.forEach(function (x) {
      content.querySelector(x[0]).classList.add('coach-jump-target');
    });
    jumpOffsets();
    // After the page has finished placing its bar.
    requestAnimationFrame(jumpSpy);
  }
  // The shortcut of the section on screen is highlighted: the last one that has reached the bar, the very last one at
  // the bottom of the page. A tapped shortcut stays highlighted while the page moves to it, even if it cannot reach the bar.
  var jumpHold = 0;
  function jumpMark(id) {
    Array.prototype.forEach.call(content.querySelectorAll('.coach-jumps [data-jump]'), function (b) {
      var on = b.dataset.jump === id;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  }
  function jumpSpy() {
    var bar = content.querySelector('.coach-jumps');
    if (!bar || Date.now() < jumpHold) return;
    var buttons = bar.querySelectorAll('[data-jump]'),
      under = bar.getBoundingClientRect().bottom,
      current = buttons[0].dataset.jump;
    Array.prototype.forEach.call(buttons, function (b) {
      var at = content.querySelector(b.dataset.jump);
      if (!at) return;
      var line = Math.max(under, parseFloat(getComputedStyle(at).scrollMarginTop) || 0) + 24;
      if (at.getBoundingClientRect().top <= line) current = b.dataset.jump;
    });
    if (screen.scrollTop > 0 && screen.scrollTop + screen.clientHeight >= screen.scrollHeight - 2)
      current = buttons[buttons.length - 1].dataset.jump;
    jumpMark(current);
  }
  document.addEventListener('scroll', jumpSpy, true);
  function jumpOffsets() {
    var bar = content.querySelector('.coach-jumps'),
      nav = screen.querySelector('.coach-nav'),
      head = content.querySelector('.coach-heading-row');
    if (!bar || !nav || !head) return;
    var top = nav.offsetHeight - 12 + head.offsetHeight;
    content.style.setProperty('--jump-top', top + 'px');
    content.style.setProperty('--jump-scroll', top + 12 + bar.offsetHeight + 8 + 'px');
  }
  window.addEventListener('resize', jumpOffsets);
  content.addEventListener('click', function (e) {
    var b = e.target.closest('[data-jump]'),
      at = b && content.querySelector(b.dataset.jump);
    if (!at) return;
    jumpHold = Date.now() + 400;
    jumpMark(b.dataset.jump);
    at.scrollIntoView({ block: 'start' });
  });
  P.jumpBar = jumpBar;
  P.provenance = provenance;
  P.auditBadge = auditBadge;
  P.demoOnly = demoOnly;
  P.auditClass = auditClass;
  P.auditAttr = auditAttr;
  P.kpi = kpi;
  P.normalizedRole = normalizedRole;
  P.roleClass = roleClass;
  P.courtHTML = courtHTML;
  P.sharedHeading = sharedHeading;
  P.emptyActions = emptyActions;
  P.emptyKpi = emptyKpi;
  P.emptyCourt = emptyCourt;
  P.renderEmptyOverview = renderEmptyOverview;
  P.renderEmptyRotations = renderEmptyRotations;
  P.renderEmptyRoster = renderEmptyRoster;
  P.renderEmptyDetail = renderEmptyDetail;
  P.renderEmpty = renderEmpty;
  P.KE = KE;
  P.KR = KR;
  P.KRS = KRS;
  P.KU = KU;
  P.content = content;
})();
