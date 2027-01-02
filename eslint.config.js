// ESLint configuration for VolleyLive.
// The app ships classic browser scripts (no modules, no build step) that share globals on `window`.
const js = require('@eslint/js');
const globals = require('globals');

// Globals defined by one script and read by others. Keep this list in sync with docs/specs/SYS-ARCH.md (7.2).
const projectGlobals = {
  VolleyCapture: 'readonly',
  VolleyDom: 'readonly',
  VolleyDomain: 'readonly',
  VolleyI18n: 'readonly',
  VolleyI18nMessages: 'writable',
  VolleySets: 'readonly',
  VolleyStats: 'readonly',
  VolleySetLineup: 'readonly',
  VolleyRotation: 'readonly',
  VolleyReport: 'readonly',
  VolleyShell: 'readonly',
  VolleyStatsAdapter: 'readonly',
  VolleyPlayer: 'readonly',
  VolleyPlayerUI: 'readonly',
  VolleyScoreGap: 'readonly',
  VolleySubstitutions: 'readonly',
  VolleyTeams: 'readonly',
  VolleyMatchHub: 'readonly',
  VolleyCoach: 'readonly',
  VolleyCoachConfig: 'readonly',
  VolleyCoachParts: 'readonly',
  VolleySpectator: 'readonly',
  VolleySpectatorConfig: 'readonly',
  VolleySpectatorParts: 'readonly',
};

module.exports = [
  {
    ignores: [
      'node_modules/**',
      'docs/**',
      'tests/data/**',
      'tests/visual_baselines/**',
      'Backlog/**',
      'statistics/data/**',
      'vendor/**',
      'icons/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: { ...globals.browser, ...projectGlobals },
    },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  {
    // UMD footer: exports the adapter to Node when loaded outside the browser.
    files: [
      'statistics/adapter.js',
      'js/sync-outbox.js',
      'js/sync-client.js',
      'js/sync-account.js',
      'js/sync-document.js',
      'js/sync-library.js',
      'js/sync-share-view.js',
      'js/admin.js',
      'js/admin-i18n.js',
      'js/admin-media.js',
      'js/admin-calendar.js',
      'js/role-account.js',
      'js/admin-publication.js',
      'js/planned-match.js',
      'js/shared-match-mark.js',
      'js/quintesscene-export.js',
      'js/spectator-club-page.js',
      'js/spectator-team-page.js',
      'js/entry-mode.js',
      'js/spectator-follow-model.js',
      'js/spectator-follow-stats.js',
      'js/spectator-follow-alerts.js',
      'js/spectator-wmn.js',
      'js/shared-video.js',
      'js/library-storage.js',
    ],
    languageOptions: { globals: { module: 'readonly', require: 'readonly' } },
  },
  {
    files: ['sw.js'],
    languageOptions: { globals: { ...globals.serviceworker } },
  },
  {
    // Unit tests run in Node (node:test) and load the browser scripts in a vm context.
    files: ['tests/unit/**/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } },
  },
  {
    files: [
      'eslint.config.js',
      'supabase/*.mjs',
      'supabase/functions/**/*.mjs',
      'supabase/tests/*.mjs',
      'tests/test_sys/*.mjs',
      'tools/*.mjs',
    ],
    languageOptions: { globals: { ...globals.node } },
  },
];
