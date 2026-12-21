/* Web Push of the supporter (slice D2, SYS-SHARE-42): one switch per device. The state is read from the browser, the
 * subscription is saved on the server through functions (never a table). On iPhone it only works for the application
 * installed on the home screen (iOS 16.4 or later), and the permission is asked after a tap.
 * Spec: docs/specs/SYS-SHARE.md (SYS-SHARE-42, -49). */
(function () {
  'use strict';
  function lib() {
    return window.VolleySyncLibrary;
  }
  function key() {
    return (window.VolleyPushConfig && window.VolleyPushConfig.vapidPublicKey) || '';
  }
  function isIos() {
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
  }
  function installed() {
    return (
      navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
    );
  }
  function supported() {
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }
  function toKey(b64) {
    var pad = '='.repeat((4 - (b64.length % 4)) % 4),
      raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/')),
      out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function registration() {
    return navigator.serviceWorker.ready;
  }
  // 'NOT_CONFIGURED' | 'NEEDS_INSTALL' | 'UNSUPPORTED' | 'DENIED' | 'OFF' | 'ON'
  function state() {
    if (!key()) return Promise.resolve('NOT_CONFIGURED');
    if (isIos() && !installed()) return Promise.resolve('NEEDS_INSTALL');
    if (!supported()) return Promise.resolve('UNSUPPORTED');
    if (Notification.permission === 'denied') return Promise.resolve('DENIED');
    return registration().then(
      function (reg) {
        return reg.pushManager.getSubscription().then(function (sub) {
          return sub && Notification.permission === 'granted' ? 'ON' : 'OFF';
        });
      },
      function () {
        return 'UNSUPPORTED';
      }
    );
  }
  function enable() {
    return Promise.resolve(Notification.requestPermission()).then(function (permission) {
      if (permission !== 'granted') return { ok: false, error: 'DENIED' };
      return registration().then(function (reg) {
        return reg.pushManager
          .subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key()) })
          .then(function (sub) {
            var j = sub.toJSON();
            return lib().savePush(j.endpoint, j.keys && j.keys.p256dh, j.keys && j.keys.auth);
          });
      });
    });
  }
  function disable() {
    return registration().then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        if (!sub) return { ok: true };
        var endpoint = sub.endpoint;
        return sub.unsubscribe().then(function () {
          return lib().removePush(endpoint);
        });
      });
    });
  }
  window.VolleyPush = { state: state, enable: enable, disable: disable };
})();
