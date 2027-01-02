/* The club page v2 of the Spectator View (public pages P4, variant C « le hall du club », product owner 2026-12-22):
 * the hall (the painted brick wall of the gym, the poster of the next match, the « J-x » scoreboard on a wide screen,
 * the club name painted on the blue base), then the tabs ÉQUIPES / À VENIR / RÉSULTATS. Reads what club_public_page
 * gives (migration 023): next, upcoming, results, and next of each team. Pure functions, used by js/spectator-clubs.js.
 *   VolleyClubPage.when(iso, lang)        -> { day, month, weekday, time, text } in Paris time
 *   VolleyClubPage.daysTo(iso, now)       -> whole days from today to the date (Paris calendar), 0 = today
 *   VolleyClubPage.hall(d, now, t, esc, lang), .upcoming(d, t, esc, lang), .results(d, t, esc, lang),
 *   VolleyClubPage.teamNext(team, t, esc, lang), .tabs(on, t, esc), .initials(name)
 * Spec: docs/specs/UI-SPECTATOR.md (UI-SPECTATOR-21). */
(function (root, factory) {
  var api = factory(root.VolleyMatchMark || (typeof require === 'function' ? require('./shared-match-mark.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VolleyClubPage = api;
})(typeof self !== 'undefined' ? self : this, function (Mark) {
  'use strict';
  var ZONE = 'Europe/Paris';

  function locale(lang) {
    // The 9 languages: the code is a locale of its own, except English (day before month, 24 h).
    return lang === 'en' ? 'en-GB' : lang || 'fr';
  }
  function parts(iso, lang, opts) {
    var o = { timeZone: ZONE };
    for (var k in opts) o[k] = opts[k];
    return new Intl.DateTimeFormat(locale(lang), o).format(new Date(iso));
  }
  function when(iso, lang) {
    var day = parts(iso, lang, { day: 'numeric' }),
      month = parts(iso, lang, { month: 'short' }),
      weekday = parts(iso, lang, { weekday: 'short' }),
      time = parts(iso, lang, { hour: '2-digit', minute: '2-digit', hour12: false });
    return {
      day: day,
      month: month,
      weekday: weekday,
      time: time,
      text: weekday + ' ' + day + ' ' + month + ' · ' + time,
    };
  }
  // The calendar day in Paris as a number of days since 1970, so that « J-1 » is tomorrow whatever the hour.
  function dayNumber(date) {
    var s = new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
    return Math.round(Date.parse(s + 'T00:00:00Z') / 86400000);
  }
  function daysTo(iso, now) {
    return dayNumber(new Date(iso)) - dayNumber(new Date(now));
  }
  function initials(name) {
    var words = String(name || '')
      .replace(/[^\p{L}\p{N} ]/gu, ' ')
      .split(/\s+/)
      .filter(Boolean);
    return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] || '?').slice(0, 2)).toUpperCase();
  }
  function place(p, t) {
    return p.home ? t('clubPage.home') : t('clubPage.away');
  }
  function countdown(n, t) {
    return n <= 0 ? t('clubPage.today') : t('clubPage.inDays', { n: n });
  }
  // Variant B (2026-12-23): the wall holds one poster per team, the nearest match first, 6 at most until « Voir toutes
  // les équipes » (a team without a planned match has a quiet poster). Without any team the old single poster stays.
  var WALL_MAX = 6;
  // A colour per team (one of 6 deep tones): its place in the list of the club, so that the teams of a club never
  // share a tone up to 6 teams and a colour does not change when the wall is sorted.
  function tone(d, team) {
    var i = (d.teams || []).indexOf(team);
    return 'cp-c' + (i < 0 ? 0 : i % 6);
  }
  // A strip stuck across the bottom of the poster of a team that leads its official standings (SYS-OFFICIAL).
  function ribbon(team, t, esc, lead) {
    return lead && lead[team.id] ? '<span class="cp-lead">' + esc(t('clubPage.leader')) + '</span>' : '';
  }
  // The red sticker stuck on the poster of a team playing live (UI-SPECTATOR-26).
  function liveTab(team, t, esc) {
    return team.live
      ? '<span class="cp-live">' + esc(t('clubPage.liveTab')) + Mark.icon(team.live, t, esc) + '</span>'
      : '';
  }
  function teamPoster(d, team, now, t, esc, lang, lead) {
    var n = team.next;
    if (!n)
      return (
        '<button type="button" class="cp-poster cp-tposter cp-tnone ' +
        tone(d, team) +
        '" data-clubs-poster="' +
        esc(team.id) +
        '"><div class="cp-k">' +
        esc(team.name) +
        '</div><div class="cp-none">' +
        esc(team.locked ? t('clubPage.teamLocked') : t('clubPage.teamNoNext')) +
        '</div>' +
        liveTab(team, t, esc) +
        ribbon(team, t, esc, lead) +
        '</button>'
      );
    var w = when(n.startsAt, lang);
    return (
      '<button type="button" class="cp-poster cp-tposter ' +
      tone(d, team) +
      '" data-clubs-poster="' +
      esc(team.id) +
      '"><div class="cp-k">' +
      esc(t('clubPage.next')) +
      '</div><div class="cp-team">' +
      esc(team.name) +
      '</div><div class="cp-vs">' +
      esc(t('clubPage.vs')) +
      '</div><div class="cp-team">' +
      esc(n.opponent) +
      '</div><div class="cp-date">' +
      esc(w.text) +
      '</div><div class="cp-meta">' +
      esc([place(n, t), n.venue].filter(Boolean).join(' · ')) +
      '</div>' +
      (n.status === 'POSTPONED' ? '<div class="cp-postponed">' + esc(t('clubPage.postponed')) + '</div>' : '') +
      '<div class="cp-count">' +
      esc(countdown(daysTo(n.startsAt, now), t)) +
      '</div>' +
      liveTab(team, t, esc) +
      ribbon(team, t, esc, lead) +
      '</button>'
    );
  }
  function board(n, now, t, esc) {
    var days = daysTo(n.startsAt, now);
    return (
      '<div class="cp-board" aria-hidden="true"><span>' +
      esc(n.team.toUpperCase() + ' · ' + n.opponent.toUpperCase()) +
      '</span><b>' +
      esc(days <= 0 ? t('clubPage.boardToday') : t('clubPage.boardDays', { n: days })) +
      '</b></div>'
    );
  }
  function wall(d, now, t, esc, lang, all, lead) {
    var teams = (d.teams || []).slice().sort(function (a, b) {
      if (!a.live !== !b.live) return a.live ? -1 : 1;
      var x = a.next ? Date.parse(a.next.startsAt) : Infinity,
        y = b.next ? Date.parse(b.next.startsAt) : Infinity;
      return x === y ? 0 : x < y ? -1 : 1;
    });
    var shown = all ? teams : teams.slice(0, WALL_MAX);
    return (
      '<section class="cp-hall cp-wall" aria-label="' +
      esc(t('clubPage.hall')) +
      '">' +
      (d.next ? board(d.next, now, t, esc) : '') +
      '<div class="cp-posters">' +
      shown
        .map(function (x) {
          return teamPoster(d, x, now, t, esc, lang, lead);
        })
        .join('') +
      '</div>' +
      (teams.length > WALL_MAX
        ? '<button type="button" class="cp-more" data-clubs-wall-all aria-expanded="' +
          !!all +
          '">' +
          esc(all ? t('clubPage.wallLess') : t('clubPage.wallAll', { n: teams.length })) +
          '</button>'
        : '') +
      '<div class="cp-base" aria-hidden="true"></div>' +
      nameBand(d, esc) +
      '</section>'
    );
  }
  // The name of the club on the blue band at the foot of the wall, the city under it (product owner, 2027-01-01: on an
  // iPhone in portrait the head of the page no longer shows them).
  function nameBand(d, esc) {
    return (
      '<div class="cp-name" aria-hidden="true">' +
      esc(String(d.name || '').toUpperCase()) +
      (d.city ? '<small class="cp-city">' + esc(String(d.city).toUpperCase()) + '</small>' : '') +
      '</div>'
    );
  }
  // d.noFollow (product owner, 2027-01-01): the wall holds the posters of the followed teams only; with none (or signed
  // out) a single poster says « Pas d’équipe suivie ».
  function hall(d, now, t, esc, lang, all, lead) {
    if ((d.teams || []).length) return wall(d, now, t, esc, lang, all, lead);
    var n = d.noFollow ? null : d.next,
      w = n ? when(n.startsAt, lang) : null,
      days = n ? daysTo(n.startsAt, now) : null;
    return (
      '<section class="cp-hall" aria-label="' +
      esc(t('clubPage.hall')) +
      '">' +
      (n
        ? '<div class="cp-board" aria-hidden="true"><span>' +
          esc(n.team.toUpperCase() + ' · ' + n.opponent.toUpperCase()) +
          '</span><b>' +
          esc(days <= 0 ? t('clubPage.boardToday') : t('clubPage.boardDays', { n: days })) +
          '</b></div>'
        : '') +
      '<div class="cp-poster">' +
      (n
        ? '<div class="cp-k">' +
          esc(t('clubPage.next')) +
          '</div><div class="cp-team">' +
          esc(n.team) +
          '</div><div class="cp-vs">' +
          esc(t('clubPage.vs')) +
          '</div><div class="cp-team">' +
          esc(n.opponent) +
          '</div><div class="cp-date">' +
          esc(w.text) +
          '</div><div class="cp-meta">' +
          esc([place(n, t), n.venue].filter(Boolean).join(' · ')) +
          '</div>' +
          (n.status === 'POSTPONED' ? '<div class="cp-postponed">' + esc(t('clubPage.postponed')) + '</div>' : '') +
          '<div class="cp-count">' +
          esc(countdown(days, t)) +
          '</div>'
        : '<div class="cp-k">' +
          esc(d.name) +
          '</div><div class="cp-none">' +
          esc(d.noFollow ? t('clubPage.noFollowed') : d.matchesLocked ? t('clubPage.locked') : t('clubPage.noNext')) +
          '</div>') +
      '</div><div class="cp-base" aria-hidden="true"></div>' +
      nameBand(d, esc) +
      '</section>'
    );
  }
  function tabs(on, t, esc, liveCount) {
    return (
      '<div class="cp-tabs" role="tablist">' +
      (liveCount ? [['live', t('clubPage.tabLive', { n: liveCount })]] : [])
        .concat([
          ['teams', t('clubPage.tabTeams')],
          ['up', t('clubPage.tabUpcoming')],
          ['res', t('clubPage.tabResults')],
        ])
        .map(function (x) {
          return (
            '<button type="button" role="tab" class="cp-tab' +
            (x[0] === 'live' ? ' cp-tab-live' : '') +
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
  function state(status, t) {
    if (status === 'POSTPONED') return ['p', t('clubPage.postponed')];
    if (status === 'CANCELLED') return ['c', t('clubPage.cancelled')];
    return ['', t('clubPage.scheduled')];
  }
  function dateBox(w) {
    return '<div class="cp-d"><b>' + w.day + '</b><small>' + w.month + '</small></div>';
  }
  function upcoming(d, t, esc, lang) {
    var list = d.upcoming || [];
    if (!list.length) return '<p class="clubs-empty">' + esc(t('clubPage.noUpcoming')) + '</p>';
    return (
      '<ul class="cp-list">' +
      list
        .map(function (p) {
          var w = when(p.startsAt, lang),
            st = state(p.status, t);
          return (
            '<li class="cp-ev" data-cp-planned="' +
            esc(p.id) +
            '">' +
            dateBox({ day: esc(w.day), month: esc(w.month) }) +
            '<b class="cp-t">' +
            esc(p.team + ' ' + t('clubPage.vs') + ' ' + p.opponent) +
            '</b><span class="cp-st ' +
            st[0] +
            '">' +
            esc(st[1]) +
            '</span><span class="cp-x">' +
            esc([w.weekday + ' · ' + w.time, place(p, t), p.venue, p.competition].filter(Boolean).join(' · ')) +
            '</span></li>'
          );
        })
        .join('') +
      '</ul>'
    );
  }
  function mvpText(m, t) {
    if (!m) return '';
    if (m.type === 'PLAYER') return t('clubPage.mvpPlayer', { n: m.number, name: m.name || '' }).trim();
    if (m.type === 'TEAM') return t('clubPage.mvpTeam');
    if (m.type === 'NONE') return t('clubPage.mvpNone');
    return '';
  }
  function results(d, t, esc, lang) {
    var list = d.results || [];
    if (!list.length) return '<p class="clubs-empty">' + esc(t('clubPage.noResults')) + '</p>';
    return (
      '<ul class="cp-list">' +
      list
        .map(function (r) {
          var w = when(r.endedAt, lang),
            sets = (r.sets || [])
              .map(function (s) {
                return s.a + '-' + s.b;
              })
              .join(' · '),
            mvp = mvpText(r.mvp, t);
          // An official result (SYS-OFFICIAL-15): no sets detail nor MVP, the source instead.
          if (r.official) sets = t('teamPage.officialShort');
          return (
            '<li class="cp-ev" data-cp-result="' +
            esc(r.matchId || '') +
            '"' +
            (r.official ? ' data-cp-official="1"' : '') +
            '>' +
            dateBox({ day: esc(w.day), month: esc(w.month) }) +
            '<b class="cp-t">' +
            esc(r.team + ' ' + t('clubPage.vs') + ' ' + (r.opponent || t('clubPage.opponent'))) +
            Mark.name(r, t, esc, true) +
            '</b><span class="' +
            (r.won ? 'cp-win' : 'cp-lose') +
            '">' +
            esc(
              r.won ? t('clubPage.won', { a: r.setsA, b: r.setsB }) : t('clubPage.lost', { a: r.setsA, b: r.setsB })
            ) +
            '</span><span class="cp-x">' +
            esc(sets) +
            (mvp
              ? (sets ? ' · ' : '') +
                '<span class="' +
                (r.mvp.type === 'NONE' ? 'cp-nomvp' : 'cp-mvp') +
                '">' +
                esc(mvp) +
                '</span>'
              : '') +
            '</span>' +
            Mark.note(r, t, esc) +
            '</li>'
          );
        })
        .join('') +
      '</ul>'
    );
  }
  function teamNext(team, t, esc, lang) {
    var n = team.next;
    if (!n)
      return (
        '<small class="clubs-idle">' +
        esc(team.locked ? t('clubPage.teamLocked') : t('clubPage.teamNoNext')) +
        '</small>'
      );
    var w = when(n.startsAt, lang);
    return (
      '<small class="clubs-idle">' +
      esc(t('clubPage.teamNext', { when: w.text, place: place(n, t).toLowerCase() })) +
      (n.status === 'POSTPONED' ? ' · ' + esc(t('clubPage.postponed')) : '') +
      '</small>'
    );
  }
  return {
    when: when,
    daysTo: daysTo,
    initials: initials,
    hall: hall,
    tabs: tabs,
    upcoming: upcoming,
    results: results,
    teamNext: teamNext,
    mvpText: mvpText,
  };
});
