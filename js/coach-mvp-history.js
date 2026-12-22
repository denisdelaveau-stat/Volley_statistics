/* VolleyLive Coach View — MVP history (UI-COACH-MVP M2, variant C of 2026-12-22): the « Palmarès MVP » of the team
   page and the « MVP ×N » block of the player sheet, counted from the matches of the library (VolleyMatchHub.mvpEntries)
   by VolleyMvpModel.history. Nothing is stored apart: each match keeps its own decision (match.mvp).
   Spec: docs/specs/UI-COACH-MVP.md. */
(function () {
  'use strict';
  var t = function (key, params) {
      return window.VolleyI18n.t(key, params);
    },
    esc = function (v) {
      return window.VolleyDom.esc(v);
    },
    LAST = 5; // matches listed on the player sheet

  // The history of the team of the match shown (null when the library or the model is missing).
  function historyOf(match) {
    var hub = window.VolleyMatchHub,
      M = window.VolleyMvpModel;
    if (!hub || !hub.mvpEntries || !M) return null;
    var team = (match && match.team) || {};
    try {
      return M.history(hub.mvpEntries(), { id: team.id || '', name: team.name || '' });
    } catch (error) {
      return null;
    }
  }
  function shortDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? m[3] + '/' + m[2] : '';
  }
  function lastOf(award) {
    return [award.opponent ? t('mvpHistory.vs', { team: award.opponent }) : award.title, shortDate(award.date)]
      .filter(Boolean)
      .join(' · ');
  }

  // « Palmarès MVP » of the team page (UI-COACH-MVP-41): one row per player with an award, then « Toute l'équipe ».
  function palmares(match) {
    var h = historyOf(match);
    if (!h) return '';
    var rows = h.players.map(function (p) {
      return (
        '<tr data-mvp-history-player="' +
        esc(p.number) +
        '"><td>#' +
        esc(p.number) +
        (p.name ? ' ' + esc(p.name) : '') +
        '</td><td>' +
        esc(lastOf(p.matches[0])) +
        '</td><td class="mvp-history-n">' +
        p.count +
        '</td></tr>'
      );
    });
    if (h.team.count)
      rows.push(
        '<tr data-mvp-history-team><td>' +
          esc(t('mvp.team')) +
          '</td><td>' +
          esc(lastOf(h.team.matches[0])) +
          '</td><td class="mvp-history-n">' +
          h.team.count +
          '</td></tr>'
      );
    return (
      '<section class="mvp-history" data-mvp-history aria-labelledby="mvpHistoryTitle"><div class="mvp-history-head"><h3 id="mvpHistoryTitle">🏅 ' +
      esc(t('mvpHistory.title')) +
      '</h3><span>' +
      esc(t('mvpHistory.count', { matches: h.matches, decided: h.decided })) +
      '</span></div>' +
      (rows.length
        ? '<table class="mvp-history-table"><thead><tr><th scope="col">' +
          esc(t('mvpHistory.player')) +
          '</th><th scope="col">' +
          esc(t('mvpHistory.last')) +
          '</th><th scope="col" class="mvp-history-n">' +
          esc(t('mvpHistory.awards')) +
          '</th></tr></thead><tbody>' +
          rows.join('') +
          '</tbody></table>'
        : '<p class="mvp-history-empty">' + esc(t('mvpHistory.empty')) + '</p>') +
      '</section>'
    );
  }

  // « MVP ×N » of the player sheet (UI-COACH-MVP-42): the badge and his last awards; nothing without an award.
  function playerBlock(match, number) {
    var h = historyOf(match);
    if (!h) return '';
    var p = h.players.filter(function (x) {
      return x.number === Number(number);
    })[0];
    if (!p) return '';
    return (
      '<section class="mvp-player" data-mvp-player-history="' +
      esc(p.number) +
      '"><span class="mvp-player-badge">🏅 ' +
      esc(t('mvpHistory.badge', { count: p.count })) +
      '</span><ul>' +
      p.matches
        .slice(0, LAST)
        .map(function (a) {
          return (
            '<li><span>' +
            esc(a.opponent ? t('mvpHistory.vs', { team: a.opponent }) : a.title) +
            '</span><span>' +
            esc([shortDate(a.date), a.result].filter(Boolean).join(' · ')) +
            '</span></li>'
          );
        })
        .join('') +
      '</ul></section>'
    );
  }

  window.VolleyMvpHistory = { palmares: palmares, playerBlock: playerBlock };
})();
