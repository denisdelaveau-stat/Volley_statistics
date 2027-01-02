/* Spectator View opened by a share link, without an account (slice A3b, SYS-SHARE-08, -17, -18, -38).
 * A match link is « spectator.html#share=TOKEN&p=PROJECT&k=PUBLISHABLE_KEY »; a club link (slice A3c) is
 * « spectator.html#club=TOKEN&p=…&k=… »: it shows the list of the live matches of the club, then one match at a
 * time, with a way back to the list. The link is read as follows: the token sits after the « # » so that it is
 * never sent to a web server; the project and the publishable key (public by design) let a device that never signed in
 * reach the server. Nothing here writes: the match is only read through shared_match(). The match followed this way is
 * NOT stored as the device's own spectator archive.
 * Spec: docs/specs/UI-SPECTATOR.md (UI-SPECTATOR-11), SYS-SHARE. */
(function () {
  'use strict';
  var TOKEN_KEY = window.VolleyDomain.STORAGE.shareToken,
    COPY_KEY = window.VolleyDomain.STORAGE.shareCopy,
    t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc;

  var parse = window.VolleyDomain.parseHash;
  // Read at load, before spectator.js rewrites the hash; kept for the tab so that a reload stays on the link.
  var found = (function () {
    var q = parse(location.hash),
      stored;
    stored = window.VolleyDomain.readStored(TOKEN_KEY, null, sessionStorage);
    // Back from the e-mail link of « ÊTRE PRÉVENU » (js/spectator-notify.js): the address has lost the link of the
    // match; the request waiting on this device gives it back.
    var directory = /^#clubs(&|$)/.test(location.hash),
      isId = /^[0-9a-f-]{32,40}$/,
      // The address of a club or a team: its slug (« club-atlantique », migration 022) or its id (older links).
      isAddr = /^[0-9a-z-]{1,64}$/i;
    if (!q.share && !q.club && !q.supporter && !q.public && !directory && !(stored && stored.token)) {
      try {
        var p = window.VolleyDomain.readStored(window.VolleyDomain.STORAGE.notifyPending, null);
        if (p && p.hash && Date.now() - (p.at || 0) < 3600000) {
          q = parse(p.hash);
          history.replaceState(history.state, '', location.pathname + location.search + p.hash);
        }
      } catch (e) {
        /* no request waiting */
      }
    }
    var token = q.share || q.club;
    if (/^#clubs(&|$)/.test(location.hash) || (q.public && isId.test(q.public))) {
      // The directory « Clubs » and a match of a public team (slice S4): no token, the public key of the device.
      stored = /^#clubs/.test(location.hash)
        ? {
            token: 'clubs',
            kind: 'DIRECTORY',
            club: isAddr.test(q.c || '') ? q.c : '',
            team: isAddr.test(q.t || '') ? q.t : '',
            project: '',
            key: '',
          }
        : { token: q.public, kind: 'PUBLIC', project: '', key: '' };
      try {
        sessionStorage.setItem(TOKEN_KEY, JSON.stringify(stored));
      } catch (e) {
        /* the address works for this load anyway */
      }
    } else if (q.supporter && /^[0-9a-f-]{32,40}$/.test(q.supporter)) {
      // A supporter follows a match of a team they ticked, with their own session (slice D1).
      stored = { token: q.supporter, kind: 'SUPPORTER', project: '', key: '' };
      try {
        sessionStorage.setItem(TOKEN_KEY, JSON.stringify(stored));
      } catch (e) {
        /* the link works for this load anyway */
      }
    } else if (token && /^[0-9a-f]{16,128}$/.test(token)) {
      stored = { token: token, kind: q.club ? 'CLUB' : 'MATCH', project: q.p || '', key: q.k || '' };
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
    if (found && found.key && window.VolleySyncHome && window.VolleySyncHome.accepts(found.project))
      return { url: 'https://' + found.project + '.supabase.co', key: found.key };
    return null;
  }
  function idOf(token) {
    var h = 2166136261;
    for (var i = 0; i < token.length; i++) h = Math.imul(h ^ token.charCodeAt(i), 16777619) >>> 0;
    return String(h);
  }
  // The copy kept on the device is per link (and per match for a club link).
  function makeCache(extra) {
    var id = idOf(found.token + (extra || ''));
    return {
      load: function () {
        var o = window.VolleyDomain.readStored(COPY_KEY, null);
        return o && o.id === id && Array.isArray(o.rows) ? o.rows : null;
      },
      save: function (rows) {
        try {
          localStorage.setItem(COPY_KEY, JSON.stringify({ id: id, rows: rows }));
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
  }

  var clock = window.VolleyDomain.hhmm;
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
      // Under the frozen top block (UI-SPECTATOR-27): the banner scrolls with the page.
      (head.closest('.spectator-top') || head).insertAdjacentElement('afterend', bar);
    }
    bar.className = 'share-banner share-' + b.tone;
    bar.textContent = b.text;
  }
  // Who entered the match (SYS-SHARE-56): one line under the frozen top, only when the server says it.
  function paintMark(info) {
    var Mark = window.VolleyMatchMark,
      line = document.getElementById('shareMark'),
      top = document.querySelector('.spectator-top'),
      html = Mark.certified(info)
        ? esc(t('matchMark.certified')) + Mark.name(info, t, esc, true)
        : Mark.note(info, t, esc);
    if (!html || !top) {
      if (line) line.remove();
      return;
    }
    if (line && line.dataset.kind === (info.certified ? 'club' : 'individual')) return;
    if (!line) {
      line = document.createElement('div');
      line.id = 'shareMark';
      line.className = 'mm-line';
      top.insertAdjacentElement('afterend', line);
    }
    line.dataset.kind = info.certified ? 'club' : 'individual';
    line.innerHTML = html;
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

  var running = null,
    listing = null,
    client = null;

  function api_() {
    return window.VolleySpectator;
  }
  // The match now shown: a trusted spectator may add its video (js/spectator-video-share.js, migration 009).
  var shownMatch = null;
  function knownMatch(id) {
    shownMatch = id || null;
    var VS = window.VolleySpectatorVideoShare,
      N = window.VolleySpectatorNotify;
    if (id && VS && VS.setMatch) VS.setMatch(id);
    if (id && N && N.setMatch) N.setMatch(id);
  }
  // « Antibes_vs_Nice_2026-12-11 » → two names (the title given at creation).
  function teamsOf(title) {
    var parts = String(title || '').split('_vs_');
    return parts.length > 1 ? [parts[0], parts[1].replace(/_\d{4}-\d{2}-\d{2}$/, '')] : [String(title || ''), ''];
  }
  // Follows one match: with the match link, or from the list of a club link.
  function follow(matchId) {
    var View = window.VolleyShareView,
      api = api_();
    running = View.create({
      token: found.token,
      call: matchId
        ? function (after) {
            return client.rpc('shared_club_match', { p_token: found.token, p_match_id: matchId, p_after: after });
          }
        : undefined,
      rpc: function (name, args) {
        return client.rpc(name, args);
      },
      now: function () {
        return Date.now();
      },
      cache: makeCache(matchId || ''),
      onDoc: function (doc, info) {
        knownMatch(matchId || (info && info.matchId));
        paintMark(info);
        try {
          api.setLive(doc);
        } catch (e) {
          /* a document the view cannot read is skipped; the next read replaces it */
        }
      },
      onState: function (s) {
        if (s.kind === 'INVALID') {
          // Opened from a club list, the match may simply be over for more than 30 minutes: the link is still good if
          // the list still answers.
          if (matchId)
            return Promise.resolve(client.rpc('shared_club_live', { p_token: found.token })).then(
              function (r) {
                if (r && r.error) invalid();
                else paint({ kind: 'ENDED' });
              },
              function () {
                paint({ kind: 'RECONNECTING' });
              }
            );
          return invalid();
        }
        paint(s);
      },
    });
    running.start();
  }

  // ---- the list of the club link ----
  function clubScreen() {
    var el = document.getElementById('clubScreen');
    if (el) return el;
    el = document.createElement('section');
    el.id = 'clubScreen';
    el.className = 'club-screen';
    el.innerHTML =
      '<header class="club-head"><b><img class="brand-logo" src="images/brand/volleyes.svg" alt="VollEYes"> · ' +
      esc(t('spectator.club.title')) +
      '</b><span id="clubState" class="share-state"></span></header><div id="clubBanner"></div>' +
      '<ul id="clubMatches" class="club-matches"></ul><p id="clubEmpty" class="club-empty" hidden>' +
      esc(t('spectator.club.empty')) +
      '</p>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var card = e.target.closest && e.target.closest('[data-club-match]');
      if (card) openMatch(card.getAttribute('data-club-match'));
    });
    return el;
  }
  function paintList(s) {
    var l = label(s),
      pill = document.getElementById('clubState'),
      b = banner(s),
      bar = document.getElementById('clubBanner');
    if (pill) {
      pill.className = 'share-state share-' + l.tone;
      pill.innerHTML = '<i aria-hidden="true"></i>' + esc(l.text);
    }
    if (bar) {
      bar.className = b ? 'share-banner share-' + b.tone : '';
      bar.textContent = b ? b.text : '';
    }
  }
  function showList(matches) {
    var ul = document.getElementById('clubMatches'),
      empty = document.getElementById('clubEmpty');
    if (!ul) return;
    ul.innerHTML = matches
      .map(function (m) {
        var teams = teamsOf(m.title),
          sc = m.score || null;
        return (
          '<li><button type="button" class="club-card" data-club-match="' +
          esc(m.matchId) +
          '"><span class="club-teams">' +
          esc(teams[0]) +
          (teams[1] ? ' – ' + esc(teams[1]) : '') +
          '</span><span class="club-score">' +
          (sc && sc.a !== null && sc.a !== undefined ? esc(sc.a) + ' : ' + esc(sc.b) : '') +
          '</span><span class="club-sub">' +
          esc(sc && sc.set ? t('spectator.club.set', { set: sc.set, a: sc.a, b: sc.b }) : t('spectator.club.started')) +
          '</span></button></li>'
        );
      })
      .join('');
    empty.hidden = matches.length > 0;
  }
  function startList() {
    var View = window.VolleyShareView,
      app = document.getElementById('spectatorApp');
    if (app) app.hidden = true;
    clubScreen().hidden = false;
    listing = View.createList({
      token: found.token,
      rpc: function (name, args) {
        return client.rpc(name, args);
      },
      now: function () {
        return Date.now();
      },
      onList: showList,
      onState: function (s) {
        if (s.kind === 'INVALID') return invalid();
        paintList(s);
      },
    });
    listing.start();
  }
  function openMatch(matchId) {
    if (listing) listing.stop();
    listing = null;
    var app = document.getElementById('spectatorApp'),
      head = document.querySelector('.spectator-header');
    clubScreen().hidden = true;
    if (app) app.hidden = false;
    if (head && !document.getElementById('clubBack')) {
      var back = document.createElement('button');
      back.type = 'button';
      back.id = 'clubBack';
      back.className = 'club-back';
      back.textContent = t('spectator.club.back');
      back.addEventListener('click', backToList);
      head.appendChild(back);
    }
    follow(matchId);
  }
  function backToList() {
    if (running) running.stop();
    running = null;
    if (window.VolleySpectatorVideoShare) window.VolleySpectatorVideoShare.setMatch(null);
    shownMatch = null;
    if (window.VolleySpectatorNotify) window.VolleySpectatorNotify.setMatch(null);
    ['clubBack', 'shareState', 'shareBanner', 'shareMark'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.remove();
    });
    api_().clear();
    startList();
  }

  // ---- the directory « Clubs » and the matches of public teams (slice S4) ----
  // A match of a public team, read without link (function public_match), with the account when signed in: the server gives
  // it to the accounts that follow the team (050). fromDirectory: a way back to the directory.
  function followPublic(matchId, fromDirectory) {
    var View = window.VolleyShareView,
      A = window.VolleyAccount,
      api = api_();
    running = View.create({
      token: matchId,
      call: function (after) {
        return Promise.resolve(A ? A.ready() : null).then(function () {
          var reader = A && A.signedIn() ? A.client() : client;
          return reader.rpc('public_match', { p_match_id: matchId, p_after: after });
        });
      },
      now: function () {
        return Date.now();
      },
      cache: makeCache('p' + matchId),
      onDoc: function (doc, info) {
        knownMatch(matchId);
        paintMark(info);
        try {
          api.setLive(doc);
        } catch (e) {
          /* skipped: the next read replaces it */
        }
      },
      onState: function (s) {
        if (s.kind === 'INVALID') {
          if (fromDirectory) return paint({ kind: 'ENDED' });
          return invalid();
        }
        paint(s);
      },
    });
    running.start();
  }
  function openPublic(matchId) {
    var C = window.VolleySpectatorClubs,
      app = document.getElementById('spectatorApp'),
      head = document.querySelector('.spectator-header');
    if (C) C.hide();
    if (app) app.hidden = false;
    if (head && !document.getElementById('clubBack')) {
      var back = document.createElement('button');
      back.type = 'button';
      back.id = 'clubBack';
      back.className = 'club-back';
      back.textContent = t('spectator.clubs.back');
      back.addEventListener('click', backToDirectory);
      head.appendChild(back);
    }
    followPublic(matchId, true);
  }
  function backToDirectory() {
    if (running) running.stop();
    running = null;
    shownMatch = null;
    if (window.VolleySpectatorVideoShare) window.VolleySpectatorVideoShare.setMatch(null);
    if (window.VolleySpectatorNotify) window.VolleySpectatorNotify.setMatch(null);
    ['clubBack', 'shareState', 'shareBanner', 'shareMark'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.remove();
    });
    api_().clear();
    startDirectory();
  }
  function startDirectory() {
    var C = window.VolleySpectatorClubs,
      app = document.getElementById('spectatorApp');
    if (app) app.hidden = true;
    if (!C) return invalid();
    C.start({ client: client, club: found.club || '', team: found.team || '', open: openPublic });
  }

  // A supporter: the match is read through the account (function supporter_match), never through a token.
  function startSupporter() {
    var A = window.VolleyAccount,
      View = window.VolleyShareView;
    if (!A) return invalid();
    A.ready().then(function () {
      if (!A.signedIn()) return invalid();
      client = A.client();
      var api = api_();
      running = View.create({
        token: found.token,
        call: function (after) {
          return client.rpc('supporter_match', { p_match_id: found.token, p_after: after });
        },
        now: function () {
          return Date.now();
        },
        cache: makeCache('s' + found.token),
        onDoc: function (doc, info) {
          knownMatch(found.token);
          paintMark(info);
          try {
            api.setLive(doc);
          } catch (e) {
            /* skipped: the next read replaces it */
          }
        },
        onState: function (s) {
          if (s.kind === 'INVALID') return invalid();
          paint(s);
        },
      });
      running.start();
    });
  }

  function start() {
    var cfg = config(),
      View = window.VolleyShareView;
    if (!found || !View) return;
    if (found.kind === 'SUPPORTER') return startSupporter();
    if (!cfg || !window.supabase || !window.supabase.createClient) {
      // No server known on this device: the directory says so instead of a broken link.
      if (found.kind === 'DIRECTORY' && window.VolleySpectatorClubs) return startDirectory();
      paint({ kind: 'RECONNECTING' });
      return invalid();
    }
    client = window.supabase.createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    if (found.kind === 'CLUB') startList();
    else if (found.kind === 'DIRECTORY') startDirectory();
    else if (found.kind === 'PUBLIC') followPublic(found.token, false);
    else follow(null);
  }
  window.VolleySpectatorShare = {
    active: !!found,
    // The link opened (« ÊTRE PRÉVENU », js/spectator-notify.js) and a call with its client (anonymous).
    link: found ? { kind: found.kind, token: found.token, project: found.project, key: found.key } : null,
    // The match shown now: a module loaded after the first read asks for it.
    shownMatch: function () {
      return shownMatch;
    },
    rpc: function (name, args) {
      return client ? client.rpc(name, args) : Promise.resolve({ error: { message: 'NO_CLIENT' } });
    },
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
