'use strict';
// Highlight alerts of the followed players (UI-SPECTATOR-FOLLOW-72, -76 to -79, -81, -82).
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../../js/spectator-follow-alerts.js');

const ev = (id, type = 'ACE', player = 'HOME:9', extra = {}) => ({
  id,
  player,
  type,
  set: 3,
  scoreA: 12,
  scoreB: 11,
  ...extra,
});
// An engine that has seen the page open with the player already shown.
function started(items = []) {
  const e = A.engine();
  e.observe(items, 0, true, 'm1');
  return e;
}

test('what is on the page at the opening is history: no alert', () => {
  const e = started([ev('old')]);
  assert.equal(e.due(60000), null);
});

test('a new ace is held 10 seconds, then sent once with its set and score', () => {
  const e = started([ev('old')]);
  e.observe([ev('old'), ev('a1')], 1000, true, 'm1');
  assert.equal(e.due(5000), null, 'still in the hold window');
  const a = e.due(11000);
  assert.deepEqual([a.type, a.count, a.set, a.scoreA, a.scoreB, a.player], ['ACE', 1, 3, 12, 11, 'HOME:9']);
  e.observe([ev('old'), ev('a1')], 12000, true, 'm1');
  assert.equal(e.due(60000), null, 'an event already processed never alerts again');
});

test('a kill raises no alert by default: it stays in the feed only', () => {
  const e = started([ev('old')]);
  e.observe([ev('old'), ev('k1', 'KILL')], 1000, true, 'm1');
  assert.equal(e.due(30000), null);
});

test('an event corrected or deleted inside the hold window raises no alert', () => {
  const e = started([ev('old')]);
  e.observe([ev('old'), ev('a1')], 1000, true, 'm1');
  e.observe([ev('old')], 5000, true, 'm1');
  assert.equal(e.due(30000), null);
});

test('at most one alert per 20 seconds, the events of one player grouped', () => {
  const e = started([ev('old')]);
  e.observe([ev('old'), ev('a1')], 1000, true, 'm1');
  const first = e.due(11000);
  assert.equal(first.count, 1);
  e.observe([ev('old'), ev('a1'), ev('b1', 'BLOCK'), ev('b2', 'ACE')], 12000, true, 'm1');
  assert.equal(e.due(23000), null, 'inside the 20 s window');
  const grouped = e.due(31000);
  assert.deepEqual([grouped.type, grouped.count], ['GROUP', 2]);
});

test('a player just followed: his past events are history; the switch off: nothing queues', () => {
  const e = started([ev('old')]);
  e.observe([ev('old'), ev('x1', 'ACE', 'HOME:7')], 1000, true, 'm1');
  assert.equal(e.due(30000), null, 'first time this player is seen');
  const off = started([ev('old')]);
  off.observe([ev('old'), ev('a1')], 1000, false, 'm1');
  off.observe([ev('old'), ev('a1')], 2000, true, 'm1');
  assert.equal(off.due(40000), null, 'an event seen while the switch was off is not news');
});

test('an event older than 2 minutes raises no alert (reconnection)', () => {
  const e = started([ev('old')]);
  e.observe([ev('old'), ev('a1', 'ACE', 'HOME:9', { at: 0 })], 300000, true, 'm1');
  assert.equal(e.due(400000), null);
});

test('a new match starts again from its history', () => {
  const e = started([ev('old')]);
  e.observe([ev('z1')], 1000, true, 'm2');
  assert.equal(e.due(30000), null);
});

test('nextIn says when to look again', () => {
  const e = started([ev('old')]);
  assert.equal(e.nextIn(0), null);
  e.observe([ev('old'), ev('a1')], 1000, true, 'm1');
  assert.equal(e.nextIn(1000), A.HOLD_MS);
});

test('a series of points on the serve raises an alert with its length', () => {
  const e = started([ev('old')]);
  e.observe([ev('old'), ev('r1-run', 'SERVICE_RUN', 'HOME:9', { k: 3 })], 1000, true, 'm1');
  const a = e.due(11000);
  assert.deepEqual([a.type, a.k], ['SERVICE_RUN', 3]);
});
