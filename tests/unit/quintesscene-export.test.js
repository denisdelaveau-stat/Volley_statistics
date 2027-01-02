// File of the times of the actions for QuintesScene (js/quintesscene-export.js, SYS-JSON-19).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, fixture, plain } = require('./load-browser-scripts');

const { VolleyQuintesScene: Q } = loadBrowserScripts(
  'statistics/adapter.js',
  'coach-live-config.js',
  'js/shared-player-model.js',
  'js/quintesscene-export.js'
);
const ACTIONS = [
  // number, action, result, second of the match (null: no time)
  [7, 'attack', 'point', 50],
  [7, 'attack', 'error', 10],
  [7, 'service', 'point', 20],
  [7, 'defense', 'point', 30],
  [7, 'reception', 'point', 35],
  [7, 'block', 'point', null],
  [8, 'freeball', 'neutral', 40],
  ['A', 'adverse', 'point', 45],
  ['T', 'generic', 'point', 46],
];
function match() {
  return {
    format: 'volley-live-capture',
    version: 1,
    match: {
      id: 'm1',
      name: 'Biot U15 vs Nice',
      currentSet: 1,
      team: {
        name: 'Biot U15',
        roster: [
          { number: 7, name: 'Élise', position: 'opp' },
          { number: 8, name: 'Sam', position: 'oh' },
        ],
      },
      opponent: { name: 'Nice' },
      firstRally: { antibesState: 'reception' },
    },
    events: ACTIONS.map(([player, action, result, s], i) => ({
      id: i + 1,
      set: 1,
      player,
      action,
      result,
      winningTeam: 'team1',
      scoreA: i,
      scoreB: 0,
      note: 'private note',
      timestamp: s === null ? null : `2026-12-18T12:00:${s}.250Z`,
    })),
    chartData: [],
  };
}

test('the file of a player in the Spectator View holds the public moments only, oldest first', () => {
  const data = plain(Q.build(match(), { player: 7, successes: true }));
  assert.deepEqual(
    data.actions.map((a) => [a.at, a.type, a.result]),
    [
      ['2026-12-18T12:00:20.250Z', 'serve', 'point'],
      ['2026-12-18T12:00:30.250Z', 'defense', 'point'],
      ['2026-12-18T12:00:50.250Z', 'attack', 'point'],
    ]
  );
  assert.deepEqual(data.player, { number: '7', name: 'Élise' });
  assert.equal(data.selection, 'successes');
  const text = JSON.stringify(data);
  assert.doesNotMatch(text, /error|private note|Sam/, 'no error, no note, no other player');
});

test('the file of the staff holds every action of the team that has a time, never the opponent', () => {
  const data = plain(Q.build(match(), {}));
  assert.deepEqual(
    data.actions.map((a) => a.player.number + ' ' + a.type + ' ' + a.result),
    ['7 attack error', '7 serve point', '7 defense point', '7 reception point', '8 other neutral', '7 attack point']
  );
  assert.equal(data.player, null);
  assert.deepEqual(data.match, { id: 'm1', date: '2026-12-18', team: 'Biot U15', opponent: 'Nice' });
  assert.deepEqual([data.format, data.version], ['volleyes-actions', 1]);
});

test('the name of the file says the match and the player, without accents', () => {
  assert.equal(Q.fileName(Q.build(match(), { player: '7' })), 'quintesscene-2026-12-18-biot-u15-nice-7-elise.json');
  assert.equal(Q.fileName(Q.build(match(), {})), 'quintesscene-2026-12-18-biot-u15-nice.json');
});

test('nothing to export: no time, unknown player, unreadable match', () => {
  const late = match();
  late.events.forEach((e) => delete e.timestamp);
  assert.equal(Q.build(late, {}), null);
  assert.equal(Q.cardHtml(late, 7, String, String), '');
  assert.equal(Q.build(match(), { player: 99 }), null);
  assert.equal(Q.build({}, {}), null);
  assert.equal(Q.build(fixture('statistics/data/match_record_reference.json'), {}), null, 'imported without times');
});

test('a unified v2.1 match gives its recorded times', () => {
  const raw = fixture('statistics/data/match_record_reference.json');
  raw.events.forEach((e, i) => (e.recordedAt = new Date(Date.UTC(2026, 11, 18, 12) + i * 1000).toISOString()));
  const data = plain(Q.build(raw, {}));
  assert.ok(data.actions.length > 100);
  assert.ok(data.actions.every((a, i, l) => !i || a.at >= l[i - 1].at));
  assert.ok(data.actions.every((a) => a.player.name));
});
