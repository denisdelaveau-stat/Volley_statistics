/* VollEYes v1.30.0 - offline service worker.
   Bump CACHE when any file changes so installed phones pick up the new version.
   Spec: docs/specs/SYS-PWA.md. */
var CACHE = 'volley-horizon-v1.30.0-bdev';
var ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'images/home/home-scene.jpg',
  'images/brand/volleyes.svg',
  'images/brand/volleyes-light.svg',
  'images/brand/signature.svg',
  'images/splash/logo-before.png',
  'css/splash.css',
  'js/splash.js',
  'images/coach-home/night/overview.jpg',
  'images/coach-home/night/insights.jpg',
  'images/coach-home/night/live-court.jpg',
  'images/coach-home/night/rotations.jpg',
  'images/coach-home/night/roster.jpg',
  'images/coach-home/night/matrix.jpg',
  'images/coach-home/night/ranking.jpg',
  'images/coach-home/night/set-summary.jpg',
  'images/coach-home/carbon/overview.jpg',
  'images/coach-home/carbon/insights.jpg',
  'images/coach-home/carbon/live-court.jpg',
  'images/coach-home/carbon/rotations.jpg',
  'images/coach-home/carbon/roster.jpg',
  'images/coach-home/carbon/matrix.jpg',
  'images/coach-home/carbon/ranking.jpg',
  'images/coach-home/carbon/set-summary.jpg',
  'images/coach-home/light/overview.jpg',
  'images/coach-home/light/insights.jpg',
  'images/coach-home/light/live-court.jpg',
  'images/coach-home/light/rotations.jpg',
  'images/coach-home/light/roster.jpg',
  'images/coach-home/light/matrix.jpg',
  'images/coach-home/light/ranking.jpg',
  'images/coach-home/light/set-summary.jpg',
  'runtime-input.css',
  'runtime-input.js',
  'js/gamepad-input.js',
  'js/voice-command.js',
  'js/voice-engine.js',
  'js/voice-capture.js',
  'js/voice-test.js',
  'coach.css',
  'css/coach-set-summary.css',
  'css/match-mvp.css',
  'css/coach-home.css',
  'css/coach-insights.css',
  'css/coach-matrix.css',
  'css/coach-sheet.css',
  'css/coach-roster.css',
  'css/coach-duel.css',
  'match-hub.css',
  'team-management.css',
  'team-management.js',
  'js/orientation-matrix.js',
  'js/orientation-advice.js',
  'vendor/supabase/supabase.js',
  'js/sync-config.js',
  'js/sync-outbox.js',
  'js/sync-client.js',
  'js/sync-account.js',
  'js/sync-account-ui.js',
  'js/sync-document.js',
  'js/sync-library.js',
  'js/sync-capture.js',
  'js/sync-capture-ui.js',
  'js/supporter-live.js',
  'vendor/qrcode/qrcode.js',
  'js/invite-kit.js',
  'css/invite-kit.css',
  'css/match-mark.css',
  'css/quintesscene.css',
  'js/sync-share.js',
  'js/push-config.js',
  'js/push.js',
  'js/supporter.js',
  'css/sync-account.css',
  'settings.js',
  'match-hub.js',
  'js/library-storage.js',
  'coach-live-config.js',
  'js/coach-core.js',
  'js/coach-rotations.js',
  'js/coach-overview-model.js',
  'js/coach-overview.js',
  'css/coach-overview.css',
  'js/coach-roster-model.js',
  'js/coach-roster.js',
  'js/coach-duel-model.js',
  'js/coach-duel.js',
  'js/coach-live.js',
  'js/coach-sheet.js',
  'js/coach-sheet-tabs.js',
  'js/coach-set-summary-model.js',
  'js/coach-set-summary.js',
  'js/match-mvp-model.js',
  'js/match-mvp-media.js',
  'js/match-mvp-card.js',
  'js/match-mvp.js',
  'js/coach-mvp-history.js',
  'js/coach-attack-model.js',
  'js/coach-home.js',
  'js/coach-nav.js',
  'js/coach-insights-model.js',
  'js/coach-insights.js',
  'js/coach-matrix.js',
  'coach.js',
  'css/index-theme.css',
  'css/player-card.css',
  'css/index-capture-layout.css',
  'css/index-result-grammar.css',
  'css/themes.css',
  'css/app-screen.css',
  'js/shared-dom.js',
  'js/shared-domain.js',
  'js/shared-theme.js',
  'js/shared-role.js',
  'js/i18n/fr.js',
  'js/i18n/en.js',
  'js/i18n/de.js',
  'js/i18n/it.js',
  'js/i18n/es.js',
  'js/i18n/pl.js',
  'js/i18n/el.js',
  'js/i18n/tr.js',
  'js/i18n/nl.js',
  'js/shared-i18n.js',
  'js/shared-player-ui.js',
  'js/shared-match-mark.js',
  'js/quintesscene-export.js',
  'js/shared-score-gap.js',
  'js/index-match-rules.js',
  'js/entry-mode.js',
  'js/index-set-start.js',
  'js/index-rotation.js',
  'js/index-substitution-rules.js',
  'js/index-capture-engine.js',
  'js/index-set-lineup.js',
  'js/index-capture-tools.js',
  'js/index-report.js',
  'js/report-model.js',
  'js/report-html.js',
  'js/report.js',
  'js/planned-match.js',
  'js/index-navigation-new-match.js',
  'js/index-pwa.js',
  'js/update-prompt.js',
  'statistics/adapter.js',
  'js/shared-player-model.js',
  'spectator.html',
  'spectator.webmanifest',
  'admin.html',
  'privacy.html',
  'aide.html',
  'club-request.html',
  'connexion.html',
  'rejoindre.html',
  'js/i18n-apply.js',
  'js/page-legal.js',
  'js/page-club-request.js',
  'js/page-connexion.js',
  'js/page-join.js',
  'css/admin.css',
  'js/admin-media.js',
  'js/admin-calendar.js',
  'js/admin-publication.js',
  'js/admin-page-clubs.js',
  'js/admin-page-calendar.js',
  'js/admin-page-players.js',
  'js/admin-page-platform.js',
  'js/admin-page-staff.js',
  'js/admin-page-matches.js',
  'js/admin.js',
  'spectator.css',
  'spectator-live-config.js',
  'js/spectator-core.js',
  'js/spectator-live-score.js',
  'js/spectator-ranking.js',
  'js/spectator-follow-model.js',
  'js/spectator-follow-alerts.js',
  'js/spectator-follow-stats.js',
  'js/spectator-follow.js',
  'css/spectator-follow.css',
  'js/shared-ranking.js',
  'js/coach-ranking.js',
  'js/coach-team.js',
  'css/coach-team.css',
  'css/ranking.css',
  'js/spectator-timeline.js',
  'js/spectator-graph.js',
  'js/spectator-effects.js',
  'js/spectator-celebrations.js',
  'js/spectator-mvp.js',
  'js/spectator-wmn.js',
  'js/spectator-wmn-view.js',
  'css/spectator-effects.css',
  'css/spectator-celebrations.css',
  'css/spectator-video.css',
  'js/spectator-video.js',
  'js/spectator-video-share.js',
  'js/spectator-notify.js',
  'js/spectator-clubs.js',
  'js/spectator-club-page.js',
  'js/spectator-team-page.js',
  'js/spectator-page-share.js',
  'css/spectator-clubs.css',
  'css/spectator-notify.css',
  'js/shared-video.js',
  'sounds/kill.wav',
  'sounds/ace.wav',
  'sounds/block.wav',
  'sounds/fault.wav',
  'sounds/setpoint.wav',
  'sounds/setwon.wav',
  'sounds/setlost.wav',
  'sounds/matchwon.wav',
  'sounds/matchlost.wav',
  'spectator.js',
  'js/sync-share-view.js',
  'js/spectator-share.js',
  'statistics/data/match_demo_v4.json',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(function (c) {
        // Bypass the browser HTTP cache (GitHub Pages lets it keep a file 10 minutes): a new version must never be
        // installed with the stylesheets or scripts of the previous one.
        return c.addAll(
          ASSETS.map(function (url) {
            return new Request(url, { cache: 'reload' });
          })
        );
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            // The speech model (js/voice-engine.js, 42 MB) has its own cache, kept across versions.
            .filter(function (k) {
              return k !== CACHE && k.indexOf('volleylive-voice-') !== 0;
            })
            .map(function (k) {
              return caches.delete(k);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});
// Start-of-match notification (slice D2): the server sends the names of the teams only, a tap opens the match.
self.addEventListener('push', function (e) {
  var d;
  try {
    d = e.data ? e.data.json() : {};
  } catch (err) {
    d = {};
  }
  e.waitUntil(
    self.registration.showNotification(d.title || 'Match commencé', {
      body: d.body || '',
      icon: 'icons/icon-192.png',
      tag: d.tag || d.matchId || 'match-start', // start and end of a match: two notifications
      data: { matchId: d.matchId || '' },
    })
  );
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var id = e.notification.data && e.notification.data.matchId,
    url = new URL(
      id && /^[0-9a-f-]{36}$/.test(id) ? 'spectator.html#supporter=' + id : 'index.html',
      self.registration.scope
    ).href;
  e.waitUntil(self.clients.openWindow(url));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(function (r) {
      return (
        r ||
        fetch(e.request)
          .then(function (resp) {
            var path = new URL(e.request.url).pathname;
            // The speech engine and model are cached by js/voice-engine.js itself, not in the versioned cache.
            if (/\/(models|vendor\/vosk)\//.test(path)) return resp;
            if (resp && resp.ok && new URL(e.request.url).origin === location.origin) {
              var cp = resp.clone();
              caches.open(CACHE).then(function (c) {
                c.put(e.request, cp);
              });
            }
            return resp;
          })
          .catch(function () {
            return caches.match('index.html');
          })
      );
    })
  );
});
