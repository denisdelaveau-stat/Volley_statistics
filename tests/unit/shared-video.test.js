'use strict';
// Twitch video, the pure part (js/shared-video.js): channel input and the presentation delay of the Spectator View.
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../../js/shared-video.js');

test('a channel name or a twitch.tv address gives the lower-case channel name', () => {
  assert.equal(V.normalizeChannel('VolleyLiveClub'), 'volleyliveclub');
  assert.equal(V.normalizeChannel(' https://www.twitch.tv/volleyliveclub '), 'volleyliveclub');
  assert.equal(V.normalizeChannel('https://twitch.tv/volleyliveclub/'), 'volleyliveclub');
  assert.equal(V.normalizeChannel('twitch.tv/club_44?ref=x'), 'club_44');
  assert.equal(V.normalizeChannel('https://m.twitch.tv/club_44'), 'club_44');
});

test('anything else is refused with an empty name', () => {
  ['', 'abc', 'a'.repeat(26), 'club-44', 'https://youtube.com/club44', 'club 44', null, undefined].forEach((x) =>
    assert.equal(V.normalizeChannel(x), '', String(x))
  );
});

test('the channel is read from match.video of the document', () => {
  assert.equal(V.channelOf({ match: { video: { provider: 'TWITCH', channel: 'Club_44' } } }), 'club_44');
  assert.equal(V.channelOf({ match: { video: { provider: 'OTHER', channel: 'club_44' } } }), '');
  assert.equal(V.channelOf({ match: {} }), '');
  assert.equal(V.channelOf(null), '');
});

test('the delay stays between 0 and 30 s, 6 s when unreadable', () => {
  assert.equal(V.clampDelay(-3), 0);
  assert.equal(V.clampDelay(45), 30);
  assert.equal(V.clampDelay('7'), 7);
  assert.equal(V.clampDelay('x'), 6);
  assert.equal(V.DEFAULT_DELAY_S, 6);
});

test('the first document shows at once, the next ones wait the delay', () => {
  const q = V.createDelay(6000);
  assert.equal(q.push('d1', 0), 'd1');
  assert.equal(q.push('d2', 1000), null);
  assert.equal(q.next(1000), 6000);
  assert.equal(q.due(6999), null);
  assert.equal(q.due(7000), 'd2');
  assert.equal(q.size(), 0);
});

test('documents keep their order and a late check shows only the latest due', () => {
  const q = V.createDelay(5000);
  q.push('d1', 0);
  q.push('d2', 1000);
  q.push('d3', 2000);
  q.push('d4', 3000);
  assert.equal(q.due(7500), 'd3');
  assert.equal(q.next(7500), 500);
  assert.equal(q.flush(), 'd4');
  assert.equal(q.next(0), null);
});

test('with no delay nothing waits; changing the delay applies to what waits', () => {
  const q = V.createDelay(0);
  q.push('d1', 0);
  assert.equal(q.push('d2', 10), 'd2');
  q.setDelay(4000);
  assert.equal(q.push('d3', 100), null);
  q.setDelay(1000);
  assert.equal(q.due(1100), 'd3');
});

test('the player address carries the channel, the parent host and no autoplay', () => {
  assert.equal(
    V.playerUrl('club_44', 'denisdelaveau-stat.github.io'),
    'https://player.twitch.tv/?channel=club_44&parent=denisdelaveau-stat.github.io&autoplay=false'
  );
});
