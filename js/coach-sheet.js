/* Volley Live Coach UI — the player sheet (PLAYER FOCUS): header card, zone, period, and the indicator sections
   the indicators of the position in one list.
   Spec: docs/specs/UI-PLAYER-CARD.md, UI-COACH-LIVE.
   Every figure comes from VolleyPlayer.stats (js/shared-player-model.js); the indicators from VolleyPlayer.indicators;
   the tiles from VolleyPlayerUI.indicatorTile (js/shared-player-ui.js). */
(function () {
  'use strict';
  var P = window.VolleyCoachParts,
    V = window.VolleyPlayer,
    U = window.VolleyPlayerUI;
  if (!P || !V || !U) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content;
  // Period of the sheet (-60): « SET n » (default, the set in progress), « MATCH », « 10 DERNIERS ».
  C.sheetScope = 'set';
  C.sheetMetric = null;
  C.sheetSetNo = null; // the set chosen in the menu of « SET n »; null = the set in progress
  C.sheetSetMenu = false;
  C.sheetPlayer = null;
  var SKILL_METRICS = ['attackEfficiency', 'receptionQuality', 'defenceQuality', 'serveEffectiveness', 'blockImpact'];
  var MAIN_METRIC = {
    attack: 'attackEfficiency',
    reception: 'receptionQuality',
    defense: 'defenceQuality',
    set: 'attackOnSets',
    service: 'serveEffectiveness',
  };

  function render() {
    return P.render.apply(this, arguments);
  }
  // The set the period « SET n » reads: the one chosen in its menu, else the set in progress (UI-PLAYER-CARD-60).
  function setNumber() {
    return C.sheetSetNo || +((C.data && C.data.match && C.data.match.currentSet) || 1) || 1;
  }
  P.sheetSetNumber = setNumber;
  function playedSets() {
    var seen = {},
      cur = +((C.data && C.data.match && C.data.match.currentSet) || 1) || 1;
    (C.data.rallies || []).forEach(function (r) {
      seen[+r.set || 1] = true;
    });
    seen[cur] = true;
    return Object.keys(seen)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      });
  }
  function scope() {
    var setNo = setNumber();
    if (C.sheetScope === 'match') return { kind: 'match' };
    if (C.sheetScope === 'last10') return { kind: 'last10' };
    return { kind: 'set', set: setNo };
  }
  // The indicator an alert is about, highlighted in the list.
  function alertMetric(s) {
    var a = s.alert;
    if (!a) return null;
    if (a.code === 'attackEff') return 'attackEfficiency';
    if (a.code === 'receptionUnstable') return 'receptionQuality';
    if (a.code === 'settingErrors') return 'attackOnSets';
    if (a.code === 'serveErrors2') return 'serveEffectiveness';
    return MAIN_METRIC[s.mainSkill] || null;
  }

  // ------------------------------------------------------------------ head: navigation and period (-59, -60)
  function periodButtons() {
    var setNo = setNumber(),
      sets = playedSets();
    return (
      '<div class="sheet-period-wrap"><div class="coach-period sheet-period" role="group" aria-label="' +
      esc(t('player.period.label')) +
      '">' +
      [
        ['set', t('player.period.set', { set: setNo })],
        ['match', t('player.period.match')],
        ['last10', t('player.period.last10')],
      ]
        .map(function (x) {
          var on = C.sheetScope === x[0];
          return (
            '<button type="button" data-sheet-scope="' +
            x[0] +
            '" aria-pressed="' +
            (on ? 'true' : 'false') +
            '"' +
            (on ? ' class="active"' : '') +
            (x[0] === 'set'
              ? ' aria-haspopup="listbox" aria-expanded="' + (C.sheetSetMenu ? 'true' : 'false') + '"'
              : '') +
            '>' +
            esc(x[1]) +
            (x[0] === 'set' && sets.length > 1 ? ' ▾' : '') +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      (C.sheetSetMenu
        ? '<div class="sheet-set-menu" role="listbox" aria-label="' +
          esc(t('player.period.label')) +
          '">' +
          sets
            .map(function (n) {
              return (
                '<button type="button" role="option" data-sheet-setno="' +
                n +
                '" aria-selected="' +
                (n === setNo) +
                '"' +
                (n === setNo ? ' class="active"' : '') +
                '>' +
                esc(t('player.period.set', { set: n })) +
                '</button>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '</div>'
    );
  }
  // The head of the sheet is the one of the other pages (« Analyse », « Équipe »): a title and, on the right, buttons of
  // the same kind; the return button is the one of « Analyse » (UI-PLAYER-CARD-61). The player's name is not repeated
  // here: it is on the card under it.
  function navigation(p, empty) {
    var tools =
      '<div class="duel-tools sheet-tools"><button type="button" class="rs-back" data-focus-court>' +
      esc(C.focusOrigin === 'live-court' || empty ? t('coach.live.backToCourt') : t('player.back')) +
      '</button><button type="button" class="rs-back sheet-step" data-focus-prev aria-label="' +
      esc(t('coach.live.prevPlayer')) +
      '"' +
      (empty ? ' disabled' : '') +
      '>‹</button><button type="button" class="rs-back sheet-step" data-focus-next aria-label="' +
      esc(t('coach.live.nextPlayer')) +
      '"' +
      (empty ? ' disabled' : '') +
      '>›</button>' +
      (empty
        ? ''
        : '<div class="sheet-actions">' +
          periodButtons() +
          '<button type="button" class="rs-back sheet-compare" data-sheet-compare title="' +
          esc(t('player.compare')) +
          '">⇄ ' +
          esc(t('player.compareShort')) +
          '</button><button type="button" class="rs-back sheet-export" data-sheet-export>⇩ ' +
          esc(t('player.export')) +
          '</button></div>') +
      '</div>';
    return P.sharedHeading(t('player.title'), '', tools, 'rotations-head sheet-navigation');
  }

  // ------------------------------------------------------------------ header card (-35, -60, -102)
  // The shared card, variant « header » (UI-PLAYER-CARD-33, -35).
  function headerCard(p, s, zone, empty) {
    return U.card(p, s, { variant: 'header', zone: zone, alert: empty ? '' : P.alertText(s.alert), empty: empty });
  }

  // ------------------------------------------------------------------ the indicators of the position, in one list
  // The indicators of the position, the main one first, then those the player has actions of without the position
  // being measured on them (shown under « N/A »). Every indicator of the position carries its curve (the involvement is the
  // share of the team attacks), the ones not offered are compact. The indicator an alert is about is highlighted.
  function sections(s, ids, focus) {
    var metrics = s.metrics,
      extra = SKILL_METRICS.filter(function (id) {
        return !metrics[id].offered && ids.indexOf(id) < 0 && ((metrics[id].counts || {}).n || metrics[id].blocks);
      }),
      all = ids.concat(extra);
    // A tap on a tile opens the large card of its evolution since the start of the match (UI-PLAYER-CARD-165).
    if (C.sheetMetric && EVOLUTION.indexOf(C.sheetMetric) >= 0 && ids.indexOf(C.sheetMetric) >= 0)
      return evolutionCard(C.sheetMetric, metrics[C.sheetMetric]);
    return (
      '<section class="pc-tier pc-indicators" aria-label="' +
      esc(t('player.indicators')) +
      '"><div class="pc-tier-grid pc-ind-grid">' +
      all
        .map(function (id) {
          var tile = U.indicatorTile(metrics[id], {
            tier: extra.indexOf(id) >= 0 ? 'K2' : 'K1',
            role: s.roleKey,
            highlight: id === focus,
          });
          return EVOLUTION.indexOf(id) >= 0 && extra.indexOf(id) < 0
            ? tile.replace(
                '<article ',
                '<article role="button" tabindex="0" data-evo="' +
                  id +
                  '" aria-label="' +
                  esc(t('player.evo.open', { name: t('player.metric.' + id) })) +
                  '" '
              )
            : tile;
        })
        .join('') +
      '</div></section>'
    );
  }

  // The indicators that open their evolution: attack, reception, defence, serve, block and involvement.
  var EVOLUTION = [
    'attackEfficiency',
    'receptionQuality',
    'defenceQuality',
    'serveEffectiveness',
    'blockImpact',
    'attackInvolvement',
  ];
  // The vertical scale follows the data (not 0–100 %): from the lowest value (0 at the most) to the highest one,
  // rounded to a round step, so that a curve that stays under 35 % uses the whole height. The limits of the position
  // (green / red) are inside it, so that the three zones show. The first points of the match rest on one or two actions
  // (100 % after one kill): they do not set the scale (drawn clipped); from 5 actions on, every point does.
  function scaleOf(lists, rule, perSet) {
    var lo = 0,
      hi = 0;
    lists.forEach(function (l) {
      var firm = (l || []).filter(function (p) {
        return (p.n || 0) >= 5 || perSet;
      });
      (firm.length ? firm : l || []).forEach(function (p) {
        lo = Math.min(lo, p.v);
        hi = Math.max(hi, p.v);
      });
    });
    if (rule) {
      lo = Math.min(lo, rule[1]);
      hi = Math.max(hi, rule[0]);
    }
    var span = Math.max(perSet ? 1 : 10, hi - lo),
      step = perSet ? (span <= 2 ? 0.5 : span <= 5 ? 1 : 2) : span <= 20 ? 5 : span <= 50 ? 10 : span <= 100 ? 20 : 50;
    lo = Math.floor(lo / step) * step;
    hi = Math.ceil(hi / step) * step;
    if (rule && hi <= rule[0]) hi += step;
    return { lo: lo, hi: Math.max(hi, lo + step * 2) };
  }
  function yOf(sc, v, size) {
    return (((sc.hi - Math.max(sc.lo, Math.min(sc.hi, v))) / (sc.hi - sc.lo)) * size).toFixed(2);
  }
  function xOf(i, total) {
    return (((i - 0.5) / total) * 1000).toFixed(1);
  }
  function pathOf(points, total, sc) {
    return points
      .map(function (p, i) {
        return (i ? 'L' : 'M') + xOf(p.i, total) + ',' + yOf(sc, p.v, 300);
      })
      .join(' ');
  }
  function figure(v, perSet) {
    return perSet ? (Math.round(v * 10) / 10).toFixed(1) + ' /set' : Math.round(v) + ' %';
  }
  // The large card: the evolution of one indicator over the period of the sheet, one vertical bar at the start of each
  // set with « Set n » above it, the zones of the position, and under the chart every action with its result.
  function evolutionCard(id, m) {
    var ev = V.evolution(C.data, C.player, id, scope()),
      perSet = id === 'blockImpact',
      body;
    if (!ev || !ev.series.length) {
      var why = ev && ev.reason === 'NO_INTERMEDIATE_CONTACTS' ? 'coach.live.noIntermediate' : 'coach.live.noContact';
      body = '<p class="pc-evo-empty">' + esc(t(why)) + '</p>';
    } else {
      var total = ev.total,
        rule = ev.rule,
        sc = scaleOf([ev.series, ev.second], rule, perSet),
        ticks = [sc.hi, (sc.hi + sc.lo) / 2, sc.lo].concat(sc.lo < 0 ? [0] : []),
        starts = [],
        seenSet = {};
      ev.marks.forEach(function (x) {
        if (!seenSet[x.set]) {
          seenSet[x.set] = true;
          starts.push({ set: x.set, at: ((x.i - 1) / total) * 100 });
        }
      });
      // The three zones, light, and the dashed lines at the limits of the position.
      var zones = '';
      if (rule) {
        var g = +yOf(sc, rule[0], 300),
          r = +yOf(sc, rule[1], 300);
        zones =
          '<rect class="zone good" x="0" y="0" width="1000" height="' +
          g +
          '"/><rect class="zone watch" x="0" y="' +
          g +
          '" width="1000" height="' +
          (r - g) +
          '"/><rect class="zone bad" x="0" y="' +
          r +
          '" width="1000" height="' +
          (300 - r) +
          '"/><line class="limit" x1="0" x2="1000" y1="' +
          g +
          '" y2="' +
          g +
          '"/><line class="limit" x1="0" x2="1000" y1="' +
          r +
          '" y2="' +
          r +
          '"/>';
      }
      var grouped = {},
        marksHTML = ev.actions
          .map(function (a) {
            var k = (grouped[a.i] = (grouped[a.i] === undefined ? -1 : grouped[a.i]) + 1);
            return (
              '<span class="' +
              esc(a.result) +
              '" style="left:calc(' +
              (((a.i - 0.5) / total) * 100).toFixed(2) +
              '% + ' +
              k * 24 +
              'px)" title="' +
              esc(t('action.' + a.action) || '') +
              '">' +
              (a.result === 'positive' ? '✓' : a.result === 'negative' ? '×' : '−') +
              '</span>'
            );
          })
          .join('');
      body =
        '<div class="pc-evo-plot"><svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label="' +
        esc(t('player.evo.chart', { name: t('player.metric.' + id) })) +
        '">' +
        zones +
        ticks
          .map(function (v) {
            var y = yOf(sc, v, 300);
            return '<line class="' + (v === 0 ? 'zero' : '') + '" x1="0" x2="1000" y1="' + y + '" y2="' + y + '"/>';
          })
          .join('') +
        (ev.second ? '<path class="line second" d="' + pathOf(ev.second, total, sc) + '"/>' : '') +
        '<path class="line" d="' +
        pathOf(ev.series, total, sc) +
        '"/>' +
        '</svg>' +
        ticks
          .map(function (v) {
            return '<span class="pc-evo-y" style="top:' + yOf(sc, v, 100) + '%">' + figure(v, perSet) + '</span>';
          })
          .join('') +
        (rule
          ? [rule[0], rule[1]]
              .map(function (v) {
                return (
                  '<span class="pc-evo-limit" style="top:' + yOf(sc, v, 100) + '%">' + figure(v, perSet) + '</span>'
                );
              })
              .join('')
          : '') +
        starts
          .map(function (x) {
            return (
              '<i class="pc-evo-set" data-evo-set="' +
              x.set +
              '" style="left:' +
              x.at.toFixed(2) +
              '%"><b>' +
              esc(t('player.evo.set', { set: x.set })) +
              '</b></i>'
            );
          })
          .join('') +
        '</div>' +
        (marksHTML
          ? '<div class="pc-evo-actions" role="img" aria-label="' +
            esc(t('player.evo.actions')) +
            '">' +
            marksHTML +
            '</div>'
          : '') +
        (ev.second
          ? '<p class="focus-curve-legend"><span class="first">' +
            esc(t('player.involvement.first')) +
            '</span><span class="all">' +
            esc(t('player.involvement.all')) +
            '</span></p>'
          : '') +
        legend();
    }
    return (
      '<section class="pc-tier pc-indicators pc-evo-open" aria-label="' +
      esc(t('player.metric.' + id)) +
      '"><article class="pc-evo" data-metric="' +
      id +
      '"><header class="pc-evo-head"><h3>' +
      esc(t('player.metric.' + id)) +
      '</h3><span class="pc-evo-sub">' +
      esc(
        t({ set: 'player.evo.subSet', last10: 'player.evo.subLast10', match: 'player.evo.subMatch' }[scope().kind], {
          set: scope().set,
        })
      ) +
      '</span><button type="button" class="rs-back" data-evo-close>✕ ' +
      esc(t('player.evo.close')) +
      '</button></header>' +
      body +
      '</article></section>'
    );
  }

  function legend() {
    return (
      '<div class="focus-legend"><span class="good">' +
      esc(t('coach.live.legendGood')) +
      '</span><span class="neutral">' +
      esc(t('coach.live.legendNeutral')) +
      '</span><span class="error">' +
      esc(t('coach.live.legendError')) +
      '</span></div>'
    );
  }
  // Momentum band under the header card (variant C, same look as the band of the cards of « Équipe »): the state and
  // « ⇅ » when the signals are contrasted. Not shown for an unavailable player or without a match.
  var MOMENTUM_BAND = {
    RISING: ['↗', 'coach.roster.momentRising', 'rising'],
    STABLE: ['→', 'coach.roster.momentStable', 'stable'],
    FALLING: ['↘', 'coach.roster.momentFalling', 'falling'],
    INSUFFICIENT: ['NA', 'coach.roster.momentNone', 'none'],
  };
  // Same momentum as the card: the match played so far, with the indicators chosen on « Équipe ».
  function momentumBand(s, id) {
    if (!id || id.presence === 'out' || !window.VolleyRoster) return '';
    var whole = window.VolleyPlayer.stats(C.data, id.number, { kind: 'match' }),
      m = window.VolleyRoster.momentum(whole, id.role, C.rosterIndicators),
      b = MOMENTUM_BAND[m.state];
    if (!b) return '';
    return (
      '<p class="sheet-momentum rs-m-' +
      b[2] +
      '"><span>' +
      (m.state === 'INSUFFICIENT' ? '' : b[0] + ' ') +
      esc(t('coach.roster.momentumLabel', { word: t(b[1]) })) +
      '</span>' +
      (m.mixedSignals
        ? '<b title="' + esc(t('coach.roster.mixed')) + '">⇅ ' + esc(t('coach.roster.mixed')) + '</b>'
        : '') +
      '</p>'
    );
  }
  // The phase of the team now: it receives when the opponent serves, it attacks when it serves.
  // The match is over: nothing is « in progress » any more (no LIVE, no serving or receiving).
  function matchOver() {
    var m = C.data.match,
      won = P.setSummary(m, C.data.rallies);
    return m.status === 'COMPLETED' || Math.max(won.a, won.b) >= window.VolleySets.setsToWin(m);
  }
  P.matchOver = matchOver;
  P.actionLabel = function (e) {
    var name = t('action.' + e.action);
    return name.charAt(0) + name.slice(1).toLowerCase();
  };
  function teamPhase() {
    if (matchOver()) return 'over';
    var m = C.data.match,
      cur = P.currentState(m, C.data.rallies, +m.currentSet || 1);
    return cur && cur.serving === 'B' ? 'receive' : 'attack';
  }
  function page(p, s, zone, ids, empty, id) {
    return (
      '<div class="player-focus-view sheet-view">' +
      navigation(p, empty) +
      '<div class="focus-body"><aside>' +
      headerCard(p, s, zone, empty) +
      (empty ? '' : momentumBand(s, id)) +
      P.miniCourt(zone || 0, empty ? 'neutral' : s.status, empty ? '' : teamPhase()) +
      // His MVP awards across the matches of the team (UI-COACH-MVP-42); nothing without an award.
      (!empty && window.VolleyMvpHistory ? window.VolleyMvpHistory.playerBlock(C.data.match, p.number) : '') +
      '</aside><div class="sheet-sections">' +
      sections(s, ids, empty ? null : alertMetric(s)) +
      (!empty && P.sheetTabs ? P.sheetTabs(p, s) : '') +
      '</div></div>' +
      legend() +
      '</div>'
    );
  }

  // Without a match: the same sheet with « NA » and zero counts (-67), on the tiers of an outside hitter.
  function renderEmptyPlayerFocus() {
    if (P.needsLandscape()) {
      P.renderLiveCourt();
      return;
    }
    var fake = { number: 'NA', name: 'NA', position: 'oh' },
      source = { match: { currentSet: 1, team: { roster: [fake] } }, events: [], rallies: [] },
      s = V.stats(source, 'NA', { kind: 'match' });
    content.innerHTML = page(fake, s, 0, V.indicators('OH'), true);
  }
  // ------------------------------------------------------------------ opening, list of origin and back (-57 to -59, -68)
  // The players ‹ › move through: the list given by the screen the sheet was opened from (the six on court from
  // LIVE COURT, the filtered rows of « Joueurs », the rows of the Rallye Matrix…), else the roster by jersey number.
  function sheetList() {
    var roster = P.teamPlayers(C.data.match);
    if (C.sheetList && C.sheetList.length)
      return C.sheetList
        .map(function (n) {
          return P.playerInfo(C.data.match, n);
        })
        .filter(function (p) {
          return p && p.number != null;
        });
    return roster.slice().sort(function (a, b) {
      return (+a.number || 0) - (+b.number || 0);
    });
  }
  function focusNavigate(step) {
    var list = sheetList(),
      idx = list.findIndex(function (p) {
        return String(p.number) === String(C.player);
      });
    if (!list.length) return;
    idx = idx < 0 ? (step > 0 ? 0 : list.length - 1) : (idx + step + list.length) % list.length;
    C.player = list[idx].number;
    render();
  }
  // Opens the sheet of one player (-57): origin = the screen « ← Retour » goes back to, list = the order of ‹ ›,
  // scope = the period. The sheet opens on that player and never on another one, a substitute included (-58).
  function openPlayer(number, options) {
    options = options || {};
    if (number == null || number === '') return;
    C.originScroll = P.screen ? P.screen.scrollTop : 0;
    C.focusOrigin = options.origin || (C.view !== 'player-focus' ? C.view : C.focusOrigin) || 'roster';
    C.sheetList = options.list || null;
    if (options.scope) C.sheetScope = options.scope;
    C.sheetMetric = null;
    C.sheetSetNo = null;
    C.sheetSetMenu = false;
    C.sheetTab = options.tab || null; // the tab asked by the entry point (-72, -73, -75), else the first one
    C.sheetCursor = null;
    C.sheetRotation = null;
    C.player = String(number);
    C.view = 'player-focus';
    history.pushState({ volleyCoachFocus: true }, '', location.href.split('#')[0] + '#player-focus');
    C.detailHistory = true;
    render();
    if (P.screen) P.screen.scrollTop = 0;
    var heading = content.querySelector('.focus-navigation strong');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }
  }
  // Back to the screen of origin, its scroll restored (-68, D7).
  function back() {
    var scroll = C.originScroll || 0;
    if (C.detailHistory) {
      history.back();
      C.restoreScroll = scroll;
      return;
    }
    C.view = C.focusOrigin || 'live-court';
    render();
    if (P.screen) P.screen.scrollTop = scroll;
  }
  window.addEventListener('popstate', function () {
    if (C.restoreScroll == null) return;
    var scroll = C.restoreScroll;
    C.restoreScroll = null;
    setTimeout(function () {
      if (P.screen) P.screen.scrollTop = scroll;
    }, 0);
  });

  function renderPlayerFocus() {
    if (C.data.empty) {
      renderEmptyPlayerFocus();
      return;
    }
    if (P.needsLandscape()) {
      P.renderLiveCourt();
      return;
    }
    if (!C.player) C.player = (sheetList()[0] || {}).number;
    if (String(C.sheetPlayer) !== String(C.player)) {
      C.sheetCursor = null;
      C.sheetRotation = null;
      C.sheetPlayer = C.player;
    }
    var p = P.playerInfo(C.data.match, C.player),
      s = V.stats(C.data, p.number, scope()),
      id = V.identity(C.data, p.number),
      // Unknown position: the sheet keeps its layout with the outside hitter indicators, every one « N/A ».
      ids = V.indicators(p.position);
    if (!ids.length) ids = V.indicators('OH');
    content.innerHTML = page(p, s, id.zone, ids, false, id);
    P.jumpBar(
      [['.pc-indicators', esc(t('player.indicators'))]].concat(
        Array.prototype.map.call(content.querySelectorAll('.sheet-tab-panel'), function (x) {
          return ['#' + x.id, x.querySelector('.sheet-section-title').innerHTML];
        })
      )
    );
    stickyOffset();
    // After the shortcuts, so a part asked by the entry point lands under them.
    if (P.sheetTabsAfter) P.sheetTabsAfter();
  }
  // The tab bar and the line of the title stay at the top; the left column stays under them (UI-PLAYER-CARD-61).
  function stickyOffset() {
    var nav = document.querySelector('#coachScreen .coach-nav'),
      head = content.querySelector('.coach-heading-row');
    if (!nav || !head) return;
    var jumps = content.querySelector('.coach-jumps'),
      top = nav.offsetHeight - 12 + head.offsetHeight + (jumps ? jumps.offsetHeight : 0) + 8;
    content.style.setProperty('--sheet-stick', top + 'px');
  }
  window.addEventListener('resize', function () {
    if (C.view === 'player-focus') stickyOffset();
  });

  // Every entry point (-70 to -75) is an element with data-open-player="<number>", optional data-open-origin,
  // data-open-tab, and a list of origin in the closest data-open-list="n,n,n". Registered before coach.js, so the
  // event stops here.
  function openFrom(el) {
    var holder = el.closest('[data-open-list]'),
      list = holder && holder.dataset.openList ? holder.dataset.openList.split(',') : null;
    openPlayer(el.dataset.openPlayer, { origin: el.dataset.openOrigin || C.view, tab: el.dataset.openTab, list: list });
  }
  // « Exporter la fiche » (-66, -80, -81, -117): the player page of the match report (UI-REPORTS-GENERATION-21), built
  // from the same match, with this player's data only.
  function exportSheet(button) {
    var B = window.VolleyReportBuild,
      raw = (!C.forceLive && P.replayRaw()) || P.liveRaw(),
      label = document.getElementById('appVersion'),
      result =
        B && raw ? B.build(raw, { appVersion: (label && label.textContent.trim()) || '' }) : { error: 'unavailable' },
      model = result.model,
      p = P.playerInfo(C.data.match, C.player),
      entry =
        model &&
        model.players.filter(function (x) {
          return String(x.number) === String(p.number);
        })[0];
    if (!entry) {
      button.textContent = '⚠ ' + t('player.exportFailed');
      return false;
    }
    var html = B.html(model, entry.id),
      url = URL.createObjectURL(new Blob([html], { type: 'text/html' })),
      a = document.createElement('a');
    a.href = url;
    a.download = window.VolleyReportHtml.fileName(model, entry, 'html');
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
    P.lastSheetExport = { name: a.download, html: html };
    return true;
  }

  // Enter or Space on a tile opens its evolution like a tap.
  content.addEventListener('keydown', function (event) {
    var tile = event.target.closest && event.target.closest('[data-evo]');
    if (C.view !== 'player-focus' || !tile || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    tile.click();
  });
  content.addEventListener('click', function (event) {
    var exportButton = event.target.closest('[data-sheet-export]');
    if (exportButton && C.view === 'player-focus') {
      exportSheet(exportButton);
      return;
    }
    var opener = event.target.closest('[data-open-player]');
    if (opener) {
      event.stopImmediatePropagation();
      if (P.closeMatrixPopup) P.closeMatrixPopup();
      openFrom(opener);
      return;
    }
    if (C.view !== 'player-focus') return;
    if (event.target.closest('[data-focus-court]')) {
      event.stopImmediatePropagation();
      back();
      return;
    }
    var evo = event.target.closest('[data-evo]'),
      evoClose = event.target.closest('[data-evo-close]');
    if (evo || evoClose) {
      C.sheetMetric = evo ? evo.dataset.evo : null;
      render();
      var focusAt = content.querySelector(evo ? '[data-evo-close]' : '[data-evo="' + (evoClose && C.lastEvo) + '"]');
      C.lastEvo = evo ? C.sheetMetric : C.lastEvo;
      if (focusAt) focusAt.focus();
      return;
    }
    // « Comparer avec un autre joueur » (UI-COACH-ROSTER-19): back to « Équipe » with this player selected and
    // the tab of his position; the coach then taps the second player.
    if (event.target.closest('[data-sheet-compare]')) {
      event.stopImmediatePropagation();
      var who = V.identity(C.data, C.player);
      C.rosterSelected = [String(C.player)];
      C.rosterTab = who.role || 'all';
      C.rosterMomentum = [];
      C.rosterNotice = null;
      C.focusOrigin = 'roster';
      back();
      return;
    }
    // « SET n »: a second tap on the button opens the list of the sets; a tap on one of them reads that set.
    var setChoice = event.target.closest('[data-sheet-setno]');
    if (setChoice) {
      C.sheetSetNo = +setChoice.dataset.sheetSetno;
      C.sheetScope = 'set';
      C.sheetSetMenu = false;
      render();
      var chosen = content.querySelector('[data-sheet-scope="set"]');
      if (chosen) chosen.focus();
      return;
    }
    var periodButton = event.target.closest('[data-sheet-scope]');
    if (periodButton) {
      var wasSet = C.sheetScope === 'set';
      C.sheetScope = periodButton.dataset.sheetScope;
      C.sheetSetMenu = C.sheetScope === 'set' && (wasSet ? !C.sheetSetMenu : false);
      render();
      var again = content.querySelector('[data-sheet-scope="' + C.sheetScope + '"]');
      if (again) again.focus();
      return;
    }
  });
  // A row that opens the sheet (a table row, not a button) opens with Enter and Space too (-39).
  content.addEventListener('keydown', function (event) {
    var row = event.target.closest && event.target.closest('tr[data-open-player]');
    if (row && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      openFrom(row);
    }
  });

  P.renderPlayerFocus = renderPlayerFocus;
  P.renderEmptyPlayerFocus = renderEmptyPlayerFocus;
  P.focusPlayers = sheetList;
  P.focusNavigate = focusNavigate;
  P.openPlayer = openPlayer;
})();
