/* VollEYes administration (UI-ADMIN): the pages « Joueurs », « Composition » and the player sheet.
 * Page code of the console, moved out of js/admin.js (audit lot E). admin.html loads it before js/admin.js, which
 * installs it with its kernel K: the state of the page, the calls to the server and the helpers shared by every
 * page. A name of another page is read on K when it is called; the names other files read are put on K at the end.
 * Spec: docs/specs/UI-ADMIN.md. */
(function (scope) {
  'use strict';
  (scope.VolleyAdminPages = scope.VolleyAdminPages || []).push(function (K) {
    var tx = K.tx; // the texts in French, translated (js/admin-i18n.js)
    var COMPO_SORTS = K.COMPO_SORTS,
      CSV_BTN = K.CSV_BTN,
      POSITIONS = K.POSITIONS,
      all = K.all,
      call = K.call,
      canRoster = K.canRoster,
      defaultPosition = K.defaultPosition,
      doc = K.doc,
      download = K.download,
      errorText = K.errorText,
      esc = K.esc,
      fail = K.fail,
      filterPlayers = K.filterPlayers,
      firstNumber = K.firstNumber,
      firstPos = K.firstPos,
      headHtml = K.headHtml,
      isAdmin = K.isAdmin,
      load = K.load,
      membership = K.membership,
      nextFreeNumber = K.nextFreeNumber,
      parsePlayersCsv = K.parsePlayersCsv,
      pill = K.pill,
      planImport = K.planImport,
      playersOfTeam = K.playersOfTeam,
      plural = K.plural,
      posClass = K.posClass,
      posPills = K.posPills,
      position = K.position,
      renderShell = K.renderShell,
      root = K.root,
      sortPool = K.sortPool,
      sortRoster = K.sortRoster,
      sortRows = K.sortRows,
      state = K.state,
      teamById = K.teamById,
      toCsv = K.toCsv,
      toast = K.toast,
      wireList = K.wireList;

    // ------------------------------------------------------------------------------------------ players
    function renderPlayers() {
      var d = state.data;
      var rows = filterPlayers(d, state.filter);
      var sort = state.sort.players || { key: 'name', dir: 'asc' };
      var nameCol = {
        key: 'name',
        value: function (p) {
          return p.name;
        },
      };
      var teamsCol = {
        key: 'teams',
        value: function (p) {
          return p.memberships.length;
        },
      };
      rows = sortRows(rows, [nameCol, teamsCol], sort);
      var teamOpts =
        '<option value="">' +
        tx('Toutes les équipes') +
        '</option>' +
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
        '<option value="">' +
        tx('Tous les postes') +
        '</option>' +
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
      function th(key, label) {
        var s = sort.key === key ? (sort.dir === 'desc' ? 'descending' : 'ascending') : 'none';
        return '<th data-sort="' + key + '" aria-sort="' + s + '">' + label + '</th>';
      }
      var body = rows
        .map(function (p) {
          // The position only, one pill per different position (UI-ADMIN-67); the number is in the round badge, the teams
          // and their numbers in the sheet of the player.
          var teamsOf = p.memberships
            .map(function (m) {
              var t = teamById(d, m.team_id);
              return t ? t.name : '';
            })
            .filter(Boolean)
            .join(', ');
          var ms = posPills(p);
          return (
            '<tr class="row' +
            (state.drawer === p.id ? ' sel' : '') +
            '" title="' +
            esc(teamsOf) +
            '" tabindex="0" data-row="' +
            esc(p.id) +
            '" data-player="' +
            esc(p.id) +
            '"><td><span class="ad-av' +
            (p.memberships.length ? '' : ' ad-none') +
            posClass(firstPos(p)) +
            '" title="' +
            (p.memberships.length ? tx('Numéro dans l’équipe') : '') +
            '">' +
            firstNumber(p) +
            '</span><b>' +
            esc(p.name) +
            '</b></td><td>' +
            (ms || '<span class="ad-mut">' + tx('sans équipe') + '</span>') +
            '</td></tr>'
          );
        })
        .join('');
      var list =
        headHtml(
          tx('Joueurs'),
          tx('Un joueur, plusieurs équipes : le poste et le numéro se règlent par équipe.'),
          CSV_BTN +
            '<button class="ad-btn ghost sm" id="adImport" title="' +
            tx('Importer des joueurs depuis un fichier CSV') +
            '">' +
            tx('⬆ Importer CSV') +
            '</button>' +
            '<button class="ad-btn sm" id="adNew">' +
            tx('+ Nouveau joueur') +
            '</button>'
        ) +
        '<div class="ad-bar"><input class="ad-in" id="adQ" placeholder="' +
        tx('Rechercher un joueur ou une équipe…') +
        '" value="' +
        esc(state.filter.q) +
        '">' +
        '<select class="ad-in" id="adTeam">' +
        teamOpts +
        '</select><select class="ad-in" id="adPos">' +
        posOpts +
        '</select></div>' +
        '<div class="ad-card ad-pgrid"><table><thead><tr>' +
        th('name', tx('Joueur')) +
        th('teams', tx('Poste · numéro')) +
        '</tr></thead><tbody id="adRows">' +
        (body || '<tr><td colspan="2" class="ad-mut" style="padding:24px">' + tx('Aucun joueur.') + '</td></tr>') +
        '</tbody></table></div>' +
        '<p class="ad-mut">' +
        plural(rows.length, tx('joueur'), tx('joueurs')) +
        ' · ' +
        tx('↑ ↓ pour passer d’un joueur à l’autre.') +
        '</p>';
      // The list takes the whole width; a click opens the sheet of the player in a window over the page (UI-ADMIN-16).
      renderShell('<section class="ad-list">' + list + '</section>');
      if (state.drawer) fillDrawer(state.drawer);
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
      doc.getElementById('adImport').onclick = importPlayers;
      var csvCols = [
        {
          label: tx('Joueur'),
          value: function (p) {
            return p.name;
          },
        },
      ].concat(
        d.teams.map(function (t) {
          return {
            label: t.name,
            value: function (p) {
              var m = membership(p, t.id);
              return m ? '#' + m.number + ' ' + position(m.position).code : '';
            },
          };
        })
      );
      wireList(
        {
          page: 'players',
          columns: [nameCol, teamsCol],
          sort: { key: 'name', dir: 'asc' },
          file: 'joueurs.csv',
          shown: rows,
        },
        openDrawer
      );
      doc.getElementById('adCsv').onclick = function () {
        download('joueurs.csv', toCsv(csvCols, rows));
      };
    }

    // ------------------------------------------------------------------------------------------ composition (board)
    function chip(p, teamId) {
      var m = teamId ? membership(p, teamId) : null;
      return (
        '<div class="ad-chip' +
        posClass(m ? m.position : firstPos(p)) +
        '" draggable="true" data-player="' +
        esc(p.id) +
        '">' +
        '<span class="ad-num">' +
        (m ? m.number : firstNumber(p)) +
        '</span><div><b>' +
        esc(p.name) +
        '</b>' +
        (m ? pill(m.position) : posPills(p) || '<span class="ad-mut">' + tx('sans équipe') + '</span>') +
        '</div>' +
        (m
          ? '<button class="ad-x" title="' +
            tx('Retirer de l’équipe') +
            '" data-remove="' +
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
          var pl = sortRoster(playersOfTeam(d, t.id), t.id, state.compoSort);
          return (
            '<section class="ad-col ad-card" data-team="' +
            esc(t.id) +
            '"><header><b>' +
            esc(t.name) +
            '</b><span class="ad-mut">' +
            pl.length +
            '</span></header>' +
            '<div class="ad-drop" data-team="' +
            esc(t.id) +
            '">' +
            (pl
              .map(function (p) {
                return chip(p, t.id);
              })
              .join('') || '<div class="ad-empty">' + tx('Glissez un joueur ici') + '</div>') +
            '</div></section>'
          );
        })
        .join('');
      var pool = sortPool(
        d.players.filter(function (p) {
          return !q || p.name.toLowerCase().indexOf(q) >= 0;
        }),
        state.compoSort
      )
        .map(function (p) {
          return chip(p, null);
        })
        .join('');
      renderShell(
        '<h1>' +
          tx('Composition des équipes') +
          '</h1><div class="ad-mut">' +
          tx(
            'Glissez un joueur du club sur une équipe pour l’y ajouter ; cliquez sur un joueur pour régler son poste et son numéro.'
          ) +
          '</div>' +
          // The order of the players in every team (UI-ADMIN-64): number, name or position.
          '<div class="ad-bar ad-sortbar"><div class="ad-seg" role="radiogroup" aria-label="' +
          tx('Ordre des joueurs') +
          '" id="adCompoSort">' +
          COMPO_SORTS.map(function (x) {
            return (
              '<button role="radio" data-compo-sort="' +
              x.key +
              '" aria-checked="' +
              (x.key === (state.compoSort || 'number')) +
              '">' +
              x.label +
              '</button>'
            );
          }).join('') +
          '</div></div>' +
          // The players of the club: a section of its own above the teams, folded by default (UI-ADMIN-44).
          '<details class="ad-card ad-pool" id="adPoolBox"' +
          (state.poolOpen ? ' open' : '') +
          '><summary><b>' +
          tx('Joueurs du club') +
          '</b><span class="ad-mut">' +
          d.players.length +
          '</span><span class="ad-mut ad-pool-hint">' +
          tx('Ouvrez pour glisser un joueur sur une équipe') +
          '</span></summary>' +
          '<input class="ad-in" id="adQ" placeholder="' +
          tx('Rechercher…') +
          '" value="' +
          esc(state.filter.q) +
          '">' +
          '<div class="ad-drop pool">' +
          (pool || '<div class="ad-empty">' + tx('Aucun joueur') + '</div>') +
          '</div></details>' +
          '<div class="ad-board">' +
          (cols || '<p class="ad-note">' + tx('Aucune équipe.') + '</p>') +
          '</div>'
      );
      doc.getElementById('adPoolBox').ontoggle = function (e) {
        state.poolOpen = e.target.open;
      };
      all('[data-compo-sort]').forEach(function (b) {
        b.onclick = function () {
          state.compoSort = b.getAttribute('data-compo-sort');
          renderTeams();
        };
      });
      doc.getElementById('adQ').oninput = function (e) {
        state.filter.q = e.target.value;
        var keep = e.target.selectionStart;
        renderTeams();
        var el = doc.getElementById('adQ');
        el.focus();
        el.setSelectionRange(keep, keep);
      };
      all('[data-remove]').forEach(function (b) {
        b.onclick = function (e) {
          e.stopPropagation();
          var parts = b.getAttribute('data-remove').split(':');
          call('admin_remove_membership', { p_team: parts[0], p_player: parts[1] }).then(function () {
            toast(tx('Joueur retiré de l’équipe'));
            return load();
          }, fail);
        };
      });
      all('.ad-chip').forEach(function (c) {
        c.onclick = function () {
          openDrawer(c.getAttribute('data-player'));
        };
        c.ondragstart = function (e) {
          if (!canRoster()) return e.preventDefault(); // a scorer reads only (UI-ADMIN-59)
          state.dragId = c.getAttribute('data-player');
          if (e.dataTransfer) e.dataTransfer.setData('text/plain', state.dragId);
        };
      });
      all('.ad-drop[data-team]').forEach(function (zone) {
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

    // Adds the player to the team with the position he has elsewhere and the first free number; the sheet then lets the
    // administrator correct them.
    function addToTeam(playerId, teamId) {
      var p = state.data.players.filter(function (x) {
        return x.id === playerId;
      })[0];
      if (!p) return;
      if (membership(p, teamId)) return toast(tx('Ce joueur est déjà dans cette équipe.'), true);
      var n = nextFreeNumber(state.data, teamId);
      if (n == null) return toast(tx('L’équipe est complète.'), true);
      call('admin_set_membership', {
        p_team: teamId,
        p_player: playerId,
        p_position: defaultPosition(p),
        p_number: n,
      }).then(function () {
        toast(tx('Joueur ajouté à l’équipe (n° {n})', { n: n }));
        return load();
      }, fail);
    }

    // « ⬆ Importer CSV » (variant A, UI-ADMIN-52): a team and a file (Nom Prénom, Poste, Numéro), then the preview of each
    // line; nothing is saved before « Importer ». A name already in the club is the same player (never a double).
    var IMPORT_STATUS = {
      new: ['new', tx('Nouveau joueur')],
      known: ['known', tx('Déjà au club : ajouté à l’équipe')],
      update: ['warn', tx('Déjà dans l’équipe : poste et n° mis à jour')],
      same: ['known', tx('Déjà dans l’équipe, inchangé')],
    };
    var IMPORT_MODEL = tx('\uFEFFNom Prénom;Poste;Numéro\r\nDupont Léa;Passeur;4\r\nMartin Chloé;Central;9\r\n');
    function importPlayers() {
      var teams = state.data.teams;
      if (!teams.length)
        return toast(tx('Créez d’abord une équipe : le poste et le numéro appartiennent à une équipe.'), true);
      var old = doc.getElementById('adModal');
      if (old) old.remove();
      var box = doc.createElement('div');
      box.id = 'adModal';
      box.className = 'ad-modal';
      doc.body.appendChild(box);
      var pick = {
        team: state.filter.teamId && teamById(state.data, state.filter.teamId) ? state.filter.teamId : teams[0].id,
      };
      function close() {
        box.remove();
      }
      box.onclick = function (e) {
        if (e.target === box) close();
      };
      function step1(message) {
        box.innerHTML =
          '<div class="ad-card ad-modal-card" role="dialog" aria-modal="true" aria-labelledby="adImpT"><h2 id="adImpT">' +
          tx('Importer des joueurs') +
          '</h2>' +
          '<label class="ad-lbl" for="adImpTeam">' +
          tx('Équipe') +
          '</label><select class="ad-in" id="adImpTeam">' +
          teams
            .map(function (t) {
              return (
                '<option value="' +
                esc(t.id) +
                '"' +
                (t.id === pick.team ? ' selected' : '') +
                '>' +
                esc(t.name) +
                '</option>'
              );
            })
            .join('') +
          '</select><label class="ad-lbl" for="adImpFile">' +
          tx('Fichier CSV') +
          '</label>' +
          '<label class="ad-impdrop" id="adImpDrop">' +
          tx('Déposez le fichier ici ou {choose}', { choose: '<u>' + tx('choisissez-le') + '</u>' }) +
          '<input type="file" id="adImpFile" accept=".csv,.txt,text/csv"></label>' +
          '<div class="ad-note">' +
          tx('Colonnes : Nom Prénom, Poste, Numéro, dans cet ordre ou sous des en-têtes (une ligne par joueur).') +
          ' <a href="#" id="adImpModel">' +
          tx('Télécharger un modèle') +
          '</a></div>' +
          '<p class="ad-err" id="adFormErr" role="alert">' +
          esc(message || '') +
          '</p><div class="ad-bar"><button type="button" class="ad-btn ghost" id="adFormNo">' +
          tx('Annuler') +
          '</button></div></div>';
        doc.getElementById('adFormNo').onclick = close;
        doc.getElementById('adImpTeam').onchange = function (e) {
          pick.team = e.target.value;
        };
        doc.getElementById('adImpModel').onclick = function (e) {
          e.preventDefault();
          download('modele-joueurs.csv', IMPORT_MODEL);
        };
        var drop = doc.getElementById('adImpDrop');
        drop.ondragover = function (e) {
          e.preventDefault();
          drop.classList.add('on');
        };
        drop.ondragleave = function () {
          drop.classList.remove('on');
        };
        drop.ondrop = function (e) {
          e.preventDefault();
          drop.classList.remove('on');
          if (e.dataTransfer.files[0]) read(e.dataTransfer.files[0]);
        };
        doc.getElementById('adImpFile').onchange = function (e) {
          if (e.target.files[0]) read(e.target.files[0]);
        };
        doc.getElementById('adImpTeam').focus();
      }
      function read(file) {
        if (file.size > 1024 * 1024) return step1(tx('Fichier trop gros (1 Mo au plus).'));
        var reader = new FileReader();
        reader.onload = function () {
          var parsed = parsePlayersCsv(reader.result);
          if (parsed.error) return step1(parsed.error);
          pick.file = file.name;
          pick.plan = planImport(state.data, pick.team, parsed.rows);
          step2();
        };
        reader.onerror = function () {
          step1(tx('Le fichier n’a pas pu être lu.'));
        };
        reader.readAsText(file, 'utf-8');
      }
      function step2() {
        var plan = pick.plan,
          good = plan.filter(function (r) {
            return !r.error && r.status !== 'same';
          }),
          bad = plan.filter(function (r) {
            return r.error;
          }),
          team = teamById(state.data, pick.team);
        box.innerHTML =
          '<div class="ad-card ad-modal-card wide" role="dialog" aria-modal="true" aria-labelledby="adImpT"><h2 id="adImpT">' +
          tx('Aperçu : {lines}', { lines: plural(plan.length, tx('ligne'), tx('lignes')) }) +
          '</h2><div class="ad-mut">' +
          esc(pick.file) +
          ' → ' +
          esc(team.name) +
          '</div><div class="ad-imp-scroll"><table class="ad-imp"><thead><tr><th>' +
          tx('Ligne') +
          '</th><th>' +
          tx('Nom Prénom') +
          '</th><th>' +
          tx('Poste') +
          '</th><th>N°</th><th>' +
          tx('Résultat') +
          '</th></tr></thead><tbody>' +
          plan
            .map(function (r) {
              var st = r.error ? ['err', r.error] : IMPORT_STATUS[r.status];
              return (
                '<tr' +
                (r.error ? ' class="bad"' : '') +
                '><td>' +
                r.line +
                '</td><td>' +
                esc(r.name) +
                '</td><td>' +
                esc(r.pos ? position(r.pos).label : r.posText) +
                '</td><td>' +
                esc(r.number != null ? r.number : r.numberText) +
                '</td><td><span class="ad-imp-t ' +
                st[0] +
                '">' +
                esc(st[1]) +
                '</span></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div><div class="ad-imp-sum"><span>✔ ' +
          tx('{n} à importer', { n: good.length }) +
          '</span>' +
          (bad.length ? '<span>✖ ' + plural(bad.length, tx('ligne ignorée'), tx('lignes ignorées')) + '</span>' : '') +
          '</div><p class="ad-err" id="adFormErr" role="alert"></p><div class="ad-bar"><button type="button" class="ad-btn ghost" id="adImpBack">' +
          tx('Retour') +
          '</button>' +
          '<button type="button" class="ad-btn" id="adFormOk"' +
          (good.length ? '' : ' disabled') +
          '>' +
          (good.length
            ? tx('Importer {players}', { players: plural(good.length, tx('joueur'), tx('joueurs')) })
            : tx('Rien à importer')) +
          '</button></div></div>';
        doc.getElementById('adImpBack').onclick = function () {
          step1();
        };
        var ok = doc.getElementById('adFormOk');
        ok.onclick = function () {
          ok.disabled = true;
          ok.textContent = tx('Import en cours…');
          var doneCount = 0;
          var chain = good.reduce(function (p, r) {
            return p.then(function () {
              var id = r.playerId
                ? Promise.resolve(r.playerId)
                : call('admin_create_player', { p_club: state.clubId, p_name: r.name });
              return id
                .then(function (pid) {
                  return call('admin_set_membership', {
                    p_team: pick.team,
                    p_player: pid,
                    p_position: r.pos,
                    p_number: r.number,
                  });
                })
                .then(
                  function () {
                    doneCount++;
                  },
                  function (e) {
                    return Promise.reject({ line: r.line, error: e });
                  }
                );
            });
          }, Promise.resolve());
          chain.then(
            function () {
              close();
              toast(
                tx('{players} dans {team}', {
                  players: plural(doneCount, tx('joueur importé'), tx('joueurs importés')),
                  team: team.name,
                }) + (bad.length ? ' · ' + plural(bad.length, tx('ligne ignorée'), tx('lignes ignorées')) : '')
              );
              state.page = 'players';
              return load();
            },
            function (e) {
              close();
              toast(
                tx('Import arrêté à la ligne {line} ({error}) : {n} importé(s) avant.', {
                  line: e.line,
                  error: errorText(e.error),
                  n: doneCount,
                }),
                true
              );
              return load();
            }
          );
        };
        ok.focus();
      }
      step1();
    }

    // « + Nouveau joueur »: name, position and team (the position and the number belong to a team); the sheet of the
    // player opens afterwards (other teams, number).
    function newPlayer() {
      var teams = state.data.teams;
      K.formDialog({
        title: tx('Nouveau joueur'),
        submit: tx('Créer le joueur'),
        fields: [
          { id: 'name', label: tx('Nom Prénom'), placeholder: tx('Dupont Léa') },
          {
            id: 'team',
            label: tx('Équipe'),
            optional: true,
            options: [{ value: '', label: tx('— aucune pour l’instant —') }].concat(
              teams.map(function (t) {
                return { value: t.id, label: t.name };
              })
            ),
          },
          {
            id: 'pos',
            label: tx('Poste'),
            options: POSITIONS.map(function (p) {
              return { value: p.key, label: p.label };
            }),
          },
        ],
        note: tx('Le numéro est proposé automatiquement (modifiable dans la fiche).'),
        check: function (v) {
          return v.name ? '' : tx('Indiquez le nom du joueur.');
        },
        onSubmit: function (v) {
          return call('admin_create_player', { p_club: state.clubId, p_name: v.name }).then(function (id) {
            var n = v.team ? nextFreeNumber(state.data, v.team) : null;
            var link =
              v.team && n != null
                ? call('admin_set_membership', { p_team: v.team, p_player: id, p_position: v.pos, p_number: n })
                : null;
            return Promise.resolve(link)
              .then(function () {
                state.page = 'players';
                return load();
              })
              .then(function () {
                openDrawer(id);
              });
          });
        },
      });
    }

    // ------------------------------------------------------------------------------------------ player sheet
    // On « Joueurs » the sheet is a window over the list (with a dark backdrop that closes it); on « Composition » it
    // slides over the board.
    function openDrawer(playerId) {
      state.drawer = playerId;
      if (state.page === 'players') renderPlayers();
      else fillDrawer(playerId);
    }
    function fillDrawer(playerId) {
      var d = state.data;
      var p = d.players.filter(function (x) {
        return x.id === playerId;
      })[0];
      if (!p) return closeDrawer();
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
            '"><span class="ad-memteam"><span class="ad-num sm' +
            posClass(m.position) +
            '">' +
            m.number +
            '</span><span class="ad-chipteam">' +
            esc(t ? t.name : '?') +
            '</span></span>' +
            '<select class="ad-in" data-field="position"' +
            (canRoster() ? '' : ' disabled') +
            '>' +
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
            '"' +
            (canRoster() ? '' : ' disabled') +
            '>' +
            '<button class="ad-btn ghost sm" data-drop="' +
            esc(m.team_id) +
            '" title="' +
            tx('Retirer de l’équipe') +
            '">✕</button></div>'
          );
        })
        .join('');
      el.innerHTML =
        '<div class="ad-dhead"><h2>' +
        esc(p.name) +
        '</h2><button class="ad-btn ghost sm" id="adClose">' +
        tx('Fermer ✕') +
        '</button></div>' +
        // No photo of the player in the console (product owner 2026-12-26): the identity, then the teams.
        '<p class="ad-mut">' +
        tx('Identité du joueur : une seule fiche, quel que soit le nombre d’équipes.') +
        '</p>' +
        '<div class="ad-line"><label class="ad-mut" for="adName">' +
        tx('Nom') +
        '</label><input class="ad-in" id="adName" value="' +
        esc(p.name) +
        '"' +
        (isAdmin() ? '' : ' readonly') +
        '><button class="ad-btn ghost sm" id="adRenamePlayer">' +
        tx('Renommer') +
        '</button></div>' +
        // The licence is read and written by the administrators only (UI-ADMIN-32, -59).
        (isAdmin()
          ? '<div class="ad-line"><label class="ad-mut" for="adLicence">' +
            tx('Licence') +
            '</label><input class="ad-in" id="adLicence" maxlength="30" value="' +
            esc((state.extra && state.extra.licences && state.extra.licences[p.id]) || '') +
            '"><button class="ad-btn ghost sm" id="adSaveLicence" title="' +
            tx('Enregistrer la licence') +
            '">' +
            tx('Enregistrer') +
            '</button></div>' +
            '<p class="ad-mut ad-hint">' +
            tx('Numéro de licence : visible des administrateurs du club seulement.') +
            '</p>'
          : '') +
        '<h3>' +
        tx('Appartenances') +
        '</h3>' +
        (ms || '<p class="ad-mut">' + tx('Ce joueur n’est dans aucune équipe.') + '</p>') +
        (free.length
          ? '<div class="ad-add"><select class="ad-in" id="adAddTeam">' +
            free
              .map(function (t) {
                return '<option value="' + esc(t.id) + '">' + esc(t.name) + '</option>';
              })
              .join('') +
            '</select><button class="ad-btn ghost sm" id="adAdd">' +
            tx('+ Ajouter à cette équipe') +
            '</button></div>'
          : '') +
        '<div class="ad-dfoot"><button class="ad-btn ghost danger" id="adDelPlayer">' +
        tx('Supprimer le joueur') +
        '</button></div>';
      el.classList.add('on');
      var pop = state.page === 'players';
      el.classList.toggle('pop', pop);
      if (pop) {
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
      } else {
        el.removeAttribute('role');
        el.removeAttribute('aria-modal');
      }
      sheetBackdrop(pop);
      doc.getElementById('adClose').onclick = closeDrawer;
      doc.getElementById('adRenamePlayer').onclick = function () {
        call('admin_rename_player', { p_player: playerId, p_name: doc.getElementById('adName').value }).then(
          function () {
            toast(tx('Enregistré'));
            return load().then(function () {
              reopenDrawer(playerId);
            });
          },
          fail
        );
      };
      var saveLic = doc.getElementById('adSaveLicence');
      if (saveLic)
        saveLic.onclick = function () {
          call('admin_set_player_licence', {
            p_player: playerId,
            p_licence: doc.getElementById('adLicence').value,
          }).then(function () {
            toast(tx('Licence enregistrée'));
            return load().then(function () {
              reopenDrawer(playerId);
            });
          }, fail);
        };
      doc.getElementById('adDelPlayer').onclick = function () {
        if (root.confirm(tx('Supprimer « {name} » et toutes ses appartenances ?', { name: p.name })))
          call('admin_delete_player', { p_player: playerId }).then(function () {
            closeDrawer();
            toast(tx('Joueur supprimé'));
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
      all('.ad-mem', el).forEach(function (row) {
        var teamId = row.getAttribute('data-team');
        var save = function () {
          call('admin_set_membership', {
            p_team: teamId,
            p_player: playerId,
            p_position: row.querySelector('[data-field=position]').value,
            p_number: parseInt(row.querySelector('[data-field=number]').value, 10),
          }).then(
            function () {
              toast(tx('Enregistré'));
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
      if (state.drawer === playerId) fillDrawer(playerId);
    }
    function sheetBackdrop(show) {
      var back = doc.getElementById('adSheetBack');
      if (!show) {
        if (back) back.remove();
        return;
      }
      if (back) return;
      back = doc.createElement('div');
      back.id = 'adSheetBack';
      back.className = 'ad-sheetback';
      back.onclick = closeDrawer;
      doc.body.appendChild(back);
    }
    function closeDrawer() {
      var was = state.drawer;
      state.drawer = null;
      var el = doc.getElementById('adDrawer');
      if (el) el.classList.remove('on', 'pop');
      sheetBackdrop(false);
      var row = was && doc.querySelector('tr.row[data-row="' + was + '"]');
      if (row) row.focus();
      all('tr.row.sel').forEach(function (r) {
        r.classList.remove('sel');
      });
    }

    K.closeDrawer = closeDrawer;
    K.renderPlayers = renderPlayers;
    K.renderTeams = renderTeams;
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
