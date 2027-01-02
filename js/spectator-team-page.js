/* The team page of the Spectator View (public pages P5, with the wall of P8 validated by the product owner on
 * 2026-12-22): the gym wall (painted bricks, the « J-x » scoreboard on a wide screen, the poster of the next match in
 * the centre, the last MVP cards in black frames, the club name painted on the blue base, the parquet floor; on a
 * phone the posters slide), then the CALENDRIER tab (to come, then the results of the season with the MVP).
 * Reads club_public_page (023: upcoming, teams[].live) and team_public_results (021). Pure functions, used by
 * js/spectator-clubs.js; dates through VolleyClubPage.
 *   VolleyTeamPage.wall(v, now, t, esc, lang)      v = { club, team, upcoming, results, live }
 *   VolleyTeamPage.calendar(v, t, esc, lang), .standings(v, t, esc, lang), .tabs(on, t, esc, withRank), .mvpCards(results, max)
 *   v.standings: undefined (no official page), null (unavailable), false (loading) or team_public_standings (027)
 * Spec: docs/specs/UI-SPECTATOR.md (UI-SPECTATOR-22). */
(function (root, factory) {
  var api = factory(
    root.VolleyClubPage || (typeof require === 'function' ? require('./spectator-club-page.js') : null),
    root.VolleyMatchMark || (typeof require === 'function' ? require('./shared-match-mark.js') : null)
  );
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VolleyTeamPage = api;
})(typeof self !== 'undefined' ? self : this, function (CP, Mark) {
  'use strict';

  function place(p, t) {
    return p.home ? t('clubPage.home') : t('clubPage.away');
  }
  // The next match that is still played: the first planned one that is not cancelled.
  function next(list) {
    return (list || []).filter(function (p) {
      return p.status !== 'CANCELLED';
    })[0];
  }
  // The last cards of the wall: only a player or the whole team; « no MVP » and « not decided » give no card.
  function mvpCards(results, max) {
    return (results || [])
      .filter(function (r) {
        return r.mvp && (r.mvp.type === 'PLAYER' || r.mvp.type === 'TEAM');
      })
      .slice(0, max || 2);
  }
  // SYS-OFFICIAL: an official match whose time the federation has not given yet shows « heure à confirmer ».
  function dateText(n, w, t) {
    return n.timeTbc ? w.weekday + ' ' + w.day + ' ' + w.month + ' · ' + t('teamPage.timeTbc') : w.text;
  }
  // The standings board of the wall (SYS-OFFICIAL, « feuille imprimée punaisée », variant B of 2026-12-23): five rows
  // around the team in the official order, the whole sheet one button to the CLASSEMENT tab; « Classement indisponible »
  // (not a button) when the official standings could not be read. Nothing when the team has no official page.
  function window5(rows) {
    var at = 0;
    rows.forEach(function (r, i) {
      if (r.me) at = i;
    });
    var start = Math.max(0, Math.min(at - 2, rows.length - 5));
    return rows.slice(start, start + 5);
  }
  function sheetRows(rows, esc) {
    return rows
      .map(function (r) {
        return (
          '<tr' +
          (r.me ? ' class="me"' : '') +
          '><td>' +
          esc(r.position) +
          '</td><td>' +
          esc(r.team) +
          '</td><td>' +
          esc(r.points == null ? '' : r.points) +
          '</td><td>' +
          esc(r.played == null ? '' : r.played) +
          '</td></tr>'
        );
      })
      .join('');
  }
  function sheetHead(t, esc) {
    return (
      '<thead><tr><th>#</th><th>' +
      esc(t('teamPage.rankTeam')) +
      '</th><th>' +
      esc(t('teamPage.rankPoints')) +
      '</th><th>' +
      esc(t('teamPage.rankPlayed')) +
      '</th></tr></thead>'
    );
  }
  function sourceText(s, t, lang) {
    var w = CP.when(s.retrievedAt, lang);
    var date = { date: w.day + ' ' + w.month };
    return s.stale ? t('teamPage.sourceStale', date) : t('teamPage.source', date);
  }
  function standingsBoard(v, t, esc, lang) {
    var s = v.standings;
    if (s === undefined || s === false) return '';
    if (!s || !s.rows || !s.rows.length)
      return (
        '<div class="tp-sheet tp-sheet-none"><div class="tp-sheet-h">' +
        esc(t('teamPage.rankTitle')) +
        '</div><p>' +
        esc(t('teamPage.rankNone')) +
        '</p></div>'
      );
    var me = s.rows.filter(function (r) {
      return r.me;
    })[0];
    return (
      '<button type="button" class="tp-sheet" data-clubs-tab="rank" aria-label="' +
      esc(
        t('teamPage.rankOpen', {
          pool: s.poolLabel || '',
          team: v.team.name,
          position: me ? me.position : '–',
        })
      ) +
      '"><span class="tp-sheet-h"><span aria-hidden="true">▦</span> ' +
      esc(t('teamPage.rankTitle')) +
      '<small>' +
      esc(s.poolLabel || '') +
      '</small></span><table aria-hidden="true">' +
      sheetHead(t, esc) +
      '<tbody>' +
      sheetRows(window5(s.rows), esc) +
      '</tbody></table><span class="tp-sheet-f"><span>' +
      esc(sourceText(s, t, lang)) +
      '</span><b>' +
      esc(t('teamPage.rankAll')) +
      ' ›</b></span></button>'
    );
  }
  // The CLASSEMENT tab: every row, in the official order, never sorted again.
  function standings(v, t, esc, lang) {
    var s = v.standings;
    if (s === undefined || s === false) return '<p class="clubs-empty">' + esc(t('spectator.clubs.loading')) + '</p>';
    if (!s || !s.rows || !s.rows.length) return '<p class="clubs-empty">' + esc(t('teamPage.rankNone')) + '</p>';
    return (
      '<h2 class="tp-h">' +
      esc(s.poolLabel || t('teamPage.rankTitle')) +
      '</h2><table class="tp-rank">' +
      '<thead><tr><th>#</th><th>' +
      esc(t('teamPage.rankTeam')) +
      '</th><th>' +
      esc(t('teamPage.rankPoints')) +
      '</th><th>' +
      esc(t('teamPage.rankPlayed')) +
      '</th><th>' +
      esc(t('teamPage.rankWon')) +
      '</th><th>' +
      esc(t('teamPage.rankLost')) +
      '</th></tr></thead><tbody>' +
      s.rows
        .map(function (r) {
          return (
            '<tr' +
            (r.me ? ' class="me" aria-current="true"' : '') +
            '><td>' +
            esc(r.position) +
            '</td><td>' +
            esc(r.team) +
            '</td><td>' +
            esc(r.points == null ? '' : r.points) +
            '</td><td>' +
            esc(r.played == null ? '' : r.played) +
            '</td><td>' +
            esc(r.won == null ? '' : r.won) +
            '</td><td>' +
            esc(r.lost == null ? '' : r.lost) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table><p class="tp-rank-legend">' +
      esc(t('teamPage.rankLegend')) +
      '</p><p class="tp-rank-src">' +
      esc(sourceText(s, t, lang)) +
      '</p>'
    );
  }
  function scoreText(sc) {
    return sc && sc.a != null && sc.b != null ? sc.a + ' : ' + sc.b : '';
  }
  function poster(v, now, t, esc, lang) {
    var team = v.team,
      live = v.live,
      n = next(v.upcoming);
    if (live)
      return (
        '<div class="tp-poster tp-live"><div class="cp-k">' +
        esc(t('teamPage.liveNow')) +
        '</div><div class="tp-big">' +
        esc(team.name) +
        '</div><div class="cp-vs">' +
        esc(t('clubPage.vs')) +
        '</div><div class="tp-big">' +
        esc(live.opponent || t('clubPage.opponent')) +
        Mark.name(live, t, esc, true) +
        '</div><div class="cp-date">' +
        esc(scoreText(live.score) || '–') +
        '</div>' +
        Mark.note(live, t, esc) +
        '<button type="button" class="tp-watch" data-clubs-match="' +
        esc(live.matchId) +
        '">' +
        esc(t('spectator.clubs.watch')) +
        '</button></div>'
      );
    if (!n)
      return (
        '<div class="tp-poster"><div class="cp-k">' +
        esc(t('clubPage.next')) +
        '</div><div class="tp-big">' +
        esc(team.name) +
        '</div><div class="cp-none">' +
        esc(t('clubPage.noNext')) +
        '</div></div>'
      );
    var w = CP.when(n.startsAt, lang),
      days = CP.daysTo(n.startsAt, now),
      where = n.home ? t('teamPage.homeBig') : t('teamPage.awayBig');
    return (
      '<div class="tp-poster" data-tp-next="' +
      esc(n.id) +
      '"><div class="cp-k">' +
      esc(t('clubPage.next')) +
      '</div><div class="tp-where' +
      (/\S{12,}/.test(where) ? ' tp-where-long' : '') +
      '">' +
      esc(where) +
      '</div><div class="tp-big">' +
      esc(team.name) +
      '</div><div class="cp-vs">' +
      esc(t('clubPage.vs')) +
      '</div><div class="tp-big">' +
      esc(n.opponent) +
      '</div><div class="cp-date">' +
      esc(dateText(n, w, t)) +
      '</div><div class="cp-meta">' +
      esc([n.venue, n.competition].filter(Boolean).join(' · ')) +
      '</div>' +
      (n.official ? '<div class="tp-source">' + esc(t('teamPage.officialSource')) + '</div>' : '') +
      (n.status === 'POSTPONED' ? '<div class="cp-postponed">' + esc(t('clubPage.postponed')) + '</div>' : '') +
      (n.home ? '<div class="tp-come">' + esc(t('teamPage.comeAlong')) + '</div>' : '') +
      '<div class="cp-count">' +
      esc(days <= 0 ? t('clubPage.today') : t('clubPage.inDays', { n: days })) +
      '</div></div>'
    );
  }
  function board(v, now, t, esc) {
    var n = next(v.upcoming);
    if (!n || v.live) return '';
    var days = CP.daysTo(n.startsAt, now);
    return (
      '<div class="tp-board" aria-hidden="true"><span>' +
      esc(v.team.name.toUpperCase()) +
      '</span><b>' +
      esc(days <= 0 ? t('clubPage.boardToday') : t('clubPage.boardDays', { n: days })) +
      '</b><span>' +
      esc(n.opponent.toUpperCase()) +
      '</span><i>00</i><em>' +
      esc(CP.when(n.startsAt, 'fr').time) +
      '</em><i>00</i></div>'
    );
  }
  function card(r, v, t, esc, lang) {
    var m = r.mvp,
      w = CP.when(r.endedAt, lang),
      player = m.type === 'PLAYER';
    return (
      '<figure class="tp-card" data-tp-mvp="' +
      esc(r.matchId) +
      '"><div class="tp-cin"><span class="tp-shield">' +
      esc(CP.initials(v.club.name)) +
      '</span><b class="tp-mvp">MVP</b><small class="tp-du">' +
      esc(t('teamPage.ofMatch')) +
      '</small>' +
      (player
        ? '<span class="tp-shirt" aria-hidden="true">' + esc(m.number) + '</span>'
        : '<span class="tp-crowd" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>') +
      '<figcaption class="tp-band">' +
      esc(
        player ? ('#' + m.number + ' ' + (m.name || '')).trim().toUpperCase() : t('teamPage.wholeTeam').toUpperCase()
      ) +
      '</figcaption><div class="tp-foot"><b>' +
      esc(r.setsA + ' – ' + r.setsB) +
      '</b> ' +
      esc(t('clubPage.vs') + ' ' + (r.opponent || t('clubPage.opponent'))) +
      '<small>' +
      esc(w.day + ' ' + w.month) +
      '</small></div></div></figure>'
    );
  }
  function wall(v, now, t, esc, lang) {
    var cards = mvpCards(v.results, 2);
    return (
      '<section class="tp-wall" aria-label="' +
      esc(t('teamPage.wall')) +
      '"><div class="tp-row">' +
      '<div class="tp-side">' +
      board(v, now, t, esc) +
      (cards[0] ? card(cards[0], v, t, esc, lang) : '') +
      '</div>' +
      poster(v, now, t, esc, lang) +
      '<div class="tp-side">' +
      standingsBoard(v, t, esc, lang) +
      (cards[1] ? card(cards[1], v, t, esc, lang) : '') +
      '</div></div>' +
      (cards.length || v.standings !== undefined
        ? '<p class="tp-hint">' +
          esc(v.standings !== undefined ? t('teamPage.slideRank') : t('teamPage.slide')) +
          '</p>'
        : '') +
      '<div class="tp-dots" aria-hidden="true"><i class="on"></i><i></i><i></i></div>' +
      '<div class="tp-base" aria-hidden="true"></div><div class="tp-name" aria-hidden="true">' +
      esc(String(v.club.name || '').toUpperCase()) +
      '</div><div class="tp-floor" aria-hidden="true"></div></section>'
    );
  }
  function tabs(on, t, esc, withRank) {
    return (
      '<div class="cp-tabs tp-tabs" role="tablist">' +
      [
        ['wall', t('teamPage.tabWall')],
        ['cal', t('teamPage.tabCalendar')],
      ]
        .concat(withRank ? [['rank', t('teamPage.tabRank')]] : [])
        .map(function (x) {
          return (
            '<button type="button" role="tab" class="cp-tab' +
            (x[0] === on ? ' on' : '') +
            '" aria-selected="' +
            (x[0] === on) +
            '" data-clubs-tab="' +
            x[0] +
            '">' +
            esc(x[1]) +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function status(s, t) {
    if (s === 'POSTPONED') return ['p', t('clubPage.postponed')];
    if (s === 'CANCELLED') return ['c', t('clubPage.cancelled')];
    return ['', t('clubPage.scheduled')];
  }
  function row(cls, attr, w, title, right, sub, note) {
    return (
      '<li class="cp-ev ' +
      cls +
      '" ' +
      attr +
      '><div class="cp-d"><b>' +
      w.day +
      '</b><small>' +
      w.month +
      '</small></div><b class="cp-t">' +
      title +
      '</b>' +
      right +
      '<span class="cp-x">' +
      sub +
      '</span>' +
      (note || '') +
      '</li>'
    );
  }
  function calendar(v, t, esc, lang) {
    var up = v.upcoming || [],
      res = v.results,
      out = '<h2 class="tp-h">' + esc(t('teamPage.toCome')) + '</h2>';
    if (v.live)
      out +=
        '<ul class="cp-list"><li><button type="button" class="cp-ev tp-ev-live" data-clubs-match="' +
        esc(v.live.matchId) +
        '"><span class="cp-d tp-dot" aria-hidden="true"><b>●</b></span><b class="cp-t">' +
        esc(v.live.opponent || t('clubPage.opponent')) +
        Mark.name(v.live, t, esc) +
        '</b><span class="cp-st l">' +
        esc(t('teamPage.live')) +
        '</span><span class="cp-x">' +
        esc([scoreText(v.live.score), t('spectator.clubs.watch')].filter(Boolean).join(' · ')) +
        '</span>' +
        Mark.note(v.live, t, esc) +
        '</button></li></ul>';
    out += up.length
      ? '<ul class="cp-list">' +
        up
          .map(function (p) {
            var w = CP.when(p.startsAt, lang),
              st = status(p.status, t);
            return row(
              '',
              'data-cp-planned="' + esc(p.id) + '"',
              { day: esc(w.day), month: esc(w.month) },
              esc(p.opponent),
              '<span class="cp-st ' + st[0] + '">' + esc(st[1]) + '</span>',
              esc(
                [
                  w.weekday + ' · ' + (p.timeTbc ? t('teamPage.timeTbc') : w.time),
                  place(p, t),
                  p.venue,
                  p.competition,
                  p.official ? t('teamPage.officialShort') : '',
                ]
                  .filter(Boolean)
                  .join(' · ')
              )
            );
          })
          .join('') +
        '</ul>'
      : v.live
        ? ''
        : '<p class="clubs-empty">' + esc(t('clubPage.noUpcoming')) + '</p>';
    out += '<h2 class="tp-h">' + esc(t('clubPage.tabResults')) + '</h2>';
    if (!res) return out + '<p class="clubs-empty">' + esc(t('spectator.clubs.loading')) + '</p>';
    if (!res.length) return out + '<p class="clubs-empty">' + esc(t('clubPage.noResults')) + '</p>';
    return (
      out +
      '<ul class="cp-list">' +
      res
        .map(function (r) {
          var w = CP.when(r.endedAt, lang),
            sets = (r.sets || [])
              .map(function (s) {
                return s.a + '-' + s.b;
              })
              .join(' · '),
            mvp = CP.mvpText(r.mvp, t);
          // An official result (SYS-OFFICIAL-15) has no sets detail nor MVP: the side and « FFVolley » instead.
          if (r.official) sets = [place(r, t), t('teamPage.officialShort')].join(' · ');
          return row(
            '',
            'data-cp-result="' + esc(r.matchId || '') + '"' + (r.official ? ' data-cp-official="1"' : ''),
            { day: esc(w.day), month: esc(w.month) },
            esc(r.opponent || t('clubPage.opponent')) + Mark.name(r, t, esc, true),
            '<span class="' +
              (r.won ? 'cp-win' : 'cp-lose') +
              '">' +
              esc(
                r.won ? t('clubPage.won', { a: r.setsA, b: r.setsB }) : t('clubPage.lost', { a: r.setsA, b: r.setsB })
              ) +
              '</span>',
            esc(sets) +
              (mvp
                ? (sets ? ' · ' : '') +
                  '<span class="' +
                  (r.mvp.type === 'NONE' ? 'cp-nomvp' : 'cp-mvp') +
                  '">' +
                  esc(mvp) +
                  '</span>'
                : ''),
            Mark.note(r, t, esc)
          );
        })
        .join('') +
      '</ul>'
    );
  }
  return { wall: wall, calendar: calendar, standings: standings, tabs: tabs, mvpCards: mvpCards, next: next };
});
