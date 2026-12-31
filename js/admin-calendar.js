/* VollEYes administration: the planned matches of the club (public pages P1, variants B + C of 2026-12-22: a page
 * « Calendrier » in the menu and the next match in the team sheet). The server keeps them in planned_matches
 * (supabase/migrations/020_planned_matches.sql). Dates are shown and typed in the time of the club (Europe/Paris), whatever
 * the time zone of the computer. Pure helpers, tested in Node; the page itself is drawn by js/admin.js. French only, like
 * the console.
 * Spec: docs/specs/UI-ADMIN.md. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyAdminCalendar = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // The texts in French, translated by tx() (js/admin-i18n.js, SYS-I18N-19).
  var I18N =
    (typeof globalThis !== 'undefined' ? globalThis : {}).VolleyAdminI18n ||
    (typeof require === 'function' ? require('./admin-i18n.js') : null);
  function tx(french, params) {
    return I18N ? I18N.t(french, params) : french;
  }

  var ZONE = 'Europe/Paris';
  var STATES = [
    { key: 'SCHEDULED', label: tx('PRÉVU') },
    { key: 'POSTPONED', label: tx('REPORTÉ') },
    { key: 'CANCELLED', label: tx('ANNULÉ') },
  ];
  // A match stays « à venir » until 3 hours after its start (it may still be played).
  var PAST_AFTER_MS = 3 * 3600 * 1000;

  function stateLabel(key) {
    for (var i = 0; i < STATES.length; i++) if (STATES[i].key === key) return STATES[i].label;
    return '';
  }
  // The parts of an instant in the time of the club.
  function parts(ms) {
    var out = {};
    new Intl.DateTimeFormat('en-GB', {
      timeZone: ZONE,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
    })
      .formatToParts(new Date(ms))
      .forEach(function (p) {
        out[p.type] = p.value;
      });
    return out;
  }
  var DAYS = {
    Mon: tx('lun.'),
    Tue: tx('mar.'),
    Wed: tx('mer.'),
    Thu: tx('jeu.'),
    Fri: tx('ven.'),
    Sat: tx('sam.'),
    Sun: tx('dim.'),
  };
  // « sam. 10/01 · 14:00 ».
  function when(iso) {
    var ms = Date.parse(iso);
    if (isNaN(ms)) return '';
    var p = parts(ms);
    return DAYS[p.weekday] + ' ' + p.day + '/' + p.month + ' · ' + p.hour + ':' + p.minute;
  }
  // The values of the date and time fields: { date: 'YYYY-MM-DD', time: 'HH:MM' }.
  function fields(iso) {
    var ms = Date.parse(iso);
    if (isNaN(ms)) return { date: '', time: '' };
    var p = parts(ms);
    return { date: p.year + '-' + p.month + '-' + p.day, time: p.hour + ':' + p.minute };
  }
  // A date and a time typed in the time of the club, as an ISO instant; null when they are not valid.
  function toIso(date, time) {
    var d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
    var t = /^(\d{1,2}):(\d{2})$/.exec(String(time || ''));
    if (!d || !t || Number(t[1]) > 23 || Number(t[2]) > 59) return null;
    var wall = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2]));
    var check = new Date(wall);
    if (check.getUTCMonth() !== Number(d[2]) - 1 || check.getUTCDate() !== Number(d[3])) return null;
    // The offset of the club at that moment (twice: the first guess can sit on the other side of a change of hour).
    var ms = wall;
    for (var i = 0; i < 2; i++) {
      var p = parts(ms);
      var seen = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
      ms = wall - (seen - ms);
    }
    return new Date(ms).toISOString();
  }
  // What is wrong in the form, or null: { opponent, date, time }.
  function check(form) {
    if (!String((form && form.opponent) || '').trim()) return tx('Indiquez l’adversaire.');
    if (!toIso(form.date, form.time)) return tx('Indiquez une date et une heure valides.');
    return null;
  }
  function upcoming(row, now) {
    return Date.parse(row.startsAt) >= now - PAST_AFTER_MS;
  }
  // The rows of the page: « À venir » by date, « Passés » the latest first; for one team when teamId is given.
  function filter(rows, view, teamId, now) {
    var out = (rows || []).filter(function (r) {
      return (!teamId || r.teamId === teamId) && upcoming(r, now) === (view !== 'past');
    });
    return out.sort(function (a, b) {
      var d = Date.parse(a.startsAt) - Date.parse(b.startsAt);
      return view === 'past' ? -d : d;
    });
  }
  // The next match of a team (not cancelled), for the team sheet; and how many are still to come.
  function nextOf(rows, teamId, now) {
    var list = filter(rows, 'upcoming', teamId, now);
    var next = null;
    for (var i = 0; i < list.length; i++)
      if (list[i].status !== 'CANCELLED') {
        next = list[i];
        break;
      }
    return { next: next, count: list.length };
  }

  return {
    ZONE: ZONE,
    STATES: STATES,
    stateLabel: stateLabel,
    when: when,
    fields: fields,
    toIso: toIso,
    check: check,
    filter: filter,
    nextOf: nextOf,
  };
});
