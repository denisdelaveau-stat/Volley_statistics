// Small helpers shared by every screen (js/shared-domain.js, audit lot F): percentages, link parameters, local time.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts } = require('./load-browser-scripts');

const { VolleyDomain: D } = loadBrowserScripts('js/shared-domain.js');

test('pct gives a whole percentage, and null without a total', () => {
  assert.equal(D.pct(1, 3), 33);
  assert.equal(D.pct(2, 3), 67);
  assert.equal(D.pct(0, 4), 0);
  assert.equal(D.pct(3, 0), null);
});

test('parseHash reads the parameters of a link and leaves out a malformed value', () => {
  assert.deepEqual({ ...D.parseHash('#share=abc&club=Biot%20U15') }, { share: 'abc', club: 'Biot U15' });
  assert.deepEqual({ ...D.parseHash('share=x&bad=%&=y&flag') }, { share: 'x' });
  assert.deepEqual({ ...D.parseHash('') }, {});
  assert.deepEqual({ ...D.parseHash(null) }, {});
});

test('hhmm gives the local time of a date or an ISO string, and nothing for another value', () => {
  const d = new Date(2026, 11, 21, 9, 5);
  assert.equal(D.hhmm(d), '09:05');
  assert.equal(D.hhmm(d.toISOString()), '09:05');
  assert.equal(D.hhmm(new Date(2026, 11, 21, 23, 59)), '23:59');
  assert.equal(D.hhmm(''), '');
  assert.equal(D.hhmm(null), '');
  assert.equal(D.hhmm('not a date'), '');
});
