// Live Coach Intelligence engine (js/coach-insights-model.js): runs, serve target, rotation with hysteresis, positive
// run, priority and « since » windows, replayed rally by rally (UI-COACH-INSIGHTS).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, plain } = require('./load-browser-scripts');

const { VolleyCoachInsights: I } = loadBrowserScripts('js/shared-domain.js', 'js/coach-insights-model.js');

// Rally builder: 'W' / 'L' winner, server, rotation, optional receiver and cause.
function rallies(specs) {
  let us = 0,
    opp = 0;
  return specs.map((s, i) => {
    if (s.w === 'W') us++;
    else opp++;
    return {
      index: i + 1,
      winner: s.w === 'W' ? 'US' : 'OPP',
      server: s.server || 'OPP',
      rotation: s.rot || 1,
      cause: s.cause || (s.w === 'W' ? 'K' : 'k'),
      receiver: s.rec ? { playerId: s.rec, quality: s.q || 'O' } : undefined,
      servingPlayer: s.sp,
      scoreUs: us,
      scoreOpp: opp,
      eventIds: ['e' + (i + 1)],
    };
  });
}
const run = (seq) => seq.split('').map((w, i) => ({ w, rot: (i % 6) + 1, server: w === 'L' ? 'US' : 'OPP' }));

test('a run of A: WATCH at 3, CRITICAL at 4 (same insight), resolved when we score', () => {
  const three = plain(I.build({ rallies: rallies(run('WWLLL')) }));
  assert.equal(three.visible.length, 1);
  assert.deepEqual(
    [three.visible[0].rule, three.visible[0].severity, three.visible[0].createdAt],
    ['run-opp', 'WATCH', 5]
  );
  assert.deepEqual(three.visible[0].title, { key: 'coachInsights.titleRunOpp', params: { n: 3 } });
  assert.deepEqual(three.visible[0].evidence[0].params, { n: 3, from: '2–0', to: '2–3' });
  assert.deepEqual(three.visible[0].sourceEventIds, ['e3', 'e4', 'e5']);
  const four = plain(I.build({ rallies: rallies(run('WWLLLL')) }));
  assert.deepEqual([four.visible[0].severity, four.visible[0].createdAt, four.insights.length], ['CRITICAL', 5, 1]);
  const over = plain(I.build({ rallies: rallies(run('WWLLLLW')) }));
  assert.deepEqual([over.visible.length, over.resolved[0].resolvedAt], [0, 7]);
  // The same log without its last point: the replay gives the active alert back (corrections, spec -14).
  assert.equal(plain(I.build({ rallies: rallies(run('WWLLLLW')).slice(0, 6) })).visible.length, 1);
});

test('rotation side-out: enters under 40 %, stays until 47 % (hysteresis)', () => {
  const base = [
    { w: 'L', rot: 2 },
    { w: 'L', rot: 2 },
    { w: 'W', rot: 2 },
    { w: 'L', rot: 2 },
    { w: 'L', rot: 2 },
  ];
  const r1 = plain(I.build({ rallies: rallies(base) })).visible.filter((x) => x.rule === 'rotation');
  assert.deepEqual(
    r1.map((x) => [x.subject, x.evidence[0].params]),
    [['2', { rotation: 2, pct: 20, n: 1, d: 5 }]]
  );
  // 3 / 7 = 43 %: above the entry threshold but under the exit one, still active.
  const r2 = plain(
    I.build({
      rallies: rallies(
        base.concat([
          { w: 'W', rot: 2 },
          { w: 'W', rot: 2 },
        ])
      ),
    })
  );
  assert.equal(r2.visible.filter((x) => x.rule === 'rotation').length, 1);
  // 4 / 8 = 50 %: resolved.
  const r3 = plain(
    I.build({
      rallies: rallies(
        base.concat([
          { w: 'W', rot: 2 },
          { w: 'W', rot: 2 },
          { w: 'W', rot: 2 },
        ])
      ),
    })
  );
  assert.equal(r3.visible.filter((x) => x.rule === 'rotation').length, 0);
});

test('serve target: one receiver takes at least 5 of the last 10 serves and 50 %', () => {
  const specs = [];
  for (let i = 0; i < 10; i++)
    specs.push({ w: i % 2 ? 'W' : 'L', rot: 3, rec: i < 6 ? '7' : '9', q: i < 2 ? '✓' : 'O' });
  const m = plain(I.build({ rallies: rallies(specs) }));
  const target = m.visible.find((x) => x.rule === 'serve-target');
  assert.equal(target.subject, '7');
  assert.deepEqual(
    target.evidence.map((e) => e.params),
    [{ player: '7', n: 6, d: 10 }, { player: '7', pct: 33 }, { pct: 20 }]
  );
  assert.equal(m.receptionsRecorded, 10);
  // Without recorded receptions the detector stays silent.
  const none = plain(I.build({ rallies: rallies(specs.map((s) => ({ w: s.w, rot: 3 }))) }));
  assert.equal(none.visible.filter((x) => x.rule === 'serve-target').length, 0);
});

test('a run of ours is an opportunity only with a feature (same server)', () => {
  const served = Array(4).fill({ w: 'W', server: 'US', sp: '12', rot: 1 });
  const m = plain(I.build({ rallies: rallies([{ w: 'L' }].concat(served)) }));
  const opp = m.visible.find((x) => x.rule === 'run-us');
  assert.deepEqual([opp.severity, opp.evidence[0].params], ['OPPORTUNITY', { n: 4, player: '12' }]);
  const mixed = run('LWWWW').map((s, i) => Object.assign({}, s, { server: i % 2 ? 'US' : 'OPP' }));
  assert.equal(plain(I.build({ rallies: rallies(mixed) })).visible.filter((x) => x.rule === 'run-us').length, 0);
});

test('at most three visible insights, by severity then recency; « since » windows', () => {
  const specs = [];
  for (let k = 1; k <= 4; k++)
    for (let j = 0; j < 5; j++) specs.push({ w: j === 0 ? 'W' : 'L', rot: k, server: 'OPP' });
  const m = plain(I.build({ rallies: rallies(specs), timeouts: [{ team: 'US', afterRally: 15 }] }));
  assert.equal(m.visible.length, 3);
  assert.equal(m.visible[0].severity, 'CRITICAL');
  assert.ok(m.waiting.length >= 1);
  assert.deepEqual(
    [m.sinceTimeout.at, m.sinceTimeout.rallies, m.sinceTimeout.won, m.sinceTimeout.lost, m.sinceTimeout.sideOut],
    ['3–12', 5, 1, 4, { n: 1, d: 5 }]
  );
  assert.equal(m.sinceSubstitution, null);
});
