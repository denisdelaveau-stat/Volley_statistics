/* The live of a supporter on the page of a club (lot SL2, migration 055, SYS-SERVER-42): the choice in the new match
 * wizard (UI-WIZARD-17) and the banner of the capture screen. The match stays in the personal space of the account; the
 * server shows its score alone to the followers of the team, and keeps every rule (team followed, club that accepts…).
 * The target is fixed in the match (match.capture.broadcast); the state is kept on the device, one match at a time.
 * Spec: docs/specs/UI-WIZARD.md, SYS-SHARE, Backlog/SUPPORTER-LIVE.md. */
(function () {
  'use strict';
  var t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc,
    KEY = window.VolleyDomain.STORAGE.supporterLive,
    EVERY = 60000, // what the page of the club shows is read again each minute
    RETRY = 15000, // a start that found no network is tried again at the earliest after this time
    REASONS = ['CLUB_REFUSES', 'TEAM_BUSY', 'FOLLOW_REQUIRED', 'ALREADY_LIVE', 'DAILY_LIMIT', 'HIDDEN', 'MATCH_ENDED'],
    TEXTS = REASONS.slice(0, 5), // the refusals with a text of their own
    AGAIN = ['TEAM_BUSY', 'ALREADY_LIVE']; // refusals that may end by themselves: « Réessayer »
  // { matchId, teamId, club, state: WAITING | LIVE | STOPPED | REFUSED | HIDDEN, error, official, away, closed, previous }
  var live = null,
    busy = false,
    triedAt = 0,
    timer = null,
    message = '';

  function account() {
    return window.VolleyAccount;
  }
  // Resolves with { data } or { code } (the code is '' when the server was not reached).
  function rpc(name, args) {
    var A = account(),
      c = A && A.signedIn() && A.client();
    if (!c || typeof c.rpc !== 'function') return Promise.resolve({ code: '' });
    return Promise.resolve(c.rpc(name, args)).then(
      function (r) {
        if (!r || !r.error) return { data: r ? r.data : null };
        var text = String(r.error.message || '');
        return {
          code:
            REASONS.filter(function (k) {
              return text.indexOf(k) === 0;
            })[0] || (r.error.code ? 'OTHER' : ''),
        };
      },
      function () {
        return { code: '' };
      }
    );
  }

  // ------------------------------------------------------------------------------------------ the new match wizard
  // The teams the account may share a live with, or null: signed out, match of a club (not the personal space), server
  // not reached or without the migration 055. The choice is then not shown at all.
  function teams() {
    var A = account();
    if (!A || !A.configured() || !A.signedIn()) return Promise.resolve(null);
    return Promise.all([A.activeClubId(), A.personalClubId()])
      .then(function (ids) {
        return ids[0] && ids[0] === ids[1] ? rpc('supporter_broadcast_teams', {}) : {};
      })
      .then(
        function (r) {
          return Array.isArray(r.data) ? r.data : null;
        },
        function () {
          return null;
        }
      );
  }
  // choice: { teams, on, teamId }.
  function option(on, selected, disabled, key) {
    return (
      '<button type="button" class="su-btn sl-opt' +
      (selected ? ' sel' : '') +
      '" role="radio" aria-checked="' +
      selected +
      '" data-live-choice="' +
      on +
      '"' +
      (disabled ? ' disabled' : '') +
      '><i aria-hidden="true"></i><span><b>' +
      esc(t('supporterLive.' + key)) +
      '</b><small>' +
      esc(t('supporterLive.' + key + 'Detail')) +
      '</small></span></button>'
    );
  }
  function card(choice) {
    var none = !choice.teams.length;
    return (
      '<div class="su-card" id="suLive"><label class="field-label" id="suLiveTitle">' +
      esc(t('supporterLive.title')) +
      '</label><div class="sl-opts" role="radiogroup" aria-labelledby="suLiveTitle">' +
      option('', !choice.on, false, 'private') +
      option('1', choice.on, none, 'club') +
      '</div>' +
      (choice.on
        ? '<label class="field-label" for="suLiveTeam">' +
          esc(t('supporterLive.team')) +
          '</label><select id="suLiveTeam" class="su-select"><option value="">' +
          esc(t('supporterLive.chooseTeam')) +
          '</option>' +
          choice.teams
            .map(function (x) {
              return (
                '<option value="' +
                esc(x.teamId) +
                '"' +
                (x.teamId === choice.teamId ? ' selected' : '') +
                '>' +
                esc(x.team + ' – ' + x.club) /* the team first: a narrow phone cuts the end */ +
                '</option>'
              );
            })
            .join('') +
          '</select>'
        : '') +
      (choice.on || none
        ? '<div class="su-hint">' + esc(t(none ? 'supporterLive.none' : 'supporterLive.teamHint')) + '</div>'
        : '') +
      '</div>'
    );
  }
  function chosen(choice) {
    return (
      (choice &&
        choice.on &&
        choice.teams.filter(function (x) {
          return x.teamId === choice.teamId;
        })[0]) ||
      null
    );
  }
  // The team is proposed only when there is no doubt: a single one, or the one named as the team of the match.
  function propose(choice, teamName) {
    var same = choice.teams.filter(function (x) {
      return (
        x.team.trim().toLowerCase() ===
        String(teamName || '')
          .trim()
          .toLowerCase()
      );
    });
    return choice.teams.length === 1 ? choice.teams[0].teamId : same.length === 1 ? same[0].teamId : '';
  }

  // ------------------------------------------------------------------------------------------ the capture screen
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(live));
    } catch (e) {
      /* quota: the server keeps the real state, read again at the next start */
    }
  }
  function set(change) {
    Object.keys(change).forEach(function (k) {
      live[k] = change[k];
    });
    save();
    render();
  }
  function recorded() {
    return (window.VolleyCapture && window.VolleyCapture.match) || null;
  }
  // Another match is entered on this device: the live of the one before would stay on the page with a score that no
  // longer moves. Its supporter may start it again if he opens that match again.
  function leave(matchId) {
    return rpc('stop_supporter_broadcast', { p_match: matchId });
  }
  function follow() {
    var m = recorded();
    if (!m) return;
    var c = m.capture || {},
      target = c.mode === 'synchronized' && c.broadcast,
      old = live || window.VolleyDomain.readStored(KEY, null);
    if (!live && old && target && old.matchId === c.serverMatchId) live = old;
    if (live && target && live.matchId === c.serverMatchId) return next();
    var left = old && old.state === 'LIVE' && old.matchId !== c.serverMatchId ? old.matchId : '';
    live = null;
    if (!target) {
      if (left) leave(left);
      if (old) localStorage.removeItem(KEY);
      return render();
    }
    live = { matchId: c.serverMatchId, teamId: target.teamId, club: target.club, state: 'WAITING', previous: left };
    save();
    next();
  }
  // What is due now: the start once the match is on the server, else the state shown on the page of the club.
  function next() {
    var out = window.VolleySyncCapture && window.VolleySyncCapture.outbox();
    render();
    if (!timer)
      timer = setInterval(function () {
        var m = recorded();
        if (!live || !m || m.status === 'completed' || document.visibilityState !== 'visible') return;
        if (live.state === 'WAITING') start();
        else read();
      }, EVERY);
    if (live.state === 'WAITING' && out && out.created && Date.now() - triedAt > RETRY) start();
    else if (live.state === 'LIVE' && !triedAt) read(); // the page was loaded again during the match
  }
  function told(d) {
    if (!d || d.state === 'ENDED') return set({ state: 'STOPPED' });
    if (d.state === 'HIDDEN') return set({ state: 'HIDDEN' });
    // A message that was closed comes back when the situation changes.
    var same = live.state === 'LIVE' && !!live.official === !!d.official;
    set({
      state: 'LIVE',
      error: '',
      official: !!d.official,
      // « shown » is false for a moment at the start: said only when two readings in a row agree.
      away: d.shown || d.official ? 0 : (live.away || 0) + 1,
      closed: same && !!live.closed,
    });
  }
  function start() {
    if (busy || !live || !recorded() || recorded().status === 'completed') return;
    var mine = live;
    busy = true;
    triedAt = Date.now();
    message = '';
    (mine.previous ? leave(mine.previous) : Promise.resolve({ code: '' }))
      .then(function (r) {
        if (r.code === undefined) mine.previous = '';
        return rpc('start_supporter_broadcast', { p_match: mine.matchId, p_team: mine.teamId });
      })
      .then(function (r) {
        busy = false;
        if (live !== mine) return;
        if (r.data) return told(r.data);
        if (r.code === 'HIDDEN') return set({ state: 'HIDDEN' });
        if (r.code) return set({ state: 'REFUSED', error: r.code, closed: false });
        set({ state: 'WAITING' });
      });
  }
  function read() {
    // Hidden by the club: it may put the live back.
    if (busy || !live || (live.state !== 'LIVE' && live.state !== 'HIDDEN')) return;
    var mine = live,
      state = live.state;
    triedAt = triedAt || Date.now();
    rpc('my_supporter_broadcast', { p_match: mine.matchId }).then(function (r) {
      if (live === mine && live.state === state && !busy && r.code === undefined) told(r.data);
    });
  }
  function stop() {
    if (busy || !live) return;
    var mine = live;
    busy = true;
    message = '';
    rpc('stop_supporter_broadcast', { p_match: mine.matchId }).then(function (r) {
      busy = false;
      if (live !== mine) return;
      if (r.code === undefined) return set({ state: 'STOPPED', closed: false });
      message = t('supporterLive.stopFailed'); // never « stopped » when the server was not told
      render();
    });
  }
  function view() {
    var club = { club: live.club },
      p = 'supporterLive.';
    if (live.state === 'WAITING') return { tone: 'wait', text: t(p + 'waiting', club) };
    if (live.state === 'STOPPED')
      return { tone: 'info', text: t(p + 'stopped'), detail: t(p + 'goesOn'), action: 'start', label: t(p + 'resume') };
    if (live.state === 'HIDDEN') return { tone: 'info', text: t(p + 'hidden'), detail: t(p + 'goesOn') };
    if (live.state === 'REFUSED') {
      var k = TEXTS.indexOf(live.error) >= 0 ? live.error : 'OTHER';
      return {
        tone: 'info',
        text: t(p + 'refused.' + k),
        detail: t(p + 'refusedDetail.' + k),
        action: AGAIN.indexOf(live.error) >= 0 ? 'start' : '',
        label: t(p + 'retry'),
      };
    }
    if (live.official) return { tone: 'info', text: t(p + 'official'), detail: t(p + 'officialDetail') };
    return {
      tone: live.away > 1 ? 'wait' : 'live',
      text: t(p + (live.away > 1 ? 'notShown' : 'on'), club),
      detail: message,
      action: 'stop',
      label: t(p + 'stop'),
    };
  }
  // The input area leaves the height of the banner, so that « Annuler » stays on the screen (runtime-input.css).
  function measure() {
    var bar = document.getElementById('liveBanner'),
      root = document.documentElement;
    if (bar) root.style.setProperty('--rt-live-banner', Math.ceil(bar.getBoundingClientRect().height) + 'px');
    else root.style.removeProperty('--rt-live-banner');
  }
  function render() {
    var bar = document.getElementById('liveBanner'),
      head = document.querySelector('#capturePanel > .capture-head'),
      m = recorded();
    if (!live || live.closed || !head || !m || m.status === 'completed') {
      if (bar) bar.remove();
      return measure();
    }
    var v = view();
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'liveBanner';
      bar.className = 'live-banner';
      bar.setAttribute('role', 'status');
    }
    var before = document.getElementById('syncBanner') || head;
    if (before.nextElementSibling !== bar) before.insertAdjacentElement('afterend', bar);
    var h =
      '<i aria-hidden="true"></i><span><b>' +
      esc(v.text) +
      '</b>' +
      (v.detail ? '<small>' + esc(v.detail) + '</small>' : '') +
      '</span>' +
      (v.action ? '<button type="button" data-live-do="' + v.action + '">' + esc(v.label) + '</button>' : '') +
      (v.tone === 'info'
        ? '<button type="button" class="lb-close" data-live-do="close" aria-label="' +
          esc(t('common.close')) +
          '">×</button>'
        : '');
    if (bar.getAttribute('data-tone') !== v.tone) bar.setAttribute('data-tone', v.tone);
    if (bar.__html !== h) bar.innerHTML = bar.__html = h;
    measure();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-live-do]');
    if (!b || !live) return;
    var what = b.getAttribute('data-live-do');
    if (what === 'stop') stop();
    else if (what === 'start') start();
    else set({ closed: true });
  });
  window.addEventListener('resize', measure); // the text takes more or fewer lines when the device turns
  window.addEventListener('volleylive:sync-state', follow);
  window.VolleySupporterLive = {
    teams: teams,
    card: card,
    chosen: chosen,
    propose: propose,
    render: render,
    read: read,
  };
})();
