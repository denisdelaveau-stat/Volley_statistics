/* Volley Horizon administration (UI-ADMIN): clubs, teams, players and their memberships (position and number per team).
 * Pure model functions at the top (tested in Node, tests/unit/admin-model.test.js), page below. Every read and write is a
 * function of the server (supabase/migrations/008_players.sql): the rules (who may do what) are enforced there, the page
 * only displays the answer. French only in this first version. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyAdmin = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var POSITIONS = [
    { key: 'oh', code: 'R4', label: 'Réceptionneur-attaquant' },
    { key: 'opp', code: 'Po', label: 'Pointu' },
    { key: 'mb', code: 'C', label: 'Central' },
    { key: 'setter', code: 'Pa', label: 'Passeur' },
    { key: 'libero', code: 'L', label: 'Libéro' },
  ];
  var ERRORS = {
    NUMBER_TAKEN: 'Ce numéro est déjà pris dans cette équipe.',
    NAME_TAKEN: 'Une équipe du club porte déjà ce nom.',
    NOT_FOUND: 'Élément introuvable ou accès refusé.',
    INVALID_REQUEST: 'Valeur non valide.',
    UNAUTHENTICATED: 'Connectez-vous.',
  };

  // ------------------------------------------------------------------------------------------ model (pure)
  function position(key) {
    for (var i = 0; i < POSITIONS.length; i++) if (POSITIONS[i].key === key) return POSITIONS[i];
    return POSITIONS[0];
  }
  function teamById(data, id) {
    for (var i = 0; i < data.teams.length; i++) if (data.teams[i].id === id) return data.teams[i];
    return null;
  }
  function membership(player, teamId) {
    for (var i = 0; i < player.memberships.length; i++)
      if (player.memberships[i].team_id === teamId) return player.memberships[i];
    return null;
  }
  // Smallest number from 1 to 99 not used in the team (null when the team is full).
  function nextFreeNumber(data, teamId) {
    var used = {};
    data.players.forEach(function (p) {
      var m = membership(p, teamId);
      if (m) used[m.number] = true;
    });
    for (var n = 1; n <= 99; n++) if (!used[n]) return n;
    return null;
  }
  // A player added to a team keeps the position he already has elsewhere.
  function defaultPosition(player) {
    return player.memberships.length ? player.memberships[0].position : 'oh';
  }
  function playersOfTeam(data, teamId) {
    return data.players
      .filter(function (p) {
        return !!membership(p, teamId);
      })
      .sort(function (a, b) {
        return membership(a, teamId).number - membership(b, teamId).number;
      });
  }
  function filterPlayers(data, f) {
    var q = String((f && f.q) || '')
      .trim()
      .toLowerCase();
    return data.players.filter(function (p) {
      if (q) {
        var hay = p.name.toLowerCase();
        p.memberships.forEach(function (m) {
          var t = teamById(data, m.team_id);
          if (t) hay += ' ' + t.name.toLowerCase();
        });
        if (hay.indexOf(q) < 0) return false;
      }
      if (f && f.teamId && !membership(p, f.teamId)) return false;
      if (f && f.position) {
        if (
          !p.memberships.some(function (m) {
            return m.position === f.position;
          })
        )
          return false;
      }
      return true;
    });
  }
  function initials(name) {
    var w = String(name).trim().split(/\s+/);
    return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
  }
  function errorText(error) {
    var text = String((error && (error.message || error.details)) || '');
    for (var k in ERRORS) if (text.indexOf(k) === 0) return ERRORS[k];
    return 'Une erreur est survenue. Réessayez.';
  }

  var model = {
    POSITIONS: POSITIONS,
    position: position,
    teamById: teamById,
    membership: membership,
    nextFreeNumber: nextFreeNumber,
    defaultPosition: defaultPosition,
    playersOfTeam: playersOfTeam,
    filterPlayers: filterPlayers,
    initials: initials,
    errorText: errorText,
  };
  if (!root || !root.document) return model;

  // ------------------------------------------------------------------------------------------ page
  var doc = root.document;
  var state = {
    clubs: [],
    clubId: null,
    data: null,
    page: 'players',
    filter: { q: '', teamId: '', position: '' },
    drawer: null,
    dragId: null,
  };
  var $app = doc.getElementById('adminApp');

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function client() {
    return root.VolleyAccount.client();
  }
  function call(name, args) {
    var c = client();
    if (!c) return Promise.reject({ message: 'UNCONFIGURED' });
    return Promise.resolve(c.rpc(name, args)).then(function (r) {
      if (r && r.error) return Promise.reject(r.error);
      return r ? r.data : null;
    });
  }
  function toast(text, bad) {
    var t = doc.getElementById('adminToast');
    t.textContent = text;
    t.className = 'ad-toast on' + (bad ? ' bad' : '');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () {
      t.className = 'ad-toast';
    }, 2400);
  }
  function fail(error) {
    toast(errorText(error), true);
    return load();
  }
  var loadSeq = 0;
  function load() {
    if (!state.clubId) return Promise.resolve();
    var mine = ++loadSeq;
    return call('admin_club', { p_club: state.clubId }).then(function (data) {
      if (mine !== loadSeq) return; // an older answer must never replace a newer one (a slow server answers out of order)
      state.data = data;
      render();
    });
  }

  function pill(posKey, number) {
    var p = position(posKey);
    return (
      '<span class="ad-pill p-' +
      p.code +
      '" title="' +
      esc(p.label) +
      '">' +
      p.code +
      (number == null ? '' : ' · #' + number) +
      '</span>'
    );
  }

  // ------------------------------------------------------------------------------------------ rendering
  function renderShell(inner) {
    var clubs = state.clubs
      .map(function (c) {
        return (
          '<option value="' +
          esc(c.id) +
          '"' +
          (c.id === state.clubId ? ' selected' : '') +
          '>' +
          esc(c.name) +
          '</option>'
        );
      })
      .join('');
    $app.innerHTML =
      '<aside class="ad-side"><div class="ad-logo"><i></i><b>Volley <span>Horizon</span></b></div><small class="ad-mut">Administration</small>' +
      '<nav><a class="ad-soon">Clubs</a><a data-page="teams" class="' +
      (state.page === 'teams' ? 'on' : '') +
      '">Équipes</a>' +
      '<a data-page="players" class="' +
      (state.page === 'players' ? 'on' : '') +
      '">Joueurs</a>' +
      '<a class="ad-soon">Membres &amp; invitations</a><a class="ad-soon">Matchs</a><a class="ad-soon">Liens partagés</a></nav>' +
      '<div class="ad-me"><select id="adClub" class="ad-in" aria-label="Club">' +
      clubs +
      '</select>' +
      '<button class="ad-btn ghost sm" id="adOut">Se déconnecter</button><a class="ad-mut" href="index.html">← Retour à l’appli</a></div></aside>' +
      '<main>' +
      inner +
      '</main>';
    doc.getElementById('adClub').onchange = function (e) {
      state.clubId = e.target.value;
      state.filter = { q: '', teamId: '', position: '' };
      load();
    };
    doc.getElementById('adOut').onclick = function () {
      root.VolleyAccount.signOut().then(start);
    };
    Array.prototype.forEach.call($app.querySelectorAll('nav a[data-page]'), function (a) {
      a.onclick = function () {
        state.page = a.getAttribute('data-page');
        render();
      };
    });
  }

  function renderPlayers() {
    var d = state.data;
    var rows = filterPlayers(d, state.filter);
    var teamOpts =
      '<option value="">Toutes les équipes</option>' +
      d.teams
        .map(function (t) {
          return (
            '<option value="' +
            esc(t.id) +
            '"' +
            (state.filter.teamId === t.id ? ' selected' : '') +
            '>' +
            esc(t.name) +
            '</option>'
          );
        })
        .join('');
    var posOpts =
      '<option value="">Tous les postes</option>' +
      POSITIONS.map(function (p) {
        return (
          '<option value="' +
          p.key +
          '"' +
          (state.filter.position === p.key ? ' selected' : '') +
          '>' +
          esc(p.label) +
          '</option>'
        );
      }).join('');
    var body = rows
      .map(function (p) {
        var ms = p.memberships
          .map(function (m) {
            var t = teamById(d, m.team_id);
            return '<span class="ad-chipteam">' + esc(t ? t.name : '?') + '</span> ' + pill(m.position, m.number);
          })
          .join(' ');
        return (
          '<tr class="row" data-player="' +
          esc(p.id) +
          '"><td><span class="ad-av">' +
          esc(initials(p.name)) +
          '</span><b>' +
          esc(p.name) +
          '</b></td><td>' +
          (ms || '<span class="ad-mut">sans équipe</span>') +
          '</td></tr>'
        );
      })
      .join('');
    renderShell(
      '<h1>Joueurs</h1><div class="ad-mut">Un joueur, plusieurs équipes : le poste et le numéro se règlent par équipe.</div>' +
        '<div class="ad-bar"><input class="ad-in" id="adQ" placeholder="Rechercher un joueur ou une équipe…" value="' +
        esc(state.filter.q) +
        '">' +
        '<select class="ad-in" id="adTeam">' +
        teamOpts +
        '</select><select class="ad-in" id="adPos">' +
        posOpts +
        '</select>' +
        '<button class="ad-btn" id="adNew">+ Nouveau joueur</button></div>' +
        '<div class="ad-card"><table><thead><tr><th>Joueur</th><th>Équipes · poste · numéro</th></tr></thead><tbody id="adRows">' +
        (body || '<tr><td colspan="2" class="ad-mut" style="padding:24px">Aucun joueur.</td></tr>') +
        '</tbody></table></div>' +
        '<p class="ad-mut">' +
        rows.length +
        ' joueur' +
        (rows.length > 1 ? 's' : '') +
        ' · cliquez sur une ligne pour modifier.</p>'
    );
    doc.getElementById('adQ').oninput = function (e) {
      state.filter.q = e.target.value;
      var keep = e.target.selectionStart;
      renderPlayers();
      var q = doc.getElementById('adQ');
      q.focus();
      q.setSelectionRange(keep, keep);
    };
    doc.getElementById('adTeam').onchange = function (e) {
      state.filter.teamId = e.target.value;
      renderPlayers();
    };
    doc.getElementById('adPos').onchange = function (e) {
      state.filter.position = e.target.value;
      renderPlayers();
    };
    doc.getElementById('adNew').onclick = newPlayer;
    Array.prototype.forEach.call($app.querySelectorAll('tr.row'), function (r) {
      r.onclick = function () {
        openDrawer(r.getAttribute('data-player'));
      };
    });
  }

  function chip(p, teamId) {
    var m = teamId ? membership(p, teamId) : null;
    return (
      '<div class="ad-chip" draggable="true" data-player="' +
      esc(p.id) +
      '">' +
      '<span class="ad-num">' +
      (m ? m.number : esc(initials(p.name))) +
      '</span><div><b>' +
      esc(p.name) +
      '</b><br>' +
      (m
        ? pill(m.position)
        : '<span class="ad-mut">' +
          p.memberships.length +
          ' équipe' +
          (p.memberships.length > 1 ? 's' : '') +
          '</span>') +
      '</div>' +
      (m
        ? '<button class="ad-x" title="Retirer de l’équipe" data-remove="' +
          esc(teamId) +
          ':' +
          esc(p.id) +
          '">✕</button>'
        : '') +
      '</div>'
    );
  }

  function renderTeams() {
    var d = state.data;
    var q = String(state.filter.q || '').toLowerCase();
    var cols = d.teams
      .map(function (t) {
        var pl = playersOfTeam(d, t.id);
        return (
          '<section class="ad-col ad-card" data-team="' +
          esc(t.id) +
          '"><header><b>' +
          esc(t.name) +
          '</b><span class="ad-mut">' +
          pl.length +
          '</span><span class="sp"></span><button class="ad-btn ghost sm" data-rename="' +
          esc(t.id) +
          '">Renommer</button>' +
          '<button class="ad-btn ghost sm" data-delete="' +
          esc(t.id) +
          '" title="Supprimer l’équipe">🗑</button></header>' +
          '<div class="ad-drop" data-team="' +
          esc(t.id) +
          '">' +
          (pl
            .map(function (p) {
              return chip(p, t.id);
            })
            .join('') || '<div class="ad-empty">Glissez un joueur ici</div>') +
          '</div></section>'
        );
      })
      .join('');
    var pool = d.players
      .filter(function (p) {
        return !q || p.name.toLowerCase().indexOf(q) >= 0;
      })
      .map(function (p) {
        return chip(p, null);
      })
      .join('');
    renderShell(
      '<h1>Équipes</h1><div class="ad-mut">Glissez un joueur du club sur une équipe pour l’y ajouter ; cliquez sur un joueur pour régler son poste et son numéro.</div>' +
        '<div class="ad-bar"><button class="ad-btn" id="adNewTeam">+ Nouvelle équipe</button><button class="ad-btn ghost" id="adNew">+ Nouveau joueur</button></div>' +
        '<div class="ad-board">' +
        cols +
        '<section class="ad-col ad-card ad-pool"><header><b>Joueurs du club</b><span class="ad-mut">' +
        d.players.length +
        '</span></header>' +
        '<input class="ad-in" id="adQ" placeholder="Rechercher…" value="' +
        esc(state.filter.q) +
        '" style="margin:8px">' +
        '<div class="ad-drop pool">' +
        (pool || '<div class="ad-empty">Aucun joueur</div>') +
        '</div></section></div>'
    );
    doc.getElementById('adNew').onclick = newPlayer;
    doc.getElementById('adNewTeam').onclick = function () {
      var name = root.prompt('Nom de la nouvelle équipe');
      if (name && name.trim()) call('admin_create_team', { p_club: state.clubId, p_name: name }).then(load, fail);
    };
    doc.getElementById('adQ').oninput = function (e) {
      state.filter.q = e.target.value;
      var keep = e.target.selectionStart;
      renderTeams();
      var el = doc.getElementById('adQ');
      el.focus();
      el.setSelectionRange(keep, keep);
    };
    Array.prototype.forEach.call($app.querySelectorAll('[data-rename]'), function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-rename');
        var name = root.prompt('Nouveau nom de l’équipe', teamById(state.data, id).name);
        if (name && name.trim()) call('admin_rename_team', { p_team: id, p_name: name }).then(load, fail);
      };
    });
    Array.prototype.forEach.call($app.querySelectorAll('[data-delete]'), function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-delete');
        if (
          root.confirm(
            'Supprimer l’équipe « ' + teamById(state.data, id).name + ' » ? Les joueurs restent dans le club.'
          )
        )
          call('admin_delete_team', { p_team: id }).then(load, fail);
      };
    });
    Array.prototype.forEach.call($app.querySelectorAll('[data-remove]'), function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var parts = b.getAttribute('data-remove').split(':');
        call('admin_remove_membership', { p_team: parts[0], p_player: parts[1] }).then(function () {
          toast('Joueur retiré de l’équipe');
          return load();
        }, fail);
      };
    });
    Array.prototype.forEach.call($app.querySelectorAll('.ad-chip'), function (c) {
      c.onclick = function () {
        openDrawer(c.getAttribute('data-player'));
      };
      c.ondragstart = function (e) {
        state.dragId = c.getAttribute('data-player');
        if (e.dataTransfer) e.dataTransfer.setData('text/plain', state.dragId);
      };
    });
    Array.prototype.forEach.call($app.querySelectorAll('.ad-drop[data-team]'), function (zone) {
      zone.ondragover = function (e) {
        e.preventDefault();
        zone.classList.add('over');
      };
      zone.ondragleave = function () {
        zone.classList.remove('over');
      };
      zone.ondrop = function (e) {
        e.preventDefault();
        zone.classList.remove('over');
        var id = state.dragId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
        state.dragId = null;
        if (id) addToTeam(id, zone.getAttribute('data-team'));
      };
    });
  }

  // Adds the player to the team with the position he has elsewhere and the first free number; the drawer then lets the
  // administrator correct them.
  function addToTeam(playerId, teamId) {
    var p = state.data.players.filter(function (x) {
      return x.id === playerId;
    })[0];
    if (!p) return;
    if (membership(p, teamId)) return toast('Ce joueur est déjà dans cette équipe.', true);
    var n = nextFreeNumber(state.data, teamId);
    if (n == null) return toast('L’équipe est complète.', true);
    call('admin_set_membership', {
      p_team: teamId,
      p_player: playerId,
      p_position: defaultPosition(p),
      p_number: n,
    }).then(function () {
      toast('Joueur ajouté à l’équipe (n° ' + n + ')');
      return load();
    }, fail);
  }

  function newPlayer() {
    var name = root.prompt('Nom du nouveau joueur');
    if (!name || !name.trim()) return;
    call('admin_create_player', { p_club: state.clubId, p_name: name }).then(function (id) {
      return load().then(function () {
        openDrawer(id);
      });
    }, fail);
  }

  function openDrawer(playerId) {
    var d = state.data;
    var p = d.players.filter(function (x) {
      return x.id === playerId;
    })[0];
    if (!p) return;
    state.drawer = playerId;
    var el = doc.getElementById('adDrawer');
    var used = p.memberships.map(function (m) {
      return m.team_id;
    });
    var free = d.teams.filter(function (t) {
      return used.indexOf(t.id) < 0;
    });
    var ms = p.memberships
      .map(function (m) {
        var t = teamById(d, m.team_id);
        return (
          '<div class="ad-mem" data-team="' +
          esc(m.team_id) +
          '"><span class="ad-chipteam">' +
          esc(t ? t.name : '?') +
          '</span>' +
          '<select class="ad-in" data-field="position">' +
          POSITIONS.map(function (o) {
            return (
              '<option value="' +
              o.key +
              '"' +
              (o.key === m.position ? ' selected' : '') +
              '>' +
              esc(o.label) +
              '</option>'
            );
          }).join('') +
          '</select>' +
          '<input class="ad-in" data-field="number" type="number" min="0" max="99" value="' +
          m.number +
          '">' +
          '<button class="ad-btn ghost sm" data-drop="' +
          esc(m.team_id) +
          '" title="Retirer de l’équipe">✕</button></div>'
        );
      })
      .join('');
    el.innerHTML =
      '<div class="ad-dhead"><h2>' +
      esc(p.name) +
      '</h2><button class="ad-btn ghost sm" id="adClose">Fermer ✕</button></div>' +
      '<p class="ad-mut">Identité du joueur : une seule fiche, quel que soit le nombre d’équipes.</p>' +
      '<label class="ad-mut" for="adName">Nom</label><input class="ad-in" id="adName" value="' +
      esc(p.name) +
      '" style="width:100%;margin:4px 0 6px">' +
      '<button class="ad-btn ghost sm" id="adRenamePlayer">Renommer</button>' +
      '<h3>Appartenances</h3>' +
      (ms || '<p class="ad-mut">Ce joueur n’est dans aucune équipe.</p>') +
      (free.length
        ? '<div class="ad-add"><select class="ad-in" id="adAddTeam">' +
          free
            .map(function (t) {
              return '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>';
            })
            .join('') +
          '</select><button class="ad-btn ghost sm" id="adAdd">+ Ajouter à cette équipe</button></div>'
        : '') +
      '<div class="ad-dfoot"><button class="ad-btn ghost danger" id="adDelPlayer">Supprimer le joueur</button></div>';
    el.classList.add('on');
    doc.getElementById('adClose').onclick = closeDrawer;
    doc.getElementById('adRenamePlayer').onclick = function () {
      call('admin_rename_player', { p_player: playerId, p_name: doc.getElementById('adName').value }).then(function () {
        toast('Enregistré');
        return load().then(function () {
          reopenDrawer(playerId);
        });
      }, fail);
    };
    doc.getElementById('adDelPlayer').onclick = function () {
      if (root.confirm('Supprimer « ' + p.name + ' » et toutes ses appartenances ?'))
        call('admin_delete_player', { p_player: playerId }).then(function () {
          closeDrawer();
          toast('Joueur supprimé');
          return load();
        }, fail);
    };
    var add = doc.getElementById('adAdd');
    if (add)
      add.onclick = function () {
        addToTeam(playerId, doc.getElementById('adAddTeam').value);
        setTimeout(function () {
          reopenDrawer(playerId);
        }, 300);
      };
    Array.prototype.forEach.call(el.querySelectorAll('.ad-mem'), function (row) {
      var teamId = row.getAttribute('data-team');
      var save = function () {
        call('admin_set_membership', {
          p_team: teamId,
          p_player: playerId,
          p_position: row.querySelector('[data-field=position]').value,
          p_number: parseInt(row.querySelector('[data-field=number]').value, 10),
        }).then(
          function () {
            toast('Enregistré');
            return load().then(function () {
              reopenDrawer(playerId);
            });
          },
          function (e) {
            toast(errorText(e), true);
            return load().then(function () {
              reopenDrawer(playerId);
            });
          }
        );
      };
      row.querySelector('[data-field=position]').onchange = save;
      row.querySelector('[data-field=number]').onchange = save;
      row.querySelector('[data-drop]').onclick = function () {
        call('admin_remove_membership', { p_team: teamId, p_player: playerId }).then(function () {
          return load().then(function () {
            reopenDrawer(playerId);
          });
        }, fail);
      };
    });
  }
  // After a save, the sheet is drawn again with the server data, but only if it is still open on that player: a sheet
  // closed meanwhile stays closed (a late answer must not cover the page again).
  function reopenDrawer(playerId) {
    if (state.drawer === playerId) openDrawer(playerId);
  }
  function closeDrawer() {
    state.drawer = null;
    doc.getElementById('adDrawer').classList.remove('on');
  }

  function render() {
    if (!state.data) return;
    if (state.page === 'teams') renderTeams();
    else renderPlayers();
  }

  // ------------------------------------------------------------------------------------------ sign-in and start
  function renderLogin(message) {
    $app.innerHTML =
      '<div class="ad-login ad-card"><div class="ad-logo"><i></i><b>Volley <span>Horizon</span></b></div><h1>Administration</h1>' +
      '<p class="ad-mut">' +
      esc(message || 'Connectez-vous avec votre compte administrateur.') +
      '</p>' +
      '<form id="adForm"><input class="ad-in" id="adEmail" type="email" placeholder="E-mail" autocomplete="username" required>' +
      '<input class="ad-in" id="adPass" type="password" placeholder="Mot de passe" autocomplete="current-password" required>' +
      '<button class="ad-btn" type="submit">Se connecter</button></form></div>';
    doc.getElementById('adForm').onsubmit = function (e) {
      e.preventDefault();
      root.VolleyAccount.signIn(doc.getElementById('adEmail').value, doc.getElementById('adPass').value).then(
        function (r) {
          if (r && r.ok === false) return renderLogin('E-mail ou mot de passe incorrect.');
          start();
        }
      );
    };
  }

  function start() {
    var acc = root.VolleyAccount;
    if (!acc.configured()) return renderLogin('Le serveur n’est pas configuré sur cet appareil.');
    acc.ready().then(function () {
      if (!acc.signedIn()) return renderLogin();
      call('admin_clubs', {}).then(
        function (clubs) {
          state.clubs = clubs || [];
          if (!state.clubs.length) {
            $app.innerHTML =
              '<div class="ad-login ad-card"><h1>Administration</h1><p class="ad-mut">Aucun club à administrer avec ce compte.</p><a class="ad-btn" href="index.html">Retour à l’appli</a></div>';
            return;
          }
          state.clubId = state.clubs[0].id;
          load();
        },
        function (e) {
          renderLogin(errorText(e));
        }
      );
    });
  }

  if (doc.getElementById('adminApp')) start();
  return model;
});
