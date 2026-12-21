// The capture screen / Coach View (js/index-rotation.js) and the Spectator matrix (statistics/adapter.js) must agree on
// who is on court, libero included, for every event of the reference capture.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, fixture } = require('./load-browser-scripts');

const { VolleyStatsAdapter: A, VolleyRotation: R } = loadBrowserScripts(
  'statistics/adapter.js',
  'js/shared-domain.js',
  'js/index-rotation.js'
);

function eventsBySet(events) {
  const sets = {};
  events.forEach((e) => (sets[e.set || 1] = sets[e.set || 1] || []).push(e));
  return sets;
}

// The reference starting rotation shifted to the six zones, and the same with the two middle blockers made adjacent
// (both can then be in the back row at once, the hardest case for the libero rule).
function startingRotationVariants(raw) {
  const zones = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
  const original = zones.map((z) => raw.match.startingRotation[z]);
  const { mb1, mb2 } = raw.match.startingLineup;
  const adjacent = original.slice();
  const i1 = adjacent.indexOf(mb1),
    i2 = adjacent.indexOf(mb2),
    next = (i1 + 1) % 6;
  [adjacent[i2], adjacent[next]] = [adjacent[next], adjacent[i2]];
  const variants = [];
  for (const order of [original, adjacent]) {
    for (let shift = 0; shift < 6; shift++) {
      const rotation = {};
      zones.forEach((zone, i) => (rotation[zone] = order[(i + shift) % 6]));
      variants.push(rotation);
    }
  }
  return variants;
}

function compareEngineAndAdapter(raw, label) {
  const report = A.toReportData(raw);
  const numberByKey = {};
  report.analyticsPlayers.forEach((key, i) => (numberByKey[key] = raw.match.team.roster[i].number));

  const sets = eventsBySet(raw.events);
  const position = {};
  const traces = {};
  Object.keys(sets).forEach((s) => {
    let rallyStart = 0;
    sets[s].forEach((e, i) => {
      position[e.id] = { set: +s, rallyStart };
      if (e.winningTeam) rallyStart = i + 1;
    });
    traces[s] = R.trace(Object.assign({}, raw.match, { currentSet: +s }), sets[s], +s);
  });

  assert.ok(report.cols.length > 50, 'the fixture has enough events to be meaningful');
  for (const col of report.cols) {
    const { set, rallyStart } = position[col.sourceEventId];
    const step = traces[set].steps[rallyStart];
    const state = Object.assign({}, traces[set], step);
    const engine = Object.values(R.onCourt(raw.match, step.rot, state))
      .map(String)
      .sort();
    const adapter = Object.keys(col.court)
      .filter((key) => col.court[key])
      .map((key) => String(numberByKey[key]))
      .sort();
    assert.deepEqual(adapter, engine, `${label}, set ${set}, event ${col.sourceEventId}`);
  }
  return report.cols.length;
}

test('rotation engine and adapter give the same players on court at every event', () => {
  const raw = fixture('capture-v1');
  compareEngineAndAdapter(raw, 'reference capture');
});

test('they still agree for every starting rotation, middle blockers opposite or adjacent', () => {
  const raw = fixture('capture-v1');
  let compared = 0;
  for (const rotation of startingRotationVariants(raw)) {
    const variant = JSON.parse(JSON.stringify(raw));
    variant.match.startingRotation = rotation;
    compared += compareEngineAndAdapter(variant, 'start ' + JSON.stringify(rotation));
  }
  assert.ok(compared > 1000, 'events compared: ' + compared);
});

test('a middle blocker who replaces the opposite is not replaced by the libero', () => {
  // In the reference match #16 (the substitute opposite) comes in for #09 in set 2. Declared a middle blocker, the
  // libero must still replace the real middle blockers (#10 and #15), not #16 playing opposite.
  const raw = fixture('capture-v1');
  raw.match.team.roster.find((p) => p.number === 16).position = 'mb';
  const set2 = raw.events.filter((e) => (e.set || 1) === 2);
  const t = R.trace(Object.assign({}, raw.match, { currentSet: 2 }), set2, 2);
  assert.deepEqual([...t.mbs], [10, 15]);
  const court = R.onCourt(raw.match, t.rot, t);
  assert.ok(Object.values(court).includes(16), 'MB 16, playing opposite, stays on court');
});

