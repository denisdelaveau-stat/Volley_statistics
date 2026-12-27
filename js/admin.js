/* Volley Horizon administration (UI-ADMIN): clubs, teams, players and their memberships (position and number per team).
 * Pure model functions at the top (tested in Node, tests/unit/admin-model.test.js), page below. Every read and write is a
 * function of the server (supabase/migrations/008_players.sql): the rules (who may do what) are enforced there, the page
 * only displays the answer. French only in this first version.
 * Spec: docs/specs/UI-ADMIN.md. */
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
    LAST_ADMIN: 'Le club doit garder au moins un administrateur.',
    OWNER_PROTECTED:
      'L’administrateur principal ne peut ni changer de rôle ni être retiré : il transmet d’abord sa responsabilité.',
    OWNER_MUST_TRANSFER: 'Transmettez d’abord la responsabilité d’administrateur principal à un autre administrateur.',
    INVALID_REQUEST: 'Valeur non valide.',
    UNAUTHENTICATED: 'Connectez-vous.',
    CITY_NEEDED: 'Indiquez la ville du club pour apparaître dans l’annuaire.',
    PERSONAL: 'Un club personnel n’apparaît jamais dans l’annuaire.',
    CLUB_NAME_TAKEN: 'Un club de cette ville porte déjà ce nom dans l’annuaire. Précisez le nom ou contactez-nous.',
    NOT_SUSPENDED: 'Suspendez d’abord le club : seul un club suspendu peut être supprimé.',
    SUSPENDED: 'Ce club est suspendu : il ne peut pas apparaître dans l’annuaire.',
    FORBIDDEN:
      'Votre compte n’est pas autorisé à créer un club. Demandez l’autorisation à l’administrateur de la plateforme.',
    TOO_SOON: 'Une lecture vient d’être faite ou demandée : réessayez dans 10 minutes.',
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
    { key: 'number', label: 'Numéro' },
    { key: 'name', label: 'Nom' },
    { key: 'position', label: 'Poste' },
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
      headHtml('Vue d’ensemble', esc(state.data.club.name)) +
        '<div class="ad-card ad-noteams"><p><b>Aucune équipe ne vous est confiée pour l’instant.</b></p>' +
        '<p class="ad-mut">Demandez à l’administrateur du club de vous confier vos équipes : elles apparaîtront ici, avec leurs joueurs et leurs matchs.</p></div>'
    );
  }
  function isAdmin() {
    return myRole() === 'ADMIN';
  }
  function canRoster() {
    return myRole() !== 'SCORER';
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

  // ------------------------------------------------------------------------------------------ console C1 (pure)
  // Channels of the subscribers (SYS-SHARE-45, -48), in the order of subscription_sources.
  var CHANNELS = [
    { key: 'qr', label: 'QR au bord du terrain' },
    { key: 'poster', label: 'Affiche' },
    { key: 'insta', label: 'Instagram' },
    { key: 'invite', label: 'Invitation d’un supporter' },
    { key: 'notify', label: '« Être prévenu » en direct' },
    { key: 'directory', label: 'Annuaire « Clubs »' },
    { key: 'link', label: 'Lien copié / autre' },
  ];
  // Levels of a team (SYS-SHARE-47).
  var LEVELS = [
    {
      key: 'NONE',
      label: 'NON SUIVABLE',
      note: 'Personne ne peut suivre cette équipe ; elle n’est pas dans l’annuaire.',
    },
    { key: 'LINK', label: 'PAR LIEN', note: 'Suivable avec le lien d’abonnement du club ; pas dans l’annuaire.' },
    {
      key: 'PUBLIC',
      label: 'PUBLIQUE',
      note: 'Suivable, et visible dans l’annuaire « Clubs » quand le club y apparaît.',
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
      out.push({ text: alone + (alone > 1 ? ' joueurs sans équipe' : ' joueur sans équipe'), page: 'players' });
    data.teams.forEach(function (t) {
      if (!playersOfTeam(data, t.id).length)
        out.push({ text: 'Équipe « ' + t.name + ' » : aucun joueur', page: 'team-list' });
    });
    var invites = (extra && extra.invites) || 0;
    if (invites)
      out.push({
        text: invites + (invites > 1 ? ' invitations en attente de réponse' : ' invitation en attente de réponse'),
        page: 'members',
      });
    var declined = (extra && extra.refused) || 0;
    if (declined)
      out.push({
        text: declined + (declined > 1 ? ' invitations refusées' : ' invitation refusée'),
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
          text: none + (none > 1 ? ' équipes non suivables' : ' équipe non suivable') + ' : aucun abonné possible',
          page: 'team-list',
        });
      var dir = extra.dir;
      if (dir && dir.listed && !pub) out.push({ text: 'Club dans l’annuaire sans équipe publique', page: 'team-list' });
      if (dir && !dir.listed && !dir.personal && pub)
        out.push({ text: 'Équipes publiques, mais le club n’est pas dans l’annuaire', page: 'clubs' });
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
      .replace(/[^a-z0-9]/g, '');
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
    if (first < 0) return { error: 'Le fichier est vide.' };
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
        return { error: 'Colonnes attendues : Nom Prénom, Poste, Numéro (avec ou sans ligne d’en-têtes).' };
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
    if (!rows.length) return { error: 'Aucun joueur sous la ligne des colonnes.' };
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
      if (!r.name) out.error = 'Nom manquant';
      else if (r.name.length > 80) out.error = 'Nom trop long';
      else if (!r.pos) out.error = r.posText ? 'Poste inconnu « ' + r.posText + ' »' : 'Poste manquant';
      else if (r.number == null)
        out.error = r.numberText ? 'Numéro non valide « ' + r.numberText + ' »' : 'Numéro manquant';
      else if (seenName[key]) out.error = 'Déjà en ligne ' + seenName[key];
      else if (seenNumber[r.number]) out.error = 'N° ' + r.number + ' déjà pris (ligne ' + seenNumber[r.number] + ')';
      else if (h && h !== p) out.error = 'N° ' + r.number + ' déjà pris par ' + h.name;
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
  function esc(s) {
    return root.VolleyDom.esc(s);
  }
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
  function plural(n, one, many) {
    return n + ' ' + (n > 1 ? many : one);
  }
  function day(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('fr-FR');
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
    members: 'M16 11a3 3 0 1 0 0-6M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M18 15c2.5.5 4 2.5 4 6',
    'club-matches': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 9c5 1 12 1 17 0M5 18c3-5 4-10 2-15M19 18c-3-5-4-10-2-15',
    stats: 'M4 20V11M10 20V5M16 20v-8M21 20H3',
    soon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  };
  var TITLES = {
    overview: 'Vue d’ensemble',
    clubs: 'Clubs',
    members: 'Staff',
    'club-matches': 'Matchs',
    'team-list': 'Équipes',
    calendar: 'Calendrier',
    teams: 'Composition',
    players: 'Joueurs',
    health: 'Santé',
    stats: 'Statistiques',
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
    return state.page === 'health' || state.page === 'stats' || !!PLATFORM[state.page];
  }
  function crumbHtml() {
    var page = PLATFORM[state.page] ? PLATFORM[state.page].title : TITLES[state.page];
    if (state.page === 'clubs' && singleClub()) page = 'Club';
    if (!page) return '';
    var club = state.clubs.filter(function (c) {
      return c.id === state.clubId;
    })[0];
    var where = onPlatformPage() ? 'Plateforme' : club ? club.name : 'Administration';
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
        ? 'Administrateur plateforme'
        : { ADMIN: 'Administrateur du club', COACH: 'Coach du club', SCORER: 'Marqueur du club' }[myRole()]) +
      '</small></span><span class="ad-av" aria-hidden="true">' +
      esc(initials) +
      '</span></div>'
    );
  }
  function renderShell(inner) {
    var drawer = doc.getElementById('adDrawer');
    if (drawer && drawer.parentNode !== doc.body) doc.body.appendChild(drawer); // kept when the page is drawn again
    var d = state.data;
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
    var pd = state.platformData;
    var plat = onPlatformPage();
    // The logo and the name of the club, next to Volley Horizon (UI-ADMIN-56; on a phone they take its place).
    var shown = !plat && d && d.club ? d.club : null;
    var clubHead = shown
      ? '<div class="ad-clubid"><span class="ad-clublogo">' +
        (shown.logo_path
          ? '<img alt="" data-media-src="' + esc(shown.logo_path) + '">'
          : '<span aria-hidden="true">' + esc(initials(shown.name)) + '</span>') +
        '</span>' +
        (singleClub() ? '<b class="ad-clubname">' + esc(shown.name) + '</b>' : '') +
        '</div>'
      : '';
    $app.innerHTML =
      '<header class="ad-top' +
      (shown ? ' has-club' : '') +
      '"><div class="ad-logo"><i></i><b>Volley <span>Horizon</span></b></div>' +
      clubHead +
      '<div class="ad-space" role="group" aria-label="Espace">' +
      // one club and no platform: nothing to choose, the breadcrumb names the club (UI-ADMIN-50)
      (clubs && !singleClub()
        ? '<select id="adClub" class="' + (plat ? '' : 'on') + '" aria-label="Club">' + clubs + '</select>'
        : '') +
      (state.platform
        ? '<button type="button" id="adPlat" class="' + (plat ? 'on' : '') + '">Plateforme</button>'
        : '') +
      '</div>' +
      whoHtml() +
      '<button class="ad-btn ghost sm" id="adOut">Se déconnecter</button>' +
      '<button type="button" class="ad-burger" id="adMenu" aria-expanded="false" aria-controls="adNav" aria-label="Menu">☰</button>' +
      '</header>' +
      '<aside class="ad-side"><nav id="adNav">' +
      '<small class="ad-nav-h">CLUB</small>' +
      navLink('overview', 'Vue d’ensemble') +
      (singleClub() ? navLink('clubs', 'Club') : navLink('clubs', 'Clubs', state.clubs.length)) +
      (d && isAdmin() ? navLink('members', 'Staff', membersCount()) : '') + // UI-ADMIN-55: right under the club
      // Order of the product owner, 2026-12-26 (UI-ADMIN-55): Club, Staff, Équipes, Joueurs, Composition, Matchs,
      // Calendrier.
      (d && !noTeams()
        ? navLink('team-list', 'Équipes', d.teams.length) +
          navLink('players', 'Joueurs', d.players.length) +
          navLink('teams', 'Composition') +
          navLink('club-matches', 'Matchs', matchBadge()) +
          navLink('calendar', 'Calendrier', state.extra.planned ? calendarCount() : null)
        : '') +
      (state.platform
        ? '<small class="ad-nav-h">PLATEFORME</small>' +
          navLink('stats', 'Statistiques') +
          navLink(
            'health',
            'Santé' + (pd.health && pd.health.alerts.length ? ' <b class="ad-hdot" title="À regarder"></b>' : '')
          ) +
          navLink(
            'requests',
            'Demandes',
            pd.requests
              ? pd.requests.filter(function (q) {
                  return q.state === 'PENDING';
                }).length || null
              : null
          ) +
          navLink('accounts', 'Comptes', pd.accounts ? pd.accounts.length : null) +
          navLink('subscriptions', 'Abonnés', pd.subscriptions ? pd.subscriptions.length : null) +
          navLink('matches', 'Matchs', pd.matches ? pd.matches.length : null) +
          navLink('links', 'Liens partagés', pd.links ? pd.links.length : null)
        : '') +
      '</nav>' +
      '</aside>' +
      '<main>' +
      crumbHtml() +
      inner +
      '</main>';
    // What the role may not do is hidden (css/admin.css); the server refuses it anyway (migration 042).
    doc.body.classList.toggle('ad-notadmin', !isAdmin());
    doc.body.classList.toggle('ad-readonly', !canRoster());
    var top = $app.querySelector('.ad-top');
    if (shown && shown.logo_path && root.VolleyAdminMedia) root.VolleyAdminMedia.hydrate(top, client);
    var sel = doc.getElementById('adClub');
    if (sel) {
      sel.onchange = function (e) {
        if (onPlatformPage()) state.page = 'overview';
        if (e.target.value === state.clubId) return render();
        selectClub(e.target.value);
      };
      // On a platform page, a click on the only club comes back to it (a change event would never fire).
      if (onPlatformPage() && state.clubs.length === 1)
        sel.onclick = function () {
          go('overview');
        };
    }
    var platBtn = doc.getElementById('adPlat');
    if (platBtn)
      platBtn.onclick = function () {
        if (!onPlatformPage()) go('requests');
      };
    doc.getElementById('adOut').onclick = function () {
      root.VolleyAccount.signOut().then(start);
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
    if (state.page === 'players' && page !== 'players') closeDrawer();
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
    closeDrawer();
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
          esc(o.empty || 'Aucune ligne.') +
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
      '" aria-label="Rechercher">'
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
  var CSV_BTN = '<button class="ad-btn ghost sm" id="adCsv" title="Exporter les lignes affichées">⬇ CSV</button>';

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
    if (isAdmin() && !membersOf()) loadMembers();
    var mem = membersOf();
    var warn = attention(
      d,
      Object.assign({}, x, {
        invites: mem && mem.data ? waiting(mem.data).length : 0,
        refused: mem && mem.data ? refused(mem.data).length : 0,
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
          esc((m.title || 'Match').replace(/_vs_/, ' – ')) +
          '</span><span class="ad-live">● DIRECT</span></div>'
        );
      })
      .join('');
    renderShell(
      headHtml('Vue d’ensemble', esc(d ? d.club.name : '')) +
        '<div class="ad-tiles">' +
        tile(d ? d.teams.length : null, 'équipes', 'team-list') +
        tile(d ? d.players.length : null, 'joueurs', 'players') +
        tile(total, 'abonnés') +
        tile(x.matches ? matches.length : null, 'matchs') +
        tile(x.matches ? live.length : null, 'en direct', null, live.length > 0) +
        '</div><div class="ad-grid2">' +
        '<div class="ad-box" id="adAttention"><h3>Points d’attention</h3>' +
        (warn || '<p class="ad-note">Rien à signaler.</p>') +
        '</div>' +
        '<div class="ad-box"><h3>Équipes les plus suivies</h3>' +
        (top || '<p class="ad-note">' + (x.follow ? 'Aucune équipe.' : 'Réservé aux membres du club.') + '</p>') +
        '</div>' +
        '<div class="ad-box"><h3>En direct</h3>' +
        (liveHtml || '<p class="ad-note">Aucun match en direct.</p>') +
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
          headHtml('Club', '', '<button class="ad-btn sm" id="adNewClub">+ Nouveau club</button>') +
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
      unit: ['club', 'clubs'],
      attr: 'club',
      selected: state.clubId,
      hint: 'le club choisi devient le club actif',
      rows: state.clubs.map(function (c) {
        var dir = state.dirs[c.id];
        return {
          id: c.id,
          name: c.name,
          city: dir ? dir.city : null,
          listed: dir ? dir.listed : null,
          status: dir ? (dir.suspended ? 'Suspendu' : 'Validé') : null,
        };
      }),
      columns: [
        {
          key: 'name',
          label: 'Club',
          value: function (r) {
            return r.name;
          },
        },
        {
          key: 'city',
          label: 'Ville',
          value: function (r) {
            return r.city;
          },
        },
        {
          key: 'status',
          label: 'Statut',
          value: function (r) {
            return r.status;
          },
          html: function (r) {
            return r.status
              ? '<span class="ad-ps ' + (r.status === 'Suspendu' ? 'b' : 'o') + '">' + esc(r.status) + '</span>'
              : '';
          },
        },
        {
          key: 'listed',
          label: 'Annuaire',
          value: function (r) {
            return r.listed == null ? null : r.listed ? 'Oui' : 'Non';
          },
        },
      ],
    };
    var list =
      headHtml('Clubs', '', CSV_BTN + '<button class="ad-btn sm" id="adNewClub">+ Nouveau club</button>') +
      '<div class="ad-bar">' +
      searchHtml('clubs', 'Rechercher un club ou une ville…') +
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
    if (!d) return '<div class="ad-ph">Choisissez un club.</div>';
    var dir = x.dir;
    var dirHtml;
    if (!dir) dirHtml = '<p class="ad-note">Annuaire : réservé aux membres du club (coach ou admin).</p>';
    else if (dir.personal) dirHtml = '<p class="ad-note">Un club personnel n’apparaît jamais dans l’annuaire.</p>';
    else
      dirHtml =
        '<div class="ad-idrow" data-id="city"><span class="ad-mut">Ville</span><span class="ad-idv">' +
        (dir.city ? esc(dir.city) : '<i class="ad-mut">Non renseignée</i>') +
        '</span><button class="ad-btn ghost sm" id="adCityEdit">Modifier</button></div>' +
        '<div class="ad-idrow" data-id="listed"><span class="ad-mut">Annuaire</span><span class="ad-idv ad-mut">' +
        (dir.listed ? 'Visible, avec ses équipes publiques' : 'Le club n’apparaît pas dans l’annuaire') +
        '</span><button class="ad-switch" role="switch" id="adListed" aria-checked="' +
        (dir.listed ? 'true' : 'false') +
        '" aria-label="Apparaître dans l’annuaire « Clubs »"></button></div>';
    var head =
      '<h2>' +
      esc(d.club.name) +
      '</h2><div class="ad-mut">' +
      plural(d.teams.length, 'équipe', 'équipes') +
      ' · ' +
      plural(d.players.length, 'joueur', 'joueurs') +
      (x.sources ? ' · ' + plural(x.sources.total, 'abonné', 'abonnés') : '') +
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
      ? '<p class="ad-note"><span class="ad-ps b">Suspendu</span> Le club est caché de toutes les pages publiques.</p><div style="margin:6px 0 10px"><button class="ad-btn sm" id="adSuspend" data-suspend="0">Rétablir le club</button> <button class="ad-btn sm ghost danger" id="adDeleteClub">Supprimer définitivement…</button></div>'
      : '<p class="ad-note"><span class="ad-ps o">Validé</span> Le club est actif.</p><div style="margin:6px 0 10px"><button class="ad-btn sm ghost danger" id="adSuspend" data-suspend="1">Suspendre le club</button></div>';
  }
  function suspendClub(on) {
    var c = state.clubs.filter(function (k) {
      return k.id === state.clubId;
    })[0];
    var go2 = function () {
      call('admin_suspend_club', { p_club: state.clubId, p_suspend: on }).then(function () {
        state.dirsAsked[state.clubId] = false;
        toast(on ? 'Club suspendu' : 'Club rétabli');
        return load();
      }, fail);
    };
    if (!on) return go2();
    formDialog({
      title: 'Suspendre le club',
      submit: 'Suspendre',
      fields: [],
      note:
        'Le club disparaît de l’annuaire et de toutes les pages publiques. Son administrateur ne peut plus l’y remettre tant que vous ne l’avez pas rétabli. ' +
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
      title: 'Supprimer le club',
      submit: 'Supprimer définitivement',
      fields: [{ id: 'name', label: 'Tapez le nom du club pour confirmer', placeholder: c.name }],
      note:
        'Le club « ' +
        c.name +
        ' » est effacé de la base avec ses équipes, ses joueurs, ses membres, ses matchs et ses liens. Cette action est définitive.',
      check: function (v) {
        return v.name === c.name ? '' : 'Le nom saisi ne correspond pas.';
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
            toast('Club supprimé');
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
      '<div class="ad-lbl">Stockage des matchs</div><div class="ad-mut">' +
      esc(st.used + ' / ' + st.quota + ' matchs (' + Math.round((100 * st.used) / st.quota) + ' %)') +
      '</div><div class="ad-kv"><label for="adQuota">Quota de matchs</label></div><input class="ad-in" id="adQuota" type="number" min="1" max="100000" value="' +
      esc(st.quota) +
      '"><div style="margin-top:8px"><button class="ad-btn sm" id="adQuotaSave">Enregistrer le quota</button></div>'
    );
  }
  function saveQuota() {
    var n = parseInt(doc.getElementById('adQuota').value, 10);
    if (!(n >= 1 && n <= 100000)) return toast('Le quota doit être un nombre de 1 à 100 000.', true);
    call('admin_set_club_quota', { p_club: state.clubId, p_quota: n }).then(function () {
      toast('Quota enregistré');
      return load();
    }, fail);
  }
  // One line a piece of information, « Modifier » opens a small window (UI-ADMIN-51, variant A of 2026-12-25).
  function identityHtml(id) {
    if (!id) return '';
    // Only an http(s) address becomes a link (the base checks it too, 028): never a « javascript: » href.
    var site = /^https?:\/\/\S+$/.test(id.website || '') ? id.website : '';
    return (
      '<div class="ad-idrow" data-id="full"><span class="ad-mut">Nom complet</span><span class="ad-idv">' +
      (id.fullName ? esc(id.fullName) : '<i class="ad-mut">Non renseigné</i>') +
      '</span><button class="ad-btn ghost sm" data-id-edit="full">Modifier</button></div>' +
      '<div class="ad-idrow" data-id="site"><span class="ad-mut">Site web</span><span class="ad-idv">' +
      (site
        ? '<a href="' +
          esc(site) +
          '" target="_blank" rel="noopener">' +
          esc(site.replace(/^https?:\/\//, '').replace(/\/$/, '')) +
          ' ↗</a>'
        : '<i class="ad-mut">Non renseigné</i>') +
      '</span><button class="ad-btn ghost sm" data-id-edit="site">Modifier</button></div>'
    );
  }
  function editIdentity(which) {
    var id = state.extra.identity || {};
    var full = which === 'full';
    formDialog({
      title: full ? 'Nom complet du club' : 'Site web du club',
      submit: 'Enregistrer',
      fields: [
        full
          ? {
              id: 'v',
              label: 'Nom complet',
              optional: true,
              value: id.fullName || '',
              placeholder: 'Olympique Antibes Juan-les-Pins Volley',
            }
          : { id: 'v', label: 'Lien du site web', optional: true, value: id.website || '', placeholder: 'https://…' },
      ],
      check: function (v) {
        return !full && v.v && !SITE.test(v.v) ? 'Le lien doit commencer par http:// ou https://.' : '';
      },
      onSubmit: function (v) {
        return call('admin_set_club_identity', {
          p_club: state.clubId,
          p_full_name: full ? v.v : id.fullName || '',
          p_website: full ? id.website || '' : v.v,
        }).then(function () {
          toast('Enregistré');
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
        toast('Enregistré');
        return load();
      },
      fail
    );
  }
  // « Modifier » of the city: a small window; a listed club cannot clear it (ERRORS.CITY_NEEDED).
  function editCity() {
    var dir = state.extra.dir || {};
    formDialog({
      title: 'Ville du club',
      submit: 'Enregistrer',
      fields: [{ id: 'v', label: 'Ville', value: dir.city || '', placeholder: 'Antibes' }],
      check: function (v) {
        if (v.v.length > 80) return 'La ville tient en 80 caractères au plus.';
        return dir.listed && !v.v ? ERRORS.CITY_NEEDED : '';
      },
      onSubmit: function (v) {
        return call('set_club_directory', { p_club: state.clubId, p_listed: !!dir.listed, p_city: v.v || null }).then(
          function () {
            state.dirsAsked[state.clubId] = false;
            toast('Enregistré');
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
      (f.optional ? ' <span class="ad-mut">(facultatif)</span>' : '') +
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
        ? '<label class="ad-chk"><input type="checkbox" id="adF_privacy" name="privacy"> J’ai lu la <a href="privacy.html" target="_blank" rel="noopener">politique de confidentialité</a> et je l’accepte.</label>'
        : '') +
      '<p class="ad-err" id="adFormErr" role="alert"></p></div><div class="ad-bar ad-modal-bar"><button type="button" class="ad-btn ghost" id="adFormNo">Annuler</button><button type="submit" class="ad-btn" id="adFormOk">' +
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
      title: 'Nouveau club',
      submit: 'Créer le club',
      fields: [
        { id: 'name', label: 'Nom du club', placeholder: 'OAJLP Volley' },
        { id: 'full', label: 'Nom complet', optional: true, placeholder: 'Olympique Antibes Juan-les-Pins Volley' },
        { id: 'city', label: 'Ville', optional: true, placeholder: 'Antibes' },
        { id: 'site', label: 'Lien du site web', optional: true, placeholder: 'https://…' },
      ],
      privacy: true,
      note: 'Le club n’apparaît pas dans l’annuaire public tant que vous ne l’avez pas décidé, dans sa fiche.',
      check: function (v) {
        if (!v.name) return 'Indiquez le nom du club.';
        if (v.site && !SITE.test(v.site)) return 'Le lien doit commencer par http:// ou https://.';
        if (!v.privacy) return 'Acceptez la politique de confidentialité pour créer le club.';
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
            toast('Club créé');
            return load();
          });
        });
      },
    });
  }
  // « + Nouvelle équipe »: the name, then the sheet of the team opens (players in « Composition »).
  function newTeam() {
    formDialog({
      title: 'Nouvelle équipe',
      submit: 'Créer l’équipe',
      fields: [{ id: 'name', label: 'Nom de l’équipe', placeholder: 'Prénationale M' }],
      note: 'Ses joueurs s’ajoutent ensuite dans « Composition ».',
      check: function (v) {
        return v.name ? '' : 'Indiquez le nom de l’équipe.';
      },
      onSubmit: function (v) {
        return call('admin_create_team', { p_club: state.clubId, p_name: v.name }).then(function (id) {
          state.sel['team-list'] = id;
          state.page = 'team-list';
          toast('Équipe créée : ajoutez ses joueurs dans « Composition ».');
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
      unit: ['équipe', 'équipes'],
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
          label: 'Équipe',
          value: function (r) {
            return r.name;
          },
        },
        {
          key: 'level',
          label: 'Niveau',
          value: function (r) {
            return r.level ? ['NONE', 'LINK', 'PUBLIC'].indexOf(r.level) : null;
          },
          text: function (r) {
            return r.level ? level(r.level).label : '';
          },
          html: function (r) {
            return r.level ? lvlPill(r.level) : '<span class="ad-mut">À renseigner</span>';
          },
        },
        {
          key: 'players',
          label: 'Joueurs',
          num: true,
          value: function (r) {
            return r.players;
          },
        },
        {
          key: 'followers',
          label: 'Abonnés',
          num: true,
          value: function (r) {
            return r.followers;
          },
        },
      ],
    };
    var list =
      headHtml(
        'Équipes',
        esc(d.club.name),
        CSV_BTN + '<button class="ad-btn sm" id="adNewTeam">+ Nouvelle équipe</button>'
      ) +
      '<div class="ad-bar">' +
      searchHtml('team-list', 'Rechercher une équipe…') +
      '</div>' +
      listHtml(o);
    // UI-ADMIN-61 (product owner, 2026-12-26): the list alone; a team opens full page, with « ← Équipes » to go back.
    var selId = state.sel['team-list'];
    if (selId && teamById(d, selId)) {
      renderShell(
        '<div class="ad-full"><button type="button" class="ad-btn ghost sm ad-backlist" id="adTeamsBack">← Équipes</button>' +
          '<section class="ad-detail ad-teamfull" id="adDetail">' +
          teamDetail(selId) +
          '</section></div>'
      );
      doc.getElementById('adTeamsBack').onclick = function () {
        state.sel['team-list'] = null;
        render();
      };
      wireTeamDetail(selId);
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
  // ------------------------------------------------------------------------------------------ calendar (P1)
  // The planned matches of the club (public pages P1, variants B + C of 2026-12-22): a page with the list and the form
  // beside it, and the next match in the team sheet. Helpers in js/admin-calendar.js; server: migration 020.
  function cal() {
    return root.VolleyAdminCalendar;
  }
  function calendarCount() {
    return cal().filter(state.extra.planned, 'upcoming', '', Date.now()).length;
  }
  function stateTag(key) {
    return '<span class="ad-st ' + esc(key) + '">' + esc(cal().stateLabel(key)) + '</span>';
  }
  function placeText(home) {
    return home ? 'DOM' : 'EXT';
  }
  function nextMatchHtml(teamId) {
    if (!state.extra.planned || !cal()) return '';
    var n = cal().nextOf(state.extra.planned, teamId, Date.now());
    return (
      '<div class="ad-lbl">Prochain match</div>' +
      (n.next
        ? '<div class="ad-ev"><b>' +
          esc(cal().when(n.next.startsAt)) +
          '</b><span>' +
          esc(n.next.opponent) +
          ' <span class="ad-mut">(' +
          placeText(n.next.home) +
          ')</span></span>' +
          stateTag(n.next.status) +
          '<small>' +
          esc([n.next.venue, n.next.competition].filter(Boolean).join(' · ')) +
          '</small></div>'
        : '<p class="ad-note">Aucun match prévu.</p>') +
      '<button class="ad-btn ghost sm" id="adTeamCalendar">Calendrier de l’équipe (' +
      n.count +
      ') ›</button>'
    );
  }
  function plannedById(id) {
    var list = state.extra.planned || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function segHtml(name, options, value) {
    return (
      '<div class="ad-seg" role="radiogroup" data-cal-seg="' +
      name +
      '">' +
      options
        .map(function (o) {
          return (
            '<button type="button" role="radio" data-value="' +
            esc(o.key) +
            '" aria-checked="' +
            (o.key === value ? 'true' : 'false') +
            '">' +
            esc(o.label) +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function calendarForm(p) {
    var d = state.data;
    var f = p ? cal().fields(p.startsAt) : { date: '', time: '' };
    var teamId = p ? p.teamId : state.cal.teamId || (d.teams[0] && d.teams[0].id) || '';
    var teams = d.teams
      .map(function (t) {
        return (
          '<option value="' + esc(t.id) + '"' + (t.id === teamId ? ' selected' : '') + '>' + esc(t.name) + '</option>'
        );
      })
      .join('');
    return (
      (p
        ? '<h2>' +
          esc((p.team || '') + ' – ' + p.opponent) +
          '</h2><div class="ad-mut">' +
          esc(cal().when(p.startsAt)) +
          (p.matchId ? ' · saisi' : ' · pas encore commencé') +
          '</div><div class="ad-lbl">Match prévu</div>'
        : '<h2>Prévoir un match</h2><div class="ad-mut">Heure du club (France)</div><div class="ad-lbl">Nouveau match</div>') +
      '<form class="ad-form" id="adCalForm">' +
      '<label class="full">Équipe<select class="ad-in" name="team">' +
      teams +
      '</select></label>' +
      '<label>Date<input class="ad-in" type="date" name="date" value="' +
      esc(f.date) +
      '"></label>' +
      '<label>Heure<input class="ad-in" type="time" name="time" value="' +
      esc(f.time) +
      '"></label>' +
      '<label class="full">Adversaire<input class="ad-in" name="opponent" maxlength="80" value="' +
      esc(p ? p.opponent : '') +
      '"></label>' +
      '<label>Lieu' +
      segHtml(
        'home',
        [
          { key: 'true', label: 'DOMICILE' },
          { key: 'false', label: 'EXTÉRIEUR' },
        ],
        p && !p.home ? 'false' : 'true'
      ) +
      '</label>' +
      '<label>Compétition<input class="ad-in" name="competition" maxlength="80" value="' +
      esc((p && p.competition) || '') +
      '"></label>' +
      '<label class="full">Salle (affichée en public)<input class="ad-in" name="venue" maxlength="120" value="' +
      esc((p && p.venue) || '') +
      '"></label>' +
      '<label class="full">État' +
      segHtml('status', cal().STATES, p ? p.status : 'SCHEDULED') +
      '</label>' +
      '<p class="ad-err full" id="adCalErr" role="alert"></p>' +
      '<div class="ad-form-btns full"><button class="ad-btn sm" type="submit">Enregistrer</button>' +
      '<button class="ad-btn ghost sm" type="button" id="adCalCancel">Annuler</button>' +
      (p ? '<button class="ad-btn ghost sm danger" type="button" id="adCalDelete">Supprimer</button>' : '') +
      '</div></form>'
    );
  }
  // ------------------------------------------------------------------------------------------ publication (P6)
  function pub() {
    return root.VolleyAdminPublication;
  }
  function pubTag(r) {
    var s = pub().stateOf(r);
    return '<span class="ad-pub ' + s.key + '">' + esc(s.label) + '</span>';
  }
  function resultById(id) {
    return (state.extra.pub.results || []).filter(function (r) {
      return r.matchId === id;
    })[0];
  }
  function logLines(lines) {
    return (
      '<div class="ad-plog">' +
      lines
        .map(function (l) {
          return (
            '<div><b>' +
            esc(pub().actionText(l.action)) +
            '</b> · ' +
            esc(pub().changeText(l)) +
            '<small>' +
            esc(cal().when(l.at)) +
            ' · ' +
            esc(l.author) +
            '</small></div>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function resultSheet(r) {
    if (!r) return '<div class="ad-ph">Choisissez un résultat.</div>';
    var P = pub(),
      lines = (state.extra.pub.log || []).filter(function (l) {
        return l.matchId === r.matchId;
      });
    var st = P.stateOf(r);
    return (
      '<h2>' +
      esc((r.team || '?') + ' – ' + (r.opponent || 'adversaire')) +
      '</h2><div class="ad-mut">' +
      esc([cal().when(r.endedAt), r.setsA + '–' + r.setsB, P.setsText(r)].filter(Boolean).join(' · ')) +
      '</div>' +
      (r.public ? '' : '<p class="ad-note">Équipe non publique : ce résultat n’apparaît sur aucune page.</p>') +
      '<div class="ad-lbl">Page publique</div><div class="ad-kv"><span>Résultat</span><span class="ad-pub ' +
      (r.state === 'PUBLISHED' ? 'pub' : st.key) +
      '">' +
      esc(r.state === 'PUBLISHED' ? 'PUBLIÉ' : st.label) +
      '</span></div>' +
      (r.mvp && (r.mvp.type === 'PLAYER' || r.mvp.type === 'TEAM')
        ? '<div class="ad-kv"><span>MVP ' +
          esc(P.mvpText(r.mvp)) +
          '</span><span class="ad-pub ' +
          (r.mvpHidden ? 'off">RETIRÉ' : 'pub">AFFICHÉ') +
          '</span></div>'
        : '') +
      '<div class="ad-pacts">' +
      P.actionsFor(r)
        .map(function (a) {
          return (
            '<button class="ad-btn sm' +
            (a[2] ? '' : ' ghost') +
            '" data-pub-act="' +
            a[0] +
            '">' +
            esc(a[1]) +
            '</button>'
          );
        })
        .join('') +
      '</div><div class="ad-lbl">Historique</div>' +
      (lines.length ? logLines(lines) : '<p class="ad-note">Aucun changement.</p>')
    );
  }
  function pubRuleHtml(x) {
    var P = pub();
    return (
      '<div class="ad-card ad-prule"><b>Résultats des matchs finis</b>' +
      '<div class="ad-seg" role="radiogroup" aria-label="Règle des résultats" id="adPubRule">' +
      P.POLICIES.map(function (o) {
        return (
          '<button type="button" role="radio" data-value="' +
          o.key +
          '" aria-checked="' +
          (o.key === x.policy) +
          '">' +
          esc(o.label) +
          '</button>'
        );
      }).join('') +
      '</div><span class="ad-mut">' +
      (P.pending(x.results) ? plural(P.pending(x.results), 'en attente', 'en attente') : 'Rien en attente') +
      '</span></div>'
    );
  }
  function pubLogOptions(x) {
    var P = pub(),
      o;
    o = {
      page: 'publication-log',
      file: 'journal-publication.csv',
      unit: ['ligne', 'lignes'],
      hint: 'gardé 12 mois',
      sort: { key: 'at', dir: 'desc' },
      empty: 'Aucun changement.',
      rows: (x.log || []).map(function (l) {
        return Object.assign({ id: String(l.id) }, l);
      }),
      columns: [
        {
          key: 'at',
          label: 'Date',
          value: function (l) {
            return l.at;
          },
          text: function (l) {
            return cal().when(l.at);
          },
        },
        {
          key: 'author',
          label: 'Auteur',
          value: function (l) {
            return l.author;
          },
        },
        {
          key: 'object',
          label: 'Objet',
          value: function (l) {
            return l.object;
          },
        },
        {
          key: 'action',
          label: 'Action',
          value: function (l) {
            return P.actionText(l.action);
          },
        },
        {
          key: 'change',
          label: 'Avant → après',
          value: function (l) {
            return P.changeText(l);
          },
        },
      ],
    };
    return o;
  }
  function wirePub(x) {
    all('#adPubRule [role=radio]').forEach(function (b) {
      b.onclick = function () {
        var v = b.getAttribute('data-value');
        if (v === x.policy) return;
        call('set_results_policy', { p_club: state.clubId, p_policy: v }).then(function () {
          toast('Enregistré');
          return load();
        }, fail);
      };
    });
    all('[data-pub-act]').forEach(function (b) {
      b.onclick = function () {
        b.disabled = true;
        call('set_result_publication', {
          p_match: state.sel['club-matches'],
          p_action: b.getAttribute('data-pub-act'),
        }).then(
          function () {
            toast('Enregistré');
            return load();
          },
          function (e) {
            b.disabled = false;
            fail(e);
          }
        );
      };
    });
  }
  function renderCalendar() {
    var d = state.data;
    var C = cal();
    var all = state.extra.planned;
    var rows = all ? C.filter(all, state.cal.view, state.cal.teamId, Date.now()) : [];
    var o = {
      page: 'calendar',
      file: 'calendrier.csv',
      unit: ['match', 'matchs'],
      attr: 'planned-row',
      selected: state.sel.calendar,
      sort: { key: 'date', dir: state.cal.view === 'past' ? 'desc' : 'asc' },
      empty: all ? 'Aucun match ' + (state.cal.view === 'past' ? 'passé.' : 'à venir.') : 'Calendrier indisponible.',
      rows: rows,
      columns: [
        {
          key: 'date',
          label: 'Date',
          value: function (r) {
            return r.startsAt;
          },
          text: function (r) {
            return C.when(r.startsAt);
          },
        },
        {
          key: 'team',
          label: 'Équipe',
          value: function (r) {
            return r.team || '';
          },
        },
        {
          key: 'opponent',
          label: 'Adversaire',
          value: function (r) {
            return r.opponent;
          },
          text: function (r) {
            return r.opponent + ' (' + placeText(r.home) + ')';
          },
          html: function (r) {
            return esc(r.opponent) + ' <span class="ad-mut">(' + placeText(r.home) + ')</span>';
          },
        },
        {
          key: 'competition',
          label: 'Compétition',
          value: function (r) {
            return r.competition || '';
          },
        },
        {
          key: 'status',
          label: 'État',
          value: function (r) {
            return r.status;
          },
          text: function (r) {
            return C.stateLabel(r.status);
          },
          html: function (r) {
            return stateTag(r.status);
          },
        },
      ],
    };
    var teams =
      '<option value="">Toutes les équipes</option>' +
      d.teams
        .map(function (t) {
          return (
            '<option value="' +
            esc(t.id) +
            '"' +
            (t.id === state.cal.teamId ? ' selected' : '') +
            '>' +
            esc(t.name) +
            '</option>'
          );
        })
        .join('');
    var list =
      headHtml(
        'Calendrier',
        esc(d.club.name) + ' · heure du club (France)',
        CSV_BTN + '<button class="ad-btn sm" id="adCalNew">+ Prévoir un match</button>'
      ) +
      '<div class="ad-bar">' +
      searchHtml('calendar', 'Rechercher un adversaire…') +
      '<select class="ad-in ad-cal-team" id="adCalTeam" aria-label="Équipe">' +
      teams +
      '</select><select class="ad-in ad-cal-view" id="adCalView" aria-label="Période"><option value="upcoming"' +
      (state.cal.view !== 'past' ? ' selected' : '') +
      '>À venir</option><option value="past"' +
      (state.cal.view === 'past' ? ' selected' : '') +
      '>Passés</option></select></div>' +
      listHtml(o);
    var sel = state.sel.calendar;
    var p = sel && sel !== 'new' ? plannedById(sel) : null;
    var detail =
      sel === 'new' || p ? calendarForm(p) : '<div class="ad-ph">Choisissez un match, ou « + Prévoir un match ».</div>';
    renderShell(split(list, detail));
    wireList(o, function (id) {
      state.sel.calendar = id;
      render();
    });
    doc.getElementById('adCalNew').onclick = function () {
      state.sel.calendar = 'new';
      render();
    };
    doc.getElementById('adCalTeam').onchange = function (e) {
      state.cal.teamId = e.target.value;
      render();
    };
    doc.getElementById('adCalView').onchange = function (e) {
      state.cal.view = e.target.value;
      render();
    };
    wireCalendarForm(p);
  }
  function wireCalendarForm(p) {
    var form = doc.getElementById('adCalForm');
    if (!form) return;
    all('[data-cal-seg] [role=radio]', form).forEach(function (b) {
      b.onclick = function () {
        all('[role=radio]', b.parentNode).forEach(function (x) {
          x.setAttribute('aria-checked', x === b ? 'true' : 'false');
        });
      };
    });
    function seg(name) {
      var on = form.querySelector('[data-cal-seg="' + name + '"] [aria-checked="true"]');
      return on ? on.getAttribute('data-value') : null;
    }
    form.onsubmit = function (e) {
      e.preventDefault();
      var v = {
        team: form.team.value,
        date: form.date.value,
        time: form.time.value,
        opponent: form.opponent.value,
        venue: form.venue.value,
        competition: form.competition.value,
      };
      var bad = cal().check(v);
      if (bad) {
        doc.getElementById('adCalErr').textContent = bad;
        return;
      }
      call('save_planned_match', {
        p_id: p ? p.id : null,
        p_team: v.team,
        p_starts_at: cal().toIso(v.date, v.time),
        p_opponent: v.opponent,
        p_home: seg('home') !== 'false',
        p_venue: v.venue,
        p_competition: v.competition,
        p_status: seg('status') || 'SCHEDULED',
      }).then(function (id) {
        toast('Enregistré');
        state.sel.calendar = id || null;
        return load();
      }, fail);
    };
    doc.getElementById('adCalCancel').onclick = function () {
      state.sel.calendar = null;
      render();
    };
    var del = doc.getElementById('adCalDelete');
    if (del)
      del.onclick = function () {
        if (!root.confirm('Supprimer le match contre « ' + p.opponent + ' » du ' + cal().when(p.startsAt) + ' ?'))
          return;
        call('delete_planned_match', { p_id: p.id }).then(function () {
          toast('Supprimé');
          state.sel.calendar = null;
          return load();
        }, fail);
      };
  }

  function teamDetail(id) {
    var d = state.data;
    var t = id ? teamById(d, id) : null;
    if (!t)
      return '<div class="ad-ph">Choisissez une équipe dans la liste pour voir et régler son niveau de visibilité et son effectif.</div>';
    var f = followOf(t.id);
    var lv = levelOf(f);
    var seg = f
      ? '<div class="ad-seg" role="radiogroup" aria-label="Niveau de l’équipe">' +
        LEVELS.map(function (l) {
          return (
            '<button role="radio" data-ad-level="' +
            l.key +
            '" aria-checked="' +
            (l.key === lv ? 'true' : 'false') +
            '">' +
            l.label +
            '</button>'
          );
        }).join('') +
        '</div><p class="ad-note">' +
        esc(level(lv).note) +
        '</p>'
      : '<p class="ad-note">Réservé aux membres du club (coach ou admin).</p>';
    var roster = playersOfTeam(d, t.id)
      .map(function (p) {
        var m = membership(p, t.id);
        return (
          '<div class="ad-kv ad-rost"><span class="ad-num sm' +
          posClass(m.position) +
          '">' +
          m.number +
          '</span><span class="ad-rname">' +
          esc(p.name) +
          '</span>' +
          pill(m.position) +
          '</div>'
        );
      })
      .join('');
    return (
      '<h2>' +
      esc(t.name) +
      '</h2><div class="ad-mut">' +
      plural(playersOfTeam(d, t.id).length, 'joueur', 'joueurs') +
      (f ? ' · ' + plural(f.followers, 'abonné', 'abonnés') : '') +
      '</div><div class="ad-lbl">Niveau</div>' +
      seg +
      nextMatchHtml(t.id) +
      officialHtml(t.id) +
      '<div class="ad-lbl">Effectif</div>' +
      (roster || '<p class="ad-note">Aucun joueur. Ajoutez-en dans « Composition ».</p>') +
      '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><button class="ad-btn ghost sm" data-go="teams">Composition ›</button>' +
      '<button class="ad-btn ghost sm" id="adRenameTeam">Renommer</button><button class="ad-btn ghost sm danger" id="adDeleteTeam">Supprimer</button></div>'
    );
  }
  // ------------------------------------------------------------------------------------------ official page (CO4)
  // The official FFVolley page of a team (docs/specs/SYS-OFFICIAL.md, migration 027): rendering in
  // js/admin-official.js, the address checked with js/ffv-parser.js before it is sent; the server job reads the page.
  function officialOf(teamId) {
    var list = state.extra.official || [];
    for (var i = 0; i < list.length; i++) if (list[i].teamId === teamId) return list[i];
    return null;
  }
  function officialHtml(teamId) {
    // Without the function on the server (migration 027 not applied) or for a coach, nothing is shown.
    if (!state.extra.official || !root.VolleyAdminOfficial) return '';
    return root.VolleyAdminOfficial.block(officialOf(teamId), esc, Date.now());
  }
  function wireOfficial(teamId) {
    var save = doc.getElementById('adOffSave');
    if (save)
      save.onclick = function () {
        var err = doc.getElementById('adOffErr');
        var checked = root.VolleyFfv.checkUrl(doc.getElementById('adOffUrl').value);
        if (!checked.ok) {
          err.textContent = root.VolleyAdminOfficial.urlError(checked.reason);
          doc.getElementById('adOffUrl').setAttribute('aria-invalid', 'true');
          return;
        }
        call('save_official_source', {
          p_team: teamId,
          p_url: checked.url,
          p_season: checked.season,
          p_pool: checked.pool,
        }).then(function () {
          toast('Lien enregistré');
          return load();
        }, fail);
      };
    var confirmBtn = doc.getElementById('adOffConfirm');
    if (confirmBtn)
      confirmBtn.onclick = function () {
        var name = doc.getElementById('adOffTeam').value;
        if (!name) return toast('Choisissez votre équipe dans la liste.', true);
        call('confirm_official_team', { p_team: teamId, p_name: name }).then(function () {
          toast('Équipe confirmée : import au prochain passage');
          return load();
        }, fail);
      };
    var sync = doc.getElementById('adOffSync');
    if (sync)
      sync.onclick = function () {
        call('request_official_sync', { p_team: teamId }).then(function () {
          toast('Mise à jour demandée');
          return load();
        }, fail);
      };
    var remove = doc.getElementById('adOffRemove');
    if (remove)
      remove.onclick = function () {
        if (!root.confirm('Retirer le lien officiel ? Les matchs déjà importés restent dans le calendrier.')) return;
        call('remove_official_source', { p_team: teamId }).then(function () {
          toast('Lien retiré');
          return load();
        }, fail);
      };
  }
  function wireTeamDetail(id) {
    if (!id) return;
    wireOfficial(id);
    var cal = doc.getElementById('adTeamCalendar');
    if (cal)
      cal.onclick = function () {
        state.cal = { view: 'upcoming', teamId: id };
        state.sel.calendar = null;
        go('calendar');
      };
    all('[data-ad-level]').forEach(function (b) {
      b.onclick = function () {
        if (b.getAttribute('aria-checked') === 'true') return;
        call('set_team_visibility', { p_team: id, p_level: b.getAttribute('data-ad-level') }).then(function () {
          toast('Enregistré');
          return load();
        }, fail);
      };
    });
    var rn = doc.getElementById('adRenameTeam');
    if (rn)
      rn.onclick = function () {
        renameTeam(id);
      };
    var del = doc.getElementById('adDeleteTeam');
    if (del)
      del.onclick = function () {
        deleteTeam(id);
      };
  }
  function renameTeam(id) {
    var name = root.prompt('Nouveau nom de l’équipe', teamById(state.data, id).name);
    if (name && name.trim()) call('admin_rename_team', { p_team: id, p_name: name }).then(load, fail);
  }
  function deleteTeam(id) {
    if (
      root.confirm('Supprimer l’équipe « ' + teamById(state.data, id).name + ' » ? Les joueurs restent dans le club.')
    )
      call('admin_delete_team', { p_team: id }).then(function () {
        if (state.sel['team-list'] === id) state.sel['team-list'] = null;
        return load();
      }, fail);
  }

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
          (p.memberships.length ? 'Numéro dans l’équipe' : '') +
          '">' +
          firstNumber(p) +
          '</span><b>' +
          esc(p.name) +
          '</b></td><td>' +
          (ms || '<span class="ad-mut">sans équipe</span>') +
          '</td></tr>'
        );
      })
      .join('');
    var list =
      headHtml(
        'Joueurs',
        'Un joueur, plusieurs équipes : le poste et le numéro se règlent par équipe.',
        CSV_BTN +
          '<button class="ad-btn ghost sm" id="adImport" title="Importer des joueurs depuis un fichier CSV">⬆ Importer CSV</button>' +
          '<button class="ad-btn sm" id="adNew">+ Nouveau joueur</button>'
      ) +
      '<div class="ad-bar"><input class="ad-in" id="adQ" placeholder="Rechercher un joueur ou une équipe…" value="' +
      esc(state.filter.q) +
      '">' +
      '<select class="ad-in" id="adTeam">' +
      teamOpts +
      '</select><select class="ad-in" id="adPos">' +
      posOpts +
      '</select></div>' +
      '<div class="ad-card ad-pgrid"><table><thead><tr>' +
      th('name', 'Joueur') +
      th('teams', 'Poste · numéro') +
      '</tr></thead><tbody id="adRows">' +
      (body || '<tr><td colspan="2" class="ad-mut" style="padding:24px">Aucun joueur.</td></tr>') +
      '</tbody></table></div>' +
      '<p class="ad-mut">' +
      plural(rows.length, 'joueur', 'joueurs') +
      ' · ↑ ↓ pour passer d’un joueur à l’autre.</p>';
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
        label: 'Joueur',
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
      (m ? pill(m.position) : posPills(p) || '<span class="ad-mut">sans équipe</span>') +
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
            .join('') || '<div class="ad-empty">Glissez un joueur ici</div>') +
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
      '<h1>Composition des équipes</h1><div class="ad-mut">Glissez un joueur du club sur une équipe pour l’y ajouter ; cliquez sur un joueur pour régler son poste et son numéro.</div>' +
        // The order of the players in every team (UI-ADMIN-64): number, name or position.
        '<div class="ad-bar ad-sortbar"><div class="ad-seg" role="radiogroup" aria-label="Ordre des joueurs" id="adCompoSort">' +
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
        '><summary><b>Joueurs du club</b><span class="ad-mut">' +
        d.players.length +
        '</span><span class="ad-mut ad-pool-hint">Ouvrez pour glisser un joueur sur une équipe</span></summary>' +
        '<input class="ad-in" id="adQ" placeholder="Rechercher…" value="' +
        esc(state.filter.q) +
        '">' +
        '<div class="ad-drop pool">' +
        (pool || '<div class="ad-empty">Aucun joueur</div>') +
        '</div></details>' +
        '<div class="ad-board">' +
        (cols || '<p class="ad-note">Aucune équipe.</p>') +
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
          toast('Joueur retiré de l’équipe');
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

  // « ⬆ Importer CSV » (variant A, UI-ADMIN-52): a team and a file (Nom Prénom, Poste, Numéro), then the preview of each
  // line; nothing is saved before « Importer ». A name already in the club is the same player (never a double).
  var IMPORT_STATUS = {
    new: ['new', 'Nouveau joueur'],
    known: ['known', 'Déjà au club : ajouté à l’équipe'],
    update: ['warn', 'Déjà dans l’équipe : poste et n° mis à jour'],
    same: ['known', 'Déjà dans l’équipe, inchangé'],
  };
  var IMPORT_MODEL = '\uFEFFNom Prénom;Poste;Numéro\r\nDupont Léa;Passeur;4\r\nMartin Chloé;Central;9\r\n';
  function importPlayers() {
    var teams = state.data.teams;
    if (!teams.length)
      return toast('Créez d’abord une équipe : le poste et le numéro appartiennent à une équipe.', true);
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
        '<div class="ad-card ad-modal-card" role="dialog" aria-modal="true" aria-labelledby="adImpT"><h2 id="adImpT">Importer des joueurs</h2>' +
        '<label class="ad-lbl" for="adImpTeam">Équipe</label><select class="ad-in" id="adImpTeam">' +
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
        '</select><label class="ad-lbl" for="adImpFile">Fichier CSV</label>' +
        '<label class="ad-impdrop" id="adImpDrop">Déposez le fichier ici ou <u>choisissez-le</u>' +
        '<input type="file" id="adImpFile" accept=".csv,.txt,text/csv"></label>' +
        '<div class="ad-note">Colonnes : Nom Prénom, Poste, Numéro, dans cet ordre ou sous des en-têtes (une ligne par joueur). <a href="#" id="adImpModel">Télécharger un modèle</a></div>' +
        '<p class="ad-err" id="adFormErr" role="alert">' +
        esc(message || '') +
        '</p><div class="ad-bar"><button type="button" class="ad-btn ghost" id="adFormNo">Annuler</button></div></div>';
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
      if (file.size > 1024 * 1024) return step1('Fichier trop gros (1 Mo au plus).');
      var reader = new FileReader();
      reader.onload = function () {
        var parsed = parsePlayersCsv(reader.result);
        if (parsed.error) return step1(parsed.error);
        pick.file = file.name;
        pick.plan = planImport(state.data, pick.team, parsed.rows);
        step2();
      };
      reader.onerror = function () {
        step1('Le fichier n’a pas pu être lu.');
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
        '<div class="ad-card ad-modal-card wide" role="dialog" aria-modal="true" aria-labelledby="adImpT"><h2 id="adImpT">Aperçu : ' +
        plural(plan.length, 'ligne', 'lignes') +
        '</h2><div class="ad-mut">' +
        esc(pick.file) +
        ' → ' +
        esc(team.name) +
        '</div><div class="ad-imp-scroll"><table class="ad-imp"><thead><tr><th>Ligne</th><th>Nom Prénom</th><th>Poste</th><th>N°</th><th>Résultat</th></tr></thead><tbody>' +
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
        good.length +
        ' à importer</span>' +
        (bad.length ? '<span>✖ ' + plural(bad.length, 'ligne ignorée', 'lignes ignorées') + '</span>' : '') +
        '</div><p class="ad-err" id="adFormErr" role="alert"></p><div class="ad-bar"><button type="button" class="ad-btn ghost" id="adImpBack">Retour</button>' +
        '<button type="button" class="ad-btn" id="adFormOk"' +
        (good.length ? '' : ' disabled') +
        '>' +
        (good.length ? 'Importer ' + plural(good.length, 'joueur', 'joueurs') : 'Rien à importer') +
        '</button></div></div>';
      doc.getElementById('adImpBack').onclick = function () {
        step1();
      };
      var ok = doc.getElementById('adFormOk');
      ok.onclick = function () {
        ok.disabled = true;
        ok.textContent = 'Import en cours…';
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
              plural(doneCount, 'joueur importé', 'joueurs importés') +
                ' dans ' +
                team.name +
                (bad.length ? ' · ' + plural(bad.length, 'ligne ignorée', 'lignes ignorées') : '')
            );
            state.page = 'players';
            return load();
          },
          function (e) {
            close();
            toast(
              'Import arrêté à la ligne ' +
                e.line +
                ' (' +
                errorText(e.error) +
                ') : ' +
                doneCount +
                ' importé(s) avant.',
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
    formDialog({
      title: 'Nouveau joueur',
      submit: 'Créer le joueur',
      fields: [
        { id: 'name', label: 'Nom Prénom', placeholder: 'Dupont Léa' },
        {
          id: 'team',
          label: 'Équipe',
          optional: true,
          options: [{ value: '', label: '— aucune pour l’instant —' }].concat(
            teams.map(function (t) {
              return { value: t.id, label: t.name };
            })
          ),
        },
        {
          id: 'pos',
          label: 'Poste',
          options: POSITIONS.map(function (p) {
            return { value: p.key, label: p.label };
          }),
        },
      ],
      note: 'Le numéro est proposé automatiquement (modifiable dans la fiche).',
      check: function (v) {
        return v.name ? '' : 'Indiquez le nom du joueur.';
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
          '" title="Retirer de l’équipe">✕</button></div>'
        );
      })
      .join('');
    el.innerHTML =
      '<div class="ad-dhead"><h2>' +
      esc(p.name) +
      '</h2><button class="ad-btn ghost sm" id="adClose">Fermer ✕</button></div>' +
      // No photo of the player in the console (product owner 2026-12-26): the identity, then the teams.
      '<p class="ad-mut">Identité du joueur : une seule fiche, quel que soit le nombre d’équipes.</p>' +
      '<div class="ad-line"><label class="ad-mut" for="adName">Nom</label><input class="ad-in" id="adName" value="' +
      esc(p.name) +
      '"' +
      (isAdmin() ? '' : ' readonly') +
      '><button class="ad-btn ghost sm" id="adRenamePlayer">Renommer</button></div>' +
      // The licence is read and written by the administrators only (UI-ADMIN-32, -59).
      (isAdmin()
        ? '<div class="ad-line"><label class="ad-mut" for="adLicence">Licence</label><input class="ad-in" id="adLicence" maxlength="30" value="' +
          esc((state.extra && state.extra.licences && state.extra.licences[p.id]) || '') +
          '"><button class="ad-btn ghost sm" id="adSaveLicence" title="Enregistrer la licence">Enregistrer</button></div>' +
          '<p class="ad-mut ad-hint">Numéro de licence : visible des administrateurs du club seulement.</p>'
        : '') +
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
      call('admin_rename_player', { p_player: playerId, p_name: doc.getElementById('adName').value }).then(function () {
        toast('Enregistré');
        return load().then(function () {
          reopenDrawer(playerId);
        });
      }, fail);
    };
    var saveLic = doc.getElementById('adSaveLicence');
    if (saveLic)
      saveLic.onclick = function () {
        call('admin_set_player_licence', { p_player: playerId, p_licence: doc.getElementById('adLicence').value }).then(
          function () {
            toast('Licence enregistrée');
            return load().then(function () {
              reopenDrawer(playerId);
            });
          },
          fail
        );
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

  // ------------------------------------------------------------------------------------------ platform (014)
  var PLATFORM = {
    requests: { rpc: 'admin_club_requests', title: 'Demandes', unit: ['demande', 'demandes'], file: 'demandes.csv' },
    accounts: { rpc: 'admin_accounts', title: 'Comptes', unit: ['compte', 'comptes'], file: 'comptes.csv' },
    subscriptions: {
      rpc: 'admin_subscriptions',
      title: 'Abonnés',
      unit: ['abonnement', 'abonnements'],
      file: 'abonnes.csv',
    },
    matches: { rpc: 'admin_all_matches', title: 'Matchs', unit: ['match', 'matchs'], file: 'matchs.csv' },
    links: { rpc: 'admin_share_links', title: 'Liens partagés', unit: ['lien', 'liens'], file: 'liens.csv' },
  };
  var ROLE = { ADMIN: 'Admin', COACH: 'Coach', SCORER: 'Marqueur' };
  var STATUS = { SCHEDULED: 'Prévu', LIVE: 'En direct', ENDED: 'Terminé' };
  var LINK_STATE = { ACTIVE: 'Actif', EXPIRED: 'Expiré', REVOKED: 'Révoqué' };
  var SCOPE = {
    MATCH: 'Match',
    CLUB_LIVE: 'Club (direct)',
    CLUB_SUBSCRIBE: 'Abonnement',
    CLUB_INVITE: 'Invitation',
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
    if (m.score && m.score.a != null) return 'Set ' + m.score.set + ' · ' + m.score.a + '–' + m.score.b;
    return '';
  }
  var REQUEST_STATE = { PENDING: 'À confirmer', APPROVED: 'Club créé', REFUSED: 'Annulée' };
  function platformColumns(page) {
    if (page === 'requests')
      return [
        col('name', 'Club', function (r) {
          return r.name;
        }),
        col('city', 'Ville', function (r) {
          return r.city;
        }),
        col('email', 'E-mail de l’administrateur', function (r) {
          return r.email;
        }),
        col(
          'state',
          'État',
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
          'Reçue le',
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
        col('name', 'Nom', function (r) {
          return r.name;
        }),
        col(
          'canCreate',
          'Peut créer un club',
          function (r) {
            return r.canCreateClub ? 'Oui' : 'Non';
          },
          {
            html: function (r) {
              return (
                '<span class="ad-ps ' +
                (r.canCreateClub ? 'o' : 'n') +
                '">' +
                (r.canCreateClub ? 'Oui' : 'Non') +
                '</span>'
              );
            },
          }
        ),
        col('roles', 'Rôles', function (r) {
          return (
            (r.platform ? 'Plateforme ' : '') +
            r.roles
              .map(function (x) {
                return (ROLE[x.role] || x.role) + ' · ' + x.club;
              })
              .join(', ')
          );
        }),
        col(
          'subscriptions',
          'Abonnements',
          function (r) {
            return r.subscriptions;
          },
          { num: true }
        ),
        col(
          'follows',
          'Équipes suivies',
          function (r) {
            return r.follows;
          },
          { num: true }
        ),
        col(
          'devices',
          'Appareils',
          function (r) {
            return r.devices;
          },
          { num: true }
        ),
        col(
          'createdAt',
          'Créé le',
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
          'Dernière connexion',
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
        col('club', 'Club', function (r) {
          return r.club;
        }),
        col('source', 'Canal', function (r) {
          return channelLabel(r.source);
        }),
        col('teams', 'Équipes suivies', function (r) {
          return (r.teams || []).join(', ');
        }),
        col(
          'createdAt',
          'Abonné le',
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
        col('club', 'Club', function (r) {
          return r.club;
        }),
        col('team', 'Équipe', function (r) {
          return r.team;
        }),
        col('title', 'Match', function (r) {
          return (r.title || '').replace(/_vs_/, ' – ');
        }),
        col('status', 'État', function (r) {
          return STATUS[r.status] || r.status;
        }),
        col('result', 'Score', function (r) {
          return resultText(r);
        }),
        col(
          'events',
          'Évènements',
          function (r) {
            return r.events;
          },
          { num: true }
        ),
        col('owner', 'Saisi par', function (r) {
          return r.owner;
        }),
      ];
    return [
      col(
        'createdAt',
        'Créé le',
        function (r) {
          return r.createdAt;
        },
        {
          text: function (r) {
            return day(r.createdAt);
          },
        }
      ),
      col('scope', 'Type', function (r) {
        return SCOPE[r.scope] || r.scope;
      }),
      col('club', 'Club', function (r) {
        return r.club;
      }),
      col('match', 'Match', function (r) {
        return (r.match || '').replace(/_vs_/, ' – ');
      }),
      col('author', 'Créé par', function (r) {
        return r.author;
      }),
      col('state', 'État', function (r) {
        return LINK_STATE[r.state] || r.state;
      }),
      col(
        'expiresAt',
        'Expire le',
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
  function loadPlatform(page) {
    var def = PLATFORM[page];
    return soft(call(def.rpc, {})).then(function (rows) {
      state.platformData[page] = rows || [];
      render();
    });
  }
  function platformDetail(page, r) {
    if (!r) return '<div class="ad-ph">Choisissez une ligne pour voir le détail.</div>';
    return (
      '<h2>' +
      esc(
        page === 'accounts' ? r.email : page === 'matches' ? (r.title || 'Match').replace(/_vs_/, ' – ') : r.club || ''
      ) +
      '</h2>' +
      (page === 'requests' ? requestPill(r.state) + requestSteps(r) : '') +
      platformColumns(page)
        .filter(function (c) {
          return !(page === 'requests' && c.key === 'state');
        })
        .map(function (c) {
          var v = c.text ? c.text(r) : c.value(r);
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
      (page === 'accounts'
        ? '<div style="margin-top:14px"><button class="ad-btn sm" id="adGrant">' +
          (r.canCreateClub ? 'Retirer le droit de créer un club' : 'Autoriser à créer un club') +
          '</button></div>'
        : '')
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
  function requestChips(rows, f) {
    function n(st) {
      return rows.filter(function (r) {
        return st === 'ALL' || r.state === st;
      }).length;
    }
    return (
      '<div class="ad-fchips" role="group" aria-label="Filtrer par état">' +
      [
        ['PENDING', 'À confirmer'],
        ['APPROVED', 'Clubs créés'],
        ['REFUSED', 'Annulées'],
        ['ALL', 'Toutes'],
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
      step(true, 'Demande reçue') +
      (r.state === 'REFUSED'
        ? '<li class="no">✕ Annulée</li>'
        : step(r.state === 'APPROVED', 'E-mail confirmé, club créé')) +
      '</ul>'
    );
  }
  function requestActions(r) {
    if (r.state === 'PENDING')
      return (
        '<p class="ad-note">Le club est créé quand la personne clique sur le lien reçu à cette adresse. En cas de doute, renvoyez l’e-mail pour qu’elle confirme de nouveau, ou annulez la demande.</p>' +
        '<div class="ad-acts"><button class="ad-btn" id="adResend">Renvoyer l’e-mail de confirmation</button><button class="ad-btn ghost danger" id="adRefuse">Annuler la demande…</button></div>'
      );
    if (r.state === 'REFUSED' && r.reason) return '<p class="ad-note">Motif : ' + esc(r.reason) + '</p>';
    if (r.state === 'APPROVED')
      return (
        '<p class="ad-note">' +
        (r.attached
          ? 'Club créé : le compte de cette adresse l’administre.'
          : 'Club créé. Un e-mail avec le lien de création est parti ; dès que la personne l’ouvre, elle administre le club.') +
        '</p>' +
        (r.attached
          ? ''
          : '<div style="margin-top:10px"><button class="ad-btn sm ghost" id="adResend">Renvoyer l’e-mail</button></div>')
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
      if (res && res.ok) toast(head + 'E-mail envoyé à ' + r.email);
      else
        toast(
          head +
            'L’e-mail n’est pas parti (' +
            ((res && res.error) || 'erreur') +
            ') : réessayez avec « Renvoyer l’e-mail ».',
          true
        );
      return res;
    });
  }
  function decideRequest(r, approve, reason) {
    state.reqFilter = 'ALL'; // the decided request stays in view with its new state
    return call('admin_decide_club_request', { p_id: r.id, p_approve: approve, p_reason: reason || null }).then(
      function () {
        if (!approve) toast('Demande annulée');
        state.platformData.requests = null;
        return call('admin_clubs', {})
          .then(function (list) {
            state.clubs = list || state.clubs;
            render();
          })
          .then(function () {
            return approve ? sendInvite(r, 'Demande validée : club créé.') : null;
          });
      },
      fail
    );
  }
  function grantClubCreation(r) {
    call('grant_club_creation', { p_user: r.id, p_allowed: !r.canCreateClub }).then(function () {
      toast(r.canCreateClub ? 'Droit retiré' : 'Droit accordé');
      state.platformData.accounts = null;
      render();
    }, fail);
  }
  function renderPlatform(page) {
    var def = PLATFORM[page];
    var rows = state.platformData[page];
    if (!rows) {
      renderShell(headHtml(def.title, 'Chargement…'));
      loadPlatform(page);
      return;
    }
    rows = rows.map(function (r, i) {
      if (!r.id) r.id = (r.userId || '') + ':' + (r.clubId || '') + ':' + i;
      return r;
    });
    var reqF = page === 'requests' ? requestFilter(rows) : null;
    var shown =
      page === 'requests'
        ? rows.filter(function (r) {
            return reqF === 'ALL' || r.state === reqF;
          })
        : rows;
    var o = {
      page: page,
      file: def.file,
      unit: def.unit,
      selected: state.sel[page],
      rows: shown,
      columns: platformColumns(page),
      sort:
        page === 'accounts' || page === 'subscriptions' || page === 'matches' || page === 'links' || page === 'requests'
          ? { key: 'createdAt', dir: 'desc' }
          : null,
      empty: 'Aucune ligne.',
    };
    var selRow = rows.filter(function (r) {
      return r.id === state.sel[page];
    })[0];
    var list =
      headHtml(
        def.title,
        page === 'requests' ? 'Demandes de création de club reçues du site' : 'Toute la plateforme · lecture seule',
        CSV_BTN + '<button class="ad-btn ghost sm" id="adReload">↻ Actualiser</button>'
      ) +
      (page === 'requests' ? requestChips(rows, reqF) : '') +
      '<div class="ad-bar">' +
      searchHtml(page, 'Rechercher…') +
      '</div>' +
      listHtml(o);
    renderShell(split(list, platformDetail(page, selRow)));
    all('[data-req]').forEach(function (b) {
      b.onclick = function () {
        state.reqFilter = b.getAttribute('data-req');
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
        formDialog({
          title: 'Annuler la demande',
          submit: 'Annuler la demande',
          fields: [{ id: 'reason', label: 'Motif', optional: true, placeholder: 'Club déjà présent, doublon…' }],
          note: 'Le motif reste visible dans la console, pas pour le demandeur.',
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
      ? (bytes / 1024 / 1024 / 1024).toFixed(1).replace('.', ',') + ' Go'
      : Math.round(bytes / 1024 / 1024) + ' Mo';
  }
  function hhmm(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  function matchName(t) {
    return (t || 'Match').replace(/_vs_/, ' – ');
  }
  function healthChecks(h) {
    var on = function (code) {
      return h.alerts.indexOf(code) >= 0;
    };
    var rej = h.rejections || { total: 0, lastDay: 0, byCode: [], recent: [] };
    return [
      {
        id: 'DB_SIZE',
        label: 'Taille de la base',
        value:
          mb(h.db.bytes) +
          ' / ' +
          mb(h.db.limitBytes) +
          ' (' +
          Math.round((100 * h.db.bytes) / h.db.limitBytes) +
          ' %)',
        limit: '80 % du forfait',
        alert: on('DB_SIZE'),
        detail: ['Supprimer de vieux matchs ou passer à un forfait plus grand.'],
      },
      {
        id: 'CLUB_QUOTA',
        label: 'Clubs proches du quota',
        value: String(h.clubsNearQuota.length),
        limit: '≥ 80 % du quota',
        alert: on('CLUB_QUOTA'),
        detail: h.clubsNearQuota.map(function (c) {
          return (
            esc(c.club) + ' : ' + c.used + ' / ' + c.quota + ' matchs (' + Math.round((100 * c.used) / c.quota) + ' %)'
          );
        }),
      },
      {
        id: 'NOTIFICATION_STUCK',
        label: 'Notifications bloquées',
        value: String(h.stuckNotifications.length),
        limit: 'en attente depuis 10 min',
        alert: on('NOTIFICATION_STUCK'),
        detail: h.stuckNotifications.map(function (n) {
          return esc(matchName(n.title)) + ' (' + esc(n.club) + ') : en attente depuis ' + hhmm(n.queuedAt);
        }),
      },
      {
        id: 'LIVE_SILENT',
        label: 'Directs sans nouvelles',
        value: String(h.silentLive.length),
        limit: 'rien depuis 2 h',
        alert: on('LIVE_SILENT'),
        detail: h.silentLive.map(function (m) {
          return (
            esc(matchName(m.title)) +
            ' (' +
            esc(m.club) +
            ') : dernier point à ' +
            hhmm(m.lastEventAt) +
            ' · <button class="ad-link" data-go="matches" data-sel="' +
            esc(m.matchId) +
            '">ouvrir le match ›</button>'
          );
        }),
      },
      {
        id: 'SYNC_REJECTED',
        label: 'Refus de synchro',
        value: rej.lastDay + ' en 24 h · ' + rej.total + ' en 7 jours',
        limit: 'au moins 1 en 24 h',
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
                  esc(r.title ? matchName(r.title) : 'match non créé') +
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
      renderShell(headHtml('Santé du service', 'Chargement…'));
      loadHealth();
      return;
    }
    if (h.unavailable) {
      renderShell(
        headHtml(
          'Santé du service',
          'Rapport indisponible : le serveur ne répond pas ou n’a pas la migration 017.',
          '<button class="ad-btn ghost sm" id="adReload">↻ Actualiser</button>'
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
          (c.alert ? 'warn">À REGARDER' : 'ok">OK') +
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
        'Santé du service',
        'Contrôlé à ' +
          hhmm(h.checkedAt) +
          ' · ' +
          (n ? n + (n > 1 ? ' points à regarder' : ' point à regarder') : 'rien à signaler') +
          ' · le contrôle de nuit envoie un e-mail quand un seuil est franchi',
        '<button class="ad-btn ghost sm" id="adReload">↻ Actualiser</button>'
      ) +
        '<div class="ad-box ad-health"><table><thead><tr><th>Contrôle</th><th>Valeur</th><th>Seuil</th><th>État</th></tr></thead><tbody>' +
        rows +
        '</tbody></table></div>' +
        '<p class="ad-mut ad-hfoot">Points reçus (24 h) : ' +
        (a.events24h || 0) +
        ' · notifications envoyées (7 j) : ' +
        (a.notificationsSent7d || 0) +
        ' · en direct : ' +
        (a.live || 0) +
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
    { key: 'clubs', label: 'clubs', title: 'Clubs' },
    { key: 'players', label: 'joueurs', title: 'Joueurs' },
    { key: 'accounts', label: 'comptes', title: 'Comptes' },
    { key: 'matches', label: 'matchs', title: 'Matchs' },
  ];
  var STATS_DAYS = [7, 30, 90];
  function statsDay(iso, long) {
    var p = String(iso).split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('fr-FR', {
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
      '" id="adStatsSvg" role="img" aria-label="Total jour après jour">' +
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
      '<div class="ad-seg ad-sseg" role="radiogroup" aria-label="Période" id="adStatsDays">' +
      STATS_DAYS.map(function (d) {
        return (
          '<button role="radio" data-days="' + d + '" aria-checked="' + (d === days) + '">' + d + ' jours</button>'
        );
      }).join('') +
      '</div>';
    if (!st) {
      renderShell(headHtml('Statistiques', 'Toute la plateforme · chargement…') + seg);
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
        headHtml('Statistiques', 'Statistiques indisponibles : le serveur ne répond pas ou n’a pas la migration 039.') +
          seg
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
        ' · <em>+' +
        gain +
        ' en ' +
        days +
        ' j</em></span><b>' +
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
      headHtml('Statistiques', 'Toute la plateforme · comptés d’après leur date de création') +
        seg +
        '<div class="ad-tiles ad-stiles">' +
        tiles +
        '</div><div class="ad-box ad-schart" id="adStatsChart"><h3>' +
        def.title +
        ' : total jour après jour</h3>' +
        '<div id="adStatsPlot"></div>' +
        '<details class="ad-stable"><summary>Voir les chiffres</summary><table><thead><tr><th>Jour</th><th>' +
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
        if (finished) toast('Votre club est prêt.');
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
      if (state.platform) return renderStats();
      state.page = 'overview';
    }
    if (state.page === 'health') {
      if (state.platform) return renderHealth();
      state.page = 'overview';
    }
    if (PLATFORM[state.page]) {
      if (state.platform) return renderPlatform(state.page);
      state.page = 'overview';
    }
    if (state.page === 'wizard' && state.data && root.VolleyAdminWizard && isAdmin()) return renderWizard();
    if (state.page === 'wizard') state.page = 'overview';
    if (!state.data) {
      if (state.page === 'overview' || state.page === 'clubs')
        return renderShell(headHtml('Administration', 'Aucun club ouvert.'));
      return;
    }
    if (noTeams() && state.page !== 'clubs') return renderNoTeams();
    if (state.page === 'teams') renderTeams();
    else if (state.page === 'players') renderPlayers();
    else if (state.page === 'team-list') renderTeamList();
    else if (state.page === 'calendar') renderCalendar();
    else if (state.page === 'clubs') renderClubs();
    else if (state.page === 'members') renderMembers();
    else if (state.page === 'club-matches') renderClubMatches();
    else renderOverview();
  }

  // ------------------------------------------------------------------------------------------ members (UI-ADMIN-46)
  // Variant A (product owner, 2026-12-25): the members of the club with their role, changed on the spot; the pending
  // invitations; « + Inviter un coach ou un marqueur » makes a single-use link (7 days) to give to the person, who opens
  // rejoindre.html (UI-ADMIN-47). The role ADMIN is never given by a link.
  var ROLE_LABEL = { ADMIN: 'Administrateur', COACH: 'Coach', SCORER: 'Marqueur' };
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
    '<svg class="ad-crown" viewBox="0 0 24 24" role="img" aria-label="Administrateur principal"><title>Administrateur principal</title><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5L3 8zm2.4 12h13.2v2H5.4v-2z"/></svg>';
  function personCell(x, me, owner) {
    var name = fullName(x);
    return (
      '<td class="ad-person"><b>' +
      esc(name || x.email || '') +
      '</b>' +
      (owner ? ' ' + CROWN : '') +
      (me ? ' <span class="ad-mut">· vous</span>' : '') +
      (name && x.email ? '<span class="ad-mut ad-email">' + esc(x.email) + '</span>' : '') +
      (me && !name ? ' <button class="ad-btn ghost sm" id="adMyName">Indiquer mon nom</button>' : '') +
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
    if (x.role === 'ADMIN') body = '<span class="ad-mut">Toutes</span>';
    else {
      var names = teamNames(x.teams);
      body = names.length
        ? names
            .map(function (n) {
              return '<span class="ad-team">' + esc(n) + '</span>';
            })
            .join('')
        : '<span class="ad-noteam">Aucune équipe : ne voit rien</span>';
      if (editable)
        body +=
          ' <button class="ad-btn ghost sm" data-member-teams="' +
          esc(x.user_id) +
          '" aria-label="Modifier les équipes de ' +
          esc(fullName(x) || x.email) +
          '">Modifier</button>';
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
      ? '<span class="ad-pill ad-owner">' + esc(ROLE_LABEL.ADMIN) + ' principal</span>'
      : m.me
        ? '<span class="ad-pill">' + esc(ROLE_LABEL[m.role] || m.role) + '</span>'
        : '<select class="ad-in sm" data-member-role="' +
          esc(m.user_id) +
          '" aria-label="Rôle de ' +
          esc(fullName(m) || m.email) +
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
      '<td class="ad-mut">depuis le ' +
      esc(day(m.since)) +
      '</td><td class="ad-r">' +
      (m.me
        ? m.owner
          ? '<button class="ad-btn ghost sm" id="adTransfer">Transmettre…</button>'
          : '<button class="ad-btn ghost sm danger" id="adLeave">Quitter le club</button>'
        : m.owner
          ? ''
          : '<button class="ad-btn ghost sm danger" data-member-remove="' + esc(m.user_id) + '">Retirer</button>') +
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
    ['ADMIN', 'Administrateurs'],
    ['COACH', 'Coachs'],
    ['SCORER', 'Marqueurs'],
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
        ? '<span class="ad-pill ad-refused">Refusée</span> <span class="ad-mut">le ' +
          esc(day(i.declined_at)) +
          '</span>'
        : '<span class="ad-pill ad-wait">En attente</span> <span class="ad-mut">expire le ' +
          esc(day(i.expires_at)) +
          '</span>') +
      '</td><td class="ad-r">' +
      (i.email ? '<button class="ad-btn ghost sm" data-invite-resend="' + esc(i.id) + '">Renvoyer</button> ' : '') +
      '<button class="ad-btn ghost sm" data-invite-revoke="' +
      esc(i.id) +
      '">Annuler</button></td></tr>'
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
        '<div class="ad-card ad-transfer" id="adTransferBox"><p><b>' +
        esc(by[t.from] || 'L’administrateur principal') +
        '</b> vous propose de devenir administrateur principal du club : la responsabilité du club, de son staff et de sa suppression.</p><div class="ad-bar"><button class="ad-btn" id="adTransferYes">Accepter</button><button class="ad-btn ghost" id="adTransferNo">Refuser</button></div></div>'
      );
    if (t && meM && meM.owner)
      return (
        '<div class="ad-card ad-transfer" id="adTransferBox"><p>Vous avez proposé la responsabilité d’administrateur principal à <b>' +
        esc(by[t.to] || '') +
        '</b>. Elle ne change qu’une fois acceptée.</p><div class="ad-bar"><button class="ad-btn ghost" id="adTransferNo">Annuler la proposition</button></div></div>'
      );
    if (!d.owner_id)
      return '<div class="ad-card ad-transfer" id="adTransferBox"><p>Ce club n’a plus d’administrateur principal.</p><div class="ad-bar"><button class="ad-btn" id="adClaim">Devenir administrateur principal</button></div></div>';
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
          toast('Vous êtes l’administrateur principal');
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
          return formDialog({
            title: 'Transmettre la responsabilité',
            submit: 'Compris',
            fields: [],
            note: 'Nommez d’abord un autre administrateur : changez le rôle d’une personne du staff en « Administrateur », puis revenez ici.',
            onSubmit: function () {
              return Promise.resolve();
            },
          });
        formDialog({
          title: 'Transmettre la responsabilité',
          submit: 'Proposer',
          fields: [
            {
              id: 'to',
              label: 'Nouvel administrateur principal',
              options: admins.map(function (x) {
                return { value: x.user_id, label: fullName(x) || x.email };
              }),
            },
          ],
          note: 'Cette personne doit accepter. Tant qu’elle n’a pas accepté, vous restez administrateur principal. Ensuite vous restez administrateur, ou vous quittez le club.',
          onSubmit: function (v) {
            return call('propose_club_transfer', { p_club: state.clubId, p_to: v.to }).then(function () {
              toast('Proposition envoyée');
              return reload();
            });
          },
        });
      };
    var lv = doc.getElementById('adLeave');
    if (lv)
      lv.onclick = function () {
        formDialog({
          title: 'Quitter le club',
          submit: 'Quitter le club',
          fields: [],
          note: 'Vous ne ferez plus partie du staff de ce club. Votre compte et les matchs que vous avez enregistrés restent.',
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
        if (state.page === 'members') render();
      },
      function () {
        if (club !== state.clubId) return;
        state.followers = { club: club, error: true };
      }
    );
  }
  function followersHtml() {
    var f = followersOf();
    if (!f) {
      loadFollowers();
      return '';
    }
    if (f.loading || f.error) return '';
    return (
      '<div class="ad-card ad-members ad-followers" id="adFollowers"><h2>Abonnés · ' +
      f.rows.length +
      '</h2><table><thead><tr><th>Nom</th><th>Adresse e-mail</th><th>Suit</th><th>Depuis</th></tr></thead><tbody>' +
      (f.rows.length
        ? f.rows
            .map(function (x) {
              return (
                '<tr class="ad-fol"><td>' +
                esc(x.name || '—') +
                '</td><td class="ad-mut">' +
                esc(x.email || '') +
                '</td><td>' +
                (x.all_teams ? 'Tout le club' : esc((x.teams || []).join(', ') || '—')) +
                '</td><td class="ad-mut">' +
                esc(day(x.since)) +
                '</td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="4" class="ad-mut">Personne ne suit encore le club.</td></tr>') +
      '</tbody></table></div>'
    );
  }
  function renderMembers() {
    var m = membersOf();
    if (!m) loadMembers();
    var body;
    if (!m) body = '<div class="ad-card ad-ph">Chargement…</div>';
    else if (m.error) body = '<div class="ad-card"><p class="ad-note">Réservé aux administrateurs du club.</p></div>';
    else {
      body =
        transferBanner(m.data) +
        '<div class="ad-card ad-members"><table><thead><tr><th>Personne</th><th>Rôle</th><th>Équipes</th><th>État</th><th></th></tr></thead><tbody>' +
        staffSections(m.data) +
        '</tbody></table></div>' +
        followersHtml();
    }
    renderShell(
      headHtml(
        'Staff',
        m && m.data
          ? plural(m.data.members.length, 'membre', 'membres') +
              (waiting(m.data).length
                ? ' · ' + plural(waiting(m.data).length, 'invitation en attente', 'invitations en attente')
                : '') +
              (refused(m.data).length ? ' · ' + plural(refused(m.data).length, 'refusée', 'refusées') : '')
          : 'Les personnes qui gèrent le club avec vous, et leur rôle.',
        m && m.data ? '<button class="ad-btn sm" id="adInvite">+ Inviter une personne</button>' : ''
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
        formDialog({
          title: 'Votre nom dans le staff',
          submit: 'Enregistrer',
          fields: [
            { id: 'first', label: 'Prénom' },
            { id: 'last', label: 'Nom' },
          ],
          check: function (v) {
            return v.first && v.last ? '' : 'Le prénom et le nom sont demandés.';
          },
          onSubmit: function (v) {
            return call('set_member_name', {
              p_club: state.clubId,
              p_user: me.user_id,
              p_first_name: v.first,
              p_last_name: v.last,
            }).then(function () {
              toast('Nom enregistré');
              return loadMembers();
            });
          },
        });
      };
    all('[data-invite-resend]').forEach(function (b) {
      b.onclick = function () {
        call('renew_staff_invitation', { p_id: b.getAttribute('data-invite-resend') }).then(function (r) {
          return sendStaffMail(r.email, r.token).then(function (res) {
            toast(res.ok ? 'E-mail renvoyé à ' + r.email : mailError(res), !res.ok);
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
        formDialog({
          title: 'Équipes de ' + (fullName(who) || who.email || ''),
          submit: 'Enregistrer',
          fields: [
            {
              id: 'teams',
              label: 'Équipes confiées',
              checks: teamChecks(who.teams),
              empty: 'Le club n’a pas encore d’équipe.',
            },
          ],
          note: 'Cette personne ne verra et ne gérera que ces équipes, et les joueurs qui n’ont pas d’équipe.',
          onSubmit: function (v) {
            return call('set_staff_teams', { p_club: state.clubId, p_user: id, p_teams: v.teams }).then(function () {
              toast('Équipes enregistrées');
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
            toast('Rôle changé');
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
        formDialog({
          title: 'Retirer du club',
          submit: 'Retirer',
          fields: [],
          note:
            '« ' + (who || '') + ' » ne fera plus partie du club. Son compte et ses matchs déjà enregistrés restent.',
          onSubmit: function () {
            return call('remove_member', { p_club: state.clubId, p_user: id }).then(function () {
              toast('Membre retiré');
              return loadMembers();
            });
          },
        });
      };
    });
    all('[data-invite-revoke]').forEach(function (b) {
      b.onclick = function () {
        call('revoke_invitation', { p_id: b.getAttribute('data-invite-revoke') }).then(function () {
          toast('Invitation annulée');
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
      ? 'Trop d’e-mails envoyés pour l’instant : réessayez dans quelques minutes avec « Renvoyer ».'
      : 'L’e-mail n’est pas parti : réessayez avec « Renvoyer » dans la liste.';
  }
  // « + Inviter une personne » (UI-ADMIN-58): first name, last name, address and role; the invitation is accepted only
  // by an account with that address.
  function inviteMember() {
    formDialog({
      title: 'Inviter une personne',
      submit: 'Envoyer l’invitation',
      fields: [
        { id: 'first', label: 'Prénom', half: true },
        { id: 'last', label: 'Nom', half: true },
        { id: 'email', label: 'Adresse e-mail', placeholder: 'prenom.nom@exemple.fr' },
        {
          id: 'role',
          label: 'Rôle',
          options: [
            { value: 'COACH', label: 'Coach : équipes, numéros et postes' },
            { value: 'SCORER', label: 'Marqueur : consultation' },
            { value: 'ADMIN', label: 'Administrateur : accès à tout' },
          ],
        },
        {
          id: 'teams',
          label: 'Équipes confiées',
          checks: teamChecks([]),
          empty: 'Le club n’a pas encore d’équipe : vous les confierez ensuite.',
          hint: 'Un coach ou un marqueur ne voit que ces équipes.',
        },
      ],
      note: 'Elle reçoit un e-mail pour rejoindre le staff. Le lien est valable 7 jours et ne sert qu’avec cette adresse.',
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
        if (!v.first || !v.last) return 'Le prénom et le nom sont demandés.';
        if (!EMAIL_RE.test(v.email)) return 'Adresse e-mail non valide.';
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
            if (res && res.ok) toast('Invitation envoyée à ' + v.email.toLowerCase());
            else toast(mailError(res), true);
          });
        });
      },
    });
  }
  // ------------------------------------------------------------------------------------------ matches (UI-ADMIN-48)
  // Variant A (product owner, 2026-12-25): the matches of the club in a list like the others (search, team, state,
  // sort, CSV), the quota of the club above it, « Supprimer » after typing SUPPRIMER (delete_match), never on a live match.
  var MATCH_STATE = { LIVE: 'En direct', ENDED: 'Terminé', SCHEDULED: 'Pas commencé' };
  function clubMatchesOf() {
    return state.matchList && state.matchList.club === state.clubId ? state.matchList : null;
  }
  // The badge of « Matchs »: the results waiting for the club's agreement when there are some, else the matches.
  function matchBadge() {
    var n = state.extra.pub ? pub().pending(state.extra.pub.results) : 0;
    return n || clubMatchCount();
  }
  function clubMatchCount() {
    var m = clubMatchesOf();
    return m && m.rows ? m.rows.length : null;
  }
  function loadClubMatches() {
    var club = state.clubId;
    if (!club) return Promise.resolve();
    return Promise.all([call('club_match_list', { p_club: club }), soft(call('club_storage', { p_club: club }))]).then(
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
      };
    });
  }
  // The sheet of a match (variant A of 2026-12-27): its public page when finished, then « Supprimer… ».
  function matchSheet(m, pubOf) {
    var id = state.sel['club-matches'];
    var r = m.rows.filter(function (x) {
      return x.id === id;
    })[0];
    if (!r) return '<div class="ad-ph">Choisissez un match.</div>';
    var pr = pubOf(r);
    var del =
      r.status === 'LIVE'
        ? '<p class="ad-note">Un match en direct ne se supprime pas.</p>'
        : '<div class="ad-pacts"><button class="ad-btn ghost sm danger" data-match-delete="' +
          esc(r.id) +
          '">Supprimer…</button></div>';
    if (pr) return resultSheet(pr) + del;
    return (
      '<h2>' +
      esc(r.title || 'Match') +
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
        headHtml('Matchs', 'Les matchs enregistrés par le club.') +
          '<div class="ad-card ad-ph">' +
          (m ? 'Les matchs n’ont pas pu être lus.' : 'Chargement…') +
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
      P = X ? pub() : null,
      tab = X && state.mTab === 'log' ? 'log' : 'matches';
    var pubOf = function (r) {
      return X ? resultById(r.id) : null;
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
      unit: ['match', 'matchs'],
      attr: 'match',
      sort: { key: 'date', dir: 'desc' },
      hint: 'un match en direct ne se supprime pas',
      empty: 'Aucun match enregistré.',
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
          label: 'Équipe',
          value: function (r) {
            return r.team || '';
          },
        },
        {
          key: 'title',
          label: 'Match',
          value: function (r) {
            return r.title || '';
          },
        },
        {
          key: 'status',
          label: 'État',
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
          label: 'Score',
          value: matchScore,
        },
      ]
        .concat(
          X
            ? [
                {
                  key: 'pub',
                  label: 'Page publique',
                  value: function (r) {
                    var pr = pubOf(r);
                    return pr ? P.stateOf(pr).label : '';
                  },
                  html: function (r) {
                    var pr = pubOf(r);
                    return pr ? pubTag(pr) : '';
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
                          '">Supprimer</button>';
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
              '<option value="' + esc(op[0]) + '"' + (op[0] === cur ? ' selected' : '') + '>' + esc(op[1]) + '</option>'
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
        '" data-pub-tab="matches">Matchs</button><button class="ad-btn sm' +
        (tab === 'log' ? '' : ' ghost') +
        '" role="tab" aria-selected="' +
        (tab === 'log') +
        '" data-pub-tab="log">Journal de publication</button></div>'
      : '';
    var logO = tab === 'log' ? pubLogOptions(X) : null;
    if (logO) {
      renderShell(
        headHtml('Matchs', 'Les matchs enregistrés par le club.', CSV_BTN) +
          (X ? pubRuleHtml(X) : '') +
          quota +
          tabs +
          listHtml(logO)
      );
      wireList(logO, function () {});
      wirePub(X);
      wireMatchTabs();
      return;
    }
    renderShell(
      headHtml('Matchs', 'Les matchs enregistrés par le club.', CSV_BTN) +
        (X ? pubRuleHtml(X) : '') +
        quota +
        tabs +
        '<div class="ad-bar">' +
        searchHtml('club-matches', 'Rechercher un match ou une équipe…') +
        sel(
          'adMatchTeam',
          'Toutes les équipes',
          teams.map(function (n) {
            return [n, n];
          }),
          state.mf.team
        ) +
        sel(
          'adMatchState',
          'Tous les états',
          [
            ['LIVE', 'En direct'],
            ['ENDED', 'Terminé'],
            ['SCHEDULED', 'Pas commencé'],
          ].concat(X ? [['PENDING', 'À publier']] : []),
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
      wirePub(X);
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
        formDialog({
          title: 'Supprimer le match',
          submit: 'Supprimer',
          fields: [{ id: 'word', label: 'Tapez SUPPRIMER pour confirmer' }],
          note:
            '« ' +
            ((r && r.title) || 'Match') +
            ' » disparaît pour de bon : ses points, son résumé et ses liens de partage avec lui.',
          check: function (v) {
            return v.word.toUpperCase() === 'SUPPRIMER' ? '' : 'Tapez SUPPRIMER pour confirmer.';
          },
          onSubmit: function () {
            return call('delete_match', { p_match_id: id }).then(function () {
              toast('Match supprimé');
              if (state.sel['club-matches'] === id) state.sel['club-matches'] = null;
              return loadClubMatches();
            });
          },
        });
      };
    });
  }

  // ------------------------------------------------------------------------------------------ sign-in and start
  // Sign-in screen « A » (UI-ADMIN-39, 2026-12-24): one card with two modes (password | link by e-mail), « mot de passe
  // oublié », the confirmation of a link sent, and the choice of a new password after a reset link.
  function loginBack() {
    return String(root.location.href).split('#')[0].split('?')[0];
  }
  function renderLogin(message, mode, email) {
    mode = mode || 'pw';
    email = email || '';
    var acc = root.VolleyAccount;
    var title = {
      pw: 'Connexion à la console',
      link: 'Connexion à la console',
      forgot: 'Mot de passe oublié',
      sent: 'Regardez votre boîte e-mail',
      newpw: 'Nouveau mot de passe',
    }[mode];
    var sub = {
      pw: 'Gérez votre club, vos équipes et vos joueurs.',
      link: 'Pas besoin de mot de passe : un lien vous ouvre la console.',
      forgot: 'On vous envoie un lien pour en choisir un nouveau.',
      sent: '',
      newpw: 'Choisissez-le pour les prochaines connexions (8 caractères au moins).',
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
          '">Mot de passe</button><button type="button" role="tab" id="adTabLink" class="' +
          (mode === 'link' ? 'on' : '') +
          '" aria-selected="' +
          (mode === 'link') +
          '">Lien par e-mail</button></div>'
        : '';
    var body;
    if (mode === 'pw')
      body =
        '<form id="adForm">' +
        field('adEmail', 'Adresse e-mail', 'email', email, 'autocomplete="username"') +
        field('adPass', 'Mot de passe', 'password', '', 'autocomplete="current-password"') +
        '<button class="ad-btn" type="submit">Se connecter</button></form>' +
        '<div class="ad-llinks"><button type="button" class="ad-lnk" id="adForgot">Mot de passe oublié ?</button><a class="ad-lnk" href="club-request.html">Demander la création de mon club</a></div>';
    else if (mode === 'link')
      body =
        '<form id="adForm">' +
        field('adEmail', 'Adresse e-mail', 'email', email, 'autocomplete="username"') +
        '<button class="ad-btn" type="submit">Recevoir un lien</button></form>';
    else if (mode === 'forgot')
      body =
        '<form id="adForm">' +
        field('adEmail', 'Adresse e-mail', 'email', email, 'autocomplete="username"') +
        '<button class="ad-btn" type="submit">Envoyer le lien</button></form><div class="ad-llinks"><button type="button" class="ad-lnk" id="adBack">← Retour</button></div>';
    else if (mode === 'sent')
      body =
        '<p class="ad-lnote" role="status">Lien envoyé à <b>' +
        esc(email) +
        '</b>. Ouvrez-le sur cet appareil. Rien reçu ? Regardez vos courriers indésirables.</p>' +
        '<button class="ad-btn" type="button" id="adAgain">Renvoyer le lien</button><div class="ad-llinks"><button type="button" class="ad-lnk" id="adBack">Changer d’adresse</button></div>';
    else
      body =
        '<form id="adForm">' +
        field('adNew', 'Nouveau mot de passe', 'password', '', 'autocomplete="new-password"') +
        field('adNew2', 'Confirmez-le', 'password', '', 'autocomplete="new-password"') +
        '<button class="ad-btn" type="submit">Enregistrer et entrer</button></form><div class="ad-llinks"><button type="button" class="ad-lnk" id="adCancelPw">Plus tard</button></div>';
    $app.innerHTML =
      '<div class="ad-login ad-lw"><div class="ad-lcard"><div class="ad-logo"><i></i><b>Volley <span>Horizon</span></b></div><h1>' +
      title +
      '</h1>' +
      (sub ? '<p class="ad-mut">' + sub + '</p>' : '') +
      tabs +
      body +
      (message ? '<p class="ad-lerr" role="alert">' + esc(message) + '</p>' : '') +
      '</div></div>';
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
                'E-mail ou mot de passe incorrect. Vous pouvez aussi recevoir un lien par e-mail.',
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
        if (p !== doc.getElementById('adNew2').value) return go2('newpw', 'Les deux mots de passe sont différents.');
        if (p.length < 8) return go2('newpw', 'Au moins 8 caractères.');
        acc.updatePassword(p).then(function (r) {
          if (r && r.ok) return start();
          go2('newpw', 'Impossible d’enregistrer ce mot de passe. Réessayez.');
        });
      };
  }
  function sendError(r) {
    var e = String((r && r.error) || '');
    return /rate|limit|seconds/i.test(e)
      ? 'Trop d’e-mails envoyés pour l’instant. Réessayez dans quelques minutes.'
      : 'L’e-mail n’est pas parti. Vérifiez l’adresse et réessayez.';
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
  function start() {
    var acc = root.VolleyAccount;
    if (!acc.configured()) return renderLogin('Le serveur n’est pas configuré sur cet appareil.');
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
              $app.innerHTML =
                '<div class="ad-login ad-card"><h1>Administration</h1><p class="ad-mut">Aucun club à administrer avec ce compte.</p><button class="ad-btn" id="adNewClub">Créer mon club</button> <a class="ad-btn ghost" href="index.html">Retour à l’appli</a></div>';
              doc.getElementById('adNewClub').onclick = createClub;
              return;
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
              loadHealth(); // the dot of « Santé » in the menu
              loadPlatform('requests'); // the count of the requests waiting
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
    else if (e.key === 'Escape' && state.drawer) closeDrawer();
  });
  if (doc.getElementById('adminApp')) start();
  return model;
});
