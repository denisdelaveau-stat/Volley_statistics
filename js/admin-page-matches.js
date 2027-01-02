/* VollEYes administration (UI-ADMIN): the page « Matchs » of the club.
 * Page code of the console, moved out of js/admin.js (audit lot E). admin.html loads it before js/admin.js, which
 * installs it with its kernel K: the state of the page, the calls to the server and the helpers shared by every
 * page. A name of another page is read on K when it is called; the names other files read are put on K at the end.
 * Spec: docs/specs/UI-ADMIN.md. */
(function (scope) {
  'use strict';
  (scope.VolleyAdminPages = scope.VolleyAdminPages || []).push(function (K) {
    var tx = K.tx; // the texts in French, translated (js/admin-i18n.js)
    var CSV_BTN = K.CSV_BTN,
      all = K.all,
      call = K.call,
      day = K.day,
      doc = K.doc,
      esc = K.esc,
      headHtml = K.headHtml,
      listHtml = K.listHtml,
      render = K.render,
      renderShell = K.renderShell,
      searchHtml = K.searchHtml,
      soft = K.soft,
      split = K.split,
      state = K.state,
      toast = K.toast,
      wireList = K.wireList;

    // ------------------------------------------------------------------------------------------ matches (UI-ADMIN-48)
    // Variant A (product owner, 2026-12-25): the matches of the club in a list like the others (search, team, state,
    // sort, CSV), the quota of the club above it, « Supprimer » after typing SUPPRIMER (delete_match), never on a live match.
    var MATCH_STATE = { LIVE: tx('En direct'), ENDED: tx('Terminé'), SCHEDULED: tx('Pas commencé') };
    function clubMatchesOf() {
      return state.matchList && state.matchList.club === state.clubId ? state.matchList : null;
    }
    // The badge of « Matchs »: the results waiting for the club's agreement when there are some, else the matches.
    function matchBadge() {
      var n = (state.extra.pub ? K.pub().pending(state.extra.pub.results) : 0) + K.supportersWaiting();
      return n || clubMatchCount();
    }
    function clubMatchCount() {
      var m = clubMatchesOf();
      return m && m.rows ? m.rows.length : null;
    }
    function loadClubMatches() {
      var club = state.clubId;
      if (!club) return Promise.resolve();
      return Promise.all([
        call('club_match_list', { p_club: club }),
        soft(call('club_storage', { p_club: club })),
      ]).then(
        function (r) {
          if (club !== state.clubId) return;
          state.matchList = { club: club, rows: r[0] || [], storage: r[1] };
          if (state.page === 'club-matches') render();
        },
        function () {
          if (club !== state.clubId) return;
          state.matchList = { club: club, error: true };
          if (state.page === 'club-matches') render();
        }
      );
    }
    function matchScore(m) {
      var r = m.result;
      return r && r.sets && r.sets.length ? r.setsA + '-' + r.setsB : '';
    }
    function wireMatchTabs() {
      all('[data-pub-tab]').forEach(function (b) {
        b.onclick = function () {
          state.mTab = b.getAttribute('data-pub-tab');
          render();
          if (state.mTab === 'supporters') K.refreshSupporters();
        };
      });
    }
    // The sheet of a match (variant A of 2026-12-27): its public page when finished, then « Supprimer… ».
    function matchSheet(m, pubOf) {
      var id = state.sel['club-matches'];
      var r = m.rows.filter(function (x) {
        return x.id === id;
      })[0];
      if (!r) return '<div class="ad-ph">' + tx('Choisissez un match.') + '</div>';
      var pr = pubOf(r);
      var del =
        r.status === 'LIVE'
          ? '<p class="ad-note">' + tx('Un match en direct ne se supprime pas.') + '</p>'
          : '<div class="ad-pacts"><button class="ad-btn ghost sm danger" data-match-delete="' +
            esc(r.id) +
            '">' +
            tx('Supprimer…') +
            '</button></div>';
      if (pr) return K.resultSheet(pr) + del;
      return (
        '<h2>' +
        esc(r.title || tx('Match')) +
        '</h2><div class="ad-mut">' +
        esc([day(r.created_at), r.team, MATCH_STATE[r.status] || r.status].filter(Boolean).join(' · ')) +
        '</div>' +
        del
      );
    }
    function renderClubMatches() {
      var m = clubMatchesOf();
      if (!m) loadClubMatches();
      state.mf = state.mf || { team: '', status: '' };
      if (!m || m.error) {
        renderShell(
          headHtml(tx('Matchs'), tx('Les matchs enregistrés par le club.')) +
            '<div class="ad-card ad-ph">' +
            (m ? tx('Les matchs n’ont pas pu être lus.') : tx('Chargement…')) +
            '</div>'
        );
        return;
      }
      var teams = [];
      m.rows.forEach(function (r) {
        if (r.team && teams.indexOf(r.team) < 0) teams.push(r.team);
      });
      teams.sort();
      var X = state.extra.pub,
        P = X ? K.pub() : null,
        S = X && state.extra.sup, // null for a server without the migration 055: no tab
        tab = X && (state.mTab === 'log' || (S && state.mTab === 'supporters')) ? state.mTab : 'matches';
      var pubOf = function (r) {
        return X ? K.resultById(r.id) : null;
      };
      var rows = m.rows.filter(function (r) {
        var pr = pubOf(r);
        return (
          (!state.mf.team || r.team === state.mf.team) &&
          (!state.mf.status ||
            (state.mf.status === 'PENDING' ? !!pr && pr.state === 'PENDING' : r.status === state.mf.status))
        );
      });
      var o = {
        page: 'club-matches',
        selected: X ? state.sel['club-matches'] : undefined,
        file: 'matchs.csv',
        unit: [tx('match'), tx('matchs')],
        attr: 'match',
        sort: { key: 'date', dir: 'desc' },
        hint: tx('un match en direct ne se supprime pas'),
        empty: tx('Aucun match enregistré.'),
        rows: rows,
        columns: [
          {
            key: 'date',
            label: 'Date',
            value: function (r) {
              return r.created_at;
            },
            text: function (r) {
              return day(r.created_at);
            },
          },
          {
            key: 'team',
            label: tx('Équipe'),
            value: function (r) {
              return r.team || '';
            },
          },
          {
            key: 'title',
            label: tx('Match'),
            value: function (r) {
              return r.title || '';
            },
          },
          {
            key: 'status',
            label: tx('État'),
            value: function (r) {
              return MATCH_STATE[r.status] || r.status;
            },
            html: function (r) {
              return (
                '<span class="ad-ps ' +
                (r.status === 'LIVE' ? 'b' : r.status === 'ENDED' ? '' : 'w') +
                '">' +
                esc(MATCH_STATE[r.status] || r.status) +
                '</span>'
              );
            },
          },
          {
            key: 'score',
            label: tx('Score'),
            value: matchScore,
          },
        ]
          .concat(
            X
              ? [
                  {
                    key: 'pub',
                    label: tx('Page publique'),
                    value: function (r) {
                      var pr = pubOf(r);
                      return pr ? P.stateOf(pr).label : '';
                    },
                    html: function (r) {
                      var pr = pubOf(r);
                      return pr ? K.pubTag(pr) : '';
                    },
                  },
                ]
              : []
          )
          .concat(
            X
              ? []
              : [
                  {
                    key: 'act',
                    label: '',
                    value: function () {
                      return '';
                    },
                    html: function (r) {
                      return r.status === 'LIVE'
                        ? ''
                        : '<button class="ad-btn ghost sm danger" data-match-delete="' +
                            esc(r.id) +
                            '">' +
                            tx('Supprimer') +
                            '</button>';
                    },
                  },
                ]
          ),
      };
      var st = m.storage;
      var quota =
        st && st.quota
          ? '<div class="ad-quota-line"><span class="ad-mut">' +
            st.used +
            ' / ' +
            st.quota +
            ' matchs</span><span class="ad-qbar"><i style="width:' +
            Math.min(100, Math.round((100 * st.used) / st.quota)) +
            '%"></i></span></div>'
          : '';
      var sel = function (id, label, opts, cur) {
        return (
          '<select class="ad-in" id="' +
          id +
          '" aria-label="' +
          esc(label) +
          '"><option value="">' +
          esc(label) +
          '</option>' +
          opts
            .map(function (op) {
              return (
                '<option value="' +
                esc(op[0]) +
                '"' +
                (op[0] === cur ? ' selected' : '') +
                '>' +
                esc(op[1]) +
                '</option>'
              );
            })
            .join('') +
          '</select>'
        );
      };
      var tabs = X
        ? '<div class="ad-ptabs" role="tablist"><button class="ad-btn sm' +
          (tab === 'matches' ? '' : ' ghost') +
          '" role="tab" aria-selected="' +
          (tab === 'matches') +
          '" data-pub-tab="matches">' +
          tx('Matchs') +
          '</button><button class="ad-btn sm' +
          (tab === 'log' ? '' : ' ghost') +
          '" role="tab" aria-selected="' +
          (tab === 'log') +
          '" data-pub-tab="log">' +
          tx('Journal de publication') +
          '</button>' +
          (S
            ? '<button class="ad-btn sm' +
              (tab === 'supporters' ? '' : ' ghost') +
              '" role="tab" aria-selected="' +
              (tab === 'supporters') +
              '" data-pub-tab="supporters">' +
              tx('Directs des supporters') +
              (K.supportersWaiting() ? ' (' + K.supportersWaiting() + ')' : '') +
              '</button>'
            : '') +
          '</div>'
        : '';
      if (tab === 'supporters') {
        var supO = K.supporterListOptions();
        renderShell(
          headHtml(tx('Matchs'), tx('Les matchs enregistrés par le club.'), CSV_BTN) +
            '<div class="ad-suptabs">' +
            tabs +
            '</div>' +
            K.supportersHtml(supO)
        );
        wireList(supO, function () {});
        K.wireSupporters();
        wireMatchTabs();
        return;
      }
      var logO = tab === 'log' ? K.pubLogOptions(X) : null;
      if (logO) {
        renderShell(
          headHtml(tx('Matchs'), tx('Les matchs enregistrés par le club.'), CSV_BTN) +
            (X ? K.pubRuleHtml(X) : '') +
            quota +
            tabs +
            listHtml(logO)
        );
        wireList(logO, function () {});
        K.wirePub(X);
        wireMatchTabs();
        return;
      }
      renderShell(
        headHtml(tx('Matchs'), tx('Les matchs enregistrés par le club.'), CSV_BTN) +
          (X ? K.pubRuleHtml(X) : '') +
          quota +
          tabs +
          '<div class="ad-bar">' +
          searchHtml('club-matches', tx('Rechercher un match ou une équipe…')) +
          sel(
            'adMatchTeam',
            tx('Toutes les équipes'),
            teams.map(function (n) {
              return [n, n];
            }),
            state.mf.team
          ) +
          sel(
            'adMatchState',
            tx('Tous les états'),
            [
              ['LIVE', tx('En direct')],
              ['ENDED', tx('Terminé')],
              ['SCHEDULED', tx('Pas commencé')],
            ].concat(X ? [['PENDING', tx('À publier')]] : []),
            state.mf.status
          ) +
          '</div>' +
          (X ? split(listHtml(o), matchSheet(m, pubOf)) : listHtml(o))
      );
      wireList(o, function (id) {
        if (!X) return;
        state.sel['club-matches'] = id;
        render();
      });
      if (X) {
        K.wirePub(X);
        wireMatchTabs();
      }
      doc.getElementById('adMatchTeam').onchange = function (e) {
        state.mf.team = e.target.value;
        render();
      };
      doc.getElementById('adMatchState').onchange = function (e) {
        state.mf.status = e.target.value;
        render();
      };
      all('[data-match-delete]').forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var id = b.getAttribute('data-match-delete');
          var r = m.rows.filter(function (x) {
            return x.id === id;
          })[0];
          K.formDialog({
            title: tx('Supprimer le match'),
            submit: tx('Supprimer'),
            fields: [{ id: 'word', label: tx('Tapez {word} pour confirmer', { word: K.deleteWord() }) }],
            note: tx('« {name} » disparaît pour de bon : ses points, son résumé et ses liens de partage avec lui.', {
              name: (r && r.title) || tx('Match'),
            }),
            check: function (v) {
              return K.isDeleteWord(v.word) ? '' : tx('Tapez {word} pour confirmer.', { word: K.deleteWord() });
            },
            onSubmit: function () {
              return call('delete_match', { p_match_id: id }).then(function () {
                toast(tx('Match supprimé'));
                if (state.sel['club-matches'] === id) state.sel['club-matches'] = null;
                return loadClubMatches();
              });
            },
          });
        };
      });
    }

    K.matchBadge = matchBadge;
    K.renderClubMatches = renderClubMatches;
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
