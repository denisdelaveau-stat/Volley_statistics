/* VollEYes administration (UI-ADMIN): the page « Staff » (members, invitations) and the page « Abonnés » (followers).
 * Page code of the console, moved out of js/admin.js (audit lot E). admin.html loads it before js/admin.js, which
 * installs it with its kernel K: the state of the page, the calls to the server and the helpers shared by every
 * page. A name of another page is read on K when it is called; the names other files read are put on K at the end.
 * Spec: docs/specs/UI-ADMIN.md. */
(function (scope) {
  'use strict';
  (scope.VolleyAdminPages = scope.VolleyAdminPages || []).push(function (K) {
    var tx = K.tx; // the texts in French, translated (js/admin-i18n.js)
    var all = K.all,
      call = K.call,
      day = K.day,
      doc = K.doc,
      errorText = K.errorText,
      esc = K.esc,
      fail = K.fail,
      headHtml = K.headHtml,
      nameKey = K.nameKey,
      plural = K.plural,
      render = K.render,
      renderShell = K.renderShell,
      root = K.root,
      state = K.state,
      teamById = K.teamById,
      toast = K.toast;

    // ------------------------------------------------------------------------------------------ members (UI-ADMIN-46)
    // Variant A (product owner, 2026-12-25): the members of the club with their role, changed on the spot; the pending
    // invitations; « + Inviter un coach ou un marqueur » makes a single-use link (7 days) to give to the person, who opens
    // rejoindre.html (UI-ADMIN-47). The role ADMIN is never given by a link.
    var ROLE_LABEL = { ADMIN: tx('Administrateur'), COACH: tx('Coach'), SCORER: tx('Marqueur') };
    function membersOf() {
      return state.members && state.members.club === state.clubId ? state.members : null;
    }
    function membersCount() {
      var m = membersOf();
      return m && m.data ? m.data.members.length : null;
    }
    function loadMembers() {
      var club = state.clubId;
      if (!club) return Promise.resolve();
      return call('admin_club_members', { p_club: club }).then(
        function (data) {
          if (club !== state.clubId) return;
          state.members = { club: club, data: data || { members: [], invitations: [] } };
          if (state.page === 'members' || state.page === 'overview') render();
        },
        function () {
          if (club !== state.clubId) return;
          state.members = { club: club, error: true };
          if (state.page === 'members') render();
        }
      );
    }
    function inviteUrl(token) {
      return (
        root.location.href
          .split('#')[0]
          .split('?')[0]
          .replace(/[^/]*$/, '') +
        'rejoindre.html?invite=' +
        token
      );
    }
    // One list for the staff and the pending invitations (variant B, UI-ADMIN-57): the name (else the address), the
    // address below, the role, the state, the actions.
    function fullName(x) {
      return [x.first_name, x.last_name].filter(Boolean).join(' ');
    }
    // The crown that marks the main administrator of the club (UI-ADMIN-63).
    var CROWN =
      '<svg class="ad-crown" viewBox="0 0 24 24" role="img" aria-label="' +
      tx('Administrateur principal') +
      '"><title>' +
      tx('Administrateur principal') +
      '</title><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5L3 8zm2.4 12h13.2v2H5.4v-2z"/></svg>';
    function personCell(x, me, owner) {
      var name = fullName(x);
      return (
        '<td class="ad-person"><b>' +
        esc(name || x.email || '') +
        '</b>' +
        (owner ? ' ' + CROWN : '') +
        (me ? ' <span class="ad-mut">' + tx('· vous') + '</span>' : '') +
        (name && x.email ? '<span class="ad-mut ad-email">' + esc(x.email) + '</span>' : '') +
        (me && !name ? ' <button class="ad-btn ghost sm" id="adMyName">' + tx('Indiquer mon nom') + '</button>' : '') +
        '</td>'
      );
    }
    // The teams of a coach or a scorer (UI-ADMIN-60): he sees and manages only them; an administrator sees every team.
    function teamNames(ids) {
      var d = state.data;
      return (ids || [])
        .map(function (id) {
          var t = d ? teamById(d, id) : null;
          return t ? t.name : '';
        })
        .filter(Boolean);
    }
    function teamsCell(x, editable) {
      var body;
      if (x.role === 'ADMIN') body = '<span class="ad-mut">' + tx('Toutes') + '</span>';
      else {
        var names = teamNames(x.teams);
        body = names.length
          ? names
              .map(function (n) {
                return '<span class="ad-team">' + esc(n) + '</span>';
              })
              .join('')
          : '<span class="ad-noteam">' + tx('Aucune équipe : ne voit rien') + '</span>';
        if (editable)
          body +=
            ' <button class="ad-btn ghost sm" data-member-teams="' +
            esc(x.user_id) +
            '" aria-label="' +
            tx('Modifier les équipes de {name}', { name: esc(fullName(x) || x.email) }) +
            '">' +
            tx('Modifier') +
            '</button>';
      }
      return '<td class="ad-teams">' + body + '</td>';
    }
    function teamChecks(selected) {
      return ((state.data && state.data.teams) || []).map(function (t) {
        return { value: t.id, label: t.name, checked: (selected || []).indexOf(t.id) >= 0 };
      });
    }
    function memberRow(m) {
      var role = m.owner
        ? '<span class="ad-pill ad-owner">' + esc(tx('{role} principal', { role: ROLE_LABEL.ADMIN })) + '</span>'
        : m.me
          ? '<span class="ad-pill">' + esc(ROLE_LABEL[m.role] || m.role) + '</span>'
          : '<select class="ad-in sm" data-member-role="' +
            esc(m.user_id) +
            '" aria-label="' +
            tx('Rôle de {name}', { name: esc(fullName(m) || m.email) }) +
            '">' +
            ['ADMIN', 'COACH', 'SCORER']
              .map(function (r) {
                return (
                  '<option value="' + r + '"' + (r === m.role ? ' selected' : '') + '>' + ROLE_LABEL[r] + '</option>'
                );
              })
              .join('') +
            '</select>';
      return (
        '<tr>' +
        personCell(m, m.me, m.owner) +
        '<td>' +
        role +
        '</td>' +
        teamsCell(m, !m.me) +
        '<td class="ad-mut">' +
        tx('depuis le {date}', { date: esc(day(m.since)) }) +
        '</td><td class="ad-r">' +
        (m.me
          ? m.owner
            ? '<button class="ad-btn ghost sm" id="adTransfer">' + tx('Transmettre…') + '</button>'
            : '<button class="ad-btn ghost sm danger" id="adLeave">' + tx('Quitter le club') + '</button>'
          : m.owner
            ? ''
            : '<button class="ad-btn ghost sm danger" data-member-remove="' +
              esc(m.user_id) +
              '">' +
              tx('Retirer') +
              '</button>') +
        '</td></tr>'
      );
    }
    // The invitations waiting for an answer, and those the person refused (migration 047).
    function waiting(d) {
      return d.invitations.filter(function (i) {
        return !i.declined_at;
      });
    }
    function refused(d) {
      return d.invitations.filter(function (i) {
        return !!i.declined_at;
      });
    }
    // The staff by role (product owner 2026-12-27): Administrateurs (the main administrator first), Coachs, Marqueurs; in each
    // section the members by name, then the invitations of that role.
    var STAFF_SECTIONS = [
      ['ADMIN', tx('Administrateurs')],
      ['COACH', tx('Coachs')],
      ['SCORER', tx('Marqueurs')],
    ];
    function staffSections(d) {
      return STAFF_SECTIONS.map(function (sec) {
        var people = d.members
          .filter(function (x) {
            return x.role === sec[0];
          })
          .sort(function (a, b) {
            if (!!a.owner !== !!b.owner) return a.owner ? -1 : 1;
            return nameKey(fullName(a) || a.email).localeCompare(nameKey(fullName(b) || b.email));
          });
        var inv = d.invitations.filter(function (i) {
          return i.role === sec[0];
        });
        if (!people.length && !inv.length) return '';
        return (
          '<tr class="ad-sec"><td colspan="5">' +
          sec[1] +
          ' <span class="ad-mut">' +
          (people.length + inv.length) +
          '</span></td></tr>' +
          people.map(memberRow).join('') +
          inv.map(inviteRow).join('')
        );
      }).join('');
    }
    function inviteRow(i) {
      return (
        '<tr class="ad-pending">' +
        personCell(i, false) +
        '<td><span class="ad-pill">' +
        esc(ROLE_LABEL[i.role] || i.role) +
        '</span></td>' +
        teamsCell(i, false) +
        '<td>' +
        (i.declined_at
          ? '<span class="ad-pill ad-refused">' +
            tx('Refusée') +
            '</span> <span class="ad-mut">' +
            tx('le {date}', { date: esc(day(i.declined_at)) }) +
            '</span>'
          : '<span class="ad-pill ad-wait">' +
            tx('En attente') +
            '</span> <span class="ad-mut">' +
            tx('expire le {date}', { date: esc(day(i.expires_at)) }) +
            '</span>') +
        '</td><td class="ad-r">' +
        (i.email
          ? '<button class="ad-btn ghost sm" data-invite-resend="' + esc(i.id) + '">' + tx('Renvoyer') + '</button> '
          : '') +
        '<button class="ad-btn ghost sm" data-invite-revoke="' +
        esc(i.id) +
        '">' +
        tx('Annuler') +
        '</button></td></tr>'
      );
    }
    // The main administrator (UI-ADMIN-63): the offer waiting for an answer, or the club without one.
    function transferBanner(d) {
      var by = {};
      d.members.forEach(function (x) {
        by[x.user_id] = fullName(x) || x.email;
      });
      var meM = d.members.filter(function (x) {
        return x.me;
      })[0];
      var t = d.transfer;
      if (t && t.to_me)
        return (
          '<div class="ad-card ad-transfer" id="adTransferBox"><p>' +
          tx(
            '{name} vous propose de devenir administrateur principal du club : la responsabilité du club, de son staff et de sa suppression.',
            { name: '<b>' + esc(by[t.from] || tx('L’administrateur principal')) + '</b>' }
          ) +
          '</p><div class="ad-bar"><button class="ad-btn" id="adTransferYes">' +
          tx('Accepter') +
          '</button><button class="ad-btn ghost" id="adTransferNo">' +
          tx('Refuser') +
          '</button></div></div>'
        );
      if (t && meM && meM.owner)
        return (
          '<div class="ad-card ad-transfer" id="adTransferBox"><p>' +
          tx(
            'Vous avez proposé la responsabilité d’administrateur principal à {name}. Elle ne change qu’une fois acceptée.',
            {
              name: '<b>' + esc(by[t.to] || '') + '</b>',
            }
          ) +
          '</p><div class="ad-bar"><button class="ad-btn ghost" id="adTransferNo">' +
          tx('Annuler la proposition') +
          '</button></div></div>'
        );
      if (!d.owner_id)
        return (
          '<div class="ad-card ad-transfer" id="adTransferBox"><p>' +
          tx('Ce club n’a plus d’administrateur principal.') +
          '</p><div class="ad-bar"><button class="ad-btn" id="adClaim">' +
          tx('Devenir administrateur principal') +
          '</button></div></div>'
        );
      return '';
    }
    function transferActions(d) {
      function reload() {
        return loadMembers();
      }
      var yes = doc.getElementById('adTransferYes');
      if (yes)
        yes.onclick = function () {
          call('accept_club_transfer', { p_club: state.clubId }).then(function () {
            toast(tx('Vous êtes l’administrateur principal'));
            return reload();
          }, fail);
        };
      var no = doc.getElementById('adTransferNo');
      if (no)
        no.onclick = function () {
          call('cancel_club_transfer', { p_club: state.clubId }).then(reload, fail);
        };
      var claim = doc.getElementById('adClaim');
      if (claim)
        claim.onclick = function () {
          call('claim_club_owner', { p_club: state.clubId }).then(reload, fail);
        };
      var tr = doc.getElementById('adTransfer');
      if (tr)
        tr.onclick = function () {
          var admins = d.members.filter(function (x) {
            return x.role === 'ADMIN' && !x.me;
          });
          if (!admins.length)
            return K.formDialog({
              title: tx('Transmettre la responsabilité'),
              submit: tx('Compris'),
              fields: [],
              note: tx(
                'Nommez d’abord un autre administrateur : changez le rôle d’une personne du staff en « Administrateur », puis revenez ici.'
              ),
              onSubmit: function () {
                return Promise.resolve();
              },
            });
          K.formDialog({
            title: tx('Transmettre la responsabilité'),
            submit: tx('Proposer'),
            fields: [
              {
                id: 'to',
                label: tx('Nouvel administrateur principal'),
                options: admins.map(function (x) {
                  return { value: x.user_id, label: fullName(x) || x.email };
                }),
              },
            ],
            note: tx(
              'Cette personne doit accepter. Tant qu’elle n’a pas accepté, vous restez administrateur principal. Ensuite vous restez administrateur, ou vous quittez le club.'
            ),
            onSubmit: function (v) {
              return call('propose_club_transfer', { p_club: state.clubId, p_to: v.to }).then(function () {
                toast(tx('Proposition envoyée'));
                return reload();
              });
            },
          });
        };
      var lv = doc.getElementById('adLeave');
      if (lv)
        lv.onclick = function () {
          K.formDialog({
            title: tx('Quitter le club'),
            submit: tx('Quitter le club'),
            fields: [],
            note: tx(
              'Vous ne ferez plus partie du staff de ce club. Votre compte et les matchs que vous avez enregistrés restent.'
            ),
            onSubmit: function () {
              return call('leave_staff', { p_club: state.clubId }).then(function () {
                root.location.href = 'admin.html';
              });
            },
          });
        };
    }
    // The people who follow the club (product owner 2026-12-27, migration 048): name, e-mail, what they follow.
    function followersOf() {
      return state.followers && state.followers.club === state.clubId ? state.followers : null;
    }
    function loadFollowers() {
      var club = state.clubId;
      if (!club) return Promise.resolve();
      state.followers = { club: club, loading: true };
      return call('admin_club_followers', { p_club: club }).then(
        function (rows) {
          if (club !== state.clubId) return;
          state.followers = { club: club, rows: rows || [] };
          if (state.page === 'followers') render();
        },
        function () {
          if (club !== state.clubId) return;
          state.followers = { club: club, error: true };
          if (state.page === 'followers') render();
        }
      );
    }
    function followersCount() {
      var f = followersOf();
      return f && f.rows ? f.rows.length : null;
    }
    // The page « Abonnés » (product owner 2026-12-28): the people who follow the club, apart from the Staff.
    function followersBody() {
      var f = followersOf();
      if (!f) {
        loadFollowers();
        return '<div class="ad-card ad-ph">' + tx('Chargement…') + '</div>';
      }
      if (f.loading) return '<div class="ad-card ad-ph">' + tx('Chargement…') + '</div>';
      if (f.error)
        return '<div class="ad-card"><p class="ad-note">' + tx('Réservé aux administrateurs du club.') + '</p></div>';
      return (
        '<div class="ad-card ad-members ad-followers" id="adFollowers"><h2>' +
        tx('Abonnés') +
        ' · ' +
        f.rows.length +
        '</h2><table><thead><tr><th>' +
        tx('Nom') +
        '</th><th>' +
        tx('Adresse e-mail') +
        '</th><th>' +
        tx('Suit') +
        '</th><th>' +
        tx('Depuis') +
        '</th></tr></thead><tbody>' +
        (f.rows.length
          ? f.rows
              .map(function (x) {
                return (
                  '<tr class="ad-fol"><td>' +
                  esc(x.name || '—') +
                  '</td><td class="ad-mut">' +
                  esc(x.email || '') +
                  '</td><td>' +
                  (x.all_teams ? tx('Tout le club') : esc((x.teams || []).join(', ') || '—')) +
                  '</td><td class="ad-mut">' +
                  esc(day(x.since)) +
                  '</td></tr>'
                );
              })
              .join('')
          : '<tr><td colspan="4" class="ad-mut">' + tx('Personne ne suit encore le club.') + '</td></tr>') +
        '</tbody></table></div>'
      );
    }
    function renderFollowers() {
      var f = followersOf();
      renderShell(
        headHtml(
          tx('Abonnés'),
          f && f.rows
            ? plural(f.rows.length, tx('personne suit le club'), tx('personnes suivent le club'))
            : tx('Les personnes qui suivent le club ou ses équipes.'),
          ''
        ) + followersBody()
      );
    }
    function renderMembers() {
      var m = membersOf();
      if (!m) loadMembers();
      var body;
      if (!m) body = '<div class="ad-card ad-ph">' + tx('Chargement…') + '</div>';
      else if (m.error)
        body = '<div class="ad-card"><p class="ad-note">' + tx('Réservé aux administrateurs du club.') + '</p></div>';
      else {
        body =
          transferBanner(m.data) +
          '<div class="ad-card ad-members"><table><thead><tr><th>' +
          tx('Personne') +
          '</th><th>' +
          tx('Rôle') +
          '</th><th>' +
          tx('Équipes') +
          '</th><th>' +
          tx('État') +
          '</th><th></th></tr></thead><tbody>' +
          staffSections(m.data) +
          '</tbody></table></div>';
      }
      renderShell(
        headHtml(
          tx('Effectif'),
          m && m.data
            ? plural(m.data.members.length, tx('membre'), tx('membres')) +
                (waiting(m.data).length
                  ? ' · ' + plural(waiting(m.data).length, tx('invitation en attente'), tx('invitations en attente'))
                  : '') +
                (refused(m.data).length ? ' · ' + plural(refused(m.data).length, tx('refusée'), tx('refusées')) : '')
            : tx('Les personnes qui gèrent le club avec vous, et leur rôle.'),
          m && m.data ? '<button class="ad-btn sm" id="adInvite">' + tx('+ Inviter une personne') + '</button>' : ''
        ) + body
      );
      var invite = doc.getElementById('adInvite');
      if (invite) invite.onclick = inviteMember;
      if (m && m.data) transferActions(m.data);
      var myName = doc.getElementById('adMyName');
      if (myName)
        myName.onclick = function () {
          var me = m.data.members.filter(function (x) {
            return x.me;
          })[0];
          K.formDialog({
            title: tx('Votre nom dans le staff'),
            submit: tx('Enregistrer'),
            fields: [
              { id: 'first', label: tx('Prénom') },
              { id: 'last', label: tx('Nom') },
            ],
            check: function (v) {
              return v.first && v.last ? '' : tx('Le prénom et le nom sont demandés.');
            },
            onSubmit: function (v) {
              return call('set_member_name', {
                p_club: state.clubId,
                p_user: me.user_id,
                p_first_name: v.first,
                p_last_name: v.last,
              }).then(function () {
                toast(tx('Nom enregistré'));
                return loadMembers();
              });
            },
          });
        };
      all('[data-invite-resend]').forEach(function (b) {
        b.onclick = function () {
          call('renew_staff_invitation', { p_id: b.getAttribute('data-invite-resend') }).then(function (r) {
            return sendStaffMail(r.email, r.token).then(function (res) {
              toast(res.ok ? tx('E-mail renvoyé à {email}', { email: r.email }) : mailError(res), !res.ok);
              return loadMembers();
            });
          }, fail);
        };
      });
      all('[data-member-teams]').forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-member-teams');
          var who =
            m.data.members.filter(function (x) {
              return x.user_id === id;
            })[0] || {};
          K.formDialog({
            title: tx('Équipes de {name}', { name: fullName(who) || who.email || '' }),
            submit: tx('Enregistrer'),
            fields: [
              {
                id: 'teams',
                label: tx('Équipes confiées'),
                checks: teamChecks(who.teams),
                empty: tx('Le club n’a pas encore d’équipe.'),
              },
            ],
            note: tx('Cette personne ne verra et ne gérera que ces équipes, et les joueurs qui n’ont pas d’équipe.'),
            onSubmit: function (v) {
              return call('set_staff_teams', { p_club: state.clubId, p_user: id, p_teams: v.teams }).then(function () {
                toast(tx('Équipes enregistrées'));
                return loadMembers();
              });
            },
          });
        };
      });
      all('[data-member-role]').forEach(function (sel) {
        sel.onchange = function () {
          call('set_member', {
            p_club: state.clubId,
            p_user: sel.getAttribute('data-member-role'),
            p_role: sel.value,
          }).then(
            function () {
              toast(tx('Rôle changé'));
              return loadMembers();
            },
            function (e) {
              toast(errorText(e), true);
              return loadMembers();
            }
          );
        };
      });
      all('[data-member-remove]').forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-member-remove');
          var who =
            m.data.members.filter(function (x) {
              return x.user_id === id;
            })[0] || {};
          who = fullName(who) || who.email;
          K.formDialog({
            title: tx('Retirer du club'),
            submit: tx('Retirer'),
            fields: [],
            note: tx('« {name} » ne fera plus partie du club. Son compte et ses matchs déjà enregistrés restent.', {
              name: who || '',
            }),
            onSubmit: function () {
              return call('remove_member', { p_club: state.clubId, p_user: id }).then(function () {
                toast(tx('Membre retiré'));
                return loadMembers();
              });
            },
          });
        };
      });
      all('[data-invite-revoke]').forEach(function (b) {
        b.onclick = function () {
          call('revoke_invitation', { p_id: b.getAttribute('data-invite-revoke') }).then(function () {
            toast(tx('Invitation annulée'));
            return loadMembers();
          }, fail);
        };
      });
    }
    var EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
    // The e-mail of the invitation: a sign-in link to the address, which opens rejoindre.html?invite=<token> signed in
    // (implicit flow, any device); the page then accepts the invitation by itself (UI-ADMIN-58).
    function sendStaffMail(email, token) {
      var acc = root.VolleyAccount;
      if (!acc || !acc.sendInviteLink) return Promise.resolve({ ok: false, error: 'NOT_CONFIGURED' });
      return acc.sendInviteLink(email, inviteUrl(token)).then(function (r) {
        return r || { ok: false };
      });
    }
    function mailError(res) {
      return /rate|limit|seconds/i.test(String((res && res.error) || ''))
        ? tx('Trop d’e-mails envoyés pour l’instant : réessayez dans quelques minutes avec « Renvoyer ».')
        : tx('L’e-mail n’est pas parti : réessayez avec « Renvoyer » dans la liste.');
    }
    // « + Inviter une personne » (UI-ADMIN-58): first name, last name, address and role; the invitation is accepted only
    // by an account with that address.
    function inviteMember() {
      K.formDialog({
        title: tx('Inviter une personne'),
        submit: tx('Envoyer l’invitation'),
        fields: [
          { id: 'first', label: tx('Prénom'), half: true },
          { id: 'last', label: tx('Nom'), half: true },
          { id: 'email', label: tx('Adresse e-mail'), placeholder: tx('prenom.nom@exemple.fr') },
          {
            id: 'role',
            label: tx('Rôle'),
            options: [
              { value: 'COACH', label: tx('Coach : équipes, numéros et postes') },
              { value: 'SCORER', label: tx('Marqueur : consultation') },
              { value: 'ADMIN', label: tx('Administrateur : accès à tout') },
            ],
          },
          {
            id: 'teams',
            label: tx('Équipes confiées'),
            checks: teamChecks([]),
            empty: tx('Le club n’a pas encore d’équipe : vous les confierez ensuite.'),
            hint: tx('Un coach ou un marqueur ne voit que ces équipes.'),
          },
        ],
        note: tx(
          'Elle reçoit un e-mail pour rejoindre le staff. Le lien est valable 7 jours et ne sert qu’avec cette adresse.'
        ),
        onRender: function (form) {
          // The teams are asked for a coach or a scorer only (UI-ADMIN-60).
          var role = form.elements.role;
          var group = form.querySelector('#adF_teams');
          function sync() {
            var admin = role.value === 'ADMIN';
            group.hidden = admin;
            form.querySelector('#adF_teams_l').hidden = admin;
            if (group.nextElementSibling && group.nextElementSibling.classList.contains('ad-note'))
              group.nextElementSibling.hidden = admin;
          }
          role.onchange = sync;
          sync();
        },
        check: function (v) {
          if (!v.first || !v.last) return tx('Le prénom et le nom sont demandés.');
          if (!EMAIL_RE.test(v.email)) return tx('Adresse e-mail non valide.');
          return '';
        },
        onSubmit: function (v) {
          return call('create_staff_invitation', {
            p_club: state.clubId,
            p_role: v.role,
            p_first_name: v.first,
            p_last_name: v.last,
            p_email: v.email,
            p_teams: v.role === 'ADMIN' ? [] : v.teams,
          }).then(function (r) {
            loadMembers();
            return sendStaffMail(v.email.toLowerCase(), r.token).then(function (res) {
              if (res && res.ok) toast(tx('Invitation envoyée à {email}', { email: v.email.toLowerCase() }));
              else toast(mailError(res), true);
            });
          });
        },
      });
    }

    K.loadMembers = loadMembers;
    K.membersCount = membersCount;
    K.membersOf = membersOf;
    K.refused = refused;
    K.renderMembers = renderMembers;
    K.renderFollowers = renderFollowers;
    K.followersCount = followersCount;
    K.waiting = waiting;
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
