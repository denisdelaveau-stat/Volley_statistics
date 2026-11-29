// Profiles of the Coach View (js/coach-profiles-model.js): system profiles read only, custom profiles, active and
// default profile, session change, undo, safety rules, export / import, migration of the earlier configuration.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScripts, plain } = require('./load-browser-scripts');

const { VolleyCoachProfiles: R } = loadBrowserScripts('js/coach-profiles-model.js');
const CONFIG = {
  needs: { 'compare-rotations': 'ESSENTIAL' },
  excluded: [],
  includedManual: [],
  layoutMode: 'AUTO_PRIORITY',
  order: null,
};

test('seven system profiles, read only; the default one is the default tab bar', () => {
  assert.equal(R.SYSTEM.length, 7);
  const store = R.emptyStore();
  assert.equal(R.effectiveConfig(store, null), null);
  const live = plain(R.activate(store, 'system-live').store);
  assert.deepEqual(plain(R.effectiveConfig(live, null)).order, [
    'insights',
    'overview',
    'rotations',
    'timeout',
    'live-court',
  ]);
  assert.equal(R.save(store, 'system-live', CONFIG).error, 'systemReadOnly');
  assert.equal(R.rename(store, 'system-live', 'X').error, 'systemReadOnly');
});

test('create, duplicate, rename (40 characters, duplicate names warned), save and undo', () => {
  let res = R.create(R.emptyStore(), '  Match du samedi  ', CONFIG);
  let store = plain(res.store);
  assert.deepEqual(
    [store.activeId, store.profiles[0].name, store.profiles[0].revision],
    ['custom-1', 'Match du samedi', 1]
  );
  assert.equal(R.create(store, '   ', CONFIG).error, 'nameRequired');
  res = R.duplicate(store, 'system-rotations', 'Match du samedi');
  assert.equal(res.warning, 'nameDuplicate');
  store = plain(res.store);
  assert.deepEqual(plain(R.effectiveConfig(store, null)).order, ['rotations', 'insights', 'attack', 'set-summary']);
  assert.equal(plain(R.rename(store, 'custom-2', 'x'.repeat(60)).store).profiles[1].name.length, 40);
  const changed = Object.assign({}, CONFIG, { needs: { momentum: 'IMPORTANT' } });
  store = plain(R.save(store, 'custom-1', changed).store);
  assert.deepEqual([store.profiles[0].revision, store.profiles[0].config.needs], [2, { momentum: 'IMPORTANT' }]);
  store = plain(R.undo(store, 'custom-1').store);
  assert.deepEqual([store.profiles[0].config.needs, store.profiles[0].previous], [CONFIG.needs, null]);
  assert.equal(R.undo(store, 'custom-1').error, 'nothingToUndo');
});

test('the session change wins over the active profile without changing it', () => {
  const store = plain(R.create(R.emptyStore(), 'A', CONFIG).store);
  const session = { config: Object.assign({}, CONFIG, { needs: { momentum: 'SECONDARY' } }) };
  assert.deepEqual(plain(R.effectiveConfig(store, session)).needs, { momentum: 'SECONDARY' });
  assert.deepEqual(plain(R.effectiveConfig(store, null)).needs, CONFIG.needs);
});

test('safety rules: the active or default profile is never archived; only an archived profile is deleted', () => {
  let store = plain(R.create(R.emptyStore(), 'A', CONFIG).store);
  store = plain(R.create(store, 'B', CONFIG).store); // B active
  store = plain(R.setDefault(store, 'custom-1').store);
  assert.equal(R.archive(store, 'custom-2').error, 'activeProfile');
  assert.equal(R.archive(store, 'custom-1').error, 'defaultProfile');
  assert.equal(R.remove(store, 'custom-2').error, 'archiveFirst');
  store = plain(R.activate(store, 'system-live').store);
  store = plain(R.archive(store, 'custom-2').store);
  assert.equal(R.activate(store, 'custom-2').error, 'unknown');
  store = plain(R.remove(store, 'custom-2').store);
  assert.deepEqual(
    store.profiles.map((p) => p.name),
    ['A']
  );
  assert.equal(R.remove(store, 'system-live').error, 'systemReadOnly');
});

test('export and import: versioned, unknown views reported, names never clash', () => {
  const store = plain(
    R.create(R.emptyStore(), 'Rotations', Object.assign({}, CONFIG, { includedManual: ['rotations', 'heatmap'] })).store
  );
  const file = plain(R.exportProfile(store, 'custom-1', '1.28.0'));
  assert.deepEqual([file.format, file.schemaVersion, file.profile.name], ['volley-live-coach-profile', 1, 'Rotations']);
  assert.equal(file.match, undefined);
  const res = R.importProfile(store, file, ['rotations', 'players']);
  assert.deepEqual(
    [res.renamed, plain(res.unknownViews), plain(res.store).profiles.length],
    ['Rotations (2)', ['heatmap'], 2]
  );
  assert.equal(R.importProfile(store, { format: 'other' }, []).error, 'importFormat');
  assert.equal(R.importProfile(store, Object.assign({}, file, { schemaVersion: 2 }), []).error, 'importVersion');
});

test('the configuration saved before profiles becomes « Ma vue coach », active', () => {
  const store = plain(R.normalize(null, CONFIG));
  assert.deepEqual(
    [store.activeId, store.defaultId, store.profiles[0].name, store.profiles[0].nameIsKey],
    ['custom-1', 'custom-1', 'coachProfiles.legacyName', true]
  );
  // An unreadable store or an unknown active profile falls back to the default profile.
  assert.equal(plain(R.normalize({ schemaVersion: 1, activeId: 'gone', profiles: [] })).activeId, 'system-default');
  assert.equal(plain(R.normalize({ schemaVersion: 7 })).profiles.length, 0);
});
