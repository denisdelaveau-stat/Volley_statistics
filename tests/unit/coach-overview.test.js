// « Vue coach » rules (js/coach-overview-model.js): the headline of the set, the figures it names and where the points
// come from.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, plain } = require('./load-browser-scripts');

const { VolleyOverviewModel: M } = loadBrowserScripts('js/coach-overview-model.js');

// 'H' = our point, 'A' = theirs: the rallies of a set with their running score.
function rallies(flow) {
  let a = 0,
    b = 0;
  return flow.split('').map((w) => {
    if (w === 'H') a++;
    else b++;
    return { winner: w === 'H' ? 'team1' : 'team2', scoreA: a, scoreB: b };
  });
}
const head = (flow, target = 25) => {
  const s = M.story(rallies(flow), target);
  return [s.key, s.tone, s.params.from || s.params.n || s.params.a + '-' + s.params.b];
};

test('headline: the first true rule wins', () => {
  assert.deepEqual(head(''), ['start', 'even', '0-0']);
  assert.deepEqual(head('HHHH'), ['start', 'good', '4-0']);
  // Down by 4 or more, then level or ahead: a comeback, even during a run.
  assert.deepEqual(head('AAAAHHHH'), ['back', 'good', '0-4']);
  assert.deepEqual(head('HAHAHHHH'), ['runUs', 'good', 4]);
  assert.deepEqual(head('HAHAAAAA'), ['runThem', 'bad', 5]);
  assert.deepEqual(head('HHAHAHAHH'), ['tight', 'good', '6-3']);
  assert.deepEqual(head('HHHAHHHAH'), ['lead', 'good', 5]);
  assert.deepEqual(head('AAAHAAAHA'), ['trail', 'bad', 5]);
  assert.deepEqual(head('HAHAHAHA'), ['tight', 'even', '4-4']);
});

test('headline of a finished set, 25 points or 15 in the deciding set', () => {
  assert.deepEqual(head('AAAAAA' + 'H'.repeat(15), 15), ['overBack', 'good', '0-6']);
  assert.deepEqual(head('H'.repeat(15), 15), ['overWon', 'good', '15-0']);
  assert.deepEqual(head('A'.repeat(25)), ['overLost', 'bad', '0-25']);
  // 15 points do not end a set to 25.
  assert.equal(M.story(rallies('H'.repeat(15)), 25).over, false);
});

test('the story keeps the lowest point and the run in progress', () => {
  const s = M.story(rallies('AAAAAHHHHH'), 25);
  assert.deepEqual(plain(s.low), { index: 4, diff: -5, a: 0, b: 5 });
  assert.deepEqual(plain(s.run), { n: 5, us: true });
  assert.deepEqual(plain(s.diffs.slice(0, 3)), [-1, -2, -3]);
});

test('figures named under the headline: what works when ahead, what holds back otherwise, two at most', () => {
  const figures = [
    { id: 'so', value: 50, target: 60, level: 'watch' },
    { id: 'bp', value: 60, target: 40, level: 'strong' },
    { id: 'att', value: 5, target: 35, level: 'critical' },
    { id: 'rec', value: 100, target: 50, level: 'strong' },
    { id: 'serve', value: 80, target: 40, level: 'strong' },
  ];
  assert.deepEqual(plain(M.reasons(figures, true)), ['rec', 'serve']);
  assert.deepEqual(plain(M.reasons(figures, false)), ['att', 'so']);
});

test('points: how ours were won, and theirs against our errors', () => {
  const rally = (winner, player, action, result) => ({ winner, actions: [{ player, action, result }] });
  const p = M.points([
    rally('team1', 4, 'attack', 'point'),
    rally('team1', 4, 'service', 'point'),
    rally('team1', 5, 'block', 'point'),
    rally('team1', 'A', 'attack', 'error'),
    rally('team2', 4, 'attack', 'error'),
    rally('team2', 'A', null, 'point'),
  ]);
  assert.deepEqual(plain(p.us), { attack: 1, service: 1, block: 1, other: 0, oppError: 1, total: 4 });
  assert.deepEqual(plain(p.them), { earned: 1, ourError: 1, total: 2 });
});
