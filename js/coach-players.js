/* Volley Live Coach UI — « Joueurs »: the ranking; a row opens the player sheet (UI-PLAYER-CARD-71). */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    POS = P.POS,
    ROLE_SHORT = P.ROLE_SHORT,
    esc = P.esc,
    teamPlayers = P.teamPlayers,
    currentState = P.currentState,
    selectedRallies = P.selectedRallies,
    selectedEvents = P.selectedEvents,
    periodButtons = P.periodButtons,
    footer = P.footer,
    auditBadge = P.auditBadge,
    demoOnly = P.demoOnly,
    provenanceBanner = P.provenanceBanner,
    sharedHeading = P.sharedHeading,
    content = P.content;
  function currentCourtNumbers() {
    var m = C.data.match,
      st = currentState(m, C.data.rallies, +m.currentSet || 1);
    return POS.map(function (z) {
      return st.court[z];
    }).filter(function (x) {
      return x != null;
    });
  }
  function playerStats(p, events, rallies) {
    var pe = events.filter(function (e) {
        return String(e.player) === String(p.number);
      }),
      att = pe.filter(function (e) {
        return e.action === 'attack';
      }),
      rec = pe.filter(function (e) {
        return e.action === 'reception';
      }),
      srv = pe.filter(function (e) {
        return e.action === 'service';
      }),
      blk = pe.filter(function (e) {
        return e.action === 'block';
      }),
      pts = pe.filter(function (e) {
        return e.result === 'point';
      }).length,
      err = pe.filter(function (e) {
        return e.result === 'error';
      }).length;
    var rallyCount = rallies.filter(function (r) {
      return r.actions.some(function (e) {
        return String(e.player) === String(p.number);
      });
    }).length;
    return {
      player: p,
      events: pe,
      attempts: pe.length,
      points: pts,
      errors: err,
      delta: pts - err,
      att: {
        d: att.length,
        k: att.filter(function (e) {
          return e.result === 'point';
        }).length,
        e: att.filter(function (e) {
          return e.result === 'error';
        }).length,
      },
      rec: {
        d: rec.length,
        p: rec.filter(function (e) {
          return e.result !== 'error';
        }).length,
        e: rec.filter(function (e) {
          return e.result === 'error';
        }).length,
      },
      srv: {
        d: srv.length,
        a: srv.filter(function (e) {
          return e.result === 'point';
        }).length,
        e: srv.filter(function (e) {
          return e.result === 'error';
        }).length,
      },
      blk: {
        d: blk.length,
        p: blk.filter(function (e) {
          return e.result === 'point';
        }).length,
      },
      rallies: rallyCount,
    };
  }
  function filteredPlayers() {
    var m = C.data.match,
      on = currentCourtNumbers().map(String),
      r = teamPlayers(m);
    if (C.playerScope === 'court')
      r = r.filter(function (p) {
        return on.indexOf(String(p.number)) > -1;
      });
    if (C.role !== 'all')
      r = r.filter(function (p) {
        return p.position === C.role;
      });
    return r;
  }
  function allPlayerStats() {
    var rr = selectedRallies(),
      ev = selectedEvents();
    return filteredPlayers()
      .map(function (p) {
        return playerStats(p, ev, rr);
      })
      .sort(function (a, b) {
        return b.delta - a.delta || b.attempts - a.attempts || +a.player.number - +b.player.number;
      });
  }
  function renderPlayers() {
    var list = allPlayerStats();
    var h =
      sharedHeading(
        t('coach.playersTitle'),
        t('coach.playersSub'),
        '<select class="coach-select" aria-label="' +
          esc(t('coach.compareMode')) +
          '"><option>Contributions</option></select>'
      ) +
      provenanceBanner() +
      periodButtons();
    h +=
      '<div class="coach-filter-row" aria-label="' +
      esc(t('coach.presence')) +
      '"><button data-player-scope="court" class="' +
      (C.playerScope === 'court' ? 'active' : '') +
      '">' +
      esc(t('coach.onCourtUpper')) +
      '</button><button data-player-scope="all" class="' +
      (C.playerScope === 'all' ? 'active' : '') +
      '">' +
      esc(t('coach.allUpper')) +
      '</button></div><div class="coach-filter-row" aria-label="' +
      esc(t('coach.position')) +
      '">' +
      [
        ['all', t('coach.allUpper')],
        ['oh', ROLE_SHORT.oh],
        ['mb', ROLE_SHORT.mb],
        ['opp', ROLE_SHORT.opp],
        ['setter', ROLE_SHORT.setter],
        ['libero', ROLE_SHORT.libero],
      ]
        .map(function (x) {
          return (
            '<button data-role="' + x[0] + '" class="' + (C.role === x[0] ? 'active' : '') + '">' + x[1] + '</button>'
          );
        })
        .join('') +
      '</div>';
    if (!list.length) {
      content.innerHTML =
        h +
        '<div class="coach-empty">' +
        esc(t('coach.noPlayerMatch')) +
        '</div>' +
        footer(t('coach.reference', { n: '03' }));
      return;
    }
    h +=
      '<div class="players-layout"><section class="coach-card"><div class="coach-card-head"><h2>' +
      esc(t('coach.players')) +
      '</h2><span class="coach-chip">' +
      esc(t(list.length > 1 ? 'coach.shownMany' : 'coach.shownOne', { n: list.length })) +
      '</span></div>' +
      (demoOnly() && C.playerScope === 'court' ? auditBadge('FILTRE DE DÉMONSTRATION') : '') +
      '<table class="players-table" data-open-list="' +
      esc(
        list
          .map(function (x) {
            return x.player.number;
          })
          .join(',')
      ) +
      '"><thead><tr><th class="rank">#</th><th>' +
      esc(t('coach.player')) +
      '</th><th>' +
      esc(t('coach.position')) +
      '</th><th style="text-align:right">Delta</th></tr></thead><tbody>' +
      list
        .map(function (x, i) {
          return (
            '<tr data-open-player="' +
            esc(x.player.number) +
            '" data-open-origin="players" tabindex="0" aria-label="' +
            esc(t('player.openSheetOf', { name: '#' + x.player.number + ' ' + (x.player.name || '') })) +
            '"><td class="rank">' +
            (i + 1) +
            '</td><td class="player-name">' +
            esc(x.player.name || t('coach.player')) +
            ' <span class="coach-muted">#' +
            x.player.number +
            '</span></td><td>' +
            esc(ROLE_SHORT[x.player.position] || '—') +
            '</td><td class="metric">' +
            (x.delta > 0 ? '+' : '') +
            x.delta +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table><p class="coach-note">' +
      esc(t('coach.rankingNote')) +
      '</p></section>';
    h += '</div>';
    content.innerHTML = h;
  }

  function actionLabel(e) {
    var A = {
      attack: t('coach.kpiAttack'),
      reception: t('coach.kpiReception'),
      service: t('coach.kpiServe'),
      block: t('coach.kpiBlock'),
      defense: t('coach.actDefense'),
      set: t('coach.actSet'),
      generic: t('coach.actGeneric'),
      team: t('coach.team'),
      adverse: t('coach.opponent'),
    };
    var R = { point: t('coach.resPoint'), error: t('coach.resError'), neutral: t('coach.resNeutral') };
    return (A[e.action] || e.action) + ' ' + (R[e.result] || e.result);
  }
  P.currentCourtNumbers = currentCourtNumbers;
  P.playerStats = playerStats;
  P.filteredPlayers = filteredPlayers;
  P.allPlayerStats = allPlayerStats;
  P.renderPlayers = renderPlayers;
  P.actionLabel = actionLabel;
})();
