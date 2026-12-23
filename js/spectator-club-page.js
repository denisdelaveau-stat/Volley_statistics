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
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.VolleyClubPage = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var ZONE = 'Europe/Paris';

  function locale(lang) {
    return lang === 'en' ? 'en-GB' : 'fr-FR';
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
  function hall(d, now, t, esc, lang) {
    var n = d.next,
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
          esc(days <= 0 ? t('clubPage.boardToday') : 'J-' + days) +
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
        : '<div class="cp-k">' + esc(d.name) + '</div><div class="cp-none">' + esc(t('clubPage.noNext')) + '</div>') +
      '</div><div class="cp-base" aria-hidden="true"></div><div class="cp-name" aria-hidden="true">' +
      esc(String(d.name || '').toUpperCase()) +
      '</div></section>'
    );
  }
  function tabs(on, t, esc) {
    return (
      '<div class="cp-tabs" role="tablist">' +
      [
        ['teams', t('clubPage.tabTeams')],
        ['up', t('clubPage.tabUpcoming')],
        ['res', t('clubPage.tabResults')],
      ]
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
            '</span></li>'
          );
        })
        .join('') +
      '</ul>'
    );
  }
  function teamNext(team, t, esc, lang) {
    var n = team.next;
    if (!n) return '<small class="clubs-idle">' + esc(t('clubPage.teamNoNext')) + '</small>';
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
