/* Twitch video of a match, the pure part (short version of docs/archive/future-specs/UI-SPECTATOR-VIDEO.md, layout E).
 * - normalizeChannel: what the scorer types (a channel name or a twitch.tv address) → the channel name, or '' when
 *   the input is not a Twitch channel (4 to 25 letters, digits or _, lower case).
 * - channelOf: the channel stored in a match document (match.video.channel), or ''.
 * - createDelay: the presentation queue of the Spectator View. Each new document waits `delayMs` after its arrival
 *   before it is shown, so that the score never shows a point before it is seen in the Twitch video. The first
 *   document is shown at once (it is history), and with a delay of 0 nothing waits. Order is kept: a later document is
 *   never shown before an earlier one.
 * Spec: docs/specs/UI-SPECTATOR-VIDEO.md. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyVideo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var NAME = /^[a-z0-9_]{4,25}$/,
    DEFAULT_DELAY_S = 6,
    MAX_DELAY_S = 30;

  function normalizeChannel(input) {
    var s = String(input == null ? '' : input)
      .trim()
      .toLowerCase();
    var m = /^(?:https?:\/\/)?(?:www\.|m\.)?twitch\.tv\/([^/?#\s]+)\/?(?:[?#].*)?$/.exec(s);
    if (m) s = m[1];
    return NAME.test(s) ? s : '';
  }
  function channelOf(doc) {
    var v = doc && doc.match && doc.match.video;
    return v && v.provider === 'TWITCH' ? normalizeChannel(v.channel) : '';
  }
  function clampDelay(seconds) {
    var n = Math.round(Number(seconds));
    if (!isFinite(n)) return DEFAULT_DELAY_S;
    return Math.max(0, Math.min(MAX_DELAY_S, n));
  }

  function createDelay(delayMs) {
    var queue = [], // { doc, receivedAt }
      shown = false,
      delay = Math.max(0, Number(delayMs) || 0);
    function dueAt(item) {
      return item.receivedAt + delay;
    }
    return {
      // A new document arrives: returns the document to show now, or null when it waits.
      push: function (doc, now) {
        if (!shown || (delay === 0 && !queue.length)) {
          shown = true;
          return doc;
        }
        queue.push({ doc: doc, receivedAt: now });
        return this.due(now);
      },
      // The latest document whose time has come (the earlier ones are skipped: it contains them), or null.
      due: function (now) {
        var out = null;
        while (queue.length && dueAt(queue[0]) <= now) out = queue.shift().doc;
        return out;
      },
      // Milliseconds until the next document is due, or null when nothing waits.
      next: function (now) {
        return queue.length ? Math.max(0, dueAt(queue[0]) - now) : null;
      },
      // Everything now: the last document waiting, or null.
      flush: function () {
        var last = queue.length ? queue[queue.length - 1].doc : null;
        queue = [];
        return last;
      },
      setDelay: function (ms) {
        delay = Math.max(0, Number(ms) || 0);
      },
      delay: function () {
        return delay;
      },
      size: function () {
        return queue.length;
      },
    };
  }

  // The address of the official video-only player (no chat); `parent` must be the host of the page (Twitch rule).
  function playerUrl(channel, host) {
    return (
      'https://player.twitch.tv/?channel=' +
      encodeURIComponent(channel) +
      '&parent=' +
      encodeURIComponent(host) +
      '&autoplay=false'
    );
  }

  return {
    normalizeChannel: normalizeChannel,
    channelOf: channelOf,
    clampDelay: clampDelay,
    createDelay: createDelay,
    playerUrl: playerUrl,
    DEFAULT_DELAY_S: DEFAULT_DELAY_S,
    // Version of the filming authorization text ticked by the staff and the trusted spectator (UI-SPECTATOR-VIDEO-24):
    // bump it with the text of 'share.video.consent' / 'spectator.video.consentSelf'.
    CONSENT_VERSION: 2,
    MAX_DELAY_S: MAX_DELAY_S,
  };
});
