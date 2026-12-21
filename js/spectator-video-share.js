/* Spectator View: a TRUSTED SPECTATOR adds, changes or removes the Twitch video of the match (UI-SPECTATOR-VIDEO-18 to
 * -23, decision 2026-12-17, mock-ups A + B). Trusted: signed in with an account, subscribed to the club and following the
 * team of the match; the staff of the club too. The server decides (match_video_rights, set_match_video, migration 009);
 * nothing of this shows to anybody else.
 * - No video yet: « ＋ VIDÉO » at the end of the set bar, and an invitation « Vous filmez ce match sur Twitch ? » under it
 *   while the match is live (closed with ✕ for the browser session).
 * - A video: « Changer la chaîne Twitch › » in the sheet of the delay pill.
 * - Both open the same sheet: the channel, « J'ai l'autorisation de filmer et de diffuser ce match. », ENREGISTRER /
 *   Annuler, and « Retirer la vidéo » when changing. The new channel reaches every spectator with the next read.
 * Spec: docs/specs/UI-SPECTATOR-VIDEO.md. */
(function () {
  'use strict';
  var S = window.VolleySpectator,
    V = window.VolleyVideo;
  if (!S || !S.video || !V) return;
  var t = window.VolleyI18n.t,
    esc = function (s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    };
  var INVITE_KEY = 'volleySpectator.video.inviteOff';
  var matchId = null,
    rights = null, // { canSet, me, as, team, video, setAt, setBy } from the server
    asked = 0, // the answer of an older question is ignored
    sheet = null; // { mode: 'add'|'change', input, consent, message, busy }

  function account() {
    var A = window.VolleyAccount;
    return A && A.configured && A.configured() ? A : null;
  }
  function canSet() {
    return !!(matchId && rights && rights.canSet);
  }
  function channel() {
    return S.video.getChannelName();
  }
  function live() {
    var m = S.getModel && S.getModel();
    return !!(m && !m.noMatch && !m.finished);
  }
  function inviteOff() {
    try {
      return sessionStorage.getItem(INVITE_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function loadRights() {
    var A = account(),
      id = matchId,
      n = ++asked;
    if (!A || !id) return Promise.resolve();
    return A.ready()
      .then(function () {
        if (!A.signedIn()) return null;
        return A.client().rpc('match_video_rights', { p_match_id: id });
      })
      .then(
        function (r) {
          if (n !== asked) return;
          rights = r && !r.error && r.data ? r.data : null;
          render();
        },
        function () {
          if (n === asked) rights = null;
          render();
        }
      );
  }

  // ------------------------------------------------------------------ the button, the invitation, the link
  function render() {
    var bar = document.querySelector('.spectator-livebar'),
      add = document.getElementById('videoAdd'),
      invite = document.getElementById('videoInvite'),
      may = canSet(),
      none = !channel();
    if (bar && !add) {
      add = document.createElement('button');
      add.type = 'button';
      add.id = 'videoAdd';
      add.className = 'video-toggle video-add';
      add.textContent = t('spectator.video.add');
      add.setAttribute('aria-label', t('spectator.video.addLabel'));
      add.addEventListener('click', function () {
        open('add');
      });
      bar.appendChild(add);
    }
    if (add) add.hidden = !(may && none);
    if (bar && !invite) {
      invite = document.createElement('section');
      invite.id = 'videoInvite';
      invite.className = 'video-invite';
      invite.setAttribute('aria-label', t('spectator.video.inviteTitle'));
      invite.innerHTML =
        '<span class="video-invite-icon" aria-hidden="true">🎥</span><div><strong>' +
        esc(t('spectator.video.inviteTitle')) +
        '</strong><span>' +
        esc(t('spectator.video.inviteText')) +
        '</span><button type="button" class="video-primary" id="videoInviteGo">' +
        esc(t('spectator.video.inviteGo')) +
        '</button></div><button type="button" class="video-invite-close" id="videoInviteClose" aria-label="' +
        esc(t('spectator.video.inviteClose')) +
        '">✕</button>';
      invite.addEventListener('click', function (e) {
        var el = e.target.closest('button');
        if (!el) return;
        if (el.id === 'videoInviteGo') open('add');
        if (el.id === 'videoInviteClose') {
          try {
            sessionStorage.setItem(INVITE_KEY, '1');
          } catch (err) {
            /* the invitation stays closed for the page */
          }
          render();
        }
      });
    }
    if (invite && bar && invite.previousElementSibling !== bar) bar.insertAdjacentElement('afterend', invite);
    if (invite) invite.hidden = !(may && none && live() && !inviteOff());
    // The sheet of the delay pill (only shown with the video on).
    var delay = document.getElementById('videoDelaySheet'),
      link = document.getElementById('videoChange');
    if (delay && !delay.hidden && may && !none && !link) {
      link = document.createElement('button');
      link.type = 'button';
      link.id = 'videoChange';
      link.className = 'video-change-link';
      link.textContent = t('spectator.video.change');
      link.addEventListener('click', function () {
        open('change');
      });
      delay.appendChild(link);
    } else if (link && !(may && !none)) link.remove();
  }

  // ------------------------------------------------------------------ the sheet
  function dialog() {
    var d = document.getElementById('videoShareSheet');
    if (d) return d;
    d = document.createElement('dialog');
    d.id = 'videoShareSheet';
    d.className = 'video-share-sheet';
    d.setAttribute('aria-labelledby', 'videoShareTitle');
    document.body.appendChild(d);
    d.addEventListener('click', onSheetClick);
    d.addEventListener('input', function (e) {
      if (!sheet) return;
      if (e.target.id === 'videoShareInput') sheet.input = e.target.value;
      if (e.target.id === 'videoShareConsent') sheet.consent = e.target.checked;
    });
    d.addEventListener('change', function (e) {
      if (sheet && e.target.id === 'videoShareConsent') sheet.consent = e.target.checked;
    });
    d.addEventListener('close', function () {
      sheet = null;
    });
    return d;
  }
  // « 20:14 », the same in every language (24-hour clock of the device's time zone).
  function timeOf(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d)) return '';
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function draw() {
    var d = dialog();
    if (!sheet) return;
    var change = sheet.mode === 'change',
      r = rights || {},
      who = r.me
        ? t(r.as === 'STAFF' ? 'spectator.video.signedStaff' : 'spectator.video.signedSupporter', {
            name: r.me,
            team: r.team || '',
          })
        : '',
      setBy =
        change && r.setBy && r.setAt ? ' ' + t('spectator.video.setBy', { name: r.setBy, time: timeOf(r.setAt) }) : '';
    d.innerHTML =
      '<div class="video-share-grab" aria-hidden="true"></div><h2 id="videoShareTitle">' +
      esc(t(change ? 'spectator.video.changeTitle' : 'spectator.video.addTitle')) +
      '</h2>' +
      (who ? '<p class="video-share-who">● ' + esc(who) + '</p>' : '') +
      '<p>' +
      esc(t(change ? 'spectator.video.changeText' : 'spectator.video.addText') + setBy) +
      '</p><label class="video-share-field"><span>' +
      esc(t('share.video.field')) +
      '</span><input type="text" id="videoShareInput" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="twitch.tv/…" value="' +
      esc(sheet.input) +
      '"></label><label class="video-share-consent"><input type="checkbox" id="videoShareConsent"' +
      (sheet.consent ? ' checked' : '') +
      '><span>' +
      esc(t('spectator.video.consentSelf')) +
      '</span></label>' +
      (change ? '' : '<p class="video-share-hint">' + esc(t('spectator.video.replaces')) + '</p>') +
      '<p class="video-share-msg" role="status" aria-live="polite">' +
      esc(sheet.message || '') +
      '</p><div class="video-sheet-actions"><button type="button" class="video-primary" id="videoShareSave"' +
      (sheet.busy ? ' disabled' : '') +
      '>' +
      esc(t('spectator.video.save')) +
      '</button><button type="button" class="video-secondary" id="videoShareCancel">' +
      esc(t('spectator.video.cancel')) +
      '</button></div>' +
      (change
        ? '<button type="button" class="video-share-remove" id="videoShareRemove"' +
          (sheet.busy ? ' disabled' : '') +
          '>' +
          esc(t('spectator.video.remove')) +
          '</button>'
        : '');
  }
  function open(mode) {
    if (!canSet()) return;
    sheet = { mode: mode, input: mode === 'change' ? channel() : '', consent: false, message: '', busy: false };
    var d = dialog();
    draw();
    if (typeof d.showModal === 'function') {
      if (!d.open) d.showModal();
    } else d.setAttribute('open', '');
    var input = d.querySelector('#videoShareInput');
    if (input) input.focus();
  }
  function close() {
    var d = document.getElementById('videoShareSheet');
    if (d && d.open) d.close();
    else if (d) d.removeAttribute('open');
    sheet = null;
  }
  function send(channelName) {
    var A = account();
    if (!A || !sheet) return;
    sheet.busy = true;
    sheet.message = '';
    draw();
    Promise.resolve(
      A.client().rpc('set_match_video', { p_match_id: matchId, p_channel: channelName, p_consent: !!sheet.consent })
    ).then(
      function (r) {
        if (!sheet) return;
        var err = r && r.error ? String(r.error.message || r.error) : '';
        if (!err) {
          close();
          loadRights(); // the name and time of the change; the video itself comes with the next read of the match
          return;
        }
        sheet.busy = false;
        sheet.message =
          err.indexOf('INVALID_CHANNEL') === 0
            ? t('share.video.invalid')
            : err.indexOf('CONSENT_REQUIRED') === 0
              ? t('share.video.needConsent')
              : err.indexOf('NOT_FOUND') === 0
                ? t('spectator.video.forbidden')
                : t('spectator.video.failed');
        draw();
      },
      function () {
        if (!sheet) return;
        sheet.busy = false;
        sheet.message = t('spectator.video.failed');
        draw();
      }
    );
  }
  function onSheetClick(e) {
    var el = e.target.closest('button');
    if (!el || !sheet) return;
    if (el.id === 'videoShareCancel') return close();
    if (el.id === 'videoShareRemove') return send('');
    if (el.id === 'videoShareSave') {
      var name = V.normalizeChannel(sheet.input);
      if (!name) sheet.message = t('share.video.invalid');
      else if (!sheet.consent) sheet.message = t('share.video.needConsent');
      else return send(name);
      draw();
    }
  }

  // The match may end, the channel may come or go: the button and the invitation follow.
  var origSetLive = S.setLive;
  S.setLive = function (doc) {
    var out = origSetLive.apply(S, arguments);
    render();
    return out;
  };
  S.video.afterRender = render;
  var A = account();
  if (A && A.onChange)
    A.onChange(function () {
      rights = null;
      loadRights();
    });

  window.VolleySpectatorVideoShare = {
    // The match shown (server id), or null when back to a list.
    setMatch: function (id) {
      if (id === matchId) return;
      matchId = id || null;
      rights = null;
      if (sheet) close();
      render();
      if (matchId) loadRights();
    },
    canSet: canSet,
    open: open,
  };
})();
