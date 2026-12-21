// End-of-Set Summary model (js/coach-set-summary-model.js): the two fixture sets of UI-COACH-SET-SUMMARY give the
// expected values of the spec (§18 of the original working spec), and the integrity check catches a corrupted log.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, plain } = require('./load-browser-scripts');

const { VolleySetSummary: S, VolleyScoreGap: G } = loadBrowserScripts(
  'js/shared-dom.js',
  'js/shared-domain.js',
  'js/shared-score-gap.js',
  'js/coach-set-summary-model.js'
);

const ROSTER = [
  { id: '2', number: 2, role: 'libero' },
  { id: '5', number: 5, role: 'oh' },
  { id: '7', number: 7, role: 'mb' },
  { id: '9', number: 9, role: 'oh' },
  { id: '12', number: 12, role: 'opp' },
  { id: '14', number: 14, role: 'mb' },
];
const SET1 =
  'Lk@5o Lk@5v WK9@9o Lk WK9@5o WS12 Ls12 Lc2x Lc9x WK9@2o Lk La9@2o WK14@5o WK12 Ls5 WK9@2v Ls14 Lk@5v La14@9v WB12@9o La12 WE@9v WK12 Lk Lr2x WE@5v La7 WE@5o WK12 WS7 La7 Lc2x WK12@9o Ls5 WE@5o Lk Lr5x WE@2v WE La5 WB14@5v Lk WK9@5v Lb Lk@5v WK9@2v';
const SET2 =
  'Lc5x Lc2x WK9@2v Ls9 WK9@5v WK9 Ls12 WB7@5v Lk Lk@9o Lc2x WE@9v WS5 WB12 WS5 La12 WK7@2o WK9 La5 WK9@5v WK14 Lk WK9@5o Ls9 WK12@2o WK5 Lk WE@5o La12 WE@2v WS5 Lk Lr9x WB7@9o Lk WE@5o WK9 Lk Lr9x WE@5o La7 WE@5v Lk WK12@2o Lb WK9@5v';

// Fixture encoding: [W|L][cause][player?][x | @receiver + v/o]. A serves first, the rotation starts at P1 and
// advances after each side-out; the receiver is recorded whenever A served.
function parse(log) {
  let server = 'OPP',
    rotation = 1;
  return log.split(' ').map((token) => {
    const m = token.match(/^([WL])([KSBEasrkcb])(\d+)?(x|@(\d+)([vo]))?$/);
    assert.ok(m, token);
    const winner = m[1] === 'W' ? 'US' : 'OPP',
      rally = { winner, server, rotation, cause: m[2] };
    if (m[3] && m[4] === 'x') rally.receiver = { playerId: m[3], quality: '✕' };
    if (m[3] && !['c'].includes(m[2]) && m[4] !== 'x') rally.playerId = m[3];
    if (m[3] && m[2] === 'r') rally.playerId = m[3];
    if (m[5]) rally.receiver = { playerId: m[5], quality: m[6] === 'v' ? '✓' : 'O' };
    if (server === 'OPP' && winner === 'US') rotation = (rotation % 6) + 1;
    server = winner;
    return rally;
  });
}
function model(log, setNo, setsScore) {
  return plain(
    S.build({
      setNo,
      rallies: parse(log),
      players: ROSTER,
      timeouts: null,
      setsScore,
    })
  );
}
const one = model(SET1, 1, { us: 0, opp: 1 });
const two = model(SET2, 2, { us: 1, opp: 1 });

test('score, side-out, break point and direct errors match the fixtures', () => {
  assert.deepEqual([one.score, one.won, one.rallyCount], [{ us: 21, opp: 25 }, false, 46]);
  assert.deepEqual([two.score, two.won], [{ us: 25, opp: 21 }, true]);
  assert.deepEqual([one.so.n, one.so.d, one.so.pct, one.bp.n, one.bp.d, one.bp.pct], [15, 26, 58, 6, 20, 30]);
  assert.deepEqual([two.so.n, two.so.d, two.so.pct, two.bp.n, two.bp.d, two.bp.pct], [16, 22, 73, 9, 24, 38]);
  assert.deepEqual(
    [one.errors.n, one.errors.d, one.errors.pct, one.errors.attack, one.errors.serve, one.errors.reception],
    [12, 25, 48, 6, 4, 2]
  );
  assert.deepEqual(
    [two.errors.n, two.errors.d, two.errors.pct, two.errors.attack, two.errors.serve, two.errors.reception],
    [9, 21, 43, 4, 3, 2]
  );
  assert.deepEqual(
    [one.maxRun, two.maxRun],
    [
      { us: 3, opp: 3 },
      { us: 4, opp: 3 },
    ]
  );
});

