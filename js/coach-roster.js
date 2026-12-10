/* VolleyLive Coach View — « Effectif »: every player of our team as a minimal square card with a momentum band
   (rising / stable / falling); the body of a card opens the player sheet (UI-COACH-ROSTER-36).
   Spec: TO_DO/UI-COACH-ROSTER.md (4.1 to 4.4, 4.6, 4.7). Model: js/coach-roster-model.js.
   Not built yet in this version: the selection circle, the action bar and the duel launch (4.5). */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    footer = P.footer,
    sharedHeading = P.sharedHeading,
    content = P.content;
  var TABS = [
    ['all', 'coach.roster.tabAll'],
    ['OH', 'coach.roster.tabOh'],
    ['OPP', 'coach.roster.tabOpp'],
    ['MB', 'coach.roster.tabMb'],
    ['S', 'coach.roster.tabS'],
    ['L', 'coach.roster.tabL'],
  ];
  var MOMENTUM = {
    RISING: { arrow: '↗', word: 'coach.roster.momentRising', cls: 'rising' },
    STABLE: { arrow: '→', word: 'coach.roster.momentStable', cls: 'stable' },
    FALLING: { arrow: '↘', word: 'coach.roster.momentFalling', cls: 'falling' },
    INSUFFICIENT: { arrow: 'NA', word: 'coach.roster.momentNone', cls: 'none' },
    UNAVAILABLE: { arrow: '–', word: 'coach.roster.momentOut', cls: 'out' },
  };
  var STATUS = {
    ON_COURT: { dot: '●', word: 'coach.roster.statusCourt', cls: 'court' },
    BENCH: { dot: '○', word: 'coach.roster.statusBench', cls: 'bench' },
    UNAVAILABLE: { dot: '⊘', word: 'coach.roster.statusOut', cls: 'out' },
  };
  // Momentum filters, in the order of the legend (never a sort: the order of the cards stays fixed, -18).
  var MOMENTUM_FILTERS = ['RISING', 'STABLE', 'FALLING', 'INSUFFICIENT'];
  var ROLE_LABEL = {
    OH: 'coach.roster.posOh',
    OPP: 'coach.roster.posOpp',
    MB: 'coach.roster.posMb',
    S: 'coach.roster.posS',
    L: 'coach.roster.posL',
  };
  // The period is the one of the Coach View; the Roster has no period control of its own (-69).
  function scope() {
    if (C.period === 'match') return { kind: 'match' };
    if (C.period === 'last10') return { kind: 'last10' };
    return { kind: 'set', set: +C.data.match.currentSet || 1 };
  }
  // Selection for the duel (4.5): up to two players of the same position, in memory only (-02). The first selected
  // is the left slot (cyan), the second the right slot (lavender) (-43).
  function selected() {
    return C.rosterSelected || [];
  }
  // Indicators chosen by the coach for the momentum (0 to 4 letters, in memory only). None = those of each position.
  function chosen() {
    return C.rosterIndicators || [];
  }
  function indicatorPicker() {
    var R = window.VolleyRoster,
      list = chosen(),
      full = list.length >= R.MAX_CHOSEN;
    return (
      '<div class="rs-inds" role="group" aria-label="' +
      esc(t('coach.roster.indLabel')) +
      '"><span class="rs-inds-title">' +
      esc(t('coach.roster.indLabel')) +
      '</span>' +
      R.CHOICES.map(function (k) {
        var on = list.indexOf(k) >= 0;
        return (
          '<button type="button" data-roster-ind="' +
          k +
          '" aria-pressed="' +
          on +
          '" title="' +
          esc(t(IND_WORD[k])) +
          '" aria-label="' +
          esc(t(IND_WORD[k])) +
          '" class="' +
          (on ? 'active' : '') +
          '"' +
          (!on && full ? ' disabled' : '') +
          '>' +
          k +
          '</button>'
        );
      }).join('') +
      '<span class="rs-inds-hint">' +
      esc(list.length ? t('coach.roster.indCount', { n: list.length }) : t('coach.roster.indNone')) +
      '</span><button type="button" class="rs-team" data-team-sheet>' +
      esc(t('teampage.title')) +
      '</button></div>'
    );
  }
  // Up to four players, of any position (decision of 2026-12-07): two of the same position can be launched in the
  // Duel de poste, two to four in the Analysis (« Analyse · Joueurs × Actions »). A card is ineligible when the player
  // is unavailable or when four players are already selected.
  var MAX_SELECTED = 4;
  var IND_WORD = {
    A: 'coach.roster.ind.A',
    B: 'coach.roster.ind.B',
    D: 'coach.roster.ind.D',
    S: 'coach.roster.ind.S',
    R: 'coach.roster.ind.R',
    P: 'coach.roster.ind.P',
  };
  function eligibility(e) {
    var sel = selected();
    if (sel.indexOf(e.playerId) >= 0) return 'selected';
    if (e.status === 'UNAVAILABLE') return 'unavailable';
    if (sel.length >= MAX_SELECTED) return 'full';
    return 'ok';
  }
  // Two players of the same position can start a duel.
  // A single player can start it too (UI-COACH-DUEL-11): the other slot is filled by default.
  function defaultMate(all, e) {
    var same = all
      .filter(function (x) {
        return x.position === e.position && x.playerId !== e.playerId;
      })
      .sort(function (x, y) {
        return +x.playerId - +y.playerId;
      });
    var wanted = e.status === 'BENCH' ? 'ON_COURT' : 'BENCH';
    return same.filter(function (x) {
      return x.status === wanted;
    })[0];
  }
  function duelReady(all) {
    var sel = selected();
    if (sel.length === 1) {
      var one = entryOf(all, sel[0]);
      return !!(one && one.status !== 'UNAVAILABLE' && defaultMate(all, one));
    }
    if (sel.length !== 2) return false;
    var a = entryOf(all, sel[0]),
      b = entryOf(all, sel[1]);
    return !!(a && b && a.position === b.position);
  }
  // Role colour of the chip (the shared role palette identifies the position only, never performance, -30).
  function roleKey(code) {
    return { OH: 'oh', OPP: 'opp', MB: 'mb', S: 'setter', L: 'libero' }[code] || 'libero';
  }
  function entryOf(all, id) {
    return all.filter(function (e) {
      return e.playerId === id;
    })[0];
  }
  // Slots (-51): the first slot is left (cyan), the second right (lavender), in the order of the taps; but when the
  // second selected player is on court and the first is not, they swap (the Duel has the player on court on the left).
  function slotIds(all) {
    var sel = selected().slice();
    if (sel.length === 2 && duelReady(all)) {
      var a = entryOf(all, sel[0]),
        b = entryOf(all, sel[1]);
      if (b.status === 'ON_COURT' && a.status !== 'ON_COURT') sel.reverse();
    }
    return sel;
  }
  function isOnCourt(e) {
    return e.status === 'ON_COURT';
  }
  // The colour of a card and of its segments says the level, never the trend (product owner, 2026-12-10).
  var LEVEL = {
    good: 'coach.live.statusGood',
    watch: 'coach.live.statusWatch',
    difficulty: 'coach.live.statusDifficulty',
    neutral: 'coach.roster.levelNone',
  };
  function trendArrow(momentum) {
    return momentum.cls === 'out' || momentum.cls === 'none' ? '' : momentum.arrow;
  }
  function cardHTML(e, showPosition, all) {
    var m = MOMENTUM[e.momentum.state],
      s = STATUS[e.status],
      full = e.displayName || t('coach.player'),
      el = eligibility(e),
      slot = slotIds(all).indexOf(e.playerId),
      label = [
        '#' + e.jerseyNumber,
        full,
        t(ROLE_LABEL[e.position]),
        t(s.word),
        t('coach.roster.levelLabel', { word: t(LEVEL[e.level]) }),
        t('coach.roster.momentumLabel', { word: t(m.word) }),
      ];
    // The band: one segment per indicator of the position, in its colour only (decision of 2026-12-08); a segment the
    // coach has not chosen is faded and does not count. The words stay in the accessible name.
    var segs = (e.momentum.indicators || [])
      .map(function (x) {
        var c = MOMENTUM[x.trend === 'NOT_COMPUTABLE' ? 'INSUFFICIENT' : x.trend] || MOMENTUM.INSUFFICIENT;
        var word = t(LEVEL[x.level]) + ' · ' + t(c.word);
        if (x.counted) label.push(t(IND_WORD[x.letter]) + ' : ' + word);
        return (
          '<i class="rs-seg rs-l-' +
          x.level +
          (x.counted ? '' : ' rs-off') +
          '" data-arrow="' +
          trendArrow(c) +
          '" title="' +
          esc(t(IND_WORD[x.letter]) + ' · ' + word) +
          '">' +
          x.letter +
          '</i>'
        );
      })
      .join('');
    var tint = slot < 0 && e.level !== 'neutral' ? ' rs-tint' : '';
    // « Signaux contrastés » (variant A): a ⇅ at the top right when one indicator rises and another falls.
    if (e.momentum.mixedSignals) label.push(t('coach.roster.mixed'));
    label = label.join(', ');
    return (
      '<article class="rs-card rs-' +
      s.cls +
      ' rs-m-' +
      m.cls +
      ' rs-l-' +
      e.level +
      tint +
      (slot >= 0 ? ' rs-slot' + (slot + 1) : '') +
      (el === 'full' ? ' rs-dim' : '') +
      '"><button type="button" class="rs-body" data-roster-select="' +
      esc(e.playerId) +
      '" data-roster-player="' +
      esc(e.playerId) +
      '" aria-pressed="' +
      (slot >= 0) +
      '"' +
      (el === 'ok' || el === 'selected' ? '' : ' aria-disabled="true" data-roster-why="' + el + '"') +
      ' aria-label="' +
      esc(label) +
      '"><i class="rs-ring" aria-hidden="true">' +
      (slot >= 0 ? '✓' : '') +
      '</i><span class="rs-top"><b class="rs-num">' +
      esc(e.jerseyNumber) +
      '</b><i class="rs-dot" aria-hidden="true">' +
      s.dot +
      '</i><i class="rs-trend" aria-hidden="true">' +
      trendArrow(m) +
      '</i>' +
      (e.momentum.mixedSignals
        ? '<i class="rs-mixed" aria-hidden="true" title="' + esc(t('coach.roster.mixed')) + '">⇅</i>'
        : '') +
      '</span><span class="rs-name">' +
      esc(String(full).toUpperCase()) +
      '</span>' +
      (showPosition
        ? '<span class="rs-pos"><span class="live-role role-' +
          roleKey(e.position) +
          '" data-player-role="' +
          roleKey(e.position) +
          '">' +
          esc(window.VolleyPlayerUI.roleShort(e.position)) +
          '</span></span>'
        : '') +
      '<span class="rs-band rs-segs" aria-hidden="true">' +
      (segs || '<i class="rs-seg rs-l-neutral"></i>') +
      '</span></button></article>'
    );
  }
  function renderRoster() {
    var tab = C.rosterTab || 'all',
      moves = C.rosterMomentum || [],
      all = window.VolleyRoster.entries(C.data, scope(), chosen()),
      shown = all.filter(function (e) {
        // The position tab and the momentum filters combine; no momentum pressed means every player.
        return (tab === 'all' || e.position === tab) && (!moves.length || moves.indexOf(e.momentum.state) >= 0);
      });
    // A selected player who becomes unavailable is removed from the selection, with a message of about 3 seconds
    // (UI-COACH-ROSTER-18); the selection of the others is kept.
    var gone = selected().filter(function (id) {
      var x = entryOf(all, id);
      return !x || x.status === 'UNAVAILABLE';
    });
    if (gone.length) {
      C.rosterSelected = selected().filter(function (id) {
        return gone.indexOf(id) < 0;
      });
      C.rosterNotice = { text: t('coach.roster.noticeRemoved'), until: Date.now() + 3000 };
      setTimeout(function () {
        if (C.view === 'roster' && C.rosterNotice && C.rosterNotice.until <= Date.now()) renderRoster();
      }, 3100);
    }
    // One line holds the title and all the filters: the position tabs, then the momentum toggles (« ↗ En hausse »,
    // « → Stable », « ↘ En baisse », « – Insuffisant »); they combine, and the selection is never cleared by a filter
    // (-25). On a narrow window the toggles show their arrow only (the word stays in the accessible name).
    var filters =
        '<div class="rs-filters"><div class="rs-tabs" role="tablist" aria-label="' +
        esc(t('coach.roster.tabsLabel')) +
        '">' +
        TABS.map(function (x) {
          var on = x[0] === tab;
          return (
            '<button type="button" role="tab" data-roster-tab="' +
            x[0] +
            '" aria-selected="' +
            on +
            '" class="' +
            (on ? 'active' : '') +
            '">' +
            esc(t(x[1])) +
            '</button>'
          );
        }).join('') +
        '</div><div class="rs-status" role="group" aria-label="' +
        esc(t('coach.roster.momentumFilterLabel')) +
        '">' +
        MOMENTUM_FILTERS.map(function (state) {
          var on = moves.indexOf(state) >= 0,
            m = MOMENTUM[state];
          return (
            '<button type="button" data-roster-momentum="' +
            state +
            '" aria-pressed="' +
            on +
            '" aria-label="' +
            esc(t(m.word)) +
            '" title="' +
            esc(t(m.word)) +
            '" class="rs-m-' +
            m.cls +
            (on ? ' active' : '') +
            '"><i aria-hidden="true">' +
            m.arrow +
            '</i>' +
            // « NA » is its own sign and word: written once.
            (m.arrow === t(m.word) ? '' : '<span class="rs-fword"> ' + esc(t(m.word)) + '</span>') +
            '</button>'
          );
        }).join('') +
        '</div></div>',
      h = sharedHeading(t('coach.roster.title'), '', filters, 'rotations-head');
    h +=
      indicatorPicker() +
      '<div class="rs-split" data-open-list="' +
      esc(
        shown
          .map(function (e) {
            return e.playerId;
          })
          .join(',')
      ) +
      '"><div class="rs-grid">' +
      shown
        .map(function (e) {
          return cardHTML(e, tab === 'all', all);
        })
        .join('') +
      '</div>' +
      actionBar(all) +
      '</div>';
    // Legend (-71): the colours say the level in the current set, the arrows the momentum over the match.
    h +=
      '<p class="rs-legend"><span>' +
      esc(t('coach.roster.legendLevel', { set: +C.data.match.currentSet || 1 })) +
      '</span>' +
      ['good', 'watch', 'difficulty', 'neutral']
        .map(function (k) {
          return ' <b class="rs-l-' + k + '">■ ' + esc(t(LEVEL[k])) + '</b>';
        })
        .join('') +
      '<br><span>' +
      esc(t('coach.roster.legendMatch')) +
      '</span>' +
      ['RISING', 'STABLE', 'FALLING']
        .map(function (k) {
          return ' <b>' + MOMENTUM[k].arrow + ' ' + esc(t(MOMENTUM[k].word)) + '</b>';
        })
        .join('') +
      ' <b class="mixed">⇅ ' +
      esc(t('coach.roster.mixed')) +
      '</b><br><span>' +
      window.VolleyRoster.CHOICES.map(function (k) {
        return k + ' ' + esc(t(IND_WORD[k]));
      }).join(' · ') +
      '</span><br><span>' +
      esc(t('coach.roster.onCourtCount', { n: all.filter(isOnCourt).length })) +
      ' · ' +
      esc(t('coach.roster.legendStatus')) +
      '</span></p>';
    content.innerHTML = '<section class="rs-view">' + h + '</section>' + footer();
    fitNames();
  }
  // The name of a player is on one line, whole (product decision of 2026-12-07): its font shrinks until it fits its card.
  function fitNames() {
    [].forEach.call(content.querySelectorAll('.rs-name'), function (el) {
      el.style.fontSize = '';
      var size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollWidth > el.clientWidth + 0.5 && size > 8) {
        size -= 0.5;
        el.style.fontSize = size + 'px';
      }
    });
  }
  // Action bar (4.5, -53 to -57): a message that follows the selection (a polite live region), « Effacer » when
  // something is selected, and « Lancer le Duel de poste », enabled with two players.
  function message() {
    if (C.rosterNotice && C.rosterNotice.until > Date.now()) return C.rosterNotice.text;
    return t('coach.roster.message0');
  }
  function actionBar(all) {
    var sel = selected(),
      n = sel.length;
    return (
      '<div class="rs-actions"><button type="button" class="rs-sheet"' +
      (n === 1 ? ' data-open-player="' + esc(sel[0]) + '" data-open-origin="roster"' : ' disabled') +
      '>' +
      esc(t('coach.roster.sheet')) +
      '</button><button type="button" class="rs-analyse" data-roster-analyse' +
      (n >= 2 ? '' : ' disabled') +
      '>' +
      esc(t('coach.roster.analyse')) +
      '</button><button type="button" class="rs-launch" data-roster-launch' +
      (duelReady(all) ? '' : ' disabled') +
      '>' +
      esc(t('coach.roster.launch')) +
      '</button><p class="rs-message" role="status" aria-live="polite">' +
      esc(message()) +
      '</p></div>'
    );
  }
  // A short, non-blocking message of about 3 seconds when a disabled circle is tapped (-49).
  function notify(key) {
    C.rosterNotice = { text: t(key), until: Date.now() + 3000 };
    renderRoster();
    setTimeout(function () {
      if (C.view === 'roster' && C.rosterNotice && C.rosterNotice.until <= Date.now()) renderRoster();
    }, 3100);
  }
  var WHY = { unavailable: 'coach.roster.noticeOut', full: 'coach.roster.noticeFull' };
  var PERIOD = { set: 'CURRENT_SET', match: 'MATCH', last10: 'RECENT' };
  // The launch payload of the Duel de poste (UI-COACH-ROSTER 6.4, UI-COACH-DUEL-159).
  function launch() {
    var all = window.VolleyRoster.entries(C.data, scope(), chosen());
    if (!duelReady(all)) return;
    var sel = slotIds(all),
      a = entryOf(all, sel[0]),
      b = entryOf(all, sel[1]);
    if (!b) {
      // One player alone: he is A, unless he is on the bench (then he takes the right slot, UI-COACH-DUEL-11).
      var mate = defaultMate(all, a);
      if (a.status === 'BENCH') {
        b = a;
        a = mate;
      } else b = mate;
    }
    C.duel = {
      screen: 'DUEL',
      position: a.position,
      left: { playerId: a.playerId, slot: 'LEFT' },
      right: { playerId: b.playerId, slot: 'RIGHT' },
      period: PERIOD[C.period] || 'CURRENT_SET',
    };
    C.duelDetail = null;
    C.view = 'duel';
    P.render();
    if (P.screen) P.screen.scrollTop = 0;
  }
  // The Analysis (UI-COACH-ANALYSIS): the two to four selected players, in the order of the selection.
  function analyse() {
    var sel = selected();
    if (sel.length < 2) return;
    C.analysis = { players: sel.slice(), period: PERIOD[C.period] || 'CURRENT_SET' };
    C.view = 'analysis';
    P.render();
    if (P.screen) P.screen.scrollTop = 0;
  }
  // The tab is part of the screen state, kept in memory only (-02); changing it does not reload anything else.
  document.addEventListener('click', function (event) {
    if (C.view !== 'roster' || !event.target.closest) return;
    var b = event.target.closest('[data-roster-tab]');
    if (b) {
      C.rosterTab = b.dataset.rosterTab;
      renderRoster();
      return;
    }
    var ind = event.target.closest('[data-roster-ind]');
    if (ind) {
      var picked = chosen().slice(),
        at0 = picked.indexOf(ind.dataset.rosterInd);
      if (at0 >= 0) picked.splice(at0, 1);
      else if (picked.length < window.VolleyRoster.MAX_CHOSEN) picked.push(ind.dataset.rosterInd);
      C.rosterIndicators = picked;
      renderRoster();
      return;
    }
    var f = event.target.closest('[data-roster-momentum]');
    if (f) {
      var list = (C.rosterMomentum || []).slice(),
        k = list.indexOf(f.dataset.rosterMomentum);
      if (k >= 0) list.splice(k, 1);
      else list.push(f.dataset.rosterMomentum);
      C.rosterMomentum = list;
      renderRoster();
      return;
    }
    if (event.target.closest('[data-roster-launch]')) {
      launch();
      return;
    }
    if (event.target.closest('[data-roster-analyse]')) {
      analyse();
      return;
    }
    var s = event.target.closest('[data-roster-select]');
    if (!s) return;
    if (s.getAttribute('aria-disabled') === 'true') {
      notify(WHY[s.dataset.rosterWhy] || WHY.full);
      return;
    }
    var id = s.dataset.rosterSelect,
      sel = selected().slice(),
      at = sel.indexOf(id);
    if (at >= 0) sel.splice(at, 1);
    else if (sel.length < MAX_SELECTED) sel.push(id);
    C.rosterSelected = sel;
    C.rosterNotice = null; // a new choice replaces the message of the last refusal
    renderRoster();
  });

  P.renderRoster = renderRoster;
})();
