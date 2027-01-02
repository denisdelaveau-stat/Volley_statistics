/* VolleyLive navigation, Match Capture and shared Match Library
   Spec: docs/specs/UI-HUB.md, UI-LIBRARY, UI-HOME. */
(function () {
  'use strict';
  var KE = window.VolleyDomain.STORAGE.captureEvents,
    KD = window.VolleyDomain.STORAGE.captureChartData,
    KM = window.VolleyDomain.STORAGE.captureMatch;
  var KH = window.VolleyDomain.STORAGE.matchHistory,
    KS = window.VolleyDomain.STORAGE.librarySelectedId,
    KSO = window.VolleyDomain.STORAGE.matchLibrarySelected,
    KF = window.VolleyDomain.STORAGE.libraryFilter,
    STAGE = window.VolleyDomain.STORAGE.captureStage;
  var KR = window.VolleyDomain.STORAGE.analysisReplay,
    KRS = window.VolleyDomain.STORAGE.analysisReplaySource,
    KU = window.VolleyDomain.STORAGE.analysisUnloaded;
  var MAX_FILE_BYTES = 10 * 1024 * 1024,
    ACTIVE = { live: 1, paused: 1, in_progress: 1 };
  var $ = function (id) {
    return document.getElementById(id);
  };
  var state = {
    active: null,
    history: [],
    all: [],
    selected: null,
    filter: 'all',
    mode: 'library',
    origin: 'insights',
    pendingImport: null,
    pendingFileName: '',
    report: null,
    info: null,
    rendering: false,
  };

  function safeParse(value, fallback) {
    try {
      var parsed = JSON.parse(value);
      return parsed == null ? fallback : parsed;
    } catch (e) {
      return fallback;
    }
  }
  function storageGet(key, fallback) {
    return safeParse(localStorage.getItem(key) || '', fallback);
  }
  function storageSet(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
  var esc = window.VolleyDom.esc;
  var t = window.VolleyI18n.t;
  // App version shown on the Home screen (kept up to date by tools/bump_version.py).
  function appVersion() {
    var label = document.getElementById('appVersion');
    return (label && label.textContent.trim()) || '';
  }
  function text(value) {
    return String(value == null ? '' : value).trim();
  }
  function lower(value) {
    return text(value)
      .toLowerCase()
      .replace(/[\s-]+/g, '_');
  }
  function finite(value) {
    if (value === undefined || value === null || value === '') return null;
    var n = Number(value);
    return isFinite(n) ? n : null;
  }
  function dateValue(value) {
    var n = Date.parse(value || '');
    return isFinite(n) ? n : 0;
  }
  function first() {
    for (var i = 0; i < arguments.length; i++) {
      var value = arguments[i];
      if (value !== undefined && value !== null && text(value) !== '') return value;
    }
    return null;
  }
  function emit(name, properties) {
    try {
      window.dispatchEvent(
        new CustomEvent('volleylive:telemetry', { detail: { event: name, properties: properties || {} } })
      );
    } catch (e) {
      // Telemetry is optional: it must never break the user action that emits it.
    }
  }
  function setStatus(id, message, tone) {
    var el = $(id);
    if (!el) return;
    el.textContent = message || '';
    if (tone) el.dataset.tone = tone;
    else el.removeAttribute('data-tone');
  }
  function hasUnsafeKey(value) {
    if (!value || typeof value !== 'object') return false;
    var names = Object.getOwnPropertyNames(value);
    for (var i = 0; i < names.length; i++) {
      var key = names[i];
      if (key === '__proto__' || key === 'prototype' || key === 'constructor') return true;
      if (hasUnsafeKey(value[key])) return true;
    }
    return false;
  }
  function teamFromV2(raw, id, fallbackIndex) {
    var teams = Array.isArray(raw.teams) ? raw.teams : [],
      found = null;
    for (var i = 0; i < teams.length; i++)
      if (String(first(teams[i].teamId, teams[i].id, '')) === String(id || '')) {
        found = teams[i];
        break;
      }
    found = found || teams[fallbackIndex] || {};
    return {
      id: first(found.teamId, found.id, null),
      name: first(found.name, found.displayName, null),
      shortName: first(found.shortName, found.abbreviation, null),
    };
  }
  function captureTeams(match) {
    return {
      home: {
        id: first(match.team && match.team.id, null),
        name: first(match.team && match.team.name, null),
        shortName: first(match.team && match.team.shortName, null),
      },
      away: {
        id: first(match.opponent && match.opponent.id, null),
        name: first(match.opponent && match.opponent.name, null),
        shortName: first(match.opponent && match.opponent.shortName, null),
      },
    };
  }
  function pointScore(raw, match, currentSet) {
    var events = Array.isArray(raw.events) ? raw.events : [],
      rallies = Array.isArray(raw.rallies) ? raw.rallies : [],
      rows = events.concat(rallies),
      best = null,
      bestOrder = -1;
    rows.forEach(function (row, index) {
      var setNo = finite(first(row.set, row.setNumber, row.setIndex));
      if (setNo !== null && currentSet !== null && setNo !== Number(currentSet)) return;
      var score = row.scoreAfter || row.score || null,
        a,
        b;
      if (score) {
        a = finite(first(score.home, score.our, score.team1, score.a));
        b = finite(first(score.away, score.opponent, score.team2, score.b));
      }
      if (a == null || b == null) {
        a = finite(first(row.scoreA, row.homeScore));
        b = finite(first(row.scoreB, row.awayScore));
      }
      var order = finite(first(row.sequenceNumber, row.actionOrder, row.rallyNumber, index));
      if (a != null && b != null && order >= bestOrder) {
        best = { home: a, away: b };
        bestOrder = order;
      }
    });
    if (best) return best;
    var chart = Array.isArray(raw.chartData) ? raw.chartData : [],
      last = chart.length ? chart[chart.length - 1] : null;
    if (last) return { home: finite(first(last.a, last.home, 0)), away: finite(first(last.b, last.away, 0)) };
    var sets = Array.isArray(raw.sets) ? raw.sets : [],
      set = null;
    for (var i = 0; i < sets.length; i++)
      if (Number(first(sets[i].setNumber, sets[i].number, i + 1)) === Number(currentSet)) {
        set = sets[i];
        break;
      }
    set = set || sets[sets.length - 1];
    if (set) {
      var fs = set.currentScore || set.score || set.finalScore || {};
      return {
        home: finite(first(fs.home, fs.our, fs.team1, set.homeScore, set.ourScore)),
        away: finite(first(fs.away, fs.opponent, fs.team2, set.awayScore, set.opponentScore)),
      };
    }
    return { home: null, away: null };
  }
  function setScore(raw, match) {
    var home = finite(first(match.homeSetsWon, match.ourSetsWon, raw.homeSetsWon)),
      away = finite(first(match.awaySetsWon, match.opponentSetsWon, raw.awaySetsWon));
    if (home !== null && away !== null) return { home: home, away: away };
    if (window.VolleySets && window.VolleySets.summary && raw.format === 'volley-live-capture') {
      try {
        var summary = window.VolleySets.summary(match, Array.isArray(raw.events) ? raw.events : []);
        return { home: finite(summary.wonA), away: finite(summary.wonB) };
      } catch (e) {
        // Inconsistent events: the set counts stay unknown (null) for this summary only.
      }
    }
    var sets = Array.isArray(raw.sets) ? raw.sets : [],
      h = 0,
      a = 0,
      seen = false;
    sets.forEach(function (set) {
      var score = set.finalScore || set.score || {},
        x = finite(first(score.home, score.our, score.team1, set.homeScore, set.ourScore)),
        y = finite(first(score.away, score.opponent, score.team2, set.awayScore, set.opponentScore)),
        winner = lower(first(set.winner, set.winnerSide, set.winningSide, ''));
      if (winner === 'home' || winner === 'our' || winner === 'team1') {
        h++;
        seen = true;
      } else if (winner === 'away' || winner === 'opponent' || winner === 'team2') {
        a++;
        seen = true;
      } else if (x !== null && y !== null && x !== y && lower(first(set.status, '')) === 'completed') {
        x > y ? h++ : a++;
        seen = true;
      }
    });
    return { home: seen ? h : null, away: seen ? a : null };
  }
  function currentSetNumber(raw, match) {
    var n = finite(first(match.currentSet, match.currentSetNumber, raw.currentSetNumber));
    if (n !== null) return n;
    var sets = Array.isArray(raw.sets) ? raw.sets : [];
    if (!sets.length) return null;
    var active = sets.filter(function (set) {
        return ACTIVE[lower(set.status)];
      }),
      selected = (active.length ? active : sets)[(active.length ? active : sets).length - 1];
    return finite(first(selected.setNumber, selected.number, sets.indexOf(selected) + 1));
  }
  function archiveCurrent() {
    var match = storageGet(KM, null);
    if (!match) return null;
    return {
      format: 'volley-live-capture',
      version: 1,
      savedAt: first(match.updatedAt, match.savedAt, null),
      match: match,
      events: storageGet(KE, []),
      chartData: storageGet(KD, []),
      timeouts: window.VolleyDomain.timeouts.read(match.id),
    };
  }
  function summaryFrom(raw, sourceName, meta) {
    if (!raw || typeof raw !== 'object') return null;
    var match = raw.match && typeof raw.match === 'object' ? raw.match : raw,
      isV2 = Array.isArray(raw.teams),
      teams = isV2
        ? {
            home: teamFromV2(raw, first(match.ourTeamId, match.homeTeamId), 0),
            away: teamFromV2(raw, first(match.opponentTeamId, match.awayTeamId), 1),
          }
        : captureTeams(match),
      id = text(first(match.id, match.matchId, raw.id, raw.matchId, ''));
    if (!id) return null;
    var status = lower(first(match.status, match.lifecycleStatus, raw.status, 'completed')),
      setNo = currentSetNumber(raw, match),
      points = pointScore(raw, match, setNo),
      sets = setScore(raw, match),
      updated = first(match.updatedAt, match.savedAt, raw.updatedAt, raw.savedAt, null),
      matchDate = first(
        match.matchDate,
        match.date,
        match.startedAt,
        match.createdAt,
        raw.matchDate,
        raw.createdAt,
        null
      ),
      sourceType = (meta && meta.sourceType) || 'finished';
    return {
      id: id,
      status: status,
      homeTeam: teams.home,
      awayTeam: teams.away,
      currentSetNumber: setNo,
      currentHomePoints: points.home,
      currentAwayPoints: points.away,
      homeSetsWon: sets.home,
      awaySetsWon: sets.away,
      matchDate: matchDate,
      updatedAt: updated,
      schemaVersion: first(raw.schemaVersion, raw.version, null),
      raw: raw,
      sourceName: sourceName || 'match.json',
      sourceType: sourceType,
      imported: sourceType === 'imported',
      current: sourceType === 'active',
    };
  }
  function isActive(summary) {
    return !!(summary && ACTIVE[lower(summary.status)]);
  }
  function isLive(summary) {
    return !!(summary && (summary.current || summary.sourceType === 'server') && isActive(summary));
  }
  function isFinished(summary) {
    return !!summary && !isLive(summary);
  }
  function displayName(team, fallback) {
    return text(first(team && team.shortName, team && team.name, fallback)) || fallback;
  }
  function longName(team, fallback) {
    return text(first(team && team.name, team && team.shortName, fallback)) || fallback;
  }
  function matchName(sum) {
    return longName(sum.homeTeam, 'HOME') + ' vs ' + longName(sum.awayTeam, 'AWAY');
  }
  function formatDate(value) {
    if (!value) return 'NA';
    var date = new Date(value);
    if (!isFinite(date.getTime())) return 'NA';
    try {
      return new Intl.DateTimeFormat(window.VolleyI18n.lang(), {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(date);
    } catch (e) {
      return date.toLocaleDateString();
    }
  }
  function formatRowDate(value) {
    if (!value) return 'NA';
    var date = new Date(value);
    if (!isFinite(date.getTime())) return 'NA';
    var day = String(date.getDate()).padStart(2, '0'),
      month = String(date.getMonth() + 1).padStart(2, '0'),
      year = String(date.getFullYear()).slice(-2);
    return day + '/' + month + '/' + year;
  }
  function clock(when) {
    return when.toLocaleTimeString(window.VolleyI18n.lang(), { hour: '2-digit', minute: '2-digit' });
  }
  function savedLabel(value) {
    if (!value) return t('hub.saveUnknown');
    var when = new Date(value),
      now = new Date();
    if (!isFinite(when.getTime())) return t('hub.saveUnknown');
    var diff = Math.max(0, now.getTime() - when.getTime());
    if (diff < 60000) return t('hub.savedNow');
    if (diff < 3600000) return t('hub.savedMinutes', { min: Math.floor(diff / 60000) });
    if (when.toDateString() === now.toDateString()) return t('hub.savedAt', { time: clock(when) });
    return t('hub.savedOn', { date: formatDate(value), time: clock(when) });
  }
  function readHistory() {
    var rows = storageGet(KH, []);
    return Array.isArray(rows)
      ? rows.filter(function (row) {
          return row && row.raw && row.id;
        })
      : [];
  }
  // The library keeps its share of the device (js/library-storage.js, audit D4): beyond it the oldest matches kept on the
  // server leave the device first. A save that still fails opens the sheet to free room and throws, so that the
  // caller keeps the current match (test_save_failure_keeps_the_current_match).
  function writeHistory(rows) {
    var room = window.VolleyLibraryStorage,
      kept = room ? room.trim(rows.slice(0, 100)) : rows.slice(0, 100);
    try {
      storageSet(KH, kept);
    } catch (error) {
      if (room && room.isQuota(error)) room.open('full');
      throw error;
    }
  }
  function upsertHistory(raw, sourceName, copyId, sourceType) {
    var value = raw;
    if (copyId) {
      value = JSON.parse(JSON.stringify(raw));
      if (value.match) value.match.id = copyId;
      else value.id = copyId;
    }
    var sum = summaryFrom(value, sourceName, { sourceType: sourceType || 'imported' });
    if (!sum) throw new Error(t('library.errorMissingId'));
    var rows = readHistory(),
      record = {
        id: sum.id,
        raw: value,
        sourceName: sourceName || 'match.json',
        sourceType: sourceType || 'imported',
        importedAt: new Date().toISOString(),
        updatedAt: first(sum.updatedAt, new Date().toISOString()),
      };
    rows = rows.filter(function (row) {
      return row.id !== record.id;
    });
    rows.unshift(record);
    writeHistory(rows);
    return summaryFrom(value, record.sourceName, record);
  }
  function syncCurrent() {
    var raw = archiveCurrent(),
      sum = summaryFrom(raw, 'Current match', { sourceType: 'active' });
    if (sum && sum.status === 'completed') {
      var rows = readHistory(),
        found = rows.filter(function (row) {
          return row.id === sum.id;
        })[0],
        exists = !!found;
      // The MVP decided after the end of the match reaches its library copy (UI-COACH-MVP-44): the palmarès counts it
      // even once a new match has replaced the current one.
      var archivedMatch = found && found.raw && found.raw.match;
      if (archivedMatch && JSON.stringify(archivedMatch.mvp || null) !== JSON.stringify(raw.match.mvp || null)) {
        if (raw.match.mvp) archivedMatch.mvp = raw.match.mvp;
        else delete archivedMatch.mvp;
        writeHistory(rows);
      }
      if (!exists) {
        rows.unshift({
          id: sum.id,
          raw: raw,
          sourceName: 'Completed local match',
          sourceType: 'finished',
          importedAt: null,
          updatedAt: first(sum.updatedAt, new Date().toISOString()),
        });
        writeHistory(rows);
      }
    }
    return sum;
  }
  // ---- matches of the server (slice A2, variant C): one list, a cloud mark; opening a match downloads a copy ----
  var KSRV = window.VolleyDomain.STORAGE.serverMatches;
  function serverIdOf(sum, orPlaceholder) {
    var m = sum && sum.raw && sum.raw.match;
    return (m && m.capture && m.capture.serverMatchId) || (orPlaceholder && sum && sum.serverId) || null;
  }
  // The last list read from the server, for the signed-in account only (a shared device never shows another account's list).
  function serverCache() {
    var c = storageGet(KSRV, null),
      A = window.VolleyAccount;
    if (!c || !A || !A.signedIn() || c.userId !== A.userId() || !Array.isArray(c.matches)) return [];
    // Only the list of the active club (SYS-SHARE-24); a list read before the clubs existed has no club and is kept.
    if (c.clubId && A.cachedClubId() && c.clubId !== A.cachedClubId()) return [];
    return c.matches;
  }
  // A match of the server that is not on this device yet: shown from its title only, downloaded when it is opened.
  function addServerPlaceholders() {
    var known = {};
    state.all.forEach(function (s) {
      var id = serverIdOf(s);
      if (id) known[id] = true;
    });
    serverCache().forEach(function (m) {
      if (known[m.id]) return;
      var parts = String(m.title || '').split('_vs_'),
        both = parts.length > 1,
        raw = {
          match: {
            id: 'server_' + m.id,
            name: m.title,
            status: m.status === 'ENDED' ? 'completed' : 'in_progress',
            createdAt: m.createdAt,
            team: { name: both ? parts[0] : m.title || '' },
            opponent: { name: both ? parts[1].replace(/_\d{4}-\d{2}-\d{2}$/, '') : '' },
          },
        },
        sum = summaryFrom(raw, 'Server', { sourceType: 'server' });
      if (!sum) return;
      sum.serverOnly = true;
      sum.serverId = m.id;
      sum.lastSequence = m.lastSequence;
      state.all.push(sum);
    });
  }
  function refreshServer(quiet) {
    var A = window.VolleyAccount,
      L = window.VolleySyncLibrary;
    if (!A || !L || !A.signedIn()) return Promise.resolve(false);
    if (!quiet) setStatus('matchLibraryStatus', t('library.serverUpdating'), '');
    var clubId = A.cachedClubId();
    return L.list(clubId).then(function (r) {
      if (!r.ok) {
        if (!quiet) setStatus('matchLibraryStatus', t('library.serverError', { reason: r.error }), 'error');
        return false;
      }
      storageSet(KSRV, {
        userId: A.userId(),
        clubId: clubId || null,
        fetchedAt: new Date().toISOString(),
        matches: r.matches,
      });
      if (!quiet) setStatus('matchLibraryStatus', t('library.serverUpdated', { n: r.matches.length }), 'success');
      renderLibrary();
      return true;
    });
  }
  // Downloads (or refreshes) the copy of a match of the server and keeps it in the history of this device.
  function downloadServerMatch(sum) {
    var L = window.VolleySyncLibrary,
      id = sum.serverId || serverIdOf(sum);
    if (!L || !id) return Promise.resolve(sum);
    setStatus('matchLibraryStatus', t('library.serverDownloading'), '');
    return L.fetchDocument(id).then(function (r) {
      if (!r.ok) {
        // Offline or refused: a copy already on the device still opens, a match never downloaded cannot.
        setStatus('matchLibraryStatus', t('library.serverDownloadFailed', { reason: r.error }), 'error');
        return sum.serverOnly ? null : sum;
      }
      r.document.serverSequence = sum.lastSequence || null;
      var fresh = upsertHistory(r.document, 'Server', null, 'server');
      persistSelected(fresh);
      setStatus('matchLibraryStatus', '', '');
      renderLibrary();
      return fresh;
    });
  }
  function load() {
    var current = syncCurrent(),
      rows = readHistory(),
      history = rows
        .map(function (row) {
          return summaryFrom(row.raw, row.sourceName, row);
        })
        .filter(Boolean);
    state.active = isLive(current) ? current : null;
    state.history = history;
    state.all = [];
    if (current) state.all.push(current);
    history.forEach(function (item) {
      if (
        !state.all.some(function (existing) {
          return existing.id === item.id && existing.sourceType === item.sourceType;
        })
      )
        state.all.push(item);
    });
    addServerPlaceholders();
    state.all.sort(function (a, b) {
      if (isLive(a) !== isLive(b)) return isLive(a) ? -1 : 1;
      var ad = dateValue(a.matchDate),
        bd = dateValue(b.matchDate);
      if (ad !== bd) return bd - ad;
      return dateValue(b.updatedAt) - dateValue(a.updatedAt);
    });
    var selected = storageGet(KS, null),
      old = storageGet(KSO, null),
      selectedId = typeof selected === 'string' ? selected : selected && selected.id,
      selectedSource = selected && selected.sourceType;
    if (!selectedId && old) {
      selectedId = old.id;
      selectedSource = old.sourceType;
    }
    state.selected = selectedId
      ? state.all.find(function (item) {
          return item.id === selectedId && (!selectedSource || item.sourceType === selectedSource);
        })
      : null;
    if (!state.selected && state.all.length) {
      state.selected = state.all.find(isLive) || state.all[0];
      persistSelected(state.selected);
    }
    var savedFilter = storageGet(KF, null);
    if (savedFilter === 'all' || savedFilter === 'live' || savedFilter === 'finished') state.filter = savedFilter;
    else if (['all', 'live', 'finished'].indexOf(state.filter) < 0) state.filter = 'all';
  }
  function persistSelected(sum) {
    state.selected = sum || null;
    if (!sum) {
      localStorage.removeItem(KS);
      return;
    }
    storageSet(KS, { id: sum.id, sourceType: sum.sourceType });
  }
  function persistFilter(value) {
    state.filter = value;
    storageSet(KF, value);
  }
  function currentScoreLabel(sum) {
    return sum.currentHomePoints === null || sum.currentAwayPoints === null
      ? '0 – 0'
      : sum.currentHomePoints + ' – ' + sum.currentAwayPoints;
  }
  function resultLabel(sum) {
    if (sum.homeSetsWon !== null && sum.awaySetsWon !== null) return sum.homeSetsWon + ' – ' + sum.awaySetsWon;
    return 'NA';
  }
  function stateLabel(sum) {
    return isLive(sum) ? 'LIVE' : 'FINISHED';
  }
  // State shown to the user (stateLabel() stays the stable code used by telemetry).
  function stateText(sum) {
    return t(isLive(sum) ? 'library.stateLive' : 'library.stateFinished');
  }
  function filtered() {
    if (state.filter === 'live') return state.all.filter(isLive);
    if (state.filter === 'finished') return state.all.filter(isFinished);
    return state.all.slice();
  }
  function ensureVisibleSelection() {
    var items = filtered();
    if (
      state.selected &&
      !items.some(function (item) {
        return item.id === state.selected.id && item.sourceType === state.selected.sourceType;
      })
    )
      persistSelected(items[0] || null);
    else if (!state.selected && items.length) persistSelected(items[0]);
    return items;
  }
  function renderCapture() {
    load();
    var button = $('homeContinue'),
      info = $('homeContinueInfo'),
      summary = $('matchHubActiveSummary');
    if (button) {
      button.disabled = !state.active;
      button.setAttribute('aria-disabled', state.active ? 'false' : 'true');
      button.hidden = !state.active; // no match in progress: the card is not shown (passe 1.0, S22)
    }
    if (!state.active) {
      if (info) info.textContent = t('hub.noActive');
      if (summary) summary.hidden = true;
      if (button) button.setAttribute('aria-label', t('hub.noActive'));
    } else {
      var home = displayName(state.active.homeTeam, 'HOME'),
        away = displayName(state.active.awayTeam, 'AWAY'),
        setNo = state.active.currentSetNumber;
      if (info) info.textContent = t('hub.resume');
      if (summary) {
        summary.hidden = false;
        $('matchHubTeams').textContent = home + ' vs ' + away;
        $('matchHubScore').textContent = currentScoreLabel(state.active);
        $('matchHubMeta').textContent =
          (setNo ? t('common.setLower', { set: setNo }) : t('hub.setUnknown')) +
          ' • ' +
          savedLabel(state.active.updatedAt);
      }
      if (button) button.setAttribute('aria-label', t('hub.continueLabel', { home: home, away: away }));
    }
    var off = $('matchHubOffline');
    if (off) off.hidden = navigator.onLine;
    emit('match_capture_viewed', { hasActiveMatch: !!state.active });
  }
  // Second level of a row, centred under the match: « EN DIRECT · Set 2 · 18–16 » or the date, then the entry mode, then
  // « serveur » for a match the server has (variant C, decision of 2026-12-18).
  var SEP = '<i class="library-meta-sep" aria-hidden="true"></i>',
    CLOUD_SVG =
      '<svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 15.5h8.2a3.3 3.3 0 0 0 .4-6.6 4.6 4.6 0 0 0-8.8 1.2A2.75 2.75 0 0 0 6 15.5Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    INFO_SVG =
      '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 9v5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="10" cy="6.2" r="1.05" fill="currentColor"/></svg>';
  function rowMeta(sum) {
    var parts = [];
    // A match of the server not downloaded yet has no score: its date is shown.
    if (isLive(sum) && !sum.serverOnly) {
      parts.push('<span class="library-onair">' + esc(t('library.onAir')) + '</span>');
      if (sum.currentSetNumber !== null)
        parts.push(
          '<span>' +
            esc(
              t('library.setScore', {
                n: sum.currentSetNumber,
                score:
                  sum.currentHomePoints === null || sum.currentAwayPoints === null
                    ? 'NA'
                    : sum.currentHomePoints + '–' + sum.currentAwayPoints,
              })
            ) +
            '</span>'
        );
    } else {
      var date = formatRowDate(sum.matchDate);
      parts.push('<span' + (date === 'NA' ? ' class="library-na"' : '') + '>' + esc(date) + '</span>');
    }
    if (entryOf(sum)) parts.push(entryBadge(sum));
    if (onServer(sum)) parts.push('<span class="library-cloud">' + CLOUD_SVG + esc(t('library.server')) + '</span>');
    return parts.join(SEP);
  }
  function setScoresLabel(sum) {
    var sets = Array.isArray(sum.raw && sum.raw.sets) ? sum.raw.sets : [],
      labels = [];
    sets.forEach(function (set, index) {
      var score = set.finalScore || set.score || set.currentScore || {},
        home = finite(first(score.home, score.our, score.team1, set.homeScore, set.ourScore)),
        away = finite(first(score.away, score.opponent, score.team2, set.awayScore, set.opponentScore));
      if (home !== null && away !== null)
        labels.push('S' + first(set.setNumber, set.number, index + 1) + ' ' + home + '–' + away);
    });
    return labels.length ? labels.join(' · ') : 'NA';
  }
  // SCORE and PLAYER matches open in the Spectator View only; the Coach View and the reports need the FULL entry
  // (docs/specs/UI-WIZARD.md, decision of 2026-12-18).
  // A match of the server not downloaded yet has its title and date only: its mode is unknown (null) until it is opened,
  // and the opening, which downloads it first, sends a SCORE or PLAYER match to the Spectator View (doLibraryAction).
  function fullEntry(sum) {
    var mode = entryOf(sum);
    return mode === 'FULL' || mode === null;
  }
  // Entry mode of a library match, written on its row in a frame of its colour.
  var ENTRY_LABEL = { SCORE: 'wizard.entrySCORE', PLAYER: 'wizard.entryPLAYER', FULL: 'wizard.entryFULL' };
  function entryOf(sum) {
    if (sum && sum.serverOnly) return null;
    var raw = sum && sum.raw,
      m = raw && raw.match && typeof raw.match === 'object' ? raw.match : raw;
    return window.VolleyEntryMode && m ? window.VolleyEntryMode.of(m) : 'FULL';
  }
  function entryBadge(sum) {
    var mode = entryOf(sum);
    if (!mode) return '';
    return (
      '<span class="library-entry library-entry-' + mode.toLowerCase() + '">' + esc(t(ENTRY_LABEL[mode])) + '</span>'
    );
  }
  // A small cloud marks a match the server has (read from the server, or entered here as a synchronized match); a match
  // kept on this device only shows nothing.
  function onServer(sum) {
    return !!sum && (sum.sourceType === 'server' || !!serverIdOf(sum, true));
  }
  function needsFull(action) {
    return action === 'coach' || action === 'report' || action === 'reports';
  }
  function renderActionBar() {
    var enabled =
      !!state.selected &&
      filtered().some(function (item) {
        return item.id === state.selected.id && item.sourceType === state.selected.sourceType;
      });
    document.querySelectorAll('[data-library-open]').forEach(function (button) {
      var on = enabled && (!needsFull(button.dataset.libraryOpen) || fullEntry(state.selected));
      button.disabled = !on;
      button.setAttribute('aria-disabled', on ? 'false' : 'true');
    });
    // A match kept on this device only can be sent to the club as a new synchronized match (SYS-SHARE-13).
    var upload = $('libraryUpload');
    if (upload) {
      var s = state.selected;
      upload.hidden = !(
        enabled &&
        s &&
        !s.current &&
        s.sourceType !== 'server' &&
        !serverIdOf(s) &&
        s.raw &&
        s.raw.match &&
        Array.isArray(s.raw.events) &&
        window.VolleyAccount &&
        window.VolleyAccount.signedIn() &&
        window.VolleySyncLibrary
      );
    }
    // The times of the actions for QuintesScene (UI-LIBRARY-35): a match entered with its players.
    var video = $('libraryQuintesScene'),
      entered = entryOf(state.selected);
    if (video) video.hidden = !(enabled && state.selected && entered !== 'SCORE');
    // Sharing needs a match that is on the server and an account that can create the link (slice A3a).
    var share = $('libraryShare'),
      A = window.VolleyAccount;
    if (share)
      share.hidden = !(
        enabled &&
        state.selected &&
        serverIdOf(state.selected, true) &&
        A &&
        A.signedIn() &&
        window.VolleyShare
      );
  }
  function renderLibrary() {
    if (state.rendering) return;
    state.rendering = true;
    try {
      load();
      var all = state.all.length,
        live = state.all.filter(isLive).length,
        finished = state.all.filter(isFinished).length;
      $('libraryAllCount').textContent = all;
      $('libraryLiveCount').textContent = live;
      $('libraryFinishedCount').textContent = finished;
      document.querySelectorAll('[data-library-filter]').forEach(function (button) {
        var on = button.dataset.libraryFilter === state.filter;
        button.classList.toggle('active', on);
        button.setAttribute('aria-current', on ? 'page' : 'false');
      });
      var items = ensureVisibleSelection(),
        list = $('matchLibraryList'),
        legend = $('libraryLegend');
      if (!items.length) {
        var message =
          state.filter === 'live'
            ? t('library.emptyLive')
            : state.filter === 'finished'
              ? t('library.emptyFinished')
              : t('library.emptyAll');
        list.innerHTML =
          '<div class="library-empty"><strong>' +
          esc(message) +
          '</strong><span>' +
          esc(t(!all ? 'library.emptyAllHint' : 'library.emptyFilterHint')) +
          '</span>' +
          (!all ? '<button type="button" data-empty-import>' + esc(t('library.importLabel')) + '</button>' : '') +
          '</div>';
        list.removeAttribute('aria-activedescendant');
      } else {
        list.innerHTML = items
          .map(function (sum, index) {
            var selected =
                state.selected && state.selected.id === sum.id && state.selected.sourceType === sum.sourceType,
              home = longName(sum.homeTeam, 'NA'),
              away = longName(sum.awayTeam, 'NA'),
              score = resultLabel(sum),
              label =
                home +
                ' ' +
                score +
                ' ' +
                away +
                ', ' +
                stateText(sum) +
                ', ' +
                (formatRowDate(sum.matchDate) === 'NA' ? t('library.dateUnknown') : formatRowDate(sum.matchDate)) +
                (entryOf(sum) ? ', ' + t('library.entryMode', { mode: t(ENTRY_LABEL[entryOf(sum)]) }) : '') +
                (onServer(sum) ? ', ' + t('library.onServer') : '');
            return (
              '<div id="libraryOption' +
              index +
              '" class="library-row' +
              (selected ? ' selected' : '') +
              '" role="option" aria-selected="' +
              (selected ? 'true' : 'false') +
              '" aria-label="' +
              esc(label) +
              '" data-library-row data-id="' +
              esc(sum.id) +
              '" data-source="' +
              esc(sum.sourceType) +
              '" tabindex="-1"><span class="library-check" aria-hidden="true">✓</span><span class="library-main">' +
              '<span class="library-team library-home' +
              (home === 'NA' ? ' library-na' : '') +
              '">' +
              esc(home) +
              '</span><strong class="library-score' +
              (score === 'NA' ? ' library-na' : '') +
              (isLive(sum) ? ' library-score-live' : '') +
              '">' +
              esc(score) +
              '</strong><span class="library-team library-away' +
              (away === 'NA' ? ' library-na' : '') +
              '">' +
              esc(away) +
              '</span></span><button type="button" class="library-info" data-library-info data-id="' +
              esc(sum.id) +
              '" data-source="' +
              esc(sum.sourceType) +
              '" aria-label="' +
              esc(t('library.detailsFor', { home: home, away: away })) +
              '">' +
              INFO_SVG +
              '</button><span class="library-meta" aria-hidden="true">' +
              rowMeta(sum) +
              '</span>' +
              '</div>'
            );
          })
          .join('');
        var selectedRow = list.querySelector('.library-row.selected');
        if (selectedRow) list.setAttribute('aria-activedescendant', selectedRow.id);
      }
      var serverButton = $('libraryServerRefresh');
      if (serverButton)
        serverButton.hidden = !(window.VolleyAccount && window.VolleyAccount.signedIn() && window.VolleySyncLibrary);
      // The club link (slice A3c): for the club of the signed-in account (its personal club until the clubs of slice B).
      var peopleButton = $('librarySupporters');
      if (peopleButton)
        peopleButton.hidden = !(window.VolleyAccount && window.VolleyAccount.signedIn() && window.VolleyShare);
      var clubButton = $('libraryClubLink');
      if (clubButton)
        clubButton.hidden = !(window.VolleyAccount && window.VolleyAccount.signedIn() && window.VolleyShare);
      legend.hidden = !items.length;
      if (window.VolleyLibraryStorage) window.VolleyLibraryStorage.renderBanner();
      renderActionBar();
      var offline = $('libraryOffline');
      if (offline) offline.hidden = navigator.onLine;
      $('matchLibrarySubtitle').textContent = t('library.subtitle');
      emit('match_library_viewed', { filter: state.filter, count: items.length, mode: state.mode });
    } catch (error) {
      setStatus('matchLibraryStatus', t('library.loadFailed', { reason: error.message }), 'error');
    }
    state.rendering = false;
  }
  function displayScreen(screen) {
    [
      'homeScreen',
      'setupCaptureScreen',
      'insightsScreen',
      'matchHubScreen',
      'matchLibraryScreen',
      'setupScreen',
      'teamsScreen',
      'settingsScreen',
    ].forEach(function (id) {
      var el = $(id);
      if (el) el.hidden = true;
    });
    screen.hidden = false;
    screen.scrollTop = 0;
  }
  // origin: the screen the library goes back to, « home » for the card « VOIR MATCHS » of the home (role SPECTATOR),
  // otherwise « insights » (the cards of « ANALYSE & CONSULTATION »).
  // The demonstration match of the application (statistics/data/match_demo_v4.json, served with it and kept by the
  // offline cache; the older reference match is for the tests only, and its copy and those of the previous versions V2
  // and V3 are removed from the device) is a match of the library like any other: when it is not in the list it is
  // added, read only, and the copy kept on the device is replaced, at the same place, when the served file has changed.
  // DEMO_REV names the content of the file (the first 12 hex digits of the SHA-256 of its JSON.stringify): a copy that
  // carries it is up to date, so the file is neither downloaded nor compared again (audit lot F). The unit test
  // tests/unit/demo-revision.test.js fails when the file changes without DEMO_REV. Silent when the file cannot be read.
  // The source of a match made on this device is stored as a fixed English name (kept in the saved data): it is shown
  // in the language of the interface.
  var SOURCE_LABEL = {
    'Saved local match': 'library.sourceSaved',
    'Completed local match': 'library.sourceCompleted',
    'Current match': 'library.sourceCurrent',
  };
  var DEMO_FILE = 'match_demo_v4.json',
    DEMO_REV = 'b687ff6bc8b1',
    DEMO_FORMER = ['match_record_reference.json', 'match_demo_v2.json', 'match_demo_v3.json'];
  function seedReference() {
    var all = readHistory(),
      rows = all.filter(function (row) {
        return DEMO_FORMER.indexOf(row.sourceName) < 0;
      }),
      removed = rows.length !== all.length,
      kept = rows.filter(function (row) {
        return row.sourceName === DEMO_FILE;
      })[0];
    if (kept && kept.demoRev === DEMO_REV) {
      if (!removed) return;
      writeHistory(rows);
      load();
      renderLibrary();
      return;
    }
    if (!window.fetch) return;
    fetch('statistics/data/' + DEMO_FILE)
      .then(function (response) {
        if (!response.ok) throw new Error('http ' + response.status);
        return response.json();
      })
      .then(function (raw) {
        var sum = validateImport(raw);
        load();
        var now = readHistory().filter(function (row) {
            return DEMO_FORMER.indexOf(row.sourceName) < 0;
          }),
          copy = now.filter(function (row) {
            return row.id === sum.id && row.sourceName === DEMO_FILE;
          })[0];
        if (copy) {
          copy.raw = raw;
          copy.demoRev = DEMO_REV;
        } else if (!findSum(sum.id)) {
          now.unshift({
            id: sum.id,
            raw: raw,
            sourceName: DEMO_FILE,
            sourceType: 'imported',
            importedAt: new Date().toISOString(),
            updatedAt: first(sum.updatedAt, new Date().toISOString()),
            demoRev: DEMO_REV,
          });
        } else if (!removed) return;
        writeHistory(now);
        load();
        renderLibrary();
      })
      .catch(function () {});
  }
  function openLibrary(mode, origin) {
    state.mode = mode || 'library';
    state.origin = origin === 'home' ? 'home' : 'insights';
    // « VOIR MATCHS » (role SPECTATOR): the library offers the Spectator view only, and goes back to the home.
    ['spectator', 'coach', 'reports'].forEach(function (name) {
      $('matchLibraryScreen').classList.toggle('library-mode-' + name, state.mode === name);
    });
    var backLabel = $('matchLibraryBack').querySelector('span');
    if (backLabel) backLabel.textContent = t(state.origin === 'home' ? 'nav.home' : 'nav.insightsShort');
    load();
    displayScreen($('matchLibraryScreen'));
    renderLibrary();
    $('matchLibraryList').focus({ preventScroll: true });
    seedReference();
    refreshServer(true);
    if (window.VolleySupporter) window.VolleySupporter.refresh();
  }
  function findSum(id, source) {
    return state.all.find(function (item) {
      return item.id === id && (!source || item.sourceType === source);
    });
  }
  // The MVP of the match in its details (UI-COACH-MVP-43, variant B of 2026-12-22): number and first name, « Toute
  // l'équipe », « Pas de MVP », or « Non décidé ».
  function mvpText(sum) {
    var M = window.VolleyMvpModel,
      mvp = M && sum && sum.raw ? M.of(sum.raw) : null;
    if (!mvp) return t('library.mvpUndecided');
    if (mvp.type === 'TEAM') return t('mvp.team');
    if (mvp.type === 'NONE') return t('mvp.none');
    return '#' + mvp.number + (mvp.name ? ' ' + mvp.name : '');
  }
  // The matches of the library for the MVP palmarès of the Coach View (UI-COACH-MVP-41): one entry per stored match.
  function mvpEntries() {
    load();
    var seen = {};
    // One entry per match: the current match first (its copy in the library is the same match).
    return state.all
      .filter(function (sum) {
        return sum && sum.raw && !sum.serverOnly;
      })
      .sort(function (a, b) {
        return (b.sourceType === 'active') - (a.sourceType === 'active');
      })
      .filter(function (sum) {
        if (seen[sum.id]) return false;
        seen[sum.id] = true;
        return true;
      })
      .map(function (sum) {
        var raw = sum.raw,
          m = raw.match && typeof raw.match === 'object' ? raw.match : raw,
          team = (m && m.team) || {};
        return {
          id: sum.id,
          date: String(sum.matchDate || '').slice(0, 10),
          title: matchName(sum),
          opponent: longName(sum.awayTeam, ''),
          result: resultLabel(sum),
          teamId: team.id || '',
          teamName: team.name || longName(sum.homeTeam, ''),
          mvp: window.VolleyMvpModel ? window.VolleyMvpModel.of(raw) : null,
        };
      });
  }
  function openInfo(sum) {
    if (!sum) return;
    state.info = sum;
    var origin = sum.imported ? 'Imported' : 'Captured on this device',
      fields = [
        [t('library.fieldTeams'), longName(sum.homeTeam, 'NA') + ' vs ' + longName(sum.awayTeam, 'NA')],
        [t('library.fieldDate'), formatDate(sum.matchDate)],
        [t('library.fieldScore'), resultLabel(sum)],
        [t('library.fieldSets'), setScoresLabel(sum)],
        [t('library.fieldStatus'), t(isLive(sum) ? 'library.statusLive' : 'library.statusFinished')],
        [
          t('library.fieldEntry'),
          entryOf(sum)
            ? t(ENTRY_LABEL[entryOf(sum)]) +
              ' · ' +
              t(entryOf(sum) === 'FULL' ? 'library.entryAllViews' : 'library.entrySpectatorOnly')
            : 'NA',
        ],
        [t('library.fieldMvp'), mvpText(sum)],
        [
          t('library.fieldStorage'),
          t(
            sum.sourceType === 'server'
              ? 'library.storageServer'
              : onServer(sum)
                ? 'library.storageBoth'
                : 'library.storageLocal'
          ),
        ],
        [t('library.fieldOrigin'), t(sum.imported ? 'library.originImported' : 'library.originLocal')],
        [t('library.fieldAccess'), t(sum.imported ? 'library.accessReadOnly' : 'library.accessLocal')],
        [
          t('library.fieldSource'),
          SOURCE_LABEL[sum.sourceName] ? t(SOURCE_LABEL[sum.sourceName]) : sum.sourceName || 'NA',
        ],
      ];
    $('matchInfoFields').innerHTML = fields
      .map(function (field) {
        return (
          '<dt>' +
          esc(field[0]) +
          '</dt><dd class="' +
          (field[1] === 'NA' ? 'library-na' : '') +
          '">' +
          esc(field[1]) +
          '</dd>'
        );
      })
      .join('');
    renderServerDelete(sum, false);
    openDialog($('matchInfoDialog'));
    emit('match_library_details_opened', { status: stateLabel(sum), origin: origin });
  }
  // « SUPPRIMER DU SERVEUR » (privacy, mock-up 3): an admin of the active club erases a match of the server for the
  // whole club; the copy on this device stays. Not offered for the match being captured here.
  function serverDeletable(sum) {
    var A = window.VolleyAccount,
      L = window.VolleySyncLibrary,
      id = sum && (sum.serverId || serverIdOf(sum));
    if (!A || !L || !L.deleteMatch || !A.signedIn() || !id || (sum.current && isActive(sum))) return null;
    var active = A.cachedClubId(),
      club = A.cachedClubs().filter(function (c) {
        return c.id === active;
      })[0];
    return club && club.role === 'ADMIN' ? id : null;
  }
  function renderServerDelete(sum, confirming) {
    var box = $('matchInfoServer'),
      id = serverDeletable(sum);
    if (!box) return;
    box.hidden = !id;
    if (!id) return (box.innerHTML = '');
    box.innerHTML = confirming
      ? '<h3 class="library-server-delete-title">' +
        esc(t('library.serverDeleteTitle')) +
        '</h3><ul class="library-server-delete-list"><li>' +
        esc(t('library.serverDeleteAll')) +
        '</li><li>' +
        esc(t('library.serverDeleteLinks')) +
        '</li><li>' +
        esc(t('library.serverDeleteLocal')) +
        '</li></ul><div class="library-server-delete-actions"><button type="button" class="library-server-delete-go" data-server-delete-go>' +
        esc(t('library.serverDelete')) +
        '</button><button type="button" data-server-delete-cancel>' +
        esc(t('common.cancel')) +
        '</button></div><p class="library-server-delete-msg" role="status" aria-live="polite"></p>'
      : '<button type="button" class="library-server-delete" data-server-delete>' +
        esc(t('library.serverDelete')) +
        '</button>';
  }
  function deleteFromServer(sum) {
    var id = serverDeletable(sum),
      box = $('matchInfoServer'),
      go = box && box.querySelector('[data-server-delete-go]'),
      msg = box && box.querySelector('.library-server-delete-msg');
    if (!id || !go) return;
    go.disabled = true;
    if (msg) msg.textContent = t('library.serverDeleting');
    window.VolleySyncLibrary.deleteMatch(id).then(function (r) {
      if (!r.ok) {
        go.disabled = false;
        if (msg) msg.textContent = t('library.serverDeleteFailed', { reason: r.error });
        return;
      }
      var c = storageGet(KSRV, null);
      if (c && Array.isArray(c.matches)) {
        c.matches = c.matches.filter(function (m) {
          return m.id !== id;
        });
        storageSet(KSRV, c);
      }
      closeDialog($('matchInfoDialog'));
      renderLibrary();
      setStatus('matchLibraryStatus', t('library.serverDeleted'), 'success');
      emit('match_library_server_deleted', {});
    });
  }
  function prepareReplay(sum) {
    persistSelected(sum);
    sessionStorage.removeItem(KU);
    if (sum.current && isActive(sum)) {
      sessionStorage.removeItem(KR);
      sessionStorage.removeItem(KRS);
    } else {
      sessionStorage.setItem(KR, JSON.stringify(sum.raw));
      sessionStorage.setItem(KRS, sum.sourceName || 'match.json');
    }
  }
  function openCoach(sum) {
    if (!sum) return;
    prepareReplay(sum);
    var coach = $('coachScreen');
    if (coach) coach.dataset.returnScreen = 'matchLibraryScreen';
    if (window.VolleyCoach && window.VolleyCoach.open) window.VolleyCoach.open();
    else setStatus('matchLibraryStatus', t('library.coachUnavailable'), 'error');
    followServerMatch(sum);
  }
  // SYS-SHARE-02: the Coach View of a server match follows it without a manual reload. A light read of the match every
  // few seconds; the whole document is downloaded again only when the server is ahead of the copy on the device.
  var coachFollow = null;
  function stopFollowing() {
    if (coachFollow) clearInterval(coachFollow.timer);
    coachFollow = null;
  }
  function followServerMatch(sum) {
    stopFollowing();
    var L = window.VolleySyncLibrary,
      id = sum && (sum.serverId || serverIdOf(sum));
    if (!L || !L.matchState || !id || sum.sourceType !== 'server') return;
    var follow = (coachFollow = {
      busy: false,
      sequence: sum.lastSequence || (sum.raw && sum.raw.serverSequence) || 0,
    });
    follow.timer = setInterval(function () {
      var screen = $('coachScreen');
      if (coachFollow !== follow || !screen || screen.hidden) return stopFollowing();
      if (follow.busy) return;
      follow.busy = true;
      L.matchState(id)
        .then(function (s) {
          if (coachFollow !== follow || !s.ok || s.lastSequence === follow.sequence) return null;
          return L.fetchDocument(id).then(function (r) {
            if (coachFollow !== follow || !r.ok) return;
            follow.sequence = r.lastSequence;
            r.document.serverSequence = r.lastSequence;
            var fresh = upsertHistory(r.document, 'Server', null, 'server');
            persistSelected(fresh);
            sessionStorage.setItem(KR, JSON.stringify(fresh.raw));
            if (window.VolleyCoach && window.VolleyCoach.render) window.VolleyCoach.render();
          });
        })
        .catch(function () {})
        .then(function () {
          follow.busy = false;
        });
    }, 3000);
  }
  function openSpectator(sum, tab) {
    if (!sum) return;
    persistSelected(sum);
    localStorage.setItem(window.VolleyDomain.STORAGE.spectatorArchive, JSON.stringify(sum.raw));
    localStorage.setItem(window.VolleyDomain.STORAGE.spectatorArchiveName, sum.sourceName || 'match.json');
    sessionStorage.setItem(KR, JSON.stringify(sum.raw));
    sessionStorage.setItem(KRS, sum.sourceName || 'match.json');
    window.VolleySpectatorShare
      ? window.VolleySpectatorShare.forget()
      : sessionStorage.removeItem(window.VolleyDomain.STORAGE.shareToken);
    location.href = 'spectator.html#' + (tab || 'live-score');
  }
  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else dialog.setAttribute('open', '');
  }
  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
  }
  function clearCurrent() {
    localStorage.removeItem(KM);
    localStorage.removeItem(KE);
    localStorage.removeItem(KD);
  }
  function beginSetup() {
    sessionStorage.setItem(STAGE, 'setup');
    location.reload();
  }
  function newMatch(event) {
    load();
    if (!state.active) {
      emit('match_capture_new_selected', { hasActiveMatch: false });
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    $('matchHubDecisionText').textContent = t('hub.decisionText', { name: matchName(state.active) });
    openDialog($('matchHubDecision'));
    emit('match_capture_new_selected', { hasActiveMatch: true });
  }
  function validateImport(raw) {
    if (hasUnsafeKey(raw)) throw new Error(t('library.errorUnsafe'));
    var check =
      window.VolleyStatsAdapter && window.VolleyStatsAdapter.validate ? window.VolleyStatsAdapter.validate(raw) : null;
    if (!check || !check.valid)
      throw new Error(
        check && check.errors && check.errors.length ? check.errors.join(' ') : t('library.errorStructure')
      );
    var sum = summaryFrom(raw, 'Imported match', { sourceType: 'imported' });
    if (!sum) throw new Error(t('library.errorMissingId'));
    if (
      !text(first(sum.homeTeam.name, sum.homeTeam.shortName, '')) ||
      !text(first(sum.awayTeam.name, sum.awayTeam.shortName, ''))
    )
      throw new Error(t('library.errorTeams'));
    return sum;
  }
  function chooseFile() {
    var input = $('matchLibraryFile');
    input.value = '';
    input.click();
    emit('match_library_import_selected', {});
  }
  function importFailure(message, category) {
    setStatus('matchLibraryStatus', t('library.importFailed', { reason: message }), 'error');
    emit('match_library_import_failed', { errorCategory: category || 'validation' });
  }
  function importRaw(raw, fileName) {
    var sum;
    try {
      sum = validateImport(raw);
    } catch (error) {
      importFailure(t('library.errorInvalidFile'), 'validation');
      return;
    }
    load();
    var existing = state.all.find(function (item) {
      return item.id === sum.id;
    });
    if (existing) {
      persistSelected(existing);
      persistFilter('all');
      setStatus('matchLibraryStatus', t('library.alreadyIn'), 'success');
      renderLibrary();
      state.pendingImport = raw;
      state.pendingFileName = fileName;
      $('matchHubDuplicateText').textContent = t('library.duplicateText');
      $('matchHubOpenExisting').dataset.matchId = sum.id;
      openDialog($('matchHubDuplicate'));
      return;
    }
    try {
      var imported = upsertHistory(raw, fileName, null, 'imported');
      persistSelected(imported);
      persistFilter('all');
      setStatus('matchLibraryStatus', t('library.imported'), 'success');
      renderLibrary();
    } catch (error) {
      importFailure(error.message, 'persistence');
    }
  }
  function onFile() {
    var file = this.files && this.files[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      importFailure(t('library.errorSize'), 'size');
      return;
    }
    if (!/\.json$/i.test(file.name)) {
      importFailure(t('library.errorType'), 'type');
      return;
    }
    var reader = new FileReader();
    reader.onerror = function () {
      importFailure(t('library.errorRead'), 'read');
    };
    reader.onload = function () {
      var raw;
      try {
        raw = JSON.parse(reader.result);
      } catch (error) {
        importFailure(t('library.errorSyntax'), 'parse');
        return;
      }
      importRaw(raw, file.name);
    };
    reader.readAsText(file);
  }
  function rawEvents(sum) {
    var raw = (sum && sum.raw) || {};
    return Array.isArray(raw.events) ? raw.events : [];
  }
  function safeName(value) {
    return (
      text(value || 'match')
        .replace(/[^a-z0-9_-]+/gi, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 80) || 'match'
    );
  }
  function download(name, type, content) {
    var blob = new Blob([content], { type: type }),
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
  function reportHtml(sum) {
    var events = rawEvents(sum),
      rows = events
        .map(function (e, index) {
          return (
            '<tr><td>' +
            (index + 1) +
            '</td><td>' +
            esc(first(e.set, e.setNumber, 'NA')) +
            '</td><td>' +
            esc(first(e.player, e.playerId, 'NA')) +
            '</td><td>' +
            esc(first(e.action, e.actionType, e.eventType, 'NA')) +
            '</td><td>' +
            esc(first(e.result, e.evaluation, 'NA')) +
            '</td><td>' +
            esc(first(e.scoreA, e.homeScore, '0')) +
            ' – ' +
            esc(first(e.scoreB, e.awayScore, '0')) +
            '</td></tr>'
          );
        })
        .join('');
    return (
      '<!doctype html><html lang="' +
      window.VolleyI18n.lang() +
      '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>' +
      esc(t('reports.titleNamed', { name: matchName(sum) })) +
      '</title><style>body{font:14px Arial;margin:24px;color:#17212b}h1{color:#123b62}.badge{display:inline-block;padding:5px 8px;border:1px solid #6a52bf;border-radius:99px}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{padding:7px;border:1px solid #ccd6df;text-align:left}th{background:#eaf2f8}</style></head><body><span class="badge">' +
      esc(t('reports.readOnly')) +
      ' · ' +
      esc(stateText(sum)) +
      '</span><h1>' +
      esc(matchName(sum)) +
      '</h1><p>' +
      esc(formatDate(sum.matchDate)) +
      ' · ' +
      esc(resultLabel(sum)) +
      ' · ' +
      esc(t('reports.eventsCount', { count: events.length })) +
      '</p><table><thead><tr><th>#</th><th>' +
      esc(t('reports.colSet')) +
      '</th><th>' +
      esc(t('capture.colPlayer')) +
      '</th><th>' +
      esc(t('capture.colAction')) +
      '</th><th>' +
      esc(t('capture.colResult')) +
      '</th><th>' +
      esc(t('capture.colScore')) +
      '</th></tr></thead><tbody>' +
      rows +
      '</tbody></table><p>' +
      esc(t('reports.generatedBy', { version: appVersion() })) +
      '</p></body></html>'
    );
  }
  function reportCsv(sum) {
    var rows = ['Sequence,Set,Player,Action,Result,HomeScore,AwayScore'];
    rawEvents(sum).forEach(function (e, index) {
      function csv(v) {
        return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      }
      rows.push(
        [
          index + 1,
          first(e.set, e.setNumber, ''),
          first(e.player, e.playerId, ''),
          first(e.action, e.actionType, e.eventType, ''),
          first(e.result, e.evaluation, ''),
          first(e.scoreA, e.homeScore, 0),
          first(e.scoreB, e.awayScore, 0),
        ]
          .map(csv)
          .join(',')
      );
    });
    return rows.join('\r\n');
  }
  function openReports(sum) {
    if (!sum) return;
    persistSelected(sum);
    state.report = sum;
    $('matchReportText').textContent =
      matchName(sum) +
      ' · ' +
      stateText(sum) +
      ' · ' +
      t('reports.readOnly') +
      ' · ' +
      t('reports.eventsCount', { count: rawEvents(sum).length });
    prepareFullReport(sum);
    openDialog($('matchReportDialog'));
  }
  // Full match report (UI-REPORTS-GENERATION): the model is built once when the dialog opens; HTML, PDF and the player
  // page are rendered from it, so they share the same figures, generation id and log hash.
  function prepareFullReport(sum) {
    var status = $('matchReportStatus'),
      select = $('matchReportPlayer'),
      result = window.VolleyReportBuild
        ? window.VolleyReportBuild.build(sum.raw, { appVersion: appVersion() })
        : { error: 'unavailable' };
    state.reportModel = result.model || null;
    ['matchReportFull', 'matchReportPdf', 'matchReportPlayerBtn'].forEach(function (id) {
      $(id).disabled = !state.reportModel;
    });
    select.disabled = !state.reportModel;
    select.innerHTML = state.reportModel
      ? state.reportModel.players
          .map(function (p) {
            return (
              '<option value="' + esc(p.id) + '">#' + esc(p.number) + (p.name ? ' ' + esc(p.name) : '') + '</option>'
            );
          })
          .join('')
      : '';
    status.hidden = !!state.reportModel;
    status.textContent = state.reportModel
      ? ''
      : window.VolleyReportBuild
        ? window.VolleyReportBuild.errorText(result)
        : '';
  }
  function fullReportFile(player) {
    var m = state.reportModel,
      p = player
        ? m.players.filter(function (x) {
            return x.id === player;
          })[0]
        : null;
    return {
      name: window.VolleyReportHtml.fileName(m, p, 'html'),
      html: window.VolleyReportBuild.html(m, player),
    };
  }
  // PDF through the browser print engine (Method A): the report opens in a new window and its print dialog opens;
  // where a new window is not allowed, the HTML is downloaded and printed from there.
  function printReport() {
    var f = fullReportFile(null),
      url = URL.createObjectURL(new Blob([f.html], { type: 'text/html' })),
      win = window.open(url + '#print', '_blank');
    if (!win) {
      download(f.name, 'text/html', f.html);
      $('matchReportStatus').hidden = false;
      $('matchReportStatus').textContent = t('reports.pdfFallback');
    }
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 60000);
  }
  function doLibraryAction(action, sum) {
    // Enter and double click open the Coach View: a SCORE or PLAYER match opens in the Spectator View instead.
    if (needsFull(action) && sum && !fullEntry(sum)) action = 'spectator';
    if (!sum) return;
    persistSelected(sum);
    if (sum.sourceType === 'server' && action !== 'select' && !sum.openedFresh) {
      // A match of the server is downloaded (or refreshed) first; offline, a copy already kept still opens.
      downloadServerMatch(sum).then(function (fresh) {
        if (fresh) {
          fresh.openedFresh = true;
          doLibraryAction(action, fresh);
        }
      });
      return;
    }
    if (action === 'select') {
      renderLibrary();
      return;
    }
    if (action === 'continue' && sum.current && isActive(sum)) {
      $('homeContinue').click();
      return;
    }
    if (action === 'coach') {
      openCoach(sum);
      return;
    }
    if (action === 'spectator') {
      openSpectator(sum, 'live-score');
      return;
    }
    if (action === 'report') {
      openReports(sum);
    }
  }
  // A match of the server is read first, as when it is opened.
  function exportVideoTimes(sum) {
    if (sum.sourceType === 'server' && !sum.openedFresh)
      return downloadServerMatch(sum).then(function (fresh) {
        if (!fresh) return;
        fresh.openedFresh = true;
        exportVideoTimes(fresh);
      });
    window.VolleyQuintesScene.openPicker(sum.raw, longName(sum.homeTeam, '') + ' – ' + longName(sum.awayTeam, ''));
  }
  function moveLibrarySelection(direction) {
    var items = filtered();
    if (!items.length) return;
    var index = state.selected
      ? items.findIndex(function (item) {
          return item.id === state.selected.id && item.sourceType === state.selected.sourceType;
        })
      : -1;
    if (direction === 'first') index = 0;
    else if (direction === 'last') index = items.length - 1;
    else index = Math.max(0, Math.min(items.length - 1, index + (direction === 'previous' ? -1 : 1)));
    persistSelected(items[index]);
    renderLibrary();
    $('matchLibraryList').focus();
  }
  function render() {
    renderCapture();
    if ($('matchLibraryScreen') && !$('matchLibraryScreen').hidden) renderLibrary();
  }
  function bind() {
    $('homeNew').addEventListener('click', newMatch, true);
    $('homeContinue').addEventListener(
      'click',
      function () {
        if (!this.disabled)
          emit('match_capture_continue_selected', { matchStatus: state.active && state.active.status });
      },
      true
    );
    $('matchHubRetry').addEventListener('click', function () {
      this.hidden = true;
      setStatus('matchHubStatus', '');
      renderCapture();
    });
    document.querySelectorAll('[data-library-mode]').forEach(function (button) {
      button.addEventListener('click', function () {
        openLibrary(button.dataset.libraryMode, button.closest('#insightsScreen') ? 'insights' : 'home');
      });
    });
    $('matchLibraryBack').addEventListener('click', function () {
      if (state.origin === 'home') {
        displayScreen($('homeScreen'));
        $('homeWatch').focus();
        return;
      }
      displayScreen($('insightsScreen'));
      $('insightsMatchLibrary').focus();
    });
    $('matchLibraryImport').addEventListener('click', chooseFile);
    $('matchLibraryFile').addEventListener('change', onFile);
    document.querySelector('.library-filters').addEventListener('click', function (event) {
      var button = event.target.closest('[data-library-filter]');
      if (!button) return;
      persistFilter(button.dataset.libraryFilter);
      renderLibrary();
    });
    $('matchLibraryList').addEventListener('click', function (event) {
      if (event.target.closest('[data-empty-import]')) {
        chooseFile();
        return;
      }
      var info = event.target.closest('[data-library-info]');
      if (info) {
        event.stopPropagation();
        openInfo(findSum(info.dataset.id, info.dataset.source));
        return;
      }
      var row = event.target.closest('[data-library-row]');
      if (!row) return;
      persistSelected(findSum(row.dataset.id, row.dataset.source));
      renderLibrary();
      $('matchLibraryList').focus();
    });
    $('matchLibraryList').addEventListener('dblclick', function (event) {
      var row = event.target.closest('[data-library-row]');
      if (row && !event.target.closest('[data-library-info]'))
        doLibraryAction('coach', findSum(row.dataset.id, row.dataset.source));
    });
    $('matchLibraryList').addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        moveLibrarySelection(
          event.key === 'ArrowDown'
            ? 'next'
            : event.key === 'ArrowUp'
              ? 'previous'
              : event.key === 'Home'
                ? 'first'
                : 'last'
        );
      } else if (event.key === 'Enter' && state.selected) {
        event.preventDefault();
        doLibraryAction('coach', state.selected);
      }
    });
    // The active club changed in the Settings: the library shows the matches of that club (SYS-SHARE-24).
    window.addEventListener('volleylive:club-changed', function () {
      renderLibrary();
      refreshServer(true);
    });
    var refresh = $('libraryServerRefresh');
    if (refresh)
      refresh.addEventListener('click', function () {
        refreshServer(false);
      });
    var supportersButton = $('librarySupporters');
    if (supportersButton)
      supportersButton.addEventListener('click', function () {
        var A = window.VolleyAccount;
        if (!A || !window.VolleyShare) return;
        Promise.resolve(A.cachedClubId() || A.personalClubId()).then(function (id) {
          if (id) window.VolleyShare.openSupporters(id, t('supporters.button'));
          else setStatus('matchLibraryStatus', t('share.error', { reason: 'NETWORK' }), 'error');
        });
      });
    var clubLinkButton = $('libraryClubLink');
    if (clubLinkButton)
      clubLinkButton.addEventListener('click', function () {
        var A = window.VolleyAccount;
        if (!A || !window.VolleyShare) return;
        // The id of the club is cached after the first use; without network and without cache nothing can be shared.
        Promise.resolve(A.cachedClubId() || A.personalClubId()).then(function (id) {
          if (id) window.VolleyShare.openClub(id, t('share.clubButton'));
          else setStatus('matchLibraryStatus', t('share.error', { reason: 'NETWORK' }), 'error');
        });
      });
    var uploadButton = $('libraryUpload');
    if (uploadButton)
      uploadButton.addEventListener('click', function () {
        var sum = state.selected,
          A = window.VolleyAccount,
          L = window.VolleySyncLibrary;
        if (!sum || !A || !L || uploadButton.disabled) return;
        uploadButton.disabled = true;
        setStatus('matchLibraryStatus', t('library.uploading'), '');
        Promise.resolve(A.cachedClubId() || A.activeClubId())
          .then(function (clubId) {
            return L.uploadDocument(sum.raw, clubId);
          })
          .then(function (r) {
            uploadButton.disabled = false;
            if (!r.ok) return setStatus('matchLibraryStatus', t('library.uploadFailed', { reason: r.error }), 'error');
            setStatus('matchLibraryStatus', t('library.uploaded'), 'success');
            return refreshServer(true);
          });
      });
    var shareButton = $('libraryShare');
    if (shareButton)
      shareButton.addEventListener('click', function () {
        var sum = state.selected,
          id = serverIdOf(sum, true);
        if (sum && id && window.VolleyShare)
          window.VolleyShare.open(id, longName(sum.homeTeam, '') + ' – ' + longName(sum.awayTeam, ''));
      });
    $('libraryQuintesScene').addEventListener('click', function () {
      if (state.selected) exportVideoTimes(state.selected);
    });
    document.querySelector('.library-action-bar').addEventListener('click', function (event) {
      var button = event.target.closest('[data-library-open]');
      if (!button || button.disabled || !state.selected) return;
      doLibraryAction(button.dataset.libraryOpen, state.selected);
    });
    $('matchInfoServer').addEventListener('click', function (event) {
      var el = event.target.closest('[data-server-delete],[data-server-delete-go],[data-server-delete-cancel]');
      if (!el || el.disabled || !state.info) return;
      if (el.hasAttribute('data-server-delete-go')) deleteFromServer(state.info);
      else renderServerDelete(state.info, el.hasAttribute('data-server-delete'));
    });
    document.querySelectorAll('[data-dialog-close]').forEach(function (button) {
      button.addEventListener('click', function () {
        closeDialog(button.closest('dialog'));
      });
    });
    $('matchHubContinueCurrent').addEventListener('click', function () {
      closeDialog($('matchHubDecision'));
      $('homeContinue').click();
    });
    $('matchHubSaveStart').addEventListener('click', function () {
      // The current match is cleared only once it has been saved: when saving fails (storage full, export
      // refused...), it is kept and the user is told why.
      try {
        if (window.VolleyShell && window.VolleyShell.saveMatchJson) window.VolleyShell.saveMatchJson();
        var raw = archiveCurrent();
        if (raw) upsertHistory(raw, 'Saved local match', null, 'finished');
      } catch (e) {
        console.error('VolleyLive: the current match could not be saved', e);
        $('matchHubDecisionText').textContent = t('hub.saveFailed', {
          reason: (e && e.message) || t('runtime.unknownError'),
        });
        return;
      }
      clearCurrent();
      beginSetup();
    });
    $('matchHubDiscardStart').addEventListener('click', function () {
      clearCurrent();
      beginSetup();
    });
    $('matchHubOpenExisting').addEventListener('click', function () {
      load();
      var id = this.dataset.matchId,
        sum = state.all.find(function (item) {
          return item.id === id;
        });
      closeDialog($('matchHubDuplicate'));
      if (sum) {
        persistSelected(sum);
        persistFilter('all');
        renderLibrary();
      }
    });
    $('matchHubImportCopy').addEventListener('click', function () {
      if (!state.pendingImport) return;
      try {
        var copyId =
            (summaryFrom(state.pendingImport, 'copy', { sourceType: 'imported' }).id || 'match') +
            '-copy-' +
            Date.now(),
          sum = upsertHistory(state.pendingImport, state.pendingFileName, copyId, 'imported');
        closeDialog($('matchHubDuplicate'));
        state.pendingImport = null;
        persistSelected(sum);
        persistFilter('all');
        setStatus('matchLibraryStatus', t('library.importedCopy'), 'success');
        renderLibrary();
      } catch (error) {
        importFailure(error.message, 'duplicate');
      }
    });
    $('matchReportFull').addEventListener('click', function () {
      if (!state.reportModel) return;
      var f = fullReportFile(null);
      download(f.name, 'text/html', f.html);
    });
    $('matchReportPdf').addEventListener('click', function () {
      if (state.reportModel) printReport();
    });
    $('matchReportPlayerBtn').addEventListener('click', function () {
      var id = $('matchReportPlayer').value;
      if (!state.reportModel || !id) return;
      var f = fullReportFile(id);
      download(f.name, 'text/html', f.html);
    });
    $('matchReportHtml').addEventListener('click', function () {
      if (state.report)
        download(safeName(matchName(state.report)) + '_report.html', 'text/html', reportHtml(state.report));
    });
    $('matchReportCsv').addEventListener('click', function () {
      if (state.report)
        download(safeName(matchName(state.report)) + '_events.csv', 'text/csv', reportCsv(state.report));
    });
    $('matchReportJson').addEventListener('click', function () {
      if (state.report)
        download(
          safeName(matchName(state.report)) + '.json',
          'application/json',
          JSON.stringify(state.report.raw, null, 2)
        );
    });
    window.addEventListener('online', render);
    window.addEventListener('offline', render);
    window.addEventListener('pageshow', render);
    window.addEventListener('focus', render);
    var capture = $('matchHubScreen'),
      library = $('matchLibraryScreen');
    if (window.MutationObserver) {
      new MutationObserver(function (records) {
        records.forEach(function (record) {
          if (record.attributeName === 'hidden' && !capture.hidden) renderCapture();
        });
      }).observe(capture, { attributes: true });
      new MutationObserver(function (records) {
        records.forEach(function (record) {
          if (record.attributeName === 'hidden' && !library.hidden) renderLibrary();
        });
      }).observe(library, { attributes: true });
    }
  }
  // Sign-out on a shared device (rule O5): the copies downloaded from the server and the list of the account leave the
  // device; matches captured here as local matches stay. They come back with a new sign-in (the cloud lines).
  function forgetServerCopies() {
    writeHistory(
      readHistory().filter(function (row) {
        return row.sourceType !== 'server';
      })
    );
    try {
      localStorage.removeItem(KSRV);
    } catch (e) {
      /* storage unavailable: nothing to remove */
    }
    state.selected = state.selected && state.selected.sourceType === 'server' ? null : state.selected;
    render();
  }
  // The sign-out also happens out of this page (the console, « Connexion », a deleted account), or the device passes from
  // one account to another: at the start and at every change, the copies of an account that is not the signed-in one leave
  // the device. A session waiting for the network is not a sign-out.
  function dropForeignCopies() {
    var A = window.VolleyAccount;
    if (!A || !A.configured()) return;
    var list = storageGet(KSRV, null),
      copies = readHistory().some(function (row) {
        return row.sourceType === 'server';
      });
    if (!list && !copies) return;
    if (A.signedIn() ? list && list.userId !== A.userId() : !A.sessionKept()) forgetServerCopies();
  }
  function watchSignOut() {
    var A = window.VolleyAccount;
    if (!A || !A.onChange) return;
    A.onChange(dropForeignCopies);
    Promise.resolve(A.ready()).then(dropForeignCopies);
  }
  function init() {
    var hub = $('matchHub');
    if (!hub) return;
    hub.setAttribute('aria-busy', 'true');
    if (window.VolleyLibraryStorage)
      window.VolleyLibraryStorage.connect({
        read: readHistory,
        write: function (rows) {
          storageSet(KH, rows);
        },
        render: render,
        current: function () {
          var sum = summaryFrom(archiveCurrent(), 'Current match', { sourceType: 'active' });
          return sum ? sum.id : null;
        },
        describe: function (row) {
          var sum = summaryFrom(row.raw, row.sourceName, row);
          if (!sum) return null;
          var date = formatRowDate(sum.matchDate);
          return {
            title:
              text(first(sum.homeTeam.name, sum.homeTeam.shortName, '')) +
              ' – ' +
              text(first(sum.awayTeam.name, sum.awayTeam.shortName, '')),
            date: date === 'NA' ? '' : date,
          };
        },
      });
    bind();
    watchSignOut();
    render();
    hub.setAttribute('aria-busy', 'false');
    window.VolleyMatchHub = {
      refresh: render,
      summaryFrom: summaryFrom,
      validateImport: validateImport,
      openViewer: openSpectator,
      openReports: openReports,
      openLibrary: openLibrary,
      mvpEntries: mvpEntries,
      archiveCurrent: archiveCurrent,
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
