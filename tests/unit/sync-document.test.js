'use strict';
// Rebuild of a capture-v1 document from the events of the server (slice A2, device 2) and the library calls.
const test = require('node:test');
const assert = require('node:assert/strict');
const Doc = require('../../js/sync-document.js');

const row = (type, payload) => ({ event_type: type, payload });
const match = (extra) => ({ id: 'match_1', currentSet: 1, ...extra });
const action = (id, extra) => ({ eventId: id, set: 1, action: 'attack', result: 'point', player: 3, ...extra });

test('no match definition yet: nothing to show', () => {
  assert.equal(Doc.build([row('ACTION_RECORDED', action('a'))]), null);
});

test('the document has the shape the Coach View and the Match Hub read', () => {
  const d = Doc.build([row('MATCH_CREATED', { match: match() }), row('ACTION_RECORDED', action('a'))], 'T');
  assert.equal(d.format, 'volley-live-capture');
  assert.equal(d.version, 1);
  assert.equal(d.savedAt, 'T');
  assert.equal(d.match.id, 'match_1');
  assert.equal(d.events.length, 1);
  assert.deepEqual(d.timeouts, []);
});

test('the last version of the match wins', () => {
  const d = Doc.build([
    row('MATCH_CREATED', { match: match() }),
    row('MATCH_UPDATED', { match: match({ currentSet: 2 }) }),
    row('MATCH_UPDATED', { match: match({ currentSet: 3, subs: [{ out: 1, in: 2 }] }) }),
  ]);
  assert.equal(d.match.currentSet, 3);
  assert.equal(d.match.subs.length, 1);
});

test('events keep the server order; a voided event disappears (an undo)', () => {
  const d = Doc.build([
    row('MATCH_CREATED', { match: match() }),
    row('ACTION_RECORDED', action('a')),
    row('ACTION_RECORDED', action('b')),
    row('LINEUP_CHANGED', { eventId: 'c', set: 1, action: 'substitution' }),
    row('EVENT_VOIDED', { voids: 'b', reason: 'UNDO' }),
  ]);
  assert.deepEqual(
    d.events.map((e) => e.eventId),
    ['a', 'c']
  );
});

test('chart data: the scoring rallies of the current set only, numbered from 1', () => {
  const d = Doc.build([
    row('MATCH_CREATED', { match: match({ currentSet: 2 }) }),
    row('ACTION_RECORDED', action('s1', { set: 1, winningTeam: 'team1', scoreA: 25, scoreB: 20 })),
    row('ACTION_RECORDED', action('s2a', { set: 2, winningTeam: 'team1', scoreA: 1, scoreB: 0 })),
    row('ACTION_RECORDED', action('s2n', { set: 2 })),
    row('ACTION_RECORDED', action('s2b', { set: 2, winningTeam: 'team2', scoreA: 1, scoreB: 1, player: 'A' })),
  ]);
  assert.deepEqual(
    d.chartData.map((p) => [p.n, p.a, p.b, p.w, p.c]),
    [
      [1, 1, 0, 'A', 3],
      [2, 1, 1, 'B', 0],
    ]
  );
});

test('the library lists my matches and builds a document, page by page', async () => {
  delete require.cache[require.resolve('../../js/sync-library.js')];
  globalThis.VolleyAccount = { signedIn: () => true, client: () => fake };
  const events = [row('MATCH_CREATED', { match: match() })];
  for (let i = 1; i <= 1200; i++) events.push(row('ACTION_RECORDED', action('e' + i)));
  const calls = [];
  const fake = {
    from(table) {
      const q = {
        select: () => q,
        eq: () => q,
        order: () => q,
        range: async (from, to) => {
          calls.push([from, to]);
          return { data: events.slice(from, to + 1) };
        },
        then: (ok) =>
          ok({
            data: [{ id: 'm1', title: 'Final', status: 'LIVE', last_sequence: 1201, created_at: 'T' }],
          }),
      };
      return table === 'matches' ? q : q;
    },
  };
  const L = require('../../js/sync-library.js');
  const l = await L.list();
  assert.deepEqual(l.matches, [{ id: 'm1', title: 'Final', status: 'LIVE', lastSequence: 1201, createdAt: 'T' }]);
  const r = await L.fetchDocument('m1');
  assert.equal(r.ok, true);
  assert.equal(r.document.events.length, 1200);
  assert.deepEqual(calls, [
    [0, 999],
    [1000, 1999],
  ]);
  delete globalThis.VolleyAccount;
});

test('signed out: the library refuses without calling anything', async () => {
  delete require.cache[require.resolve('../../js/sync-library.js')];
  globalThis.VolleyAccount = { signedIn: () => false, client: () => null };
  const L = require('../../js/sync-library.js');
  assert.deepEqual(await L.list(), { ok: false, error: 'SIGNED_OUT' });
  assert.deepEqual(await L.fetchDocument('m1'), { ok: false, error: 'SIGNED_OUT' });
  delete globalThis.VolleyAccount;
});

// ---- SYS-SHARE-13: the events that bring a match file to the server
const ids = { serverMatchId: 'srv-1', clubId: 'club-1', clientId: 'import-srv-1' };
const file = (extra) => ({
  match: match({ status: 'completed', team: { name: 'A' } }),
  events: [action('e1'), action('e2'), { eventId: 'e3', set: 1, action: 'substitution' }, { set: 1, action: 'attack' }],
  ...extra,
});

test('import: the match definition opens, the events follow in order, the end closes', () => {
  const d = Doc.importDrafts(file(), ids);
  assert.deepEqual(
    d.map((x) => x.eventType),
    [
      'MATCH_CREATED',
      'MATCH_STARTED',
      'ACTION_RECORDED',
      'ACTION_RECORDED',
      'LINEUP_CHANGED',
      'ACTION_RECORDED',
      'MATCH_ENDED',
    ]
  );
  assert.equal(d[0].payload.match.capture.serverMatchId, 'srv-1');
  assert.equal(d[0].payload.match.capture.clubId, 'club-1');
  assert.ok(d.every((x) => x.provenance === 'IMPORT'));
});

test('import: the same file always gives the same ids and payloads (idempotent)', () => {
  assert.deepEqual(Doc.importDrafts(file(), ids), Doc.importDrafts(file(), ids));
  const noId = Doc.importDrafts(file(), ids).filter((x) => x.eventType === 'ACTION_RECORDED')[2];
  assert.equal(noId.eventId, 'imp-3-srv-1');
});

test('import: a running match is not ended; the file is left untouched; nothing without a match', () => {
  const f = file({ match: match({ status: 'in_progress' }) });
  const before = JSON.stringify(f);
  assert.ok(!Doc.importDrafts(f, ids).some((x) => x.eventType === 'MATCH_ENDED'));
  assert.equal(JSON.stringify(f), before);
  assert.deepEqual(Doc.importDrafts({ events: [] }, ids), []);
});
