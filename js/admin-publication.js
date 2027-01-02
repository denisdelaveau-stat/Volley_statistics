/* VollEYes administration: what the public pages of the club show (public pages P6, variant A of 2026-12-22: a page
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
  // The texts in French, translated by tx() (js/admin-i18n.js, SYS-I18N-19).
  var I18N =
    (typeof globalThis !== 'undefined' ? globalThis : {}).VolleyAdminI18n ||
    (typeof require === 'function' ? require('./admin-i18n.js') : null);
  function tx(french, params) {
    return I18N ? I18N.t(french, params) : french;
  }

  var POLICIES = [
    { key: 'AUTO', label: tx('PUBLIÉS À LA FIN') },
    { key: 'APPROVAL', label: tx('APRÈS MON ACCORD') },
  ];
  var ACTIONS = {
    PUBLISHED: tx('Résultat publié'),
    PENDING: tx('En attente d’accord'),
    HIDDEN: tx('Résultat retiré'),
    MVP_HIDDEN: tx('MVP retiré'),
    MVP_SHOWN: tx('MVP remis'),
    RULE: tx('Règle des résultats'),
    SUPPORTER_RULE: tx('Règle des directs de supporters'),
    SUPPORTER_LIVE: tx('Direct d’un supporter'),
    SUPPORTER_HIDDEN: tx('Direct d’un supporter masqué'),
    SUPPORTER_SHOWN: tx('Direct d’un supporter remis'),
    SUPPORTER_PUBLISHED: tx('Résultat d’un supporter publié'),
    SUPPORTER_IGNORED: tx('Résultat d’un supporter ignoré'),
    SUPPORTER_BLOCKED: tx('Compte bloqué'),
    SUPPORTER_UNBLOCKED: tx('Compte débloqué'),
  };
  var WORDS = {
    AUTO: tx('À la fin'),
    APPROVAL: tx('Après accord'),
    PUBLISHED: tx('Publié'),
    PENDING: tx('En attente'),
    HIDDEN: tx('Retiré'),
    ACCEPTED: tx('Acceptés'),
    REFUSED: tx('Refusés'),
  };

  // The state shown in the list: the result first, then its MVP.
  function stateOf(r) {
    if (r.state === 'PENDING') return { key: 'wait', label: tx('EN ATTENTE') };
    if (r.state === 'HIDDEN') return { key: 'off', label: tx('RETIRÉ') };
    if (r.mvpHidden && hasMvp(r)) return { key: 'pub', label: tx('PUBLIÉ · MVP RETIRÉ') };
    return { key: 'pub', label: tx('PUBLIÉ') };
  }
  function hasMvp(r) {
    return !!(r.mvp && (r.mvp.type === 'PLAYER' || r.mvp.type === 'TEAM'));
  }
  function mvpText(m) {
    if (!m) return '—';
    if (m.type === 'PLAYER') return ('#' + m.number + ' ' + (m.name || '')).trim();
    if (m.type === 'TEAM') return tx('Toute l’équipe');
    if (m.type === 'NONE') return tx('Pas de MVP');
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
    if (r.state === 'PENDING') out.push(['PUBLISH', tx('Publier'), true]);
    if (r.state === 'HIDDEN') out.push(['PUBLISH', tx('Remettre en ligne'), true]);
    if (r.state !== 'HIDDEN')
      out.push(['HIDE', r.state === 'PENDING' ? tx('Ne pas publier') : tx('Retirer le résultat'), false]);
    if (hasMvp(r))
      out.push(
        r.mvpHidden
          ? ['SHOW_MVP', tx('Remettre le MVP'), r.state === 'PUBLISHED']
          : ['HIDE_MVP', tx('Retirer le MVP'), false]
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
    if (!l.before && !l.after) return '—';
    return word(l.before) + ' → ' + word(l.after);
  }
  function pending(results) {
    return (results || []).filter(function (r) {
      return r.state === 'PENDING';
    }).length;
  }
  // ---------------------------------------------------------------- the lives of the supporters (UI-ADMIN-76)
  // « U15 – Nice » from the title of the server, « U15_vs_Nice_2027-01-02 ».
  function supporterMatch(b) {
    var prefix = (b.team || '') + '_vs_',
      title = String(b.title || '');
    return title.indexOf(prefix) === 0 ? b.team + ' – ' + title.slice(prefix.length).replace(/_[\d-]{10}$/, '') : title;
  }
  // The points of each set during a live (the last one is not over), « 3–1 » at the end.
  function supporterScore(b) {
    var s = b.score || {},
      sets = s.sets || [];
    if (!sets.length) return '';
    return b.state === 'LIVE' ? setsText(s) : s.setsA + '–' + s.setsB;
  }
  function supporterState(b) {
    if (b.state === 'HIDDEN')
      return b.blocked ? { key: 'n', label: tx('COMPTE BLOQUÉ') } : { key: 'n', label: tx('MASQUÉ') };
    if (b.state === 'LIVE')
      return b.shown ? { key: 'b', label: tx('EN DIRECT') } : { key: 'w', label: tx('EN DIRECT, NON AFFICHÉ') };
    if (b.resultState === 'PENDING') return { key: 'w', label: tx('RÉSULTAT À VALIDER') };
    if (b.resultState === 'PUBLISHED') return { key: 'o', label: tx('RÉSULTAT PUBLIÉ') };
    if (b.resultState === 'IGNORED') return { key: 'n', label: tx('RÉSULTAT IGNORÉ') };
    return { key: 'n', label: tx('ARRÊTÉ PAR LE SUPPORTER') };
  }
  // The buttons of a row, those the server accepts in that state: [action, label, main].
  function supporterActions(b) {
    var out = [];
    if (b.state === 'LIVE') out.push(['HIDE', tx('Masquer'), false]);
    if (b.state === 'HIDDEN' && !b.blocked) out.push(['SHOW', tx('Remettre en ligne'), false]);
    if (b.state === 'ENDED') {
      if (b.resultState === 'PENDING' || b.resultState === 'IGNORED')
        out.push(['PUBLISH', tx('Publier le résultat'), b.resultState === 'PENDING']);
      if (b.resultState === 'PENDING') out.push(['IGNORE', tx('Ignorer'), false]);
      if (b.resultState === 'PUBLISHED') out.push(['IGNORE', tx('Retirer le résultat'), false]);
    }
    if (!b.blocked) out.push(['BLOCK', tx('Bloquer ce compte'), false]);
    return out;
  }
  function supportersWaiting(list) {
    return (list || []).filter(function (b) {
      return b.state === 'ENDED' && b.resultState === 'PENDING';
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
    supporterMatch: supporterMatch,
    supporterScore: supporterScore,
    supporterState: supporterState,
    supporterActions: supporterActions,
    supportersWaiting: supportersWaiting,
  };
});
