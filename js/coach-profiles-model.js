/* VolleyLive Coach View — profiles of the configuration: system profiles (read only), custom profiles, the active one,
   the session change, undo, export / import. Pure functions returning a new store, no DOM:
   tests/unit/coach-profiles.test.js. Spec: docs/specs/UI-COACH-PROFILES.md.

   Store: { schemaVersion: 1, activeId, defaultId, profiles: [{ id, name, description, color, status: 'ACTIVE' |
   'ARCHIVED', revision, updatedAt, config, previous }] }; config = the configurator's { needs, excluded,
   includedManual, layoutMode, order }. */
(function () {
  'use strict';
  var NAME_MAX = 40;
  function cfg(order) {
    return { needs: {}, excluded: [], includedManual: order.slice(), layoutMode: 'MANUAL', order: order.slice() };
  }
  // System profiles: read only, duplicable (spec -01); only views that exist today.
  var SYSTEM = [
    {
      id: 'system-default',
      name: 'coachProfiles.sysDefault',
      description: 'coachProfiles.sysDefaultDesc',
      config: null, // the default tab bar of the Coach View
    },
    {
      id: 'system-live',
      name: 'coachProfiles.sysLive',
      description: 'coachProfiles.sysLiveDesc',
      config: cfg(['insights', 'overview', 'rotations', 'timeout', 'live-court']),
    },
    {
      id: 'system-rotations',
      name: 'coachProfiles.sysRotations',
      description: 'coachProfiles.sysRotationsDesc',
      config: cfg(['rotations', 'insights', 'attack', 'set-summary']),
    },
    {
      id: 'system-reception',
      name: 'coachProfiles.sysReception',
      description: 'coachProfiles.sysReceptionDesc',
      config: cfg(['insights', 'players', 'rotations', 'set-summary']),
    },
    {
      id: 'system-positions',
      name: 'coachProfiles.sysPositions',
      description: 'coachProfiles.sysPositionsDesc',
      config: cfg(['attack', 'players', 'analysis', 'insights', 'rotations']),
    },
    {
      id: 'system-tactics',
      name: 'coachProfiles.sysTactics',
      description: 'coachProfiles.sysTacticsDesc',
      config: cfg(['timeout', 'insights', 'rotations', 'set-summary']),
    },
    {
      id: 'system-postmatch',
      name: 'coachProfiles.sysPostMatch',
      description: 'coachProfiles.sysPostMatchDesc',
      config: cfg(['overview', 'set-summary', 'analysis', 'rotations', 'players', 'attack']),
    },
  ];
  var COLORS = ['#12d7f2', '#ffc31a', '#19edba', '#ff6b6b', '#a78bfa', '#4fa8e8'];

  function clone(x) {
    return x == null ? x : JSON.parse(JSON.stringify(x));
  }
  function system(id) {
    return SYSTEM.filter(function (p) {
      return p.id === id;
    })[0];
  }
  function isSystem(id) {
    return !!system(id);
  }
  function custom(store, id) {
    return (store.profiles || []).filter(function (p) {
      return p.id === id;
    })[0];
  }
  function emptyStore() {
    return { schemaVersion: 1, activeId: 'system-default', defaultId: 'system-default', profiles: [] };
  }
  // A readable store, or a fresh one; a configuration saved before profiles existed becomes « Ma vue coach » (-12).
  function normalize(raw, legacyConfig) {
    var store = raw && raw.schemaVersion === 1 && Array.isArray(raw.profiles) ? clone(raw) : emptyStore();
    if (!raw && legacyConfig && legacyConfig.needs) {
      var p = make(store, 'coachProfiles.legacyName', legacyConfig, true);
      store.profiles.push(p);
      // The coach keeps the tab bar they had: the migrated profile is active and the default one.
      store.activeId = p.id;
      store.defaultId = p.id;
    }
    if (!isSystem(store.activeId) && !custom(store, store.activeId)) store.activeId = 'system-default';
    if (!isSystem(store.defaultId) && !custom(store, store.defaultId)) store.defaultId = 'system-default';
    return store;
  }
  function nextId(store) {
    var n = 1;
    while (custom(store, 'custom-' + n)) n++;
    return 'custom-' + n;
  }
  function make(store, name, config, nameIsKey) {
    return {
      id: nextId(store),
      name: name,
      nameIsKey: !!nameIsKey,
      description: '',
      color: COLORS[(store.profiles || []).length % COLORS.length],
      status: 'ACTIVE',
      revision: 1,
      updatedAt: new Date().toISOString(),
      config: clone(config),
      previous: null,
    };
  }
  function cleanName(name) {
    return String(name || '')
      .trim()
      .slice(0, NAME_MAX);
  }
  // Names already used by another custom profile (a duplicate is allowed, with a warning, spec -02).
  function nameTaken(store, name, exceptId) {
    var n = cleanName(name).toLowerCase();
    return (store.profiles || []).some(function (p) {
      return p.id !== exceptId && !p.nameIsKey && p.name.toLowerCase() === n;
    });
  }

  // The configuration shown: the session change if any, else the active profile (spec -03, -05).
  function effectiveConfig(store, session) {
    if (session && session.config) return session.config;
    var s = system(store.activeId);
    if (s) return clone(s.config);
    var p = custom(store, store.activeId);
    return p ? clone(p.config) : null;
  }

  function create(store, name, config) {
    var next = clone(store),
      clean = cleanName(name);
    if (!clean) return { store: store, error: 'nameRequired' };
    var p = make(next, clean, config || cfg([]), false);
    next.profiles.push(p);
    next.activeId = p.id;
    return { store: next, id: p.id, warning: nameTaken(store, clean) ? 'nameDuplicate' : null };
  }
  function duplicate(store, id, name) {
    var s = system(id),
      p = custom(store, id),
      config = s ? s.config || null : p ? p.config : null;
    return create(store, name, config || cfg([]));
  }
  // Saving into a profile keeps the previous version for « Annuler la dernière modification » (spec -08).
  function save(store, id, config) {
    if (isSystem(id)) return { store: store, error: 'systemReadOnly' };
    var next = clone(store),
      p = custom(next, id);
    if (!p) return { store: store, error: 'unknown' };
    p.previous = { config: p.config, revision: p.revision, updatedAt: p.updatedAt };
    p.config = clone(config);
    p.revision++;
    p.updatedAt = new Date().toISOString();
    return { store: next };
  }
  function undo(store, id) {
    var next = clone(store),
      p = custom(next, id);
    if (!p || !p.previous) return { store: store, error: 'nothingToUndo' };
    p.config = p.previous.config;
    p.revision++;
    p.updatedAt = new Date().toISOString();
    p.previous = null;
    return { store: next };
  }
  function rename(store, id, name) {
    var clean = cleanName(name);
    if (!clean) return { store: store, error: 'nameRequired' };
    var next = clone(store),
      p = custom(next, id);
    if (!p) return { store: store, error: 'systemReadOnly' };
    p.name = clean;
    p.nameIsKey = false;
    return { store: next, warning: nameTaken(store, clean, id) ? 'nameDuplicate' : null };
  }
  function activate(store, id) {
    if (!isSystem(id) && !(custom(store, id) && custom(store, id).status === 'ACTIVE'))
      return { store: store, error: 'unknown' };
    var next = clone(store);
    next.activeId = id;
    return { store: next };
  }
  function setDefault(store, id) {
    if (!isSystem(id) && !(custom(store, id) && custom(store, id).status === 'ACTIVE'))
      return { store: store, error: 'unknown' };
    var next = clone(store);
    next.defaultId = id;
    return { store: next };
  }
  // Archive and delete (spec -09): never the active or the default profile without choosing another one first; only an
  // archived profile can be deleted.
  function archive(store, id) {
    if (isSystem(id)) return { store: store, error: 'systemReadOnly' };
    if (store.activeId === id) return { store: store, error: 'activeProfile' };
    if (store.defaultId === id) return { store: store, error: 'defaultProfile' };
    var next = clone(store);
    custom(next, id).status = 'ARCHIVED';
    return { store: next };
  }
  function restore(store, id) {
    var next = clone(store),
      p = custom(next, id);
    if (!p) return { store: store, error: 'unknown' };
    p.status = 'ACTIVE';
    return { store: next };
  }
  function remove(store, id) {
    var p = custom(store, id);
    if (!p) return { store: store, error: 'systemReadOnly' };
    if (p.status !== 'ARCHIVED') return { store: store, error: 'archiveFirst' };
    var next = clone(store);
    next.profiles = next.profiles.filter(function (x) {
      return x.id !== id;
    });
    return { store: next };
  }

  // Export / import (spec -08): the profile alone, versioned, never match data.
  function exportProfile(store, id, appVersion, systemName) {
    var s = system(id),
      p = custom(store, id);
    return {
      format: 'volley-live-coach-profile',
      schemaVersion: 1,
      appVersion: appVersion || null,
      profile: {
        name: s ? systemName : p.name,
        description: p ? p.description : '',
        config: clone(s ? s.config || cfg([]) : p.config),
      },
    };
  }
  function importProfile(store, raw, knownViews) {
    if (!raw || raw.format !== 'volley-live-coach-profile') return { store: store, error: 'importFormat' };
    if (raw.schemaVersion !== 1) return { store: store, error: 'importVersion' };
    var prof = raw.profile || {},
      config = prof.config || {};
    if (typeof config !== 'object' || typeof (config.needs || {}) !== 'object')
      return { store: store, error: 'importFormat' };
    var name = cleanName(prof.name) || 'Import',
      base = name,
      n = 2;
    while (nameTaken(store, name)) name = cleanName(base + ' (' + n++ + ')');
    // Unknown views are kept for later versions and reported.
    var ids = (config.includedManual || []).concat(config.excluded || [], config.order || []),
      unknown = ids.filter(function (v, i) {
        return knownViews.indexOf(v) < 0 && ids.indexOf(v) === i;
      });
    var res = create(store, name, {
      needs: config.needs || {},
      excluded: config.excluded || [],
      includedManual: config.includedManual || [],
      layoutMode: config.layoutMode === 'MANUAL' ? 'MANUAL' : 'AUTO_PRIORITY',
      order: Array.isArray(config.order) ? config.order : null,
    });
    res.unknownViews = unknown;
    res.renamed = name !== base ? name : null;
    return res;
  }

  window.VolleyCoachProfiles = {
    SYSTEM: SYSTEM,
    NAME_MAX: NAME_MAX,
    isSystem: isSystem,
    system: system,
    custom: custom,
    emptyStore: emptyStore,
    normalize: normalize,
    effectiveConfig: effectiveConfig,
    nameTaken: nameTaken,
    create: create,
    duplicate: duplicate,
    save: save,
    undo: undo,
    rename: rename,
    activate: activate,
    setDefault: setDefault,
    archive: archive,
    restore: restore,
    remove: remove,
    exportProfile: exportProfile,
    importProfile: importProfile,
  };
})();
