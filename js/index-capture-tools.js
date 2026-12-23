/* VolleyLive capture screen controller: history panel, action input, persistence, history, sets and undo.
   Spec: docs/specs/UI-CAPTURE.md. */
(function () {
  // Player names, team names and event fields come from user input or imported files: escape them in HTML.
  var esc = window.VolleyDom.esc;
  var historyToggle = document.getElementById('historyToggle');
  var historyPanel = document.getElementById('historyPanel');
  var historyArrow = document.getElementById('historyArrow');
  historyToggle.addEventListener('click', function () {
    var open = historyToggle.getAttribute('aria-expanded') === 'true';
    open = !open;
    historyToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    historyPanel.hidden = !open;
    historyArrow.textContent = open ? '▲' : '▼';
  });
  var VC = window.VolleyCapture;
  var i18n = window.VolleyI18n;
  // Chart data (volleyCapture.chartData.v1): one point per scoring rally of the current set. Nothing is drawn on this
  // screen; the data is saved with the match and read by the Match Hub and statistics/adapter.js.
  var STORAGE_DATA = window.VolleyDomain.STORAGE.captureChartData,
    STORAGE_EVENTS = window.VolleyDomain.STORAGE.captureEvents,
    storedData = window.VolleyDomain.readStored(STORAGE_DATA, null),
    DATA = Array.isArray(storedData)
      ? storedData.map(function (p) {
          if (p && p.c === 'A') p.c = 0;
          return p;
        })
      : [];
  // ---- tablet capture, persistence and export ----
  (function captureModule() {
    var EVENTS = window.VolleyDomain.readStored(STORAGE_EVENTS, []);
    if (!Array.isArray(EVENTS)) EVENTS = [];
    // Action being committed; set by VolleyCapture.commit (runtime-input.js owns the input UI).
    var choice = { player: null, action: null, result: null };
    function rosterInfo(n) {
      var r = (VC.match && VC.match.team && VC.match.team.roster) || [];
      for (var i = 0; i < r.length; i++) {
        if (r[i].number === Number(n)) return r[i];
      }
      return null;
    }
    var status = document.getElementById('captureStatus'),
      hist = document.getElementById('captureHistory'),
      score = document.getElementById('liveScore');
    var MATCH = VC.match,
      VS = window.VolleySets,
      KM_ = window.VolleyDomain.STORAGE.captureMatch;
    function curSet() {
      return (MATCH && MATCH.currentSet) || 1;
    }
    function lastScore() {
      if (MATCH) return VS.score(EVENTS, curSet());
      var p = DATA.length ? DATA[DATA.length - 1] : null;
      return { a: p ? p.a : 0, b: p ? p.b : 0 };
    }
    function rebuildData() {
      // chart data = scoring rallies of the current set, rebuilt from events
      if (!MATCH) return;
      DATA.length = 0;
      EVENTS.forEach(function (e) {
        if ((e.set || 1) !== curSet() || !e.winningTeam) return;
        DATA.push({
          n: DATA.length + 1,
          a: e.scoreA,
          b: e.scoreB,
          w: e.winningTeam === 'team1' ? 'A' : 'B',
          c: e.player === 'A' ? 0 : e.player,
          action: e.action,
          result: e.result,
          winningTeam: e.winningTeam,
          pointOrigin: e.pointOrigin,
          ts: e.timestamp,
        });
      });
    }
    function saveMatch() {
      localStorage.setItem(KM_, JSON.stringify(MATCH));
      window.dispatchEvent(new Event('volleylive:events-changed'));
    }
    function tn(t) {
      return t === 'team1'
        ? (MATCH && MATCH.team.name) || i18n.t('common.teamA')
        : (MATCH && MATCH.opponent.name) || i18n.t('common.teamB');
    }
    // Match MVP (docs/specs/UI-COACH-MVP.md): the decision lives in the match and syncs with it; a later change keeps
    // the first decision date (js/match-mvp-model.js decide). Never touches the score, the sets or the events.
    VC.setMvp = function (mvp) {
      if (!MATCH) throw new Error('No match');
      MATCH.mvp = mvp;
      saveMatch();
      renderSets();
    };
    VC.buildReport = function () {
      return window.VolleyReport.build(MATCH, EVENTS);
    };
    // q is the quality of a graded ball in play (serve, reception: VolleyDomain.grading).
    VC.commit = function (p, a, r, q) {
      choice = { player: p, action: a, result: r, quality: q || null };
      commit(p);
    };
    // End of a set: the Coach View « Fin de set » card opens once per set (UI-COACH-SET-SUMMARY-01). The key is cleared
    // while no set is over, so undoing the last point and scoring it again opens the card again.
    function autoOpenSetSummary(su) {
      var key = window.VolleyDomain.STORAGE.setSummaryShown,
        c = su.current,
        over = !!(c && c.winner),
        id = over ? String((MATCH && MATCH.id) || '') + ':' + c.set : '';
      try {
        if (!over) {
          sessionStorage.removeItem(key);
          return;
        }
        if (sessionStorage.getItem(key) === id || !window.VolleyCoach || !window.VolleyCoach.openSetSummary) return;
        // The Coach View needs the FULL entry mode (docs/specs/UI-WIZARD.md).
        if (window.VolleyEntryMode && window.VolleyEntryMode.of(MATCH) !== 'FULL') return;
        sessionStorage.setItem(key, id);
      } catch (error) {
        return;
      }
      setTimeout(function () {
        window.VolleyCoach.openSetSummary(c.set, 'capture');
      }, 0);
    }
    // End of match in SCORE and JOUEUR (no Coach View there): the MVP dialog opens once per match, until a decision
    // exists (UI-COACH-MVP). FULL opens it from the « Synthèse » of the last set.
    function autoOpenMvp(su) {
      var key = window.VolleyDomain.STORAGE.mvpShown,
        id = MATCH && su.matchWinner ? String(MATCH.id || '') : '';
      try {
        if (!id) {
          sessionStorage.removeItem(key);
          return;
        }
        if (MATCH.mvp || sessionStorage.getItem(key) === id) return;
        if (!window.VolleyEntryMode || window.VolleyEntryMode.of(MATCH) === 'FULL') return;
        sessionStorage.setItem(key, id);
      } catch (error) {
        return;
      }
      // js/match-mvp.js loads after this script: open once the page is complete.
      var go = function () {
        if (window.VolleyMvp) window.VolleyMvp.open();
      };
      if (document.readyState === 'complete') setTimeout(go, 0);
      else window.addEventListener('load', go, { once: true });
    }
    function mvpButton(su) {
      var b = document.getElementById('mvpBtn');
      if (!b) return;
      b.hidden = !su.matchWinner;
      if (b.hidden) return;
      var m = MATCH.mvp,
        label =
          m && m.type === 'PLAYER'
            ? '#' + m.number + ' ' + (m.name || '')
            : m && m.type === 'TEAM'
              ? i18n.t('mvp.labelTeam')
              : m && m.type === 'NONE'
                ? i18n.t('mvp.labelNone')
                : '';
      b.textContent = label ? i18n.t('mvp.openChosen', { label: label }) : i18n.t('mvp.open');
    }
    function renderSets() {
      var line = document.getElementById('setsLine'),
        box = document.getElementById('setOver'),
        panel = document.getElementById('capturePanel');
      if (!MATCH) {
        line.innerHTML = '';
        box.hidden = true;
        panel.classList.remove('locked');
        return;
      }
      var su = VS.summary(MATCH, EVENTS);
      line.innerHTML = '';
      autoOpenSetSummary(su);
      autoOpenMvp(su);
      mvpButton(su);
      var c = su.current,
        t = document.getElementById('setOverTitle'),
        tx = document.getElementById('setOverText'),
        nb = document.getElementById('nextSetBtn');
      if (su.matchWinner) {
        box.hidden = false;
        box.className = 'set-over match';
        t.textContent = i18n.t('capture.matchWonBy', { team: tn(su.matchWinner).toUpperCase() });
        tx.textContent =
          i18n.t('capture.setsScore', { a: su.wonA, b: su.wonB }) +
          ' \u00B7 ' +
          su.sets
            .map(function (x) {
              return x.a + '-' + x.b;
            })
            .join(', ');
        nb.textContent = i18n.t('capture.matchFinished');
        nb.dataset.mode = 'finished';
        nb.disabled = true;
        panel.classList.add('locked');
        if (MATCH.status !== 'completed') {
          MATCH.status = 'completed';
          saveMatch();
        }
      } else if (c && c.winner) {
        box.hidden = false;
        box.className = 'set-over set';
        nb.disabled = false;
        t.textContent = i18n.t('capture.setFinished', { set: c.set });
        tx.textContent =
          i18n.t('capture.setWonBy', { team: tn(c.winner), score: Math.max(c.a, c.b) + '-' + Math.min(c.a, c.b) }) +
          ' \u00B7 ' +
          i18n.t('capture.setsScore', { a: su.wonA, b: su.wonB });
        // The page button prepares the set; the sheet that opens says « DÉMARRER » (passe 1.0, S23: one start button).
        nb.textContent = i18n.t(
          c.set + 1 === VS.decidingSet(MATCH) ? 'capture.prepareDecidingSet' : 'capture.prepareSet',
          {
            set: c.set + 1,
          }
        );
        nb.dataset.mode = 'next';
        nb.disabled = false;
        panel.classList.add('locked');
      } else {
        box.hidden = true;
        nb.disabled = false;
        panel.classList.remove('locked');
        if (MATCH.status === 'completed') {
          MATCH.status = 'in_progress';
          saveMatch();
        }
      }
    }
    var deleteLockedUntil = 0,
      deleteTimer = null,
      DELETE_LOCK_MS = 450;
    function isDeleteLocked() {
      return Date.now() < deleteLockedUntil;
    }
    function armDeleteGuard() {
      deleteLockedUntil = Date.now() + DELETE_LOCK_MS;
      clearTimeout(deleteTimer);
      deleteTimer = setTimeout(function () {
        render();
      }, DELETE_LOCK_MS);
    }
    // Action codes are stored in the events; only their labels are translated (action.* keys).
    function actionLabel(code) {
      if (code == null || code === '') return '—';
      var key = 'action.' + code;
      var label = i18n.t(key);
      return label === key ? code : label;
    }
    // The word of a record: the grade of a serve or a reception, else Point / Neutral / Error.
    function resultWord(e) {
      var graded = window.VolleyDomain.grading.find(e.action, e.result, e.quality);
      if (graded) return i18n.t('grade.' + e.action + '.' + graded.id);
      return i18n.t(
        e.result === 'error'
          ? 'capture.resultError'
          : e.result === 'point'
            ? 'capture.resultPoint'
            : 'capture.resultNeutral'
      );
    }
    function historyRow(e, isLatest) {
      var tr = document.createElement('tr'),
        rk = e.result === 'error' ? 'error' : e.result === 'point' ? 'point' : 'neutral',
        rl = resultWord(e);
      if (isLatest) tr.className = 'history-latest';
      tr.innerHTML =
        '<td>' +
        esc(e.id) +
        '</td><td>' +
        esc(e.player) +
        '</td><td>' +
        esc(actionLabel(e.action)) +
        '</td><td><span class="result-badge result-' +
        rk +
        '">' +
        esc(rl) +
        '</span></td><td><div class="history-score-cell"><span>' +
        esc(e.scoreA) +
        ' : ' +
        esc(e.scoreB) +
        '</span>' +
        (isLatest
          ? '<button type="button" class="history-delete" data-delete-last aria-label="' +
            esc(i18n.t('capture.deleteLast')) +
            '" title="' +
            esc(i18n.t('capture.deleteLast')) +
            '"' +
            (isDeleteLocked() ? ' disabled' : '') +
            '>' +
            esc(i18n.t('capture.delete')) +
            '</button>'
          : '') +
        '</div></td>';
      return tr;
    }
    function teamTag(side, name) {
      return (
        '<span class="score-team score-team-' +
        side +
        '"><span class="score-team-name">' +
        esc(name) +
        '</span><span class="score-serve">' +
        esc(i18n.t('capture.serving')) +
        '</span></span>'
      );
    }
    function render() {
      var sc = lastScore(),
        suHead = MATCH ? VS.summary(MATCH, EVENTS) : { wonA: 0, wonB: 0 };
      score.classList.remove('lead', 'trail', 'tie');
      score.classList.add(sc.a > sc.b ? 'lead' : sc.a < sc.b ? 'trail' : 'tie');
      // Header (passe 1.0, S06): each team's name beside its score, « au service » under the serving team
      // (#liveScore[data-serving]), the sets and the current set at the right (.runtime-set, runtime-input.js).
      score.innerHTML =
        teamTag('a', tn('team1')) +
        '<span class="score-side side-a"><span class="digit-box" aria-label="' +
        esc(i18n.t('capture.teamScore', { team: tn('team1') })) +
        '">' +
        esc(sc.a) +
        '</span><span class="service-line" aria-hidden="true"></span></span><span class="sep">:</span><span class="score-side side-b"><span class="digit-box" aria-label="' +
        esc(i18n.t('capture.teamScore', { team: tn('team2') })) +
        '">' +
        esc(sc.b) +
        '</span><span class="service-line" aria-hidden="true"></span></span>' +
        teamTag('b', tn('team2'));
      var setsLabel = document.querySelector('#capturePanel .runtime-set');
      if (setsLabel && MATCH)
        setsLabel.textContent = i18n.t('capture.setsLine', {
          a: suHead.wonA,
          b: suHead.wonB,
          set: MATCH.currentSet || 1,
        });
      score.title =
        tn('team1') + ' ' + sc.a + ' : ' + sc.b + ' ' + tn('team2') + ' · Sets ' + suHead.wonA + ' : ' + suHead.wonB;
      hist.innerHTML = '';
      renderSets();
      if (!EVENTS.length) {
        var empty = document.createElement('tr');
        empty.className = 'history-empty';
        empty.innerHTML = '<td colspan="5">' + esc(i18n.t('capture.noAction')) + '</td>';
        hist.appendChild(empty);
      } else
        EVENTS.slice()
          .reverse()
          .forEach(function (e, index) {
            hist.appendChild(historyRow(e, index === 0));
          });
      status.innerHTML = EVENTS.length
        ? '<span class="last-event">' +
          esc(i18n.t('capture.last')) +
          '</span> #' +
          esc(EVENTS[EVENTS.length - 1].player) +
          ' ' +
          esc(actionLabel(EVENTS[EVENTS.length - 1].action)) +
          ' / ' +
          esc(resultWord(EVENTS[EVENTS.length - 1]))
        : esc(i18n.t('capture.ready'));
      if (VC.refreshCourt) VC.refreshCourt(EVENTS);
    }
    // Both keys are written, or neither: when the events cannot be written (full storage), the chart data goes back
    // to what it was and the error reaches the caller, which takes its change back.
    function persist(msg) {
      var previousData = localStorage.getItem(STORAGE_DATA);
      localStorage.setItem(STORAGE_DATA, JSON.stringify(DATA));
      try {
        localStorage.setItem(STORAGE_EVENTS, JSON.stringify(EVENTS));
      } catch (error) {
        try {
          if (previousData == null) localStorage.removeItem(STORAGE_DATA);
          else localStorage.setItem(STORAGE_DATA, previousData);
        } catch (ignored) {
          // Writing back a value of the previous size does not fail; if it does, the events stay the reference.
        }
        throw error;
      }
      // Synchronized matches compare the journal with their outbox (js/sync-capture.js).
      window.dispatchEvent(new Event('volleylive:events-changed'));
      if (msg) status.textContent = msg;
    }
    VC.logSubstitution = function (ev) {
      EVENTS.push(ev);
      try {
        persist();
      } catch (error) {
        EVENTS.pop();
        throw error;
      }
      render();
    };
    function currentRotationNumber() {
      if (!MATCH || !MATCH.startingRotation || !window.VolleyRotation) return null;
      var cs = MATCH.currentSet || 1,
        setEvents = EVENTS.filter(function (e) {
          return (e.set || 1) === cs;
        });
      return window.VolleyRotation.replay(MATCH, setEvents).rotations;
    }
    function commit(player) {
      if (MATCH) {
        var su0 = VS.summary(MATCH, EVENTS);
        if (su0.matchWinner || (su0.current && su0.current.winner)) {
          renderSets();
          return;
        }
      }
      var sc = lastScore(),
        a = sc.a,
        b = sc.b;
      var playerValue = player === 'A' || player === 'T' ? player : Number(player);
      var winningTeam = null,
        pointOrigin = null;
      if (choice.result === 'point') {
        if (playerValue === 'A') {
          winningTeam = 'team2';
          pointOrigin = 'earned';
        } else {
          winningTeam = 'team1';
          pointOrigin = 'earned';
        }
      } else if (choice.result === 'error') {
        if (playerValue === 'A') {
          winningTeam = 'team1';
          pointOrigin = 'opponent_error';
        } else {
          winningTeam = 'team2';
          pointOrigin = 'opponent_error';
        }
      }
      if (winningTeam === 'team1') a++;
      else if (winningTeam === 'team2') b++;
      var runtimeContext = VC.runtimeContext || {},
        runtimePlayer = playerValue === 'A' || playerValue === 'T' ? null : rosterInfo(playerValue),
        runtimeRole = runtimePlayer
          ? window.VolleyDomain.ROLE_CODES[runtimePlayer.position] || String(runtimePlayer.position || '').toUpperCase()
          : playerValue === 'T'
            ? 'TEAM'
            : 'OPPONENT',
        runtimeAction =
          {
            service: 'SERVE',
            reception: 'RECEPTION',
            set: 'SET',
            attack: 'ATTACK',
            block: 'BLOCK',
            defense: 'DEFENCE',
            freeball: 'RELANCE',
          }[choice.action] || String(choice.action || '').toUpperCase(),
        runtimeStatus =
          { point: 'POSITIVE', neutral: 'NEUTRAL', error: 'ERROR' }[choice.result] ||
          String(choice.result || '').toUpperCase();
      var ev = {
        id: EVENTS.length + 1,
        eventId:
          runtimeContext.eventId || 'evt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9),
        set: (VC.match && VC.match.currentSet) || 1,
        setNumber: (VC.match && VC.match.currentSet) || 1,
        timestamp: new Date().toISOString(),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        authorSide: playerValue === 'A' ? 'AWAY' : 'HOME',
        playerId: runtimePlayer ? 'player_' + runtimePlayer.number : null,
        playerNumber: runtimePlayer ? Number(runtimePlayer.number) : null,
        playerRole: runtimeRole,
        action: choice.action,
        actionCode: runtimeAction,
        result: choice.result,
        status: runtimeStatus,
        player: playerValue,
        winningTeam: winningTeam,
        pointOrigin: pointOrigin,
        rotation: currentRotationNumber(),
        scoreBefore: { home: sc.a, away: sc.b },
        scoreAfter: { home: a, away: b },
        scoreA: a,
        scoreB: b,
        inputMode: runtimeContext.inputMode || 'LEGACY',
        inputSource: runtimeContext.inputSource || 'touch',
        schemaVersion: 'runtime-input-v1',
      };
      if (choice.quality) ev.quality = choice.quality;
      if (
        EVENTS.some(function (existing) {
          return existing.eventId && existing.eventId === ev.eventId;
        })
      ) {
        status.textContent = i18n.t('capture.duplicate');
        return;
      }
      EVENTS.push(ev);
      if (choice.result !== 'neutral')
        DATA.push({
          n: DATA.length + 1,
          a: a,
          b: b,
          w: winningTeam === 'team1' ? 'A' : 'B',
          c: playerValue === 'A' ? 0 : playerValue,
          action: choice.action,
          result: choice.result,
          winningTeam: winningTeam,
          pointOrigin: pointOrigin,
          ts: ev.timestamp,
        });
      try {
        persist();
      } catch (error) {
        // Not recorded: the memory goes back to the stored journal, so a second tap records the point once.
        EVENTS.pop();
        if (choice.result !== 'neutral') DATA.pop();
        throw error;
      }
      choice = { player: null, action: null, result: null };
      render();
    }
    function removeSubstitutionForEvent(e) {
      if (!MATCH || !e || (e.type !== 'SUBSTITUTION' && e.eventType !== 'SUBSTITUTION' && e.action !== 'substitution'))
        return false;
      var subs = MATCH.subs || [],
        before = subs.length;
      MATCH.subs = subs.filter(function (s) {
        if (s.eventId != null && e.id != null) return String(s.eventId) !== String(e.id);
        return !(
          Number(s.set || 1) === Number(e.set || 1) &&
          Number(s.out) === Number(e.playerOut) &&
          Number(s['in']) === Number(e.playerIn) &&
          String(s.ts || '') === String(e.timestamp || '')
        );
      });
      return MATCH.subs.length !== before;
    }
    function deleteLastAction() {
      if (isDeleteLocked()) {
        VC.deletesBlocked++;
        return false;
      }
      if (!EVENTS.length) {
        status.textContent = i18n.t('capture.nothingToDelete');
        render();
        return false;
      }
      armDeleteGuard();
      var e = EVENTS.pop(),
        matchChanged = removeSubstitutionForEvent(e);
      if (MATCH && Number(curSet()) > Number(e.set || 1)) {
        MATCH.currentSet = Number(e.set || 1);
        matchChanged = true;
      }
      if (matchChanged) saveMatch();
      if (MATCH) rebuildData();
      else if (e.result !== 'neutral') DATA.pop();
      persist();
      choice = { player: null, action: null, result: null };
      render();
      return true;
    }
    hist.addEventListener('click', function (event) {
      var button = event.target.closest && event.target.closest('[data-delete-last]');
      if (!button || !hist.contains(button)) return;
      event.preventDefault();
      event.stopPropagation();
      deleteLastAction();
    });
    VC.deleteLastAction = deleteLastAction;
    // Next set: the coach confirms or changes the line-up first (FIVB 7.3.2, js/index-set-lineup.js), stored in
    // match.setLineups[set]; then the capture screen restarts on the new set.
    document.getElementById('mvpBtn').addEventListener('click', function () {
      if (window.VolleyMvp) window.VolleyMvp.open();
    });
    document.getElementById('nextSetBtn').addEventListener('click', function () {
      var su = VS.summary(MATCH, EVENTS);
      if (!su.current || !su.current.winner || su.matchWinner) return;
      var next = curSet() + 1;
      // SCORE and PLAYER have no line-up: serve or reception (and the followed player's zone) only.
      var EM = window.VolleyEntryMode;
      if (EM && EM.of(MATCH) !== 'FULL' && window.VolleySetStart) {
        window.VolleySetStart.open(MATCH, next, function (choice) {
          MATCH.setStarts = MATCH.setStarts || {};
          MATCH.setStarts[next] = { first: choice.first };
          if (EM.of(MATCH) === 'PLAYER') {
            MATCH.setLineups = MATCH.setLineups || {};
            MATCH.setLineups[next] = { startingLineup: {}, startingRotation: EM.focusRotation(MATCH, choice.zone) };
          }
          MATCH.currentSet = next;
          saveMatch();
          DATA.length = 0;
          persist();
          sessionStorage.setItem(window.VolleyDomain.STORAGE.captureStage, 'capture');
          location.reload();
        });
        return;
      }
      window.VolleySetLineup.open(
        MATCH,
        next,
        function (lineup) {
          MATCH.setLineups = MATCH.setLineups || {};
          MATCH.setLineups[next] = lineup;
          MATCH.currentSet = next;
          saveMatch();
          DATA.length = 0;
          persist();
          sessionStorage.setItem(window.VolleyDomain.STORAGE.captureStage, 'capture');
          location.reload();
        },
        EVENTS
      );
    });
    if (MATCH) {
      rebuildData();
      persist();
    }
    render();
  })();
})();