test('points by cause, rotations, targeted receiver and best scorer match the fixtures', () => {
  const won = (m) => [m.wonBy.K, m.wonBy.S, m.wonBy.B, m.wonBy.E],
    lost = (m) => [m.errors.n, m.lostBy.k, m.lostBy.c, m.lostBy.b];
  assert.deepEqual(
    [won(one), lost(one)],
    [
      [11, 2, 2, 6],
      [12, 9, 3, 1],
    ]
  );
  assert.deepEqual(
    [won(two), lost(two)],
    [
      [13, 3, 3, 6],
      [9, 8, 3, 1],
    ]
  );
  assert.deepEqual(
    one.rotations.map((r) => r.net),
    [0, 0, -2, 0, 1, -3]
  );
  assert.deepEqual(
    two.rotations.map((r) => r.net),
    [0, 0, 2, -2, 3, 1]
  );
  const texts = (m) => m.rotations.map((r) => S.ratioText(r.so) + ' / ' + S.ratioText(r.bp));
  assert.deepEqual(texts(one), ['60 % / 1/3', '3/4 / 1/4', '50 % / 1/4', '2/4 / 2/4', '2/2 / 1/3', '40 % / 0/2']);
  assert.deepEqual(texts(two), ['50 % / 2/4', '3/3 / 0/3', '3/3 / 40 %', '60 % / 0/3', '2/3 / 67 %', '2/2 / 1/3']);
  assert.deepEqual(
    [one.best.rotation, one.best.won, one.best.lost, one.weakest.rotation, one.weakest.won, one.weakest.lost],
    [5, 3, 2, 6, 2, 5]
  );
  assert.deepEqual(
    [two.best.rotation, two.best.won, two.best.lost, two.weakest.rotation, two.weakest.won, two.weakest.lost],
    [5, 6, 3, 4, 3, 5]
  );
  assert.deepEqual(
    [one.targeted.number, one.targeted.share, one.targeted.receptions],
    [5, 46, { n: 12, good: 6, neutral: 5, bad: 1 }]
  );
  assert.deepEqual(
    [two.targeted.number, two.targeted.share, one.recordedReceptions, two.recordedReceptions],
    [5, 45, 26, 22]
  );
  assert.deepEqual(
    [one.scorer, two.scorer],
    [
      { id: '9', number: 9, points: 6, share: 40 },
      { id: '9', number: 9, points: 8, share: 42 },
    ]
  );
  assert.deepEqual([one.momentum.us, one.momentum.opp, two.momentum.us, two.momentum.opp], [5, 5, 5, 5]);
});

test('players table, suggestions and integrity match the fixtures', () => {
  const rows = (m) =>
    m.players.map((p) => [
      p.number,
      p.points,
      p.errors,
      p.receptions.n,
      p.receptions.good,
      p.receptions.neutral,
      p.receptions.bad,
    ]);
  assert.deepEqual(rows(one), [
    [9, 6, 1, 6, 2, 3, 1],
    [12, 6, 2, 0, 0, 0, 0],
    [14, 2, 2, 0, 0, 0, 0],
    [7, 1, 2, 0, 0, 0, 0],
    [2, 0, 1, 8, 3, 2, 3],
    [5, 0, 4, 12, 6, 5, 1],
  ]);
  assert.deepEqual(rows(two), [
    [9, 8, 4, 5, 1, 2, 2],
    [5, 4, 1, 10, 5, 4, 1],
    [7, 3, 1, 0, 0, 0, 0],
    [12, 3, 3, 0, 0, 0, 0],
    [14, 1, 0, 0, 0, 0, 0],
    [2, 0, 0, 7, 2, 3, 2],
  ]);
  assert.deepEqual(
    one.suggestions.map((s) => [s.rule, s.type || s.rotation || s.number]),
    [
      ['errors', 'attack'],
      ['rotation', 6],
      ['targeted', 5],
    ]
  );
  assert.deepEqual(
    two.suggestions.map((s) => [s.rule, s.type || s.rotation || s.number, s.pct]),
    [
      ['errors', 'attack', 43],
      ['rotation', 4, undefined],
      ['targeted', 5, 45],
    ]
  );
  assert.equal(one.integrity.ok, true);
  assert.equal(two.integrity.ok, true);
  const corrupted = parse(SET1);
  corrupted[3].scoreUs = 9;
  corrupted[45].scoreUs = 20;
  corrupted[45].scoreOpp = 25;
  assert.equal(S.build({ setNo: 1, rallies: corrupted, players: ROSTER }).integrity.ok, false);
  const rotationless = parse(SET1);
  rotationless[0].rotation = null;
  assert.equal(S.build({ setNo: 1, rallies: rotationless, players: ROSTER }).integrity.ok, false);
});

test('KPI status boundaries, sample rule, chart range and default cursor', () => {
  const cfg = S.CONFIG;
  assert.deepEqual(
    [59, 60, 44, 45].map((v) => S.kpiStatus('so', v, 10, cfg)),
    ['watch', 'strong', 'critical', 'watch']
  );
  assert.deepEqual(
    [39, 40, 24, 25].map((v) => S.kpiStatus('bp', v, 10, cfg)),
    ['watch', 'strong', 'critical', 'watch']
  );
  assert.deepEqual(
    [24, 25, 39, 40].map((v) => S.kpiStatus('errors', v, 10, cfg)),
    ['strong', 'watch', 'watch', 'critical']
  );
  assert.deepEqual(
    [2, 3, 4].map((v) => S.kpiStatus('run', v, 10, cfg)),
    ['strong', 'watch', 'critical']
  );
  assert.equal(S.kpiStatus('so', 100, 4, cfg), 'neutral');
  assert.equal(S.ratioText({ n: 2, d: 4, pct: 50 }), '2/4');
  assert.deepEqual([G.range([0, 3, -2]), G.range([0, 7]), G.range([0, -8])], [6, 8, 8]);
  assert.equal(one.defaultCursor, 46);
  const timed = S.build({
    setNo: 1,
    rallies: parse(SET1),
    players: ROSTER,
    timeouts: [
      { team: 'OPP', afterRally: 24 },
      { team: 'US', afterRally: 9 },
    ],
  });
  assert.equal(timed.defaultCursor, 9);
});
