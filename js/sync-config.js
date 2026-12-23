/* Server connection of the synchronized mode (SYS-SERVER). Only PUBLIC values live here: the project URL and the
 * publishable key, which is designed to ship in a browser (the database rules protect the data). Never put a
 * secret or service key in this file.
 * The publishable key of the project ships with the build (S01 of the 1.0 pass: nothing to set up on a device); it
 * is the key of the test project until the production project exists.
 * Development: other values can also be set on a device, without touching the file:
 *   localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({ url: '…', key: 'sb_publishable_…' }))
 * An empty key leaves the application in local mode only.
 * Spec: docs/specs/SYS-SHARE.md, SYS-SEC. */
(function () {
  'use strict';
  var STORED = 'volleyLive.syncConfig.v1';
  // The project of this build. A share or supporter link carries a project and a key for a device that was never set
  // up; only this project is accepted, so that a crafted link cannot point the device at another server (audit D1).
  var PROJECT = 'ihnbrgiidyrejisvcysj';
  var KEY = 'sb_publishable_NaXMNCV2aGE_aWCcmIAuVw_FfUGJWBw';
  window.VolleySyncHome = {
    project: PROJECT,
    accepts: function (project) {
      return project === PROJECT;
    },
  };
  var cfg = { url: 'https://' + PROJECT + '.supabase.co', key: KEY };
  try {
    var o = JSON.parse(localStorage.getItem(STORED) || 'null');
    if (o && o.url && o.key) cfg = { url: String(o.url), key: String(o.key) };
  } catch (e) {
    /* corrupt value: ignored */
  }
  window.VolleySyncConfig = cfg;
})();
