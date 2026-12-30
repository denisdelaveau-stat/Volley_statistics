/* VolleyLive Settings controller: interface language, visual theme (js/shared-theme.js),
   gamepad setup and recommended capture orientation per mode (js/orientation-advice.js, js/orientation-matrix.js).
   Spec: docs/specs/UI-HOME.md (Settings) */
(function () {
  var shell = window.VolleyShell;
  if (!shell) return;
  var $ = shell.$,
    esc = window.VolleyDom.esc,
    i18n = window.VolleyI18n,
    t = i18n.t,
    settingsGet = shell.settingsGet,
    settingsPut = shell.settingsPut,
    show = shell.show,
    home = shell.screens.home,
    settings = shell.screens.settings;
  var CFG = settingsGet(),
    language = i18n.lang(),
    orientationView = 'closed'; // 'closed', 'device' or 'all'
  // Visible names of the capture modes (runtime-input.js keeps the internal identifiers).
  var MODE_LABELS = { FOCUS: 'FOCUS', FLOW: 'POKER', SPEECH: t('runtime.modeSpeech') };
  function orientationCell(entry, orientation, advice) {
    var cell = entry[orientation],
      best = advice === orientation;
    return (
      '<td class="' +
      (best ? 'best' : '') +
      (cell.fits ? '' : ' nofit') +
      '">' +
      (cell.fits ? esc(cell.button + ' px') : '✕') +
      (best ? ' ★' : '') +
      '</td>'
    );
  }
  function adviceLabel(advice) {
    return t(
      advice === 'portrait'
        ? 'settings.orientationPortrait'
        : advice === 'landscape'
          ? 'settings.orientationLandscape'
          : 'settings.orientationEither'
    );
  }
  function deviceTable(device) {
    var advise = window.VolleyOrientation.advise;
    return (
      '<table class="su-matrix"><thead><tr><th>' +
      esc(t('settings.orientationMode')) +
      '</th><th>' +
      esc(t('settings.orientationPortrait')) +
      '</th><th>' +
      esc(t('settings.orientationLandscape')) +
      '</th><th>' +
      esc(t('settings.orientationAdvice')) +
      '</th></tr></thead><tbody>' +
      Object.keys(MODE_LABELS)
        .map(function (mode) {
          var entry = device.modes[mode],
            advice = advise(entry);
          return (
            '<tr data-orientation-mode="' +
            mode +
            '" data-orientation-advice="' +
            advice +
            '"><th>' +
            MODE_LABELS[mode] +
            '</th>' +
            orientationCell(entry, 'portrait', advice) +
            orientationCell(entry, 'landscape', advice) +
            '<td><b>' +
            esc(adviceLabel(advice)) +
            '</b></td></tr>'
          );
        })
        .join('') +
      '</tbody></table>'
    );
  }
  function allDevicesTable(matrix, current) {
    var advise = window.VolleyOrientation.advise;
    return (
      '<div class="su-matrix-wrap"><table class="su-matrix su-matrix-all"><thead><tr><th></th>' +
      Object.keys(MODE_LABELS)
        .map(function (mode) {
          return '<th>' + MODE_LABELS[mode] + '</th>';
        })
        .join('') +
      '</tr></thead><tbody>' +
      matrix.devices
        .map(function (device) {
          return (
            '<tr' +
            (device === current ? ' class="current"' : '') +
            '><th>' +
            esc(device.name) +
            '</th>' +
            Object.keys(MODE_LABELS)
              .map(function (mode) {
                var entry = device.modes[mode];
                return (
                  '<td>' +
                  esc(adviceLabel(advise(entry))) +
                  '<small>' +
                  esc(entry.portrait.button + ' / ' + entry.landscape.button + ' px') +
                  '</small></td>'
                );
              })
              .join('') +
            '</tr>'
          );
        })
        .join('') +
      '</tbody></table></div>'
    );
  }
  function orientationCard() {
    var matrix = window.VolleyOrientationMatrix,
      found =
        window.VolleyOrientation && matrix
          ? window.VolleyOrientation.detect(screen.width, screen.height, matrix)
          : null;
    if (!found) return '';
    var name = t(found.exact ? 'settings.orientationDevice' : 'settings.orientationNearest', {
      device: found.device.name,
    });
    var h =
      '<div class="su-card su-orientation"><label class="field-label">' +
      esc(t('settings.orientation')) +
      '</label><div class="su-format"><button type="button" class="su-btn' +
      (orientationView !== 'closed' ? ' sel' : '') +
      '" data-setting-orientation aria-expanded="' +
      (orientationView !== 'closed' ? 'true' : 'false') +
      '">' +
      esc(t(orientationView === 'closed' ? 'settings.orientationOpen' : 'settings.orientationHide')) +
      '<small>' +
      esc(name) +
      '</small></button></div>';
    if (orientationView !== 'closed') {
      h +=
        '<p class="su-hint">' +
        esc(t('settings.orientationHint')) +
        '</p>' +
        deviceTable(found.device) +
        '<button type="button" class="su-link" data-setting-orientation-all aria-expanded="' +
        (orientationView === 'all' ? 'true' : 'false') +
        '">' +
        esc(t(orientationView === 'all' ? 'settings.orientationAllHide' : 'settings.orientationAll')) +
        '</button>' +
        (orientationView === 'all' ? allDevicesTable(matrix, found.device) : '');
    }
    return h + '</div>';
  }
  function choice(attribute, value, selected, label, detail) {
    return (
      '<button type="button" class="su-btn' +
      (selected ? ' sel' : '') +
      '" ' +
      attribute +
      '="' +
      esc(value) +
      '" aria-pressed="' +
      (selected ? 'true' : 'false') +
      '">' +
      esc(label) +
      (detail ? '<small>' + esc(detail) + '</small>' : '') +
      '</button>'
    );
  }
  // Visual theme (js/shared-theme.js): applied and stored as soon as it is chosen.
  function themeCard() {
    var theme = window.VolleyTheme;
    if (!theme) return '';
    return (
      '<div class="su-card su-theme"><label class="field-label">' +
      esc(t('settings.theme')) +
      '</label><div class="su-format">' +
      theme.THEMES.map(function (id) {
        return choice(
          'data-setting-theme',
          id,
          theme.current() === id,
          t('settings.theme.' + id),
          t('settings.theme.' + id + 'Detail')
        );
      }).join('') +
      '</div></div>'
    );
  }
  // Opening animation (js/splash.js): on by default, applied and stored as soon as the box changes, like the theme.
  function splashOn() {
    try {
      return localStorage.getItem(window.VolleyDomain.STORAGE.splash) !== 'off';
    } catch (e) {
      return true;
    }
  }
  function splashCard() {
    return (
      '<div class="su-card su-splash"><span class="field-label" id="settingsSplashTitle">' +
      esc(t('settings.splash')) +
      '</span><label class="su-check"><input type="checkbox" data-setting-splash aria-describedby="settingsSplashTitle"' +
      (splashOn() ? ' checked' : '') +
      '><span>' +
      esc(t('settings.splashShow')) +
      '<small>' +
      esc(t('settings.splashDetail')) +
      '</small></span></label></div>'
    );
  }
  // Role (js/role-account.js): given by the account, never chosen here. The card shows the role and what it allows.
  function roleCaps(id) {
    var yes = true,
      no = false;
    if (id === 'spectator')
      return [
        [yes, t('settings.cap.publicClubs')],
        [no, t('settings.cap.clubMatches')],
        [no, t('settings.cap.score')],
      ];
    if (id === 'person')
      return [
        [yes, t('settings.cap.publicClubs')],
        [yes, t('settings.cap.clubMatches')],
        [yes, t('settings.cap.score')],
        [no, t('settings.cap.fullCapture')],
      ];
    if (id === 'scorer')
      return [
        [yes, t('settings.cap.capture')],
        [no, t('settings.cap.analysis')],
        [no, t('settings.cap.admin')],
      ];
    if (id === 'coach')
      return [
        [yes, t('settings.cap.analysis')],
        [no, t('settings.cap.capture')],
        [no, t('settings.cap.admin')],
      ];
    return [
      [yes, t('settings.cap.capture')],
      [yes, t('settings.cap.analysis')],
      [yes, t('settings.cap.admin')],
    ];
  }
  function roleCard() {
    var role = window.VolleyRole;
    if (!role) return '';
    var id = role.current();
    return (
      '<div class="su-card su-role"><label class="field-label">' +
      esc(t('settings.role')) +
      '</label><div class="su-role-chip" data-setting-role-chip="' +
      esc(id) +
      '"><b>' +
      esc(t('settings.role.' + id)) +
      '</b><small>' +
      esc(t('settings.role.' + id + 'Detail')) +
      '</small></div><ul class="su-caps">' +
      roleCaps(id)
        .map(function (c) {
          return (
            '<li class="' +
            (c[0] ? 'yes' : 'no') +
            '"><span aria-hidden="true">' +
            (c[0] ? '✓' : '✕') +
            '</span> ' +
            esc(c[1]) +
            '</li>'
          );
        })
        .join('') +
      '</ul>' +
      (id === 'spectator' ? '<p class="su-role-note">' + esc(t('settings.role.signInNote')) + '</p>' : '') +
      '</div>'
    );
  }
  // Administration web page (UI-ADMIN): offered to the role ADMIN.
  function adminCard() {
    if (!window.VolleyRole || window.VolleyRole.current() !== 'admin') return '';
    return (
      '<div class="su-card"><label class="field-label">' +
      esc(t('settings.admin')) +
      '</label><div class="su-format"><a class="su-btn" href="admin.html" data-setting-admin>' +
      esc(t('settings.adminOpen')) +
      '<small>' +
      esc(t('settings.adminDetail')) +
      '</small></a></div></div>'
    );
  }
  function renderSettings() {
    var h =
      (window.VolleyAccountUi ? window.VolleyAccountUi.cardHtml() : '') +
      '<div class="su-card"><label class="field-label">' +
      esc(t('settings.language')) +
      '</label><div class="su-format">' +
      i18n.SUPPORTED.map(function (code) {
        return choice('data-setting-language', code, language === code, t('language.' + code));
      }).join('') +
      '</div></div>' +
      '<div id="settingsRole">' +
      roleCard() +
      adminCard() +
      '</div>' +
      themeCard() +
      splashCard() +
      '<div class="su-card"><label class="field-label">' +
      esc(t('settings.gamepad')) +
      '</label><div class="su-format"><button type="button" class="su-btn" data-setting-gamepad>' +
      esc(t('settings.gamepadSetup')) +
      '<small>' +
      esc(t('settings.gamepadSetupDetail')) +
      '</small></button></div></div>' +
      (window.VolleyVoicePad ? window.VolleyVoicePad.cardHtml() : '') +
      orientationCard();
    $('settingsBody').innerHTML = h;
    $('settingsMsg').textContent = '';
  }
  // The account answered (sign-in, sign-out, clubs read): only these two cards change, a form being filled stays.
  document.addEventListener('volleylive:role', function () {
    if ($('settingsRole')) $('settingsRole').innerHTML = roleCard() + adminCard();
  });
  $('homeSettings').addEventListener('click', function () {
    CFG = settingsGet();
    language = i18n.lang();
    orientationView = 'closed';
    renderSettings();
    show(settings);
  });
  $('settingsBack').addEventListener('click', function () {
    show(home);
    $('homeSettings').focus();
  });
  $('settingsBody').addEventListener('click', function (e) {
    var lang = e.target.closest('[data-setting-language]'),
      gamepad = e.target.closest('[data-setting-gamepad]'),
      orientation = e.target.closest('[data-setting-orientation]'),
      orientationAll = e.target.closest('[data-setting-orientation-all]'),
      theme = e.target.closest('[data-setting-theme]');
    if (theme) {
      if (window.VolleyTheme.set(theme.dataset.settingTheme)) renderSettings();
    } else if (orientation) {
      orientationView = orientationView === 'closed' ? 'device' : 'closed';
      renderSettings();
    } else if (orientationAll) {
      orientationView = orientationView === 'all' ? 'device' : 'all';
      renderSettings();
    } else if (gamepad) {
      if (window.VolleyGamepad) window.VolleyGamepad.openSetup();
    } else if (lang) {
      language = lang.dataset.settingLanguage;
      renderSettings();
    }
  });
  $('settingsBody').addEventListener('change', function (e) {
    if (!e.target.hasAttribute('data-setting-splash')) return;
    try {
      localStorage.setItem(window.VolleyDomain.STORAGE.splash, e.target.checked ? 'on' : 'off');
    } catch (x) {
      /* storage refused: the setting lasts for this visit only */
    }
  });
  $('settingsSave').addEventListener('click', function () {
    settingsPut(CFG);
    if (language !== i18n.lang() && i18n.setLanguage(language)) {
      // Every screen is rendered again in the new language.
      location.reload();
      return;
    }
    $('settingsMsg').textContent = t('settings.saved');
  });
})();
