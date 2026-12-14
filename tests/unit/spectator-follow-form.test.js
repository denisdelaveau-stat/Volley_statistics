'use strict';
// Form label of a followed player (UI-SPECTATOR-FOLLOW-59 to -68).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, fixture } = require('./load-browser-scripts');
const F = require('../../js/spectator-follow-form.js');

const ctx = loadBrowserScripts(
  'statistics/adapter.js',
  'js/shared-domain.js',
  'js/index-rotation.js',
  'coach-live-config.js',
  'js/coach-attack-model.js',
  'js/shared-player-model.js',
  'js/coach-roster-model.js'
);
const coach = ctx.VolleyStatsAdapter.toCoachData(fixture('statistics/data/match_record_reference.json'));
const CODES = ['IN_FORM', 'IN_RHYTHM', 'IN_THE_MATCH', 'FINDING_PACE'];

test('the label is one of the four public wordings, for every player and every set', () => {
  coach.match.team.roster.forEach((p) => {
    [1, 2, 3].forEach((set) => {
      const code = F.compute(ctx.VolleyPlayer, ctx.VolleyRoster, coach, p.number, 'OH', set);
      assert.ok(CODES.includes(code), code);
    });
  });
});

test('a player nobody can judge yet is « Prend ses marques », never a guess', () => {
  assert.equal(F.compute(ctx.VolleyPlayer, ctx.VolleyRoster, coach, 9999, 'OH', 1), 'FINDING_PACE');
  assert.equal(F.compute(ctx.VolleyPlayer, ctx.VolleyRoster, coach, 16, null, 1), 'FINDING_PACE');
});

test('the output is a bare code: no trend, no count, no mixed-signals flag (-68)', () => {
  assert.equal(typeof F.compute(ctx.VolleyPlayer, ctx.VolleyRoster, coach, 16, 'OH', 1), 'string');
});

test('the four icons differ', () => {
  assert.equal(new Set(Object.values(F.ICON)).size, 4);
});

test('damping: a label changes at most once every 30 s per player, and a new set starts again', () => {
  const d = F.damper();
  assert.equal(d('HOME:7', 1, 'FINDING_PACE', 0), 'FINDING_PACE');
  assert.equal(d('HOME:7', 1, 'IN_FORM', 10000), 'FINDING_PACE', 'too soon');
  assert.equal(d('HOME:7', 1, 'IN_FORM', 31000), 'IN_FORM');
  assert.equal(d('HOME:7', 1, 'IN_THE_MATCH', 40000), 'IN_FORM', 'another change within 30 s');
  assert.equal(d('HOME:9', 1, 'IN_RHYTHM', 40000), 'IN_RHYTHM', 'another player is independent');
  assert.equal(d('HOME:7', 2, 'FINDING_PACE', 41000), 'FINDING_PACE', 'a new set resets at once');
});
