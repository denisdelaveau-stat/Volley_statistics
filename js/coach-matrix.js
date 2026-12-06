/* Volley Live Coach UI — « Rallye Matrix » (REQ5): every player of the team, one row each, against the rallies of the
   set, one column each. A cell says what the player did in that rally: scored (green), fault (red), touched the ball
   (blue), on court without touching it (grey), not on court (no colour). Order and visible rallies as on the spectator
   GRAPH view; players sorted by touches on the visible rallies, most first. Spec: docs/specs/UI-COACH-MATRIX.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content;
  var ROLE_SHORT = P.ROLE_SHORT;
  var WINDOWS = ['5', '10', 'all'];
  var POINT_ACTIONS = ['attack', 'block', 'service'];
  // Cell states, strongest first: what the player did in the rally decides the colour of a plain square
  // (no symbol, user decision); the cell title and the legend name the state.
  var STATES = {
    point: { key: 'matrix.point', short: 'matrix.pointShort' },
    fault: { key: 'matrix.fault', short: 'matrix.faultShort' },
    touch: { key: 'matrix.touch', short: 'matrix.touchShort' },
    idle: { key: 'matrix.idle', short: 'matrix.idleShort' },
    off: { key: 'matrix.off', short: 'matrix.offShort' },
  };

  function sets() {
    var seen = {};
    C.data.rallies.forEach(function (r) {
      seen[r.set] = true;
    });
    return Object.keys(seen)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      });
  }
  function shownSet() {
    var all = sets(),
      cur = +C.data.match.currentSet || 1;
    if (all.indexOf(C.matrixSet) < 0) C.matrixSet = all.indexOf(cur) >= 0 ? cur : all[all.length - 1] || cur;
    return C.matrixSet;
  }
  // Players on court during a rally and their row: the line-up of the rally with the libero in (same rule as Live
  // court), front row in zones 2, 3, 4 (band at the top of the cell), back row in zones 1, 5, 6 (band at the bottom);
  // a player with an action in the rally but outside that line-up is on court with no row.
  var FRONT = ['p2', 'p3', 'p4'];
  function onCourt(r) {
    var m = C.data.match,
      court = window.VolleyRotation.onCourt(m, r.lineup || {}, { serving: r.serving }),
      out = {};
    (r.actions || []).forEach(function (e) {
      if (P.ownEvent(e)) out[String(e.player)] = '';
    });
    Object.keys(court).forEach(function (z) {
      if (court[z] != null) out[String(court[z])] = FRONT.indexOf(z) >= 0 ? 'F' : 'B';
    });
    return out;
  }
  // Order of the touches of the team in a rally, for its first three touches (1, 2, 3: e.g. pass, set, attack), only
  // when the team touched the ball more than once: { jersey: '1' } or '1·3' for a player with two of them.
  function touchOrder(r) {
    var own = (r.actions || []).filter(function (e) {
        return P.ownEvent(e);
      }),
      out = {};
    if (own.length < 2) return out;
    var first = own.slice(0, 3);
    // The same player cannot touch twice in a row: such a sequence is a capture error, no order is shown.
    for (var k = 1; k < first.length; k++) if (String(first[k].player) === String(first[k - 1].player)) return out;
    first.forEach(function (e, i) {
      var n = String(e.player);
      out[n] = (out[n] ? out[n] + '·' : '') + (i + 1);
    });
    return out;
  }
  function cellState(number, r, court) {
    if (!(number in court)) return 'off';
    var mine = (r.actions || []).filter(function (e) {
      return P.ownEvent(e) && String(e.player) === number;
    });
    if (!mine.length) return 'idle';
    if (
      mine.some(function (e) {
        return P.outcome(e) === 'positive' && POINT_ACTIONS.indexOf(e.action) >= 0;
      })
    )
      return 'point';
    if (
      mine.some(function (e) {
        return P.outcome(e) === 'negative';
      })
    )
      return 'fault';
    return 'touch';
  }
  // The model of the page: visible rallies (the most recent N of the set, in the chosen order) and one row per player
  // sorted by touches on those rallies (then points, then jersey number).
  function model() {
    var setNo = shownSet(),
      all = C.data.rallies.filter(function (r) {
        return r.set === setNo;
      }),
      size = WINDOWS.indexOf(C.matrixWindow) >= 0 ? C.matrixWindow : 'all',
      first = size === 'all' ? 0 : Math.max(0, all.length - +size),
      visible = all.slice(first).map(function (r, i) {
        return { rally: r, number: first + i + 1, court: onCourt(r), order: touchOrder(r) };
      });
    if (C.matrixOrder === 'newestFirst') visible.reverse();
    var rows = P.teamPlayers(C.data.match)
      .map(function (p) {
        var number = String(p.number),
          cells = visible.map(function (v) {
            return cellState(number, v.rally, v.court);
          }),
          rows = visible.map(function (v) {
            return v.court[number] || '';
          }),
          orders = visible.map(function (v) {
            return v.order[number] || '';
          }),
          count = function (s) {
            return cells.filter(function (c) {
              return c === s;
            }).length;
          };
        return {
          player: p,
          cells: cells,
          rows: rows,
          orders: orders,
          touches: count('point') + count('fault') + count('touch'),
          points: count('point'),
        };
      })
      .sort(function (a, b) {
        return b.touches - a.touches || b.points - a.points || +a.player.number - +b.player.number;
      });
    // Filters (REQ5): a position and / or one player; the ranking of the rows is kept.
    var role = C.matrixRole || 'all',
      shown = rows.filter(function (r) {
        return (
          (role === 'all' || P.normalizedRole(r.player.position) === role) &&
          (!C.matrixPlayer || String(r.player.number) === String(C.matrixPlayer))
        );
      });
    return { setNo: setNo, total: all.length, size: size, visible: visible, rows: shown, allRows: rows, role: role };
  }

  function controls(m) {
    var setButtons = sets();
    return (
      '<div class="mx-controls">' +
      (setButtons.length > 1
        ? '<div class="coach-filter-row" role="group" aria-label="' +
          esc(t('matrix.set')) +
          '">' +
          setButtons
            .map(function (n) {
              return (
                '<button type="button" data-matrix-set="' +
                n +
                '" class="' +
                (n === m.setNo ? 'active' : '') +
                '" aria-pressed="' +
                (n === m.setNo) +
                '">SET ' +
                n +
                '</button>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '<div class="coach-filter-row" role="group" aria-label="' +
      esc(t('spectator.order')) +
      '">' +
      [
        ['oldestFirst', 'spectator.orderOldNew'],
        ['newestFirst', 'spectator.orderNewOld'],
      ]
        .map(function (o) {
          var on = (C.matrixOrder || 'oldestFirst') === o[0];
          return (
            '<button type="button" data-matrix-order="' +
            o[0] +
            '" class="' +
            (on ? 'active' : '') +
            '" aria-pressed="' +
            on +
            '">' +
            esc(t(o[1])) +
            '</button>'
          );
        })
        .join('') +
      '</div><label class="mx-window"><span>' +
      esc(t('spectator.visibleRallies')) +
      '</span><select data-matrix-window>' +
      WINDOWS.map(function (w) {
        return (
          '<option value="' +
          w +
          '"' +
          (w === m.size ? ' selected' : '') +
          '>' +
          esc(w === 'all' ? t('spectator.wholeSet') : w) +
          '</option>'
        );
      }).join('') +
      '</select></label></div>' +
      filters(m)
    );
  }
  // Position buttons (as on « Joueurs ») and a player list limited to the chosen position.
  function filters(m) {
    var roles = ['all', 'setter', 'oh', 'mb', 'opp', 'libero'],
      players = m.allRows
        .map(function (r) {
          return r.player;
        })
        .filter(function (p) {
          return m.role === 'all' || P.normalizedRole(p.position) === m.role;
        })
        .sort(function (a, b) {
          return +a.number - +b.number;
        });
    return (
      '<div class="mx-controls"><div class="coach-filter-row" role="group" aria-label="' +
      esc(t('matrix.position')) +
      '">' +
      roles
        .map(function (r) {
          var on = m.role === r;
          return (
            '<button type="button" data-matrix-role="' +
            r +
            '" class="' +
            (on ? 'active' : '') +
            '" aria-pressed="' +
            on +
            '">' +
            esc(r === 'all' ? t('matrix.allPositions') : ROLE_SHORT[r]) +
            '</button>'
          );
        })
        .join('') +
      '</div><label class="mx-window"><span>' +
      esc(t('matrix.player')) +
      '</span><select data-matrix-player><option value="">' +
      esc(t('matrix.allPlayers')) +
      '</option>' +
      players
        .map(function (p) {
          return (
            '<option value="' +
            esc(p.number) +
            '"' +
            (String(p.number) === String(C.matrixPlayer) ? ' selected' : '') +
            '>#' +
            esc(p.number) +
            ' ' +
            esc(ROLE_SHORT[P.normalizedRole(p.position)] || '') +
            (p.name ? ' · ' + esc(p.name) : '') +
            '</option>'
          );
        })
        .join('') +
      '</select></label></div>'
    );
  }
  // Status highlight (REQ5): with states chosen in the legend, a cell of another state is neutral.
  function dimmed(s) {
    var chosen = C.matrixStatus || [];
    return chosen.length > 0 && chosen.indexOf(s) < 0;
  }
  function legend() {
    return (
      '<ul class="mx-legend">' +
      Object.keys(STATES)
        .map(function (s) {
          // Each state is a toggle: the chosen states keep their colour in the table, the others turn neutral.
          var on = (C.matrixStatus || []).indexOf(s) >= 0;
          return (
            '<li><button type="button" class="mx-status' +
            (on ? ' active' : '') +
            '" data-matrix-status="' +
            s +
            '" aria-pressed="' +
            on +
            '"><i class="mx-cell s-' +
            s +
            '" aria-hidden="true"></i>' +
            esc(t(STATES[s].short)) +
            '</button></li>'
          );
        })
        .join('') +
      '<li><i class="mx-cell s-idle row-f" aria-hidden="true"></i>' +
      esc(t('matrix.frontShort')) +
      '</li><li><i class="mx-cell s-idle row-b" aria-hidden="true"></i>' +
      esc(t('matrix.backShort')) +
      '</li><li class="mx-rows">' +
      esc(t('matrix.orderHint')) +
      '</li></ul>'
    );
  }
  function grid(m) {
    if (!m.visible.length) return '<div class="coach-empty">' + esc(t('coach.zeroRally')) + '</div>';
    var head =
      '<tr><th scope="col" class="mx-player-head">' +
      esc(t('matrix.player')) +
      ' · ' +
      esc(t('matrix.touches')) +
      '</th>' +
      m.visible
        .map(function (v) {
          var win = v.rally.winner === 'team1';
          return (
            '<th scope="col" data-rally="' +
            v.number +
            '" class="mx-rally ' +
            (win ? 'win' : 'loss') +
            '"><em>' +
            esc(v.rally.rotationLabel || '') +
            '</em><small aria-label="' +
            v.rally.scoreA +
            '–' +
            v.rally.scoreB +
            '"><span>' +
            v.rally.scoreA +
            '</span><span>' +
            v.rally.scoreB +
            '</span></small></th>'
          );
        })
        .join('') +
      '</tr>';
    var body = m.rows
      .map(function (row, r) {
        var p = row.player,
          role = P.normalizedRole(p.position);
        return (
          // The player label opens the sheet (UI-PLAYER-CARD-72); its hit area is the whole label, 44 px high.
          '<tr><th scope="row" class="mx-player"><button type="button" class="mx-player-open" data-open-player="' +
          esc(p.number) +
          '" data-open-origin="matrix" data-open-tab="impact" aria-label="' +
          esc(t('player.openSheetOf', { name: '#' + p.number + ' ' + (p.name || '') })) +
          '"><span class="mx-bubble ' +
          P.roleClass(p) +
          '">' +
          esc(p.number) +
          '</span><span class="mx-role">' +
          esc(ROLE_SHORT[role] || '—') +
          '</span><b class="mx-count" title="' +
          esc(t('matrix.touches')) +
          '">' +
          row.touches +
          '</b></button></th>' +
          row.cells
            .map(function (s, i) {
              return (
                '<td><button type="button" class="mx-cell s-' +
                s +
                (row.rows[i] ? ' row-' + row.rows[i].toLowerCase() : '') +
                (dimmed(s) ? ' dim' : '') +
                '" data-matrix-cell="' +
                r +
                ':' +
                i +
                '" title="' +
                esc(
                  t('matrix.cellTitle', { rally: m.visible[i].number, state: t(STATES[s].key) }) +
                    (row.rows[i] ? ' · ' + t(row.rows[i] === 'F' ? 'matrix.front' : 'matrix.back') : '')
                ) +
                '">' +
                row.orders[i] +
                '</button></td>'
              );
            })
            .join('') +
          '</tr>'
        );
      })
      .join('');
    return (
      '<div class="mx-scroll"><table class="mx-table" aria-label="' +
      esc(t('matrix.title')) +
      '"><thead>' +
      head +
      '</thead><tbody data-open-list="' +
      esc(
        m.rows
          .map(function (row) {
            return row.player.number;
          })
          .join(',')
      ) +
      '">' +
      body +
      '</tbody></table></div>'
    );
  }

  // Pop-up of a cell (REQ5): the player and the rally, the state of the cell and what the player did in it; the totals
  // are in the player sheet, opened by « Ouvrir la fiche » (UI-PLAYER-CARD-72, -83). Closed by « Fermer », the
  // backdrop or Escape.
  function popup(key) {
    var m = P.matrixLast,
      at = String(key || '').split(':'),
      row = m && m.rows[+at[0]],
      col = row && m.visible[+at[1]];
    if (!col) return '';
    var p = row.player,
      role = P.normalizedRole(p.position),
      r = col.rally,
      state = row.cells[+at[1]],
      line = row.rows[+at[1]],
      mine = (r.actions || []).filter(function (e) {
        return P.ownEvent(e) && String(e.player) === String(p.number);
      });
    return (
      '<div class="mx-pop-backdrop" data-matrix-close></div><section class="mx-pop" role="dialog" aria-modal="true" aria-labelledby="mxPopTitle"><header><span class="mx-bubble ' +
      P.roleClass(p) +
      '">' +
      esc(p.number) +
      '</span><div><h2 id="mxPopTitle">' +
      esc((p.name || t('coach.player')) + ' · ' + (ROLE_SHORT[role] || '')) +
      '</h2><p>' +
      esc(
        t('matrix.popRally', {
          rally: col.number,
          rotation: r.rotationLabel || '',
          score: r.scoreA + '–' + r.scoreB,
        })
      ) +
      '</p></div><button type="button" class="mx-pop-close" data-matrix-close aria-label="' +
      esc(t('common.close')) +
      '">✕</button></header><p class="mx-pop-state"><i class="mx-cell s-' +
      state +
      (line ? ' row-' + line.toLowerCase() : '') +
      '" aria-hidden="true"></i>' +
      esc(t(STATES[state].key)) +
      (line ? ' · ' + esc(t(line === 'F' ? 'matrix.front' : 'matrix.back')) : '') +
      '</p>' +
      (mine.length
        ? '<ul class="mx-pop-actions">' +
          mine
            .map(function (e) {
              return '<li>' + esc(P.actionLabel ? P.actionLabel(e) : e.action) + '</li>';
            })
            .join('') +
          '</ul>'
        : '') +
      '<button type="button" class="mx-pop-open" data-open-player="' +
      esc(p.number) +
      '" data-open-origin="matrix" data-open-tab="impact">' +
      esc(t('player.openSheet')) +
      ' ›</button></section>'
    );
  }

  function renderMatrix() {
    var m = model();
    P.matrixLast = m;
    content.innerHTML =
      P.sharedHeading(
        esc(t('matrix.title')),
        esc(t('matrix.subtitle', { set: m.setNo, n: m.visible.length, total: m.total })),
        '',
        'rotations-head'
      ) +
      controls(m) +
      legend() +
      grid(m) +
      P.footer(t('coach.reference', { n: '07' }));
  }

  P.renderMatrix = renderMatrix;
  P.matrixModel = model;
  P.matrixPopup = popup;
  P.matrixTouchOrder = touchOrder;
})();
