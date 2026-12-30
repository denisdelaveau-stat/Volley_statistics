/* Spectator View: « 🔔 ÊTRE PRÉVENU » (spectator onboarding S1 + S2, decision 2026-12-17, mock-ups 1A, 2, 3A, 4).
 * A spectator who opened a match link (or a live match of a club link) asks to be told when the team of that match
 * plays: signed in, the account is subscribed to the club and follows the team (notify_from_share, migration 011). The
 * button shows only when the club made the team followable (share_notify_target).
 * - The button sits at the end of the set bar; once followed it reads « 🔔 PRÉVENU ✓ ».
 * - An invitation sheet comes once per match: at the end of a set, or after 3 minutes of watching.
 * - A visitor without an account gets the sign-in sheet: e-mail first (a link by e-mail, no password; the
 *   « 15 ans ou plus » box), « J'ai un mot de passe › », « Plus tard, continuer en invité ». The request waits on the
 *   device (PENDING) and is applied by itself once signed in, also when the e-mail link brings the visitor back.
 * Spec: docs/specs/UI-SPECTATOR.md (UI-SPECTATOR-17), SYS-SHARE (SYS-SHARE-44). */
(function () {
  'use strict';
  var S = window.VolleySpectator,
    Share = window.VolleySpectatorShare;
  if (!S || !Share || !Share.link) return;
  var t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc,
    PENDING = window.VolleyDomain.STORAGE.notifyPending,
    PROMPTED = window.VolleyDomain.STORAGE.notifyPrompted,
    CONFIG = window.VolleyDomain.STORAGE.syncConfig,
    PENDING_MS = 60 * 60 * 1000,
    PROMPT_AFTER_MS = 3 * 60 * 1000;
  var link = Share.link, // { kind, token, project, key }
    matchId = null,
    target = null, // { teamId, team, club, followed } from the server, null: no button
    asked = 0,
    sheet = null, // { mode: 'prompt'|'signin'|'sent', email, age, password, showPassword, message, busy }
    toast = null, // { text, push: 'OFF'|'NEEDS_INSTALL'|null, tone }
    sets = null,
    timer = null;

  function A() {
    return window.VolleyAccount || null;
  }
  // The server of the link becomes the server of the account on this device (as a subscription link does).
  function configure() {
    var acc = A();
    if (!acc) return false;
    if (acc.configured()) return true;
    if (!link.key || !(window.VolleySyncHome && window.VolleySyncHome.accepts(link.project))) return false;
    var cfg = { url: 'https://' + link.project + '.supabase.co', key: link.key };
    window.VolleySyncConfig = cfg;
    try {
      localStorage.setItem(CONFIG, JSON.stringify(cfg));
    } catch (e) {
      /* this page works anyway; the e-mail link would need the link again */
    }
    return acc.configured();
  }
  function signedIn() {
    var acc = A();
    return !!(acc && acc.configured() && acc.signedIn());
  }
  function matchArg() {
    return link.kind === 'CLUB' ? matchId : null;
  }
  // The directory and its public matches (slice S4): the team is followed by its id, never through a token.
  function isPublic() {
    return link.kind === 'PUBLIC' || link.kind === 'DIRECTORY';
  }
  function live() {
    var m = S.getModel && S.getModel();
    return !!(m && !m.noMatch && !m.finished);
  }

  // ------------------------------------------------------------------ the target of the link
  function loadTarget() {
    var id = matchId,
      n = ++asked,
      args = { p_token: link.token, p_match_id: matchArg() },
      acc = A();
    if (!id || link.kind === 'SUPPORTER') return Promise.resolve();
    var fn = isPublic() ? 'public_notify_target' : 'share_notify_target';
    if (isPublic()) args = { p_match_id: id };
    var ask =
      acc && acc.configured()
        ? acc.ready().then(function () {
            return acc.signedIn() ? acc.client().rpc(fn, args) : Share.rpc(fn, args);
          })
        : Promise.resolve(Share.rpc(fn, args));
    return ask.then(
      function (r) {
        if (n !== asked) return;
        target = r && !r.error && r.data && r.data.teamId ? r.data : null;
        render();
        armTimer();
      },
      function () {
        if (n === asked) target = null;
        render();
      }
    );
  }

  // ------------------------------------------------------------------ the button
  function render() {
    var bar = document.querySelector('.spectator-livebar'),
      btn = document.getElementById('notifyTeam');
    if (bar && !btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'notifyTeam';
      btn.className = 'notify-team';
      btn.addEventListener('click', function () {
        if (target && !target.followed) ask();
      });
      var video = document.getElementById('videoAdd');
      if (video) bar.insertBefore(btn, video);
      else bar.appendChild(btn);
    }
    if (!btn) return;
    btn.hidden = !target;
    if (!target) return;
    btn.classList.toggle('on', !!target.followed);
    btn.textContent = t(target.followed ? 'spectator.notify.on' : 'spectator.notify.button');
    btn.setAttribute('aria-pressed', String(!!target.followed));
    btn.setAttribute('aria-label', t('spectator.notify.label', { team: target.team }));
  }

  // ------------------------------------------------------------------ asking
  function ask() {
    if (signedIn()) return follow(null);
    openSheet('signin');
  }
  function follow(token) {
    var acc = A(),
      clubId = (token && token.p_club) || (!(token && token.p_team) && isPublic() && target ? target.clubId : null),
      teamId = clubId ? null : (token && token.p_team) || (isPublic() && target ? target.teamId : null),
      args = clubId
        ? { p_club: clubId }
        : teamId
          ? { p_team: teamId }
          : token || { p_token: link.token, p_match_id: matchArg() };
    if (sheet) {
      sheet.busy = true;
      sheet.message = t('spectator.notify.working');
      draw();
    }
    return Promise.resolve(
      acc.client().rpc(clubId ? 'follow_public_club' : teamId ? 'follow_public_team' : 'notify_from_share', args)
    ).then(
      function (r) {
        if (r && r.error) {
          var m = r.error.message || '';
          if (sheet) {
            sheet.busy = false;
            sheet.message = t(/NOT_FOLLOWABLE/.test(m) ? 'spectator.notify.notFollowable' : 'spectator.notify.failed');
            draw();
          } else showToast({ text: t('spectator.notify.failed'), tone: 'warn' });
          return false;
        }
        var d = (r && r.data) || {};
        if (target && (!d.teamId || d.teamId === target.teamId)) target.followed = true;
        try {
          window.dispatchEvent(
            clubId
              ? new CustomEvent('volley:club-followed', { detail: { clubId: d.clubId || clubId } })
              : new CustomEvent('volley:team-followed', { detail: { teamId: d.teamId || teamId } })
          );
        } catch (e) {
          /* an old browser: the club page shows it at its next read */
        }
        closeSheet();
        render();
        afterFollow(d.club && clubId ? d.club : d.team || (target && target.team) || '');
        return true;
      },
      function () {
        if (sheet) {
          sheet.busy = false;
          sheet.message = t('spectator.notify.failed');
          draw();
        }
        return false;
      }
    );
  }
  // « Connecté : HOME suivie » and, once, the notifications of the browser.
  function afterFollow(team) {
    var P = window.VolleyPush,
      text = t('spectator.notify.done', { team: team });
    if (!P) return showToast({ text: text, tone: 'ok' });
    Promise.resolve(P.state()).then(
      function (s) {
        showToast({ text: text, tone: 'ok', push: s === 'OFF' || s === 'NEEDS_INSTALL' ? s : null });
      },
      function () {
        showToast({ text: text, tone: 'ok' });
      }
    );
  }

  // ------------------------------------------------------------------ pending request (survives the e-mail link)
  function savePending() {
    try {
      localStorage.setItem(
        PENDING,
        JSON.stringify({
          at: Date.now(),
          hash: isPublic()
            ? link.kind === 'PUBLIC'
              ? '#public=' + link.token
              : location.hash || '#clubs'
            : '#' +
              (link.kind === 'CLUB' ? 'club=' : 'share=') +
              link.token +
              (link.project ? '&p=' + encodeURIComponent(link.project) : '') +
              (link.key ? '&k=' + encodeURIComponent(link.key) : ''),
          token: link.token,
          teamId: isPublic() && target ? target.teamId || null : null,
          clubId: isPublic() && target ? target.clubId || null : null,
          matchId: matchArg(),
        })
      );
    } catch (e) {
      /* without storage the visitor follows again after signing in */
    }
  }
  function readPending() {
    try {
      var p = window.VolleyDomain.readStored(PENDING, null);
      if (p && p.token && Date.now() - (p.at || 0) < PENDING_MS) return p;
      localStorage.removeItem(PENDING);
    } catch (e) {
      /* nothing waits */
    }
    return null;
  }
  function dropPending() {
    try {
      localStorage.removeItem(PENDING);
    } catch (e) {
      /* nothing to drop */
    }
  }
  // Back from the e-mail link (or signed in another way): the request is applied without a second tap.
  function applyPending() {
    var p = readPending(),
      acc = A();
    if (!p || !acc || !acc.configured()) return;
    acc.ready().then(function () {
      if (!acc.signedIn() || !readPending()) return;
      dropPending();
      follow(
        p.clubId
          ? { p_club: p.clubId }
          : p.teamId
            ? { p_team: p.teamId }
            : { p_token: p.token, p_match_id: p.matchId || null }
      );
    });
  }

  // ------------------------------------------------------------------ the sheets
  function dialog() {
    var d = document.getElementById('notifySheet');
    if (d) return d;
    d = document.createElement('dialog');
    d.id = 'notifySheet';
    d.className = 'notify-sheet';
    d.setAttribute('aria-labelledby', 'notifySheetTitle');
    document.body.appendChild(d);
    d.addEventListener('click', function (e) {
      if (e.target === d) return later();
      var el = e.target.closest('[data-notify]');
      if (!el || el.disabled) return;
      var what = el.getAttribute('data-notify');
      if (what === 'yes') return ask();
      if (what === 'later') return later();
      if (what === 'close') return closeSheet();
      if (what === 'password') {
        keep();
        sheet.showPassword = true;
        return draw();
      }
      if (what === 'link' || what === 'resend') return sendLink();
      if (what === 'signin') return signIn();
    });
    d.addEventListener('change', function (e) {
      if (e.target.id !== 'notifyAge') return;
      keep();
      draw();
    });
    d.addEventListener('cancel', function (e) {
      e.preventDefault();
      later();
    });
    return d;
  }
  function openSheet(mode) {
    sheet = { mode: mode, email: (sheet && sheet.email) || '', age: false, password: '', message: '', busy: false };
    draw();
  }
  function keep() {
    var e = document.getElementById('notifyEmail'),
      a = document.getElementById('notifyAge'),
      p = document.getElementById('notifyPassword');
    if (!sheet) return;
    if (e) sheet.email = e.value.trim();
    if (a) sheet.age = a.checked;
    if (p) sheet.password = p.value;
  }
  function closeSheet() {
    var d = document.getElementById('notifySheet');
    sheet = null;
    if (d && d.open) d.close();
  }
  // « Plus tard »: from the invitation, nothing more this match; from the sign-in, back to the match as a guest.
  function later() {
    var mode = sheet && sheet.mode;
    closeSheet();
    if (mode === 'signin') {
      dropPending();
      showToast({ text: t('spectator.notify.guest'), tone: 'info' });
    }
  }
  function sendLink() {
    keep();
    if (!sheet.age) sheet.message = t('settings.account.ageNeed');
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(sheet.email)) sheet.message = t('settings.account.needEmail');
    else if (!configure()) sheet.message = t('spectator.notify.failed');
    else {
      sheet.busy = true;
      sheet.message = t('spectator.notify.working');
      draw();
      savePending();
      return A()
        .sendLink(sheet.email, location.origin + location.pathname)
        .then(function (r) {
          if (!sheet) return;
          sheet.busy = false;
          if (r.ok) {
            sheet.mode = 'sent';
            sheet.message = '';
          } else sheet.message = t('settings.account.error', { message: r.error });
          draw();
        });
    }
    draw();
  }
  function signIn() {
    keep();
    if (!sheet.email || !sheet.password) {
      sheet.message = t('settings.account.need');
      return draw();
    }
    if (!configure()) {
      sheet.message = t('spectator.notify.failed');
      return draw();
    }
    sheet.busy = true;
    sheet.message = t('spectator.notify.working');
    draw();
    A()
      .signIn(sheet.email, sheet.password)
      .then(function (r) {
        if (!sheet) return;
        if (!r.ok) {
          sheet.busy = false;
          sheet.message =
            r.error === A().UNCONFIRMED
              ? t('settings.account.unconfirmed')
              : t('settings.account.error', { message: r.error });
          return draw();
        }
        follow(null);
      });
  }
  function draw() {
    if (!sheet || !target) return closeSheet();
    var d = dialog(),
      team = esc(target.team),
      h = '<div class="notify-inner"><div class="notify-grip" aria-hidden="true"></div>',
      off = sheet.busy ? ' disabled' : '';
    if (sheet.mode === 'prompt')
      h +=
        '<h3 id="notifySheetTitle">' +
        esc(t('spectator.notify.promptTitle', { team: target.team })) +
        '</h3><p>' +
        esc(t('spectator.notify.promptText')) +
        '</p><div class="notify-row"><button type="button" class="notify-primary" data-notify="yes">' +
        esc(t('spectator.notify.button')) +
        '</button><button type="button" class="notify-secondary" data-notify="later">' +
        esc(t('spectator.notify.later')) +
        '</button></div>';
    else if (sheet.mode === 'sent')
      h +=
        '<h3 id="notifySheetTitle">' +
        esc(t('spectator.notify.sentTitle')) +
        '</h3><p>' +
        t('spectator.notify.sentText', { email: '<b>' + esc(sheet.email) + '</b>', team: team }) +
        '</p><p class="notify-muted">' +
        esc(t('spectator.notify.sentHint')) +
        '</p><button type="button" class="notify-secondary notify-wide" data-notify="resend"' +
        off +
        '>' +
        esc(t('spectator.notify.resend')) +
        '</button><button type="button" class="notify-later" data-notify="close">' +
        esc(t('common.close')) +
        '</button>';
    else
      h +=
        '<h3 id="notifySheetTitle">' +
        esc(t('spectator.notify.signinTitle', { team: target.team })) +
        '</h3><p>' +
        esc(t('spectator.notify.signinText')) +
        '</p><input type="email" id="notifyEmail" class="notify-input" autocomplete="username" placeholder="' +
        esc(t('settings.account.email')) +
        '" value="' +
        esc(sheet.email) +
        '"><label class="notify-age"><input type="checkbox" id="notifyAge"' +
        (sheet.age ? ' checked' : '') +
        '><span>' +
        esc(t('settings.account.age')) +
        ' <a href="privacy.html" target="_blank" rel="noopener">' +
        esc(t('settings.account.privacy')) +
        '</a>.</span></label><button type="button" class="notify-primary notify-wide" data-notify="link"' +
        (sheet.busy || !sheet.age ? ' disabled' : '') +
        '>' +
        esc(t('settings.account.sendLink')) +
        '</button>' +
        (sheet.showPassword
          ? '<input type="password" id="notifyPassword" class="notify-input" autocomplete="current-password" placeholder="' +
            esc(t('settings.account.password')) +
            '"><button type="button" class="notify-secondary notify-wide" data-notify="signin"' +
            off +
            '>' +
            esc(t('settings.account.signIn')) +
            '</button>'
          : '<button type="button" class="notify-link" data-notify="password">' +
            esc(t('spectator.notify.havePassword')) +
            '</button>') +
        '<button type="button" class="notify-later" data-notify="later">' +
        esc(t('spectator.notify.guestLater')) +
        '</button>';
    h += '<p class="notify-msg" role="status" aria-live="polite">' + esc(sheet.message || '') + '</p></div>';
    d.innerHTML = h;
    if (!d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    }
    var pw = document.getElementById('notifyPassword');
    if (pw && sheet.password) pw.value = sheet.password;
  }

  // ------------------------------------------------------------------ the message after following
  function showToast(next) {
    toast = next;
    var el = document.getElementById('notifyToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'notifyToast';
      el.className = 'notify-toast';
      el.setAttribute('role', 'status');
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-toast]');
        if (!b) return;
        if (b.getAttribute('data-toast') === 'push' && window.VolleyPush)
          return Promise.resolve(window.VolleyPush.enable()).then(
            function () {
              hideToast();
            },
            function () {
              hideToast();
            }
          );
        hideToast();
      });
      document.body.appendChild(el);
    }
    el.setAttribute('data-tone', toast.tone || 'info');
    el.innerHTML =
      '<span>' +
      esc(toast.text) +
      '</span>' +
      (toast.push === 'OFF'
        ? '<div class="notify-row"><button type="button" class="notify-primary" data-toast="push">' +
          esc(t('spectator.notify.pushOn')) +
          '</button><button type="button" class="notify-secondary" data-toast="close">' +
          esc(t('spectator.notify.later')) +
          '</button></div>'
        : (toast.push === 'NEEDS_INSTALL' ? '<small>' + esc(t('supporter.push.needsInstall')) + '</small>' : '') +
          '<button type="button" class="notify-toast-close" data-toast="close" aria-label="' +
          esc(t('common.close')) +
          '">✕</button>');
    el.hidden = false;
    if (!toast.push) {
      clearTimeout(showToast.timer);
      showToast.timer = setTimeout(hideToast, 6000);
    }
  }
  function hideToast() {
    var el = document.getElementById('notifyToast');
    toast = null;
    if (el) el.hidden = true;
  }

  // ------------------------------------------------------------------ the invitation, once per match
  function prompted() {
    var list = window.VolleyDomain.readStored(PROMPTED, []);
    return Array.isArray(list) ? list : [];
  }
  function maybePrompt() {
    if (!matchId || !target || target.followed || sheet || !live()) return;
    if (prompted().indexOf(matchId) >= 0 || document.querySelector('dialog[open]')) return;
    try {
      localStorage.setItem(PROMPTED, JSON.stringify(prompted().concat(matchId).slice(-50)));
    } catch (e) {
      /* the invitation may come again on another visit */
    }
    openSheet('prompt');
  }
  function armTimer() {
    clearTimeout(timer);
    if (!target || target.followed) return;
    timer = setTimeout(maybePrompt, PROMPT_AFTER_MS);
  }
  // Sets finished in the match shown, null before its first read.
  function setsDone() {
    var m = S.getModel && S.getModel();
    return m && !m.noMatch && m.sets ? (m.sets.home || 0) + (m.sets.away || 0) : null;
  }
  var origSetLive = S.setLive;
  S.setLive = function () {
    var out = origSetLive.apply(S, arguments),
      m = S.getModel && S.getModel(),
      done = setsDone();
    if (sets !== null && done !== null && done > sets && !(m && m.finished)) maybePrompt();
    if (done !== null) sets = done;
    render();
    return out;
  };
  var acc = A();
  if (acc && acc.onChange)
    acc.onChange(function () {
      if (matchId) loadTarget();
    });

  applyPending();

  window.VolleySpectatorNotify = {
    // The match shown (server id), or null when back to a list.
    setMatch: function (id) {
      if (id === matchId) return;
      matchId = id || null;
      target = null;
      sets = setsDone();
      clearTimeout(timer);
      if (sheet) closeSheet();
      render();
      if (matchId) loadTarget();
    },
    // Tests only: the invitation without waiting.
    prompt: maybePrompt,
    // A public team of a club page (js/spectator-clubs.js): { teamId, team, club, followed }.
    followTeam: function (team) {
      if (!team || !team.teamId || !isPublic()) return;
      target = team;
      ask();
    },
    // The whole club of a club page (P7): { clubId, club }; the sheets name the club.
    followClub: function (club) {
      if (!club || !club.clubId || !isPublic()) return;
      target = { clubId: club.clubId, team: club.club, club: club.club, followed: false };
      ask();
    },
  };
  // The first read of the match may come before this file is loaded.
  if (Share.shownMatch && Share.shownMatch()) window.VolleySpectatorNotify.setMatch(Share.shownMatch());
})();
