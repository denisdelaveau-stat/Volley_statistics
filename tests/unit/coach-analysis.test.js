// Advanced live analysis (js/coach-analysis-model.js): Rally DNA sample rule (none under 3, weak from 3 to 5, a pattern
// from 6 with a large enough gap), the patterns today's capture can feed, position compare for our team with trends.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, plain } = require('./load-browser-scripts');

const { VolleyCoachAnalysis: A } = loadBrowserScripts('js/coach-analysis-model.js');

// A rally on our serve (server 'US') or in reception ('OPP'); scores are counted from the list.
function series(list) {
  let us = 0,
    opp = 0;
  return list.map((r) => {
    if (r.winner === 'US') us++;
    else opp++;
    return Object.assign({ set: 1, setPoints: 25, rotation: 1, cause: r.winner === 'US' ? 'W' : 'x' }, r, {
      scoreUs: us,
      scoreOpp: opp,
    });
  });
}
function served(player, wins, total) {
  return Array.from({ length: total }, (_, i) => ({
    server: 'US',
    servingPlayer: player,
    winner: i < wins ? 'US' : 'OPP',
  }));
}
function find(m, family, subject) {
  return m.patterns.concat(m.details).find((p) => p.family === family && p.subject === subject) || null;
}

test('sample rule: no pattern under 3 occurrences, weak from 3 to 5, a pattern from 6 when the gap is large', () => {
  const two = A.dna({ rallies: series(served('7', 0, 2).concat(served('9', 6, 8))) });
  assert.equal(find(two, 'server', '7'), null);
  const four = A.dna({ rallies: series(served('7', 0, 4).concat(served('9', 6, 8))) });
  assert.equal(find(four, 'server', '7').level, 'weak');
  const six = A.dna({ rallies: series(served('7', 0, 6).concat(served('9', 8, 10))) });
  const p = find(six, 'server', '7');
  assert.equal(p.level, 'pattern');
  assert.equal(p.tone, 'negative');
  assert.equal(p.k, 0);
  assert.equal(p.n, 6);
  assert.equal(p.gap, -50); // 0 % against 8 / 16 for the team
  assert.ok(six.patterns.indexOf(p) > -1);
  // The same 6 occurrences without a large gap stay in the detail.
  const close = A.dna({ rallies: series(served('7', 3, 6).concat(served('9', 5, 10))) });
  assert.equal(find(close, 'server', '7').level, 'detail');
});

test('reception patterns: side-out and first attack after a positive or neutral reception; receiver quality', () => {
  const rec = (quality, winner, outcome) => ({
    server: 'OPP',
    winner,
    receiver: { playerId: '15', quality },
    attacks: outcome ? [{ playerId: '11', outcome, phase: 'SIDE_OUT' }] : [],
  });
  const rallies = series(
    Array.from({ length: 6 }, () => rec('✓', 'US', 'KILL')).concat(
      Array.from({ length: 6 }, (_, i) => rec('O', i < 2 ? 'US' : 'OPP', i < 2 ? 'KILL' : 'ERROR'))
    )
  );
  const m = A.dna({ rallies });
  const pos = find(m, 'reception', '✓');
  assert.equal(pos.k, 6);
  assert.equal(pos.n, 6);
  assert.equal(pos.gap, 33); // 100 % against 8 / 12
  assert.equal(pos.level, 'pattern');
  const att = find(m, 'reception-attack', 'O');
  assert.equal(att.n, 6);
  assert.equal(att.kills, 2);
  assert.equal(att.faults, 4);
  assert.equal(find(m, 'receiver', '15').n, 12);
  assert.equal(m.receptions, 12);
});

test('situation and rotation: end of set and the share of our direct errors among points lost', () => {
  const late = Array.from({ length: 50 }, (_, i) => ({ server: 'US', winner: i % 2 ? 'US' : 'OPP' }));
  const m = A.dna({ rallies: series(late) });
  const clutch = find(m, 'situation', 'clutch-serve');
  assert.ok(clutch.n >= 6);
  const lost = series(
    Array.from({ length: 6 }, () => ({ server: 'OPP', winner: 'OPP', rotation: 3, cause: 'a' })).concat(
      Array.from({ length: 6 }, () => ({ server: 'OPP', winner: 'OPP', rotation: 4, cause: 'k' }))
    )
  );
  const r = A.dna({ rallies: lost });
  const p3 = find(r, 'rotation-errors', '3');
  assert.equal(p3.value, 1);
  assert.equal(p3.gap, 50);
  assert.equal(p3.tone, 'negative'); // more of our errors is worse
  assert.equal(find(r, 'rotation-errors', '4').tone, 'positive');
  assert.deepEqual(plain(r.unavailable), ['reception-set', 'rotation-set', 'set-result', 'server-receiver']);
});

test('terminal-only capture is reported', () => {
  const m = A.dna({ rallies: series(served('7', 5, 12)) });
  assert.equal(m.terminalOnly, true);
  const full = A.dna({ rallies: series(served('7', 5, 12).map((r) => Object.assign(r, { actionCount: 3 }))) });
  assert.equal(full.terminalOnly, false);
});

test('position compare: our players of the position, KPIs and a trend never under the sample', () => {
  const roster = [
    { number: 11, name: 'Tristan', position: 'opp' },
    { number: 15, name: 'Hugo', position: 'oh' },
    { number: 8, name: 'Sacha', position: 'libero' },
  ];
  // #11: 10 errors then 10 kills → overall 0, recent +100 → ↑.
  const attacks = Array.from({ length: 20 }, (_, i) => ({
    server: 'OPP',
    winner: i < 10 ? 'OPP' : 'US',
    cause: i < 10 ? 'a' : 'K',
    playerId: '11',
    attacks: [{ playerId: '11', outcome: i < 10 ? 'ERROR' : 'KILL', phase: 'SIDE_OUT' }],
  }));
  const m = A.positions({ rallies: series(attacks), roster, position: 'opp' });
  assert.equal(m.rows.length, 1);
  const r = m.rows[0];
  assert.equal(r.attack.n, 20);
  assert.equal(r.attack.kills, 10);
  assert.equal(r.attack.eff, 0);
  assert.equal(r.errors, 10);
  assert.equal(r.sideOutPoints, 10);
  assert.equal(r.trend.dir, 'up');
  assert.equal(r.trend.gap, 100);
  const all = A.positions({ rallies: series(attacks), roster, position: 'all' });
  assert.equal(all.rows.length, 3);
  const hugo = all.rows.find((x) => x.id === '15');
  assert.equal(hugo.trend, null);
  assert.equal(hugo.small, true);
  assert.equal(all.rows.find((x) => x.id === '8').main, 'reception');
});
