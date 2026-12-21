/* Supporters (slice D1, SYS-SHARE-40, -41): the landing page of a subscription link, « Mes équipes » (tick the followable
 * teams of the clubs subscribed to) and the live matches of the ticked teams in the library.
 * A subscription link is « index.html#subscribe=TOKEN&p=PROJECT&k=PUBLISHABLE_KEY ». Nothing here reads a club table:
 * everything goes through the functions of the server (migration 006).
 * Spec: docs/specs/SYS-SHARE.md (supporters), UI-HOME. */
(function () {
  'use strict';
  var t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc,
    A = window.VolleyAccount,
    PENDING = 'volleyLive.subscribe.v1',
    CONFIG = 'volleyLive.syncConfig.v1';
  if (!A) return;

  function lib() {
    return window.VolleySyncLibrary;
  }
  function parse(hash) {
    var out = {};
    String(hash || '')
      .replace(/^#/, '')
      .split('&')
      .forEach(function (p) {
        var i = p.indexOf('=');
        if (i <= 0) return;
        try {
          out[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1));
        } catch (e) {
          /* a malformed value (a lone « % ») is left out: the rest of the link still works */
        }
      });
    return out;
  }
  // The link is read once, then removed from the address bar; a device without configuration takes the public project and
  // key of the link, stored like a typed configuration, and the page reloads once.
  var link = (function () {
    var q = parse(window.location.hash),
      stored;
    try {
      stored = JSON.parse(sessionStorage.getItem(PENDING) || 'null');
    } catch (e) {
      stored = null;
    }
    if (q.subscribe && /^[0-9a-f]{16,128}$/.test(q.subscribe)) {
      // src: the channel of the club kit (slice S3), counted by the server; an invitation needs none.
      stored = {
        token: q.subscribe,
        project: q.p || '',
        key: q.k || '',
        src: /^(qr|poster|insta)$/.test(q.src) ? q.src : '',
      };
      try {
        sessionStorage.setItem(PENDING, JSON.stringify(stored));
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch (e) {
        /* the link still works for this load */
      }
    }
    return stored && stored.token ? stored : null;
  })();
  var needsConfig =
    link && !A.configured() && link.key && window.VolleySyncHome && window.VolleySyncHome.accepts(link.project);
  if (needsConfig) {
    try {
      localStorage.setItem(CONFIG, JSON.stringify({ url: 'https://' + link.project + '.supabase.co', key: link.key }));
      window.location.reload();
    } catch (e) {
      /* storage refused: the landing page will say that the synchronization is not available */
    }
    return;
  }

  var view = { mode: 'closed', clubName: '', clubs: null, message: '', busy: false, confirmLeave: null, age: false };

  function dialog() {
    var d = document.getElementById('supporterDialog');
    if (d) return d;
    d = document.createElement('dialog');
    d.id = 'supporterDialog';
    d.className = 'match-hub-dialog library-info-sheet';
    d.setAttribute('aria-labelledby', 'supporterTitle');
    document.body.appendChild(d);
    d.addEventListener('click', onClick);
    // « J'ai 15 ans ou plus » (SYS-SHARE-26): needed to create an account, not to sign in.
    d.addEventListener('change', function (e) {
      if (e.target.id !== 'supAge') return;
      view.age = !!e.target.checked;
      var up = d.querySelector('[data-sup-up]');
      if (up) up.disabled = view.busy || !view.age;
    });
    d.addEventListener('close', function () {
      view.mode = 'closed';
    });
    return d;
  }
  function openDialog() {
    var d = dialog();
    draw();
    if (typeof d.showModal === 'function') {
      if (!d.open) d.showModal();
    } else d.setAttribute('open', '');
  }
  function closeDialog() {
    var d = dialog();
    view.mode = 'closed';
    if (d.close && d.open) d.close();
    else d.removeAttribute('open');
  }
  function head(title) {
    return (
      '<div class="mh-dialog-inner"><div class="library-info-handle" aria-hidden="true"></div><h2 id="supporterTitle">' +
      esc(title) +
      '</h2>'
    );
  }
  function msg() {
    return '<p class="share-msg" role="status" aria-live="polite">' + esc(view.message || '') + '</p>';
  }
  function html() {
    if (view.mode === 'landing')
      return (
        head(t('supporter.landingTitle', { club: view.clubName })) +
        '<p class="share-match">' +
        esc(t('supporter.landingHint')) +
        '</p><input type="email" id="supEmail" class="acc-input" autocomplete="username" placeholder="' +
        esc(t('settings.account.email')) +
        '"><input type="password" id="supPassword" class="acc-input" autocomplete="current-password" placeholder="' +
        esc(t('settings.account.password')) +
        '"><label class="acc-age"><input type="checkbox" id="supAge"' +
        (view.age ? ' checked' : '') +
        '><span>' +
        esc(t('settings.account.age')) +
        ' <a class="acc-link" href="privacy.html" target="_blank" rel="noopener">' +
        esc(t('settings.account.privacy')) +
        '</a>.</span></label><div class="share-actions"><button type="button" class="mh-primary" data-sup-up' +
        (view.busy || !view.age ? ' disabled' : '') +
        '>' +
        esc(t('supporter.createAccount')) +
        '</button><button type="button" data-sup-in' +
        (view.busy ? ' disabled' : '') +
        '>' +
        esc(t('supporter.haveAccount')) +
        '</button></div>' +
        msg() +
        '<div class="mh-dialog-actions"><button type="button" data-sup-close>' +
        esc(t('common.close')) +
        '</button></div></div>'
      );
    if (view.mode === 'teams') {
      var h = head(t('supporter.teamsTitle')) + pushRow();
      if (view.joined) h += '<p class="share-ok">✓ ' + esc(t('supporter.joined', { club: view.joined })) + '</p>';
      (view.clubs || []).forEach(function (c) {
        h += '<h3 class="share-sub">' + esc(t('supporter.teamsOf', { club: c.name })) + '</h3><ul class="share-list">';
        if (!(c.teams || []).length) h += '<li class="share-none">' + esc(t('supporter.noTeam')) + '</li>';
        (c.teams || []).forEach(function (team) {
          h +=
            '<li><span>' +
            esc(team.name) +
            '</span><input type="checkbox" class="sup-check" data-sup-team="' +
            esc(team.id) +
            '"' +
            (team.followed ? ' checked' : '') +
            ' aria-label="' +
            esc(team.name) +
            '"></li>' +
            (team.followed ? prefsHtml(team) : '');
        });
        h += '</ul>';
        h +=
          '<div class="share-actions"><button type="button" class="mh-primary" data-sup-invite="' +
          esc(c.clubId) +
          '"' +
          (view.busy ? ' disabled' : '') +
          '>' +
          esc(t('kit.invite')) +
          '</button></div>';
        h +=
          view.confirmLeave === c.clubId
            ? '<div class="share-actions"><button type="button" class="share-danger" data-sup-leave-yes="' +
              esc(c.clubId) +
              '">' +
              esc(t('supporter.leaveConfirm')) +
              '</button><button type="button" data-sup-leave-no>' +
              esc(t('common.cancel')) +
              '</button></div>'
            : '<div class="share-actions"><button type="button" class="share-danger" data-sup-leave="' +
              esc(c.clubId) +
              '">' +
              esc(t('supporter.leave')) +
              '</button></div>';
      });
      if (view.clubs && !view.clubs.length) h += '<p class="share-none">' + esc(t('supporter.noClub')) + '</p>';
      return (
        h +
        msg() +
        '<div class="mh-dialog-actions"><button type="button" class="mh-primary" data-sup-live>' +
        esc(t('supporter.seeLive')) +
        '</button></div></div>'
      );
    }
    return head(t('supporter.teamsTitle')) + msg() + '</div>';
  }
  // What a followed team notifies (slice S5): the start and the final result, both on by default.
  function prefsHtml(team) {
    return ['start', 'end']
      .map(function (k) {
        var on = k === 'start' ? team.notifyStart !== false : team.notifyEnd !== false;
        return (
          '<li class="sup-pref"><span>' +
          esc(t('supporter.pref.' + k)) +
          '</span><button type="button" class="share-switch' +
          (on ? ' on' : '') +
          '" role="switch" aria-checked="' +
          on +
          '" aria-label="' +
          esc(team.name + ' : ' + t('supporter.pref.' + k)) +
          '" data-sup-pref="' +
          esc(team.id) +
          '" data-pref="' +
          k +
          '"></button></li>'
        );
      })
      .join('');
  }
  function setPref(teamId, key) {
    var team = null;
    (view.clubs || []).forEach(function (c) {
      (c.teams || []).forEach(function (x) {
        if (x.id === teamId) team = x;
      });
    });
    if (!team) return;
    var field = key === 'start' ? 'notifyStart' : 'notifyEnd',
      next = team[field] === false;
    lib()
      .setFollowNotify(teamId, key === 'start' ? next : null, key === 'end' ? next : null)
      .then(function (r) {
        if (r.ok) team[field] = next;
        else view.message = failText(r);
        draw();
      });
  }
  // The switch « Me notifier » of this device (slice D2).
  function pushRow() {
    var s = view.push;
    if (!s) return '';
    var hints = {
      NOT_CONFIGURED: 'supporter.push.notConfigured',
      NEEDS_INSTALL: 'supporter.push.needsInstall',
      UNSUPPORTED: 'supporter.push.unsupported',
      DENIED: 'supporter.push.denied',
    };
    var usable = s === 'ON' || s === 'OFF';
    return (
      '<div class="share-actions sup-push"><span>' +
      esc(t('supporter.push.label')) +
      (usable ? '' : '<br><small>' + esc(t(hints[s])) + '</small>') +
      '</span><button type="button" class="share-switch' +
      (s === 'ON' ? ' on' : '') +
      '" role="switch" aria-checked="' +
      (s === 'ON' ? 'true' : 'false') +
      '" aria-label="' +
      esc(t('supporter.push.label')) +
      '" data-sup-push' +
      (usable ? '' : ' disabled') +
      '></button></div>'
    );
  }
  function togglePush() {
    var P = window.VolleyPush;
    if (!P) return;
    var on = view.push === 'ON';
    (on ? P.disable() : P.enable())
      .then(function (r) {
        if (r && r.ok === false) view.message = r.error === 'DENIED' ? t('supporter.push.denied') : failText(r);
        return P.state();
      })
      .then(function (s) {
        view.push = s;
        draw();
      });
  }
  function draw() {
    var d = dialog();
    if (view.mode === 'closed') return;
    var keep = {
      email: (document.getElementById('supEmail') || {}).value || '',
    };
    d.innerHTML = html();
    if (document.getElementById('supEmail')) document.getElementById('supEmail').value = keep.email;
  }
  function failText(r) {
    return t('share.error', { reason: r && r.error });
  }

  // ---- the landing page of a subscription link ----
  function landing() {
    if (!link) return;
    if (!A.configured() || !lib()) {
      view = { mode: 'landing', clubName: '', message: t('supporter.unavailable') };
      return openDialog();
    }
    if (A.signedIn()) return accept();
    lib()
      .subscriptionClub(link.token)
      .then(function (r) {
        if (!r.ok) {
          clearPending();
          view = { mode: 'landing', clubName: '', message: t('supporter.invalidLink') };
          return openDialog();
        }
        view = { mode: 'landing', clubName: r.name || '', message: '', busy: false };
        openDialog();
      });
  }
  function clearPending() {
    try {
      sessionStorage.removeItem(PENDING);
    } catch (e) {
      /* nothing to clear */
    }
    link = null;
  }
  function accept() {
    var token = link && link.token;
    if (!token) return;
    lib()
      .acceptSubscription(token, link.src || '')
      .then(function (r) {
        if (!r.ok) {
          clearPending();
          view = { mode: 'landing', clubName: '', message: t('supporter.invalidLink') };
          return openDialog();
        }
        clearPending();
        showTeams(r.name);
      });
  }
  function auth(kind) {
    var email = (document.getElementById('supEmail') || {}).value || '',
      password = (document.getElementById('supPassword') || {}).value || '';
    email = email.trim();
    if (kind === 'signUp' && !view.age) {
      view.message = t('settings.account.ageNeed');
      return draw();
    }
    if (!email || !password) {
      view.message = t('settings.account.need');
      return draw();
    }
    view.busy = true;
    view.message = t('settings.account.working');
    draw();
    A[kind](email, password).then(function (r) {
      view.busy = false;
      if (!r.ok) {
        view.message = t('settings.account.error', { message: r.error });
        return draw();
      }
      if (r.needsConfirmation) {
        view.message = t('settings.account.confirm');
        return draw();
      }
      accept();
    });
  }

  // ---- « Mes équipes » ----
  function showTeams(joined) {
    view = { mode: 'teams', clubs: null, joined: joined || '', message: '', confirmLeave: null };
    openDialog();
    reloadTeams();
    if (window.VolleyPush)
      window.VolleyPush.state().then(function (s) {
        if (view.mode !== 'teams') return;
        view.push = s;
        draw();
      });
  }
  function reloadTeams() {
    return lib()
      .mySubscriptions()
      .then(function (r) {
        if (view.mode !== 'teams') return;
        if (r.ok) view.clubs = r.clubs;
        else view.message = failText(r);
        draw();
        refreshLive();
      });
  }
  function follow(id, on) {
    lib()
      .followTeam(id, on)
      .then(function (r) {
        view.message = r.ok ? '' : failText(r);
        return reloadTeams();
      });
  }
  // Slice S3: a link of one month for a relative, made on the server for this supporter; shown once in the kit (LIEN, QR).
  function invite(clubId) {
    var club = (view.clubs || []).filter(function (c) {
      return c.clubId === clubId;
    })[0];
    if (!club || view.busy || !window.VolleyInviteKit) return;
    view.busy = true;
    view.message = t('kit.working');
    draw();
    lib()
      .createInviteLink(clubId)
      .then(function (r) {
        view.busy = false;
        view.message = r.ok ? '' : r.error === 'TOO_MANY' ? t('kit.tooMany') : failText(r);
        draw();
        if (!r.ok) return;
        var url = window.VolleyShare
          ? window.VolleyShare.buildLink(r.token, window.location.href, window.VolleySyncConfig, 'SUBSCRIBE')
          : '';
        window.VolleyInviteKit.open({
          url: url,
          club: club.name,
          tabs: ['link', 'qr'],
          channels: false,
          title: t('kit.inviteTitle'),
          intro: t('kit.inviteIntro', { club: club.name }),
        });
      });
  }
  function leave(id) {
    lib()
      .leaveClub(id)
      .then(function (r) {
        view.confirmLeave = null;
        view.joined = '';
        view.message = r.ok ? '' : failText(r);
        return reloadTeams();
      });
  }

  // ---- the library: the live matches of the ticked teams ----
  var live = { clubs: [], matches: [] };
  function renderLive() {
    var box = document.getElementById('libraryLiveTeams'),
      button = document.getElementById('libraryMyTeams');
    var subscribed = live.clubs.length > 0;
    if (button) button.hidden = !subscribed;
    if (!box) return;
    box.hidden = !subscribed;
    if (!subscribed) return (box.innerHTML = '');
    box.innerHTML =
      '<h3 class="live-teams-title">' +
      esc(t('supporter.liveTitle')) +
      '</h3>' +
      (live.matches.length
        ? '<ul class="club-matches">' +
          live.matches
            .map(function (m) {
              var sc = m.score || null,
                parts = String(m.title || '').split('_vs_'),
                names =
                  parts.length > 1 ? parts[0] + ' – ' + parts[1].replace(/_\d{4}-\d{2}-\d{2}$/, '') : m.title || '';
              return (
                '<li><button type="button" class="club-card" data-sup-match="' +
                esc(m.matchId) +
                '"><span class="club-teams">' +
                esc(names) +
                '</span><span class="club-score">' +
                (sc && sc.a !== null && sc.a !== undefined ? esc(sc.a) + ' : ' + esc(sc.b) : '') +
                '</span><span class="club-sub">' +
                esc(
                  sc && sc.set
                    ? t('spectator.club.set', { set: sc.set, a: sc.a, b: sc.b })
                    : t('spectator.club.started')
                ) +
                '</span></button></li>'
              );
            })
            .join('') +
          '</ul>'
        : '<p class="live-teams-empty">' + esc(t('supporter.liveEmpty')) + '</p>');
  }
  // Reads the subscriptions and the live matches; the section only exists for an account that subscribed to a club.
  function refreshLive() {
    if (!A.signedIn() || !lib()) {
      live = { clubs: [], matches: [] };
      return renderLive();
    }
    return Promise.all([lib().mySubscriptions(), lib().myLiveMatches()]).then(function (rs) {
      live = {
        clubs: rs[0].ok ? rs[0].clubs : live.clubs,
        matches: rs[1].ok ? rs[1].matches : live.matches,
      };
      renderLive();
    });
  }

  function onClick(e) {
    var el = e.target.closest && e.target.closest('button,input');
    if (!el) return;
    if (el.hasAttribute('data-sup-up')) auth('signUp');
    else if (el.hasAttribute('data-sup-in')) auth('signIn');
    else if (el.hasAttribute('data-sup-close')) closeDialog();
    else if (el.hasAttribute('data-sup-push')) togglePush();
    else if (el.hasAttribute('data-sup-live')) {
      closeDialog();
      var box = document.getElementById('libraryLiveTeams');
      if (window.VolleyMatchHub && window.VolleyMatchHub.openLibrary)
        window.VolleyMatchHub.openLibrary('library', 'home');
      if (box && box.scrollIntoView) box.scrollIntoView();
    } else if (el.hasAttribute('data-sup-team')) follow(el.getAttribute('data-sup-team'), el.checked);
    else if (el.hasAttribute('data-sup-invite')) invite(el.getAttribute('data-sup-invite'));
    else if (el.hasAttribute('data-sup-pref')) setPref(el.getAttribute('data-sup-pref'), el.getAttribute('data-pref'));
    else if (el.hasAttribute('data-sup-leave')) {
      view.confirmLeave = el.getAttribute('data-sup-leave');
      draw();
    } else if (el.hasAttribute('data-sup-leave-no')) {
      view.confirmLeave = null;
      draw();
    } else if (el.hasAttribute('data-sup-leave-yes')) leave(el.getAttribute('data-sup-leave-yes'));
  }
  document.addEventListener('click', function (e) {
    var card = e.target.closest && e.target.closest('[data-sup-match]');
    if (card) window.location.href = 'spectator.html#supporter=' + card.getAttribute('data-sup-match');
    var open = e.target.closest && e.target.closest('#libraryMyTeams');
    if (open) showTeams('');
  });
  A.onChange(function () {
    refreshLive();
  });
  A.ready().then(function () {
    if (link) landing();
    refreshLive();
  });
  window.VolleySupporter = { refresh: refreshLive, openTeams: showTeams, hasLink: !!link };
})();
