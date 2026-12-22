// UI-ADMIN-24 to -26: dates of the planned matches in the time of the club, the form check, the lists (js/admin-calendar.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../../js/admin-calendar.js');

test('a date typed in the time of the club, in winter and in summer, and back', () => {
  assert.equal(C.toIso('2027-01-10', '14:00'), '2027-01-10T13:00:00.000Z'); // UTC+1
  assert.equal(C.toIso('2027-06-12', '20:30'), '2027-06-12T18:30:00.000Z'); // UTC+2
  assert.deepEqual(C.fields('2027-01-10T13:00:00.000Z'), { date: '2027-01-10', time: '14:00' });
  assert.equal(C.when('2027-01-10T13:00:00.000Z'), 'dim. 10/01 · 14:00');
  assert.equal(C.when('2027-01-09T13:00:00.000Z'), 'sam. 09/01 · 14:00');
});

test('wrong dates and an empty opponent are refused', () => {
  assert.equal(C.toIso('2027-02-30', '14:00'), null);
  assert.equal(C.toIso('2027-01-10', '25:00'), null);
  assert.equal(C.toIso('', '14:00'), null);
  assert.equal(C.check({ opponent: '  ', date: '2027-01-10', time: '14:00' }), 'Indiquez l’adversaire.');
  assert.equal(
    C.check({ opponent: 'Les Mouettes', date: '2027-01-10', time: '' }),
    'Indiquez une date et une heure valides.'
  );
  assert.equal(C.check({ opponent: 'Les Mouettes', date: '2027-01-10', time: '9:30' }), null);
});

test('upcoming by date, past the latest first, the next match of a team skips the cancelled', () => {
  const now = Date.parse('2027-01-10T12:00:00Z');
  const rows = [
    { id: 'a', teamId: 't1', startsAt: '2027-01-17T13:00:00Z', status: 'SCHEDULED' },
    { id: 'b', teamId: 't1', startsAt: '2027-01-10T10:00:00Z', status: 'CANCELLED' }, // 2 h ago: still upcoming
    { id: 'c', teamId: 't2', startsAt: '2027-01-11T13:00:00Z', status: 'SCHEDULED' },
    { id: 'd', teamId: 't1', startsAt: '2027-01-03T13:00:00Z', status: 'SCHEDULED' },
    { id: 'e', teamId: 't1', startsAt: '2026-12-20T13:00:00Z', status: 'SCHEDULED' },
  ];
  assert.deepEqual(
    C.filter(rows, 'upcoming', '', now).map((r) => r.id),
    ['b', 'c', 'a']
  );
  assert.deepEqual(
    C.filter(rows, 'past', 't1', now).map((r) => r.id),
    ['d', 'e']
  );
  const n = C.nextOf(rows, 't1', now);
  assert.equal(n.next.id, 'a');
  assert.equal(n.count, 2);
  assert.equal(C.nextOf(rows, 't3', now).next, null);
  assert.equal(C.stateLabel('POSTPONED'), 'REPORTÉ');
});
