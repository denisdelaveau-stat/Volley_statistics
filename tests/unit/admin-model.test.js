'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../../js/admin.js');

const data = {
  teams: [
    { id: 't1', name: 'U18 F' },
    { id: 't2', name: 'Seniors F' },
  ],
  players: [
    {
      id: 'p1',
      name: 'Léa Martin',
      memberships: [
        { team_id: 't1', position: 'oh', number: 3 },
        { team_id: 't2', position: 'oh', number: 9 },
      ],
    },
    { id: 'p2', name: 'Inès Dubois', memberships: [{ team_id: 't1', position: 'opp', number: 1 }] },
    { id: 'p3', name: 'Clara Laurent', memberships: [] },
  ],
};

test('nextFreeNumber returns the smallest number not used in the team', () => {
  assert.equal(A.nextFreeNumber(data, 't1'), 2);
  assert.equal(A.nextFreeNumber(data, 't2'), 1);
  const full = { teams: data.teams, players: [] };
  for (let n = 1; n <= 99; n++)
    full.players.push({ id: 'x' + n, name: 'X' + n, memberships: [{ team_id: 't1', position: 'oh', number: n }] });
  assert.equal(A.nextFreeNumber(full, 't1'), null);
});

test('a player added to a team keeps the position he has elsewhere', () => {
  assert.equal(A.defaultPosition(data.players[1]), 'opp');
  assert.equal(A.defaultPosition(data.players[2]), 'oh');
});

test('playersOfTeam is sorted by number', () => {
  assert.deepEqual(
    A.playersOfTeam(data, 't1').map((p) => p.id),
    ['p2', 'p1']
  );
});

test('filterPlayers searches names and team names, and filters by team and position', () => {
  assert.deepEqual(
    A.filterPlayers(data, { q: 'lea' }).map((p) => p.id),
    []
  ); // no accent folding: exact letters
  assert.deepEqual(
    A.filterPlayers(data, { q: 'léa' }).map((p) => p.id),
    ['p1']
  );
  assert.deepEqual(
    A.filterPlayers(data, { q: 'seniors' }).map((p) => p.id),
    ['p1']
  );
  assert.deepEqual(
    A.filterPlayers(data, { teamId: 't1' }).map((p) => p.id),
    ['p1', 'p2']
  );
  assert.deepEqual(
    A.filterPlayers(data, { position: 'opp' }).map((p) => p.id),
    ['p2']
  );
  assert.equal(A.filterPlayers(data, {}).length, 3);
});

test('initials and error messages', () => {
  assert.equal(A.initials('Léa Martin'), 'LM');
  assert.equal(A.initials('Inès'), 'I');
  // Letters and digits only (product owner 2026-12-31: « C( » was unreadable).
  assert.equal(A.initials('Club (test)'), 'CT');
  assert.equal(A.initials('  AS Biot Volley '), 'AV');
  assert.equal(A.initials('(—)'), '?');
  assert.equal(A.initials('Élan 06'), 'É0');
  assert.match(A.errorText({ message: 'NUMBER_TAKEN' }), /numéro/);
  assert.match(A.errorText({ message: 'boom' }), /erreur/);
});

test('console C1: natural sort, empty values last in both directions', () => {
  const cols = [
    { key: 'name', value: (r) => r.name },
    { key: 'n', value: (r) => r.n },
  ];
  const rows = [
    { name: 'Équipe 10', n: 3 },
    { name: 'équipe 9', n: null },
    { name: 'Alpha', n: 12 },
  ];
  assert.deepEqual(
    A.sortRows(rows, cols, { key: 'name', dir: 'asc' }).map((r) => r.name),
    ['Alpha', 'équipe 9', 'Équipe 10']
  );
  assert.deepEqual(
    A.sortRows(rows, cols, { key: 'n', dir: 'asc' }).map((r) => r.n),
    [3, 12, null]
  );
  assert.deepEqual(
    A.sortRows(rows, cols, { key: 'n', dir: 'desc' }).map((r) => r.n),
    [12, 3, null]
  );
  assert.equal(rows[0].name, 'Équipe 10', 'the rows given are not changed');
});

test('console C1: CSV for Excel in French (BOM, semicolons, quotes)', () => {
  const cols = [
    { label: 'Nom', value: (r) => r.a },
    { label: 'Note', value: (r) => r.b, text: (r) => '«' + r.b + '»' },
  ];
  const csv = A.toCsv(cols, [
    { a: 'Léa; "la passeuse"', b: 1 },
    { a: null, b: 2 },
  ]);
  assert.equal(csv, '﻿Nom;Note\r\n"Léa; ""la passeuse""";«1»\r\n;«2»\r\n');
});

test('console C1: a name that starts like a formula is exported as text, a number stays a number', () => {
  const cols = [{ label: 'Nom', value: (r) => r.a }];
  const csv = A.toCsv(cols, [
    { a: '=HYPERLINK("x")' },
    { a: '@SUM(A1)' },
    { a: '+33 6' },
    { a: '-3' },
    { a: '+2,5 %' },
  ]);
  assert.equal(csv, '\ufeffNom\r\n"\'=HYPERLINK(""x"")"\r\n\'@SUM(A1)\r\n\'+33 6\r\n-3\r\n+2,5 %\r\n');
});

test('console C1: levels and points of attention', () => {
  assert.equal(A.levelOf({ followable: true, public: true }), 'PUBLIC');
  assert.equal(A.levelOf({ followable: true, public: false }), 'LINK');
  assert.equal(A.levelOf({ followable: false, public: false }), 'NONE');
  assert.equal(A.levelOf(null), null);
  assert.equal(A.channelLabel('directory'), 'Annuaire « Clubs »');
  assert.equal(A.channelLabel('???'), 'Lien copié / autre');
  const data = {
    teams: [
      { id: 't1', name: 'U15' },
      { id: 't2', name: 'M13' },
    ],
    players: [
      { id: 'p1', name: 'A', memberships: [{ team_id: 't1', position: 'oh', number: 1 }] },
      { id: 'p2', name: 'B', memberships: [] },
    ],
  };
  const follow = [
    { id: 't1', followable: true, public: true },
    { id: 't2', followable: false, public: false },
  ];
  const texts = (extra) => A.attention(data, extra).map((w) => w.text);
  assert.deepEqual(texts({ follow, dir: { listed: false, personal: false } }), [
    '1 joueur sans équipe',
    'Équipe « M13 » : aucun joueur',
    '1 équipe non suivable : aucun abonné possible',
    'Équipes publiques, mais le club n’est pas dans l’annuaire',
  ]);
  assert.deepEqual(
    texts({ follow: [{ id: 't1', followable: true, public: false }], dir: { listed: true } }).slice(-1),
    ['Club dans l’annuaire sans équipe publique']
  );
  assert.deepEqual(texts({ follow: null, dir: null }), ['1 joueur sans équipe', 'Équipe « M13 » : aucun joueur']);
  assert.deepEqual(texts({ invites: 2 }).slice(-1), ['2 invitations en attente de réponse']);
  assert.deepEqual(texts({ invites: 1 }).slice(-1), ['1 invitation en attente de réponse']);
});
