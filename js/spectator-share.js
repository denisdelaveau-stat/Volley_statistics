/* Spectator View opened by a share link, without an account (slice A3b, SYS-SHARE-08, -17, -18).
 * The link is « spectator.html#share=TOKEN&p=PROJECT&k=PUBLISHABLE_KEY »: the token sits after the « # » so that it is
 * never sent to a web server; the project and the publishable key (public by design) let a device that never signed in
 * reach the server. Nothing here writes: the match is only read through shared_match(). The match followed this way is
 * NOT stored as the device's own spectator archive. */
(function () {
  'use strict';
  var TOKEN_KEY = 'volleyLive.shareToken.v1',
    COPY_KEY = 'volleyLive.shareCopy.v1',
    t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc;

  function parse(hash) {
    var out = {};
    String(hash || '')
      .replace(/^#/, '')
      .split('&')
      .forEach(function (p) {
        var i = p.indexOf('=');
        if (i > 0) out[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1));
      });
    return out;
  }
  // Read at load, before spectator.js rewrites the hash; kept for the tab so that a reload stays on the link.
  var found = (function () {
    var q = parse(location.hash),
      stored;
    try {
      stored = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null');
    } catch (e) {
      stored = null;
    }
    if (q.share && /^[0-9a-f]{16,128}$/.test(q.share)) {
      stored = { token: q.share, project: q.p || '', key: q.k || '' };
      try {
        sessionStorage.setItem(TOKEN_KEY, JSON.stringify(stored));
      } catch (e) {
        /* the link works for this load anyway */
      }
    }
    return stored && stored.token ? stored : null;
  })();

  function config() {
    var own = window.VolleySyncConfig || {};
    if (own.url && own.key) return own;
    if (found && found.key && /^[a-z0-9]{10,40}$/.test(found.project))
      return { url: 'https://' + found.project + '.supabase.co', key: found.key };
    return null;
  }
  function idOf(token) {
    var h = 2166136261;
    for (var i = 0; i < token.length; i++) h = Math.imul(h ^ token.charCodeAt(i), 16777619) >>> 0;
    return String(h);
  }
  var cache = {
    load: function () {
      try {
        var o = JSON.parse(localStorage.getItem(COPY_KEY) || 'null');
        return o && o.id === idOf(found.token) && Array.isArray(o.rows) ? o.rows : null;
      } catch (e) {
        return null;
      }
    },
    save: function (rows) {
      try {
        localStorage.setItem(COPY_KEY, JSON.stringify({ id: idOf(found.token), rows: rows }));
      } catch (e) {
        /* storage full: the live read still works, only the offline copy is not refreshed */
      }
    },
    clear: function () {
      try {
        localStorage.removeItem(COPY_KEY);
      } catch (e) {
        /* nothing to clear */
      }
    },
  };

  function two(n) {
    return n < 10 ? '0' + n : '' + n;
  }
  function clock(iso) {
    var d = new Date(iso);
    return two(d.getHours()) + ':' + two(d.getMinutes());
  }
  function label(s) {
    if (s.kind === 'LIVE') return { tone: 'live', text: t('spectator.share.live') };
    if (s.kind === 'ENDED') return { tone: 'end', text: t('spectator.share.ended') };
    if (s.kind === 'OFFLINE_COPY') return { tone: 'off', text: t('spectator.share.offlineCopy') };
    if (s.kind === 'STALE') return { tone: 'warn', text: t('spectator.share.stale', { time: clock(s.since) }) };
    return { tone: 'warn', text: t('spectator.share.reconnecting') };
  }
  function banner(s) {
    if (s.kind === 'STALE') return { tone: 'warn', text: t('spectator.share.staleHint', { time: clock(s.since) }) };
    if (s.kind === 'RECONNECTING') return { tone: 'warn', text: t('spectator.share.reconnectingHint') };
    if (s.kind === 'OFFLINE_COPY') return { tone: 'off', text: t('spectator.share.offlineHint') };
    return null;
  }
  function paint(s) {
    var head = document.querySelector('.spectator-header'),
      pill = document.getElementById('shareState'),
      bar = document.getElementById('shareBanner');
    if (!head) return;
    var l = label(s),
      b = banner(s);
    if (!pill) {
      pill = document.createElement('span');
      pill.id = 'shareState';
      pill.setAttribute('role', 'status');
      pill.setAttribute('aria-live', 'polite');
      head.appendChild(pill);
    }
    pill.className = 'share-state share-' + l.tone;
    pill.innerHTML = '<i aria-hidden="true"></i>' + esc(l.text);
    if (!b) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'shareBanner';
      head.insertAdjacentElement('afterend', bar);
    }
    bar.className = 'share-banner share-' + b.tone;
    bar.textContent = b.text;
  }
  function invalid() {
    var app = document.getElementById('spectatorApp'),
      fatal = document.getElementById('fatal'),
      text = document.getElementById('fatalText');
    if (app) app.hidden = true;
    if (fatal) fatal.hidden = false;
    if (text) text.textContent = t('spectator.share.invalid');
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) {
      /* nothing to clear */
    }
  }

  var running = null;
  function start(api) {
    var cfg = config(),
      View = window.VolleyShareView;
    if (!found || !View) return;
    if (!cfg || !window.supabase || !window.supabase.createClient) {
      paint({ kind: 'RECONNECTING' });
      return invalid();
    }
    var client = window.supabase.createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    running = View.create({
      token: found.token,
      rpc: function (name, args) {
        return client.rpc(name, args);
      },
      now: function () {
        return Date.now();
      },
      cache: cache,
      onDoc: function (doc) {
        try {
          api.setLive(doc);
        } catch (e) {
          /* a document the view cannot read is skipped; the next read replaces it */
        }
      },
      onState: function (s) {
        if (s.kind === 'INVALID') return invalid();
        paint(s);
      },
    });
    running.start();
  }
  window.VolleySpectatorShare = {
    active: !!found,
    start: start,
    forget: function () {
      try {
        sessionStorage.removeItem(TOKEN_KEY);
      } catch (e) {
        /* nothing to clear */
      }
    },
  };
})();
