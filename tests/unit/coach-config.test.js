// Coach View configurator model (js/coach-config-model.js): recommendation, inclusion, tab order, coverage warning,
// « PLUS » overflow and fallback, on the worked example of UI-COACH-CONFIG.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, plain } = require('./load-browser-scripts');

const { VolleyCoachConfig: K } = loadBrowserScripts('js/coach-config-model.js');

// Worked example: rotations and the targeted receiver essential, momentum important, last events secondary.
const PROFILE = {
  schemaVersion: 1,
  needs: {
    'compare-rotations': 'ESSENTIAL',
    'serve-target': 'ESSENTIAL',
    momentum: 'IMPORTANT',
    'last-events': 'SECONDARY',
  },
  excluded: [],
  includedManual: [],
  layoutMode: 'AUTO_PRIORITY',
};
const recs = plain(K.recommend(PROFILE));
const rec = (id) => recs.find((r) => r.id === id);

test('recommendation: score, covered needs and level of each view', () => {
  assert.deepEqual([rec('rotations').score, rec('rotations').level], [9, 'high']);
  // Complementary for two essential needs, +2 coverage, −1 as « Équipe » is primary for the rotations.
  assert.deepEqual(
    [rec('set-summary').score, rec('set-summary').covered, rec('set-summary').level],
    [7, ['compare-rotations', 'serve-target'], 'recommended']
  );
  assert.deepEqual([rec('timeout').score, rec('timeout').level], [7, 'recommended']);
  assert.deepEqual([rec('overview').level, rec('live-court').level, rec('players').level], ['other', 'other', 'none']);
  // Views not built yet are scored but never included.
  assert.equal(rec('reception').level, 'high');
  assert.equal(K.available(K.view('reception')), false);
});

test('inclusion and tab order by priority, then manual order', () => {
  // « Alertes » complements the targeted receiver: recommended, after the views of the essential needs.
  assert.deepEqual(plain(K.order(PROFILE, recs)), ['rotations', 'timeout', 'set-summary', 'insights']);
  const custom = Object.assign({}, PROFILE, { excluded: ['timeout'], includedManual: ['live-court'] });
  const customRecs = plain(K.recommend(custom));
  assert.deepEqual(plain(K.order(custom, customRecs)), ['rotations', 'set-summary', 'insights', 'live-court']);
  const manual = Object.assign({}, custom, { layoutMode: 'MANUAL', order: ['live-court', 'rotations'] });
  assert.deepEqual(plain(K.order(manual, customRecs)), ['live-court', 'rotations', 'set-summary', 'insights']);
  // Importance dominates: an essential-need view outranks any important-only view.
  assert.ok(K.tabPriority(rec('rotations'), PROFILE) > K.tabPriority(rec('overview'), PROFILE));
});

test('an essential need left without an included view is reported; needs without any built view are flagged', () => {
  assert.deepEqual(plain(K.uncoveredEssential(PROFILE, ['rotations'])), ['serve-target']);
  assert.deepEqual(plain(K.uncoveredEssential(PROFILE, ['rotations', 'timeout'])), []);
  assert.equal(K.needWithoutView(K.need('analyse-setter')), true);
  assert.equal(K.needWithoutView(K.need('priority-alerts')), false);
  assert.equal(K.needWithoutView(K.need('serve-target')), false);
});

test('tab bar: tabs that fit, the rest in « PLUS », the active tab always visible', () => {
  const tabs = ['overview', 'live-court', 'rotations', 'players', 'attack', 'timeout', 'set-summary'];
  // 700 px: 7 slots − « ⌂ » = 6; 7 tabs → 5 visible + « PLUS ».
  assert.deepEqual(plain(K.splitTabs(tabs, 700, 'overview')), {
    visible: ['overview', 'live-court', 'rotations', 'players', 'attack'],
    more: ['timeout', 'set-summary'],
  });
  assert.deepEqual(plain(K.splitTabs(tabs, 700, 'set-summary')), {
    visible: ['overview', 'live-court', 'rotations', 'players', 'set-summary'],
    more: ['attack', 'timeout'],
  });
  assert.deepEqual(plain(K.splitTabs(tabs, 1180, 'overview')).more, []);
  // The default tab bar (6 tabs) fits an iPad in portrait.
  assert.deepEqual(plain(K.splitTabs(tabs.slice(0, 6), 790, 'overview')).more, []);
  // Below the iPad width every tab stays in the bar.
  assert.deepEqual(plain(K.splitTabs(tabs, 390, 'overview')).more, []);
});

test("fallback: no profile or an unreadable one gives today's tab bar", () => {
  assert.deepEqual(plain(K.tabsOf(null)), ['overview', 'live-court', 'rotations', 'players', 'timeout', 'set-summary']);
  assert.deepEqual(plain(K.tabsOf({ schemaVersion: 9 })), plain(K.DEFAULT_ORDER));
  assert.deepEqual(plain(K.tabsOf({ schemaVersion: 1, needs: {} })), plain(K.DEFAULT_ORDER));
  assert.deepEqual(plain(K.tabsOf(PROFILE)), ['rotations', 'timeout', 'set-summary', 'insights']);
});
