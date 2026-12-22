/* Volley Horizon: the planned match in the New Match screen (public pages P1, variant 2 of 2026-12-22). The club plans
 * its matches in the console (js/admin-calendar.js, migration 020); when a signed-in member starts a match of a team of
 * the club, the planned match of the day is already chosen (opponent, then competition, place and gym kept in the match),
 * with « Autre match prévu » and « Match non prévu ». Pure helpers at the top (tested in Node), the card and the server
 * read below; js/index-navigation-new-match.js wires them. The server match is linked to the planned one by
 * js/sync-capture.js (link_planned_match).
 * Spec: docs/specs/UI-SETLINEUP.md (New Match screen). */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyPlannedMatch = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  function dayKey(ms) {
    var d = new Date(ms);
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  }
  // The usable planned matches (not cancelled), by date.
  function usable(list) {
    return (Array.isArray(list) ? list : [])
      .filter(function (p) {
        return p && p.id && p.opponent && p.status !== 'CANCELLED' && !isNaN(Date.parse(p.startsAt));
      })
      .sort(function (a, b) {
        return Date.parse(a.startsAt) - Date.parse(b.startsAt);
      });
  }
  // The planned match of today (the device's day), the first one when there are several; null when none.
  function ofDay(list, now) {
    var today = dayKey(now);
    var all = usable(list);
    for (var i = 0; i < all.length; i++) if (dayKey(Date.parse(all[i].startsAt)) === today) return all[i];
    return null;
  }
  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }
  // « aujourd'hui 14:00 » or « sam. 17/01 · 14:00 » (t: the translations of the app).
  function when(p, now, t, lang) {
    var d = new Date(Date.parse(p.startsAt));
    var time = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (dayKey(d.getTime()) === dayKey(now)) return t('planned.today', { time: time });
    var day = d.toLocaleDateString(lang || 'fr', { weekday: 'short' });
    return day + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' · ' + time;
  }
  // « Domicile · Salle Océane · Régionale 2 ».
  function details(p, t) {
    return [t(p.home === false ? 'planned.away' : 'planned.home'), p.venue, p.competition].filter(Boolean).join(' · ');
  }
  // What the match keeps of its planned match.
  function forMatch(p) {
    return {
      id: p.id,
      startsAt: p.startsAt,
      home: p.home !== false,
      venue: p.venue || null,
      competition: p.competition || null,
    };
  }

  // The card of step 0. s: { list, chosen, picking } ; esc and t from the app.
  function cardHtml(s, now, t, esc, lang) {
    var all = usable(s.list);
    if (!all.length) return '';
    function row(p) {
      return (
        '<button type="button" class="su-planned' +
        (s.chosen && s.chosen.id === p.id ? ' sel' : '') +
        '" data-planned-id="' +
        esc(p.id) +
        '" aria-pressed="' +
        (s.chosen && s.chosen.id === p.id ? 'true' : 'false') +
        '"><b>' +
        esc(p.opponent) +
        '</b><span class="su-planned-when">' +
        esc(when(p, now, t, lang)) +
        '</span><small>' +
        esc(details(p, t)) +
        '</small></button>'
      );
    }
    var h = '<div class="su-card su-planned-card"><div class="field-label">' + esc(t('planned.title')) + '</div>';
    if (s.picking) {
      h +=
        '<div class="su-planned-list">' +
        all.map(row).join('') +
        '<button type="button" class="su-planned" data-planned-none><b>' +
        esc(t('planned.none')) +
        '</b><span></span><small>' +
        esc(t('planned.noneHint')) +
        '</small></button></div>';
    } else if (s.chosen) {
      h +=
        '<div class="su-planned-chosen" role="status"><b>' +
        esc(s.chosen.opponent + ' · ' + when(s.chosen, now, t, lang)) +
        '</b><small>' +
        esc(t('planned.chosen') + ' · ' + details(s.chosen, t)) +
        '</small></div><div class="su-planned-links">' +
        (all.length > 1
          ? '<button type="button" class="su-link" data-planned-more>' +
            esc(t('planned.other', { n: all.length - 1 })) +
            '</button>'
          : '') +
        '<button type="button" class="su-link" data-planned-none>' +
        esc(t('planned.none')) +
        '</button></div>';
    } else {
      h +=
        '<div class="su-planned-links"><button type="button" class="su-link" data-planned-more>' +
        esc(t('planned.pick', { n: all.length })) +
        '</button></div>';
    }
    return h + '</div>';
  }

  // The planned matches of a team of the active club (signed-in member); null when unknown (offline, no club, old server).
  function load(teamName) {
    var acc = root.VolleyAccount;
    if (!teamName || !acc || !acc.configured() || !acc.signedIn() || !acc.client) return Promise.resolve(null);
    return acc
      .activeClubId()
      .then(function (clubId) {
        var c = clubId && acc.client();
        return c ? c.rpc('team_planned_matches', { p_club: clubId, p_team_name: teamName }) : null;
      })
      .then(function (r) {
        return r && !r.error && Array.isArray(r.data) ? r.data : null;
      })
      .catch(function () {
        return null;
      });
  }

  return {
    usable: usable,
    ofDay: ofDay,
    when: when,
    details: details,
    forMatch: forMatch,
    cardHtml: cardHtml,
    load: load,
  };
});
