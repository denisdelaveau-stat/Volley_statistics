/* VolleyLive shared domain constants: storage keys, role labels and court geometry.
   Loaded right after js/shared-dom.js by index.html and spectator.html. Values are frozen: never mutate them.
   statistics/adapter.js keeps its own copies because it must also run standalone (Node).
   Spec: docs/specs/SYS-DATA.md, DOM-LINEUP, DOM-ROTATION. */
(function () {
  'use strict';

  // localStorage / sessionStorage keys. Changing a value breaks existing saved data: add a new version instead.
  var STORAGE = Object.freeze({
    captureMatch: 'volleyCapture.match.v1',
    captureEvents: 'volleyCapture.events.v1',
    captureChartData: 'volleyCapture.chartData.v1',
    captureStage: 'volleyCapture.stage',
    teamLibrary: 'volleyCapture.library.v1',
    settings: 'volleyCapture.settings.v1',
    runtimeInputPreferences: 'volleyCapture.runtimeInput.preferences.v1',
    analysisReplay: 'volleyAnalysis.replay.v1',
    analysisReplaySource: 'volleyAnalysis.replay.source.v1',
    analysisUnloaded: 'volleyAnalysis.unloaded.v1',
    matchHistory: 'volleyMatchHub.history.v1',
    matchLibrarySelected: 'volleyMatchLibrary.selected.v1',
    libraryFilter: 'vl.library.filter',
    librarySelectedId: 'vl.library.selectedId',
    spectatorArchive: 'volleySpectator.archive.v1',
    spectatorArchiveName: 'volleySpectator.archiveName.v1',
    spectatorTimelineOrder: 'volleySpectator.timeline.order',
    spectatorTimelineWindow: 'volleySpectator.timeline.window',
    spectatorSound: 'volleylive.spectator.soundEnabled',
    // « Animations » icon switch of the action overlays (UI-SPECTATOR-CELEBRATIONS-40): 'true' / 'false', default on.
    spectatorAnimations: 'volleySpectator.animations.enabled',
    spectatorMvpShown: 'volleySpectator.mvpShown.v1',
    // What Matters Now switch « REPÈRES ON / OFF » (UI-SPECTATOR-16): 'true' / 'false', default on.
    spectatorInsightsEnabled: 'volleySpectator.insights.enabled',
    language: 'volleyLive.language.v1',
    theme: 'volleyLive.theme.v1',
    // Settings « Écran de démarrage »: 'off' hides the opening animation (js/splash.js); absent or 'on' shows it.
    splash: 'volleyLive.splash.v1',
    role: 'volleyLive.role.v1',
    setSummaryShown: 'volleyLive.setSummaryShown.v1',
    mvpShown: 'volleyLive.mvpShown.v1',
    mvpMediaPaths: 'volleyLive.mvpMediaPaths.v1',
    captureTimeouts: 'volleyCapture.timeouts.v1',
    voiceLog: 'volleyCapture.voiceLog.v1',
    voicePad: 'volleyCapture.voicePad.v1',
    gamepadConfig: 'volleyCapture.gamepadConfig.v1',
    deviceId: 'volleyLive.deviceId.v1',
    // Server, account and sharing (SYS-SHARE). js/sync-config.js and js/sync-account.js also run on admin.html, and
    // js/sync-account.js and js/spectator-follow-model.js in Node: they keep their key as a literal, checked equal to
    // this map by tests/unit/storage-keys.test.js (SYS-ARCH-11).
    syncConfig: 'volleyLive.syncConfig.v1',
    account: 'volleyLive.account.v1',
    clubs: 'volleyLive.clubs.v1',
    activeClub: 'volleyLive.activeClub.v1',
    reset: 'volleyLive.reset.v1',
    pendingEmail: 'volleyLive.pendingEmail.v1',
    pendingToken: 'volleyLive.pendingToken.v1',
    wizard: 'volleyLive.wizard.v1',
    outbox: 'volleyLive.outbox.v1',
    supporterLive: 'volleyLive.supporterLive.v1',
    serverMatches: 'volleyLive.serverMatches.v1',
    shareToken: 'volleyLive.shareToken.v1',
    shareCopy: 'volleyLive.shareCopy.v1',
    subscribe: 'volleyLive.subscribe.v1',
    invite: 'volleyLive.invite.v1', // js/page-join.js (rejoindre.html, without the map) keeps it as a literal
    spectatorFollow: 'volleySpectator.follow.v1',
    notifyPending: 'volleySpectator.notifyPending.v1',
    notifyPrompted: 'volleySpectator.notifyPrompted.v1',
    // Video of the Spectator View (UI-SPECTATOR-VIDEO).
    videoConsent: 'volleySpectator.video.consent',
    videoDelay: 'volleySpectator.video.delay',
    videoOff: 'volleySpectator.video.off',
    videoPanels: 'volleySpectator.video.panels',
    videoInviteOff: 'volleySpectator.video.inviteOff',
  });

  // Role labels used by the capture screens (the Coach View has its own French labels).
  var ROLE_CODES = Object.freeze({ setter: 'SET', oh: 'OH', mb: 'MB', opp: 'OPP', libero: 'LIB' });
  var ROLE_NAMES = Object.freeze({ setter: 'Setter', oh: 'OH', mb: 'MB', opp: 'OPP', libero: 'Libero' });

  // Serve and reception are graded on the quality of the reception (product owner, 2026-12-11). The choices of the
  // scorer, in display order: what is stored (result, and quality when the ball stays in play) and the colour level.
  // The other actions keep point / neutral / error.
  function choice(id, result, quality, tone) {
    return Object.freeze({ id: id, result: result, quality: quality, tone: tone });
  }
  var GRADED = Object.freeze({
    service: Object.freeze([
      choice('ace', 'point', null, 'positive'),
      choice('good', 'neutral', 'positive', 'good'),
      choice('average', 'neutral', 'poor', 'average'),
      choice('fault', 'error', null, 'error'),
    ]),
    reception: Object.freeze([
      choice('good', 'neutral', 'positive', 'positive'),
      choice('poor', 'neutral', 'poor', 'average'),
      choice('lost', 'error', null, 'error'),
    ]),
  });
  // The graded choice matching a record, or null: an action that is not graded, or a ball in play recorded without
  // its quality (matches saved before the grading).
  function gradedChoice(action, result, quality) {
    var list = GRADED[action] || [];
    for (var i = 0; i < list.length; i++)
      if (list[i].result === result && (list[i].quality || null) === (quality || null)) return list[i];
    return null;
  }

  // Court zones in display order (front row P4 P3 P2, back row P5 P6 P1).
  var POS = Object.freeze(['p4', 'p3', 'p2', 'p5', 'p6', 'p1']);
  // Clockwise rotation: the player in P2 moves to P1, P1 to P6, and so on.
  var NEXT = Object.freeze({ p2: 'p1', p1: 'p6', p6: 'p5', p5: 'p4', p4: 'p3', p3: 'p2' });
  // Back-row zones where the libero replaces a middle blocker.
  var LIBERO_ZONES = Object.freeze(['p6', 'p5']);

  // Returns a new rotation object after one clockwise rotation.
  function rotate(rotation) {
    var next = {};
    Object.keys(NEXT).forEach(function (zone) {
      next[NEXT[zone]] = rotation[zone];
    });
    return next;
  }

  // Line-up rules (spec: docs/specs/DOM-LINEUP.md).
  // Rotation order of the line-up roles from the setter's zone, as the New Match wizard places them: the setter, then
  // OH1, MB1, opposite, OH2 and MB2 in the following zones (P1 -> P2 -> ... -> P6 -> P1).
  var ROTATION_ROLES = Object.freeze(['setter', 'oh1', 'mb1', 'opposite', 'oh2', 'mb2']);

  // Starting rotation {p1..p6} from the role assignment {setter, oh1, ...} and the setter's zone ('p1'..'p6').
  function rotationFromRoles(roles, setterZone) {
    var z = +String(setterZone || 'p1').slice(1) || 1,
      rotation = {};
    ROTATION_ROLES.forEach(function (role, i) {
      rotation['p' + (((z - 1 + i) % 6) + 1)] = roles[role] != null ? roles[role] : null;
    });
    return rotation;
  }

  // Zone ('p1'..'p6') of a player in a rotation, or null. Numbers may be stored as numbers or strings.
  function zoneOf(rotation, player) {
    var found = null;
    POS.forEach(function (zone) {
      if (player != null && rotation[zone] != null && String(rotation[zone]) === String(player)) found = zone;
    });
    return found;
  }

  // Starting line-up of a set. FIVB 7.3.2: the coach hands in a line-up sheet before each set, so it may change.
  // Set 1 is match.startingLineup / match.startingRotation; match.setLineups[n] = {startingLineup, startingRotation}
  // holds the line-up of a later set. A set without its own line-up keeps the line-up of the previous set, so
  // matches recorded before per-set line-ups replay unchanged. statistics/adapter.js applies the same rule.
  function lineupForSet(match, setNo) {
    var lineups = (match && match.setLineups) || {};
    for (var n = +setNo || 1; n >= 2; n--) {
      var lineup = lineups[n];
      if (lineup && lineup.startingRotation) return lineup;
    }
    return {
      startingLineup: (match && match.startingLineup) || {},
      startingRotation: (match && match.startingRotation) || {},
    };
  }

  // Reads a JSON value from storage (localStorage by default). Returns fallback when the key is missing, and also
  // when the value cannot be read, but then says so in the console: corrupted data must not disappear silently.
  function readStored(key, fallback, storage) {
    var raw;
    try {
      raw = (storage || window.localStorage).getItem(key);
    } catch (error) {
      console.warn('VolleyLive: storage unavailable while reading ' + key, error);
      return fallback;
    }
    if (raw == null || raw === '') return fallback;
    try {
      var value = JSON.parse(raw);
      return value == null ? fallback : value;
    } catch (error) {
      console.warn('VolleyLive: unreadable stored value for ' + key + ', using the default value', error);
      return fallback;
    }
  }

  // Timeouts of the live match (UI-COACH-SET-SUMMARY-25 to -28): { matchId, timeouts: [{ set, team: 'US' | 'OPP',
  // afterRally, scoreA, scoreB, at }] }. A key of its own: the capture rewrites the whole match object it holds in
  // memory, so a field written there by the Coach View would be lost. Timeouts of another match are ignored.
  function readTimeouts(matchId, storage) {
    var stored = readStored(STORAGE.captureTimeouts, null, storage);
    if (!stored || !matchId || stored.matchId !== matchId || !Array.isArray(stored.timeouts)) return [];
    return stored.timeouts.slice();
  }
  function writeTimeouts(matchId, list, storage) {
    (storage || window.localStorage).setItem(
      STORAGE.captureTimeouts,
      JSON.stringify({ matchId: matchId, timeouts: list })
    );
  }
  function addTimeout(matchId, entry, storage) {
    var list = readTimeouts(matchId, storage);
    list.push(entry);
    writeTimeouts(matchId, list, storage);
    return list;
  }
  // Removes the last timeout of a set (a timeout recorded by mistake).
  function removeLastTimeout(matchId, setNo, storage) {
    var list = readTimeouts(matchId, storage);
    for (var i = list.length - 1; i >= 0; i--)
      if (+list[i].set === +setNo) {
        list.splice(i, 1);
        writeTimeouts(matchId, list, storage);
        break;
      }
    return list;
  }

  // Share of n in d, in whole percent (Math.round), or null when d is 0: the percentages of the Coach View.
  function pct(n, d) {
    return d ? Math.round((n * 100) / d) : null;
  }

  // Parameters of a link « #a=1&b=2 » (share, club, supporter links): a malformed value (a lone « % ») is left out,
  // the rest of the link still works.
  function parseHash(hash) {
    var out = {};
    String(hash || '')
      .replace(/^#/, '')
      .split('&')
      .forEach(function (p) {
        var i = p.indexOf('=');
        if (i <= 0) return;
        try {
          out[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1));
        } catch (e) {
          /* malformed value: left out */
        }
      });
    return out;
  }

  // Local time « HH:MM » of a date or an ISO string, or '' when it is not a date.
  function hhmm(value) {
    var d = value instanceof Date ? value : value ? new Date(value) : null;
    if (!d || isNaN(d)) return '';
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  window.VolleyDomain = Object.freeze({
    STORAGE: STORAGE,
    readStored: readStored,
    pct: pct,
    parseHash: parseHash,
    hhmm: hhmm,
    ROLE_CODES: ROLE_CODES,
    ROLE_NAMES: ROLE_NAMES,
    grading: Object.freeze({ choices: GRADED, find: gradedChoice }),
    court: Object.freeze({ POS: POS, NEXT: NEXT, LIBERO_ZONES: LIBERO_ZONES, rotate: rotate, zoneOf: zoneOf }),
    lineup: Object.freeze({
      ROTATION_ROLES: ROTATION_ROLES,
      rotationFromRoles: rotationFromRoles,
      forSet: lineupForSet,
    }),
    timeouts: Object.freeze({ read: readTimeouts, add: addTimeout, removeLast: removeLastTimeout }),
  });
})();
