/* Volley Live Coach UI — profiles of the Coach View: storage, quick selector on the home screen and the « Profils »
   page (activate, duplicate, rename, default, undo, export / import, archive, delete). Model:
   js/coach-profiles-model.js. Spec: docs/specs/UI-COACH-PROFILES.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts,
    R = window.VolleyCoachProfiles;
  if (!P || !R) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content,
    S = window.VolleyDomain.STORAGE,
    KEY = S.coachProfiles,
    SESSION = S.coachSession,
    LEGACY = S.coachViewProfile;

  // ------------------------------------------------------------------ storage
  function readSession() {
    try {
      return JSON.parse(sessionStorage.getItem(SESSION) || 'null');
    } catch (error) {
      return null;
    }
  }
  function writeSession(s) {
    sessionStorage.setItem(SESSION, JSON.stringify(s));
  }
  function write(store) {
    localStorage.setItem(KEY, JSON.stringify(store));
  }
  // The store; a new session of the app starts on the default profile (spec -02, -03).
  function store() {
    var raw = window.VolleyDomain.readStored(KEY, null),
      legacy = raw ? null : window.VolleyDomain.readStored(LEGACY, null),
      st = R.normalize(raw, legacy);
    if (!raw) {
      write(st);
      if (legacy) localStorage.removeItem(LEGACY);
    }
    if (!readSession()) {
      st.activeId = st.defaultId;
      write(st);
      writeSession({ started: true });
    }
    return st;
  }
  function effective() {
    var c = R.effectiveConfig(store(), readSession());
    return c ? Object.assign({ schemaVersion: 1 }, c) : null;
  }
  function profileName(id, st) {
    var s = R.system(id);
    if (s) return t(s.name);
    var p = R.custom(st || store(), id);
    return p ? (p.nameIsKey ? t(p.name) : p.name) : '';
  }
  function activeName() {
    var st = store(),
      session = readSession();
    return profileName(st.activeId, st) + (session && session.config ? ' · ' + t('coachProfiles.sessionTag') : '');
  }
  function apply(res) {
    if (res.error) {
      C.profileMessage = { kind: 'error', text: t('coachProfiles.' + 'err_' + res.error) };
      return false;
    }
    write(res.store);
    C.profileMessage = res.warning ? { kind: 'warning', text: t('coachProfiles.' + 'warn_' + res.warning) } : null;
    return true;
  }
  // Saving from the configurator (spec -05): into the active profile, as a new profile, or for this session only.
  function saveConfig(mode, config, name) {
    var st = store();
    if (mode === 'session') {
      writeSession({ started: true, config: config });
      return true;
    }
    writeSession({ started: true });
    if (mode === 'new')
      return apply(R.create(st, name || t('coachProfiles.newName', { n: st.profiles.length + 1 }), config));
    return apply(R.save(st, st.activeId, config));
  }
  function backToDefault() {
    writeSession({ started: true });
    apply(R.activate(store(), 'system-default'));
  }

  // ------------------------------------------------------------------ quick selector (home screen)
  function selector() {
    var st = store(),
      list = R.SYSTEM.map(function (s) {
        return s.id;
      }).concat(
        st.profiles
          .filter(function (p) {
            return p.status === 'ACTIVE';
          })
          .map(function (p) {
            return p.id;
          })
      );
    return (
      '<div class="cp-select"><button type="button" class="ch-config" data-profile-menu aria-haspopup="true" aria-expanded="' +
      !!C.profileMenuOpen +
      '">▤ ' +
      esc(t('coachProfiles.label', { name: activeName() })) +
      ' ▾</button>' +
      (C.profileMenuOpen
        ? '<div class="cc-more-menu cp-menu" role="menu">' +
          list
            .map(function (id) {
              var on = id === st.activeId;
              return (
                '<button type="button" role="menuitemradio" aria-checked="' +
                on +
                '" data-profile-activate="' +
                id +
                '">' +
                (on ? '✓ ' : '') +
                esc(profileName(id, st)) +
                (R.isSystem(id) ? ' <small>' + esc(t('coachProfiles.systemTag')) + '</small>' : '') +
                '</button>'
              );
            })
            .join('') +
          '<button type="button" role="menuitem" data-profiles-manage>' +
          esc(t('coachProfiles.manage')) +
          '…</button></div>'
        : '') +
      '</div>'
    );
  }

  // ------------------------------------------------------------------ « Profils » page
  function button(attr, id, label, disabled, title) {
    return (
      '<button type="button" ' +
      attr +
      '="' +
      id +
      '"' +
      (disabled ? ' disabled title="' + esc(title || '') + '"' : '') +
      '>' +
      esc(label) +
      '</button>'
    );
  }
  function customRow(p, st) {
    var active = st.activeId === p.id,
      isDefault = st.defaultId === p.id,
      archived = p.status === 'ARCHIVED';
    return (
      '<li class="cp-row' +
      (active ? ' active' : '') +
      '"><span class="cp-dot" style="background:' +
      esc(p.color) +
      '" aria-hidden="true"></span><div class="cp-name">' +
      (C.profileRenaming === p.id
        ? '<input type="text" class="cc-search cp-input" data-profile-name maxlength="' +
          R.NAME_MAX +
          '" value="' +
          esc(profileName(p.id, st)) +
          '" aria-label="' +
          esc(t('coachProfiles.rename')) +
          '">' +
          button('data-profile-rename-ok', p.id, t('coachProfiles.ok'))
        : '<strong>' + esc(profileName(p.id, st)) + '</strong>') +
      '<small>' +
      esc(
        [
          active ? t('coachProfiles.activeTag') : '',
          isDefault ? t('coachProfiles.defaultTag') : '',
          t('coachProfiles.revision', { n: p.revision }),
        ]
          .filter(Boolean)
          .join(' · ')
      ) +
      '</small></div><div class="cp-actions">' +
      (archived
        ? button('data-profile-restore', p.id, t('coachProfiles.restore')) +
          button('data-profile-delete', p.id, t('coachProfiles.delete'))
        : (active ? '' : button('data-profile-activate', p.id, t('coachProfiles.activate'))) +
          button('data-profile-edit', p.id, t('coachProfiles.edit')) +
          button('data-profile-rename', p.id, t('coachProfiles.rename')) +
          button('data-profile-duplicate', p.id, t('coachProfiles.duplicate')) +
          (isDefault ? '' : button('data-profile-default', p.id, t('coachProfiles.setDefault'))) +
          (p.previous ? button('data-profile-undo', p.id, t('coachProfiles.undo')) : '') +
          button('data-profile-export', p.id, t('coachProfiles.export')) +
          button(
            'data-profile-archive',
            p.id,
            t('coachProfiles.archive'),
            active || isDefault,
            t(active ? 'coachProfiles.err_activeProfile' : 'coachProfiles.err_defaultProfile')
          )) +
      '</div></li>'
    );
  }
  function systemRow(s, st) {
    var active = st.activeId === s.id;
    return (
      '<li class="cp-row system' +
      (active ? ' active' : '') +
      '"><span class="cp-dot" aria-hidden="true"></span><div class="cp-name"><strong>' +
      esc(t(s.name)) +
      '</strong><small>' +
      esc(t(s.description) + (st.defaultId === s.id ? ' · ' + t('coachProfiles.defaultTag') : '')) +
      '</small></div><div class="cp-actions">' +
      (active ? '' : button('data-profile-activate', s.id, t('coachProfiles.activate'))) +
      button('data-profile-duplicate', s.id, t('coachProfiles.duplicate')) +
      (st.defaultId === s.id ? '' : button('data-profile-default', s.id, t('coachProfiles.setDefault'))) +
      '</div></li>'
    );
  }
  function renderProfiles() {
    var st = store(),
      mine = st.profiles.filter(function (p) {
        return p.status === 'ACTIVE';
      }),
      archived = st.profiles.filter(function (p) {
        return p.status === 'ARCHIVED';
      }),
      msg = C.profileMessage,
      h =
        '<div class="cc-head"><button type="button" class="at-back" data-profiles-close>‹ ' +
        esc(t('coachHome.title')) +
        '</button><h1 class="coach-title cc-title" tabindex="-1">' +
        esc(t('coachProfiles.title')) +
        '<span class="dot">.</span></h1></div>' +
        (msg ? '<p class="cc-warning cp-message ' + msg.kind + '" role="status">' + esc(msg.text) + '</p>' : '') +
        '<p class="cp-active">' +
        esc(t('coachProfiles.activeNow', { name: activeName() })) +
        '</p><div class="cp-tools"><button type="button" class="cc-save" data-profile-new>' +
        esc(t('coachProfiles.create')) +
        '</button><button type="button" class="ch-config" data-profile-import>' +
        esc(t('coachProfiles.import')) +
        '</button></div><h2 class="ci-section">' +
        esc(t('coachProfiles.mine')) +
        '</h2>' +
        (mine.length
          ? '<ul class="cp-list">' +
            mine
              .map(function (p) {
                return customRow(p, st);
              })
              .join('') +
            '</ul>'
          : '<p class="coach-card ci-none">' + esc(t('coachProfiles.noneYet')) + '</p>') +
        '<h2 class="ci-section">' +
        esc(t('coachProfiles.systemTitle')) +
        '</h2><ul class="cp-list">' +
        R.SYSTEM.map(function (s) {
          return systemRow(s, st);
        }).join('') +
        '</ul>' +
        (archived.length
          ? '<h2 class="ci-section">' +
            esc(t('coachProfiles.archivedTitle')) +
            '</h2><ul class="cp-list">' +
            archived
              .map(function (p) {
                return customRow(p, st);
              })
              .join('') +
            '</ul>'
          : '');
    content.innerHTML = h;
  }

  // ------------------------------------------------------------------ events
  var fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,application/json';
  fileInput.hidden = true;
  fileInput.className = 'cp-file';
  document.body.appendChild(fileInput);
  fileInput.addEventListener('change', function () {
    var file = this.files && this.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var raw;
      try {
        raw = JSON.parse(reader.result);
      } catch (error) {
        raw = null;
      }
      var known = window.VolleyCoachConfig.VIEWS.map(function (v) {
          return v.id;
        }),
        res = R.importProfile(store(), raw, known);
      if (apply(res)) {
        var notes = [t('coachProfiles.imported')];
        if (res.renamed) notes.push(t('coachProfiles.importRenamed', { name: res.renamed }));
        if (res.unknownViews && res.unknownViews.length)
          notes.push(t('coachProfiles.importUnknown', { list: res.unknownViews.join(', ') }));
        C.profileMessage = { kind: 'info', text: notes.join(' ') };
      }
      P.render();
    };
    reader.readAsText(file);
  });
  function download(name, data) {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
  }
  // Returns 'render', 'render-top', 'render-keep' or false, like the configurator.
  function handleClick(b) {
    var d = b.dataset,
      st;
    if (d.profileMenu !== undefined) {
      C.profileMenuOpen = !C.profileMenuOpen;
      return 'render-keep';
    }
    if (d.profileActivate) {
      C.profileMenuOpen = false;
      writeSession({ started: true });
      apply(R.activate(store(), d.profileActivate));
      return 'render-keep';
    }
    if (d.profilesManage !== undefined) {
      C.profileMenuOpen = false;
      C.profileMessage = null;
      C.profileRenaming = null;
      C.view = 'profiles';
      return 'render';
    }
    if (C.view !== 'profiles') return false;
    st = store();
    if (d.profilesClose !== undefined) {
      C.view = 'home';
      return 'render-top';
    }
    if (d.profileNew !== undefined) {
      if (apply(R.create(st, t('coachProfiles.newName', { n: st.profiles.length + 1 }), null))) {
        writeSession({ started: true });
        C.configDraft = null;
        C.configStep = 1;
        C.view = 'config';
      }
      return 'render-top';
    }
    if (d.profileImport !== undefined) {
      fileInput.value = '';
      fileInput.click();
      return 'render-keep';
    }
    if (d.profileEdit) {
      writeSession({ started: true });
      apply(R.activate(st, d.profileEdit));
      C.configDraft = null;
      C.configStep = 1;
      C.view = 'config';
      return 'render-top';
    }
    if (d.profileDuplicate) {
      apply(
        R.duplicate(st, d.profileDuplicate, t('coachProfiles.copyOf', { name: profileName(d.profileDuplicate, st) }))
      );
      return 'render-keep';
    }
    if (d.profileRename) {
      C.profileRenaming = d.profileRename;
      return 'render-keep';
    }
    if (d.profileRenameOk) {
      var input = content.querySelector('[data-profile-name]');
      if (apply(R.rename(st, d.profileRenameOk, input ? input.value : ''))) C.profileRenaming = null;
      return 'render-keep';
    }
    if (d.profileDefault) {
      apply(R.setDefault(st, d.profileDefault));
      return 'render-keep';
    }
    if (d.profileUndo) {
      apply(R.undo(st, d.profileUndo));
      return 'render-keep';
    }
    if (d.profileExport) {
      var data = R.exportProfile(
        st,
        d.profileExport,
        window.VolleyAppVersion || null,
        profileName(d.profileExport, st)
      );
      download('volleylive-profil-' + profileName(d.profileExport, st).replace(/[^\w-]+/g, '_') + '.json', data);
      return true;
    }
    if (d.profileArchive) {
      apply(R.archive(st, d.profileArchive));
      return 'render-keep';
    }
    if (d.profileRestore) {
      apply(R.restore(st, d.profileRestore));
      return 'render-keep';
    }
    if (d.profileDelete) {
      if (window.confirm(t('coachProfiles.confirmDelete', { name: profileName(d.profileDelete, st) })))
        apply(R.remove(st, d.profileDelete));
      return 'render-keep';
    }
    return false;
  }

  P.profiles = {
    store: store,
    effective: effective,
    activeName: activeName,
    isSystemActive: function () {
      return R.isSystem(store().activeId);
    },
    saveConfig: saveConfig,
    backToDefault: backToDefault,
    selector: selector,
  };
  P.renderProfiles = renderProfiles;
  P.profilesClick = handleClick;
})();
