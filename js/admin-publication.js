/* Volley Horizon administration: what the public pages of the club show (public pages P6, variant A of 2026-12-22: a page
 * « Publication » with the results of the season and the log in a tab). The server keeps the rule of the club, the state
 * of each result and the log (supabase/migrations/024_publication_controls.sql). Pure helpers, tested in Node; the page
 * itself is drawn by js/admin.js. French only, like the console.
 * Spec: docs/specs/UI-ADMIN.md (UI-ADMIN-27 to -29). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyAdminPublication = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var POLICIES = [
    { key: 'AUTO', label: 'PUBLIÉS À LA FIN' },
    { key: 'APPROVAL', label: 'APRÈS MON ACCORD' },
  ];
  var ACTIONS = {
    PUBLISHED: 'Résultat publié',
    PENDING: 'En attente d’accord',
    HIDDEN: 'Résultat retiré',
    MVP_HIDDEN: 'MVP retiré',
    MVP_SHOWN: 'MVP remis',
    RULE: 'Règle des résultats',
  };
  var WORDS = {
    AUTO: 'À la fin',
    APPROVAL: 'Après accord',
    PUBLISHED: 'Publié',
    PENDING: 'En attente',
    HIDDEN: 'Retiré',
  };

  // The state shown in the list: the result first, then its MVP.
  function stateOf(r) {
    if (r.state === 'PENDING') return { key: 'wait', label: 'EN ATTENTE' };
    if (r.state === 'HIDDEN') return { key: 'off', label: 'RETIRÉ' };
    if (r.mvpHidden && hasMvp(r)) return { key: 'pub', label: 'PUBLIÉ · MVP RETIRÉ' };
    return { key: 'pub', label: 'PUBLIÉ' };
  }
  function hasMvp(r) {
    return !!(r.mvp && (r.mvp.type === 'PLAYER' || r.mvp.type === 'TEAM'));
  }
  function mvpText(m) {
    if (!m) return '—';
    if (m.type === 'PLAYER') return ('#' + m.number + ' ' + (m.name || '')).trim();
    if (m.type === 'TEAM') return 'Toute l’équipe';
    if (m.type === 'NONE') return 'Pas de MVP';
    return '—';
  }
  function setsText(r) {
    return (r.sets || [])
      .map(function (s) {
        return s.a + '-' + s.b;
      })
      .join(' · ');
  }
  // The buttons of the sheet of a result, in the order shown: [action, label, main].
  function actionsFor(r) {
    var out = [];
    if (r.state === 'PENDING') out.push(['PUBLISH', 'Publier', true]);
    if (r.state === 'HIDDEN') out.push(['PUBLISH', 'Remettre en ligne', true]);
    if (r.state !== 'HIDDEN')
      out.push(['HIDE', r.state === 'PENDING' ? 'Ne pas publier' : 'Retirer le résultat', false]);
    if (hasMvp(r))
      out.push(
        r.mvpHidden ? ['SHOW_MVP', 'Remettre le MVP', r.state === 'PUBLISHED'] : ['HIDE_MVP', 'Retirer le MVP', false]
      );
    return out;
  }
  function word(v) {
    return v == null || v === '' ? '—' : WORDS[v] || v;
  }
  function actionText(a) {
    return ACTIONS[a] || a;
  }
  // « Publié → Retiré », « AUTO → APPROVAL » in words; one side only when the other is empty.
  function changeText(l) {
    return word(l.before) + ' → ' + word(l.after);
  }
  function pending(results) {
    return (results || []).filter(function (r) {
      return r.state === 'PENDING';
    }).length;
  }
  return {
    POLICIES: POLICIES,
    stateOf: stateOf,
    mvpText: mvpText,
    setsText: setsText,
    actionsFor: actionsFor,
    actionText: actionText,
    changeText: changeText,
    pending: pending,
  };
});
