/* VollEYes administration (UI-ADMIN): the pages « Vue d’ensemble », « Club » and « Équipes » (list).
 * Page code of the console, moved out of js/admin.js (audit lot E). admin.html loads it before js/admin.js, which
 * installs it with its kernel K: the state of the page, the calls to the server and the helpers shared by every
 * page. A name of another page is read on K when it is called; the names other files read are put on K at the end.
 * Spec: docs/specs/UI-ADMIN.md. */
(function (scope) {
  'use strict';
  (scope.VolleyAdminPages = scope.VolleyAdminPages || []).push(function (K) {
    var tx = K.tx; // the texts in French, translated (js/admin-i18n.js)
    var CSV_BTN = K.CSV_BTN,
      ERRORS = K.ERRORS,
      all = K.all,
      attention = K.attention,
      call = K.call,
      doc = K.doc,
      errorText = K.errorText,
      esc = K.esc,
      fail = K.fail,
      followOf = K.followOf,
      headHtml = K.headHtml,
      isAdmin = K.isAdmin,
      level = K.level,
      levelOf = K.levelOf,
      listHtml = K.listHtml,
      load = K.load,
      lvlPill = K.lvlPill,
      mediaBlock = K.mediaBlock,
      mediaWire = K.mediaWire,
      playersOfTeam = K.playersOfTeam,
      plural = K.plural,
      render = K.render,
      renderShell = K.renderShell,
      root = K.root,
      searchHtml = K.searchHtml,
      selectClub = K.selectClub,
      soft = K.soft,
      split = K.split,
      state = K.state,
      teamById = K.teamById,
      toast = K.toast,
      wireList = K.wireList;

    // ------------------------------------------------------------------------------------------ overview
    function renderOverview() {
      var d = state.data,
        x = state.extra;
      var matches = x.matches || [];
      var live = matches.filter(function (m) {
        return m.status === 'LIVE';
      });
      var total = x.sources ? x.sources.total : null;
      function tile(n, label, page, on) {
        return (
          '<button class="ad-tile' +
          (on ? ' on' : '') +
          '"' +
          (page ? ' data-go="' + page + '"' : '') +
          '><b>' +
          (n == null ? '—' : n) +
          '</b><span>' +
          label +
          '</span></button>'
        );
      }
      var top = (x.follow || [])
        .slice()
        .sort(function (a, b) {
          return b.followers - a.followers;
        })
        .slice(0, 6)
        .map(function (t) {
          return (
            '<div class="ad-kv"><span>' +
            esc(t.name) +
            ' ' +
            lvlPill(levelOf(t)) +
            '</span><b>' +
            t.followers +
            '</b></div>'
          );
        })
        .join('');
      // The pending invitations come from the Staff list, read once (an administrator only: the others get an error).
      if (isAdmin() && !K.membersOf()) K.loadMembers();
      var mem = K.membersOf();
      var warn = attention(
        d,
        Object.assign({}, x, {
          invites: mem && mem.data ? K.waiting(mem.data).length : 0,
          refused: mem && mem.data ? K.refused(mem.data).length : 0,
        })
      )
        .map(function (w) {
          return '<button class="ad-warn" data-go="' + w.page + '">⚠ ' + esc(w.text) + '</button>';
        })
        .join('');
      var liveHtml = live
        .map(function (m) {
          return (
            '<div class="ad-kv"><span>' +
            esc((m.title || tx('Match')).replace(/_vs_/, ' – ')) +
            '</span><span class="ad-live">' +
            tx('● DIRECT') +
            '</span></div>'
          );
        })
        .join('');
      renderShell(
        headHtml(tx('Vue d’ensemble'), esc(d ? d.club.name : '')) +
          '<div class="ad-tiles">' +
          tile(d ? d.teams.length : null, tx('équipes'), 'team-list') +
          tile(d ? d.players.length : null, tx('joueurs'), 'players') +
          tile(total, tx('abonnés')) +
          tile(x.matches ? matches.length : null, tx('matchs')) +
          tile(x.matches ? live.length : null, tx('en direct'), null, live.length > 0) +
          '</div><div class="ad-grid2">' +
          '<div class="ad-box" id="adAttention"><h3>' +
          tx('Points d’attention') +
          '</h3>' +
          (warn || '<p class="ad-note">' + tx('Rien à signaler.') + '</p>') +
          '</div>' +
          '<div class="ad-box"><h3>' +
          tx('Équipes les plus suivies') +
          '</h3>' +
          (top ||
            '<p class="ad-note">' + (x.follow ? tx('Aucune équipe.') : tx('Réservé aux membres du club.')) + '</p>') +
          '</div>' +
          '<div class="ad-box"><h3>' +
          tx('En direct') +
          '</h3>' +
          (liveHtml || '<p class="ad-note">' + tx('Aucun match en direct.') + '</p>') +
          '</div></div>'
      );
    }

    // ------------------------------------------------------------------------------------------ clubs
    function askDirs() {
      state.clubs.forEach(function (c) {
        if (state.dirsAsked[c.id]) return;
        state.dirsAsked[c.id] = true;
        soft(call('club_directory_settings', { p_club: c.id })).then(function (dir) {
          if (!dir) return;
          state.dirs[c.id] = dir;
          if (state.page === 'clubs') render();
        });
      });
    }
    // An administrator of one club who is not the platform administrator has no list of clubs to choose from: the sheet of
    // the club takes the whole page, without the search (UI-ADMIN-43).
    function singleClub() {
      return !state.platform && state.clubs.length === 1;
    }
    function renderClubs() {
      askDirs();
      if (singleClub()) {
        renderShell(
          '<div class="ad-full">' +
            headHtml(tx('Club'), '', '<button class="ad-btn sm" id="adNewClub">' + tx('+ Nouveau club') + '</button>') +
            '<section class="ad-detail ad-detail-full" id="adDetail">' +
            clubDetail() +
            '</section></div>'
        );
        wireClubDetail();
        doc.getElementById('adNewClub').onclick = createClub;
        return;
      }
      var o = {
        page: 'clubs',
        file: 'clubs.csv',
        unit: [tx('club'), tx('clubs')],
        attr: 'club',
        selected: state.clubId,
        hint: tx('le club choisi devient le club actif'),
        rows: state.clubs.map(function (c) {
          var dir = state.dirs[c.id];
          return {
            id: c.id,
            name: c.name,
            city: dir ? dir.city : null,
            listed: dir ? dir.listed : null,
            status: dir ? (dir.suspended ? tx('Suspendu') : tx('Validé')) : null,
          };
        }),
        columns: [
          {
            key: 'name',
            label: tx('Club'),
            value: function (r) {
              return r.name;
            },
          },
          {
            key: 'city',
            label: tx('Ville'),
            value: function (r) {
              return r.city;
            },
          },
          {
            key: 'status',
            label: tx('Statut'),
            value: function (r) {
              return r.status;
            },
            html: function (r) {
              return r.status
                ? '<span class="ad-ps ' + (r.status === tx('Suspendu') ? 'b' : 'o') + '">' + esc(r.status) + '</span>'
                : '';
            },
          },
          {
            key: 'listed',
            label: tx('Annuaire'),
            value: function (r) {
              return r.listed == null ? null : r.listed ? tx('Oui') : tx('Non');
            },
          },
        ],
      };
      var list =
        headHtml(
          tx('Clubs'),
          '',
          CSV_BTN + '<button class="ad-btn sm" id="adNewClub">' + tx('+ Nouveau club') + '</button>'
        ) +
        '<div class="ad-bar">' +
        searchHtml('clubs', tx('Rechercher un club ou une ville…')) +
        '</div>' +
        listHtml(o);
      renderShell(split(list, clubDetail()));
      wireList(o, selectClub);
      wireClubDetail();
      doc.getElementById('adNewClub').onclick = createClub;
    }
    // Variant C of 2026-12-25, one block under the other (UI-ADMIN-53): the club (logo, name, figures, then one line a
    // piece of information: full name, web site, city, directory), then its teams with their level.
    function clubDetail() {
      var d = state.data,
        x = state.extra;
      if (!d) return '<div class="ad-ph">' + tx('Choisissez un club.') + '</div>';
      var dir = x.dir;
      var dirHtml;
      if (!dir)
        dirHtml = '<p class="ad-note">' + tx('Annuaire : réservé aux membres du club (coach ou admin).') + '</p>';
      else if (dir.personal)
        dirHtml = '<p class="ad-note">' + tx('Un club personnel n’apparaît jamais dans l’annuaire.') + '</p>';
      else
        dirHtml =
          '<div class="ad-idrow" data-id="city"><span class="ad-mut">' +
          tx('Ville') +
          '</span><span class="ad-idv">' +
          (dir.city ? esc(dir.city) : '<i class="ad-mut">' + tx('Non renseignée') + '</i>') +
          '</span><button class="ad-btn ghost sm" id="adCityEdit">' +
          tx('Modifier') +
          '</button></div>' +
          '<div class="ad-idrow" data-id="listed"><span class="ad-mut">' +
          tx('Annuaire') +
          '</span><span class="ad-idv ad-mut">' +
          (dir.listed ? tx('Visible, avec ses équipes publiques') : tx('Le club n’apparaît pas dans l’annuaire')) +
          '</span><button class="ad-switch" role="switch" id="adListed" aria-checked="' +
          (dir.listed ? 'true' : 'false') +
          '" aria-label="' +
          tx('Apparaître dans l’annuaire « Clubs »') +
          '"></button></div>';
      var head =
        '<h2>' +
        esc(d.club.name) +
        '</h2><div class="ad-mut">' +
        plural(d.teams.length, tx('équipe'), tx('équipes')) +
        ' · ' +
        plural(d.players.length, tx('joueur'), tx('joueurs')) +
        (x.sources ? ' · ' + plural(x.sources.total, tx('abonné'), tx('abonnés')) : '') +
        '</div>';
      return (
        '<div class="ad-cblock">' +
        mediaBlock('CLUB', d.club.id, d.club.logo_path, head) +
        identityHtml(x.identity) +
        dirHtml +
        suspendHtml(x.dir) +
        quotaHtml(x.storage) +
        '</div>' // no list of the teams here (product owner 2026-12-26): they are on « Équipes »
      );
    }
    // Platform administrator only: suspend a club (hidden from every public page) or restore it (migration 034).
    function suspendHtml(dir) {
      if (!state.platform || !dir || dir.personal) return '';
      return dir.suspended
        ? '<p class="ad-note"><span class="ad-ps b">' +
            tx('Suspendu') +
            '</span> ' +
            tx('Le club est caché de toutes les pages publiques.') +
            '</p><div style="margin:6px 0 10px"><button class="ad-btn sm" id="adSuspend" data-suspend="0">' +
            tx('Rétablir le club') +
            '</button> <button class="ad-btn sm ghost danger" id="adDeleteClub">' +
            tx('Supprimer définitivement…') +
            '</button></div>'
        : '<p class="ad-note"><span class="ad-ps o">' +
            tx('Validé') +
            '</span> ' +
            tx('Le club est actif.') +
            '</p><div style="margin:6px 0 10px"><button class="ad-btn sm ghost danger" id="adSuspend" data-suspend="1">' +
            tx('Suspendre le club') +
            '</button></div>';
    }
    function suspendClub(on) {
      var c = state.clubs.filter(function (k) {
        return k.id === state.clubId;
      })[0];
      var go2 = function () {
        call('admin_suspend_club', { p_club: state.clubId, p_suspend: on }).then(function () {
          state.dirsAsked[state.clubId] = false;
          toast(on ? tx('Club suspendu') : tx('Club rétabli'));
          return load();
        }, fail);
      };
      if (!on) return go2();
      formDialog({
        title: tx('Suspendre le club'),
        submit: tx('Suspendre'),
        fields: [],
        note:
          tx(
            'Le club disparaît de l’annuaire et de toutes les pages publiques. Son administrateur ne peut plus l’y remettre tant que vous ne l’avez pas rétabli.'
          ) +
          ' ' +
          (c ? '« ' + c.name + ' »' : ''),
        onSubmit: function () {
          go2();
          return Promise.resolve();
        },
      });
    }
    // Platform administrator only, a suspended club only (migration 036): the name must be typed to confirm.
    function deleteClub() {
      var c = state.clubs.filter(function (k) {
        return k.id === state.clubId;
      })[0];
      if (!c) return;
      formDialog({
        title: tx('Supprimer le club'),
        submit: tx('Supprimer définitivement'),
        fields: [{ id: 'name', label: tx('Tapez le nom du club pour confirmer'), placeholder: c.name }],
        note: tx(
          'Le club « {name} » est effacé de la base avec ses équipes, ses joueurs, ses membres, ses matchs et ses liens. Cette action est définitive.',
          { name: c.name }
        ),
        check: function (v) {
          return v.name === c.name ? '' : tx('Le nom saisi ne correspond pas.');
        },
        onSubmit: function () {
          return call('admin_delete_club', { p_club: c.id }).then(function () {
            return call('admin_clubs', {}).then(function (list) {
              delete state.dirsAsked[c.id];
              delete state.dirs[c.id];
              state.clubs = list || [];
              state.clubId = state.clubs.length ? state.clubs[0].id : null;
              state.data = null;
              state.extra = {};
              toast(tx('Club supprimé'));
              return load();
            });
          });
        },
      });
    }
    // Platform administrator only: the matches kept on the server and the quota of the club (migration 015).
    function quotaHtml(st) {
      if (!state.platform || !st) return '';
      return (
        '<div class="ad-lbl">' +
        tx('Stockage des matchs') +
        '</div><div class="ad-mut">' +
        esc(st.used + ' / ' + st.quota + ' matchs (' + Math.round((100 * st.used) / st.quota) + ' %)') +
        '</div><div class="ad-kv"><label for="adQuota">' +
        tx('Quota de matchs') +
        '</label></div><input class="ad-in" id="adQuota" type="number" min="1" max="100000" value="' +
        esc(st.quota) +
        '"><div style="margin-top:8px"><button class="ad-btn sm" id="adQuotaSave">' +
        tx('Enregistrer le quota') +
        '</button></div>'
      );
    }
    function saveQuota() {
      var n = parseInt(doc.getElementById('adQuota').value, 10);
      if (!(n >= 1 && n <= 100000)) return toast(tx('Le quota doit être un nombre de 1 à 100 000.'), true);
      call('admin_set_club_quota', { p_club: state.clubId, p_quota: n }).then(function () {
        toast(tx('Quota enregistré'));
        return load();
      }, fail);
    }
    // One line a piece of information, « Modifier » opens a small window (UI-ADMIN-51, variant A of 2026-12-25).
    function identityHtml(id) {
      if (!id) return '';
      // Only an http(s) address becomes a link (the base checks it too, 028): never a « javascript: » href.
      var site = /^https?:\/\/\S+$/.test(id.website || '') ? id.website : '';
      return (
        '<div class="ad-idrow" data-id="full"><span class="ad-mut">' +
        tx('Nom complet') +
        '</span><span class="ad-idv">' +
        (id.fullName ? esc(id.fullName) : '<i class="ad-mut">' + tx('Non renseigné') + '</i>') +
        '</span><button class="ad-btn ghost sm" data-id-edit="full">' +
        tx('Modifier') +
        '</button></div>' +
        '<div class="ad-idrow" data-id="site"><span class="ad-mut">' +
        tx('Site web') +
        '</span><span class="ad-idv">' +
        (site
          ? '<a href="' +
            esc(site) +
            '" target="_blank" rel="noopener">' +
            esc(site.replace(/^https?:\/\//, '').replace(/\/$/, '')) +
            ' ↗</a>'
          : '<i class="ad-mut">' + tx('Non renseigné') + '</i>') +
        '</span><button class="ad-btn ghost sm" data-id-edit="site">' +
        tx('Modifier') +
        '</button></div>'
      );
    }
    function editIdentity(which) {
      var id = state.extra.identity || {};
      var full = which === 'full';
      formDialog({
        title: full ? tx('Nom complet du club') : tx('Site web du club'),
        submit: tx('Enregistrer'),
        fields: [
          full
            ? {
                id: 'v',
                label: tx('Nom complet'),
                optional: true,
                value: id.fullName || '',
                placeholder: tx('Olympique Antibes Juan-les-Pins Volley'),
              }
            : {
                id: 'v',
                label: tx('Lien du site web'),
                optional: true,
                value: id.website || '',
                placeholder: 'https://…',
              },
        ],
        check: function (v) {
          return !full && v.v && !SITE.test(v.v) ? tx('Le lien doit commencer par http:// ou https://.') : '';
        },
        onSubmit: function (v) {
          return call('admin_set_club_identity', {
            p_club: state.clubId,
            p_full_name: full ? v.v : id.fullName || '',
            p_website: full ? id.website || '' : v.v,
          }).then(function () {
            toast(tx('Enregistré'));
            return load();
          });
        },
      });
    }
    function saveDirectory(listed, city) {
      if (city == null) city = (state.extra.dir && state.extra.dir.city) || '';
      if (listed && !city.trim()) {
        toast(ERRORS.CITY_NEEDED, true);
        return Promise.resolve();
      }
      return call('set_club_directory', { p_club: state.clubId, p_listed: !!listed, p_city: city.trim() || null }).then(
        function () {
          state.dirsAsked[state.clubId] = false;
          toast(tx('Enregistré'));
          return load();
        },
        fail
      );
    }
    // « Modifier » of the city: a small window; a listed club cannot clear it (ERRORS.CITY_NEEDED).
    function editCity() {
      var dir = state.extra.dir || {};
      formDialog({
        title: tx('Ville du club'),
        submit: tx('Enregistrer'),
        fields: [{ id: 'v', label: tx('Ville'), value: dir.city || '', placeholder: tx('Antibes') }],
        check: function (v) {
          if (v.v.length > 80) return tx('La ville tient en 80 caractères au plus.');
          return dir.listed && !v.v ? ERRORS.CITY_NEEDED : '';
        },
        onSubmit: function (v) {
          return call('set_club_directory', { p_club: state.clubId, p_listed: !!dir.listed, p_city: v.v || null }).then(
            function () {
              state.dirsAsked[state.clubId] = false;
              toast(tx('Enregistré'));
              return load();
            }
          );
        },
      });
    }
    function wireClubDetail() {
      mediaWire(doc.getElementById('adDetail'));
      var sw = doc.getElementById('adListed');
      if (sw)
        sw.onclick = function () {
          saveDirectory(sw.getAttribute('aria-checked') !== 'true');
        };
      var city = doc.getElementById('adCityEdit');
      if (city) city.onclick = editCity;
      all('[data-id-edit]', doc).forEach(function (b) {
        b.onclick = function () {
          editIdentity(b.getAttribute('data-id-edit'));
        };
      });
      var qs = doc.getElementById('adQuotaSave');
      if (qs) qs.onclick = saveQuota;
      var del = doc.getElementById('adDeleteClub');
      if (del) del.onclick = deleteClub;
      var susp = doc.getElementById('adSuspend');
      if (susp)
        susp.onclick = function () {
          suspendClub(susp.getAttribute('data-suspend') === '1');
        };
    }
    // A small form in a window (name, optional fields); onSubmit returns a promise, an error stays in the window.
    function fieldHtml(f) {
      if (f.checks)
        return (
          '<div class="ad-lbl" id="adF_' +
          f.id +
          '_l">' +
          esc(f.label) +
          '</div><div class="ad-checks" id="adF_' +
          f.id +
          '" role="group" aria-labelledby="adF_' +
          f.id +
          '_l">' +
          (f.checks.length
            ? f.checks
                .map(function (c) {
                  return (
                    '<label class="ad-chk"><input type="checkbox" name="' +
                    f.id +
                    '" value="' +
                    esc(c.value) +
                    '"' +
                    (c.checked ? ' checked' : '') +
                    '> ' +
                    esc(c.label) +
                    '</label>'
                  );
                })
                .join('')
            : '<p class="ad-note">' + esc(f.empty || '') + '</p>') +
          '</div>' +
          (f.hint ? '<div class="ad-note">' + esc(f.hint) + '</div>' : '')
        );
      return (
        '<label class="ad-lbl" for="adF_' +
        f.id +
        '">' +
        esc(f.label) +
        (f.optional ? ' <span class="ad-mut">' + tx('(facultatif)') + '</span>' : '') +
        '</label>' +
        (f.options
          ? '<select class="ad-in" id="adF_' +
            f.id +
            '" name="' +
            f.id +
            '">' +
            f.options
              .map(function (op) {
                return '<option value="' + esc(op.value) + '">' + esc(op.label) + '</option>';
              })
              .join('') +
            '</select>'
          : '<input class="ad-in" id="adF_' +
            f.id +
            '" name="' +
            f.id +
            '" autocomplete="off"' +
            (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') +
            (f.value ? ' value="' + esc(f.value) + '"' : '') +
            '>') +
        (f.hint ? '<div class="ad-note">' + esc(f.hint) + '</div>' : '')
      );
    }
    function formDialog(o) {
      var old = doc.getElementById('adModal');
      if (old) old.remove();
      var box = doc.createElement('div');
      box.id = 'adModal';
      box.className = 'ad-modal';
      box.innerHTML =
        '<form class="ad-card ad-modal-card" role="dialog" aria-modal="true" aria-labelledby="adFormT" novalidate><h2 id="adFormT">' +
        esc(o.title) +
        '</h2>' +
        '<div class="ad-modal-body">' +
        o.fields
          .map(function (f) {
            return '<div class="ad-fld' + (f.half ? ' half' : '') + '">' + fieldHtml(f) + '</div>';
          })
          .join('') +
        (o.note ? '<div class="ad-note">' + esc(o.note) + '</div>' : '') +
        (o.privacy
          ? '<label class="ad-chk"><input type="checkbox" id="adF_privacy" name="privacy"> ' +
            tx('J’ai lu la {policy} et je l’accepte.', {
              policy:
                '<a href="privacy.html" target="_blank" rel="noopener">' + tx('politique de confidentialité') + '</a>',
            }) +
            '</label>'
          : '') +
        '<p class="ad-err" id="adFormErr" role="alert"></p></div><div class="ad-bar ad-modal-bar"><button type="button" class="ad-btn ghost" id="adFormNo">' +
        tx('Annuler') +
        '</button><button type="submit" class="ad-btn" id="adFormOk">' +
        esc(o.submit) +
        '</button></div></form>';

      doc.body.appendChild(box);
      var form = box.firstChild,
        err = doc.getElementById('adFormErr'),
        ok = doc.getElementById('adFormOk');
      function close() {
        box.remove();
      }
      // A tap beside the window does not close it (a form being filled is lost): Annuler or Escape does.
      form.onkeydown = function (e) {
        if (e.key === 'Escape') close();
      };
      doc.getElementById('adFormNo').onclick = close;
      form.onsubmit = function (e) {
        e.preventDefault();
        var v = {};
        o.fields.forEach(function (f) {
          if (f.checks)
            v[f.id] = Array.prototype.slice
              .call(form.querySelectorAll('input[name="' + f.id + '"]:checked'))
              .map(function (c) {
                return c.value;
              });
          else v[f.id] = form.elements[f.id].value.trim();
        });
        if (o.privacy) v.privacy = form.elements.privacy.checked;
        var bad = o.check && o.check(v);
        if (bad) {
          err.textContent = bad;
          return;
        }
        ok.disabled = true;
        Promise.resolve(o.onSubmit(v)).then(close, function (e2) {
          ok.disabled = false;
          err.textContent = errorText(e2);
        });
      };
      if (o.onRender) o.onRender(form);
      if (o.fields[0] && !o.fields[0].checks) form.elements[o.fields[0].id].focus();
    }
    var SITE = /^https?:\/\/\S+$/;
    // « + Nouveau club »: the server checks the right (admin_create_club); the slug of the address is made by the server.
    function createClub() {
      formDialog({
        title: tx('Nouveau club'),
        submit: tx('Créer le club'),
        fields: [
          { id: 'name', label: tx('Nom du club'), placeholder: tx('OAJLP Volley') },
          {
            id: 'full',
            label: tx('Nom complet'),
            optional: true,
            placeholder: tx('Olympique Antibes Juan-les-Pins Volley'),
          },
          { id: 'city', label: tx('Ville'), optional: true, placeholder: tx('Antibes') },
          { id: 'site', label: tx('Lien du site web'), optional: true, placeholder: 'https://…' },
        ],
        privacy: true,
        note: tx('Le club n’apparaît pas dans l’annuaire public tant que vous ne l’avez pas décidé, dans sa fiche.'),
        check: function (v) {
          if (!v.name) return tx('Indiquez le nom du club.');
          if (v.site && !SITE.test(v.site)) return tx('Le lien doit commencer par http:// ou https://.');
          if (!v.privacy) return tx('Acceptez la politique de confidentialité pour créer le club.');
          return '';
        },
        onSubmit: function (v) {
          return call('admin_create_club', {
            p_name: v.name,
            p_full_name: v.full,
            p_city: v.city,
            p_website: v.site,
            p_accept_privacy: v.privacy,
          }).then(function (id) {
            return call('admin_clubs', {}).then(function (list) {
              state.clubs = list || [];
              state.clubId = id;
              state.page = 'clubs';
              state.data = null;
              toast(tx('Club créé'));
              return load();
            });
          });
        },
      });
    }
    // « + Nouvelle équipe »: the name, then the sheet of the team opens (players in « Composition »).
    function newTeam() {
      formDialog({
        title: tx('Nouvelle équipe'),
        submit: tx('Créer l’équipe'),
        fields: [{ id: 'name', label: tx('Nom de l’équipe'), placeholder: tx('Prénationale M') }],
        note: tx('Ses joueurs s’ajoutent ensuite dans « Composition ».'),
        check: function (v) {
          return v.name ? '' : tx('Indiquez le nom de l’équipe.');
        },
        onSubmit: function (v) {
          return call('admin_create_team', { p_club: state.clubId, p_name: v.name }).then(function (id) {
            state.sel['team-list'] = id;
            state.page = 'team-list';
            toast(tx('Équipe créée : ajoutez ses joueurs dans « Composition ».'));
            return load();
          });
        },
      });
    }

    // ------------------------------------------------------------------------------------------ teams (list)
    function renderTeamList() {
      var d = state.data;
      var o = {
        page: 'team-list',
        file: 'equipes.csv',
        unit: [tx('équipe'), tx('équipes')],
        attr: 'team-row',
        selected: state.sel['team-list'],
        rows: d.teams.map(function (t) {
          var f = followOf(t.id);
          return {
            id: t.id,
            name: t.name,
            level: levelOf(f),
            players: playersOfTeam(d, t.id).length,
            followers: f ? f.followers : null,
          };
        }),
        columns: [
          {
            key: 'name',
            label: tx('Équipe'),
            value: function (r) {
              return r.name;
            },
          },
          {
            key: 'level',
            label: tx('Niveau'),
            value: function (r) {
              return r.level ? ['NONE', 'LINK', 'PUBLIC'].indexOf(r.level) : null;
            },
            text: function (r) {
              return r.level ? level(r.level).label : '';
            },
            html: function (r) {
              return r.level ? lvlPill(r.level) : '<span class="ad-mut">' + tx('À renseigner') + '</span>';
            },
          },
          {
            key: 'players',
            label: tx('Joueurs'),
            num: true,
            value: function (r) {
              return r.players;
            },
          },
          {
            key: 'followers',
            label: tx('Abonnés'),
            num: true,
            value: function (r) {
              return r.followers;
            },
          },
        ],
      };
      var list =
        headHtml(
          tx('Équipes'),
          esc(d.club.name),
          CSV_BTN + '<button class="ad-btn sm" id="adNewTeam">' + tx('+ Nouvelle équipe') + '</button>'
        ) +
        '<div class="ad-bar">' +
        searchHtml('team-list', tx('Rechercher une équipe…')) +
        '</div>' +
        listHtml(o);
      // UI-ADMIN-61 (product owner, 2026-12-26): the list alone; a team opens full page, with « ← Équipes » to go back.
      var selId = state.sel['team-list'];
      if (selId && teamById(d, selId)) {
        renderShell(
          '<div class="ad-full"><button type="button" class="ad-btn ghost sm ad-backlist" id="adTeamsBack">' +
            tx('← Équipes') +
            '</button>' +
            '<section class="ad-detail ad-teamfull" id="adDetail">' +
            K.teamDetail(selId) +
            '</section></div>'
        );
        doc.getElementById('adTeamsBack').onclick = function () {
          state.sel['team-list'] = null;
          render();
        };
        K.wireTeamDetail(selId);
        return;
      }
      renderShell(list);
      wireList(o, function (id) {
        state.sel['team-list'] = id;
        render();
        root.scrollTo(0, 0);
      });
      doc.getElementById('adNewTeam').onclick = newTeam;
    }

    K.createClub = createClub;
    K.formDialog = formDialog;
    K.renderClubs = renderClubs;
    K.renderOverview = renderOverview;
    K.renderTeamList = renderTeamList;
    K.singleClub = singleClub;
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
