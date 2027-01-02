/* VollEYes administration (UI-ADMIN-76): the tab « Directs des supporters » of the page « Matchs »: whether the club accepts
 * them, the lives of the last 30 days (hide, put back, publish or ignore the result, block the account) and the blocked
 * accounts. Server: supabase/migrations/055_supporter_live.sql. Installed by js/admin.js like the other pages.
 * Spec: docs/specs/UI-ADMIN.md. */
(function (scope) {
  'use strict';
  (scope.VolleyAdminPages = scope.VolleyAdminPages || []).push(function (K) {
    var tx = K.tx; // the texts in French, translated (js/admin-i18n.js)
    var all = K.all,
      call = K.call,
      day = K.day,
      esc = K.esc,
      fail = K.fail,
      listHtml = K.listHtml,
      load = K.load,
      render = K.render,
      searchHtml = K.searchHtml,
      soft = K.soft,
      state = K.state,
      toast = K.toast;

    function supporterRows() {
      return ((state.extra.sup || {}).broadcasts || []).slice();
    }
    // The results of supporters waiting for the club: counted in the badge of « Matchs » and on the tab.
    function supportersWaiting() {
      return K.pub().supportersWaiting(supporterRows());
    }
    // The tab shows a live: it is read again when it is opened.
    function refreshSupporters() {
      var club = state.clubId;
      return soft(call('club_supporter_broadcasts', { p_club: club })).then(function (r) {
        if (!r || club !== state.clubId) return;
        state.extra.sup = r;
        if (state.page === 'club-matches' && state.mTab === 'supporters') render();
      });
    }
    function button(action, label, main) {
      return (
        '<button type="button" class="ad-btn sm' +
        (main ? '' : ' ghost') +
        (action === 'BLOCK' ? ' danger' : '') +
        '" data-sup-act="' +
        action +
        '">' +
        esc(label) +
        '</button>'
      );
    }
    function supporterListOptions() {
      var P = K.pub();
      return {
        page: 'club-supporters',
        file: 'directs-supporters.csv',
        attr: 'sup',
        unit: [tx('direct'), tx('directs')],
        hint: tx('sur les 30 derniers jours'),
        empty: tx('Aucun direct de supporter sur les 30 derniers jours.'),
        sort: { key: 'at', dir: 'desc' },
        rows: supporterRows(),
        columns: [
          {
            key: 'match',
            label: tx('Match'),
            value: P.supporterMatch,
          },
          {
            key: 'at',
            label: tx('Date'),
            value: function (b) {
              return b.startedAt;
            },
            text: function (b) {
              return K.cal().when(b.startedAt);
            },
          },
          { key: 'score', label: tx('Score'), value: P.supporterScore },
          {
            key: 'email',
            label: tx('Compte'),
            value: function (b) {
              return b.email || '';
            },
          },
          {
            key: 'state',
            label: tx('État'),
            value: function (b) {
              return P.supporterState(b).label;
            },
            html: function (b) {
              var s = P.supporterState(b);
              return '<span class="ad-ps ' + s.key + '">' + esc(s.label) + '</span>';
            },
          },
          {
            key: 'act',
            label: '',
            value: function () {
              return '';
            },
            html: function (b) {
              return (
                '<div class="ad-supacts">' +
                P.supporterActions(b)
                  .map(function (a) {
                    return button(a[0], a[1], a[2]);
                  })
                  .join('') +
                '</div>'
              );
            },
          },
        ],
      };
    }
    function supportersHtml(o) {
      var x = state.extra.sup,
        dir = state.extra.dir,
        blocked = x.blocked || [];
      return (
        '<div class="ad-card ad-prule ad-suprule"><b>' +
        tx('Directs des supporters') +
        '</b><div class="ad-seg" role="radiogroup" aria-label="' +
        tx('Directs des supporters') +
        '" id="adSupRule">' +
        [
          [true, tx('ACCEPTÉS')],
          [false, tx('REFUSÉS')],
        ]
          .map(function (c) {
            return (
              '<button type="button" role="radio" data-value="' +
              c[0] +
              '" aria-checked="' +
              (c[0] === !!x.accepted) +
              '">' +
              esc(c[1]) +
              '</button>'
            );
          })
          .join('') +
        '</div><p class="ad-mut">' +
        tx(
          'Un abonné d’une équipe publique peut partager le score de son match en direct sur la page du club, avec la mention « Partagé par un particulier ». Aucun nom de joueur n’est montré.'
        ) +
        '</p>' +
        (x.accepted && dir && dir.listed === false
          ? '<p class="ad-note">' +
            tx('Le club n’est pas dans l’annuaire : aucun supporter ne peut partager de match pour l’instant.') +
            '</p>'
          : '') +
        '</div><div class="ad-bar">' +
        searchHtml('club-supporters', tx('Rechercher un match ou un compte…')) +
        '</div><div class="ad-suplist">' +
        listHtml(o) +
        '</div><p class="ad-mut">' +
        tx(
          'Vous voyez l’adresse du compte pour pouvoir le contacter ou le bloquer, jamais le reste de son espace personnel. Un match saisi par le staff passe toujours devant.'
        ) +
        '</p>' +
        (blocked.length
          ? '<div class="ad-card ad-supblocked"><h2>' +
            tx('Comptes bloqués') +
            '</h2>' +
            blocked
              .map(function (k) {
                return (
                  '<div class="ad-supline" data-sup-blocked="' +
                  esc(k.userId) +
                  '"><span><b>' +
                  esc(k.email || '') +
                  '</b><small class="ad-mut">' +
                  esc(day(k.at)) +
                  '</small></span>' +
                  button('UNBLOCK', tx('Débloquer')) +
                  '</div>'
                );
              })
              .join('') +
            '</div>'
          : '')
      );
    }
    function saved() {
      toast(tx('Enregistré'));
      return load();
    }
    function wireSupporters() {
      var x = state.extra.sup;
      all('#adSupRule [role=radio]').forEach(function (b) {
        b.onclick = function () {
          var v = b.getAttribute('data-value') === 'true';
          if (v === !!x.accepted) return;
          b.disabled = true;
          call('set_supporter_lives', { p_club: state.clubId, p_accept: v }).then(saved, fail);
        };
      });
      all('[data-sup-act]').forEach(function (b) {
        // Enter on a button is for the button, not for the row that holds it (wireList).
        b.onkeydown = function (e) {
          e.stopPropagation();
        };
        b.onclick = function (e) {
          e.stopPropagation();
          var action = b.getAttribute('data-sup-act'),
            line = b.closest('[data-sup-blocked]'),
            row = b.closest('[data-sup]');
          if (action === 'UNBLOCK') {
            b.disabled = true;
            call('block_supporter', {
              p_club: state.clubId,
              p_user: line.getAttribute('data-sup-blocked'),
              p_blocked: false,
            }).then(saved, fail);
            return;
          }
          var id = row.getAttribute('data-sup');
          if (action !== 'BLOCK') {
            b.disabled = true;
            call('moderate_supporter_broadcast', { p_id: id, p_action: action }).then(saved, fail);
            return;
          }
          var it = supporterRows().filter(function (s) {
            return s.id === id;
          })[0];
          K.formDialog({
            title: tx('Bloquer ce compte'),
            submit: tx('Bloquer'),
            fields: [],
            note: tx(
              '{email} ne pourra plus partager de match sur la page du club, et son direct en cours est masqué. Vous pourrez débloquer ce compte ici.',
              { email: it.email || '' }
            ),
            onSubmit: function () {
              return call('block_supporter', { p_club: state.clubId, p_user: it.userId, p_blocked: true }).then(saved);
            },
          });
        };
      });
    }

    K.refreshSupporters = refreshSupporters;
    K.supporterListOptions = supporterListOptions;
    K.supportersHtml = supportersHtml;
    K.supportersWaiting = supportersWaiting;
    K.wireSupporters = wireSupporters;
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
