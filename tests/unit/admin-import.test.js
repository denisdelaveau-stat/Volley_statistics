'use strict';
// Import CSV of the players page (docs/specs/UI-ADMIN.md, UI-ADMIN-52): reading of the file and plan of each line.
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../../js/admin.js');

const data = {
  teams: [
    { id: 't1', name: 'U18 F' },
    { id: 't2', name: 'Seniors F' },
  ],
  players: [
    { id: 'p1', name: 'Léa Martin', memberships: [{ team_id: 't1', position: 'oh', number: 3 }] },
    { id: 'p2', name: 'Inès Dubois', memberships: [{ team_id: 't1', position: 'opp', number: 1 }] },
    { id: 'p3', name: 'Clara Laurent', memberships: [] },
  ],
};

test('the file is read with « ; », « , » or a tab, quotes and headers without accents', () => {
  const semi = A.parsePlayersCsv('\uFEFFNom Prénom;Poste;Numéro\r\nDupont Léa;Passeur;4\r\n\r\n');
  assert.deepEqual(
    semi.rows.map((r) => [r.line, r.name, r.pos, r.number]),
    [[2, 'Dupont Léa', 'setter', 4]]
  );
  const comma = A.parsePlayersCsv('numero,nom,poste\n7,"Roux, Jade",Libéro\n');
  assert.deepEqual(
    comma.rows.map((r) => [r.name, r.pos, r.number]),
    [['Roux, Jade', 'libero', 7]]
  );
  const tab = A.parsePlayersCsv('Name\tPosition\tNumber\nAmy  Lee\tOutside hitter\t#12\n');
  assert.deepEqual(
    tab.rows.map((r) => [r.name, r.pos, r.number]),
    [['Amy Lee', 'oh', 12]]
  );
});

test('positions in French, in English or as codes of the console', () => {
  const words = {
    R4: 'oh',
    Po: 'opp',
    C: 'mb',
    Pa: 'setter',
    L: 'libero',
    Centrale: 'mb',
    Pointue: 'opp',
    setter: 'setter',
  };
  for (const [w, k] of Object.entries(words)) assert.equal(A.positionOf(w), k, w);
  assert.equal(A.positionOf('Ailier'), '');
});

test('an empty file or missing columns is refused with the expected columns', () => {
  assert.match(A.parsePlayersCsv('').error, /vide/);
  assert.match(A.parsePlayersCsv('Nom;Numéro\nA;1\n').error, /Nom Prénom, Poste, Numéro/);
  assert.match(A.parsePlayersCsv('Nom;Poste;Numéro\n').error, /Aucun joueur/);
});

test('each line gets new, known, update, same or an error', () => {
  const csv = [
    'Nom Prénom;Poste;Numéro',
    'Dupont Léa;Passeur;4', // new
    'clara laurent;Central;9', // known (same person without case)
    'LEA MARTIN;Libéro;3', // update (in t1 as oh 3)
    'Inès Dubois;Pointu;1', // same
    'Petit Manon;Ailier;7', // bad position
    'Roux Jade;Libéro;4', // number taken by line 2
    'Bernard Emma;Passeur;100', // bad number
    ';Passeur;5', // no name
    'dupont lea;Central;6', // same name twice
  ].join('\n');
  const plan = A.planImport(data, 't1', A.parsePlayersCsv(csv).rows);
  assert.deepEqual(
    plan.map((r) => r.status || r.error),
    [
      'new',
      'known',
      'update',
      'same',
      'Poste inconnu « Ailier »',
      'N° 4 déjà pris (ligne 2)',
      'Numéro non valide « 100 »',
      'Nom manquant',
      'Déjà en ligne 2',
    ]
  );
  assert.equal(plan[1].playerId, 'p3');
  assert.equal(plan[0].playerId, null);
});

test('a number held in the team by a player who is not in the line is refused', () => {
  const plan = A.planImport(data, 't1', A.parsePlayersCsv('Nom;Poste;Numéro\nDupont Léa;Passeur;3\n').rows);
  assert.equal(plan[0].error, 'N° 3 déjà pris par Léa Martin');
  const other = A.planImport(data, 't2', A.parsePlayersCsv('Nom;Poste;Numéro\nDupont Léa;Passeur;3\n').rows);
  assert.equal(other[0].status, 'new');
});

test('a file without a line of headers is read as Nom Prénom, Poste, Numéro from its first line', () => {
  const csv =
    'Samuel Caille, Central, 10\nElissey Mirochkin, Réceptionneur Attaquant, 01\nKyrsan Mirochkin, Libero, 12\n';
  const r = A.parsePlayersCsv(csv);
  assert.deepEqual(
    r.rows.map((x) => [x.line, x.name, x.pos, x.number]),
    [
      [1, 'Samuel Caille', 'mb', 10],
      [2, 'Elissey Mirochkin', 'oh', 1],
      [3, 'Kyrsan Mirochkin', 'libero', 12],
    ]
  );
  // A first line that is neither headers nor a player is still refused.
  assert.match(
    A.parsePlayersCsv('Liste des joueurs\nSamuel Caille, Central, 10\n').error,
    /avec ou sans ligne d’en-têtes/
  );
  assert.match(A.parsePlayersCsv('Samuel Caille, Ailier, 10\n').error, /Nom Prénom, Poste, Numéro/);
});
