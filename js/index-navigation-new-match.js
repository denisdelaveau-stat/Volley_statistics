/* Spec: docs/specs/UI-WIZARD.md, UI-HOME, SYS-DATA. */
(function () {
  var KE = window.VolleyDomain.STORAGE.captureEvents,
    KD = window.VolleyDomain.STORAGE.captureChartData,
    KM = window.VolleyDomain.STORAGE.captureMatch,
    STAGE = window.VolleyDomain.STORAGE.captureStage;
  var LIBK = window.VolleyDomain.STORAGE.teamLibrary,
    SETK = window.VolleyDomain.STORAGE.settings;
  var $ = function (id) {
      return document.getElementById(id);
    },
    home = $('homeScreen'),
    setupCaptureScreen = $('setupCaptureScreen'),
    insightsScreen = $('insightsScreen'),
    matchHubScreen = $('matchHubScreen'),
    matchLibraryScreen = $('matchLibraryScreen'),
    setup = $('setupScreen'),
    teams = $('teamsScreen'),
    settings = $('settingsScreen');
  var esc = window.VolleyDom.esc;
  var i18n = window.VolleyI18n;
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  // The stored title stays « Team_vs_Opponent_YYYY-MM-DD »: other screens split it on « _vs_ » (passe 1.0, S13).
  function defName(team, opp) {
    return (team || 'Team_A') + '_vs_' + (opp || 'Opponent') + '_' + today();
  }
  // What the scorer reads in the field while the name is automatic: « Antibes U18 – Nice · 23 déc. 2026 ».
  function shownName() {
    if (!S.nameAuto) return S.name;
    var day = new Date().toLocaleDateString(i18n.lang ? i18n.lang() : 'fr', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return (S.teamName || '') + ' – ' + (S.opp.trim() || '…') + ' · ' + day;
  }
  // The title to keep: the automatic one until the scorer types a name of their own.
  function readName() {
    if (S.nameAuto) return defName(S.teamName, S.opp);
    return (($('suName') && $('suName').value) || S.name || defName(S.teamName, S.opp)).trim();
  }
  function fileName(n) {
    return (
      String(n || 'match')
        .trim()
        .replace(/[\\/:*?"<>|]+/g, '')
        .replace(/\s+/g, '_')
        .slice(0, 80) + '.json'
    );
  }
  function libGet() {
    var l = window.VolleyDomain.readStored(LIBK, {});
    return { team: l.team || {}, lineup: l.lineup || {}, rot: l.rot || {} };
  }
  function libPut(l) {
    localStorage.setItem(LIBK, JSON.stringify(l));
  }
  function settingsGet() {
    return { setsToWin: window.VolleyDomain.readStored(SETK, {}).setsToWin === 2 ? 2 : 3 };
  }
  function settingsPut(x) {
    localStorage.setItem(SETK, JSON.stringify(x));
  }
  function hideAll() {
    home.hidden = true;
    setupCaptureScreen.hidden = true;
    insightsScreen.hidden = true;
    matchHubScreen.hidden = true;
    matchLibraryScreen.hidden = true;
    setup.hidden = true;
    teams.hidden = true;
    settings.hidden = true;
  }
  function show(el) {
    hideAll();
    el.hidden = false;
    el.scrollTop = 0;
  }
  function roleClass(pos) {
    return 'role-' + (pos || '');
  }
  // Displayed role codes (UI-PLAYER-CARD-20): wizard, roster and Teams.
  var PLAB = {
    setter: window.VolleyPlayerUI.roleShort('setter'),
    oh: window.VolleyPlayerUI.roleShort('oh'),
    mb: window.VolleyPlayerUI.roleShort('mb'),
    opp: window.VolleyPlayerUI.roleShort('opp'),
    libero: window.VolleyPlayerUI.roleShort('libero'),
  };
  function teamRows(name, d) {
    var out = [];
    ((d && d.roster) || []).forEach(function (n) {
      var i = (d.info && d.info[n]) || {};
      out.push({ number: +n, name: i.name || '', pos: i.pos || i.position || '' });
    });
    return out;
  }
  function teamNames() {
    return Object.keys(libGet().team).sort(function (a, b) {
      return a.localeCompare(b);
    });
  }
  function buildMatchFile() {
    var read = window.VolleyDomain.readStored,
      m = read(KM, null),
      e = read(KE, []),
      d = read(KD, []);
    var p = d.length ? d[d.length - 1] : { a: 0, b: 0 };
    return {
      format: 'volley-live-capture',
      version: 1,
      savedAt: new Date().toISOString(),
      match: m,
      score: { team1: p.a || 0, team2: p.b || 0 },
      events: e,
      chartData: d,
      timeouts: window.VolleyDomain.timeouts.read(m && m.id),
    };
  }
  function saveJson() {
    var f = buildMatchFile(),
      name = fileName((f.match && f.match.name) || defName());
    var txt = JSON.stringify(f, null, 2),
      blob = new Blob([txt], { type: 'application/json' });
    try {
      var file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
        navigator.share({ files: [file], title: name }).catch(function () {});
        return name;
      }
    } catch (x) {
      // Web Share unavailable or refused: fall back to the download below.
    }
    var u = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = u;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(u);
    }, 1500);
    return name;
  }
  var sj = $('captureSaveJson');
  if (sj)
    sj.addEventListener('click', function () {
      var n = saveJson();
      $('fileStatus').textContent = i18n.t('common.savedFile', { name: n });
    });
  function updateHome() {
    var read = window.VolleyDomain.readStored,
      ev = read(KE, []),
      dt = read(KD, []),
      match = read(KM, null);
    var c = $('homeContinue'),
      info = $('homeContinueInfo');
    c.disabled = !match;
    c.hidden = !match; // no match in progress: the card is not shown (passe 1.0, S22)
    if (!match) {
      info.textContent = i18n.t('hub.noSavedMatch');
      return;
    }
    var p = dt.length ? dt[dt.length - 1] : { a: 0, b: 0 };
    info.textContent =
      (match.name ? match.name + ' · ' : '') +
      (match.team.name || i18n.t('common.teamA')) +
      ' vs ' +
      (match.opponent.name || i18n.t('common.teamB')) +
      ' · ' +
      i18n.t('common.setN', { set: match.currentSet || 1 }) +
      ' · ' +
      i18n.t('common.eventsCount', { count: ev.length }) +
      ' · ' +
      (p.a || 0) +
      ':' +
      (p.b || 0);
  }
  $('homeContinue').addEventListener('click', function () {
    if (!this.disabled) {
      hideAll();
      window.scrollTo(0, 0);
    }
  });
  $('homeSetupCapture').addEventListener('click', function () {
    show(setupCaptureScreen);
    $('setupCaptureBack').focus();
  });
  $('setupCaptureBack').addEventListener('click', function () {
    show(home);
    $('homeSetupCapture').focus();
  });
  $('homeInsights').addEventListener('click', function () {
    show(insightsScreen);
    $('insightsBack').focus();
  });
  $('insightsBack').addEventListener('click', function () {
    show(home);
    $('homeInsights').focus();
  });
  $('setupMatchCapture').addEventListener('click', function () {
    show(matchHubScreen);
    if (window.VolleyMatchHub) window.VolleyMatchHub.refresh();
    $('matchHubBack').focus();
  });
  $('matchHubBack').addEventListener('click', function () {
    show(setupCaptureScreen);
    $('setupMatchCapture').focus();
  });

  // Shared shell helpers consumed by team-management.js and settings.js.
  window.VolleyShell = {
    $: $,
    esc: esc,
    libGet: libGet,
    libPut: libPut,
    settingsGet: settingsGet,
    settingsPut: settingsPut,
    show: show,
    updateHome: updateHome,
    // Saves the active match as a JSON file (also used by the Match Hub).
    saveMatchJson: saveJson,
    teamRows: teamRows,
    PLAB: PLAB,
    screens: { home: home, setupCaptureScreen: setupCaptureScreen, teams: teams, settings: settings },
  };

  // ---------- NEW MATCH ----------
  var S = {
    step: 0,
    teamKey: '',
    teamName: '',
    opp: '',
    name: '',
    nameAuto: true,
    mode: 'local',
    roster: [],
    sort: 'number',
    setterZone: 'p1',
    assign: {},
    first: null,
    pickerRole: null,
    planned: { list: null, chosen: null, picking: false }, // the planned match (P1, js/planned-match.js)
  };
  var ROLE_KEYS = ['setter', 'oh1', 'mb1', 'opp', 'oh2', 'mb2', 'libero'],
    ROLE_POS = { setter: 'setter', oh1: 'oh', oh2: 'oh', mb1: 'mb', mb2: 'mb', opp: 'opp', libero: 'libero' },
    ROLE_LABEL = {
      setter: i18n.t('wizard.roleSetter'),
      oh1: PLAB.oh + ' 1',
      mb1: PLAB.mb + ' 1',
      opp: PLAB.opp,
      oh2: PLAB.oh + ' 2',
      mb2: PLAB.mb + ' 2',
      libero: i18n.t('wizard.roleLibero'),
    };
  var COURT = ['p4', 'p3', 'p2', 'p5', 'p6', 'p1'];
  function loadSetupTeam(key) {
    var d = libGet().team[key];
    S.teamKey = key;
    S.teamName = d ? d.team || key : '';
    S.roster = d
      ? teamRows(key, d).map(function (r) {
          return { number: r.number, name: r.name, pos: r.pos, present: true, focus: true };
        })
      : [];
    S.assign = {};
    S.pickerRole = null;
    S.nameAuto = true;
    S.name = defName(S.teamName, S.opp);
    S.planned = { list: null, chosen: null, picking: false };
    loadPlanned();
  }
  // The planned matches of the team (signed-in member of a club): the one of today is chosen when no opponent is typed.
  function loadPlanned() {
    var pm = window.VolleyPlannedMatch,
      opened = S,
      team = S.teamName;
    if (!pm || !team) return;
    pm.load(team).then(function (list) {
      if (opened !== S || S.teamName !== team || !list) return;
      S.planned.list = list;
      var shown = S.step === 0 && $('suTeamSelect');
      if (shown) keepTyped();
      var today = pm.ofDay(list, Date.now());
      if (today && !S.opp.trim()) choosePlanned(today);
      if (shown) redrawTyped();
    });
  }
  // An answer of the server draws the screen again while the person types: the field keeps its focus and its cursor.
  function redrawTyped() {
    var el = document.activeElement,
      id = el && $('suBody').contains(el) ? el.id : '',
      from = id && el.selectionStart,
      to = id && el.selectionEnd,
      typed = id && el.value;
    if (!(id === 'suOpp' && S.planned.chosen)) keepTyped();
    renderSetup();
    el = id && $(id);
    if (!el) return;
    if (id === 'suOpp' && !S.planned.chosen) el.value = typed; // with the space being typed at its end
    el.focus();
    if (typeof from === 'number' && el.setSelectionRange) el.setSelectionRange(from, to);
  }
  function keepTyped() {
    S.opp = (($('suOpp') && $('suOpp').value) || S.opp).trim();
    S.name = readName();
  }
  function choosePlanned(p) {
    S.planned.chosen = p;
    S.planned.picking = false;
    S.opp = p ? p.opponent : '';
    if (S.nameAuto) S.name = defName(S.teamName, S.opp);
  }
  function plannedCard() {
    var pm = window.VolleyPlannedMatch;
    return pm ? pm.cardHtml(S.planned, Date.now(), i18n.t, esc, i18n.lang && i18n.lang()) : '';
  }
  function compatible(role) {
    var pos = ROLE_POS[role];
    return S.roster.filter(function (r) {
      return r.present && r.pos === pos;
    });
  }
  function player(n) {
    for (var i = 0; i < S.roster.length; i++) if (S.roster[i].number === n) return S.roster[i];
    return null;
  }
  function clearInvalidAssignments() {
    var used = {};
    ROLE_KEYS.forEach(function (k) {
      var n = S.assign[k],
        ok =
          n &&
          compatible(k).some(function (r) {
            return r.number === n;
          }) &&
          !used[n];
      if (ok) used[n] = 1;
      else S.assign[k] = null;
    });
  }
  function rosterError() {
    var present = S.roster.filter(function (r) {
      return r.present;
    });
    if (present.length < 7) return i18n.t('wizard.errorMinPlayers');
    var need = { setter: 1, oh: 2, mb: 2, opp: 1, libero: 1 },
      missing = [];
    Object.keys(need).forEach(function (pos) {
      var count = present.filter(function (r) {
        return r.pos === pos;
      }).length;
      if (count < need[pos]) missing.push((PLAB[pos] || pos) + ' × ' + need[pos]);
    });
    return missing.length ? i18n.t('wizard.errorMissingPositions', { list: missing.join(', ') }) : '';
  }
  function lineupError() {
    var missing = ROLE_KEYS.filter(function (k) {
      return !S.assign[k];
    });
    return missing.length
      ? i18n.t('wizard.errorMissingRoles', {
          list: missing
            .map(function (k) {
              return ROLE_LABEL[k];
            })
            .join(', '),
        })
      : '';
  }
  function rotation() {
    var z = +S.setterZone.slice(1),
      seq = ['setter', 'oh1', 'mb1', 'opp', 'oh2', 'mb2'],
      r = {},
      by = {};
    seq.forEach(function (k, i) {
      var zone = 'p' + (((z - 1 + i) % 6) + 1);
      r[zone] = S.assign[k] || null;
      by[zone] = k;
    });
    return { numbers: r, roles: by };
  }
  function sortedRoster() {
    var order = { setter: 0, oh: 1, mb: 2, opp: 3, libero: 4 };
    return S.roster.slice().sort(function (a, b) {
      if (S.sort === 'name') return (a.name || '').localeCompare(b.name || '') || a.number - b.number;
      if (S.sort === 'position') return order[a.pos] - order[b.pos] || a.number - b.number;
      return a.number - b.number;
    });
  }
  function rosterCard(r) {
    var i = S.roster.indexOf(r);
    return (
      '<article class="roster-player ' +
      roleClass(r.pos) +
      (r.present ? '' : ' absent') +
      '"><div class="roster-ball">' +
      r.number +
      '</div><div class="roster-player-name">' +
      esc(r.name) +
      '</div><div class="roster-player-role">' +
      (PLAB[r.pos] || '') +
      '</div><div class="roster-checks"><label><input type="checkbox" data-present="' +
      i +
      '"' +
      (r.present ? ' checked' : '') +
      '> ' +
      esc(i18n.t('wizard.present')) +
      '</label></div></article>'
    );
  }
  function rotationSlot(zone, role, n) {
    var q = player(n),
      filled = !!q,
      pos = filled ? q.pos : ROLE_POS[role],
      cls =
        'rotation-slot ' +
        (filled ? roleClass(pos) + ' filled' : role === 'setter' ? 'role-setter setter-empty' : 'empty');
    return (
      '<button type="button" class="' +
      cls +
      '" data-rotation-role="' +
      role +
      '" aria-label="' +
      esc(
        filled ? i18n.t('wizard.editNamed', { name: q.name }) : i18n.t('wizard.selectRole', { role: ROLE_LABEL[role] })
      ) +
      '"><span class="rotation-circle">' +
      (filled ? n : '&nbsp;') +
      '</span><span class="rotation-slot-name">' +
      (filled ? esc(q.name) : '&nbsp;') +
      '</span><span class="rotation-slot-role">' +
      esc(ROLE_LABEL[role]) +
      '</span></button>'
    );
  }
  function playerPicker(role) {
    var choices = compatible(role),
      h =
        '<div class="rotation-picker"><div class="rotation-picker-head"><span>' +
        esc(i18n.t('wizard.selectRole', { role: ROLE_LABEL[role] })) +
        '</span><button type="button" class="rotation-picker-close" data-close-picker aria-label="' +
        esc(i18n.t('common.close')) +
        '">×</button></div><div class="rotation-picker-grid">';
    choices.forEach(function (r) {
      var inUse = Object.keys(S.assign).some(function (k) {
        return k !== role && S.assign[k] === r.number;
      });
      h +=
        '<button type="button" class="' +
        roleClass(r.pos) +
        (S.assign[role] === r.number ? ' selected' : '') +
        '" data-lineup-player="' +
        r.number +
        '"' +
        (inUse ? ' disabled' : '') +
        '>#' +
        r.number +
        '<small>' +
        esc(r.name) +
        '</small></button>';
    });
    return h + '</div></div>';
  }
  // One identifier per device, kept for ever: the server keys the single writer of a match on it (SYS-SYNC §S12.6).
  function deviceId() {
    var k = window.VolleyDomain.STORAGE.deviceId,
      id = localStorage.getItem(k);
    if (!id) {
      id = 'dev-' + window.crypto.randomUUID();
      localStorage.setItem(k, id);
    }
    return id;
  }
  function accountIn() {
    return !!(window.VolleyAccount && window.VolleyAccount.signedIn());
  }
  // Storage quota of the club (migration 015, UI-WIZARD-13): matches on the server and the quota, read once when the
  // screen opens. Unknown (offline, older server without club_storage): nothing is shown and nothing is blocked; the
  // server still refuses a match beyond the quota.
  var QUOTA_WARN = 0.8;
  function quotaFull() {
    return !!(S.storage && S.storage.used >= S.storage.quota);
  }
  function loadStorage() {
    var acc = window.VolleyAccount;
    if (!acc || !acc.configured() || !acc.signedIn() || !acc.client) return;
    var opened = S;
    acc
      .activeClubId()
      .then(function (clubId) {
        var c = clubId && acc.client();
        return c ? c.rpc('club_storage', { p_club: clubId }) : null;
      })
      .then(function (r) {
        var d = r && !r.error && r.data;
        if (opened !== S || !d || !(+d.quota > 0)) return;
        S.storage = { used: +d.used || 0, quota: +d.quota };
        if (quotaFull()) S.mode = 'local';
        if ($('suCapture') && quotaBlock()) redrawTyped();
      })
      .catch(function () {
        /* unknown: nothing shown, the server keeps the last word */
      });
  }
  // « Partage du match » (UI-WIZARD-17, js/supporter-live.js): for a match of the personal space, on the server.
  function live() {
    return S.live && S.mode === 'synchronized' && accountIn() && !quotaFull() ? S.live : null;
  }
  function loadLive() {
    var opened = S;
    if (!window.VolleySupporterLive) return;
    window.VolleySupporterLive.teams().then(function (list) {
      // Nothing to choose: only a person (no role in a club) is told how to share a live; the staff keeps its screen.
      if (opened !== S || !list || (!list.length && !personRole())) return;
      S.live = { teams: list, on: false, teamId: '' };
      // Added to the screen without drawing it again: the name of the opponent may be under way.
      if ($('suCapture') && live())
        $('suCapture').insertAdjacentHTML('afterend', window.VolleySupporterLive.card(S.live));
    });
  }
  function matchReady() {
    return !!(S.teamKey && S.opp.trim() && (!live() || !S.live.on || S.live.teamId));
  }
  function quotaBlock() {
    var st = S.storage;
    if (!st || st.used < st.quota * QUOTA_WARN) return '';
    var full = quotaFull(),
      pct = Math.min(100, Math.round((st.used / st.quota) * 100)),
      vals = { used: st.used, quota: st.quota };
    return (
      '<div class="su-quota' +
      (full ? ' full' : '') +
      '" role="status"><div class="su-quota-bar"><div class="su-quota-fill" style="width:' +
      pct +
      '%"></div></div><div class="su-quota-text">' +
      esc(i18n.t(full ? 'wizard.quotaFull' : 'wizard.quotaWarn', vals)) +
      '</div>' +
      (full ? '<div class="su-quota-help">' + esc(i18n.t('wizard.quotaFullHelp')) + '</div>' : '') +
      '</div>'
    );
  }
  // Mock-up A: two buttons on the first screen. Hidden when the synchronization is not configured on this device.
  function captureCard() {
    var acc = window.VolleyAccount;
    if (!acc || !acc.configured()) return '';
    var full = quotaFull(),
      signed = acc.signedIn(),
      sync = S.mode === 'synchronized' && signed && !full;
    return (
      '<div class="su-card" id="suCapture"><label class="field-label">' +
      esc(i18n.t('wizard.capture')) +
      '</label><div class="su-format"><button type="button" class="su-btn' +
      (sync ? ' sel' : '') +
      '" data-capture-mode="synchronized" aria-pressed="' +
      (sync ? 'true' : 'false') +
      '"' +
      (signed && !full ? '' : ' disabled') +
      '>' +
      esc(i18n.t('wizard.captureSync')) +
      '<small>' +
      esc(i18n.t(full ? 'wizard.quotaReached' : 'wizard.captureSyncDetail')) +
      '</small></button><button type="button" class="su-btn' +
      (sync ? '' : ' sel') +
      '" data-capture-mode="local" aria-pressed="' +
      (sync ? 'false' : 'true') +
      '">' +
      esc(i18n.t('wizard.captureLocal')) +
      '<small>' +
      esc(i18n.t('wizard.captureLocalDetail')) +
      '</small></button></div>' +
      quotaBlock() +
      '<div class="su-hint">' +
      esc(
        signed
          ? (sync ? i18n.t('wizard.captureDestination') + ' · ' : '') + i18n.t('wizard.captureFixed')
          : i18n.t('wizard.captureNeedAccount')
      ) +
      '</div></div>'
    );
  }
  // Entry modes (docs/specs/UI-WIZARD.md, mock-up B): the first screen chooses what will be entered and the match
  // format; SCORE and PLAYER then skip the presence and rotation steps (steps 3 and 4 below).
  var ENTRY_ICON = { SCORE: '🔢', PLAYER: '👤', FULL: '🏐' },
    ENTRY_LABEL = { SCORE: 'wizard.entrySCORE', PLAYER: 'wizard.entryPLAYER', FULL: 'wizard.entryFULL' },
    ENTRY_DETAIL = {
      SCORE: 'wizard.entrySCOREDetail',
      PLAYER: 'wizard.entryPLAYERDetail',
      FULL: 'wizard.entryFULLDetail',
    };
  // A person (a signed-in account with no staff role, js/role-account.js) enters a score or one player; the whole match
  // (presence, rotation, every action) is for the staff of a club.
  function personRole() {
    return !!(window.VolleyRole && window.VolleyRole.current() === 'person');
  }
  function entryModes() {
    return personRole() ? ['SCORE', 'PLAYER'] : ['SCORE', 'PLAYER', 'FULL'];
  }
  function entryHtml() {
    return (
      '<div class="su-card su-entry" role="radiogroup" aria-label="' +
      esc(i18n.t('wizard.entryTitle')) +
      '">' +
      entryModes()
        .map(function (m) {
          var on = S.entry === m;
          return (
            '<button type="button" class="su-btn su-entry-mode' +
            (on ? ' sel' : '') +
            '" data-entry-mode="' +
            m +
            '" role="radio" aria-checked="' +
            (on ? 'true' : 'false') +
            '"><i aria-hidden="true">' +
            ENTRY_ICON[m] +
            '</i><span><b>' +
            esc(i18n.t(ENTRY_LABEL[m])) +
            '</b><small>' +
            esc(i18n.t(ENTRY_DETAIL[m])) +
            '</small></span></button>'
          );
        })
        .join('') +
      '</div><div class="su-card" id="suFormat"><label class="field-label">' +
      esc(i18n.t('wizard.format')) +
      '</label><div class="su-format">' +
      [2, 3]
        .map(function (n) {
          var on = S.setsToWin === n;
          return (
            '<button type="button" class="su-btn' +
            (on ? ' sel' : '') +
            '" data-sets-to-win="' +
            n +
            '" aria-pressed="' +
            (on ? 'true' : 'false') +
            '">' +
            esc(i18n.t('wizard.setsToWin', { n: n })) +
            '<small>' +
            esc(i18n.t('wizard.bestOf', { n: n * 2 - 1 })) +
            '</small></button>'
          );
        })
        .join('') +
      '</div></div>'
    );
  }
  function firstCard() {
    return (
      '<div class="su-card first-rally-card"><label class="field-label">' +
      esc(i18n.t('wizard.startsIn', { team: S.teamName })) +
      '</label><div class="su-grid su-slots"><button type="button" class="su-btn' +
      (S.first === 'service' ? ' sel' : '') +
      '" data-first="service">' +
      esc(i18n.t('wizard.service')) +
      '</button><button type="button" class="su-btn' +
      (S.first === 'reception' ? ' sel' : '') +
      '" data-first="reception">' +
      esc(i18n.t('wizard.reception')) +
      '</button></div></div>'
    );
  }
  function focusHtml() {
    var h =
      '<div class="su-card"><label class="field-label">' +
      esc(i18n.t('wizard.focusWho')) +
      '</label><div class="su-focus-list">' +
      sortedRoster()
        .map(function (r) {
          var on = String(S.focus) === String(r.number);
          return (
            '<button type="button" class="su-btn' +
            (on ? ' sel' : '') +
            '" data-focus-player="' +
            esc(r.number) +
            '" aria-pressed="' +
            (on ? 'true' : 'false') +
            '"><b>' +
            esc(r.number) +
            '</b> ' +
            esc(r.name || '') +
            '</button>'
          );
        })
        .join('') +
      '</div></div><div class="su-card"><label class="field-label">' +
      esc(i18n.t('wizard.focusZone')) +
      '</label><div class="su-grid su-zones">';
    ['p4', 'p3', 'p2', 'p5', 'p6', 'p1'].forEach(function (z) {
      var on = S.focusZone === z;
      h +=
        '<button type="button" class="su-btn' +
        (on ? ' sel' : '') +
        '" data-focus-zone="' +
        z +
        '" aria-pressed="' +
        (on ? 'true' : 'false') +
        '">' +
        z.toUpperCase() +
        '</button>';
    });
    return h + '</div><div class="su-hint">' + esc(i18n.t('wizard.focusZoneHint')) + '</div></div>' + firstCard();
  }
  function entryReminder() {
    return (
      i18n.t('wizard.entryReminder', { mode: i18n.t(ENTRY_LABEL[S.entry]) }) +
      ' · ' +
      i18n.t('wizard.setsToWin', { n: S.setsToWin })
    );
  }
  // Step indicator, shown from the choice of the mode (passe 1.0, S17): COMPLET has four steps, SCORE and JOUEUR three.
  function renderSteps(steps) {
    var list =
      S.entry === 'FULL'
        ? [
            [-1, 'wizard.stepMode'],
            [0, 'wizard.stepMatch'],
            [1, 'wizard.stepTeam'],
            [2, 'wizard.stepRotation'],
          ]
        : [
            [-1, 'wizard.stepMode'],
            [0, 'wizard.stepMatch'],
            [S.entry === 'SCORE' ? 3 : 4, 'wizard.stepStart'],
          ];
    steps.innerHTML = list
      .map(function (s, i) {
        return (
          '<span id="suS' +
          i +
          '"' +
          (s[0] === S.step ? ' class="on" aria-current="step"' : '') +
          '>' +
          (i + 1) +
          ' ' +
          esc(i18n.t(s[1])) +
          '</span>'
        );
      })
      .join('');
  }
  function renderSetup() {
    var names = teamNames(),
      body = $('suBody'),
      msg = $('suMsg'),
      next = $('suNext'),
      steps = document.querySelector('.su-steps');
    setup.setAttribute('data-setup-step', String(S.step));
    renderSteps(steps);
    msg.textContent = '';
    next.hidden = false;
    next.disabled = false;
    if (S.step === -1) {
      $('suTitle').textContent = i18n.t('wizard.entryTitle');
      $('suSub').textContent = i18n.t('wizard.entrySub');
      body.innerHTML = entryHtml();
      next.textContent = i18n.t('wizard.next');
      return;
    }
    if (S.step === 3 || S.step === 4) {
      $('suTitle').textContent = i18n.t(S.step === 3 ? 'wizard.scoreTitle' : 'wizard.focusTitle');
      $('suSub').textContent = entryReminder();
      body.innerHTML = S.step === 3 ? firstCard() : focusHtml();
      next.textContent = i18n.t('wizard.start');
      next.disabled = !S.first || (S.step === 4 && S.focus == null);
      return;
    }
    if (S.step === 0) {
      $('suTitle').textContent = i18n.t('wizard.chooseTeam');
      $('suSub').textContent = entryReminder();
      var opts =
        '<option value="">' +
        esc(i18n.t('wizard.chooseTeamOption')) +
        '</option>' +
        names
          .map(function (n) {
            return '<option value="' + esc(n) + '"' + (S.teamKey === n ? ' selected' : '') + '>' + esc(n) + '</option>';
          })
          .join('');
      var h =
        '<div class="setup-intro"><div class="su-card"><div class="setup-intro-title">' +
        esc(i18n.t('wizard.teamLabel')) +
        '</div><select id="suTeamSelect" class="su-select"' +
        (names.length ? '' : ' disabled') +
        '>' +
        opts +
        '</select>' +
        (names.length
          ? ''
          : '<div class="su-hint">' +
            esc(i18n.t('wizard.noTeam')) +
            '</div><button type="button" class="add-player" id="suOpenTeams">' +
            esc(i18n.t('wizard.openTeams')) +
            '</button>') +
        '</div>';
      if (S.teamKey)
        h +=
          plannedCard() +
          '<div class="su-card"><label class="field-label" for="suOpp">' +
          esc(i18n.t('wizard.opponent')) +
          '</label><input type="text" id="suOpp" autocomplete="off" placeholder="' +
          esc(i18n.t('wizard.opponent')) +
          '" value="' +
          esc(S.opp) +
          '"><label class="field-label" for="suName">' +
          esc(i18n.t('wizard.matchName')) +
          '</label><input type="text" id="suName" value="' +
          esc(shownName()) +
          '"><div class="su-hint">' +
          esc(i18n.t('wizard.matchNameHint')) +
          '</div></div>' +
          captureCard() +
          (live() ? window.VolleySupporterLive.card(S.live) : '');
      body.innerHTML = h + '</div>';
      next.textContent = i18n.t('wizard.next'); // SUIVANT at every step but the last (passe 1.0, S16)
      next.disabled = !matchReady();
      return;
    }
    if (S.step === 1) {
      $('suTitle').textContent = i18n.t('wizard.selectPlayersTitle');
      $('suSub').textContent = i18n.t('wizard.selectPlayersSub');
      var err = rosterError();
      h =
        '<div class="su-card"><div class="roster-toolbar"><label class="field-label" for="rosterSort">' +
        esc(i18n.t('wizard.sortBy')) +
        '</label><select id="rosterSort" class="su-select"><option value="number"' +
        (S.sort === 'number' ? ' selected' : '') +
        '>' +
        esc(i18n.t('wizard.sortNumber')) +
        '</option><option value="position"' +
        (S.sort === 'position' ? ' selected' : '') +
        '>' +
        esc(i18n.t('teams.position')) +
        '</option><option value="name"' +
        (S.sort === 'name' ? ' selected' : '') +
        '>' +
        esc(i18n.t('teams.playerName')) +
        '</option></select></div><div class="roster-court"><div class="roster-grid">';
      sortedRoster().forEach(function (r) {
        h += rosterCard(r);
      });
      h += '</div></div></div>';
      body.innerHTML = h;
      next.textContent = i18n.t('wizard.next');
      next.disabled = !!err;
      if (err) msg.textContent = err;
      return;
    }
    $('suTitle').textContent = i18n.t('wizard.rotationTitle');
    $('suSub').textContent = i18n.t('wizard.rotationSub');
    clearInvalidAssignments();
    var rr = rotation(),
      rotationNumber = +S.setterZone.slice(1);
    h =
      '<section class="rotation-setup"><div class="setup-rotation-tabs" role="tablist" aria-label="' +
      esc(i18n.t('wizard.setterZoneLabel')) +
      '">';
    for (var z = 1; z <= 6; z++)
      h +=
        '<button type="button" data-setter-zone="p' +
        z +
        '" class="' +
        (S.setterZone === 'p' + z ? 'active' : '') +
        '" role="tab" aria-selected="' +
        (S.setterZone === 'p' + z ? 'true' : 'false') +
        '">P' +
        z +
        '</button>';
    h +=
      '</div><div class="rotation-board"><div class="rotation-board-head"><strong>' +
      esc(i18n.t('wizard.currentLineup')) +
      '</strong><span class="rotation-badge">' +
      esc(i18n.t('wizard.rotationN', { n: rotationNumber })) +
      '</span></div><div class="setup-orange-court"><div class="setup-rotation-grid">';
    COURT.forEach(function (zone) {
      h += rotationSlot(zone, rr.roles[zone], rr.numbers[zone]);
    });
    h += '</div></div>';
    if (S.pickerRole && S.pickerRole !== 'libero') h += playerPicker(S.pickerRole);
    var liberoPlayer = player(S.assign.libero),
      liberoName = (liberoPlayer && liberoPlayer.name) || '';
    h +=
      '<div class="libero-setup"><button type="button" class="libero-picker-button libero-seat role-libero' +
      (S.assign.libero ? ' selected' : ' empty') +
      '" data-rotation-role="libero" aria-label="' +
      esc(i18n.t(S.assign.libero ? 'wizard.editLibero' : 'wizard.selectLibero')) +
      '"><span class="libero-bench"><span class="libero-circle">' +
      (S.assign.libero ? S.assign.libero : 'L') +
      '</span></span><span class="libero-seat-name">' +
      (S.assign.libero ? esc(liberoName) : esc(i18n.t('wizard.selectLiberoUpper'))) +
      '</span><small>' +
      esc(i18n.t('wizard.roleLibero')) +
      '</small></button></div>';
    if (S.pickerRole === 'libero') h += playerPicker('libero');
    h +=
      '</div><div class="su-card first-rally-card"><label class="field-label">' +
      esc(i18n.t('wizard.firstPhase')) +
      '</label><div class="su-grid su-slots"><button type="button" class="su-btn' +
      (S.first === 'reception' ? ' sel' : '') +
      '" data-first="reception">' +
      esc(i18n.t('wizard.reception')) +
      '</button><button type="button" class="su-btn' +
      (S.first === 'service' ? ' sel' : '') +
      '" data-first="service">' +
      esc(i18n.t('wizard.service')) +
      '</button></div></div></section>';
    body.innerHTML = h;
    next.textContent = i18n.t('wizard.start');
    next.hidden = !S.first;
    var le = lineupError();
    next.disabled = !!le;
    if (le) msg.textContent = le;
  }
  function openSetup() {
    S = {
      step: -1,
      entry: personRole() ? 'SCORE' : 'FULL',
      setsToWin: settingsGet().setsToWin,
      focus: null,
      focusZone: null,
      teamKey: '',
      teamName: '',
      opp: '',
      name: '',
      nameAuto: true,
      mode: accountIn() ? 'synchronized' : 'local',
      storage: null,
      live: null,
      roster: [],
      sort: 'number',
      setterZone: 'p1',
      assign: {},
      first: null,
      pickerRole: null,
    };
    renderSetup();
    show(setup);
    loadStorage();
    loadLive();
  }
  $('homeNew').addEventListener('click', openSetup);
  $('suBody').addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-capture-mode]');
    if (!b || b.disabled) return;
    S.opp = (($('suOpp') && $('suOpp').value) || S.opp).trim();
    S.name = readName();
    S.mode = b.dataset.captureMode === 'synchronized' ? 'synchronized' : 'local';
    renderSetup();
  });
  $('suBody').addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-live-choice]');
    if (!b || b.disabled || !S.live) return;
    S.opp = (($('suOpp') && $('suOpp').value) || S.opp).trim();
    S.name = readName();
    S.live.on = !!b.dataset.liveChoice;
    if (S.live.on && !S.live.teamId) S.live.teamId = window.VolleySupporterLive.propose(S.live, S.teamName);
    renderSetup();
    if (S.live.on) $('suLiveTeam').scrollIntoView({ block: 'center' }); // under the button SUIVANT on a phone
  });
  $('suBody').addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'suLiveTeam') {
      S.live.teamId = t.value;
      $('suNext').disabled = !matchReady();
    } else if (t.id === 'suTeamSelect') {
      loadSetupTeam(t.value);
      renderSetup();
    } else if (t.id === 'rosterSort') {
      S.sort = t.value;
      renderSetup();
    } else if (t.dataset.present !== undefined) {
      var r = S.roster[+t.dataset.present];
      r.present = t.checked;
      // No Focus check box any more (passe 1.0, S24): every present player is followed; PLAYER mode follows one.
      r.focus = r.present;
      clearInvalidAssignments();
      renderSetup();
    }
  });
  $('suBody').addEventListener('input', function (e) {
    if (e.target.id === 'suOpp') {
      S.opp = e.target.value;
      if (S.nameAuto) {
        S.name = defName(S.teamName, S.opp);
        var nameField = $('suName');
        if (nameField) nameField.value = shownName();
      }
      var n = $('suNext');
      if (n) n.disabled = !matchReady();
    } else if (e.target.id === 'suName') {
      S.name = e.target.value;
      S.nameAuto = false;
    }
  });
  $('suBody').addEventListener('click', function (e) {
    var t = e.target.closest('button');
    if (!t) return;
    if (
      t.dataset.plannedId !== undefined ||
      t.dataset.plannedNone !== undefined ||
      t.dataset.plannedMore !== undefined
    ) {
      keepTyped();
      if (t.dataset.plannedMore !== undefined) S.planned.picking = true;
      else if (t.dataset.plannedNone !== undefined) {
        if (S.planned.chosen && S.opp === S.planned.chosen.opponent) choosePlanned(null);
        S.planned.chosen = null;
        S.planned.picking = false;
      } else
        choosePlanned(
          (S.planned.list || []).filter(function (p) {
            return p.id === t.dataset.plannedId;
          })[0] || null
        );
      renderSetup();
      return;
    }
    if (t.id === 'suOpenTeams') {
      window.VolleyTeams.open();
    } else if (t.dataset.setterZone) {
      S.setterZone = t.dataset.setterZone;
      S.pickerRole = null;
      renderSetup();
    } else if (t.dataset.rotationRole) {
      S.pickerRole = t.dataset.rotationRole;
      renderSetup();
    } else if (t.dataset.lineupPlayer) {
      S.assign[S.pickerRole] = +t.dataset.lineupPlayer;
      S.pickerRole = null;
      renderSetup();
    } else if (t.hasAttribute('data-close-picker')) {
      S.pickerRole = null;
      renderSetup();
    } else if (t.dataset.first) {
      S.first = t.dataset.first;
      renderSetup();
    } else if (t.dataset.entryMode) {
      S.entry = t.dataset.entryMode;
      renderSetup();
    } else if (t.dataset.setsToWin) {
      S.setsToWin = +t.dataset.setsToWin === 2 ? 2 : 3;
      settingsPut({ setsToWin: S.setsToWin }); // the next match starts on the last choice
      renderSetup();
    } else if (t.dataset.focusPlayer) {
      S.focus = t.dataset.focusPlayer;
      renderSetup();
    } else if (t.dataset.focusZone) {
      S.focusZone = S.focusZone === t.dataset.focusZone ? null : t.dataset.focusZone;
      renderSetup();
    }
  });
  $('suBack').addEventListener('click', function () {
    if (S.step === 2) {
      S.step = 1;
      S.pickerRole = null;
      renderSetup();
    } else if (S.step === 1 || S.step === 3 || S.step === 4) {
      S.step = 0;
      renderSetup();
    } else if (S.step === 0) {
      S.step = -1;
      renderSetup();
    } else {
      show(matchHubScreen);
      updateHome();
      if (window.VolleyMatchHub) window.VolleyMatchHub.refresh();
    }
  });
  $('suNext').addEventListener('click', function () {
    if (S.step === -1) {
      S.step = 0;
      renderSetup();
      setup.scrollTop = 0;
      return;
    }
    if (S.step === 0) {
      S.opp = (($('suOpp') && $('suOpp').value) || S.opp).trim();
      S.name = readName();
      if (!S.teamKey) {
        $('suMsg').textContent = i18n.t('wizard.errorTeam');
        return;
      }
      if (!S.opp) {
        $('suMsg').textContent = i18n.t('wizard.errorOpponent');
        return;
      }
      S.step = S.entry === 'SCORE' ? 3 : S.entry === 'PLAYER' ? 4 : 1;
      if (S.step !== 1) S.first = null;
      renderSetup();
      setup.scrollTop = 0;
      return;
    }
    if (S.step === 3 || S.step === 4) {
      if (!S.first || (S.step === 4 && S.focus == null)) {
        $('suMsg').textContent = i18n.t(S.first ? 'wizard.errorFocus' : 'wizard.errorFirst');
        return;
      }
      createMatch(quickMatch());
      return;
    }
    if (S.step === 1) {
      var re = rosterError();
      if (re) {
        $('suMsg').textContent = re;
        return;
      }
      S.step = 2;
      renderSetup();
      setup.scrollTop = 0;
      return;
    }
    var le = lineupError();
    if (le || !S.first) {
      $('suMsg').textContent = le || i18n.t('wizard.errorFirst');
      return;
    }
    var rr = rotation(),
      present = S.roster.filter(function (r) {
        return r.present;
      }),
      m = {
        id: 'match_' + Date.now(),
        name: S.name || defName(S.teamName, S.opp),
        status: 'in_progress',
        detailLevel: 'advanced',
        createdAt: new Date().toISOString(),
        team: {
          name: S.teamName,
          rosterMax: 40,
          players: present.map(function (r) {
            return r.number;
          }),
          roster: S.roster.map(function (r) {
            return { number: r.number, name: r.name, position: r.pos, present: r.present, focus: r.present };
          }),
        },
        opponent: { name: S.opp || 'Opponent' },
        startingLineup: {
          oh1: S.assign.oh1,
          oh2: S.assign.oh2,
          mb1: S.assign.mb1,
          mb2: S.assign.mb2,
          setter: S.assign.setter,
          opposite: S.assign.opp,
          libero: S.assign.libero,
        },
        startingRotation: {
          p1: rr.numbers.p1,
          p2: rr.numbers.p2,
          p3: rr.numbers.p3,
          p4: rr.numbers.p4,
          p5: rr.numbers.p5,
          p6: rr.numbers.p6,
        },
        firstRally: { antibesState: S.first },
        format: { setsToWin: S.setsToWin, setPoints: 25, decidingSetPoints: 15 },
        entryMode: 'FULL',
        currentSet: 1,
        subs: [],
        capture: { mode: 'local' },
      };
    createMatch(m);
  });
  // SCORE and PLAYER: the whole roster (no presence step), no line-up; PLAYER keeps the followed player and, when
  // given, its starting zone as the only player of the starting rotation (VolleyEntryMode.focusRotation).
  function quickMatch() {
    var m = {
      id: 'match_' + Date.now(),
      name: S.name || defName(S.teamName, S.opp),
      status: 'in_progress',
      detailLevel: S.entry === 'SCORE' ? 'basic' : 'focus',
      createdAt: new Date().toISOString(),
      team: {
        name: S.teamName,
        rosterMax: 40,
        players: S.roster.map(function (r) {
          return r.number;
        }),
        roster: S.roster.map(function (r) {
          return { number: r.number, name: r.name, position: r.pos, present: true, focus: false };
        }),
      },
      opponent: { name: S.opp || 'Opponent' },
      startingLineup: {},
      startingRotation: {},
      firstRally: { antibesState: S.first },
      format: { setsToWin: S.setsToWin, setPoints: 25, decidingSetPoints: 15 },
      entryMode: S.entry,
      currentSet: 1,
      subs: [],
      capture: { mode: 'local' },
    };
    if (S.entry === 'PLAYER') {
      m.focus = { player: Number(S.focus) || S.focus };
      m.startingRotation = window.VolleyEntryMode.focusRotation(m, S.focusZone);
    }
    return m;
  }
  function createMatch(m) {
    // The planned match chosen (P1): kept in the match; its competition is the one of the MVP card and the reports.
    var chosen = S.planned.chosen;
    if (chosen && window.VolleyPlannedMatch && S.opp === chosen.opponent) {
      m.planned = window.VolleyPlannedMatch.forMatch(chosen);
      if (chosen.competition && !m.competition) m.competition = chosen.competition;
    }
    function save() {
      localStorage.setItem(KM, JSON.stringify(m));
      localStorage.setItem(KE, '[]');
      localStorage.setItem(KD, '[]');
      sessionStorage.setItem(STAGE, 'capture');
      location.reload();
    }
    if (S.mode === 'synchronized' && accountIn() && !quotaFull()) {
      // The server match id and the destination are fixed now; the match is created on the server at the first send.
      window.VolleyAccount.activeClubId().then(function (clubId) {
        if (!clubId) {
          $('suMsg').textContent = i18n.t('wizard.errorClub');
          return;
        }
        m.capture = {
          mode: 'synchronized',
          serverMatchId: window.crypto.randomUUID(),
          clubId: clubId,
          clientId: deviceId(),
        };
        var target = live() && window.VolleySupporterLive.chosen(S.live);
        if (target) m.capture.broadcast = { teamId: target.teamId, team: target.team, club: target.club };
        save();
      });
      return;
    }
    save();
  }

  var stage = sessionStorage.getItem(STAGE);
  sessionStorage.removeItem(STAGE);
  updateHome();
  if (stage === 'capture') home.hidden = true;
  else if (stage === 'setup') openSetup();
})();
