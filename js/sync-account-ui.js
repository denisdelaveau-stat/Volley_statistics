/* Account card of Settings and the account pill of Home (slice A2, mock-up A + pill of C).
 * The card redraws itself when the account changes; settings.js only asks for its first HTML (cardHtml) like the
 * voice pad. The pill stays hidden until the account is signed in.
 * Spec: docs/specs/UI-HOME.md, SYS-SHARE. */
(function () {
  'use strict';
  var A = window.VolleyAccount,
    esc = window.VolleyDom.esc,
    t = window.VolleyI18n.t;
  if (!A) return;
  var busy = false,
    message = '',
    unfolded = false, // the card is folded to one line (variant A, 2026-12-28); the user unfolds it
    pwOpen = false; // « CHANGER DE MOT DE PASSE » opened by the user (the reset link opens it by itself)
  // The active club (SYS-SHARE-24): the clubs are read once the account is signed in, then kept in the account module.
  function clubPicker() {
    var clubs = A.cachedClubs(),
      active = A.cachedClubId();
    if (clubs.length < 2) return '';
    return (
      '<label class="field-label" for="accClub">' +
      esc(t('settings.account.activeClub')) +
      '</label><select id="accClub" class="acc-input" data-account-club>' +
      clubs
        .map(function (c) {
          return (
            '<option value="' +
            esc(c.id) +
            '"' +
            (c.id === active ? ' selected' : '') +
            '>' +
            esc(c.kind === 'PERSONAL' ? t('settings.account.personal') : c.name) +
            (c.role ? ' · ' + esc(c.role) : '') +
            '</option>'
          );
        })
        .join('') +
      '</select>'
    );
  }
  function activeChip() {
    var id = A.cachedClubId(),
      club = A.cachedClubs().filter(function (c) {
        return c.id === id;
      })[0];
    return club && club.kind !== 'PERSONAL' ? club.name : t('settings.account.personal');
  }

  function $(id) {
    return document.getElementById(id);
  }
  function bodyHtml(s) {
    var h = s.status === 'UNCONFIGURED' ? '<label class="field-label">' + esc(t('settings.account')) + '</label>' : '';
    if (s.status === 'UNCONFIGURED')
      return (
        h +
        '<p class="su-hint">' +
        esc(t('settings.account.unconfigured')) +
        '</p><input type="url" id="accCfgUrl" class="acc-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' +
        esc(t('settings.account.cfgUrl')) +
        '" value="' +
        esc((window.VolleySyncConfig && window.VolleySyncConfig.url) || '') +
        '"><input type="text" id="accCfgKey" class="acc-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' +
        esc(t('settings.account.cfgKey')) +
        '"><div class="su-format"><button type="button" class="su-btn sel" data-account-cfg>' +
        esc(t('settings.account.cfgSave')) +
        '</button></div>' +
        msgHtml()
      );
    if (s.status === 'SIGNED_IN') {
      return (
        h +
        '<div class="acc-email" data-account-email>' +
        esc(s.email) +
        '</div><div class="acc-chips"><span class="acc-chip">' +
        esc(t('settings.account.profile')) +
        '</span><span class="acc-chip">' +
        esc(activeChip()) +
        '</span></div>' +
        clubPicker() +
        passwordBox(s) +
        '<div class="su-format"><button type="button" class="su-btn" data-account-pw' +
        (busy || s.recovery || pwOpen ? ' hidden' : '') +
        '>' +
        esc(t('settings.account.pwChange')) +
        '</button><button type="button" class="su-btn" data-account-out' +
        (busy ? ' disabled' : '') +
        '>' +
        esc(t('settings.account.signOut')) +
        '</button></div><div class="acc-sep"></div><div class="su-format"><button type="button" class="su-btn acc-danger" data-account-delete' +
        (busy ? ' disabled' : '') +
        '>' +
        esc(t('settings.account.delete')) +
        '</button></div><p class="su-hint acc-links">' +
        privacyLink() +
        '</p>' +
        msgHtml()
      );
    }
    return (
      h +
      (A.pendingEmail() ? '' : '<div class="acc-title">' + esc(t('settings.account.out')) + '</div>') +
      '<p class="su-hint">' +
      esc(
        A.pendingEmail()
          ? t(A.pendingConfirmed() ? 'settings.account.confirmedHint' : 'settings.account.waitingHint', {
              email: A.pendingEmail(),
            })
          : t('settings.account.outHint')
      ) +
      '</p><input type="email" id="accEmail" class="acc-input" autocomplete="username" placeholder="' +
      esc(t('settings.account.email')) +
      '" value="' +
      esc(A.pendingConfirmed() ? A.pendingEmail() : '') +
      '"><input type="password" id="accPassword" class="acc-input" autocomplete="current-password" placeholder="' +
      esc(t('settings.account.password')) +
      '"><div class="su-format"><button type="button" class="su-btn" data-account-in' +
      (busy ? ' disabled' : '') +
      '>' +
      esc(t('settings.account.signIn')) +
      '</button><button type="button" class="su-btn" data-account-up>' +
      esc(t('settings.account.signUp')) +
      '</button></div><button type="button" class="acc-forgot" data-account-forgot' +
      (busy ? ' disabled' : '') +
      '>' +
      esc(t('settings.account.forgot')) +
      '</button>' +
      msgHtml() +
      (A.pendingEmail() && !A.pendingConfirmed()
        ? '<div class="su-format acc-resend"><button type="button" class="su-btn" data-account-resend' +
          (busy ? ' disabled' : '') +
          '>' +
          esc(t('settings.account.resend')) +
          '</button>'
        : '')
    );
  }
  // « NOUVEAU MOT DE PASSE » (mock-up A): opened by the reset link (recovery) or by « CHANGER DE MOT DE PASSE ».
  function passwordBox(s) {
    if (!s.recovery && !pwOpen) return '';
    return (
      '<div class="acc-newpw" id="accNewPw"><div class="acc-newpw-title">' +
      esc(t('settings.account.pwTitle')) +
      '</div>' +
      (s.recovery ? '<p class="su-hint">' + esc(t('settings.account.pwRecovery')) + '</p>' : '') +
      '<input type="password" id="accNewPassword" class="acc-input" autocomplete="new-password" minlength="8" placeholder="' +
      esc(t('settings.account.pwNew')) +
      '"><input type="password" id="accNewPassword2" class="acc-input" autocomplete="new-password" minlength="8" placeholder="' +
      esc(t('settings.account.pwConfirm')) +
      '"><div class="su-format"><button type="button" class="su-btn sel" data-account-pw-save' +
      (busy ? ' disabled' : '') +
      '>' +
      esc(t('settings.account.pwSave')) +
      '</button><button type="button" class="su-btn" data-account-pw-cancel' +
      (busy ? ' disabled' : '') +
      '>' +
      esc(t('settings.account.pwLater')) +
      '</button></div></div>'
    );
  }
  function savePassword() {
    var a = ($('accNewPassword') && $('accNewPassword').value) || '',
      b = ($('accNewPassword2') && $('accNewPassword2').value) || '';
    if (a.length < 8) {
      message = t('settings.account.pwShort');
      return redraw();
    }
    if (a !== b) {
      message = t('settings.account.pwMismatch');
      return redraw();
    }
    busy = true;
    message = t('settings.account.working');
    redraw();
    A.updatePassword(a).then(function (r) {
      busy = false;
      if (r.ok) pwOpen = false;
      message = r.ok ? t('settings.account.pwSaved') : t('settings.account.error', { message: r.error });
      redraw();
    });
  }
  // « Mot de passe oublié ? »: no age box (the account exists); the link opens this page again, on this device.
  function forgot() {
    var email = ($('accEmail') && $('accEmail').value.trim()) || '';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      message = t('settings.account.needEmail');
      return redraw();
    }
    busy = true;
    message = t('settings.account.working');
    redraw();
    A.resetPassword(email, location.origin + location.pathname).then(function (r) {
      busy = false;
      message = r.ok
        ? t('settings.account.forgotSent', { email: email })
        : t('settings.account.error', { message: r.error });
      redraw();
    });
  }
  // The privacy page (privacy.html), linked from the sign-up and from the signed-in card.
  function privacyLink() {
    return (
      '<a class="acc-link" href="privacy.html" target="_blank" rel="noopener">' +
      esc(t('settings.account.privacy')) +
      '</a>'
    );
  }
  function msgHtml() {
    return '<p class="acc-msg" id="accMsg" role="status" aria-live="polite">' + esc(message) + '</p>';
  }
  function waitingTitle() {
    return A.pendingConfirmed() ? 'settings.account.confirmed' : 'settings.account.waiting';
  }
  // The card is one line: « Compte · Non connecté / e-mail · Se connecter › / Gérer ›». It unfolds by itself when it has
  // something to say (a message, the reset link, the password box, a request running), never when not configured.
  function innerHtml() {
    var s = A.state();
    if (s.status === 'UNCONFIGURED') return bodyHtml(s);
    var shown = unfolded || !!message || !!s.recovery || pwOpen || busy,
      signed = s.status === 'SIGNED_IN',
      waits = !signed && A.pendingEmail();
    return (
      '<button type="button" class="acc-fold" data-account-fold aria-expanded="' +
      shown +
      '"><span class="acc-fold-text"><span class="field-label">' +
      esc(t('settings.account')) +
      '</span><b>' +
      esc(signed ? s.email : waits ? t(waitingTitle()) : t('settings.account.out')) +
      '</b>' +
      (waits ? '<small>' + esc(waits) + '</small>' : '') +
      '</span><span class="acc-fold-go">' +
      esc(t(signed ? 'settings.account.manage' : 'settings.account.open')) +
      (shown ? ' ⌃' : ' ›') +
      '</span></button>' +
      (shown ? '<div class="acc-body">' + bodyHtml(s) + '</div>' : '')
    );
  }
  function cardHtml() {
    return '<div class="su-card su-account" id="accountCard">' + innerHtml() + '</div>';
  }
  function redraw() {
    var card = $('accountCard');
    if (!card) return;
    // Typed values survive a redraw caused by a message.
    var email = $('accEmail') ? $('accEmail').value : '',
      cfgUrl = $('accCfgUrl') ? $('accCfgUrl').value : null,
      cfgKey = $('accCfgKey') ? $('accCfgKey').value : '',
      pw1 = $('accNewPassword') ? $('accNewPassword').value : '',
      pw2 = $('accNewPassword2') ? $('accNewPassword2').value : '';
    card.innerHTML = innerHtml();
    if ($('accNewPassword')) $('accNewPassword').value = pw1;
    if ($('accNewPassword2')) $('accNewPassword2').value = pw2;
    if ($('accEmail') && email) $('accEmail').value = email;
    if ($('accCfgUrl') && cfgUrl !== null) $('accCfgUrl').value = cfgUrl;
    if ($('accCfgKey')) $('accCfgKey').value = cfgKey;
  }
  // State of the synchronized match being captured (js/sync-capture.js), shown in the pill instead of « CONNECTÉ ».
  function syncLabel(st) {
    if (st.check) return { text: t('home.sync.check'), tone: 'bad' };
    if (st.state === 'CONFLICT') return { text: t('home.sync.conflict'), tone: 'bad' };
    if (st.state === 'OFFLINE') return { text: t('home.sync.offline', { n: st.pending }), tone: 'bad' };
    if (st.state === 'DEGRADED') return { text: t('home.sync.retry', { n: st.pending }), tone: 'warn' };
    if (st.pending) return { text: t('home.sync.pending', { n: st.pending }), tone: 'warn' };
    return { text: t('home.sync.ok'), tone: 'ok' };
  }
  function pill() {
    var el = $('homeAccountPill'),
      s = A.state(),
      st = window.VolleySyncStatus;
    if (!el) return;
    var label = el.querySelector('[data-pill-label]'),
      dot = el.querySelector('.acc-dot'),
      waits = A.pendingEmail(),
      shown = waits
        ? A.pendingConfirmed()
          ? { text: t('home.account.confirmed'), tone: 'ok' }
          : { text: t('home.account.waiting'), tone: 'warn' }
        : st && st.active
          ? syncLabel(st)
          : { text: t('home.account.label'), tone: 'ok' };
    if (label) label.textContent = shown.text;
    if (dot) dot.setAttribute('data-tone', shown.tone);
    el.hidden = s.status !== 'SIGNED_IN' && !waits;
    el.classList.toggle('waits', !!waits);
    el.title = waits
      ? t(A.pendingConfirmed() ? 'settings.account.confirmedHint' : 'settings.account.waitingHint', { email: waits })
      : s.email
        ? t('home.account.title', { email: s.email })
        : '';
    el.setAttribute('aria-label', el.title);
    // Signed out, the home offers « SE CONNECTER » and « CRÉER UN COMPTE » above « RÉGLAGES » (UI-HOME-34): a newcomer
    // does not look for the account in the Settings. Not while an address waits for its confirmation (the pill says it).
    var box = $('homeSignIn');
    if (box) box.hidden = s.status === 'SIGNED_IN' || !!waits || !A.configured();
  }
  // The sign-in. « CRÉER UN COMPTE » opens « Connexion » instead, which asks the type of account first (UI-HOME-33).
  function signIn() {
    var email = ($('accEmail') && $('accEmail').value.trim()) || '',
      password = ($('accPassword') && $('accPassword').value) || '';
    if (!email || !password) {
      message = t('settings.account.need');
      return redraw();
    }
    busy = true;
    message = t('settings.account.working');
    redraw();
    A.signIn(email, password).then(function (r) {
      busy = false;
      if (r.ok && !r.needsConfirmation) unfolded = false;
      message = r.ok
        ? ''
        : r.error === A.UNCONFIRMED
          ? t('settings.account.unconfirmed')
          : t('settings.account.error', { message: r.error });
      redraw();
      pill();
    });
  }
  // The confirmation e-mail again, to the address just used.
  function resend() {
    var email = A.pendingEmail();
    busy = true;
    message = t('settings.account.working');
    redraw();
    A.resendConfirmation(email).then(function (r) {
      busy = false;
      message = r.ok
        ? t('settings.account.resent', { email: email })
        : t('settings.account.error', { message: r.error });
      redraw();
    });
  }
  // Saves the server address and the PUBLIC key on this device, then reloads: the configuration is read at start.
  function saveConfig() {
    var url = ($('accCfgUrl') && $('accCfgUrl').value.trim()) || '',
      key = ($('accCfgKey') && $('accCfgKey').value.trim()) || '';
    if (!/^https:\/\/[^/\s]+$/.test(url.replace(/\/+$/, '')) || !key) {
      message = t('settings.account.cfgNeed');
      return redraw();
    }
    if (/^sb_secret_/i.test(key) || /service_role/i.test(key)) {
      message = t('settings.account.cfgSecret');
      return redraw();
    }
    try {
      localStorage.setItem(
        window.VolleyDomain.STORAGE.syncConfig,
        JSON.stringify({ url: url.replace(/\/+$/, ''), key: key })
      );
    } catch (e) {
      message = t('settings.account.cfgNeed');
      return redraw();
    }
    window.location.reload();
  }
  document.addEventListener('change', function (e) {
    var el = e.target.closest && e.target.closest('[data-account-club]');
    if (el && A.setActiveClub(el.value)) window.dispatchEvent(new CustomEvent('volleylive:club-changed'));
  });
  document.addEventListener('click', function (e) {
    var el =
      e.target.closest &&
      e.target.closest(
        '[data-account-fold],[data-account-in],[data-account-up],[data-account-out],[data-account-cfg],[data-account-delete],' +
          '[data-account-forgot],[data-account-resend],[data-account-pw],[data-account-pw-save],[data-account-pw-cancel]'
      );
    if (!el || el.disabled) return;
    if (el.hasAttribute('data-account-fold')) {
      // Closing also drops the message and the password box, which kept the card open.
      var wasShown = el.getAttribute('aria-expanded') === 'true';
      unfolded = !wasShown;
      if (wasShown) {
        message = '';
        pwOpen = false;
      }
      redraw();
      return;
    }
    if (el.hasAttribute('data-account-forgot')) return forgot();
    if (el.hasAttribute('data-account-pw-save')) return savePassword();
    if (el.hasAttribute('data-account-pw') || el.hasAttribute('data-account-pw-cancel')) {
      pwOpen = el.hasAttribute('data-account-pw');
      if (!pwOpen) A.endRecovery();
      message = '';
      redraw();
      if (pwOpen && $('accNewPassword')) $('accNewPassword').focus();
      return;
    }
    if (el.hasAttribute('data-account-delete')) openDelete();
    else if (el.hasAttribute('data-account-cfg')) saveConfig();
    else if (el.hasAttribute('data-account-in')) signIn();
    else if (el.hasAttribute('data-account-up')) window.location.href = 'connexion.html?inscription&app';
    else if (el.hasAttribute('data-account-resend')) resend();
    else
      A.signOut().then(function () {
        unfolded = false;
        redraw();
      });
  });
  // « Supprimer mon compte » (mock-up A): a sheet shows what is erased and what the clubs keep, then the word
  // SUPPRIMER typed enables the final button. The last admin of a club with other members is sent to the club page.
  function sheet() {
    var d = $('accDeleteSheet');
    if (d) return d;
    d = document.createElement('dialog');
    d.id = 'accDeleteSheet';
    d.className = 'acc-delete-sheet';
    d.setAttribute('aria-labelledby', 'accDeleteTitle');
    document.body.appendChild(d);
    d.addEventListener('input', function (e) {
      if (e.target.id !== 'accDeleteWord') return;
      var go = $('accDeleteGo');
      if (go) go.disabled = !wordOk(e.target.value);
    });
    d.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-delete-close],[data-delete-go]');
      if (e.target === d || (el && el.hasAttribute('data-delete-close'))) return closeDelete();
      if (el && !el.disabled && el.hasAttribute('data-delete-go')) confirmDelete();
    });
    return d;
  }
  function wordOk(v) {
    return (
      String(v || '')
        .trim()
        .toUpperCase() === t('settings.account.deleteWord')
    );
  }
  function closeDelete() {
    var d = $('accDeleteSheet');
    if (d && d.open) d.close();
  }
  function fillDelete(html) {
    var d = sheet();
    d.innerHTML =
      '<div class="acc-delete-inner"><div class="acc-delete-grip" aria-hidden="true"></div>' + html + '</div>';
    if (!d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    }
  }
  function sheetMsg(text) {
    return '<p class="acc-delete-msg" id="accDeleteMsg" role="status" aria-live="polite">' + esc(text || '') + '</p>';
  }
  function closeBtn(key) {
    return '<button type="button" class="su-btn" data-delete-close>' + esc(t(key)) + '</button>';
  }
  function showBlocked(clubs) {
    fillDelete(
      '<h3 id="accDeleteTitle" class="acc-delete-title">' +
        esc(t('settings.account.blockedTitle')) +
        '</h3><div class="acc-delete-warn">' +
        esc(
          t('settings.account.blockedText', {
            clubs: clubs
              .map(function (c) {
                return c.name;
              })
              .join(', '),
          })
        ) +
        '</div><div class="su-format"><a class="su-btn sel" href="admin.html">' +
        esc(t('settings.account.manageClub')) +
        '</a>' +
        closeBtn('common.close') +
        '</div>'
    );
  }
  function openDelete() {
    fillDelete(
      '<h3 id="accDeleteTitle" class="acc-delete-title">' +
        esc(t('settings.account.deleteTitle')) +
        '</h3>' +
        sheetMsg(t('settings.account.working')) +
        '<div class="su-format">' +
        closeBtn('common.cancel') +
        '</div>'
    );
    A.deletionPreview().then(function (r) {
      var d = $('accDeleteSheet');
      if (!d || !d.open) return;
      if (!r.ok) {
        var m = $('accDeleteMsg');
        if (m) m.textContent = t('settings.account.error', { message: r.error });
        return;
      }
      if (r.blockingClubs.length) return showBlocked(r.blockingClubs);
      fillDelete(
        '<h3 id="accDeleteTitle" class="acc-delete-title">' +
          esc(t('settings.account.deleteTitle')) +
          '</h3><ul class="acc-delete-list"><li>' +
          esc(t('settings.account.deleteErased', { n: r.erasedMatches })) +
          '</li>' +
          (r.keptMatches ? '<li>' + esc(t('settings.account.deleteKept', { n: r.keptMatches })) + '</li>' : '') +
          '<li>' +
          esc(t('settings.account.deleteDevice')) +
          '</li></ul><label class="acc-delete-label" for="accDeleteWord">' +
          esc(t('settings.account.deleteType', { word: t('settings.account.deleteWord') })) +
          '</label><input type="text" id="accDeleteWord" class="acc-input" autocomplete="off" autocapitalize="characters" spellcheck="false">' +
          '<div class="su-format"><button type="button" class="su-btn acc-danger-fill" id="accDeleteGo" data-delete-go disabled>' +
          esc(t('settings.account.deleteGo')) +
          '</button>' +
          closeBtn('common.cancel') +
          '</div>' +
          sheetMsg('')
      );
    });
  }
  function confirmDelete() {
    var go = $('accDeleteGo'),
      m = $('accDeleteMsg');
    if (!go || !wordOk($('accDeleteWord') && $('accDeleteWord').value)) return;
    go.disabled = true;
    if (m) m.textContent = t('settings.account.working');
    A.deleteAccount().then(function (r) {
      if (r.ok) {
        closeDelete();
        message = t('settings.account.deleted');
        redraw();
        pill();
        return;
      }
      if (r.error === 'LAST_ADMIN') return openDelete();
      go.disabled = false;
      var msg = $('accDeleteMsg');
      if (msg) msg.textContent = t('settings.account.error', { message: r.error });
    });
  }
  function loadClubs() {
    if (A.state().status === 'SIGNED_IN')
      A.clubs().then(function () {
        redraw();
      });
  }
  A.onChange(function () {
    redraw();
    pill();
  });
  A.onChange(function (s) {
    if (s.status === 'SIGNED_IN') loadClubs();
  });
  // « SE CONNECTER » of the home opens the Settings on the unfolded account card, the e-mail field focused.
  var homeIn = $('homeSignInBtn');
  if (homeIn)
    homeIn.addEventListener('click', function () {
      unfolded = true;
      var b = $('homeSettings');
      if (b) b.click();
      redraw();
      var mail = $('accEmail');
      if (mail) mail.focus();
    });
  var homeUp = $('homeSignUpBtn');
  if (homeUp)
    homeUp.addEventListener('click', function () {
      window.location.href = 'connexion.html?inscription&app';
    });
  var open = $('homeAccountPill');
  if (open)
    open.addEventListener('click', function () {
      var b = $('homeSettings');
      if (b) b.click();
    });
  window.addEventListener('volleylive:sync-state', pill);
  // Back from a reset link: Settings opens on the new password.
  var shownRecovery = false;
  function showRecovery() {
    var s = A.state();
    if (shownRecovery || !s.recovery) return;
    shownRecovery = true;
    var b = $('homeSettings');
    if (b) b.click();
    setTimeout(function () {
      var box = $('accNewPw');
      if (box && box.scrollIntoView) box.scrollIntoView({ block: 'center' });
      if ($('accNewPassword')) $('accNewPassword').focus();
    }, 50);
  }
  A.onChange(showRecovery);
  A.ready().then(function () {
    pill();
    loadClubs();
    showRecovery();
  });
  window.VolleyAccountUi = { cardHtml: cardHtml };
})();
