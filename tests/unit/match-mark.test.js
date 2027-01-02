// Who entered a match (js/shared-match-mark.js, SYS-SHARE-56): only what the server says, never both marks.
const test = require('node:test');
const assert = require('node:assert/strict');
const Mark = require('../../js/shared-match-mark.js');
const View = require('../../js/sync-share-view.js');

const t = (k) => k,
  esc = (s) => String(s).replace(/"/g, '&quot;');

test('the rosette needs « certified: true » of the server', () => {
  for (const m of [null, undefined, {}, { certified: false }, { certified: 'true' }, { official: true }])
    assert.equal(Mark.name(m, t, esc) + Mark.note(m, t, esc) + Mark.icon(m, t, esc), '');
  assert.match(
    Mark.name({ certified: true }, t, esc),
    /^\u00a0<span [^>]*role="img" aria-label="matchMark\.certified"/
  );
  assert.match(Mark.name({ certified: true }, t, esc, true), /^\u00a0<button type="button"/);
});

test('a match shared by an individual never gets the rosette, even with both marks', () => {
  const both = { certified: true, byIndividual: true };
  assert.equal(Mark.name(both, t, esc), '');
  assert.match(Mark.note(both, t, esc), /matchMark\.individual</);
  assert.match(Mark.icon(both, t, esc), /mm-person/);
});

test('the view of a match passes on the marks of the answer', async () => {
  const seen = [];
  const view = View.create({
    token: 'x',
    call: () =>
      Promise.resolve({
        data: {
          byIndividual: true,
          certified: false,
          events: [
            { server_sequence: 1, event_type: 'MATCH_CREATED', payload: { match: { id: 'm1', currentSet: 1 } } },
          ],
        },
      }),
    now: () => 0,
    setTimer: () => 0,
    clearTimer: () => {},
    onDoc: (doc, info) => seen.push([info.certified, info.byIndividual]),
    onState: () => {},
  });
  view.start();
  await new Promise((r) => setTimeout(r, 5));
  view.stop();
  assert.deepEqual(seen, [[false, true]]);
});