test('they agree when set 2 has its own line-up (FIVB 7.3.2), for every setter zone', () => {
  // Set 2 line-up: outside hitters and middle blockers swapped, the setter starting in each zone in turn.
  const raw = fixture('capture-v1');
  const { VolleyDomain: D } = loadBrowserScripts('js/shared-domain.js');
  const l = raw.match.startingLineup;
  const roles = Object.assign({}, l, { oh1: l.oh2, oh2: l.oh1, mb1: l.mb2, mb2: l.mb1 });
  let compared = 0;
  for (let z = 1; z <= 6; z++) {
    const variant = JSON.parse(JSON.stringify(raw));
    const rotation = JSON.parse(JSON.stringify(D.lineup.rotationFromRoles(roles, 'p' + z)));
    variant.match.setLineups = { 2: { startingLineup: roles, startingRotation: rotation } };
    compared += compareEngineAndAdapter(variant, 'set 2 setter in P' + z);
  }
  assert.ok(compared > 500, 'events compared: ' + compared);
});

test('they agree when the second libero replaces the first one (19.3.2), at every legal break of set 1', () => {
  const raw = fixture('capture-v1');
  const { VolleySubstitutions: S } = loadBrowserScripts(
    'js/shared-domain.js',
    'js/index-rotation.js',
    'js/index-substitution-rules.js'
  );
  raw.match.team.roster.push({ number: 30, name: 'Second libero', position: 'libero', present: true });
  const first = raw.match.startingLineup.libero;
  const set1 = raw.events.filter((e) => (e.set || 1) === 1);
  let breaks = 0,
    compared = 0;
  for (let at = 0; at <= set1.length; at++) {
    if (at > 0 && !set1[at - 1].winningTeam) continue; // only between rallies
    if (S.liberoSwap(raw.match, 1, set1.slice(0, at)).refusal) continue;
    const variant = JSON.parse(JSON.stringify(raw));
    variant.match.subs = (variant.match.subs || []).concat([{ set: 1, at, out: first, in: 30, libero: true }]);
    compared += compareEngineAndAdapter(variant, 'libero swap at ' + at);
    breaks++;
  }
  assert.ok(breaks > 5, 'legal breaks tested: ' + breaks);
  assert.ok(compared > 500, 'events compared: ' + compared);
});

// Set start (DOM-ROTATION-09): with js/entry-mode.js loaded, the capture engine serves first as match.setStarts says
// (SCORE and PLAYER modes); the adapter follows the same rule, whatever match.firstRally holds or lacks.
test('the adapter serves first in each set as the entry mode rule says, set starts and missing first rally included', () => {
  const W = loadBrowserScripts(
    'statistics/adapter.js',
    'js/shared-domain.js',
    'js/entry-mode.js',
    'js/index-rotation.js'
  );
  const base = fixture('capture-v1');
  const setsOf = Object.keys(eventsBySet(base.events)).map(Number);
  assert.ok(setsOf.length >= 2, 'the fixture has several sets');
  const firstRallies = [{ antibesState: 'service' }, { antibesState: 'reception' }, undefined];
  const starts = [{}, { 2: { first: 'service' } }, { 2: { first: 'reception' } }, { 1: { first: 'reception' } }];
  let checked = 0;
  for (const firstRally of firstRallies) {
    for (const setStarts of starts) {
      const raw = JSON.parse(JSON.stringify(base));
      if (firstRally) raw.match.firstRally = firstRally;
      else delete raw.match.firstRally;
      raw.match.setStarts = setStarts;
      const cols = W.VolleyStatsAdapter.toReportData(raw).cols;
      for (const set of setsOf) {
        const first = cols.find((c) => c.set === set);
        const expected = W.VolleyEntryMode.firstServer(raw.match, set) === 'A' ? 'S' : 'R';
        assert.equal(
          first.phase,
          expected,
          `firstRally ${JSON.stringify(firstRally)}, setStarts ${JSON.stringify(setStarts)}, set ${set}`
        );
        assert.equal(W.VolleyRotation.initialServing(raw.match, set) === 'A' ? 'S' : 'R', expected);
        checked++;
      }
    }
  }
  assert.ok(checked >= 24);
});
