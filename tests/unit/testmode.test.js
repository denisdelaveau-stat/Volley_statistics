// TEST mode (js/shared-testmode.js, docs/specs/UI-TEST-MODE.md): the reference match played a rally at a time. The pure
// part: every position is a valid unified v2.1 document, scores and sets follow, timeouts are announced once.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, fixture } = require('./load-browser-scripts');

const ctx = loadBrowserScripts('statistics/adapter.js', 'js/shared-testmode.js');
const T = ctx.VolleyTestMode;
const A = ctx.VolleyStatsAdapter;
const REF = fixture('statistics/data/match_record_reference.json');
const N = REF.rallies.length;

test('one step per rally; before the first rally there is nothing to show', () => {
  assert.equal(T.plan(REF).length, N);
  assert.equal(T.truncate(REF, 0), null);
  assert.equal(T.truncate(REF, -3), null);
});

test('every position is a valid document, with the rallies, the events and the score played so far', () => {
  let previous = 0;
  for (let n = 1; n <= N; n++) {
    const d = T.truncate(REF, n);
    assert.equal(A.validate(d).valid, true, `rally ${n} is valid`);
    assert.equal(d.rallies.length, n);
    const last = REF.rallies[n - 1];
    assert.deepEqual(JSON.parse(JSON.stringify(d.live.score)), {
      our: last.scoreAfter.our,
      opponent: last.scoreAfter.opponent,
    });
    assert.equal(d.match.currentSetNumber, last.setNumber);
    assert.ok(d.events.length >= previous, 'events only grow');
    previous = d.events.length;
    // Every rally shown has its terminal event.
    const ids = new Set(d.events.map((e) => e.eventId));
    d.rallies.forEach((r) => assert.ok(ids.has(r.terminalEventId), `${r.rallyId} terminal event`));
  }
});

test('the last position is the whole match; a set is completed only when all its rallies are played', () => {
  const full = T.truncate(REF, N);
  assert.equal(full.events.length, REF.events.length);
  assert.equal(full.match.lifecycleStatus, 'COMPLETED');
  assert.deepEqual(
    full.sets.map((s) => s.status),
    ['COMPLETED', 'COMPLETED', 'COMPLETED']
  );
  const firstSet = REF.rallies.filter((r) => r.setNumber === 1).length;
  const mid = T.truncate(REF, firstSet + 3);
  assert.deepEqual(
    mid.sets.map((s) => [s.setNumber, s.status]),
    [
      [1, 'COMPLETED'],
      [2, 'IN_PROGRESS'],
    ]
  );
  assert.equal(mid.match.lifecycleStatus, 'IN_PROGRESS');
});

test('each timeout of the match is announced by exactly one step, in order, with its set and score', () => {
  const all = [];
  for (let n = 1; n <= N; n++) T.timeoutsOf(REF, n).forEach((x) => all.push({ n, ...x }));
  assert.equal(all.length, REF.events.filter((e) => e.eventType === 'TIMEOUT').length);
  assert.deepEqual(
    all.map((x) => x.n),
    [...all.map((x) => x.n)].sort((a, b) => a - b)
  );
  all.forEach((x) => {
    assert.ok(x.set >= 1 && x.score && Number.isFinite(x.score.our));
    assert.ok(['us', 'them'].includes(x.team));
  });
  // The timeout is in the document of its step and not in the one before.
  const first = all[0];
  const count = (d) => d.events.filter((e) => e.eventType === 'TIMEOUT').length;
  assert.equal(count(T.truncate(REF, first.n)), 1);
  assert.equal(count(T.truncate(REF, first.n - 1) || { events: [] }), 0);
});
