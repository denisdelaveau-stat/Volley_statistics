/* Account card of Settings and the account pill of Home (slice A2, mock-up A + pill of C).
 * The card redraws itself when the account changes; settings.js only asks for its first HTML (cardHtml) like the
 * voice pad. The pill stays hidden until the account is signed in. */
(function () {
  'use strict';
  var A = window.VolleyAccount,
    esc = window.VolleyDom.esc,
    t = window.VolleyI18n.t;
  if (!A) return;
  var busy = false,
    message = '';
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
  function innerHtml() {
    var s = A.state(),
      h = '<label class="field-label">' + esc(t('settings.account')) + '</label>';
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
        '<div class="su-format"><button type="button" class="su-btn" data-account-out' +
        (busy ? ' disabled' : '') +
        '>' +
        esc(t('settings.account.signOut')) +
        '</button></div>' +
        msgHtml()
      );
    }
    return (
      h +
      '<div class="acc-title">' +
      esc(t('settings.account.out')) +
      '</div><p class="su-hint">' +
      esc(t('settings.account.outHint')) +
      '</p><input type="email" id="accEmail" class="acc-input" autocomplete="username" placeholder="' +
      esc(t('settings.account.email')) +
      '"><input type="password" id="accPassword" class="acc-input" autocomplete="current-password" placeholder="' +
      esc(t('settings.account.password')) +
      '"><div class="su-format"><button type="button" class="su-btn sel" data-account-in' +
      (busy ? ' disabled' : '') +
      '>' +
      esc(t('settings.account.signIn')) +
      '</button><button type="button" class="su-btn" data-account-up' +
      (busy ? ' disabled' : '') +
      '>' +
      esc(t('settings.account.signUp')) +
      '</button></div>' +
      msgHtml()
    );
  }
  function msgHtml() {
    return '<p class="acc-msg" id="accMsg" role="status" aria-live="polite">' + esc(message) + '</p>';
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
      cfgKey = $('accCfgKey') ? $('accCfgKey').value : '';
    card.innerHTML = innerHtml();
    if ($('accEmail')) $('accEmail').value = email;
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
      shown = st && st.active ? syncLabel(st) : { text: t('home.account.label'), tone: 'ok' };
    if (label) label.textContent = shown.text;
    if (dot) dot.setAttribute('data-tone', shown.tone);
    el.hidden = s.status !== 'SIGNED_IN';
    el.title = s.email ? t('home.account.title', { email: s.email }) : '';
    el.setAttribute('aria-label', el.title);
  }
  function run(kind) {
    var email = ($('accEmail') && $('accEmail').value.trim()) || '',
      password = ($('accPassword') && $('accPassword').value) || '';
    if (!email || !password) {
      message = t('settings.account.need');
      return redraw();
    }
    busy = true;
    message = t('settings.account.working');
    redraw();
    A[kind](email, password).then(function (r) {
      busy = false;
      message = r.ok
        ? r.needsConfirmation
          ? t('settings.account.confirm')
          : ''
        : t('settings.account.error', { message: r.error });
      redraw();
      pill();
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
    if (/^sb_secret_|service_role/i.test(key)) {
      message = t('settings.account.cfgSecret');
      return redraw();
    }
    try {
      localStorage.setItem('volleyLive.syncConfig.v1', JSON.stringify({ url: url.replace(/\/+$/, ''), key: key }));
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
      e.target.closest && e.target.closest('[data-account-in],[data-account-up],[data-account-out],[data-account-cfg]');
    if (!el || el.disabled) return;
    if (el.hasAttribute('data-account-cfg')) saveConfig();
    else if (el.hasAttribute('data-account-in')) run('signIn');
    else if (el.hasAttribute('data-account-up')) run('signUp');
    else A.signOut().then(redraw);
  });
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
  var open = $('homeAccountPill');
  if (open)
    open.addEventListener('click', function () {
      var b = $('homeSettings');
      if (b) b.click();
    });
  window.addEventListener('volleylive:sync-state', pill);
  A.ready().then(function () {
    pill();
    loadClubs();
  });
  window.VolleyAccountUi = { cardHtml: cardHtml };
})();
