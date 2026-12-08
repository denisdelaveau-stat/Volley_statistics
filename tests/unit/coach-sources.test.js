// Rules of the sources of the Coach View that no screen shows (UI-COACH-ANALYSIS-02, UI-PLAYER-CARD-77 and -79).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT } = require('./load-browser-scripts');

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('the Analysis page and its model never touch the storage (UI-COACH-ANALYSIS-02)', () => {
  for (const file of ['js/coach-analysis.js', 'js/coach-analysis-model.js']) {
    assert.doesNotMatch(read(file), /localStorage|sessionStorage|indexedDB/, file);
  }
});

test('only the Coach View opens a player sheet: no data-open-player in the reports, the capture or Teams (UI-PLAYER-CARD-77, -79)', () => {
  const coach = /^js\/(coach-[a-z-]+|shared-player-ui)\.js$/;
  const sources = [
    ...fs.readdirSync(ROOT).filter((f) => f.endsWith('.js')),
    ...fs
      .readdirSync(path.join(ROOT, 'js'))
      .map((f) => 'js/' + f)
      .filter((f) => f.endsWith('.js')),
  ];
  const holders = sources.filter((file) => /data-open-player/.test(read(file)));
  assert.ok(holders.length > 0, 'the Coach View does open the sheet');
  assert.deepEqual(
    holders.filter((file) => !coach.test(file)),
    [],
    'a source outside the Coach View holds data-open-player'
  );
});
