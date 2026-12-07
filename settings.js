/* VolleyLive Settings controller: default match format, interface language, visual theme (js/shared-theme.js),
   gamepad setup, recommended capture orientation per mode (js/orientation-advice.js, js/orientation-matrix.js) and the
   indicator tiers of the player sheet (docs/specs/UI-PLAYER-CARD.md 4.14).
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
  // « Indicateurs de la fiche joueur » (UI-PLAYER-CARD 4.14): a draft of the stored tiers, saved by « ENREGISTRER ».
  var Player = window.VolleyPlayer,
    PlayerUI = window.VolleyPlayerUI,
    STORAGE = window.VolleyDomain.STORAGE,
    tiersDraft = null,
    tiersPosition = 'OH',
    tiersMessage = '';
  function tiersCard() {
    if (!Player || !PlayerUI) return '';
    var tiers = Player.tiers(tiersPosition, tiersDraft),
      label = function (id) {
        return PlayerUI.metricLabel(id);
      },
      // Rows in the order of the default table, so that a row stays under the finger when it is moved.
      defaults = Player.defaultTiers(tiersPosition),
      rows = defaults.K1.concat(defaults.K2, defaults.K3)
        .map(function (id) {
          var current = tiers.K1.indexOf(id) >= 0 ? 'K1' : tiers.K2.indexOf(id) >= 0 ? 'K2' : 'K3',
            locked = id === tiers.locked;
          return (
            '<li class="su-tier-row"><span class="su-tier-name">' +
            esc(label(id)) +
            (locked ? '<small>' + esc(t('player.tier.locked')) + '</small>' : '') +
            '</span><span class="su-tier-choice" role="group" aria-label="' +
            esc(label(id)) +
            '">' +
            ['K1', 'K2', 'K3']
              .map(function (tier) {
                var on = tier === current;
                return (
                  '<button type="button" class="su-btn su-tier-btn' +
                  (on ? ' sel' : '') +
                  '" data-tier-metric="' +
                  id +
                  '" data-tier-value="' +
                  tier +
                  '" aria-pressed="' +
                  on +
                  '"' +
                  (locked && !on ? ' disabled' : '') +
                  '>' +
                  tier +
                  '</button>'
                );
              })
              .join('') +
            '</span></li>'
          );
        })
        .join(''),
      preview = ['K1', 'K2', 'K3']
        .map(function (tier) {
          return tier + ' : ' + (tiers[tier].length ? tiers[tier].map(label).join(', ') : '—');
        })
        .join(' · ');
    return (
      '<div class="su-card su-tiers"><label class="field-label">' +
      esc(t('player.tier.settingsTitle')) +
      '</label><p class="su-hint">' +
      esc(t('player.tier.settingsHint')) +
      '</p><div class="su-tier-tabs" role="group" aria-label="' +
      esc(t('player.tier.positions')) +
      '">' +
      ['OH', 'OPP', 'MB', 'S', 'L']
        .map(function (code) {
          var on = code === tiersPosition;
          return (
            '<button type="button" class="su-btn' +
            (on ? ' sel' : '') +
            '" data-tiers-position="' +
            code +
            '" aria-pressed="' +
            on +
            '">' +
            esc(PlayerUI.roleLong(code)) +
            (Player.isDefaultTiers(tiersDraft, code) ? '' : ' •') +
            '</button>'
          );
        })
        .join('') +
      '</div><ul class="su-tier-list">' +
      rows +
      '</ul><p class="su-tier-preview">' +
      esc(preview) +
      '</p><p class="su-tier-msg" role="status">' +
      esc(tiersMessage) +
      '</p><div class="su-format"><button type="button" class="su-btn" data-tiers-reset' +
      (Player.isDefaultTiers(tiersDraft, tiersPosition) ? ' disabled' : '') +
      '>' +
      esc(t('player.tier.reset')) +
      '</button><button type="button" class="su-btn" data-tiers-reset-all' +
      (Player.isDefaultTiers(tiersDraft) ? ' disabled' : '') +
      '>' +
      esc(t('player.tier.resetAll')) +
      '</button></div></div>'
    );
  }
  // Visible names of the capture modes (runtime-input.js keeps the internal identifiers).
  var MODE_LABELS = { FOCUS: 'FOCUS', FLOW: 'POKER', GAMEPAD: 'GAMEPAD', SPEECH: 'SPEECH' };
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
  // Role (js/shared-role.js): applied and stored as soon as it is chosen, like the theme.
  function roleCard() {
    var role = window.VolleyRole;
    if (!role) return '';
    return (
      '<div class="su-card su-role"><label class="field-label">' +
      esc(t('settings.role')) +
      '</label><div class="su-format">' +
      role.ROLES.map(function (id) {
        return choice(
          'data-setting-role',
          id,
          role.current() === id,
          t('settings.role.' + id),
          t('settings.role.' + id + 'Detail')
        );
      }).join('') +
      '</div></div>'
    );
  }
  function renderSettings() {
    var h =
      '<div class="su-card"><label class="field-label">' +
      esc(t('settings.matchFormat')) +
      '</label><div class="su-format">' +
      choice('data-setting-format', 2, CFG.setsToWin === 2, t('settings.format2'), t('settings.format2Detail')) +
      choice('data-setting-format', 3, CFG.setsToWin === 3, t('settings.format3'), t('settings.format3Detail')) +
      '</div></div><div class="su-card"><label class="field-label">' +
      esc(t('settings.language')) +
      '</label><div class="su-format">' +
      i18n.SUPPORTED.map(function (code) {
        return choice('data-setting-language', code, language === code, t('language.' + code));
      }).join('') +
      '</div></div>' +
      roleCard() +
      themeCard() +
      '<div class="su-card"><label class="field-label">' +
      esc(t('settings.gamepad')) +
      '</label><div class="su-format"><button type="button" class="su-btn" data-setting-gamepad>' +
      esc(t('settings.gamepadSetup')) +
      '<small>' +
      esc(t('settings.gamepadSetupDetail')) +
      '</small></button></div></div>' +
      (window.VolleyVoicePad ? window.VolleyVoicePad.cardHtml() : '') +
      tiersCard() +
      orientationCard();
    $('settingsBody').innerHTML = h;
    $('settingsMsg').textContent = '';
  }
  $('homeSettings').addEventListener('click', function () {
    CFG = settingsGet();
    language = i18n.lang();
    orientationView = 'closed';
    tiersDraft = window.VolleyDomain.readStored(STORAGE.playerTiers, null);
    tiersPosition = 'OH';
    tiersMessage = '';
    renderSettings();
    show(settings);
  });
  $('settingsBack').addEventListener('click', function () {
    show(home);
    $('homeSettings').focus();
  });
  $('settingsBody').addEventListener('click', function (e) {
    var format = e.target.closest('[data-setting-format]'),
      lang = e.target.closest('[data-setting-language]'),
      gamepad = e.target.closest('[data-setting-gamepad]'),
      orientation = e.target.closest('[data-setting-orientation]'),
      orientationAll = e.target.closest('[data-setting-orientation-all]'),
      theme = e.target.closest('[data-setting-theme]'),
      role = e.target.closest('[data-setting-role]'),
      tierPosition = e.target.closest('[data-tiers-position]'),
      tierChoice = e.target.closest('[data-tier-metric]'),
      tierReset = e.target.closest('[data-tiers-reset]'),
      tierResetAll = e.target.closest('[data-tiers-reset-all]');
    if (tierPosition || tierChoice || tierReset || tierResetAll) {
      var focus;
      tiersMessage = '';
      if (tierPosition) {
        tiersPosition = tierPosition.dataset.tiersPosition;
        focus = '[data-tiers-position="' + tiersPosition + '"]';
      } else if (tierChoice) {
        var r = Player.setTier(tiersDraft, tiersPosition, tierChoice.dataset.tierMetric, tierChoice.dataset.tierValue);
        tiersDraft = r.stored;
        if (!r.ok) tiersMessage = t(r.error === 'LOCKED' ? 'player.tier.lockedMessage' : 'player.tier.k1Range');
        focus =
          '[data-tier-metric="' +
          tierChoice.dataset.tierMetric +
          '"][data-tier-value="' +
          tierChoice.dataset.tierValue +
          '"]';
      } else if (tierReset) {
        tiersDraft = Player.resetTiers(tiersDraft, tiersPosition);
        focus = '[data-tiers-position="' + tiersPosition + '"]';
      } else {
        tiersDraft = Player.resetTiers(tiersDraft);
        focus = '[data-tiers-position="' + tiersPosition + '"]';
      }
      renderSettings();
      var again = $('settingsBody').querySelector(focus);
      if (again) again.focus();
      return;
    }
    if (role) {
      if (window.VolleyRole.set(role.dataset.settingRole)) renderSettings();
    } else if (theme) {
      if (window.VolleyTheme.set(theme.dataset.settingTheme)) renderSettings();
    } else if (orientation) {
      orientationView = orientationView === 'closed' ? 'device' : 'closed';
      renderSettings();
    } else if (orientationAll) {
      orientationView = orientationView === 'all' ? 'device' : 'all';
      renderSettings();
    } else if (gamepad) {
      if (window.VolleyGamepad) window.VolleyGamepad.openSetup();
    } else if (format) {
      CFG.setsToWin = +format.dataset.settingFormat;
      renderSettings();
    } else if (lang) {
      language = lang.dataset.settingLanguage;
      renderSettings();
    }
  });
  $('settingsSave').addEventListener('click', function () {
    settingsPut(CFG);
    // The tiers of the player sheet: only the differences from the default table are stored (UI-PLAYER-CARD-114).
    try {
      if (!tiersDraft || Player.isDefaultTiers(tiersDraft)) localStorage.removeItem(STORAGE.playerTiers);
      else localStorage.setItem(STORAGE.playerTiers, JSON.stringify(tiersDraft));
    } catch (error) {
      console.warn('VolleyLive: the indicator tiers could not be saved', error);
    }
    if (language !== i18n.lang() && i18n.setLanguage(language)) {
      // Every screen is rendered again in the new language.
      location.reload();
      return;
    }
    $('settingsMsg').textContent = t('settings.saved');
  });
})();
