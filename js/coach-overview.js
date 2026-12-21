/* Volley Live Coach UI — OVERVIEW view « Vue coach »: the match on one iPad screen held flat (product owner,
   2026-12-11). Score and headline, the story of the set, where the points come from, five figures against their target
   and the match, then what to fix and what to use. Rules: js/coach-overview-model.js.
   Spec: docs/specs/UI-COACH.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var Model = window.VolleyOverviewModel;
  var C = P.C,
    esc = P.esc,
    metrics = P.metrics,
    ownEvent = P.ownEvent,
    status = P.status,
    setSummary = P.setSummary,
    footer = P.footer,
    auditAttr = P.auditAttr,
    auditBadge = P.auditBadge,
    demoOnly = P.demoOnly,
    rotationMetrics = P.rotationMetrics,
    screen = P.screen,
    content = P.content;
  // Under this width the page keeps its natural height and scrolls (the Coach View is meant for an iPad).
  var ONE_SCREEN = 900;

  function eventsOf(rallies) {
    var out = [];
    rallies.forEach(function (r) {
      out = out.concat(r.actions || []);
    });
    return out;
  }
  function share(n, d) {
    return d ? Math.round((n * 100) / d) : null;
  }
  // The five figures of a period; `d` is what the figure rests on (no colour under 3).
  function figuresOf(rallies) {
    var mt = metrics(rallies, eventsOf(rallies));
    return [
      { id: 'so', name: 'Side-out', value: share(mt.so.n, mt.so.d), d: mt.so.d, kind: 'phase' },
      { id: 'bp', name: 'Break point', value: share(mt.bp.n, mt.bp.d), d: mt.bp.d, kind: 'phase' },
      { id: 'att', name: t('coach.ov.attack'), value: share(mt.att.n, mt.att.d), d: mt.att.d, kind: 'actions' },
      { id: 'rec', name: t('coach.ov.reception'), value: share(mt.rec.n, mt.rec.d), d: mt.rec.d, kind: 'actions' },
      {
        id: 'serve',
        name: t('coach.kpiServe'),
        value: mt.serve.value == null ? null : Math.round(mt.serve.value),
        d: mt.serve.graded,
        kind: 'actions',
      },
    ];
  }
  function written(f, value) {
    if (value == null) return 'NA';
    return f.id === 'att' && value > 0 ? '+' + value : String(value);
  }

  function setsLine(m, current) {
    var last = {};
    C.data.rallies.forEach(function (r) {
      if (r.set <= current) last[r.set] = r;
    });
    return Object.keys(last)
      .map(function (set) {
        var r = last[set];
        return (
          '<i class="' +
          (+set === current ? 'now' : r.scoreA > r.scoreB ? 'won' : 'lost') +
          '">' +
          esc(r.scoreA + '-' + r.scoreB) +
          '</i>'
        );
      })
      .join('');
  }
  function headline(s, figures, set) {
    var names = Model.reasons(figures, s.ahead).map(function (id) {
        return t('coach.ov.name.' + id);
      }),
      line = names.length
        ? t('coach.ov.' + (s.ahead ? 'good' : 'bad') + names.length, { a: names[0], b: names[1] })
        : '';
    return (
      '<div class="ov-headline tone-' +
      s.tone +
      '"><em>' +
      esc(t(s.over ? 'coach.ov.setOver' : 'coach.ov.now')) +
      '</em><b>' +
      esc(t('coach.ov.head.' + s.key, s.params)) +
      '</b><span>' +
      esc(line.charAt(0).toUpperCase() + line.slice(1)) +
      '</span></div>'
    );
  }
  // One bar per rally: the gap of the score, above the line when we lead, under it when we trail.
  function chart(s) {
    var up = Math.max.apply(null, [3].concat(s.diffs)),
      down = Math.max.apply(
        null,
        [3].concat(
          s.diffs.map(function (d) {
            return -d;
          })
        )
      ),
      span = up + down,
      n = s.diffs.length,
      at = function (index) {
        return Math.min(88, Math.max(12, ((index + 0.5) * 100) / n)) + '%';
      },
      html = s.diffs
        .map(function (d) {
          var side = d > 0 ? 'lead' : d < 0 ? 'trail' : 'even';
          return (
            '<span><i class="' +
            side +
            '" style="height:' +
            (Math.abs(d) * 100) / span +
            '%;' +
            (d < 0 ? 'top:' + (up * 100) / span : 'bottom:' + (down * 100) / span) +
            '%"></i></span>'
          );
        })
        .join('');
    if (!n) return '<p class="ov-empty">' + esc(t('coach.ov.noPoint')) + '</p>';
    return (
      '<div class="ov-chart">' +
      (s.run
        ? '<div class="ov-run ' +
          (s.run.us ? 'lead' : 'trail') +
          '" style="width:' +
          (s.run.n * 100) / n +
          '%"></div><b class="ov-note top ' +
          (s.run.us ? 'lead' : 'trail') +
          '" style="left:' +
          at(n - (s.run.n + 1) / 2) +
          '">' +
          esc(t(s.run.us ? 'coach.ov.runNote' : 'coach.ov.runNoteThem', { n: s.run.n })) +
          '</b>'
        : '') +
      '<div class="ov-bars"><u style="bottom:' +
      (down * 100) / span +
      '%"></u>' +
      html +
      '</div>' +
      (s.low
        ? '<b class="ov-note bottom trail" style="left:' +
          at(s.low.index) +
          '">' +
          esc(t('coach.ov.lowNote', { score: s.low.a + '-' + s.low.b })) +
          '</b>'
        : '') +
      '</div>'
    );
  }
  function pointsBar(title, parts) {
    return (
      '<article class="coach-card"><h3>' +
      esc(title) +
      '</h3><div class="ov-bar">' +
      parts
        .filter(function (p) {
          return p[1];
        })
        .map(function (p) {
          return (
            '<span class="' +
            p[0] +
            '" style="flex:' +
            p[1] +
            ' 1 0"><b>' +
            p[1] +
            '</b>' +
            esc(t('coach.ov.how.' + p[0])) +
            '</span>'
          );
        })
        .join('') +
      '</div></article>'
    );
  }
  // A figure: its colour says the level, the white mark the target, the arrow how the set compares with the match.
  function gauge(f, match) {
    var gap = f.value == null || match.value == null ? null : f.value - match.value,
      arrow = gap == null ? '' : gap >= 3 ? '↑' : gap <= -3 ? '↓' : '=';
    return (
      '<button type="button" class="coach-card ov-gauge ' +
      f.level +
      '" data-ov-figure="' +
      f.id +
      '" data-ov-open="' +
      (f.id === 'so' || f.id === 'bp' ? 'rotations' : 'ranking') +
      '"' +
      auditAttr(f.kind) +
      '><h3>' +
      esc(f.name) +
      '</h3><b>' +
      written(f, f.value) +
      (f.value == null ? '' : ' %') +
      '</b><span class="ov-track"><i style="width:' +
      Math.max(0, Math.min(100, f.value || 0)) +
      '%"></i><u style="left:' +
      f.target +
      '%"></u></span><small>' +
      arrow +
      ' ' +
      esc(t('coach.ov.vsMatch', { v: written(f, match.value) })) +
      '</small></button>'
    );
  }

  // The rotation that loses the most and the player in difficulty; the best scorer and the best rotation.
  function advice(set, rallies) {
    var rotations = rotationMetrics(rallies)
        .filter(function (r) {
          return r.total >= 3;
        })
        .sort(function (a, b) {
          return a.diff - b.diff;
        }),
      weak = rotations[0] && rotations[0].diff < 0 ? rotations[0] : null,
      best = rotations.length && rotations[rotations.length - 1].diff > 0 ? rotations[rotations.length - 1] : null,
      tally = {};
    eventsOf(rallies).forEach(function (e) {
      if (!ownEvent(e) || e.player == null) return;
      var x = tally[e.player] || (tally[e.player] = { number: e.player, n: 0, points: 0, errors: 0 });
      x.n++;
      // Only an attack, a serve or a block scores: a good reception or a defence recorded as « point » is not a point.
      if (e.result === 'point' && ['attack', 'service', 'block'].indexOf(e.action) >= 0) x.points++;
      if (e.result === 'error') x.errors++;
    });
    var played = Object.keys(tally).map(function (k) {
        return tally[k];
      }),
      scorer = played
        .filter(function (x) {
          return x.points;
        })
        .sort(function (a, b) {
          return b.points - a.points || a.errors - b.errors;
        })[0],
      struggling = played
        .sort(function (a, b) {
          return b.n - a.n;
        })
        .filter(function (x) {
          return window.VolleyPlayer.stats(C.data, x.number, { kind: 'set', set: set }).status === 'difficulty';
        })[0];
    return { weak: weak, best: best, scorer: scorer, struggling: struggling };
  }
  function playerName(number) {
    return P.playerInfo(C.data.match, number).name || t('coach.player');
  }
  function rotationText(r) {
    return t(r.won > 1 ? 'coach.ov.rallies' : 'coach.ov.ralliesOne', { n: r.won, d: r.total });
  }
  // One line of a card: a tap opens the rotation or the player it names.
  function lead(key, text, target) {
    return (
      '<button type="button" class="ov-lead" ' +
      target +
      '><b>' +
      esc(key) +
      '</b><span>' +
      esc(text) +
      '</span></button>'
    );
  }
  function second(text, target) {
    return '<button type="button" class="ov-second" ' + target + '>' + esc(text) + '</button>';
  }
  function toRotation(r) {
    return 'data-ov-open="rotations" data-ov-rotation="' + r.key + '"';
  }
  function toPlayer(x) {
    return 'data-open-player="' + esc(x.number) + '"';
  }
  function card(kind, title, lines) {
    return (
      '<article class="coach-card ov-todo ' +
      kind +
      '"' +
      auditAttr('rotation') +
      '><em>' +
      esc(title) +
      '</em>' +
      (lines || '<p>' + esc(t('coach.ov.nothing')) + '</p>') +
      (demoOnly() && kind === 'fix' ? auditBadge('ROTATION DE DÉMONSTRATION') : '') +
      '</article>'
    );
  }
  function cards(a) {
    var fix = '',
      use = '';
    if (a.weak) fix += lead(a.weak.label, rotationText(a.weak), toRotation(a.weak));
    if (a.struggling) {
      var text = t('coach.ov.struggling', { name: playerName(a.struggling.number) });
      fix += a.weak
        ? second('#' + a.struggling.number + ' ' + text, toPlayer(a.struggling))
        : lead('#' + a.struggling.number, text, toPlayer(a.struggling));
    }
    if (a.scorer)
      use += lead(
        '#' + a.scorer.number,
        t(a.scorer.points > 1 ? 'coach.ov.scorer' : 'coach.ov.scorerOne', {
          name: playerName(a.scorer.number),
          n: a.scorer.points,
        }),
        toPlayer(a.scorer)
      );
    if (a.best)
      use += a.scorer
        ? second(a.best.label + ' : ' + rotationText(a.best), toRotation(a.best))
        : lead(a.best.label, rotationText(a.best), toRotation(a.best));
    return (
      '<section class="ov-two">' +
      card('fix', t('coach.ov.fix'), fix) +
      card('use', t('coach.ov.use'), use) +
      '</section>'
    );
  }

  function renderOverview() {
    var m = C.data.match,
      set = +m.currentSet || 1,
      all = C.data.rallies,
      rallies = all.filter(function (r) {
        return r.set === set;
      }),
      s = Model.story(rallies, set === window.VolleySets.decidingSet(m) ? 15 : 25),
      match = figuresOf(all),
      figures = figuresOf(rallies).map(function (f) {
        f.level = status(f.id, f.value, f.d);
        f.target = P.TARGETS[f.id][0];
        return f;
      }),
      how = Model.points(rallies),
      wins = setSummary(m, all);
    content.innerHTML =
      '<h1 class="coach-title ov-title" tabindex="-1">' +
      esc(t('coach.overviewTitle')) +
      '<span class="dot">.</span></h1><div class="ov-page">' +
      '<section class="ov-top"><div class="ov-score"><p><span>HOME</span><b>' +
      s.a +
      ' : ' +
      s.b +
      '</b><span>AWAY</span></p><div class="ov-sets"><small>' +
      esc(t('coach.ov.sets', { set: set, a: wins.a, b: wins.b })) +
      '</small>' +
      setsLine(m, set) +
      '</div></div>' +
      headline(s, figures, set) +
      '</section>' +
      '<section class="coach-card ov-story" data-ov-open="matrix"' +
      auditAttr('actions') +
      '><h3>' +
      esc(t('coach.ov.story')) +
      ' <small>' +
      esc(t('coach.ov.storySub')) +
      '</small></h3>' +
      chart(s) +
      '</section>' +
      '<section class="ov-points">' +
      pointsBar(t('coach.ov.ours', { n: how.us.total }), [
        ['attack', how.us.attack],
        ['service', how.us.service],
        ['block', how.us.block],
        ['other', how.us.other],
        ['oppError', how.us.oppError],
      ]) +
      pointsBar(t('coach.ov.theirs', { n: how.them.total }), [
        ['earned', how.them.earned],
        ['ourError', how.them.ourError],
      ]) +
      '</section>' +
      '<section class="ov-gauges">' +
      figures
        .map(function (f, i) {
          return gauge(f, match[i]);
        })
        .join('') +
      '</section>' +
      cards(advice(set, rallies)) +
      footer() +
      '</div>';
    fit();
    // The shell may still change after the page is drawn (header hidden, screen just shown).
    window.requestAnimationFrame(fit);
  }

  // The page takes exactly the height left under the tab bar: the chart absorbs what the other blocks do not use.
  function fit() {
    var page = content.querySelector('.ov-page');
    if (C.view !== 'overview' || !page || !screen.clientHeight) return;
    page.style.height = '';
    if (window.innerWidth < ONE_SCREEN) return;
    var top = page.getBoundingClientRect().top - screen.getBoundingClientRect().top + screen.scrollTop,
      height = screen.clientHeight - top;
    page.style.height = height + 'px';
    var excess = screen.scrollHeight - screen.clientHeight;
    if (excess > 0) page.style.height = height - excess + 'px';
  }
  window.addEventListener('resize', fit);

  content.addEventListener('click', function (event) {
    var open = event.target.closest('[data-ov-open]');
    if (!open || C.view !== 'overview') return;
    if (open.dataset.ovRotation) C.rotation = open.dataset.ovRotation;
    var tab = screen.querySelector('.coach-nav [data-coach-tab="' + open.dataset.ovOpen + '"]');
    if (tab) tab.click();
  });

  P.renderOverview = renderOverview;
})();
