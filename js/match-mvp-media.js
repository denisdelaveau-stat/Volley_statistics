/* VolleyLive — the logo of the club for the MVP card (UI-COACH-MVP M4b; no photo of a player or a team since
   2026-12-26, product owner: only the logos of the clubs). They are set in the web console and kept in the private bucket « club-media » of the server
   (supabase/migrations/019_club_media.sql). The match knows its club (capture.clubId) and its team name: team_media
   gives the paths, the files are downloaded once and kept on the device (IndexedDB), so the card is drawn offline too.
   Nothing here is shown anywhere but on the card the coach makes. Spec: docs/specs/UI-COACH-MVP.md.

     VolleyMvpMedia.load(raw, mvp) -> Promise of { logo } (HTMLImageElement or null), never rejected;
                                      at most TIMEOUT ms, then the card is drawn without what is missing */
(function () {
  'use strict';
  var BUCKET = 'club-media';
  var DB = 'volleyMvpMedia';
  var STORE = 'files';
  var TIMEOUT = 6000;

  // The last team_media answer per club and team, for offline use (SYS-DATA `mvpMediaPaths`).
  function storageKey() {
    var S = window.VolleyDomain && window.VolleyDomain.STORAGE;
    return S && S.mvpMediaPaths;
  }
  function readPaths() {
    try {
      return (storageKey() && JSON.parse(localStorage.getItem(storageKey()) || '{}')) || {};
    } catch (error) {
      return {};
    }
  }
  function writePaths(key, paths) {
    if (!storageKey()) return;
    try {
      var all = readPaths();
      all[key] = paths;
      localStorage.setItem(storageKey(), JSON.stringify(all));
    } catch (error) {
      /* storage full: the card is drawn without the media next time offline */
    }
  }

  // ------------------------------------------------------------------------------------------ device copy (IndexedDB)
  function openDb() {
    return new Promise(function (resolve) {
      if (!window.indexedDB) return resolve(null);
      var req;
      try {
        req = window.indexedDB.open(DB, 1);
      } catch (error) {
        return resolve(null);
      }
      req.onupgradeneeded = function () {
        req.result.createObjectStore(STORE);
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        resolve(null);
      };
    });
  }
  function getBlob(db, path) {
    return new Promise(function (resolve) {
      if (!db) return resolve(null);
      try {
        var req = db.transaction(STORE, 'readonly').objectStore(STORE).get(path);
        req.onsuccess = function () {
          resolve(req.result || null);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (error) {
        resolve(null);
      }
    });
  }
  function putBlob(db, path, blob) {
    if (!db) return;
    try {
      db.transaction(STORE, 'readwrite').objectStore(STORE).put(blob, path);
    } catch (error) {
      /* quota: kept for this session only */
    }
  }

  // ------------------------------------------------------------------------------------------ server
  function client() {
    var acc = window.VolleyAccount;
    try {
      return acc && acc.configured && acc.configured() && acc.signedIn && acc.signedIn() ? acc.client() : null;
    } catch (error) {
      return null;
    }
  }
  function askPaths(c, clubId, team) {
    if (!c) return Promise.resolve(null);
    return Promise.resolve(c.rpc('team_media', { p_club: clubId, p_team_name: team })).then(
      function (r) {
        return r && !r.error && r.data ? r.data : null;
      },
      function () {
        return null;
      }
    );
  }
  function download(c, path) {
    if (!c || !c.storage) return Promise.resolve(null);
    return Promise.resolve(c.storage.from(BUCKET).download(path)).then(
      function (r) {
        return r && !r.error && r.data ? r.data : null;
      },
      function () {
        return null;
      }
    );
  }
  function image(blob) {
    return new Promise(function (resolve) {
      if (!blob) return resolve(null);
      var url = URL.createObjectURL(blob),
        img = new Image();
      img.onload = function () {
        resolve(img);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }
  // One file: the device copy first, else the server (then kept on the device).
  function file(db, c, path) {
    if (!path) return Promise.resolve(null);
    return getBlob(db, path)
      .then(function (blob) {
        if (blob) return blob;
        return download(c, path).then(function (b) {
          if (b) putBlob(db, path, b);
          return b;
        });
      })
      .then(image);
  }

  function load(raw, mvp) {
    var m = raw && raw.match && typeof raw.match === 'object' ? raw.match : raw;
    var clubId = m && m.capture && m.capture.clubId,
      team = m && m.team && m.team.name;
    var none = { logo: null };
    if (!clubId || !team || !mvp) return Promise.resolve(none);
    var key = clubId + '|' + team,
      c = client();
    var work = askPaths(c, clubId, team)
      .then(function (paths) {
        if (paths) writePaths(key, paths);
        else paths = readPaths()[key] || null; // offline: the last answer
        var logo = paths && paths.logo;
        if (!logo) return none;
        return openDb()
          .then(function (db) {
            return file(db, c, logo);
          })
          .then(function (img) {
            return { logo: img || null };
          });
      })
      .catch(function () {
        return none;
      });
    var late = new Promise(function (resolve) {
      setTimeout(function () {
        resolve(none);
      }, TIMEOUT);
    });
    return Promise.race([work, late]);
  }

  window.VolleyMvpMedia = { load: load, BUCKET: BUCKET };
})();
