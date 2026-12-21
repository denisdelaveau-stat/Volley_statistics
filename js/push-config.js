/* Public key of the Web Push notifications (slice D2). It is PUBLIC (the browsers need it to subscribe); the matching
 * private key stays in the secrets of the Edge Function `notify-match-start` and never enters the repository.
 * Generate the pair once with `npx.cmd web-push generate-vapid-keys`, paste the PUBLIC one here. Empty: the switch
 * « Me notifier » of « Mes équipes » says that notifications are not available.
 * Spec: docs/specs/SYS-SHARE.md (SYS-SHARE-42, -49). */
(function () {
  'use strict';
  window.VolleyPushConfig = { vapidPublicKey: '' };
})();
