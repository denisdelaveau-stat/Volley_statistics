/* VollEYes administration (UI-ADMIN): clubs, teams, players and their memberships (position and number per team).
 * Pure model functions at the top (tested in Node, tests/unit/admin-model.test.js), page below. Every read and write is a
 * function of the server (supabase/migrations/008_players.sql): the rules (who may do what) are enforced there, the page
 * only displays the answer. Texts in French, translated by tx() (js/admin-i18n.js).
 * Spec: docs/specs/UI-ADMIN.md. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyAdmin = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  // The texts of the console are written in French and translated by tx() (js/admin-i18n.js, SYS-I18N-19).
  var I18N = root.VolleyAdminI18n || (typeof require === 'function' ? require('./admin-i18n.js') : null);
  function tx(french, params) {
    return I18N ? I18N.t(french, params) : french;
  }
  function locale() {
    return I18N ? I18N.locale() : 'fr-FR';
  }
  // The word typed to confirm a deletion: SUPPRIMER or its translation, both accepted.
  function deleteWord() {
    return tx('SUPPRIMER');
  }
  // Compared without case nor accents (a Greek tonos, the dot of the Turkish İ).
  function isDeleteWord(value) {
    var plain = function (s) {
      return String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase();
    };
    var w = plain(value);
    return w === 'SUPPRIMER' || w === plain(deleteWord());
  }

  var POSITIONS = [
    { key: 'oh', code: 'R4', label: tx('Réceptionneur-attaquant') },
    { key: 'opp', code: 'Po', label: tx('Pointu') },
    { key: 'mb', code: 'C', label: tx('Central') },
    { key: 'setter', code: 'Pa', label: tx('Passeur') },
    { key: 'libero', code: 'L', label: tx('Libéro') },
  ];
  var ERRORS = {
    NUMBER_TAKEN: tx('Ce numéro est déjà pris dans cette équipe.'),
    NAME_TAKEN: tx('Une équipe du club porte déjà ce nom.'),
    NOT_FOUND: tx('Élément introuvable ou accès refusé.'),
    LAST_ADMIN: tx('Le club doit garder au moins un administrateur.'),
    OWNER_PROTECTED: tx(
      'L’administrateur principal ne peut ni changer de rôle ni être retiré : il transmet d’abord sa responsabilité.'
    ),
    OWNER_MUST_TRANSFER: tx(
      'Transmettez d’abord la responsabilité d’administrateur principal à un autre administrateur.'
    ),
    INVALID_REQUEST: tx('Valeur non valide.'),
    BLOCKED: tx('Ce compte est bloqué : débloquez-le d’abord.'),
    TEAM_BUSY: tx('Un autre supporter partage déjà un match de cette équipe.'),
    UNAUTHENTICATED: tx('Connectez-vous.'),
    CITY_NEEDED: tx('Indiquez la ville du club pour apparaître dans l’annuaire.'),
    PERSONAL: tx('Un club personnel n’apparaît jamais dans l’annuaire.'),
    CLUB_NAME_TAKEN: tx('Un club de cette ville porte déjà ce nom dans l’annuaire. Précisez le nom ou contactez-nous.'),
    ONLY_ADMIN: tx(
      'Ce compte est le seul administrateur d’un club : nommez un autre administrateur, ou supprimez d’abord le club.'
    ),
    PLATFORM_ACCOUNT: tx('Un compte administrateur de la plateforme ne se supprime pas ici.'),
    NOT_SUSPENDED: tx('Suspendez d’abord le club : seul un club suspendu peut être supprimé.'),
    SUSPENDED: tx('Ce club est suspendu : il ne peut pas apparaître dans l’annuaire.'),
    FORBIDDEN: tx(
      'Votre compte n’est pas autorisé à créer un club. Demandez l’autorisation à l’administrateur de la plateforme.'
    ),
    TOO_SOON: tx('Une lecture vient d’être faite ou demandée : réessayez dans 10 minutes.'),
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
  // Order of the players of a team on the page « Composition » (UI-ADMIN-64): by number (default), name or position
  // (the order of the positions of the court, then the number).
  var COMPO_SORTS = [
    { key: 'number', label: tx('Numéro') },
    { key: 'name', label: tx('Nom') },
    { key: 'position', label: tx('Poste') },
  ];
  function sortRoster(list, teamId, key) {
    var posIndex = function (p) {
      var k = membership(p, teamId).position;
      for (var i = 0; i < POSITIONS.length; i++) if (POSITIONS[i].key === k) return i;
      return POSITIONS.length;
    };
    var num = function (p) {
      return membership(p, teamId).number;
    };
    return list.slice().sort(function (a, b) {
      if (key === 'name') return String(a.name).localeCompare(String(b.name), 'fr') || num(a) - num(b);
      if (key === 'position') return posIndex(a) - posIndex(b) || num(a) - num(b);
      return num(a) - num(b);
    });
  }
  // The same order for the players of the club (the pool above the teams): by the number or the position of the first
  // team (a player without team last), or by name; the name settles the ties.
  function sortPool(list, key) {
    var first = function (p) {
      return p.memberships.length ? orderedMemberships(p)[0] : null;
    };
    var posIndex = function (p) {
      var m = first(p);
      if (!m) return POSITIONS.length + 1;
      for (var i = 0; i < POSITIONS.length; i++) if (POSITIONS[i].key === m.position) return i;
      return POSITIONS.length;
    };
    var num = function (p) {
      var m = first(p);
      return m ? m.number : 1e9;
    };
    var byName = function (a, b) {
      return String(a.name).localeCompare(String(b.name), 'fr');
    };
    return list.slice().sort(function (a, b) {
      if (key === 'name') return byName(a, b);
      if (key === 'position') return posIndex(a) - posIndex(b) || num(a) - num(b) || byName(a, b);
      return num(a) - num(b) || byName(a, b);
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
  // The role of the account in the club shown (UI-ADMIN-59, migration 042): ADMIN does everything, COACH changes the
  // memberships of the players (team, position, number), SCORER reads. The platform administrator is ADMIN.
  function myRole() {
    if (state.platform) return 'ADMIN';
    var c = (state.clubs || []).filter(function (x) {
      return x.id === state.clubId;
    })[0];
    return (c && c.role) || 'ADMIN';
  }
  // A coach or a scorer to whom no team is given sees nothing but a message (UI-ADMIN-60).
  function noTeams() {
    var d = state.data;
    return !!(d && d.scope === 'TEAMS' && !d.teams.length);
  }
  function renderNoTeams() {
    state.page = 'overview';
    renderShell(
      headHtml(tx('Vue d’ensemble'), esc(state.data.club.name)) +
        '<div class="ad-card ad-noteams"><p><b>' +
        tx('Aucune équipe ne vous est confiée pour l’instant.') +
        '</b></p>' +
        '<p class="ad-mut">' +
        tx(
          'Demandez à l’administrateur du club de vous confier vos équipes : elles apparaîtront ici, avec leurs joueurs et leurs matchs.'
        ) +
        '</p></div>'
    );
  }
  function isAdmin() {
    return myRole() === 'ADMIN';
  }
  function canRoster() {
    return myRole() !== 'SCORER';
  }
  function initials(name) {
    // Letters and digits only: « Club (test) » gives « CT », never « C( » (product owner 2026-12-31).
    var w = String(name)
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean);
    return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
  }
  function errorText(error) {
    var text = String((error && (error.message || error.details)) || '');
    for (var k in ERRORS) if (text.indexOf(k) === 0) return ERRORS[k];
    return tx('Une erreur est survenue. Réessayez.');
  }

  // ------------------------------------------------------------------------------------------ console C1 (pure)
  // Channels of the subscribers (SYS-SHARE-45, -48), in the order of subscription_sources.
  var CHANNELS = [
    { key: 'qr', label: tx('QR au bord du terrain') },
    { key: 'poster', label: tx('Affiche') },
    { key: 'insta', label: tx('Instagram') },
    { key: 'invite', label: tx('Invitation d’un supporter') },
    { key: 'notify', label: tx('« Être prévenu » en direct') },
    { key: 'directory', label: tx('Annuaire « Clubs »') },
    { key: 'link', label: tx('Lien copié / autre') },
  ];
  // Levels of a team (SYS-SHARE-47).
  var LEVELS = [
    {
      key: 'NONE',
      label: tx('NON SUIVABLE'),
      note: tx('Personne ne peut suivre cette équipe ; elle n’est pas dans l’annuaire.'),
    },
    {
      key: 'LINK',
      label: tx('PAR LIEN'),
      note: tx('Suivable avec le lien d’abonnement du club ; pas dans l’annuaire.'),
    },
    {
      key: 'PUBLIC',
      label: tx('PUBLIQUE'),
      note: tx('Suivable, et visible dans l’annuaire « Clubs » quand le club y apparaît.'),
    },
  ];
  function levelOf(follow) {
    if (!follow) return null;
    return follow.public ? 'PUBLIC' : follow.followable ? 'LINK' : 'NONE';
  }
  function level(key) {
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].key === key) return LEVELS[i];
    return null;
  }
  function channelLabel(key) {
    for (var i = 0; i < CHANNELS.length; i++) if (CHANNELS[i].key === key) return CHANNELS[i].label;
    return CHANNELS[CHANNELS.length - 1].label;
  }
  // Natural order: numbers as numbers, text without case or accents (« Équipe 10 » after « Équipe 9 »); empty last.
  function compareValues(a, b) {
    var ea = a == null || a === '',
      eb = b == null || b === '';
    if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1;
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), 'fr', { numeric: true, sensitivity: 'base' });
  }
  // columns: [{ key, value(row) }]; sort: { key, dir: 'asc' | 'desc' }. Empty values stay at the end both ways.
  function sortRows(rows, columns, sort) {
    var col = null;
    for (var i = 0; i < columns.length; i++) if (sort && columns[i].key === sort.key) col = columns[i];
    var list = rows.slice();
    if (!col) return list;
    var dir = sort.dir === 'desc' ? -1 : 1;
    return list.sort(function (x, y) {
      var a = col.value(x),
        b = col.value(y);
      var ea = a == null || a === '',
        eb = b == null || b === '';
      if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1;
      return dir * compareValues(a, b);
    });
  }
  // A text that starts like a formula (= + - @, tab, return) is prefixed with « ' » so that Excel shows it as text and never
  // runs it (CSV injection); a plain number such as -3 or +2,5 % stays a number.
  function csvCell(v) {
    var s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s) && !/^[-+]?\d+([.,]\d+)?\s?%?$/.test(s)) s = "'" + s;
    return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  // The rows and columns shown, for Excel in French: UTF-8 with BOM, « ; » between cells (FR-LST-06).
  function toCsv(columns, rows) {
    var lines = [
      columns.map(function (c) {
        return csvCell(c.label);
      }),
    ];
    rows.forEach(function (r) {
      lines.push(
        columns.map(function (c) {
          return csvCell(c.text ? c.text(r) : c.value(r));
        })
      );
    });
    return (
      '﻿' +
      lines
        .map(function (l) {
          return l.join(';');
        })
        .join('\r\n') +
      '\r\n'
    );
  }
  // Points of attention of the overview: [{ text, page }].
  function attention(data, extra) {
    var out = [];
    if (!data) return out;
    var alone = data.players.filter(function (p) {
      return !p.memberships.length;
    }).length;
    if (alone)
      out.push({
        text: alone > 1 ? tx('{n} joueurs sans équipe', { n: alone }) : tx('{n} joueur sans équipe', { n: alone }),
        page: 'players',
      });
    data.teams.forEach(function (t) {
      if (!playersOfTeam(data, t.id).length)
        out.push({ text: tx('Équipe « {name} » : aucun joueur', { name: t.name }), page: 'team-list' });
    });
    var invites = (extra && extra.invites) || 0;
    if (invites)
      out.push({
        text:
          invites > 1
            ? tx('{n} invitations en attente de réponse', { n: invites })
            : tx('{n} invitation en attente de réponse', { n: invites }),
        page: 'members',
      });
    var declined = (extra && extra.refused) || 0;
    if (declined)
      out.push({
        text:
          declined > 1
            ? tx('{n} invitations refusées', { n: declined })
            : tx('{n} invitation refusée', { n: declined }),
        page: 'members',
      });
    var follow = (extra && extra.follow) || null;
    if (follow) {
      var none = follow.filter(function (f) {
        return levelOf(f) === 'NONE';
      }).length;
      var pub = follow.filter(function (f) {
        return levelOf(f) === 'PUBLIC';
      }).length;
      if (none)
        out.push({
          text:
            none > 1
              ? tx('{n} équipes non suivables : aucun abonné possible', { n: none })
              : tx('{n} équipe non suivable : aucun abonné possible', { n: none }),
          page: 'team-list',
        });
      var dir = extra.dir;
      if (dir && dir.listed && !pub)
        out.push({ text: tx('Club dans l’annuaire sans équipe publique'), page: 'team-list' });
      if (dir && !dir.listed && !dir.personal && pub)
        out.push({ text: tx('Équipes publiques, mais le club n’est pas dans l’annuaire'), page: 'clubs' });
    }
    return out;
  }

  // ------------------------------------------------------------------------------------------ CSV import (UI-ADMIN-52)
  // Same reading as the roster import of the application (team-management.js): « , » « ; » or tab, quotes, headers
  // with or without accents; positions in French, in English or as the codes of the console.
  function plainKey(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\p{L}\p{N}]/gu, '');
  }
  // Same person when the names match without case, accents and extra spaces.
  function nameKey(s) {
    return String(s || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ');
  }
  var POSITION_WORDS = {
    oh: 'oh',
    r4: 'oh',
    ra: 'oh',
    outside: 'oh',
    outsidehitter: 'oh',
    receptionneur: 'oh',
    receptionneuse: 'oh',
    receptionneurattaquant: 'oh',
    receptionneuseattaquante: 'oh',
    attaquant: 'oh',
    attaquante: 'oh',
    opp: 'opp',
    po: 'opp',
    opposite: 'opp',
    pointu: 'opp',
    pointue: 'opp',
    mb: 'mb',
    c: 'mb',
    middle: 'mb',
    middleblocker: 'mb',
    central: 'mb',
    centrale: 'mb',
    setter: 'setter',
    set: 'setter',
    pa: 'setter',
    passeur: 'setter',
    passeuse: 'setter',
    libero: 'libero',
    lib: 'libero',
    l: 'libero',
  };
  function positionOf(word) {
    return POSITION_WORDS[plainKey(word)] || '';
  }
  var HEADERS = {
    name: ['nomprenom', 'prenomnom', 'nom', 'name', 'joueur', 'joueuse', 'player'],
    pos: ['poste', 'position', 'role'],
    number: ['numero', 'number', 'num', 'no', 'n', 'maillot'],
  };
  // The words of the language of the console are read too (SYS-I18N-19).
  HEADERS.name.push(plainKey(tx('Nom Prénom')), plainKey(tx('Nom')), plainKey(tx('Joueur')));
  HEADERS.pos.push(plainKey(tx('Poste')));
  HEADERS.number.push(plainKey(tx('Numéro')));
  POSITIONS.forEach(function (p) {
    var word = plainKey(p.label);
    if (word && !POSITION_WORDS[word]) POSITION_WORDS[word] = p.key;
  });
  function csvLine(line, sep) {
    var out = [],
      cell = '',
      quoted = false;
    for (var i = 0; i < line.length; i++) {
      var c = line.charAt(i);
      if (c === '"') {
        if (quoted && line.charAt(i + 1) === '"') {
          cell += '"';
          i++;
        } else quoted = !quoted;
      } else if (c === sep && !quoted) {
        out.push(cell.trim());
        cell = '';
      } else cell += c;
    }
    out.push(cell.trim());
    return out;
  }
  // { rows: [{ line, name, pos, posText, number, numberText }] } or { error }.
  function parsePlayersCsv(text) {
    var lines = String(text || '')
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .split('\n');
    var first = -1;
    for (var k = 0; k < lines.length; k++)
      if (lines[k].trim()) {
        first = k;
        break;
      }
    if (first < 0) return { error: tx('Le fichier est vide.') };
    var head = lines[first],
      sep = [';', ',', '\t'].sort(function (a, b) {
        return head.split(b).length - head.split(a).length;
      })[0],
      keys = csvLine(head, sep).map(plainKey),
      col = {};
    Object.keys(HEADERS).forEach(function (f) {
      for (var i = 0; i < HEADERS[f].length && col[f] == null; i++) {
        var at = keys.indexOf(HEADERS[f][i]);
        if (at >= 0) col[f] = at;
      }
    });
    var start = first + 1;
    if (col.name == null || col.pos == null || col.number == null) {
      // No line of headers: the columns are Nom Prénom, Poste, Numéro in that order, when the first line reads so.
      var cells0 = csvLine(head, sep);
      if (cells0.length < 3 || !positionOf(cells0[1]) || !/^#?\d{1,2}$/.test(cells0[2]))
        return { error: tx('Colonnes attendues : Nom Prénom, Poste, Numéro (avec ou sans ligne d’en-têtes).') };
      col = { name: 0, pos: 1, number: 2 };
      start = first;
    }
    var rows = [];
    for (var j = start; j < lines.length; j++) {
      if (!lines[j].trim()) continue;
      var cells = csvLine(lines[j], sep),
        name = (cells[col.name] || '').replace(/^'(?=[=+\-@])/, '').replace(/\s+/g, ' '),
        posText = cells[col.pos] || '',
        numberText = (cells[col.number] || '').replace(/^#/, '');
      rows.push({
        line: j + 1,
        name: name,
        pos: positionOf(posText),
        posText: posText,
        number: /^\d{1,2}$/.test(numberText) ? +numberText : null,
        numberText: numberText,
      });
    }
    if (!rows.length) return { error: tx('Aucun joueur sous la ligne des colonnes.') };
    return { rows: rows };
  }
  // What each line will do in the team: status new (player created), known (player of the club added to the team),
  // update (already in the team: position and number set), same (nothing to change) or error (line ignored).
  function planImport(data, teamId, rows) {
    var byName = {},
      holder = {},
      seenName = {},
      seenNumber = {};
    data.players.forEach(function (p) {
      byName[nameKey(p.name)] = p;
      var m = membership(p, teamId);
      if (m) holder[m.number] = p;
    });
    return rows.map(function (r) {
      var out = {
        line: r.line,
        name: r.name,
        pos: r.pos,
        posText: r.posText,
        number: r.number,
        numberText: r.numberText,
      };
      var key = nameKey(r.name),
        p = byName[key] || null,
        m = p ? membership(p, teamId) : null,
        h = r.number == null ? null : holder[r.number];
      if (!r.name) out.error = tx('Nom manquant');
      else if (r.name.length > 80) out.error = tx('Nom trop long');
      else if (!r.pos)
        out.error = r.posText ? tx('Poste inconnu « {text} »', { text: r.posText }) : tx('Poste manquant');
      else if (r.number == null)
        out.error = r.numberText ? tx('Numéro non valide « {text} »', { text: r.numberText }) : tx('Numéro manquant');
      else if (seenName[key]) out.error = tx('Déjà en ligne {line}', { line: seenName[key] });
      else if (seenNumber[r.number])
        out.error = tx('N° {n} déjà pris (ligne {line})', { n: r.number, line: seenNumber[r.number] });
      else if (h && h !== p) out.error = tx('N° {n} déjà pris par {name}', { n: r.number, name: h.name });
      if (out.error) return out;
      seenName[key] = r.line;
      seenNumber[r.number] = r.line;
      out.playerId = p ? p.id : null;
      out.status = !p ? 'new' : !m ? 'known' : m.position === r.pos && m.number === r.number ? 'same' : 'update';
      return out;
    });
  }

  var model = {
    POSITIONS: POSITIONS,
    parsePlayersCsv: parsePlayersCsv,
    planImport: planImport,
    positionOf: positionOf,
    CHANNELS: CHANNELS,
    LEVELS: LEVELS,
    position: position,
    teamById: teamById,
    membership: membership,
    nextFreeNumber: nextFreeNumber,
    defaultPosition: defaultPosition,
    playersOfTeam: playersOfTeam,
    filterPlayers: filterPlayers,
    initials: initials,
    errorText: errorText,
    levelOf: levelOf,
    channelLabel: channelLabel,
    compareValues: compareValues,
    sortRows: sortRows,
    toCsv: toCsv,
    attention: attention,
  };
  if (!root || !root.document) return model;

  // ------------------------------------------------------------------------------------------ page
  var doc = root.document;
  var state = {
    platform: false,
    clubs: [],
    clubId: null,
    data: null,
    extra: { follow: null, sources: null, dir: null, matches: null, planned: null },
    cal: { view: 'upcoming', teamId: '' }, // page « Calendrier » (P1)
    dirs: {},
    dirsAsked: {},
    platformData: {},
    page: 'overview',
    filter: { q: '', teamId: '', position: '' },
    q: {},
    sort: {},
    sel: {},
    focus: null,
    drawer: null,
    dragId: null,
  };
  var $app = doc.getElementById('adminApp');

  // HTML escaping of js/shared-dom.js (SYS-SEC), loaded by admin.html before this module.
  var esc = root.VolleyDom.esc;
  function client() {
    return root.VolleyAccount.client();
  }
  // Logo of the club for the MVP card (js/admin-media.js): the block, then its preview and its buttons.
  function mediaBlock(kind, id, path, head) {
    var m = root.VolleyAdminMedia;
    return m ? m.block({ kind: kind, id: id, path: path, esc: esc, head: head }) : '';
  }
  function mediaWire(scope, after) {
    var m = root.VolleyAdminMedia;
    if (!m || !scope) return;
    m.hydrate(scope, client);
    m.wire(scope, {
      client: client,
      call: call,
      clubId: state.clubId,
      toast: toast,
      fail: fail,
      done: function () {
        return load().then(after || function () {});
      },
    });
  }
  function call(name, args) {
    return Promise.resolve().then(function () {
      var c = client();
      if (!c) return Promise.reject({ message: 'UNCONFIGURED' });
      return Promise.resolve(c.rpc(name, args)).then(function (r) {
        if (r && r.error) return Promise.reject(r.error);
        return r ? r.data : null;
      });
    });
  }
  // A read that the page can do without: null when refused or missing (a coach, an older server).
  function soft(promise) {
    return promise.then(
      function (v) {
        return v == null ? null : v;
      },
      function () {
        return null;
      }
    );
  }
  function clubMatches(clubId) {
    return Promise.resolve().then(function () {
      var c = client();
      if (!c || typeof c.from !== 'function') return null;
      var q = c.from('matches').select('id, title, status, created_at').eq('club_id', clubId);
      return Promise.resolve(q.order('created_at', { ascending: false })).then(function (r) {
        if (r && r.error) return Promise.reject(r.error);
        return (r && r.data) || [];
      });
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
    if (!state.clubId) {
      render();
      return Promise.resolve();
    }
    var mine = ++loadSeq;
    var id = state.clubId;
    return Promise.all([
      call('admin_club', { p_club: id }),
      soft(call('team_follow_counts', { p_club: id })),
      soft(call('subscription_sources', { p_club: id })),
      soft(call('club_directory_settings', { p_club: id })),
      soft(clubMatches(id)),
      soft(call('club_planned_matches', { p_club: id })),
      soft(call('admin_publication', { p_club: id })),
      soft(call('club_official_sources', { p_club: id })),
      soft(call('club_identity', { p_club: id })),
      soft(call('player_licences', { p_club: id })),
      state.platform ? soft(call('club_storage', { p_club: id })) : Promise.resolve(null),
      soft(call('club_supporter_broadcasts', { p_club: id })),
    ]).then(function (r) {
      if (mine !== loadSeq) return; // an older answer must never replace a newer one (a slow server answers out of order)
      state.data = r[0];
      state.extra = {
        follow: r[1],
        sources: r[2],
        dir: r[3],
        matches: r[4],
        planned: r[5],
        pub: r[6],
        official: r[7],
        identity: r[8],
        licences: r[9] || {},
        storage: r[10] || null,
        sup: r[11],
      };
      if (r[3]) state.dirs[id] = r[3];
      render();
    });
  }

  // The class of the colour of a position (UI-ADMIN-54): ' p-R4' … ; '' when the player has no team.
  function posClass(posKey) {
    return posKey ? ' p-' + position(posKey).code : '';
  }
  // The teams of a player in the order of the teams of the club, so that « his first team » does not depend on the order
  // the server answers (UI-ADMIN-67).
  function orderedMemberships(p) {
    var teams = state.data ? state.data.teams : [];
    var at = function (m) {
      for (var i = 0; i < teams.length; i++) if (teams[i].id === m.team_id) return i;
      return teams.length;
    };
    return p.memberships.slice().sort(function (a, b) {
      return at(a) - at(b);
    });
  }
  function firstPos(p) {
    return p.memberships.length ? orderedMemberships(p)[0].position : '';
  }
  // The positions of a player, one pill per different position, and the number of his first team: what the cards of
  // the pages Joueurs and Composition (club pool) show (UI-ADMIN-67).
  function posPills(p) {
    var seen = {};
    return orderedMemberships(p)
      .filter(function (m) {
        if (seen[m.position]) return false;
        seen[m.position] = true;
        return true;
      })
      .map(function (m) {
        return pill(m.position);
      })
      .join(' ');
  }
  function firstNumber(p) {
    return p.memberships.length ? esc(String(orderedMemberships(p)[0].number)) : '–';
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
  function lvlPill(key) {
    var l = level(key);
    return l ? '<span class="ad-lvl ' + l.key + '">' + l.label + '</span>' : '<span class="ad-mut">—</span>';
  }
  function followOf(teamId) {
    var f = state.extra.follow || [];
    for (var i = 0; i < f.length; i++) if (f[i].id === teamId) return f[i];
    return null;
  }
  // French puts 0 in the singular, the other languages of the console in the plural.
  function plural(n, one, many) {
    var several = locale() === 'fr-FR' ? n > 1 : n !== 1;
    return n + ' ' + (several ? many : one);
  }
  function day(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString(locale());
  }
  function all(sel, el) {
    return Array.prototype.slice.call((el || $app).querySelectorAll(sel));
  }

  // ------------------------------------------------------------------------------------------ shell
  // Shell of mock-up « B + C » (UI-ADMIN-36, 2026-12-24): a top bar (logo, club / platform switch, who is signed in),
  // a night-blue menu with icons in two groups, a breadcrumb above the page.
  var ICONS = {
    overview: 'M3 11l9-8 9 8M5 10v10h14V10',
    clubs: 'M4 21V8l8-5 8 5v13M9 21v-6h6v6',
    'team-list':
      'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.5 3-6 6-6s6 2.5 6 6M17 11.5a2.5 2.5 0 1 0 0-5M15 14c3 0 6 2 6 5',
    calendar: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
    teams: 'M4 4h16v16H4zM4 12h16M12 4v16',
    players: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
    health: 'M3 12h4l3-8 4 16 3-8h4',
    requests: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5',
    accounts: 'M16 11a3 3 0 1 0 0-6M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M18 15c2.5.5 4 2.5 4 6',
    subscriptions: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4',
    matches: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 9c5 1 12 1 17 0M5 18c3-5 4-10 2-15M19 18c-3-5-4-10-2-15',
    links: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
    followers: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21h4',
    members: 'M16 11a3 3 0 1 0 0-6M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M18 15c2.5.5 4 2.5 4 6',
    'club-matches': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 9c5 1 12 1 17 0M5 18c3-5 4-10 2-15M19 18c-3-5-4-10-2-15',
    stats: 'M4 20V11M10 20V5M16 20v-8M21 20H3',
    soon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  };
  var TITLES = {
    overview: tx('Vue d’ensemble'),
    clubs: tx('Clubs'),
    members: tx('Effectif'),
    followers: tx('Abonnés'),
    'club-matches': tx('Matchs'),
    'team-list': tx('Équipes'),
    calendar: tx('Calendrier'),
    teams: tx('Composition'),
    players: tx('Joueurs'),
    health: tx('Santé'),
    stats: tx('Statistiques'),
  };
  function icon(page) {
    return (
      '<svg class="ad-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ICONS[page] || ICONS.soon) + '"/></svg>'
    );
  }
  function navLink(page, label, count) {
    return (
      '<a data-page="' +
      page +
      '" class="' +
      (state.page === page ? 'on' : '') +
      '">' +
      icon(page) +
      '<span>' +
      label +
      '</span>' +
      (count == null ? '' : '<i>' + count + '</i>') +
      '</a>'
    );
  }
  function onPlatformPage() {
    return state.page === 'health' || state.page === 'stats' || !!K.PLATFORM[state.page];
  }
  function crumbHtml() {
    var page = K.PLATFORM[state.page] ? K.PLATFORM[state.page].title : TITLES[state.page];
    if (state.page === 'clubs' && K.singleClub()) page = tx('Club');
    if (!page) return '';
    var club = state.clubs.filter(function (c) {
      return c.id === state.clubId;
    })[0];
    var where = onPlatformPage() ? tx('Plateforme') : club ? club.name : tx('Administration');
    return '<p class="ad-crumb">' + esc(where) + ' <span aria-hidden="true">/</span> <b>' + esc(page) + '</b></p>';
  }
  function whoHtml() {
    var me = root.VolleyAccount.state ? root.VolleyAccount.state() : {};
    var email = (me && me.email) || '';
    var initials = email
      .split('@')[0]
      .split(/[._-]+/)
      .map(function (w) {
        return w.charAt(0);
      })
      .join('')
      .slice(0, 2)
      .toUpperCase();
    if (!initials) initials = '?';
    return (
      '<div class="ad-who" title="' +
      esc(email) +
      '"><span><b>' +
      esc(email) +
      '</b><small>' +
      (state.platform
        ? tx('Administrateur plateforme')
        : { ADMIN: tx('Administrateur du club'), COACH: tx('Coach du club'), SCORER: tx('Marqueur du club') }[
            myRole()
          ]) +
      '</small></span><span class="ad-av" aria-hidden="true">' +
      esc(initials) +
      '</span></div>'
    );
  }
  // The language picker of the public pages (js/page-i18n.js), in the top bar and on the sign-in screen: a choice opens
  // the console again in that language (SYS-I18N-19).
  function mountLanguages() {
    var box = $app.querySelector('.langs');
    if (box && root.VolleyPageI18n && root.VolleyPageI18n.mount) root.VolleyPageI18n.mount(box);
  }
  function renderShell(inner) {
    var drawer = doc.getElementById('adDrawer');
    if (drawer && drawer.parentNode !== doc.body) doc.body.appendChild(drawer); // kept when the page is drawn again
    var d = state.data;
    var pd = state.platformData;
    var plat = onPlatformPage();
    // The logo and the name of the club, next to VollEYes (UI-ADMIN-56; on a phone they take its place). No club
    // selector: a club is opened from the page Clubs (product owner 2026-12-31), so the name is always written.
    var shown = !plat && d && d.club ? d.club : null;
    var clubHead = shown
      ? '<div class="ad-clubid" title="' +
        esc(shown.name) +
        '"><span class="ad-clublogo">' +
        (shown.logo_path
          ? '<img alt="" data-media-src="' + esc(shown.logo_path) + '">'
          : '<span aria-hidden="true">' + esc(initials(shown.name)) + '</span>') +
        '</span><b class="ad-clubname">' +
        esc(shown.name) +
        '</b></div>'
      : '';
    $app.innerHTML =
      '<header class="ad-top' +
      (shown ? ' has-club' : '') +
      '"><div class="ad-logo"><i></i><img class="brand-logo" src="images/brand/volleyes.svg" alt="VollEYes"></div>' +
      clubHead +
      '<div class="ad-space" role="group" aria-label="' +
      tx('Espace') +
      '">' +
      (state.platform
        ? '<button type="button" id="adPlat" class="' + (plat ? 'on' : '') + '">' + tx('Plateforme') + '</button>'
        : '') +
      '</div>' +
      '<div class="langs"></div>' +
      whoHtml() +
      '<button class="ad-btn ghost sm" id="adOut">' +
      tx('Se déconnecter') +
      '</button>' +
      '<button type="button" class="ad-burger" id="adMenu" aria-expanded="false" aria-controls="adNav" aria-label="' +
      tx('Menu') +
      '">☰</button>' +
      '</header>' +
      '<aside class="ad-side"><nav id="adNav">' +
      '<small class="ad-nav-h">' +
      tx('CLUB') +
      '</small>' +
      navLink('overview', tx('Vue d’ensemble')) +
      (K.singleClub() ? navLink('clubs', tx('Club')) : navLink('clubs', tx('Clubs'), state.clubs.length)) +
      (d && isAdmin() ? navLink('members', tx('Effectif'), K.membersCount()) : '') + // UI-ADMIN-55: right under the club
      (d && isAdmin() ? navLink('followers', tx('Abonnés'), K.followersCount()) : '') +
      // Order of the product owner, 2026-12-26 (UI-ADMIN-55): Club, Staff, Équipes, Joueurs, Composition, Matchs,
      // Calendrier.
      (d && !noTeams()
        ? navLink('team-list', tx('Équipes'), d.teams.length) +
          navLink('players', tx('Joueurs'), d.players.length) +
          navLink('teams', tx('Composition')) +
          navLink('club-matches', tx('Matchs'), K.matchBadge()) +
          navLink('calendar', tx('Calendrier'), state.extra.planned ? K.calendarCount() : null)
        : '') +
      (state.platform
        ? '<small class="ad-nav-h">' +
          tx('PLATEFORME') +
          '</small>' +
          navLink('stats', tx('Statistiques')) +
          navLink(
            'health',
            tx('Santé') +
              (pd.health && pd.health.alerts.length ? ' <b class="ad-hdot" title="' + tx('À regarder') + '"></b>' : '')
          ) +
          navLink(
            'requests',
            tx('Demandes'),
            pd.requests
              ? pd.requests.filter(function (q) {
                  return q.state === 'PENDING';
                }).length || null
              : null
          ) +
          navLink('accounts', tx('Comptes'), pd.accounts ? pd.accounts.length : null) +
          navLink('subscriptions', tx('Abonnés'), pd.subscriptions ? pd.subscriptions.length : null) +
          navLink('matches', tx('Matchs'), pd.matches ? pd.matches.length : null) +
          navLink('links', tx('Liens partagés'), pd.links ? pd.links.length : null)
        : '') +
      '</nav>' +
      '</aside>' +
      '<main>' +
      crumbHtml() +
      inner +
      '</main>';
    // What the role may not do is hidden (css/admin.css); the server refuses it anyway (migration 042).
    mountLanguages();
    doc.body.classList.toggle('ad-notadmin', !isAdmin());
    doc.body.classList.toggle('ad-readonly', !canRoster());
    var top = $app.querySelector('.ad-top');
    if (shown && shown.logo_path && root.VolleyAdminMedia) root.VolleyAdminMedia.hydrate(top, client);
    var platBtn = doc.getElementById('adPlat');
    if (platBtn)
      platBtn.onclick = function () {
        if (!onPlatformPage()) go('requests');
      };
    doc.getElementById('adOut').onclick = function () {
      // A new page (UI-ADMIN-75): no data of the club stays in memory, no late answer draws the console over the sign-in screen.
      root.VolleyAccount.signOut().then(function () {
        root.location.reload();
      });
    };
    var burger = doc.getElementById('adMenu');
    burger.onclick = function () {
      var open = !$app.querySelector('.ad-side').classList.contains('open');
      $app.querySelector('.ad-side').classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    all('nav a[data-soon]').forEach(function (a) {
      a.onclick = function () {
        toast(a.getAttribute('title'));
      };
    });
    all('nav a[data-page]').forEach(function (a) {
      a.onclick = function () {
        go(a.getAttribute('data-page'));
      };
    });
    all('[data-go]').forEach(function (b) {
      b.onclick = function () {
        go(b.getAttribute('data-go'), b.getAttribute('data-sel'));
      };
    });
  }
  function go(page, selId) {
    if (state.page === 'players' && page !== 'players') K.closeDrawer();
    state.page = page;
    if (selId) state.sel[page] = selId;
    else if (page === 'team-list') state.sel[page] = null; // the menu opens the list of the teams (UI-ADMIN-61)
    render();
  }
  function selectClub(id) {
    if (id === state.clubId) return;
    state.clubId = id;
    state.filter = { q: '', teamId: '', position: '' };
    state.sel['team-list'] = null;
    K.closeDrawer();
    load();
  }

  // ------------------------------------------------------------------------------------------ lists (C1)
  // o: { page, columns: [{ key, label, value(row), html(row)?, text(row)?, num? }], rows, attr, empty, search(row) }
  function listHtml(o) {
    var sort = state.sort[o.page] || o.sort || { key: o.columns[0].key, dir: 'asc' };
    var q = String(state.q[o.page] || '')
      .trim()
      .toLowerCase();
    var rows = o.rows;
    if (q)
      rows = rows.filter(function (r) {
        return (
          o.columns
            .map(function (c) {
              return c.text ? c.text(r) : c.value(r);
            })
            .join(' ')
            .toLowerCase()
            .indexOf(q) >= 0
        );
      });
    rows = sortRows(rows, o.columns, sort);
    o.shown = rows;
    var head = o.columns
      .map(function (c) {
        var s = sort.key === c.key ? (sort.dir === 'desc' ? 'descending' : 'ascending') : 'none';
        return (
          '<th data-sort="' +
          c.key +
          '" aria-sort="' +
          s +
          '"' +
          (c.num ? ' class="num"' : '') +
          '>' +
          esc(c.label) +
          '</th>'
        );
      })
      .join('');
    var body = rows
      .map(function (r) {
        return (
          '<tr class="row' +
          (o.selected === r.id ? ' sel' : '') +
          '" tabindex="0" data-row="' +
          esc(r.id) +
          '"' +
          (o.attr ? ' data-' + o.attr + '="' + esc(r.id) + '"' : '') +
          '>' +
          o.columns
            .map(function (c) {
              var v = c.html ? c.html(r) : esc(c.text ? c.text(r) : c.value(r));
              return '<td' + (c.num ? ' class="num"' : '') + '>' + v + '</td>';
            })
            .join('') +
          '</tr>'
        );
      })
      .join('');
    return (
      '<div class="ad-card"><table><thead><tr>' +
      head +
      '</tr></thead><tbody>' +
      (body ||
        '<tr><td colspan="' +
          o.columns.length +
          '" class="ad-mut" style="padding:24px">' +
          esc(o.empty || tx('Aucune ligne.')) +
          '</td></tr>') +
      '</tbody></table></div><p class="ad-mut">' +
      plural(rows.length, o.unit[0], o.unit[1]) +
      (o.hint ? ' · ' + o.hint : '') +
      '</p>'
    );
  }
  function searchHtml(page, placeholder) {
    return (
      '<input class="ad-in" id="adQ" placeholder="' +
      esc(placeholder) +
      '" value="' +
      esc(state.q[page] || '') +
      '" aria-label="' +
      tx('Rechercher') +
      '">'
    );
  }
  // Sorting, search, CSV, click, Enter and the arrows of a list drawn by listHtml.
  function wireList(o, onSelect) {
    all('th[data-sort]').forEach(function (th) {
      th.onclick = function () {
        var k = th.getAttribute('data-sort');
        var cur = state.sort[o.page] || o.sort || { key: o.columns[0].key, dir: 'asc' };
        state.sort[o.page] = { key: k, dir: cur.key === k && cur.dir === 'asc' ? 'desc' : 'asc' };
        render();
      };
    });
    var q = doc.getElementById('adQ');
    if (q && o.page !== 'players')
      q.oninput = function (e) {
        state.q[o.page] = e.target.value;
        var keep = e.target.selectionStart;
        render();
        var again = doc.getElementById('adQ');
        again.focus();
        again.setSelectionRange(keep, keep);
      };
    var csv = doc.getElementById('adCsv');
    if (csv)
      csv.onclick = function () {
        download(o.file, toCsv(o.columns, o.shown || []));
      };
    var rows = all('tr.row[data-row]');
    rows.forEach(function (r, i) {
      var id = r.getAttribute('data-row');
      r.onclick = function () {
        state.focus = id;
        onSelect(id);
      };
      r.onkeydown = function (e) {
        var next = null;
        if (e.key === 'ArrowDown') next = rows[i + 1];
        else if (e.key === 'ArrowUp') next = rows[i - 1];
        else if (e.key === 'Enter') next = r;
        if (!next) return;
        e.preventDefault();
        state.focus = next.getAttribute('data-row');
        onSelect(state.focus);
      };
    });
    if (state.focus) {
      var f = $app.querySelector('tr.row[data-row="' + state.focus + '"]');
      if (f) f.focus();
      state.focus = null;
    }
  }
  function download(name, text) {
    var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
    var a = doc.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    doc.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 0);
  }
  function split(list, detail) {
    return (
      '<div class="ad-split"><section class="ad-list">' +
      list +
      '</section><section class="ad-detail" id="adDetail">' +
      detail +
      '</section></div>'
    );
  }
  function headHtml(title, sub, buttons) {
    return (
      '<div class="ad-head"><h1>' +
      esc(title) +
      '</h1>' +
      (buttons || '') +
      '</div>' +
      (sub ? '<div class="ad-mut">' + sub + '</div>' : '')
    );
  }
  var CSV_BTN =
    '<button class="ad-btn ghost sm" id="adCsv" title="' +
    tx('Exporter les lignes affichées') +
    '">' +
    tx('⬇ CSV') +
    '</button>';

  // ------------------------------------------------------------------------------------------ wizard (UI-ADMIN-35)
  function wizardContext() {
    return {
      app: $app,
      state: state,
      esc: esc,
      call: call,
      toast: toast,
      fail: fail,
      load: load,
      client: client,
      levels: LEVELS,
      positions: POSITIONS,
      nextFreeNumber: nextFreeNumber,
      storage: root.localStorage,
      done: function (finished) {
        state.page = 'overview';
        if (finished) toast(tx('Votre club est prêt.'));
        return load();
      },
    };
  }
  function renderWizard() {
    root.VolleyAdminWizard.open(wizardContext());
  }
  // A club with no team yet, that nobody has set up and nobody left for later, opens the wizard by itself.
  function wizardWanted() {
    var W = root.VolleyAdminWizard;
    if (!W || !state.data || state.platform || !isAdmin() || (state.data.teams || []).length) return false; // an administrator only
    var ctx = wizardContext();
    return !W.finished(ctx) && !W.postponed(ctx);
  }
  function render() {
    if (state.page === 'stats') {
      if (state.platform) return K.renderStats();
      state.page = 'overview';
    }
    if (state.page === 'health') {
      if (state.platform) return K.renderHealth();
      state.page = 'overview';
    }
    if (K.PLATFORM[state.page]) {
      if (state.platform) return K.renderPlatform(state.page);
      state.page = 'overview';
    }
    if (state.page === 'wizard' && state.data && root.VolleyAdminWizard && isAdmin()) return renderWizard();
    if (state.page === 'wizard') state.page = 'overview';
    if (!state.data) {
      if (state.page === 'overview' || state.page === 'clubs')
        return renderShell(headHtml(tx('Administration'), tx('Aucun club ouvert.')));
      return;
    }
    if (noTeams() && state.page !== 'clubs') return renderNoTeams();
    if (state.page === 'teams') K.renderTeams();
    else if (state.page === 'players') K.renderPlayers();
    else if (state.page === 'team-list') K.renderTeamList();
    else if (state.page === 'calendar') K.renderCalendar();
    else if (state.page === 'clubs') K.renderClubs();
    else if (state.page === 'members') K.renderMembers();
    else if (state.page === 'followers') K.renderFollowers();
    else if (state.page === 'club-matches') K.renderClubMatches();
    else K.renderOverview();
  }

  // ------------------------------------------------------------------------------------------ sign-in and start
  // Sign-in screen « A » (UI-ADMIN-39, 2026-12-24): one card with two modes (password | link by e-mail), « mot de passe
  // oublié », the confirmation of a link sent, and the choice of a new password after a reset link.
  function loginBack() {
    return String(root.location.href).split('#')[0].split('?')[0] + '?console';
  }
  function renderLogin(message, mode, email) {
    mode = mode || 'pw';
    email = email || '';
    var acc = root.VolleyAccount;
    var title = {
      pw: tx('Connexion à la console'),
      link: tx('Connexion à la console'),
      forgot: tx('Mot de passe oublié'),
      sent: tx('Regardez votre boîte e-mail'),
      newpw: tx('Nouveau mot de passe'),
    }[mode];
    var sub = {
      pw: tx('Gérez votre club, vos équipes et vos joueurs.'),
      link: tx('Pas besoin de mot de passe : un lien vous ouvre la console.'),
      forgot: tx('On vous envoie un lien pour en choisir un nouveau.'),
      sent: '',
      newpw: tx('Choisissez-le pour les prochaines connexions (8 caractères au moins).'),
    }[mode];
    function field(id, label, type, value, extra) {
      return (
        '<label>' +
        label +
        '<input class="ad-in" id="' +
        id +
        '" type="' +
        type +
        '" value="' +
        esc(value || '') +
        '" ' +
        (extra || '') +
        ' required></label>'
      );
    }
    var tabs =
      mode === 'pw' || mode === 'link'
        ? '<div class="ad-ltabs" role="tablist"><button type="button" role="tab" id="adTabPw" class="' +
          (mode === 'pw' ? 'on' : '') +
          '" aria-selected="' +
          (mode === 'pw') +
          '">' +
          tx('Mot de passe') +
          '</button><button type="button" role="tab" id="adTabLink" class="' +
          (mode === 'link' ? 'on' : '') +
          '" aria-selected="' +
          (mode === 'link') +
          '">' +
          tx('Lien par e-mail') +
          '</button></div>'
        : '';
    var body;
    if (mode === 'pw')
      body =
        '<form id="adForm">' +
        field('adEmail', tx('Adresse e-mail'), 'email', email, 'autocomplete="username"') +
        field('adPass', tx('Mot de passe'), 'password', '', 'autocomplete="current-password"') +
        '<button class="ad-btn" type="submit">' +
        tx('Se connecter') +
        '</button></form>' +
        '<div class="ad-llinks"><button type="button" class="ad-lnk" id="adForgot">' +
        tx('Mot de passe oublié ?') +
        '</button><a class="ad-lnk" href="club-request.html">' +
        tx('Demander la création de mon club') +
        '</a></div>';
    else if (mode === 'link')
      body =
        '<form id="adForm">' +
        field('adEmail', tx('Adresse e-mail'), 'email', email, 'autocomplete="username"') +
        '<button class="ad-btn" type="submit">' +
        tx('Recevoir un lien') +
        '</button></form>';
    else if (mode === 'forgot')
      body =
        '<form id="adForm">' +
        field('adEmail', tx('Adresse e-mail'), 'email', email, 'autocomplete="username"') +
        '<button class="ad-btn" type="submit">' +
        tx('Envoyer le lien') +
        '</button></form><div class="ad-llinks"><button type="button" class="ad-lnk" id="adBack">' +
        tx('← Retour') +
        '</button></div>';
    else if (mode === 'sent')
      body =
        '<p class="ad-lnote" role="status">' +
        tx('Lien envoyé à {email}. Ouvrez-le sur cet appareil. Rien reçu ? Regardez vos courriers indésirables.', {
          email: '<b>' + esc(email) + '</b>',
        }) +
        '</p>' +
        '<button class="ad-btn" type="button" id="adAgain">' +
        tx('Renvoyer le lien') +
        '</button><div class="ad-llinks"><button type="button" class="ad-lnk" id="adBack">' +
        tx('Changer d’adresse') +
        '</button></div>';
    else
      body =
        '<form id="adForm">' +
        field('adNew', tx('Nouveau mot de passe'), 'password', '', 'autocomplete="new-password"') +
        field('adNew2', tx('Confirmez-le'), 'password', '', 'autocomplete="new-password"') +
        '<button class="ad-btn" type="submit">' +
        tx('Enregistrer et entrer') +
        '</button></form><div class="ad-llinks"><button type="button" class="ad-lnk" id="adCancelPw">' +
        tx('Plus tard') +
        '</button></div>';
    $app.innerHTML =
      '<div class="ad-login ad-lw"><div class="langs"></div><div class="ad-lcard"><div class="ad-logo"><i></i><img class="brand-logo" src="images/brand/volleyes.svg" alt="VollEYes"></div><h1>' +
      title +
      '</h1>' +
      (sub ? '<p class="ad-mut">' + sub + '</p>' : '') +
      tabs +
      body +
      (message ? '<p class="ad-lerr" role="alert">' + esc(message) + '</p>' : '') +
      '</div></div>';
    mountLanguages();
    function go2(m, msg, mail) {
      renderLogin(msg, m, mail != null ? mail : (doc.getElementById('adEmail') || {}).value || email);
    }
    function wire(id, fn) {
      var el = doc.getElementById(id);
      if (el) el.onclick = fn;
    }
    wire('adTabPw', function () {
      go2('pw');
    });
    wire('adTabLink', function () {
      go2('link');
    });
    wire('adForgot', function () {
      go2('forgot');
    });
    wire('adBack', function () {
      go2(mode === 'sent' ? 'link' : 'pw', '', email);
    });
    wire('adCancelPw', function () {
      acc.endRecovery();
      start();
    });
    wire('adAgain', function () {
      acc.sendLink(email, loginBack()).then(function (r) {
        go2(r && r.ok ? 'sent' : 'link', r && r.ok ? '' : sendError(r), email);
      });
    });
    var form = doc.getElementById('adForm');
    if (form)
      form.onsubmit = function (e) {
        e.preventDefault();
        var mail = (doc.getElementById('adEmail') || {}).value;
        if (mode === 'pw')
          return acc.signIn(mail, doc.getElementById('adPass').value).then(function (r) {
            if (r && r.ok === false)
              return go2(
                'pw',
                r.error === acc.UNCONFIRMED
                  ? tx('Adresse à confirmer : ouvrez le lien de l’e-mail reçu à l’inscription, puis connectez-vous.')
                  : tx('E-mail ou mot de passe incorrect. Vous pouvez aussi recevoir un lien par e-mail.'),
                mail
              );
            start();
          });
        if (mode === 'link' || mode === 'forgot')
          return (mode === 'link' ? acc.sendLink(mail, loginBack()) : acc.resetPassword(mail, loginBack())).then(
            function (r) {
              if (r && r.ok) return go2('sent', '', mail);
              go2(mode, sendError(r), mail);
            }
          );
        var p = doc.getElementById('adNew').value;
        if (p !== doc.getElementById('adNew2').value)
          return go2('newpw', tx('Les deux mots de passe sont différents.'));
        if (p.length < 8) return go2('newpw', tx('Au moins 8 caractères.'));
        acc.updatePassword(p).then(function (r) {
          if (r && r.ok) return start();
          go2('newpw', tx('Impossible d’enregistrer ce mot de passe. Réessayez.'));
        });
      };
  }
  function sendError(r) {
    var e = String((r && r.error) || '');
    return /rate|limit|seconds/i.test(e)
      ? tx('Trop d’e-mails envoyés pour l’instant. Réessayez dans quelques minutes.')
      : tx('L’e-mail n’est pas parti. Vérifiez l’adresse et réessayez.');
  }

  // The link of the e-mail of the approval comes back with the tokens in the address (implicit flow, it works on any
  // device): they are read first, then removed from the address.
  function takeLinkSession() {
    var h = String(root.location.hash || '');
    if (h.indexOf('access_token=') < 0) return Promise.resolve();
    var p = new root.URLSearchParams(h.replace(/^#/, ''));
    root.history.replaceState(null, '', root.location.pathname + root.location.search);
    var c = client();
    if (!c || !c.auth || !c.auth.setSession) return Promise.resolve();
    return Promise.resolve(
      c.auth.setSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token') })
    ).then(
      function () {},
      function () {}
    );
  }
  // The link of an e-mail can open the console although the console did not ask for it: the page is written in the e-mail
  // when it is sent, and Supabase puts its « Site URL » when it gets none. Only the links asked here (« ?console ») and
  // the invitation of a club (« ?bienvenue=1 ») are taken: any other one goes to « Connexion », which says that the
  // address is confirmed, even when an administrator is signed in on this device (SYS-SHARE-53).
  function foreignLink() {
    var q = root.location.search,
      back = q + root.location.hash;
    if (!/[?&](code|error)=|#(.*&)?error=/.test(back) || /[?&](console|bienvenue=1)\b/.test(q)) return '';
    return 'connexion.html' + (q ? q + '&valide=1' : '?valide=1') + root.location.hash;
  }
  function canCreateClub() {
    return Promise.resolve()
      .then(function () {
        return client().from('profiles').select('can_create_club').eq('id', root.VolleyAccount.userId()).limit(1);
      })
      .then(
        function (r) {
          return !!(r && r.data && r.data[0] && r.data[0].can_create_club);
        },
        function () {
          return false;
        }
      );
  }
  function noClubYet() {
    $app.innerHTML =
      '<div class="ad-login ad-card"><h1>' +
      tx('Administration') +
      '</h1><p class="ad-mut">' +
      tx('Aucun club à administrer avec ce compte.') +
      '</p><button class="ad-btn" id="adNewClub">' +
      tx('Créer mon club') +
      '</button> <a class="ad-btn ghost" href="index.html">' +
      tx('Retour à l’appli') +
      '</a></div>';
    doc.getElementById('adNewClub').onclick = K.createClub;
  }
  // The name of the tab and the label of the player drawer, written in French in admin.html (SYS-I18N-19).
  function translatePage() {
    doc.title = 'VollEYes · ' + tx('Administration');
    var drawer = doc.getElementById('adDrawer');
    if (drawer) drawer.setAttribute('aria-label', tx('Fiche joueur'));
  }
  function start() {
    var acc = root.VolleyAccount,
      foreign = foreignLink();
    translatePage();
    if (foreign) return root.location.replace(foreign);
    if (!acc.configured()) return renderLogin(tx('Le serveur n’est pas configuré sur cet appareil.'));
    var welcome = /[?&]bienvenue=1\b/.test(root.location.search);
    takeLinkSession()
      .then(function () {
        return acc.ready();
      })
      .then(function () {
        if (!acc.signedIn()) return renderLogin();
        if (acc.state && acc.state().recovery) return renderLogin('', 'newpw');
        Promise.all([call('admin_clubs', {}), soft(call('admin_me', {}))]).then(
          function (r) {
            state.clubs = r[0] || [];
            state.platform = !!(r[1] && r[1].platform);
            state.platformData = {};
            state.page = 'overview';
            if (!state.clubs.length && !state.platform) {
              // The console never shows itself to a person without a club: straight to the application (UI-ADMIN-74). Only
              // who asked for a club, or was allowed to create one, stays.
              return (welcome ? Promise.resolve(true) : canCreateClub()).then(function (can) {
                if (can) noClubYet();
                else root.location.replace('index.html');
              });
            }
            state.clubId = state.clubs.length ? state.clubs[0].id : null;
            if (!state.clubId) state.page = 'accounts';
            if (welcome && state.clubId) {
              state.page = 'wizard';
              root.history.replaceState(null, '', root.location.pathname);
            }
            load().then(function () {
              if (state.page === 'overview' && wizardWanted()) {
                state.page = 'wizard';
                render();
              }
            });
            if (state.platform) {
              K.loadHealth(); // the dot of « Santé » in the menu
              K.loadPlatform('requests'); // the count of the requests waiting
            }
          },
          function (e) {
            renderLogin(errorText(e));
          }
        );
      });
  }

  // « ? » of a help text (UI-ADMIN-05): shown on hover, or opened and closed by a click (touch screens, keyboard).
  doc.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.ad-help-btn');
    all('.ad-help.open', doc).forEach(function (h) {
      if (!btn || h !== btn.parentNode) {
        h.classList.remove('open');
        h.firstChild.setAttribute('aria-expanded', 'false');
      }
    });
    if (!btn) return;
    e.preventDefault();
    var open = btn.parentNode.classList.toggle('open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) keepInside(btn.nextSibling, btn.closest('#adDrawer, .ad-card') || doc.body);
  });
  // A narrow screen: the bubble is moved sideways so that it stays inside its window.
  function keepInside(tip, box) {
    tip.style.transform = '';
    var r = tip.getBoundingClientRect(),
      b = box.getBoundingClientRect(),
      dx = 0;
    if (r.left < b.left + 8) dx = b.left + 8 - r.left;
    else if (r.right > b.right - 8) dx = b.right - 8 - r.right;
    if (dx) tip.style.transform = 'translateX(' + Math.round(dx) + 'px)';
  }
  doc.addEventListener('keydown', function (e) {
    var form = doc.getElementById('adModal');
    if (e.key === 'Escape' && form) form.remove();
    else if (e.key === 'Escape' && state.drawer) K.closeDrawer();
  });
  // The pages of the console (js/admin-page-*.js, loaded before this file) are installed with the kernel K: the state,
  // the calls to the server and the helpers they share. Each page puts on K the names the others read.
  var K = {
    COMPO_SORTS: COMPO_SORTS,
    CSV_BTN: CSV_BTN,
    ERRORS: ERRORS,
    LEVELS: LEVELS,
    POSITIONS: POSITIONS,
    all: all,
    attention: attention,
    call: call,
    canRoster: canRoster,
    channelLabel: channelLabel,
    day: day,
    defaultPosition: defaultPosition,
    deleteWord: deleteWord,
    doc: doc,
    download: download,
    errorText: errorText,
    esc: esc,
    fail: fail,
    filterPlayers: filterPlayers,
    firstNumber: firstNumber,
    firstPos: firstPos,
    followOf: followOf,
    go: go,
    headHtml: headHtml,
    isAdmin: isAdmin,
    isDeleteWord: isDeleteWord,
    level: level,
    levelOf: levelOf,
    listHtml: listHtml,
    load: load,
    lvlPill: lvlPill,
    mediaBlock: mediaBlock,
    mediaWire: mediaWire,
    membership: membership,
    nameKey: nameKey,
    nextFreeNumber: nextFreeNumber,
    parsePlayersCsv: parsePlayersCsv,
    pill: pill,
    planImport: planImport,
    playersOfTeam: playersOfTeam,
    plural: plural,
    posClass: posClass,
    posPills: posPills,
    position: position,
    render: render,
    renderShell: renderShell,
    root: root,
    searchHtml: searchHtml,
    selectClub: selectClub,
    soft: soft,
    sortPool: sortPool,
    sortRoster: sortRoster,
    sortRows: sortRows,
    split: split,
    state: state,
    teamById: teamById,
    toCsv: toCsv,
    toast: toast,
    tx: tx,
    locale: locale,
    wireList: wireList,
  };
  (root.VolleyAdminPages || []).forEach(function (install) {
    install(K);
  });
  if (doc.getElementById('adminApp')) start();
  return model;
});
