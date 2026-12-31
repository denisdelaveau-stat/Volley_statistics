/* VollEYes administration (UI-ADMIN): the pages of the platform administrator: « Plateforme », « Santé » and « Statistiques ».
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
      channelLabel = K.channelLabel,
      day = K.day,
      doc = K.doc,
      esc = K.esc,
      fail = K.fail,
      headHtml = K.headHtml,
      listHtml = K.listHtml,
      render = K.render,
      renderShell = K.renderShell,
      root = K.root,
      searchHtml = K.searchHtml,
      soft = K.soft,
      split = K.split,
      state = K.state,
      toast = K.toast,
      wireList = K.wireList;

    // ------------------------------------------------------------------------------------------ platform (014)
    var PLATFORM = {
      requests: {
        rpc: 'admin_club_requests',
        title: tx('Demandes'),
        unit: [tx('demande'), tx('demandes')],
        file: 'demandes.csv',
      },
      accounts: {
        rpc: 'admin_accounts',
        title: tx('Comptes'),
        unit: [tx('compte'), tx('comptes')],
        file: 'comptes.csv',
      },
      subscriptions: {
        rpc: 'admin_subscriptions',
        title: tx('Abonnés'),
        unit: [tx('abonnement'), tx('abonnements')],
        file: 'abonnes.csv',
      },
      matches: { rpc: 'admin_all_matches', title: tx('Matchs'), unit: [tx('match'), tx('matchs')], file: 'matchs.csv' },
      links: {
        rpc: 'admin_share_links',
        title: tx('Liens partagés'),
        unit: [tx('lien'), tx('liens')],
        file: 'liens.csv',
      },
    };
    var ROLE = { ADMIN: tx('Admin'), COACH: tx('Coach'), SCORER: tx('Marqueur') };
    var STATUS = { SCHEDULED: tx('Prévu'), LIVE: tx('En direct'), ENDED: tx('Terminé') };
    var LINK_STATE = { ACTIVE: tx('Actif'), EXPIRED: tx('Expiré'), REVOKED: tx('Révoqué') };
    var SCOPE = {
      MATCH: tx('Match'),
      CLUB_LIVE: tx('Club (direct)'),
      CLUB_SUBSCRIBE: tx('Abonnement'),
      CLUB_INVITE: tx('Invitation'),
    };
    function col(key, label, value, extra) {
      var c = { key: key, label: label, value: value };
      for (var k in extra || {}) c[k] = extra[k];
      return c;
    }
    function resultText(m) {
      if (m.result && m.result.setsA != null) {
        return (
          m.result.setsA +
          '–' +
          m.result.setsB +
          ' (' +
          (m.result.sets || [])
            .map(function (s) {
              return s.a + '-' + s.b;
            })
            .join(', ') +
          ')'
        );
      }
      if (m.score && m.score.a != null) return tx('Set {n}', { n: m.score.set }) + ' · ' + m.score.a + '–' + m.score.b;
      return '';
    }
    var REQUEST_STATE = { PENDING: tx('À confirmer'), APPROVED: tx('Club créé'), REFUSED: tx('Annulée') };
    function platformColumns(page) {
      if (page === 'requests')
        return [
          col('name', tx('Club'), function (r) {
            return r.name;
          }),
          col('city', tx('Ville'), function (r) {
            return r.city;
          }),
          col('email', tx('E-mail de l’administrateur'), function (r) {
            return r.email;
          }),
          col(
            'state',
            tx('État'),
            function (r) {
              return REQUEST_STATE[r.state] || r.state;
            },
            {
              html: function (r) {
                return requestPill(r.state);
              },
            }
          ),
          col(
            'createdAt',
            tx('Reçue le'),
            function (r) {
              return r.createdAt;
            },
            {
              text: function (r) {
                return day(r.createdAt);
              },
            }
          ),
        ];
      if (page === 'accounts')
        return [
          col('email', 'E-mail', function (r) {
            return r.email;
          }),
          col('name', tx('Nom'), function (r) {
            return r.name;
          }),
          col('roles', tx('Rôle'), accountRole),
          col('confirmed', tx('Statut'), accountStatus, { html: accountPill }),
          col(
            'canCreate',
            tx('Peut créer un club'),
            function (r) {
              return r.canCreateClub ? tx('Oui') : tx('Non');
            },
            {
              html: function (r) {
                return (
                  '<span class="ad-ps ' +
                  (r.canCreateClub ? 'o' : 'n') +
                  '">' +
                  (r.canCreateClub ? tx('Oui') : tx('Non')) +
                  '</span>'
                );
              },
            }
          ),
          col(
            'subscriptions',
            tx('Abonnements'),
            function (r) {
              return r.subscriptions;
            },
            { num: true }
          ),
          col(
            'follows',
            tx('Équipes suivies'),
            function (r) {
              return r.follows;
            },
            { num: true }
          ),
          col(
            'devices',
            tx('Appareils'),
            function (r) {
              return r.devices;
            },
            { num: true }
          ),
          col(
            'createdAt',
            tx('Créé le'),
            function (r) {
              return r.createdAt;
            },
            {
              text: function (r) {
                return day(r.createdAt);
              },
            }
          ),
          col(
            'lastSignIn',
            tx('Dernière connexion'),
            function (r) {
              return r.lastSignIn;
            },
            {
              text: function (r) {
                return day(r.lastSignIn);
              },
            }
          ),
        ];
      if (page === 'subscriptions')
        return [
          col('email', 'E-mail', function (r) {
            return r.email;
          }),
          col('club', tx('Club'), function (r) {
            return r.club;
          }),
          col('source', tx('Canal'), function (r) {
            return channelLabel(r.source);
          }),
          col('teams', tx('Équipes suivies'), function (r) {
            return (r.teams || []).join(', ');
          }),
          col(
            'createdAt',
            tx('Abonné le'),
            function (r) {
              return r.createdAt;
            },
            {
              text: function (r) {
                return day(r.createdAt);
              },
            }
          ),
        ];
      if (page === 'matches')
        return [
          col(
            'createdAt',
            'Date',
            function (r) {
              return r.createdAt;
            },
            {
              text: function (r) {
                return day(r.createdAt);
              },
            }
          ),
          col('club', tx('Club'), function (r) {
            return r.club;
          }),
          col('team', tx('Équipe'), function (r) {
            return r.team;
          }),
          col('title', tx('Match'), function (r) {
            return (r.title || '').replace(/_vs_/, ' – ');
          }),
          col('status', tx('État'), function (r) {
            return STATUS[r.status] || r.status;
          }),
          col('result', tx('Score'), function (r) {
            return resultText(r);
          }),
          col(
            'events',
            tx('Évènements'),
            function (r) {
              return r.events;
            },
            { num: true }
          ),
          col('owner', tx('Saisi par'), function (r) {
            return r.owner;
          }),
        ];
      return [
        col(
          'createdAt',
          tx('Créé le'),
          function (r) {
            return r.createdAt;
          },
          {
            text: function (r) {
              return day(r.createdAt);
            },
          }
        ),
        col('scope', tx('Type'), function (r) {
          return SCOPE[r.scope] || r.scope;
        }),
        col('club', tx('Club'), function (r) {
          return r.club;
        }),
        col('match', tx('Match'), function (r) {
          return (r.match || '').replace(/_vs_/, ' – ');
        }),
        col('author', tx('Créé par'), function (r) {
          return r.author;
        }),
        col('state', tx('État'), function (r) {
          return LINK_STATE[r.state] || r.state;
        }),
        col(
          'expiresAt',
          tx('Expire le'),
          function (r) {
            return r.expiresAt;
          },
          {
            text: function (r) {
              return day(r.expiresAt);
            },
          }
        ),
      ];
    }
    // Whether the address of an account is confirmed (UI-ADMIN-73); unknown while the server has not migration 051.
    function accountState(r) {
      return r.confirmedAt === undefined ? '' : r.confirmedAt ? 'OK' : 'WAIT';
    }
    function accountStatus(r) {
      return { OK: tx('Validé'), WAIT: tx('E-mail à valider') }[accountState(r)] || '';
    }
    // Always filled: an account without a role in a club is a « Particulier », as in the application (js/role-account.js).
    function accountRole(r) {
      var list = r.roles.map(function (x) {
        return (ROLE[x.role] || x.role) + ' · ' + x.club;
      });
      if (r.platform) list.unshift(tx('Administrateur général'));
      return list.join(', ') || tx('Particulier');
    }
    function accountPill(r) {
      var st = accountState(r);
      return st ? '<span class="ad-ps ' + (st === 'OK' ? 'o' : 'w') + '">' + accountStatus(r) + '</span>' : '';
    }
    function accountActions(r) {
      return (
        (accountState(r) === 'WAIT'
          ? '<p class="ad-note">' +
            tx('La personne n’a pas encore ouvert le lien reçu à cette adresse : elle ne peut pas se connecter.') +
            '</p>'
          : '') +
        '<div class="ad-acts"><button class="ad-btn" id="adGrant">' +
        (r.canCreateClub ? tx('Retirer le droit de créer un club') : tx('Autoriser à créer un club')) +
        '</button>' +
        (r.platform
          ? '</div><p class="ad-note">' +
            tx('Compte administrateur de la plateforme : il ne se supprime pas ici.') +
            '</p>'
          : '<button class="ad-btn ghost danger" id="adDelAccount">' + tx('Supprimer le compte…') + '</button></div>') +
        '<p class="ad-err" id="adAccountErr" role="alert"></p>'
      );
    }
    var count = K.plural;
    // The server is asked first what the deletion does; the word SUPPRIMER is typed before the final button.
    function deleteAccount(r) {
      call('admin_account_deletion_preview', { p_user: r.id }).then(function (p) {
        if (p.blockingClubs.length) {
          doc.getElementById('adAccountErr').textContent = tx(
            'Ce compte est le seul administrateur de {clubs} : nommez un autre administrateur, ou supprimez d’abord le club.',
            {
              clubs: p.blockingClubs
                .map(function (c) {
                  return '« ' + c.name + ' »';
                })
                .join(', '),
            }
          );
          return;
        }
        K.formDialog({
          title: tx('Supprimer {email}', { email: r.email }),
          submit: tx('Supprimer définitivement'),
          fields: [
            {
              id: 'word',
              label: tx('Tapez {word} pour confirmer', { word: K.deleteWord() }),
              placeholder: K.deleteWord(),
            },
          ],
          note:
            tx('Sont effacés : le compte, ses rôles, ses abonnements et son espace personnel ({matches}).', {
              matches: count(p.erasedMatches, tx('match'), tx('matchs')),
            }) +
            (p.keptMatches
              ? ' ' +
                tx('Restent au club : {matches}.', {
                  matches: count(p.keptMatches, tx('match saisi'), tx('matchs saisis')),
                })
              : '') +
            ' ' +
            tx('C’est définitif.'),
          check: function (v) {
            return K.isDeleteWord(v.word) ? '' : tx('Tapez {word} pour confirmer.', { word: K.deleteWord() });
          },
          onSubmit: function () {
            return call('admin_delete_account', { p_user: r.id }).then(function () {
              toast(tx('Compte supprimé'));
              state.sel.accounts = null;
              state.platformData.accounts = null;
              render();
            });
          },
        });
      }, fail);
    }
    function loadPlatform(page) {
      var def = PLATFORM[page];
      return soft(call(def.rpc, {})).then(function (rows) {
        state.platformData[page] = rows || [];
        render();
      });
    }
    function platformDetail(page, r) {
      if (!r) return '<div class="ad-ph">' + tx('Choisissez une ligne pour voir le détail.') + '</div>';
      return (
        '<h2>' +
        esc(
          page === 'accounts'
            ? r.email
            : page === 'matches'
              ? (r.title || tx('Match')).replace(/_vs_/, ' – ')
              : r.club || ''
        ) +
        '</h2>' +
        (page === 'requests' ? requestPill(r.state) + requestSteps(r) : '') +
        platformColumns(page)
          .filter(function (c) {
            return !(page === 'requests' && c.key === 'state');
          })
          .map(function (c) {
            var v = c.text ? c.text(r) : c.value(r);
            if (c.key === 'confirmed' && r.confirmedAt) v += ' le ' + day(r.confirmedAt);
            return (
              '<div class="ad-kv"><span class="ad-mut">' +
              esc(c.label) +
              '</span><b>' +
              esc(v == null || v === '' ? '—' : v) +
              '</b></div>'
            );
          })
          .join('') +
        (page === 'requests' ? requestActions(r) : '') +
        (page === 'accounts' ? accountActions(r) : '')
      );
    }
    var REQUEST_TONE = { PENDING: 'w', APPROVED: 'o', REFUSED: 'b' };
    function requestPill(st) {
      return '<span class="ad-ps ' + (REQUEST_TONE[st] || 'w') + '">' + esc(REQUEST_STATE[st] || st) + '</span>';
    }
    // The filter of the list of requests: « En attente » when something waits, else everything (UI-ADMIN-37).
    function requestFilter(rows) {
      var f = state.reqFilter;
      if (!f)
        f = rows.some(function (r) {
          return r.state === 'PENDING';
        })
          ? 'PENDING'
          : 'ALL';
      return f;
    }
    // The filter of the accounts, by the state of their address.
    function accountChips(rows, f) {
      return (
        '<div class="ad-fchips" role="group" aria-label="' +
        tx('Filtrer par statut') +
        '">' +
        [
          ['ALL', tx('Tous')],
          ['WAIT', tx('E-mail à valider')],
          ['OK', tx('Validés')],
        ]
          .map(function (c) {
            var n = rows.filter(function (r) {
              return c[0] === 'ALL' || accountState(r) === c[0];
            }).length;
            return (
              '<button type="button" class="ad-fchip' +
              (f === c[0] ? ' on' : '') +
              '" data-account="' +
              c[0] +
              '" aria-pressed="' +
              (f === c[0]) +
              '">' +
              c[1] +
              ' · ' +
              n +
              '</button>'
            );
          })
          .join('') +
        '</div>'
      );
    }
    function requestChips(rows, f) {
      function n(st) {
        return rows.filter(function (r) {
          return st === 'ALL' || r.state === st;
        }).length;
      }
      return (
        '<div class="ad-fchips" role="group" aria-label="' +
        tx('Filtrer par état') +
        '">' +
        [
          ['PENDING', tx('À confirmer')],
          ['APPROVED', tx('Clubs créés')],
          ['REFUSED', tx('Annulées')],
          ['ALL', tx('Toutes')],
        ]
          .map(function (c) {
            return (
              '<button type="button" class="ad-fchip' +
              (f === c[0] ? ' on' : '') +
              '" data-req="' +
              c[0] +
              '" aria-pressed="' +
              (f === c[0]) +
              '">' +
              c[1] +
              ' · ' +
              n(c[0]) +
              '</button>'
            );
          })
          .join('') +
        '</div>'
      );
    }
    // What happened to a request, as a short track in the detail.
    function requestSteps(r) {
      function step(done, label) {
        return '<li class="' + (done ? 'ok' : '') + '">' + (done ? '✓ ' : '○ ') + label + '</li>';
      }
      return (
        '<ul class="ad-steps">' +
        step(true, tx('Demande reçue')) +
        (r.state === 'REFUSED'
          ? '<li class="no">' + tx('✕ Annulée') + '</li>'
          : step(r.state === 'APPROVED', tx('E-mail confirmé, club créé'))) +
        '</ul>'
      );
    }
    function requestActions(r) {
      if (r.state === 'PENDING')
        return (
          '<p class="ad-note">' +
          tx(
            'Le club est créé quand la personne clique sur le lien reçu à cette adresse. En cas de doute, renvoyez l’e-mail pour qu’elle confirme de nouveau, ou annulez la demande.'
          ) +
          '</p>' +
          '<div class="ad-acts"><button class="ad-btn" id="adResend">' +
          tx('Renvoyer l’e-mail de confirmation') +
          '</button><button class="ad-btn ghost danger" id="adRefuse">' +
          tx('Annuler la demande…') +
          '</button></div>'
        );
      if (r.state === 'REFUSED' && r.reason)
        return '<p class="ad-note">' + tx('Motif : {reason}', { reason: esc(r.reason) }) + '</p>';
      if (r.state === 'APPROVED')
        return (
          '<p class="ad-note">' +
          (r.attached
            ? tx('Club créé : le compte de cette adresse l’administre.')
            : tx(
                'Club créé. Un e-mail avec le lien de création est parti ; dès que la personne l’ouvre, elle administre le club.'
              )) +
          '</p>' +
          (r.attached
            ? ''
            : '<div style="margin-top:10px"><button class="ad-btn sm ghost" id="adResend">' +
              tx('Renvoyer l’e-mail') +
              '</button></div>')
        );
      return '';
    }
    // The e-mail of the approval: the link opens the console on the first step of the club wizard (2026-12-24).
    function sendInvite(r, prefix) {
      var back =
        location.href
          .split('#')[0]
          .split('?')[0]
          .replace(/[^/]*$/, '') + 'admin.html?bienvenue=1';
      return root.VolleyAccount.sendInviteLink(r.email, back).then(function (res) {
        var head = prefix ? prefix + ' ' : '';
        if (res && res.ok) toast(head + tx('E-mail envoyé à {email}', { email: r.email }));
        else
          toast(
            head +
              tx('L’e-mail n’est pas parti ({error}) : réessayez avec « Renvoyer l’e-mail ».', {
                error: (res && res.error) || tx('erreur'),
              }),
            true
          );
        return res;
      });
    }
    function decideRequest(r, approve, reason) {
      state.reqFilter = 'ALL'; // the decided request stays in view with its new state
      return call('admin_decide_club_request', { p_id: r.id, p_approve: approve, p_reason: reason || null }).then(
        function () {
          if (!approve) toast(tx('Demande annulée'));
          state.platformData.requests = null;
          return call('admin_clubs', {})
            .then(function (list) {
              state.clubs = list || state.clubs;
              render();
            })
            .then(function () {
              return approve ? sendInvite(r, tx('Demande validée : club créé.')) : null;
            });
        },
        fail
      );
    }
    function grantClubCreation(r) {
      call('grant_club_creation', { p_user: r.id, p_allowed: !r.canCreateClub }).then(function () {
        toast(r.canCreateClub ? tx('Droit retiré') : tx('Droit accordé'));
        state.platformData.accounts = null;
        render();
      }, fail);
    }
    function renderPlatform(page) {
      var def = PLATFORM[page];
      var rows = state.platformData[page];
      if (!rows) {
        renderShell(headHtml(def.title, tx('Chargement…')));
        loadPlatform(page);
        return;
      }
      rows = rows.map(function (r, i) {
        if (!r.id) r.id = (r.userId || '') + ':' + (r.clubId || '') + ':' + i;
        return r;
      });
      var reqF = page === 'requests' ? requestFilter(rows) : null;
      var accF = page === 'accounts' ? state.accountFilter || 'ALL' : null;
      var shown =
        page === 'requests'
          ? rows.filter(function (r) {
              return reqF === 'ALL' || r.state === reqF;
            })
          : rows.filter(function (r) {
              return !accF || accF === 'ALL' || accountState(r) === accF;
            });
      var o = {
        page: page,
        file: def.file,
        unit: def.unit,
        selected: state.sel[page],
        rows: shown,
        columns: platformColumns(page),
        sort:
          page === 'accounts' ||
          page === 'subscriptions' ||
          page === 'matches' ||
          page === 'links' ||
          page === 'requests'
            ? { key: 'createdAt', dir: 'desc' }
            : null,
        empty: tx('Aucune ligne.'),
      };
      var selRow = rows.filter(function (r) {
        return r.id === state.sel[page];
      })[0];
      var list =
        headHtml(
          def.title,
          page === 'requests'
            ? tx('Demandes de création de club reçues du site')
            : page === 'accounts'
              ? tx('Toute la plateforme')
              : tx('Toute la plateforme · lecture seule'),
          CSV_BTN + '<button class="ad-btn ghost sm" id="adReload">' + tx('↻ Actualiser') + '</button>'
        ) +
        (page === 'requests' ? requestChips(rows, reqF) : '') +
        (page === 'accounts' ? accountChips(rows, accF) : '') +
        '<div class="ad-bar">' +
        searchHtml(page, tx('Rechercher…')) +
        '</div>' +
        listHtml(o);
      renderShell(split(list, platformDetail(page, selRow)));
      all('[data-req]').forEach(function (b) {
        b.onclick = function () {
          state.reqFilter = b.getAttribute('data-req');
          render();
        };
      });
      all('[data-account]').forEach(function (b) {
        b.onclick = function () {
          state.accountFilter = b.getAttribute('data-account');
          render();
        };
      });
      wireList(o, function (id) {
        state.sel[page] = id;
        render();
      });
      doc.getElementById('adReload').onclick = function () {
        state.platformData[page] = null;
        render();
      };
      var refuse = doc.getElementById('adRefuse');
      if (refuse && selRow)
        refuse.onclick = function () {
          K.formDialog({
            title: tx('Annuler la demande'),
            submit: tx('Annuler la demande'),
            fields: [
              { id: 'reason', label: tx('Motif'), optional: true, placeholder: tx('Club déjà présent, doublon…') },
            ],
            note: tx('Le motif reste visible dans la console, pas pour le demandeur.'),
            onSubmit: function (v) {
              return decideRequest(selRow, false, v.reason);
            },
          });
        };
      var resend = doc.getElementById('adResend');
      if (resend && selRow)
        resend.onclick = function () {
          sendInvite(selRow);
        };
      var del = doc.getElementById('adDelAccount');
      if (del && selRow)
        del.onclick = function () {
          deleteAccount(selRow);
        };
      var grant = doc.getElementById('adGrant');
      if (grant && selRow)
        grant.onclick = function () {
          grantClubCreation(selRow);
        };
    }

    // ------------------------------------------------------------------------------------------ health (017)
    // « Santé » (UI-ADMIN-18, variant B): one row per check with its value, threshold and state; a row to look at opens
    // its detail under it. The same alerts fail the nightly check (supabase/health-check.mjs).
    function mb(bytes) {
      return bytes >= 1024 * 1024 * 1024
        ? tx('{n} Go', {
            n: (bytes / 1024 / 1024 / 1024).toLocaleString(K.locale(), {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            }),
          })
        : tx('{n} Mo', { n: Math.round(bytes / 1024 / 1024) });
    }
    function hhmm(iso) {
      var d = new Date(iso);
      return isNaN(d) ? '' : d.toLocaleTimeString(K.locale(), { hour: '2-digit', minute: '2-digit' });
    }
    function matchName(t) {
      return (t || tx('Match')).replace(/_vs_/, ' – ');
    }
    function healthChecks(h) {
      var on = function (code) {
        return h.alerts.indexOf(code) >= 0;
      };
      var rej = h.rejections || { total: 0, lastDay: 0, byCode: [], recent: [] };
      return [
        {
          id: 'DB_SIZE',
          label: tx('Taille de la base'),
          value:
            mb(h.db.bytes) +
            ' / ' +
            mb(h.db.limitBytes) +
            ' (' +
            Math.round((100 * h.db.bytes) / h.db.limitBytes) +
            ' %)',
          limit: tx('80 % du forfait'),
          alert: on('DB_SIZE'),
          detail: [tx('Supprimer de vieux matchs ou passer à un forfait plus grand.')],
        },
        {
          id: 'CLUB_QUOTA',
          label: tx('Clubs proches du quota'),
          value: String(h.clubsNearQuota.length),
          limit: tx('≥ 80 % du quota'),
          alert: on('CLUB_QUOTA'),
          detail: h.clubsNearQuota.map(function (c) {
            return (
              esc(c.club) +
              ' : ' +
              tx('{used} / {quota} matchs ({pct} %)', {
                used: c.used,
                quota: c.quota,
                pct: Math.round((100 * c.used) / c.quota),
              })
            );
          }),
        },
        {
          id: 'NOTIFICATION_STUCK',
          label: tx('Notifications bloquées'),
          value: String(h.stuckNotifications.length),
          limit: tx('en attente depuis 10 min'),
          alert: on('NOTIFICATION_STUCK'),
          detail: h.stuckNotifications.map(function (n) {
            return (
              esc(matchName(n.title)) +
              ' (' +
              esc(n.club) +
              ') : ' +
              tx('en attente depuis {time}', { time: hhmm(n.queuedAt) })
            );
          }),
        },
        {
          id: 'LIVE_SILENT',
          label: tx('Directs sans nouvelles'),
          value: String(h.silentLive.length),
          limit: tx('rien depuis 2 h'),
          alert: on('LIVE_SILENT'),
          detail: h.silentLive.map(function (m) {
            return (
              esc(matchName(m.title)) +
              ' (' +
              esc(m.club) +
              ') : ' +
              tx('dernier point à {time}', { time: hhmm(m.lastEventAt) }) +
              ' · <button class="ad-link" data-go="matches" data-sel="' +
              esc(m.matchId) +
              '">' +
              tx('ouvrir le match ›') +
              '</button>'
            );
          }),
        },
        {
          id: 'SYNC_REJECTED',
          label: tx('Refus de synchro'),
          value: tx('{day} en 24 h · {week} en 7 jours', { day: rej.lastDay, week: rej.total }),
          limit: tx('au moins 1 en 24 h'),
          alert: on('SYNC_REJECTED'),
          detail: rej.byCode.length
            ? [
                rej.byCode
                  .map(function (b) {
                    return b.n + ' × ' + esc(b.code);
                  })
                  .join(' · '),
              ].concat(
                rej.recent.slice(0, 5).map(function (r) {
                  return (
                    esc(r.code) +
                    ' · ' +
                    esc(r.title ? matchName(r.title) : tx('match non créé')) +
                    (r.club ? ' (' + esc(r.club) + ')' : '') +
                    ' · ' +
                    day(r.at) +
                    ' ' +
                    hhmm(r.at)
                  );
                })
              )
            : [],
        },
      ];
    }
    function renderHealth() {
      var h = state.platformData.health;
      if (!h) {
        renderShell(headHtml(tx('Santé du service'), tx('Chargement…')));
        loadHealth();
        return;
      }
      if (h.unavailable) {
        renderShell(
          headHtml(
            tx('Santé du service'),
            tx('Rapport indisponible : le serveur ne répond pas ou n’a pas la migration 017.'),
            '<button class="ad-btn ghost sm" id="adReload">' + tx('↻ Actualiser') + '</button>'
          )
        );
        doc.getElementById('adReload').onclick = function () {
          state.platformData.health = null;
          render();
        };
        return;
      }
      var checks = healthChecks(h);
      var rows = checks
        .map(function (c) {
          return (
            '<tr data-check="' +
            c.id +
            '"><td>' +
            c.label +
            '</td><td>' +
            c.value +
            '</td><td class="ad-mut">' +
            c.limit +
            '</td><td><span class="ad-state ' +
            (c.alert ? 'warn">' + tx('À REGARDER') : 'ok">OK') +
            '</span></td></tr>' +
            (c.alert && c.detail.length
              ? '<tr class="ad-hdet"><td colspan="4">' + c.detail.join('<br>') + '</td></tr>'
              : '')
          );
        })
        .join('');
      var a = h.activity || {};
      var n = h.alerts.length;
      renderShell(
        headHtml(
          tx('Santé du service'),
          tx('Contrôlé à {time}', { time: hhmm(h.checkedAt) }) +
            ' · ' +
            (n
              ? n > 1
                ? tx('{n} points à regarder', { n: n })
                : tx('{n} point à regarder', { n: n })
              : tx('rien à signaler')) +
            ' · ' +
            tx('le contrôle de nuit envoie un e-mail quand un seuil est franchi'),
          '<button class="ad-btn ghost sm" id="adReload">' + tx('↻ Actualiser') + '</button>'
        ) +
          '<div class="ad-box ad-health"><table><thead><tr><th>' +
          tx('Contrôle') +
          '</th><th>' +
          tx('Valeur') +
          '</th><th>' +
          tx('Seuil') +
          '</th><th>' +
          tx('État') +
          '</th></tr></thead><tbody>' +
          rows +
          '</tbody></table></div>' +
          '<p class="ad-mut ad-hfoot">' +
          tx('Points reçus (24 h) : {events} · notifications envoyées (7 j) : {sent} · en direct : {live}', {
            events: a.events24h || 0,
            sent: a.notificationsSent7d || 0,
            live: a.live || 0,
          }) +
          '</p>'
      );
      doc.getElementById('adReload').onclick = function () {
        state.platformData.health = null;
        render();
      };
    }
    function loadHealth() {
      return soft(call('admin_health', {})).then(function (h) {
        state.platformData.health = h || { alerts: [], unavailable: true };
        if (state.page === 'health') render();
        else if (state.platform) render();
      });
    }

    // ---------------------------------------------------------------------------------- statistics (UI-ADMIN-49)
    var STATS = [
      { key: 'clubs', label: tx('clubs'), title: tx('Clubs') },
      { key: 'players', label: tx('joueurs'), title: tx('Joueurs') },
      { key: 'accounts', label: tx('comptes'), title: tx('Comptes') },
      { key: 'matches', label: tx('matchs'), title: tx('Matchs') },
    ];
    var STATS_DAYS = [7, 30, 90];
    function statsDay(iso, long) {
      var p = String(iso).split('-');
      return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(K.locale(), {
        day: 'numeric',
        month: long ? 'long' : 'short',
      });
    }
    // A round step for the four grid lines: 1, 2 or 5 times a power of ten.
    function statsStep(top) {
      var raw = Math.max(1, top / 4),
        p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
      var m = raw / p;
      return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
    }
    // The total day after day as one line (one series, one axis), with a dot on today, drawn at the width of its box
    // so the letters keep their size; the hover layer is wired after.
    function statsChart(days, vals, w) {
      var h = 240,
        pl = 40,
        pr = 12,
        pt = 10,
        pb = 26,
        n = vals.length;
      var top = Math.max.apply(null, vals.concat([1]));
      var step = statsStep(top);
      top = step * 4;
      function x(i) {
        return pl + ((w - pl - pr) * i) / Math.max(1, n - 1);
      }
      function y(v) {
        return pt + (h - pt - pb) * (1 - v / top);
      }
      var grid = '';
      for (var k = 0; k <= 4; k++) {
        grid +=
          '<line x1="' +
          pl +
          '" x2="' +
          (w - pr) +
          '" y1="' +
          y(step * k) +
          '" y2="' +
          y(step * k) +
          '" class="ad-sgrid"/><text x="' +
          (pl - 8) +
          '" y="' +
          (y(step * k) + 4) +
          '" text-anchor="end">' +
          step * k +
          '</text>';
      }
      [0, Math.floor((n - 1) / 2), n - 1].forEach(function (i, j) {
        grid +=
          '<text x="' +
          x(i) +
          '" y="' +
          (h - 6) +
          '" text-anchor="' +
          ['start', 'middle', 'end'][j] +
          '">' +
          statsDay(days[i]) +
          '</text>';
      });
      var path = vals
        .map(function (v, i) {
          return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1);
        })
        .join('');
      return (
        '<svg viewBox="0 0 ' +
        w +
        ' ' +
        h +
        '" id="adStatsSvg" role="img" aria-label="' +
        tx('Total jour après jour') +
        '">' +
        grid +
        '<path d="' +
        path +
        '" class="ad-sline"/><circle cx="' +
        x(n - 1) +
        '" cy="' +
        y(vals[n - 1]) +
        '" r="4" class="ad-sdot"/><line class="ad-scross" y1="' +
        pt +
        '" y2="' +
        (h - pb) +
        '" visibility="hidden"/><circle class="ad-sdot ad-shover" r="4" visibility="hidden"/><rect x="' +
        pl +
        '" y="0" width="' +
        (w - pl - pr) +
        '" height="' +
        h +
        '" class="ad-shit"/></svg><div class="ad-stip" id="adStatsTip" hidden></div>'
      );
    }
    function wireStatsHover(days, vals, w) {
      var svg = doc.getElementById('adStatsSvg');
      if (!svg) return;
      var box = svg.parentNode,
        tip = doc.getElementById('adStatsTip'),
        cross = svg.querySelector('.ad-scross'),
        dot = svg.querySelector('.ad-shover'),
        hit = svg.querySelector('.ad-shit'),
        n = vals.length,
        pl = 40,
        span = w - 40 - 12;
      var top = statsStep(Math.max.apply(null, vals.concat([1]))) * 4;
      hit.addEventListener('mousemove', function (e) {
        var r = svg.getBoundingClientRect();
        var sx = ((e.clientX - r.left) * w) / r.width;
        var i = Math.max(0, Math.min(n - 1, Math.round(((sx - pl) / span) * (n - 1))));
        var cx = pl + (span * i) / Math.max(1, n - 1),
          cy = 10 + 204 * (1 - vals[i] / top);
        cross.setAttribute('x1', cx);
        cross.setAttribute('x2', cx);
        cross.setAttribute('visibility', 'visible');
        dot.setAttribute('cx', cx);
        dot.setAttribute('cy', cy);
        dot.setAttribute('visibility', 'visible');
        tip.textContent = statsDay(days[i], true) + ' : ' + vals[i];
        tip.hidden = false;
        var b = box.getBoundingClientRect();
        tip.style.left = Math.min(e.clientX - b.left + 12, b.width - 150) + 'px';
        tip.style.top = e.clientY - b.top - 34 + 'px';
      });
      hit.addEventListener('mouseleave', function () {
        tip.hidden = true;
        cross.setAttribute('visibility', 'hidden');
        dot.setAttribute('visibility', 'hidden');
      });
    }
    function renderStats() {
      var days = state.statsDays || 30;
      var key = state.statsKey || 'clubs';
      var cache = state.platformData.stats || {};
      var st = cache[days];
      var seg =
        '<div class="ad-seg ad-sseg" role="radiogroup" aria-label="' +
        tx('Période') +
        '" id="adStatsDays">' +
        STATS_DAYS.map(function (d) {
          return (
            '<button role="radio" data-days="' +
            d +
            '" aria-checked="' +
            (d === days) +
            '">' +
            tx('{n} jours', { n: d }) +
            '</button>'
          );
        }).join('') +
        '</div>';
      if (!st) {
        renderShell(headHtml(tx('Statistiques'), tx('Toute la plateforme · chargement…')) + seg);
        wireStatsDays();
        soft(call('admin_platform_stats', { p_days: days })).then(function (r) {
          cache[days] = r || { unavailable: true };
          state.platformData.stats = cache;
          if (state.page === 'stats') render();
        });
        return;
      }
      if (st.unavailable || !st.days) {
        renderShell(
          headHtml(
            tx('Statistiques'),
            tx('Statistiques indisponibles : le serveur ne répond pas ou n’a pas la migration 039.')
          ) + seg
        );
        wireStatsDays();
        return;
      }
      var def = STATS.filter(function (m) {
        return m.key === key;
      })[0];
      var tiles = STATS.map(function (m) {
        var v = st[m.key] || [];
        var now = v[v.length - 1] || 0;
        var gain = now - (v[0] || 0);
        return (
          '<button class="ad-tile ad-stile' +
          (m.key === key ? ' sel' : '') +
          '" data-stat="' +
          m.key +
          '" aria-pressed="' +
          (m.key === key) +
          '"><span>' +
          m.label +
          ' · <em>' +
          tx('+{gain} en {days} j', { gain: gain, days: days }) +
          '</em></span><b>' +
          now +
          '</b></button>'
        );
      }).join('');
      // The first value is the day before the period: it only gives the gain, the curve starts the day after.
      var shownDays = st.days.slice(1),
        shownVals = (st[key] || []).slice(1);
      var rows = shownDays
        .map(function (d, i) {
          return '<tr><td>' + statsDay(d, true) + '</td><td>' + shownVals[i] + '</td></tr>';
        })
        .reverse()
        .join('');
      renderShell(
        headHtml(tx('Statistiques'), tx('Toute la plateforme · comptés d’après leur date de création')) +
          seg +
          '<div class="ad-tiles ad-stiles">' +
          tiles +
          '</div><div class="ad-box ad-schart" id="adStatsChart"><h3>' +
          tx('{title} : total jour après jour', { title: def.title }) +
          '</h3>' +
          '<div id="adStatsPlot"></div>' +
          '<details class="ad-stable"><summary>' +
          tx('Voir les chiffres') +
          '</summary><table><thead><tr><th>' +
          tx('Jour') +
          '</th><th>' +
          def.title +
          '</th></tr></thead><tbody>' +
          rows +
          '</tbody></table></details></div>'
      );
      wireStatsDays();
      all('[data-stat]').forEach(function (b) {
        b.onclick = function () {
          state.statsKey = b.getAttribute('data-stat');
          render();
        };
      });
      var plot = doc.getElementById('adStatsPlot');
      var pw = Math.max(280, Math.round(plot.clientWidth || 760));
      plot.innerHTML = statsChart(shownDays, shownVals, pw);
      wireStatsHover(shownDays, shownVals, pw);
    }
    function wireStatsDays() {
      all('#adStatsDays [data-days]').forEach(function (b) {
        b.onclick = function () {
          state.statsDays = +b.getAttribute('data-days');
          render();
        };
      });
    }

    K.PLATFORM = PLATFORM;
    K.loadHealth = loadHealth;
    K.loadPlatform = loadPlatform;
    K.renderHealth = renderHealth;
    K.renderPlatform = renderPlatform;
    K.renderStats = renderStats;
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
