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
  assert.match(A.errorText({ message: 'NUMBER_TAKEN' }), /numéro/);
  assert.match(A.errorText({ message: 'boom' }), /erreur/);
});
